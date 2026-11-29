import {
  forwardRef,
  useId,
  type ComponentPropsWithoutRef,
  type ReactNode,
} from "react";
import { cn } from "@/lib/utils";
import { homeUI } from "./styles";

type Props = Omit<ComponentPropsWithoutRef<"button">, "title" | "children"> & {
  title: string;
  titleId?: string;
  titleClassName?: string;
  description: ReactNode;
  icon: ReactNode;
  action: string;
  primary?: boolean;
};

const HomeFeatureAction = forwardRef<HTMLButtonElement, Props>(
  function HomeFeatureAction(
    {
      title,
      titleId,
      titleClassName,
      description,
      icon,
      action,
      primary = false,
      className,
      ...buttonProps
    },
    ref,
  ) {
    const descriptionId = `${useId()}-description`;
    return (
      <div className="grid min-h-[88px] grid-cols-[36px_minmax(0,1fr)_72px] items-center gap-3 py-3.5">
        <span
          aria-hidden="true"
          className="flex size-9 items-center justify-center text-brand [&_svg]:size-7"
        >
          {icon}
        </span>
        <div className="min-w-0 break-words">
          <p
            id={titleId}
            className={cn(
              "text-[15px] font-semibold leading-[22px] tracking-[-0.3px] text-foreground",
              titleClassName,
            )}
          >
            {title}
          </p>
          <p
            id={descriptionId}
            className="mt-1 text-xs leading-[18px] text-muted-foreground"
          >
            {description}
          </p>
        </div>
        <button
          ref={ref}
          type="button"
          aria-label={`${title}, ${action}`}
          aria-describedby={descriptionId}
          {...buttonProps}
          className={cn(
            homeUI.compactButton,
            primary ? "bg-brand text-brand-foreground" : homeUI.secondaryButton,
            className,
          )}
        >
          {action}
        </button>
      </div>
    );
  },
);

export default HomeFeatureAction;
