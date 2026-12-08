"use client";
import Link from "next/link";
import { House } from "@/components/home/icons";
import AiContentNotice from "@/components/learning/AiContentNotice";
import { startQuiz } from "@/lib/client/startQuiz";

import { LoadingIndicator } from "@/components/atoms/LoadingIndicator";

import React, { useState, useCallback, useEffect, useRef } from "react";
import { useRouter } from "@/lib/navigation";
import { useSetAtom } from "jotai";
import { fetchAPI } from "@/lib/client/fetch";
import { initQuizSessionAtom, mapChoices } from "@/store/quizSession";
import { PracticeHeader } from "@/components/molecules/PracticeHeader";
import { screenUI } from "@/components/ui/screen-styles";
import { SolidButton } from "@/components/atoms";
import LoadingOverlay from "../_components/LoadingOverlay";
import SubjectTopicModal from "../_components/SubjectTopicModal";
import { cn } from "@/lib/utils";
import type {
  QuestionType,
  PremiumSubject,
  SubjectTopic,
  GenerateStatusResponse,
  QuizStartResponse,
  ServerQuestion,
} from "@/types/questionbank";

const POLL_INTERVAL = 2000;

const QUESTION_TYPES: { value: QuestionType; label: string }[] = [
  { value: "MULTIPLE_CHOICE", label: "객관식" },
  { value: "TRUE_FALSE", label: "참/거짓" },
  { value: "SHORT_ANSWER", label: "단답형" },
  { value: "FILL_IN_BLANK", label: "빈칸 채우기" },
];

