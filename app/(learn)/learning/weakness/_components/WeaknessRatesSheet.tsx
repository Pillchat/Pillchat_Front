"use client";

import { useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { Content } from "@radix-ui/react-dialog";
import { ChevronRight, Info, X } from "lucide-react";
import {
  Dialog,
  DialogClose,
  DialogDescription,
  DialogOverlay,
  DialogPortal,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  weaknessHref,
  type WeaknessFilters,
  type weaknessFields,
  type weaknessRateBasis,
} from "@/lib/learning/weakness";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onClose: () => void;
  fields: ReturnType<typeof weaknessFields>;
  basis: ReturnType<typeof weaknessRateBasis>;
  filters: WeaknessFilters;
  pending: boolean;
  isError: boolean;
  onRetry: () => void;
};

const focusClass =
  "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand";

export default function WeaknessRatesSheet({
  open,
  onOpenChange,
  onClose,
  fields,
  basis,
  filters,
  pending,
  isError,
  onRetry,
}: Props) {
  const [helpOpen, setHelpOpen] = useState(false);
  const [dragOffset, setDragOffset] = useState(0);
  const dragStart = useRef<number | null>(null);
  const title = useRef<HTMLHeadingElement>(null);
  const changeOpen = (next: boolean) => {
    if (!next) {
      setHelpOpen(false);
      setDragOffset(0);
      dragStart.current = null;
    }
    onOpenChange(next);
  };

  return (
    <Dialog open={open} onOpenChange={changeOpen}>
      <DialogPortal>
        <DialogOverlay className="bg-black/40" />
        <Content
          data-app-dialog
          id="weakness-rates-sheet"
          className="learning-brand-palette fixed bottom-0 left-1/2 z-50 flex max-h-[calc(100dvh-4.75rem-env(safe-area-inset-top))] w-full max-w-app flex-col overflow-hidden rounded-t-3xl bg-background text-foreground outline-none"
          style={{ transform: `translate(-50%, ${dragOffset}px)` }}
          onOpenAutoFocus={(event) => {
            event.preventDefault();
            title.current?.focus({ preventScroll: true });
          }}
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            onClose();
          }}
        >
          <div
            aria-hidden="true"
            className="grid h-[22px] shrink-0 touch-none place-items-center"
            onPointerDown={(event) => {
              if (event.button !== 0) return;
              dragStart.current = event.clientY;
              event.currentTarget.setPointerCapture(event.pointerId);
            }}
            onPointerMove={(event) => {
              if (dragStart.current !== null)
                setDragOffset(Math.max(0, event.clientY - dragStart.current));
            }}
            onPointerUp={(event) => {
              const distance =
                dragStart.current === null
                  ? 0
                  : event.clientY - dragStart.current;
              dragStart.current = null;
              setDragOffset(0);
              if (distance > 80) changeOpen(false);
            }}
            onPointerCancel={() => {
              dragStart.current = null;
              setDragOffset(0);
            }}
          >
            <span className="h-1 w-8 rounded-full bg-muted" />
          </div>
          <div className="flex min-h-[50px] shrink-0 items-center justify-between gap-3 px-6 pb-1.5 max-[360px]:px-5">
            <DialogTitle
              ref={title}
              tabIndex={-1}
              className="text-[21px] font-semibold leading-7 tracking-[-0.5px] outline-none"
            >
              과목별 오답률
            </DialogTitle>
            <DialogClose asChild>
              <button
                type="button"
                aria-label="과목별 오답률 닫기"
                className={`-mr-2 flex size-11 shrink-0 items-center justify-center rounded-lg ${focusClass}`}
              >
                <X aria-hidden="true" className="size-5" />
              </button>
            </DialogClose>
          </div>
          <div
            data-rates-scroll
            className="min-h-0 overflow-y-auto overscroll-contain px-6 max-[360px]:px-5"
          >
            <Image
              src="/illustrations/weakness-review-blue.png"
              alt=""
              aria-hidden="true"
              width={432}
              height={432}
              sizes="132px"
              className="mx-auto mb-2.5 h-[108px] w-[132px] object-contain"
            />
            <div className="mb-4 flex min-h-11 items-center justify-between gap-2.5">
              <DialogDescription className="text-xs leading-[18px]">
                {basis === "first30Days"
                  ? "최근 30일 · 첫 풀이 기준"
                  : "누적 풀이 기준"}
              </DialogDescription>
              <button
                type="button"
                aria-expanded={helpOpen}
                aria-controls="weakness-rate-help"
                onClick={() => setHelpOpen((value) => !value)}
                className={`inline-flex min-h-11 shrink-0 items-center gap-1 rounded-lg text-xs text-muted-foreground ${focusClass}`}
              >
                기준 안내 <Info aria-hidden="true" className="size-3.5" />
              </button>
            </div>
            <div
              id="weakness-rate-help"
              hidden={!helpOpen}
              className="mb-5 space-y-2 text-xs leading-5 text-muted-foreground"
            >
              <p>
                {basis === "first30Days"
                  ? "최근 30일 처음 푼 문제 중 정답·오답으로 채점된 문제의 오답 비율이에요. 북마크 여부와 미응답은 오답률에 포함하지 않아요."
                  : "서버에 기록된 누적 오답 횟수를 누적 풀이 횟수로 나눈 비율이에요. 첫 풀이 기록이 없는 경우 누적 기준으로 비교해요."}
              </p>
              <p>
                선택한 문제 종류의 학습 기록 중, 아직 복습할 문제가 있는 과목을
                보여드려요.
              </p>
              <p>
                북마크·오답·미응답 문제를 복습해요. 오늘 푼 문제는 내일부터 다시
                보여요.
              </p>
              <Link
                href={weaknessHref(filters, "classification")}
                aria-label="학습 분류 기준 보기"
                className={`inline-flex min-h-11 items-center gap-1 rounded-lg font-medium text-brand ${focusClass}`}
              >
                분류 기준 보기{" "}
                <ChevronRight aria-hidden="true" className="size-4" />
              </Link>
            </div>
            {isError ? (
              <div role="status" className="py-4 text-sm text-muted-foreground">
                오답률을 불러오지 못했어요.
                <button
                  type="button"
                  onClick={onRetry}
                  className={`ml-2 min-h-11 rounded-lg text-brand ${focusClass}`}
                >
                  다시 시도
                </button>
              </div>
            ) : pending ? (
              <p role="status" className="py-4 text-sm text-muted-foreground">
                오답률을 불러오는 중이에요.
              </p>
            ) : fields.length ? (
              <>
                <ul
                  aria-label="오답률 높은 순 과목 목록"
                  className="grid grid-cols-2 gap-x-7 gap-y-[26px] max-[360px]:gap-6"
                >
                  {fields.map((field) => (
                    <li key={field.subject} className="flex min-w-0 flex-col">
                      <h3 className="break-keep text-sm font-medium leading-[21px] [overflow-wrap:anywhere] max-[360px]:text-[13px]">
                        {field.subject}
                      </h3>
                      <p className="mb-2 mt-auto pt-[3px] text-[26px] font-semibold tabular-nums leading-[34px] tracking-[-0.5px]">
                        {Math.round(field.wrongRate * 10) / 10}
                        <span className="ml-0.5 text-sm font-normal text-muted-foreground">
                          %
                        </span>
                      </p>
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
                    </li>
                  ))}
                </ul>
                <p className="mb-1.5 mt-6 text-[11px] leading-[18px] text-muted-foreground">
                  오답률 높은 순 · 0% 과목 제외
                </p>
              </>
            ) : (
              <p role="status" className="py-4 text-sm text-muted-foreground">
                표시할 오답률이 없어요.
              </p>
            )}
          </div>
          <div
            data-rates-footer
            className="shrink-0 px-6 pb-[calc(1.5rem+env(safe-area-inset-bottom))] pt-[18px] max-[360px]:px-5"
          >
            <DialogClose asChild>
              <button
                type="button"
                className={`min-h-11 w-full rounded-xl bg-foreground px-4 text-sm font-semibold text-background ${focusClass}`}
              >
                확인
              </button>
            </DialogClose>
          </div>
        </Content>
      </DialogPortal>
    </Dialog>
  );
}
