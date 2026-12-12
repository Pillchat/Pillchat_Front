"use client";

import { PUBLIC_ASSETS } from "@/constants/assets";
import { SignupConsentForm } from "@/components/legal/SignupConsentForm";
import { emptySignupConsents, validSignupConsents } from "@/lib/legal/consents";

import { FC, useEffect, useState } from "react";
import { useRouter } from "@/lib/navigation";
import { Step, useStep, useVerify, useCheckVerify } from "./_hooks";
import { useManualSubmit } from "./_hooks/useManualSubmit";

import { SolidButton } from "@/components/atoms";
import { Button } from "@/components/ui/button";
import { StepHeader, IconInputField } from "@/components/molecules";
import type { SignupGrade, SignupSource } from "@/constants/signup";
import {
  clearSignupDraft,
  getSignupDraft,
  saveSignupDraft,
} from "@/lib/client/signupDraft";
import { FcGoogle } from "react-icons/fc";
import { RiKakaoTalkFill } from "react-icons/ri";
import Image from "next/image";
import { useGoogleOAuth, useKakaoOAuth } from "../login/_hooks";
import { useAppleOAuth } from "../login/_hooks/useAppleOAuth";
import { AppleSignInButton } from "../login/_utils/AppleSignInButton";
import { VerifyInputField } from "./_components/VerifyInputField";
import { SignupInfoFlow } from "./_components/SignupInfoFlow";

export type SignupFormData = {
  email: string;
  emailVerificationToken?: string;
  password: string;
  nickname: string;
  agreeToTerms: boolean;
  code?: string;
};

