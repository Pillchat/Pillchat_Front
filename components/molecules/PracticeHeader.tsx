"use client";

import type { ReactNode } from "react";
import { ArrowLeft } from "lucide-react";

import { useRouter } from "@/lib/navigation";
import { cn } from "@/lib/utils";

interface PracticeHeaderProps {
  title: string;
  subtitle?: string;
  onBack?: () => void;
  backHref?: string;
  showBackButton?: boolean;
  rightSlot?: ReactNode;
  separator?: boolean;
  className?: string;
}

export function PracticeHeader({
  title,
  subtitle,
  onBack,
  backHref,
  showBackButton = true,
  rightSlot,
  separator = true,
  className,
}: PracticeHeaderProps) {
  const router = useRouter();

  const handleBack = () => {
    if (onBack) {
      onBack();
      return;
    }

    if (backHref) {
      router.push(backHref);
      return;
    }

    router.back();
  };

  return (
    <header
      className={cn(
        "sticky top-0 z-30 grid min-h-[calc(4rem+env(safe-area-inset-top))] shrink-0 grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2 bg-white px-4 pb-2 pt-[calc(0.5rem+env(safe-area-inset-top))] md:px-8",
        separator && "border-b border-gray-200",
        className,
      )}
    >
      {showBackButton ? (
        <button
          type="button"
          onClick={handleBack}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-foreground hover:bg-gray-100"
          aria-label="이전 화면"
        >
          <ArrowLeft className="h-5 w-5" aria-hidden="true" />
        </button>
      ) : (
        <div aria-hidden="true" className="size-10 shrink-0" />
      )}

      <div className="min-w-0 text-center">
        <p className="text-sm font-bold text-foreground">{title}</p>
        {subtitle && (
          <p className="text-xs text-muted-foreground">{subtitle}</p>
        )}
      </div>

      <div className="flex h-10 min-w-10 shrink-0 items-center justify-center">
        {rightSlot}
      </div>
    </header>
  );
}
