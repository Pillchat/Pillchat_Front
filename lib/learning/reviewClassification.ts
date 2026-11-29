export const isUnansweredOutcome = (outcome: string | null | undefined) =>
  outcome === "UNANSWERED" || outcome === "REVEALED" || outcome === "SKIPPED";

export function aiAnswerOutcome(answer: {
  userAnswer?: string | null;
  isCorrect: boolean;
}) {
  if (!answer.userAnswer?.trim()) return "UNANSWERED";
  return answer.isCorrect ? "CORRECT" : "INCORRECT";
}
