import { notFound } from "next/navigation";
import Link from "next/link";
import { CustomHeader } from "@/components/molecules/CustomHeader";
import { LegalContent } from "@/components/legal/LegalContent";
import { TERMS_TEXT, PRIVACY_TEXT } from "@/app/(auth)/signup/_hooks/content";
import documents from "@/lib/legal/documents-2026-12-06.json";
import { POLICY_VERSION, policyVersionFor } from "@/lib/legal/policy";
import { parsePrivacyAnnex } from "@/lib/server/privacyAnnex";

export const dynamic = "force-dynamic";

export default async function LegalPage({
  params,
  searchParams,
}: {
  params: Promise<{ document: string }>;
  searchParams: Promise<{ version?: string }>;
}) {
  const [{ document }, { version }] = await Promise.all([
    params,
    searchParams ?? Promise.resolve({}),
  ]);
  if (document !== "terms" && document !== "privacy" && document !== "refund")
    notFound();
  if (version && version !== POLICY_VERSION && version !== "2026-02-09")
    notFound();
  const selectedVersion = version ?? policyVersionFor("mypage");
  const revised = document === "refund" || selectedVersion === POLICY_VERSION;
  const title =
    document === "terms"
      ? "서비스 이용약관"
      : document === "privacy"
        ? "개인정보 처리방침"
        : "청약철회·해지·환불 규정";
  const content = revised
    ? documents[document].content
    : document === "terms"
      ? TERMS_TEXT
      : PRIVACY_TEXT;
  return (
    <div className="mx-auto min-h-dvh w-full max-w-app bg-white">
      <CustomHeader title={title} />
      <main className="px-6 py-6">
        <h1 className="mb-6 text-xl font-semibold">{title}</h1>
        <LegalContent content={content} />
        {document === "privacy" &&
          revised &&
          parsePrivacyAnnex(process.env.PILLCHAT_PRIVACY_ANNEX_JSON) && (
            <Link
              href="/legal/privacy-annex"
              className="mt-5 flex min-h-11 items-center text-sm text-primary underline"
            >
              별첨. 개인정보 처리 현황
            </Link>
          )}
        {document !== "refund" && (
          <nav
            aria-label="정책 이전 버전"
            className="mt-8 border-t pt-4 text-sm"
          >
            <Link
              className="inline-flex min-h-11 items-center text-primary underline underline-offset-4"
              href={`/legal/${document}?version=${revised ? "2026-02-09" : POLICY_VERSION}`}
            >
              {revised
                ? "이전 문서 보기 — 2026.02.09"
                : "개정 문서 보기 — 2026.12.06"}
            </Link>
          </nav>
        )}
      </main>
    </div>
  );
}
