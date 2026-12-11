"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { getCurrentUserId } from "@/lib/client/auth";
import { isMembershipActive, readMembership } from "@/lib/client/membership";
import {
  nachocodeErrorCode,
  purchaseWithNachocode,
} from "@/lib/client/nachocodePurchase";
import {
  getNativeApp,
  initializeNativeApp,
  nachocodeSandbox,
  NATIVE_READY,
} from "@/lib/client/nativeApp";
import { MEMBERSHIP_PASSES, type MembershipPass } from "@/constants/membership";

type PendingPurchase =
  | number
  | "unknown"
  | "android-billing-busy"
  | "ios-billing-busy"
  | null;
// The designated account's 15-day purchase is awaiting resolution in Google Play.
const playTestUserId = "44";
const unresolved15DayPurchaseId = 486;
const testPass = MEMBERSHIP_PASSES[1];
const confirmationDelays = [0, 1_000, 2_000, 3_000];
const prePurchaseMessages = new Set([
  "Cannot initiate a purchase transaction before SDK initialization.",
  "Cannot detect device type.",
  "In app purchase is only available in native app environment.",
  "Required parameters missing.",
  "Failed to get in app product information.",
  "Product not found with provided productKey.",
  "Product not found. Check your product id and product type.",
  "Billing Service is disconnected.",
]);
const missingNativePurchase =
  "Failed to get the purchase result from native layer.";
const storeUnavailableCodes = new Set([
  "ERR-NNA-ILA-01",
  "ERR-NNA-ILA-02",
  "ERR-NNA-ILA-10",
  "ERR-NNA-ILA-11",
  "ERR-NNA-ILA-12",
  "ERR-NNI-ILA-12",
]);

function failedBeforeCheckout(error: unknown) {
  const message = error instanceof Error ? error.message : error;
  return typeof message === "string" && prePurchaseMessages.has(message.trim());
}

function readPendingPurchase(key: string | null): PendingPurchase {
  if (!key || typeof window === "undefined") return null;
  try {
    const stored = window.localStorage.getItem(key);
    if (
      stored === "unknown" ||
      stored === "android-billing-busy" ||
      stored === "ios-billing-busy"
    )
      return stored;
    const id = Number(stored);
    return id > 0 && Number.isSafeInteger(id) ? id : null;
  } catch {
    return null;
  }
}

export type CheckoutOutcome = {
  kind:
    | "complete"
    | "refunded"
    | "expired"
    | "cancelled"
    | "error"
    | "web"
    | "update";
  message: string;
  code?: string;
};

