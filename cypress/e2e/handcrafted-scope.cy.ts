import {
  expectNoHorizontalOverflow,
  prepareStorage,
} from "../support/learning-layout";
import { mockScreenApis } from "../support/screen-audit";

// Contract fixtures only. These are never loaded by the application itself.
const topics = [
  { topicId: "hypertension", name: "고혈압", availableCount: 5 },
  { topicId: "arrhythmia", name: "부정맥", availableCount: 4 },
  { topicId: "asthma", name: "천식", availableCount: 3 },
  { topicId: "empty", name: "저혈량 쇼크", availableCount: 0 },
  { topicId: "empty-unit-topic", name: "녹내장", availableCount: 0 },
];
const units = [
  {
    unitId: "cardio",
    name: "심혈관계질환",
    topicIds: ["hypertension", "arrhythmia", "empty"],
  },
  { unitId: "respiratory", name: "호흡기계질환", topicIds: ["asthma"] },
  { unitId: "empty-unit", name: "안질환", topicIds: ["empty-unit-topic"] },
];
const sourceRevisions = [
  { bankId: "scope-bank", revisionId: "scope-revision" },
];

function openSetup(modern = true, unitOnly = false) {
  mockScreenApis();
  cy.intercept("GET", "**/api/questionbank/ai-questions/subjects", [
    { subjectId: 1, name: "약물치료학", categoryName: "임상약학" },
    { subjectId: 2, name: "생화학", categoryName: "기초약학" },
    { subjectId: 3, name: "면역학", categoryName: "기초약학" },
  ]);
  cy.intercept("GET", "**/api/learning/catalog?*", {
    banks: [],
    ...(modern ? { capabilities: { handcraftedMultiTopic: true } } : {}),
    subjects: [
      {
        subjectId: "pharmacotherapy",
        name: "약물치료학",
        availableCount: 12,
        topics,
        sourceRevisions,
        ...(modern ? { units } : {}),
      },
      {
        subjectId: "biochemistry",
        name: "생화학",
        availableCount: 5,
        sourceRevisions,
        topics: [
          {
            topicId: "metabolism",
            name: unitOnly ? "에너지 대사" : "대사",
            availableCount: 5,
          },
        ],
        ...(modern
          ? {
              units: [
                {
                  unitId: "energy",
                  name: "에너지 대사",
                  topicIds: ["metabolism"],
                },
              ],
            }
          : {}),
      },
    ],
  });
  cy.intercept("GET", "**/api/learning/attempts?*", {
    items: [],
    nextCursor: null,
  });
  cy.intercept("GET", "**/api/learning/handcrafted/availability?*", (req) => {
    const params = new URL(req.url).searchParams;
    const ids = params.has("topicId")
      ? [params.get("topicId")]
      : params.getAll("topicIds");
    req.reply({
      newCount: ids.length
        ? [...topics, { topicId: "metabolism", availableCount: 5 }]
            .filter((topic) => ids.includes(topic.topicId))
            .reduce((sum, topic) => sum + topic.availableCount, 0)
        : 12,
      answeredCount: 0,
      inProgressCount: 0,
      weaknessCount: 0,
    });
  }).as("availability");
  cy.setCookie("access_token", "layout-test-only");
  cy.visit("/questionbank/handcrafted", { onBeforeLoad: prepareStorage });
  cy.contains("h1", "오늘 풀 문제를 골라요").should("be.visible");
}

function chooseSubject(name: string) {
  cy.get("#handcrafted-subject").click();
  cy.get('[role="dialog"] [role="group"][aria-label="과목 선택"]')
    .contains("button", name)
    .click();
  cy.get('[role="dialog"]').should("not.exist");
}

const group = (label: string) =>
  cy.get(`[role="group"][aria-label="${label}"]`);
const chooseTopic = (name: string) =>
  group("세부주제 선택").contains("button", name).click();

