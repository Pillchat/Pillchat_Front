import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export default function HomeShortcut({
  title,
  description,
  icon,
  onClick,
  className,
}: {
  title: string;
  description: string;
  icon: ReactNode;
  onClick: () => void;
  className?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "grid min-h-20 min-w-0 grid-cols-[24px_minmax(0,1fr)] content-start items-center gap-x-2 gap-y-2.5 py-2 text-left focus-visible:rounded focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary active:opacity-75",
        className,
      )}
    >
      <span
        aria-hidden="true"
        className="flex size-6 items-center justify-center text-brand [&>svg]:size-6"
      >
        {icon}
      </span>
      <span className="min-w-0 text-base font-semibold leading-6 tracking-[-0.4px]">
        {title}
      </span>
      <span className="col-span-2 block break-keep text-[13px] leading-5 text-muted-foreground">
        {description}
      </span>
    </button>
  );
}
