"use client";

import { forwardRef, type ComponentPropsWithoutRef } from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

export { default as StudySubjectPicker } from "./StudySubjectPicker";

const scopeFocusProps: Pick<
  ComponentPropsWithoutRef<"button">,
  "onPointerDown" | "onKeyDown" | "onBlur"
> = {
  onPointerDown(event) {
    event.currentTarget.dataset.pointerFocus = "true";
  },
  onKeyDown(event) {
    delete event.currentTarget.dataset.pointerFocus;
  },
  onBlur(event) {
    delete event.currentTarget.dataset.pointerFocus;
  },
};

type ScopeOptionProps = ComponentPropsWithoutRef<"button"> & {
  selected: boolean;
};

export const StudyScopeOption = forwardRef<HTMLButtonElement, ScopeOptionProps>(
  function StudyScopeOption({ selected, className, children, ...props }, ref) {
    return (
      <button
        {...scopeFocusProps}
        {...props}
        ref={ref}
        type="button"
        aria-pressed={selected}
        className={cn(
          "min-h-11 rounded-lg px-3 py-2 text-sm font-medium focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand disabled:opacity-40 [&:focus[data-pointer-focus]]:outline-0",
          selected
            ? "bg-brandSecondary text-brand dark:bg-brand/15 dark:text-primary-800"
            : "text-muted-foreground enabled:hover:text-foreground",
          className,
        )}
      >
        {children}
      </button>
    );
  },
);

export const StudyScopeTag = forwardRef<
  HTMLButtonElement,
  ComponentPropsWithoutRef<"button">
>(function StudyScopeTag({ className, children, ...props }, ref) {
  return (
    <button
      {...scopeFocusProps}
      {...props}
      ref={ref}
      type="button"
      className={cn(
        "flex min-h-11 min-w-0 max-w-full items-center rounded-[8px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand disabled:opacity-40 [&:focus[data-pointer-focus]]:outline-0",
        className,
      )}
    >
      <span className="flex items-center gap-1 rounded-[8px] bg-brandSecondary px-3 py-1.5 text-xs font-semibold leading-5 text-brand dark:bg-brand/15 dark:text-primary-800">
        {children}
        <ChevronDown aria-hidden="true" className="size-3.5 shrink-0" />
      </span>
    </button>
  );
});
