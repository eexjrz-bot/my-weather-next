// サーバー（Route Handler）と画面の両方で使う、型と「天気の見せ方」の定義。
// ここには API キーなどの秘密の情報を置かない。

// 3時間ごとの予報 1 つぶん（傘・洗濯の判定に使う）
export type HourWeather = {
  hour: number; // その都市の現地時刻（0〜23 時）
  conditionId: number;
  pop: number; // 降水確率 %
  humidity: number; // %
  temp: number; // ℃
  wind: number; // 風速 m/s
};

// 1日ぶんの天気（画面に出す形にまとめたもの）
export type DayWeather = {
  date: string; // その都市の現地日付 "YYYY-MM-DD"
  isToday: boolean;
  conditionId: number; // OpenWeatherMap の天気コード（800 = 晴れ など）
  isNight: boolean; // 今日の「現在の天気」が夜かどうか（アイコンを月にするため）
  temp: number | null; // 今の気温（今日だけ）
  tempMax: number;
  tempMin: number;
  humidity: number; // %
  pop: number; // 降水確率 %
  hours: HourWeather[]; // その日の 3 時間ごとの予報（今日は、これから先のぶんだけ）
};

// Route Handler が返す JSON の形
export type WeatherResponse = {
  cityName: string;
  lat: number; // お気に入りに保存するための緯度・経度
  lon: number;
  days: DayWeather[];
};

// 都市名の検索で見つかった場所（候補）
export type Place = {
  name: string; // 地名（例：那覇市）
  region: string | null; // 日本なら都道府県（例：沖縄県）。外国なら州や国
  lat: number;
  lon: number;
};

// 合いそうな候補が複数あるときに Route Handler が返す JSON の形
export type CandidatesResponse = {
  candidates: Place[];
};

// 画面に出す地名：「那覇市（沖縄県）」の形。地名と都道府県が同じ（東京都・北海道）ならひとつだけ
export function placeLabel(place: Place): string {
  return place.region && place.region !== place.name ? `${place.name}（${place.region}）` : place.name;
}

export type WeatherError = {
  message: string;
};

type Condition = {
  label: string; // 画面に出す日本語（ふだんの言葉）
  icon: string; // 絵文字アイコン
  tone: string; // カードの色（Tailwind のクラス）。色だけに頼らず、アイコンと文字も必ず出す
};

const TONES = {
  sunny: "bg-amber-50 border-amber-300",
  cloudy: "bg-slate-100 border-slate-300",
  rain: "bg-sky-50 border-sky-300",
  snow: "bg-cyan-50 border-cyan-200",
  thunder: "bg-violet-50 border-violet-300",
  fog: "bg-stone-100 border-stone-300",
};

// 天気コードを、日本語の言葉・アイコン・色に変える
// コード一覧: https://openweathermap.org/weather-conditions
export function getCondition(id: number, isNight = false): Condition {
  if (id >= 200 && id < 300) return { label: "雷雨", icon: "⛈️", tone: TONES.thunder };
  if (id >= 300 && id < 400) return { label: "霧雨", icon: "🌦️", tone: TONES.rain };
  if (id === 500) return { label: "小雨", icon: "🌦️", tone: TONES.rain };
  if (id === 511) return { label: "みぞれ", icon: "🌨️", tone: TONES.snow };
  if (id >= 502 && id <= 504) return { label: "大雨", icon: "🌧️", tone: TONES.rain };
  if (id >= 520 && id < 600) return { label: "にわか雨", icon: "🌦️", tone: TONES.rain };
  if (id >= 500 && id < 600) return { label: "雨", icon: "🌧️", tone: TONES.rain };
  if (id === 600) return { label: "小雪", icon: "🌨️", tone: TONES.snow };
  if (id === 602 || id === 622) return { label: "大雪", icon: "❄️", tone: TONES.snow };
  if (id >= 611 && id <= 616) return { label: "みぞれ", icon: "🌨️", tone: TONES.snow };
  if (id >= 600 && id < 700) return { label: "雪", icon: "❄️", tone: TONES.snow };
  if (id === 781) return { label: "竜巻", icon: "🌪️", tone: TONES.thunder };
  if (id === 771) return { label: "強い風", icon: "💨", tone: TONES.fog };
  if (id === 731 || id === 751 || id === 761) return { label: "砂ぼこり", icon: "🌫️", tone: TONES.fog };
  if (id >= 700 && id < 800) return { label: "霧・もや", icon: "🌫️", tone: TONES.fog };
  if (id === 800 || id === 801) {
    return { label: "晴れ", icon: isNight ? "🌙" : "☀️", tone: TONES.sunny };
  }
  if (id === 802) return { label: "晴れ時々くもり", icon: "⛅", tone: TONES.cloudy };
  return { label: "くもり", icon: "☁️", tone: TONES.cloudy };
}

// "YYYY-MM-DD" を「12月2日（水）」の形にする
const WEEKDAYS = ["日", "月", "火", "水", "木", "金", "土"];
export function formatDateJa(date: string): string {
  const [y, m, d] = date.split("-").map(Number);
  const weekday = WEEKDAYS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()];
  return `${m}月${d}日（${weekday}）`;
}
