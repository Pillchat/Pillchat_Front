import assert from "node:assert/strict";
import test from "node:test";
import { loader } from "./helpers/load-ts.mjs";

const directory = [
  { subjectId: 1, name: "생화학", categoryName: "기초약학" },
  { subjectId: 2, name: "약물학", categoryName: "기초약학" },
  { subjectId: 3, name: "임상약학", categoryName: "임상" },
];
const catalog = {
  banks: [],
  capabilities: { handcraftedMultiTopic: true },
  subjects: [
    {
      subjectId: "biochemistry",
      name: "생화학",
      availableCount: 153,
      topics: [
        { topicId: "topic-1", name: "대사", availableCount: 3 },
        { topicId: "topic-2", name: "핵산", availableCount: 100 },
        { topicId: "topic-3", name: "효소", availableCount: 50 },
        { topicId: "topic-0", name: "준비 중인 주제", availableCount: 0 },
      ],
      units: [
        {
          unitId: "unit-1",
          name: "생체분자",
          topicIds: ["topic-1", "topic-2", "topic-0"],
        },
        { unitId: "unit-2", name: "생체반응", topicIds: ["topic-3"] },
      ],
      sourceRevisions: [{ bankId: "real-bank", revisionId: "real-revision" }],
    },
  ],
};
const { handcraftedSubjects } = loader()("lib/learning/handcraftedSubjects.ts");

test("all AI subjects remain visible with actual handcrafted counts and original attempt identity", () => {
  const options = handcraftedSubjects(directory, catalog);
  assert.equal(options.length, 3);
  assert.equal(options[0].availableCount, 153);
  assert.equal(options[0].learningSubject.subjectId, "biochemistry");
  assert.equal(
    options[0].learningSubject.sourceRevisions[0].revisionId,
    "real-revision",
  );
  assert.equal(options[1].availableCount, 0);
  assert.equal(options[1].learningSubject, undefined);
});
test("an ID collision with a different subject never borrows its question count", () => {
  const collision = {
    banks: [],
    subjects: [{ ...catalog.subjects[0], subjectId: "2" }],
  };
  const options = handcraftedSubjects(directory, collision);
  assert.equal(options[0].availableCount, 153);
  assert.equal(options[1].availableCount, 0);
});

