import {
  prepareStorage,
  expectNoHorizontalOverflow,
} from "../support/learning-layout";
import { mockScreenApis } from "../support/screen-audit";

// Fixtures stay in the test context. No production profile, purchase, or account changes.
describe("학습·마이페이지의 메뉴와 모바일 접근성", () => {
  beforeEach(() => {
    mockScreenApis();
    cy.setCookie("access_token", "layout-test-only");
    cy.intercept("GET", "**/api/learning/attempts?*", {
      items: [],
      nextCursor: null,
    });
    cy.intercept("GET", "**/api/learning/catalog*", {
      banks: [],
      subjects: [],
    });
    cy.intercept("GET", "**/api/subscription/my*", { planName: "무료" });
    cy.intercept("GET", "**/api/auth/oauth/kakao/link*", {
      linked: false,
      canLink: true,
      provider: "email",
    });
    cy.intercept("GET", "**/api/flashcard-packs*", {
      items: [],
      hasNext: false,
    });
    cy.intercept("GET", "**/api/flashcards*", {
      content: [],
      totalElements: 0,
      totalPages: 1,
      number: 0,
      size: 50,
    });
  });

  for (const width of [320, 393, 768]) {
    it(`${width}px에서 학습 종류와 프로필 편집을 열 수 있다`, () => {
      cy.viewport(width, 838);
      cy.visit("/questionbank", { onBeforeLoad: prepareStorage });
      cy.get("header")
        .find('button[aria-label="이전 화면"]')
        .should("not.exist");
      for (const title of [
        "전문검수문제",
        "AI 생성 문제",
        "CBT 형태로 학습하기",
        "AI 플래시카드",
      ])
        cy.contains("button", title).should("exist");
      expectNoHorizontalOverflow();
      if (width === 393)
        cy.screenshot("modern-questionbank", { capture: "fullPage" });
      cy.contains("button", "AI 생성 문제").click();
      cy.location("pathname").should("eq", "/questionbank/generate");
      cy.contains("button", "주제로 만들기").click();
      cy.contains("button", "약물학").click();
      cy.contains("button", "참/거짓")
        .click()
        .should("have.attr", "aria-pressed", "true");
      cy.get("#ai-question-count").clear().type("3");
      cy.get("#ai-topic").type("약물 상호작용");
      cy.contains("button", "문제 생성").should("be.enabled");
      expectNoHorizontalOverflow();
      if (width === 393)
        cy.screenshot("modern-ai-form", { capture: "viewport" });
      cy.visit("/mypage", { onBeforeLoad: prepareStorage });
      cy.get('button[aria-label="프로필 편집"]').should("be.visible");
      cy.get("header")
        .find('button[aria-label="이전 화면"]')
        .should("not.exist");
      expectNoHorizontalOverflow();
      if (width === 393)
        cy.screenshot("modern-mypage", { capture: "fullPage" });
      cy.get('button[aria-label="프로필 편집"]').click();
      cy.location("pathname").should("eq", "/editprofile");
      cy.get("#profile-nickname").should("have.value", "화면 점검 계정");
      cy.get('button[aria-label="닉네임 지우기"]').click();
      cy.get("#profile-nickname").should("have.value", "").type("새 닉네임");
      cy.get('button[aria-label="이전 화면"]').click();
      cy.location("pathname").should("eq", "/mypage");
    });
  }

  it("프로필 조회가 실패해도 메뉴와 재시도에 접근할 수 있다", () => {
    cy.viewport(393, 838);
    cy.intercept("GET", "**/api/auth/inquiry-myprofile", {
      statusCode: 503,
      body: { message: "조회 실패" },
    });
    cy.visit("/mypage", { onBeforeLoad: prepareStorage });
    cy.contains("프로필 정보를 가져오지 못했어요").should("be.visible");
    cy.contains("button", "다시 시도").should("be.enabled");
    cy.get('nav a[href="/questionbank"]').should("be.visible");
    cy.contains("button", "전체 학습 기록").click();
    cy.location("pathname").should("eq", "/learning/history");
  });

  it("탈퇴는 확인 체크 전 비활성이고 취소하면 기존 메뉴로 돌아온다", () => {
    cy.viewport(393, 838);
    cy.visit("/mypage", { onBeforeLoad: prepareStorage });
    cy.contains("button", "계정 탈퇴").scrollIntoView().click();
    cy.get('[role="dialog"]').within(() => {
      cy.contains("button", "확인").should("be.disabled");
      cy.get('input[type="checkbox"]').check();
      cy.contains("button", "확인").should("be.enabled");
      cy.contains("button", "취소").click();
    });
    cy.get('[role="dialog"]').should("not.exist");
    cy.contains("button", "계정 탈퇴").should("be.enabled");
  });

  it("멤버십 선택과 카드 생성 방식을 모바일에서 변경할 수 있다", () => {
    cy.viewport(393, 838);
    cy.visit("/membership", { onBeforeLoad: prepareStorage });
    cy.get('input[name="membership-pass"][value="30"]').check();
    cy.get('output[aria-label="결제 금액"]').should("contain", "3,900");
    expectNoHorizontalOverflow();
    cy.screenshot("modern-membership", { capture: "viewport" });
    cy.visit("/flashcards", { onBeforeLoad: prepareStorage });
    cy.contains("a", "카드 추가").click();
    cy.contains("button", "직접 만들기")
      .click()
      .should("have.attr", "aria-pressed", "true");
    cy.get('input[placeholder="질문이나 암기할 용어"]').type("인슐린");
    cy.get('textarea[placeholder="정답이나 설명"]').type("혈당 조절");
    expectNoHorizontalOverflow();
    cy.screenshot("modern-flashcard-create", { capture: "fullPage" });
  });
});
