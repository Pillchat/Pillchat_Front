// Shared with the borderless rows and restrained typography used on home.
export const screenUI = {
  content: "px-6 pb-8 pt-5 md:px-10 md:pt-7",
  title: "text-[22px] font-bold leading-8 tracking-[-0.6px]",
  description: "mt-2 text-[13px] leading-5 text-muted-foreground",
  sectionLabel: "text-[13px] font-medium leading-5 text-muted-foreground",
  row: "grid min-h-[80px] w-full grid-cols-[36px_minmax(0,1fr)_18px] items-center gap-3 py-3.5 text-left focus-visible:rounded-lg focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand enabled:active:opacity-70",
  icon: "flex size-9 shrink-0 items-center justify-center text-brand [&_svg]:size-7",
  rowTitle:
    "text-[15px] font-semibold leading-[22px] tracking-[-0.3px] text-foreground",
  rowDescription:
    "mt-1 text-xs font-normal leading-[18px] text-muted-foreground",
  input:
    "min-h-12 w-full min-w-0 rounded-[10px] border-0 bg-muted/50 px-4 py-3 text-base leading-6 text-foreground outline-none placeholder:text-muted-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand disabled:opacity-50",
  choice:
    "min-h-11 rounded-[8px] px-3 py-2 text-[13px] font-medium leading-5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand disabled:opacity-40",
  selected:
    "bg-brandSecondary text-brand dark:bg-brand/15 dark:text-primary-800",
  primary:
    "min-h-12 rounded-[10px] bg-brand px-4 py-3 text-[15px] font-semibold text-brand-foreground hover:bg-brand active:brightness-95 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand disabled:bg-muted disabled:text-muted-foreground",
  secondary:
    "min-h-11 rounded-[8px] bg-brandSecondary px-4 py-2 text-[13px] font-semibold text-brand dark:bg-brand/15 dark:text-primary-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand disabled:bg-muted disabled:text-muted-foreground",
};
