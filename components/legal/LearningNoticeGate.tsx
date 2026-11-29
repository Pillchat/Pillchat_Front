"use client";
import { useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useAuthIdentity } from "@/hooks/useAuthIdentity";
import { getCurrentUserId } from "@/lib/client/auth";
import {
  readPolicyPreferences,
  savePolicyPreferences,
  isPolicyApiUnavailable,
} from "@/lib/client/policyPreferences";
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { LoadingIndicator } from "@/components/atoms/LoadingIndicator";
import { LegalContent } from "./LegalContent";
import documents from "@/lib/legal/documents-2026-12-06.json";

export function LearningNoticeGate({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const userId = useAuthIdentity();
  const active =
    /^\/(questionbank|learning|learn|flashcards)(\/|$)/.test(pathname ?? "") ||
    /^\/wrongnote\/exams/.test(pathname ?? "");
  return active && userId ? (
    <LearningNoticeBoundary key={userId} userId={userId}>
      {children}
    </LearningNoticeBoundary>
  ) : (
    children
  );
}

export function LearningNoticeBoundary({
  userId,
  children,
  onCancel,
  deferDialog = false,
}: {
  userId: string;
  children: ReactNode;
  onCancel?: () => void;
  deferDialog?: boolean;
}) {
  const client = useQueryClient();
  const query = useQuery({
    queryKey: ["policy-preferences", userId],
    queryFn: readPolicyPreferences,
    staleTime: 60_000,
    retry: false,
  });
  const [checked, setChecked] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [noticeRequested, setNoticeRequested] = useState(!deferDialog);
  if (
    query.data &&
    String(query.data.userId) === userId &&
    query.data.learningAcknowledged
  )
    return children;
  if (query.isPending)
    return <LoadingIndicator label="학습 안내 확인 중" className="py-16" />;
  // An automatically expanded home preview must not open a blocking dialog
  // before the user chooses to study. Content still requires acknowledgment.
  if (!noticeRequested) {
    return (
      <div className="py-4 text-sm text-muted-foreground">
        <p>오늘의 문제를 풀기 전에 콘텐츠 이용 안내를 확인해 주세요.</p>
        <button
          type="button"
          onClick={() => setNoticeRequested(true)}
          className="mt-2 min-h-11 font-semibold text-brand"
        >
          학습 안내 확인
        </button>
      </div>
    );
  }
  async function confirm() {
    if (!checked || saving || getCurrentUserId() !== userId) return;
    setSaving(true);
    setError("");
    try {
      const saved = await savePolicyPreferences({
        action: "LEARNING_ACK",
        confirmed: true,
      });
      if (
        getCurrentUserId() !== userId ||
        String(saved.userId) !== userId ||
        !saved.learningAcknowledged
      )
        throw new Error("확인 기록을 저장하지 못했어요.");
      client.setQueryData(["policy-preferences", userId], saved);
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "확인 기록을 저장하지 못했어요.",
      );
    } finally {
      setSaving(false);
    }
  }
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onCancel?.();
      }}
    >
      <DialogContent
        showCloseButton={false}
        onEscapeKeyDown={(e) => {
          if (!onCancel) e.preventDefault();
        }}
        onPointerDownOutside={(e) => e.preventDefault()}
        className="max-w-xl"
      >
        <DialogTitle>필챗 콘텐츠 이용 안내</DialogTitle>
        <DialogDescription>
          학습을 시작하기 전에 확인해 주세요. 계정당 한 번만 안내합니다.
        </DialogDescription>
        <LegalContent
          content={documents.learningNotice.content.replace(
            /ㅁ 확인했습니다\./,
            "",
          )}
        />
        {query.isError && !error && (
          <p role="alert" className="text-sm">
            {isPolicyApiUnavailable(query.error)
              ? "지금은 이용 안내 확인 기능을 사용할 수 없어요. 잠시 후 다시 시도해 주세요."
              : "이전 확인 기록을 불러오지 못했어요. 안내를 확인하고 학습 시작하기를 눌러 주세요."}
          </p>
        )}
        <label className="flex min-h-11 items-center gap-3 text-sm">
          <input
            type="checkbox"
            checked={checked}
            disabled={saving}
            onChange={(e) => setChecked(e.target.checked)}
            className="size-5 accent-primary"
          />
          확인했습니다.
        </label>
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
        <button
          type="button"
          disabled={!checked || saving}
          onClick={() => void confirm()}
          className="min-h-12 rounded-xl bg-primary px-4 font-semibold text-primary-foreground disabled:opacity-40"
        >
          {saving ? "저장 중…" : "학습 시작하기"}
        </button>
        {onCancel ? (
          <button
            type="button"
            onClick={onCancel}
            className="flex min-h-11 items-center justify-center text-sm text-muted-foreground underline"
          >
            홈으로
          </button>
        ) : (
          <Link
            href="/"
            className="flex min-h-11 items-center justify-center text-sm text-muted-foreground underline"
          >
            홈으로
          </Link>
        )}
      </DialogContent>
    </Dialog>
  );
}
