"use client";

import Link from "next/link";
import { FC } from "react";
import { usePathname } from "next/navigation";
import { House, BookOpen, Zap, UserRound } from "@/components/home/icons";

import { cn } from "@/lib/utils";

const NAV_ITEMS = [
  { href: "/", icon: House, label: "홈" },
  { href: "/questionbank", icon: BookOpen, label: "문제 풀기" },
  { href: "/learning/weakness", icon: Zap, label: "약점공략" },
  { href: "/mypage", icon: UserRound, label: "마이 페이지" },
];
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
}

export const BottomNavbar: FC<BottomNavbarProps> = ({ className }) => {
  const pathname = usePathname();

  return (
    <nav
      aria-label="주요 메뉴"
      data-bottom-navigation
      className={cn(
        "bottom-nav-brand-palette fixed inset-x-0 bottom-[var(--app-viewport-bottom,0px)] z-50 mx-auto flex h-[var(--bottom-nav-height)] w-full max-w-app items-center justify-around bg-background px-3 pb-[env(safe-area-inset-bottom,0px)] sm:px-6 md:px-10",
        className,
      )}
    >
      {NAV_ITEMS.map((item) => {
        const IconComponent = item.icon;
        const isActive = isNavItemActive(pathname, item.href);

        return (
          <Link
            key={`${item.href}-${item.label}`}
            href={item.href}
            className={cn(
              "group flex h-[3.125rem] min-w-[3.125rem] flex-col items-center justify-center gap-1.5 text-muted-foreground transition-colors hover:text-brand focus:text-brand",
              isActive && "text-brand",
            )}
            aria-current={isActive ? "page" : undefined}
            prefetch={false}
          >
            <IconComponent
              aria-hidden="true"
              className={cn(
                "size-[23px] fill-current stroke-[1.5]",
                !isActive &&
                  "text-gray-500 group-hover:text-brand group-focus-visible:text-brand dark:text-muted-foreground dark:group-hover:text-brand dark:group-focus-visible:text-brand",
                isActive && "text-brand",
              )}
            />
            <span className="text-[11px] leading-4">{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );
};
