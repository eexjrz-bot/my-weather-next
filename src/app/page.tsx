"use client";

// 天気予報アプリの画面。
// 検索・現在地ボタン・お気に入り・候補えらび・カレンダー・天気の表示・傘と洗濯の目安を置いている。
// 天気のデータは自分のサーバーの /api/weather から受け取る（API キーはブラウザに来ない）。
import { useEffect, useRef, useState, type FormEvent } from "react";
import AdviceCard from "@/components/AdviceCard";
import Calendar from "@/components/Calendar";
import WeatherCard from "@/components/WeatherCard";
import { isSamePlace, useFavorites, type Favorite } from "@/lib/favorites";
import {
  placeLabel,
  type CandidatesResponse,
  type Place,
  type WeatherError,
  type WeatherResponse,
} from "@/lib/weather";

export default function Home() {
  const [city, setCity] = useState("");
  const [weather, setWeather] = useState<WeatherResponse | null>(null);
  const [selectedDate, setSelectedDate] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  // 連続で押されたとき、古い結果で上書きしないための番号
  const requestId = useRef(0);
  // 検索で合いそうな場所が複数あったときの候補
  const [candidates, setCandidates] = useState<Place[] | null>(null);
  const candidatesTitle = useRef<HTMLHeadingElement>(null);
  const { favorites, add: addFavorite, remove: removeFavorite } = useFavorites();

  // nameOverride: お気に入りから開いたときは、保存した名前で出す
  async function loadWeather(query: string, nameOverride?: string) {
    const id = ++requestId.current;
    setLoading(true);
    setError("");
    setCandidates(null);
    try {
      const res = await fetch(`/api/weather?${query}`);
      const data = (await res.json()) as WeatherResponse | CandidatesResponse | WeatherError;
      if (id !== requestId.current) return;
      if (!res.ok || "message" in data) {
        setError("message" in data ? data.message : "天気を取得できませんでした。");
        return;
      }
      if ("candidates" in data) {
        setCandidates(data.candidates);
        return;
      }
      setWeather(nameOverride ? { ...data, cityName: nameOverride } : data);
      // 前にえらんでいた日がまだ予報にあれば、その日のまま。なければ今日にする
      setSelectedDate((prev) => (data.days.some((d) => d.date === prev) ? prev : data.days[0].date));
    } catch {
      if (id !== requestId.current) return;
      setError("通信できませんでした。インターネットにつながっているか確かめて、もう一度お試しください。");
    } finally {
      if (id === requestId.current) setLoading(false);
    }
  }

  function handleSearch(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const name = city.trim();
    if (!name) {
      setError("都市名を入れてください。");
      return;
    }
    loadWeather(new URLSearchParams({ city: name }).toString());
  }

  function handleCurrentLocation() {
    if (!navigator.geolocation) {
      setError("このブラウザでは現在地を使えません。都市名で検索してください。");
      return;
    }
    setLoading(true);
    setError("");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const { latitude, longitude } = pos.coords;
        loadWeather(new URLSearchParams({ lat: String(latitude), lon: String(longitude) }).toString());
      },
      (err) => {
        setLoading(false);
        setError(
          err.code === err.PERMISSION_DENIED
            ? "現在地の利用が許可されていません。ブラウザの設定で位置情報を許可するか、都市名で検索してください。"
            : "現在地を取得できませんでした。少し待ってからもう一度押すか、都市名で検索してください。",
        );
      },
      { timeout: 10000, maximumAge: 5 * 60 * 1000 },
    );
  }

  function handleOpenFavorite(favorite: Favorite) {
    setCity(favorite.name);
    loadWeather(new URLSearchParams({ lat: String(favorite.lat), lon: String(favorite.lon) }).toString(), favorite.name);
  }

  function handleSelectCandidate(place: Place) {
    loadWeather(new URLSearchParams({ lat: String(place.lat), lon: String(place.lon) }).toString(), placeLabel(place));
  }

  // 候補が出たら、見出しに移動して「どこの天気を見ますか？」を読み上げる
  useEffect(() => {
    if (candidates) candidatesTitle.current?.focus();
  }, [candidates]);

  const selectedDay = weather?.days.find((d) => d.date === selectedDate);
  const isFavorite = weather !== null && favorites.some((f) => isSamePlace(f, weather));

  function handleToggleFavorite() {
    if (!weather) return;
    const favorite = { name: weather.cityName, lat: weather.lat, lon: weather.lon };
    if (isFavorite) removeFavorite(favorite);
    else addFavorite(favorite);
  }

  return (
    <main className="mx-auto w-full max-w-xl flex-1 px-4 py-6 sm:py-10">
      <h1 className="mb-4 text-2xl font-bold">天気予報</h1>

      {/* 検索 */}
      <form onSubmit={handleSearch} className="flex gap-2" role="search">
        <label htmlFor="city" className="sr-only">
          都市名
        </label>
        <input
          id="city"
          type="search"
          value={city}
          onChange={(e) => setCity(e.target.value)}
          placeholder="都市名（例：東京、大阪）"
          enterKeyHint="search"
          className="min-h-11 min-w-0 flex-1 rounded-xl border border-slate-400 bg-white px-3 text-base"
        />
        <button
          type="submit"
          disabled={loading}
          className="min-h-11 shrink-0 rounded-xl bg-blue-700 px-5 text-base font-bold text-white hover:bg-blue-800 disabled:opacity-60"
        >
          検索
        </button>
      </form>

      {/* 現在地 */}
      <button
        type="button"
        onClick={handleCurrentLocation}
        disabled={loading}
        className="mt-2 flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border-2 border-blue-700 bg-white px-4 text-base font-bold text-blue-700 hover:bg-blue-50 disabled:opacity-60"
      >
        <span aria-hidden="true">📍</span>現在地の天気を見る
      </button>

      {/* お気に入り（押すとすぐその都市の天気を出す。✕で削除） */}
      {favorites.length > 0 && (
        <section aria-labelledby="favorites-title" className="mt-4">
          <h2 id="favorites-title" className="mb-2 text-base font-bold">
            <span aria-hidden="true">★ </span>お気に入り
          </h2>
          <ul className="flex flex-wrap gap-2">
            {favorites.map((f) => (
              <li key={`${f.lat},${f.lon}`} className="flex overflow-hidden rounded-xl border-2 border-amber-400 bg-white">
                <button
                  type="button"
                  onClick={() => handleOpenFavorite(f)}
                  disabled={loading}
                  className="min-h-11 max-w-56 truncate px-4 text-base font-bold hover:bg-amber-50 disabled:opacity-60"
                >
                  {f.name}
                </button>
                <button
                  type="button"
                  onClick={() => removeFavorite(f)}
                  aria-label={`${f.name}をお気に入りから削除`}
                  className="min-h-11 min-w-11 border-l-2 border-amber-400 text-base text-slate-700 hover:bg-red-50 hover:text-red-800"
                >
                  <span aria-hidden="true">✕</span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* 読み込み中・エラー */}
      <div className="mt-4" aria-live="polite">
        {loading && (
          <div role="status" className="flex items-center justify-center gap-3 py-6 text-base">
            <span
              aria-hidden="true"
              className="size-8 animate-spin rounded-full border-4 border-slate-300 border-t-blue-700"
            />
            読み込み中…
          </div>
        )}
        {!loading && error && (
          <p role="alert" className="rounded-xl border-2 border-red-300 bg-red-50 p-4 text-base text-red-800">
            <span aria-hidden="true">⚠️ </span>
            {error}
          </p>
        )}
      </div>

      {/* 合いそうな場所が複数あったときの候補 */}
      {!loading && candidates && (
        <section aria-labelledby="candidates-title" className="mt-4 rounded-2xl border-2 border-blue-700 bg-white p-4">
          <h2 id="candidates-title" ref={candidatesTitle} tabIndex={-1} className="text-lg font-bold">
            <span aria-hidden="true">📍 </span>どこの天気を見ますか？
          </h2>
          <ul className="mt-3 flex flex-col gap-2">
            {candidates.map((place) => (
              <li key={`${place.lat},${place.lon}`}>
                <button
                  type="button"
                  onClick={() => handleSelectCandidate(place)}
                  className="flex min-h-11 w-full flex-wrap items-baseline gap-x-2 rounded-xl border-2 border-slate-300 px-4 py-2 text-left text-base hover:border-blue-700 hover:bg-blue-50"
                >
                  <span className="font-bold">{place.name}</span>
                  {place.region && place.region !== place.name && (
                    <span className="text-slate-700">{place.region}</span>
                  )}
                </button>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-base text-slate-700">見つからないときは「那覇市」「府中市 東京」のように、市の名前や都道府県もつけて検索してください。</p>
        </section>
      )}

      {/* 天気の表示とカレンダー */}
      {weather && selectedDay ? (
        <div className={`mt-4 flex flex-col gap-4 ${loading ? "opacity-50" : ""}`}>
          <button
            type="button"
            onClick={handleToggleFavorite}
            aria-pressed={isFavorite}
            className={`flex min-h-11 items-center justify-center gap-2 rounded-xl border-2 px-4 text-base font-bold ${
              isFavorite
                ? "border-amber-500 bg-amber-100 text-amber-900 hover:bg-amber-200"
                : "border-slate-400 bg-white text-slate-800 hover:bg-slate-50"
            }`}
          >
            <span aria-hidden="true">{isFavorite ? "★" : "☆"}</span>
            {isFavorite ? "お気に入りに登録ずみ（押すと外す）" : `${weather.cityName}をお気に入りに追加`}
          </button>
          <WeatherCard cityName={weather.cityName} day={selectedDay} />
          <AdviceCard day={selectedDay} />
          <Calendar
            availableDates={weather.days.map((d) => d.date)}
            selectedDate={selectedDate}
            onSelect={setSelectedDate}
          />
        </div>
      ) : (
        !loading &&
        !error &&
        !candidates && (
          <p className="mt-4 rounded-xl bg-white p-4 text-base text-slate-700">
            都市名を入れて「検索」を押すか、「現在地の天気を見る」を押してください。
          </p>
        )
      )}
    </main>
  );
}
