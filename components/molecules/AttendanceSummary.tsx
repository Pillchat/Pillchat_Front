"use client";

import HomeEventIcon from "@/components/home/HomeEventIcon";
import HomeFeatureAction from "@/components/home/HomeFeatureAction";

interface AttendanceSummaryProps {
  days?: number;
  completed: boolean;
  onCheckIn: () => void;
  pending?: boolean;
  isError?: boolean;
  onRetry?: () => void;
}

export function AttendanceSummary({
  days,
  completed,
  onCheckIn,
  pending = false,
  isError = false,
  onRetry,
}: AttendanceSummaryProps) {
  if (isError) {
    return (
      <section aria-label="출석 체크" role="status">
        <HomeFeatureAction
          icon={<HomeEventIcon kind="attendance" />}
          title="정보를 불러오지 못했어요"
          description="매일 출석"
          action="다시 시도"
          onClick={onRetry}
          aria-label="출석 정보 다시 불러오기"
        />
      </section>
    );
  }
  return (
    <section aria-label="출석 체크" className="min-w-0">
      <HomeFeatureAction
        icon={<HomeEventIcon kind="attendance" />}
        title={completed ? "오늘 출석을 마쳤어요" : "오늘 출석을 남겨요"}
        description={
          <span aria-live="polite">
            매일 출석 · 누적 {days === undefined ? "–" : `${days}일`}
          </span>
        }
        action={pending ? "처리 중" : completed ? "출석 완료" : "출석하기"}
        onClick={onCheckIn}
        disabled={completed || pending}
        aria-busy={pending}
      />
    </section>
  );
}
