"use client";

import { FileText, Sparkles } from "@/components/home/icons";
import AiContentNotice from "@/components/learning/AiContentNotice";
import { LearningBetaNotice } from "@/components/learning/LearningBetaNotice";
import { AppShell } from "@/components/molecules/AppShell";
import { PracticeHeader } from "@/components/molecules/PracticeHeader";
import EntryButton from "../_components/EntryButton";
import { screenUI } from "@/components/ui/screen-styles";
import { useRouter } from "@/lib/navigation";

export default function GeneratePage() {
  const router = useRouter();

  return (
    <AppShell
      className="learning-brand-palette"
      bottomNav={false}
      bottomSpacing="none"
    >
      <PracticeHeader
        title="AI 문제 생성"
        backHref="/questionbank"
        separator={false}
      />
      <main className={`${screenUI.content} space-y-6`}>
        <div>
          <h1 className={screenUI.title}>어떤 내용으로 문제를 만들까요?</h1>
          <p className={screenUI.description}>
            공부할 주제를 정하거나 PDF 학습자료를 올려 주세요.
          </p>
        </div>
        <div className="space-y-1">
          <div>
            <EntryButton
              icon={
                <Sparkles
                  aria-hidden="true"
                  className="size-7 shrink-0 text-brand"
                />
              }
              title="주제로 만들기"
              subtitle="과목을 고르고 세부 주제를 직접 입력해요"
              onClick={() => router.push("/questionbank/premium")}
            />
          </div>
          <div>
            <EntryButton
              icon={
                <FileText
                  aria-hidden="true"
                  className="size-7 shrink-0 text-brand"
                />
              }
              title="PDF로 만들기"
              subtitle="강의자료나 정리한 PDF로 문제를 만들어요"
              onClick={() => router.push("/questionbank/generate/pdf")}
            />
          </div>
        </div>
        <LearningBetaNotice />
        <AiContentNotice />
      </main>
    </AppShell>
  );
}
