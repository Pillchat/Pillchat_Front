import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { loader } from "./helpers/load-ts.mjs";

const catalog = JSON.parse(
  readFileSync(
    new URL("../lib/learning/home-preview-questions.json", import.meta.url),
    "utf8",
  ),
);
const model = loader(
  {},
  { "./home-preview-questions.json": catalog },
)("lib/learning/home-preview.ts");
const plain = (value) => JSON.parse(JSON.stringify(value));
const allIds = Object.values(catalog)
  .flat()
  .map((question) => question.id);

test("random preview samples the whole pool without repeats and honors the remaining daily limit", () => {
  let seed = 1234;
  const random = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32;
  const seen = new Set();
  const sets = new Set();
  for (let i = 0; i < 40; i++) {
    const ids = model.getPreviewQuestionIds([], random);
    assert.equal(ids.length, 3);
    assert.equal(new Set(ids).size, 3);
    ids.forEach((id) => {
      assert.ok(allIds.includes(id));
      seen.add(id);
    });
    sets.add(ids.join(","));
  }
  assert.equal(seen.size, allIds.length);
  assert.ok(sets.size > 1);
  const submitted = allIds.slice(0, 2);
  const remaining = model.getPreviewQuestionIds(submitted, random);
  assert.equal(remaining.length, 1);
  assert.ok(!submitted.includes(remaining[0]));
  assert.equal(
    model.getPreviewQuestionIds(allIds.slice(0, 3), random).length,
    0,
  );
});

test("saved random order survives reload, answers cannot be resubmitted, and Korea midnight resets the limit", () => {
  const today = "2026-11-26";
  const ids = model.getPreviewQuestionIds([], () => 0);
  let progress = {
    ...model.readPreviewProgress(null, today),
    attempt: { questionIds: ids, answers: [], position: 0 },
  };
  const question = model.getPreviewQuestion(ids[0]);
  progress = model.submitPreviewAnswer(progress, question.correctChoiceId);
  assert.equal(
    model.submitPreviewAnswer(progress, question.correctChoiceId),
    progress,
  );
  const restored = model.readPreviewProgress(JSON.stringify(progress), today);
  assert.deepEqual(plain(restored.attempt.questionIds), plain(ids));
  assert.equal(restored.attempt.position, 1);
  assert.equal(restored.submitted.length, 1);
  const tomorrow = model.previewStudyDate(Date.parse("2026-11-26T15:00:00Z"));
  assert.equal(tomorrow, "2026-11-27");
  const reset = model.readPreviewProgress(JSON.stringify(restored), tomorrow);
  assert.equal(reset.attempt, null);
  assert.equal(reset.submitted.length, 0);
});

test("preview samples only selected units and shares the daily limit across units", () => {
  const [first, second] = model.previewChapters;
  const random = () => 0.99999;
  const firstIds = catalog[first].map((question) => question.id);
  const secondIds = catalog[second].map((question) => question.id);
  assert.deepEqual(
    plain(model.getPreviewQuestionIds([], random, [first])),
    firstIds,
  );
  assert.deepEqual(
    plain(model.getPreviewQuestionIds(firstIds.slice(0, 2), random, [second])),
    secondIds.slice(0, 1),
  );
  assert.deepEqual(plain(model.getPreviewQuestionIds([], random, [])), []);
});

test("existing chapter-specific attempts stay resumable after the random UI migration", () => {
  const chapter = model.previewChapters[0];
  const ids = catalog[chapter].map((question) => question.id);
  const progress = {
    studyDate: "2026-11-26",
    chapters: [chapter],
    submitted: [],
    attempt: { questionIds: ids, answers: [], position: 0 },
  };
  assert.deepEqual(
    plain(
      model.readPreviewProgress(JSON.stringify(progress), progress.studyDate),
    ),
    progress,
  );
});

test("daily bank questions replace fixed samples only in the matching subject and chapter", () => {
  const [first, second] = model.previewChapters;
  const bank = model.bundledPreviewQuestions.slice(0, 3).map((q, i) => ({
    ...q,
    id: "bank:" + (i + 1),
  }));
  for (let count = 0; count <= 3; count++) {
    const questions = model.previewCatalog([
      ...bank.slice(0, count),
      { ...bank[0], subject: "Other", id: "bank:4" },
    ]);
    const subject = questions.filter(
      (q) => q.subject === model.DEFAULT_PREVIEW_SUBJECT,
    );
    const unit = subject.filter((q) => q.chapter === first);
    assert.equal(unit.length, 3);
    assert.equal(unit.filter((q) => q.id.startsWith("bank:")).length, count);
    assert.deepEqual(
      plain(subject.filter((q) => q.chapter === second).map((q) => q.id)),
      catalog[second].map((q) => q.id),
    );
  }
});
