"use client";

import { PUBLIC_ASSETS } from "@/constants/assets";
import { FC, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useAtomValue } from "jotai";

import { useRouter } from "@/lib/navigation";
import { useNotifications } from "@/hooks/useNotifications";
import { Bell } from "@/components/home/icons";

interface AlarmHeaderProps {
  hideBottomBorder?: boolean;
  compact?: boolean;
}

export const AlarmHeader: FC<AlarmHeaderProps> = ({
  hideBottomBorder = false,
  compact = false,
}) => {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { unreadCount } = useNotifications();

  const currentStatus = useMemo(() => {
    const status = searchParams.get("status");
    return status === "pending" || status === "completed" ? status : "pending";
  }, [searchParams]);

  const currentQ = useMemo(() => searchParams.get("q") ?? "", [searchParams]);

  const [open, setOpen] = useState(false);
  const [value, setValue] = useState("");
  const [isComposing, setIsComposing] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (pathname.startsWith("/qna")) {
      setValue(currentQ);
    }
  }, [pathname, currentQ]);

  useEffect(() => {
    if (open) {
      inputRef.current?.focus();
    }
  }, [open]);

  const goQnaWithQuery = (q: string) => {
    const params = new URLSearchParams();
    params.set("status", currentStatus);

    const trimmed = q.trim();
    if (trimmed) {
      params.set("q", trimmed);
    }

    router.push(`/qna?${params.toString()}`);
  };

  const onSubmit = () => {
    if (isComposing) return;

    goQnaWithQuery(value);
  };

  return (
    <>
      <header
        className={`sticky top-0 z-10 flex w-full items-center justify-between bg-background/95 px-6 backdrop-blur supports-[backdrop-filter]:bg-background/60 ${compact ? "pb-2 pt-[calc(0.5rem+env(safe-area-inset-top))]" : "pb-4 pt-[calc(1rem+env(safe-area-inset-top))]"} ${
          hideBottomBorder ? "" : "border-b border-border/40"
        }`}
      >
        {open ? (
          <div className="flex w-full items-center gap-3">
            <input
              ref={inputRef}
              value={value}
              onChange={(e) => setValue(e.target.value)}
              onCompositionStart={() => setIsComposing(true)}
              onCompositionEnd={(e) => {
                setIsComposing(false);
                setValue(e.currentTarget.value);
              }}
              onKeyDown={(e) => {
                if (
                  isComposing ||
                  e.nativeEvent.isComposing ||
                  e.key === "Process" ||
                  e.keyCode === 229
                ) {
                  return;
                }

                if (e.key === "Enter") onSubmit();
                if (e.key === "Escape") setOpen(false);
              }}
              onBlur={() => setOpen(false)}
              placeholder="검색어 입력"
              className="h-10 w-full rounded-md border border-border bg-background px-3 text-base outline-none focus:ring-2 focus:ring-brand/40 md:text-sm"
            />
            <button
              type="button"
              className="relative z-30 flex items-center"
              onMouseDown={(e) => e.preventDefault()}
              onClick={onSubmit}
            >
              <img
                src={PUBLIC_ASSETS.icons.search}
                alt="search"
                width={32}
                height={32}
              />
            </button>
          </div>
        ) : (
          <>
            <Link
              href="/"
              className={`flex cursor-pointer items-center ${compact ? "h-11" : "h-[3.625rem]"}`}
            >
              <img
                src={PUBLIC_ASSETS.brand.pillchatLogo}
                alt="필챗 홈"
                width={82}
                height={32}
              />
            </Link>

            <div className="flex items-center gap-4">
              <button
                type="button"
                aria-label={
                  unreadCount > 0
                    ? `알림, 읽지 않은 알림 ${unreadCount}개`
                    : "알림"
                }
                className={`relative flex min-w-11 cursor-pointer items-center justify-center ${compact ? "h-11" : "h-[3.625rem]"}`}
                onClick={() => router.push("/notifications")}
              >
                {compact ? (
                  <Bell className="size-[23px]" fill="none" strokeWidth={1.8} />
                ) : (
                  <img
                    src={PUBLIC_ASSETS.icons.bell}
                    alt=""
                    width={32}
                    height={32}
                  />
                )}
                {unreadCount > 0 && (
                  <span className="absolute right-1 top-2 h-2 w-2 rounded-full bg-brand" />
                )}
              </button>
            </div>
          </>
        )}
      </header>
    </>
  );
};
