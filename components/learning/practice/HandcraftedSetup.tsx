"use client";

import { useEffect, useRef, useState } from "react";
import { BookOpen, ChevronDown, ChevronRight } from "lucide-react";
import {
  useHandcraftedSubjectsQuery,
  useHandcraftedAvailabilityQuery,
} from "@/hooks/queries/useHandcraftedSelectionQueries";
import Link from "next/link";
import type { LearningSession } from "@/hooks/useLearningSession";
import { handcraftedSubjects } from "@/lib/learning/handcraftedSubjects";
import {
  handcraftedTopicFilter,
  handcraftedUnits,
  normalizeTopicIds,
} from "@/lib/learning/handcraftedScope";
import { LoadingIndicator } from "@/components/atoms/LoadingIndicator";
import { HANDCRAFTED_REVIEW_NOTICE } from "@/lib/legal/policy";

export default function HandcraftedSetup({
  session: s,
}: {
  session: LearningSession;
}) {
  const initial =
    typeof window === "undefined"
      ? new URLSearchParams()
      : new URLSearchParams(window.location.search);
  const [subjectId, setSubjectId] = useState(initial.get("subject") ?? "");
  const restoredTopics = initial.getAll("topics");
  const legacyTopic = initial.get("topic");
  const [unitId, setUnitId] = useState<string | null>(
    initial.has("unit")
      ? initial.get("unit")
      : legacyTopic || restoredTopics.length
        ? ""
        : null,
  );
  const [topicIds, setTopicIds] = useState<string[] | null>(
    initial.get("scope") === "all"
      ? null
      : restoredTopics.length
        ? restoredTopics
        : legacyTopic
          ? [legacyTopic]
          : [],
  );
  const [editingUnit, setEditingUnit] = useState(false);
  const scopeOptionsRef = useRef<HTMLDivElement>(null);
  const changeUnitRef = useRef<HTMLButtonElement>(null);
  const focusScopeAfterChange = useRef(false);
  const [count, setCount] = useState<number | "all">(
    Math.min(30, Math.max(1, Number(initial.get("count")) || 3)),
  );
  const subjectsQuery = useHandcraftedSubjectsQuery();
  const options = s.catalog
    ? handcraftedSubjects(subjectsQuery.data ?? [], s.catalog)
    : [];
  const selected =
    options.find(
      (item) => item.optionId === subjectId && item.availableCount > 0,
    ) ?? options.find((item) => item.availableCount > 0);
  const subject = selected?.learningSubject;
  const units = handcraftedUnits(subject);
  const unit = units.find((item) => item.unitId === unitId);
  const unitChosen =
    selected?.optionId === subjectId && (unitId === "" || !!unit);
  const isUnitOnly = (item: (typeof units)[number]) =>
    item.topicIds.length === 1 &&
    subject?.topics.some(
      (topic) => topic.topicId === item.topicIds[0] && topic.name === item.name,
    );
  const unitOnly = unit
    ? isUnitOnly(unit)
    : unitId === "" && units.length > 0 && units.every(isUnitOnly);
  const scopeTopicIds = unitOnly ? (unit?.topicIds ?? null) : topicIds;
  const showTopics = unitChosen && !editingUnit && !unitOnly;
  const topics = (subject?.topics ?? []).filter(
    (topic) => !unit || unit.topicIds.includes(topic.topicId),
  );
  const selectableTopicIds = topics
    .filter((topic) => topic.availableCount > 0)
    .map((topic) => topic.topicId);
  const selectedIds =
    scopeTopicIds === null ? selectableTopicIds : scopeTopicIds;
  const validSelection =
    scopeTopicIds === null
      ? unitId === ""
      : scopeTopicIds.every((id) =>
          topics.some((topic) => topic.topicId === id),
        );
  const scopeReady =
    unitChosen &&
    !editingUnit &&
    validSelection &&
    (scopeTopicIds === null ||
      (unitOnly ? selectableTopicIds.length > 0 : selectedIds.length > 0));
  const filter =
    subject && scopeReady
      ? handcraftedTopicFilter(
          subject,
          scopeTopicIds,
          s.catalog?.capabilities?.handcraftedMultiTopic === true,
        )
      : null;
  const unsupportedMultiple = scopeReady && !filter;
  const allSelected =
    topicIds === null ||
    (!!unit &&
      selectableTopicIds.length > 0 &&
      selectableTopicIds.every((id) => selectedIds.includes(id)));
  const allUnitsLabel = units.length ? "전체 단원" : "전체 범위";
  const availability = useHandcraftedAvailabilityQuery(
    scopeReady && filter ? subject?.subjectId : undefined,
    filter ?? undefined,
  );
  useEffect(() => {
    if (selected && selected.optionId !== subjectId) {
      setSubjectId(selected.optionId);
      setUnitId(null);
      setTopicIds([]);
      setEditingUnit(false);
    }
  }, [selected, subjectId]);
  useEffect(() => {
    if (!focusScopeAfterChange.current) return;
    const target =
      unitOnly && !editingUnit
        ? changeUnitRef.current
        : (scopeOptionsRef.current?.querySelector<HTMLButtonElement>(
            'button[aria-pressed="true"]:not(:disabled)',
          ) ??
          scopeOptionsRef.current?.querySelector<HTMLButtonElement>(
            "button:not(:disabled)",
          ));
    target?.focus({ preventScroll: true });
    focusScopeAfterChange.current = false;
  }, [unitChosen, editingUnit, unitId, subjectId, unitOnly]);
  function resetScope() {
    focusScopeAfterChange.current = true;
    setUnitId(null);
    setTopicIds([]);
    setEditingUnit(false);
  }
  function chooseUnit(nextUnitId: string) {
    focusScopeAfterChange.current = true;
    if (unitId !== nextUnitId) setTopicIds([]);
    setUnitId(nextUnitId);
    setEditingUnit(false);
  }
  function toggleTopic(id: string) {
    const next = new Set(selectedIds);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setTopicIds(normalizeTopicIds([...next]));
  }
  const available = availability.data?.newCount ?? 0;
  const maxQuestionCount = Math.min(30, available);
  const questionCount =
    count === "all" ? maxQuestionCount : Math.min(count, maxQuestionCount);
  // Retain a valid count restored from a previous session, and show each count only once.
  const countOptions =
    maxQuestionCount > 0
      ? [...new Set([3, 5, 10, 20, 30, questionCount, maxQuestionCount])]
          .filter((value) => value > 0 && value <= maxQuestionCount)
          .sort((a, b) => a - b)
      : [];
  const groups = options.reduce<Record<string, typeof options>>(
    (result, item) => {
      (result[item.categoryName || "과목"] ??= []).push(item);
      return result;
    },
    {},
  );
  const canStart =
    !s.disabled &&
    scopeReady &&
    !!filter &&
    !subjectsQuery.isError &&
    !availability.isPending &&
    !availability.isError &&
    !!subject &&
    questionCount >= 1 &&
    available > 0;
  return (
    <main className="px-6 pb-7 pt-5 md:px-10 md:pt-7">
      <section>
        <h1 className="text-[22px] font-bold leading-8 tracking-[-0.6px]">
          오늘 풀 문제를 골라요
        </h1>
        <p className="mt-2 text-[13px] leading-5 text-muted-foreground">
          전문가가 만들고 검수한 새 문제로 시작해요.
        </p>
      </section>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          if (canStart && subject) {
            const url = new URL(window.location.href);
            url.searchParams.set("subject", selected?.optionId ?? "");
            url.searchParams.delete("topic");
            url.searchParams.delete("topics");
            url.searchParams.delete("scope");
            url.searchParams.set("unit", unitId ?? "");
            if (scopeTopicIds === null) url.searchParams.set("scope", "all");
            else
              normalizeTopicIds(scopeTopicIds).forEach((id) =>
                url.searchParams.append("topics", id),
              );
            url.searchParams.set("count", String(questionCount));
            window.history.replaceState(null, "", url);
            void s
              .startHandcrafted(subject.subjectId, scopeTopicIds, questionCount)
              .then((started) => {
                if (!started) void availability.refetch();
              });
          }
        }}
      >
        <section className="mt-7 space-y-7" aria-label="문제 선택">
          {subjectsQuery.isPending ? (
            <LoadingIndicator
              label="과목 목록을 불러오는 중..."
              className="py-6"
            />
          ) : subjectsQuery.isError ? (
            <div role="alert" className="text-sm text-destructive">
              과목 목록을 불러오지 못했어요.
              <button
                type="button"
                onClick={() => void subjectsQuery.refetch()}
                className="ml-2 inline-flex min-h-11 items-center underline"
              >
                다시 불러오기
              </button>
            </div>
          ) : !s.catalog ? (
            <p className="text-sm text-muted-foreground">
              과목별 문항 수를 확인하지 못했어요. 위의 다시 불러오기를
              눌러주세요.
            </p>
          ) : (
            <>
              <div>
                <label
                  htmlFor="handcrafted-subject"
                  className="text-[13px] font-medium text-muted-foreground"
                >
                  과목
                </label>
                <div className="relative mt-1 flex min-h-14 items-center gap-3 rounded-md px-3 has-[select:focus-visible:not([data-pointer-focus])]:outline has-[select:focus-visible:not([data-pointer-focus])]:outline-2 has-[select:focus-visible:not([data-pointer-focus])]:outline-offset-2 has-[select:focus-visible:not([data-pointer-focus])]:outline-brand">
                  <BookOpen
                    aria-hidden="true"
                    strokeWidth={1.5}
                    className="size-7 shrink-0 fill-current text-brand"
                  />
                  <span aria-hidden="true" className="min-w-0 flex-1 py-1.5">
                    <span className="block break-words text-base font-semibold leading-6 tracking-[-0.3px]">
                      {selected?.name ??
                        (options.length
                          ? "학습 가능한 과목이 없어요"
                          : "등록된 과목이 없어요")}
                    </span>
                    {selected && (
                      <span className="mt-0.5 block text-xs leading-[18px] text-muted-foreground">
                        {selected.categoryName || "과목"} ·{" "}
                        {selected.availableCount}문항
                      </span>
                    )}
                  </span>
                  <ChevronDown
                    aria-hidden="true"
                    className="size-[18px] shrink-0 text-muted-foreground"
                  />
                  <select
                    id="handcrafted-subject"
                    value={selected?.optionId ?? ""}
                    disabled={s.disabled || !options.length}
                    className="absolute inset-0 h-full w-full cursor-pointer text-base opacity-0 disabled:cursor-default"
                    aria-describedby="handcrafted-subject-help"
                    onPointerDown={(event) => {
                      event.currentTarget.dataset.pointerFocus = "true";
                    }}
                    onKeyDown={(event) => {
                      delete event.currentTarget.dataset.pointerFocus;
                    }}
                    onBlur={(event) => {
                      delete event.currentTarget.dataset.pointerFocus;
                    }}
                    onChange={(event) => {
                      const option = options.find(
                        (item) => item.optionId === event.target.value,
                      );
                      if (!option || option.availableCount <= 0) return;
                      setSubjectId(option.optionId);
                      resetScope();
                    }}
                  >
                    <option value="" disabled>
                      {options.length
                        ? "학습 가능한 과목이 없습니다"
                        : "등록된 과목이 없습니다"}
                    </option>
                    {Object.entries(groups).map(([category, subjects]) => (
                      <optgroup key={category} label={category}>
                        {subjects.map((item) => (
                          <option
                            key={item.optionId}
                            value={item.optionId}
                            disabled={item.availableCount === 0}
                          >
                            {item.name} ({item.availableCount}문항)
                          </option>
                        ))}
                      </optgroup>
                    ))}
                  </select>
                </div>
              </div>
              <section aria-labelledby="handcrafted-scope-label">
                <div className="flex min-h-11 flex-wrap items-center gap-x-2 gap-y-1">
                  <span
                    id="handcrafted-scope-label"
                    className="text-[13px] font-medium text-muted-foreground"
                  >
                    학습 범위
                  </span>
                  {unitChosen && !editingUnit && (
                    <>
                      <button
                        ref={changeUnitRef}
                        type="button"
                        aria-label={`단원 변경, 선택한 범위 ${unit?.name ?? allUnitsLabel}`}
                        aria-controls="handcrafted-scope-options"
                        disabled={s.disabled}
                        onClick={() => {
                          focusScopeAfterChange.current = true;
                          setEditingUnit(true);
                        }}
                        className="flex min-h-11 min-w-0 max-w-full items-center rounded-[8px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand disabled:opacity-40"
                      >
                        <span className="flex items-center gap-1 rounded-[8px] bg-brandSecondary px-3 py-1.5 text-xs font-semibold leading-5 text-brand dark:bg-brand/15 dark:text-primary-800">
                          {unit?.name ?? allUnitsLabel}
                          <ChevronDown
                            aria-hidden="true"
                            className="size-3.5 shrink-0"
                          />
                        </span>
                      </button>
                      {showTopics && (
                        <span
                          id="handcrafted-scope-hint"
                          className="ml-auto text-xs text-muted-foreground"
                        >
                          여러 개 선택
                        </span>
                      )}
                    </>
                  )}
                </div>
                <div
                  id="handcrafted-scope-options"
                  ref={scopeOptionsRef}
                  role="group"
                  aria-label={
                    showTopics
                      ? units.length
                        ? "세부주제 선택"
                        : "주제 선택"
                      : "단원 선택"
                  }
                  aria-describedby={
                    showTopics ? "handcrafted-scope-hint" : undefined
                  }
                  className={
                    unitChosen && !editingUnit && !showTopics
                      ? "hidden"
                      : "mt-1 flex flex-wrap gap-1.5"
                  }
                >
                  {showTopics ? (
                    <>
                      <button
                        type="button"
                        aria-pressed={allSelected}
                        disabled={
                          s.disabled ||
                          !subject ||
                          (!!unit && !selectableTopicIds.length)
                        }
                        onClick={() =>
                          setTopicIds(
                            allSelected ? [] : unit ? selectableTopicIds : null,
                          )
                        }
                        className={`min-h-11 rounded-lg px-3 py-2 text-sm font-medium focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand disabled:opacity-40 ${allSelected ? "bg-brandSecondary text-brand dark:bg-brand/15 dark:text-primary-800" : "text-muted-foreground enabled:hover:text-foreground"}`}
                      >
                        전체
                      </button>
                      {topics.map((topic) => (
                        <button
                          type="button"
                          key={topic.topicId}
                          aria-pressed={selectedIds.includes(topic.topicId)}
                          disabled={s.disabled || topic.availableCount === 0}
                          onClick={() => toggleTopic(topic.topicId)}
                          className={`min-h-11 rounded-lg px-3 py-2 text-sm font-medium focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand disabled:opacity-40 ${selectedIds.includes(topic.topicId) ? "bg-brandSecondary text-brand dark:bg-brand/15 dark:text-primary-800" : "text-muted-foreground enabled:hover:text-foreground"}`}
                        >
                          {topic.name}
                        </button>
                      ))}
                    </>
                  ) : (
                    [{ unitId: "", name: allUnitsLabel }, ...units].map(
                      (item) => (
                        <button
                          type="button"
                          key={item.unitId}
                          aria-pressed={unitChosen && unitId === item.unitId}
                          disabled={s.disabled || !subject}
                          onClick={() => chooseUnit(item.unitId)}
                          className={`min-h-11 rounded-lg px-3 py-2 text-sm font-medium focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand disabled:opacity-40 ${unitChosen && unitId === item.unitId ? "bg-brandSecondary text-brand dark:bg-brand/15 dark:text-primary-800" : "text-muted-foreground enabled:hover:text-foreground"}`}
                        >
                          {item.name}
                        </button>
                      ),
                    )
                  )}
                </div>
                {unitChosen &&
                  !editingUnit &&
                  unit &&
                  !selectableTopicIds.length && (
                    <p
                      role="status"
                      className="mt-2 text-xs leading-5 text-muted-foreground"
                    >
                      이 단원에 등록된 전문검수문제가 아직 없어요.
                    </p>
                  )}
                {unsupportedMultiple && (
                  <p
                    role="status"
                    className="mt-2 text-xs leading-5 text-muted-foreground"
                  >
                    여러 주제를 함께 푸는 기능은 준비 중이에요. 지금은 한 주제씩
                    선택해주세요.
                  </p>
                )}
              </section>
              {scopeReady &&
                !unsupportedMultiple &&
                (availability.isPending || available > 0) && (
                  <fieldset disabled={s.disabled || !subject}>
                    <legend className="text-[13px] font-medium text-muted-foreground">
                      몇 문제를 풀까요?
                    </legend>
                    <div className="mt-2 grid grid-cols-3 gap-2">
                      {countOptions.map((value) => (
                        <button
                          type="button"
                          key={value}
                          aria-pressed={questionCount === value}
                          disabled={
                            availability.isPending || availability.isError
                          }
                          onClick={() => {
                            if (
                              !availability.isPending &&
                              !availability.isError
                            )
                              setCount(
                                value === maxQuestionCount ? "all" : value,
                              );
                          }}
                          className={`min-h-11 rounded-lg px-2 py-2 text-sm font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand disabled:opacity-40 ${questionCount === value ? "bg-brandSecondary text-brand dark:bg-brand/15 dark:text-primary-800" : "text-muted-foreground enabled:hover:text-foreground"}`}
                        >
                          {value === maxQuestionCount
                            ? available > 30
                              ? "최대 30문제"
                              : "전체"
                            : `${value}문제`}
                        </button>
                      ))}
                    </div>
                    {subject && availability.isPending && (
                      <p
                        role="status"
                        className="mt-2 text-xs text-muted-foreground"
                      >
                        남은 문제 수를 확인하는 중...
                      </p>
                    )}
                  </fieldset>
                )}
            </>
          )}
        </section>
        {scopeReady && !unsupportedMultiple && availability.isError && (
          <p role="alert" className="mt-4 text-sm text-destructive">
            문제 현황을 불러오지 못했어요.{" "}
            <button
              type="button"
              className="inline-flex min-h-11 items-center underline"
              onClick={() => void availability.refetch()}
            >
              다시 불러오기
            </button>
          </p>
        )}
        {scopeReady && !unsupportedMultiple && availability.data && (
          <section
            aria-label="출제 전 문제 현황"
            className="mt-3 text-[13px] leading-5"
          >
            <p aria-live="polite" className="text-muted-foreground">
              남은 문제 {available}개
            </p>
            {available === 0 ? (
              <p className="mt-2">선택한 범위의 새 문제를 모두 풀었어요.</p>
            ) : null}
            {available === 0 && (
              <div className="mt-2 flex flex-wrap gap-4">
                {availability.data.weaknessCount > 0 && (
                  <Link
                    href="/learning/weakness?range=all&sources=HANDCRAFTED&sort=due"
                    className="inline-flex min-h-11 items-center font-semibold text-brand"
                  >
                    약점공략 보기
                  </Link>
                )}
                <button
                  type="button"
                  className="min-h-11 underline"
                  onClick={() => {
                    resetScope();
                  }}
                >
                  조건 다시 선택
                </button>
              </div>
            )}
          </section>
        )}
        <div className="fixed bottom-[var(--bottom-nav-height)] left-1/2 z-30 w-full max-w-app -translate-x-1/2 bg-background px-6 pb-3 pt-3 md:px-10">
          <button
            type="submit"
            disabled={!canStart}
            className="min-h-12 w-full rounded-[10px] bg-brand px-4 py-3 text-[15px] font-semibold text-brand-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand disabled:bg-muted disabled:text-muted-foreground"
          >
            {s.busy
              ? "문제를 준비하는 중..."
              : !scopeReady
                ? "학습 범위를 골라주세요"
                : unsupportedMultiple
                  ? "주제를 한 개 선택해주세요"
                  : "새 문제 풀기"}
          </button>
        </div>
      </form>
      <Link
        href="/learning/history"
        className="mt-6 flex min-h-16 items-center gap-3 py-2 focus-visible:rounded-lg focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
      >
        <BookOpen
          aria-hidden="true"
          strokeWidth={1.5}
          className="size-[23px] shrink-0 fill-current text-brand"
        />
        <span className="min-w-0 flex-1">
          <span className="block text-[15px] font-semibold leading-6">
            학습 기록 복습하기
          </span>
          <span className="mt-0.5 block text-xs leading-[18px] text-muted-foreground">
            풀었던 문제와 해설을 다시 확인해요
          </span>
        </span>
        <ChevronRight
          aria-hidden="true"
          className="size-4 shrink-0 text-muted-foreground"
        />
      </Link>
      <details className="group mt-2 text-xs leading-5 text-muted-foreground">
        <summary className="flex min-h-11 cursor-pointer list-none items-center gap-1.5 [&::-webkit-details-marker]:hidden">
          출제 기준 안내
          <ChevronDown
            aria-hidden="true"
            className="size-3.5 transition-transform group-open:rotate-180"
          />
        </summary>
        <p>
          새 문제는 한 번도 풀지 않은 문제만 출제돼요. 이미 푼 문제와 진행 중인
          문제는 제외되고, 북마크·오답·미응답 문제는 약점공략에서 복습해요.
        </p>
        <p id="handcrafted-subject-help" className="mt-2">
          0문항인 과목은 아직 준비 중이에요. 관리자가 문제를 등록하면 선택할 수
          있어요.
        </p>
      </details>
      <p className="mt-5 border-t border-gray-100 pt-4 text-xs leading-5 text-muted-foreground">
        {HANDCRAFTED_REVIEW_NOTICE}
      </p>
    </main>
  );
}
