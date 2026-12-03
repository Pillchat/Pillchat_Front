import TutorialGate from "@/components/learning/TutorialGate";
import LearningWorkspace from "@/components/learning/LearningWorkspace";
import LegacyPractice from "./_components/LegacyPractice";
import HandcraftedPassGate from "./_components/HandcraftedPassGate";
import { MEMBERSHIP_CHECKOUT_ENABLED } from "@/constants/membership";
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ mode?: string; attempt?: string }>;
}) {
  const { mode, attempt } = await searchParams;
  if (mode === "sample")
    return (
      <>
        <p className="bg-amber-50 p-3 text-sm">
          체험용 예제입니다. 학습 기록은 서버에 저장되지 않습니다.
        </p>
        <TutorialGate kind="handcrafted">
          <LegacyPractice />
        </TutorialGate>
      </>
    );
  const workspace = <LearningWorkspace source="HANDCRAFTED" />;
  return MEMBERSHIP_CHECKOUT_ENABLED && !attempt ? (
    <HandcraftedPassGate>{workspace}</HandcraftedPassGate>
  ) : (
    workspace
  );
}
