"use client";

import { BookOpen, Play, Zap } from "@/components/home/icons";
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
  dailyQuestion?: ReactNode;
  attendance?: ReactNode;
};

export default function HomeLearningOverview({
  data,
  pending,
  isError,
  onRetry,
  dailyQuestion,
  attendance,
}: Props) {
  const router = useRouter();
  const latest = data?.latestAttempt;

  return (
    <div className="mt-4 pb-4">
      {dailyQuestion}

      <section aria-labelledby="continue-learning-title" aria-busy={pending}>
        <h2 id="continue-learning-title" className="sr-only">
          {data && !latest && !pending && !isError
            ? "추천 문제 풀기"
            : "이어서 풀기"}
        </h2>
        {isError ? (
          <div role="status">
            <HomeFeatureAction
              title="정보를 불러오지 못했어요"
              description="이어서 풀 학습"
              icon={<Play className="size-7" />}
              action="다시 시도"
              aria-label="이어서 풀 학습 다시 불러오기"
              onClick={onRetry}
            />
          </div>
        ) : latest ? (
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
                  : "최근 학습 기록을 불러오는 중이에요."}
              </span>
            }
            action="준비 중"
            disabled
          />
        )}
      </section>

      {attendance}

      <HomeLearningRecord
        data={data}
        pending={pending}
        isError={isError}
        onRetry={onRetry}
      />

      <section className="mt-7" aria-label="학습 바로가기">
        <p className="text-sm font-normal leading-[22px] text-muted-foreground">
          필요한 학습을 골라보세요
        </p>
        <div className="mt-2 grid grid-cols-2 gap-5">
          <HomeShortcut
            icon={<BookOpen aria-hidden="true" />}
            title="전문검수문제"
            description="전문가가 만들고 검수한 문제"
            onClick={() => router.push("/questionbank/handcrafted")}
          />
          <HomeShortcut
            className="pl-2"
            icon={<Zap aria-hidden="true" />}
            title="약점공략"
            description="북마크·오답·미응답 복습"
            onClick={() => router.push("/learning/weakness")}
          />
        </div>
      </section>
    </div>
  );
}