function nodes(element) {
  if (!element || typeof element !== "object") return [];
  if (Array.isArray(element)) return element.flatMap(nodes);
  return [element, ...nodes(element.props?.children)];
}
function setup(
  data = catalog,
  query = { data: directory, isPending: false, isError: false },
  availabilityOverride,
  search = "",
) {
  let cursor = 0;
  const slots = [];
  const calls = [];
  let effects = [];
  let tree;
  const hooks = {
    useState(initial) {
      const index = cursor++;
      if (!(index in slots)) slots[index] = initial;
      return [
        slots[index],
        (value) => {
          slots[index] =
            typeof value === "function" ? value(slots[index]) : value;
        },
      ];
    },
    useEffect(fn) {
      effects.push(fn);
    },
    useRef(initial) {
      const index = cursor++;
      return (slots[index] ??= { current: initial });
    },
  };
  const load = loader(
    {
      window: {
        location: {
          href: "https://app.example/questionbank/handcrafted",
          search,
        },
        history: { replaceState() {} },
      },
    },
    {
      react: hooks,
      "lucide-react": new Proxy({}, { get: () => () => null }),
      "@/hooks/queries/useHandcraftedSelectionQueries": {
        useHandcraftedSubjectsQuery: () => query,
        useHandcraftedAvailabilityQuery: (subjectId, filter) =>
          availabilityOverride ?? {
            data: {
              newCount:
                (filter?.topicId
                  ? data?.subjects
                      .find((s) => s.subjectId === subjectId)
                      ?.topics.find((t) => t.topicId === filter.topicId)
                      ?.availableCount
                  : filter?.topicIds
                    ? data?.subjects
                        .find((s) => s.subjectId === subjectId)
                        ?.topics.filter((t) =>
                          filter.topicIds.includes(t.topicId),
                        )
                        .reduce((sum, t) => sum + t.availableCount, 0)
                    : data?.subjects.find((s) => s.subjectId === subjectId)
                        ?.availableCount) ?? 0,
              answeredCount: 0,
              inProgressCount: 0,
              weaknessCount: 0,
            },
            isPending: false,
            isError: false,
            refetch: () => {},
          },
      },
      "@tanstack/react-query": { useQuery: () => query },
      "@/hooks/useAuthIdentity": { useAuthIdentity: () => "user-1" },
      "@/lib/client/fetch": {
        fetchAPI: () => {
          throw new Error("unexpected fetch");
        },
      },
      "next/link": () => null,
      "@/components/atoms/LoadingIndicator": { LoadingIndicator: () => null },
    },
  );
  const View = load(
    "components/learning/practice/HandcraftedSetup.tsx",
  ).default;
  const session = {
    catalog: data,
    disabled: false,
    busy: false,
    history: [],
    startHandcrafted(...args) {
      calls.push(JSON.parse(JSON.stringify(args)));
      return Promise.resolve(true);
    },
  };
  const render = () => {
    cursor = 0;
    effects = [];
    tree = View({ session });
    effects.forEach((fn) => fn());
    return tree;
  };
  render();
  render();
  return {
    render,
    calls,
    find: (predicate) => nodes(tree).find(predicate),
    all: (predicate) => nodes(tree).filter(predicate),
    submit() {
      nodes(tree)
        .find((node) => node.type === "form")
        .props.onSubmit({ preventDefault() {} });
    },
  };
}
function click(h, label, groupLabel) {
  const tree = groupLabel
    ? h.find((node) => node.props?.["aria-label"] === groupLabel)
    : h.render();
  const button = nodes(tree).find(
    (node) => node.type === "button" && node.props.children === label,
  );
  assert.ok(button, `Missing button: ${label}`);
  button.props.onClick();
  h.render();
}
function allScope(h) {
  click(h, "전체 단원", "단원 선택");
  click(h, "전체", "세부주제 선택");
}
const countField = (h) =>
  h.find(
    (node) =>
      node.type === "fieldset" &&
      nodes(node).some(
        (child) =>
          child.type === "legend" &&
          child.props.children === "몇 문제를 풀까요?",
      ),
  );
const submitButton = (h) =>
  h.find((node) => node.type === "button" && node.props.type === "submit");

test("scope starts with units only; choosing a unit shows its tag and topics, then the count", () => {
  const h = setup();
  assert.equal(
    h.find((n) => n.type === "option" && n.props.value === "2").props.disabled,
    true,
  );
  assert.equal(
    h
      .find((n) => n.type === "option" && n.props.value === "1")
      .props.children.join(""),
    "생화학 (153문항)",
  );
  assert.equal(countField(h), undefined);
  assert.equal(
    h.find((n) => n.props?.["aria-label"]?.startsWith("단원 변경")),
    undefined,
  );
  h.submit();
  assert.equal(h.calls.length, 0);
  click(h, "생체분자", "단원 선택");
  assert.ok(
    h.find(
      (n) => n.props?.["aria-label"] === "단원 변경, 선택한 범위 생체분자",
    ),
  );
  assert.equal(countField(h), undefined);
  assert.equal(
    h.find((n) => n.type === "button" && n.props.children === "효소"),
    undefined,
  );
  click(h, "대사", "세부주제 선택");
  assert.ok(countField(h));
  assert.equal(submitButton(h).props.disabled, false);
  assert.equal(
    h.find((n) => n.type === "button" && n.props.children === "5문제"),
    undefined,
  );
  h.submit();
  assert.deepEqual(h.calls, [["biochemistry", ["topic-1"], 3]]);
});

test("multiple topics toggle independently and editing/changing units hides counts and clears incompatible selections", () => {
  const h = setup();
  click(h, "생체분자", "단원 선택");
  click(h, "대사", "세부주제 선택");
  click(h, "핵산", "세부주제 선택");
  h.submit();
  assert.deepEqual(h.calls[0], ["biochemistry", ["topic-1", "topic-2"], 3]);
  click(h, "대사", "세부주제 선택");
  h.submit();
  assert.deepEqual(h.calls[1], ["biochemistry", ["topic-2"], 3]);
  h.find(
    (n) => n.props?.["aria-label"] === "단원 변경, 선택한 범위 생체분자",
  ).props.onClick();
  h.render();
  assert.equal(countField(h), undefined);
  assert.equal(submitButton(h).props.disabled, true);
  click(h, "생체반응", "단원 선택");
  assert.equal(countField(h), undefined);
  click(h, "효소", "세부주제 선택");
  h.submit();
  assert.deepEqual(h.calls[2], ["biochemistry", ["topic-3"], 3]);
  click(h, "효소", "세부주제 선택");
  assert.equal(countField(h), undefined);
  assert.equal(submitButton(h).props.disabled, true);
});

