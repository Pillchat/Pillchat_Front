"use client";

import { useEffect, useState, type ComponentProps } from "react";
import { Check, ShieldCheck } from "lucide-react";
import { BookOpen } from "@/components/home/icons";
import { PracticeHeader } from "@/components/molecules/PracticeHeader";
import { screenUI } from "@/components/ui/screen-styles";
import { useAuthIdentity } from "@/hooks/useAuthIdentity";
import { usePointerAwareFocus } from "@/hooks/usePointerAwareFocus";
import { MEMBERSHIP_PASSES } from "@/constants/membership";
import { ApiError } from "@/lib/client/fetch";
import { useRouter } from "@/lib/navigation";
import { isMembershipActive, membershipEndTime } from "@/lib/client/membership";
import { getNativeApp, nachocodeSandbox } from "@/lib/client/nativeApp";
import { useMembershipCheckout } from "../_hooks/useMembershipCheckout";
import MembershipPaymentGuide from "./MembershipPaymentGuide";
import MembershipStateScreen from "./MembershipStateScreen";

const price = (value: number) => `${value.toLocaleString("ko-KR")}원`;
const [shortPass, longPass] = MEMBERSHIP_PASSES;
const benefits = [
  "전문검수문제 무제한 풀이",
  "선지별 해설로 정답과 오답 이해",
  "틀린 문제와 저장한 문제 반복 복습",
  "학습 기록과 약점공략으로 진도 확인",
];
const focus =
  "focus:outline-none [&:focus-visible:not([data-pointer-focus])]:outline [&:focus-visible:not([data-pointer-focus])]:outline-2 [&:focus-visible:not([data-pointer-focus])]:outline-offset-2 [&:focus-visible:not([data-pointer-focus])]:outline-brand [&:focus[data-pointer-focus]]:outline-0";

export default function MembershipCheckout() {
  const userId = useAuthIdentity();
  const [playTestUserId, setPlayTestUserId] = useState<string | null>(null);
  const playTest = userId !== null && playTestUserId === userId;
  return (
    <Checkout
      key={`${userId}:${playTest}`}
      userId={userId}
      playTest={playTest}
      openPlayTest={() => setPlayTestUserId(userId)}
      exitPlayTest={() => setPlayTestUserId(null)}
    />
  );
}

