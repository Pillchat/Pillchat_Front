import { BookOpen, Monitor, Sparkles } from "@/components/home/icons";
import type { ReviewSource } from "@/types/review";

const icons = { HANDCRAFTED: BookOpen, AI: Sparkles, CBT: Monitor };

export default function LearningSourceIcon({
  source,
  className = "size-6 shrink-0 text-brand",
}: {
  source: ReviewSource;
  className?: string;
}) {
  const Icon = icons[source];
  return <Icon aria-hidden="true" className={className} />;
}
