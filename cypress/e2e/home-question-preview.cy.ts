import {
  expectNoHorizontalOverflow,
  prepareStorage,
} from "../support/learning-layout";
import { mockScreenApis } from "../support/screen-audit";

const preview = () => cy.get('section[aria-label="오늘의 문제"]');
const entry = () => preview().find('button[aria-label^="오늘의"]');

function press(text: string | RegExp) {
  if (
    typeof text === "string" &&
    ["접기", "3문제 풀기", "이어서", "더 풀기"].includes(text)
  ) {
    entry().should("have.attr", "aria-label").and("include", text);
    entry().scrollIntoView().click();
    return;
  }
  preview().contains("button", text).scrollIntoView().click();
}

function capture(state: string, focused = false) {
  if (!Cypress.env("screenAudit")) return;

  cy.document().then((doc) => {
    const style = doc.createElement("style");
    style.textContent =
      "nextjs-portal { display: none } html { scrollbar-width: none }";
    doc.head.append(style);
  });
  if (focused) {
    preview().then((section) => {
      const element = section[0];
      element.ownerDocument.defaultView?.scrollBy(
        0,
        element.getBoundingClientRect().top - 86,
      );
    });
  } else {
    cy.scrollTo("top", { ensureScrollable: false });
  }
  cy.screenshot(`home-preview-${state}`, { capture: "viewport" });
}

