export type QuestionBody = {
  context?: string | null;
  material?: string | null;
  question: string;
};

export function usableQuestionBody(body?: QuestionBody | null) {
  return typeof body?.question === "string" &&
    body.question.trim() &&
    (body.context == null || typeof body.context === "string") &&
    (body.material == null || typeof body.material === "string")
    ? body
    : null;
}
