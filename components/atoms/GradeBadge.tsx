"use client";

import { FC } from "react";
import { useAtom } from "jotai";
import { gradeAtom } from "@/store/profile";

// 등급 매핑
const gradeLabels: Record<string, string> = {
  NONE: "출석 전",
  SESSAK: "1일",
  SAESSAK: "1일",
  HANAL: "20일",
  DUAL: "50일",
  DUEAL: "50일",
  GOSU: "100일",
  MYEONGYAK: "365일",
};

const gradeColors: Record<string, string> = {
  SESSAK: "#4CAF50",
  SAESSAK: "#4CAF50",
  HANAL: "#FF49B9",
  DUAL: "#FFCC00",
  DUEAL: "#FFCC00",
  GOSU: "#FF412E",
  MYEONGYAK: "#800C00",
};

export const GradeBadge: FC<{ muted?: boolean }> = ({ muted = false }) => {
  const [grade] = useAtom(gradeAtom);

  // 등급이 없거나 빈 문자열이면 표시하지 않음
  if (!grade || !gradeLabels[grade]) return null;

  // 유효한 등급이 아니면 기본 스타일로 표시
  const backgroundColor = gradeColors[grade] || "#6B7280";
  const displayText = gradeLabels[grade] || grade;

  return (
    <span
      className={
        muted
          ? "rounded-md bg-muted px-2 py-1 text-[11px] font-medium leading-4 text-muted-foreground"
          : "flex h-[1.375rem] w-auto items-center justify-end rounded-full px-3 text-sm text-white"
      }
      style={muted ? undefined : { backgroundColor }}
    >
      {displayText}
    </span>
  );
};
