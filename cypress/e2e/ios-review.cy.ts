import { prepareStorage } from "../support/learning-layout";
import { mockScreenApis } from "../support/screen-audit";

const reviewSuite = Cypress.env("iosReview") ? describe : describe.skip;
const sdk: NonNullable<Window["Nachocode"]> = {
  env: { isApp: () => true },
  device: { isIOS: () => true },
  initAsync: async () => {},
  permission: { checkPermission: (_options, callback) => callback(false) },
  push: {
    registerPushToken: async () => ({ status: "success" }),
    deletePushToken: async () => ({ status: "success" }),
    sendLocalPush: () => {},
    cancelLocalPush: () => {},
  },
};

reviewSuite("iOS 심사 설정이 활성화된 앱", () => {
  beforeEach(() => {
    mockScreenApis();
  });

  it("iOS에서 Apple 이메일 가리기를 사용해 가입 동의까지 진행한다", () => {
    cy.viewport(393, 852);
    cy.intercept("POST", "/api/auth/oauth/apple/native", (request) => {
      expect(request.body).to.deep.equal({
        token: "apple-device-token",
        authorizationCode: "one-use-apple-code",
      });
      request.reply({
        success: true,
        data: {
          provider: "apple",
          requires_onboarding: true,
          oauth_signup_token: "temporary-signup",
          email: "review@privaterelay.appleid.com",
        },
      });
    }).as("appleLogin");
    cy.visit("/login", {
      onBeforeLoad(win) {
        win.Nachocode = {
          ...sdk,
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
    cy.contains("button", "Google로 로그인").should("be.visible");
    cy.contains("button", "카카오로 로그인").should("be.visible");
    cy.contains("button", "Apple로 계속하기").click();
    cy.wait("@appleLogin");
    cy.location("pathname").should("eq", "/onboarding/oauth");
    cy.contains("회원가입 동의").should("be.visible");
    cy.contains("Apple로 간편하게 시작하세요").should("be.visible");
    cy.contains("학교 선택").should("not.exist");
  });

  it("iPad에서 마이페이지로 두 상품을 찾아 StoreKit 구매를 시작한다", () => {
    cy.viewport(820, 1180);
    cy.setCookie("access_token", "layout-test-only");
    cy.intercept("GET", "/api/subscription/my*", (request) => {
      const confirming = request.url.includes("purchaseId=");
      request.reply({
        planName: "필챗 패스 30일 이용권",
        purchaseUserId: "layout-user",
        purchaseEnvironment: "sandbox",
        handcraftedPassRequired: true,
        storeProducts: { 15: "fixture-15", 30: "fixture-30" },
        ...(confirming && { purchaseStatus: "CONFIRMED" }),
      });
    });
    const purchase = cy
      .stub()
      .as("nativePurchase")
      .callsFake(
        async (
          _key: string,
          _user: string,
          callback: (result: NachocodePurchaseResult) => void,
        ) => {
          callback({ status: { success: true }, purchaseId: 321 });
        },
      );
    cy.visit("/mypage", {
      onBeforeLoad(win) {
        prepareStorage(win);
        win.Nachocode = {
          ...sdk,
          iap: { purchase },
        };
      },
    });
    cy.contains("멤버십 관리").click();
    cy.location("pathname").should("eq", "/membership");
    cy.contains("필챗 패스 15일 이용권").should("be.visible");
    cy.contains("필챗 패스 30일 이용권").should("be.visible");
    cy.contains("label", "필챗 패스 30일 이용권").click();
    cy.contains("스토어 결제창에서 확인").should("be.visible");
    cy.contains("button", "구매하기").click();
    cy.get("@nativePurchase").should(
      "have.been.calledWith",
      "fixture-30",
      "layout-user",
    );
    cy.contains("구매가 완료됐어요.").should("be.visible");
  });

  it("같은 계정이 다른 기기에서 이미 풀었다면 홈의 무료 한도와 구매 안내를 표시한다", () => {
    cy.viewport(393, 852);
    cy.setCookie("access_token", "layout-test-only");
    cy.intercept("GET", "/api/learning/handcrafted/daily-preview/state", {
      studyDate: new Date(Date.now() + 9 * 60 * 60 * 1000)
        .toISOString()
        .slice(0, 10),
      accountLimit: true,
      answers: ["bank:1", "bank:2", "bank:3"].map((questionId) => ({
        questionId,
        choiceId: "A",
      })),
    });
    cy.intercept("GET", "/api/learning/handcrafted/access", {
      requiresPass: true,
      hasPass: false,
    });
    cy.visit("/", { onBeforeLoad: prepareStorage });
    cy.contains("오늘의 문제 완료").should("be.visible");
    cy.contains("button", "더 풀기").click();
    cy.contains("필챗 패스로 전문검수문제 풀기").should("be.visible");
    cy.contains("a", "이용권 보기").should("have.attr", "href", "/membership");
  });
});
