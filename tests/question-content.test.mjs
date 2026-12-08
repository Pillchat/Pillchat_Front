import assert from "node:assert/strict";
import test from "node:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { loader } from "./helpers/load-ts.mjs";

const { QuestionContent } = loader()("components/learning/QuestionContent.tsx");
const render = (props) =>
  renderToStaticMarkup(React.createElement(QuestionContent, props));

const context = "69세 남자가 고혈압으로 약물 치료를 받고 있다.";
const material = "[병력] 고혈압\n[임상검사] K 5.4 mEq/L, SCr 1.1 mg/dL";
const question = "이 환자에게 적절한 조치는?";

test("structured body shows normal context and full-size material with a shaded background", () => {
  const html = render({
    stem: context + "\n" + question,
    referenceContent: material,
    body: { context, material, question },
  });
  assert.match(
    html,
    /data-question-content="context"[^>]*font-normal[^>]*text-foreground[^>]*text-base/,
  );
  assert.match(
    html,
    /data-question-content="reference"[^>]*bg-muted\/50[^>]*px-4 py-3[^>]*font-normal[^>]*text-foreground[^>]*text-base/,
  );
  assert.match(
    html,
    /<h1[^>]*data-question-content="prompt"[^>]*font-bold[^>]*>이 환자에게 적절한 조치는\?<\/h1>/,
  );
  for (const text of [context, ...material.split("\n"), question]) {
    assert.equal(html.split(text).length, 2);
  }
  assert.ok(html.indexOf(context) < html.indexOf(material));
  assert.ok(html.indexOf(material) < html.indexOf(question));
});

test("missing or invalid structure renders the complete original and separate reference once", () => {
  const stem =
    context + "\r\n[경과] 자료가 추가되었다.\n분리 위치를 판단할 수 없는 내용";
  for (const body of [null, { question: " " }, { question, material: [] }]) {
    const html = render({
      stem,
      referenceContent: material,
      body,
      referencePosition: "after",
    });
    assert.match(
      html,
      /<h1[^>]*data-question-content="original"[^>]*font-normal/,
    );
    assert.ok(html.includes(stem));
    assert.ok(html.indexOf(material) > html.indexOf(stem));
    assert.equal(html.split(material).length, 2);
    assert.ok(!html.includes(question));
  }
});

test("a question-only body still emphasizes the actual question", () => {
  const html = render({ stem: question, body: { question }, heading: "h3" });
  assert.match(html, /<h3[^>]*font-bold/);
  assert.doesNotMatch(html, /data-question-content="(?:context|reference)"/);
});
