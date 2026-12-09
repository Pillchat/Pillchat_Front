import { prepareStorage } from "../support/learning-layout";
import { mockScreenApis } from "../support/screen-audit";

// Run against a disabled release build with --env checkoutDisabled=true.
(Cypress.env("checkoutDisabled") ? describe : describe.skip)(
  "배포 환경의 결제 차단",
  () => {
    it("멤버십 메뉴가 없고 기존 결제 주소로 들어가도 네이티브 구매를 호출하지 않는다", () => {
      mockScreenApis();
      cy.viewport(393, 838);
      cy.setCookie("access_token", "layout-test-only");
      const purchase = cy.stub().as("nativePurchase");
      const subscription = cy.stub().as("subscriptionLookup");
      cy.intercept("GET", "**/api/subscription/my*", (req) => {
        subscription();
        req.reply({
          statusCode: 404,
          body: { code: "MEMBERSHIP_CHECKOUT_DISABLED" },
        });
      });
      cy.visit("/membership?purchaseId=321", {
        onBeforeLoad(win) {
          prepareStorage(win);
          win.localStorage.setItem(
            "pillchat:pending-iap:v1:layout-user",
            "321",
          );
          win.Nachocode = {
            env: { isApp: () => true },
            initAsync: async () => {},
            permission: {
              checkPermission: (_options, callback) => callback(false),
            },
            push: {
              registerPushToken: async () => ({ status: "success" }),
              deletePushToken: async () => ({ status: "success" }),
              sendLocalPush: () => {},
              cancelLocalPush: () => {},
            },
          };
          Object.assign(win.Nachocode, { iap: { purchase } });
        },
      });
      cy.location("pathname").should("eq", "/mypage");
      cy.get('button[aria-label="프로필 편집"]').should("be.visible");
      cy.contains("button", "멤버십 관리").should("not.exist");
      cy.contains("button", "구매하기").should("not.exist");
      cy.get("@nativePurchase").should("not.have.been.called");
      cy.get("@subscriptionLookup").should("not.have.been.called");
    });

    it("결제 조회와 확인 API는 인증 토큰과 구매 번호가 있어도 차단된다", () => {
      for (const query of ["", "?purchaseId=321"]) {
        cy.request({
          url: `/api/subscription/my${query}`,
          headers: { Authorization: "Bearer layout-test-only" },
          failOnStatusCode: false,
        }).then((response) => {
          expect(response.status).to.eq(404);
          expect(response.body.code).to.eq("MEMBERSHIP_CHECKOUT_DISABLED");
        });
      }
    });
  },
);
