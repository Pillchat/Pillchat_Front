import { mockScreenApis } from "../support/screen-audit";

describe("카카오 로그인 오류 복구", () => {
  beforeEach(() => {
    cy.viewport(390, 844);
    cy.clearCookies();
    mockScreenApis();
    cy.intercept("GET", "**/_vercel/**", {
      statusCode: 200,
      headers: { "content-type": "application/javascript" },
      body: "",
    });
  });

  function visitCallback(query: string, withState = false) {
    cy.visit(`/login/oauth/kakao?${query}`, {
      onBeforeLoad(win) {
        win.localStorage.clear();
        win.sessionStorage.clear();
        win.sessionStorage.setItem(
          "pillchat:login-return-to",
          "/learning/weakness",
        );
        if (withState) {
          win.sessionStorage.setItem("kakao_oauth_state", "test-state");
        }
      },
    });
  }

  it("returns a cancelled login to an enabled login screen", () => {
    visitCallback("error=access_denied");
    cy.contains("카카오 로그인이 취소되었습니다.").should("be.visible");
    cy.contains("button", "로그인으로 돌아가기").click();
    cy.location("pathname").should("eq", "/login");
    cy.location("search").should("include", "returnTo=");
    cy.contains("button", "카카오로 로그인").should("be.enabled");
  });

  it("rejects a mismatched callback before making a login request", () => {
    let calls = 0;
    cy.intercept("POST", "/api/auth/oauth/kakao", () => {
      calls++;
    });
    visitCallback("code=test-code&state=other-state", true);
    cy.contains("로그인 요청이 만료되었거나 이미 처리되었습니다").should(
      "be.visible",
    );
    cy.then(() => expect(calls).to.equal(0));
    cy.window().then((win) =>
      expect(win.sessionStorage.getItem("kakao_oauth_state")).to.equal(
        "test-state",
      ),
    );
  });

  it("does not exchange a one-use code again after a reload during login", () => {
    let calls = 0;
    cy.intercept("POST", "/api/auth/oauth/kakao", (req) => {
      calls++;
      req.reply({ delay: 20000, statusCode: 503, body: { success: false } });
    });
    visitCallback("code=test-code&state=test-state", true);
    cy.wrap(null).should(() => expect(calls).to.equal(1));
    cy.window().then((win) =>
      expect(win.sessionStorage.getItem("kakao_oauth_state")).to.equal(null),
    );
    cy.reload();
    cy.contains("로그인 요청이 만료되었거나 이미 처리되었습니다").should(
      "be.visible",
    );
    cy.then(() => expect(calls).to.equal(1));
    cy.contains("button", "로그인으로 돌아가기").should("be.enabled");
  });

  it("shows a recovery action instead of waiting forever for the login server", () => {
    cy.intercept("POST", "/api/auth/oauth/kakao", {
      delay: 20000,
      statusCode: 503,
      body: { success: false },
    });
    visitCallback("code=test-code&state=test-state", true);
    cy.contains("로그인 응답이 지연되고 있습니다", { timeout: 17000 }).should(
      "be.visible",
    );
    cy.contains("button", "로그인으로 돌아가기").click();
    cy.contains("button", "카카오로 로그인").should("be.enabled");
  });

  it("restarts login when the signup session is expired without repeatedly submitting it", () => {
    let calls = 0;
    cy.intercept("POST", "/api/auth/oauth/complete-signup", (req) => {
      calls++;
      req.reply({
        statusCode: 400,
        body: {
          success: false,
          code: "EXPIRED_OAUTH_SIGNUP_TOKEN",
          message: "가입 인증이 만료되었습니다.",
        },
      });
    });
    cy.visit("/onboarding/oauth", {
      onBeforeLoad(win) {
        win.localStorage.clear();
        win.sessionStorage.clear();
        win.sessionStorage.setItem(
          "pillchat:login-return-to",
          "/learning/weakness",
        );
        win.sessionStorage.setItem(
          "oauth_signup_session",
          JSON.stringify({
            provider: "kakao",
            oauthSignupToken: "expired-test-token",
            rememberMe: false,
          }),
        );
      },
    });
    for (const label of [
      "만 14세 이상",
      "필챗 서비스 이용약관",
      "회원가입 및 회원 서비스",
    ]) {
      cy.get('section[aria-label="회원가입 동의"]')
        .contains("label", label)
        .find('input[type="checkbox"]')
        .check();
    }
    cy.contains("button", "동의하고 가입하기").click();
    cy.contains("button", "로그인 다시 시작하기").should("be.visible").click();
    cy.location("pathname").should("eq", "/login");
    cy.location("search").should("include", "returnTo=");
    cy.then(() => expect(calls).to.equal(1));
    cy.window().then((win) =>
      expect(win.sessionStorage.getItem("oauth_signup_session")).to.equal(null),
    );
  });
});
