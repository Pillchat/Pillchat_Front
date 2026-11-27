import type { ReactNode } from "react";

export default function HomeShortcut({
  title,
  description,
  icon,
  onClick,
}: {
  title: string;
  description: string;
  icon: ReactNode;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="grid min-h-20 min-w-0 grid-cols-[23px_minmax(0,1fr)] content-start items-center gap-x-2 gap-y-2 py-2 text-left focus-visible:rounded focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary [&>svg]:size-[23px] [&>svg]:fill-current [&>svg]:stroke-[1.5] [&>svg]:text-brand"
    >
      {icon}
      <span className="min-w-0 text-[15px] font-semibold leading-6 tracking-[-0.4px]">
        {title}
      </span>
      <span className="col-span-2 block break-keep text-xs leading-[19px] text-muted-foreground">
        {description}
      </span>
    </button>
  );
}
