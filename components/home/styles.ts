// Home-only presentation rules. Other learning screens keep their existing styles.
const brandText = "text-brand dark:text-primary-800";

export const homeUI = {
  brandText,
  compactButton:
    "relative flex min-h-[34px] w-[72px] items-center justify-center rounded-[8px] px-2 py-1.5 text-[13px] font-semibold leading-5 after:absolute after:-inset-y-[5px] after:inset-x-0 after:content-[''] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary enabled:active:opacity-75 disabled:bg-muted disabled:text-muted-foreground dark:disabled:bg-muted dark:disabled:text-muted-foreground",
  secondaryButton:
    "bg-brandSecondary text-brand dark:bg-brand/15 dark:text-primary-800",
  pointerAwareFocus: "[&:focus[data-pointer-focus]]:outline-0",
  heading: "text-[19px] font-bold leading-7 tracking-[-0.5px]",
  context:
    "mt-2 break-words text-sm font-normal leading-[22px] text-muted-foreground",
  action: `inline-flex min-h-11 items-center gap-1.5 text-[13px] font-semibold ${brandText} focus-visible:rounded focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:text-muted-foreground dark:disabled:text-muted-foreground`,
  focus:
    "focus-visible:rounded-lg focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary enabled:active:opacity-70",
  entry:
    "grid min-h-14 w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-4 py-2 text-left",
  entryTitle:
    "block text-base font-semibold leading-6 tracking-[-0.3px] text-foreground",
  entryDetail:
    "mt-0.5 block text-xs font-normal leading-[18px] text-muted-foreground",
  accent: "text-brand",
};
