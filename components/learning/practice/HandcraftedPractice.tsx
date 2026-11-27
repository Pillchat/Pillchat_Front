"use client";
import { ConfusionToggle } from "@/components/learning/ConfusionToggle";
import WeaknessReviewFeedback from "@/components/learning/WeaknessReviewFeedback";

import { TutorialButton } from "@/components/learning/TutorialButton";
import { useState } from "react";
import { useNativeBack } from "@/hooks/useNativeBack";
import { useWeaknessQuery } from "@/hooks/queries/useWeaknessQuery";
import { PracticeResult } from "./PracticeResult";
import { Bookmark, BookmarkCheck, Check, X, CircleHelp } from "lucide-react";
import { AppShell, PracticeHeader } from "@/components/molecules";
import { LoadingIndicator } from "@/components/atoms/LoadingIndicator";
import type { LearningSession } from "@/hooks/useLearningSession";
import HandcraftedTutorial from "@/app/(questionbank)/questionbank/handcrafted/_components/HandcraftedTutorial";
import { SessionFeedback } from "./SessionFeedback";
import HandcraftedSetup from "./HandcraftedSetup";
import { choiceExplanations } from "@/lib/learning/presentation";
export default function HandcraftedPractice({
  session: s,
}: {
  session: LearningSession;
}) {
  const [tutorial, setTutorial] = useState(false);
  useNativeBack(
    !!s.attempt && !s.result && !tutorial,
    () => {
      if (
        window.confirm(
          "문제 풀이를 나갈까요? 저장한 답안은 이어서 풀 수 있어요.",
        )
      )
        void s.leave();
    },
    10,
  );
  const attempt = s.attempt;
  const question = attempt?.currentSectionQuestions[s.index];
  const weakness = useWeaknessQuery(!!question && !s.result);
  const review =
    question &&
    weakness.data?.questions.find(
      (item) =>
        item.source === s.source &&
        item.questionId === question.sourceQuestionVersionId,
    );
  const bookmarked =
    question &&
    (s.bookmarks[question.sourceQuestionVersionId] ??
      review?.bookmarked ??
      false);
  const answer = attempt?.savedAnswers.find(
    (a) => a.attemptQuestionId === question?.attemptQuestionId,
  );
  const grade = question ? s.grades[question.attemptQuestionId] : undefined;
  const locked =
    s.disabled || attempt?.state !== "IN_PROGRESS" || !!answer?.finalized;
  const completed = attempt?.state === "COMPLETED";
  if (s.result)
    return (
      <>
        {tutorial && <HandcraftedTutorial onClose={() => setTutorial(false)} />}
        <PracticeResult session={s} onTutorial={() => setTutorial(true)} />
      </>
    );
  const next = async () => {
    if (!attempt) return;
    if (s.index + 1 < attempt.currentSectionQuestions.length)
      await s.navigate(
        attempt.currentSectionQuestions[s.index + 1].attemptQuestionId,
      );
    else if (attempt.state === "COMPLETED") await s.showResult();
    else if (attempt.state === "IN_PROGRESS" && (await s.submitSection()))
      await s.showResult();
  };
  return (
    <AppShell
      className="learning-brand-palette min-h-dvh bg-background"
      bottomNavVariant="minimal"
      bottomSpacing={attempt ? "nav" : "cta"}
    >
      {tutorial && <HandcraftedTutorial onClose={() => setTutorial(false)} />}
      <PracticeHeader
        title="전문검수문제"
        separator={false}
        className="bg-background"
        backHref="/questionbank"
        onBack={attempt ? () => void s.leave() : undefined}
        rightSlot={<TutorialButton onClick={() => setTutorial(true)} />}
      />
      <SessionFeedback session={s} />
      {s.loading ? (
        <LoadingIndicator label="문제를 불러오는 중..." className="py-20" />
      ) : completed && (!question || !answer) ? (
        <section className="space-y-4 px-6 py-12 text-center">
          <p>문제풀이를 완료했어요.</p>
          {attempt.resultAvailable && (
            <button
              type="button"
              disabled={s.disabled}
              onClick={() => void s.showResult()}
              className="min-h-12 w-full rounded-[10px] bg-brand text-sm font-semibold text-brand-foreground disabled:opacity-50"
            >
              결과 보기
            </button>
          )}
          <button
            type="button"
            onClick={() => void s.leave()}
            className="min-h-11 text-sm text-muted-foreground"
          >
            시작 화면으로 돌아가기
          </button>
        </section>
      ) : !attempt ? (
        <HandcraftedSetup session={s} />
      ) : question && answer ? (
        <main className="px-6 py-5 md:px-10 md:py-7">
          <div className="flex items-center justify-between gap-4">
            <p className="shrink-0 text-sm font-semibold">
              {s.index + 1} / {attempt.currentSectionQuestions.length}
            </p>
            <p className="min-w-0 text-right text-xs font-medium text-muted-foreground">
              {question.subjectName}
            </p>
          </div>
          <div
            className="mt-3 h-1 overflow-hidden rounded-full bg-muted"
            role="progressbar"
            aria-label="문제 풀이 진행"
            aria-valuenow={s.index + 1}
            aria-valuemin={0}
            aria-valuemax={attempt.currentSectionQuestions.length}
          >
            <div
              className="h-full rounded-full bg-brand transition-[width]"
              style={{
                width: `${((s.index + 1) / attempt.currentSectionQuestions.length) * 100}%`,
              }}
            />
          </div>
          <section className="mt-6 min-w-0">
            <div className="flex items-start gap-3">
              <span className="flex min-h-11 items-center text-sm font-semibold text-brand">
                Q{s.index + 1}
              </span>
              {attempt.mode !== "REVIEW" && (
                <div className="ml-auto min-w-0 [&>div]:py-0 [&_input]:accent-brand [&_label]:min-h-11">
                  <ConfusionToggle
                    key={`${question.attemptQuestionId}:${answer.finalized}`}
                    source="HANDCRAFTED"
                    questionId={question.sourceQuestionVersionId}
                    disabled={s.disabled}
                  />
                </div>
              )}
              <button
                type="button"
                disabled={s.disabled}
                onClick={() =>
                  void s.bookmark(question.attemptQuestionId, !bookmarked)
                }
                aria-label={bookmarked ? "북마크 해제" : "북마크"}
                className="ml-auto flex size-11 shrink-0 items-center justify-center rounded-lg text-muted-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand"
              >
                {bookmarked ? (
                  <BookmarkCheck className="h-5 w-5 text-brand" />
                ) : (
                  <Bookmark className="h-5 w-5" />
                )}
              </button>
            </div>
            {question.referenceContent && (
              <p className="mt-4 whitespace-pre-wrap text-sm leading-7 text-muted-foreground">
                {question.referenceContent}
              </p>
            )}
            <h1 className="mt-4 whitespace-pre-wrap text-lg font-semibold leading-8 md:text-xl">
              {question.stem}
            </h1>
            {question.media?.map(
              (m, i) =>
                (m.url ?? m.downloadUrl) && (
                  <img
                    key={i}
                    src={m.url ?? m.downloadUrl}
                    alt={m.alt ?? "문항 자료"}
                    className="mt-4 max-w-full"
                  />
                ),
            )}
            <div className="mt-5 space-y-1.5">
              {question.choices.map((choice, index) => {
                const correct = grade?.correctChoiceId === choice.choiceId;
                const selected = answer.selectedChoiceId === choice.choiceId;
                const resultClass = grade
                  ? correct
                    ? "bg-green-50 text-green-900 dark:bg-green-950/30 dark:text-green-300"
                    : selected
                      ? "bg-red-50 text-red-900 dark:bg-red-950/30 dark:text-red-300"
                      : "text-muted-foreground"
                  : selected
                    ? "bg-brandSecondary dark:bg-brand/15"
                    : "enabled:hover:bg-muted/40";
                return (
                  <button
                    key={choice.choiceId}
                    type="button"
                    disabled={locked}
                    aria-pressed={selected}
                    onClick={() =>
                      void s.writeAnswers(question.attemptQuestionId, {
                        selectedChoiceId: choice.choiceId,
                      })
                    }
                    className={`flex min-h-14 w-full min-w-0 items-center gap-3 rounded-[10px] px-3 py-3 text-left text-sm font-medium focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand ${resultClass}`}
                  >
                    <span
                      className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-semibold ${grade && correct ? "bg-green-700 text-white" : grade && selected ? "bg-red-700 text-white" : selected ? "bg-brand text-brand-foreground" : "bg-muted text-muted-foreground"}`}
                    >
                      {grade && correct ? (
                        <Check className="h-4 w-4" />
                      ) : grade && selected ? (
                        <X className="h-4 w-4" />
                      ) : (
                        index + 1
                      )}
                    </span>
                    <span className="min-w-0 flex-1 whitespace-pre-wrap [overflow-wrap:anywhere]">
                      {choice.text}
                    </span>
                  </button>
                );
              })}
            </div>
            {grade && (
              <div className="mt-7">
                <p
                  role="status"
                  className={`mb-3 font-semibold ${grade.outcome === "CORRECT" ? "text-green-700 dark:text-green-300" : "text-brand"}`}
                >
                  {grade.outcome === "CORRECT"
                    ? "정답입니다."
                    : grade.outcome === "REVEALED"
                      ? "정답을 확인했어요."
                      : "오답입니다."}
                </p>
                <div>
                  <p className="text-sm font-bold">정답 해설</p>
                  <p className="mt-2 whitespace-pre-wrap text-sm leading-7 text-muted-foreground">
                    {grade.explanation}
                  </p>
                </div>
                <div className="mt-4 space-y-2">
                  {choiceExplanations(question, grade).map((choice) => (
                    <p
                      key={choice.choiceId}
                      className="whitespace-pre-wrap text-xs leading-5 text-muted-foreground"
                    >
                      {choice.number}. {choice.explanation}
                    </p>
                  ))}
                </div>
                {attempt.mode === "REVIEW" ? (
                  <WeaknessReviewFeedback
                    key={question.attemptQuestionId}
                    source={s.source}
                    questionId={question.sourceQuestionVersionId}
                    disabled={s.disabled}
                  />
                ) : (
                  review?.dueDate && (
                    <p className="mt-3 text-sm text-muted-foreground">
                      다음 복습 {review.dueDate}
                    </p>
                  )
                )}
              </div>
            )}
            {answer.finalized && !grade && (
              <p className="mt-5 text-sm text-muted-foreground">
                이미 채점한 문제입니다. 공개된 결과에서 해설을 확인할 수 있어요.
              </p>
            )}
          </section>
          <div className="mt-5 flex gap-2">
            {!answer.finalized && attempt.state === "IN_PROGRESS" ? (
              <>
                <button
                  type="button"
                  disabled={s.disabled}
                  onClick={() => void s.grade(true)}
                  className="flex min-h-12 flex-1 items-center justify-center gap-2 rounded-[10px] text-sm font-semibold text-muted-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand disabled:opacity-40"
                >
                  <CircleHelp className="h-4 w-4" />
                  모르겠어요
                </button>
                <button
                  type="button"
                  disabled={s.disabled || !answer.selectedChoiceId}
                  onClick={() => void s.grade(false)}
                  className="min-h-12 flex-[1.6] rounded-[10px] bg-brand text-sm font-semibold text-brand-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand disabled:bg-muted disabled:text-muted-foreground"
                >
                  채점하기
                </button>
              </>
            ) : (
              <button
                type="button"
                disabled={
                  s.disabled ||
                  (attempt.state === "COMPLETED" && !attempt.resultAvailable)
                }
                onClick={() => void next()}
                className="min-h-12 w-full rounded-[10px] bg-brand text-sm font-semibold text-brand-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand disabled:bg-muted disabled:text-muted-foreground"
              >
                {s.index === attempt.currentSectionQuestions.length - 1
                  ? "결과 보기"
                  : "다음 문제"}
              </button>
            )}
          </div>
        </main>
      ) : (
        <div className="p-6">
          <p>현재 문제 또는 답안을 찾지 못하였습니다.</p>
          <button
            type="button"
            disabled={s.disabled}
            onClick={() => void s.leave()}
            className="mt-4 text-primary"
          >
            돌아가기
          </button>
        </div>
      )}
    </AppShell>
  );
}
