"use client";

import { LoadingIndicator } from "@/components/atoms/LoadingIndicator";

import { type FC, useEffect, useMemo, useRef, useState } from "react";
import { BottomNavbar, AlarmHeader } from "@/components/molecules";
import { AttendanceSummary } from "@/components/molecules/AttendanceSummary";
import { Toast } from "@/components/atoms";
import HomeLearningOverview from "./_components/HomeLearningOverview";
import HomeNotice from "./_components/HomeNotice";
import HomeQuestionPreview from "./_components/HomeQuestionPreview";
import {
  CalendarDays,
  Check,
  ChevronRight,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import { Content as DialogContent } from "@radix-ui/react-dialog";
import {
  Dialog,
  DialogPortal,
  DialogOverlay,
  DialogTitle,
  DialogDescription,
  DialogClose,
} from "@/components/ui/dialog";
import { homeUI } from "@/components/home/styles";
import { useRouter } from "@/lib/navigation";
import { getValidAccessToken } from "@/lib/client/fetch";
import { useAttendance } from "@/hooks/useAttendance";
import { useLearningDashboardQuery } from "@/hooks/queries/useLearningDashboardQuery";
import {
  calculateDday,
  formatDday,
  getNextJanuaryFourthFridayDate,
} from "@/lib/shared/dday";

type DDayItem = {
  id: string;
  label: string;
  date: string;
  source?: "api" | "custom";
  description?: string;
  rawDate?: string;
  fetchedAt?: string;
};

type NewDdayDraft = {
  id: string;
  title: string;
  date: string;
  isConfirmed: boolean;
  ddayId?: string;
};

type NationalExamPayload = {
  fetchedAt: string;
  exam: {
    id: string;
    label: string;
    date: string;
    dDay: number | null;
    rawDate?: string;
    examName?: string;
    profession?: string;
    round?: number | null;
    year?: number | null;
  };
};

const DDAY_STORAGE_KEY = "yakchat:national-exam-date";
const DDAY_LIST_STORAGE_KEY = "yakchat:ddays";
const DDAY_ACTIVE_STORAGE_KEY = "yakchat:active-dday-id";
const NATIONAL_EXAM_CACHE_STORAGE_KEY = "yakchat:khp-national-exam-cache";
const NATIONAL_EXAM_CACHE_TTL_MS = 24 * 60 * 60 * 1000;
const NATIONAL_EXAM_RETRY_COOLDOWN_MS = 60 * 60 * 1000;
const PREVIOUS_DEFAULT_NATIONAL_EXAM_DATES = ["2027-01-15"];
const MAX_DDAY_TITLE_LENGTH = 10;

const DEFAULT_DDAYS: DDayItem[] = [
  {
    id: "guksi",
    label: "약사 국시",
    date: getNextJanuaryFourthFridayDate(),
  },
];

const createNewDdayDraft = (): NewDdayDraft => ({
  id: `draft-${Date.now()}-${Math.random().toString(36).slice(2)}`,
  title: "",
  date: "",
  isConfirmed: false,
});

const trimTrailingNewDdayDrafts = (drafts: NewDdayDraft[]) => {
  let lastIndex = drafts.length - 1;

  while (
    lastIndex > 0 &&
    !drafts[lastIndex].title &&
    !drafts[lastIndex].date &&
    !drafts[lastIndex].isConfirmed
  ) {
    lastIndex -= 1;
  }

  return drafts.slice(0, lastIndex + 1);
};

const formatExamDate = (dateValue: string) => {
  const [year, month, day] = dateValue.split("-").map(Number);

  if (!year || !month || !day) return "시험일 미설정";

  return `${year}.${String(month).padStart(2, "0")}.${String(day).padStart(
    2,
    "0",
  )}`;
};

const isUpcomingDate = (dateValue: string) => {
  const days = calculateDday(dateValue);
  return days !== null && days >= 0;
};

const buildNationalExamDday = (payload: NationalExamPayload): DDayItem => ({
  id: "guksi",
  label: payload.exam.label || "약사 국시",
  date: payload.exam.date,
  source: "api",
  description:
    payload.exam.examName ||
    [payload.exam.profession, payload.exam.round && `${payload.exam.round}회`]
      .filter(Boolean)
      .join(" "),
  rawDate: payload.exam.rawDate,
  fetchedAt: payload.fetchedAt,
});

const upsertNationalExamDday = (items: DDayItem[], exam: DDayItem) => [
  exam,
  ...items.filter((item) => item.id !== "guksi"),
];

const sanitizeNationalExamDday = (items: DDayItem[]) => {
  const nationalExam = items.find((item) => item.id === "guksi");
  const defaultNationalExam = DEFAULT_DDAYS[0];

  if (!nationalExam) {
    return upsertNationalExamDday(items, defaultNationalExam);
  }

  if (isUpcomingDate(nationalExam.date)) {
    if (
      !nationalExam.source &&
      PREVIOUS_DEFAULT_NATIONAL_EXAM_DATES.includes(nationalExam.date)
    ) {
      return upsertNationalExamDday(items, defaultNationalExam);
    }

    return items;
  }

  return upsertNationalExamDday(items, defaultNationalExam);
};

const readNationalExamCache = () => {
  try {
    const raw = window.localStorage.getItem(NATIONAL_EXAM_CACHE_STORAGE_KEY);
    if (!raw) return null;

    const parsed = JSON.parse(raw) as {
      cachedAt?: number;
      failedAt?: number;
      payload?: NationalExamPayload;
    };

    if (!parsed.cachedAt && !parsed.failedAt) return null;

    const payload =
      parsed.payload?.exam?.date && isUpcomingDate(parsed.payload.exam.date)
        ? parsed.payload
        : null;

    return {
      payload,
      isFresh:
        !!payload &&
        !!parsed.cachedAt &&
        Date.now() - parsed.cachedAt < NATIONAL_EXAM_CACHE_TTL_MS,
      isRetryBlocked:
        !!parsed.failedAt &&
        Date.now() - parsed.failedAt < NATIONAL_EXAM_RETRY_COOLDOWN_MS,
    };
  } catch {
    return null;
  }
};

const writeNationalExamCache = (payload: NationalExamPayload) => {
  window.localStorage.setItem(
    NATIONAL_EXAM_CACHE_STORAGE_KEY,
    JSON.stringify({
      cachedAt: Date.now(),
      failedAt: null,
      payload,
    }),
  );
};

const markNationalExamCacheRefreshFailed = () => {
  try {
    const raw = window.localStorage.getItem(NATIONAL_EXAM_CACHE_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : {};

    window.localStorage.setItem(
      NATIONAL_EXAM_CACHE_STORAGE_KEY,
      JSON.stringify({
        ...parsed,
        failedAt: Date.now(),
      }),
    );
  } catch {
    window.localStorage.setItem(
      NATIONAL_EXAM_CACHE_STORAGE_KEY,
      JSON.stringify({ failedAt: Date.now() }),
    );
  }
};

const Home: FC = () => {
  const router = useRouter();

  const [isAuthenticated, setIsAuthenticated] = useState<boolean | null>(null);
  const attendance = useAttendance(isAuthenticated === true);
  const learning = useLearningDashboardQuery(isAuthenticated === true);
  const [isDdayReady, setIsDdayReady] = useState(false);
  const [ddays, setDdays] = useState<DDayItem[]>(DEFAULT_DDAYS);
  const [activeDdayId, setActiveDdayId] = useState(DEFAULT_DDAYS[0].id);
  const [isDdayEditorOpen, setIsDdayEditorOpen] = useState(false);
  const [newDdayDrafts, setNewDdayDrafts] = useState<NewDdayDraft[]>([
    { id: "draft-0", title: "", date: "", isConfirmed: false },
  ]);
  const [ddayToast, setDdayToast] = useState<{
    id: number;
    message: string;
  } | null>(null);
  const ddayTriggerRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const checkAuth = async () => {
      const token = await getValidAccessToken();
      setIsAuthenticated(!!token);
    };

    checkAuth();
  }, []);

  useEffect(() => {
    const legacyExamDate = window.localStorage.getItem(DDAY_STORAGE_KEY) ?? "";
    const savedDdays = window.localStorage.getItem(DDAY_LIST_STORAGE_KEY);
    const savedActiveId = window.localStorage.getItem(DDAY_ACTIVE_STORAGE_KEY);
    let nextDdays = DEFAULT_DDAYS;

    try {
      const parsed = savedDdays ? JSON.parse(savedDdays) : null;
      if (Array.isArray(parsed) && parsed.length > 0) {
        nextDdays = parsed;
      } else if (legacyExamDate) {
        nextDdays = [
          { id: "guksi", label: "국시", date: legacyExamDate },
          ...DEFAULT_DDAYS.filter((item) => item.id !== "guksi"),
        ];
      }
    } catch {
      if (legacyExamDate) {
        nextDdays = [
          { id: "guksi", label: "국시", date: legacyExamDate },
          ...DEFAULT_DDAYS.filter((item) => item.id !== "guksi"),
        ];
      }
    }

    nextDdays = sanitizeNationalExamDday(nextDdays);

    const cachedNationalExam = readNationalExamCache();
    if (cachedNationalExam?.payload) {
      nextDdays = upsertNationalExamDday(
        nextDdays,
        buildNationalExamDday(cachedNationalExam.payload),
      );
    }

    setDdays(nextDdays);

    if (savedActiveId) {
      setActiveDdayId(savedActiveId);
    }

    setIsDdayReady(true);

    if (cachedNationalExam?.isFresh || cachedNationalExam?.isRetryBlocked) {
      return;
    }

    const controller = new AbortController();

    const fetchNationalExam = async () => {
      try {
        const response = await fetch("/api/exams/khp/dday", {
          signal: controller.signal,
        });

        if (!response.ok) {
          markNationalExamCacheRefreshFailed();
          return;
        }

        const payload = (await response.json()) as NationalExamPayload;
        if (!payload?.exam?.date || !isUpcomingDate(payload.exam.date)) {
          markNationalExamCacheRefreshFailed();
          return;
        }

        writeNationalExamCache(payload);
        setDdays((prev) =>
          upsertNationalExamDday(prev, buildNationalExamDday(payload)),
        );

        if (!savedActiveId) {
          setActiveDdayId("guksi");
        }
      } catch (error) {
        if (!controller.signal.aborted) {
          markNationalExamCacheRefreshFailed();
          console.error("약사 국시 D-Day 캐시 갱신 실패:", error);
        }
      }
    };

    void fetchNationalExam();

    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (!isDdayReady) return;

    window.localStorage.setItem(DDAY_LIST_STORAGE_KEY, JSON.stringify(ddays));
  }, [ddays, isDdayReady]);

  useEffect(() => {
    if (!isDdayReady) return;

    window.localStorage.setItem(DDAY_ACTIVE_STORAGE_KEY, activeDdayId);
  }, [activeDdayId, isDdayReady]);

  useEffect(() => {
    if (isAuthenticated === false) {
      router.replace("/login");
    }
  }, [isAuthenticated, router]);

  const showDdayToast = (message: string) => {
    setDdayToast((prev) => ({
      id: (prev?.id ?? 0) + 1,
      message,
    }));
  };

  const removeDdayById = (id: string) => {
    setDdays((prev) => {
      const next = prev.filter((item) => item.id !== id);

      if (activeDdayId === id) {
        setActiveDdayId(next[0]?.id ?? DEFAULT_DDAYS[0].id);
      }

      return next.length > 0 ? next : DEFAULT_DDAYS;
    });
  };

  const handleNewDdayDraftTitleChange = (draftId: string, title: string) => {
    const draft = newDdayDrafts.find((item) => item.id === draftId);
    const nextTitle = title.slice(0, MAX_DDAY_TITLE_LENGTH);

    if (draft?.ddayId) {
      removeDdayById(draft.ddayId);
    }

    setNewDdayDrafts((prev) =>
      trimTrailingNewDdayDrafts(
        prev.map((item) =>
          item.id === draftId
            ? {
                ...item,
                title: nextTitle,
                isConfirmed: false,
                ddayId: undefined,
              }
            : item,
        ),
      ),
    );
  };

  const handleNewDdayDraftDateChange = (draftId: string, date: string) => {
    const draft = newDdayDrafts.find((item) => item.id === draftId);

    if (draft?.ddayId) {
      removeDdayById(draft.ddayId);
    }

    setNewDdayDrafts((prev) =>
      trimTrailingNewDdayDrafts(
        prev.map((item) =>
          item.id === draftId
            ? { ...item, date, isConfirmed: false, ddayId: undefined }
            : item,
        ),
      ),
    );
  };

  const handleAddNewDdayDraft = (draftId: string) => {
    const draft = newDdayDrafts.find((item) => item.id === draftId);
    if (!draft) return;

    const label = (draft.title ?? "").trim();
    if (!label || !draft.date) return;

    const nextDdayId = `custom-${Date.now()}-${Math.random()
      .toString(36)
      .slice(2)}`;
    const nextDday = {
      id: nextDdayId,
      label,
      date: draft.date,
      source: "custom" as const,
    };

    setDdays((prev) => [...prev, nextDday]);
    showDdayToast("일정이 추가되었습니다!");
    setNewDdayDrafts([createNewDdayDraft()]);
  };

  const handleRemoveDday = (id: string) => {
    removeDdayById(id);
    setNewDdayDrafts((prev) => {
      const next = prev.filter((item) => item.ddayId !== id);

      return next.length > 0
        ? trimTrailingNewDdayDrafts(next)
        : [createNewDdayDraft()];
    });
  };

  const activeDday = useMemo(() => {
    return ddays.find((item) => item.id === activeDdayId) ?? ddays[0];
  }, [activeDdayId, ddays]);

  const dday = useMemo(() => {
    if (!activeDday) return null;
    return calculateDday(activeDday.date);
  }, [activeDday]);

  if (isAuthenticated === null) {
    return <LoadingIndicator label="불러오는 중..." />;
  }

  return (
    <div className="home-brand-palette mx-auto flex min-h-dvh w-full max-w-app flex-col bg-background text-foreground">
      <AlarmHeader compact hideBottomBorder />

      <main className="flex-1 px-6 pb-[var(--bottom-nav-height)] pt-1 md:px-10">
        <HomeNotice enabled={isAuthenticated === true} />
        <section aria-label="국가고시 D-Day">
          <button
            type="button"
            className={`flex min-h-[72px] w-full items-center justify-between gap-4 py-3 text-left ${homeUI.focus}`}
            ref={ddayTriggerRef}
            onClick={() => setIsDdayEditorOpen(true)}
            aria-label={`${activeDday?.label ?? "국시"}, ${isDdayReady ? formatDday(dday) : "D-Day 계산 중"}, D-Day 관리 열기`}
          >
            <span className="min-w-0 break-words">
              <span className={homeUI.entryTitle}>
                {activeDday?.label ?? "국시"}
              </span>
              <span className={homeUI.entryDetail}>
                {activeDday ? formatExamDate(activeDday.date) : "날짜 미설정"}
              </span>
            </span>
            <span className="flex shrink-0 items-center gap-2">
              <strong
                className={`text-[28px] font-bold tabular-nums leading-9 tracking-[-0.8px] ${homeUI.accent}`}
              >
                {isDdayReady ? formatDday(dday) : "–"}
              </strong>
              <ChevronRight
                aria-hidden="true"
                strokeWidth={1.7}
                className="size-4 text-muted-foreground"
              />
            </span>
          </button>
        </section>

        <HomeLearningOverview
          data={learning.data}
          pending={learning.isLoading}
          isError={learning.isError}
          onRetry={() => void learning.refetch()}
          dailyActions={
            <HomeQuestionPreview
              attendance={
                <AttendanceSummary
                  days={attendance.data?.totalDays}
                  completed={attendance.data?.todayChecked ?? false}
                  pending={attendance.isLoading || attendance.isCheckingIn}
                  isError={attendance.isError}
                  onRetry={() => void attendance.refetch()}
                  onCheckIn={() => {
                    void attendance.checkIn().catch(() => {
                      showDdayToast(
                        "출석을 저장하지 못했어요. 다시 시도해 주세요.",
                      );
                    });
                  }}
                />
              }
            />
          }
        />

        <Dialog open={isDdayEditorOpen} onOpenChange={setIsDdayEditorOpen}>
          <DialogPortal>
            <DialogOverlay className="bg-black/40" />
            <DialogContent
              data-app-dialog
              onCloseAutoFocus={(event) => {
                event.preventDefault();
                ddayTriggerRef.current?.focus({ preventScroll: true });
              }}
              className="home-brand-palette fixed bottom-0 left-1/2 z-50 flex max-h-[calc(100dvh-1.5rem)] w-full max-w-app -translate-x-1/2 flex-col rounded-t-3xl bg-background pb-[env(safe-area-inset-bottom)] text-foreground sm:bottom-auto sm:top-1/2 sm:max-w-[420px] sm:-translate-y-1/2 sm:rounded-2xl"
            >
              <div className="flex items-start justify-between gap-3 px-6 pb-3 pt-5">
                <div>
                  <DialogTitle className="text-xl font-bold leading-7 tracking-[-0.4px]">
                    D-Day 관리
                  </DialogTitle>
                  <DialogDescription className="mt-1 text-[13px] leading-5">
                    홈에 표시할 일정을 골라주세요.
                  </DialogDescription>
                </div>
                <DialogClose asChild>
                  <button
                    type="button"
                    aria-label="D-Day 관리 닫기"
                    className="-mr-2 -mt-1 flex size-11 shrink-0 items-center justify-center rounded-lg text-muted-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand"
                  >
                    <X aria-hidden="true" className="size-5" />
                  </button>
                </DialogClose>
              </div>
              <div className="min-h-0 overflow-y-auto overscroll-contain px-6 pb-4">
                <ul aria-label="저장한 D-Day">
                  {ddays.map((item) => {
                    const isActive = item.id === activeDdayId;
                    return (
                      <li
                        key={item.id}
                        className="flex items-center gap-1 py-1"
                      >
                        <button
                          type="button"
                          aria-label={`${item.label}, 홈에 표시`}
                          aria-pressed={isActive}
                          onClick={() => setActiveDdayId(item.id)}
                          className="flex min-h-20 min-w-0 flex-1 items-center gap-3 rounded-lg py-3 text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand"
                        >
                          <CalendarDays
                            aria-hidden="true"
                            className={`size-6 shrink-0 ${isActive ? "text-brand" : "text-muted-foreground"}`}
                            strokeWidth={1.5}
                          />
                          <span className="min-w-0 flex-1">
                            <span className="block break-words text-[15px] font-semibold leading-6">
                              {item.label}
                            </span>
                            <span className="mt-0.5 block text-xs leading-[18px] text-muted-foreground">
                              {formatExamDate(item.date)}
                              {item.source === "api" ? " · 공식 일정" : ""}
                            </span>
                          </span>
                          <span className="flex shrink-0 flex-col items-end gap-1">
                            <span
                              className={`text-lg font-semibold tabular-nums ${isActive ? "text-brand" : "text-foreground"}`}
                            >
                              {formatDday(calculateDday(item.date))}
                            </span>
                            {isActive ? (
                              <span className="flex items-center gap-1 text-[11px] font-medium text-brand">
                                <Check aria-hidden="true" className="size-3" />
                                표시 중
                              </span>
                            ) : (
                              <span className="text-[11px] text-muted-foreground">
                                홈에 표시
                              </span>
                            )}
                          </span>
                        </button>
                        <button
                          type="button"
                          aria-label={`${item.label} 삭제`}
                          onClick={() => handleRemoveDday(item.id)}
                          className="-mr-2 flex size-11 shrink-0 items-center justify-center rounded-lg text-muted-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand"
                        >
                          <Trash2
                            aria-hidden="true"
                            className="size-[18px]"
                            strokeWidth={1.5}
                          />
                        </button>
                      </li>
                    );
                  })}
                </ul>
                <div className="mt-5">
                  <p className="mb-2 text-[13px] font-medium text-muted-foreground">
                    새 일정을 추가해보세요
                  </p>
                  {newDdayDrafts.map((draft) => {
                    const canAddDraft = Boolean(
                      (draft.title ?? "").trim() && draft.date,
                    );
                    return (
                      <form
                        key={draft.id}
                        onSubmit={(event) => {
                          event.preventDefault();
                          if (canAddDraft) handleAddNewDdayDraft(draft.id);
                        }}
                      >
                        <div className="grid grid-cols-[48px_minmax(0,1fr)] items-center gap-x-3 gap-y-1">
                          <label
                            htmlFor={`${draft.id}-title`}
                            className="text-[13px] text-muted-foreground"
                          >
                            이름
                          </label>
                          <input
                            id={`${draft.id}-title`}
                            type="text"
                            value={draft.title ?? ""}
                            maxLength={MAX_DDAY_TITLE_LENGTH}
                            onChange={(event) =>
                              handleNewDdayDraftTitleChange(
                                draft.id,
                                event.target.value,
                              )
                            }
                            placeholder="예: 모의고사"
                            aria-label="D-Day 제목"
                            className="min-h-11 w-full min-w-0 rounded-lg bg-transparent px-2 text-base outline-none placeholder:text-muted-foreground/60 focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand"
                          />
                          <label
                            htmlFor={`${draft.id}-date`}
                            className="text-[13px] text-muted-foreground"
                          >
                            날짜
                          </label>
                          <input
                            id={`${draft.id}-date`}
                            type="date"
                            value={draft.date}
                            onChange={(event) =>
                              handleNewDdayDraftDateChange(
                                draft.id,
                                event.target.value,
                              )
                            }
                            aria-label="D-Day 날짜"
                            className="min-h-11 w-full min-w-0 rounded-lg bg-transparent px-2 text-base outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand"
                          />
                        </div>
                        <button
                          type="submit"
                          disabled={!canAddDraft}
                          aria-label="D-Day 추가"
                          className="mt-3 flex min-h-11 w-full items-center justify-center gap-1.5 rounded-lg bg-brandSecondary text-sm font-semibold text-brand focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand disabled:bg-muted/60 disabled:text-muted-foreground"
                        >
                          <Plus aria-hidden="true" className="size-4" />
                          일정 추가
                        </button>
                      </form>
                    );
                  })}
                </div>
              </div>
              <div className="px-6 pb-5 pt-2">
                <DialogClose asChild>
                  <button
                    type="button"
                    className="min-h-12 w-full rounded-[10px] bg-brand text-[15px] font-semibold text-brand-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
                  >
                    완료
                  </button>
                </DialogClose>
              </div>
            </DialogContent>
          </DialogPortal>
        </Dialog>
      </main>

      <Toast
        open={!!ddayToast}
        message={ddayToast?.message ?? ""}
        toastKey={ddayToast?.id}
        onClose={() => setDdayToast(null)}
      />

      <BottomNavbar />
    </div>
  );
};

export default Home;
