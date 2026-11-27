import { Play } from "lucide-react";
import HomeFeatureAction from "./HomeFeatureAction";
import type { DashboardAttempt } from "@/lib/learning/dashboard";
import {
  learningDisplayTitle,
  learningSourceLabel,
} from "@/lib/learning/attemptLabels";

export default function HomeResumeLearning({
  attempt,
  onClick,
}: {
  attempt: DashboardAttempt;
  onClick: () => void;
}) {
  const displayTitle = learningDisplayTitle(attempt.source, attempt.title);
  const sourceLabel = learningSourceLabel(attempt.source, attempt.title);
  const subject = attempt.subject?.trim();
  const specificSubject =
    subject && !["여러 과목", "전체 과목"].includes(subject) ? subject : null;
  const detail = sourceLabel
    ? displayTitle
    : attempt.topic?.trim() || specificSubject;
  const context = Array.from(
    new Set(
      [displayTitle, attempt.subject, attempt.topic, sourceLabel].filter(
        Boolean,
      ),
    ),
  ).join(" · ");
  return (
    <HomeFeatureAction
      title="풀던 문제를 마저 풀어요"
      description={
        <>
          {detail && <>{detail} · </>}
          <span className="whitespace-nowrap tabular-nums">
            {attempt.answeredCount}/{attempt.questionCount}문제
          </span>
        </>
      }
      icon={
        <Play
          aria-hidden="true"
          fill="currentColor"
          strokeWidth={1.5}
          className="size-6"
        />
      }
      action="이어서"
      primary
      onClick={onClick}
      aria-label={`이어서 풀기, ${context}, 응답 ${attempt.answeredCount}/${attempt.questionCount}문제`}
    />
  );
}
