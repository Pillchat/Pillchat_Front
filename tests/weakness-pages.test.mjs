import assert from "node:assert/strict";
import test from "node:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { loader } from "./helpers/load-ts.mjs";

const normal = (value) => JSON.parse(JSON.stringify(value));
const model = loader()("lib/learning/weakness.ts");
test("review feedback keeps scheduled steps and offers only the shared bookmark control", () => {
  const load = loader(
    {},
    {
      "@/hooks/queries/useWeaknessQuery": {
        useWeaknessQuery: () => ({
          data: {
            reviewSteps: 5,
            questions: [
              {
                source: "CBT",
                questionId: "101",
                status: "WEAKNESS",
                consecutiveCorrect: 1,
                dueDate: "2026-10-31",
              },
            ],
          },
        }),
      },
      "./QuestionBookmark": {
        QuestionBookmark: () => React.createElement("button", null, "북마크"),
      },
      "@/components/ui/button": {
        Button: (props) => React.createElement("button", props),
      },
    },
  );
  const View = load("components/learning/WeaknessReviewFeedback.tsx").default;
  const tree = View({ source: "CBT", questionId: "101" });
  const html = renderToStaticMarkup(tree);
  assert.match(html, /완료까지 4회/);
  assert.match(html, /2026-10-31/);
  assert.match(html, /북마크/);
  assert.doesNotMatch(html, /헷갈|이해했어요/);
  assert.doesNotMatch(
    renderToStaticMarkup(
      View({ source: "CBT", questionId: "101", showBookmark: false }),
    ),
    /북마크/,
  );
});
const filters = model.readWeaknessFilters({});

test("30-day error rates count graded first attempts, excluding bookmarks and unanswered attempts", () => {
  const make = (
    id,
    firstOutcome,
    bookmarked,
    firstPracticedAt,
    repeats = 1,
  ) => ({
    id,
    source: "AI",
    subject: "약리학",
    status: "WEAKNESS",
    firstOutcome,
    bookmarked,
    firstPracticedAt,
    totalAttempts: repeats,
    wrongAttempts: repeats,
  });
  const data = {
    serverDate: "2026-10-30",
    questions: [
      make("a", "INCORRECT", false, "2026-10-01T00:00:00Z", 100),
      make("b", "CORRECT", true, "2026-10-28T00:00:00Z"),
      make("c", "CORRECT", false, "2026-10-29T00:00:00Z"),
      make("d", "UNANSWERED", false, "2026-10-29T00:00:00Z"),
      make("e", "REVEALED", true, "2026-10-29T00:00:00Z"),
      make("old", "INCORRECT", false, "2026-09-30T00:00:00Z", 500),
    ],
  };
  assert.equal(
    Math.round(model.weaknessFields(data, filters)[0].wrongRate),
    33,
  );
  assert.equal(model.weaknessRateBasis(data, filters), "first30Days");
});
test("last-seven-day mastery uses the Seoul date and excludes reactivated weaknesses", () => {
  const data = {
    serverDate: "2026-10-30",
    questions: [
      { source: "AI", status: "MASTERED", masteredAt: "2026-10-23T15:00:00Z" },
      { source: "CBT", status: "MASTERED", masteredAt: "2026-10-23T14:59:59Z" },
      { source: "AI", status: "WEAKNESS", masteredAt: "2026-10-29T00:00:00Z" },
    ],
  };
  assert.equal(model.recentlyMastered(data, filters), 1);
  assert.equal(model.recentlyMastered(undefined, filters), null);
});
const question = (id, source, subject, rate, extra = {}) => ({
  id: source + ":" + id,
  questionId: id,
  source,
  subject,
  collectionRef: source + ":" + id,
  status: "WEAKNESS",
  confused: false,
  wrong: true,
  consecutiveCorrect: 0,
  totalAttempts: 10,
  wrongAttempts: rate / 10,
  wrongRate: rate,
  dueDate: "2026-10-27",
  lastPracticedAt: "2026-10-26T01:00:00Z",
  lastWrongAt: "2026-10-26T01:00:00Z",
  ...extra,
});
const library = {
  serverDate: "2026-10-28",
  questions: [
    question("1", "HANDCRAFTED", "약리학", 80),
    question("2", "AI", "임상약학", 90, {
      dueDate: "2026-10-28",
      lastWrongAt: "2026-10-27T01:00:00Z",
    }),
    question("3", "CBT", "약제학", 60),
    question("4", "CBT", "생약학", 20),
    question("5", "AI", "오늘 푼 문제", 100, {
      dueDate: "2026-10-29",
      lastPracticedAt: "2026-10-28T01:00:00Z",
    }),
    question("6", "CBT", "극복 분야", 100, {
      status: "MASTERED",
      dueDate: null,
      consecutiveCorrect: 2,
    }),
    question("7", "AI", "헷갈림 분야", 0, {
      wrong: false,
      confused: true,
      totalAttempts: 1,
      wrongAttempts: 0,
    }),
  ],
  collections: [
    {
      collectionRef: "HANDCRAFTED:1",
      source: "HANDCRAFTED",
      title: "약리학 전문검수문제",
    },
    { collectionRef: "AI:2", source: "AI", title: "임상약학 AI 문제" },
    { collectionRef: "CBT:3", source: "CBT", title: "약제학 CBT" },
    { collectionRef: "CBT:4", source: "CBT", title: "생약학 CBT" },
    { collectionRef: "AI:7", source: "AI", title: "헷갈린 AI 문제" },
  ],
};

