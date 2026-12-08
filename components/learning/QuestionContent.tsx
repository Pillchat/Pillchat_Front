import type { ComponentProps } from "react";
import {
  usableQuestionBody,
  type QuestionBody,
} from "@/lib/learning/questionContent";

export function QuestionDetails({
  context,
  material,
  id,
  textClassName = "text-base leading-7",
}: Pick<QuestionBody, "context" | "material"> & {
  id?: string;
  textClassName?: string;
}) {
  if (!context?.trim() && !material?.trim()) return null;
  return (
    <div id={id} className="space-y-3">
      {context?.trim() && (
        <p
          data-question-content="context"
          className={`whitespace-pre-wrap break-words font-normal text-foreground ${textClassName}`}
        >
          {context}
        </p>
      )}
      {material?.trim() && (
        <p
          data-question-content="reference"
          className={`whitespace-pre-wrap break-words rounded-xl bg-muted/50 px-4 py-3 font-normal text-foreground ${textClassName}`}
        >
          {material}
        </p>
      )}
    </div>
  );
}

export function QuestionContent({
  stem,
  referenceContent,
  body,
  prefix,
  heading: Heading = "h1",
  headingProps,
  textClassName = "text-base leading-7",
  referencePosition = "before",
}: {
  stem: string;
  referenceContent?: string | null;
  body?: QuestionBody | null;
  prefix?: string;
  heading?: "h1" | "h2" | "h3";
  headingProps?: Pick<ComponentProps<"h1">, "id" | "ref" | "tabIndex">;
  textClassName?: string;
  referencePosition?: "before" | "after";
}) {
  const structured = usableQuestionBody(body);
  const material = structured ? structured.material : referenceContent;
  const details = (
    <QuestionDetails
      context={structured?.context}
      material={material}
      id={headingProps?.id && `${headingProps.id}-details`}
      textClassName={textClassName}
    />
  );
  const detailsBefore = structured || referencePosition === "before";
  return (
    <div className="space-y-3">
      {detailsBefore && details}
      <Heading
        {...headingProps}
        aria-describedby={
          headingProps?.id && (structured?.context?.trim() || material?.trim())
            ? `${headingProps.id}-details`
            : undefined
        }
        data-question-content={structured ? "prompt" : "original"}
        className={`whitespace-pre-wrap break-words text-foreground focus:outline-none ${textClassName} ${structured ? "font-bold" : "font-normal"}`}
      >
        {prefix}
        {structured?.question ?? stem}
      </Heading>
      {!detailsBefore && details}
    </div>
  );
}
