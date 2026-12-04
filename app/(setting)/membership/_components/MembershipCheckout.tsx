"use client";

import type { ComponentProps } from "react";
import { Check } from "lucide-react";
import { HiCreditCard } from "react-icons/hi2";
import { BookOpen } from "@/components/home/icons";
import { PracticeHeader } from "@/components/molecules/PracticeHeader";
import { screenUI } from "@/components/ui/screen-styles";
import { useAuthIdentity } from "@/hooks/useAuthIdentity";
import { usePointerAwareFocus } from "@/hooks/usePointerAwareFocus";
import { MEMBERSHIP_PASSES } from "@/constants/membership";
import { isMembershipActive } from "@/lib/client/membership";
import { useMembershipCheckout } from "../_hooks/useMembershipCheckout";
import MembershipPaymentGuide from "./MembershipPaymentGuide";
import MembershipStateScreen from "./MembershipStateScreen";

const price = (value: number) => `${value.toLocaleString("ko-KR")}원`;
const focus =
  "focus:outline-none [&:focus-visible:not([data-pointer-focus])]:outline [&:focus-visible:not([data-pointer-focus])]:outline-2 [&:focus-visible:not([data-pointer-focus])]:outline-offset-2 [&:focus-visible:not([data-pointer-focus])]:outline-brand [&:focus[data-pointer-focus]]:outline-0";

export default function MembershipCheckout() {
  const userId = useAuthIdentity();
  return <Checkout key={userId} userId={userId} />;
}

