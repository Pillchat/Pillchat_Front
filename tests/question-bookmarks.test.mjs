import assert from "node:assert/strict";
import test from "node:test";
import { loader } from "./helpers/load-ts.mjs";

test("learning bookmarks use explicit PUT/DELETE and preserve opaque IDs", async () => {
  const calls = [];
  const api = loader(
    {},
    {
      "./fetch": {
        fetchAPI: async (...args) => {
          calls.push(args);
          return {};
        },
      },
    },
  )("lib/client/questionBookmarks.ts");
  assert.equal(
    await api.writeQuestionBookmark("HANDCRAFTED", "q/id", true, "save-key"),
    true,
  );
  assert.equal(
    await api.writeQuestionBookmark("CBT", "q/id", false, "delete-key"),
    false,
  );
  assert.equal(calls[0][0], "/api/learning/questions/q%2Fid/bookmark");
  assert.equal(calls[0][1], "PUT");
  assert.equal(calls[1][1], "DELETE");
  assert.equal(calls[0][2].idempotencyKey, "save-key");
  assert.equal(calls[1][2].idempotencyKey, "delete-key");
});

test("AI bookmarks read the actual state before toggling and do not invert an already-saved value", async () => {
  const calls = [];
  let saved = true;
  const api = loader(
    {},
    {
      "./fetch": {
        fetchAPI: async (url, method) => {
          calls.push(method);
          if (method === "GET")
            return {
              data: {
                items: saved
                  ? [{ questionId: "9007199254740999", isBookmarked: true }]
                  : [],
              },
            };
          saved = !saved;
          return { data: { isBookmarked: saved } };
        },
      },
    },
  )("lib/client/questionBookmarks.ts");
  assert.equal(
    await api.writeQuestionBookmark("AI", "9007199254740999", true, "a"),
    true,
  );
  assert.deepEqual(calls, ["GET"]);
  assert.equal(
    await api.writeQuestionBookmark("AI", "9007199254740999", false, "b"),
    false,
  );
  assert.deepEqual(calls, ["GET", "GET", "POST"]);
});

test("an ambiguous AI toggle is not retried automatically; a later explicit action reconciles state", async () => {
  let saved = false,
    posts = 0;
  const api = loader(
    {},
    {
      "./fetch": {
        fetchAPI: async (_, method) => {
          if (method === "GET") return saved ? [{ questionId: 7 }] : [];
          saved = true;
          posts++;
          throw new Error("connection lost after save");
        },
      },
    },
  )("lib/client/questionBookmarks.ts");
  await assert.rejects(
    api.writeQuestionBookmark("AI", "7", true, "a"),
    /connection lost/,
  );
  assert.equal(posts, 1);
  assert.equal(await api.writeQuestionBookmark("AI", "7", true, "b"), true);
  assert.equal(posts, 1);
});

test("a malformed bookmark list blocks writes instead of assuming an empty list", async () => {
  const calls = [];
  const api = loader(
    {},
    {
      "./fetch": {
        fetchAPI: async (_, method) => {
          calls.push(method);
          return { unexpected: true };
        },
      },
    },
  )("lib/client/questionBookmarks.ts");
  await assert.rejects(api.writeQuestionBookmark("AI", "7", true, "a"));
  assert.deepEqual(calls, ["GET"]);
});

test("unanswered/revealed results are separate from wrong answers and unattempted questions", () => {
  const model = loader()("lib/learning/reviewClassification.ts");
  for (const outcome of ["UNANSWERED", "REVEALED", "SKIPPED"])
    assert.equal(model.isUnansweredOutcome(outcome), true);
  for (const outcome of ["CORRECT", "INCORRECT", "UNATTEMPTED", null])
    assert.equal(model.isUnansweredOutcome(outcome), false);
  assert.equal(
    model.aiAnswerOutcome({ userAnswer: " ", isCorrect: false }),
    "UNANSWERED",
  );
  assert.equal(
    model.aiAnswerOutcome({ userAnswer: "오답", isCorrect: false }),
    "INCORRECT",
  );
  assert.equal(
    model.aiAnswerOutcome({ userAnswer: "정답", isCorrect: true }),
    "CORRECT",
  );
});
