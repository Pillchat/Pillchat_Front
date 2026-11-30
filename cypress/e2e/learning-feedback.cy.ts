import { mockScreenApis, checkHorizontalBounds } from "../support/screen-audit";
import { prepareStorage } from "../support/learning-layout";

const question = {
  id: 1,
  questionId: "1",
  type: "MULTIPLE_CHOICE",
  subject: "약물학",
  content: "AI 뒤로가기 확인용 문제",
  choices: ["첫 선택지", "둘째 선택지"],
  answer: "첫 선택지",
  explanation: "확인용 해설",
};
const result = {
  sessionId: "feedback-ai",
  type: "PREMIUM",
  questionCount: 1,
  correctCount: 1,
  scorePercent: 100,
  answers: [
    {
      ...question,
      questionId: 1,
      userAnswer: "첫 선택지",
      correctAnswer: "첫 선택지",
      isCorrect: true,
    },
  ],
};
const back = () =>
  cy.get('header button[aria-label="이전 화면"]').first().click();
const expectGenerator = () => {
  cy.location("pathname", { timeout: 15000 }).should(
    "eq",
    "/questionbank/generate",
  );
  cy.contains("어떤 내용으로 문제를 만들까요?").should("be.visible");
  cy.get('[aria-label="페이지 이동 중"]').should("not.exist");
};