test("all topics in a unit stays filtered while whole-subject all explicitly removes the filter", () => {
  const h = setup();
  click(h, "생체분자", "단원 선택");
  click(h, "전체", "세부주제 선택");
  h.submit();
  assert.deepEqual(h.calls[0], [
    "biochemistry",
    ["topic-0", "topic-1", "topic-2"],
    3,
  ]);
  click(h, "전체", "세부주제 선택");
  assert.equal(countField(h), undefined);
  h.find(
    (n) => n.props?.["aria-label"] === "단원 변경, 선택한 범위 생체분자",
  ).props.onClick();
  h.render();
  allScope(h);
  click(h, "최대 30문제");
  h.submit();
  assert.deepEqual(h.calls[1], ["biochemistry", null, 30]);
});

test("flat legacy catalogs do not invent units or send unsupported multi-topic attempts", () => {
  const legacy = {
    ...catalog,
    capabilities: undefined,
    subjects: [{ ...catalog.subjects[0], units: undefined }],
  };
  const h = setup(legacy);
  assert.equal(
    h.find((n) => n.type === "button" && n.props.children === "생체분자"),
    undefined,
  );
  click(h, "전체 범위", "단원 선택");
  click(h, "대사", "주제 선택");
  h.submit();
  assert.deepEqual(h.calls[0], ["biochemistry", ["topic-1"], 3]);
  click(h, "핵산", "주제 선택");
  assert.equal(submitButton(h).props.disabled, true);
  h.submit();
  assert.equal(h.calls.length, 1);
});

test("restores scoped URL selections and rejects stale topic or unit identities", () => {
  const valid = setup(
    catalog,
    undefined,
    undefined,
    "?subject=1&unit=unit-1&topics=topic-1&topics=topic-2&count=5",
  );
  valid.submit();
  assert.deepEqual(valid.calls[0], ["biochemistry", ["topic-1", "topic-2"], 5]);
  const legacy = setup(
    catalog,
    undefined,
    undefined,
    "?subject=1&topic=topic-1",
  );
  legacy.submit();
  assert.deepEqual(legacy.calls[0], ["biochemistry", ["topic-1"], 3]);
  for (const search of [
    "?subject=1&unit=missing&topics=topic-1",
    "?subject=1&unit=unit-1&topics=topic-3",
    "?subject=invalid&unit=unit-1&topics=topic-1",
  ]) {
    const invalid = setup(catalog, undefined, undefined, search);
    invalid.submit();
    assert.equal(invalid.calls.length, 0);
    assert.equal(submitButton(invalid).props.disabled, true);
  }
});

test("unavailable catalogs, pending availability and errors cannot start; counts use remaining new questions", () => {
  for (const data of [{ banks: [], subjects: [] }, null]) {
    const h = setup(data);
    h.submit();
    assert.equal(h.calls.length, 0);
    assert.equal(submitButton(h).props.disabled, true);
  }
  const h = setup(catalog, undefined, {
    data: {
      newCount: 8,
      answeredCount: 12,
      weaknessCount: 5,
      inProgressCount: 2,
    },
    isPending: false,
    isError: false,
  });
  allScope(h);
  assert.match(renderToStaticMarkup(h.render()), /남은 문제 8개/);
  assert.equal(
    h.find((n) => n.type === "button" && n.props.children === "20문제"),
    undefined,
  );
  assert.deepEqual(
    nodes(countField(h))
      .filter((n) => n.type === "button")
      .map((n) => n.props.children),
    ["3문제", "5문제", "전체"],
  );
  h.submit();
  assert.deepEqual(h.calls[0], ["biochemistry", null, 3]);
  nodes(countField(h))
    .find((n) => n.type === "button" && n.props.children === "전체")
    .props.onClick();
  h.render();
  h.submit();
  assert.deepEqual(h.calls[1], ["biochemistry", null, 8]);
  for (const query of [
    { data: { newCount: 0 }, isPending: false, isError: false },
    { isPending: true },
    { isPending: false, isError: true },
  ]) {
    const blocked = setup(catalog, undefined, query);
    allScope(blocked);
    blocked.submit();
    assert.equal(blocked.calls.length, 0);
    assert.equal(submitButton(blocked).props.disabled, true);
  }
});
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";

