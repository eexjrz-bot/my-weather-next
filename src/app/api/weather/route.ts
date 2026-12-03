// 天気を取ってくる Route Handler（サーバー側だけで動く）。
// ブラウザはこの /api/weather を呼ぶだけなので、API キーはブラウザに届かない。
//
// 呼び方:
//   /api/weather?city=東京        … 都市名で検索（合いそうな候補が複数あれば candidates を返す）
//   /api/weather?lat=35.6&lon=139.7 … 緯度・経度（現在地・お気に入り・候補から選んだとき）で検索
import type { NextRequest } from "next/server";
import { capitalPlace, choosePlace, nameScore, parseQuery, prefectureOf, type ScoredPlace } from "@/lib/places";
import {
  placeLabel,
  type CandidatesResponse,
  type DayWeather,
  type HourWeather,
  type WeatherError,
  type WeatherResponse,
} from "@/lib/weather";

const BASE = "https://api.openweathermap.org";

// ---- OpenWeatherMap の返す JSON のうち、使う部分だけの型 ----
type OwmWeather = { id: number; icon: string };
type OwmMain = { temp: number; temp_min: number; temp_max: number; humidity: number };
type OwmCurrent = {
  dt: number;
  timezone: number; // UTC からのずれ（秒）
  name: string;
  weather: OwmWeather[];
  main: OwmMain;
};
type OwmForecastItem = {
  dt: number;
  pop: number;
  weather: OwmWeather[];
  main: OwmMain;
  wind: { speed: number };
};
type OwmForecast = { list: OwmForecastItem[] };
type OwmGeo = {
  name: string;
  local_names?: Record<string, string>;
  lat: number;
  lon: number;
  country: string;
  state?: string;
};

// エラーを日本語のメッセージで返す
function errorJson(message: string, status: number) {
  return Response.json({ message } satisfies WeatherError, { status });
}

// OpenWeatherMap から返ってきたエラーの状態コードを、わかりやすい言葉にする
class OwmError extends Error {
  constructor(public status: number) {
    super(`OpenWeatherMap error ${status}`);
  }
}

function messageForOwmStatus(status: number): [string, number] {
  if (status === 401) {
    return [
      "API キーが正しくないか、まだ使えるようになっていません。作ったばかりのキーは、使えるまで数時間かかることがあります。",
      500,
    ];
  }
  if (status === 404) return ["その場所の天気が見つかりませんでした。", 404];
  if (status === 429) return ["アクセスが多すぎます。少し時間をおいてから、もう一度お試しください。", 429];
  return ["天気サービスで問題が起きています。少し時間をおいてから、もう一度お試しください。", 502];
}

async function owmFetch<T>(path: string, params: Record<string, string>, apiKey: string): Promise<T> {
  const url = new URL(path, BASE);
  for (const [key, value] of Object.entries(params)) url.searchParams.set(key, value);
  url.searchParams.set("appid", apiKey);

  const res = await fetch(url);
  if (!res.ok) throw new OwmError(res.status);
  return (await res.json()) as T;
}

// ---- 都市名の検索（どの候補を選ぶかのルールは src/lib/places.ts） ----
type ParsedQuery = ReturnType<typeof parseQuery>;

// Geocoding の候補に、都道府県（日本）か州・国（外国）と、点数を付ける
async function scoreGeo(geo: OwmGeo[], parsed: ParsedQuery): Promise<ScoredPlace[]> {
  return Promise.all(
    geo.map(async (g) => {
      const score = nameScore(parsed.term, [g.name, g.local_names?.ja ?? ""].filter(Boolean));
      const isJapan = g.country === "JP";
      const region = isJapan ? await prefectureOf(g.lat, g.lon) : [g.state, g.country].filter(Boolean).join(", ") || null;
      let total = score;
      if (parsed.prefecture && region === parsed.prefecture.name) total += 1;
      if (isJapan) total += 0.5; // 日本を優先
      return { name: g.local_names?.ja ?? g.name, region, lat: g.lat, lon: g.lon, score: total };
    }),
  );
}

async function searchPlaces(city: string, apiKey: string) {
  const parsed = parseQuery(city);
  // 都道府県名（「沖縄」「北海道」など）なら、県庁所在地に決める（ほかの候補より必ず点が高いので、探さなくてよい）
  if (parsed.exact && parsed.prefecture) return choosePlace([capitalPlace(parsed.prefecture)]);

  const geocode = (q: string) => owmFetch<OwmGeo[]>("/geo/1.0/direct", { q, limit: "5" }, apiKey);

  // 都道府県名つき（「東京都府中市」など）なら、地名だけでも探す
  const queries = parsed.prefecture ? [city, parsed.term] : [city];
  const geo = (await Promise.all(queries.map(geocode))).flat();
  let places = await scoreGeo(geo, parsed);
  const result = choosePlace(places);

  // 「札幌」のように「市」がないと見つからない地名や、「府中」のように候補をしぼれないときは、
  // 「札幌市」「府中市」でも探して候補に加える
  if ((!result || "candidates" in result) && !/[市区町村]$/.test(parsed.term)) {
    places = [...places, ...(await scoreGeo(await geocode(`${parsed.term}市`), parsed))];
    return choosePlace(places);
  }
  return result;
}

// UNIX 時刻を、その都市の現地日付 "YYYY-MM-DD" にする
function localDate(unixSeconds: number, tzOffset: number): string {
  return new Date((unixSeconds + tzOffset) * 1000).toISOString().slice(0, 10);
}

