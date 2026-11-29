import assert from "node:assert/strict";
import test from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { NextRequest } from "next/server.js";
import { loader } from "./helpers/load-ts.mjs";

const model = loader()("lib/learning/dashboard.ts");
const data = {
  date: "2026-10-28",
  solvedCount: 20,
  correctCount: 15,
  studySeconds: 3660,
  latestAttempt: {
    attemptId: "9007199254740997",
    source: "HANDCRAFTED",
    title: "최근에 풀던 임상약학",
    answeredCount: 3,
    questionCount: 10,
    subject: "임상약학",
    topic: "심혈관계",
  },
  weekly: {
    weekStart: "2026-10-26",
    days: Array.from({ length: 7 }, (_, index) => ({
      date: `2026-${index < 6 ? `10-${26 + index}` : "11-01"}`,
      solvedCount: index === 0 ? 20 : 0,
      correctCount: index === 0 ? 15 : 0,
    })),
    solvedCount: 20,
    correctCount: 15,
  },
};

test("study time handles empty, short, minute and hour durations", () => {
  for (const [seconds, expected] of [
    [0, "0분"],
    [45, "1분 미만"],
    [60, "1분"],
    [3599, "59분"],
    [3600, "1시간"],
    [3660, "1시간 1분"],
  ]) {
    assert.equal(model.formatStudyTime(seconds), expected);
  }
});

test("resume links use each engine and preserve opaque identifiers", () => {
  for (const [source, expected] of [
    ["CBT", "/learning/cbt?attempt="],
    ["HANDCRAFTED", "/questionbank/handcrafted?attempt="],
    ["AI", "/learning/ai?session="],
  ]) {
    assert.equal(
      model.dashboardAttemptHref({
        ...data.latestAttempt,
        source,
        attemptId: "id/a+b&1",
      }),
      `${expected}id%2Fa%2Bb%261`,
    );
  }
});

function overview(props) {
  const navigation = [];
  const View = loader(
    {},
    {
      "lucide-react": new Proxy({}, { get: () => () => null }),
      "@/public/icons/question-bank.svg": (props) =>
        createElement("svg", props),
      "@/public/icons/review.svg": (props) => createElement("svg", props),
      "@/lib/navigation": {
        useRouter: () => ({ push: (href) => navigation.push(href) }),
      },
    },
  )("app/_components/HomeLearningOverview.tsx").default;
  return {
    tree: View({ pending: false, isError: false, onRetry() {}, ...props }),
    navigation,
  };
}
function nodes(element) {
  if (!element || typeof element !== "object") return [];
  if (Array.isArray(element)) return element.flatMap(nodes);
  return [element, ...nodes(element.props?.children)];
}
function report(dashboard = data, status = {}) {
  const View = loader()("app/_components/HomeWeeklyReport.tsx").default;
  return renderToStaticMarkup(
    createElement(View, {
      today: dashboard,
      weekly: dashboard?.weekly,
      pending: false,
      isError: false,
      ...status,
    }),
  );
}

test("home shows today's total rather than the weekly total, keeps details in a dialog, and preserves learning routes", () => {
  const view = overview({ data: { ...data, solvedCount: 7, correctCount: 5 } });
  const html = renderToStaticMarkup(view.tree);
  for (const text of [
    "오늘 푼 문제",
    "7문제",
    data.latestAttempt.title,
    "3/10문제",
    "전문검수문제",
    "약점공략",
  ])
    assert.ok(html.replace(/<[^>]*>/g, "").includes(text), text);
  assert.ok(!html.includes("학습 시간"));
  assert.match(html, /aria-haspopup="dialog"/);
  assert.match(html, /aria-expanded="false"/);
  assert.match(html, /오늘 7문제, 학습 기록 자세히 보기/);
  assert.match(
    html,
    /<button(?=[^>]*aria-haspopup="dialog")(?=[^>]*aria-label="오늘 7문제, 학습 기록 자세히 보기")[^>]*>기록 보기<\/button>/,
  );
  assert.ok(!html.includes("20문제"));
  assert.ok(!html.includes("/illustrations/learning-record-blue.webp"));
  assert.ok(!html.includes("요일별 학습 문제 수"));
  assert.ok(!html.includes("맞힌 문제"));
  assert.match(
    html,
    /aria-label="이어서 풀기, [^"]*심혈관계[^"]*응답 3\/10문제"/,
  );
  assert.ok(!html.includes('role="progressbar"'));
  assert.ok(!html.includes("계속 풀기"));
  assert.match(html, /<h2 id="continue-learning-title" class="sr-only">/);
  assert.doesNotMatch(html, /<progress/);
  const entries = nodes(view.tree).filter((node) => node.props?.onClick);
  entries.forEach((entry) => entry.props.onClick());
  assert.deepEqual(view.navigation, [
    "/questionbank/handcrafted?attempt=9007199254740997",
    "/questionbank/handcrafted",
    "/learning/weakness",
  ]);
});