describe("전문검수문제 실제 학습 범위 선택", () => {
  beforeEach(() => cy.viewport(390, 844));

  it("앱 과목 선택 목록에서 검색하고 준비 중인 과목을 분리해 표시한다", () => {
    openSetup();
    cy.get("#handcrafted-subject").click();
    cy.get('[role="dialog"]').within(() => {
      cy.contains("button", "약물치료학").should(
        "have.attr",
        "aria-pressed",
        "true",
      );
      cy.contains("button", "생화학").should("contain.text", "5문항");
      cy.contains("button", "면역학").should("not.exist");
      cy.contains("button", "준비 중인 과목 1개").click();
      cy.contains("button", "면역학").should("be.disabled");
      cy.contains("button", "준비 중인 과목 1개").click();
    });
    if (Cypress.env("screenAudit")) {
      cy.screenshot("handcrafted-subject-picker", { capture: "viewport" });
    }
    cy.get('[role="dialog"]').find('input[type="search"]').type("생 화 학");
    cy.get('[role="dialog"]')
      .contains("button", "약물치료학")
      .should("not.exist");
    cy.get('[role="dialog"]').contains("button", "생화학").click();
    cy.get('[role="dialog"]').should("not.exist");
    cy.get("#handcrafted-subject").should("contain.text", "생화학");
    cy.get("#handcrafted-subject").click();
    cy.get('[role="dialog"] input[type="search"]').should("have.value", "");
    cy.get('button[aria-label="과목 선택 닫기"]').click();
    cy.get("#handcrafted-subject").should("be.focused");
    expectNoHorizontalOverflow();
  });

  it("세부주제가 없는 과목은 단원 선택 직후 문항 수를 고를 수 있다", () => {
    openSetup(true, true);
    chooseSubject("생화학");
    group("단원 선택").contains("button", "에너지 대사").click();
    group("세부주제 선택").should("not.exist");
    cy.wait("@availability")
      .its("request.url")
      .should("include", "topicId=metabolism");
    cy.contains("몇 문제를 풀까요?").should("be.visible");
    cy.focused().should("contain.text", "에너지 대사");
  });

  it("문제가 없는 세부주제는 단원 전체 선택에 포함하지 않고 빈 단원의 상태를 알려준다", () => {
    openSetup();
    group("단원 선택").contains("button", "안질환").click();
    group("세부주제 선택").contains("button", "녹내장").should("be.disabled");
    group("세부주제 선택")
      .contains("button", /^전체$/)
      .should("be.disabled");
    cy.contains("이 단원에 등록된 전문검수문제가 아직 없어요.").should(
      "be.visible",
    );
    cy.get('button[aria-label^="단원 변경"]').click();
    group("단원 선택").contains("button", "심혈관계질환").click();
    group("세부주제 선택")
      .contains("button", /^전체$/)
      .click();
    cy.wait("@availability").then(({ request }) => {
      expect(
        new URL(request.url).searchParams.getAll("topicIds"),
      ).to.deep.equal(["arrhythmia", "hypertension"]);
    });
    group("세부주제 선택")
      .contains("button", "저혈량 쇼크")
      .should("be.disabled")
      .and("have.attr", "aria-pressed", "false");
  });

  it("선택한 단원을 태그로 접고 여러 세부주제의 동일한 필터로 잔여 문항 조회와 출제를 요청한다", () => {
    openSetup();
    cy.contains("몇 문제를 풀까요?").should("not.exist");
    cy.get('button[aria-label^="단원 변경"]').should("not.exist");
    group("단원 선택").contains("button", "심혈관계질환").click();
    cy.get('button[aria-label="단원 변경, 선택한 범위 심혈관계질환"]').should(
      "be.visible",
    );
    group("세부주제 선택").contains("천식").should("not.exist");
    cy.contains("몇 문제를 풀까요?").should("not.exist");
    chooseTopic("고혈압");
    cy.wait("@availability")
      .its("request.query.topicId")
      .should("eq", "hypertension");
    chooseTopic("부정맥");
    cy.wait("@availability").then(({ request }) => {
      expect(
        new URL(request.url).searchParams.getAll("topicIds"),
      ).to.deep.equal(["arrhythmia", "hypertension"]);
    });
    group("세부주제 선택")
      .contains("button", "고혈압")
      .should("have.attr", "aria-pressed", "true");
    group("세부주제 선택")
      .contains("button", "부정맥")
      .should("have.attr", "aria-pressed", "true");
    cy.contains("남은 문제 9개").should("be.visible");
    cy.contains("button", "5문제").click();
    expectNoHorizontalOverflow();

    cy.intercept("POST", "**/api/learning/handcrafted/attempts", (req) => {
      expect(req.body).to.include({
        subjectId: "pharmacotherapy",
        questionCount: 5,
      });
      expect(req.body.topicIds).to.deep.equal(["arrhythmia", "hypertension"]);
      expect(req.body).not.to.have.property("topicId");
      expect(req.body.sourceRevisions).to.deep.equal(sourceRevisions);
      expect(req.body.idempotencyKey).to.be.a("string");
      req.reply({
        statusCode: 409,
        body: {
          code: "INSUFFICIENT_NEW_QUESTIONS",
          message: "남은 문제 수를 다시 확인해주세요.",
        },
      });
    }).as("start");
    cy.contains("button", "새 문제 풀기").click();
    cy.wait("@start");
    cy.wait("@availability");
    cy.location("search").then((search) => {
      const params = new URLSearchParams(search);
      expect(params.get("unit")).to.equal("cardio");
      expect(params.getAll("topics")).to.deep.equal([
        "arrhythmia",
        "hypertension",
      ]);
    });
    cy.reload();
    cy.get('button[aria-label="단원 변경, 선택한 범위 심혈관계질환"]').should(
      "be.visible",
    );
    group("세부주제 선택")
      .contains("button", "부정맥")
      .should("have.attr", "aria-pressed", "true");
    cy.contains("button", "5문제").should("have.attr", "aria-pressed", "true");
  });

  it("단원과 과목을 바꾸면 이전 선택을 지우고 선택 완료 전 문항 수를 숨긴다", () => {
    cy.viewport(320, 568);
    openSetup();
    group("단원 선택").contains("button", "심혈관계질환").click();
    chooseTopic("고혈압");
    cy.contains("몇 문제를 풀까요?").should("be.visible");
    cy.get('button[aria-label^="단원 변경"]').click();
    cy.contains("몇 문제를 풀까요?").should("not.exist");
    group("단원 선택").contains("button", "호흡기계질환").click();
    cy.contains("몇 문제를 풀까요?").should("not.exist");
    chooseTopic("천식");
    cy.contains("몇 문제를 풀까요?").should("be.visible");
    expectNoHorizontalOverflow();
    chooseSubject("생화학");
    cy.get('button[aria-label^="단원 변경"]').should("not.exist");
    group("단원 선택").contains("button", "에너지 대사").should("be.visible");
    cy.contains("몇 문제를 풀까요?").should("not.exist");
    expectNoHorizontalOverflow();
  });

  it("단원과 세부주제 사이를 이동하면 선택 위치로 포커스가 이동한다", () => {
    openSetup();
    group("단원 선택").contains("button", "심혈관계질환").click();
    cy.focused().should("have.text", "전체");
    chooseTopic("고혈압");
    cy.get('button[aria-label^="단원 변경"]').click();
    cy.focused().should("have.text", "심혈관계질환").click();
    cy.focused()
      .should("have.text", "고혈압")
      .should("have.attr", "aria-pressed", "true");
  });

  it("현재 서버 형식에서는 실제 주제만 표시하고 미지원 복수 범위 출제를 차단한다", () => {
    openSetup(false);
    group("단원 선택").contains("심혈관계질환").should("not.exist");
    group("단원 선택").contains("button", "전체 범위").click();
    group("주제 선택").contains("button", "고혈압").click();
    cy.wait("@availability");
    cy.contains("button", "새 문제 풀기").should("be.enabled");
    group("주제 선택").contains("button", "부정맥").click();
    cy.contains("button", "주제를 한 개 선택해주세요").should("be.disabled");
    cy.contains("여러 주제를 함께 푸는 기능은 준비 중이에요.").should(
      "be.visible",
    );
    group("주제 선택").contains("button", "부정맥").click();
    cy.contains("button", "새 문제 풀기").should("be.enabled");
  });

  it("잔여 8문제에서는 가능한 개수만 표시하고 전체 8문제를 요청한다", () => {
    openSetup();
    cy.intercept("GET", "**/api/learning/handcrafted/availability?*", {
      newCount: 8,
      answeredCount: 0,
      inProgressCount: 0,
      weaknessCount: 0,
    });
    group("단원 선택").contains("button", "심혈관계질환").click();
    chooseTopic("고혈압");
    chooseTopic("부정맥");
    cy.contains("남은 문제 8개").should("be.visible");
    cy.get("fieldset button").then(($buttons) => {
      expect([...$buttons].map((button) => button.textContent)).to.deep.equal([
        "3문제",
        "5문제",
        "전체",
      ]);
    });
    cy.get("fieldset").contains("button", "전체").click();
    cy.intercept("POST", "**/api/learning/handcrafted/attempts", (req) => {
      expect(req.body.questionCount).to.equal(8);
      req.reply({
        statusCode: 409,
        body: {
          code: "INSUFFICIENT_NEW_QUESTIONS",
          message: "남은 문제 수를 다시 확인해주세요.",
        },
      });
    }).as("startAll");
    cy.contains("button", "새 문제 풀기").click();
    cy.wait("@startAll");
  });

  it("최대 30문제 제한을 유지하고 범위가 줄면 남은 수에 맞춘다", () => {
    openSetup();
    let available = 42;
    cy.intercept("GET", "**/api/learning/handcrafted/availability?*", (req) =>
      req.reply({
        newCount: available,
        answeredCount: 0,
        inProgressCount: 0,
        weaknessCount: 0,
      }),
    );
    group("단원 선택").contains("button", "심혈관계질환").click();
    chooseTopic("고혈압");
    cy.contains("남은 문제 42개").should("be.visible");
    cy.get("fieldset button").should("have.length", 5);
    cy.contains("button", "최대 30문제").click();
    cy.then(() => {
      available = 2;
    });
    cy.get('button[aria-label^="단원 변경"]').click();
    group("단원 선택").contains("button", "호흡기계질환").click();
    chooseTopic("천식");
    cy.contains("남은 문제 2개").should("be.visible");
    cy.get("fieldset button")
      .should("have.length", 1)
      .and("have.text", "전체")
      .and("have.attr", "aria-pressed", "true");
    cy.contains("button", "새 문제 풀기").should("be.enabled");
  });
});
