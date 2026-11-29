import { CalendarCheck, DailyQuestions } from "./icons";

// Match the bottom navigation's single-color fill and 1.5px stroke.
export default function HomeEventIcon({
  kind,
}: {
  kind: "attendance" | "quiz";
}) {
  return kind === "attendance" ? (
    <CalendarCheck
      aria-hidden="true"
      strokeWidth={1.5}
      className="size-6 shrink-0 fill-current [&_path:last-child]:stroke-background [&_path:nth-of-type(3)]:stroke-background [&_path]:fill-none"
    />
  ) : (
    <DailyQuestions aria-hidden="true" className="size-6 shrink-0" />
  );
}
