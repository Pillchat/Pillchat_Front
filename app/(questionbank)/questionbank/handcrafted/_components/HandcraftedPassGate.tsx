"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { PracticeHeader } from "@/components/molecules/PracticeHeader";
import { Button } from "@/components/ui/button";
import { useAuthIdentity } from "@/hooks/useAuthIdentity";
import { ApiError, fetchAPI } from "@/lib/client/fetch";

export default function HandcraftedPassGate({
  children,
}: {
  children: React.ReactNode;
}) {
  const userId = useAuthIdentity();
  const access = useQuery<{ requiresPass: boolean; hasPass: boolean }>({
    queryKey: ["handcrafted-pass-access", userId],
    queryFn: async () => {
      try {
        return await fetchAPI("/api/learning/handcrafted/access", "GET");
      } catch (error) {
        if (!(error instanceof ApiError) || error.status !== 404) throw error;
        return { requiresPass: false, hasPass: false };
      }
    },
    enabled: !!userId,
    retry: false,
  });
  if (access.data && (!access.data.requiresPass || access.data.hasPass))
    return children;

  return (
    <div className="mx-auto min-h-dvh w-full max-w-app bg-background">
      <PracticeHeader title="전문검수문제" />
      <main className="mx-auto max-w-xl space-y-4 px-6 pt-6">
        {access.isError ? (
          <>
            <p role="alert">이용권 상태를 확인하지 못했어요.</p>
            <Button onClick={() => void access.refetch()}>다시 확인하기</Button>
          </>
        ) : !access.data || access.isFetching ? (
          <p role="status">이용권을 확인하고 있어요.</p>
        ) : (
          <>
            <h1 className="text-xl font-semibold">
              필챗 패스로 전문검수문제 풀기
            </h1>
            <p className="text-muted-foreground">
              필챗 패스 이용 기간에는 전문검수문제를 횟수 제한 없이 풀 수
              있어요. 홈의 오늘의 문제는 하루 3개까지 무료로 풀 수 있어요.
            </p>
            <div className="flex flex-wrap gap-3">
              <Button asChild>
                <Link href="/membership">이용권 보기</Link>
              </Button>
              <Button asChild variant="outline">
                <Link href="/">홈에서 무료 문제 풀기</Link>
              </Button>
            </div>
          </>
        )}
      </main>
    </div>
  );
}
