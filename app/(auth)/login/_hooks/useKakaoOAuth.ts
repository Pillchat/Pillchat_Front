import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/hooks";
import {
  buildKakaoOAuthUrl,
  clearStoredKakaoOAuth,
} from "../_utils/kakaoOAuth";
import { completeNachocodeOAuthLogin } from "../_utils/completeNachocodeOAuthLogin";
import { isNachocodeApp } from "../_utils/nachocodeNativeOAuth";
import { consumeLoginReturnTo } from "@/lib/client/loginReturn";
import { clearSignupDraft } from "@/lib/client/signupDraft";
import { clearPendingOAuthSignup } from "../_utils/oauthSignup";

export const useKakaoOAuth = (rememberMe: boolean) => {
  const router = useRouter();
  const { saveTokensAndSetupRefresh } = useAuth();
  const [isKakaoLoginLoading, setIsKakaoLoginLoading] = useState(false);
  const [kakaoLoginError, setKakaoLoginError] = useState<string | null>(null);
  const mounted = useRef(true);
  const attempt = useRef<{
    controller: AbortController;
    leavingPage: boolean;
    web: boolean;
  } | null>(null);

  useEffect(() => {
    mounted.current = true;
    const restorePage = (event: PageTransitionEvent) => {
      if (!event.persisted) return;
      const previous = attempt.current;
      attempt.current = null;
      previous?.controller.abort();
      if (previous?.web) clearStoredKakaoOAuth();
      setIsKakaoLoginLoading(false);
      setKakaoLoginError(null);
    };
    window.addEventListener("pageshow", restorePage);
    return () => {
      mounted.current = false;
      attempt.current?.controller.abort();
      attempt.current = null;
      window.removeEventListener("pageshow", restorePage);
    };
  }, []);

  const startKakaoLogin = async () => {
    if (attempt.current || !mounted.current) return;
    const current = {
      controller: new AbortController(),
      leavingPage: false,
      web: false,
    };
    attempt.current = current;
    setKakaoLoginError(null);
    setIsKakaoLoginLoading(true);
    const { signal } = current.controller;
    const isActive = () =>
      mounted.current && attempt.current === current && !signal.aborted;

    try {
      clearSignupDraft();
      clearPendingOAuthSignup();

      if (await isNachocodeApp({ signal })) {
        if (!isActive()) return;
        const result = await completeNachocodeOAuthLogin({
          provider: "kakao",
          rememberMe,
          saveTokensAndSetupRefresh,
          signal,
        }).catch((error: unknown) => {
          // Start a new web authorization when native token validation is unavailable.
          if (
            typeof error === "object" &&
            error !== null &&
            "code" in error &&
            error.code === "OAUTH_PROVIDER_UNAVAILABLE"
          ) {
            return null;
          }
          throw error;
        });
        if (!isActive()) return;
        if (result) {
          router.replace(
            result === "onboarding"
              ? "/onboarding/oauth"
              : consumeLoginReturnTo(),
          );
          current.leavingPage = true;
          return;
        }
      }

      if (!isActive()) return;
      const url = buildKakaoOAuthUrl({ rememberMe });
      current.web = true;
      window.location.href = url;
      current.leavingPage = true;
    } catch (error: any) {
      if (isActive()) {
        setKakaoLoginError(
          error?.message || "카카오 로그인 준비 중 오류가 발생했습니다.",
        );
      }
    } finally {
      if (attempt.current === current && !current.leavingPage) {
        attempt.current = null;
        if (mounted.current) setIsKakaoLoginLoading(false);
      }
    }
  };

  return {
    startKakaoLogin,
    isKakaoLoginLoading,
    kakaoLoginError,
  };
};
