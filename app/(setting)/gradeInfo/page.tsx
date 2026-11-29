"use client";

import { PracticeHeader } from "@/components/molecules/PracticeHeader";
import { screenUI } from "@/components/ui/screen-styles";

const grades = [
  {
    days: "1일",
    title: "첫 출석을 시작했어요!",
    condition: "누적 출석 1일 이상",
  },
  {
    days: "20일",
    title: "차곡차곡 20일 출석을 쌓았어요!",
    condition: "누적 출석 20일 이상",
  },
  {
    days: "50일",
    title: "50일 연속으로 출석했어요!",
    condition: "연속 출석 50일 이상",
  },
  {
    days: "100일",
    title: "100일 연속으로 출석했어요!",
    condition: "연속 출석 100일 이상",
  },
  {
    days: "365일",
    title: "365일 연속으로 출석했어요!",
    condition: "연속 출석 365일 이상",
  },
];

export default function GradeInfo() {
  return (
    <div className="learning-brand-palette mx-auto min-h-dvh w-full max-w-app bg-background">
      <PracticeHeader title="등급 상세정보" separator={false} />
      <main className={screenUI.content}>
        <h1 className={screenUI.title}>꾸준한 출석이 쌓여요</h1>
        <p className={screenUI.description}>
          출석일에 따라 새로운 등급을 받아요.
        </p>
        <dl className="mt-6">
          {grades.map((grade) => (
            <div
              key={grade.days}
              className="grid min-h-24 grid-cols-[64px_minmax(0,1fr)] items-center gap-4 py-4"
            >
              <dt className="text-[20px] font-semibold tabular-nums tracking-[-0.5px] text-brand">
                {grade.days}
              </dt>
              <dd>
                <p className={screenUI.rowTitle}>{grade.title}</p>
                <p className={screenUI.rowDescription}>{grade.condition}</p>
              </dd>
            </div>
          ))}
        </dl>
      </main>
    </div>
  );
}
