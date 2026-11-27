"use client";

import Link from "next/link";
import { FC } from "react";
import HomeIcon from "@/public/icons/home.svg";
import QuestionBankIcon from "@/public/icons/question-bank.svg";
import ReviewIcon from "@/public/icons/review.svg";
import MyPageIcon from "@/public/icons/user.svg";
import { usePathname } from "next/navigation";
import { House, BookOpen, Zap, UserRound } from "lucide-react";

import { cn } from "@/lib/utils";

const NAV_ITEMS = [
  { href: "/", icon: HomeIcon, label: "홈" },
  { href: "/questionbank", icon: QuestionBankIcon, label: "문제 풀기" },
  { href: "/learning/weakness", icon: ReviewIcon, label: "약점공략" },
  { href: "/mypage", icon: MyPageIcon, label: "마이 페이지" },
];
const MINIMAL_ICONS = [House, BookOpen, Zap, UserRound];
const matchesPath = (pathname: string, path: string) =>
  pathname === path || pathname.startsWith(`${path}/`);
const isNavItemActive = (pathname: string, href: string) => {
  if (href === "/") return pathname === href;
  if (href === "/questionbank")
    return [
      "/questionbank",
      "/learning/cbt",
      "/learning/ai",
      "/learning/history",
      "/learning/recent",
      "/flashcards",
    ].some((path) => matchesPath(pathname, path));
  return matchesPath(pathname, href);
};

interface BottomNavbarProps {
  className?: string;
  variant?: "default" | "minimal";
}

export const BottomNavbar: FC<BottomNavbarProps> = ({
  className,
  variant = "default",
}) => {
  const pathname = usePathname();
  const minimal = variant === "minimal";

  return (
    <nav
      data-bottom-navigation
      className={cn(
        "fixed bottom-0 left-1/2 z-50 flex h-[var(--bottom-nav-height)] w-full max-w-app -translate-x-1/2 items-center justify-around bg-background px-3 pb-[env(safe-area-inset-bottom,0px)] sm:px-6 md:px-10",
        !minimal && "shadow-t dark:shadow-t-gray-800",
        className,
      )}
    >
      {NAV_ITEMS.map((item, index) => {
        const IconComponent = minimal ? MINIMAL_ICONS[index] : item.icon;
        const isActive = isNavItemActive(pathname, item.href);

        return (
          <Link
            key={`${item.href}-${item.label}`}
            href={item.href}
            className={cn(
              "group flex h-[3.125rem] min-w-[3.125rem] flex-col items-center justify-center transition-colors",
              minimal
                ? "gap-1.5 text-muted-foreground hover:text-brand focus:text-brand"
                : "text-border hover:text-brand focus:text-brand",
              isActive && "text-brand",
            )}
            aria-current={isActive ? "page" : undefined}
            prefetch={false}
          >
            <IconComponent
              aria-hidden="true"
              className={cn(
                minimal
                  ? "size-[23px] fill-current stroke-[1.5]"
                  : "h-8 w-8 focus:text-brand",
                minimal &&
                  !isActive &&
                  "text-gray-500 group-hover:text-brand group-focus-visible:text-brand dark:text-muted-foreground dark:group-hover:text-brand dark:group-focus-visible:text-brand",
                isActive && "text-brand",
              )}
            />
            <span
              className={minimal ? "text-[11px] leading-4" : "text-[0.625rem]"}
            >
              {item.label}
            </span>
          </Link>
        );
      })}
    </nav>
  );
};
