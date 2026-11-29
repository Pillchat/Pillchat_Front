"use client";

import { type ReactNode, useEffect, useId, useRef, useState } from "react";
import { Check, X } from "lucide-react";
import HomeEventIcon from "@/components/home/HomeEventIcon";
import HomeFeatureAction from "@/components/home/HomeFeatureAction";
import { Button } from "@/components/ui/button";
import { useAuthIdentity } from "@/hooks/useAuthIdentity";
import { readMembership } from "@/lib/client/membership";
import { APP_BACKGROUND, APP_RESUME } from "@/lib/client/nativeApp";
import {
  getPreviewQuestion,
  getPreviewQuestionIds,
  previewChapters,
  previewStudyDate,
  readPreviewProgress,
  submitPreviewAnswer,
  DAILY_PREVIEW_LIMIT,
  type PreviewProgress,
} from "@/lib/learning/home-preview";
import { useRouter } from "@/lib/navigation";
import { cn } from "@/lib/utils";
import { LearningNoticeBoundary } from "@/components/legal/LearningNoticeGate";
import { homeUI } from "@/components/home/styles";

export default function HomeQuestionPreview({
  attendance,
}: {
  attendance: ReactNode;
}) {
  const userId = useAuthIdentity();

  return (
    <QuestionPreview
      key={userId ?? "guest"}
      userId={userId}
      attendance={attendance}
    />
  );
}

