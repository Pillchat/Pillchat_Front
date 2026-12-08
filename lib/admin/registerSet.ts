import type { AdminQuestionSetDraft } from "@/types/adminQuestion";

export type LearningSubjectDirectory = {
  subjectId: string;
  name: string;
  topics: { topicId: string; name: string }[];
  units?: { name: string; topicIds: string[] }[];
}[];

export async function registerSetKey(
  payload: ReturnType<typeof registerSetPayload>,
) {
  const bytes = new Uint8Array(
    await crypto.subtle.digest(
      "SHA-256",
      new TextEncoder().encode(JSON.stringify(payload)),
    ),
  ).slice(0, 16);
  bytes[6] = (bytes[6] & 15) | 128;
  bytes[8] = (bytes[8] & 63) | 128;
  const hex = Array.from(bytes, (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
  return [
    hex.slice(0, 8),
    hex.slice(8, 12),
    hex.slice(12, 16),
    hex.slice(16, 20),
    hex.slice(20),
  ].join("-");
}

export function registerSetPayload(
  draft: AdminQuestionSetDraft,
  subjects: LearningSubjectDirectory,
) {
  const questions = draft.questions
    .filter((question) => question.isActive)
    .map((question, index) => {
      const candidates = subjects.filter(
        (subject) => subject.name === question.subject,
      );
      if (candidates.length !== 1) {
        throw new Error(
          `${index + 1}번 문제의 과목 '${question.subject}'을 확인해 주세요.`,
        );
      }
      const subject = candidates[0];
      const unit = subject.units?.find((item) => item.name === question.topic);
      const isUnitOnly =
        unit?.topicIds.length === 1 &&
        subject.topics.some(
          (topic) =>
            topic.topicId === unit.topicIds[0] && topic.name === unit.name,
        );
      const topicName = isUnitOnly
        ? question.topic
        : question.subtopic || question.topic;
      const topics = subject.topics.filter((topic) => topic.name === topicName);
      if (
        topics.length !== 1 &&
        (subject.topics.length > 0 || question.subtopic)
      ) {
        throw new Error(
          `${index + 1}번 문제의 세부 주제 '${topicName}'을 과목 목록에서 확인해 주세요.`,
        );
      }
      return {
        externalKey: question.id,
        subjectId: subject.subjectId,
        topicId: topics[0]?.topicId ?? null,
        presentationType:
          question.context || question.referenceContent ? "CASE" : "SINGLE",
        referenceContent: question.referenceContent || null,
        stem: [question.context, question.prompt].filter(Boolean).join("\n\n"),
        ...(question.context === undefined
          ? {}
          : {
              body: {
                context: question.context,
                material: question.referenceContent,
                question: question.prompt,
              },
            }),
        choices: question.choices.map(({ id, text, explanation }) => ({
          choiceId: id,
          text,
          explanation,
        })),
        correctChoiceId: question.correctChoiceId,
        explanation: question.explanation,
        media: [],
      };
    });
  if (!questions.length)
    throw new Error("등록할 활성 문항을 한 개 이상 선택해 주세요.");
  return {
    source: draft.kind,
    title: draft.title,
    publish: draft.isActive,
    sections: [
      {
        ordinal: 1,
        title: draft.kind === "CBT" ? `${draft.sessionId}교시` : draft.title,
        durationSec: draft.kind === "CBT" ? draft.durationMinutes * 60 : null,
        breakAfterSec: 0,
        questions,
      },
    ],
  };
}
