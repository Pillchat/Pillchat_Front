import assert from "node:assert/strict";
import test from "node:test";
import { loader } from "./helpers/load-ts.mjs";

const { registerSetKey, registerSetPayload } = loader({ TextEncoder })(
  "lib/admin/registerSet.ts",
);
const draft = {
  kind: "CBT",
  title: "문제 세트",
  sessionId: 2,
  durationMinutes: 30,
  isActive: false,
  questions: [
    {
      id: "question-1",
      subject: "약물치료학",
      topic: "심혈관계 질환",
      subtopic: "고혈압",
      prompt: "예시 문항",
      referenceContent: "예시 사례",
      choices: [{ id: "A", text: "예시", explanation: "" }],
      correctChoiceId: "A",
      explanation: "예시 해설",
      isActive: true,
    },
    { isActive: false },
  ],
};
const directory = [
  {
    subjectId: "2",
    name: "약물치료학",
    topics: [{ topicId: "3", name: "고혈압" }],
  },
];

test("admin editor resolves server IDs and keeps inactive sets as server drafts", () => {
  const command = registerSetPayload(draft, directory);
  assert.equal(command.publish, false);
  assert.equal(command.sections[0].durationSec, 1800);
  assert.equal(command.sections[0].title, "2교시");
  assert.equal(command.sections[0].questions.length, 1);
  assert.equal(command.sections[0].questions[0].topicId, "3");
  assert.equal(command.sections[0].questions[0].presentationType, "CASE");
  assert.throws(() => registerSetPayload(draft, []), /과목/);
  assert.throws(
    () => registerSetPayload(draft, [{ ...directory[0], topics: [] }]),
    /세부 주제/,
  );
});

test("a unit-only directory maps the unit even when the imported file includes a subtopic", () => {
  const unitName = "공중보건과 보건지표";
  const input = {
    ...draft,
    kind: "HANDCRAFTED",
    questions: [
      {
        ...draft.questions[0],
        subject: "예방약학",
        topic: unitName,
        subtopic: "연령표준화",
      },
    ],
  };
  const payload = registerSetPayload(input, [
    {
      subjectId: "10",
      name: "예방약학",
      units: [{ name: unitName, topicIds: ["11"] }],
      topics: [{ topicId: "11", name: unitName }],
    },
  ]);
  assert.equal(payload.sections[0].questions[0].topicId, "11");
});

test("the same registration can be retried after a reload", async () => {
  const payload = registerSetPayload(draft, directory);
  const key = await registerSetKey(payload);
  assert.match(
    key,
    /^[a-f0-9]{8}-[a-f0-9]{4}-8[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/,
  );
  assert.equal(await registerSetKey(JSON.parse(JSON.stringify(payload))), key);
  assert.notEqual(await registerSetKey({ ...payload, publish: true }), key);
});

test("authored roles reach the server while imported legacy fields retain their original text", () => {
  const legacy = registerSetPayload(draft, directory).sections[0].questions[0];
  assert.equal(legacy.stem, draft.questions[0].prompt);
  assert.equal("body" in legacy, false);

  const input = structuredClone(draft);
  input.questions[0].context = "환자가 검사 결과를 가져왔다.";
  const authored = registerSetPayload(input, directory).sections[0]
    .questions[0];
  assert.equal(authored.body.context, input.questions[0].context);
  assert.equal(authored.body.material, input.questions[0].referenceContent);
  assert.equal(authored.body.question, input.questions[0].prompt);
  assert.equal(
    authored.stem,
    `${input.questions[0].context}\n\n${input.questions[0].prompt}`,
  );
});
