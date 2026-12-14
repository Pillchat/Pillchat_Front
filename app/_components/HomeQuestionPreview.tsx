"use client";

import { useEffect, useId, useRef, useState } from "react";
import { useRouter } from "@/lib/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, X } from "lucide-react";
import HomeEventIcon from "@/components/home/HomeEventIcon";
import { Button } from "@/components/ui/button";
import { useAuthIdentity } from "@/hooks/useAuthIdentity";
import { usePointerAwareFocus } from "@/hooks/usePointerAwareFocus";
import { ApiError, fetchAPI } from "@/lib/client/fetch";
import { isMembershipActive, readMembership } from "@/lib/client/membership";
import { MEMBERSHIP_CHECKOUT_ENABLED } from "@/constants/membership";
import { APP_BACKGROUND, APP_RESUME } from "@/lib/client/nativeApp";
import {
  getPreviewQuestion,
  previewCatalog,
  isBankPreviewQuestion,
  previewChapters,
  previewStudyDate,
  readPreviewProgress,
  reconcileAccountPreview,
  startPreviewAttempt,
  submitPreviewAnswer,
  DAILY_PREVIEW_LIMIT,
  DEFAULT_PREVIEW_SUBJECT,
  type AccountPreviewStatus,
  type PreviewProgress,
} from "@/lib/learning/home-preview";
import { cn } from "@/lib/utils";
import { LearningNoticeBoundary } from "@/components/legal/LearningNoticeGate";
import { homeUI } from "@/components/home/styles";
import HomePreviewScope, {
  type PreviewScopeSelection,
} from "./HomePreviewScope";
import HomePreviewResult, { type PreviewResult } from "./HomePreviewResult";
import { QuestionContent } from "@/components/learning/QuestionContent";

export default function HomeQuestionPreview() {
  const userId = useAuthIdentity();

  return <QuestionPreview key={userId ?? "guest"} userId={userId} />;
}

