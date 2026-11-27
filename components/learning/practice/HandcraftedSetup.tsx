"use client";

import { useState } from "react";
import { BookOpen, ChevronDown, ChevronRight } from "lucide-react";
import {
  useHandcraftedSubjectsQuery,
  useHandcraftedAvailabilityQuery,
} from "@/hooks/queries/useHandcraftedSelectionQueries";
import Link from "next/link";
import type { LearningSession } from "@/hooks/useLearningSession";
import { handcraftedSubjects } from "@/lib/learning/handcraftedSubjects";
import { LoadingIndicator } from "@/components/atoms/LoadingIndicator";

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
  const [topicId, setTopicId] = useState(initial.get("topic") ?? "");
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
  const topic = subject?.topics.find((item) => item.topicId === topicId);
  const availability = useHandcraftedAvailabilityQuery(
    subject?.subjectId,
    topic?.topicId,
  );
  const available = availability.data?.newCount ?? 0;
  const questionCount = count === "all" ? Math.min(30, available) : count;
  const shortage = questionCount > available;
  const groups = options.reduce<Record<string, typeof options>>(
    (result, item) => {
      (result[item.categoryName || "과목"] ??= []).push(item);
      return result;
    },
    {},
  );
  const canStart =
    !s.disabled &&
    !subjectsQuery.isError &&
    !availability.isPending &&
    !availability.isError &&
    !!subject &&
    questionCount >= 1 &&
    !shortage &&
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
            url.searchParams.set("topic", topic?.topicId ?? "");
            url.searchParams.set("count", String(questionCount));
            window.history.replaceState(null, "", url);
            void s
              .startHandcrafted(
                subject.subjectId,
                topic?.topicId ?? "",
                questionCount,
              )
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
                      setTopicId("");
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
              <fieldset disabled={s.disabled || !subject}>
                <legend className="text-[13px] font-medium text-muted-foreground">
                  학습 범위
                </legend>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {[
                    { topicId: "", name: "전체" },
                    ...(subject?.topics ?? []),
                  ].map((item) => (
                    <button
                      type="button"
                      key={item.topicId}
                      aria-pressed={(topic?.topicId ?? "") === item.topicId}
                      onClick={() => setTopicId(item.topicId)}
                      className={`min-h-11 rounded-lg px-3 py-2 text-sm font-medium focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand disabled:opacity-40 ${(topic?.topicId ?? "") === item.topicId ? "bg-brandSecondary text-brand dark:bg-brand/15 dark:text-primary-800" : "text-muted-foreground enabled:hover:text-foreground"}`}
                    >
                      {item.name}
                    </button>
                  ))}
                </div>
              </fieldset>
              <fieldset disabled={s.disabled || !subject}>
                <legend className="text-[13px] font-medium text-muted-foreground">
                  몇 문제를 풀까요?
                </legend>
                <div className="mt-2 grid grid-cols-3 gap-2">
                  {([3, 5, 10, 20, 30, "all"] as const).map((value) => (
                    <button
                      type="button"
                      key={value}
                      aria-pressed={count === value}
                      disabled={
                        availability.isPending ||
                        availability.isError ||
                        (value === "all" ? available < 1 : value > available)
                      }
                      onClick={() => {
                        if (
                          !availability.isPending &&
                          !availability.isError &&
                          (value === "all" ? available > 0 : value <= available)
                        )
                          setCount(value);
                      }}
                      className={`h-11 rounded-lg text-sm font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand disabled:opacity-40 ${count === value ? "bg-brandSecondary text-brand dark:bg-brand/15 dark:text-primary-800" : "text-muted-foreground enabled:hover:text-foreground"}`}
                    >
                      {value === "all"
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
            </>
          )}
        </section>
        {availability.isError && (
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
        {availability.data && (
          <section
            aria-label="출제 전 문제 현황"
            className="mt-3 text-[13px] leading-5"
          >
            <p aria-live="polite" className="text-muted-foreground">
              남은 문제 {available}개
            </p>
            {available === 0 ? (
              <p className="mt-2">선택한 범위의 새 문제를 모두 풀었어요.</p>
            ) : shortage ? (
              <p className="mt-2">
                요청한 {questionCount}문제보다 남은 문제가 적어요.
              </p>
            ) : null}
            {(shortage || available === 0) && (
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
                    setTopicId("");
                    setSubjectId("");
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
              : shortage && available > 0
                ? "문항 수를 다시 선택해주세요"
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
          문제는 제외되고, 틀린 문제는 약점공략에 쌓여요.
        </p>
        <p id="handcrafted-subject-help" className="mt-2">
          0문항인 과목은 아직 준비 중이에요. 관리자가 문제를 등록하면 선택할 수
          있어요.
        </p>
      </details>
    </main>
  );
}