const PremiumPage = () => {
  const router = useRouter();
  const [subjects, setSubjects] = useState<Record<string, PremiumSubject[]>>(
    {},
  );
  const [selectedSubject, setSelectedSubject] = useState<PremiumSubject | null>(
    null,
  );
  const [selectedTopic, setSelectedTopic] = useState<SubjectTopic | null>(null);
  const [selectedQuestionType, setSelectedQuestionType] =
    useState<QuestionType | null>(null);
  const [questionCount, setQuestionCount] = useState<string>("5");
  const [subjectHint, setSubjectHint] = useState<string>("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const initSession = useSetAtom(initQuizSessionAtom);
  const abortRef = useRef(false);
  const topicRequest = useRef(0);
  useEffect(() => {
    abortRef.current = false;
    return () => {
      abortRef.current = true;
      topicRequest.current++;
    };
  }, []);

  // 토픽 모달 관련 state
  const [showTopicModal, setShowTopicModal] = useState(false);
  const [topicSubject, setTopicSubject] = useState<PremiumSubject | null>(null);
  const [topics, setTopics] = useState<SubjectTopic[]>([]);
  const [topicLoading, setTopicLoading] = useState(false);

  // 토픽 캐시 (subjectId → topics[])
  const topicCacheRef = useRef<Record<number, SubjectTopic[]>>({});

  // 과목 목록 가져오기
  useEffect(() => {
    const fetchSubjects = async () => {
      try {
        const raw = await fetchAPI(
          "/api/questionbank/ai-questions/subjects",
          "GET",
        );
        const data: PremiumSubject[] = raw.data ?? raw;
        // categoryName으로 그룹핑
        const grouped: Record<string, PremiumSubject[]> = {};
        (Array.isArray(data) ? data : []).forEach((s) => {
          if (!grouped[s.categoryName]) grouped[s.categoryName] = [];
          grouped[s.categoryName].push(s);
        });
        setSubjects(grouped);
      } catch {
        setError("과목 목록을 불러오지 못했습니다.");
      }
    };
    fetchSubjects();
  }, []);

  /** 과목 칩 클릭 — 토픽 fetch 후 분기 */
  const handleSubjectClick = (subject: PremiumSubject) => {
    setSelectedSubject(subject);
    setSelectedTopic(null);
    setSubjectHint("");
    topicRequest.current++;
  };
  const openTopics = async () => {
    if (!selectedSubject) return;
    const subject = selectedSubject;
    const request = ++topicRequest.current;
    setTopicSubject(subject);
    setShowTopicModal(true);
    setTopicLoading(true);
    setTopics([]);
    try {
      const cached = topicCacheRef.current[subject.subjectId];
      const raw =
        cached ??
        (await fetchAPI(
          `/api/questionbank/ai-questions/subjects/${subject.subjectId}/topics`,
          "GET",
        ));
      const items: SubjectTopic[] = Array.isArray(raw)
        ? raw
        : (raw as { data: SubjectTopic[] }).data;
      if (request !== topicRequest.current) return;
      topicCacheRef.current[subject.subjectId] = Array.isArray(items)
        ? items
        : [];
      setTopics(topicCacheRef.current[subject.subjectId]);
    } catch {
      if (request === topicRequest.current) {
        setShowTopicModal(false);
        setError(
          "세부 주제를 불러오지 못했어요. 다시 선택하거나 직접 입력해 주세요.",
        );
      }
    } finally {
      if (request === topicRequest.current) setTopicLoading(false);
    }
  };

  /** 토픽 선택 */
  const handleTopicSelect = (topic: SubjectTopic) => {
    setSelectedSubject(topicSubject);
    setSelectedTopic(topic);
    setSubjectHint(topic.name);
    setShowTopicModal(false);
  };

  const parsedCount = Number(questionCount);
  const isFormValid =
    selectedSubject &&
    selectedQuestionType &&
    Number.isInteger(parsedCount) &&
    parsedCount >= 1 &&
    parsedCount <= 20;

  /** 생성 상태 폴링 */
  const pollStatus = useCallback(
    async (taskId: number): Promise<GenerateStatusResponse> => {
      while (!abortRef.current) {
        const raw = await fetchAPI(
          `/api/questionbank/ai-questions/status/${taskId}`,
          "GET",
        );
        const status: GenerateStatusResponse = raw.data ?? raw;
        if (status.status === "COMPLETED" || status.status === "FAILED") {
          return status;
        }
        await new Promise((r) => setTimeout(r, POLL_INTERVAL));
      }
      throw new Error("취소됨");
    },
    [],
  );

  const handleGenerate = async () => {
    if (isLoading || !isFormValid || !selectedSubject || !selectedQuestionType)
      return;
    setIsLoading(true);
    setError(null);
    abortRef.current = false;

    try {
      // 1) AI 문제 생성 요청 (premium)
      const generateRaw = await fetchAPI(
        "/api/questionbank/ai-questions",
        "POST",
        {
          type: "premium",
          subjectId: selectedSubject.subjectId,
          questionType: selectedQuestionType,
          questionCount: parsedCount,
          subjectHint: subjectHint.trim(),
        },
      );
      const generateData = generateRaw.data ?? generateRaw;

      const taskId = generateData.taskId;
      if (!taskId)
        throw new Error("문제 생성 요청에서 taskId를 받지 못했습니다.");

      // 2) 생성 완료까지 폴링
      const finalStatus = await pollStatus(taskId);
      if (finalStatus.status === "FAILED") {
        throw new Error(
          finalStatus.errorMessage || "문제 생성에 실패했습니다.",
        );
      }

      if (abortRef.current) return;
      // 3) 퀴즈 세션 시작
      const resultRaw = await fetchAPI(
        `/api/questionbank/ai-questions/result/${taskId}`,
        "GET",
      );
      const resultQuestions: ServerQuestion[] =
        resultRaw.questions ?? resultRaw.data?.questions ?? resultRaw;
      const answerByQuestionId = new Map(
        (Array.isArray(resultQuestions) ? resultQuestions : []).map(
          (question) => [question.id, question],
        ),
      );

      const quizRaw = await startQuiz({
        type: "PREMIUM",
        taskId,
      });
      const quizData: QuizStartResponse = quizRaw.data ?? quizRaw;

      if (abortRef.current) return;
      // 4) 세션 초기화 → 풀이 화면 이동
      initSession({
        sessionId: quizData.sessionId,
        sourceType: "PREMIUM",
        title: `${selectedSubject.name} AI 생성 문제`,
        questions: quizData.questions.map((q) => {
          const answer = answerByQuestionId.get(q.id);
          const quizQuestion = q as typeof q & {
            answer?: string;
            correctAnswer?: string;
            explanation?: string | null;
          };

          return {
            id: q.id,
            questionType: q.type,
            passage: q.content,
            body: q.body,
            choices: mapChoices(q.choices),
            // This request generates a single selected subject; server labels may be stale.
            subject: selectedSubject.name,
            hint: q.hint,
            correctAnswer:
              answer?.answer ??
              quizQuestion.answer ??
              quizQuestion.correctAnswer,
            explanation:
              answer?.explanation ?? quizQuestion.explanation ?? undefined,
          };
        }),
      });
      router.push("/questionbank/solve");
    } catch (err: any) {
      if (!abortRef.current) {
        setError(err.message || "오류가 발생했습니다.");
      }
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="learning-brand-palette mx-auto flex h-dvh w-full max-w-app flex-col bg-background">
      <PracticeHeader
        title="주제로 문제 만들기"
        separator={false}
        rightSlot={
          <Link
            href="/"
            aria-label="홈으로"
            className="flex size-11 items-center justify-center rounded-lg text-muted-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand"
          >
            <House aria-hidden="true" className="size-5" />
          </Link>
        }
      />

      <div className="flex-1 overflow-y-auto px-6 py-4">
        {/* 과목 선택 */}
        <div className="mb-6">
          <h3 className={`mb-3 ${screenUI.sectionLabel}`}>과목 선택</h3>
          {Object.entries(subjects).map(([category, subs]) => (
            <div key={category} className="mb-4">
              <p className="mb-2 text-sm font-medium text-muted-foreground">
                {category}
              </p>
              <div className="flex flex-wrap gap-2">
                {subs.map((subject) => (
                  <React.Fragment key={subject.subjectId}>
                    <button
                      type="button"
                      aria-pressed={
                        selectedSubject?.subjectId === subject.subjectId
                      }
                      className={cn(
                        screenUI.choice,
                        "inline-flex items-center gap-1",
                        selectedSubject?.subjectId === subject.subjectId
                          ? screenUI.selected
                          : "text-muted-foreground",
                      )}
                      onClick={() => handleSubjectClick(subject)}
                    >
                      {subject.name}
                      {/* 토픽이 있는 과목에 셰브론 표시 */}
                      {topicCacheRef.current[subject.subjectId]?.length > 0 && (
                        <svg
                          width="14"
                          height="14"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        >
                          <polyline points="6 9 12 15 18 9" />
                        </svg>
                      )}
                    </button>
                    {/* 해당 과목이 선택되었고 토픽이 있으면 칩 옆에 표시 */}
                    {selectedSubject?.subjectId === subject.subjectId &&
                      selectedTopic && (
                        <span
                          className={`${screenUI.choice} ${screenUI.selected}`}
                        >
                          {selectedTopic.name.replace(/\s*\(.*?\)\s*/g, "")}
                        </span>
                      )}
                  </React.Fragment>
                ))}
              </div>
            </div>
          ))}
          {Object.keys(subjects).length === 0 && !error && (
            <LoadingIndicator
              label="과목 목록 로딩 중..."
              className="text-sm text-muted-foreground"
            />
          )}
        </div>

        {/* 문제 유형 선택 */}
        <div className="mb-6">
          <h3 className={`mb-3 ${screenUI.sectionLabel}`}>문제 유형</h3>
          <div className="flex flex-wrap gap-2">
            {QUESTION_TYPES.map((qt) => (
              <button
                key={qt.value}
                type="button"
                aria-pressed={selectedQuestionType === qt.value}
                className={cn(
                  screenUI.choice,
                  selectedQuestionType === qt.value
                    ? screenUI.selected
                    : "text-muted-foreground",
                )}
                onClick={() => setSelectedQuestionType(qt.value)}
              >
                {qt.label}
              </button>
            ))}
          </div>
        </div>

        {/* 문제 수 입력 */}
        <div className="mb-6">
          <label
            htmlFor="ai-question-count"
            className={`mb-3 block ${screenUI.sectionLabel}`}
          >
            문제 수
          </label>
          <input
            id="ai-question-count"
            type="number"
            min="1"
            max="20"
            value={questionCount}
            onChange={(e) => {
              const value = e.target.value;

              if (value === "") {
                setQuestionCount("");
                return;
              }

              const numericValue = Number(value);

              if (Number.isNaN(numericValue)) return;

              setQuestionCount(String(Math.min(20, numericValue)));
            }}
            className={screenUI.input}
            placeholder="문제 수를 입력하세요 (최대 20개)"
          />
        </div>

        <section className="mb-6 space-y-3">
          <div className="flex items-center justify-between gap-3">
            <label htmlFor="ai-topic" className={screenUI.sectionLabel}>
              세부 주제 (선택)
            </label>
            <button
              type="button"
              disabled={!selectedSubject}
              onClick={() => void openTopics()}
              className="min-h-11 text-xs font-semibold text-brand disabled:opacity-50"
            >
              주제 목록에서 선택
            </button>
          </div>
          <input
            id="ai-topic"
            value={subjectHint}
            maxLength={120}
            onChange={(e) => {
              setSubjectHint(e.target.value);
              setSelectedTopic(null);
            }}
            className={screenUI.input}
            placeholder="예: 약물 상호작용"
          />
          <p className="text-xs text-muted-foreground">
            비워두면 선택한 과목 전체에서 출제해요.
          </p>
          <Link
            href="/questionbank/generate/pdf"
            className="inline-flex min-h-11 items-center text-[13px] font-semibold text-brand"
          >
            PDF 학습자료로 만들기
          </Link>
        </section>

        {error && <p className="text-sm text-red-500">{error}</p>}
      </div>

      {/* 하단 버튼 */}
      <div className="flex-shrink-0 px-6 pb-[calc(1.5rem+env(safe-area-inset-bottom))]">
        <SolidButton
          content="문제 생성"
          className={`${screenUI.primary} h-12`}
          disabled={!isFormValid || isLoading}
          variant={isFormValid && !isLoading ? "brand" : "disabled"}
          onClick={handleGenerate}
        />
        <AiContentNotice />
      </div>
      {isLoading && <LoadingOverlay />}

      {/* 토픽 선택 모달 */}
      <SubjectTopicModal
        isOpen={showTopicModal}
        subjectName={topicSubject?.name ?? ""}
        topics={topics}
        loading={topicLoading}
        onSelect={handleTopicSelect}
        onClose={() => setShowTopicModal(false)}
      />
    </div>
  );
};

export default PremiumPage;
