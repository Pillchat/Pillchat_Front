import type { LearningDashboard, LearningWeek } from "@/lib/learning/dashboard";

const weekdays = ["월", "화", "수", "목", "금", "토", "일"];

export default function HomeWeeklyReport({
  today,
  weekly,
  pending,
  isError,
}: {
  today?: Pick<LearningDashboard, "solvedCount" | "correctCount">;
  weekly?: LearningWeek;
  pending: boolean;
  isError: boolean;
}) {
  const maximum = Math.max(
    1,
    ...(weekly?.days.map((day) => day.solvedCount) ?? []),
  );
  const accuracy = weekly?.solvedCount
    ? Math.round((weekly.correctCount / weekly.solvedCount) * 100)
    : undefined;
  const todayAccuracy = today?.solvedCount
    ? Math.round((today.correctCount / today.solvedCount) * 100)
    : undefined;
  const weekEnd = weekly?.days.at(-1)?.date;
  const endLabel = weekEnd?.startsWith(weekly?.weekStart.slice(0, 4) ?? "")
    ? weekEnd.slice(5).replace("-", ".")
    : weekEnd?.replaceAll("-", ".");
  const dateRange = weekly
    ? `${weekly.weekStart.replaceAll("-", ".")}${endLabel ? ` – ${endLabel}` : "부터"}`
    : undefined;
  return (
    <section aria-labelledby="learning-record-title" aria-busy={pending}>
      <h2 id="learning-record-title" className="sr-only">
        오늘의 학습 현황과 주간 리포트
      </h2>
      <table className="w-full table-fixed text-right text-sm tabular-nums">
        <thead className="text-xs leading-5 text-muted-foreground">
          <tr>
            <th scope="col" className="w-1/5 font-normal">
              <span className="sr-only">기간</span>
            </th>
            <th scope="col" className="font-normal">
              푼 문제
            </th>
            <th scope="col" className="font-normal">
              맞힌 문제
            </th>
            <th scope="col" className="font-normal">
              정답률
            </th>
          </tr>
        </thead>
        <tbody>
          {[
            {
              label: "오늘",
              count: today?.solvedCount,
              correct: today?.correctCount,
              rate: todayAccuracy,
            },
            {
              label: "이번 주",
              count: weekly?.solvedCount,
              correct: weekly?.correctCount,
              rate: accuracy,
            },
          ].map(({ label, count, correct, rate }) => (
            <tr key={label}>
              <th scope="row" className="py-3 text-left font-medium">
                {label}
              </th>
              <td className="py-3 font-semibold">
                {count ?? "–"}
                {count != null && (
                  <span className="ml-0.5 text-xs font-normal text-muted-foreground">
                    문제
                  </span>
                )}
              </td>
              <td className="py-3 font-semibold">
                {correct ?? "–"}
                {correct != null && (
                  <span className="ml-0.5 text-xs font-normal text-muted-foreground">
                    문제
                  </span>
                )}
              </td>
              <td className="py-3 font-semibold">
                {rate ?? "–"}
                {rate != null && "%"}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {weekly ? (
        <div className="mt-4">
          <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
            <h3 id="weekly-report-title" className="text-sm font-medium">
              이번 주 학습
            </h3>
            <p className="text-xs leading-5 text-muted-foreground">
              {dateRange}
            </p>
          </div>
          <ul
            className="grid grid-cols-7 gap-2"
            aria-label="요일별 학습 문제 수"
          >
            {weekly.days.map((day, index) => (
              <li
                key={day.date}
                className="min-w-0 text-center"
                aria-label={`${day.date} ${weekdays[index]}요일 ${day.solvedCount}문제`}
              >
                {weekly.solvedCount > 0 ? (
                  <>
                    <div
                      aria-hidden="true"
                      className="flex h-[58px] flex-col items-center justify-end gap-1"
                    >
                      <span className="text-xs tabular-nums leading-4">
                        {day.solvedCount}
                      </span>
                      <div
                        className="w-full max-w-[22px] rounded-t bg-brand"
                        style={{
                          height: `${(day.solvedCount / maximum) * 38}px`,
                        }}
                      />
                    </div>
                    <span
                      aria-hidden="true"
                      className="mt-1 block text-xs leading-4 text-muted-foreground"
                    >
                      {weekdays[index]}
                    </span>
                  </>
                ) : (
                  <span
                    aria-hidden="true"
                    className="flex flex-col items-center gap-1 tabular-nums"
                  >
                    <span className="text-xs leading-4 text-muted-foreground">
                      {weekdays[index]}
                    </span>
                    <span className="text-xs font-medium leading-4">0</span>
                  </span>
                )}
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <p className="mt-3 py-2 text-body-medium text-muted-foreground">
          {pending
            ? "이번 주 학습 기록을 불러오는 중이에요."
            : isError
              ? "주간 학습 기록을 확인하지 못했어요."
              : "주간 학습 기록을 준비하고 있어요."}
        </p>
      )}
    </section>
  );
}
