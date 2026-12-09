import { mockScreenApis } from "../support/screen-audit";

const appleSuite = Cypress.env("appleSignIn") ? describe : describe.skip;

appleSuite("iOS Apple 간편가입", () => {
  it("Apple 이메일만 요청하고 닉네임과 필수 동의를 보낸다", () => {
    cy.viewport(393, 852);
    mockScreenApis();
    cy.intercept("POST", "/api/auth/oauth/apple/native", (req) => {
      expect(req.body).to.deep.equal({
        token: "apple-device-token",
        authorizationCode: "one-use-apple-code",
      });
      req.reply({
        success: true,
        data: {
          provider: "apple",
          requires_onboarding: true,
          oauth_signup_token: "apple-signup",
          email: "qa@privaterelay.appleid.com",
        },
      });
    }).as("appleLogin");
    cy.intercept("POST", "/api/auth/oauth/complete-signup", (req) => {
      expect(req.body).to.include({
        oauthSignupToken: "apple-signup",
        provider: "apple",
        simpleSignup: true,
        nickname: "필챗러42",
      });
      expect(req.body).not.to.have.property("realName");
      expect(req.body).not.to.have.property("university");
      req.reply({
        success: true,
        data: {
          access_token: `e30.${btoa(JSON.stringify({ sub: "layout-user", exp: Math.floor(Date.now() / 1000) + 3600 }))}.test-signature`,
          refresh_token: "layout-refresh-only",
        },
      });
    }).as("completeSignup");
    cy.visit("/login", {
      onBeforeLoad(win) {
        win.Nachocode = {
          env: { isApp: () => true },
          device: { isIOS: () => true },
          app: { getCurrentAppVersion: () => "1.0.4" },
          initAsync: async () => {},
          permission: { checkPermission: (_options, callback) => callback(false) },
          push: {
            registerPushToken: async () => ({ status: "success", statusCode: 200 }),
            deletePushToken: async () => ({ status: "success", statusCode: 200 }),
            sendLocalPush: () => {},
            cancelLocalPush: () => {},
          },
          apple: {
            login(permissions, callback) {
              expect(permissions).to.deep.equal(["email"]);
              callback(
                { status: "success", statusCode: 200 },
                {
                  token: "apple-device-token",
                  authorizationCode: "one-use-apple-code",
                },
              );
            },
          },
        };
      },
    });
    cy.contains("button", "Apple로 계속하기").click();
    cy.wait("@appleLogin");
    cy.location("pathname").should("eq", "/onboarding/oauth");
    cy.contains("h1", "Apple로 간편하게 시작하세요").should("be.visible");
    cy.get("#oauth-signup-nickname").type("필챗러42");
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
    cy.wait("@completeSignup");
    cy.location("pathname").should("eq", "/");
  });
});
