"use client";

import { BookOpen, Play, Zap } from "lucide-react";
import type { ReactNode } from "react";
import HomeResumeLearning from "@/components/home/HomeResumeLearning";
import HomeFeatureAction from "@/components/home/HomeFeatureAction";
import HomeShortcut from "@/components/home/HomeShortcut";
import {
  dashboardAttemptHref,
  type LearningDashboard,
} from "@/lib/learning/dashboard";
import { useRouter } from "@/lib/navigation";
import HomeLearningRecord from "./HomeLearningRecord";

type Props = {
  data?: LearningDashboard;
  pending: boolean;
  isError: boolean;
  onRetry: () => void;
  dailyActions?: ReactNode;
};

export default function HomeLearningOverview({
  data,
  pending,
  isError,
  onRetry,
  dailyActions,
}: Props) {
  const router = useRouter();
  const latest = data?.latestAttempt;

  return (
    <div className="mt-4 pb-4">
      <HomeLearningRecord
        data={data}
        pending={pending}
        isError={isError}
        onRetry={onRetry}
      />

      {isError && (
        <p role="alert" className="mt-2 text-body-medium text-destructive">
          학습 현황을 불러오지 못했어요.
          <button type="button" className="ml-2 underline" onClick={onRetry}>
            다시 시도
          </button>
        </p>
      )}

      <section aria-labelledby="continue-learning-title" aria-busy={pending}>
        <h2 id="continue-learning-title" className="sr-only">
          {data && !latest && !pending && !isError
            ? "추천 문제 풀기"
            : "이어서 풀기"}
        </h2>
        {latest ? (
          <HomeResumeLearning
            attempt={latest}
            onClick={() => router.push(dashboardAttemptHref(latest))}
          />
        ) : data && !pending && !isError ? (
          <HomeFeatureAction
            title="검수된 문제로 시작해요"
            description="전문가가 만들고 검수한 문제"
            icon={
              <BookOpen
                aria-hidden="true"
                fill="currentColor"
                strokeWidth={1.5}
                className="size-6"
              />
            }
            action="시작하기"
            primary
            aria-label="추천 문제 풀기"
            onClick={() => router.push("/questionbank/handcrafted")}
          />
        ) : (
          <HomeFeatureAction
            title="학습을 준비하고 있어요"
            icon={
              <Play
                aria-hidden="true"
                fill="currentColor"
                strokeWidth={1.5}
                className="size-6"
              />
            }
            description={
              <span role="status">
                {pending
                  ? "최근 학습 기록을 불러오는 중이에요."
                  : isError
                    ? "최근 학습 기록을 확인하지 못했어요."
                    : "최근 학습 기록을 불러오는 중이에요."}
              </span>
            }
            action={isError ? "확인 필요" : "준비 중"}
            disabled
          />
        )}
      </section>

      {dailyActions}

      <section className="mt-6" aria-label="학습 바로가기">
        <p className="text-sm font-normal leading-[22px] text-muted-foreground">
          필요한 학습을 골라보세요
        </p>
        <div className="mt-2 grid grid-cols-2 gap-6">
          <HomeShortcut
            icon={<BookOpen aria-hidden="true" />}
            title="전문검수문제"
            description="전문가가 만들고 검수한 문제"
            onClick={() => router.push("/questionbank/handcrafted")}
          />
          <HomeShortcut
            icon={<Zap aria-hidden="true" />}
            title="약점공략"
            description="오답·‘헷갈려요’ 문제 복습"
            onClick={() => router.push("/learning/weakness")}
          />
        </div>
      </section>
    </div>
  );
}
