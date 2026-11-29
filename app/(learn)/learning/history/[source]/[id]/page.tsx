"use client";
import { Suspense, use, useState } from "react";
import { useSearchParams } from "next/navigation";
import { PracticeHeader } from "@/components/molecules/PracticeHeader";
import { Button } from "@/components/ui/button";
import {
  HISTORY_DETAIL_FILTERS,
  historyAccuracy,
  historyReturnHref,
  type HistoryDetailFilter,
} from "@/lib/learning/history";
import { useLearningHistoryDetail } from "@/hooks/queries/useLearningHistory";
import { historyAnswerLabel } from "@/lib/learning/answer-labels";
import { learningDisplayTitle } from "@/lib/learning/attemptLabels";
import { QuestionBookmark } from "@/components/learning/QuestionBookmark";
import { QuestionContent } from "@/components/learning/QuestionContent";
import { useQuestionBookmarks } from "@/hooks/useQuestionBookmarks";
import { isUnansweredOutcome } from "@/lib/learning/reviewClassification";
import type { ReviewSource } from "@/types/review";
export default function HistoryDetailPage({
  params,
}: {
  params: Promise<{ source: string; id: string }>;
}) {
  return (
    <Suspense
      fallback={<p className="px-6 py-6">결과와 해설을 불러오는 중이에요.</p>}
    >
      <HistoryDetailContent params={params} />
    </Suspense>
  );
}
function HistoryDetailContent({
  params,
}: {
  params: Promise<{ source: string; id: string }>;
}) {
  const { source, id } = use(params);
  const searchParams = useSearchParams();
  const [filter, setFilter] = useState<HistoryDetailFilter>("all");
  const query = useLearningHistoryDetail(source, id, "all");
  const bookmarks = useQuestionBookmarks(source as ReviewSource);
  const questions = query.data?.questions.filter(
    (q) =>
      filter === "all" ||
      (filter === "correct" && q.outcome === "CORRECT") ||
      (filter === "wrong" && q.outcome === "INCORRECT") ||
      (filter === "unanswered" && isUnansweredOutcome(q.outcome)) ||
      (filter === "bookmarked" && bookmarks.data?.has(q.questionId)),
  );
  return (
    <div className="mx-auto min-h-dvh w-full max-w-app bg-white">
      <PracticeHeader
        title="학습 기록 상세"
        backHref={historyReturnHref(searchParams.get("returnTo"))}
        separator={false}
      />
      <main className="space-y-6 px-6 py-6" aria-busy={query.isPending}>
        {query.data && (
          <section>
            <h1 className="text-headline-medium">
              {learningDisplayTitle(
                query.data.attempt.source,
                query.data.attempt.title,
              )}
            </h1>
            <p className="mt-2 text-body-medium">
              총 {query.data.attempt.questionCount}문제 · 정답{" "}
              {query.data.attempt.correctCount} · 오답{" "}
              {
                query.data.questions.filter((q) => q.outcome === "INCORRECT")
                  .length
              }{" "}
              · 미응답{" "}
              {
                query.data.questions.filter((q) =>
                  isUnansweredOutcome(q.outcome),
                ).length
              }{" "}
              · 북마크{" "}
              {bookmarks.isError || !bookmarks.data
                ? "–"
                : query.data.questions.filter((q) =>
                    bookmarks.data?.has(q.questionId),
                  ).length}{" "}
              · 정답률 {historyAccuracy(query.data.attempt)}%
            </p>
          </section>
        )}
        <div className="flex flex-wrap gap-2">
          {Object.entries(HISTORY_DETAIL_FILTERS).map(([key, label]) => (
            <Button
              key={key}
              aria-pressed={filter === key}
              variant={filter === key ? "default" : "ghost"}
              className={
                filter === key ? undefined : "bg-gray-100 text-muted-foreground"
              }
              disabled={
                key === "bookmarked" && (!bookmarks.data || bookmarks.isError)
              }
              onClick={() => setFilter(key as HistoryDetailFilter)}
            >
              {label}
            </Button>
          ))}
        </div>
        {query.isPending && (
          <p role="status">결과와 해설을 불러오는 중이에요.</p>
        )}
        {query.isError && (
          <p role="alert">
            완료한 학습 기록을 확인하지 못했어요.{" "}
            <button className="underline" onClick={() => void query.refetch()}>
              다시 시도
            </button>
          </p>
        )}
        {bookmarks.isError && (
          <p role="alert">
            북마크를 확인하지 못했어요.{" "}
            <button
              type="button"
              className="underline"
              onClick={() => void bookmarks.refetch()}
            >
              다시 불러오기
            </button>
          </p>
        )}
        {questions?.length === 0 &&
          !(filter === "bookmarked" && bookmarks.isError) && (
            <p className="rounded-xl bg-accent p-4">
              표시할 문제가 없어요. 다른 조건을 선택해주세요.
            </p>
          )}
        {questions?.map((q, index) => (
          <article
            key={q.questionId}
            className="space-y-3 rounded-xl bg-gray-50 p-4"
          >
            <p className="text-body-small text-primary">
              {[q.subject, q.topic].filter(Boolean).join(" · ")}
            </p>
            {source === "HANDCRAFTED" ? (
              <QuestionContent
                stem={`${index + 1}. ${q.content}`}
                referenceContent={q.referenceContent}
                referencePosition="after"
                heading="h2"
              />
            ) : (
              <h2 className="whitespace-pre-wrap text-title-large">
                {index + 1}. {q.content}
              </h2>
            )}
            {source !== "HANDCRAFTED" && q.referenceContent && (
              <p className="whitespace-pre-wrap rounded-xl bg-accent p-3 text-body-medium">
                {q.referenceContent}
              </p>
            )}
            {q.media?.map(
              (media, i) =>
                media.url && (
                  <img
                    key={i}
                    src={media.url}
                    alt={`문항 자료 ${i + 1}`}
                    className="max-w-full"
                  />
                ),
            )}
            <p className="text-body-medium">
              {q.outcome === "CORRECT"
                ? "정답"
                : q.outcome === "INCORRECT"
                  ? "오답"
                  : q.outcome === "REVEALED"
                    ? "미응답 · 정답 확인"
                    : "미응답"}
              {bookmarks.data?.has(q.questionId) ? " · 북마크" : ""}
            </p>
            <div className="space-y-2">
              {q.choices.map((choice, n) => (
                <div
                  key={choice.id}
                  className={`rounded-xl p-3 text-body-medium ${choice.id === q.correctAnswer ? "bg-primary-980" : "bg-white"}`}
                >
                  <p>
                    {n + 1}. {choice.text}
                    {choice.id === q.userAnswer ? " (내 답안)" : ""}
                  </p>
                  {choice.explanation && (
                    <p className="mt-2 whitespace-pre-wrap text-muted-foreground">
                      {choice.explanation}
                    </p>
                  )}
                </div>
              ))}
            </div>
            <p className="text-body-medium">
              내 답안: {historyAnswerLabel(q.choices, q.userAnswer) ?? "미응답"}
              {" · "}정답:{" "}
              {historyAnswerLabel(q.choices, q.correctAnswer) ?? "–"}
            </p>
            <div className="whitespace-pre-wrap rounded-xl bg-accent p-4 text-body-medium">
              <strong>전체 해설</strong>
              <p className="mt-2">{q.explanation || "등록된 해설이 없어요."}</p>
            </div>
            <QuestionBookmark
              source={source as ReviewSource}
              questionId={q.questionId}
            />
          </article>
        ))}
      </main>
    </div>
  );
}
