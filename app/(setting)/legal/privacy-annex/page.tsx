import { notFound } from "next/navigation";
import { CustomHeader } from "@/components/molecules/CustomHeader";
import { parsePrivacyAnnex } from "@/lib/server/privacyAnnex";
import { LegalContent } from "@/components/legal/LegalContent";
import { PRIVACY_ANNEX_DRAFT } from "@/lib/legal/privacy-annex-draft";

export const dynamic = "force-dynamic";

export default function PrivacyAnnexPage() {
  const entries = parsePrivacyAnnex(process.env.PILLCHAT_PRIVACY_ANNEX_JSON);
  if (!entries && process.env.NODE_ENV === "production") notFound();
  return (
    <div className="mx-auto max-w-app bg-white">
      <CustomHeader title="개인정보 처리 현황" />
      <main className="px-6 py-6">
        {entries ? (
          <div className="space-y-6">
            {entries.map((entry, index) => (
              <section key={index} className="space-y-2">
                <h2 className="font-semibold">{entry.processor}</h2>
                <dl className="space-y-1 text-sm">
                  <div>
                    <dt>처리하는 개인정보</dt>
                    <dd>{entry.data}</dd>
                  </div>
                  <div>
                    <dt>처리 목적</dt>
                    <dd>{entry.purpose}</dd>
                  </div>
                  <div>
                    <dt>저장·이전 국가</dt>
                    <dd>{entry.countries}</dd>
                  </div>
                  <div>
                    <dt>보관기간</dt>
                    <dd>{entry.retention}</dd>
                  </div>
                  <div>
                    <dt>삭제 시점</dt>
                    <dd>{entry.deletion}</dd>
                  </div>
                </dl>
              </section>
            ))}
          </div>
        ) : (
          <LegalContent content={PRIVACY_ANNEX_DRAFT} />
        )}
      </main>
    </div>
  );
}
