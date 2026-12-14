import previewQuestions from "./home-preview-questions.json";
import type { QuestionBody } from "./questionContent";

export const DEFAULT_PREVIEW_SUBJECT = "약물치료학";

export type PreviewQuestion = {
  id: string;
  subject: string;
  chapter: string;
  context?: string | null;
  stem: string;
  body?: QuestionBody | null;
  choices: { id: string; text: string }[];
  correctChoiceId: string;
  explanation: string;
};

export const previewChapters = Object.keys(previewQuestions);
export const bundledPreviewQuestions: PreviewQuestion[] = Object.entries(
  previewQuestions,
).flatMap(([chapter, questions]) =>
  questions.map((question) => ({
    ...question,
    body: { context: question.context, question: question.stem },
    subject: DEFAULT_PREVIEW_SUBJECT,
    chapter,
  })),
);
const previewQuestionsById = new Map(
  bundledPreviewQuestions.map((question) => [question.id, question]),
);

export const getPreviewQuestion = (id: string, attempt?: PreviewAttempt) =>
  previewQuestionsById.get(id) ??
  attempt?.questions?.find((item) => item.id === id);

const isBankQuestionId = (id: unknown) =>
  typeof id === "string" && /^bank:[1-9][0-9]*$/.test(id);

export function isBankPreviewQuestion(
  value: unknown,
): value is PreviewQuestion {
  if (!value || typeof value !== "object") return false;
  const question = value as PreviewQuestion;
  return (
    isBankQuestionId(question.id) &&
    [question.subject, question.chapter, question.stem].every(
      (text) => typeof text === "string" && text.trim(),
    ) &&
    (question.context == null || typeof question.context === "string") &&
    typeof question.explanation === "string" &&
    Array.isArray(question.choices) &&
    question.choices.length >= 2 &&
    question.choices.every(
      (choice) =>
        choice &&
        typeof choice.id === "string" &&
        typeof choice.text === "string",
    ) &&
    question.choices.some((choice) => choice.id === question.correctChoiceId)
  );
}

export type PreviewAttempt = {
  questionIds: string[];
  answers: string[];
  position: number;
  scopeConfirmed?: true;
  questions?: PreviewQuestion[];
};

export type PreviewProgress = {
  studyDate: string;
  subject?: string;
  chapters: string[];
  submitted: string[];
  attempt: PreviewAttempt | null;
};

export type AccountPreviewStatus = {
  studyDate: string;
  answers: { questionId: string; choiceId: string }[];
  accountLimit: boolean;
};

export function reconcileAccountPreview(
  progress: PreviewProgress,
  status: AccountPreviewStatus,
): PreviewProgress {
  const submitted = status.answers.map((answer) => answer.questionId);
  if (
    progress.studyDate === status.studyDate &&
    submitted.length === progress.submitted.length &&
    submitted.every((id, index) => id === progress.submitted[index])
  ) {
    return progress;
  }
  return { ...progress, studyDate: status.studyDate, submitted, attempt: null };
}

export const DAILY_PREVIEW_LIMIT = 3;

export function previewCatalog(bank: PreviewQuestion[] = []) {
  // Built-in questions only fill gaps in the server's daily sample.
  const fallback = previewChapters.flatMap((chapter) => {
    const count = bank.filter(
      (q) => q.subject === DEFAULT_PREVIEW_SUBJECT && q.chapter === chapter,
    ).length;
    return bundledPreviewQuestions
      .filter((q) => q.chapter === chapter)
      .slice(0, Math.max(0, DAILY_PREVIEW_LIMIT - count));
  });
  return [...fallback, ...bank];
}

