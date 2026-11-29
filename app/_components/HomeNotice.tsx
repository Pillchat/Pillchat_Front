"use client";

import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { useNoticeFeedQuery } from "@/hooks/queries/useNoticesQuery";
import { homeUI } from "@/components/home/styles";

export default function HomeNotice({ enabled }: { enabled: boolean }) {
  const query = useNoticeFeedQuery(enabled);
  const notice = query.data?.[0];
  if (!enabled) return null;
  return (
    <section
      aria-label="홈 공지사항"
      className="mb-3 flex min-h-[52px] items-center gap-2.5"
    >
      <span
        className={`shrink-0 text-[15px] font-semibold ${homeUI.brandText}`}
      >
        공지
      </span>
      {notice ? (
        <Link
          href={`/notices/${encodeURIComponent(notice.id)}`}
          aria-label={`공지사항: ${notice.title}`}
          title={notice.title}
          className="flex min-h-[52px] min-w-0 flex-1 items-center text-[15px] leading-6 text-muted-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand"
        >
          <span className="truncate">{notice.title}</span>
        </Link>
      ) : query.isError ? (
        <button
          type="button"
          onClick={() => void query.refetch()}
          className="min-h-12 min-w-0 flex-1 text-left text-sm text-muted-foreground underline"
          aria-label="공지 불러오기 실패, 다시 시도"
        >
          공지를 다시 불러와요
        </button>
      ) : (
        <span
          role="status"
          className="min-w-0 flex-1 text-sm text-muted-foreground"
        >
          공지를 불러오는 중이에요
        </span>
      )}
      <Link
        href="/notices"
        aria-label="전체 공지 보기"
        className="-mr-1 flex min-h-12 min-w-11 shrink-0 items-center justify-end gap-0.5 text-[13px] text-muted-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand"
      >
        전체
        <ChevronRight aria-hidden="true" className="size-3.5" />
      </Link>
    </section>
  );
}
