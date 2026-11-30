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
  Info,
  RotateCcw,
  Search,
} from "lucide-react";
import { Zap } from "@/components/home/icons";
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
import { useAuthIdentity } from "@/hooks/useAuthIdentity";
import { useStartWeaknessMutation } from "@/hooks/mutations/useStartWeaknessMutation";
import { usePointerAwareFocus } from "@/hooks/usePointerAwareFocus";
import { reviewAttemptHref } from "@/lib/learning/review";
import { learningDisplayTitle } from "@/lib/learning/attemptLabels";
import type { ReviewSource } from "@/types/review";
import {
  WEAKNESS_SOURCE_LABELS,
  weaknessHref,
  weaknessQuestions,
  scheduledWeaknessQuestions,
  weaknessReviewDay,
  weaknessFields,
  recentlyMastered,
  koreanStudyDate,
  type WeaknessFilters,
  type WeaknessStart,
} from "@/lib/learning/weakness";
import { WeaknessReadError } from "./WeaknessParts";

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
  const userId = useAuthIdentity();
  const { focusProps, restoreFocus } = usePointerAwareFocus();
  const startLock = useRef(false);
  const [subject, setSubject] = useState<string | null>(null);
  const [chooseSource, setChooseSource] = useState(false);
  const combinedTrigger = useRef<HTMLButtonElement>(null);
  const [showFieldHelp, setShowFieldHelp] = useState(false);
  const fieldHelp = useRef<HTMLButtonElement>(null);
  const [chooseSubject, setChooseSubject] = useState(false);
  const [subjectSearch, setSubjectSearch] = useState("");
  const subjectTrigger = useRef<HTMLButtonElement>(null);
  const subjectTitle = useRef<HTMLHeadingElement>(null);
  const selectedOption = useRef<HTMLButtonElement>(null);
  const [showDetails, setShowDetails] = useState(false);
  const detailTrigger = useRef<HTMLButtonElement>(null);
  const preferenceKey = userId
    ? `pillchat:weakness:review-size:${userId}`
    : null;
  const [preference, setPreference] = useState<{
    key: string;
    count: number;
  } | null>(null);
  useEffect(() => {
    if (!preferenceKey) return;
    try {
      const count = Number(window.localStorage.getItem(preferenceKey));
      if (Number.isInteger(count) && count > 0)
        setPreference({ key: preferenceKey, count });
    } catch {
      // The default is available even when device storage is disabled.
    }
  }, [preferenceKey]);
  const questions = weaknessQuestions(query.data, filters);
  const scheduled = scheduledWeaknessQuestions(query.data, filters);
  const subjects = [...new Set(scheduled.map((q) => q.subject))];
  const selectedSubject =
    subject && subjects.includes(subject) ? subject : null;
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
    (q) => !selectedSubject || q.subject === selectedSubject,
  );
  const reviewSteps = query.data?.reviewSteps ?? 2;
  const maxSessionSize = query.data?.maxReviewSessionSize;
  const sessionSize =
    maxSessionSize && preference && preference.key === preferenceKey
      ? Math.min(preference.count, maxSessionSize)
      : query.data?.reviewSessionSize;
  const changeCount = (count: number) => {
    if (
      !preferenceKey ||
      !maxSessionSize ||
      count < 1 ||
      count > maxSessionSize
    )
      return;
    setPreference({ key: preferenceKey, count });
    try {
      window.localStorage.setItem(preferenceKey, String(count));
    } catch {
      // The selected count can still be used for this session.
    }
  };
  const reviewedToday = query.data?.reviewedToday;
  const progressKnown =
    sessionSize !== undefined && reviewedToday !== undefined;
  const goalProgress =
    sessionSize && reviewedToday !== undefined
      ? Math.min(1, Math.max(0, reviewedToday / sessionSize))
      : 0;
  const goalReached = !!sessionSize && goalProgress === 1;
  const fields = weaknessFields(query.data, filters);
  const visible = scheduled.filter(
    (q) => !selectedSubject || q.subject === selectedSubject,
  );
  const collections = new Map(
    query.data?.collections.map((item) => [item.collectionRef, item]),
  );
  const sources = filters.sources.filter((source) =>
    practiceQuestions.some((q) => q.source === source),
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
  const countFor = (source: ReviewSource) =>
    practiceQuestions.filter((question) => question.source === source).length;
  const launch = (source: ReviewSource) => {
    if (query.isPending || query.isError || pending || !countFor(source))
      return;
    setChooseSource(false);
    run({
      source,
      range: filters.range,
      sort: filters.sort,
      ...(selectedSubject ? { subject: selectedSubject } : {}),
      ...(maxSessionSize && sessionSize ? { questionCount: sessionSize } : {}),
      idempotencyKey: crypto.randomUUID(),
    });
  };
  const mastered = query.data
    ? query.data.questions.filter(
        (q) => q.status === "MASTERED" && filters.sources.includes(q.source),
      ).length
    : null;
  return (
    <AppShell
      className="learning-brand-palette flex flex-col"
      bottomSpacing="cta"
    >
      <PracticeHeader
        title="약점공략"
        showBackButton={false}
        separator={false}
      />
      <h1 className="sr-only">약점공략</h1>
      <main className="flex flex-col gap-8 px-6 pb-6 pt-4 md:px-10">
        <section
          aria-label="오늘의 복습 목표"
          aria-busy={query.isPending}
          className="flex items-center justify-between gap-4"
        >
          <h2
            aria-live="polite"
            className="min-w-0 break-keep text-xl font-semibold leading-8 tracking-[-0.5px]"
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
          <h2 id="weakness-practice-title" className="text-lg font-semibold">
            복습할 문제
          </h2>
          {subjects.length > 0 && (
            <button
              {...focusProps}
              type="button"
              ref={subjectTrigger}
              aria-label={`복습 과목 변경, 현재 ${selectedSubject ?? "전체 과목"}`}
              aria-haspopup="dialog"
              aria-expanded={chooseSubject}
              disabled={query.isPending || query.isError || pending}
              onClick={() => changeSubjectPicker(true)}
              className={`flex min-h-11 w-full items-center justify-between gap-4 rounded-lg text-left ${pointerAwareFocusClass}`}
            >
              <span className="min-w-0 break-words text-lg font-semibold leading-7 tracking-[-0.4px]">
                {selectedSubject ?? "전체 과목"}
              </span>
              <span className="flex shrink-0 items-center gap-1 text-xs text-muted-foreground">
                변경 <ChevronDown aria-hidden="true" className="size-4" />
              </span>
            </button>
          )}
          {visible.length > 0 && (
            <p aria-live="polite" className="text-sm text-muted-foreground">
              지금 복습 {practiceQuestions.length}문제
              {visible.length > practiceQuestions.length &&
                ` · 내일 예정 ${visible.length - practiceQuestions.length}문제`}
            </p>
          )}
          <div aria-busy={query.isPending} className="space-y-1">
            {visible.length > 0 && (
              <button
                {...focusProps}
                ref={detailTrigger}
                type="button"
                aria-haspopup="dialog"
                onClick={() => setShowDetails(true)}
                className={`flex min-h-11 items-center gap-1 rounded-lg text-sm font-medium text-brand ${pointerAwareFocusClass}`}
              >
                복습 현황 보기
                <ChevronRight aria-hidden="true" className="size-4" />
              </button>
            )}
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
        <section aria-label="나의 약점 분야">
          <div className="flex items-center justify-between gap-3">
            <div className="flex min-w-0 items-center">
              <h2 className="text-[15px] font-semibold leading-6 tracking-[-0.3px]">
                조금 더 복습할 과목
              </h2>
              <div className="shrink-0">
                <button
                  {...focusProps}
                  type="button"
                  ref={fieldHelp}
                  aria-label="나의 약점 분야 안내"
                  aria-haspopup="dialog"
                  aria-expanded={showFieldHelp}
                  onClick={() => setShowFieldHelp((open) => !open)}
                  className={`inline-flex h-11 w-11 items-center justify-center rounded-lg text-muted-foreground ${pointerAwareFocusClass}`}
                >
                  <Info
                    aria-hidden="true"
                    className="h-4 w-4"
                    strokeWidth={1.5}
                  />
                </button>
              </div>
            </div>
            <Link
              href={weaknessHref(filters, "areas")}
              aria-label="나의 약점 분야 설정"
              className="inline-flex min-h-11 shrink-0 items-center gap-1 rounded-lg text-xs text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
            >
              <SettingsIcon
                aria-hidden="true"
                viewBox="0 0 32 32"
                className="h-4 w-4 shrink-0"
              />
              필터 설정
            </Link>
          </div>
          {fields.length ? (
            <table
              className="mt-2 w-full table-fixed border-collapse"
              aria-label="복습 대상 비율 상위 3개 분야"
            >
              <colgroup>
                <col className="w-[38%]" />
                <col />
              </colgroup>
              <thead className="sr-only">
                <tr>
                  <th scope="col">과목</th>
                  <th scope="col">복습 대상 비율</th>
                </tr>
              </thead>
              <tbody>
                {fields.slice(0, 3).map((field) => (
                  <tr key={field.subject} className="h-16">
                    <th
                      scope="row"
                      className="break-words py-3 pr-4 text-left align-middle text-sm font-medium leading-5"
                    >
                      {field.subject}
                    </th>
                    <td className="py-3 align-middle">
                      <div className="flex items-center gap-3">
                        <div
                          aria-hidden="true"
                          className="h-2 min-w-0 flex-1 overflow-hidden rounded-full bg-muted"
                        >
                          <div
                            className="h-full rounded-full bg-brand/60"
                            style={{
                              width: `${Math.min(100, Math.max(0, field.wrongRate))}%`,
                            }}
                          />
                        </div>
                        <span className="w-[58px] shrink-0 text-right text-lg font-semibold tabular-nums">
                          {Math.round(field.wrongRate * 10) / 10}%
                        </span>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <p className="mt-2 text-body-medium text-muted-foreground">
              {query.isPending
                ? "약점 분야를 불러오는 중이에요."
                : query.data
                  ? "현재 약점으로 남아 있는 분야가 없어요."
                  : "약점 분야를 불러오지 못했어요."}
            </p>
          )}
          <Link
            href={weaknessHref(filters, "mastered")}
            className="mt-4 flex min-h-12 items-center justify-between gap-3 rounded-lg text-[13px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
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
              className="h-4 w-4 shrink-0 text-muted-foreground"
            />
          </Link>
        </section>
      </main>
      <footer className="fixed bottom-[var(--bottom-nav-height)] left-1/2 z-40 flex w-full max-w-app -translate-x-1/2 items-stretch gap-3 border-t bg-card px-6 py-3 md:px-10">
        {maxSessionSize && sessionSize && (
          <label className="flex min-h-12 shrink-0 items-center gap-1 rounded-lg border px-2 text-sm">
            <span className="sr-only">복습 문제 수</span>
            <select
              className="min-h-11 bg-transparent py-1 pl-1 text-base focus-visible:outline-brand"
              value={sessionSize}
              disabled={pending}
              onChange={(event) => changeCount(Number(event.target.value))}
            >
              {Array.from(
                { length: maxSessionSize },
                (_, index) => index + 1,
              ).map((count) => (
                <option key={count} value={count}>
                  {count}문제
                </option>
              ))}
            </select>
          </label>
        )}
        <Button
          {...focusProps}
          ref={combinedTrigger}
          type="button"
          aria-label="복습 시작"
          aria-haspopup={sources.length > 1 ? "dialog" : undefined}
          disabled={
            query.isPending || query.isError || pending || sources.length === 0
          }
          className="h-12 min-w-0 flex-1 bg-brand text-brand-foreground hover:bg-brand"
          onClick={() =>
            sources.length === 1 ? launch(sources[0]) : setChooseSource(true)
          }
        >
          {sources.length === 1 && sessionSize
            ? `${Math.min(sessionSize, countFor(sources[0]))}문제 복습 시작`
            : "복습 시작"}
        </Button>
      </footer>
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
            {!searchTerm && (
              <button
                {...focusProps}
                type="button"
                ref={selectedSubject === null ? selectedOption : undefined}
                aria-pressed={selectedSubject === null}
                className={`flex min-h-14 w-full items-center justify-between rounded-lg px-2 py-3 text-left text-sm font-medium ${pointerAwareFocusClass} ${selectedSubject === null ? "bg-brandSecondary text-brand" : ""}`}
                onClick={() => {
                  setSubject(null);
                  changeSubjectPicker(false);
                }}
              >
                전체 과목{" "}
                <span className="text-xs text-muted-foreground">
                  {questions.length}문제
                </span>
              </button>
            )}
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
      <Dialog open={showDetails} onOpenChange={setShowDetails}>
        <DialogContent
          className="learning-brand-palette rounded-2xl border-0 shadow-none"
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            restoreFocus(detailTrigger.current);
          }}
        >
          <DialogTitle className="pr-5 text-base font-semibold">
            복습 현황
          </DialogTitle>
          <DialogDescription className="text-sm">
            {selectedSubject ?? "전체 과목"} · {visible.length}문제
          </DialogDescription>
          <ul className="max-h-[50dvh] space-y-6 overflow-y-auto overscroll-contain py-2">
            {visible.map((q, index) => (
              <li key={q.id} className="space-y-2">
                <p className="break-words text-sm font-medium leading-6">
                  {index + 1}. {q.subject}
                  {q.topic ? ` · ${q.topic}` : ""}
                </p>
                <p className="text-xs text-muted-foreground">
                  {learningDisplayTitle(
                    q.source,
                    collections.get(q.collectionRef)?.title,
                  )}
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
      <Dialog open={showFieldHelp} onOpenChange={setShowFieldHelp}>
        <DialogContent
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            restoreFocus(fieldHelp.current);
          }}
        >
          <DialogTitle>복습 비율은 어떻게 계산하나요?</DialogTitle>
          <DialogDescription>
            최근 30일 최초 풀이 기준 · 오답·미응답 또는 현재 북마크한 문제 비율
          </DialogDescription>
          <div className="space-y-3 text-sm leading-6 text-muted-foreground">
            <p>
              북마크·오답·미응답 문제를 복습해요. 예정일에 맞힐 때마다 복습
              간격이 늘어나요.
            </p>
            <p>오늘 푼 문제는 내일부터 다시 보여요.</p>
            <Link
              href={weaknessHref(filters, "classification")}
              aria-label="학습 분류 기준 보기"
              className="inline-flex min-h-11 items-center gap-1 text-sm font-medium text-brand"
            >
              분류 기준 보기{" "}
              <ChevronRight aria-hidden="true" className="size-4" />
            </Link>
          </div>
        </DialogContent>
      </Dialog>
      <Dialog open={chooseSource} onOpenChange={setChooseSource}>
        <DialogContent
          className="learning-brand-palette"
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            restoreFocus(combinedTrigger.current);
          }}
        >
          <DialogTitle>복습할 문제 출처</DialogTitle>
          <DialogDescription>
            한 번에 한 출처의 문제를 복습해요.
          </DialogDescription>
          <div
            className="max-h-48 space-y-3 overflow-y-auto overscroll-contain"
            role="group"
            aria-label="복습할 문제 출처 선택지"
          >
            {sources.map((source) => (
              <Button
                key={source}
                variant="ghost"
                className="h-14 w-full justify-start gap-3 text-sm font-medium"
                disabled={pending}
                onClick={() => launch(source)}
              >
                <LearningSourceIcon
                  source={source}
                  className="!size-6 text-brand"
                />
                <span className="flex-1 text-left">
                  {WEAKNESS_SOURCE_LABELS[source]}
                </span>
                <span className="text-xs font-normal text-muted-foreground">
                  {Math.min(sessionSize ?? countFor(source), countFor(source))}
                  문제
                </span>
                <ChevronRight
                  aria-hidden="true"
                  className="!size-4 text-muted-foreground"
                />
              </Button>
            ))}
          </div>
        </DialogContent>
      </Dialog>
    </AppShell>
  );
}
