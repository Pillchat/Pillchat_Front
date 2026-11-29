"use client";

import { Play } from "@/components/home/icons";
import HomeFeatureAction from "@/components/home/HomeFeatureAction";
import type { DashboardAttempt } from "@/lib/learning/dashboard";
import {
  learningDisplayTitle,
  learningSourceLabel,
} from "@/lib/learning/attemptLabels";

export default function ResumeLearningCard({
  attempt,
  onClick,
}: {
  attempt: DashboardAttempt;
  onClick: () => void;
}) {
  const percentage = attempt.questionCount
    ? Math.min(
        100,
        Math.max(
          0,
          Math.round((attempt.answeredCount / attempt.questionCount) * 100),
        ),
      )
    : 0;
  return (
    <div>
      <HomeFeatureAction
        primary
        action="이어서"
        icon={
          <Play
            aria-hidden="true"
            className="size-7 text-brand"
            strokeWidth={1.5}
          />
        }
        title={learningDisplayTitle(attempt.source, attempt.title)}
        description={
          <>
            <span>
              {attempt.topic ||
                attempt.subject ||
                learningSourceLabel(attempt.source, attempt.title)}
            </span>
            {" · "}
            <span className="whitespace-nowrap tabular-nums">
              {attempt.answeredCount}/{attempt.questionCount}문제
            </span>
            <span className="sr-only">
              {" "}
              · 응답 {attempt.answeredCount}/{attempt.questionCount}문제 ·
              진행률 {percentage}%
            </span>
          </>
        }
        onClick={onClick}
      />
    </div>
  );
}
