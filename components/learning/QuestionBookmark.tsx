"use client";
import { Bookmark, BookmarkCheck } from "lucide-react";
import {
  useQuestionBookmarks,
  useQuestionBookmarkMutation,
} from "@/hooks/useQuestionBookmarks";
import type { ReviewSource } from "@/types/review";

export function QuestionBookmark(props: {
  source: ReviewSource;
  questionId: string;
  disabled?: boolean;
  compact?: boolean;
}) {
  return (
    <BookmarkControl key={`${props.source}:${props.questionId}`} {...props} />
  );
}

function BookmarkControl({
  source,
  questionId,
  disabled = false,
  compact = false,
}: {
  source: ReviewSource;
  questionId: string;
  disabled?: boolean;
  compact?: boolean;
}) {
  const query = useQuestionBookmarks(source);
  const mutation = useQuestionBookmarkMutation(source, questionId);
  const selected = query.data?.has(questionId) ?? false;
  const blocked =
    disabled ||
    !query.data ||
    query.isError ||
    mutation.isPending ||
    mutation.isError;
  return (
    <div className="text-sm">
      <button
        type="button"
        aria-label={selected ? "북마크 해제" : "북마크"}
        aria-pressed={selected}
        disabled={blocked}
        onClick={() =>
          mutation.mutate({
            enabled: !selected,
            idempotencyKey: crypto.randomUUID(),
          })
        }
        className={`inline-flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-lg px-2 ${selected ? "text-primary" : "text-muted-foreground"} disabled:opacity-50`}
      >
        {selected ? (
          <BookmarkCheck className="h-5 w-5" aria-hidden="true" />
        ) : (
          <Bookmark className="h-5 w-5" aria-hidden="true" />
        )}
        {!compact && <span>북마크</span>}
      </button>
      {mutation.isPending && (
        <span
          role="status"
          className={compact ? "sr-only" : "ml-2 text-muted-foreground"}
        >
          저장 중
        </span>
      )}
      {(query.isError || mutation.isError) && (
        <p role="alert" className="text-xs text-muted-foreground">
          북마크 상태를 확인하지 못했어요.{" "}
          <button
            type="button"
            className="min-h-11 underline"
            disabled={query.isFetching}
            onClick={async () => {
              const result = await query.refetch();
              if (!result.isError) mutation.reset();
            }}
          >
            상태 다시 확인
          </button>
        </p>
      )}
    </div>
  );
}
