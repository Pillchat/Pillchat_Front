import { createElement, type SVGProps } from "react";

// Match the reviewed preview's Lucide 1.17.0 geometry. Keep this small subset
// stable instead of changing icons across the app with a dependency upgrade.
// Copyright (c) 2026 Lucide Icons and Contributors. See icons.LICENSE.
type IconNode = ["path" | "rect" | "circle", Record<string, string>];
function previewIcon(
  name: string,
  nodes: IconNode[],
  defaults: SVGProps<SVGSVGElement> = {},
) {
  return function PreviewIcon(props: SVGProps<SVGSVGElement>) {
    return (
      <svg
        xmlns="http://www.w3.org/2000/svg"
        width="24"
        height="24"
        viewBox="0 0 24 24"
        fill="currentColor"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
        data-home-icon={name}
        {...defaults}
        {...props}
      >
        {nodes.map(([tag, attributes], key) =>
          createElement(tag, { ...attributes, key }),
        )}
      </svg>
    );
  };
}

export const BookOpen = previewIcon("book-open", [
  ["path", { d: "M12 7v14" }],
  [
    "path",
    {
      d: "M3 18a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h5a4 4 0 0 1 4 4 4 4 0 0 1 4-4h5a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1h-6a3 3 0 0 0-3 3 3 3 0 0 0-3-3z",
    },
  ],
]);
export const Bell = previewIcon("bell", [
  ["path", { d: "M10.268 21a2 2 0 0 0 3.464 0" }],
  [
    "path",
    {
      d: "M3.262 15.326A1 1 0 0 0 4 17h16a1 1 0 0 0 .74-1.673C19.41 13.956 18 12.499 18 8A6 6 0 0 0 6 8c0 4.499-1.411 5.956-2.738 7.326",
    },
  ],
]);
export const CalendarCheck = previewIcon("calendar-check", [
  ["path", { d: "M8 2v4" }],
  ["path", { d: "M16 2v4" }],
  ["rect", { width: "18", height: "18", x: "3", y: "4", rx: "2" }],
  ["path", { d: "M3 10h18" }],
  ["path", { d: "m9 16 2 2 4-4" }],
]);
export const ChartColumnBig = previewIcon("chart-column-big", [
  ["path", { d: "M3 3v16a2 2 0 0 0 2 2h16" }],
  ["rect", { x: "15", y: "5", width: "4", height: "12", rx: "1" }],
  ["rect", { x: "7", y: "8", width: "4", height: "9", rx: "1" }],
]);
export const CircleHelp = previewIcon("circle-help", [
  ["circle", { cx: "12", cy: "12", r: "10" }],
  ["path", { d: "M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3" }],
  ["path", { d: "M12 17h.01" }],
]);

// Three overlapping question sheets, using the same solid silhouette as home.
export const DailyQuestions = previewIcon(
  "daily-questions",
  [
    [
      "path",
      { d: "M10 2h10a2 2 0 0 1 2 2v12a1 1 0 0 1-2 0V4H10a1 1 0 0 1 0-2Z" },
    ],
    [
      "path",
      { d: "M7 5h10a2 2 0 0 1 2 2v12a1 1 0 0 1-2 0V7H7a1 1 0 0 1 0-2Z" },
    ],
    [
      "path",
      {
        d: "M4 8h10a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V10a2 2 0 0 1 2-2Zm1.5 4v1.5h7V12h-7Zm0 4v1.5h5V16h-5Z",
        fillRule: "evenodd",
      },
    ],
  ],
  { stroke: "none" },
);
export const House = previewIcon("house", [
  ["path", { d: "M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8" }],
  [
    "path",
    {
      d: "M3 10a2 2 0 0 1 .709-1.528l7-6a2 2 0 0 1 2.582 0l7 6A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z",
    },
  ],
]);
export const Play = previewIcon("play", [
  [
    "path",
    {
      d: "M5 5a2 2 0 0 1 3.008-1.728l11.997 6.998a2 2 0 0 1 .003 3.458l-12 7A2 2 0 0 1 5 19z",
    },
  ],
]);
export const UserRound = previewIcon("user-round", [
  ["circle", { cx: "12", cy: "8", r: "5" }],
  ["path", { d: "M20 21a8 8 0 0 0-16 0" }],
]);
export const Zap = previewIcon("zap", [
  [
    "path",
    {
      d: "M4 14a1 1 0 0 1-.78-1.63l9.9-10.2a.5.5 0 0 1 .86.46l-1.92 6.02A1 1 0 0 0 13 10h7a1 1 0 0 1 .78 1.63l-9.9 10.2a.5.5 0 0 1-.86-.46l1.92-6.02A1 1 0 0 0 11 14z",
    },
  ],
]);

// Learning feature icons share the home's filled, single-color silhouettes.
// Keep open strokes (the small sparkles) separate from closed filled shapes.
export const Sparkles = previewIcon("sparkles", [
  [
    "path",
    {
      d: "M9.937 15.5A2 2 0 0 0 8.5 14.063l-6.135-1.582a.5.5 0 0 1 0-.962L8.5 9.936A2 2 0 0 0 9.937 8.5l1.582-6.135a.5.5 0 0 1 .963 0L14.063 8.5A2 2 0 0 0 15.5 9.937l6.135 1.581a.5.5 0 0 1 0 .964L15.5 14.063a2 2 0 0 0-1.437 1.437l-1.582 6.135a.5.5 0 0 1-.963 0z",
    },
  ],
  ["path", { d: "M20 3v4M22 5h-4M4 17v2M5 18H3", fill: "none" }],
]);

export const Monitor = previewIcon(
  "monitor",
  [
    [
      "path",
      {
        d: "M4 3a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V5a2 2 0 0 0-2-2H4Zm2 4h8v1.5H6V7Zm0 4h5v1.5H6V11Z",
        fillRule: "evenodd",
      },
    ],
    ["path", { d: "M10.5 17h3v3H17a1 1 0 0 1 0 2H7a1 1 0 0 1 0-2h3.5v-3Z" }],
  ],
  { stroke: "none" },
);

export const Flashcards = previewIcon(
  "flashcards",
  [
    ["rect", { x: "6", y: "2", width: "12", height: "2", rx: "1" }],
    ["rect", { x: "4", y: "5.5", width: "16", height: "2", rx: "1" }],
    [
      "path",
      {
        d: "M4 9a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-9a2 2 0 0 0-2-2H4Zm3 5.5h10V16H7v-1.5Z",
        fillRule: "evenodd",
      },
    ],
  ],
  { stroke: "none" },
);

export const FileText = previewIcon(
  "file-text",
  [
    [
      "path",
      {
        d: "M6 2a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8l-6-6H6Zm8 2v4h4l-4-4ZM8 12h8v1.5H8V12Zm0 4h6v1.5H8V16Z",
        fillRule: "evenodd",
      },
    ],
  ],
  { stroke: "none" },
);

export const Clock = previewIcon(
  "clock",
  [
    [
      "path",
      {
        d: "M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Zm-1 4h2v5.5l3.5 2-.8 1.5-4.7-2.7V6Z",
        fillRule: "evenodd",
      },
    ],
  ],
  { stroke: "none" },
);
