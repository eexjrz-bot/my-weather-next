// 47 都道府県と、県庁所在地（都庁・道庁・府庁・県庁のあたり）の表。
// 使いみち
//   1. 「沖縄」「北海道」のような都道府県名で検索されたとき、県庁所在地を候補に出す
//   2. 国土地理院につながらないとき、いちばん近い県庁所在地から都道府県を推定する
// 配列の順番は都道府県コード（01 北海道 〜 47 沖縄県）と同じ。
export type Prefecture = {
  name: string; // 都道府県名（例：沖縄県）
  capital: string; // 県庁所在地（例：那覇市）
  lat: number;
  lon: number;
};

export const PREFECTURES: Prefecture[] = [
  { name: "北海道", capital: "札幌市", lat: 43.0642, lon: 141.3469 },
  { name: "青森県", capital: "青森市", lat: 40.8244, lon: 140.74 },
  { name: "岩手県", capital: "盛岡市", lat: 39.7036, lon: 141.1527 },
  { name: "宮城県", capital: "仙台市", lat: 38.2688, lon: 140.8721 },
  { name: "秋田県", capital: "秋田市", lat: 39.7186, lon: 140.1024 },
  { name: "山形県", capital: "山形市", lat: 38.2404, lon: 140.3633 },
  { name: "福島県", capital: "福島市", lat: 37.75, lon: 140.4678 },
  { name: "茨城県", capital: "水戸市", lat: 36.3418, lon: 140.4468 },
  { name: "栃木県", capital: "宇都宮市", lat: 36.5657, lon: 139.8836 },
  { name: "群馬県", capital: "前橋市", lat: 36.3912, lon: 139.0608 },
  { name: "埼玉県", capital: "さいたま市", lat: 35.857, lon: 139.6489 },
  { name: "千葉県", capital: "千葉市", lat: 35.6047, lon: 140.1233 },
  { name: "東京都", capital: "東京都", lat: 35.6895, lon: 139.6917 }, // 東京都庁（新宿区）
  { name: "神奈川県", capital: "横浜市", lat: 35.4478, lon: 139.6425 },
  { name: "新潟県", capital: "新潟市", lat: 37.9026, lon: 139.0236 },
  { name: "富山県", capital: "富山市", lat: 36.6953, lon: 137.2113 },
  { name: "石川県", capital: "金沢市", lat: 36.5947, lon: 136.6256 },
  { name: "福井県", capital: "福井市", lat: 36.0652, lon: 136.2216 },
  { name: "山梨県", capital: "甲府市", lat: 35.6642, lon: 138.5684 },
  { name: "長野県", capital: "長野市", lat: 36.6513, lon: 138.181 },
  { name: "岐阜県", capital: "岐阜市", lat: 35.3912, lon: 136.7223 },
  { name: "静岡県", capital: "静岡市", lat: 34.9769, lon: 138.3831 },
  { name: "愛知県", capital: "名古屋市", lat: 35.1802, lon: 136.9066 },
  { name: "三重県", capital: "津市", lat: 34.7303, lon: 136.5086 },
  { name: "滋賀県", capital: "大津市", lat: 35.0045, lon: 135.8686 },
  { name: "京都府", capital: "京都市", lat: 35.0214, lon: 135.7556 },
  { name: "大阪府", capital: "大阪市", lat: 34.6863, lon: 135.52 },
  { name: "兵庫県", capital: "神戸市", lat: 34.6913, lon: 135.183 },
  { name: "奈良県", capital: "奈良市", lat: 34.6853, lon: 135.8327 },
  { name: "和歌山県", capital: "和歌山市", lat: 34.226, lon: 135.1675 },
  { name: "鳥取県", capital: "鳥取市", lat: 35.5039, lon: 134.2377 },
  { name: "島根県", capital: "松江市", lat: 35.4723, lon: 133.0505 },
  { name: "岡山県", capital: "岡山市", lat: 34.6618, lon: 133.9344 },
  { name: "広島県", capital: "広島市", lat: 34.3966, lon: 132.4596 },
  { name: "山口県", capital: "山口市", lat: 34.1859, lon: 131.4714 },
  { name: "徳島県", capital: "徳島市", lat: 34.0658, lon: 134.5593 },
  { name: "香川県", capital: "高松市", lat: 34.3401, lon: 134.0434 },
  { name: "愛媛県", capital: "松山市", lat: 33.8417, lon: 132.7661 },
  { name: "高知県", capital: "高知市", lat: 33.5597, lon: 133.5311 },
  { name: "福岡県", capital: "福岡市", lat: 33.6064, lon: 130.4181 },
  { name: "佐賀県", capital: "佐賀市", lat: 33.2494, lon: 130.2988 },
  { name: "長崎県", capital: "長崎市", lat: 32.7448, lon: 129.8737 },
  { name: "熊本県", capital: "熊本市", lat: 32.7898, lon: 130.7417 },
  { name: "大分県", capital: "大分市", lat: 33.2382, lon: 131.6126 },
  { name: "宮崎県", capital: "宮崎市", lat: 31.9111, lon: 131.4239 },
  { name: "鹿児島県", capital: "鹿児島市", lat: 31.5602, lon: 130.5581 },
  { name: "沖縄県", capital: "那覇市", lat: 26.2124, lon: 127.6809 },
];

// 都道府県コード（1〜47）から都道府県名を出す
export function prefectureByCode(code: number): Prefecture | undefined {
  return PREFECTURES[code - 1];
}

// 「沖縄」「沖縄県」「北海道」「東京都」などが、都道府県名かどうか調べる
export function findPrefectureByName(query: string): Prefecture | undefined {
  return PREFECTURES.find((p) => query === p.name || query === p.name.replace(/[都府県]$/, ""));
}

// いちばん近い県庁所在地の都道府県（国土地理院につながらないときの推定用。県境の近くではまちがえることがある）
export function nearestPrefecture(lat: number, lon: number): Prefecture {
  // 経度 1 度の長さは緯度によって変わるので、cos(緯度) をかけて距離を近づける
  const k = Math.cos((lat * Math.PI) / 180);
  const dist = (p: Prefecture) => (p.lat - lat) ** 2 + ((p.lon - lon) * k) ** 2;
  return PREFECTURES.reduce((best, p) => (dist(p) < dist(best) ? p : best));
}
