"use client";

import { useEffect, useRef, type ReactNode } from "react";
import Link from "next/link";
import {
  HiCheckCircle,
  HiCreditCard,
  HiExclamationCircle,
  HiDevicePhoneMobile,
} from "react-icons/hi2";
import { Clock } from "@/components/home/icons";
import { PracticeHeader } from "@/components/molecules/PracticeHeader";
import { screenUI } from "@/components/ui/screen-styles";
import { usePointerAwareFocus } from "@/hooks/usePointerAwareFocus";
import MembershipPaymentGuide from "./MembershipPaymentGuide";

export type MembershipState =
  | "active"
  | "play-test"
  | "pending"
  | "complete"
  | "loading"
  | "processing"
  | "load-error"
  | "error"
  | "cancelled"
  | "refunded"
  | "expired"
  | "web"
  | "update"
  | "login";
type Action = { label: string; disabled?: boolean } & (
  | { href: string; onClick?: never }
  | { onClick: () => void; href?: never }
);

export default function MembershipStateScreen({
  state,
  title,
  description,
  detail,
  primary,
  secondary,
  busy = false,
}: {
  state: MembershipState;
  title: string;
  description: ReactNode;
  detail?: ReactNode;
  primary?: Action;
  secondary?: Action;
  busy?: boolean;
}) {
  const heading = useRef<HTMLHeadingElement>(null);
  const { focusProps } = usePointerAwareFocus();
  const focus =
    "focus:outline-none [&:focus-visible:not([data-pointer-focus])]:outline [&:focus-visible:not([data-pointer-focus])]:outline-2 [&:focus-visible:not([data-pointer-focus])]:outline-offset-2 [&:focus-visible:not([data-pointer-focus])]:outline-brand";
  const waiting = ["pending", "complete", "processing", "loading"].includes(
    state,
  );
  const Icon =
    state === "active" || state === "play-test"
      ? HiCreditCard
      : waiting
        ? Clock
        : ["web", "update"].includes(state)
          ? HiDevicePhoneMobile
          : HiExclamationCircle;

  useEffect(() => {
    if (state !== "loading" && state !== "processing")
      heading.current?.focus({ preventScroll: true });
  }, [state]);

  const renderAction = (action: Action, prominent: boolean) => {
    const className = prominent
      ? `${screenUI.primary} flex w-full items-center justify-center ${focus}`
      : `flex min-h-11 w-full items-center justify-center rounded-lg px-4 text-[13px] text-muted-foreground ${focus}`;
    return action.href !== undefined ? (
      <Link href={action.href} {...focusProps} className={className}>
        {action.label}
      </Link>
    ) : (
      <button
        type="button"
        {...focusProps}
        disabled={action.disabled}
        onClick={action.onClick}
        className={className}
      >
        {action.label}
      </button>
    );
  };

  return (
    <div
      data-membership-state={state}
      className="learning-brand-palette mx-auto flex min-h-dvh w-full max-w-app flex-col bg-background text-foreground"
    >
      <PracticeHeader
        title="멤버십 관리"
        backHref="/mypage"
        separator={false}
      />
      <main
        className="mx-auto flex w-full max-w-[560px] flex-1 items-center justify-center px-6 py-10 md:px-10"
        aria-busy={busy}
      >
        <section
          aria-labelledby="membership-state-title"
          className="w-full max-w-[360px] text-center"
        >
          <div
            aria-hidden="true"
            className="relative mx-auto flex size-28 items-center justify-center rounded-full bg-brandSecondary text-brand"
          >
            <Icon className="size-16" />
            {state === "active" && (
              <span className="absolute bottom-1 right-0 rounded-full bg-background p-1">
                <HiCheckCircle className="size-8" />
              </span>
            )}
          </div>
          <h1
            ref={heading}
            id="membership-state-title"
            tabIndex={-1}
            className="mt-7 whitespace-pre-line break-keep text-[22px] font-bold leading-8 tracking-[-0.3px] outline-none"
          >
            {title}
          </h1>
          <div
            role="status"
            className="mx-auto mt-3 max-w-[300px] break-keep text-[13px] leading-[22px] text-muted-foreground"
          >
            {description}
          </div>
          {detail && <div className="mt-5">{detail}</div>}
          {(primary || secondary) && (
            <div className="mx-auto mt-8 flex w-full max-w-[280px] flex-col gap-2">
              {primary && renderAction(primary, true)}
              {secondary && renderAction(secondary, false)}
            </div>
          )}
        </section>
      </main>
      <footer className="mx-auto w-full max-w-[560px] px-6 pb-[calc(1.5rem+env(safe-area-inset-bottom))] md:px-10">
        <MembershipPaymentGuide />
      </footer>
    </div>
  );
}
