"use client";
import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuthIdentity } from "@/hooks/useAuthIdentity";
import { getCurrentUserId } from "@/lib/client/auth";
import {
  readPolicyPreferences,
  savePolicyPreferences,
  type PolicyPreferences,
} from "@/lib/client/policyPreferences";

export function MarketingPreferences() {
  const userId = useAuthIdentity();
  const client = useQueryClient();
  const query = useQuery({
    queryKey: ["policy-preferences", userId],
    queryFn: readPolicyPreferences,
    enabled: !!userId,
    retry: false,
  });
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const rows = [
    ["marketingPersonalInfo", "광고성 정보 제공을 위한 개인정보 이용"],
    ["marketingPush", "광고성 정보 수신 — 앱 푸시"],
    ["marketingEmail", "광고성 정보 수신 — 이메일"],
  ] as const;
  async function change(key: (typeof rows)[number][0], value: boolean) {
    if (!userId || !query.data || busy) return;
    const next = { ...query.data, [key]: value };
    if (key === "marketingPersonalInfo" && !value) {
      next.marketingPush = false;
      next.marketingEmail = false;
    }
    setBusy(true);
    setMessage("");
    try {
      const saved = await savePolicyPreferences({
        action: "MARKETING",
        marketingPersonalInfo: next.marketingPersonalInfo,
        marketingPush: next.marketingPush,
        marketingEmail: next.marketingEmail,
      });
      if (getCurrentUserId() !== userId || String(saved.userId) !== userId)
        return;
      client.setQueryData(["policy-preferences", userId], saved);
      setMessage("광고성 정보 수신 설정이 변경되었습니다.");
    } catch (e) {
      setMessage(
        e instanceof Error
          ? e.message
          : "저장하지 못했어요. 다시 시도해 주세요.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <section aria-label="광고성 정보 수신 동의" className="space-y-4">
      <h2 className="text-base font-semibold">광고성 정보 수신 동의</h2>
      {query.isError ? (
        <p role="alert" className="text-sm">
          동의 내역을 불러오지 못했어요.{" "}
          <button
            type="button"
            className="min-h-11 text-primary underline"
            onClick={() => void query.refetch()}
          >
            다시 시도
          </button>
        </p>
      ) : (
        rows.map(([key, title]) => (
          <label
            key={key}
            className="flex min-h-12 items-center justify-between gap-4 text-sm leading-6"
          >
            <span>{title}</span>
            <input
              type="checkbox"
              className="size-5 shrink-0 accent-primary"
              checked={query.data?.[key] ?? false}
              disabled={
                !query.data ||
                busy ||
                (key !== "marketingPersonalInfo" &&
                  !query.data.marketingPersonalInfo)
              }
              onChange={(e) => void change(key, e.target.checked)}
            />
          </label>
        ))
      )}
      <p className="text-xs leading-5 text-muted-foreground">
        동의는 언제든 철회할 수 있습니다. 광고성 정보는 수신에 동의한 매체로만
        발송됩니다.
      </p>
      {message && (
        <p role="status" className="text-sm">
          {message}
        </p>
      )}
    </section>
  );
}