describe("학습 화면 피드백 반영", () => {
  beforeEach(() => {
    cy.viewport(393, 838);
    mockScreenApis();
    cy.setCookie("access_token", "layout-test-only");
    cy.intercept("GET", "**/api/questionbank/bookmarks", []);
  });

  it("미동의 계정은 홈에서 단원을 선택하고 문제를 풀기 전에 안내를 확인한다", () => {
    const preferences = {
      userId: "layout-user",
      learningAcknowledged: false,
      uploadHideNotice: false,
      marketingPersonalInfo: false,
      marketingPush: false,
      marketingEmail: false,
    };
    cy.intercept("GET", "**/api/policy-preferences", preferences);
    cy.intercept("POST", "**/api/policy-preferences", (req) => {
      expect(req.body).to.include({ action: "LEARNING_ACK", confirmed: true });
      req.reply({ ...preferences, learningAcknowledged: true });
    });
    cy.visit("/", { onBeforeLoad: prepareStorage });
    cy.contains("button", "3문제 풀기").click();
    cy.contains("button", "문제 풀기 시작").click();
    cy.contains("학습 안내 확인").should("exist");
    cy.get('[role="dialog"]').should("not.exist");
    cy.get('section[aria-label="오늘의 문제"] input[type="radio"]').should(
      "not.exist",
    );
    cy.contains("button", "학습 안내 확인").scrollIntoView().click();
    cy.get('[role="dialog"]')
      .should("be.visible")
      .within(() => {
        cy.get('input[type="checkbox"]').check();
        cy.contains("button", "학습 시작하기").click();
      });
    cy.get('[role="dialog"]').should("not.exist");
    cy.get('section[aria-label="오늘의 문제"] input[type="radio"]').should(
      "have.length",
      5,
    );
  });

  it("AI 생성·풀이·결과를 거친 후 뒤로가기는 생성 화면으로 이동하고 종료를 재전송하지 않는다", () => {
    let finishes = 0;
    cy.intercept("POST", "**/api/questionbank/ai-questions", { taskId: 1 });
    cy.intercept("GET", "**/api/questionbank/ai-questions/status/1", {
      status: "COMPLETED",
    });
    cy.intercept("GET", "**/api/questionbank/ai-questions/result/1", {
      questions: [question],
    });
    cy.intercept("POST", "**/api/questionbank/quiz", {
      sessionId: "feedback-ai",
      questions: [question],
    });
    cy.intercept("POST", "**/api/questionbank/quiz/feedback-ai", (req) => {
      if (req.body.action === "finish") finishes++;
      req.reply({
        questionId: 1,
        isCorrect: true,
        userAnswer: "첫 선택지",
        correctAnswer: "첫 선택지",
        explanation: "확인용 해설",
      });
    });
    cy.intercept("GET", "**/api/questionbank/quiz/feedback-ai", result);
    cy.visit("/questionbank/premium", { onBeforeLoad: prepareStorage });
    cy.contains("AI가 생성한 문제와 해설에는 오류가 있을 수 있어요.").should(
      "be.visible",
    );
    cy.contains("button", "약물학").click();
    cy.contains("button", "객관식").click();
    cy.get('input[type="number"]').clear().type("1");
    cy.contains("button", "문제 생성").click();
    cy.contains("AI 뒤로가기 확인용 문제", { timeout: 15000 }).should(
      "be.visible",
    );
    back();
    expectGenerator();
    cy.screenshot("ai-generator-unified-icons", { capture: "viewport" });
    cy.contains("button", "주제로 만들기").click();
    cy.contains("button", "약물학").click();
    cy.contains("button", "객관식").click();
    cy.get('input[type="number"]').clear().type("1");
    cy.contains("button", "문제 생성").click();
    cy.contains("button", "첫 선택지", { timeout: 15000 }).click();
    cy.contains("button", "채점하기").click();
    cy.contains("button", "결과보기").click();
    cy.contains("header", "학습 결과", { timeout: 15000 }).should("be.visible");
    back();
    expectGenerator();
    cy.then(() => expect(finishes).to.equal(1));
  });

  it("새로고침으로 복원한 AI 풀이와 결과도 생성 화면으로 돌아간다", () => {
    cy.intercept("GET", "**/api/questionbank/quiz/feedback-ai?resume=true", {
      sessionId: "feedback-ai",
      type: "PREMIUM",
      status: "IN_PROGRESS",
      questions: [question],
      answers: [],
    });
    cy.visit("/learning/ai?session=feedback-ai", {
      onBeforeLoad: prepareStorage,
    });
    cy.contains("AI 뒤로가기 확인용 문제").should("be.visible");
    back();
    expectGenerator();
    cy.intercept("GET", "**/api/questionbank/quiz/feedback-ai?resume=true", {
      sessionId: "feedback-ai",
      type: "PREMIUM",
      status: "FINISHED",
      questions: [question],
      answers: [],
    });
    cy.intercept("GET", "**/api/questionbank/quiz/feedback-ai", result);
    cy.visit("/learning/ai?session=feedback-ai", {
      onBeforeLoad: prepareStorage,
    });
    cy.contains("header", "학습 결과").should("be.visible");
    back();
    expectGenerator();
  });

  it("문제 풀기의 책·재생 아이콘을 홈과 통일한다", () => {
    cy.intercept("GET", "**/api/learning/history*", {
      items: [],
      nextCursor: null,
    });
    cy.visit("/questionbank", { onBeforeLoad: prepareStorage });
    cy.get('header button[aria-label="이전 화면"]').should("not.exist");
    cy.contains("button", "전문검수문제")
      .find('[data-home-icon="book-open"]')
      .should("have.attr", "fill", "currentColor");
    cy.get(
      '[aria-labelledby="practice-resume-title"] [data-home-icon="play"]',
    ).should("have.attr", "fill", "currentColor");
    checkHorizontalBounds();
    cy.screenshot("questionbank-unified-icons", { capture: "viewport" });
    cy.contains("button", "전문검수문제").click();
    cy.location("pathname").should("eq", "/questionbank/handcrafted");
    cy.get('header button[aria-label="이전 화면"]').should("be.visible");
    back();
    cy.location("pathname").should("eq", "/questionbank");
    cy.get('header button[aria-label="이전 화면"]').should("not.exist");
  });

  it("하루 목표와 과목별 복습 수를 구분하고 선택한 과목만 출제 요청한다", () => {
    const make = (id: number, subject: string, dueDate = "2026-11-29") => ({
      id: `AI:${id}`,
      questionId: String(id),
      source: "AI",
      subject,
      collectionRef: "mixed",
      status: "WEAKNESS",
      wrong: true,
      consecutiveCorrect: 0,
      totalAttempts: 1,
      wrongAttempts: 1,
      wrongRate: 100,
      dueDate,
      lastPracticedAt: "2026-11-28T00:00:00Z",
      lastWrongAt: "2026-11-28T00:00:00Z",
    });
    cy.intercept("GET", "**/api/learning/weakness", {
      serverDate: "2026-11-29",
      reviewSessionSize: 5,
      reviewedToday: 2,
      questions: [
        make(1, "약물학"),
        make(2, "약물학"),
        make(3, "약물학", "2026-11-30"),
        ...Array.from({ length: 232 }, (_, i) => make(i + 10, "생화학")),
      ],
      collections: [
        { collectionRef: "mixed", source: "AI", title: "여러 과목 복습" },
      ],
    });
    cy.visit("/learning/weakness", { onBeforeLoad: prepareStorage });
    cy.get("#weakness-today-count").should("have.text", "5문제");
    cy.get('[role="progressbar"][aria-label="오늘 복습 진행"]')
      .should("be.visible")
      .and("have.attr", "aria-valuetext", "오늘 2문제 완료, 목표 5문제");
    cy.get('button[aria-label^="복습 과목 변경"]').should(
      "contain.text",
      "약물학",
    );
    cy.contains("약물학 · 지금 복습 2문제 · 내일 예정 1문제").should("exist");
    cy.get('button[aria-label="모아서 복습"]').should("not.exist");
    cy.get('[data-review-source="AI"]').should(
      "contain.text",
      "지금 복습 2문제",
    );
    cy.get('button[aria-label^="복습 과목 변경"]').click();
    cy.get('[aria-label="복습 과목 선택"]')
      .contains("button", "전체")
      .should("not.exist");
    cy.get("body").type("{esc}");
    checkHorizontalBounds();
    cy.screenshot("weakness-daily-goal-subject", { capture: "viewport" });
    cy.get('button[aria-label^="복습 과목 변경"]').click();
    cy.get('[aria-label="복습 과목 선택"]')
      .contains("button", "생화학")
      .click();
    cy.get("#weakness-today-count").should("have.text", "5문제");
    cy.contains("생화학 · 지금 복습 232문제").should("exist");
    cy.get('button[aria-label="모아서 복습"]').should("not.exist");
    cy.get('[data-review-source="AI"]').should(
      "contain.text",
      "지금 복습 232문제",
    );
    cy.intercept("POST", "**/api/learning/weakness/attempts", (req) => {
      expect(req.body.subject).to.equal("생화학");
      expect(req.body.collectionRef).to.equal(undefined);
      expect(req.body.source).to.equal("AI");
      expect(req.body).not.to.have.property("count");
      expect(req.body).not.to.have.property("questionCount");
      req.reply({
        statusCode: 409,
        body: { message: "테스트 출제 요청 확인" },
      });
    }).as("startSubject");
    cy.get('button[aria-label="복습 시작"]').click();
    cy.wait("@startSubject");
  });

  it("CBT 유의사항에 점수·합격 관련 안내를 표시한 뒤 동의를 받는다", () => {
    cy.intercept("GET", "**/api/learning/catalog*", {
      banks: [
        {
          bankId: "cbt-feedback",
          revisionId: "rev",
          title: "확인용 CBT",
          sections: [
            {
              ordinal: 1,
              title: "1교시",
              questionCount: 100,
              available: true,
              durationSec: 3000,
            },
          ],
        },
      ],
      subjects: [],
    });
    cy.intercept("GET", "**/api/learning/attempts?*", {
      items: [],
      nextCursor: null,
    });
    cy.visit("/learning/cbt", { onBeforeLoad: prepareStorage });
    cy.contains("button", "교시별 연습", { timeout: 15000 }).click();
    cy.contains("button", "1교시").click();
    cy.contains("button", "다음").click();
    cy.contains("label", "화면 가독성").click();
    cy.contains("label", "터치 동작").click();
    cy.contains("button", "다음").click();
    cy.contains(
      "CBT는 학습용 모의 기능이며, 결과는 실제 국가시험 점수나 합격 여부를 보장하지 않습니다.",
    ).should("be.visible");
    cy.contains("button", "동의하고 다음").should("be.disabled");
    checkHorizontalBounds();
    cy.screenshot("cbt-consent-score-notice", { capture: "viewport" });
    cy.contains("label", "유의사항을 확인했고").click();
    cy.contains("button", "동의하고 다음").click();
    cy.contains("시험 시작 대기").should("be.visible");
  });
});
