import { mockScreenApis, checkHorizontalBounds } from "../support/screen-audit";
import { prepareStorage } from "../support/learning-layout";

function home() {
  mockScreenApis();
  cy.intercept("GET", "**/api/notices?*", (req) => {
    const page = new URL(req.url).searchParams.get("page");
    req.reply(
      page === "0"
        ? {
            content: [
              {
                id: 1,
                title: "지난 점검 안내",
                type: "GENERAL",
                pinned: true,
                publishedAt: "2026-11-01T00:00:00Z",
              },
            ],
            last: false,
          }
        : {
            content: [
              {
                id: 2,
                title: "새로운 학습 기능을 만나보세요",
                type: "UPDATE",
                pinned: false,
                publishedAt: "2026-11-29T09:00:00Z",
              },
            ],
            last: true,
          },
    );
  });
  cy.intercept("GET", "**/api/notices/2", {
    id: 2,
    title: "새로운 학습 기능을 만나보세요",
    content: "테스트용 공지 본문",
    type: "UPDATE",
    pinned: false,
    publishedAt: "2026-11-29T09:00:00Z",
  });
  cy.setCookie("access_token", "layout-test-only");
  cy.visit("/", { onBeforeLoad: prepareStorage });
  cy.contains("새로운 학습 기능을 만나보세요").should("be.visible");
}

describe("홈 D-Day 관리와 최신 공지", () => {
  it("모바일 홈에서 바로가기를 두 열로 표시하고 좁은 화면에서도 이동할 수 있다", () => {
    cy.viewport(393, 838);
    home();
    const shortcuts = () => cy.get('section[aria-label="학습 바로가기"]');
    shortcuts()
      .find("button")
      .should("have.length", 2)
      .then(($buttons) => {
        const first = $buttons[0].getBoundingClientRect();
        const second = $buttons[1].getBoundingClientRect();
        const section = $buttons[0].closest("section")!.getBoundingClientRect();
        expect(first.width + second.width).to.be.closeTo(section.width - 20, 1);
        expect(second.top).to.be.closeTo(first.top, 1);
      });
    cy.get('[aria-label="페이지 이동 중"]').should("not.exist");
    cy.document().then((doc) =>
      cy.viewport(393, Math.max(838, doc.documentElement.scrollHeight)),
    );
    cy.screenshot("home-notice-shortcuts-393", { capture: "viewport" });
    cy.viewport(320, 568);
    shortcuts().scrollIntoView();
    checkHorizontalBounds();
    shortcuts().contains("button", "약점공략").click();
    cy.location("pathname").should("eq", "/learning/weakness");
  });

  it("고정 여부와 무관하게 최신 한 건만 표시하고 전체 목록에서 지난 공지를 읽는다", () => {
    cy.viewport(393, 838);
    home();
    const notice = () => cy.get('section[aria-label="홈 공지사항"]');
    notice()
      .should("not.contain.text", "지난 점검 안내")
      .and("not.contain.text", "이용약관");
    notice().find("a").should("have.length", 2);
    notice().screenshot("home-latest-notice");
    cy.get('a[aria-label="전체 공지 보기"]').click();
    cy.location("pathname").should("eq", "/notices");
    cy.get("main li")
      .should("have.length", 3)
      .first()
      .should("contain.text", "새로운 학습 기능");
    cy.contains("지난 점검 안내").should("be.visible");
    cy.contains("이용약관·개인정보 처리방침 개정 안내").should("be.visible");
    cy.get('[aria-label="페이지 이동 중"]').should("not.exist");
    cy.screenshot("notice-archive-393", { capture: "viewport" });
    cy.contains("a", "새로운 학습 기능을 만나보세요").click();
    cy.contains("테스트용 공지 본문").should("be.visible");
  });

  it("모바일 D-Day 추가·대표 선택·삭제를 보존하고 창을 닫으면 원래 버튼으로 돌아온다", () => {
    cy.viewport(393, 838);
    home();
    const trigger = () => cy.get('section[aria-label="국가고시 D-Day"] button');
    trigger().click();
    cy.get('[role="dialog"]')
      .should("contain.text", "D-Day 관리")
      .and("not.contain.text", "공식 API");
    cy.get('input[aria-label="D-Day 제목"]').type("모의고사");
    cy.get('input[aria-label="D-Day 날짜"]').focus().type("2026-12-20");
    cy.get('button[aria-label="D-Day 추가"]')
      .then(($b) => {
        expect($b[0].getBoundingClientRect().height).to.be.at.least(44);
      })
      .click();
    cy.get('button[aria-label="모의고사, 홈에 표시"]')
      .click()
      .should("have.attr", "aria-pressed", "true");
    cy.contains("일정이 추가되었습니다!", { timeout: 5000 }).should(
      "not.exist",
    );
    cy.focused().blur();
    cy.get('[role="dialog"]').screenshot("dday-modern-393");
    cy.get('[role="dialog"]').type("{esc}");
    cy.get('[role="dialog"]').should("not.exist");
    trigger().should("be.focused").and("contain.text", "모의고사");
    cy.reload();
    trigger().should("contain.text", "모의고사").click();
    cy.viewport(320, 568);
    checkHorizontalBounds();
    cy.get('button[aria-label="모의고사 삭제"]').click();
    cy.get('button[aria-label="모의고사, 홈에 표시"]').should("not.exist");
    cy.get('[role="dialog"]')
      .contains("button", "완료")
      .scrollIntoView()
      .should("be.visible")
      .click();
    trigger().should("contain.text", "약사 국시");
  });
});
