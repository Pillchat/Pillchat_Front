import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/hooks";
import {
  buildGoogleOAuthUrl,
  clearStoredGoogleOAuth,
} from "../_utils/googleOAuth";
import { completeNachocodeOAuthLogin } from "../_utils/completeNachocodeOAuthLogin";
import { isNachocodeApp } from "../_utils/nachocodeNativeOAuth";
import { consumeLoginReturnTo } from "@/lib/client/loginReturn";

export const useGoogleOAuth = (rememberMe: boolean) => {
  const router = useRouter();
  const { saveTokensAndSetupRefresh } = useAuth();
  const [isGoogleLoginLoading, setIsGoogleLoginLoading] = useState(false);
  const [googleLoginError, setGoogleLoginError] = useState<string | null>(null);
  const attempt = useRef<AbortController | null>(null);

  useEffect(() => {
    const restorePage = (event: PageTransitionEvent) => {
      if (!event.persisted) return;
      attempt.current?.abort();
      attempt.current = null;
      setIsGoogleLoginLoading(false);
      clearStoredGoogleOAuth();
    };
    window.addEventListener("pageshow", restorePage);
    return () => {
      attempt.current?.abort();
      attempt.current = null;
      window.removeEventListener("pageshow", restorePage);
    };
  }, []);

  const startGoogleLogin = async () => {
    if (attempt.current) return;
    const controller = new AbortController();
    attempt.current = controller;
    const { signal } = controller;
    setGoogleLoginError(null);
    setIsGoogleLoginLoading(true);

    try {
      const native = await isNachocodeApp({ signal });
      if (signal.aborted) return;
      if (native) {
        const result = await completeNachocodeOAuthLogin({
          provider: "google",
          rememberMe,
          saveTokensAndSetupRefresh,
          signal,
        });
        if (signal.aborted) return;

        router.replace(
          result === "onboarding"
            ? "/onboarding/oauth"
            : consumeLoginReturnTo(),
        );
        return;
      }

      window.location.href = buildGoogleOAuthUrl({ rememberMe });
    } catch (error) {
      if (!signal.aborted) {
        setGoogleLoginError(
          error &&
            typeof error === "object" &&
            "message" in error &&
            typeof error.message === "string" &&
            error.message
            ? error.message
            : "Google 로그인 준비 중 오류가 발생했습니다.",
        );
      }
    } finally {
      if (attempt.current === controller) {
        attempt.current = null;
        setIsGoogleLoginLoading(false);
      }
    }
  };

  const cancelGoogleLogin = () => {
    attempt.current?.abort();
    attempt.current = null;
    setIsGoogleLoginLoading(false);
  };

  return {
    startGoogleLogin,
    cancelGoogleLogin,
    isGoogleLoginLoading,
    googleLoginError,
  };
};
