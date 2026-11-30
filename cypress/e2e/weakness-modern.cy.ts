import { mockScreenApis, checkHorizontalBounds } from "../support/screen-audit";
import { prepareStorage } from "../support/learning-layout";

const makeQuestion = (
  id: number,
  subject: string,
  source: string,
  collectionRef: string,
  wrongRate: number,
  dueDate = "2026-11-29",
) => ({
  id: `${source}:${id}`,
  questionId: String(id),
  subject,
  source,
  collectionRef,
  status: "WEAKNESS",
  wrong: true,
  totalAttempts: 10,
  wrongAttempts: wrongRate / 10,
  wrongRate,
  consecutiveCorrect: id % 2,
  dueDate,
  lastPracticedAt: "2026-11-27T10:00:00Z",
  lastWrongAt: "2026-11-27T10:00:00Z",
  topic: "약물 선택과 용량",
});
const data = {
  serverDate: "2026-11-29",
  reviewSessionSize: 5,
  reviewedToday: 2,
  reviewSteps: 3,
  questions: [
    ...Array.from({ length: 6 }, (_, i) =>
      makeQuestion(
        i + 1,
        "약물치료학",
        "HANDCRAFTED",
        "cardio",
        70,
        "2026-11-28",
      ),
    ),
    makeQuestion(7, "약물치료학", "HANDCRAFTED", "cardio", 70, "2026-11-30"),
    makeQuestion(8, "약물치료학", "AI", "interaction", 60),
    makeQuestion(9, "약물치료학", "AI", "interaction", 60),
    ...Array.from({ length: 4 }, (_, i) =>
      makeQuestion(i + 20, "생화학", "HANDCRAFTED", "biochemistry", 50),
    ),
    makeQuestion(30, "의약품제조관리학", "CBT", "manufacturing", 80),
  ],
  collections: [
    {
      collectionRef: "cardio",
      source: "HANDCRAFTED",
      title: "심혈관계질환 · 고혈압",
    },
    { collectionRef: "interaction", source: "AI", title: "약물 상호작용" },
    {
      collectionRef: "biochemistry",
      source: "HANDCRAFTED",
      title: "에너지 대사",
    },
    {
      collectionRef: "manufacturing",
      source: "CBT",
      title: "품질관리와 제조 공정",
    },
  ],
};

function open(overrides = {}) {
  mockScreenApis();
  cy.intercept("GET", "**/api/learning/weakness", { ...data, ...overrides });
  cy.setCookie("access_token", "layout-test-only");
  cy.visit("/learning/weakness", { onBeforeLoad: prepareStorage });
  cy.get("#weakness-today-count").should("have.text", "5문제");
}

function capture(name: string) {
  cy.document().then((doc) => {
    const style = doc.createElement("style");
    style.textContent =
      "nextjs-portal { display:none } html { scrollbar-width:none }";
    doc.head.append(style);
    return doc.fonts.ready;
  });
  cy.scrollTo("top", { ensureScrollable: false });
  // Let Electron paint after a viewport resize before capturing the screen.
  cy.wait(200);
  cy.screenshot(name, { capture: "viewport" });
}

