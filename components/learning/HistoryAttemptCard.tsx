"use client";
import Link from "next/link";
import { screenUI } from "@/components/ui/screen-styles";
import LearningSourceIcon from "@/components/learning/LearningSourceIcon";
import {
  historyAccuracy,
  historyHref,
  type HistoryEntry,
} from "@/lib/learning/history";
import {
  learningDisplayTitle,
  learningSourceLabel,
} from "@/lib/learning/attemptLabels";
export default function HistoryAttemptCard({
  entry,
  returnTo,
  onOpen,
}: {
  entry: HistoryEntry;
  returnTo?: string;
  onOpen?: (element: HTMLAnchorElement) => void;
}) {
  const progress = entry.state === "IN_PROGRESS";
  const percentage = progress
    ? entry.questionCount
      ? Math.round((entry.answeredCount / entry.questionCount) * 100)
      : 0
    : historyAccuracy(entry);
  const metric = progress ? "진행률" : "정답률";
  const sourceLabel = learningSourceLabel(entry.source, entry.title);
  return (
    <Link
      href={historyHref(entry, returnTo)}
      data-history-attempt={`${entry.source}:${entry.attemptId}`}
      onClick={(event) => onOpen?.(event.currentTarget)}
      className="block py-3.5 text-left focus-visible:rounded-lg focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
    >
      <div className="flex items-start gap-3">
        <span className={screenUI.icon}>
          <LearningSourceIcon
            source={entry.source}
            className="size-7 text-brand"
          />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-3">
            <h3 className={`min-w-0 break-words ${screenUI.rowTitle}`}>
              {learningDisplayTitle(entry.source, entry.title)}
            </h3>
            <span className="shrink-0 pt-0.5 text-xs font-medium leading-5 text-brand">
              {progress ? "이어서 풀기" : "결과 보기"}
            </span>
          </div>
          {(entry.subject || entry.topic) && (
            <p className={screenUI.rowDescription}>
              {[entry.subject, entry.topic].filter(Boolean).join(" · ")}
            </p>
          )}
          <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs leading-5 text-muted-foreground">
            {sourceLabel && <span>{sourceLabel}</span>}
            <span>
              응답 {entry.answeredCount}/{entry.questionCount}문제
            </span>
            <span className="inline-flex items-center gap-1">
              <span>{metric}</span>
              <strong className="font-medium tabular-nums text-brand">
                {percentage == null ? "–" : `${percentage}%`}
              </strong>
            </span>
          </div>
        </div>
      </div>
    </Link>
  );
}
