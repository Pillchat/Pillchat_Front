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

describe("약점공략 모던 UI와 기능 보존", () => {
  beforeEach(() => cy.viewport(393, 838));

  it("복습 목록을 간소화하고 과목 선택·상세 현황·출제 범위를 유지한다", () => {
    open();
    cy.get('header button[aria-label="이전 화면"]').should("not.exist");
    cy.get('section[aria-label="오늘의 복습 목표"] h2').should(
      "have.text",
      "오늘 5문제 복습해요",
    );
    cy.get('[role="progressbar"][aria-label="오늘 복습 진행"]').should(
      "have.text",
      "",
    );
    cy.get('[role="progressbar"][aria-label="오늘 복습 진행"]').should(
      "have.attr",
      "aria-valuetext",
      "오늘 2문제 완료, 목표 5문제",
    );
    cy.get('button[aria-label^="복습 과목 변경"]').should(
      "contain.text",
      "약물치료학",
    );
    cy.get('[data-review-collection="cardio"]').within(() => {
      cy.get('button[aria-label*="6문제 복습하기"]').should("be.visible");
      cy.contains("기한 지남").should("not.exist");
    });
    cy.get("main").should("not.contain.text", "복습 예정일 빠른 순");
    cy.get("main").should("not.contain.text", "분류 기준");
    cy.get("footer").should("not.exist");
    cy.get('button[aria-label="모아서 복습"]').should("be.visible");
    checkHorizontalBounds();
    capture("weakness-compact-393");
    cy.get('button[aria-label^="복습 과목 변경"]').click();
    cy.get('[role="dialog"]').screenshot("weakness-subject-picker-preview");
    cy.get("body").type("{esc}");
    cy.get(
      '[data-review-collection="cardio"] button[aria-haspopup="dialog"]',
    ).click();
    cy.get('[role="dialog"]').within(() => {
      cy.contains("완료한 단계").should("be.visible");
      cy.contains("약물 선택과 용량").should("be.visible");
      cy.contains("다음 복습 내일").should("exist");
    });
    cy.get("body").type("{esc}");
    cy.focused().should(
      "have.attr",
      "aria-label",
      "심혈관계질환 · 고혈압 복습 현황 보기",
    );

    for (const width of [320, 360, 430]) {
      cy.viewport(width, 838);
      checkHorizontalBounds();
      cy.get('button[aria-label^="복습 과목 변경"]').click();
      cy.get('[role="dialog"]').should("be.visible");
      cy.get('[aria-label="복습 과목 선택"]')
        .contains("button", "생화학")
        .should("be.visible");
      checkHorizontalBounds();
      cy.get("body").type("{esc}");
      cy.focused().should(
        "have.attr",
        "aria-label",
        "복습 과목 변경, 현재 약물치료학",
      );
    }
    cy.viewport(393, 838);
    cy.get('button[aria-label="나의 약점 분야 안내"]').scrollIntoView().click();
    cy.get('[role="dialog"]').within(() => {
      cy.contains("오늘 푼 문제는 내일부터 다시 보여요.").should("be.visible");
      cy.contains("분류 기준 보기")
        .should("have.attr", "href")
        .and("contain", "/classification?");
    });
    cy.get("body").type("{esc}");
    cy.focused().should("have.attr", "aria-label", "나의 약점 분야 안내");
    cy.get('button[aria-label="모아서 복습"]').click();
    cy.get('[role="dialog"]').within(() => {
      cy.contains("복습할 문제 출처").should("be.visible");
      cy.contains("button", "전문검수문제").should("contain.text", "6문제");
      cy.contains("button", "AI 생성").should("contain.text", "2문제");
    });
    cy.get("body").type("{esc}");
    cy.get('button[aria-label^="복습 과목 변경"]').click();
    cy.get('[aria-label="복습 과목 선택"]')
      .contains("button", "생화학")
      .click();
    cy.get('[data-review-collection="cardio"]').should("not.exist");
    cy.get('[data-review-collection="biochemistry"]').should("be.visible");
    cy.get('button[aria-label="모아서 복습"]').should("not.exist");
    cy.get(
      '[data-review-collection="biochemistry"] button[aria-label*="4문제 복습하기"]',
    ).should("be.visible");
    capture("weakness-single-collection-spacing");
    cy.get('button[aria-label^="복습 과목 변경"]').click();
    cy.get('[aria-label="복습 과목 선택"]')
      .contains("button", "의약품제조관리학")
      .click();
    cy.get('button[aria-label="모아서 복습"]').should("not.exist");
    checkHorizontalBounds();
  });

  it("과목이 많고 이름이 길어도 검색·선택할 수 있고 원래 제목과 일정을 상세 화면에 보존한다", () => {
    const names = [
      "항균제 작용 기전",
      "항진균제 내성 기전",
      "항바이러스제의 작용과 약물 상호작용",
      ...Array.from(
        { length: 20 },
        (_, index) => `추가 복습 과목 ${index + 1}`,
      ),
    ];
    open({
      reviewedToday: 0,
      questions: names.map((subject, index) =>
        makeQuestion(
          index + 100,
          subject,
          "AI",
          `subject-${index}`,
          60,
          "2026-04-05",
        ),
      ),
      collections: names.map((_, index) => ({
        collectionRef: `subject-${index}`,
        source: "AI",
        title: `2026.04.04 미생물학 - ${index + 1}`,
      })),
    });
    cy.get('[data-review-collection="subject-0"]')
      .should("contain.text", "미생물학 - 1")
      .and("not.contain.text", "2026.04.04");
    cy.get(
      '[data-review-collection="subject-0"] button[aria-haspopup="dialog"]',
    ).click();
    cy.get('[role="dialog"]')
      .should("contain.text", "2026.04.04 미생물학 - 1")
      .and("contain.text", "04/05 기한 지남");
    cy.get("body").type("{esc}");
    cy.get('[role="progressbar"][aria-label="오늘 복습 진행"]').should(
      "have.attr",
      "aria-valuenow",
      "0",
    );
    capture("weakness-compact-many-subjects");
    cy.get('button[aria-label^="복습 과목 변경"]').click();
    cy.get('[aria-label="복습 과목 선택"] button').should("have.length", 23);
    cy.get('[role="dialog"]').screenshot("weakness-subject-picker");
    cy.get('input[type="search"]').type("없는검색어");
    cy.contains("검색 결과가 없어요.").should("be.visible");
    cy.get('input[type="search"]').clear().type("항바이러스");
    cy.get('[aria-label="복습 과목 선택"] button')
      .should("have.length", 1)
      .click();
    cy.get('[role="dialog"]').should("not.exist");
    cy.focused().should(
      "have.attr",
      "aria-label",
      `복습 과목 변경, 현재 ${names[2]}`,
    );
    cy.get('[data-review-collection="subject-2"]').should("be.visible");
    cy.viewport(320, 838);
    checkHorizontalBounds();
    cy.get('button[aria-label^="복습 과목 변경"]').click();
    cy.get('input[type="search"]')
      .should("have.value", "")
      .type(" 항균제작용 ");
    cy.get('[aria-label="복습 과목 선택"] button')
      .should("have.length", 1)
      .and("contain.text", names[0]);
    checkHorizontalBounds();
    cy.get("body").type("{esc}");
    cy.get('button[aria-label="모아서 복습"]').should("not.exist");
  });

  it("선택·닫기를 클릭하면 실선이 남지 않고 키보드로 돌아오면 초점이 표시된다", () => {
    open();
    const trigger = 'button[aria-label^="복습 과목 변경"]';
    const assertPointerFocus = ($element: JQuery<HTMLElement>) => {
      expect($element.attr("data-pointer-focus")).to.equal("true");
      const style = $element[0].ownerDocument.defaultView!.getComputedStyle(
        $element[0],
      );
      expect(style.outlineColor).to.equal("rgba(0, 0, 0, 0)");
      expect(style.boxShadow).to.equal("none");
    };
    cy.get(trigger).click();
    cy.get('input[type="search"]').type("생화학");
    cy.get('[aria-label="복습 과목 선택"]')
      .contains("button", "생화학")
      .click();
    cy.get('[role="dialog"]').should("not.exist");
    cy.get(trigger).should("be.focused").should(assertPointerFocus);
    cy.get(trigger).click();
    cy.get('[aria-label="복습 과목 선택"]')
      .contains("button", "약물치료학")
      .click();
    cy.get(trigger).should("be.focused").should(assertPointerFocus);

    const detail =
      '[data-review-collection="interaction"] button[aria-haspopup="dialog"]';
    cy.get(detail).click();
    cy.get('[role="dialog"]').contains("button", "Close").click();
    cy.get(detail).should("be.focused").should(assertPointerFocus);
    cy.get(
      '[data-review-collection="interaction"] svg[data-home-icon="sparkles"]',
    )
      .should("have.attr", "fill", "currentColor")
      .and("have.attr", "stroke-width", "1.5")
      .and("have.css", "width", "28px")
      .and("have.css", "height", "28px")
      .then(($icon) => {
        const icon = $icon[0].getBoundingClientRect();
        const button = $icon[0].closest("button")!.getBoundingClientRect();
        expect(
          Math.abs(icon.top + icon.height / 2 - button.top - button.height / 2),
        ).to.be.lessThan(1);
      });
    cy.get('section[aria-labelledby="weakness-practice-title"]').screenshot(
      "weakness-icons-pointer-fixed",
    );

    cy.get(trigger).click();
    cy.get('input[type="search"]').type("약");
    cy.get("body").type("{esc}");
    cy.get(trigger)
      .should("be.focused")
      .should("not.have.attr", "data-pointer-focus");
    cy.get(trigger).should(($element) => {
      const style = $element[0].ownerDocument.defaultView!.getComputedStyle(
        $element[0],
      );
      expect(style.outlineWidth).to.equal("2px");
      expect(style.outlineColor).not.to.equal("rgba(0, 0, 0, 0)");
    });
  });

  it("목표 달성과 빈 목록에서도 서버 목표·기록을 유지하며 시작 상태를 구분한다", () => {
    open({ reviewedToday: 7, questions: [], collections: [] });
    cy.contains("복습 완료").should("be.visible");
    cy.get('[role="progressbar"][aria-label="오늘 복습 진행"]')
      .should("have.attr", "aria-valuetext", "오늘 7문제 완료, 목표 5문제")
      .and("have.attr", "aria-valuenow", "5");
    cy.contains("오늘 다시 풀 약점 문제가 없어요.").should("be.visible");
    cy.get('button[aria-label="모아서 복습"]').should("not.exist");
    cy.get("footer").should("not.exist");
    checkHorizontalBounds();
    capture("weakness-modern-completed");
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
    cy.get('button[aria-label="모아서 복습"]').should("not.exist");
    cy.get("#weakness-today-count").should("not.exist");
    cy.get('[role="progressbar"][aria-label="오늘 복습 진행"]')
      .should("have.text", "–")
      .and("not.have.attr", "aria-valuenow");
    cy.contains("오늘 다시 풀 약점 문제가 없어요.").should("not.exist");
    checkHorizontalBounds();
  });
});