function QuestionPreview({
  userId,
  attendance,
}: {
  userId: string | null;
  attendance: ReactNode;
}) {
  const router = useRouter();
  // shortcut: Progress is local to this device until preview questions have server catalog IDs.
  const storageKey = userId ? `pillchat:home-preview:v1:${userId}` : null;
  // A display preference survives daily question resets without changing answers.
  const expandedStorageKey = userId
    ? `pillchat:home-preview:expanded:v1:${userId}`
    : null;
  const [progress, setProgress] = useState<PreviewProgress | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [expanded, setExpanded] = useState(false);
  const expandedPreference = useRef(true);
  const questionStart = useRef<HTMLDivElement>(null);
  const focusTarget = useRef<HTMLHeadingElement>(null);
  const actionButton = useRef<HTMLButtonElement>(null);
  const titleId = useId();
  const promptId = useId();
  const contextId = `${promptId}-context`;

  useEffect(() => {
    let timer: number;
    const restore = () => {
      const today = previewStudyDate();
      let stored: string | null = null;
      try {
        if (storageKey) stored = localStorage.getItem(storageKey);
        if (expandedStorageKey)
          expandedPreference.current =
            localStorage.getItem(expandedStorageKey) !== "false";
      } catch {
        // The quiz stays available if storage is blocked.
      }
      const restored = readPreviewProgress(stored, today);
      if (!restored.attempt) {
        const questionIds = getPreviewQuestionIds(restored.submitted);
        if (questionIds.length) {
          restored.chapters = previewChapters;
          restored.attempt = { questionIds, answers: [], position: 0 };
        }
      }
      try {
        if (storageKey)
          localStorage.setItem(storageKey, JSON.stringify(restored));
      } catch {
        // Showing a question does not submit an answer; storage is optional.
      }
      setProgress(restored);
      setSelected(null);
      setExpanded(expandedPreference.current);
      window.clearTimeout(timer);
      timer = window.setTimeout(
        restore,
        Math.max(1, Date.parse(`${today}T15:00:00Z`) - Date.now()),
      );
    };
    const sync = (event: StorageEvent) => {
      if (expandedStorageKey && event.key === expandedStorageKey) {
        expandedPreference.current = event.newValue !== "false";
        setExpanded(expandedPreference.current);
      } else if (
        storageKey &&
        (event.key === storageKey || event.key === null)
      ) {
        restore();
      }
    };
    const clearSelection = () => setSelected(null);
    const onVisibilityChange = () => {
      if (document.visibilityState === "hidden") clearSelection();
      else restore();
    };
    restore();
    window.addEventListener("storage", sync);
    window.addEventListener("pageshow", restore);
    window.addEventListener(APP_RESUME, restore);
    window.addEventListener("pagehide", clearSelection);
    window.addEventListener(APP_BACKGROUND, clearSelection);
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("storage", sync);
      window.removeEventListener("pageshow", restore);
      window.removeEventListener(APP_RESUME, restore);
      window.removeEventListener("pagehide", clearSelection);
      window.removeEventListener(APP_BACKGROUND, clearSelection);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, [storageKey, expandedStorageKey]);

  function save(next: PreviewProgress) {
    if (next.studyDate !== previewStudyDate()) {
      next = readPreviewProgress(JSON.stringify(next));
      setSelected(null);
    }
    setProgress(next);
    try {
      if (storageKey) localStorage.setItem(storageKey, JSON.stringify(next));
    } catch {
      // Keep the in-memory attempt if storage is blocked or full.
    }
  }

  const attempt = progress?.attempt;
  const question =
    attempt && getPreviewQuestion(attempt.questionIds[attempt.position]);
  const submittedAnswer = attempt?.answers[attempt.position];
  const choiceId = submittedAnswer ?? selected;
  const correctCount =
    attempt?.answers.filter(
      (answer, index) =>
        getPreviewQuestion(attempt.questionIds[index])?.correctChoiceId ===
        answer,
    ).length ?? 0;
  const remainingCount = progress
    ? Math.max(0, DAILY_PREVIEW_LIMIT - progress.submitted.length)
    : 0;
  const quizId = `${titleId}-quiz`;

  function focusPrompt() {
    requestAnimationFrame(() => {
      const target = focusTarget.current ?? actionButton.current;
      target?.focus({ preventScroll: true });
      (questionStart.current ?? target)?.scrollIntoView({
        block: "nearest",
      });
    });
  }

  function start() {
    if (!progress) return;
    const current =
      progress.studyDate === previewStudyDate()
        ? progress
        : readPreviewProgress(JSON.stringify(progress));
    const questionIds = getPreviewQuestionIds(current.submitted);
    if (!questionIds.length) return;
    save({
      ...current,
      chapters: previewChapters,
      attempt: { questionIds, answers: [], position: 0 },
    });
    setSelected(null);
    openQuestion();
  }

  function saveExpanded(next: boolean) {
    expandedPreference.current = next;
    setExpanded(next);
    try {
      if (expandedStorageKey)
        localStorage.setItem(expandedStorageKey, String(next));
    } catch {
      // Keep the user's choice in memory when browser storage is unavailable.
    }
  }

  function openQuestion() {
    saveExpanded(true);
    focusPrompt();
  }

  function closeQuestion() {
    saveExpanded(false);
    requestAnimationFrame(() =>
      actionButton.current?.focus({ preventScroll: true }),
    );
  }

  async function continueLearning() {
    if (!progress) return;
    if (remainingCount) {
      save({ ...progress, attempt: null });
      router.push("/questionbank/handcrafted");
      return;
    }
    const membership = await readMembership().catch(() => null);
    router.push(
      membership?.passDays ? "/questionbank/handcrafted" : "/membership",
    );
  }

  return (
    <>
      {attendance}
      <section aria-label="오늘의 문제" aria-busy={!progress}>
        <HomeFeatureAction
          ref={actionButton}
          icon={<HomeEventIcon kind="quiz" />}
          title={
            progress && !question && !remainingCount
              ? "오늘의 문제를 마쳤어요"
              : "짧게 풀고 감을 유지해요"
          }
          titleId={titleId}
          description={
            <>
              오늘의 문제 ·{" "}
              <span className="whitespace-nowrap tabular-nums">
                {attempt && !question ? (
                  <>
                    <span className={homeUI.accent}>
                      {correctCount}/{attempt.questionIds.length}
                    </span>{" "}
                    문제 정답
                  </>
                ) : attempt ? (
                  `${attempt.position + 1} / ${attempt.questionIds.length}문제`
                ) : progress && !remainingCount ? (
                  `${DAILY_PREVIEW_LIMIT}문제 완료`
                ) : (
                  "랜덤 3문제"
                )}
              </span>
            </>
          }
          disabled={!progress || (!attempt && !remainingCount)}
          onClick={
            attempt
              ? question
                ? expanded
                  ? closeQuestion
                  : openQuestion
                : continueLearning
              : start
          }
          aria-controls={question ? quizId : undefined}
          aria-expanded={question ? expanded : undefined}
          action={
            !progress
              ? "준비 중"
              : attempt
                ? question
                  ? expanded
                    ? "접기"
                    : attempt.answers.length
                      ? "이어서"
                      : "풀어보기"
                  : "더 풀기"
                : remainingCount
                  ? "풀어보기"
                  : "완료"
          }
        />
        <div id={quizId}>
          {expanded && progress && attempt && question && userId ? (
            <LearningNoticeBoundary
              userId={userId}
              deferDialog
              onCancel={() => {
                closeQuestion();
                setSelected(null);
              }}
            >
              <div className="mt-3">
                <div className="flex justify-between gap-3 pb-2 text-body-medium text-muted-foreground">
                  <span>약물치료학 · {question.chapter}</span>
                  <span
                    className="shrink-0 tabular-nums"
                    aria-label={`${attempt.questionIds.length}문제 중 ${attempt.position + 1}번`}
                  >
                    {attempt.position + 1} / {attempt.questionIds.length}
                  </span>
                </div>
                <div
                  ref={questionStart}
                  className="mt-3 scroll-mt-24 space-y-2.5"
                >
                  {question.context && (
                    <p
                      id={contextId}
                      className="whitespace-pre-wrap break-words break-keep text-body-large leading-relaxed"
                    >
                      {question.context}
                    </p>
                  )}
                  <h3
                    id={promptId}
                    ref={focusTarget}
                    tabIndex={-1}
                    aria-describedby={question.context ? contextId : undefined}
                    className="whitespace-pre-wrap break-words break-keep text-title-large focus:outline-none"
                  >
                    {question.stem}
                  </h3>
                </div>
                <fieldset
                  aria-labelledby={promptId}
                  disabled={!!submittedAnswer}
                  className="mt-4 min-w-0 space-y-1.5"
                >
                  {question.choices.map((choice) => {
                    const isSelected = choice.id === choiceId;
                    const isCorrect =
                      !!submittedAnswer &&
                      choice.id === question.correctChoiceId;
                    const isWrong =
                      !!submittedAnswer && isSelected && !isCorrect;

                    return (
                      <label
                        key={choice.id}
                        className={cn(
                          "flex min-h-11 cursor-pointer items-center gap-3 rounded py-2 text-body-large has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-primary",
                          submittedAnswer && "cursor-default",
                          !submittedAnswer && isSelected && homeUI.brandText,
                          isCorrect && "text-green-700 dark:text-green-300",
                          isWrong && "text-[#d83d2b] dark:text-[#ff8a76]",
                        )}
                      >
                        <input
                          type="radio"
                          name={promptId}
                          value={choice.id}
                          checked={isSelected}
                          onChange={() => setSelected(choice.id)}
                          className={cn(
                            "size-5 shrink-0 accent-brand focus:outline-none",
                            (isCorrect || isWrong) && "sr-only",
                          )}
                        />
                        {(isCorrect || isWrong) && (
                          <span
                            aria-hidden="true"
                            className={cn(
                              "flex size-5 shrink-0 items-center justify-center rounded-full text-white",
                              isCorrect ? "bg-green-700" : "bg-primary",
                            )}
                          >
                            {isCorrect ? (
                              <Check className="size-4" />
                            ) : (
                              <X className="size-4" />
                            )}
                          </span>
                        )}
                        <span className="min-w-0 flex-1 whitespace-pre-wrap break-words">
                          {choice.text}
                        </span>
                        {(isCorrect || isWrong) && (
                          <span
                            className={cn(
                              "shrink-0 text-label-medium",
                              isCorrect
                                ? "text-green-700 dark:text-green-300"
                                : "text-[#d83d2b] dark:text-[#ff8a76]",
                            )}
                          >
                            {isCorrect ? "정답" : "내 답"}
                          </span>
                        )}
                      </label>
                    );
                  })}
                </fieldset>

                {submittedAnswer && (
                  <div role="status" className="mt-4">
                    <p
                      className={cn(
                        "text-headline-small",
                        submittedAnswer === question.correctChoiceId
                          ? "text-green-700"
                          : "text-red-700",
                      )}
                    >
                      {submittedAnswer === question.correctChoiceId
                        ? "정답이에요"
                        : "오답이에요"}
                    </p>
                    <p className="mt-1 whitespace-pre-line break-words text-body-medium text-muted-foreground">
                      {question.explanation}
                    </p>
                  </div>
                )}

                <Button
                  type="button"
                  className="mt-3 w-full hover:bg-primary active:bg-primary active:brightness-95"
                  disabled={!choiceId}
                  onClick={() => {
                    if (submittedAnswer) {
                      save({
                        ...progress,
                        attempt: { ...attempt, position: attempt.position + 1 },
                      });
                      setSelected(null);
                      focusPrompt();
                    } else if (selected) {
                      save(submitPreviewAnswer(progress, selected));
                    }
                  }}
                >
                  {submittedAnswer
                    ? attempt.position + 1 < attempt.questionIds.length
                      ? "다음 문제"
                      : "결과 보기"
                    : "정답 확인"}
                </Button>
              </div>
            </LearningNoticeBoundary>
          ) : null}
        </div>
      </section>
    </>
  );
}
