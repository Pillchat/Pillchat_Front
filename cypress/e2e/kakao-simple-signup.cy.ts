import { mockScreenApis } from "../support/screen-audit";

const signupSession = {
  provider: "kakao",
  oauthSignupToken: "test-only-signup-token",
  rememberMe: false,
  email: "verified@example.test",
};

function visitConsent() {
  cy.visit("/onboarding/oauth", {
    onBeforeLoad(win) {
      win.localStorage.clear();
      win.sessionStorage.clear();
      win.sessionStorage.setItem(
        "oauth_signup_session",
        JSON.stringify(signupSession),
      );
    },
  });
}

describe("카카오 간편가입", () => {
  beforeEach(() => {
    cy.viewport(390, 844);
    cy.clearCookies();
    mockScreenApis();
    // This production-only script is not served by the local Next server.
    cy.intercept("GET", "**/_vercel/**", {
      statusCode: 200,
      headers: { "content-type": "application/javascript" },
      body: "",
    });
  });

  it("shows signup methods before asking for personal information", () => {
    cy.visit("/signup", {
      onBeforeLoad(win) {
        win.localStorage.clear();
        win.sessionStorage.clear();
      },
    });
    cy.contains("button", "카카오로 가입하기").should("be.visible");
    cy.get('input[type="text"]').should("not.exist");
    cy.contains("button", "이메일로 가입하기").click();
    cy.contains("h1", "기본 정보를 입력해 주세요").should("be.visible");
  });

  it("requires explicit consent only, preserves failure retry, then enters the app without profile fields", () => {
    let attempts = 0;
    const accessToken = `e30.${btoa(JSON.stringify({ sub: "layout-user", exp: Math.floor(Date.now() / 1000) + 3600 }))}.test-signature`;
    cy.intercept("POST", "/api/auth/oauth/complete-signup", (req) => {
      expect(req.body.simpleSignup).to.equal(true);
      expect(req.body.oauthSignupToken).to.equal(
        signupSession.oauthSignupToken,
      );
      for (const field of [
        "realName",
        "nickname",
        "grade",
        "university",
        "signupSource",
      ])
        expect(req.body).not.to.have.property(field);
      expect(req.body.consents).to.include({
        age14: true,
        terms: true,
        privacy: true,
        marketingPersonalInfo: false,
        marketingPush: false,
        marketingEmail: false,
      });
      attempts++;
      req.reply(
        attempts === 1
          ? {
              statusCode: 503,
              body: { success: false, message: "잠시 후 다시 시도해주세요." },
            }
          : {
              statusCode: 200,
              body: {
                success: true,
                data: {
                  access_token: accessToken,
                  refresh_token: "layout-refresh-only",
                },
              },
            },
      );
    }).as("completeSignup");
    visitConsent();
    cy.contains("h1", "카카오로 간편하게 시작하세요").should("be.visible");
    cy.get('input:not([type="checkbox"])').should("not.exist");
    cy.contains("button", "동의하고 가입하기").should("be.disabled");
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
    cy.contains("button", "동의하고 가입하기").should("be.enabled").click();
    cy.wait("@completeSignup");
    cy.contains('[role="alert"]', "잠시 후 다시 시도해주세요.").should(
      "be.visible",
    );
    cy.screenshot("kakao-consent-mobile", { capture: "fullPage" });
    cy.contains("button", "동의하고 가입하기").click();
    cy.wait("@completeSignup");
    cy.location("pathname").should("eq", "/");
    cy.window().then((win) =>
      expect(win.sessionStorage.getItem("oauth_signup_session")).to.equal(null),
    );
    cy.contains("오늘의 문제").should("be.visible");
  });

  it("returns an expired signup session to login", () => {
    cy.visit("/onboarding/oauth", {
      onBeforeLoad(win) {
        win.localStorage.clear();
        win.sessionStorage.clear();
      },
    });
    cy.location("pathname").should("eq", "/login");
  });
});