describe("홈 미리보기 문제", () => {
  beforeEach(() => {
    mockScreenApis();
    cy.clock(Date.UTC(2026, 10, 20, 14, 55), ["Date"]);
    cy.setCookie("access_token", "layout-test-only");
    cy.visit("/", {
      onBeforeLoad(win) {
        prepareStorage(win);
        cy.stub(win.Math, "random").returns(0.99999);
      },
    });
  });

  it("홈 진입부터 문제가 보이고 새로고침해도 저장된 순서와 채점 결과를 유지한다", () => {
    cy.viewport(390, 844);
    preview().find('input[type="radio"]').should("have.length", 5);
    capture("home");
    cy.get('section[aria-label="출석 체크"]').then(($attendance) => {
      preview().then(($preview) => {
        expect($attendance[0].getBoundingClientRect().top).to.be.greaterThan(
          $preview[0].getBoundingClientRect().top,
        );
      });
      cy.contains("button", "기록 보기").then(($record) => {
        expect($record[0].getBoundingClientRect().top).to.be.greaterThan(
          $attendance[0].getBoundingClientRect().top,
        );
      });
    });
    preview().contains("직접 과목·단원 선택").should("not.exist");
    preview().contains("약물치료학 · 내분비").should("be.visible");
    preview().contains("1 / 3").should("be.visible");
    preview().find('input[type="radio"]').should("have.length", 5);
    preview().contains("button", "정답 확인").should("be.disabled");

    preview().find('input[value="B"]').check();
    preview().find('[role="status"]').should("not.exist");
    cy.window().then((win) => {
      const key = "pillchat:home-preview:v1:layout-user";
      const saved = win.localStorage.getItem(key);
      press("접기");
      preview().find('input[type="radio"]').should("not.exist");
      entry()
        .should("have.attr", "aria-expanded", "false")
        .and("be.focused")
        .and("have.css", "outline-width", "0px");
      capture("clear-entry");
      cy.then(() => expect(win.localStorage.getItem(key)).to.equal(saved));
    });
    press("3문제 풀기");
    preview().find('input[value="B"]').should("be.checked");
    capture("selected");
    press("정답 확인");
    preview().find('[role="status"]').should("contain.text", "오답이에요");
    preview().contains("내 답").should("be.visible");
    capture("graded", true);
    cy.window().then((win) => {
      const key = "pillchat:home-preview:v1:layout-user";
      const saved = win.localStorage.getItem(key);
      press("접기");
      preview().find('[role="status"]').should("not.exist");
      press("이어서");
      preview().find('[role="status"]').should("contain.text", "오답이에요");
      preview().contains("1 / 3").should("be.visible");
      cy.then(() => expect(win.localStorage.getItem(key)).to.equal(saved));
    });

    cy.reload();
    preview().find('input[type="radio"]').should("have.length", 5);
    preview()
      .contains("button", "접기")
      .should("have.attr", "aria-expanded", "true");
    preview().contains("2 / 3").should("be.visible");
    preview().find('input[value="A"]').check();
    cy.reload();
    preview().find('input[type="radio"]').should("have.length", 5);
    preview().contains("2 / 3").should("be.visible");
    preview().contains("button", "정답 확인").should("be.disabled");
    preview().find('input[value="D"]').check();
    press("정답 확인");
    preview().find('[role="status"]').should("contain.text", "정답이에요");
    press("다음 문제");
    preview().find('input[value="D"]').check();
    press("정답 확인");
    press("결과 보기");
    preview().contains("2/3 문제 정답").should("be.visible");
    preview().contains("미리보기 완료").should("not.exist");
    preview().contains("오늘의 미리보기").should("not.exist");
    press("더 풀기");
    cy.location("pathname", { timeout: 15000 }).should("eq", "/membership");
    cy.contains("header", "멤버십 관리").should("be.visible");
    cy.go("back");
    preview().contains("2/3 문제 정답").should("be.visible");
    cy.reload();
    preview().contains("2/3 문제 정답").should("be.visible");
    preview().contains("button", "직접 과목·단원 선택").should("not.exist");

    cy.clock().invoke("restore");
    cy.clock(Date.UTC(2026, 10, 20, 15, 0), ["Date"]);
    cy.reload();
    preview().contains("1 / 3").should("be.visible");
  });

  it("직접 접으면 화면 이동·새로고침·앱 복귀·날짜 변경 후에도 접힘을 유지한다", () => {
    cy.viewport(390, 844);
    const progressKey = "pillchat:home-preview:v1:layout-user";
    let saved: string | null;
    const expectCollapsed = (action = "이어서") => {
      entry().should("have.attr", "aria-expanded", "false");
      entry().should("have.attr", "aria-label").and("include", action);
      preview().find('input[type="radio"]').should("not.exist");
    };

    preview().find('input[value="A"]').check();
    press("정답 확인");
    press("다음 문제");
    cy.window().then((win) => {
      saved = win.localStorage.getItem(progressKey);
    });
    press("접기");
    expectCollapsed();
    capture("highlight-collapsed");

    cy.get('[data-bottom-navigation] a[href="/mypage"]').click();
    cy.location("pathname", { timeout: 15000 }).should("eq", "/mypage");
    cy.get('[data-bottom-navigation] a[href="/"]').click();
    expectCollapsed();
    cy.reload();
    expectCollapsed();

    cy.window().then((win) => {
      win.dispatchEvent(new win.Event("pillchat:background"));
      win.dispatchEvent(new win.Event("pillchat:resume"));
      win.dispatchEvent(new win.Event("pagehide"));
      win.dispatchEvent(new win.Event("pageshow"));
      win.dispatchEvent(new win.StorageEvent("storage", { key: progressKey }));
    });
    expectCollapsed();
    cy.document().then((doc) => {
      Object.defineProperty(doc, "visibilityState", {
        configurable: true,
        value: "hidden",
      });
      doc.dispatchEvent(new doc.defaultView!.Event("visibilitychange"));
      Reflect.deleteProperty(doc, "visibilityState");
      doc.dispatchEvent(new doc.defaultView!.Event("visibilitychange"));
    });
    expectCollapsed();
    cy.window().then((win) => {
      expect(win.localStorage.getItem(progressKey)).to.equal(saved);
    });

    press("이어서");
    preview().contains("2 / 3").should("be.visible");
    preview().find('input[type="radio"]').should("have.length", 5);
    press("접기");
    cy.clock().invoke("restore");
    cy.clock(Date.UTC(2026, 10, 20, 15, 0), ["Date"]);
    cy.reload();
    expectCollapsed("3문제 풀기");
    preview().contains("전문검수 3문제 · 무료").should("be.visible");
    preview().contains("h2", "오늘의 문제").should("be.visible");

    press("3문제 풀기");
    cy.reload();
    preview()
      .contains("button", "접기")
      .should("have.attr", "aria-expanded", "true");
    preview().find('input[type="radio"]').should("have.length", 5);
  });

  it("펼친 상태에서는 앱 재진입·화면 복귀 시 제출하지 않은 선택만 초기화한다", () => {
    cy.viewport(390, 844);
    const key = "pillchat:home-preview:v1:layout-user";
    let saved: string | null;
    preview().find('input[value="A"]').check();
    press("정답 확인");
    press("다음 문제");
    cy.window().then((win) => {
      saved = win.localStorage.getItem(key);
      expect(JSON.parse(saved!).submitted).to.have.length(1);
    });

    preview().find('input[value="B"]').check();
    cy.window().then((win) => {
      win.dispatchEvent(new win.Event("pillchat:background"));
      win.dispatchEvent(new win.Event("pillchat:resume"));
    });
    preview().find('input[type="radio"]').should("have.length", 5);
    preview().contains("2 / 3").should("be.visible");
    preview().find('input[type="radio"]:checked').should("not.exist");

    cy.document().then((doc) => {
      Object.defineProperty(doc, "visibilityState", {
        configurable: true,
        value: "hidden",
      });
      doc.dispatchEvent(new doc.defaultView!.Event("visibilitychange"));
    });
    preview().find('input[type="radio"]').should("have.length", 5);
    cy.document().then((doc) => {
      Reflect.deleteProperty(doc, "visibilityState");
      doc.dispatchEvent(new doc.defaultView!.Event("visibilitychange"));
    });
    preview().find('input[type="radio"]').should("have.length", 5);

    cy.window().then((win) => {
      win.dispatchEvent(new win.Event("pagehide"));
      win.dispatchEvent(new win.Event("pageshow"));
    });
    preview().find('input[type="radio"]').should("have.length", 5);
    cy.get('[data-bottom-navigation] a[href="/mypage"]').click();
    cy.location("pathname", { timeout: 15000 }).should("eq", "/mypage");
    cy.get('[data-bottom-navigation] a[href="/"]').click();
    preview().find('input[type="radio"]').should("have.length", 5);
    preview().contains("2 / 3").should("be.visible");
    cy.window().then((win) => {
      expect(win.localStorage.getItem(key)).to.equal(saved);
    });
  });

  it("마이페이지에서 이용권과 결제 금액을 확인한다", () => {
    cy.viewport(390, 844);
    cy.visit("/mypage", { onBeforeLoad: prepareStorage });
    cy.contains("button", "멤버십 관리").click();
    cy.location("pathname", { timeout: 15000 }).should("eq", "/membership");

    cy.contains("button", "구매하기").should("be.disabled");
    cy.contains("label", "필챗 패스 15일 이용권").should("be.visible");
    cy.contains("label", "필챗 패스 30일 이용권").should("be.visible");
    cy.contains("label", "15일 · ₩2,900").click();
    cy.get("footer output").should("have.text", "₩2,900");
    cy.contains("label", "30일 · ₩3,900").click();
    cy.get("footer output").should("have.text", "₩3,900");
    cy.contains("button", "구매하기").click();
    cy.contains("이용권은 필챗 앱에서 구매할 수 있어요.").should("be.visible");
    expectNoHorizontalOverflow();
  });

  it("네이티브 결제에 상품 키를 전달하고 해당 거래의 서버 확인을 기다린다", () => {
    cy.viewport(390, 844);
    let confirmed = false;
    cy.intercept("GET", "**/api/subscription/my*", (request) => {
      request.reply({
        planName: confirmed ? "필챗 패스 15일 이용권" : "Free",
        passDays: confirmed ? 15 : null,
        endDate: confirmed ? "2026-12-05T23:55:00" : null,
        purchaseUserId: "123",
        purchaseEnvironment: "production",
        storeProducts: { 15: "NP-TEST-15", 30: "NP-TEST-30" },
        purchaseStatus:
          confirmed && request.query.purchaseId === "321"
            ? "CONFIRMED"
            : "PENDING",
      });
    }).as("membership");
    const purchase = cy
      .stub()
      .callsFake(
        (
          productKey: string,
          _userId: string,
          callback: (result: NachocodePurchaseResult) => void,
        ) => {
          callback(
            productKey === "NP-TEST-30"
              ? {
                  status: { success: false, error: { code: "ERR-NNA-ILA-22" } },
                }
              : { purchaseId: 321, status: { success: true } },
          );
          return Promise.resolve();
        },
      );
    cy.visit("/membership", {
      onBeforeLoad(win) {
        const payload = win.btoa(
          JSON.stringify({ sub: "123", exp: 2_000_000_000 }),
        );
        win.localStorage.setItem("access_token", `e30.${payload}.test`);
        win.Nachocode = {
          env: { isApp: () => true },
          initAsync: async () => {},
          iap: { purchase },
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
      },
    });
    cy.wait("@membership");
    cy.contains("label", "필챗 패스 30일 이용권").click();
    cy.contains("button", "구매하기").click();
    cy.contains("결제가 취소됐어요.").should("be.visible");
    cy.wrap(purchase).should("have.been.calledWith", "NP-TEST-30", "123");

    cy.contains("label", "필챗 패스 15일 이용권").click();
    cy.contains("button", "구매하기").click();
    cy.wrap(purchase).should("have.been.calledWith", "NP-TEST-15", "123");
    cy.contains("구매를 확인 중이에요.").should("be.visible");
    cy.contains("button", "구매하기").should("be.disabled");
    cy.then(() => {
      confirmed = true;
    });
    cy.contains("button", "구매 상태 다시 확인").click();
    cy.contains("구매가 완료됐어요.").should("be.visible");
    cy.contains("필챗 패스 15일 이용권 이용 중").should("be.visible");
  });

  for (const passDays of [15, 30, null]) {
    it(`개선된 홈의 더 풀기가 ${passDays ?? "무료"} 이용권 상태에 맞게 이동한다`, () => {
      cy.viewport(390, 844);
      cy.intercept("GET", "**/api/subscription/my*", {
        planName: passDays ? `필챗 패스 ${passDays}일 이용권` : "Free",
        passDays,
      }).as("previewMembership");

      for (let index = 0; index < 3; index++) {
        preview().find('input[value="A"]').check();
        press("정답 확인");
        press(index < 2 ? "다음 문제" : "결과 보기");
      }
      press("더 풀기");
      cy.wait("@previewMembership");
      cy.location("pathname", { timeout: 15000 }).should(
        "eq",
        passDays ? "/questionbank/handcrafted" : "/membership",
      );
    });
  }

  it("320px 홈에서 출석·랜덤 문제·학습 정보를 모두 표시한다", () => {
    cy.viewport(320, 568);
    cy.contains("매일 출석").should("be.visible");
    expectNoHorizontalOverflow();
    capture("320-home");
    preview().contains("1 / 3").should("be.visible");
    expectNoHorizontalOverflow();
    preview().find('input[value="A"]').check();
    press("정답 확인");
    press("다음 문제");
    preview().contains("2 / 3").should("be.visible");
    expectNoHorizontalOverflow();
  });

  it("상황 설명은 본문으로 표시하고 마지막 질문만 강조한다", () => {
    cy.viewport(390, 844);

    preview()
      .contains(
        "h3",
        "이 정보를 바탕으로 할 때 처방된 인슐린으로 적절한 것은 무엇인가?",
      )
      .should("have.css", "font-weight", "600")
      .and("have.css", "font-size", "16px")
      .then(($prompt) => {
        const contextId = $prompt.attr("aria-describedby");
        expect(contextId).to.be.a("string");
        preview()
          .find(`[id="${contextId}"]`)
          .should("contain.text", "48세 남자가 약국에 방문하여")
          .and("have.css", "font-weight", "400")
          .and("have.css", "line-height", "26px");
      });

    preview().find('input[value="B"]').check();
    expectNoHorizontalOverflow();
    capture("conclusion-only");
    capture("conclusion-only-detail", true);
    press("정답 확인");
    preview().find('[role="status"]').should("contain.text", "오답이에요");
  });
});
