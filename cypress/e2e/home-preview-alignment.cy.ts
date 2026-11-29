import { mockScreenApis, checkHorizontalBounds } from "../support/screen-audit";
import { prepareStorage } from "../support/learning-layout";

const dashboard = {
  date: "2026-11-29",
  solvedCount: 24,
  correctCount: 18,
  studySeconds: 3600,
  latestAttempt: {
    attemptId: "preview-attempt",
    source: "HANDCRAFTED",
    title: "전문검수문제",
    subject: "약물학",
    topic: "자율신경계",
    answeredCount: 12,
    questionCount: 20,
  },
};
const attendance = {
  date: "2026-11-29",
  timezone: "Asia/Seoul",
  todayChecked: false,
  totalDays: 18,
  currentStreak: 2,
  longestStreak: 4,
  grade: "HANAL",
};

function setup(failing = false) {
  mockScreenApis();
  const server = { failing };
  cy.intercept("GET", "**/api/learning/dashboard", (req) =>
    req.reply(
      server.failing
        ? { statusCode: 503, body: { message: "unavailable" } }
        : dashboard,
    ),
  );
  cy.intercept("GET", "**/api/attendance", (req) =>
    req.reply(
      server.failing
        ? { statusCode: 503, body: { message: "unavailable" } }
        : attendance,
    ),
  );
  cy.intercept("GET", "**/api/notices?*", {
    content: [
      {
        id: 2,
        title: "전문검수문제 업데이트 안내",
        type: "UPDATE",
        pinned: false,
        publishedAt: "2026-11-29T09:00:00Z",
      },
    ],
    last: true,
  });
  cy.setCookie("access_token", "layout-test-only");
  cy.visit("/", { onBeforeLoad: prepareStorage });
  return server;
}

describe("미리보기 기준 홈과 조회 실패 상태", () => {
  it("미리보기의 아이콘·두 열 구성을 유지하고 모바일 너비에서 기능을 보존한다", () => {
    cy.viewport(393, 838);
    setup();
    cy.contains("24문제").should("be.visible");
    cy.contains("자율신경계").should("be.visible");
    const shortcuts = () => cy.get('section[aria-label="학습 바로가기"]');
    shortcuts()
      .find("button")
      .then(($buttons) => {
        const a = $buttons[0].getBoundingClientRect();
        const b = $buttons[1].getBoundingClientRect();
        expect(a.top).to.be.closeTo(b.top, 1);
        expect(b.left).to.be.greaterThan(a.right);
      });
    cy.get('section[aria-label="홈 공지사항"] a')
      .first()
      .should("have.css", "font-size", "15px");
    cy.get('[data-home-icon="play"]').find("path").should("have.length", 1);
    cy.get('[data-home-icon="play"] polygon').should("not.exist");
    cy.get('[aria-label="페이지 이동 중"]').should("not.exist");
    cy.get('img[alt="필챗 홈"]').should(($image) => {
      expect(($image[0] as HTMLImageElement).naturalWidth).to.be.greaterThan(0);
    });
    cy.document().then((doc) => doc.fonts.ready);
    cy.screenshot("home-preview-restored-393", { capture: "viewport" });
    for (const width of [320, 360, 430]) {
      cy.viewport(width, 838);
      checkHorizontalBounds();
      shortcuts()
        .find("button")
        .each(($button) => {
          expect($button[0].scrollWidth).to.be.at.most(
            $button[0].clientWidth + 1,
          );
        });
    }
    shortcuts().contains("button", "전문검수문제").click();
    cy.location("pathname", { timeout: 15000 }).should(
      "eq",
      "/questionbank/handcrafted",
    );
  });

  it("조회 실패 시 정상 제목·수치를 대신해 재시도 행을 표시하고 복구한다", () => {
    cy.viewport(393, 838);
    const server = setup(true);
    cy.get('button[aria-label="학습 기록 다시 불러오기"]').should("be.visible");
    cy.get('button[aria-label="이어서 풀 학습 다시 불러오기"]').should(
      "be.visible",
    );
    cy.get('button[aria-label="출석 정보 다시 불러오기"]').should("be.visible");
    cy.get("main")
      .should("not.contain.text", "0문제")
      .and("not.contain.text", "24문제")
      .and("not.contain.text", "누적")
      .and("not.contain.text", "풀던 문제를 마저 풀어요")
      .and("not.contain.text", "오늘 출석을 남겨요");
    cy.get("main [role=alert]").should("not.exist");
    cy.contains("짧게 풀고 감을 유지해요").should("be.visible");
    cy.get('[aria-label="페이지 이동 중"]').should("not.exist");
    cy.screenshot("home-preview-error-393", { capture: "viewport" });
    cy.then(() => {
      server.failing = false;
    });
    cy.get('button[aria-label="학습 기록 다시 불러오기"]').click();
    cy.contains("24문제").should("be.visible");
    cy.contains("풀던 문제를 마저 풀어요").should("be.visible");
    cy.get('button[aria-label="출석 정보 다시 불러오기"]').click();
    cy.contains("매일 출석 · 누적 18일").should("be.visible");
    cy.get('button[aria-label$="다시 불러오기"]').should("not.exist");
  });
});