export function useMembershipCheckout(
  userId: string | null,
  playTest: boolean,
) {
  const [selectedPass, setSelectedPass] = useState<MembershipPass | undefined>(
    playTest ? testPass : MEMBERSHIP_PASSES[0],
  );
  const [outcome, setOutcome] = useState<CheckoutOutcome | null>(null);
  const [buying, setBuying] = useState(false);
  const [checking, setChecking] = useState(false);
  const [native, setNative] = useState<"checking" | "web" | "ready" | "update">(
    "checking",
  );
  const regularPendingKey = userId ? `pillchat:pending-iap:v1:${userId}` : null;
  const playTestPendingKey =
    userId === playTestUserId
      ? `pillchat:pending-play-iap-test:v1:${userId}`
      : null;
  const pendingKey = playTest ? playTestPendingKey : regularPendingKey;
  const [pendingPurchase, setPendingPurchase] = useState<PendingPurchase>(() =>
    readPendingPurchase(pendingKey),
  );
  const [hasPendingPlayTest] = useState(
    () => !playTest && readPendingPurchase(playTestPendingKey) !== null,
  );
  const [canResumePlayTest] = useState(() => {
    const original = readPendingPurchase(regularPendingKey);
    return (
      !!playTestPendingKey &&
      (hasPendingPlayTest ||
        original === unresolved15DayPurchaseId ||
        original === "unknown")
    );
  });
  const busy = useRef(false);
  const confirming = useRef(false);
  const restoredPurchase = useRef(pendingPurchase);
  const client = useQueryClient();
  const membershipKey = useMemo(
    () =>
      playTest
        ? ["my-membership", userId, "play-test"]
        : ["my-membership", userId],
    [playTest, userId],
  );
  const membership = useQuery({
    queryKey: membershipKey,
    queryFn: () => readMembership(undefined, playTest),
    enabled: Boolean(userId),
    retry: false,
  });
  const { refetch: refreshMembership } = membership;

  useEffect(() => {
    const sync = () => {
      const sdk = getNativeApp();
      setNative(!sdk ? "web" : sdk.iap ? "ready" : "update");
    };
    sync();
    window.addEventListener(NATIVE_READY, sync);
    return () => window.removeEventListener(NATIVE_READY, sync);
  }, []);

  const report = useCallback(
    (kind: CheckoutOutcome["kind"], message: string, code?: string) =>
      setOutcome({ kind, message, code }),
    [],
  );

  const rememberPurchase = useCallback(
    (value: PendingPurchase) => {
      setPendingPurchase(value);
      try {
        if (!pendingKey) return;
        if (value === null) window.localStorage.removeItem(pendingKey);
        else window.localStorage.setItem(pendingKey, String(value));
      } catch {
        // In-memory duplicate-purchase protection still applies.
      }
    },
    [pendingKey],
  );

  const confirmPurchase = useCallback(
    async (id: number) => {
      if (confirming.current) return;
      confirming.current = true;
      setChecking(true);
      try {
        for (const delay of confirmationDelays) {
          if (delay) await new Promise((resolve) => setTimeout(resolve, delay));
          if (getCurrentUserId() !== userId) return;

          const result = await readMembership(id, playTest);
          if (
            result.purchaseUserId !== userId ||
            getCurrentUserId() !== userId
          ) {
            report("error", "구매한 계정으로 로그인한 뒤 다시 확인해주세요.");
            return;
          }
          if (result.purchaseStatus === "PENDING") continue;

          if (result.purchaseStatus === "CONFIRMED") {
            setSelectedPass(undefined);
            report(
              "complete",
              "결제는 완료됐어요. 이용권 정보를 반영하고 있어요.",
            );
            if (isMembershipActive(result)) {
              await client.cancelQueries({
                queryKey: membershipKey,
                exact: true,
              });
              client.setQueryData(membershipKey, result);
              rememberPurchase(null);
            } else {
              const refreshed = await refreshMembership();
              if (!refreshed.isError && isMembershipActive(refreshed.data)) {
                rememberPurchase(null);
              }
            }
            void client.invalidateQueries({
              queryKey: ["handcrafted-pass-access", userId],
            });
            return;
          }
          if (
            result.purchaseStatus === "REFUNDED" ||
            result.purchaseStatus === "EXPIRED"
          ) {
            rememberPurchase(null);
            setSelectedPass(undefined);
            if (result.purchaseStatus === "REFUNDED") {
              report("refunded", "환불 처리된 구매예요.");
            } else {
              report(
                "expired",
                "이용권을 다시 구매해 학습을 이어갈 수 있어요.",
              );
            }
            void client.invalidateQueries({
              queryKey: ["handcrafted-pass-access", userId],
            });
            await refreshMembership();
            return;
          }
          break;
        }
        report(
          "error",
          "구매를 확인 중이에요. 잠시 후 상태를 다시 확인해주세요.",
        );
      } catch {
        report(
          "error",
          "구매 확인이 지연되고 있어요. 다시 결제하지 않고 상태를 확인할 수 있어요.",
        );
      } finally {
        confirming.current = false;
        setChecking(false);
      }
    },
    [
      client,
      membershipKey,
      playTest,
      refreshMembership,
      rememberPurchase,
      report,
      userId,
    ],
  );

  useEffect(() => {
    if (!membership.isSuccess) return;

    const restored = restoredPurchase.current;
    if (typeof restored === "number") {
      restoredPurchase.current = null;
      void confirmPurchase(restored);
    } else if (
      playTest &&
      restored === "unknown" &&
      isMembershipActive(membership.data)
    ) {
      // Older clients could lose the ID when Google Play returned a sandbox result.
      restoredPurchase.current = null;
      rememberPurchase(null);
      report("complete", "결제가 정상적으로 완료됐어요");
    }
  }, [
    confirmPurchase,
    membership.data,
    membership.isSuccess,
    playTest,
    rememberPurchase,
    report,
  ]);

  async function purchase() {
    const pass = playTest ? testPass : selectedPass;
    if (
      !pass ||
      !userId ||
      busy.current ||
      pendingPurchase !== null ||
      membership.isError ||
      isMembershipActive(membership.data) ||
      outcome?.kind === "complete"
    )
      return;
    busy.current = true;
    setBuying(true);
    setOutcome(null);
    let storeStarted = false;
    try {
      const sdk = await initializeNativeApp();
      if (!sdk) {
        report("web", "이용권은 필챗 앱에서 구매할 수 있어요.");
        return;
      }
      if (typeof sdk.iap?.purchase !== "function") {
        report("update", "필챗 앱을 업데이트한 뒤 다시 이용해주세요.");
        return;
      }
      if (playTest) {
        if (!canResumePlayTest || !sdk.device?.isAndroid?.()) return;
      } else if (readPendingPurchase(playTestPendingKey) !== null) {
        return;
      }
      const account = await readMembership(undefined, playTest);
      if (account.purchaseUserId !== userId || getCurrentUserId() !== userId) {
        report("error", "로그인 상태를 확인하고 다시 시도해주세요.");
        return;
      }
      client.setQueryData(membershipKey, account);
      // Recheck immediately before opening the store, including changes on other devices.
      if (isMembershipActive(account)) {
        setSelectedPass(undefined);
        return;
      }
      const productKey = account.storeProducts?.[pass.days];
      const environment = nachocodeSandbox ? "sandbox" : "production";
      const sdkSandbox = sdk.env.isUsingSandbox?.();
      if (typeof sdkSandbox === "boolean" && sdkSandbox !== nachocodeSandbox) {
        report(
          "error",
          "설치된 앱의 결제 환경과 필챗 서버 설정이 달라 결제를 시작할 수 없어요.",
        );
        return;
      }
      if (!productKey || account.purchaseEnvironment !== environment) {
        report(
          "error",
          "선택한 이용권을 아직 구매할 수 없어요. 잠시 후 다시 시도해주세요.",
        );
        return;
      }
      rememberPurchase("unknown");
      storeStarted = true;
      const { result, iosFailure, nativeFailure } = await purchaseWithNachocode(
        sdk,
        productKey,
        userId,
      );
      if (getCurrentUserId() !== userId) return;
      if (
        (result.userId !== undefined && result.userId !== userId) ||
        (result.purchaseEnv !== undefined &&
          result.purchaseEnv !== environment &&
          !(playTest && result.purchaseEnv === "sandbox")) ||
        (result.nachoProductId !== undefined &&
          result.nachoProductId !== productKey)
      ) {
        report(
          "error",
          "결제 요청과 결과가 일치하지 않아요. 스토어 구매 내역을 확인해주세요.",
        );
        return;
      }
      const id = result.purchaseId;
      const validPurchaseId =
        typeof id === "number" && id > 0 && Number.isSafeInteger(id);
      if (!result.status?.success) {
        const error = result.status?.error;
        const message =
          nativeFailure?.message ??
          (typeof error?.message === "string" ? error.message : undefined);
        const code = nachocodeErrorCode(error?.code) ?? nativeFailure?.code;
        if (
          code === "ERR-NNA-ILA-22" ||
          code === "ERR-NNI-ILA-22" ||
          /^User cancell?ed the purchase\.$/i.test(message?.trim() ?? "")
        ) {
          rememberPurchase(null);
          report("cancelled", "결제가 취소됐어요.");
        } else if (
          iosFailure === "IAP-IOS-NATIVE-REQUEST" ||
          code === "ERR-NNI-MET-02"
        ) {
          rememberPurchase(null);
          report(
            "error",
            "앱에서 결제 요청을 읽지 못했어요. 오류 코드와 함께 문의해주세요.",
            code ?? iosFailure,
          );
        } else if (
          (code && storeUnavailableCodes.has(code)) ||
          iosFailure === "IAP-IOS-STORE-PRODUCT" ||
          (!validPurchaseId && failedBeforeCheckout(message))
        ) {
          rememberPurchase(null);
          report(
            "error",
            iosFailure === "IAP-IOS-STORE-PRODUCT"
              ? "App Store에서 선택한 이용권을 찾지 못했어요. Apple 계정의 스토어 국가를 확인해주세요."
              : "스토어에서 상품을 불러오지 못했어요. 잠시 후 다시 시도해주세요.",
            code ?? iosFailure,
          );
        } else if (validPurchaseId) {
          rememberPurchase(id);
          await confirmPurchase(id);
        } else if (
          result.os === "android" &&
          nativeFailure?.empty &&
          message?.trim() === missingNativePurchase
        ) {
          rememberPurchase("android-billing-busy");
        } else if (
          iosFailure === "IAP-IOS-PREVIOUS-REQUEST" ||
          ((result.os === "ios" || sdk.device?.isIOS()) &&
            nativeFailure?.empty &&
            message?.trim() === missingNativePurchase)
        ) {
          rememberPurchase("ios-billing-busy");
          report(
            "error",
            "App Store 결제 응답을 확인하지 못했어요. 앱을 다시 열고 이전 주문을 확인해주세요.",
            code ?? iosFailure,
          );
        } else {
          report(
            "error",
            message?.trim() === missingNativePurchase
              ? "스토어 결제 결과가 앱에 전달되지 않았어요. 스토어 구매 내역을 확인해주세요."
              : "결제 상태를 확인하지 못했어요. 스토어 구매 내역을 확인해주세요.",
            code ?? iosFailure,
          );
        }
        return;
      }
      if (!validPurchaseId) {
        void membership.refetch();
        report(
          "error",
          "결제 결과를 확인하지 못했어요. 스토어 구매 내역을 확인한 뒤 문의해주세요.",
        );
        return;
      }
      rememberPurchase(id);
      await confirmPurchase(id);
    } catch (error) {
      if (storeStarted && failedBeforeCheckout(error)) {
        rememberPurchase(null);
        report(
          "error",
          "스토어에서 상품을 불러오지 못했어요. 잠시 후 다시 시도해주세요.",
        );
      } else {
        report(
          "error",
          storeStarted
            ? "결제 결과를 확인하지 못했어요. 스토어 구매 내역을 먼저 확인해주세요."
            : "이용권 정보를 불러오지 못했어요. 잠시 후 다시 시도해주세요.",
        );
      }
    } finally {
      busy.current = false;
      setBuying(false);
    }
  }

  // Recovery for a previous attempt with no purchase ID, after checking store history.
  async function recoverUnknownPurchase() {
    if (
      (pendingPurchase !== "unknown" &&
        pendingPurchase !== "android-billing-busy" &&
        pendingPurchase !== "ios-billing-busy") ||
      !userId ||
      busy.current
    )
      return;
    busy.current = true;
    setChecking(true);
    try {
      const refreshed = await membership.refetch();
      if (
        refreshed.isError ||
        refreshed.data?.purchaseUserId !== userId ||
        getCurrentUserId() !== userId
      ) {
        report(
          "error",
          "이용권 상태를 다시 확인하지 못했어요. 잠시 후 다시 시도해주세요.",
        );
        return;
      }
      if (!isMembershipActive(refreshed.data)) rememberPurchase(null);
      setOutcome(null);
    } finally {
      busy.current = false;
      setChecking(false);
    }
  }

  return {
    membership,
    selectedPass,
    setSelectedPass,
    outcome,
    buying,
    checking,
    native,
    pendingPurchase,
    hasPendingPlayTest,
    canResumePlayTest,
    purchase,
    recoverUnknownPurchase,
    returnToCheckout: () => setOutcome(null),
    retryCheckout: async () => {
      await membership.refetch();
      setOutcome(null);
    },
    confirmPending: () =>
      typeof pendingPurchase === "number" && !checking && !busy.current
        ? confirmPurchase(pendingPurchase)
        : Promise.resolve(),
  };
}
