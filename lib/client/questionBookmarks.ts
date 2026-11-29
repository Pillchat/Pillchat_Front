import { fetchAPI } from "./fetch";
import type { ReviewSource } from "@/types/review";

export async function readAiBookmarkIds(): Promise<string[]> {
  const raw = await fetchAPI("/api/questionbank/bookmarks", "GET");
  const data = raw?.data ?? raw;
  const items = data?.items ?? data?.content ?? data;
  if (!Array.isArray(items))
    throw new Error("북마크 목록을 확인하지 못했어요.");
  return items
    .filter((item) => item.isBookmarked !== false && item.questionId != null)
    .map((item) => String(item.questionId));
}

export async function writeQuestionBookmark(
  source: ReviewSource,
  questionId: string,
  enabled: boolean,
  idempotencyKey: string,
): Promise<boolean> {
  if (source === "AI") {
    // The legacy AI API toggles rather than setting a state. Read before each
    // explicit action; never blindly retry a possibly completed toggle.
    const current = (await readAiBookmarkIds()).includes(questionId);
    if (current === enabled) return current;
    const raw = await fetchAPI("/api/questionbank/bookmarks", "POST", {
      questionId,
    });
    const result = raw?.data ?? raw;
    if (typeof result?.isBookmarked !== "boolean")
      throw new Error("북마크 저장 상태를 다시 확인해주세요.");
    return result.isBookmarked;
  }
  await fetchAPI(
    `/api/learning/questions/${encodeURIComponent(questionId)}/bookmark`,
    enabled ? "PUT" : "DELETE",
    { idempotencyKey },
  );
  return enabled;
}
