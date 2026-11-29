import { questionTextParts } from "@/lib/learning/questionContent";

export function QuestionContent({
  stem,
  referenceContent,
  heading: Heading = "h1",
  referencePosition = "before",
}: {
  stem: string;
  referenceContent?: string | null;
  heading?: "h1" | "h2" | "h3";
  referencePosition?: "before" | "after";
}) {
  const parts = questionTextParts(stem);
  const firstPrompt = parts.findIndex((part) => part.kind === "prompt");
  const reference = referenceContent ? (
    <p
      data-question-content="reference"
      className="whitespace-pre-wrap break-words text-sm font-normal leading-6 text-muted-foreground"
    >
      {referenceContent}
    </p>
  ) : null;
  return (
    <div className="space-y-4">
      {referencePosition === "before" && reference}
      {parts.map((part, index) => {
        if (part.kind === "reference")
          return (
            <p
              key={index}
              data-question-content="reference"
              className="whitespace-pre-wrap break-words text-sm font-normal leading-6 text-muted-foreground"
            >
              {part.text}
            </p>
          );
        const Tag = index === firstPrompt ? Heading : "p";
        return (
          <Tag
            key={index}
            data-question-content="prompt"
            className="whitespace-pre-wrap break-words text-base font-normal leading-7 text-foreground"
          >
            {part.text}
          </Tag>
        );
      })}
      {referencePosition === "after" && reference}
    </div>
  );
}
