import assert from "node:assert/strict";
import test from "node:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { loader } from "./helpers/load-ts.mjs";

const load = loader();
const { questionTextParts } = load("lib/learning/questionContent.ts");
const { QuestionContent } = load("components/learning/QuestionContent.tsx");

test("embedded clinical reference blocks preserve all wording and doses outside the prompt heading", () => {
  const prompt =
    "79세 남자가 심근경색으로 스텐트를 삽입한 지 7일이 되었다. 치료를 유지할 방법은?\n";
  const reference =
    "[병력] 비판막성 심방세동, 고혈압, 위궤양 출혈 병력\n[신체계측] 체중 74 kg\n[임상검사] 혈청크레아티닌 1.0 mg/dL\n[복용약물] 아픽사반(apixaban) 5 mg 1일 2회,\n아스피린(aspirin) 100 mg 1일 1회,\n클로피도그렐(clopidogrel) 75 mg 1일 1회";
  const stem = prompt + reference;
  const parts = questionTextParts(stem);
  assert.deepEqual(JSON.parse(JSON.stringify(parts)), [
    { kind: "prompt", text: prompt },
    { kind: "reference", text: reference },
  ]);
  assert.equal(parts.map((part) => part.text).join(""), stem);
  const html = renderToStaticMarkup(
    React.createElement(QuestionContent, { stem }),
  );
  assert.match(html, /<h1[^>]*font-normal[^>]*>/);
  assert.doesNotMatch(html.match(/<h1[\s\S]*?<\/h1>/)?.[0], /병력|mg/);
  assert.match(
    html,
    /<p[^>]*data-question-content="reference"[^>]*text-sm[^>]*font-normal[^>]*text-muted-foreground/,
  );
  for (const line of reference.split("\n")) assert.ok(html.includes(line));
});

test("a question following reference data returns to prompt styling without moving text", () => {
  for (const ending of [
    "이 환자에게 적절한 약물은?",
    "적절한 것을 고르시오.",
    "[질문] 가장 적절한 치료를 선택하시오.",
  ]) {
    const stem = `[병력] 고혈압\r\n[복용 약물] 기존 약물\r\n${ending}`;
    const parts = questionTextParts(stem);
    assert.equal(parts.at(-1).kind, "prompt");
    assert.equal(parts.at(-1).text, ending);
    assert.equal(parts.map((part) => part.text).join(""), stem);
  }
});

test("ordinary text, explicit question headings, and inline brackets stay in the prompt", () => {
  for (const stem of [
    "일반 문제 본문\n둘째 문장",
    "[문제] 다음 중 적절한 것은?",
    "[질문 내용] 적절한 것을 고르시오.",
    "[문항 2번] 다음 중 적절한 것은?",
    "[Q1] 다음 중 적절한 것은?",
    "환자의 [병력]을 확인한 뒤 답하시오.",
    "",
  ]) {
    const parts = questionTextParts(stem);
    assert.ok(parts.every((part) => part.kind === "prompt"));
    assert.equal(parts.map((part) => part.text).join(""), stem);
  }
});

test("reference headings are structural, not restricted to a medical label list", () => {
  for (const label of [
    "임상검사 결과",
    "임삼검사 결과",
    "경과",
    "심장검사",
    "임상 검사 결과",
    "영상검사 소견",
    "추가 자료",
    "새로 등록한 자료 제목",
  ]) {
    const prompt = "환자가 약물 치료를 받고 있다.\n\n";
    const reference = `[${label}]\n자료 첫 줄\n자료 둘째 줄\n\n`;
    const question = "이 환자에게 적절한 조치는?";
    const stem = prompt + reference + question;
    const parts = questionTextParts(stem);
    assert.deepEqual(JSON.parse(JSON.stringify(parts)), [
      { kind: "prompt", text: prompt },
      { kind: "reference", text: reference },
      { kind: "prompt", text: question },
    ]);
    assert.equal(parts.map((part) => part.text).join(""), stem);
  }
});

test("mixed reference sections from the reported screen share one consistent style", () => {
  const prompt = "69세 남자가 고혈압으로 약물 치료를 받고 있다.\n\n";
  const reference =
    "[병력]\n고혈압, 허혈성 뇌졸중, 제2형 당뇨병\n\n[임상검사 결과]\nNa 137 mEq/L, K 5.4 mEq/L, Cl 103 mEq/L, BUN 11 mg/dL, SCr 1.1 mg/dL, Ca 9.4 mg/dL\n\n[복용약물]\n아스피린(aspirin) 81 mg 1일 1회\n\n[경과]\n추적 관찰 자료\n\n[심장검사]\n검사 자료";
  const stem = prompt + reference;
  const parts = questionTextParts(stem);
  assert.equal(parts.length, 2);
  assert.equal(parts[1].kind, "reference");
  assert.equal(parts[1].text, reference);
  const html = renderToStaticMarkup(
    React.createElement(QuestionContent, { stem }),
  );
  const renderedReference = html.match(
    /<p[^>]*data-question-content="reference"[^>]*>[\s\S]*?<\/p>/g,
  );
  assert.equal(renderedReference.length, 1);
  assert.match(
    renderedReference[0],
    /text-sm font-normal leading-6 text-muted-foreground/,
  );
  for (const label of [
    "[병력]",
    "[임상검사 결과]",
    "[복용약물]",
    "[경과]",
    "[심장검사]",
  ])
    assert.ok(renderedReference[0].includes(label));
  assert.ok(renderedReference[0].includes("K 5.4 mEq/L"));
  assert.doesNotMatch(
    html.match(/<h1[\s\S]*?<\/h1>/)?.[0],
    /임상검사|경과|심장검사/,
  );
});

test("separate reference fields and multiple prompts render once in their original order", () => {
  const stem = "환자 사례\n[검사결과] 검사 수치\n적절한 선택은?";
  for (const [referencePosition, heading] of [
    ["before", "h1"],
    ["after", "h3"],
  ]) {
    const html = renderToStaticMarkup(
      React.createElement(QuestionContent, {
        stem,
        referenceContent: "별도 참고자료",
        referencePosition,
        heading,
      }),
    );
    assert.equal((html.match(/별도 참고자료/g) ?? []).length, 1);
    assert.equal((html.match(new RegExp(`<${heading} `, "g")) ?? []).length, 1);
    assert.equal(
      html.indexOf("별도 참고자료") < html.indexOf("환자 사례"),
      referencePosition === "before",
    );
    assert.ok(html.indexOf("환자 사례") < html.indexOf("검사 수치"));
    assert.ok(html.indexOf("검사 수치") < html.indexOf("적절한 선택은?"));
  }
});