test("filters preserve one range and sort, multiple sources and an explicit empty selection", () => {
  const selected = model.readWeaknessFilters({
    range: "wrong",
    sources: "AI,CBT,AI,invalid",
    sort: "accuracy",
  });
  assert.deepEqual(normal(selected), {
    range: "wrong",
    sources: ["CBT", "AI"],
    sort: "accuracy",
  });
  const url = new URL(model.weaknessHref(selected), "https://app.example");
  assert.deepEqual(
    normal(model.readWeaknessFilters(Object.fromEntries(url.searchParams))),
    normal(selected),
  );
  assert.deepEqual(
    normal(model.readWeaknessFilters({ sources: "" }).sources),
    [],
  );
  assert.equal(model.weaknessCount(undefined, filters), null);
});

test("every range hides questions practiced today and mastered questions; wrong-only excludes confusion-only", () => {
  for (const range of ["all", "today", "wrong"]) {
    const questions = model.weaknessQuestions(library, { ...filters, range });
    assert.ok(
      !questions.some((q) => q.questionId === "5" || q.questionId === "6"),
    );
  }
  assert.equal(model.weaknessCount(library, { ...filters, range: "today" }), 5);
  assert.equal(model.weaknessCount(library, { ...filters, range: "wrong" }), 4);
  assert.equal(model.weaknessCount(library, { ...filters, sources: [] }), 0);
});

test("all three sorts use their real fields and source filters apply to both count and order", () => {
  const ids = (sort) =>
    normal(
      model
        .weaknessQuestions(library, { ...filters, sort })
        .map((q) => q.questionId),
    );
  assert.equal(ids("due").at(-1), "2");
  assert.deepEqual(ids("accuracy").slice(0, 3), ["2", "1", "3"]);
  assert.equal(ids("recent")[0], "2");
  assert.deepEqual(
    normal(
      model
        .weaknessQuestions(library, { ...filters, sources: ["HANDCRAFTED"] })
        .map((q) => q.questionId),
    ),
    ["1"],
  );
  const tie = question("8", "AI", "같은 날짜", 0, { lastWrongAt: null });
  assert.ok(
    Number.isFinite(
      model.compareWeakness("recent")(tie, { ...tie, id: "AI:9" }),
    ),
  );
});

test("subject weakness rates aggregate answer counts and keep only fields with unresolved weaknesses", () => {
  const data = {
    ...library,
    questions: [
      question("1", "AI", "같은 분야", 100, {
        totalAttempts: 1,
        wrongAttempts: 1,
      }),
      question("2", "AI", "같은 분야", 10, {
        status: "HISTORY",
        totalAttempts: 9,
        wrongAttempts: 1,
      }),
      question("3", "AI", "다른 분야", 70, {
        totalAttempts: 10,
        wrongAttempts: 7,
      }),
      question("4", "AI", "극복 분야", 100, { status: "MASTERED" }),
    ],
  };
  const fields = model.weaknessFields(data, filters);
  assert.deepEqual(normal(fields.map((f) => [f.subject, f.wrongRate])), [
    ["다른 분야", 70],
    ["같은 분야", 20],
  ]);
});

