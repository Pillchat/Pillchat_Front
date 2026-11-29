import { Megaphone } from "lucide-react";

export function LearningBetaNotice() {
  return (
    <aside
      aria-label="베타테스트 안내"
      className="flex items-center gap-2 py-2 text-xs leading-5 text-muted-foreground"
    >
      <Megaphone
        aria-hidden="true"
        className="size-4 shrink-0"
        strokeWidth={1.5}
      />
      <span>현재 이 기능은 베타테스트 중입니다.</span>
    </aside>
  );
}
