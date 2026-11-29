import { notFound } from "next/navigation";
import { CustomHeader } from "@/components/molecules/CustomHeader";
import { LegalContent } from "@/components/legal/LegalContent";
import {
  PRIVACY_ANNEX_DRAFT,
  PRIVACY_ANNEX_READY,
} from "@/lib/legal/privacy-annex-draft";

export default function PrivacyAnnexPage() {
  if (process.env.NODE_ENV === "production" && !PRIVACY_ANNEX_READY) notFound();
  return (
    <div className="mx-auto max-w-app bg-white">
      <CustomHeader title="개인정보 처리 현황" />
      <main className="px-6 py-6">
        <LegalContent content={PRIVACY_ANNEX_DRAFT} />
      </main>
    </div>
  );
}