test("mixed history uses the same cumulative basis for all subjects and respects source filters", () => {
  const data = {
    ...library,
    questions: [
      question("1", "AI", "약리학", 20, {
        firstPracticedAt: "2026-10-27T00:00:00Z",
        firstOutcome: "INCORRECT",
      }),
      question("2", "CBT", "약제학", 80),
      question("3", "AI", "약리학", 0, {
        status: "UNATTEMPTED",
        totalAttempts: 0,
        wrongAttempts: 0,
        firstPracticedAt: null,
        firstOutcome: null,
      }),
    ],
  };
  assert.equal(model.weaknessRateBasis(data, filters), "allAttempts");
  assert.deepEqual(
    normal(
      model.weaknessFields(data, filters).map((f) => [f.subject, f.wrongRate]),
    ),
    [
      ["약제학", 80],
      ["약리학", 20],
    ],
  );
  const ai = { ...filters, sources: ["AI"] };
  assert.equal(model.weaknessRateBasis(data, ai), "first30Days");
  assert.equal(model.weaknessFields(data, ai)[0].wrongRate, 100);
  assert.equal(
    model.weaknessRateBasis(
      {
        ...data,
        questions: data.questions.map((q) => ({
          ...q,
          firstPracticedAt: null,
        })),
      },
      filters,
    ),
    "allAttempts",
  );
});

test("unanswered and zero-error subjects stay eligible for review without becoming chart errors", () => {
  const data = {
    ...library,
    questions: [
      question("1", "AI", "미응답 과목", 100, {
        firstPracticedAt: "2026-10-27T00:00:00Z",
        firstOutcome: "UNANSWERED",
      }),
      question("2", "AI", "북마크 과목", 0, {
        firstPracticedAt: "2026-10-27T00:00:00Z",
        firstOutcome: "CORRECT",
        bookmarked: true,
      }),
    ],
  };
  assert.equal(model.weaknessQuestions(data, filters).length, 2);
  assert.ok(
    model.weaknessFields(data, filters).every((f) => f.wrongRate === 0),
  );
  assert.deepEqual(normal(model.weaknessFields(undefined, filters)), []);
});

test("weakness API is read once and failures remain errors", async () => {
  const calls = [];
  const read = loader(
    {},
    {
      "@/lib/client/fetch": {
        fetchAPI: async (...args) => {
          calls.push(args);
          return library;
        },
      },
    },
  )("lib/client/weakness.ts").readWeaknessLibrary;
  assert.equal(await read(), library);
  assert.deepEqual(calls, [["/api/learning/weakness", "GET"]]);
  const failure = loader(
    {},
    {
      "@/lib/client/fetch": {
        fetchAPI: async () => {
          throw Error("offline");
        },
      },
    },
  )("lib/client/weakness.ts").readWeaknessLibrary;
  await assert.rejects(failure(), /offline/);
});

function nodes(element) {
  if (Array.isArray(element)) return element.flatMap(nodes);
  if (!element || typeof element !== "object") return [];
  return [element, ...nodes(element.props?.children)];
}
function harness(file, props, data = library) {
  let index = 0;
  const slots = [],
    navigation = [],
    requests = [];
  const hooks = {
    ...React,
    useEffect() {},
    useRef(initial) {
      const key = index++;
      if (!(key in slots)) slots[key] = { current: initial };
      return slots[key];
    },
    useState(initial) {
      const key = index++;
      if (!(key in slots))
        slots[key] = typeof initial === "function" ? initial() : initial;
      return [
        slots[key],
        (value) => {
          slots[key] = typeof value === "function" ? value(slots[key]) : value;
        },
      ];
    },
  };
  const wrap =
    (tag) =>
    ({ children, ...props }) =>
      React.createElement(tag, props, children);
  const Component = loader(
    {},
    {
      react: hooks,
      "@/components/molecules/AppShell": {
        AppShell: ({ children }) => children,
      },
      "@/hooks/useAuthIdentity": { useAuthIdentity: () => "test-user" },
      "./WeaknessRatesSheet": () => null,
      "lucide-react": new Proxy({}, { get: () => () => null }),
      "@/public/icons/question-bank.svg": () => null,
      "@/public/icons/settings.svg": (props) =>
        React.createElement("svg", props),
      "@/components/ui/dialog": {
        Dialog: ({ open, children }) =>
          open ? React.createElement("div", null, children) : null,
        DialogContent: wrap("div"),
        DialogTitle: wrap("h2"),
        DialogDescription: wrap("p"),
      },
      "@/lib/navigation": {
        useRouter: () => ({ push: (href) => navigation.push(href) }),
      },
      "@/hooks/queries/useWeaknessQuery": {
        useWeaknessQuery: () => ({
          data,
          isLoading: false,
          isError: false,
          refetch() {},
        }),
      },
      "@/hooks/mutations/useStartWeaknessMutation": {
        useStartWeaknessMutation: () => ({
          isPending: false,
          isError: false,
          mutate(request, options) {
            requests.push(request);
            options?.onSuccess({
              engine: "LEGACY_AI",
              result: { sessionId: "501" },
            });
          },
        }),
      },
    },
  )(file).default;
  return {
    navigation,
    requests,
    render() {
      index = 0;
      return Component(props);
    },
  };
}

