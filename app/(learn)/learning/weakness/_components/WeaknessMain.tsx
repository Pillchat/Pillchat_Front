"use client";
import { useEffect, useRef, useState } from "react";
import { ApiError } from "@/lib/client/fetch";
import Link from "next/link";
import LearningSourceIcon from "@/components/learning/LearningSourceIcon";
import SettingsIcon from "@/public/icons/settings.svg";
import {
  Check,
  ChevronDown,
  ChevronRight,
  RotateCcw,
  Search,
} from "lucide-react";
import { Zap } from "@/components/home/icons";
import { homeUI } from "@/components/home/styles";
import { AppShell } from "@/components/molecules/AppShell";
import { PracticeHeader } from "@/components/molecules/PracticeHeader";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { useRouter } from "@/lib/navigation";
import { useWeaknessQuery } from "@/hooks/queries/useWeaknessQuery";
import { useStartWeaknessMutation } from "@/hooks/mutations/useStartWeaknessMutation";
import { usePointerAwareFocus } from "@/hooks/usePointerAwareFocus";
import { useAuthIdentity } from "@/hooks/useAuthIdentity";
import { reviewAttemptHref } from "@/lib/learning/review";
import { learningDisplayTitle } from "@/lib/learning/attemptLabels";
import type { ReviewSource } from "@/types/review";
import {
  WEAKNESS_SOURCE_LABELS,
  WEAKNESS_SOURCES,
  WEAKNESS_REVIEW_COUNTS,
  weaknessHref,
  weaknessQuestions,
  scheduledWeaknessQuestions,
  weaknessReviewDay,
  weaknessFields,
  weaknessRateBasis,
  recentlyMastered,
  koreanStudyDate,
  type WeaknessFilters,
  type WeaknessStart,
  type WeaknessCollection,
} from "@/lib/learning/weakness";
import { WeaknessReadError } from "./WeaknessParts";
import WeaknessRatesSheet from "./WeaknessRatesSheet";

const pointerAwareFocusClass =
  "focus:outline-none [&:focus-visible:not([data-pointer-focus])]:outline [&:focus-visible:not([data-pointer-focus])]:outline-2 [&:focus-visible:not([data-pointer-focus])]:outline-offset-2 [&:focus-visible:not([data-pointer-focus])]:outline-brand";

