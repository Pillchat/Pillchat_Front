import type { ReactNode } from "react";
import { ChevronRight } from "lucide-react";
import { screenUI } from "@/components/ui/screen-styles";

interface option {
  iconSrc?: string;
  icon?: ReactNode;
  title: string;
  description?: string;
  textColor?: string;
  onClick?: () => void;
}

export function SystemField({
  iconSrc,
  icon,
  title,
  description,
  textColor = "text-foreground",
  onClick,
}: option) {
  const normalizedIconSrc = iconSrc?.startsWith("/") ? iconSrc : `/${iconSrc}`;

  return (
    <button type="button" className={screenUI.row} onClick={onClick}>
      <span aria-hidden="true" className={screenUI.icon}>
        {icon ||
          (iconSrc && (
            <img
              src={normalizedIconSrc}
              alt=""
              className="size-7 object-contain"
            />
          ))}
      </span>
      <div className="min-w-0 flex-1">
        <p
          className={`text-[15px] font-semibold leading-[22px] tracking-[-0.3px] ${textColor}`}
        >
          {title}
        </p>
        {description && (
          <p className={screenUI.rowDescription}>{description}</p>
        )}
      </div>
      <ChevronRight
        aria-hidden="true"
        className="size-[18px] text-muted-foreground"
        strokeWidth={1.5}
      />
    </button>
  );
}
