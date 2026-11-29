"use client";
import Link from "next/link";
import { useLearningHistory } from "@/hooks/queries/useLearningHistory";
import HistoryAttemptCard from "./HistoryAttemptCard";
import { ChevronRight } from "lucide-react";
import { screenUI } from "@/components/ui/screen-styles";
export default function RecentLearning() {
  const query = useLearningHistory("all", 2);
  const items = query.data?.pages[0]?.items;
  return (
    <section aria-busy={query.isPending}>
      <div className="flex items-center justify-between gap-4">
        <h2 className={screenUI.sectionLabel}>최근 학습 기록</h2>
        <Link
          href="/learning/recent"
          aria-label="전체 최근 학습 보기"
          className="inline-flex min-h-11 shrink-0 items-center gap-1 text-xs text-muted-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand"
        >
          전체 보기 <ChevronRight aria-hidden="true" className="size-4" />
        </Link>
      </div>
      <div className="space-y-2">
        {query.isPending ? (
          <p className="py-3 text-[13px] text-muted-foreground">
            최근 학습을 불러오는 중이에요.
          </p>
        ) : query.isError ? (
          <p
            role="alert"
            className="text-[13px] leading-5 text-muted-foreground"
          >
            학습 기록을 불러오지 못했어요.{" "}
            <button
              onClick={() => void query.refetch()}
              className="min-h-11 text-brand underline underline-offset-4"
            >
              다시 시도
            </button>
          </p>
        ) : items?.length ? (
          items
            .slice(0, 2)
            .map((entry) => (
              <HistoryAttemptCard
                key={`${entry.source}:${entry.attemptId}`}
                entry={entry}
                returnTo="/questionbank"
              />
            ))
        ) : (
          <p className="py-3 text-[13px] leading-5 text-muted-foreground">
            아직 학습 기록이 없어요. 새 문제를 시작해보세요.
          </p>
        )}
      </div>
    </section>
  );
}
