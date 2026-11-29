"use client";
import { useState } from "react";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { CustomHeader } from "@/components/molecules";
import { useNoticeFeedQuery } from "@/hooks/queries/useNoticesQuery";
import { formatNoticeDate, policyNoticeSummary } from "@/lib/client/notices";

const PAGE_SIZE = 20;
export default function NoticesPage() {
  const [page, setPage] = useState(0);
  const query = useNoticeFeedQuery();
  const notices = query.data ?? (query.isError ? [policyNoticeSummary] : []);
  const lastPage = Math.max(0, Math.ceil(notices.length / PAGE_SIZE) - 1);
  const currentPage = Math.min(page, lastPage);
  return (
    <div className="home-brand-palette mx-auto min-h-dvh max-w-app bg-background">
      <CustomHeader title="공지사항" />
      <main className="px-6 pb-8 pt-3">
        <h1 className="sr-only">전체 공지사항</h1>
        {query.isError && (
          <p role="alert" className="mb-3 text-sm text-muted-foreground">
            최신 공지를 불러오지 못했어요.
            <button
              type="button"
              className="ml-2 min-h-11 text-brand underline"
              onClick={() => void query.refetch()}
            >
              다시 시도
            </button>
          </p>
        )}
        {query.isPending && (
          <p role="status" className="py-6 text-sm text-muted-foreground">
            공지를 불러오고 있어요.
          </p>
        )}
        <ul>
          {notices
            .slice(currentPage * PAGE_SIZE, (currentPage + 1) * PAGE_SIZE)
            .map((notice) => (
              <li key={notice.id}>
                <Link
                  href={`/notices/${encodeURIComponent(notice.id)}`}
                  className="flex min-h-20 items-center gap-4 py-4 focus-visible:rounded-lg focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand"
                >
                  <span className="min-w-0 flex-1">
                    <span className="block break-words text-[15px] font-semibold leading-6">
                      {notice.title}
                    </span>
                    <span className="mt-1 flex items-center gap-2 text-xs text-muted-foreground">
                      <time dateTime={notice.publishedAt}>
                        {formatNoticeDate(notice.publishedAt)}
                      </time>
                      {notice.pinned && (
                        <span className="text-brand">중요</span>
                      )}
                    </span>
                  </span>
                  <ChevronRight
                    aria-hidden="true"
                    className="size-4 shrink-0 text-muted-foreground"
                  />
                </Link>
              </li>
            ))}
        </ul>
        {lastPage > 0 && (
          <nav
            aria-label="공지 목록 페이지"
            className="mt-5 flex items-center justify-between text-sm"
          >
            <button
              type="button"
              disabled={currentPage === 0}
              onClick={() => setPage(currentPage - 1)}
              className="min-h-11 px-3 disabled:text-muted-foreground/50"
            >
              이전
            </button>
            <span className="text-xs text-muted-foreground">
              {currentPage + 1} / {lastPage + 1}
            </span>
            <button
              type="button"
              disabled={currentPage === lastPage}
              onClick={() => setPage(currentPage + 1)}
              className="min-h-11 px-3 disabled:text-muted-foreground/50"
            >
              다음
            </button>
          </nav>
        )}
      </main>
    </div>
  );
}
