"use client";

import { QuestionContent } from "@/components/learning/QuestionContent";
import { useEffect, useRef, useState } from "react";
import ResultActions from "./ResultActions";
import { CustomHeader } from "@/components/molecules";
import DonutChart from "@/app/(questionbank)/questionbank/_components/DonutChart";
import StatsCard from "@/app/(questionbank)/questionbank/_components/StatsCard";
import { ReviewExplanation } from "@/app/(questionbank)/questionbank/_components/ReviewPlayerFrame";
import { useWeaknessQuery } from "@/hooks/queries/useWeaknessQuery";
import { useQuestionBookmarks } from "@/hooks/useQuestionBookmarks";
import { aiAnswerOutcome } from "@/lib/learning/reviewClassification";
import { QuestionBookmark } from "./QuestionBookmark";
import WeaknessReviewFeedback from "@/components/learning/WeaknessReviewFeedback";
import type { QuizResultResponse } from "@/types/questionbank";

export default function AiPracticeResult({
  result,
}: {
  result: QuizResultResponse;
}) {
  const [onlyWrong, setOnlyWrong] = useState(false);
  const [reviewRequest, setReviewRequest] = useState(0);
  const explanationsRef = useRef<HTMLElement>(null);
  useEffect(() => {
    if (reviewRequest === 0) return;
    explanationsRef.current?.scrollIntoView({
      behavior: "smooth",
      block: "start",
    });
  }, [reviewRequest]);
  const wrongCount = result.answers.filter(
    (answer) => !answer.isCorrect,
  ).length;
  const weakness = useWeaknessQuery();
  const bookmarks = useQuestionBookmarks("AI");
  const bookmarkedCount = result.answers.filter((a) =>
    bookmarks.data?.has(String(a.questionId)),
  ).length;
  const incorrectCount = result.answers.filter(
    (a) => aiAnswerOutcome(a) === "INCORRECT",
  ).length;
  const unansweredCount = result.answers.filter(
    (a) => aiAnswerOutcome(a) === "UNANSWERED",
  ).length;
  const topics = new Map<string, { total: number; wrong: number }>();
  for (const answer of result.answers) {
    const topic = topics.get(answer.subject) ?? { total: 0, wrong: 0 };
    topic.total++;
    if (
      aiAnswerOutcome(answer) !== "CORRECT" ||
      bookmarks.data?.has(String(answer.questionId))
    )
      topic.wrong++;
    topics.set(answer.subject, topic);
  }
  const weakTopics = [...topics]
    .filter(([, topic]) => topic.wrong > 0)
    .sort((a, b) => b[1].wrong / b[1].total - a[1].wrong / a[1].total);
  return (
    <div className="min-h-dvh bg-white pb-8">
      <CustomHeader
        title={result.type === "REVIEW" ? "약점공략 결과" : "학습 결과"}
        backHref={
          result.type === "REVIEW"
            ? "/learning/weakness"
            : "/questionbank/generate"
        }
      />
      <main className="space-y-6 px-6 py-6">
        <div className="flex justify-center">
          <DonutChart percentage={result.scorePercent} />
        </div>
        <p className="text-sm text-muted-foreground">
          총 문제 {result.questionCount}개
        </p>
        <div className="grid grid-cols-3 gap-3">
          <StatsCard label="정답" value={result.correctCount} color="green" />
          <StatsCard label="오답" value={incorrectCount} color="red" />
          <StatsCard label="미응답" value={unansweredCount} />
        </div>
        <StatsCard
          label="북마크"
          value={
            bookmarks.isPending
              ? "–"
              : bookmarks.isError
                ? "확인 필요"
                : bookmarkedCount
          }
        />
        {bookmarks.isError && (
          <button
            type="button"
            onClick={() => void bookmarks.refetch()}
            className="text-sm text-primary"
          >
            북마크 현황 다시 불러오기
          </button>
        )}
        <section className="space-y-3">
          <h2 className="font-semibold">취약 분야</h2>
          {weakTopics.length ? (
            weakTopics.map(([name, value]) => (
              <div
                key={name}
                className="flex justify-between gap-3 rounded-xl bg-gray-50 p-4 text-sm"
              >
                <span>{name}</span>
                <span className="shrink-0 text-primary">
                  {value.wrong}/{value.total}문제
                </span>
              </div>
            ))
          ) : (
            <p className="text-sm text-muted-foreground">
              이번 학습에서 확인된 약점이 없어요.
            </p>
          )}
        </section>
        <ResultActions
          review={result.type === "REVIEW"}
          wrongCount={wrongCount}
          onReviewWrong={() => {
            setOnlyWrong(true);
            setReviewRequest((request) => request + 1);
          }}
          masteredAvailable={
            !weakness.isError &&
            !!weakness.data?.questions.some((q) => q.status === "MASTERED")
          }
        />
        <section ref={explanationsRef} className="scroll-mt-24 space-y-3">
          <h2 className="font-semibold">
            {onlyWrong ? "이번 세트 오답 해설" : "문제별 해설"}
          </h2>
          <div className="flex gap-2" aria-label="문제 해설 필터">
            {[false, true].map((value) => (
              <button
                key={String(value)}
                type="button"
                aria-pressed={onlyWrong === value}
                onClick={() => setOnlyWrong(value)}
                className={`rounded-full px-4 py-2 text-sm ${onlyWrong === value ? "bg-primary text-white" : "bg-gray-100 text-muted-foreground"}`}
              >
                {value ? "오답·미응답" : "전체 문제"}
              </button>
            ))}
          </div>
          {result.answers
            .map((answer, index) => ({ answer, index }))
            .filter(({ answer }) => !onlyWrong || !answer.isCorrect)
            .map(({ answer, index }) => (
              <details
                key={answer.questionId}
                open={onlyWrong || undefined}
                className="overflow-hidden rounded-xl bg-gray-50"
              >
                <summary className="cursor-pointer p-4 text-sm font-medium">
                  {index + 1}번 문제
                </summary>
                <div className="px-4 pb-3">
                  <QuestionContent
                    heading="h3"
                    stem={answer.content}
                    body={answer.body}
                  />
                </div>
                <div className="px-4 pb-3 text-sm">
                  제출 답안: {answer.userAnswer || "미응답"}
                </div>
                {result.type !== "REVIEW" && (
                  <div className="px-4 pb-3">
                    <QuestionBookmark
                      source="AI"
                      questionId={String(answer.questionId)}
                    />
                  </div>
                )}
                <ReviewExplanation
                  correct={answer.isCorrect}
                  unanswered={aiAnswerOutcome(answer) === "UNANSWERED"}
                  correctAnswer={answer.correctAnswer}
                  explanation={answer.explanation}
                />
                {result.type === "REVIEW" && (
                  <div className="px-4 pb-3">
                    <WeaknessReviewFeedback
                      source="AI"
                      questionId={String(answer.questionId)}
                    />
                  </div>
                )}
              </details>
            ))}
          {onlyWrong && wrongCount === 0 && (
            <p className="rounded-xl bg-gray-50 p-4 text-sm text-muted-foreground">
              이번 세트에 오답·미응답 문제가 없어요.
            </p>
          )}
        </section>
      </main>
    </div>
  );
}
