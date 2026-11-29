"use client";

import { FC, ReactNode } from "react";
import { ChevronRight } from "lucide-react";
import { screenUI } from "@/components/ui/screen-styles";

interface EntryButtonProps {
  icon: ReactNode;
  title: string;
  subtitle: ReactNode;
  onClick?: () => void;
}

const EntryButton: FC<EntryButtonProps> = ({
  icon,
  title,
  subtitle,
  onClick,
}) => {
  const isDisabled = !onClick;

  return (
    <button
      className={`${screenUI.row} disabled:cursor-default disabled:opacity-50`}
      onClick={onClick}
      disabled={isDisabled}
      aria-disabled={isDisabled}
      type="button"
    >
      <span aria-hidden="true" className={screenUI.icon}>
        {icon}
      </span>
      <div className="min-w-0 flex-1">
        <p className={screenUI.rowTitle}>{title}</p>
        <p className={screenUI.rowDescription}>{subtitle}</p>
      </div>
      <ChevronRight
        aria-hidden="true"
        className="size-[18px] text-muted-foreground"
        strokeWidth={1.5}
      />
    </button>
  );
};

export default EntryButton;
