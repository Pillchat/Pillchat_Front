import Link from "next/link";
import { LegalContent } from "./LegalContent";
import documents from "@/lib/legal/documents-2026-12-06.json";
import { POLICY_VERSION, policyNotices } from "@/lib/legal/policy";

export function PolicyNotice({
  notice,
}: {
  notice: (typeof policyNotices)[number];
}) {
  const kind = notice.document === "termsNotice" ? "terms" : "privacy";
  const content = documents[notice.document].content.replace(
    /\*\*\[현재 이용약관 보기\] · \[개정 이용약관 보기\]\*\*\s*/,
    "",
  );
  return (
    <article className="px-6 py-6 md:px-10">
      <p className="text-sm font-semibold text-primary">정책 변경 안내</p>
      <h1 className="mt-3 text-xl font-semibold leading-8">{notice.title}</h1>
      <time
        dateTime="2026-11-29"
        className="mt-3 block text-sm text-muted-foreground"
      >
        2026.11.29
      </time>
      <div className="my-5 border-t" />
      <LegalContent content={content} />
      <nav
        aria-label="정책 전문 보기"
        className="mt-6 flex flex-col border-t pt-3 text-sm"
      >
        <Link
          className="flex min-h-11 items-center text-primary underline"
          href={`/legal/${kind}?version=2026-02-09`}
        >
          개정 전 {kind === "terms" ? "이용약관" : "개인정보 처리방침"} 보기
        </Link>
        <Link
          className="flex min-h-11 items-center text-primary underline"
          href={`/legal/${kind}?version=${POLICY_VERSION}`}
        >
          개정 {kind === "terms" ? "이용약관" : "개인정보 처리방침"} 보기
        </Link>
        <Link
          className="flex min-h-11 items-center text-primary underline"
          href="/support"
        >
          고객센터 문의
        </Link>
      </nav>
    </article>
  );
}
