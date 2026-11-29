"use client";

import { useAtomValue, useSetAtom } from "jotai";
import {
  progressLabelAtom,
  currentQuestionAtom,
  quizSessionAtom,
  prevQuestionAtom,
} from "@/store/quizSession";
import { FC, useEffect, useState } from "react";
import { cn } from "@/lib/utils";
import { QuestionBookmark } from "@/components/learning/QuestionBookmark";

const QuizProgressBar: FC = () => {
  const session = useAtomValue(quizSessionAtom);
  const progressLabel = useAtomValue(progressLabelAtom);
  const currentQuestion = useAtomValue(currentQuestionAtom);
  const movePrevQuestion = useSetAtom(prevQuestionAtom);
  const [showHint, setShowHint] = useState(false);
  const canMovePrev = (session?.currentIndex ?? 0) > 0;

  useEffect(() => {
    setShowHint(false);
  }, [currentQuestion?.id]);

  return (
    <div className="flex-shrink-0">
      {/* 진행도 + 액션 */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-6 py-3">
        <span className="shrink-0 text-sm font-semibold text-foreground">
          {progressLabel}
        </span>
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => movePrevQuestion()}
            disabled={!canMovePrev}
            className={cn(
              "rounded-lg px-3 py-1.5 text-xs font-medium transition-colors",
              canMovePrev
                ? "bg-brand text-white"
                : "cursor-not-allowed bg-gray-50 text-gray-300",
            )}
          >
            이전 문제
          </button>

          {/* 힌트 버튼 */}
          {currentQuestion?.hint && (
            <button
              onClick={() => setShowHint(!showHint)}
              className={cn(
                "rounded-lg px-3 py-1.5 text-xs font-medium transition-colors",
                showHint
                  ? "bg-brand text-white"
                  : "bg-gray-100 text-muted-foreground",
              )}
            >
              힌트 보기
            </button>
          )}

          {/* 북마크 토글 */}
          {currentQuestion && (
            <QuestionBookmark
              source="AI"
              questionId={String(currentQuestion.id)}
              compact
            />
          )}
        </div>
      </div>

      {/* 힌트 영역 */}
      {showHint && currentQuestion?.hint && (
        <div className="mx-6 mb-3 rounded-lg bg-amber-50 px-4 py-3 text-sm text-amber-800">
          {currentQuestion.hint}
        </div>
      )}
    </div>
  );
};

export default QuizProgressBar;
