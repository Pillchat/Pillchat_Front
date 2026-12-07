"use client";

import { useId, useRef, useState, type ReactNode } from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { BookOpen, Check, ChevronDown, Search, X } from "lucide-react";
import {
  Dialog,
  DialogClose,
  DialogDescription,
  DialogOverlay,
  DialogPortal,
  DialogTitle,
} from "@/components/ui/dialog";
import { usePointerAwareFocus } from "@/hooks/usePointerAwareFocus";
import { cn } from "@/lib/utils";

type SubjectOption = {
  value: string;
  label: string;
  detail?: string;
  group?: string;
  disabled?: boolean;
};

type Props = {
  id: string;
  value: string;
  selectedName: string;
  description?: ReactNode;
  options: SubjectOption[];
  disabled?: boolean;
  onValueChange: (value: string) => void;
  "aria-describedby"?: string;
};

const focusStyle =
  "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand [&:focus[data-pointer-focus]]:outline-0";
const normalize = (text: string) => text.replace(/\s/g, "").toLocaleLowerCase();

export default function StudySubjectPicker({
  id,
  value,
  selectedName,
  description,
  options,
  disabled,
  onValueChange,
  "aria-describedby": describedBy,
}: Props) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [showUnavailable, setShowUnavailable] = useState(false);
  const { focusProps, restoreFocus } = usePointerAwareFocus();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const unavailableId = useId();
  const query = normalize(search);
  const matches = options.filter((option) =>
    normalize(`${option.label} ${option.group ?? ""}`).includes(query),
  );
  const available = matches.filter((option) => !option.disabled);
  const unavailable = matches.filter((option) => option.disabled);
  const groups = available.reduce<Record<string, SubjectOption[]>>(
    (result, option) => {
      (result[option.group ?? ""] ??= []).push(option);
      return result;
    },
    {},
  );

  function changeOpen(next: boolean) {
    setOpen(next);
    if (next) {
      setSearch("");
      setShowUnavailable(false);
    }
  }

  function renderOption(option: SubjectOption) {
    const selected = value === option.value;
    return (
      <button
        key={option.value}
        {...focusProps}
        type="button"
        disabled={option.disabled}
        aria-pressed={selected}
        onClick={() => {
          if (value !== option.value) onValueChange(option.value);
          changeOpen(false);
        }}
        className={cn(
          "flex min-h-14 w-full items-center gap-3 rounded-lg px-3 py-3 text-left disabled:cursor-default disabled:text-muted-foreground",
          focusStyle,
          selected && !option.disabled
            ? "bg-brandSecondary text-brand dark:bg-brand/15"
            : "text-foreground enabled:hover:bg-muted/50",
        )}
      >
        <span className="min-w-0 flex-1 break-words text-[15px] font-medium leading-6">
          {option.label}
        </span>
        {option.detail && (
          <span className="shrink-0 text-xs tabular-nums text-muted-foreground">
            {option.detail}
          </span>
        )}
        <Check
          aria-hidden="true"
          className={cn(
            "size-[18px] shrink-0 text-brand",
            !selected && "invisible",
          )}
        />
      </button>
    );
  }

  return (
    <div>
      <span className="text-[13px] font-medium text-muted-foreground">
        과목
      </span>
      <Dialog open={open} onOpenChange={changeOpen}>
        <button
          key="subject-trigger"
          {...focusProps}
          id={id}
          ref={triggerRef}
          type="button"
          disabled={disabled}
          aria-label={`과목 변경, 현재 ${selectedName}`}
          aria-describedby={describedBy}
          aria-haspopup="dialog"
          aria-expanded={open}
          onClick={() => changeOpen(true)}
          className={cn(
            "mt-1 flex min-h-14 w-full items-center gap-3 rounded-md px-3 text-left disabled:cursor-default disabled:opacity-50",
            focusStyle,
          )}
        >
          <BookOpen
            aria-hidden="true"
            strokeWidth={1.5}
            className="size-7 shrink-0 fill-current text-brand"
          />
          <span className="min-w-0 flex-1 py-1.5">
            <span className="block break-words text-base font-semibold leading-6 tracking-[-0.3px]">
              {selectedName}
            </span>
            {description && (
              <span className="mt-0.5 block text-xs leading-[18px] text-muted-foreground">
                {description}
              </span>
            )}
          </span>
          <ChevronDown
            aria-hidden="true"
            className="size-[18px] shrink-0 text-muted-foreground"
          />
        </button>
        <DialogPortal key="subject-portal">
          <DialogOverlay key="subject-overlay" className="bg-black/35" />
          <DialogPrimitive.Content
            key="subject-content"
            data-app-dialog
            className="learning-brand-palette fixed inset-x-0 bottom-0 z-50 mx-auto flex max-h-[min(80dvh,40rem)] w-full max-w-lg flex-col rounded-t-3xl bg-background px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-2 outline-none sm:inset-x-auto sm:bottom-auto sm:left-1/2 sm:top-1/2 sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-2xl"
            onOpenAutoFocus={(event) => {
              event.preventDefault();
              titleRef.current?.focus({ preventScroll: true });
            }}
            onCloseAutoFocus={(event) => {
              event.preventDefault();
              restoreFocus(triggerRef.current);
            }}
          >
            <div
              aria-hidden="true"
              className="mx-auto mb-1 h-1 w-8 shrink-0 rounded-full bg-muted sm:hidden"
            />
            <div className="flex min-h-14 shrink-0 items-center justify-between gap-3">
              <DialogTitle
                ref={titleRef}
                tabIndex={-1}
                className="text-lg font-semibold tracking-[-0.3px] outline-none"
              >
                과목을 골라주세요
              </DialogTitle>
              <DialogClose
                {...focusProps}
                aria-label="과목 선택 닫기"
                className={cn(
                  "-mr-2 flex size-11 shrink-0 items-center justify-center rounded-lg text-muted-foreground",
                  focusStyle,
                )}
              >
                <X aria-hidden="true" className="size-5" />
              </DialogClose>
            </div>
            <DialogDescription className="sr-only">
              과목을 검색하거나 목록에서 선택하세요. 문항이 없는 과목은 준비
              중인 과목에서 확인할 수 있어요.
            </DialogDescription>
            <label className="mb-3 mt-1 flex shrink-0 items-center gap-2 rounded-lg bg-muted/60 px-3 focus-within:ring-2 focus-within:ring-brand">
              <Search
                aria-hidden="true"
                className="size-[18px] shrink-0 text-muted-foreground"
              />
              <span className="sr-only">과목 검색</span>
              <input
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="과목 검색"
                className="h-11 min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-muted-foreground"
              />
              {search && (
                <button
                  type="button"
                  aria-label="검색어 지우기"
                  onClick={() => setSearch("")}
                  className="-mr-2 flex size-11 items-center justify-center rounded-lg text-muted-foreground"
                >
                  <X aria-hidden="true" className="size-4" />
                </button>
              )}
            </label>
            <div className="min-h-0 overflow-y-auto overscroll-contain px-0.5 pb-1">
              <div role="group" aria-label="과목 선택" className="space-y-3">
                {Object.entries(groups).map(([group, items]) => (
                  <div key={group}>
                    {group && (
                      <h3 className="px-3 pb-1 pt-2 text-xs font-medium text-muted-foreground">
                        {group}
                      </h3>
                    )}
                    <div className="space-y-1">{items.map(renderOption)}</div>
                  </div>
                ))}
              </div>
              {!available.length && (
                <p
                  role="status"
                  className="px-3 py-6 text-center text-sm text-muted-foreground"
                >
                  {query
                    ? "선택 가능한 검색 결과가 없어요."
                    : "아직 학습 가능한 과목이 없어요."}
                </p>
              )}
              {unavailable.length > 0 && (
                <div className="mt-3">
                  <button
                    {...focusProps}
                    type="button"
                    aria-expanded={showUnavailable}
                    aria-controls={unavailableId}
                    onClick={() => setShowUnavailable(!showUnavailable)}
                    className={cn(
                      "flex min-h-11 w-full items-center justify-between gap-2 rounded-lg px-3 text-xs font-medium text-muted-foreground",
                      focusStyle,
                    )}
                  >
                    준비 중인 과목 {unavailable.length}개
                    <ChevronDown
                      aria-hidden="true"
                      className={cn(
                        "size-4 shrink-0 transition-transform",
                        showUnavailable && "rotate-180",
                      )}
                    />
                  </button>
                  {showUnavailable && (
                    <div
                      id={unavailableId}
                      role="group"
                      aria-label="준비 중인 과목"
                    >
                      {unavailable.map(renderOption)}
                    </div>
                  )}
                </div>
              )}
            </div>
          </DialogPrimitive.Content>
        </DialogPortal>
      </Dialog>
    </div>
  );
}