function QuestionPreview({ userId }: { userId: string | null }) {
  const { focusProps, restoreFocus } = usePointerAwareFocus();
  const router = useRouter();
  const leavingForMore = useRef(false);
  const storageKey = userId ? `pillchat:home-preview:v1:${userId}` : null;
  // A display preference survives daily question resets without changing answers.
  const expandedStorageKey = userId
    ? `pillchat:home-preview:expanded:v1:${userId}`
    : null;
  const [savedProgress, setProgress] = useState<PreviewProgress | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [expanded, setExpanded] = useState(false);
  const [result, setResult] = useState<PreviewResult | null>(null);
  const [scope, setScope] = useState<PreviewScopeSelection | null>(null);
  const [savingAnswer, setSavingAnswer] = useState(false);
  const [answerError, setAnswerError] = useState("");
  const savingAnswerRef = useRef(false);
  const queryClient = useQueryClient();
  const checkAccountLimit = MEMBERSHIP_CHECKOUT_ENABLED && !!userId;
  const previewStateKey = [
    "daily-preview-state",
    userId,
    savedProgress?.studyDate,
  ] as const;
  const accountState = useQuery<AccountPreviewStatus>({
    queryKey: previewStateKey,
    enabled: checkAccountLimit && !!savedProgress,
    retry: false,
    queryFn: () =>
      fetchAPI("/api/learning/handcrafted/daily-preview/state", "GET"),
  });
  const status = accountState.data;
  const accountLimit = checkAccountLimit && status?.accountLimit === true;
  const progress =
    checkAccountLimit && !accountState.data
      ? null
      : savedProgress && accountLimit && status
        ? reconcileAccountPreview(savedProgress, status)
        : savedProgress;
  const catalogKey = [
    "handcrafted-daily-preview",
    userId,
    progress?.studyDate,
  ] as const;
  const dailyPreview = useQuery({
    queryKey: catalogKey,
    enabled: !!userId && !!progress && scope !== null,
    retry: false,
    staleTime: 5 * 60_000,
    queryFn: async () => {
      const response: unknown = await fetchAPI(
        "/api/learning/handcrafted/daily-preview",
        "GET",
      );
      return Array.isArray(response)
        ? response.filter(isBankPreviewQuestion)
        : [];
    },
  });
  const scopeLoading = !!userId && (!progress || dailyPreview.isPending);
  const questions = previewCatalog(dailyPreview.data);
  const subjects = [...new Set(questions.map((question) => question.subject))];
  const chaptersFor = (subject: string) => [
    ...new Set(
      questions
        .filter((question) => question.subject === subject)
        .map((question) => question.chapter),
    ),
  ];
  const expandedPreference = useRef(true);
  const scopeHeading = useRef<HTMLHeadingElement>(null);
  const questionStart = useRef<HTMLDivElement>(null);
  const focusTarget = useRef<HTMLHeadingElement>(null);
  const actionButton = useRef<HTMLButtonElement>(null);
  const changeSubjectButton = useRef<HTMLButtonElement>(null);
  const titleId = useId();
  const promptId = useId();

  useEffect(() => {
    let timer: number;
    const restore = () => {
      const today = previewStudyDate();
      setResult((current) => (current?.studyDate === today ? current : null));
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
      // Earlier builds created an all-unit attempt before the user started.
      if (
        restored.attempt &&
        !restored.attempt.scopeConfirmed &&
        !restored.attempt.answers.length &&
        restored.chapters.length === previewChapters.length
      ) {
        restored.attempt = null;
      }
      if (
        (restored.attempt &&
          restored.attempt.position < restored.attempt.questionIds.length) ||
        restored.submitted.length >= DAILY_PREVIEW_LIMIT
      ) {
        setScope(null);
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
    if (!accountLimit && next.studyDate !== previewStudyDate()) {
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
    attempt &&
    getPreviewQuestion(attempt.questionIds[attempt.position], attempt);
  const submittedAnswer = attempt?.answers[attempt.position];
  const choiceId = submittedAnswer ?? selected;
  const correctCount =
    attempt?.answers.filter(
      (answer, index) =>
        getPreviewQuestion(attempt.questionIds[index], attempt)
          ?.correctChoiceId === answer,
    ).length ?? 0;
  const remainingCount = progress
    ? Math.max(0, DAILY_PREVIEW_LIMIT - progress.submitted.length)
    : 0;
  const quizId = `${titleId}-quiz`;
  const descriptionId = `${titleId}-description`;
  const choosingScope = scope !== null;
  const isQuestionOpen = expanded && !!question && !choosingScope;
  const scopeChapters = scope ? chaptersFor(scope.subject) : [];
  const selectedChapters =
    scope?.chapters === "all"
      ? scopeChapters
      : (scope?.chapters?.filter((chapter) =>
          scopeChapters.includes(chapter),
        ) ?? []);
  const hasUnansweredInScope =
    scope &&
    questions.some(
      (item) =>
        item.subject === scope.subject &&
        selectedChapters.includes(item.chapter) &&
        !progress?.submitted.includes(item.id),
    );
  const isComplete = !!progress && !question && !remainingCount;
  const title = isComplete ? "오늘의 문제를 전부 풀었습니다!" : "오늘의 문제";
  const action = !progress
    ? accountState.isError
      ? "다시 시도"
      : "준비 중"
    : isComplete
      ? "더 풀기"
      : choosingScope
        ? "선택 접기"
        : question
          ? isQuestionOpen
            ? "문제 접기"
            : attempt.answers.length
              ? "이어서 풀기"
              : `${attempt.questionIds.length}문제 풀기`
          : remainingCount
            ? `${remainingCount}문제 풀기`
            : "더 풀기";

  function focusPrompt() {
    requestAnimationFrame(() => {
      const target = focusTarget.current ?? actionButton.current;
      target?.focus({ preventScroll: true });
      (questionStart.current ?? target)?.scrollIntoView({
        block: "nearest",
      });
    });
  }

  function toggleScope() {
    if (scope) {
      setScope(null);
      requestAnimationFrame(() =>
        restoreFocus(changeSubjectButton.current ?? actionButton.current),
      );
      return;
    }
    if (!progress) return;
    setScope({
      subject: progress.subject ?? DEFAULT_PREVIEW_SUBJECT,
      chapters: progress.subject ? progress.chapters : null,
    });
    requestAnimationFrame(() => scopeHeading.current?.focus());
  }

  function start() {
    if (!progress || !scope || scopeLoading) return;
    const current =
      accountLimit || progress.studyDate === previewStudyDate()
        ? progress
        : readPreviewProgress(JSON.stringify(progress));
    const next = startPreviewAttempt(
      current,
      scope.subject,
      selectedChapters,
      questions,
    );
    if (next === current) return;
    save(next);
    setAnswerError("");
    setScope(null);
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
    requestAnimationFrame(() => restoreFocus(actionButton.current));
  }

  async function openMoreQuestions() {
    leavingForMore.current = true;
    closeResult();
    if (MEMBERSHIP_CHECKOUT_ENABLED && remainingCount === 0) {
      const membership = await readMembership().catch(() => undefined);
      if (membership && !isMembershipActive(membership)) {
        router.push("/membership");
        return;
      }
    }
    router.push("/questionbank/handcrafted");
  }

  function closeResult() {
    setResult(null);
    // Answers are already saved. Closing only finishes this view; never replace
    // a newer attempt or restore yesterday's progress after an app resume.
    if (
      result &&
      progress &&
      attempt &&
      progress.studyDate === previewStudyDate() &&
      result.studyDate === progress.studyDate &&
      result.questionIds.join("|") === attempt.questionIds.join("|") &&
      attempt.answers.length === attempt.questionIds.length &&
      attempt.position < attempt.questionIds.length
    ) {
      save({
        ...progress,
        attempt: { ...attempt, position: attempt.questionIds.length },
      });
      setSelected(null);
    }
  }

  async function submitAnswer(answer: string) {
    if (!progress || !question || savingAnswerRef.current) return;
    if (!accountLimit) {
      save(submitPreviewAnswer(progress, answer));
      return;
    }
    savingAnswerRef.current = true;
    setSavingAnswer(true);
    setAnswerError("");
    try {
      const status: AccountPreviewStatus = await fetchAPI(
        "/api/learning/handcrafted/daily-preview/answers",
        "POST",
        {
          studyDate: progress.studyDate,
          questionId: question.id,
          choiceId: answer,
        },
      );
      const recorded = status.answers.find(
        (item) => item.questionId === question.id,
      );
      if (!status.accountLimit || !recorded) throw new Error();
      if (status.studyDate !== previewStudyDate()) return;
      save(
        reconcileAccountPreview(
          submitPreviewAnswer(progress, recorded.choiceId),
          status,
        ),
      );
      queryClient.setQueryData(previewStateKey, status);
    } catch (error) {
      setAnswerError(
        error instanceof Error && error.message
          ? error.message
          : "오늘의 문제 답안을 저장하지 못했어요. 다시 시도해 주세요.",
      );
      const result = await accountState.refetch();
      if (
        result.data?.accountLimit &&
        result.data.studyDate === previewStudyDate()
      ) {
        const recorded = result.data.answers.find(
          (item) => item.questionId === question.id,
        );
        if (
          !recorded &&
          error instanceof ApiError &&
          error.code === "INVALID_DAILY_PREVIEW_ANSWER" &&
          question.id.startsWith("bank:")
        ) {
          // A publication change may retire an unanswered snapshot mid-day.
          await queryClient.resetQueries({ queryKey: catalogKey, exact: true });
          save({
            ...reconcileAccountPreview(progress, result.data),
            attempt: null,
          });
          setSelected(null);
          setScope({ subject: question.subject, chapters: [question.chapter] });
          setAnswerError(
            "출제 문항이 변경됐어요. 학습 범위를 확인한 뒤 다시 시작해 주세요.",
          );
          return;
        }
        const updated = recorded
          ? submitPreviewAnswer(progress, recorded.choiceId)
          : progress;
        if (recorded) setAnswerError("");
        save(reconcileAccountPreview(updated, result.data));
      }
    } finally {
      savingAnswerRef.current = false;
      setSavingAnswer(false);
    }
  }

  return (
    <>
      <section aria-label="오늘의 문제" aria-busy={!progress}>
        <div className="grid min-h-[88px] grid-cols-[36px_minmax(0,1fr)_88px] items-center gap-3 py-3.5">
          <span
            aria-hidden="true"
            className="flex size-9 items-center justify-center text-brand [&_svg]:size-7"
          >
            <HomeEventIcon kind="quiz" />
          </span>
          <div className="min-w-0 break-words">
            <h2
              id={titleId}
              ref={isComplete ? focusTarget : undefined}
              tabIndex={isComplete ? -1 : undefined}
              aria-live="polite"
              className="text-[15px] font-semibold leading-[22px] tracking-[-0.3px] text-foreground focus:outline-none"
            >
              {title}
            </h2>
            <p
              id={descriptionId}
              className="mt-1 text-xs tabular-nums leading-[18px] text-muted-foreground"
            >
              {attempt && !question ? (
                <>
                  <span className={homeUI.accent}>
                    {correctCount}/{attempt.questionIds.length}
                  </span>{" "}
                  문제 정답
                </>
              ) : attempt?.answers.length ? (
                `${attempt.answers.length}/${attempt.questionIds.length}문제 완료`
              ) : progress && !remainingCount ? (
                `${DAILY_PREVIEW_LIMIT}문제 완료`
              ) : (
                `전문검수 ${DAILY_PREVIEW_LIMIT}문제 · 무료`
              )}
            </p>
          </div>
          <button
            {...focusProps}
            ref={actionButton}
            type="button"
            className={cn(
              "flex min-h-11 w-full items-center justify-center rounded-[8px] px-2 py-2.5 text-[13px] font-semibold leading-5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary enabled:active:brightness-95 disabled:bg-muted disabled:text-muted-foreground",
              isQuestionOpen || choosingScope || isComplete
                ? homeUI.secondaryButton
                : "bg-brand text-brand-foreground",
              homeUI.pointerAwareFocus,
            )}
            aria-label={`${title}, ${action}`}
            aria-describedby={descriptionId}
            disabled={savingAnswer || (!progress && action !== "다시 시도")}
            onClick={
              !progress
                ? () => void accountState.refetch()
                : isComplete
                  ? openMoreQuestions
                  : choosingScope
                    ? toggleScope
                    : question
                      ? expanded
                        ? closeQuestion
                        : openQuestion
                      : remainingCount
                        ? toggleScope
                        : undefined
            }
            aria-controls={!isComplete ? quizId : undefined}
            aria-expanded={
              !isComplete ? isQuestionOpen || choosingScope : undefined
            }
          >
            {action}
          </button>
        </div>
        {answerError && (
          <p role="alert" className="mb-2 text-sm text-destructive">
            {answerError}
          </p>
        )}
        <div id={quizId}>
          {scope && remainingCount > 0 && (
            <div className="space-y-5 pb-4 pt-2">
              <h3
                ref={scopeHeading}
                tabIndex={-1}
                className="sr-only focus:outline-none"
              >
                학습 범위 선택
              </h3>
              {scopeLoading ? (
                <p role="status" className="text-sm text-muted-foreground">
                  학습 범위를 불러오는 중이에요.
                </p>
              ) : (
                <>
                  <HomePreviewScope
                    value={scope}
                    subjects={subjects}
                    chapters={scopeChapters}
                    selectedChapters={selectedChapters}
                    onChange={setScope}
                  />
                  {(scopeChapters.length === 0 ||
                    selectedChapters.length > 0) &&
                    !hasUnansweredInScope && (
                      <p
                        role="status"
                        className="text-sm text-muted-foreground"
                      >
                        {dailyPreview.isFetching
                          ? "학습 범위를 불러오는 중이에요."
                          : "이 범위에 남은 문제가 없어요. 다른 과목이나 단원을 선택해 주세요."}
                      </p>
                    )}
                  <Button
                    type="button"
                    className="h-11 w-full rounded-lg bg-brand font-semibold text-brand-foreground hover:bg-brand disabled:bg-muted disabled:text-muted-foreground"
                    disabled={!hasUnansweredInScope}
                    onClick={start}
                  >
                    문제 풀기 시작
                  </Button>
                </>
              )}
            </div>
          )}
          {isQuestionOpen && progress && attempt && question && userId ? (
            <LearningNoticeBoundary
              userId={userId}
              deferDialog
              onCancel={() => {
                closeQuestion();
                setSelected(null);
              }}
            >
              <div className="mt-3">
                <div className="flex items-center justify-between gap-3 pb-2 text-body-medium text-muted-foreground">
                  <div className="flex min-w-0 flex-wrap items-center gap-x-2">
                    <span>
                      {question.subject} · {question.chapter}
                    </span>
                    {remainingCount > 0 && (
                      <button
                        ref={changeSubjectButton}
                        type="button"
                        disabled={savingAnswer}
                        onClick={toggleScope}
                        className="hover:bg-brand-secondary min-h-11 shrink-0 rounded-md px-2 text-xs font-semibold text-brand focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand"
                      >
                        과목 변경
                      </button>
                    )}
                  </div>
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
                  <QuestionContent
                    heading="h3"
                    headingProps={{
                      id: promptId,
                      ref: focusTarget,
                      tabIndex: -1,
                    }}
                    stem={question.stem}
                    referenceContent={question.context}
                    body={question.body}
                  />
                </div>
                <fieldset
                  aria-labelledby={promptId}
                  disabled={!!submittedAnswer || savingAnswer}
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
                  className="mt-3 h-12 w-full rounded-[10px] bg-brand text-[15px] font-semibold text-brand-foreground hover:bg-brand active:bg-brand active:brightness-95 disabled:bg-muted disabled:text-muted-foreground"
                  disabled={!choiceId || savingAnswer}
                  onClick={() => {
                    if (submittedAnswer) {
                      if (attempt.position + 1 === attempt.questionIds.length) {
                        setResult({
                          correct: correctCount,
                          total: attempt.questionIds.length,
                          studyDate: progress.studyDate,
                          questionIds: [...attempt.questionIds],
                        });
                        return;
                      }
                      save({
                        ...progress,
                        attempt: { ...attempt, position: attempt.position + 1 },
                      });
                      setSelected(null);
                      focusPrompt();
                    } else if (selected) {
                      void submitAnswer(selected);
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
      <HomePreviewResult
        result={result}
        onClose={closeResult}
        onMore={openMoreQuestions}
        onAfterClose={() => {
          if (!leavingForMore.current) focusPrompt();
        }}
      />
    </>
  );
}
