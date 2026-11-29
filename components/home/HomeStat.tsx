import { cn } from "@/lib/utils";
import { homeUI } from "./styles";

export default function HomeStat({
  label,
  value,
  unit,
  accent = false,
  small = false,
}: {
  label: string;
  value?: number;
  unit: string;
  accent?: boolean;
  small?: boolean;
}) {
  return (
    <dl className="min-w-0">
      <dt className="text-[13px] leading-5 text-muted-foreground">{label}</dt>
      <dd
        className={cn(
          "mt-1 flex items-baseline gap-1 tabular-nums",
          accent && value != null && homeUI.accent,
        )}
      >
        <strong
          className={cn(
            "font-bold tracking-[-1px]",
            small ? "text-[29px] leading-[39px]" : "text-[37px] leading-[46px]",
          )}
        >
          {value ?? "–"}
        </strong>
        {value != null && <span className="text-base font-medium">{unit}</span>}
      </dd>
    </dl>
  );
}