describe("약점공략 모음 통합과 복습 설정", () => {
  beforeEach(() => cy.viewport(393, 838));

  it("반복된 기록을 출처별로 묶고 개별 기록과 복습은 상세에서 유지한다", () => {
    const extra = Array.from({ length: 16 }, (_, i) => ({
      collectionRef: `repeat-${i}`,
      source: "HANDCRAFTED",
      title: "전문검수문제",
    }));
    open({
      collections: [...data.collections, ...extra],
      questions: [
        ...data.questions,
        ...extra.map((c, i) =>
          makeQuestion(
            100 + i,
            "약물치료학",
            "HANDCRAFTED",
            c.collectionRef,
            60,
          ),
        ),
      ],
    });
    cy.get('header button[aria-label="이전 화면"]').should("not.exist");
    cy.get("main [data-review-source]").should("have.length", 2);
    cy.get("main [data-review-collection]").should("not.exist");
    cy.get('[data-review-source="HANDCRAFTED"]')
      .should("contain.text", "지금 복습 22문제")
      .and("contain.text", "내일 1문제")
      .should(($row) => {
        const title = $row[0]
          .querySelector("[data-source-title]")!
          .getBoundingClientRect();
        const description = $row[0]
          .querySelector("[data-source-description]")!
          .getBoundingClientRect();
        const icon = $row[0].querySelector("svg")!.getBoundingClientRect();
        const check = $row[0]
          .querySelector("button[aria-pressed]")!
          .getBoundingClientRect();
        expect(description.top - title.bottom).to.be.within(1, 3);
        expect(
          Math.abs(
            icon.top + icon.height / 2 - (title.top + description.bottom) / 2,
          ),
        ).to.be.lessThan(1);
        expect(
          Math.abs(
            check.top + check.height / 2 - (title.top + description.bottom) / 2,
          ),
        ).to.be.lessThan(1);
      });
    cy.get('button[aria-label="복습 시작"]')
      .should("be.visible")
      .and("not.be.disabled");
    cy.get('[role="progressbar"]').should(
      "have.attr",
      "aria-valuetext",
      "오늘 2문제 완료, 목표 5문제",
    );
    checkHorizontalBounds();
    cy.get("#weakness-field-rates tbody tr").should("have.length", 3);
    cy.get('[aria-controls="weakness-field-rates"]').should("not.exist");
    capture("weakness-grouped-393");
    cy.get('button[aria-label="전문검수문제 복습 모음 보기"]').click();
    cy.get('[role="dialog"] [data-review-collection]').should(
      "have.length",
      17,
    );
    cy.get(
      '[data-review-collection="cardio"] button[aria-haspopup="dialog"]',
    ).click();
    cy.get('[role="dialog"]')
      .last()
      .within(() => {
        cy.contains("완료한 단계").should("exist");
        cy.contains("약물 선택과 용량").should("exist");
        cy.contains("다음 복습 내일").should("exist");
      });
    cy.get("body").type("{esc}");
    cy.focused().should(
      "have.attr",
      "aria-label",
      "심혈관계질환 · 고혈압 복습 현황 보기",
    );
    cy.get("body").type("{esc}");
    cy.focused().should(
      "have.attr",
      "aria-label",
      "전문검수문제 복습 모음 보기",
    );
    cy.get('button[aria-label="과목별 오답률 전체보기"]').click();
    cy.contains("button", "기준 안내").click();
    cy.get('[role="dialog"]').should(
      "contain.text",
      "오늘 푼 문제는 내일부터 다시 보여요.",
    );
    cy.get("body").type("{esc}");
    cy.get('a[aria-label="나의 약점 분야 설정"]')
      .should("have.attr", "href")
      .and("contain", "/areas?");

    for (const width of [320, 360, 430]) {
      cy.viewport(width, 740);
      checkHorizontalBounds();
      cy.get('button[aria-label="복습 시작"]').should("be.visible");
      cy.get('button[aria-label^="복습 과목 변경"]').scrollIntoView().click();
      cy.get('[aria-label="복습 과목 선택"]')
        .contains("button", "생화학")
        .should("be.visible");
      checkHorizontalBounds();
      cy.get("body").type("{esc}");
    }
    cy.scrollTo("bottom");
    cy.contains("지난 7일 극복한 문제").should("be.visible");
    cy.document().should((doc) => {
      const link = doc.querySelector('a[href*="/weakness/mastered"]')!;
      const footer = doc.querySelector("footer")!;
      expect(link.getBoundingClientRect().bottom).to.be.at.most(
        footer.getBoundingClientRect().top,
      );
    });
  });

  it("메인은 상위 5과목만 유지하고 전체보기 안에서 나머지를 스크롤한다", () => {
    const extra = [30, 20, 10, 0].map((rate, i) =>
      makeQuestion(500 + i, `추가 과목 ${i + 1}`, "AI", "interaction", rate),
    );
    open({ questions: [...data.questions, ...extra] });
    const trigger = 'button[aria-label="과목별 오답률 전체보기"]';
    const rows = "#weakness-field-rates tbody tr";
    const items = '[aria-label="오답률 높은 순 과목 목록"] li';
    const expectMainFits = () =>
      cy.document().should((doc) => {
        expect(doc.documentElement.scrollHeight).to.be.at.most(
          doc.documentElement.clientHeight + 1,
        );
        const lastLink = doc
          .querySelector('a[href*="/weakness/mastered"]')!
          .getBoundingClientRect();
        const footer = doc.querySelector("footer")!.getBoundingClientRect();
        expect(lastLink.bottom).to.be.at.most(footer.top);
      });
    cy.get(rows).should("have.length", 5);
    expectMainFits();
    capture("weakness-main-top-five-393");
    cy.get(trigger).click();
    cy.get('[role="dialog"]')
      .should("be.visible")
      .and("contain.text", "누적 풀이 기준");
    cy.get('[role="dialog"] h2').should("be.focused");
    cy.get(items)
      .should("have.length", 6)
      .should(($items) => {
        const first = $items[0].getBoundingClientRect();
        const second = $items[1].getBoundingClientRect();
        expect(first.top).to.equal(second.top);
        expect(second.left).to.be.greaterThan(first.right);
      });
    cy.get('[role="dialog"]').should("not.contain.text", "추가 과목 4");
    cy.get("[data-rates-scroll]").should(($body) => {
      expect($body[0].scrollHeight, "6개 과목은 한눈에 표시").to.be.at.most(
        $body[0].clientHeight + 1,
      );
    });
    cy.get('[role="dialog"] img').should(($image) => {
      expect(($image[0] as HTMLImageElement).naturalWidth).to.be.greaterThan(0);
    });
    cy.screenshot("weakness-rates-six-393", { capture: "viewport" });
    cy.contains("button", "확인").click();
    cy.get(trigger)
      .should("be.focused")
      .and("have.attr", "data-pointer-focus", "true");
    const many = Array.from({ length: 15 }, (_, i) =>
      makeQuestion(600 + i, `추가 과목 ${i + 1}`, "AI", "interaction", 30),
    );
    cy.intercept("GET", "**/api/learning/weakness", {
      ...data,
      questions: [...data.questions, ...many],
    });
    cy.reload();
    cy.get(rows).should("have.length", 5);
    expectMainFits();
    for (const width of [393, 320]) {
      cy.viewport(width, 838);
      cy.get(trigger).click();
      cy.get(items).should("have.length", 18);
      cy.get("[data-rates-scroll]")
        .should(($body) => {
          expect($body[0].scrollHeight).to.be.greaterThan(
            $body[0].clientHeight,
          );
        })
        .scrollTo("bottom");
      cy.contains("button", "확인").should("be.visible");
      cy.get('button[aria-label="과목별 오답률 닫기"]').should("be.visible");
      cy.document().should((doc) => {
        const footer = doc
          .querySelector("[data-rates-footer]")!
          .getBoundingClientRect();
        const body = doc
          .querySelector("[data-rates-scroll]")!
          .getBoundingClientRect();
        expect(body.bottom).to.be.at.most(footer.top + 1);
        expect(footer.bottom).to.be.at.most(
          doc.documentElement.clientHeight + 1,
        );
        expect(doc.body.hasAttribute("data-scroll-locked")).to.equal(true);
      });
      checkHorizontalBounds();
      cy.screenshot(`weakness-rates-many-${width}`, { capture: "viewport" });
      cy.get('button[aria-label="과목별 오답률 닫기"]').click();
      cy.get(trigger).should("be.focused");
      cy.get(rows).should("have.length", 5);
    }
  });

  it("전체보기는 키보드·배경 클릭으로 닫히고 필터와 계산 기준을 보존한다", () => {
    open();
    const trigger = 'button[aria-label="과목별 오답률 전체보기"]';
    const sendKey = (key: string, code: number, shiftKey = false) =>
      cy.then(async () => {
        for (const type of ["keyDown", "keyUp"]) {
          await Cypress.automation("remote:debugger:protocol", {
            command: "Input.dispatchKeyEvent",
            params: {
              type,
              key,
              code: key,
              windowsVirtualKeyCode: code,
              modifiers: shiftKey ? 8 : 0,
              text: key === "Enter" && type === "keyDown" ? "\r" : undefined,
            },
          });
        }
      });
    cy.get(trigger).focus();
    sendKey("Enter", 13);
    cy.get('[role="dialog"]').should("be.visible");
    cy.contains("button", "확인").focus();
    sendKey("Tab", 9);
    cy.focused().should("have.attr", "aria-label", "과목별 오답률 닫기");
    sendKey("Tab", 9, true);
    cy.focused().should("contain.text", "확인");
    cy.contains("button", "기준 안내").click();
    cy.get("#weakness-rate-help")
      .should("be.visible")
      .and("contain.text", "누적 풀이 횟수");
    cy.get('a[aria-label="학습 분류 기준 보기"]')
      .should("have.attr", "href")
      .and("contain", "/classification?");
    cy.get("body").type("{esc}");
    cy.get(trigger)
      .should("be.focused")
      .and("not.have.attr", "data-pointer-focus");
    cy.get(trigger).click();
    cy.get("#weakness-rate-help").should("not.be.visible");
    cy.get('[data-state="open"][data-aria-hidden="true"]')
      .first()
      .click(10, 10, { force: true });
    cy.get('[role="dialog"]').should("not.exist");
    cy.get(trigger).should("be.focused");
  });

  it("서버가 수량 변경을 지원하면 목표와 준비된 문항 수에 맞춰 요청한다", () => {
    const questions = Array.from({ length: 18 }, (_, i) =>
      makeQuestion(200 + i, "약물치료학", "AI", `ai-${i}`, 60),
    );
    open({
      maxReviewSessionSize: 30,
      questions: [...data.questions, ...questions],
      collections: [
        ...data.collections,
        ...questions.map((q) => ({
          collectionRef: q.collectionRef,
          source: "AI",
          title: "AI 생성 문제",
        })),
      ],
    });
    cy.get('button[aria-label="AI 생성 선택"]')
      .click()
      .should("have.attr", "aria-pressed", "true");
    cy.get('button[aria-label="목표 문제 수 변경"]').click();
    cy.get('[role="dialog"]').screenshot("weakness-count-picker");
    cy.get('[aria-label="목표 문제 수"]').contains("button", "10문제").click();
    cy.get("#weakness-today-count").should("have.text", "10문제");
    cy.get('[role="progressbar"]').should("have.attr", "aria-valuemax", "10");
    cy.intercept("POST", "**/api/learning/weakness/attempts", (req) => {
      expect(req.body).to.include({
        source: "AI",
        subject: "약물치료학",
        questionCount: 10,
        range: "all",
        sort: "due",
      });
      expect(req.body).not.to.have.property("collectionRef");
      req.reply({ statusCode: 409, body: { message: "테스트 요청 확인" } });
    }).as("startGrouped");
    cy.get('button[aria-label="복습 시작"]').click();
    cy.wait("@startGrouped");
    cy.contains("목록 새로고침").click();
    cy.reload();
    cy.get("#weakness-today-count").should("have.text", "10문제");
    cy.get('button[aria-label^="복습 과목 변경"]').click();
    cy.get('[aria-label="복습 과목 선택"]')
      .contains("button", "생화학")
      .click();
    cy.get("main [data-review-source]").should("have.length", 1);
    cy.get('[data-review-source="HANDCRAFTED"]').should(
      "contain.text",
      "지금 복습 4문제",
    );
    cy.intercept("POST", "**/api/learning/weakness/attempts", (req) => {
      expect(req.body).to.include({
        source: "HANDCRAFTED",
        subject: "생화학",
        questionCount: 4,
      });
      req.reply({ statusCode: 409, body: { message: "테스트 요청 확인" } });
    }).as("startCapped");
    cy.get('button[aria-label="복습 시작"]').click();
    cy.wait("@startCapped");
  });

  it("출제 수 변경을 지원하지 않는 서버에서도 하루 목표는 저장하고 기존 복습 요청을 유지한다", () => {
    open();
    cy.get('button[aria-label="목표 문제 수 변경"]').click();
    cy.get('[role="dialog"] h2').should("be.focused");
    cy.get('[aria-label="목표 문제 수"]').contains("button", "10문제").click();
    cy.get("#weakness-today-count").should("have.text", "10문제");
    cy.get('[role="progressbar"]').should(
      "have.attr",
      "aria-valuetext",
      "오늘 2문제 완료, 목표 10문제",
    );
    cy.reload();
    cy.get("#weakness-today-count").should("have.text", "10문제");
    cy.intercept("POST", "**/api/learning/weakness/attempts", (req) => {
      expect(req.body).not.to.have.property("count");
      expect(req.body).not.to.have.property("questionCount");
      expect(req.body).to.include({
        source: "HANDCRAFTED",
        subject: "약물치료학",
      });
      req.reply({ statusCode: 409, body: { message: "기존 복습 요청 확인" } });
    }).as("startLegacy");
    cy.get('button[aria-label="복습 시작"]').click();
    cy.wait("@startLegacy");
  });

  it("과목 검색과 포인터·키보드 초점을 유지하고 개별 모음도 복습한다", () => {
    open();
    const trigger = 'button[aria-label^="복습 과목 변경"]';
    cy.get(trigger).click();
    cy.get('input[type="search"]').type("없는검색어");
    cy.contains("검색 결과가 없어요.").should("be.visible");
    cy.get('input[type="search"]').clear().type(" 생화학 ");
    cy.get('[aria-label="복습 과목 선택"] button')
      .should("have.length", 1)
      .click();
    cy.get(trigger)
      .should("be.focused")
      .and("have.attr", "data-pointer-focus", "true");
    cy.get(trigger).should(($element) => {
      const style = $element[0].ownerDocument.defaultView!.getComputedStyle(
        $element[0],
      );
      expect(style.outlineColor).to.equal("rgba(0, 0, 0, 0)");
      expect(style.boxShadow).to.equal("none");
    });
    cy.get(trigger).click();
    cy.get('input[type="search"]').type("약");
    cy.get("body").type("{esc}");
    cy.get(trigger)
      .should("be.focused")
      .and("not.have.attr", "data-pointer-focus");
    cy.get('button[aria-label="전문검수문제 복습 모음 보기"]').click();
    cy.intercept("POST", "**/api/learning/weakness/attempts", (req) => {
      expect(req.body).to.include({
        source: "HANDCRAFTED",
        collectionRef: "biochemistry",
        subject: "생화학",
      });
      expect(req.body).not.to.have.property("questionCount");
      expect(req.body).not.to.have.property("count");
      req.reply({ statusCode: 409, body: { message: "개별 모음 요청 확인" } });
    }).as("startCollection");
    cy.get(
      '[data-review-collection="biochemistry"] button[aria-label*="복습하기"]',
    ).click();
    cy.wait("@startCollection");
  });

  it("내일 예정인 문제만 있으면 시작하지 않고 내역은 확인할 수 있다", () => {
    open({
      questions: [
        makeQuestion(
          1,
          "약물치료학",
          "HANDCRAFTED",
          "cardio",
          70,
          "2026-11-30",
        ),
      ],
    });
    cy.get('[data-review-source="HANDCRAFTED"]').should(
      "contain.text",
      "내일 복습 예정",
    );
    cy.get('button[aria-label="전문검수문제 선택"]').should("be.disabled");
    cy.get('button[aria-label="복습 시작"]').should("be.disabled");
    cy.get('button[aria-label="전문검수문제 복습 모음 보기"]').click();
    cy.get(
      '[data-review-collection="cardio"] button[aria-label*="내일 복습 예정"]',
    ).should("be.disabled");
  });

  it("목표 달성과 빈 목록에서도 목표와 진행 기록을 구분한다", () => {
    open({ reviewedToday: 7, questions: [], collections: [] });
    cy.contains("복습 완료").should("be.visible");
    cy.get('[role="progressbar"]')
      .should("have.attr", "aria-valuetext", "오늘 7문제 완료, 목표 5문제")
      .and("have.attr", "aria-valuenow", "5");
    cy.contains("오늘 다시 풀 약점 문제가 없어요.").should("be.visible");
    cy.get('button[aria-label="복습 시작"]').should("be.disabled");
    cy.contains("표시할 오답률이 없어요.").should("be.visible");
    cy.get('button[aria-label="과목별 오답률 전체보기"]').should("be.disabled");
    checkHorizontalBounds();
    capture("weakness-grouped-empty");
  });

  it("조회 실패를 빈 목록이나 가짜 목표로 표시하지 않는다", () => {
    mockScreenApis();
    cy.intercept("GET", "**/api/learning/weakness", {
      statusCode: 503,
      body: { message: "unavailable" },
    });
    cy.setCookie("access_token", "layout-test-only");
    cy.visit("/learning/weakness", { onBeforeLoad: prepareStorage });
    cy.contains("학습 기록을 불러오지 못했어요.").should("be.visible");
    cy.get("#weakness-today-count").should("not.exist");
    cy.get('button[aria-label="목표 문제 수 변경"]').should("be.disabled");
    cy.get('button[aria-label="복습 시작"]').should("be.disabled");
    cy.get('[role="progressbar"]')
      .should("have.text", "–")
      .and("not.have.attr", "aria-valuenow");
    cy.contains("오늘 다시 풀 약점 문제가 없어요.").should("not.exist");
    cy.contains("오답률을 불러오지 못했어요.").should("be.visible");
    cy.get('button[aria-label="과목별 오답률 전체보기"]').should("be.disabled");
    checkHorizontalBounds();
  });
});