test("resume pairs meaningful context with one explicit action and omits generic engine names", () => {
  const Resume = loader(
    {},
    {
      "lucide-react": new Proxy({}, { get: () => () => null }),
    },
  )("components/home/HomeResumeLearning.tsx").default;
  const cases = [
    [
      data.latestAttempt,
      "풀던 문제를 마저 풀어요최근에 풀던 임상약학 · 3/10문제이어서",
    ],
    [
      {
        ...data.latestAttempt,
        title: "전문검수문제",
        subject: "약물학",
        topic: "자율신경계",
      },
      "풀던 문제를 마저 풀어요자율신경계 · 3/10문제이어서",
    ],
    [
      {
        ...data.latestAttempt,
        source: "AI",
        title: "AI 문제 풀이",
        subject: "여러 과목",
        topic: null,
        answeredCount: 0,
        questionCount: 5,
      },
      "풀던 문제를 마저 풀어요0/5문제이어서",
    ],
    [
      {
        ...data.latestAttempt,
        source: "AI",
        title: null,
        subject: "약물학",
        topic: null,
      },
      "풀던 문제를 마저 풀어요약물학 · 3/10문제이어서",
    ],
  ];
  for (const [attempt, expected] of cases) {
    let opened = false;
    const tree = Resume({
      attempt,
      onClick: () => {
        opened = true;
      },
    });
    const html = renderToStaticMarkup(tree);
    assert.equal(html.replace(/<[^>]*>/g, ""), expected);
    assert.equal((html.match(/<button\b/g) ?? []).length, 1);
    assert.ok(!html.includes("progressbar"));
    tree.props.onClick();
    assert.equal(opened, true);
  }
});

test("empty progress differs from failed or pending reads and never fabricates totals", () => {
  const empty = renderToStaticMarkup(
    overview({
      data: {
        ...data,
        solvedCount: 0,
        correctCount: 0,
        studySeconds: 0,
        latestAttempt: null,
        weekly: {
          ...data.weekly,
          solvedCount: 0,
          correctCount: 0,
          days: data.weekly.days.map((day) => ({
            ...day,
            solvedCount: 0,
            correctCount: 0,
          })),
        },
      },
    }).tree,
  );
  assert.ok(
    empty.replace(/<[^>]*>/g, "").includes("0문제") &&
      !empty.includes('aria-label="정답률"') &&
      empty.includes("추천 문제 풀기"),
  );
  const allWrong = report({ ...data, correctCount: 0 });
  assert.ok(allWrong.replace(/<[^>]*>/g, "").includes("0%"));
  assert.match(allWrong.replace(/<[^>]*>/g, ""), /정답률.*0%/s);
  const pending = renderToStaticMarkup(overview({ pending: true }).tree);
  assert.ok(pending.includes("불러오는 중"));
  assert.ok(!pending.includes("0문제"));
  let retried = false;
  const failed = overview({
    isError: true,
    onRetry: () => {
      retried = true;
    },
  });
  const html = renderToStaticMarkup(failed.tree);
  assert.ok(
    html.includes('role="status"') && html.includes("정보를 불러오지 못했어요"),
  );
  assert.ok(!html.includes("추천 문제 풀기"));
  nodes(failed.tree)
    .find(
      (node) => node.props?.["aria-label"] === "이어서 풀 학습 다시 불러오기",
    )
    .props.onClick();
  assert.equal(retried, true);
});

test("recommendation opens handcrafted setup and weekly report keeps all seven days including zero days", () => {
  const view = overview({ data: { ...data, latestAttempt: null } });
  nodes(view.tree)
    .find(
      (node) =>
        node.props["aria-label"] === "추천 문제 풀기" && node.props.onClick,
    )
    .props.onClick();
  assert.deepEqual(view.navigation, ["/questionbank/handcrafted"]);
  const html = report();
  assert.equal((html.match(/요일 [0-9]+문제/g) ?? []).length, 7);
  assert.ok(html.includes("2026-11-01 일요일 0문제"));
  const empty = report({
    ...data,
    weekly: {
      ...data.weekly,
      solvedCount: 0,
      correctCount: 0,
      days: data.weekly.days.map((day) => ({
        ...day,
        solvedCount: 0,
        correctCount: 0,
      })),
    },
  });
  assert.ok(!empty.includes("이번 주 첫 문제를 풀어보세요"));
  assert.equal((empty.match(/요일 0문제/g) ?? []).length, 7);
  assert.ok(!empty.includes("NaN"));
  const unavailable = report({ ...data, weekly: undefined });
  assert.ok(unavailable.includes("주간 학습 기록을 준비"));
});

