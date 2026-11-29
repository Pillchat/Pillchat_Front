import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { CustomHeader } from "@/components/molecules/CustomHeader";
import { policyNotices } from "@/lib/legal/policy";

export default function PolicyNoticesPage() {
  return (
    <div className="mx-auto min-h-dvh w-full max-w-app bg-white">
      <CustomHeader title="정책 변경 안내" />
      <main className="space-y-6 px-6 py-6">
        <div>
          <h1 className="text-xl font-semibold leading-8">
            이용약관·개인정보 처리방침 개정 안내
          </h1>
          <p className="mt-3 text-sm leading-6 text-muted-foreground">
            공고일: 2026년 11월 29일
            <br />
            시행일: 2026년 12월 6일
          </p>
        </div>
        <div className="divide-y border-y">
          {policyNotices.map((notice) => (
            <Link
              key={notice.id}
              href={`/notices/${notice.id}`}
              className="flex min-h-16 items-center justify-between gap-3 py-4 text-sm font-medium"
            >
              {notice.title}
              <ChevronRight aria-hidden className="h-4 w-4 shrink-0" />
            </Link>
          ))}
        </div>
        <p className="text-sm leading-6 text-muted-foreground">
          개정 내용에 동의하지 않거나 문의사항이 있는 경우 마이페이지의
          고객센터로 알려주세요.
        </p>
        <Link
          className="inline-flex min-h-11 items-center text-sm text-primary underline"
          href="/support"
        >
          고객센터 문의
        </Link>
      </main>
    </div>
  );
}
