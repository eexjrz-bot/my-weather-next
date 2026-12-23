// 都市名の検索で、Geocoding の候補から「どこの天気を出すか」を決める（サーバー側だけで使う）。
// ルールは README の「都市名の検索のしくみ」にも同じことを書いている。変えるときは両方直す。
//
// 1. 入力が都道府県名（「沖縄」「北海道」「東京都」など）なら、県庁所在地に決める
// 2. 入力が「東京都府中市」「府中 東京」のように都道府県名つきなら、都道府県と地名に分けて、
//    その都道府県の候補を優先する
// 3. 候補に点数を付ける
//      地名がぴったり合う（「市」「区」などを外して同じ）… 3 点
//      地名に入力した言葉がふくまれる               … 1 点
//      入力した都道府県と候補の都道府県が同じ          … +1 点
//      日本の場所                                … +0.5 点（日本を優先）
//      都道府県名で検索したときの県庁所在地            … 4.5 点
// 4. 1 点以上の候補があれば、0 点の候補（「沖縄」→「虫生」のような、関係ない場所）は外す
// 5. いちばん点の高い候補が 3 点以上で、ほかの候補より点が高ければ、その場所の天気を出す。
//    そうでなければ「どこの天気を見ますか？」と候補を並べて選んでもらう
import { findPrefectureByName, nearestPrefecture, prefectureByCode, PREFECTURES, type Prefecture } from "@/lib/prefectures";
import type { Place } from "@/lib/weather";

export type ScoredPlace = Place & { score: number };

// 全角・半角や大文字・小文字、空白のちがいをそろえる
export function normalize(text: string): string {
  return text.normalize("NFKC").toLowerCase().replace(/\s+/g, "");
}

// 「那覇市」→「那覇」のように、最後の「市・区・町・村・都・府・県」を外す（「北海道」の「道」は外さない）
function stripSuffix(text: string): string {
  return text.length >= 3 ? text.replace(/[市区町村都府県]$/, "") : text;
}

// 入力した言葉を「都道府県」と「地名」に分ける
//   「沖縄」      → { prefecture: 沖縄県, term: "沖縄", exact: true }
//   「東京都府中市」 → { prefecture: 東京都, term: "府中市", exact: false }
//   「府中」      → { prefecture: undefined, term: "府中", exact: false }
export function parseQuery(query: string): { prefecture?: Prefecture; term: string; exact: boolean } {
  const q = normalize(query);
  const exact = findPrefectureByName(q);
  if (exact) return { prefecture: exact, term: q, exact: true };

  // 長い名前から順にためす（「東京都」を「京都」とまちがえないため）
  const words = PREFECTURES.flatMap((p) => [
    { p, word: p.name },
    { p, word: p.name.replace(/[都府県]$/, "") },
  ]).sort((a, b) => b.word.length - a.word.length);

  for (const { p, word } of words) {
    const rest = q.startsWith(word) ? q.slice(word.length) : q.endsWith(word) ? q.slice(0, -word.length) : null;
    // 残りが 1 文字（「大阪市」→「市」）なら、都道府県つきの地名ではないとみなす
    if (rest !== null && rest.length >= 2) return { prefecture: p, term: rest, exact: false };
  }
  return { term: q, exact: false };
}

// 地名が入力とどれくらい合うか（3 = ぴったり、1 = ふくまれる、0 = 合わない）
export function nameScore(term: string, names: string[]): number {
  const t = stripSuffix(normalize(term));
  let best = 0;
  for (const name of names) {
    const n = normalize(name);
    if (n === normalize(term) || stripSuffix(n) === t) return 3;
    if (t.length > 0 && n.includes(t)) best = 1;
  }
  return best;
}

// 県庁所在地を候補の形にする
export function capitalPlace(p: Prefecture): ScoredPlace {
  return { name: p.capital, region: p.name, lat: p.lat, lon: p.lon, score: 4.5 };
}

// 緯度・経度が近い（だいたい 10km 以内）候補は、同じ場所とみなして点の高いほうだけ残す
export function dedupe(places: ScoredPlace[]): ScoredPlace[] {
  const sorted = [...places].sort((a, b) => b.score - a.score);
  const result: ScoredPlace[] = [];
  for (const p of sorted) {
    if (!result.some((r) => Math.abs(r.lat - p.lat) < 0.1 && Math.abs(r.lon - p.lon) < 0.1)) result.push(p);
  }
  return result;
}

// 候補を選ぶ。1 つに決まれば place、決まらなければ candidates を返す
export function choosePlace(places: ScoredPlace[]): { place: Place } | { candidates: Place[] } | null {
  const list = dedupe(places);
  if (list.length === 0) return null;

  const hasMatch = list[0].score >= 1;
  const kept = (hasMatch ? list.filter((p) => p.score >= 1) : list).slice(0, 5);
  const [top, second] = kept;
  if (top.score >= 3 && (!second || second.score < top.score)) return { place: toPlace(top) };
  return { candidates: kept.map(toPlace) };
}

function toPlace({ name, region, lat, lon }: ScoredPlace): Place {
  return { name, region, lat, lon };
}

// ---- 都道府県を調べる ----
// OpenWeatherMap の Geocoding は、日本の場所に都道府県（state）を返さない。
// そこで国土地理院の逆ジオコーダー（無料・キー不要）で、緯度・経度から市区町村コードを出し、
// 頭の 2 けた（都道府県コード）から都道府県名にする。
// 国土地理院につながらない・3 秒以内に返事がないときは、いちばん近い県庁所在地で推定する。
const GSI_REVERSE = "https://mreversegeocoder.gsi.go.jp/reverse-geocoder/LonLatToAddress";
const GSI_TIMEOUT_MS = 3000;

// 国土地理院は返事に何十秒もかかることがあるので、一度わかった都道府県はサーバーで覚えておく
// （推定した値は覚えない。次は国土地理院にもう一度聞く）
const prefectureCache = new Map<string, string>();

export async function prefectureOf(lat: number, lon: number): Promise<string> {
  const key = `${lat.toFixed(3)},${lon.toFixed(3)}`;
  const cached = prefectureCache.get(key);
  if (cached) return cached;
  try {
    const url = `${GSI_REVERSE}?lat=${lat}&lon=${lon}`;
    const res = await fetch(url, { signal: AbortSignal.timeout(GSI_TIMEOUT_MS) });
    if (res.ok) {
      const data = (await res.json()) as { results?: { muniCd?: string } };
      const muniCd = data.results?.muniCd;
      const pref = muniCd ? prefectureByCode(Number(muniCd.padStart(5, "0").slice(0, 2))) : undefined;
      if (pref) {
        prefectureCache.set(key, pref.name);
        return pref.name;
      }
    }
  } catch {
    // つながらない・時間切れのときは、下の推定を使う
  }
  return nearestPrefecture(lat, lon).name;
}