test("main keeps only five rates and passes every positive rate to the separate sheet", () => {
  const h = harness(
    "app/(learn)/learning/weakness/_components/WeaknessMain.tsx",
    { filters },
    {
      ...library,
      questions: [
        ...library.questions,
        question("8", "AI", "여섯 번째 과목", 10),
      ],
    },
  );
  const tree = h.render();
  const ranking = nodes(tree).find(
    (n) => n.props?.id === "weakness-field-rates",
  );
  const rankHtml = renderToStaticMarkup(ranking);
  assert.ok(rankHtml.indexOf("오늘 푼 문제") < rankHtml.indexOf("임상약학"));
  assert.ok(rankHtml.indexOf("임상약학") < rankHtml.indexOf("약리학"));
  assert.match(rankHtml, /생약학/);
  assert.doesNotMatch(rankHtml, /여섯 번째 과목/);
  const settingsLink = nodes(tree).find(
    (n) => n.props?.["aria-label"] === "나의 약점 분야 설정",
  );
  assert.match(settingsLink.props.href, /\/weakness\/areas\?/);
  assert.match(renderToStaticMarkup(settingsLink), /필터/);
  const section = nodes(tree).find(
    (n) => n.props?.["aria-label"] === "나의 약점 분야",
  );
  assert.match(renderToStaticMarkup(section), /지난 7일 극복한 문제/);
  const trigger = nodes(tree).find(
    (n) => n.props?.["aria-label"] === "과목별 오답률 전체보기",
  );
  assert.equal(trigger.props["aria-expanded"], false);
  trigger.props.onClick();
  const opened = h.render();
  assert.equal(
    renderToStaticMarkup(
      nodes(opened).find((n) => n.props?.id === "weakness-field-rates"),
    ),
    rankHtml,
  );
  const sheet = nodes(opened).find((n) => n.props?.basis);
  assert.equal(sheet.props.open, true);
  assert.equal(sheet.props.basis, "allAttempts");
  assert.equal(sheet.props.fields.length, 6);
  assert.ok(sheet.props.fields.some((f) => f.subject === "여섯 번째 과목"));
  assert.ok(sheet.props.fields.some((f) => f.subject === "생약학"));
  assert.ok(!sheet.props.fields.some((f) => f.subject === "헷갈림 분야"));
  sheet.props.onOpenChange(false);
  assert.equal(nodes(h.render()).find((n) => n.props?.basis).props.open, false);
});

test("a collection starts the selected range, source and sort instead of opening an unfiltered library", () => {
  const selected = {
    ...filters,
    sort: "accuracy",
    range: "wrong",
    sources: ["AI"],
  };
  const h = harness(
    "app/(learn)/learning/weakness/_components/WeaknessMain.tsx",
    { filters: selected },
  );
  nodes(h.render())
    .find((n) => n.props?.["aria-label"] === "AI 생성 복습 모음 보기")
    .props.onClick({ currentTarget: { focus() {} } });
  nodes(h.render())
    .find((n) => n.type === "button" && n.key === "AI:2")
    .props.onClick();
  assert.equal(h.requests[0].source, "AI");
  assert.equal(h.requests[0].collectionRef, "AI:2");
  assert.equal(h.requests[0].range, "wrong");
  assert.equal(h.requests[0].sort, "accuracy");
  assert.match(h.requests[0].idempotencyKey, /^[0-9a-f-]{36}$/);
  assert.deepEqual(h.navigation, ["/learning/ai?session=501"]);
});

test("settings keep single choices and multiple sources, display today's count and return to main", () => {
  const h = harness(
    "app/(learn)/learning/weakness/_components/WeaknessSettings.tsx",
    { initialFilters: filters },
  );
  let tree = h.render();
  nodes(tree)
    .find((n) => n.type === "input" && n.props.value === "wrong")
    .props.onChange();
  nodes(h.render())
    .find((n) => n.type === "input" && n.props.value === "CBT")
    .props.onChange();
  nodes(h.render())
    .find((n) => n.type === "input" && n.props.value === "recent")
    .props.onChange();
  tree = h.render();
  assert.equal(
    nodes(tree).filter(
      (n) =>
        n.type === "input" &&
        n.props.name === "weakness-range" &&
        n.props.checked,
    ).length,
    1,
  );
  const footer = nodes(tree).find((n) => n.type === "footer");
  assert.ok(footer.props.className.includes("fixed"));
  assert.match(renderToStaticMarkup(footer), /필터 적용/);
  assert.doesNotMatch(renderToStaticMarkup(footer), /약점공략 시작/);
  nodes(footer)
    .find((n) => n.props?.onClick)
    .props.onClick();
  const url = new URL(h.navigation[0], "https://app.example");
  assert.equal(url.pathname, "/learning/weakness");
  assert.equal(url.searchParams.get("sources"), "HANDCRAFTED,AI");
  assert.equal(url.searchParams.get("sort"), "recent");
});

