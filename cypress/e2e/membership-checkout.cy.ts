import { prepareStorage } from "../support/learning-layout";
import { mockScreenApis, checkHorizontalBounds } from "../support/screen-audit";

const checkoutButton = () =>
  cy.get('footer button[name="membership-checkout"]');

const account = {
  planName: "무료",
  passDays: null,
  endDate: null,
  purchaseUserId: "layout-user",
  purchaseEnvironment: "production",
  storeProducts: { "15": "pass-15", "30": "pass-30" },
};

const activeAccount = {
  ...account,
  planName: "필챗 패스 30일",
  passDays: 30,
  endDate: "2099-12-31T14:59:59Z",
};

function assertNoCheckout() {
  cy.get('button[name="membership-pass"]').should("not.exist");
  checkoutButton().should("not.exist");
}

function visit(
  options: {
    native?: boolean;
    android?: boolean;
    sandbox?: boolean;
    pending?: string;
    userId?: string;
    nativeFailureCode?: string;
    emptyNativeCallback?: boolean;
    openSetting?: () => void;
    purchase?: (
      key: string,
      user: string,
      callback: (result: NachocodePurchaseResult) => void,
    ) => Promise<void>;
  } = {},
) {
  const userId = options.userId ?? "layout-user";
  const pendingKey = `pillchat:pending-iap:v1:${userId}`;
  cy.setCookie("access_token", "layout-test-only");
  cy.visit("/membership", {
    onBeforeLoad(win) {
      prepareStorage(win);
      if (options.userId) {
        const payload = win.btoa(
          JSON.stringify({
            sub: userId,
            exp: Math.floor(Date.now() / 1000) + 3600,
          }),
        );
        win.localStorage.setItem("access_token", `e30.${payload}.test`);
      }
      win.localStorage.removeItem(pendingKey);
      if (options.pending)
        win.localStorage.setItem(pendingKey, options.pending);
      if (options.native)
        win.Nachocode = {
          env: {
            isApp: () => true,
            isUsingSandbox: () => options.sandbox ?? false,
          },
          initAsync: async () => {},
          device: {
            isIOS: () => options.android === false,
            isAndroid: () => options.android === true,
          },
          setting: { openSetting: options.openSetting },
          iap: { purchase: options.purchase ?? (async () => {}) },
          permission: {
            checkPermission: (_options, callback) => callback(false),
          },
          push: {
            registerPushToken: async () => ({
              status: "success",
              statusCode: 200,
            }),
            deletePushToken: async () => ({
              status: "success",
              statusCode: 200,
            }),
            sendLocalPush: () => {},
            cancelLocalPush: () => {},
          },
        };
      if (
        win.Nachocode?.iap &&
        (options.nativeFailureCode || options.emptyNativeCallback)
      ) {
        const bridge = { handleCallback: (_payload: string) => {} };
        Object.assign(win.Nachocode, { native: bridge });
        win.Nachocode.iap.purchase = async (key, user, done) => {
          bridge.handleCallback(
            JSON.stringify({
              method: "iapPurchase",
              statusCode: options.nativeFailureCode,
            }),
          );
          if (options.purchase) await options.purchase(key, user, done);
          else done({ purchaseId: 321, status: { success: false } });
        };
      }
    },
  });
}

function capture(name: string) {
  cy.document().then((doc) => {
    const style = doc.createElement("style");
    style.textContent = "nextjs-portal { display:none }";
    doc.head.append(style);
    return doc.fonts.ready;
  });
  cy.screenshot(name, { capture: "viewport" });
}