const SignupPage: FC = () => {
  const { step, setStep, nextStep, prevStep } = useStep();
  const { onVerify, isLoading: isVerifyLoading, isVerified } = useVerify();
  const { onCheckVerify, isLoading: isCheckingCode } = useCheckVerify();

  // 수동 회원가입 훅 사용
  const {
    onSubmit,
    isLoading: isSubmitLoading,
    error: submitError,
  } = useManualSubmit();

  const [consents, setConsents] = useState(emptySignupConsents);
  const [showPassword, setShowPassword] = useState(false);
  const [showPasswordRe, setShowPasswordRe] = useState(false);
  const router = useRouter();

  // 공통
  const [realName, setRealName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [passwordRe, setPasswordRe] = useState("");
  const [nickname, setNickname] = useState("");
  const [code, setCode] = useState("");
  const [emailVerificationToken, setEmailVerificationToken] = useState("");

  // 학생용
  const [university, setUniversity] = useState("");
  const [grade, setGrade] = useState<SignupGrade | "">("");
  const [signupSource, setSignupSource] = useState<SignupSource | "">("");

  const {
    startGoogleLogin,
    cancelGoogleLogin,
    isGoogleLoginLoading,
    googleLoginError,
  } = useGoogleOAuth(true);
  const { startKakaoLogin, isKakaoLoginLoading, kakaoLoginError } =
    useKakaoOAuth(true);
  const apple = useAppleOAuth(true);
  const oauthError = googleLoginError || kakaoLoginError || apple.error;
  const socialLoginLoading =
    isGoogleLoginLoading || isKakaoLoginLoading || apple.loading;

  const leaveSignup = () => {
    clearSignupDraft();
    router.push("/login");
  };

  useEffect(() => {
    const draft = getSignupDraft();
    if (!draft) return;

    setRealName(draft.realName);
    setNickname(draft.nickname);
    setGrade(draft.grade);
    setUniversity(draft.university);
    setSignupSource(draft.signupSource);
    if (draft.consents) setConsents(draft.consents);
    setStep(Step.AuthMethod);
  }, [setStep]);

  const isValidEmail = (email: string) => {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
  };

  const handleVerify = async () => {
    if (!email) return;
    setEmailVerificationToken("");
    await onVerify(email);
  };

  const handleCheckVerify = async () => {
    if (!email || !code) return;
    const result = await onCheckVerify(email, code);

    if (result.success && result.verificationToken) {
      setEmailVerificationToken(result.verificationToken);
      nextStep();
    } else if (result.status === 400) {
      alert("인증코드가 잘못되었습니다.");
      setCode("");
    } else {
      alert(result.message || "인증에 실패했습니다.");
    }
  };

  const handleResendCode = async () => {
    if (!email) return;
    setEmailVerificationToken("");
    await onVerify(email);
  };

  const isValidNickname = (nickname: string) =>
    /^[가-힣A-Za-z0-9]{2,}$/.test(nickname.trim());

  const isManualInfoValid = Boolean(
    realName.trim() && isValidNickname(nickname) && grade && signupSource,
  );

  const persistSignupDraft = () => {
    if (!grade || !signupSource || !isManualInfoValid) return false;

    saveSignupDraft({
      realName: realName.trim(),
      nickname: nickname.trim(),
      grade,
      university: university.trim(),
      signupSource,
      agreeToTerms: consents.terms,
      agreeToPrivacy: consents.privacy,
      consents,
    });
    return true;
  };

  const startGoogleSignup = () => {
    if (!persistSignupDraft()) clearSignupDraft();
    startGoogleLogin();
  };

  const startKakaoSignup = () => {
    clearSignupDraft();
    startKakaoLogin();
  };

  const isSignupReady = Boolean(
    isManualInfoValid &&
      isValidEmail(email) &&
      emailVerificationToken &&
      password.length >= 8 &&
      passwordRe === password &&
      validSignupConsents(consents),
  );

  const handleSubmit = async () => {
    if (!isSignupReady || !grade || !signupSource) {
      alert("모든 필수 정보를 입력해주세요.");
      return;
    }

    if (!isValidNickname(nickname)) {
      alert("닉네임은 한글, 영문, 숫자만 사용해 2자 이상 입력해주세요.");
      return;
    }

    const status = await onSubmit({
      emailVerificationToken,
      email,
      password,
      nickname: nickname.trim(),
      agreeToTerms: true,
      consents,
      realName: realName.trim(),
      documentType: "student",
      university: university.trim(),
      grade,
      signupSource,
    });
    if (status === 412) {
      setEmailVerificationToken("");
      setStep(Step.Email);
    }
  };

  return (
    <div className="flex min-h-dvh flex-col items-center">
      {submitError && (
        <p role="alert" className="p-4 text-sm text-destructive">
          {submitError}
        </p>
      )}
      {/* OCR 관련 단계(Guide, Ocr)는 수동 가입에서 사용하지 않으므로 제거 
         Step.DepartMent 단계를 "정보 수동 입력" 단계로 재사용합니다.
      */}

      {step === Step.DepartMent && (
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
          onExit={() => setStep(Step.AuthMethod)}
          onComplete={() => setStep(Step.Email)}
        />
      )}

      {step === Step.AuthMethod && (
        <>
          <StepHeader content="회원가입" onIconClick={leaveSignup} />

          <div className="mt-[3rem] flex w-[90%] flex-col gap-[20px]">
            <div className="flex flex-col gap-2">
              <p className="text-xl font-semibold">가입 방법을 선택해주세요.</p>
              <p className="text-sm text-muted-foreground">
                선택한 방법으로 계정이 만들어집니다.
              </p>
            </div>

            {oauthError && (
              <p className="text-center text-sm text-destructive">
                {oauthError}
              </p>
            )}

            <div className="mt-[1rem] flex flex-col gap-[15px]">
              {apple.available && (
                <AppleSignInButton
                  disabled={socialLoginLoading}
                  onClick={() => {
                    clearSignupDraft();
                    void apple.start();
                  }}
                />
              )}
              <Button
                type="button"
                variant="outline"
                className="h-[3.625rem] w-full rounded-xl border-border bg-white text-label-large text-foreground shadow-none active:bg-secondary"
                disabled={socialLoginLoading}
                onClick={startGoogleSignup}
                aria-busy={isGoogleLoginLoading}
              >
                <FcGoogle className="!size-5" />
                {isGoogleLoginLoading ? "Google 인증 중…" : "Google로 가입하기"}
              </Button>
              {isGoogleLoginLoading && (
                <button
                  type="button"
                  className="min-h-11 text-sm text-muted-foreground underline"
                  onClick={cancelGoogleLogin}
                >
                  Google 인증 취소
                </button>
              )}

              <Button
                type="button"
                variant="outline"
                className="h-[3.625rem] w-full rounded-xl border-[#FEE500] bg-[#FEE500] text-label-large text-[#191919] shadow-none active:bg-[#F7DC00]"
                disabled={socialLoginLoading}
                onClick={startKakaoSignup}
              >
                <RiKakaoTalkFill className="!size-5 text-[#191919]" />
                카카오로 가입하기
              </Button>

              <div className="flex items-center gap-3 py-1">
                <div className="h-px flex-1 bg-muted" />
                <span className="text-xs font-medium text-muted-foreground">
                  또는
                </span>
                <div className="h-px flex-1 bg-muted" />
              </div>

              <SolidButton
                content="이메일로 가입하기"
                disabled={socialLoginLoading}
                onClick={() => {
                  clearSignupDraft();
                  setStep(isManualInfoValid ? Step.Email : Step.DepartMent);
                }}
              />
            </div>
          </div>
        </>
      )}

      {/* 이메일 인증 (Email) */}
      {step === Step.Email && (
        <>
          <StepHeader
            content="회원가입"
            onIconClick={() => setStep(Step.DepartMent)}
          />

          <div className="mt-[2rem] flex w-[90%] flex-col gap-[20px]">
            <p className="text-xl font-semibold">이메일을 입력해주세요.</p>

            <IconInputField
              content="이메일"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                setEmailVerificationToken("");
              }}
              type="email"
              placeholder="이메일을 적어주세요"
              autoFocus={true}
            />

            {!isVerified ? (
              <>
                <VerifyInputField
                  content="이메일 인증"
                  placeholder="인증번호를 적어주세요"
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  api={handleVerify}
                />
                <SolidButton
                  content="인증번호 받기"
                  variant={email ? "brand" : "disabled"}
                  disabled={isVerifyLoading}
                  onClick={() => handleVerify()}
                />
              </>
            ) : (
              <>
                <VerifyInputField
                  content="인증번호"
                  placeholder="인증번호를 적어주세요"
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  api={handleResendCode}
                />
                <SolidButton
                  content="인증하기"
                  variant={isValidEmail(email) ? "brand" : "disabled"}
                  disabled={
                    !isValidEmail(email) || isVerifyLoading || isCheckingCode
                  }
                  onClick={() => {
                    handleCheckVerify();
                  }}
                />
              </>
            )}
          </div>
        </>
      )}

      {/* 비밀번호 입력 (Password) */}
      {step === Step.Password && (
        <>
          <StepHeader content="회원가입" onIconClick={prevStep} />

          <div className="mt-[2rem] flex w-[90%] flex-col gap-[20px]">
            <p className="text-xl font-semibold">비밀번호를 입력해주세요.</p>

            <div className="flex flex-col gap-[5px]">
              <IconInputField
                content="비밀번호"
                iconAsButton={true}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                onIconClick={() => setShowPassword(!showPassword)}
                iconPosition="right"
                iconSrc={
                  showPassword
                    ? PUBLIC_ASSETS.icons.eyeOff
                    : PUBLIC_ASSETS.icons.eye
                }
                iconSize={20}
                placeholder="비밀번호를 적어주세요"
                autoFocus={true}
                type={showPassword ? "text" : "password"}
                inputClassName="password-with-toggle"
                minLength={8}
                // maxLength={8} // 8자 제한이 너무 짧을 수 있어 주석 처리 혹은 검토 필요
              />

              <p className="font-regular text-sm text-border">
                영어, 숫자, 특수문자를 조합한 최소 8자리
              </p>
            </div>

            {password.length >= 8 && (
              <div className="flex flex-col gap-[5px]">
                <IconInputField
                  content="비밀번호 확인"
                  iconAsButton={true}
                  value={passwordRe}
                  onChange={(e) => setPasswordRe(e.target.value)}
                  onIconClick={() => setShowPasswordRe(!showPasswordRe)}
                  iconPosition="right"
                  iconSrc={
                    showPasswordRe
                      ? PUBLIC_ASSETS.icons.eyeOff
                      : PUBLIC_ASSETS.icons.eye
                  }
                  iconSize={20}
                  placeholder="비밀번호를 적어주세요"
                  type={showPasswordRe ? "text" : "password"}
                  inputClassName="password-with-toggle"
                  minLength={8}
                />

                <p className="font-regular text-sm text-border">
                  비밀번호를 한 번 더 입력해주세요.
                </p>
              </div>
            )}

            <div className="mt-6 space-y-6 pb-8">
              <SignupConsentForm
                value={consents}
                onChange={setConsents}
                disabled={isSubmitLoading}
              />
              <SolidButton
                loading={isSubmitLoading}
                content={isSubmitLoading ? "가입 중..." : "동의하고 가입하기"}
                variant={isSignupReady ? "brand" : "disabled"}
                disabled={!isSignupReady || isSubmitLoading}
                onClick={async () => {
                  await handleSubmit();
                }}
              />
            </div>
          </div>
        </>
      )}
    </div>
  );
};

export default SignupPage;