test("classification has the requested title and all five rules; mastered questions have a separate list", async () => {
  const load = loader(
    {},
    {
      "lucide-react": new Proxy({}, { get: () => () => null }),
      "@/public/icons/question-bank.svg": () => null,
      "@/public/icons/settings.svg": (props) =>
        React.createElement("svg", props),
      "@/lib/navigation": { useRouter: () => ({ push() {} }) },
    },
  );
  const Page = load(
    "app/(learn)/learning/weakness/classification/page.tsx",
  ).default;
  const html = renderToStaticMarkup(
    await Page({ searchParams: Promise.resolve({}) }),
  );
  for (const text of [
    "학습 분류 기준",
    "미풀이 문제",
    "문제 풀기",
    "맞힌 문제",
    "전체 학습 기록",
    "틀린 문제",
    "북마크한 문제",
    "복습 완료",
    "극복한 문제",
  ])
    assert.ok(html.includes(text), text);
  assert.ok(!html.includes("추후 연결"));
  const h = harness(
    "app/(learn)/learning/weakness/_components/MasteredQuestions.tsx",
    { filters },
  );
  const mastered = renderToStaticMarkup(h.render());
  assert.ok(mastered.includes("극복 분야"));
  assert.ok(!mastered.includes("약리학"));
});

test("bookmark control requests an explicit state and reconciles errors before another action", async () => {
  const sent = [];
  const mutation = {
    isPending: false,
    isError: false,
    mutate: (value) => sent.push(value),
    reset: () => {
      mutation.isError = false;
    },
  };
  const load = loader(
    {},
    {
      "lucide-react": new Proxy({}, { get: () => () => null }),
      "@/hooks/useQuestionBookmarks": {
        useQuestionBookmarks: () => ({
          data: new Set(),
          isError: false,
          refetch: async () => ({ isError: false }),
        }),
        useQuestionBookmarkMutation: () => mutation,
      },
    },
  );
  const Toggle = load(
    "components/learning/QuestionBookmark.tsx",
  ).QuestionBookmark;
  const shell = Toggle({ source: "AI", questionId: "7" });
  let tree = shell.type(shell.props);
  nodes(tree)
    .find((n) => n.type === "button")
    .props.onClick();
  assert.equal(sent[0].enabled, true);
  mutation.isError = true;
  mutation.variables = sent[0];
  tree = shell.type(shell.props);
  assert.equal(
    nodes(tree).find((n) => n.type === "button").props.disabled,
    true,
  );
  await nodes(tree)
    .filter((n) => n.type === "button")
    .at(-1)
    .props.onClick();
  assert.equal(sent.length, 1);
  assert.equal(mutation.isError, false);
});

test("review day labels use server dates across month, leap-year and year boundaries", () => {
  for (const [due, server, expected] of [
    ["2026-10-27", "2026-10-28", "10/27 기한 지남"],
    ["2026-10-28", "2026-10-28", "오늘"],
    ["2026-11-01", "2026-10-31", "내일"],
    ["2028-02-29", "2028-02-28", "내일"],
    ["2027-01-01", "2026-12-31", "내일"],
    ["2026-10-30", "2026-10-28", "10/30"],
  ])
    assert.equal(model.weaknessReviewDay(due, server), expected);
  assert.equal(model.weaknessReviewDay(null, library.serverDate), null);
  assert.equal(model.weaknessReviewDay("2026-10-29", undefined), null);
});

test("scheduled cards include tomorrow while today's count, range and source filters stay strict", () => {
  const data = {
    ...library,
    questions: [
      ...library.questions,
      question("8", "AI", "더 나중 복습", 100, { dueDate: "2026-10-30" }),
    ],
  };
  const scheduled = model.scheduledWeaknessQuestions(data, filters);
  assert.ok(scheduled.some((q) => q.questionId === "5"));
  assert.ok(
    !scheduled.some((q) => q.questionId === "6" || q.questionId === "8"),
  );
  assert.equal(model.weaknessCount(data, filters), 5);
  assert.ok(
    !model
      .scheduledWeaknessQuestions(data, { ...filters, range: "today" })
      .some((q) => q.questionId === "5"),
  );
  const ai = model.scheduledWeaknessQuestions(data, {
    ...filters,
    sources: ["AI"],
    range: "wrong",
  });
  assert.deepEqual(normal(ai.map((q) => q.questionId)), ["2", "5"]);
});