export function previewStudyDate(now = Date.now()) {
  return new Date(now + 9 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

export function getPreviewQuestionIds(
  submitted: string[],
  random: () => number = Math.random,
  chapters = previewChapters,
  pool = bundledPreviewQuestions,
) {
  const ids = Array.from(
    new Set(
      pool
        .filter(
          (question) =>
            chapters.includes(question.chapter) &&
            !submitted.includes(question.id),
        )
        .map((question) => question.id),
    ),
  );
  // Shuffle only when an attempt starts; the saved IDs retain its order on reload.
  for (let index = ids.length - 1; index > 0; index--) {
    const other = Math.floor(random() * (index + 1));
    [ids[index], ids[other]] = [ids[other], ids[index]];
  }
  return ids.slice(
    0,
    Math.max(0, DAILY_PREVIEW_LIMIT - new Set(submitted).size),
  );
}

export function startPreviewAttempt(
  progress: PreviewProgress,
  subject: string,
  chapters: string[],
  questions: PreviewQuestion[],
): PreviewProgress {
  const pool = questions.filter((question) => question.subject === subject);
  const nextIds = getPreviewQuestionIds(
    progress.submitted,
    Math.random,
    chapters,
    pool,
  );
  if (!nextIds.length) return progress;

  const answers = progress.attempt?.answers ?? [];
  const answeredIds =
    progress.attempt?.questionIds.slice(0, answers.length) ?? [];
  const snapshots = [
    ...(progress.attempt?.questions ?? []).filter((question) =>
      answeredIds.includes(question.id),
    ),
    ...pool.filter(
      (question) =>
        isBankQuestionId(question.id) && nextIds.includes(question.id),
    ),
  ];
  return {
    ...progress,
    subject,
    chapters,
    attempt: {
      questionIds: [...answeredIds, ...nextIds],
      answers,
      position: answers.length,
      scopeConfirmed: true,
      ...(snapshots.length ? { questions: snapshots } : {}),
    },
  };
}

export function submitPreviewAnswer(
  progress: PreviewProgress,
  choiceId: string,
): PreviewProgress {
  const { attempt } = progress;
  if (
    !attempt ||
    attempt.answers.length !== attempt.position ||
    progress.submitted.length >= DAILY_PREVIEW_LIMIT ||
    progress.submitted.includes(attempt.questionIds[attempt.position])
  )
    return progress;

  const question = getPreviewQuestion(
    attempt.questionIds[attempt.position],
    attempt,
  );
  if (!question?.choices.some((choice) => choice.id === choiceId))
    return progress;

  return {
    ...progress,
    submitted: Array.from(new Set([...progress.submitted, question.id])),
    attempt: { ...attempt, answers: [...attempt.answers, choiceId] },
  };
}

export function readPreviewProgress(
  raw: string | null,
  today = previewStudyDate(),
): PreviewProgress {
  const initial: PreviewProgress = {
    studyDate: today,
    chapters: previewChapters,
    submitted: [],
    attempt: null,
  };
  try {
    const progress = JSON.parse(raw ?? "null") as PreviewProgress | null;
    if (
      !progress ||
      !Array.isArray(progress.chapters) ||
      !progress.chapters.length ||
      new Set(progress.chapters).size !== progress.chapters.length ||
      !progress.chapters.every(
        (chapter) => typeof chapter === "string" && chapter.trim(),
      ) ||
      (progress.subject !== undefined &&
        (typeof progress.subject !== "string" || !progress.subject.trim())) ||
      (progress.subject === undefined &&
        !progress.chapters.every((chapter) =>
          previewChapters.includes(chapter),
        ))
    )
      return initial;
    if (
      progress.studyDate !== today ||
      !Array.isArray(progress.submitted) ||
      progress.submitted.length > DAILY_PREVIEW_LIMIT ||
      new Set(progress.submitted).size !== progress.submitted.length ||
      !progress.submitted.every(
        (id) => previewQuestionsById.has(id) || isBankQuestionId(id),
      )
    ) {
      return {
        ...initial,
        subject: progress.subject,
        chapters: progress.chapters,
      };
    }

    const { attempt } = progress;
    if (attempt === null) return progress;
    if (
      !attempt ||
      !Array.isArray(attempt.questionIds) ||
      !attempt.questionIds.length ||
      attempt.questionIds.length > DAILY_PREVIEW_LIMIT ||
      new Set(attempt.questionIds).size !== attempt.questionIds.length ||
      !Array.isArray(attempt.answers) ||
      (attempt.questions !== undefined &&
        (!Array.isArray(attempt.questions) ||
          attempt.questions.length > DAILY_PREVIEW_LIMIT ||
          !attempt.questions.every(isBankPreviewQuestion))) ||
      !attempt.questionIds.every((id, index) => {
        const question = getPreviewQuestion(id, attempt);
        return (
          question &&
          (index < attempt.answers.length ||
            (question.subject ===
              (progress.subject ?? DEFAULT_PREVIEW_SUBJECT) &&
              progress.chapters.includes(question.chapter)))
        );
      }) ||
      attempt.questionIds
        .slice(attempt.answers.length)
        .some((id) => progress.submitted.includes(id)) ||
      progress.submitted.length +
        attempt.questionIds.length -
        attempt.answers.length >
        DAILY_PREVIEW_LIMIT ||
      !Number.isInteger(attempt.position) ||
      attempt.position < 0 ||
      attempt.position > attempt.questionIds.length ||
      attempt.answers.length > attempt.questionIds.length ||
      ![attempt.position, attempt.position + 1].includes(
        attempt.answers.length,
      ) ||
      !attempt.answers.every((choiceId, index) => {
        const id = attempt.questionIds[index];
        return (
          progress.submitted.includes(id) &&
          getPreviewQuestion(id, attempt)?.choices.some(
            (choice) => choice.id === choiceId,
          )
        );
      })
    ) {
      return { ...progress, attempt: null };
    }

    return {
      ...progress,
      attempt: { ...attempt, position: attempt.answers.length },
    };
  } catch {
    return initial;
  }
}
