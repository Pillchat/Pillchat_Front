"use client";

import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { useNoticesQuery } from "@/hooks/queries/useNoticesQuery";
import { homeUI } from "@/components/home/styles";

export default function HomeNotice({ enabled }: { enabled: boolean }) {
  const query = useNoticesQuery(0, 1, enabled);
  const notice = query.data?.content.find((item) => item.pinned);
  if (!enabled || (!notice && !query.isLoading && !query.isError)) return null;
  return (
    <section aria-label="홈 공지사항" className="mb-3">
      {notice ? (
        <Link
          href={`/notices/${encodeURIComponent(notice.id)}`}
          aria-label={`공지사항: ${notice.title}`}
          className="flex min-h-11 items-center gap-2.5 py-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
        >
          <span
            className={`shrink-0 text-xs font-semibold ${homeUI.brandText}`}
          >
            공지
          </span>
          <span className="min-w-0 flex-1 break-words text-[13px] leading-5 text-muted-foreground">
            {notice.title}
          </span>
          <ChevronRight
            aria-hidden="true"
            className="h-4 w-4 shrink-0 text-muted-foreground"
            strokeWidth={1.5}
          />
        </Link>
      ) : query.isError ? (
        <div
          role="alert"
          className="flex min-h-12 items-center justify-between gap-3 text-xs text-muted-foreground"
        >
          <span>공지를 불러오지 못했어요.</span>
          <button
            type="button"
            className="min-h-11 shrink-0 text-primary underline"
            onClick={() => void query.refetch()}
          >
            다시 시도
          </button>
        </div>
      ) : (
        <div
          role="status"
          aria-label="공지 불러오는 중"
          className="flex min-h-11 items-center text-xs text-muted-foreground"
        >
          공지를 불러오는 중이에요.
        </div>
      )}
    </section>
  );
}
