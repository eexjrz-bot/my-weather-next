// 3 時間ごとの予報から「傘の注意」と「洗濯の目安」を決める。
// ルールは README の「傘・洗濯の判定ルール」にも同じことを書いている。変えるときは両方直す。
import type { HourWeather } from "@/lib/weather";

// 天気コードの大まかな分類（コード一覧: https://openweathermap.org/weather-conditions）
const isThunder = (id: number) => id >= 200 && id < 300;
const isRain = (id: number) => id >= 300 && id < 600; // 霧雨・雨
const isSnow = (id: number) => id >= 600 && id < 700;
const isWetCode = (id: number) => isThunder(id) || isRain(id) || isSnow(id);

// ---------------------------------------------------------------
// ② 傘の注意
//
// 「降りそう」とみなす 3 時間（どちらかに当てはまれば降りそう）
//   - 降水確率が 50% 以上
//   - 天気が雨・雪・雷 で、降水確率が 30% 以上
// 降りそうな時間がひとつでもあれば、いちばん早い時刻を出す。
// 雪のコードなら「雪」、それ以外は「雨」と書く。
// 今日で、いまの天気がもう雨・雪なら「いま雨が降っています」とする（fromHour = null）。
// ---------------------------------------------------------------
const UMBRELLA_POP = 50;
const UMBRELLA_POP_WITH_WET_CODE = 30;

export type UmbrellaAdvice =
  | { need: false }
  | {
      need: true;
      kind: "雨" | "雪";
      fromHour: number | null; // 降りはじめそうな時刻（null = いま降っている）
      hours: number[]; // 降りそうな時刻すべて
      maxPop: number; // その時間帯の降水確率の最大
    };

function willBeWet(h: HourWeather): boolean {
  return h.pop >= UMBRELLA_POP || (isWetCode(h.conditionId) && h.pop >= UMBRELLA_POP_WITH_WET_CODE);
}

// nowConditionId: 今日のときだけ、いまの天気コードを渡す
export function getUmbrellaAdvice(hours: HourWeather[], nowConditionId?: number): UmbrellaAdvice {
  const wet = hours.filter(willBeWet);
  const wetNow = nowConditionId !== undefined && isWetCode(nowConditionId);
  if (wetNow) {
    return {
      need: true,
      kind: isSnow(nowConditionId) ? "雪" : "雨",
      fromHour: null,
      hours: wet.map((h) => h.hour),
      maxPop: wet.length > 0 ? Math.max(...wet.map((h) => h.pop)) : 0,
    };
  }
  if (wet.length === 0) return { need: false };
  return {
    need: true,
    kind: isSnow(wet[0].conditionId) ? "雪" : "雨",
    fromHour: wet[0].hour,
    hours: wet.map((h) => h.hour),
    maxPop: Math.max(...wet.map((h) => h.pop)),
  };
}

// ---------------------------------------------------------------
// ③ 洗濯の目安（日中 9〜15 時の予報を使う）
//
// 1. 雨・雪・雷の予報があるか、降水確率が 50% 以上 → すぐ「部屋干しがおすすめ」
// 2. それ以外は点数で決める
//    天気       晴れ +2 ／ 晴れ時々くもり +1 ／ くもり・霧 0（いちばん悪い時間で判断）
//    湿度(平均) 50% 未満 +2 ／ 65% 未満 +1 ／ 80% 以上 −1
//    気温(平均) 20℃ 以上 +1 ／ 10℃ 未満 −1
//    風速(平均) 2m/s 以上 +1（風があると早く乾く）
//    降水確率(最大) 30% 以上 −1
//    → 4 点以上「よく乾く」／ 2〜3 点「乾く」／ 1 点以下「部屋干しがおすすめ」
// 3. 風速が 8m/s 以上なら「飛ばされないように注意」と付け足す
// ---------------------------------------------------------------
export const LAUNDRY_FROM_HOUR = 9;
export const LAUNDRY_TO_HOUR = 15;

export type LaundryLevel = "よく乾く" | "乾く" | "部屋干しがおすすめ";

export type LaundryAdvice = {
  level: LaundryLevel;
  icon: string;
  reasons: string[]; // 判定に使った値（画面に小さく出す）
  windNote: boolean; // 風が強いので注意
};

function weatherPoint(id: number): number {
  if (id === 800 || id === 801) return 2; // 晴れ
  if (id === 802) return 1; // 晴れ時々くもり
  return 0; // くもり・霧など
}

const average = (values: number[]) => values.reduce((sum, v) => sum + v, 0) / values.length;

// 日中の予報がない（今日の 15 時より後など）ときは null
export function getLaundryAdvice(hours: HourWeather[]): LaundryAdvice | null {
  const daytime = hours.filter((h) => h.hour >= LAUNDRY_FROM_HOUR && h.hour <= LAUNDRY_TO_HOUR);
  if (daytime.length === 0) return null;

  const maxPop = Math.max(...daytime.map((h) => h.pop));
  const humidity = Math.round(average(daytime.map((h) => h.humidity)));
  const temp = Math.round(average(daytime.map((h) => h.temp)));
  const wind = Math.round(average(daytime.map((h) => h.wind)) * 10) / 10;
  const maxWind = Math.max(...daytime.map((h) => h.wind));
  const reasons = [`降水確率 ${maxPop}%`, `湿度 ${humidity}%`, `気温 ${temp}℃`, `風 ${wind}m/s`];
  const windNote = maxWind >= 8;

  // 1. 雨・雪が降りそうなら外に干さない
  if (daytime.some((h) => isWetCode(h.conditionId)) || maxPop >= 50) {
    return { level: "部屋干しがおすすめ", icon: "🏠", reasons, windNote };
  }

  // 2. 点数で決める
  let score = Math.min(...daytime.map((h) => weatherPoint(h.conditionId)));
  if (humidity < 50) score += 2;
  else if (humidity < 65) score += 1;
  else if (humidity >= 80) score -= 1;
  if (temp >= 20) score += 1;
  else if (temp < 10) score -= 1;
  if (wind >= 2) score += 1;
  if (maxPop >= 30) score -= 1;

  if (score >= 4) return { level: "よく乾く", icon: "👕☀️", reasons, windNote };
  if (score >= 2) return { level: "乾く", icon: "👕", reasons, windNote };
  return { level: "部屋干しがおすすめ", icon: "🏠", reasons, windNote };
}