describe("멤버십 UI와 구매 연결", () => {
  beforeEach(() => {
    cy.viewport(393, 838);
    mockScreenApis();
    cy.intercept("GET", "**/api/subscription/my*", account).as("membership");
  });

  it("직접 이어풀기에서도 조회 실패 시 차단하고 다시 확인한다", () => {
    cy.intercept("GET", "**/api/learning/handcrafted/access", {
      statusCode: 404,
    });
    cy.setCookie("access_token", "layout-test-only");
    cy.visit("/questionbank/handcrafted?attempt=123", {
      onBeforeLoad: prepareStorage,
    });
    cy.contains("이용권 상태를 확인하지 못했어요.").should("be.visible");
    cy.intercept("GET", "**/api/learning/handcrafted/access", {
      requiresPass: true,
      hasPass: false,
    });
    cy.contains("button", "다시 확인하기").click();
    cy.contains("필챗 패스로 전문검수문제 풀기").should("be.visible");
  });

  it("이용권이 필요한 전문검수문제에서는 결제와 무료 문제로 안내한다", () => {
    cy.intercept("GET", "**/api/learning/handcrafted/access", {
      requiresPass: true,
      hasPass: false,
    });
    cy.setCookie("access_token", "layout-test-only");
    cy.visit("/questionbank/handcrafted", { onBeforeLoad: prepareStorage });
    cy.contains("필챗 패스로 전문검수문제 풀기").should("be.visible");
    cy.contains("a", "홈에서 무료 문제 풀기").should("have.attr", "href", "/");
    cy.contains("a", "이용권 보기").click();
    cy.location("pathname").should("eq", "/membership");
    checkoutButton().should("have.text", "15일 패스 2,900원 결제하기");
  });

  it("권한이 없는 계정에서는 멤버십 메뉴와 직접 결제 주소를 열 수 없다", () => {
    cy.setCookie("access_token", "layout-test-only");
    cy.intercept("GET", "**/api/subscription/my*", {
      statusCode: 404,
      body: { code: "MEMBERSHIP_CHECKOUT_DISABLED" },
    }).as("membershipDenied");
    cy.visit("/mypage", { onBeforeLoad: prepareStorage });
    cy.contains("전체 학습 기록").should("be.visible");
    cy.contains("멤버십 관리").should("not.exist");
    visit({ native: true });
    cy.wait("@membershipDenied");
    cy.location("pathname").should("eq", "/mypage");
    assertNoCheckout();
  });

  it("허용된 계정에서 브라우저로 이용권을 비교할 수 있다", () => {
    cy.intercept("GET", "**/api/auth/inquiry-myprofile", {
      success: true,
      membershipCheckoutAllowed: true,
      data: { id: "layout-user", nickname: "화면 점검 계정" },
    });
    cy.setCookie("access_token", "layout-test-only");
    cy.visit("/mypage", { onBeforeLoad: prepareStorage });
    cy.contains("button", "멤버십 관리").click();
    cy.location("pathname").should("eq", "/membership");
    cy.viewport(393, 852);
    cy.contains("전문검수문제 무제한 풀이").should("be.visible");
    cy.contains(
      'button[name="membership-pass"][value="30"]',
      "하루 130원",
    ).should("be.visible");
    checkoutButton().should("have.text", "15일 패스 2,900원 결제하기");
    capture("membership-redesign-15");
    cy.get('button[name="membership-pass"][value="15"]')
      .should("have.attr", "aria-pressed", "true")
      .click()
      .should("have.attr", "aria-pressed", "false");
    checkoutButton().should("be.disabled").and("have.text", "결제하기");
    cy.get('button[name="membership-pass"][value="30"]')
      .should("not.be.disabled")
      .click();
    checkoutButton().should("have.text", "30일 패스 3,900원 결제하기");
    cy.get('button[name="membership-pass"][value="15"]').should(
      "have.attr",
      "aria-pressed",
      "false",
    );
    cy.get('button[name="membership-pass"][value="30"]')
      .should("have.attr", "aria-pressed", "true")
      .and("have.css", "outline-width", "0px");
    capture("membership-redesign-30");
    checkoutButton().should("not.be.disabled").and("contain.text", "결제하기");
    cy.contains("legend", "이용 기간 선택")
      .should("be.visible")
      .and("contain.text", "자동 갱신 없음");
    cy.contains("button", "이용·결제 안내 및 약관").click();
    cy.get('[role="dialog"]').should("be.visible");
    cy.get('a[href="/legal/terms"]').should("be.visible");
    cy.get('a[href="/legal/refund"]').should("be.visible");
    cy.contains("15일·30일 이용권은 자동으로 갱신되지 않습니다.").should(
      "be.visible",
    );
    capture("membership-payment-guide-393");
    cy.get('button[aria-label="이용·결제 안내 닫기"]').click();
    cy.get('[role="dialog"]').should("not.exist");
    cy.contains("button", "이용·결제 안내 및 약관").should("be.focused");
    checkoutButton().should("have.text", "30일 패스 3,900원 결제하기");
    cy.contains("button", "이용·결제 안내 및 약관").click();
    cy.get("body").type("{esc}");
    cy.get('[role="dialog"]').should("not.exist");
    cy.contains("button", "이용·결제 안내 및 약관").should("be.focused");
    for (const width of [393, 320, 768]) {
      cy.viewport(width, 838);
      checkHorizontalBounds();
      checkoutButton().should("be.visible");
      capture(`membership-web-${width}`);
    }
    cy.viewport(320, 667);
    cy.get('button[name="membership-pass"][value="15"]')
      .scrollIntoView()
      .click();
    checkoutButton().should("have.text", "15일 패스 2,900원 결제하기");
    checkoutButton().should("be.visible");
    checkHorizontalBounds();
    capture("membership-web-short");
    checkoutButton().click();
    cy.contains("이용권은 필챗 앱에서 구매할 수 있어요.").should("be.visible");
    assertNoCheckout();
    capture("membership-app-only-320");
    cy.contains("button", "이용권 선택으로").click();
    checkoutButton().should("not.be.disabled").and("contain.text", "결제하기");
    cy.window().then((win) =>
      expect(
        win.localStorage.getItem("pillchat:pending-iap:v1:layout-user"),
      ).to.equal(null),
    );
    cy.get('button[aria-label="이전 화면"]').click();
    cy.location("pathname").should("eq", "/mypage");
  });

  it("결제 웹훅이 늦게 도착해도 한 번만 결제하고 이용권을 자동 반영한다", () => {
    let confirmations = 0;
    cy.intercept("GET", "**/api/subscription/my*", (req) => {
      if (!req.query.purchaseId) return req.reply(account);
      expect(req.query.purchaseId).to.equal("321");
      confirmations++;
      req.reply(
        confirmations === 1
          ? { ...account, purchaseStatus: "PENDING" }
          : { ...activeAccount, purchaseStatus: "CONFIRMED" },
      );
    });
    const purchase = cy
      .stub()
      .callsFake(async (key, user, done) => {
        expect(key).to.equal("pass-30");
        expect(user).to.equal("layout-user");
        setTimeout(
          () => done({ status: { success: true }, purchaseId: 321 }),
          400,
        );
      })
      .as("purchase");
    visit({ native: true, purchase });
    cy.get('button[name="membership-pass"][value="15"]').should(
      "have.attr",
      "aria-pressed",
      "true",
    );
    cy.get("@purchase").should("not.have.been.called");
    cy.get('button[name="membership-pass"][value="30"]')
      .should("not.be.disabled")
      .click();
    cy.get('button[name="membership-pass"][value="30"]')
      .click()
      .should("have.attr", "aria-pressed", "false");
    checkoutButton().should("be.disabled").and("contain.text", "결제하기");
    cy.get("@purchase").should("not.have.been.called");
    capture("membership-app-unselected-393");
    cy.get('button[name="membership-pass"][value="30"]').click();
    capture("membership-app-selected-393");
    checkoutButton().click();
    cy.get('[data-membership-state="active"]').should("be.visible");
    cy.contains("결제가 정상적으로 완료됐어요").should("be.visible");
    cy.contains("필챗 패스 30일").should("be.visible");
    assertNoCheckout();
    cy.then(() => expect(confirmations).to.equal(2));
    cy.get("@purchase").should("have.been.calledOnce");
    cy.window().then((win) =>
      expect(
        win.localStorage.getItem("pillchat:pending-iap:v1:layout-user"),
      ).to.equal(null),
    );
    capture("membership-active-393");
  });

  it("구매 확인이 실패해도 결제 재실행 없이 상태만 다시 조회한다", () => {
    let count = 0;
    cy.intercept("GET", "**/api/subscription/my*", (req) => {
      if (!req.query.purchaseId)
        return req.reply(count >= 2 ? activeAccount : account);
      count++;
      req.reply(
        count === 1
          ? { statusCode: 503, body: { message: "unavailable" } }
          : { ...account, purchaseStatus: "CONFIRMED" },
      );
    });
    const purchase = cy
      .stub()
      .callsFake(async (_key, _user, done) =>
        done({ status: { success: true }, purchaseId: 321 }),
      )
      .as("purchase");
    visit({ native: true, purchase });
    checkoutButton().click();
    cy.contains("구매 확인이 지연되고 있어요.").should("be.visible");
    assertNoCheckout();
    capture("membership-confirmation-pending-393");
    cy.contains("button", "구매 상태 다시 확인").click();
    cy.get('[data-membership-state="active"]').should("be.visible");
    cy.get("@purchase").should("have.been.calledOnce");
  });

  it("저장된 미확인 구매가 있으면 새 구매를 막고 새로고침 후에도 복구한다", () => {
    const purchase = cy.stub().as("purchase");
    visit({ native: true, purchase, pending: "321" });
    assertNoCheckout();
    cy.contains("button", "구매 상태 다시 확인").should("be.visible");
    cy.get("@purchase").should("not.have.been.called");
    cy.reload();
    cy.contains("button", "구매 상태 다시 확인").should("be.visible");
  });

  it("지정된 Android 계정은 기존 15일권 주문을 유지하며 30일권 테스트 주문을 별도로 확인한다", () => {
    const owner = { ...account, purchaseUserId: "44" };
    let webhookConfirmed = false;
    cy.intercept("GET", "**/api/subscription/my*", (req) => {
      if (req.query.purchaseId === "487") {
        expect(req.query.playTest).to.equal("true");
        if (!webhookConfirmed)
          return req.reply({
            statusCode: 503,
            body: { message: "unavailable" },
          });
        return req.reply({
          ...activeAccount,
          purchaseUserId: "44",
          purchaseStatus: "CONFIRMED",
        });
      }
      if (req.query.playTest === "true" && webhookConfirmed)
        return req.reply({ ...activeAccount, purchaseUserId: "44" });
      if (req.query.purchaseId === "486")
        expect(req.query.playTest).to.be.undefined;
      req.reply(
        req.query.purchaseId === "486"
          ? { ...owner, purchaseStatus: "PENDING" }
          : owner,
      );
    });
    const purchase = cy
      .stub()
      .callsFake(async (key, user, done) => {
        expect(key).to.equal("pass-30");
        expect(user).to.equal("44");
        done({
          status: { success: true },
          purchaseId: 487,
          purchaseEnv: "sandbox",
        });
      })
      .as("testPurchase");
    visit({
      native: true,
      android: true,
      userId: "44",
      pending: "486",
      purchase,
    });
    cy.contains("button", "30일권 테스트 결제", { timeout: 10_000 })
      .should("not.be.disabled")
      .click();
    cy.contains("‘테스트 카드’가 표시될 때만").should("be.visible");
    assertNoCheckout();
    cy.get("@testPurchase").should("not.have.been.called");
    cy.contains("button", "테스트 결제창 열기").click();
    cy.contains("테스트 결제 내역을 확인해주세요").should("be.visible");
    cy.window().then(({ localStorage }) => {
      expect(localStorage.getItem("pillchat:pending-iap:v1:44")).to.equal(
        "486",
      );
      expect(
        localStorage.getItem("pillchat:pending-play-iap-test:v1:44"),
      ).to.equal("487");
    });
    cy.contains("button", "기존 15일권 주문으로 돌아가기").click();
    cy.contains("button", "30일권 테스트 결제 확인", { timeout: 10_000 })
      .should("not.be.disabled")
      .click();
    cy.contains("테스트 결제 내역을 확인해주세요").should("be.visible");
    cy.contains("button", "테스트 결제창 열기").should("not.exist");
    cy.get("@testPurchase").should("have.been.calledOnce");
    cy.then(() => {
      webhookConfirmed = true;
    });
    cy.contains("button", "구매 상태 다시 확인").click();
    cy.contains("결제가 정상적으로 완료됐어요").should("be.visible");
    cy.window().then(({ localStorage }) => {
      expect(localStorage.getItem("pillchat:pending-iap:v1:44")).to.equal(
        "486",
      );
      expect(localStorage.getItem("pillchat:pending-play-iap-test:v1:44")).to.be
        .null;
    });
  });

  it("테스트 계정의 iOS 앱에는 30일권 테스트 경로를 표시하지 않는다", () => {
    cy.intercept("GET", "**/api/subscription/my*", {
      ...account,
      purchaseUserId: "44",
    });
    visit({ native: true, android: false, userId: "44", pending: "486" });
    cy.contains("button", "구매 상태 다시 확인").should("be.visible");
    cy.contains("button", "30일권 테스트 결제").should("not.exist");
  });

  it("결제가 실패해도 구매 번호가 있으면 조회하고 만료 시 다시 구매할 수 있다", () => {
    cy.intercept("GET", "**/api/subscription/my?purchaseId=321", {
      ...account,
      purchaseStatus: "EXPIRED",
    }).as("expiredPurchase");
    const purchase = cy.stub().callsFake(async (_key, _user, done) => {
      done({
        purchaseId: 321,
        status: { success: false, error: { code: "ERR-NNI-ILA-21" } },
      });
    });
    visit({ native: true, purchase });
    checkoutButton().click();
    cy.wait("@expiredPurchase");
    cy.contains("이용권이 만료됐어요").should("be.visible");
    cy.contains("button", "이용권 선택으로").click();
    cy.get('button[name="membership-pass"][value="15"]').click();
    checkoutButton().should("not.be.disabled");
    cy.wrap(purchase).should("have.been.calledOnce");
  });

  for (const [store, code] of [
    ["Google Play", "ERR-NNA-ILA-12"],
    ["App Store", "ERR-NNI-ILA-12"],
  ]) {
    it(`${store} 상품 조회가 결제 전에 실패하면 재시도할 수 있다`, () => {
      visit({ native: true, nativeFailureCode: code });
      checkoutButton().click();
      cy.contains("스토어에서 상품을 불러오지 못했어요.").should("be.visible");
      cy.contains(`오류 코드 ${code}`).should("be.visible");
      cy.window()
        .its("localStorage")
        .invoke("getItem", "pillchat:pending-iap:v1:layout-user")
        .should("be.null");
      cy.contains("button", "다시 확인하기").click();
      checkoutButton().should("not.be.disabled");
    });
  }

  it("오류 코드 없이 나쵸코드 상품 조회가 실패하면 새 구매를 차단하지 않는다", () => {
    const purchase = cy.stub().callsFake(async (_key, _user, done) => {
      done({
        os: "android",
        status: {
          success: false,
          error: { message: "Product not found with provided productKey." },
        },
      });
    });
    visit({ native: true, purchase });
    checkoutButton().click();
    cy.contains("스토어에서 상품을 불러오지 못했어요.").should("be.visible");
    cy.window()
      .its("localStorage")
      .invoke("getItem", "pillchat:pending-iap:v1:layout-user")
      .should("be.null");
    cy.contains("button", "다시 확인하기").click();
    checkoutButton().should("not.be.disabled");
  });

  it("앱 빌드가 샌드박스면 운영 상품 구매를 요청하지 않는다", () => {
    const purchase = cy.stub().as("purchase");
    visit({ native: true, sandbox: true, purchase });
    checkoutButton().click();
    cy.contains("설치된 앱의 결제 환경과 필챗 서버 설정이 달라").should(
      "be.visible",
    );
    cy.get("@purchase").should("not.have.been.called");
  });

  it("Android에서 빈 결제 응답을 받으면 앱 설정을 열고 이전 주문을 확인한 뒤에만 다시 선택할 수 있다", () => {
    const openSetting = cy.stub().as("openSetting");
    const purchase = cy
      .stub()
      .callsFake(async (_key, _user, done) => {
        done({
          os: "android",
          status: {
            success: false,
            error: {
              message: "Failed to get the purchase result from native layer.",
            },
          },
        });
      })
      .as("purchase");
    visit({ native: true, emptyNativeCallback: true, openSetting, purchase });
    checkoutButton().click();
    cy.contains("필챗 앱을 다시 열어주세요").should("be.visible");
    cy.contains("강제 종료").should("be.visible");
    cy.contains("button", "휴대폰 앱 설정 열기").click();
    cy.get("@openSetting").should("have.been.calledOnce");
    assertNoCheckout();
    cy.window().then((win) => {
      expect(
        win.localStorage.getItem("pillchat:pending-iap:v1:layout-user"),
      ).to.equal("android-billing-busy");
      const sdk = win.Nachocode;
      cy.once("window:before:load", (nextWindow) => {
        nextWindow.Nachocode = sdk;
      });
    });
    cy.reload();
    const recover = () =>
      cy.contains("button", "앱을 다시 열었고 주문이 없어요");
    cy.contains("필챗 앱을 다시 열어주세요").should("be.visible");
    cy.intercept("GET", "**/api/subscription/my*", { statusCode: 503 });
    recover().click();
    cy.contains("이용권 상태를 다시 확인하지 못했어요.").should("be.visible");
    assertNoCheckout();
    cy.intercept("GET", "**/api/subscription/my*", account);
    recover().click();
    checkoutButton().should("not.be.disabled");
    cy.get("@purchase").should("have.been.calledOnce");
  });

  it("iOS 결제 응답이 비어 있으면 이전 주문 확인 후에만 재시도할 수 있다", () => {
    const purchase = cy
      .stub()
      .callsFake(async (_key, _user, done) =>
        done({
          os: "ios",
          status: {
            success: false,
            error: {
              message: "Failed to get the purchase result from native layer.",
            },
          },
        }),
      )
      .as("purchase");
    visit({
      native: true,
      android: false,
      emptyNativeCallback: true,
      purchase,
    });
    checkoutButton().click();
    cy.contains("필챗 앱을 다시 열어주세요").should("be.visible");
    cy.contains("앱 전환 화면에서 필챗을 위로 밀어 종료").should("be.visible");
    cy.contains("App Store에 완료되거나 대기 중인").should("be.visible");
    assertNoCheckout();
    cy.window().then((win) => {
      expect(
        win.localStorage.getItem("pillchat:pending-iap:v1:layout-user"),
      ).to.equal("ios-billing-busy");
      const sdk = win.Nachocode;
      cy.once("window:before:load", (nextWindow) => {
        nextWindow.Nachocode = sdk;
      });
    });
    cy.reload();
    cy.contains("필챗 앱을 다시 열어주세요").should("be.visible");
    cy.intercept("GET", "**/api/subscription/my*", { statusCode: 503 });
    cy.contains("button", "앱을 다시 열었고 주문이 없어요").click();
    cy.contains("이용권 상태를 다시 확인하지 못했어요.").should("be.visible");
    assertNoCheckout();
    cy.intercept("GET", "**/api/subscription/my*", account);
    cy.contains("button", "앱을 다시 열었고 주문이 없어요").click();
    checkoutButton().should("not.be.disabled");
    cy.get("@purchase").should("have.been.calledOnce");
  });

  it("빈 Android 콜백을 관찰하지 못하면 기존 결제 확인 대기를 유지한다", () => {
    visit({
      native: true,
      purchase: async (_key, _user, done) =>
        done({
          os: "android",
          status: {
            success: false,
            error: {
              message: "Failed to get the purchase result from native layer.",
            },
          },
        }),
    });
    checkoutButton().click();
    cy.contains("스토어 결제 결과가 앱에 전달되지 않았어요.").should(
      "be.visible",
    );
    assertNoCheckout();
  });

  it("구매 번호가 없으면 주문 확인 뒤에만 선택 화면을 열고 서버 오류 시에는 대기를 유지한다", () => {
    const purchase = cy.stub().as("purchase");
    visit({ native: true, purchase, pending: "unknown" });
    const recover = () =>
      cy.contains("button", "주문 없음 확인 · 이용권 선택으로");
    recover().should("be.visible");
    cy.intercept("GET", "**/api/subscription/my*", { statusCode: 503 });
    recover().click();
    cy.contains("이용권 상태를 다시 확인하지 못했어요.").should("be.visible");
    assertNoCheckout();
    cy.intercept("GET", "**/api/subscription/my*", account);
    recover().click();
    checkoutButton().should("not.be.disabled");
    cy.get("@purchase").should("not.have.been.called");
    cy.window()
      .its("localStorage")
      .invoke("getItem", "pillchat:pending-iap:v1:layout-user")
      .should("be.null");
  });

  it("취소는 재선택할 수 있고 결과 불명 구매는 새로고침 후에도 중복 결제하지 않는다", () => {
    const purchase = cy
      .stub()
      .callsFake(async (_key, _user, done) =>
        done({ status: { success: false, error: { code: "ERR-NNI-ILA-22" } } }),
      )
      .as("purchase");
    visit({ native: true, purchase });
    checkoutButton().click();
    cy.get('[data-membership-state="cancelled"]').should("be.visible");
    assertNoCheckout();
    capture("membership-cancelled-393");
    cy.contains("button", "이용권 선택으로").click();
    checkoutButton().should("not.be.disabled");
    cy.get("@purchase").should("have.been.calledOnce");
    visit({ native: true, pending: "unknown" });
    assertNoCheckout();
    cy.contains("구매 내역 문의").should("be.visible");
    cy.reload();
    cy.contains("구매 내역 문의").should("be.visible");
  });

  it("계정 또는 결제 환경이 맞지 않으면 스토어를 열지 않는다", () => {
    const purchase = cy.stub().as("purchase");
    visit({ native: true, purchase });
    cy.wait("@membership");
    cy.intercept("GET", "**/api/subscription/my*", {
      ...account,
      purchaseUserId: "another-user",
    });
    checkoutButton().click();
    cy.contains("로그인 상태를 확인하고 다시 시도해주세요.").should(
      "be.visible",
    );
    assertNoCheckout();
    capture("membership-payment-error-393");
    cy.intercept("GET", "**/api/subscription/my*", {
      ...account,
      purchaseEnvironment: "sandbox",
    });
    cy.contains("button", "다시 확인하기").click();
    checkoutButton().click();
    cy.contains("선택한 이용권을 아직 구매할 수 없어요.").should("be.visible");
    cy.get("@purchase").should("not.have.been.called");
  });

  it("조회 오류를 무료 이용 상태로 표시하지 않고 다시 불러온다", () => {
    cy.intercept("GET", "**/api/subscription/my*", {
      statusCode: 503,
      body: { message: "unavailable" },
    });
    visit({ native: true });
    cy.contains("이용권 정보를 불러오지 못했어요").should("be.visible");
    cy.contains("legend", "이용 기간 선택").should("not.exist");
    assertNoCheckout();
    capture("membership-error-393");
    cy.intercept("GET", "**/api/subscription/my*", account);
    cy.contains("button", "다시 불러오기").click();
    cy.contains("legend", "이용 기간 선택").should("be.visible");
    checkoutButton().should("not.be.disabled");
  });
  it("이용 중이면 별도 화면을 표시하고 만료된 패스만 다시 구매할 수 있다", () => {
    const purchase = cy.stub().as("purchase");
    cy.intercept("GET", "**/api/subscription/my*", activeAccount);
    visit({ native: true, purchase });
    cy.get('[data-membership-state="active"]').should("be.visible");
    assertNoCheckout();
    cy.contains("a", "홈으로").should("have.attr", "href", "/");
    cy.viewport(320, 667);
    checkHorizontalBounds();
    capture("membership-active-short");
    cy.reload();
    cy.get('[data-membership-state="active"]').should("be.visible");
    assertNoCheckout();
    cy.get("@purchase").should("not.have.been.called");
    cy.intercept("GET", "**/api/subscription/my*", {
      ...activeAccount,
      endDate: "2000-01-01",
    });
    cy.reload();
    cy.get('button[name="membership-pass"][value="15"]').should("be.visible");
  });

  it("결제 직전 이용권이 활성화되면 스토어를 열지 않는다", () => {
    const purchase = cy.stub().as("purchase");
    visit({ native: true, purchase });
    checkoutButton().should("have.text", "15일 패스 2,900원 결제하기");
    cy.intercept("GET", "**/api/subscription/my*", activeAccount);
    checkoutButton().click();
    cy.get('[data-membership-state="active"]').should("be.visible");
    assertNoCheckout();
    cy.get("@purchase").should("not.have.been.called");
  });

  it("결제 완료 후 이용권 반영이 늦어도 새로고침 후 재결제를 막는다", () => {
    let activated = false;
    cy.intercept("GET", "**/api/subscription/my*", (req) => {
      req.reply(
        req.query.purchaseId
          ? { ...account, purchaseStatus: "CONFIRMED" }
          : activated
            ? activeAccount
            : account,
      );
    });
    const purchase = cy
      .stub()
      .callsFake(async (_key, _user, done) =>
        done({ status: { success: true }, purchaseId: 321 }),
      )
      .as("purchase");
    visit({ native: true, purchase });
    checkoutButton().click();
    cy.get('[data-membership-state="complete"]').should("be.visible");
    assertNoCheckout();
    capture("membership-activation-pending-393");
    cy.window().then((win) =>
      expect(
        win.localStorage.getItem("pillchat:pending-iap:v1:layout-user"),
      ).to.equal("321"),
    );
    cy.then(() => {
      activated = true;
    });
    cy.reload();
    cy.get('[data-membership-state="active"]').should("be.visible");
    cy.contains("결제가 정상적으로 완료됐어요").should("be.visible");
    assertNoCheckout();
    cy.window().then((win) =>
      expect(
        win.localStorage.getItem("pillchat:pending-iap:v1:layout-user"),
      ).to.equal(null),
    );
    cy.get("@purchase").should("have.been.calledOnce");
  });

  it("환불이 확인된 구매는 별도 안내 후 이용권 선택으로 돌아간다", () => {
    cy.intercept("GET", "**/api/subscription/my*", (req) =>
      req.reply(
        req.query.purchaseId
          ? { ...account, purchaseStatus: "REFUNDED" }
          : account,
      ),
    );
    const purchase = cy.stub().as("purchase");
    visit({ native: true, purchase, pending: "321" });
    cy.get('[data-membership-state="refunded"]').should("be.visible");
    assertNoCheckout();
    cy.contains("button", "이용권 선택으로").click();
    cy.get('button[name="membership-pass"][value="15"]').should("be.visible");
    cy.get("@purchase").should("not.have.been.called");
  });
});
