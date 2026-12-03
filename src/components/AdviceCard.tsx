// 傘の注意と洗濯の目安を出すカード。どちらも「アイコン＋一言」で出し、色だけに頼らない。
// 判定のルールは src/lib/advice.ts に書いている。
import { getLaundryAdvice, getUmbrellaAdvice, LAUNDRY_FROM_HOUR, LAUNDRY_TO_HOUR } from "@/lib/advice";
import type { DayWeather } from "@/lib/weather";

type Props = {
  day: DayWeather;
};

const LAUNDRY_TONES = {
  よく乾く: "border-amber-300 bg-amber-50",
  乾く: "border-lime-300 bg-lime-50",
  部屋干しがおすすめ: "border-slate-300 bg-slate-100",
};

export default function AdviceCard({ day }: Props) {
  const umbrella = getUmbrellaAdvice(day.hours, day.isToday ? day.conditionId : undefined);
  const laundry = getLaundryAdvice(day.hours);

  return (
    <section aria-label="傘と洗濯の目安" className="flex flex-col gap-3">
      {/* ② 傘の注意 */}
      {umbrella.need ? (
        <div className="flex items-start gap-3 rounded-2xl border-2 border-blue-700 bg-blue-50 p-4">
          <span className="text-4xl leading-none" aria-hidden="true">
            ☂️
          </span>
          <div>
            <p className="text-xl font-bold text-blue-900">
              {umbrella.fromHour === null
                ? `いま${umbrella.kind}が降っています`
                : `${umbrella.fromHour}時ごろから${umbrella.kind}`}
              <span className="block">傘を持っていきましょう</span>
            </p>
            {umbrella.hours.length > 0 && (
              <p className="mt-1 text-base text-slate-800">
                降りそうな時間：{umbrella.hours.map((h) => `${h}時`).join("・")}（降水確率 最大 {umbrella.maxPop}%）
              </p>
            )}
          </div>
        </div>
      ) : (
        day.hours.length > 0 && (
          <p className="flex items-center gap-2 px-1 text-base text-slate-700">
            <span aria-hidden="true">🌂</span>傘はいらなそうです
          </p>
        )
      )}

      {/* ③ 洗濯の目安 */}
      {laundry ? (
        <div className={`rounded-2xl border-2 p-4 ${LAUNDRY_TONES[laundry.level]}`}>
          <p className="text-base text-slate-700">
            洗濯の目安（{LAUNDRY_FROM_HOUR}〜{LAUNDRY_TO_HOUR}時）
          </p>
          <p className="mt-1 flex items-center gap-2 text-xl font-bold">
            <span className="text-3xl leading-none" aria-hidden="true">
              {laundry.icon}
            </span>
            {laundry.level}
          </p>
          <p className="mt-1 text-base text-slate-700">{laundry.reasons.join("・")}</p>
          {laundry.windNote && (
            <p className="mt-1 text-base font-bold text-slate-900">
              <span aria-hidden="true">💨 </span>風が強いので、飛ばされないように注意
            </p>
          )}
        </div>
      ) : (
        <p className="px-1 text-base text-slate-700">
          <span aria-hidden="true">👕 </span>
          今日の日中（{LAUNDRY_FROM_HOUR}〜{LAUNDRY_TO_HOUR}時）の予報は終わったため、洗濯の目安は出していません。
        </p>
      )}
    </section>
  );
}