test("tomorrow collections cannot start a practice and dates remain available in the detail dialog", () => {
  const data = {
    ...library,
    questions: [
      ...library.questions,
      question("10", "AI", "임상약학", 50, {
        collectionRef: "AI:2",
        dueDate: "2026-10-29",
        lastPracticedAt: "2026-10-28T01:00:00Z",
      }),
    ],
    collections: [
      ...library.collections,
      { collectionRef: "AI:5", source: "AI", title: "내일 임상약학 복습" },
    ],
  };
  const h = harness(
    "app/(learn)/learning/weakness/_components/WeaknessMain.tsx",
    { filters },
    data,
  );
  let tree = h.render();
  nodes(tree)
    .find((n) => n.type === "button" && n.key === "오늘 푼 문제")
    .props.onClick();
  nodes(h.render())
    .find((n) => n.props?.["aria-label"] === "AI 생성 복습 모음 보기")
    .props.onClick({ currentTarget: { focus() {} } });
  tree = h.render();
  const tomorrow = nodes(tree).find(
    (n) => n.type === "button" && n.key === "AI:5",
  );
  assert.equal(tomorrow.props.disabled, true);
  const html = renderToStaticMarkup(
    nodes(tree).find((n) => n.props?.["data-review-collection"] === "AI:5"),
  );
  assert.match(html, /내일 복습 예정/);
  assert.match(html, /AI 생성/);
  tomorrow.props.onClick();
  assert.deepEqual(h.requests, []);
  nodes(tree)
    .find((n) => n.type === "button" && n.key === "임상약학")
    .props.onClick();
  tree = h.render();
  const today = nodes(tree).find(
    (n) => n.type === "button" && n.key === "AI:2",
  );
  assert.equal(today.props.disabled, false);
  nodes(nodes(tree).find((n) => n.props?.["data-review-collection"] === "AI:2"))
    .find((n) => n.props?.["aria-haspopup"] === "dialog")
    .props.onClick({ currentTarget: { focus() {} } });
  assert.match(renderToStaticMarkup(h.render()), /다음 복습 오늘/);
  assert.ok(renderToStaticMarkup(today).includes("1문제"));
  nodes(tree)
    .find((n) => n.type === "button" && n.key === "오늘 푼 문제")
    .props.onClick();
  tree = h.render();
  assert.equal(
    nodes(tree).some((n) => n.props?.["aria-label"] === "모아서 복습"),
    false,
  );
});

test("signed-out weakness pages show a login action retaining their filters instead of a permanent loader", () => {
  const make = (userId) =>
    loader(
      {},
      {
        "@/hooks/useAuthIdentity": { useAuthIdentity: () => userId },
        "@/components/molecules/AppShell": {
          AppShell: ({ children }) => children,
        },
        "@/components/molecules/PracticeHeader": { PracticeHeader: () => null },
      },
    )("app/(learn)/learning/weakness/_components/WeaknessAccess.tsx")
      .WeaknessAccess;
  const Gate = make(null);
  const selected = {
    ...filters,
    range: "wrong",
    sort: "recent",
    sources: ["AI"],
  };
  for (const page of ["", "areas", "mastered"]) {
    const returnTo = model.weaknessHref(selected, page);
    const html = renderToStaticMarkup(
      React.createElement(
        Gate,
        { returnTo },
        React.createElement("p", null, "불러오는 중"),
      ),
    );
    assert.match(html, /로그인하고 약점공략 보기/);
    assert.doesNotMatch(html, /불러오는 중/);
    const href = html.match(/href="([^"]+)"/)[1].replaceAll("&amp;", "&");
    const login = new URL(href, "https://app.example");
    assert.equal(login.pathname, "/login");
    assert.equal(login.searchParams.get("returnTo"), returnTo);
  }
  const SignedIn = make("test-user");
  assert.equal(
    renderToStaticMarkup(
      React.createElement(
        SignedIn,
        { returnTo: "/learning/weakness" },
        "학습 기록",
      ),
    ),
    "학습 기록",
  );
});

