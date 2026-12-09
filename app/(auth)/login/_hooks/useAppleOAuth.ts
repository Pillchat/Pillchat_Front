import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/hooks";
import { getNativeApp, NATIVE_READY } from "@/lib/client/nativeApp";
import { consumeLoginReturnTo } from "@/lib/client/loginReturn";
import { completeNachocodeOAuthLogin } from "../_utils/completeNachocodeOAuthLogin";

export function useAppleOAuth(rememberMe: boolean) {
  const router = useRouter();
  const { saveTokensAndSetupRefresh } = useAuth();
  const [available, setAvailable] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const request = useRef<AbortController>(null);

  useEffect(() => {
    if (process.env.NEXT_PUBLIC_APPLE_SIGN_IN_ENABLED !== "true") return;
    const checkAvailability = () => {
      const sdk = getNativeApp();
      if (!sdk?.device?.isIOS() || !sdk.apple?.login) return;
      const version = sdk.app?.getCurrentAppVersion?.();
      setAvailable(
        typeof version === "string" &&
          /^\d+\.\d+\.\d+$/.test(version) &&
          version.localeCompare("1.0.4", "en", { numeric: true }) >= 0,
      );
    };
    checkAvailability();
    window.addEventListener(NATIVE_READY, checkAvailability);
    return () => {
      window.removeEventListener(NATIVE_READY, checkAvailability);
      request.current?.abort();
    };
  }, []);

  async function start() {
    if (!available || request.current) return;
    const controller = new AbortController();
    request.current = controller;
    setLoading(true);
    setError("");
    try {
      const result = await completeNachocodeOAuthLogin({
        provider: "apple",
        rememberMe,
        saveTokensAndSetupRefresh,
        signal: controller.signal,
      });
      router.replace(
        result === "onboarding" ? "/onboarding/oauth" : consumeLoginReturnTo(),
      );
    } catch (error) {
      if (controller.signal.aborted) return;
      request.current = null;
      setLoading(false);
      setError(
        error instanceof Error ? error.message : "Apple 로그인에 실패했어요.",
      );
    }
  }

  return { available, loading, error, start };
}