function Checkout({
  userId,
  playTest,
  openPlayTest,
  exitPlayTest,
}: {
  userId: string | null;
  playTest: boolean;
  openPlayTest: () => void;
  exitPlayTest: () => void;
}) {
  const { focusProps } = usePointerAwareFocus();
  const router = useRouter();
  const {
    membership,
    selectedPass,
    setSelectedPass,
    outcome,
    buying,
    checking,
    native,
    pendingPurchase,
    canResumePlayTest,
    hasPendingPlayTest,
    purchase,
    recoverUnknownPurchase,
    confirmPending,
    returnToCheckout,
    retryCheckout,
  } = useMembershipCheckout(userId, playTest);
  const accessDenied =
    membership.error instanceof ApiError &&
    membership.error.code === "MEMBERSHIP_CHECKOUT_DISABLED";
  useEffect(() => {
    if (accessDenied) router.replace("/mypage");
  }, [accessDenied, router]);
  if (accessDenied) return null;

  const current = membership.data;
  const endTime = membershipEndTime(current?.endDate);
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

  const busy = buying || checking || membership.isFetching;
  const playTestAction = {
    label: hasPendingPlayTest
      ? "30일권 테스트 결제 확인"
      : "30일권 테스트 결제",
    onClick: openPlayTest,
    disabled: busy,
  };
  const canOpenPlayTest =
    !playTest &&
    canResumePlayTest &&
    membership.isSuccess &&
    !active &&
    native === "ready" &&
    getNativeApp()?.device?.isAndroid?.();
  let state: ComponentProps<typeof MembershipStateScreen> | null = null;
  if (buying && !checking) {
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
  } else if (
    (pendingPurchase === "android-billing-busy" ||
      pendingPurchase === "ios-billing-busy") &&
    !active &&
    native === "ready"
  ) {
    const ios = pendingPurchase === "ios-billing-busy";
    const store = ios ? "App Store" : "Google Play";
    const setting = getNativeApp()?.setting;
    state = {
      state: "pending",
      title: "필챗 앱을 다시 열어주세요",
      description:
        outcome?.message ?? (ios
          ? "App Store 결제 응답을 확인하지 못했어요."
          : "이전 결제 요청이 남아 Google Play 결제창을 열지 못했어요."),
      detail: (
        <>
          <ol className="mx-auto grid max-w-[300px] list-decimal gap-2 pl-5 text-left text-sm leading-6">
            <li>
              {ios ? (
                <>앱 전환 화면에서 필챗을 위로 밀어 종료한 뒤 다시 열어주세요.</>
              ) : (
                <>
                  휴대폰 설정 → 앱 → 필챗에서 <strong>강제 종료</strong>를 누른
                  뒤 필챗을 다시 열어주세요.
                </>
              )}
            </li>
            <li>
              {store}에 완료되거나 대기 중인 필챗 주문이 있으면 다시 결제하지
              마세요.
            </li>
          </ol>
          {outcome?.code && <p>오류 코드 {outcome.code}</p>}
        </>
      ),
      primary: {
        label: busy ? "확인 중" : "앱을 다시 열었고 주문이 없어요",
        onClick: () => void recoverUnknownPurchase(),
        disabled: busy,
      },
      secondary: !ios && setting?.openSetting
        ? {
            label: "휴대폰 앱 설정 열기",
            onClick: () => setting.openSetting?.(),
          }
        : { label: "구매 내역 문의", href: "/support" },
      busy,
    };
  } else if (pending && (!active || typeof pendingPurchase === "number")) {
    const canConfirm = typeof pendingPurchase === "number";
    state = {
      state: "pending",
      title: playTest
        ? "테스트 결제 내역을 확인해주세요"
        : "결제 내역을 확인해주세요",
      description:
        outcome?.message ||
        "확인이 필요한 구매 내역이 있어요. 다시 결제하지 않고 상태를 확인할 수 있어요.",
      detail: (
        <>
          {!canConfirm && native === "ready" && (
            <p>
              결제에 사용한 스토어 계정에 완료 또는 대기 중인
              {playTest ? " 30일권" : ""} 주문이 없을 때만 이용권 선택으로
              돌아가세요.
            </p>
          )}
          {outcome?.code && <p>오류 코드 {outcome.code}</p>}
        </>
      ),
      primary: canConfirm
        ? {
            label: busy ? "확인 중" : "구매 상태 다시 확인",
            onClick: () => void confirmPending(),
            disabled: busy,
          }
        : native === "ready"
          ? {
              label: busy ? "확인 중" : "주문 없음 확인 · 이용권 선택으로",
              onClick: () => void recoverUnknownPurchase(),
              disabled: busy,
            }
          : { label: "구매 내역 문의", href: "/support" },
      secondary: canOpenPlayTest
        ? playTestAction
        : canConfirm
          ? { label: "고객센터 문의", href: "/support" }
          : native === "ready"
            ? { label: "구매 내역 문의", href: "/support" }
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
  } else if (hasPendingPlayTest && !active) {
    state = {
      state: "pending",
      title: "테스트 결제 상태를 확인해주세요",
      description: "먼저 저장된 30일권 테스트 주문의 상태를 확인해주세요.",
      primary: canOpenPlayTest ? playTestAction : undefined,
      secondary: { label: "고객센터 문의", href: "/support" },
      busy,
    };
  } else if (active) {
    state = {
      state: "active",
      title:
        outcome?.kind === "complete"
          ? "결제가 정상적으로 완료됐어요"
          : "필챗 패스를 이용 중이에요",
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
      expired: "이용권이 만료됐어요",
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
      detail: outcome.code && <p>오류 코드 {outcome.code}</p>,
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
  if (playTest) {
    return (
      <MembershipStateScreen
        {...(state ?? {
          state: "play-test",
          title: "30일권 테스트 결제",
          description:
            "Google Play에서 ‘테스트 카드’가 표시될 때만 승인해주세요.",
          primary: {
            label: "테스트 결제창 열기",
            onClick: () => void purchase(),
            disabled: unavailable || native !== "ready",
          },
          busy,
        })}
        secondary={{
          label: "기존 15일권 주문으로 돌아가기",
          onClick: exitPlayTest,
          disabled: busy,
        }}
      />
    );
  }
  if (state) return <MembershipStateScreen {...state} />;

  return (
    <div className="learning-brand-palette mx-auto flex min-h-dvh w-full max-w-app flex-col bg-background text-foreground">
      <PracticeHeader
        title="멤버십 관리"
        backHref="/mypage"
        separator={false}
      />
      <main className="mx-auto w-full max-w-[480px] flex-1 px-5 pb-4 pt-6 sm:px-8">
        <section
          aria-labelledby="membership-title"
          className="border-b border-border pb-6"
        >
          <p className="flex items-center gap-2 text-sm font-semibold leading-5 text-brand">
            <BookOpen aria-hidden="true" className="size-5 shrink-0" />
            약대생을 위한 필챗 패스
          </p>
          <h1
            id="membership-title"
            className="mt-3 break-keep text-[clamp(1.375rem,6.7vw,1.875rem)] font-bold leading-tight tracking-[-0.035em]"
          >
            읽기만 하는 공부는 그만,
            <br />
            이번 시험은 문제로 끝내자!
          </h1>
          <p className="mt-3 break-keep text-[13px] leading-5 text-muted-foreground">
            <span className="underline decoration-brand/50 decoration-2 underline-offset-2">
              커피 한 잔
            </span>
            보다 부담 없는 시험 대비
          </p>
          <ul className="mt-4 grid gap-2.5">
            {benefits.map((benefit) => (
              <li
                key={benefit}
                className="flex items-start gap-2.5 break-keep text-[15px] leading-[22px]"
              >
                <Check
                  aria-hidden="true"
                  className="mt-0.5 size-4 shrink-0 text-brand"
                />
                {benefit}
              </li>
            ))}
          </ul>
        </section>

        {nachocodeSandbox && (
          <p className="mt-4 text-sm font-medium text-brand">
            스토어 샌드박스 테스트 결제
          </p>
        )}
        <fieldset
          disabled={unavailable || buying || pending}
          className="mt-5 min-w-0"
        >
          <legend className="mb-3 w-full">
            <span className="flex items-center justify-between gap-3">
              <span className="text-base font-bold">이용 기간 선택</span>
              <span className="whitespace-nowrap text-xs text-muted-foreground underline decoration-brand/50 decoration-2 underline-offset-2">
                자동 갱신 없음
              </span>
            </span>
          </legend>
          <div className="grid gap-3">
            {MEMBERSHIP_PASSES.map((pass) => {
              const selected = selectedPass?.days === pass.days;
              const recommended = pass === longPass;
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
                  className={`grid min-h-[78px] w-full min-w-0 cursor-pointer grid-cols-[20px_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2.5 rounded-xl border px-3.5 py-3.5 text-left transition-colors disabled:cursor-default motion-reduce:transition-none ${focus} ${selected ? "border-brand bg-brandSecondary dark:bg-brand/10" : "border-border bg-background"}`}
                >
                  {recommended && (
                    <span className="col-span-full flex items-center justify-between gap-2">
                      <span className="rounded-full bg-muted px-2 py-0.5 text-[11px] font-semibold">
                        추천
                      </span>
                      <span className="text-xs font-semibold tabular-nums text-brand">
                        하루 {price(Math.round(pass.price / pass.days))}
                      </span>
                    </span>
                  )}
                  <span
                    aria-hidden="true"
                    className={`flex size-5 shrink-0 items-center justify-center rounded-full ${selected ? "bg-brand text-brand-foreground" : "border border-muted-foreground/45"}`}
                  >
                    {selected && (
                      <Check className="size-3.5" strokeWidth={2.5} />
                    )}
                  </span>
                  <span className="min-w-0">
                    <span className="block text-lg font-bold leading-6 tracking-tight">
                      {pass.days}일
                    </span>
                    <span className="mt-0.5 block break-keep text-xs leading-[18px] text-muted-foreground">
                      {recommended
                        ? `${price(pass.price - shortPass.price)}으로 ${pass.days - shortPass.days}일 더`
                        : "시험 직전 집중 학습"}
                    </span>
                  </span>
                  <span className="whitespace-nowrap text-[22px] font-bold tabular-nums leading-7 tracking-tight">
                    {price(pass.price)}
                  </span>
                </button>
              );
            })}
          </div>
        </fieldset>
        <p className="mt-4 flex items-center justify-center gap-1.5 text-center text-xs leading-5 text-muted-foreground">
          <ShieldCheck aria-hidden="true" className="size-4 shrink-0" />
          <span className="break-keep">
            한 번만 결제하고, 기간이 끝나면 자동 만료돼요.
          </span>
        </p>
      </main>

      <footer className="sticky bottom-0 z-20 mx-auto flex w-full max-w-[480px] flex-col bg-background px-5 pb-[calc(0.5rem+env(safe-area-inset-bottom))] pt-2 sm:px-8">
        <button
          type="button"
          name="membership-checkout"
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
          {selectedPass
            ? `${selectedPass.days}일 패스 ${price(selectedPass.price)} 결제하기`
            : "결제하기"}
        </button>
        <MembershipPaymentGuide className="mt-0 w-auto self-center px-2" />
      </footer>
    </div>
  );
}
