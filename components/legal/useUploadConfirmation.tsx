"use client";
import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useAuthIdentity } from "@/hooks/useAuthIdentity";
import { getCurrentUserId } from "@/lib/client/auth";
import {
  readPolicyPreferences,
  savePolicyPreferences,
} from "@/lib/client/policyPreferences";
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";

export function useUploadConfirmation() {
  const userId = useAuthIdentity();
  const client = useQueryClient();
  const accepted = useRef<string | null>(null);
  const pending = useRef<((accepted: boolean) => void) | null>(null);
  const [open, setOpen] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const [hideNotice, setHideNotice] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    setOpen(false);
    setConfirmed(false);
    accepted.current = null;
    return () => {
      pending.current?.(false);
      pending.current = null;
    };
  }, [userId]);
  async function check() {
    if (!userId || pending.current) return false;
    const prefs = await client.fetchQuery({
      queryKey: ["policy-preferences", userId],
      queryFn: readPolicyPreferences,
      staleTime: 60_000,
    });
    if (getCurrentUserId() !== userId || String(prefs.userId) !== userId)
      return false;
    if (prefs.uploadHideNotice || accepted.current === userId) return true;
    setConfirmed(false);
    setHideNotice(false);
    setError("");
    setOpen(true);
    return new Promise<boolean>((resolve) => {
      pending.current = resolve;
    });
  }
  function close(value: boolean) {
    setOpen(false);
    pending.current?.(value);
    pending.current = null;
  }
  async function save() {
    if (!userId || !confirmed || saving || getCurrentUserId() !== userId)
      return;
    setSaving(true);
    setError("");
    try {
      const prefs = await savePolicyPreferences({
        action: "UPLOAD_ACK",
        confirmed: true,
        hideNotice,
      });
      if (getCurrentUserId() !== userId || String(prefs.userId) !== userId) {
        close(false);
        return;
      }
      client.setQueryData(["policy-preferences", userId], prefs);
      accepted.current = userId;
      close(true);
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "확인 내용을 저장하지 못했어요.",
      );
    } finally {
      setSaving(false);
    }
  }
  const dialog = (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next && !saving) close(false);
      }}
    >
      <DialogContent>
        <DialogTitle>학습자료 업로드 전 확인</DialogTitle>
        <DialogDescription>
          자료를 업로드하고 분석하는 데 필요한 사항입니다.
        </DialogDescription>
        <ul className="list-disc space-y-3 pl-5 text-sm leading-6">
          <li>자료를 업로드하고 분석에 사용할 적법한 권한이 있습니다.</li>
          <li>
            실제 환자 등 제3자의 개인정보가 포함되지 않았음을 확인했습니다.
          </li>
        </ul>
        <label className="flex min-h-11 items-center gap-3 text-sm">
          <input
            type="checkbox"
            checked={confirmed}
            onChange={(e) => setConfirmed(e.target.checked)}
            className="size-5 accent-primary"
          />
          확인했습니다.
        </label>
        <label className="flex min-h-11 items-center gap-3 text-sm">
          <input
            type="checkbox"
            checked={hideNotice}
            onChange={(e) => setHideNotice(e.target.checked)}
            className="size-5 accent-primary"
          />
          더 이상 보지 않기
        </label>
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
        <button
          type="button"
          disabled={!confirmed || saving}
          onClick={() => void save()}
          className="min-h-12 rounded-xl bg-primary px-4 text-primary-foreground disabled:opacity-40"
        >
          {saving ? "저장 중…" : "계속하기"}
        </button>
      </DialogContent>
    </Dialog>
  );
  return { check, dialog };
}