function Checkout({ userId }: { userId: string | null }) {
  const { focusProps } = usePointerAwareFocus();
  const {
    membership,
    selectedPass,
    setSelectedPass,
    outcome,
    buying,
    checking,
    native,
    pendingPurchase,
    purchase,
    confirmPending,
    returnToCheckout,
    retryCheckout,
  } = useMembershipCheckout(userId);
  const current = membership.data;
  const endTime = current?.endDate ? Date.parse(current.endDate) : NaN;
  const active = membership.isSuccess && isMembershipActive(current);
  const planName = current?.planName?.trim() || "필챗 패스";
  const activePlanLabel = /\d+\s*일/.test(planName)
    ? planName
    : `${planName} ${current?.passDays}일`;
  const expiresOn = Number.isFinite(endTime)
    ? new Intl.DateTimeFormat("ko-KR", {
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        timeZone: "Asia/Seoul",
      }).format(endTime)
    : null;
  const pending = pendingPurchase !== null;
  const unavailable = !userId || membership.isFetching || membership.isError;
  const label = buying ? "결제 확인 중" : "결제하기";

  const busy = buying || checking || membership.isFetching;
  let state: ComponentProps<typeof MembershipStateScreen> | null = null;
  if (buying) {
    state = {
      state: "processing",
      title: "결제를 확인하고 있어요",
      description:
        "결제창의 안내를 따라주세요. 확인이 끝나면 상태를 알려드릴게요.",
      busy: true,
    };
  } else if (!userId) {
    state = {
      state: "login",
      title: "로그인이 필요해요",
      description: "로그인하고 내 이용권을 확인해주세요.",
      primary: { label: "로그인하기", href: "/login?returnTo=%2Fmembership" },
    };
  } else if (outcome?.kind === "complete" && !active) {
    state = {
      state: "complete",
      title: "결제는 완료됐어요",
      description: "이용권 정보를 반영하고 있어요. 다시 결제하지 않아도 돼요.",
      primary: {
        label: busy ? "확인 중" : "이용권 다시 확인",
        disabled: busy,
        onClick: () => {
          if (typeof pendingPurchase === "number") void confirmPending();
          else void membership.refetch();
        },
      },
      secondary: { label: "고객센터 문의", href: "/support" },
      busy,
    };
  } else if (pending) {
    const canConfirm = typeof pendingPurchase === "number";
    state = {
      state: "pending",
      title: "결제 내역을 확인해주세요",
      description:
        outcome?.message ||
        "확인이 필요한 구매 내역이 있어요. 다시 결제하지 않고 상태를 확인할 수 있어요.",
      primary: canConfirm
        ? {
            label: busy ? "확인 중" : "구매 상태 다시 확인",
            onClick: () => void confirmPending(),
            disabled: busy,
          }
        : { label: "구매 내역 문의", href: "/support" },
      secondary: canConfirm
        ? { label: "고객센터 문의", href: "/support" }
        : { label: "마이페이지로", href: "/mypage" },
      busy,
    };
  } else if (membership.isPending) {
    state = {
      state: "loading",
      title: "이용권을 확인하고 있어요",
      description: "잠시만 기다려주세요.",
      busy: true,
    };
  } else if (membership.isError) {
    state = {
      state: "load-error",
      title: "이용권 정보를\n불러오지 못했어요",
      description: "잠시 후 다시 확인해주세요.",
      primary: {
        label: busy ? "불러오는 중" : "다시 불러오기",
        onClick: () => void membership.refetch(),
        disabled: busy,
      },
      secondary: { label: "고객센터 문의", href: "/support" },
      busy,
    };
  } else if (active) {
    state = {
      state: "active",
      title: "필챗 패스를 이용 중이에요",
      description: "추가 결제 없이 학습을 이어가세요.",
      detail: (
        <>
          <p className="text-sm font-medium">
            {activePlanLabel.split(/(\d+\s*일)/).map((part, index) =>
              index % 2 === 1 ? (
                <span key={index} className="text-brand">
                  {part}
                </span>
              ) : (
                part
              ),
            )}
          </p>
          <p className="mt-1.5 text-[13px] leading-5 text-muted-foreground">
            {expiresOn}까지 이용 가능
          </p>
        </>
      ),
      primary: { label: "홈으로", href: "/" },
    };
  } else if (outcome) {
    const titles = {
      cancelled: "결제가 취소됐어요",
      refunded: "환불 처리된 구매예요",
      error: "결제를 진행하지 못했어요",
      web: "앱에서 결제할 수 있어요",
      update: "앱 업데이트가 필요해요",
      complete: "결제는 완료됐어요",
    };
    state = {
      state: outcome.kind,
      title: titles[outcome.kind],
      description:
        outcome.kind === "cancelled"
          ? "원하는 이용권을 다시 선택할 수 있어요."
          : outcome.message,
      primary:
        outcome.kind === "error"
          ? {
              label: busy ? "확인 중" : "다시 확인하기",
              onClick: () => void retryCheckout(),
              disabled: busy,
            }
          : { label: "이용권 선택으로", onClick: returnToCheckout },
      secondary: { label: "홈으로", href: "/" },
      busy,
    };
  }
  if (state) return <MembershipStateScreen {...state} />;

  return (
    <div className="learning-brand-palette mx-auto flex min-h-dvh w-full max-w-app flex-col bg-background text-foreground">
      <PracticeHeader
        title="멤버십 관리"
        backHref="/mypage"
        separator={false}
      />
      <main className="mx-auto w-full max-w-[560px] flex-1 px-6 pb-8 pt-2 md:px-10">
        <section aria-labelledby="membership-title">
          <p className="flex items-center gap-2 text-[13px] font-semibold leading-5 text-brand">
            <BookOpen aria-hidden="true" className="size-5 shrink-0" />
            필챗 패스
          </p>
          <h1
            id="membership-title"
            className="mt-3 break-keep text-[22px] font-bold leading-[30px] tracking-normal"
          >
            카공 커피 한 잔 값으로
            <br />한 달 치 공부 끝내자!
          </h1>
          <p className="mt-3 text-[13px] leading-[22px] tracking-[0.1px] text-muted-foreground">
            전문가가 만들고 검수한 문제를 풀어요.
          </p>
        </section>

        <section
          aria-label="내 이용권"
          className="mt-10 grid min-h-8 grid-cols-[76px_minmax(0,1fr)] items-start gap-x-3 py-1"
        >
          <p className="flex items-center gap-1.5 text-xs leading-5 text-muted-foreground">
            <HiCreditCard aria-hidden="true" className="size-[18px] shrink-0" />
            내 이용권
          </p>
          <p className="min-w-0 text-right text-[13px] leading-5">
            이용 중인 패스가 없어요
          </p>
        </section>

        <section aria-label="이용권 선택">
          <fieldset
            disabled={unavailable || buying || pending}
            className="mt-5 min-w-0"
          >
            <legend className="mb-5 w-full text-[13px] font-medium leading-5 text-muted-foreground">
              <span className="flex items-center justify-between gap-3">
                <span>이용 기간 선택</span>
                <span className="whitespace-nowrap text-xs font-normal">
                  자동 갱신 없음
                </span>
              </span>
            </legend>
            <div className="grid gap-4">
              {MEMBERSHIP_PASSES.map((pass) => {
                const selected = selectedPass?.days === pass.days;
                return (
                  <button
                    key={pass.days}
                    type="button"
                    name="membership-pass"
                    value={pass.days}
                    aria-label={pass.name}
                    aria-pressed={selected}
                    {...focusProps}
                    onClick={() =>
                      setSelectedPass((current) =>
                        current?.days === pass.days ? undefined : pass,
                      )
                    }
                    className={`grid min-h-[78px] w-full min-w-0 cursor-pointer grid-cols-[20px_minmax(0,1fr)_auto] items-center gap-3 rounded-[10px] px-4 py-4 text-left transition-colors disabled:cursor-default motion-reduce:transition-none ${focus} ${selected ? "bg-brandSecondary" : "bg-muted/35"}`}
                  >
                    <span
                      aria-hidden="true"
                      className={`flex size-5 shrink-0 items-center justify-center rounded-full ${selected ? "bg-brand text-white" : "bg-muted text-muted-foreground/40"}`}
                    >
                      <Check className="size-3.5" strokeWidth={2.5} />
                    </span>
                    <span className="min-w-0">
                      <span className="block text-[18px] font-semibold leading-6 tracking-[-0.3px]">
                        {pass.days}일
                      </span>
                      <span className="mt-1 block text-xs leading-[18px] text-muted-foreground">
                        {pass.days === 15
                          ? "짧게 집중할 때"
                          : "꾸준히 이어갈 때"}
                      </span>
                    </span>
                    <span
                      className={`whitespace-nowrap text-[20px] font-semibold tabular-nums leading-7 tracking-[-0.4px] ${selected ? "text-brand" : "text-foreground"}`}
                    >
                      {pass.price.toLocaleString("ko-KR")}
                      <span className="ml-0.5 text-[13px] font-medium">원</span>
                    </span>
                  </button>
                );
              })}
            </div>
          </fieldset>
          <MembershipPaymentGuide />
        </section>
      </main>

      <footer className="sticky bottom-0 z-20 mx-auto w-full max-w-[560px] bg-background px-6 pb-[calc(2.5rem+env(safe-area-inset-bottom))] pt-4 md:px-10">
        {selectedPass && (
          <div className="mb-4 flex items-center justify-between gap-4">
            <span className="text-[13px] font-medium text-foreground">
              <span className="block">결제 금액</span>
              <span className="mt-1.5 block text-xs font-normal text-muted-foreground">
                {selectedPass.name}
              </span>
            </span>
            <output
              aria-label="결제 금액"
              aria-live="polite"
              aria-atomic="true"
              className="text-2xl font-semibold tabular-nums tracking-normal text-brand"
            >
              {price(selectedPass.price)}
            </output>
          </div>
        )}
        <button
          type="button"
          aria-label="결제하기"
          aria-busy={buying}
          {...focusProps}
          disabled={
            !selectedPass ||
            unavailable ||
            pending ||
            buying ||
            native === "checking"
          }
          onClick={() => void purchase()}
          className={`${screenUI.primary} w-full ${focus}`}
        >
          {label}
        </button>
      </footer>
    </div>
  );
}
