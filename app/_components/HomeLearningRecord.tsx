"use client";

import Image from "next/image";
import { Content as DialogContent } from "@radix-ui/react-dialog";
import { ChartColumnBig, X } from "lucide-react";
import HomeFeatureAction from "@/components/home/HomeFeatureAction";
import {
  Dialog,
  DialogClose,
  DialogDescription,
  DialogOverlay,
  DialogPortal,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import type { LearningDashboard } from "@/lib/learning/dashboard";
import HomeWeeklyReport from "./HomeWeeklyReport";

type Props = {
  data?: LearningDashboard;
  pending: boolean;
  isError: boolean;
  onRetry: () => void;
};

export default function HomeLearningRecord({
  data,
  pending,
  isError,
  onRetry,
}: Props) {
  const count = data?.solvedCount;
  const detail =
    count != null
      ? undefined
      : pending
        ? "기록을 불러오고 있어요"
        : isError
          ? "기록을 확인하지 못했어요"
          : "학습 기록을 준비하고 있어요";

  return (
    <Dialog>
      <DialogTrigger asChild>
        <HomeFeatureAction
          title="오늘 푼 문제"
          description={
            <span role="status">
              {count != null ? (
                <span className="text-sm font-semibold tabular-nums text-foreground">
                  {count}문제
                </span>
              ) : (
                detail
              )}
            </span>
          }
          icon={
            <ChartColumnBig
              aria-hidden="true"
              fill="none"
              strokeWidth={1.5}
              className="size-6 [&_rect]:fill-current"
            />
          }
          action="기록 보기"
          aria-label={`${count != null ? `오늘 ${count}문제, ` : ""}학습 기록 자세히 보기`}
          aria-busy={pending}
        />
      </DialogTrigger>
      <DialogPortal>
        <DialogOverlay className="bg-black/40" />
        <DialogContent
          data-app-dialog
          className="home-brand-palette fixed left-1/2 top-1/2 z-50 max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-[380px] -translate-x-1/2 -translate-y-1/2 overflow-y-auto overscroll-contain rounded-3xl bg-background p-5"
        >
          <div className="flex items-center justify-between gap-3">
            <DialogTitle className="text-[20px] font-semibold leading-7">
              나의 학습 기록
            </DialogTitle>
            <DialogClose asChild>
              <button
                type="button"
                aria-label="학습 기록 닫기"
                className="-mr-2 flex size-11 items-center justify-center rounded-full focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
              >
                <X aria-hidden="true" className="size-5" />
              </button>
            </DialogClose>
          </div>
          <DialogDescription className="text-[13px] leading-5">
            풀었던 문제를 한눈에 확인해요.
          </DialogDescription>
          <Image
            src="/illustrations/learning-record-blue.webp"
            alt=""
            aria-hidden="true"
            width={328}
            height={328}
            sizes="164px"
            className="mx-auto my-2 size-[164px] object-contain"
          />
          <div className="mt-3">
            <HomeWeeklyReport
              today={data}
              weekly={data?.weekly}
              pending={pending}
              isError={isError}
            />
          </div>
          {isError && (
            <p role="alert" className="mt-3 text-xs leading-5 text-destructive">
              최신 기록을 불러오지 못했어요.{" "}
              <button
                type="button"
                onClick={onRetry}
                className="min-h-11 underline"
              >
                다시 시도
              </button>
            </p>
          )}
          <DialogClose asChild>
            <button
              type="button"
              className="mt-5 min-h-11 w-full rounded-xl bg-foreground px-4 text-sm font-semibold text-background focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              확인
            </button>
          </DialogClose>
        </DialogContent>
      </DialogPortal>
    </Dialog>
  );
}