function localHour(unixSeconds: number, tzOffset: number): number {
  return new Date((unixSeconds + tzOffset) * 1000).getUTCHours();
}

// 3 時間ごとの予報を、画面で使う形（現地の時刻つき）にする
function toHour(item: OwmForecastItem, tz: number): HourWeather {
  return {
    hour: localHour(item.dt, tz),
    conditionId: item.weather[0].id,
    pop: Math.round(item.pop * 100),
    humidity: item.main.humidity,
    temp: Math.round(item.main.temp),
    wind: Math.round(item.wind.speed * 10) / 10,
  };
}

// 現在の天気と 3 時間ごとの予報を、1 日ずつにまとめる
function buildDays(current: OwmCurrent, forecast: OwmForecast): DayWeather[] {
  const tz = current.timezone;
  const today = localDate(Math.floor(Date.now() / 1000), tz);

  // 日付ごとに予報をまとめる
  const byDate = new Map<string, OwmForecastItem[]>();
  for (const item of forecast.list) {
    const date = localDate(item.dt, tz);
    if (date < today) continue;
    byDate.set(date, [...(byDate.get(date) ?? []), item]);
  }
  if (!byDate.has(today)) byDate.set(today, []);

  const dates = [...byDate.keys()].sort().slice(0, 6); // 今日 + 5 日先まで

  return dates.map((date) => {
    const items = byDate.get(date)!;
    const hours = items.map((i) => toHour(i, tz));
    const maxPop = items.length > 0 ? Math.max(...items.map((i) => i.pop)) : (forecast.list[0]?.pop ?? 0);

    if (date === today) {
      // 今日は「今の天気」を中心に出す
      const temps = [current.main.temp, ...items.map((i) => i.main.temp)];
      return {
        date,
        isToday: true,
        conditionId: current.weather[0].id,
        isNight: current.weather[0].icon.endsWith("n"),
        temp: Math.round(current.main.temp),
        tempMax: Math.round(Math.max(...temps)),
        tempMin: Math.round(Math.min(...temps)),
        humidity: current.main.humidity,
        pop: Math.round(maxPop * 100),
        hours,
      };
    }

    // 明日以降は、昼の 12 時にいちばん近い予報の天気をその日の代表にする
    const noon = items.reduce((best, i) =>
      Math.abs(localHour(i.dt, tz) - 12) < Math.abs(localHour(best.dt, tz) - 12) ? i : best,
    );
    return {
      date,
      isToday: false,
      conditionId: noon.weather[0].id,
      isNight: false,
      temp: null,
      tempMax: Math.round(Math.max(...items.map((i) => i.main.temp_max))),
      tempMin: Math.round(Math.min(...items.map((i) => i.main.temp_min))),
      humidity: Math.round(items.reduce((sum, i) => sum + i.main.humidity, 0) / items.length),
      pop: Math.round(maxPop * 100),
      hours,
    };
  });
}

export async function GET(request: NextRequest) {
  // NEXT_PUBLIC_ を付けていないので、この値はサーバーの中でしか読めない
  const apiKey = process.env.OPENWEATHER_API_KEY;
  if (!apiKey) {
    return errorJson("サーバーに API キーが設定されていません（OPENWEATHER_API_KEY）。", 500);
  }

  const params = request.nextUrl.searchParams;
  const city = params.get("city")?.trim();
  const latParam = params.get("lat");
  const lonParam = params.get("lon");

  try {
    let lat: number;
    let lon: number;
    let cityName: string | null = null;

    if (city) {
      if (city.length > 100) return errorJson("都市名が長すぎます。", 400);

      // 都市名 → 緯度・経度（Geocoding API。無料プランで使える）
      const result = await searchPlaces(city, apiKey);
      if (!result) {
        return errorJson(
          `「${city}」という都市が見つかりませんでした。字が合っているか確かめるか、「那覇市」「Osaka」のように入れてみてください。`,
          404,
        );
      }
      // 合いそうな候補が複数あるときは、天気は取らずに候補を返して選んでもらう
      if ("candidates" in result) {
        return Response.json({ candidates: result.candidates } satisfies CandidatesResponse);
      }
      lat = result.place.lat;
      lon = result.place.lon;
      cityName = placeLabel(result.place);
    } else if (latParam && lonParam) {
      lat = Number(latParam);
      lon = Number(lonParam);
      if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) {
        return errorJson("現在地の値が正しくありません。", 400);
      }
    } else {
      return errorJson("都市名を入れてください。", 400);
    }

    const query = { lat: String(lat), lon: String(lon), units: "metric", lang: "ja" };
    const [current, forecast] = await Promise.all([
      owmFetch<OwmCurrent>("/data/2.5/weather", query, apiKey),
      owmFetch<OwmForecast>("/data/2.5/forecast", query, apiKey),
    ]);

    const body: WeatherResponse = {
      cityName: cityName ?? current.name ?? "現在地",
      lat,
      lon,
      days: buildDays(current, forecast),
    };
    return Response.json(body);
  } catch (error) {
    if (error instanceof OwmError) {
      const [message, status] = messageForOwmStatus(error.status);
      return errorJson(message, status);
    }
    console.error(error);
    return errorJson("天気サービスにつながりませんでした。少し時間をおいてから、もう一度お試しください。", 502);
  }
}