test("main, settings and mastered routes gate their data before mounting queries and preserve the return location", async () => {
  const load = loader(
    {},
    {
      "lucide-react": new Proxy({}, { get: () => () => null }),
      "@/hooks/useAuthIdentity": { useAuthIdentity: () => null },
      "@/components/molecules/AppShell": {
        AppShell: ({ children }) => children,
      },
      "@/components/molecules/PracticeHeader": { PracticeHeader: () => null },
      "@/hooks/queries/useWeaknessQuery": {
        useWeaknessQuery: () => {
          throw new Error("signed-out query mounted");
        },
      },
      "@/public/icons/question-bank.svg": () => null,
      "@/public/icons/settings.svg": () => null,
    },
  );
  const query = { range: "wrong", sources: "AI,CBT", sort: "recent" };
  for (const page of ["", "areas/", "mastered/"]) {
    const Page = load(`app/(learn)/learning/weakness/${page}page.tsx`).default;
    const tree = await Page({ searchParams: Promise.resolve(query) });
    assert.equal(
      tree.props.returnTo,
      model.weaknessHref(
        model.readWeaknessFilters(query),
        page.replace("/", ""),
      ),
    );
    const html = renderToStaticMarkup(tree);
    assert.match(html, /로그인하고 약점공략 보기/);
    assert.doesNotMatch(html, /불러오는 중/);
  }
});

test("the main starts only today's selected questions and exposes per-question review as a separate disclosure", () => {
  const h = harness(
    "app/(learn)/learning/weakness/_components/WeaknessMain.tsx",
    { filters: { ...filters, sources: ["HANDCRAFTED"] } },
  );
  const tree = h.render();
  const html = renderToStaticMarkup(tree);
  assert.match(html, /오늘의 복습 목표/);
  assert.doesNotMatch(html, /북마크·오답·미응답 문제를 복습해요/);
  nodes(tree)
    .find((n) => n.props?.["aria-label"] === "전문검수문제 복습 모음 보기")
    .props.onClick({ currentTarget: { focus() {} } });
  const detail = nodes(h.render()).find((n) =>
    n.props?.["aria-label"]?.endsWith("복습 현황 보기"),
  );
  assert.ok(detail);
  detail.props.onClick({ currentTarget: { focus() {} } });
  const detailHtml = renderToStaticMarkup(h.render());
  assert.match(detailHtml, /다음 복습/);
  assert.match(detailHtml, /완료한 단계/);
  assert.match(detailHtml, /최근 오답/);
  nodes(h.render())
    .find((n) => n.type === "button" && n.key === "HANDCRAFTED:1")
    .props.onClick();
  assert.equal(h.requests[0].source, "HANDCRAFTED");
  assert.equal(h.requests[0].collectionRef, "HANDCRAFTED:1");
  assert.equal(h.requests[0].range, filters.range);
  assert.equal(h.requests[0].sort, filters.sort);
});

test("daily goal is independent of the backlog while selected-subject counts and starts agree", () => {
  const data = {
    ...library,
    reviewSessionSize: 5,
    reviewedToday: 2,
    questions: [
      question("1", "AI", "약리학", 80, { collectionRef: "mixed" }),
      question("2", "AI", "약리학", 80, {
        collectionRef: "mixed",
        dueDate: "2026-10-29",
      }),
      ...Array.from({ length: 9 }, (_, i) =>
        question(String(10 + i), "AI", "생화학", 60, {
          collectionRef: "mixed",
        }),
      ),
    ],
    collections: [
      { collectionRef: "mixed", source: "AI", title: "혼합 과목 문제 모음" },
    ],
  };
  const h = harness(
    "app/(learn)/learning/weakness/_components/WeaknessMain.tsx",
    { filters },
    data,
  );
  let tree = h.render();
  const goal = () =>
    renderToStaticMarkup(
      nodes(tree).find((n) => n.props?.id === "weakness-today-count"),
    );
  assert.match(goal(), />5<span/);
  const progress = nodes(tree).find((n) => n.props?.role === "progressbar");
  assert.equal(progress.props["aria-valuenow"], 2);
  assert.equal(progress.props["aria-valuemax"], 5);
  assert.equal(progress.props["aria-valuetext"], "오늘 2문제 완료, 목표 5문제");
  assert.match(
    renderToStaticMarkup(tree),
    /약리학 · 지금 복습 1문제.*내일 예정 1문제/,
  );
  assert.equal(
    nodes(tree).some((n) => n.props?.["aria-label"] === "모아서 복습"),
    false,
  );
  const collection = nodes(tree).find(
    (n) => n.props?.["data-review-source"] === "AI",
  );
  assert.match(renderToStaticMarkup(collection), /지금 복습 1문제/);
  nodes(tree)
    .find((n) => n.type === "button" && n.key === "생화학")
    .props.onClick();
  tree = h.render();
  assert.match(goal(), />5<span/);
  assert.match(renderToStaticMarkup(tree), /생화학 · 지금 복습 9문제/);
  const start = nodes(tree).find(
    (n) => n.props?.["aria-label"] === "복습 시작",
  );
  start.props.onClick();
  assert.equal(h.requests[0].subject, "생화학");
  assert.equal(h.requests[0].source, "AI");
  assert.equal(h.requests[0].count, undefined);
  assert.equal(h.requests[0].questionCount, undefined);
  assert.equal(h.requests[0].collectionRef, undefined);
});

