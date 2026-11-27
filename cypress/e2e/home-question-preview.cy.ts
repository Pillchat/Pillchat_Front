import {
  expectNoHorizontalOverflow,
  prepareStorage,
} from "../support/learning-layout";
import { mockScreenApis } from "../support/screen-audit";

const preview = () => cy.get('section[aria-label="오늘의 문제"]');

function press(text: string | RegExp) {
  preview().contains("button", text).scrollIntoView().click();
}

function capture(state: string, focused = false) {
  if (!Cypress.env("screenAudit")) return;

  cy.document().then((doc) => {
    const style = doc.createElement("style");
    style.textContent =
      "nextjs-portal { display: none } html { scrollbar-width: none }";
    doc.head.append(style);
  });
  if (focused) {
    preview().then((section) => {
      const element = section[0];
      element.ownerDocument.defaultView?.scrollBy(
        0,
        element.getBoundingClientRect().top - 86,
      );
    });
  } else {
    cy.scrollTo("top");
  }
  cy.screenshot(`home-preview-${state}`, { capture: "viewport" });
}

describe("홈 미리보기 문제", () => {
  beforeEach(() => {
    mockScreenApis();
    cy.clock(Date.UTC(2026, 10, 20, 14, 55), ["Date"]);
    cy.setCookie("access_token", "layout-test-only");
    cy.visit("/", { onBeforeLoad: prepareStorage });
  });

  it("랜덤 세트를 홈에서 채점하고 새로고침 후 같은 순서로 이어서 푼다", () => {
    cy.viewport(390, 844);
    capture("home");
    // Fix the shuffle for known answers; the model test covers random selection.
    cy.window().then((win) => cy.stub(win.Math, "random").returns(0.99999));
    preview().contains("랜덤 3문제").should("be.visible");
    preview().contains("직접 과목·단원 선택").should("not.exist");
    press("풀어보기");
    preview().contains("약물치료학 · 내분비").should("be.visible");
    preview().contains("1 / 3").should("be.visible");
    preview().find('input[type="radio"]').should("have.length", 5);
    preview().contains("button", "정답 확인").should("be.disabled");

    preview().find('input[value="B"]').check();
    preview().find('[role="status"]').should("not.exist");
    capture("selected");
    press("정답 확인");
    preview().find('[role="status"]').should("contain.text", "오답이에요");
    preview().contains("내 답").should("be.visible");
    capture("graded", true);

    cy.reload();
    preview().contains("2 / 3").should("be.visible");
    preview().find('input[value="A"]').check();
    cy.reload();
    preview().contains("2 / 3").should("be.visible");
    preview().contains("button", "정답 확인").should("be.disabled");
    preview().find('input[value="D"]').check();
    press("정답 확인");
    preview().find('[role="status"]').should("contain.text", "정답이에요");
    press("다음 문제");
    preview().find('input[value="D"]').check();
    press("정답 확인");
    press("결과 보기");
    preview().contains("2/3 문제 정답").should("be.visible");
    preview().contains("미리보기 완료").should("not.exist");
    preview().contains("오늘의 미리보기").should("not.exist");
    press("더 풀기");
    cy.location("pathname").should("eq", "/membership");
    cy.contains("header", "멤버십 관리").should("be.visible");
    cy.go("back");
    preview().contains("2/3 문제 정답").should("be.visible");
    cy.reload();
    preview().contains("2/3 문제 정답").should("be.visible");
    preview().contains("button", "직접 과목·단원 선택").should("not.exist");

    cy.clock().invoke("restore");
    cy.clock(Date.UTC(2026, 10, 20, 15, 0), ["Date"]);
    cy.reload();
    press("풀어보기");
    preview().contains("1 / 3").should("be.visible");
  });

  it("마이페이지에서 이용권과 결제 금액을 확인한다", () => {
    cy.viewport(390, 844);
    cy.visit("/mypage", { onBeforeLoad: prepareStorage });
    cy.contains("button", "멤버십 관리").click();
    cy.location("pathname").should("eq", "/membership");

    cy.contains("button", "구매하기").should("be.disabled");
    cy.contains("label", "15일 · ₩2,900").click();
    cy.get("footer output").should("have.text", "₩2,900");
    cy.contains("label", "30일 · ₩3,900").click();
    cy.get("footer output").should("have.text", "₩3,900");
    cy.contains("button", "구매하기").click();
    cy.contains("이용권 구매 기능을 준비 중이에요.").should("be.visible");
    expectNoHorizontalOverflow();
  });

  it("320px 홈에서 출석·랜덤 문제·학습 정보를 모두 표시한다", () => {
    cy.viewport(320, 568);
    cy.contains("매일 출석").should("be.visible");
    expectNoHorizontalOverflow();
    capture("320-home");
    press("풀어보기");
    preview().contains("1 / 3").should("be.visible");
    expectNoHorizontalOverflow();
    preview().find('input[value="A"]').check();
    press("정답 확인");
    press("다음 문제");
    preview().contains("2 / 3").should("be.visible");
    expectNoHorizontalOverflow();
  });

  it("상황 설명은 본문으로 표시하고 마지막 질문만 강조한다", () => {
    cy.viewport(390, 844);
    cy.window().then((win) => cy.stub(win.Math, "random").returns(0.99999));
    press("풀어보기");

    preview()
      .contains(
        "h3",
        "이 정보를 바탕으로 할 때 처방된 인슐린으로 적절한 것은 무엇인가?",
      )
      .should("have.css", "font-weight", "600")
      .and("have.css", "font-size", "16px")
      .then(($prompt) => {
        const contextId = $prompt.attr("aria-describedby");
        expect(contextId).to.be.a("string");
        preview()
          .find(`[id="${contextId}"]`)
          .should("contain.text", "48세 남자가 약국에 방문하여")
          .and("have.css", "font-weight", "400")
          .and("have.css", "line-height", "26px");
      });

    preview().find('input[value="B"]').check();
    expectNoHorizontalOverflow();
    capture("conclusion-only");
    capture("conclusion-only-detail", true);
    press("정답 확인");
    preview().find('[role="status"]').should("contain.text", "오답이에요");
  });
});
