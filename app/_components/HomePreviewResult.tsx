"use client";

import { useRef } from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import {
  Dialog,
  DialogClose,
  DialogDescription,
  DialogOverlay,
  DialogPortal,
  DialogTitle,
} from "@/components/ui/dialog";
import { homeUI } from "@/components/home/styles";
import { cn } from "@/lib/utils";
import { usePointerAwareFocus } from "@/hooks/usePointerAwareFocus";

export type PreviewResult = {
  correct: number;
  total: number;
  studyDate: string;
  questionIds: string[];
};

export default function HomePreviewResult({
  result,
  onClose,
  onMore,
  onAfterClose,
}: {
  result: PreviewResult | null;
  onClose: () => void;
  onMore: () => void;
  onAfterClose: () => void;
}) {
  const titleRef = useRef<HTMLHeadingElement>(null);
  const { focusProps } = usePointerAwareFocus();
  const correct = result?.correct ?? 0;
  const total = result?.total ?? 0;
  const ratio = total > 0 ? Math.min(1, Math.max(0, correct / total)) : 0;
  const circumference = 2 * Math.PI * 35;

  return (
    <Dialog
      open={!!result}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogPortal>
        <DialogOverlay key="result-overlay" className="z-[60] bg-black/35" />
        <DialogPrimitive.Content
          key="result-content"
          data-app-dialog
          className="learning-brand-palette fixed left-1/2 top-1/2 z-[61] max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-[340px] -translate-x-1/2 -translate-y-1/2 overflow-y-auto overscroll-contain rounded-2xl bg-background px-6 pb-6 pt-8 outline-none"
          onOpenAutoFocus={(event) => {
            event.preventDefault();
            titleRef.current?.focus({ preventScroll: true });
          }}
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            onAfterClose();
          }}
        >
          <DialogTitle
            ref={titleRef}
            tabIndex={-1}
            className="px-4 text-center text-lg font-semibold tracking-[-0.3px] outline-none"
          >
            오늘의 문제 결과
          </DialogTitle>
          <DialogDescription className="mt-2 text-center text-sm text-muted-foreground">
            오늘 총 {total}문제를 풀었어요.
          </DialogDescription>
          <div
            role="progressbar"
            aria-label="맞힌 문제"
            aria-valuemin={0}
            aria-valuemax={total}
            aria-valuenow={correct}
            aria-valuetext={`${total}문제 중 ${correct}문제 정답`}
            className="relative mx-auto my-7 flex size-36 flex-col items-center justify-center"
          >
            <svg
              aria-hidden="true"
              viewBox="0 0 80 80"
              className="absolute inset-0 size-full -rotate-90 text-brand"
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
                strokeDasharray={circumference}
                strokeDashoffset={circumference * (1 - ratio)}
                opacity={ratio ? 1 : 0}
              />
            </svg>
            <div
              aria-hidden="true"
              className="grid grid-cols-[1ch_auto_1ch] items-baseline justify-items-center gap-0.5 text-[36px] tabular-nums leading-none"
            >
              <span className="font-semibold text-brand">{correct}</span>
              <span className="text-[24px] font-normal text-muted-foreground/60">
                /
              </span>
              <span className="text-[30px] font-medium text-muted-foreground">
                {total}
              </span>
            </div>
            <span
              aria-hidden="true"
              className="mt-1 text-xs text-muted-foreground"
            >
              문제 정답
            </span>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <button
              {...focusProps}
              type="button"
              onClick={onClose}
              className={cn(
                "flex min-h-12 items-center justify-center rounded-[10px] text-[15px] font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand active:brightness-95",
                homeUI.secondaryButton,
                homeUI.pointerAwareFocus,
              )}
            >
              확인
            </button>
            <button
              {...focusProps}
              type="button"
              onClick={onMore}
              className="flex min-h-12 items-center justify-center rounded-[10px] bg-brand text-[15px] font-semibold text-brand-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand active:brightness-95 [&:focus[data-pointer-focus]]:outline-0"
            >
              더 풀기
            </button>
          </div>
          <DialogClose
            {...focusProps}
            aria-label="결과 창 닫기"
            className="absolute right-1 top-1 flex size-11 items-center justify-center rounded-lg text-muted-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand [&:focus[data-pointer-focus]]:outline-0"
          >
            <X aria-hidden="true" className="size-[18px]" />
          </DialogClose>
        </DialogPrimitive.Content>
      </DialogPortal>
    </Dialog>
  );
}
