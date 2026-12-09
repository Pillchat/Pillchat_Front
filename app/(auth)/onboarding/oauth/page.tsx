"use client";

import { LoadingIndicator } from "@/components/atoms/LoadingIndicator";

import { IconInput, SolidButton } from "@/components/atoms";
import { StepHeader } from "@/components/molecules";
import type { SignupGrade, SignupSource } from "@/constants/signup";
import { useAuth } from "@/hooks";
import { clearSignupDraft } from "@/lib/client/signupDraft";
import { requestOAuthJson } from "@/lib/client/oauthRequest";
import {
  consumeLoginReturnTo,
  loginReturnHref,
} from "@/lib/client/loginReturn";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { SignupInfoFlow } from "../../signup/_components/SignupInfoFlow";
import { SignupConsentForm } from "@/components/legal/SignupConsentForm";
import { emptySignupConsents, validSignupConsents } from "@/lib/legal/consents";
import {
  clearPendingOAuthSignup,
  getPendingOAuthSignup,
  type PendingOAuthSignup,
} from "../../login/_utils/oauthSignup";

type OAuthSignupStep = "info" | "consents";

const NICKNAME_MAX_LENGTH = 50;
const isValidNickname = (nickname: string) =>
  /^[가-힣A-Za-z0-9]{2,}$/.test(nickname.trim());