test("same-source collections collapse into one row and the floating action starts only available questions", () => {
  const data = {
    ...library,
    questions: [
      question("1", "AI", "약리학", 80),
      question("2", "AI", "약리학", 80),
      question("3", "AI", "약리학", 80, { dueDate: "2026-10-29" }),
    ],
    collections: [1, 2, 3].map((id) => ({
      collectionRef: `AI:${id}`,
      source: "AI",
      title: `복습 모음 ${id}`,
    })),
  };
  const h = harness(
    "app/(learn)/learning/weakness/_components/WeaknessMain.tsx",
    { filters },
    data,
  );
  const tree = h.render();
  assert.equal(
    nodes(tree).some((n) => n.type === "footer"),
    true,
  );
  assert.equal(
    nodes(tree).filter((n) => n.props?.["data-review-source"]).length,
    1,
  );
  assert.equal(
    nodes(tree).filter((n) => n.props?.["data-review-collection"]).length,
    0,
  );
  const combined = nodes(tree).find(
    (n) => n.props?.["aria-label"] === "복습 시작",
  );
  assert.ok(combined);
  combined.props.onClick();
  assert.equal(h.requests[0].collectionRef, undefined);
  assert.equal(h.requests[0].subject, "약리학");
  assert.equal(h.requests[0].source, "AI");
  assert.equal(h.requests[0].range, filters.range);
  assert.equal(h.requests[0].sort, filters.sort);

  const oneHarness = harness(
    "app/(learn)/learning/weakness/_components/WeaknessMain.tsx",
    { filters },
    {
      ...data,
      questions: data.questions.filter((q) => q.questionId !== "2"),
    },
  );
  const oneAvailable = oneHarness.render();
  assert.equal(
    nodes(oneAvailable).some((n) => n.props?.["aria-label"] === "모아서 복습"),
    false,
  );
  nodes(oneAvailable)
    .find((n) => n.props?.["aria-label"] === "AI 생성 복습 모음 보기")
    .props.onClick({ currentTarget: { focus() {} } });
  assert.equal(
    nodes(oneHarness.render()).find(
      (n) => n.type === "button" && n.key === "AI:1",
    ).props.disabled,
    false,
  );
  assert.equal(
    nodes(oneHarness.render()).find(
      (n) => n.type === "button" && n.key === "AI:3",
    ).props.disabled,
    true,
  );
});

test("daily goal selection updates progress and sends questionCount only when the server supports it", () => {
  for (const maximum of [undefined, 4, 30]) {
    const data = {
      ...library,
      reviewSessionSize: 5,
      reviewedToday: 2,
      maxReviewSessionSize: maximum,
      questions: Array.from({ length: 12 }, (_, index) =>
        question(String(index + 1), "AI", "약리학", 60),
      ),
    };
    const h = harness(
      "app/(learn)/learning/weakness/_components/WeaknessMain.tsx",
      { filters },
      data,
    );
    nodes(h.render())
      .find((n) => n.props?.["aria-label"] === "목표 문제 수 변경")
      .props.onClick();
    const options = nodes(h.render()).find(
      (n) => n.props?.["aria-label"] === "목표 문제 수",
    );
    nodes(options)
      .find((n) => n.type === "button" && n.key === "10")
      .props.onClick();
    const tree = h.render();
    const progress = nodes(tree).find((n) => n.props?.role === "progressbar");
    assert.equal(progress.props["aria-valuemax"], 10);
    assert.equal(progress.props["aria-valuenow"], 2);
    nodes(tree)
      .find((n) => n.props?.["aria-label"] === "복습 시작")
      .props.onClick();
    assert.equal(h.requests[0].count, undefined);
    assert.equal(
      h.requests[0].questionCount,
      maximum ? Math.min(10, maximum) : undefined,
    );
    assert.equal(h.requests[0].subject, "약리학");
  }
});
