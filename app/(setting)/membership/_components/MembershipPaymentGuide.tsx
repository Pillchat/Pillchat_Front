"use client";

import { useRef } from "react";
import Link from "next/link";
import { Content } from "@radix-ui/react-dialog";
import { ChevronRight, X } from "lucide-react";
import {
  Dialog,
  DialogClose,
  DialogDescription,
  DialogOverlay,
  DialogPortal,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { usePointerAwareFocus } from "@/hooks/usePointerAwareFocus";
import { cn } from "@/lib/utils";

const focus =
  "focus:outline-none [&:focus-visible:not([data-pointer-focus])]:outline [&:focus-visible:not([data-pointer-focus])]:outline-2 [&:focus-visible:not([data-pointer-focus])]:outline-offset-2 [&:focus-visible:not([data-pointer-focus])]:outline-brand";

export default function MembershipPaymentGuide({
  className,
}: {
  className?: string;
}) {
  const trigger = useRef<HTMLButtonElement>(null);
  const title = useRef<HTMLHeadingElement>(null);
  const { focusProps, restoreFocus } = usePointerAwareFocus();

  return (
    <Dialog>
      <DialogTrigger asChild>
        <button
          ref={trigger}
          type="button"
          {...focusProps}
          className={cn(
            "mt-4 flex min-h-11 w-full items-center justify-between gap-3 rounded-md text-left text-[13px] text-muted-foreground",
            focus,
            className,
          )}
        >
          이용·결제 안내 및 약관
          <ChevronRight aria-hidden="true" className="size-3.5" />
        </button>
      </DialogTrigger>
      <DialogPortal>
        <DialogOverlay className="bg-black/30" />
        <Content
          data-app-dialog
          className="learning-brand-palette fixed bottom-0 left-1/2 z-50 flex max-h-[calc(100dvh-2rem-env(safe-area-inset-top))] w-full max-w-[560px] -translate-x-1/2 flex-col rounded-t-[20px] bg-background text-foreground outline-none"
          onOpenAutoFocus={(event) => {
            event.preventDefault();
            title.current?.focus({ preventScroll: true });
          }}
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            restoreFocus(trigger.current);
          }}
        >
          <div className="flex shrink-0 items-center justify-between gap-3 px-6 pb-3 pt-5">
            <DialogTitle
              ref={title}
              tabIndex={-1}
              className="text-[19px] font-semibold leading-7 outline-none"
            >
              이용·결제 안내
            </DialogTitle>
            <DialogClose asChild>
              <button
                type="button"
                aria-label="이용·결제 안내 닫기"
                {...focusProps}
                className={`-mr-2 flex size-11 shrink-0 items-center justify-center rounded-lg ${focus}`}
              >
                <X aria-hidden="true" className="size-5" />
              </button>
            </DialogClose>
          </div>
          <DialogDescription className="sr-only">
            이용권 구매 방식과 서비스 이용약관, 환불 규정을 확인할 수 있어요.
          </DialogDescription>
          <div className="min-h-0 overflow-y-auto overscroll-contain px-6 pb-[calc(1.5rem+env(safe-area-inset-bottom))]">
            <section className="py-3">
              <h3 className="text-sm font-semibold leading-6">
                한 번 결제하고, 선택한 기간만큼
              </h3>
              <p className="mt-2 text-[13px] leading-[22px] text-muted-foreground">
                15일·30일 이용권은 자동으로 갱신되지 않습니다.
              </p>
            </section>
            <section className="pb-4 pt-5">
              <h3 className="text-sm font-semibold leading-6">
                결제는 필챗 앱에서 진행해요
              </h3>
              <p className="mt-2 text-[13px] leading-[22px] text-muted-foreground">
                최종 결제 금액은 스토어 결제 화면에서 확인할 수 있어요.
              </p>
            </section>
            <div className="mt-3">
              <Link
                href="/legal/terms"
                {...focusProps}
                className={`flex min-h-14 items-center justify-between gap-3 rounded-lg text-[13px] ${focus}`}
              >
                서비스 이용약관{" "}
                <ChevronRight aria-hidden="true" className="size-4 shrink-0" />
              </Link>
              <Link
                href="/legal/refund"
                {...focusProps}
                className={`flex min-h-14 items-center justify-between gap-3 rounded-lg text-[13px] ${focus}`}
              >
                청약철회·해지·환불 규정{" "}
                <ChevronRight aria-hidden="true" className="size-4 shrink-0" />
              </Link>
            </div>
          </div>
        </Content>
      </DialogPortal>
    </Dialog>
  );
}
