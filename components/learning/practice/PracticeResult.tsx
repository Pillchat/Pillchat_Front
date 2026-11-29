"use client";
import { useWeaknessQuery } from "@/hooks/queries/useWeaknessQuery";
import { useQuestionBookmarks } from "@/hooks/useQuestionBookmarks";
import { isUnansweredOutcome } from "@/lib/learning/reviewClassification";
import { QuestionBookmark } from "@/components/learning/QuestionBookmark";
import { QuestionContent } from "@/components/learning/QuestionContent";
import WeaknessReviewFeedback from "@/components/learning/WeaknessReviewFeedback";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import ResultActions from "@/components/learning/ResultActions";
import { Trophy } from "lucide-react";
import { AppShell, PracticeHeader } from "@/components/molecules";
import type { LearningSession } from "@/hooks/useLearningSession";
import { SessionFeedback } from "./SessionFeedback";
import { TutorialButton } from "@/components/learning/TutorialButton";
import { choiceExplanations } from "@/lib/learning/presentation";
export function PracticeResult({
  session: s,
  onTutorial,
}: {
  session: LearningSession;
  onTutorial: () => void;
}) {
  const weakness = useWeaknessQuery();
  const bookmarks = useQuestionBookmarks(s.source);
  const [onlyWrong, setOnlyWrong] = useState(true);
  const [explanationsOpen, setExplanationsOpen] = useState(false);
  const [reviewRequest, setReviewRequest] = useState(0);
  const explanationsRef = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    if (reviewRequest === 0) return;
    explanationsRef.current?.scrollIntoView({
      behavior: "smooth",
      block: "start",
    });
  }, [reviewRequest]);
  if (!s.result) return null;
  const result = s.result;
  const wrongCount = result.questions.filter(
    (item) => item.grade.outcome !== "CORRECT",
  ).length;
  const reviewWrong = () => {
    setOnlyWrong(true);
    setExplanationsOpen(true);
    setReviewRequest((request) => request + 1);
  };
  const cbt = s.source === "CBT";
  const wrongOnly = cbt || onlyWrong;
  const groups = Object.entries(
    result.questions.reduce<Record<string, { correct: number; total: number }>>(
      (acc, item) => {
        const group = (acc[
          item.question.topicName || item.question.subjectName
        ] ??= {
          correct: 0,
          total: 0,
        });
        group.total++;
        if (item.grade.outcome === "CORRECT") group.correct++;
        return acc;
      },
      {},
    ),
  );
  const bookmarkedCount = result.questions.filter((item) =>
    bookmarks.data?.has(item.question.sourceQuestionVersionId),
  ).length;
  const incorrectCount = result.questions.filter(
    (item) => item.grade.outcome === "INCORRECT",
  ).length;
  const unansweredCount = result.questions.filter((item) =>
    isUnansweredOutcome(item.grade.outcome),
  ).length;
  const body = (
    <>
      <SessionFeedback session={s} />
      <main
        className={
          cbt
            ? "mx-auto max-w-[960px] px-4 pb-8 pt-8 sm:px-6"
            : "px-6 py-6 md:px-10 md:py-8"
        }
      >
        {cbt ? (
          <>
            <p className="text-sm font-bold text-primary">
              {s.attempt?.mode === "FULL" ? "전체 실전 종합 결과" : "교시 결과"}
            </p>
            <h1 className="mt-2 text-2xl font-extrabold text-primary sm:text-3xl">
              연습을 완료했어요
            </h1>
          </>
        ) : (
          <section>
            <p className="flex items-center gap-2 text-[13px] text-muted-foreground">
              <Trophy
                aria-hidden="true"
                strokeWidth={1.5}
                className="size-5 text-brand"
              />
              학습 완료
            </p>
            <div className="mt-3 flex flex-wrap items-baseline justify-between gap-3">
              <h1 className="text-[22px] font-bold leading-8 tracking-[-0.6px]">
                이번 학습을 마쳤어요
              </h1>
              <strong className="text-[28px] font-bold tabular-nums text-brand">
                {result.score}
                <span className="ml-1 text-sm font-normal text-muted-foreground">
                  점
                </span>
              </strong>
            </div>
            <p className="mt-2 text-[13px] text-muted-foreground">
              {result.counts.total}문제 중 {result.counts.correct}문제를
              맞혔어요.
            </p>
          </section>
        )}
        <section
          className={cbt ? "mt-6 rounded-2xl bg-accent p-6" : "mt-6 py-2"}
        >
          {cbt && (
            <div className="flex items-end justify-between">
              <strong className="text-4xl font-extrabold text-primary">
                {result.score}점
              </strong>
              <span className="text-sm text-muted-foreground">
                총 {result.counts.total}문항
              </span>
            </div>
          )}
          <div
            className={
              cbt
                ? "mt-6 grid grid-cols-2 gap-2 sm:grid-cols-4"
                : "grid grid-cols-4 gap-2"
            }
          >
            {[
              ["정답", result.counts.correct, "text-green-600"],
              ["오답", incorrectCount, "text-red-500"],
              ["미응답", unansweredCount, "text-muted-foreground"],
              [
                "북마크",
                bookmarks.isPending || bookmarks.isError
                  ? "–"
                  : bookmarkedCount,
                cbt ? "text-primary" : "text-brand",
              ],
            ].map(([label, value, color]) => (
              <div
                key={label}
                className={
                  cbt ? "rounded-xl p-3 text-center" : "py-2 text-center"
                }
              >
                <strong className={`text-xl font-bold ${color}`}>
                  {value}
                </strong>
                <span className="mt-1 block text-xs text-muted-foreground">
                  {label}
                </span>
              </div>
            ))}
          </div>
        </section>
        {groups.length > 0 && (
          <section className={cbt ? "mt-7 rounded-2xl bg-gray-50 p-5" : "mt-7"}>
            <h2 className="font-bold">세부주제별 결과</h2>
            <div className="mt-4 space-y-4">
              {groups.map(([subject, counts]) => (
                <div key={subject}>
                  <div className="flex items-start justify-between gap-3 text-sm">
                    <span className="min-w-0 font-semibold">{subject}</span>
                    <span
                      className={`shrink-0 font-semibold ${cbt ? "text-primary" : "text-brand"}`}
                    >
                      {counts.correct}/{counts.total}
                    </span>
                  </div>
                  <div
                    className={`mt-2 overflow-hidden rounded-full ${cbt ? "h-2 bg-gray-100" : "h-1 bg-muted"}`}
                  >
                    <div
                      className={`h-full rounded-full ${cbt ? "bg-primary" : "bg-brand"}`}
                      style={{
                        width: `${counts.total ? (counts.correct / counts.total) * 100 : 0}%`,
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}
        <p className="my-4 text-center text-sm text-muted-foreground">
          정답률 {result.score}% · 틀린 문제는 약점공략에서 다시 풀어요.
        </p>
        <ResultActions
          compact={!cbt}
          review={s.attempt?.mode === "REVIEW"}
          wrongCount={wrongCount}
          onReviewWrong={reviewWrong}
          masteredAvailable={
            !weakness.isError &&
            !!weakness.data?.questions.some((q) => q.status === "MASTERED")
          }
        />
        {cbt && (
          <Link
            href="/learning/history"
            className="mt-4 inline-flex min-h-11 items-center text-sm font-semibold text-primary underline"
          >
            전체 학습 보기
          </Link>
        )}
        <details
          ref={explanationsRef}
          open={explanationsOpen}
          onToggle={(event) => setExplanationsOpen(event.currentTarget.open)}
          className={
            cbt
              ? "mt-5 scroll-mt-24 rounded-xl bg-gray-50 p-4"
              : "mt-5 scroll-mt-24"
          }
        >
          <summary className="min-h-11 cursor-pointer py-3 text-sm font-semibold">
            {cbt ? "오답·미응답 해설" : "문제별 해설"}
          </summary>
          <section className="mt-5 space-y-4">
            {!cbt && (
              <div className="flex gap-2">
                {[true, false].map((value) => (
                  <button
                    key={String(value)}
                    type="button"
                    onClick={() => setOnlyWrong(value)}
                    aria-pressed={onlyWrong === value}
                    className={`min-h-11 rounded-lg px-3 py-2 text-sm ${onlyWrong === value ? "bg-brandSecondary text-brand dark:bg-brand/15 dark:text-primary-800" : "text-muted-foreground"}`}
                  >
                    {value ? "오답·미응답" : "전체 문제"}
                  </button>
                ))}
              </div>
            )}
            {result.questions
              .filter((item) => !wrongOnly || item.grade.outcome !== "CORRECT")
              .map((item) => (
                <article
                  key={item.question.attemptQuestionId}
                  className={cbt ? "rounded-2xl bg-white p-5" : "py-4"}
                >
                  <p
                    className={`text-xs ${cbt ? "text-primary" : "text-brand"}`}
                  >
                    {item.question.subjectName}
                  </p>
                  {cbt ? (
                    <h3 className="mt-3 whitespace-pre-wrap font-bold">
                      {item.question.stem}
                    </h3>
                  ) : (
                    <div className="mt-3">
                      <QuestionContent
                        stem={item.question.stem}
                        referenceContent={item.question.referenceContent}
                        referencePosition="after"
                        heading="h3"
                      />
                    </div>
                  )}
                  {s.attempt?.mode === "REVIEW" ? (
                    <WeaknessReviewFeedback
                      source={s.source}
                      questionId={item.question.sourceQuestionVersionId}
                      disabled={s.disabled}
                    />
                  ) : (
                    <QuestionBookmark
                      source={s.source}
                      questionId={item.question.sourceQuestionVersionId}
                      disabled={s.disabled}
                    />
                  )}
                  {cbt && item.question.referenceContent && (
                    <p className="mt-3 whitespace-pre-wrap rounded-xl bg-muted p-3">
                      {item.question.referenceContent}
                    </p>
                  )}
                  {item.question.media?.map(
                    (m, i) =>
                      (m.url ?? m.downloadUrl) && (
                        <img
                          key={i}
                          src={m.url ?? m.downloadUrl}
                          alt={m.alt ?? "문항 자료"}
                          className="mt-3 max-w-full"
                        />
                      ),
                  )}
                  <div className="mt-4 space-y-2">
                    {item.question.choices.map((choice, i) => (
                      <p
                        key={choice.choiceId}
                        className={
                          cbt
                            ? `whitespace-pre-wrap rounded-xl p-3 text-sm ${choice.choiceId === item.grade.correctChoiceId ? "bg-green-50" : choice.choiceId === item.answer.selectedChoiceId ? "bg-red-50" : "bg-gray-50"}`
                            : `whitespace-pre-wrap py-2 text-sm leading-6 ${choice.choiceId === item.grade.correctChoiceId ? "font-semibold text-green-700 dark:text-green-300" : choice.choiceId === item.answer.selectedChoiceId ? "text-red-700 dark:text-red-300" : "text-muted-foreground"}`
                        }
                      >
                        {i + 1}. {choice.text}
                      </p>
                    ))}
                  </div>
                  <div
                    className={cbt ? "mt-4 rounded-xl bg-gray-50 p-4" : "mt-4"}
                  >
                    <p className="font-bold">정답 해설</p>
                    <p className="mt-2 whitespace-pre-wrap text-sm leading-6">
                      {item.grade.explanation}
                    </p>
                    {choiceExplanations(item.question, item.grade).map(
                      (choice) => (
                        <p
                          key={choice.choiceId}
                          className="mt-2 whitespace-pre-wrap text-xs text-muted-foreground"
                        >
                          {choice.number}. {choice.explanation}
                        </p>
                      ),
                    )}
                  </div>
                </article>
              ))}
            {wrongOnly && wrongCount === 0 && (
              <p className="py-6 text-center text-sm text-muted-foreground">
                오답·미응답 문제가 없습니다.
              </p>
            )}
          </section>
        </details>
      </main>
    </>
  );
  return cbt ? (
    <div className="min-h-dvh bg-white">
      <PracticeHeader
        title={s.attempt?.mode === "REVIEW" ? "약점공략 결과" : "CBT 학습 결과"}
        onBack={() => void s.leave()}
        rightSlot={<TutorialButton onClick={onTutorial} />}
      />
      {body}
    </div>
  ) : (
    <AppShell
      className="learning-brand-palette bg-background"
    >
      <PracticeHeader
        separator={false}
        className="bg-background"
        title={s.attempt?.mode === "REVIEW" ? "약점공략 결과" : "전문검수문제"}
        onBack={() => void s.leave()}
        rightSlot={<TutorialButton onClick={onTutorial} />}
      />
      {body}
    </AppShell>
  );
}
