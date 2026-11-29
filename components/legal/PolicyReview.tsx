"use client";
import { useState } from "react";
import { SignupConsentForm } from "./SignupConsentForm";
import { emptySignupConsents, validSignupConsents } from "@/lib/legal/consents";

export function PolicyReviewSignup() {
  const [value, setValue] = useState(emptySignupConsents);
  return (
    <div className="max-w-lg rounded-xl border p-5">
      <SignupConsentForm value={value} onChange={setValue} />
      <button
        type="button"
        disabled={!validSignupConsents(value)}
        className="mt-5 min-h-12 w-full rounded-xl bg-primary px-4 text-primary-foreground disabled:opacity-40"
      >
        동의하고 가입하기 (미리보기)
      </button>
      <p className="mt-2 text-xs text-muted-foreground">
        이 화면은 확인용이며 실제 가입이나 동의 저장을 수행하지 않습니다.
      </p>
    </div>
  );
}
