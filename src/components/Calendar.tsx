// 日付をえらぶカレンダー。予報がある日（今日〜5日先）だけ押せる。
// スマホ幅（360px）でも 1 マスが 44px 以上になるよう、スマホでは外側の余白を付けていない。
import { formatDateJa } from "@/lib/weather";

type Props = {
  availableDates: string[]; // "YYYY-MM-DD"（並び順は古い → 新しい）
  selectedDate: string;
  onSelect: (date: string) => void;
};

const WEEKDAYS = ["日", "月", "火", "水", "木", "金", "土"];
const DAY_MS = 24 * 60 * 60 * 1000;

function toUtc(date: string): number {
  const [y, m, d] = date.split("-").map(Number);
  return Date.UTC(y, m - 1, d);
}

function toDateString(utc: number): string {
  return new Date(utc).toISOString().slice(0, 10);
}

export default function Calendar({ availableDates, selectedDate, onSelect }: Props) {
  if (availableDates.length === 0) return null;

  // 最初の日がある週の日曜 〜 最後の日がある週の土曜までをマス目にする
  const first = toUtc(availableDates[0]);
  const last = toUtc(availableDates[availableDates.length - 1]);
  const start = first - new Date(first).getUTCDay() * DAY_MS;
  const end = last + (6 - new Date(last).getUTCDay()) * DAY_MS;

  const cells: string[] = [];
  for (let t = start; t <= end; t += DAY_MS) cells.push(toDateString(t));

  const startMonth = new Date(first).getUTCMonth() + 1;
  const endMonth = new Date(last).getUTCMonth() + 1;
  const year = new Date(first).getUTCFullYear();
  const title = startMonth === endMonth ? `${year}年${startMonth}月` : `${year}年${startMonth}月〜${endMonth}月`;
  const today = availableDates[0];

  return (
    <section aria-labelledby="calendar-title" className="sm:rounded-2xl sm:border sm:border-slate-200 sm:bg-white sm:p-4">
      <h2 id="calendar-title" className="mb-2 text-lg font-bold">
        日付をえらぶ <span className="font-normal text-slate-600">（{title}）</span>
      </h2>

      <div className="grid grid-cols-7 gap-0.5 text-center" role="group" aria-label="予報の日付">
        {WEEKDAYS.map((w, i) => (
          <div
            key={w}
            aria-hidden="true"
            className={`py-1 ${i === 0 ? "text-red-700" : i === 6 ? "text-blue-700" : "text-slate-600"}`}
          >
            {w}
          </div>
        ))}

        {cells.map((date) => {
          const enabled = availableDates.includes(date);
          const selected = date === selectedDate;
          const day = Number(date.slice(8, 10));
          return (
            <button
              key={date}
              type="button"
              disabled={!enabled}
              aria-pressed={selected}
              aria-label={`${formatDateJa(date)}${date === today ? "（今日）" : ""}`}
              onClick={() => onSelect(date)}
              className={[
                "flex min-h-11 w-full flex-col items-center justify-center rounded-lg text-base",
                selected
                  ? "bg-blue-700 font-bold text-white"
                  : enabled
                    ? "border border-slate-300 bg-white hover:bg-blue-50 active:bg-blue-100"
                    : "cursor-not-allowed text-slate-400",
                date === today && !selected ? "ring-2 ring-blue-700 ring-inset" : "",
              ].join(" ")}
            >
              {day}
            </button>
          );
        })}
      </div>
      <p className="mt-2 text-base text-slate-600">選べるのは今日から5日先までです。</p>
    </section>
  );
}