const OAuthOnboardingPage = () => {
  const router = useRouter();
  const { saveTokensAndSetupRefresh } = useAuth();
  const [pendingSignup, setPendingSignup] = useState<PendingOAuthSignup | null>(
    null,
  );
  const [step, setStep] = useState<OAuthSignupStep>("info");
  const [realName, setRealName] = useState("");
  const [nickname, setNickname] = useState("");
  const [university, setUniversity] = useState("");
  const [grade, setGrade] = useState<SignupGrade | "">("");
  const [signupSource, setSignupSource] = useState<SignupSource | "">("");
  const [consents, setConsents] = useState(emptySignupConsents);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [requiresNewLogin, setRequiresNewLogin] = useState(false);
  const activeRef = useRef(true);
  const submissionRef = useRef<AbortController | null>(null);

  useEffect(() => {
    activeRef.current = true;
    const session = getPendingOAuthSignup();

    if (!session) {
      router.replace(loginReturnHref());
    } else {
      const draft = session.signupDraft;

      setPendingSignup(session);
      if (session.provider === "kakao" || session.provider === "apple")
        setStep("consents");
      setRealName(draft?.realName ?? session.name ?? "");
      setNickname(draft?.nickname ?? "");
      setUniversity(draft?.university ?? "");
      setGrade(draft?.grade ?? "");
      setSignupSource(draft?.signupSource ?? "");
      if (draft?.consents) setConsents(draft.consents);
    }

    return () => {
      activeRef.current = false;
      submissionRef.current?.abort();
      submissionRef.current = null;
    };
  }, [router]);

  const isInfoValid = Boolean(
    realName.trim() && isValidNickname(nickname) && grade && signupSource,
  );
  const isReturningFromSignup = Boolean(pendingSignup?.signupDraft);
  const simpleSignup =
    pendingSignup?.provider === "kakao" || pendingSignup?.provider === "apple";
  const isSimpleNicknameValid =
    isValidNickname(nickname) && nickname.trim().length <= NICKNAME_MAX_LENGTH;
  const isSubmitValid = Boolean(
    !requiresNewLogin &&
      validSignupConsents(consents) &&
      (simpleSignup ? isSimpleNicknameValid : isInfoValid),
  );

  const stopSubmission = () => {
    submissionRef.current?.abort();
    submissionRef.current = null;
    setIsSubmitting(false);
  };

  const restartLogin = () => {
    stopSubmission();
    clearPendingOAuthSignup();
    clearSignupDraft();
    router.replace(loginReturnHref());
  };

  const goBack = () => {
    if (requiresNewLogin) {
      restartLogin();
      return;
    }
    stopSubmission();
    setError(null);

    if (step === "consents" && !simpleSignup) {
      setStep("info");
      return;
    }

    clearPendingOAuthSignup();

    if (isReturningFromSignup) {
      router.replace("/signup");
      return;
    }

    clearSignupDraft();
    router.replace(loginReturnHref());
  };

  const handleCompleteSignup = async () => {
    if (!pendingSignup || !isSubmitValid || submissionRef.current) return;

    const controller = new AbortController();
    submissionRef.current = controller;
    setIsSubmitting(true);
    setError(null);

    try {
      const result = await requestOAuthJson(
        "/api/auth/oauth/complete-signup",
        {
          oauthSignupToken: pendingSignup.oauthSignupToken,
          provider: pendingSignup.provider,
          email: pendingSignup.email,
          documentType: "student",
          nickname: nickname.trim(),
          ...(simpleSignup
            ? { simpleSignup: true }
            : {
                realName: realName.trim(),
                university: university.trim(),
                grade,
                signupSource,
              }),
          agreeToTerms: consents.terms,
          agreeToPrivacy: consents.privacy,
          consents,
        },
        { signal: controller.signal },
      );
      if (!activeRef.current || controller.signal.aborted) return;

      const accessToken =
        result.data?.access_token ??
        result.data?.accessToken ??
        result.data?.access;
      const refreshToken =
        result.data?.refresh_token ??
        result.data?.refreshToken ??
        result.data?.refresh;

      if (!accessToken || !refreshToken) {
        throw new Error("OAuth 회원가입 응답에 토큰 데이터가 없습니다.");
      }

      saveTokensAndSetupRefresh(
        accessToken,
        refreshToken,
        pendingSignup.rememberMe,
      );
      clearPendingOAuthSignup();
      clearSignupDraft();
      router.replace(consumeLoginReturnTo());
    } catch (caughtError: unknown) {
      if (!activeRef.current || controller.signal.aborted) return;
      if (
        caughtError &&
        typeof caughtError === "object" &&
        "code" in caughtError &&
        caughtError.code === "EXPIRED_OAUTH_SIGNUP_TOKEN"
      ) {
        clearPendingOAuthSignup();
        setRequiresNewLogin(true);
        setError(
          "가입 인증이 만료되었습니다. 다시 로그인해서 가입을 이어가 주세요.",
        );
        return;
      }
      setError(
        caughtError instanceof Error
          ? caughtError.message
          : "OAuth 회원가입에 실패했습니다.",
      );
    } finally {
      if (submissionRef.current === controller) {
        submissionRef.current = null;
        if (activeRef.current) setIsSubmitting(false);
      }
    }
  };

  const handleInfoNext = () => {
    if (!isInfoValid) return;

    setStep("consents");
  };

  if (!pendingSignup) {
    return (
      <div className="flex min-h-dvh items-center justify-center">
        <LoadingIndicator
          label="불러오는 중..."
          className="text-sm text-muted-foreground"
        />
      </div>
    );
  }

  return (
    <div className="flex min-h-dvh flex-col items-center">
      {step === "info" && (
        <SignupInfoFlow
          realName={realName}
          nickname={nickname}
          grade={grade}
          university={university}
          signupSource={signupSource}
          onRealNameChange={setRealName}
          onNicknameChange={setNickname}
          onGradeChange={setGrade}
          onUniversityChange={setUniversity}
          onSignupSourceChange={setSignupSource}
          onExit={goBack}
          onComplete={handleInfoNext}
          completeLabel="다음"
          isCompleting={isSubmitting}
          error={error}
        />
      )}

      {step === "consents" && (
        <div className="w-full">
          <StepHeader content="회원가입 동의" onIconClick={goBack} />
          <div className="space-y-6 px-6 py-6">
            {simpleSignup && (
              <div className="space-y-2">
                <h1 className="text-xl font-semibold">
                  {pendingSignup?.provider === "apple" ? "Apple" : "카카오"}로
                  간편하게 시작하세요
                </h1>
                <p className="text-sm leading-6 text-muted-foreground">
                  필챗에서 사용할 닉네임을 입력하고 필수 약관에 동의해 주세요.
                </p>
              </div>
            )}
            {simpleSignup && (
              <div className="space-y-1">
                <label
                  htmlFor="oauth-signup-nickname"
                  className="text-title-small"
                >
                  닉네임
                </label>
                <IconInput
                  id="oauth-signup-nickname"
                  name="nickname"
                  autoComplete="nickname"
                  value={nickname}
                  onChange={(event) => {
                    setNickname(event.target.value);
                    setError(null);
                  }}
                  placeholder="필챗러"
                  maxLength={NICKNAME_MAX_LENGTH}
                  required
                  disabled={isSubmitting || requiresNewLogin}
                  aria-describedby="oauth-signup-nickname-help"
                  aria-invalid={nickname.length > 0 && !isSimpleNicknameValid}
                />
                <p
                  id="oauth-signup-nickname-help"
                  className="text-sm text-muted-foreground"
                >
                  한글, 영문, 숫자만 사용해 2~{NICKNAME_MAX_LENGTH}자로 입력해
                  주세요.
                </p>
              </div>
            )}
            <SignupConsentForm
              value={consents}
              onChange={setConsents}
              disabled={isSubmitting}
            />
            {error && (
              <p role="alert" className="text-sm text-destructive">
                {error}
              </p>
            )}
            <SolidButton
              content={isSubmitting ? "가입 중..." : "동의하고 가입하기"}
              loading={isSubmitting}
              disabled={!isSubmitValid || isSubmitting}
              onClick={() => void handleCompleteSignup()}
            />
            {error && (
              <SolidButton
                content="로그인 다시 시작하기"
                variant="outline"
                onClick={restartLogin}
              />
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default OAuthOnboardingPage;