test("record dialog receives real totals and failed reads replace its row even with cached data", () => {
  const Record = loader(
    {},
    {
      "lucide-react": new Proxy({}, { get: () => () => null }),
    },
  )("app/_components/HomeLearningRecord.tsx").default;
  let retries = 0;
  const record = Record({
    data,
    pending: false,
    isError: false,
    onRetry: () => retries++,
  });
  const children = nodes(record);
  const detail = children.find(
    (node) => node.type?.name === "HomeWeeklyReport",
  );
  assert.equal(detail.props.today, data);
  assert.equal(detail.props.weekly, data.weekly);
  const html = renderToStaticMarkup(detail);
  const text = html.replace(/<[^>]*>/g, "");
  assert.match(text, /오늘20문제15문제75%/);
  assert.match(text, /이번 주20문제15문제75%/);
  assert.ok(html.includes("2026.10.26 – 11.01"));
  assert.ok(
    children.some((node) => node.props?.["aria-label"] === "학습 기록 닫기"),
  );
  assert.ok(
    children.some(
      (node) => node.type === "button" && node.props.children === "확인",
    ),
  );
  const failed = Record({
    data,
    pending: false,
    isError: true,
    onRetry: () => retries++,
  });
  const failedMarkup = renderToStaticMarkup(failed);
  assert.match(failedMarkup, /정보를 불러오지 못했어요/);
  assert.doesNotMatch(failedMarkup, /20문제|기록 보기|aria-haspopup/);
  nodes(failed)
    .find((node) => node.props?.["aria-label"] === "학습 기록 다시 불러오기")
    .props.onClick();
  assert.equal(retries, 1);
  const unknown = report(null, { pending: true });
  assert.ok(unknown.includes("불러오는 중"));
  assert.ok(!unknown.includes("0문제"));
  assert.ok(!unknown.includes("NaN"));
});

test("failed dashboard refresh replaces the old resume instead of offering a stale attempt", () => {
  let retries = 0;
  const failed = overview({ data, isError: true, onRetry: () => retries++ });
  const markup = renderToStaticMarkup(failed.tree);
  assert.doesNotMatch(markup, /풀던 문제를 마저 풀어요|3\/10문제|20문제/);
  nodes(failed.tree)
    .find(
      (node) => node.props?.["aria-label"] === "이어서 풀 학습 다시 불러오기",
    )
    .props.onClick();
  assert.equal(retries, 1);
  assert.deepEqual(failed.navigation, []);
});

test("dashboard query scopes cached data to the current user and uses the real API", async () => {
  const calls = [];
  let userId = "first";
  const useDashboard = loader(
    {},
    {
      "@/hooks/useAuthIdentity": { useAuthIdentity: () => userId },
      "@tanstack/react-query": { useQuery: (options) => options },
      "@/lib/client/fetch": {
        fetchAPI: async (...args) => {
          calls.push(args);
          return data;
        },
      },
    },
  )("hooks/queries/useLearningDashboardQuery.ts").useLearningDashboardQuery;
  const first = useDashboard(true);
  assert.equal(first.refetchInterval, 60_000);
  assert.equal(useDashboard(true, false).refetchInterval, false);
  assert.equal(useDashboard(true, false).refetchOnWindowFocus, true);
  assert.equal(await first.queryFn(), data);
  userId = "second";
  assert.notDeepEqual(first.queryKey, useDashboard(true).queryKey);
  assert.equal(useDashboard(false).enabled, false);
  userId = null;
  assert.equal(useDashboard(true).enabled, false);
  assert.deepEqual(calls, [["/api/learning/dashboard", "GET"]]);
});

test("existing learning proxy forwards dashboard credentials, data and failures", async () => {
  let upstream;
  let status = 200;
  const route = loader({
    process: { env: { NEXT_PUBLIC_API_HOST: "https://backend.example" } },
    fetch: async (url, options) => {
      upstream = { url, options };
      return Response.json(status === 200 ? data : { message: "unavailable" }, {
        status,
      });
    },
  })("app/api/learning/[...path]/route.ts");
  const request = new NextRequest(
    "https://app.example/api/learning/dashboard",
    { headers: { authorization: "Bearer token" } },
  );
  const response = await route.GET(request);
  assert.deepEqual(await response.json(), data);
  assert.equal(upstream.url, "https://backend.example/api/learning/dashboard");
  assert.equal(upstream.options.headers.get("authorization"), "Bearer token");
  assert.equal(response.headers.get("cache-control"), "no-store");
  status = 503;
  assert.equal((await route.GET(request)).status, 503);
});
