// えらんだ日の天気を出すカード。天気は「アイコン＋文字＋色」の3つで表す。
import { formatDateJa, getCondition, type DayWeather } from "@/lib/weather";

type Props = {
  cityName: string;
  day: DayWeather;
};

export default function WeatherCard({ cityName, day }: Props) {
  const condition = getCondition(day.conditionId, day.isNight);

  return (
    <section aria-labelledby="weather-title" className={`rounded-2xl border-2 p-4 sm:p-6 ${condition.tone}`}>
      <h2 id="weather-title" className="text-lg font-bold break-words">
        {cityName}
        <span className="block font-normal text-slate-700">
          {formatDateJa(day.date)}
          {day.isToday ? "（今日・いまの天気）" : "の予報"}
        </span>
      </h2>

      <div className="mt-3 flex items-center gap-4">
        <span className="text-6xl leading-none" aria-hidden="true">
          {condition.icon}
        </span>
        <div>
          <p className="text-3xl font-bold">{condition.label}</p>
          {day.temp !== null && (
            <p className="text-2xl">
              いま <span className="font-bold">{day.temp}℃</span>
            </p>
          )}
        </div>
      </div>

      <dl className="mt-4 grid grid-cols-2 gap-2 text-base">
        <div className="rounded-xl bg-white/80 p-3">
          <dt className="text-slate-700">最高 / 最低</dt>
          <dd className="text-xl font-bold">
            <span className="text-red-700">{day.tempMax}℃</span>
            {" / "}
            <span className="text-blue-700">{day.tempMin}℃</span>
          </dd>
        </div>
        <div className="rounded-xl bg-white/80 p-3">
          <dt className="text-slate-700">降水確率</dt>
          <dd className="text-xl font-bold">☂️ {day.pop}%</dd>
        </div>
        <div className="rounded-xl bg-white/80 p-3">
          <dt className="text-slate-700">湿度</dt>
          <dd className="text-xl font-bold">💧 {day.humidity}%</dd>
        </div>
      </dl>

      {day.isToday && (
        <p className="mt-3 text-base text-slate-700">今日の最高・最低と降水確率は、このあとの予報もふくめた値です。</p>
      )}
    </section>
  );
}
