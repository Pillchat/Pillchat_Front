"use client";

import { usePointerAwareFocus } from "@/hooks/usePointerAwareFocus";

import { useEffect, useId, useRef, useState } from "react";
import {
  StudyScopeOption,
  StudyScopeTag,
  StudySubjectPicker,
} from "@/components/learning/practice/StudySelectionControls";

export type PreviewScopeSelection = {
  subject: string;
  chapters: string[] | "all" | null;
};

export default function HomePreviewScope({
  value,
  subjects,
  chapters,
  selectedChapters,
  onChange,
}: {
  value: PreviewScopeSelection;
  subjects: string[];
  chapters: string[];
  selectedChapters: string[];
  onChange: (value: PreviewScopeSelection) => void;
}) {
  const { restoreFocus } = usePointerAwareFocus();
  const id = useId();
  const labelId = `${id}-label`;
  const optionsId = `${id}-options`;
  const [editing, setEditing] = useState(false);
  const optionsRef = useRef<HTMLDivElement>(null);
  const tagRef = useRef<HTMLButtonElement>(null);
  const focusAfterChange = useRef(false);
  const chosen = value.chapters !== null && selectedChapters.length > 0;
  const allSelected = chosen && value.chapters === "all";
  const selectedLabel = allSelected
    ? "전체 단원"
    : selectedChapters.length > 1
      ? `${selectedChapters[0]} 외 ${selectedChapters.length - 1}개`
      : selectedChapters[0];

  useEffect(() => {
    if (!focusAfterChange.current) return;
    const target =
      chosen && !editing
        ? tagRef.current
        : (optionsRef.current?.querySelector<HTMLButtonElement>(
            'button[aria-pressed="true"]:not(:disabled)',
          ) ??
          optionsRef.current?.querySelector<HTMLButtonElement>(
            "button:not(:disabled)",
          ));
    restoreFocus(target ?? null);
    focusAfterChange.current = false;
  }, [chosen, editing, value.subject, value.chapters, restoreFocus]);

  return (
    <div className="space-y-5">
      <StudySubjectPicker
        id={`${id}-subject`}
        value={value.subject}
        selectedName={value.subject}
        description={`${chapters.length}개 단원`}
        options={subjects.map((subject) => ({
          value: subject,
          label: subject,
        }))}
        disabled={!subjects.length}
        onValueChange={(subject) => {
          focusAfterChange.current = true;
          setEditing(false);
          onChange({ subject, chapters: null });
        }}
      />

      <section aria-labelledby={labelId}>
        <div className="flex min-h-11 flex-wrap items-center gap-x-2 gap-y-1">
          <span
            id={labelId}
            className="text-[13px] font-medium text-muted-foreground"
          >
            학습 범위
          </span>
          {chosen && !editing && (
            <StudyScopeTag
              ref={tagRef}
              aria-label={`단원 변경, 선택한 범위 ${selectedLabel}`}
              aria-controls={optionsId}
              onClick={() => {
                focusAfterChange.current = true;
                setEditing(true);
              }}
            >
              {selectedLabel}
            </StudyScopeTag>
          )}
        </div>
        <div
          id={optionsId}
          ref={optionsRef}
          role="group"
          aria-label="단원 선택"
          className={
            chosen && !editing ? "hidden" : "mt-1 flex flex-wrap gap-1.5"
          }
        >
          {[
            { name: "전체 단원", chapters: "all" as const },
            ...chapters.map((name) => ({ name, chapters: [name] })),
          ].map((option) => (
            <StudyScopeOption
              key={option.name}
              selected={
                option.chapters === "all"
                  ? allSelected
                  : chosen &&
                    !allSelected &&
                    selectedChapters.includes(option.name)
              }
              disabled={!chapters.length}
              onClick={() => {
                focusAfterChange.current = true;
                setEditing(false);
                onChange({ ...value, chapters: option.chapters });
              }}
            >
              {option.name}
            </StudyScopeOption>
          ))}
        </div>
      </section>
    </div>
  );
}
