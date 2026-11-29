import { notFound } from "next/navigation";
import Link from "next/link";
import documents from "@/lib/legal/documents-2026-12-06.json";
import { LegalContent } from "@/components/legal/LegalContent";
import { PolicyReviewSignup } from "@/components/legal/PolicyReview";
import { HANDCRAFTED_REVIEW_NOTICE } from "@/lib/legal/policy";
import { PRIVACY_ANNEX_DRAFT } from "@/lib/legal/privacy-annex-draft";

export const dynamic = "force-dynamic";
export default function PolicyReviewPage() {
  if (process.env.NODE_ENV === "production") notFound();
  const sections = [
    ["terms", "이용약관 전문"],
    ["privacy", "개인정보 처리방침 전문"],
    ["termsNotice", "이용약관 개정 공지"],
    ["privacyNotice", "개인정보 개정 공지"],
    ["learningNotice", "학습 최초 이용 안내"],
    ["refund", "청약철회·해지·환불 규정"],
  ] as const;
  return (
    <main className="mx-auto max-w-4xl space-y-10 px-5 py-10 text-foreground">
      <header className="space-y-3">
        <p className="text-sm font-semibold text-primary">
          필챗 · 배포 전 확인용
        </p>
        <h1 className="text-2xl font-bold">약관·공지 반영 검토</h1>
        <p className="text-sm leading-7">
          개별 노션 페이지의 전문을 기준으로 반영했습니다. 현재 공고일은 11월
          28일, 기존 회원 시행일은 12월 6일입니다. 신규 가입에는 개정 문서를
          즉시 적용합니다. 실제 공고가 하루 늦어지면 관련 날짜를 함께 하루
          미룹니다.
        </p>
        <p className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm leading-6">
          배포 전 확인이 필요합니다. 개인정보 별첨의 운영 국가·보관기간과 탈퇴
          후 삭제 절차는 미확정입니다. 결제 화면은 이번 서비스 반영 대상에서
          제외합니다. 이 검토 페이지는 개발 환경에서만 표시됩니다.
        </p>
      </header>
      <nav
        aria-label="검토 목차"
        className="flex flex-wrap gap-3 text-sm underline"
      >
        {sections.map(([key, title]) => (
          <a key={key} href={`#review-${key}`}>
            {title}
          </a>
        ))}
        <a href="#review-signup">가입 동의</a>
        <a href="#review-annex">별첨 초안</a>
      </nav>
      <section id="review-signup" className="scroll-mt-6 space-y-4">
        <h2 className="text-xl font-semibold">
          이메일·소셜 공통 가입 동의 화면
        </h2>
        <PolicyReviewSignup />
      </section>
      <section className="space-y-3 text-sm">
        <h2 className="text-xl font-semibold">노출 위치와 동작</h2>
        <ul className="list-disc space-y-2 pl-5">
          <li>홈: 통합 배너에서 두 개정 공지로 연결. 앱 실행 팝업 없음.</li>
          <li>
            학습: 전문검수·AI·CBT·학습카드·홈 미리보기 진입 시 계정당 최초 한 번
            안내.
          </li>
          <li>전문검수 과목·단원 선택화면 아래: {HANDCRAFTED_REVIEW_NOTICE}</li>
          <li>
            PDF 문제·AI 학습카드 업로드: 권한과 개인정보 확인, 확인했습니다 / 더
            이상 보지 않기.
          </li>
          <li>
            마이페이지: 시행일 전 기존 전문, 시행일 이후 개정 전문. 이전·개정
            문서 링크 제공.
          </li>
          <li>
            알림 설정: 개인정보 이용·앱 푸시·이메일 선택 동의 및 철회. 야간 광고
            동의 없음.
          </li>
        </ul>
        <div className="flex flex-wrap gap-4 text-primary underline">
          <Link href="/legal/terms?version=2026-02-09">기존 약관</Link>
          <Link href="/legal/privacy?version=2026-02-09">기존 개인정보</Link>
          <Link href="/legal/terms?version=2026-12-06">
            개정 약관 실제 화면
          </Link>
          <Link href="/legal/privacy?version=2026-12-06">
            개정 개인정보 실제 화면
          </Link>
        </div>
      </section>
      {sections.map(([key, title]) => (
        <section
          key={key}
          id={`review-${key}`}
          className="scroll-mt-6 space-y-4 border-t pt-8"
        >
          <h2 className="text-xl font-semibold">{title}</h2>
          <a
            href={documents[key].sourceUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-block text-sm text-primary underline"
          >
            개별 노션 원문
          </a>
          <LegalContent content={documents[key].content} />
          {key === "privacy" && (
            <Link
              href="/legal/privacy-annex"
              className="inline-flex min-h-11 items-center text-primary underline"
            >
              별첨. 개인정보 처리 현황
            </Link>
          )}
        </section>
      ))}
      <section id="review-annex" className="scroll-mt-6 border-t pt-8">
        <LegalContent content={PRIVACY_ANNEX_DRAFT} />
      </section>
    </main>
  );
}