export default function WeaknessMain({
  filters,
}: {
  filters: WeaknessFilters;
}) {
  const router = useRouter();
  const query = useWeaknessQuery();
  const start = useStartWeaknessMutation();
  const { focusProps, restoreFocus } = usePointerAwareFocus();
  const startLock = useRef(false);
  const userId = useAuthIdentity();
  const [reviewPreference, setReviewPreference] = useState<{
    userId: string | null;
    count: number;
  } | null>(null);
  const [chooseCount, setChooseCount] = useState(false);
  const countTrigger = useRef<HTMLButtonElement>(null);
  const countTitle = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    setReviewPreference(null);
    if (!userId) return;
    try {
      const count = Number(
        localStorage.getItem(`pillchat:weakness-count:${userId}`) ??
          localStorage.getItem(`pillchat:weakness:review-size:${userId}`),
      );
      if (WEAKNESS_REVIEW_COUNTS.includes(count))
        setReviewPreference({ userId, count });
    } catch {
      // The selector still works when browser storage is unavailable.
    }
  }, [userId]);
  const changeCount = (count: number) => {
    setReviewPreference({ userId, count });
    if (userId) {
      try {
        localStorage.setItem(
          `pillchat:weakness-count:${userId}`,
          String(count),
        );
      } catch {
        /* Keep the current in-memory choice. */
      }
    }
    setChooseCount(false);
  };
  const [subject, setSubject] = useState<string | null>(null);
  const [source, setSource] = useState<ReviewSource | null>(null);
  const [sourceDetails, setSourceDetails] = useState<ReviewSource | null>(null);
  const sourceDetailTrigger = useRef<HTMLButtonElement | null>(null);
  const [showSubjectRates, setShowSubjectRates] = useState(false);
  const ratesTrigger = useRef<HTMLButtonElement>(null);
  const [chooseSubject, setChooseSubject] = useState(false);
  const [subjectSearch, setSubjectSearch] = useState("");
  const subjectTrigger = useRef<HTMLButtonElement>(null);
  const subjectTitle = useRef<HTMLHeadingElement>(null);
  const selectedOption = useRef<HTMLButtonElement>(null);
  const [detailRef, setDetailRef] = useState<string | null>(null);
  const detailTrigger = useRef<HTMLButtonElement | null>(null);
  const questions = weaknessQuestions(query.data, filters);
  const scheduled = scheduledWeaknessQuestions(query.data, filters);
  const subjects = [...new Set(scheduled.map((q) => q.subject))];
  const selectedSubject =
    subject && subjects.includes(subject)
      ? subject
      : (questions[0]?.subject ?? subjects[0] ?? null);
  const searchTerm = subjectSearch.replace(/\s/g, "").toLocaleLowerCase();
  const subjectOptions = subjects
    .filter((name) =>
      name.replace(/\s/g, "").toLocaleLowerCase().includes(searchTerm),
    )
    .sort((a, b) => a.localeCompare(b, "ko"));
  const changeSubjectPicker = (open: boolean) => {
    setChooseSubject(open);
    if (!open) setSubjectSearch("");
  };
  const practiceQuestions = questions.filter(
    (q) => q.subject === selectedSubject,
  );
  const reviewSteps = query.data?.reviewSteps ?? 2;
  const maxSessionSize = query.data?.maxReviewSessionSize;
  const sessionSize = query.data
    ? ((reviewPreference?.userId === userId
        ? reviewPreference?.count
        : undefined) ?? query.data.reviewSessionSize)
    : undefined;
  const reviewedToday = query.data?.reviewedToday;
  const progressKnown =
    sessionSize !== undefined && reviewedToday !== undefined;
  const goalProgress =
    sessionSize && reviewedToday !== undefined
      ? Math.min(1, Math.max(0, reviewedToday / sessionSize))
      : 0;
  const goalReached = !!sessionSize && goalProgress === 1;
  const fields = weaknessFields(query.data, filters).filter(
    (field) => Math.round(field.wrongRate * 10) > 0,
  );
  const visible = scheduled.filter((q) => q.subject === selectedSubject);
  const collections = [...new Set(visible.map((q) => q.collectionRef))].flatMap(
    (reference) =>
      query.data?.collections.filter((c) => c.collectionRef === reference) ??
      [],
  );
  const detailCollection = collections.find(
    (collection) => collection.collectionRef === detailRef,
  );
  const detailQuestions = visible.filter(
    (question) => question.collectionRef === detailRef,
  );
  const sources = filters.sources.filter((source) =>
    practiceQuestions.some((q) => q.source === source),
  );
  const selectedSource =
    source && sources.includes(source) ? source : sources[0];
  const sourceGroups = WEAKNESS_SOURCES.filter((source) =>
    visible.some((q) => q.source === source),
  );
  const selectedQuestions = practiceQuestions.filter(
    (q) => q.source === selectedSource,
  );
  const uncertain =
    start.isError &&
    (!(start.error instanceof ApiError) ||
      start.error.status >= 500 ||
      start.error.status === 408);
  const pending = start.isPending || start.isSuccess || uncertain;
  const run = (request: WeaknessStart) => {
    if (startLock.current) return;
    startLock.current = true;
    start.mutate(request, {
      onSuccess: (response) => router.push(reviewAttemptHref(response)),
      onError: () => {
        startLock.current = false;
      },
    });
  };
  const launch = (source: ReviewSource, collectionRef?: string) => {
    if (
      query.isPending ||
      query.isError ||
      pending ||
      !practiceQuestions.some(
        (q) =>
          q.source === source &&
          (!collectionRef || q.collectionRef === collectionRef),
      )
    )
      return;
    setSourceDetails(null);
    setDetailRef(null);
    run({
      source,
      collectionRef,
      ...(sessionSize &&
      maxSessionSize &&
      Number.isInteger(maxSessionSize) &&
      maxSessionSize > 0
        ? {
            questionCount: Math.min(
              sessionSize,
              maxSessionSize,
              practiceQuestions.filter(
                (q) =>
                  q.source === source &&
                  (!collectionRef || q.collectionRef === collectionRef),
              ).length,
            ),
          }
        : {}),
      range: filters.range,
      sort: filters.sort,
      ...(selectedSubject ? { subject: selectedSubject } : {}),
      idempotencyKey: crypto.randomUUID(),
    });
  };
  const mastered = query.data
    ? query.data.questions.filter(
        (q) => q.status === "MASTERED" && filters.sources.includes(q.source),
      ).length
    : null;
  const renderCollection = (collection: WeaknessCollection) => {
    const items = visible.filter(
      (q) => q.collectionRef === collection.collectionRef,
    );
    const available = practiceQuestions.filter(
      (q) => q.collectionRef === collection.collectionRef,
    );
    const canPractice = available.length > 0;
    const fullTitle = learningDisplayTitle(collection.source, collection.title);
    // Keep the original name in the detail view; hide only a leading date here.
    const title = fullTitle.replace(/^\d{4}\.\d{2}\.\d{2}\s+(?=\S)/, "");
    return (
      <div
        key={collection.collectionRef}
        className="grid grid-cols-[minmax(0,1fr)_64px] items-center gap-4 py-2"
        data-review-collection={collection.collectionRef}
      >
        <button
          {...focusProps}
          type="button"
          aria-label={`${fullTitle} 복습 현황 보기`}
          aria-haspopup="dialog"
          onClick={(event) => {
            detailTrigger.current = event.currentTarget;
            setDetailRef(collection.collectionRef);
          }}
          className={`grid min-h-14 min-w-0 grid-cols-[28px_minmax(0,1fr)] items-center gap-3 rounded-lg text-left ${pointerAwareFocusClass}`}
        >
          <LearningSourceIcon
            source={collection.source}
            className="block size-7 shrink-0 text-brand"
          />
          <span className="min-w-0">
            <span className="block break-words text-base font-semibold leading-6 tracking-[-0.3px]">
              {title}
            </span>
            <span className="mt-0.5 flex items-center gap-1 text-[13px] leading-5 text-muted-foreground">
              {WEAKNESS_SOURCE_LABELS[collection.source]} ·{" "}
              {canPractice ? available.length : items.length}문제
              <ChevronRight aria-hidden="true" className="size-3 shrink-0" />
            </span>
          </span>
        </button>
        <button
          key={collection.collectionRef}
          type="button"
          disabled={query.isError || pending || !canPractice}
          onClick={() => launch(collection.source, collection.collectionRef)}
          aria-label={`${fullTitle}, ${canPractice ? `${available.length}문제 복습하기` : "내일 복습 예정"}`}
          className={`${homeUI.compactButton} ${homeUI.secondaryButton} !w-16 disabled:cursor-default`}
        >
          {canPractice ? "복습" : "내일"}
        </button>
      </div>
    );
  };
  return (
    <AppShell
      className="learning-brand-palette flex flex-col pb-[calc(var(--bottom-nav-height)+6rem)]"
      bottomSpacing="none"
    >
      <PracticeHeader
        title="약점공략"
        showBackButton={false}
        separator={false}
      />
      <h1 className="sr-only">약점공략</h1>
      <main className="relative z-0 flex flex-col gap-4 px-6 py-2 md:px-10">
        <section
          aria-label="오늘의 복습 목표"
          aria-busy={query.isPending}
          className="flex items-center justify-between gap-4"
        >
          <div className="min-w-0">
            <h2
              aria-live="polite"
              className="break-keep text-xl font-semibold leading-8 tracking-[-0.5px]"
            >
              {sessionSize !== undefined ? (
                <>
                  오늘{" "}
                  <span
                    id="weakness-today-count"
                    className="whitespace-nowrap tabular-nums text-brand"
                  >
                    {sessionSize}
                    <span>문제</span>
                  </span>{" "}
                  {goalReached ? "복습 완료" : "복습해요"}
                </>
              ) : (
                "오늘의 복습"
              )}
            </h2>
            <button
              {...focusProps}
              ref={countTrigger}
              type="button"
              aria-label="목표 문제 수 변경"
              aria-haspopup="dialog"
              disabled={query.isPending || query.isError || pending}
              onClick={() => setChooseCount(true)}
              className={`mt-1 inline-flex min-h-9 items-center gap-1 rounded-md text-xs text-muted-foreground disabled:opacity-50 ${pointerAwareFocusClass}`}
            >
              목표 문제 수 변경{" "}
              <ChevronDown aria-hidden="true" className="size-3.5" />
            </button>
          </div>
          <div
            role="progressbar"
            aria-label="오늘 복습 진행"
            aria-valuemin={0}
            aria-valuemax={sessionSize}
            aria-valuenow={
              progressKnown ? Math.min(reviewedToday, sessionSize) : undefined
            }
            aria-valuetext={
              progressKnown
                ? `오늘 ${reviewedToday}문제 완료, 목표 ${sessionSize}문제`
                : undefined
            }
            title={
              progressKnown
                ? `오늘 ${reviewedToday}문제 완료, 목표 ${sessionSize}문제`
                : undefined
            }
            className="relative flex size-16 shrink-0 items-center justify-center"
          >
            <svg
              aria-hidden="true"
              viewBox="0 0 80 80"
              className="absolute inset-0 size-16 -rotate-90 text-brand"
              fill="none"
            >
              <circle
                cx="40"
                cy="40"
                r="35"
                stroke="currentColor"
                strokeWidth="4"
                className="text-muted"
              />
              <circle
                cx="40"
                cy="40"
                r="35"
                stroke="currentColor"
                strokeWidth="4"
                strokeLinecap="round"
                strokeDasharray="219.912"
                strokeDashoffset={219.912 * (1 - goalProgress)}
                opacity={goalProgress ? 1 : 0}
              />
            </svg>
            {!progressKnown ? (
              <span
                aria-hidden="true"
                className="text-sm text-muted-foreground"
              >
                –
              </span>
            ) : goalReached ? (
              <Check
                aria-hidden="true"
                className="size-6 text-brand"
                strokeWidth={2.5}
              />
            ) : (
              <Zap className="size-6 text-brand" />
            )}
          </div>
        </section>
        {query.isError && (
          <WeaknessReadError onRetry={() => void query.refetch()} />
        )}
        {start.isError && (
          <p role="alert" className="text-body-medium text-destructive">
            {uncertain ? "복습 시작을 확인하지 못했어요." : start.error.message}{" "}
            <button
              type="button"
              className="underline"
              disabled={start.isPending}
              onClick={() =>
                uncertain && start.variables
                  ? run(start.variables)
                  : (start.reset(), void query.refetch())
              }
            >
              {uncertain ? "다시 시도" : "목록 새로고침"}
            </button>
          </p>
        )}
        {query.isPending && (
          <p role="status" className="text-body-medium text-muted-foreground">
            학습 기록을 불러오는 중이에요.
          </p>
        )}
        {(start.isPending || start.isSuccess) && (
          <p role="status" className="text-sm text-muted-foreground">
            복습을 준비하고 있어요.
          </p>
        )}
        <section
          aria-labelledby="weakness-practice-title"
          className="flex flex-col"
        >
          <h2 id="weakness-practice-title" className="sr-only">
            복습할 과목
          </h2>
          {selectedSubject && (
            <button
              {...focusProps}
              type="button"
              ref={subjectTrigger}
              aria-label={`복습 과목 변경, 현재 ${selectedSubject}`}
              aria-haspopup="dialog"
              aria-expanded={chooseSubject}
              disabled={query.isPending || query.isError || pending}
              onClick={() => changeSubjectPicker(true)}
              className={`flex min-h-11 w-full items-center justify-between gap-4 rounded-lg text-left ${pointerAwareFocusClass}`}
            >
              <span className="min-w-0 break-words text-lg font-semibold leading-7 tracking-[-0.4px]">
                {selectedSubject}
              </span>
              <span className="flex shrink-0 items-center gap-1 text-xs text-muted-foreground">
                변경 <ChevronDown aria-hidden="true" className="size-4" />
              </span>
            </button>
          )}
          {selectedSubject && (
            <p aria-live="polite" className="sr-only">
              {selectedSubject} · 지금 복습 {practiceQuestions.length}문제
              {visible.length > practiceQuestions.length &&
                ` · 내일 예정 ${visible.length - practiceQuestions.length}문제`}
            </p>
          )}
          <div aria-busy={query.isPending} className="space-y-1">
            {sourceGroups.map((source) => {
              const available = practiceQuestions.filter(
                (q) => q.source === source,
              ).length;
              const tomorrow =
                visible.filter((q) => q.source === source).length - available;
              const selected = source === selectedSource;
              return (
                <div
                  key={source}
                  data-review-source={source}
                  className="grid grid-cols-[minmax(0,1fr)_44px] items-center gap-3 py-1"
                >
                  <button
                    {...focusProps}
                    type="button"
                    aria-label={`${WEAKNESS_SOURCE_LABELS[source]} 복습 모음 보기`}
                    aria-haspopup="dialog"
                    onClick={(event) => {
                      sourceDetailTrigger.current = event.currentTarget;
                      setSourceDetails(source);
                    }}
                    className={`grid min-h-14 min-w-0 grid-cols-[28px_minmax(0,1fr)] items-center gap-3 rounded-lg text-left ${pointerAwareFocusClass}`}
                  >
                    <LearningSourceIcon
                      source={source}
                      className="block size-7 shrink-0 text-brand"
                    />
                    <span className="min-w-0">
                      <span
                        data-source-title
                        className="block text-base font-semibold leading-6 tracking-[-0.3px]"
                      >
                        {WEAKNESS_SOURCE_LABELS[source]}
                      </span>
                      <span
                        data-source-description
                        className="mt-0.5 flex items-center gap-1 text-[13px] leading-5 text-muted-foreground"
                      >
                        <span>
                          {available
                            ? `지금 복습 ${available}문제`
                            : "내일 복습 예정"}
                          {available > 0 && tomorrow > 0
                            ? ` · 내일 ${tomorrow}문제`
                            : ""}
                        </span>
                        <ChevronRight
                          aria-hidden="true"
                          className="size-3.5 shrink-0"
                        />
                      </span>
                    </span>
                  </button>
                  <button
                    {...focusProps}
                    type="button"
                    aria-label={`${WEAKNESS_SOURCE_LABELS[source]} 선택`}
                    aria-pressed={selected}
                    disabled={!available || query.isError || pending}
                    onClick={() => setSource(source)}
                    className={`flex size-11 items-center justify-center rounded-lg disabled:cursor-default ${pointerAwareFocusClass}`}
                  >
                    <span
                      aria-hidden="true"
                      className={`flex size-5 shrink-0 items-center justify-center rounded-full ${selected ? "bg-brand text-white" : "bg-muted text-muted-foreground"}`}
                    >
                      {selected && (
                        <Check className="size-3.5" strokeWidth={2.5} />
                      )}
                    </span>
                  </button>
                </div>
              );
            })}
            {!query.isPending && !query.isError && !scheduled.length && (
              <div className="py-4 text-center">
                <RotateCcw
                  aria-hidden="true"
                  className="mx-auto mb-3 h-8 w-8 text-gray-300"
                />
                <p className="text-body-medium text-muted-foreground">
                  오늘 다시 풀 약점 문제가 없어요.
                </p>
              </div>
            )}
          </div>
        </section>
        <section aria-label="나의 약점 분야" className="mt-2">
          <div className="flex min-h-11 items-center justify-between gap-3">
            <h2 className="text-[15px] font-semibold leading-6 tracking-[-0.3px]">
              오답률이 높은 과목
            </h2>
            <button
              {...focusProps}
              type="button"
              ref={ratesTrigger}
              aria-label="과목별 오답률 전체보기"
              aria-haspopup="dialog"
              aria-expanded={showSubjectRates}
              aria-controls={
                showSubjectRates ? "weakness-rates-sheet" : undefined
              }
              disabled={query.isPending || query.isError || !fields.length}
              onClick={() => setShowSubjectRates(true)}
              className={`inline-flex min-h-11 min-w-16 shrink-0 items-center justify-end gap-1 rounded-lg text-xs text-muted-foreground disabled:opacity-40 ${pointerAwareFocusClass}`}
            >
              전체보기 <ChevronRight aria-hidden="true" className="size-3.5" />
            </button>
          </div>
          {!query.isError && !query.isPending && fields.length ? (
            <table
              id="weakness-field-rates"
              className="w-full table-fixed border-collapse"
              aria-label="오답률 상위 5개 과목"
            >
              <colgroup>
                <col className="w-[35%]" />
                <col />
                <col className="w-[59px]" />
              </colgroup>
              <thead className="sr-only">
                <tr>
                  <th scope="col">과목</th>
                  <th scope="col" colSpan={2}>
                    오답률
                  </th>
                </tr>
              </thead>
              <tbody>
                {fields.slice(0, 5).map((field) => (
                  <tr key={field.subject} className="h-10">
                    <th
                      scope="row"
                      className="break-keep py-1 pr-2.5 text-left align-middle text-sm font-medium leading-5 [overflow-wrap:anywhere] max-[360px]:text-[13px]"
                    >
                      {field.subject}
                    </th>
                    <td className="py-1 align-middle">
                      <div
                        aria-hidden="true"
                        className="h-[7px] overflow-hidden rounded-full bg-muted"
                      >
                        <div
                          className="h-full rounded-full bg-brand/70"
                          style={{
                            width: `${Math.min(100, Math.max(0, field.wrongRate))}%`,
                          }}
                        />
                      </div>
                    </td>
                    <td className="py-1 text-right align-middle text-lg font-semibold tabular-nums leading-6 tracking-[-0.3px]">
                      {Math.round(field.wrongRate * 10) / 10}
                      <span className="ml-px text-xs font-normal text-muted-foreground">
                        %
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <p role="status" className="py-2 text-sm text-muted-foreground">
              {query.isError
                ? "오답률을 불러오지 못했어요."
                : query.isPending
                  ? "오답률을 불러오는 중이에요."
                  : "표시할 오답률이 없어요."}
            </p>
          )}
          <div className="mt-2.5 flex min-h-11 items-center justify-between gap-3">
            <Link
              href={weaknessHref(filters, "mastered")}
              className="flex min-h-11 min-w-0 flex-1 items-center gap-1.5 rounded-lg text-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
            >
              <span>
                지난 7일 극복한 문제{" "}
                <strong className="font-semibold text-brand">
                  {recentlyMastered(query.data, filters) ?? "–"}개
                </strong>
                <span className="sr-only">
                  {" "}
                  · 극복한 문제 {mastered ?? "–"}개 모두 보기
                </span>
              </span>
              <ChevronRight
                aria-hidden="true"
                className="size-3.5 shrink-0 text-muted-foreground"
              />
            </Link>
            <Link
              href={weaknessHref(filters, "areas")}
              aria-label="나의 약점 분야 설정"
              className="inline-flex min-h-11 shrink-0 items-center gap-1 rounded-lg text-xs text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
            >
              <SettingsIcon
                aria-hidden="true"
                viewBox="0 0 32 32"
                className="size-3.5 shrink-0"
              />
              필터
            </Link>
          </div>
        </section>
      </main>
      <footer className="fixed bottom-[var(--bottom-nav-height)] left-1/2 z-40 w-full max-w-app -translate-x-1/2 bg-background px-6 pb-9 pt-3 md:px-10">
        <Button
          aria-label="복습 시작"
          className="h-12 w-full rounded-xl bg-brand text-base font-semibold text-white hover:bg-brand/90"
          disabled={
            query.isPending ||
            query.isError ||
            pending ||
            !selectedQuestions.length
          }
          onClick={() => selectedSource && launch(selectedSource)}
        >
          {pending
            ? "복습 준비 중"
            : query.isPending
              ? "불러오는 중"
              : query.isError
                ? "학습 기록을 확인해 주세요"
                : selectedQuestions.length
                  ? "복습 시작"
                  : "복습할 문제가 없어요"}
        </Button>
      </footer>
      <Dialog open={chooseCount} onOpenChange={setChooseCount}>
        <DialogContent
          className="learning-brand-palette rounded-2xl border-0 shadow-none"
          onOpenAutoFocus={(event) => {
            event.preventDefault();
            countTitle.current?.focus({ preventScroll: true });
          }}
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            restoreFocus(countTrigger.current);
          }}
        >
          <DialogTitle
            ref={countTitle}
            tabIndex={-1}
            className="pr-5 text-lg font-semibold outline-none"
          >
            목표 문제 수 변경
          </DialogTitle>
          <DialogDescription className="text-sm">
            하루에 복습하고 싶은 문제 수를 정해요.
          </DialogDescription>
          <div
            role="group"
            aria-label="목표 문제 수"
            className="grid grid-cols-3 gap-2 py-2"
          >
            {WEAKNESS_REVIEW_COUNTS.map((count) => (
              <button
                {...focusProps}
                key={count}
                type="button"
                aria-pressed={sessionSize === count}
                onClick={() => changeCount(count)}
                className={`min-h-12 rounded-lg text-base font-semibold ${pointerAwareFocusClass} ${sessionSize === count ? "bg-brandSecondary text-brand" : "text-muted-foreground"}`}
              >
                {count}문제
              </button>
            ))}
          </div>
        </DialogContent>
      </Dialog>
      <Dialog
        open={!!sourceDetails}
        onOpenChange={(open) => {
          if (!open) setSourceDetails(null);
        }}
      >
        <DialogContent
          className="learning-brand-palette rounded-2xl border-0 shadow-none"
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            restoreFocus(sourceDetailTrigger.current);
          }}
        >
          <DialogTitle className="pr-5 text-lg font-semibold">
            {sourceDetails && WEAKNESS_SOURCE_LABELS[sourceDetails]} 복습 모음
          </DialogTitle>
          <DialogDescription className="text-sm">
            {selectedSubject} · 모음별 기록을 확인하거나 따로 복습할 수 있어요.
          </DialogDescription>
          <div className="space-y-1">
            {collections
              .filter((collection) => collection.source === sourceDetails)
              .map(renderCollection)}
          </div>
        </DialogContent>
      </Dialog>
      <Dialog open={chooseSubject} onOpenChange={changeSubjectPicker}>
        <DialogContent
          className="learning-brand-palette flex max-h-[min(36rem,calc(100dvh-2rem))] flex-col overflow-hidden rounded-2xl border-0 shadow-none"
          onOpenAutoFocus={(event) => {
            event.preventDefault();
            subjectTitle.current?.focus({ preventScroll: true });
            selectedOption.current?.scrollIntoView({ block: "nearest" });
          }}
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            restoreFocus(subjectTrigger.current);
          }}
        >
          <DialogTitle
            ref={subjectTitle}
            tabIndex={-1}
            className="pr-5 text-lg font-semibold outline-none"
          >
            복습할 과목
          </DialogTitle>
          <DialogDescription className="sr-only">
            과목을 검색하거나 목록에서 선택하세요. 문제 수는 지금 복습할 수 있는
            문제를 기준으로 표시해요.
          </DialogDescription>
          <label className="flex shrink-0 items-center gap-2 rounded-lg bg-muted/60 px-3 focus-within:ring-2 focus-within:ring-brand">
            <Search
              aria-hidden="true"
              className="size-4 shrink-0 text-muted-foreground"
            />
            <span className="sr-only">과목 검색</span>
            <input
              type="search"
              value={subjectSearch}
              onChange={(event) => setSubjectSearch(event.target.value)}
              placeholder="과목 검색"
              className="h-11 min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-muted-foreground"
            />
          </label>
          <div
            role="group"
            aria-label="복습 과목 선택"
            className="min-h-0 overflow-y-auto overscroll-contain"
          >
            {subjectOptions.map((name) => {
              const available = questions.filter(
                (q) => q.subject === name,
              ).length;
              const selected = selectedSubject === name;
              return (
                <button
                  {...focusProps}
                  key={name}
                  type="button"
                  ref={selected ? selectedOption : undefined}
                  aria-pressed={selected}
                  onClick={() => {
                    setSubject(name);
                    changeSubjectPicker(false);
                  }}
                  className={`flex min-h-14 w-full items-center gap-3 rounded-lg px-2 py-3 text-left ${pointerAwareFocusClass} ${selected ? "bg-brandSecondary text-brand" : "text-foreground"}`}
                >
                  <span className="min-w-0 flex-1 break-words text-sm font-medium leading-6">
                    {name}
                  </span>
                  <span className="shrink-0 text-xs tabular-nums text-muted-foreground">
                    {available ? `${available}문제` : "내일 예정"}
                  </span>
                  <Check
                    aria-hidden="true"
                    className={`size-4 shrink-0 ${selected ? "" : "invisible"}`}
                  />
                </button>
              );
            })}
            {!subjectOptions.length && (
              <p
                role="status"
                className="py-8 text-center text-sm text-muted-foreground"
              >
                검색 결과가 없어요.
              </p>
            )}
          </div>
        </DialogContent>
      </Dialog>
      <Dialog
        open={!!detailCollection}
        onOpenChange={(open) => {
          if (!open) setDetailRef(null);
        }}
      >
        <DialogContent
          className="learning-brand-palette rounded-2xl border-0 shadow-none"
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            restoreFocus(detailTrigger.current);
          }}
        >
          <DialogTitle className="break-words pr-5 text-base font-semibold leading-6">
            {detailCollection &&
              learningDisplayTitle(
                detailCollection.source,
                detailCollection.title,
              )}
          </DialogTitle>
          <DialogDescription className="text-sm">
            {detailCollection &&
              WEAKNESS_SOURCE_LABELS[detailCollection.source]}{" "}
            · {detailQuestions.length}문제의 복습 현황
          </DialogDescription>
          <ul className="space-y-6 py-2">
            {detailQuestions.map((q, index) => (
              <li key={q.id} className="space-y-2">
                <p className="break-words text-sm font-medium leading-6">
                  {index + 1}. {q.subject}
                  {q.topic ? ` · ${q.topic}` : ""}
                </p>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs leading-5 text-muted-foreground">
                  <span>
                    다음 복습{" "}
                    {weaknessReviewDay(q.dueDate, query.data?.serverDate) ??
                      q.dueDate ??
                      "–"}
                  </span>
                  <span className="inline-flex items-center gap-2">
                    완료한 단계{" "}
                    <strong className="tabular-nums">
                      {q.consecutiveCorrect}/{reviewSteps}
                    </strong>
                    <span aria-hidden="true" className="inline-flex gap-1">
                      {Array.from(
                        { length: reviewSteps },
                        (_, step) => step + 1,
                      ).map((step) => (
                        <span
                          key={step}
                          className={`h-1 w-4 rounded-full ${q.consecutiveCorrect >= step ? "bg-brand" : "bg-gray-100"}`}
                        />
                      ))}
                    </span>
                  </span>
                </div>
                <p className="text-xs leading-5 text-muted-foreground">
                  최근 오답 {koreanStudyDate(q.lastWrongAt) ?? "없음"}
                </p>
              </li>
            ))}
          </ul>
        </DialogContent>
      </Dialog>
      <WeaknessRatesSheet
        open={showSubjectRates}
        onOpenChange={setShowSubjectRates}
        onClose={() => restoreFocus(ratesTrigger.current)}
        fields={fields}
        basis={weaknessRateBasis(query.data, filters)}
        filters={filters}
        pending={query.isPending}
        isError={query.isError}
        onRetry={() => void query.refetch()}
      />
    </AppShell>
  );
}
