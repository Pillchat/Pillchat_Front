"use client";
import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { LegalContent } from "./LegalContent";
import documents from "@/lib/legal/documents-2026-12-06.json";
import { POLICY_VERSION } from "@/lib/legal/policy";
import type { SignupConsents } from "@/lib/legal/consents";
import {
  PRIVACY_ANNEX_READY,
  PRIVACY_ANNEX_DRAFT,
} from "@/lib/legal/privacy-annex-draft";

export function SignupConsentForm({
  value,
  onChange,
  disabled = false,
}: {
  value: SignupConsents;
  onChange: (value: SignupConsents) => void;
  disabled?: boolean;
}) {
  const [document, setDocument] = useState<"terms" | "privacy">("terms");
  const [documentOpen, setDocumentOpen] = useState(false);
  const rows = [
    ["age14", "[필수] 만 14세 이상입니다."],
    ["terms", "[필수] 필챗 서비스 이용약관에 동의합니다."],
    [
      "privacy",
      "[필수] 회원가입 및 회원 서비스 제공을 위한 개인정보 수집·이용에 동의합니다.",
    ],
    [
      "marketingPersonalInfo",
      "[선택] 광고성 정보 제공을 위한 개인정보 수집·이용에 동의합니다.",
    ],
    ["marketingPush", "[선택] 광고성 정보 수신에 동의합니다 — 앱 푸시"],
    ["marketingEmail", "[선택] 광고성 정보 수신에 동의합니다 — 이메일"],
  ] as const;
  const change = (key: (typeof rows)[number][0], checked: boolean) => {
    const next = { ...value, version: POLICY_VERSION, [key]: checked };
    if (key === "marketingPersonalInfo" && !checked) {
      next.marketingPush = false;
      next.marketingEmail = false;
    }
    onChange(next);
  };
  return (
    <section aria-label="회원가입 동의" className="space-y-3">
      <fieldset disabled={disabled} className="space-y-2">
        <legend className="mb-3 text-lg font-semibold">
          이용약관 및 개인정보 동의
        </legend>
        <label className="flex min-h-12 items-center gap-3 border-b pb-3 text-sm font-semibold">
          <input
            type="checkbox"
            className="size-5 shrink-0 accent-primary"
            checked={rows.every(([key]) => value[key])}
            onChange={(event) =>
              onChange({
                version: POLICY_VERSION,
                age14: event.target.checked,
                terms: event.target.checked,
                privacy: event.target.checked,
                marketingPersonalInfo: event.target.checked,
                marketingPush: event.target.checked,
                marketingEmail: event.target.checked,
              })
            }
          />
          전체 동의 — 선택 항목 포함
        </label>
        {rows.map(([key, label]) => (
          <div key={key} className="flex items-start gap-2">
            <label className="flex min-h-11 flex-1 items-start gap-3 py-2 text-sm leading-6">
              <input
                type="checkbox"
                className="mt-0.5 size-5 shrink-0 accent-primary"
                checked={value[key]}
                disabled={
                  (key === "marketingPush" || key === "marketingEmail") &&
                  !value.marketingPersonalInfo
                }
                onChange={(event) => change(key, event.target.checked)}
              />
              <span>{label}</span>
            </label>
            {(key === "terms" || key === "privacy") && (
              <button
                type="button"
                className="min-h-11 shrink-0 text-xs text-primary underline"
                onClick={() => {
                  setDocument(key);
                  setDocumentOpen(true);
                }}
              >
                내용 보기
              </button>
            )}
          </div>
        ))}
      </fieldset>
      <p className="text-xs leading-5 text-muted-foreground">
        선택 항목에 동의하지 않아도 회원가입과 기본 서비스 이용이 가능합니다.
        선택 동의는 마이페이지의 알림 설정에서 언제든 변경하거나 철회할 수
        있습니다.
      </p>
      <Dialog open={documentOpen} onOpenChange={setDocumentOpen}>
        <DialogContent className="max-w-2xl">
          <DialogTitle>
            {document === "terms" ? "서비스 이용약관" : "개인정보 처리방침"}
          </DialogTitle>
          <DialogDescription>
            신규 회원가입에 적용되는 개정 문서입니다.
          </DialogDescription>
          <LegalContent content={documents[document].content} />
          {document === "privacy" && PRIVACY_ANNEX_READY && (
            <details>
              <summary className="min-h-11 cursor-pointer py-3 text-sm text-primary underline">
                별첨. 개인정보 처리 현황
              </summary>
              <LegalContent content={PRIVACY_ANNEX_DRAFT} />
            </details>
          )}
          <button
            type="button"
            className="min-h-11 rounded-lg bg-primary px-4 text-primary-foreground"
            onClick={() => setDocumentOpen(false)}
          >
            확인
          </button>
        </DialogContent>
      </Dialog>
    </section>
  );
}
