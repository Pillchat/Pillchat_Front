"use client";
import { PracticeHeader } from "@/components/molecules/PracticeHeader";
import EntryButton from "./_components/EntryButton";
import LearningSourceIcon from "@/components/learning/LearningSourceIcon";
import { useRouter } from "@/lib/navigation";
import { AppShell } from "@/components/molecules/AppShell";
import { Flashcards } from "@/components/home/icons";
import PracticeResume from "@/components/learning/PracticeResume";
import RecentLearning from "@/components/learning/RecentLearning";
import { screenUI } from "@/components/ui/screen-styles";

export default function QuestionBankPage() {
  const router = useRouter();
  return (
    <AppShell className="learning-brand-palette">
      <PracticeHeader
        title="문제 풀기"
        showBackButton={false}
        separator={false}
      />
      <main className={`${screenUI.content} space-y-7`}>
        <PracticeResume />
        <section aria-labelledby="practice-options">
          <h2 id="practice-options" className={screenUI.sectionLabel}>
            나에게 맞는 방식으로 시작해요
          </h2>
          <p className="sr-only">
            학습 형태 · 이미 푼 문제는 제외되고 틀린 문제는 약점공략에 쌓여요.
          </p>
          <div className="mt-1">
            {(
              [
                [
                  "전문검수문제",
                  "과목과 세부주제를 골라 새 문제를 풀어요",
                  "/questionbank/handcrafted",
                  "HANDCRAFTED",
                ],
                [
                  "AI 생성 문제",
                  "주제나 학습자료로 문제를 만들어요",
                  "/questionbank/generate",
                  "AI",
                ],
                [
                  "CBT 형태로 학습하기",
                  "실전처럼 연습하고 결과를 확인해요",
                  "/learning/cbt",
                  "CBT",
                ],
              ] as const
            ).map(([title, subtitle, path, source]) => (
              <EntryButton
                key={path}
                title={title}
                subtitle={subtitle}
                icon={<LearningSourceIcon source={source} />}
                onClick={() => router.push(path)}
              />
            ))}
          </div>
        </section>
        <section aria-labelledby="memory-options">
          <h2 id="memory-options" className={screenUI.sectionLabel}>
            암기 학습도 가볍게
          </h2>
          <div className="mt-1">
            <EntryButton
              title="AI 플래시카드"
              subtitle="카드를 넘기며 핵심 내용을 기억해요"
              icon={
                <Flashcards
                  aria-hidden="true"
                  className="size-6 shrink-0 text-brand"
                />
              }
              onClick={() => router.push("/flashcards")}
            />
          </div>
        </section>
        <RecentLearning />
      </main>
    </AppShell>
  );
}
