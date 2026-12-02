"use client";

// 天気予報アプリの画面。
// 検索・現在地ボタン・カレンダー・天気の表示、の4つだけを置いている。
// 天気のデータは自分のサーバーの /api/weather から受け取る（API キーはブラウザに来ない）。
import { useRef, useState, type FormEvent } from "react";
import Calendar from "@/components/Calendar";
import WeatherCard from "@/components/WeatherCard";
import type { WeatherError, WeatherResponse } from "@/lib/weather";

export default function Home() {
  const [city, setCity] = useState("");
  const [weather, setWeather] = useState<WeatherResponse | null>(null);
  const [selectedDate, setSelectedDate] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  // 連続で押されたとき、古い結果で上書きしないための番号
  const requestId = useRef(0);

  async function loadWeather(query: string) {
    const id = ++requestId.current;
    setLoading(true);
    setError("");
    try {
      const res = await fetch(`/api/weather?${query}`);
      const data = (await res.json()) as WeatherResponse | WeatherError;
      if (id !== requestId.current) return;
      if (!res.ok || "message" in data) {
        setError("message" in data ? data.message : "天気を取得できませんでした。");
        return;
      }
      setWeather(data);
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

  const selectedDay = weather?.days.find((d) => d.date === selectedDate);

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

      {/* 天気の表示とカレンダー */}
      {weather && selectedDay ? (
        <div className={`mt-4 flex flex-col gap-4 ${loading ? "opacity-50" : ""}`}>
          <WeatherCard cityName={weather.cityName} day={selectedDay} />
          <Calendar
            availableDates={weather.days.map((d) => d.date)}
            selectedDate={selectedDate}
            onSelect={setSelectedDate}
          />
        </div>
      ) : (
        !loading &&
        !error && (
          <p className="mt-4 rounded-xl bg-white p-4 text-base text-slate-700">
            都市名を入れて「検索」を押すか、「現在地の天気を見る」を押してください。
          </p>
        )
      )}
    </main>
  );
}