test("availability uses the same topic filter and disables requests for incomplete selections", async () => {
  let query;
  const calls = [];
  const { useHandcraftedAvailabilityQuery } = loader(
    {},
    {
      "@/hooks/useAuthIdentity": { useAuthIdentity: () => "owner-7" },
      "@tanstack/react-query": {
        useQuery: (options) => {
          query = options;
          return options;
        },
      },
      "@/lib/client/fetch": {
        fetchAPI: (...args) => {
          calls.push(args);
          return Promise.resolve({ newCount: 8 });
        },
      },
    },
  )("hooks/queries/useHandcraftedSelectionQueries.ts");
  const filter = { topicIds: ["topic-1", "topic-3"] };
  useHandcraftedAvailabilityQuery("subject-1", filter);
  assert.deepEqual(Array.from(query.queryKey), [
    "handcrafted-availability",
    "owner-7",
    "subject-1",
    filter,
  ]);
  await query.queryFn();
  assert.equal(calls[0][0], "/api/learning/handcrafted/availability");
  assert.deepEqual(calls[0][2].topicIds, filter.topicIds);
  useHandcraftedAvailabilityQuery("subject-1");
  assert.equal(query.enabled, false);
  useHandcraftedAvailabilityQuery(undefined, filter);
  assert.equal(query.enabled, false);
});

test("result shows topic breakdown, bookmark count and weakness destination", () => {
  const load = loader(
    {},
    {
      "@/hooks/queries/useWeaknessQuery": {
        useWeaknessQuery: () => ({
          data: {
            questions: [
              { source: "HANDCRAFTED", questionId: "q-1", bookmarked: true },
            ],
          },
        }),
      },
      "lucide-react": { Trophy: () => null },
      "@/components/molecules": {
        AppShell: ({ children }) => children,
        PracticeHeader: () => null,
      },
      "@/components/learning/QuestionBookmark": {
        QuestionBookmark: () => null,
      },
      "@/hooks/useQuestionBookmarks": {
        useQuestionBookmarks: () => ({
          data: new Set(["q-1"]),
          isPending: false,
          isError: false,
        }),
      },
      "@/components/learning/TutorialButton": { TutorialButton: () => null },
      "next/link": ({ href, children }) =>
        React.createElement("a", { href }, children),
    },
  );
  const { PracticeResult } = load(
    "components/learning/practice/PracticeResult.tsx",
  );
  const markup = renderToStaticMarkup(
    React.createElement(PracticeResult, {
      session: {
        source: "HANDCRAFTED",
        result: {
          score: 50,
          counts: { total: 2, correct: 1, incorrect: 1, unanswered: 0 },
          questions: [
            {
              question: {
                choices: [],
                attemptQuestionId: "attempt-q-1",
                stem: "첫 번째 문제 본문",
                sourceQuestionVersionId: "q-1",
                subjectName: "약물학",
                topicName: "고혈압",
              },
              grade: { outcome: "CORRECT" },
            },
            {
              question: {
                choices: [],
                attemptQuestionId: "attempt-q-2",
                stem: "두 번째 문제 본문",
                sourceQuestionVersionId: "q-2",
                subjectName: "약물학",
                topicName: "당뇨",
              },
              grade: { outcome: "INCORRECT" },
            },
          ],
        },
      },
      onTutorial() {},
    }),
  );
  assert.match(markup, /고혈압/);
  assert.match(markup, /당뇨/);
  assert.match(markup, /북마크/);
  assert.match(markup, /정답률 50%/);
  assert.match(markup, /이번 세트 오답 해설/);
  assert.match(markup, /href="\/learning\/weakness"/);
  assert.match(markup, /전체 약점공략/);
  assert.doesNotMatch(markup, /sources=HANDCRAFTED/);
  assert.doesNotMatch(markup, /같은 조건으로 새 문제/);
});
