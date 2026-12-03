// お気に入りの都市を localStorage に保存する。
// 都市名だけでなく緯度・経度も保存して、押したときは緯度・経度で天気を出す
// （同じ名前のちがう都市とまちがえないため）。
import { useMemo, useSyncExternalStore } from "react";

export type Favorite = {
  name: string;
  lat: number;
  lon: number;
};

const KEY = "weather-favorites";
const CHANGE_EVENT = "weather-favorites-change";

// 緯度・経度が小数 2 けたまで同じなら、同じ都市とみなす
export function isSamePlace(a: { lat: number; lon: number }, b: { lat: number; lon: number }): boolean {
  return a.lat.toFixed(2) === b.lat.toFixed(2) && a.lon.toFixed(2) === b.lon.toFixed(2);
}

function readRaw(): string {
  try {
    return localStorage.getItem(KEY) ?? "[]";
  } catch {
    return "[]"; // プライベートモードなどで使えないとき
  }
}

function parse(raw: string): Favorite[] {
  try {
    const data: unknown = JSON.parse(raw);
    if (!Array.isArray(data)) return [];
    return data.filter(
      (f): f is Favorite =>
        typeof f?.name === "string" && Number.isFinite(f?.lat) && Number.isFinite(f?.lon),
    );
  } catch {
    return [];
  }
}

function write(favorites: Favorite[]) {
  try {
    localStorage.setItem(KEY, JSON.stringify(favorites));
  } catch {
    // 保存できなくても、画面はそのまま使えるようにする
  }
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

function subscribe(onChange: () => void) {
  window.addEventListener("storage", onChange); // ほかのタブで変えたとき
  window.addEventListener(CHANGE_EVENT, onChange); // このタブで変えたとき
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(CHANGE_EVENT, onChange);
  };
}

// サーバーで作る最初の HTML では空にしておき、ブラウザで読みこんでから localStorage の中身を出す
export function useFavorites() {
  const raw = useSyncExternalStore(subscribe, readRaw, () => "[]");
  const favorites = useMemo(() => parse(raw), [raw]);

  function add(favorite: Favorite) {
    const current = parse(readRaw());
    if (current.some((f) => isSamePlace(f, favorite))) return;
    write([...current, favorite]);
  }

  function remove(favorite: Favorite) {
    write(parse(readRaw()).filter((f) => !isSamePlace(f, favorite)));
  }

  return { favorites, add, remove };
}
