"use client";

import { PillLoader } from "@/components/atoms/PillLoader";

import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { clearSignupDraft, getSignupDraft } from "@/lib/client/signupDraft";
import {
  consumeLoginReturnTo,
  loginReturnHref,
} from "@/lib/client/loginReturn";
import {
  clearStoredKakaoOAuth,
  consumeKakaoOAuthRequest,
} from "../../../_utils/kakaoOAuth";
import {
  clearPendingOAuthSignup,
  getOAuthEmail,
  getOAuthName,
  getOAuthRequiresOnboarding,
  getOAuthSignupToken,
  savePendingOAuthSignup,
} from "../../../_utils/oauthSignup";

import { requestOAuthJson } from "@/lib/client/oauthRequest";

type CallbackStatus = "loading" | "error";

const getOAuthErrorMessage = (error: string | null) => {
  if (error === "access_denied") {
    return "카카오 로그인이 취소되었습니다.";
  }

  return "카카오 로그인에 실패했습니다.";
};

export const KakaoOAuthCallback = () => {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { saveTokensAndSetupRefresh } = useAuth();
  const operationRef = useRef<{
    key: string;
    promise: Promise<{ result: any; rememberMe: boolean }>;
    applied: boolean;
  } | null>(null);
  const [status, setStatus] = useState<CallbackStatus>("loading");
  const [message, setMessage] = useState("카카오 로그인 처리 중입니다.");

  useEffect(() => {
    let active = true;
    const key = searchParams.toString();
    if (!operationRef.current || operationRef.current.key !== key) {
      setStatus("loading");
      setMessage("카카오 로그인 처리 중입니다.");
      const exchange = async () => {
        const returnedState = searchParams.get("state");
        const oauthError = searchParams.get("error");
        if (oauthError) {
          // An older cancelled attempt must not erase a newer request's state.
          if (returnedState) clearStoredKakaoOAuth(returnedState);
          throw new Error(getOAuthErrorMessage(oauthError));
        }
        const code = searchParams.get("code");
        if (!code)
          throw new Error("카카오 인증 코드가 없습니다. 다시 로그인해주세요.");
        const { redirectUri, rememberMe } =
          consumeKakaoOAuthRequest(returnedState);
        const result = await requestOAuthJson("/api/auth/oauth/kakao", {
          code,
          redirectUri,
        });
        return { result, rememberMe };
      };
      operationRef.current = { key, promise: exchange(), applied: false };
    }
    const operation = operationRef.current;
    // Reuse the exchange across React effect replays; detached pages never save tokens.
    operation.promise
      .then(({ result, rememberMe }) => {
        if (!active || operation.applied || operationRef.current !== operation)
          return;
        if (getOAuthRequiresOnboarding(result.data)) {
          const oauthSignupToken = getOAuthSignupToken(result.data);
          if (!oauthSignupToken)
            throw new Error(
              "카카오 가입 정보를 확인할 수 없습니다. 다시 로그인해주세요.",
            );
          savePendingOAuthSignup({
            provider: "kakao",
            oauthSignupToken,
            rememberMe,
            email: getOAuthEmail(result.data),
            name: getOAuthName(result.data),
            signupDraft: getSignupDraft() ?? undefined,
          });
          operation.applied = true;
          router.replace("/onboarding/oauth");
          return;
        }
        const accessToken =
          result.data?.access_token ??
          result.data?.accessToken ??
          result.data?.access;
        const refreshToken =
          result.data?.refresh_token ??
          result.data?.refreshToken ??
          result.data?.refresh;
        if (
          typeof accessToken !== "string" ||
          !accessToken ||
          typeof refreshToken !== "string" ||
          !refreshToken
        ) {
          throw new Error(
            "카카오 로그인 정보를 확인할 수 없습니다. 다시 로그인해주세요.",
          );
        }
        saveTokensAndSetupRefresh(accessToken, refreshToken, rememberMe);
        clearSignupDraft();
        clearPendingOAuthSignup();
        operation.applied = true;
        router.replace(consumeLoginReturnTo());
      })
      .catch((error: unknown) => {
        if (!active || operation.applied || operationRef.current !== operation)
          return;
        setStatus("error");
        setMessage(
          error instanceof Error
            ? error.message
            : "카카오 로그인에 실패했습니다. 다시 로그인해주세요.",
        );
      });
    return () => {
      active = false;
    };
  }, [router, saveTokensAndSetupRefresh, searchParams]);

  return (
    <div className="login-page">
      <div className="flex w-full max-w-sm flex-col items-center gap-6 text-center">
        {status === "loading" && <PillLoader size={64} label={message} />}
        <div className="flex flex-col gap-2">
          <h1 className="text-xl font-semibold text-foreground">
            {status === "loading" ? "로그인 중" : "로그인 실패"}
          </h1>
          <p className="text-sm font-medium text-muted-foreground">{message}</p>
        </div>

        {status === "error" && (
          <Button
            className="w-full"
            onClick={() => router.replace(loginReturnHref())}
          >
            로그인으로 돌아가기
          </Button>
        )}
      </div>
    </div>
  );
};
