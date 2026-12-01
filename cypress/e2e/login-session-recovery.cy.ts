import { mockScreenApis } from "../support/screen-audit";

const token = (expiresIn: number) =>
  `e30.${btoa(JSON.stringify({ sub: "layout-user", exp: Math.floor(Date.now() / 1000) + expiresIn }))}.test-signature`;

describe("기존 로그인 세션 복구", () => {
  beforeEach(() => {
    cy.viewport(390, 844);
    cy.clearCookies();
    mockScreenApis();
    // Vercel serves this script in production; the local Next server does not.
    cy.intercept("GET", "**/_vercel/**", {
      statusCode: 200,
      headers: { "content-type": "application/javascript" },
      body: "",
    });
  });

  for (const mode of ["local", "session"] as const) {
    it(`restores a missing cookie from ${mode} storage before opening a protected page`, () => {
      const accessToken = token(3600);
      cy.visit("/login", {
        onBeforeLoad(win) {
          win.localStorage.clear();
          win.sessionStorage.clear();
          const store =
            mode === "local" ? win.localStorage : win.sessionStorage;
          store.setItem("access_token", accessToken);
          store.setItem("refresh_token", "test-only-refresh");
          store.setItem("auth_storage_mode", mode);
          store.setItem("auth_session_id", "existing-session");
          win.sessionStorage.setItem("pillchat:kakao-link", "pending-link");
        },
      });

      cy.location("pathname", { timeout: 8000 }).should("eq", "/");
      cy.contains("오늘의 문제").should("be.visible");
      cy.getCookie("access_token").should(
        "have.property",
        "value",
        accessToken,
      );
      cy.window().then((win) => {
        const store = mode === "local" ? win.localStorage : win.sessionStorage;
        expect(store.getItem("auth_session_id")).to.equal("existing-session");
        expect(store.getItem("auth_storage_mode")).to.equal(mode);
        expect(win.sessionStorage.getItem("pillchat:kakao-link")).to.equal(
          "pending-link",
        );
      });
      // A full request exercises the server middleware as well as client routing.
      cy.reload();
      cy.location("pathname").should("eq", "/");
      cy.contains("오늘의 문제").should("be.visible");
    });
  }

  it("allows another login when restoring an expired session takes too long", () => {
    let refreshStarted = false;
    cy.intercept("POST", "/api/auth/refresh-token", (req) => {
      refreshStarted = true;
      req.reply({ delay: 20000, statusCode: 503, body: { success: false } });
    });
    cy.visit("/login", {
      onBeforeLoad(win) {
        win.localStorage.clear();
        win.sessionStorage.clear();
        win.localStorage.setItem("access_token", token(-3600));
        win.localStorage.setItem("refresh_token", "test-only-expired-session");
        win.localStorage.setItem("auth_storage_mode", "local");
      },
    });
    cy.wrap(null).should(() => expect(refreshStarted).to.equal(true));
    cy.contains("button", "카카오로 로그인").should("be.disabled");
    cy.contains("button", "카카오로 로그인", { timeout: 12000 }).should(
      "be.enabled",
    );
    cy.contains("button", "Google로 로그인").should("be.enabled");
    cy.window().then((win) => {
      expect(win.localStorage.getItem("refresh_token")).to.equal(
        "test-only-expired-session",
      );
    });
  });
});
