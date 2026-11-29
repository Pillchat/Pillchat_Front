"use client";

import { LoadingIndicator } from "@/components/atoms/LoadingIndicator";

import { PUBLIC_ASSETS } from "@/constants/assets";
import { SolidButton } from "@/components/atoms";
import { StepHeader } from "@/components/molecules";
import type { SignupGrade, SignupSource } from "@/constants/signup";
import { useAuth } from "@/hooks";
import { clearSignupDraft } from "@/lib/client/signupDraft";
import {
  consumeLoginReturnTo,
  loginReturnHref,
} from "@/lib/client/loginReturn";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { SignupInfoFlow } from "../../signup/_components/SignupInfoFlow";
import { SignupConsentForm } from "@/components/legal/SignupConsentForm";
import { emptySignupConsents, validSignupConsents } from "@/lib/legal/consents";
import {
  clearPendingOAuthSignup,
  getPendingOAuthSignup,
  type PendingOAuthSignup,
} from "../../login/_utils/oauthSignup";

type OAuthSignupStep = "info" | "consents";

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

  useEffect(() => {
    const session = getPendingOAuthSignup();

    if (!session) {
      router.replace(loginReturnHref());
      return;
    }

    const draft = session.signupDraft;

    setPendingSignup(session);
    setRealName(draft?.realName ?? session.name ?? "");
    setNickname(draft?.nickname ?? "");
    setUniversity(draft?.university ?? "");
    setGrade(draft?.grade ?? "");
    setSignupSource(draft?.signupSource ?? "");
    if (draft?.consents) setConsents(draft.consents);
  }, [router]);

  const isInfoValid = Boolean(
    realName.trim() && isValidNickname(nickname) && grade && signupSource,
  );
  const isReturningFromSignup = Boolean(pendingSignup?.signupDraft);
  const isSubmitValid = Boolean(
    isInfoValid && validSignupConsents(consents) && grade && signupSource,
  );

  const goBack = () => {
    setError(null);

    if (step === "consents") {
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
    if (!pendingSignup || !grade || !signupSource || !isSubmitValid) return;

    setIsSubmitting(true);
    setError(null);

    try {
      const response = await fetch("/api/auth/oauth/complete-signup", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          oauthSignupToken: pendingSignup.oauthSignupToken,
          provider: pendingSignup.provider,
          email: pendingSignup.email,
          documentType: "student",
          nickname: nickname.trim(),
          realName: realName.trim(),
          agreeToTerms: consents.terms,
          agreeToPrivacy: consents.privacy,
          consents,
          university: university.trim(),
          grade,
          signupSource,
        }),
      });

      const result = await response.json().catch(() => null);

      if (!response.ok || !result?.success) {
        throw new Error(result?.message || "OAuth 회원가입에 실패했습니다.");
      }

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
      setError(
        caughtError instanceof Error
          ? caughtError.message
          : "OAuth 회원가입에 실패했습니다.",
      );
    } finally {
      setIsSubmitting(false);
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
          </div>
        </div>
      )}
    </div>
  );
};

export default OAuthOnboardingPage;
