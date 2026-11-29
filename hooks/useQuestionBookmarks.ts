"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuthIdentity } from "@/hooks/useAuthIdentity";
import { useWeaknessQuery } from "@/hooks/queries/useWeaknessQuery";
import {
  readAiBookmarkIds,
  writeQuestionBookmark,
} from "@/lib/client/questionBookmarks";
import type { WeaknessLibrary } from "@/lib/learning/weakness";
import type { ReviewSource } from "@/types/review";

export function useQuestionBookmarks(source: ReviewSource) {
  const user = useAuthIdentity();
  const library = useWeaknessQuery(source !== "AI");
  const ai = useQuery({
    queryKey: ["ai-bookmarks", user],
    queryFn: readAiBookmarkIds,
    enabled: !!user && source === "AI",
    staleTime: 0,
    retry: 1,
  });
  const query = source === "AI" ? ai : library;
  const ids =
    source === "AI"
      ? ai.data
      : library.data?.questions
          .filter((q) => q.source === source && q.bookmarked)
          .map((q) => String(q.questionId));
  return { ...query, data: ids ? new Set(ids) : undefined };
}

export function useQuestionBookmarkMutation(
  source: ReviewSource,
  questionId: string,
) {
  const user = useAuthIdentity();
  const client = useQueryClient();
  return useMutation({
    scope: { id: `bookmark:${user}:${source}:${questionId}` },
    retry: false,
    mutationFn: (request: { enabled: boolean; idempotencyKey: string }) =>
      writeQuestionBookmark(
        source,
        questionId,
        request.enabled,
        request.idempotencyKey,
      ),
    onSuccess: (bookmarked) => {
      if (source === "AI") {
        client.setQueryData<string[]>(["ai-bookmarks", user], (previous) => {
          if (!previous) return previous;
          const next = new Set(previous);
          if (bookmarked) next.add(questionId);
          else next.delete(questionId);
          return [...next];
        });
      }
      client.setQueryData<WeaknessLibrary>(
        ["weakness-library", user],
        (previous) =>
          previous
            ? {
                ...previous,
                questions: previous.questions.map((q) =>
                  q.source === source && q.questionId === questionId
                    ? { ...q, bookmarked }
                    : q,
                ),
              }
            : previous,
      );
    },
    onSettled: () =>
      Promise.all([
        client.invalidateQueries({ queryKey: ["ai-bookmarks", user] }),
        client.invalidateQueries({ queryKey: ["weakness-library", user] }),
        client.invalidateQueries({ queryKey: ["learning-history", user] }),
        client.invalidateQueries({
          queryKey: ["learning-history-detail", user],
        }),
      ]),
  });
}
