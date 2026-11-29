import assert from "node:assert/strict";
import test from "node:test";
import { loader } from "./helpers/load-ts.mjs";

const scope = loader()("lib/learning/handcraftedScope.ts");
const plain = (value) => JSON.parse(JSON.stringify(value));
const subject = {
  subjectId: "pharmacotherapy",
  availableCount: 12,
  topics: [
    { topicId: "hypertension", name: "고혈압", availableCount: 5 },
    { topicId: "arrhythmia", name: "부정맥", availableCount: 4 },
    { topicId: "asthma", name: "천식", availableCount: 3 },
  ],
  units: [
    {
      unitId: "cardio",
      name: "심혈관계질환",
      topicIds: ["hypertension", "arrhythmia", "hypertension"],
    },
    { unitId: "retired", name: "삭제된 단원", topicIds: ["missing"] },
  ],
};

test("filters retain every selected identity and reject unknown, empty or unsupported scope", () => {
  assert.deepEqual(
    plain(scope.handcraftedTopicFilter(subject, null, false)),
    {},
  );
  assert.deepEqual(
    plain(scope.handcraftedTopicFilter(subject, ["hypertension"], false)),
    { topicId: "hypertension" },
  );
  assert.deepEqual(
    plain(
      scope.handcraftedTopicFilter(
        subject,
        ["hypertension", "arrhythmia", "hypertension"],
        true,
      ),
    ),
    { topicIds: ["arrhythmia", "hypertension"] },
  );
  for (const ids of [[], ["missing"], ["hypertension", "arrhythmia"]]) {
    assert.equal(scope.handcraftedTopicFilter(subject, ids, false), null);
  }
  assert.equal(
    scope.handcraftedTopicFilter(subject, ["hypertension", "missing"], true),
    null,
  );
});

test("units come only from server relationships; ungrouped topics remain in the full subject", () => {
  assert.deepEqual(plain(scope.handcraftedUnits(subject)), [
    {
      unitId: "cardio",
      name: "심혈관계질환",
      topicIds: ["arrhythmia", "hypertension"],
    },
  ]);
  assert.deepEqual(
    plain(scope.handcraftedUnits({ ...subject, units: undefined })),
    [],
  );
  assert.equal(
    scope.handcraftedSelectionCount(subject, [
      "hypertension",
      "arrhythmia",
      "hypertension",
    ]),
    9,
  );
  assert.equal(scope.handcraftedSelectionCount(subject, null), 12);
});
