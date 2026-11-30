import {
  prepareStorage,
  expectNoHorizontalOverflow,
} from "../support/learning-layout";
import { mockScreenApis } from "../support/screen-audit";
describe("배포 전 정책 검토", () => {
  it("mobile review contains full policies and optional consent does not block signup", () => {
    cy.viewport(390, 844);
    cy.visit("/legal/review");
    cy.contains("h1", "약관·공지 반영 검토").should("be.visible");
    cy.contains("button", "동의하고 가입하기 (미리보기)").should("be.disabled");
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
    cy.contains("button", "동의하고 가입하기 (미리보기)").should("be.enabled");
    cy.contains("button", "내용 보기").first().click();
    cy.get('[role="dialog"]')
      .should("contain.text", "제1조")
      .and("contain.text", "제13조");
    cy.get('[role="dialog"]')
      .contains("button", "확인")
      .scrollIntoView()
      .click();
    cy.get('[role="dialog"]').should("not.exist");
    cy.get('section[aria-label="회원가입 동의"] button').eq(1).click();
    cy.get('[role="dialog"]')
      .should("contain.text", "제10조")
      .find('a[href="/legal/privacy-annex"]')
      .should("not.exist");
    cy.get('[role="dialog"]')
      .contains("button", "확인")
      .scrollIntoView()
      .click();
    cy.get('[role="dialog"]').should("not.exist");
    cy.get("#review-privacy")
      .should("contain.text", "제10조")
      .find('a[href="/legal/privacy-annex"]')
      .should("exist");
    expectNoHorizontalOverflow();
    cy.scrollTo("top");
    cy.screenshot("policy-review-mobile", { capture: "viewport" });
  });
  it("learning acknowledgement is saved for the account and is not requested again", () => {
    mockScreenApis();
    let acknowledged = false;
    const prefs = () => ({
      userId: "layout-user",
      learningAcknowledged: acknowledged,
      uploadHideNotice: false,
      marketingPersonalInfo: false,
      marketingPush: false,
      marketingEmail: false,
    });
    cy.intercept("GET", "**/api/policy-preferences", (req) =>
      req.reply(prefs()),
    );
    cy.intercept("POST", "**/api/policy-preferences", (req) => {
      expect(req.body).to.deep.equal({
        action: "LEARNING_ACK",
        confirmed: true,
      });
      acknowledged = true;
      req.reply(prefs());
    }).as("ack");
    cy.setCookie("access_token", "layout-test-only");
    cy.visit("/questionbank/handcrafted", { onBeforeLoad: prepareStorage });
    cy.get('[role="dialog"]').should("contain.text", "필챗 콘텐츠 이용 안내");
    cy.contains("button", "학습 시작하기").should("be.disabled");
    cy.get('[role="dialog"] input[type="checkbox"]').check();
    cy.contains("button", "학습 시작하기").click();
    cy.wait("@ack");
    cy.get('[role="dialog"]').should("not.exist");
    cy.reload();
    cy.get('[role="dialog"]').should("not.exist");
    cy.contains("AI로 작성하거나 직접 제작한 초안").should("exist");
  });

  it("a failed lookup still allows explicit confirmation and retries saving without pretending success", () => {
    cy.viewport(393, 838);
    mockScreenApis();
    cy.intercept("GET", "**/api/policy-preferences", {
      statusCode: 503,
      body: { message: "확인 기록을 불러오지 못했어요." },
    });
    let saves = 0;
    cy.intercept("POST", "**/api/policy-preferences", (req) => {
      expect(req.body).to.deep.equal({
        action: "LEARNING_ACK",
        confirmed: true,
      });
      saves++;
      req.reply(
        saves === 1
          ? {
              statusCode: 503,
              body: {
                message: "확인 기록을 저장하지 못했어요. 다시 시도해주세요.",
              },
            }
          : {
              userId: "layout-user",
              learningAcknowledged: true,
              uploadHideNotice: false,
              marketingPersonalInfo: false,
              marketingPush: false,
              marketingEmail: false,
            },
      );
    }).as("saveAfterLookupFailure");
    cy.setCookie("access_token", "layout-test-only");
    cy.visit("/questionbank/handcrafted", { onBeforeLoad: prepareStorage });
    cy.get('[role="dialog"]').should(
      "contain.text",
      "이전 확인 기록을 불러오지 못했어요.",
    );
    cy.contains("button", "학습 시작하기").should("be.disabled");
    cy.get('[role="dialog"] input[type="checkbox"]').check();
    cy.contains("button", "학습 시작하기").should("be.enabled").click();
    cy.wait("@saveAfterLookupFailure");
    cy.get('[role="dialog"]').should(
      "contain.text",
      "확인 기록을 저장하지 못했어요. 다시 시도해주세요.",
    );
    cy.contains("button", "학습 시작하기").should("be.enabled").click();
    cy.wait("@saveAfterLookupFailure");
    cy.get('[role="dialog"]').should("not.exist");
  });

  it("home can cancel the learning notice without recording consent or exposing questions", () => {
    cy.viewport(393, 838);
    mockScreenApis();
    cy.intercept("GET", "**/api/policy-preferences", {
      statusCode: 503,
      body: { message: "확인 기록을 불러오지 못했어요." },
    });
    const saves: unknown[] = [];
    cy.intercept("POST", "**/api/policy-preferences", (req) => {
      saves.push(req.body);
      req.reply({ statusCode: 503 });
    });
    cy.setCookie("access_token", "layout-test-only");
    cy.visit("/", { onBeforeLoad: prepareStorage });
    const preview = () => cy.get('section[aria-label="오늘의 문제"]');
    preview().contains("button", "3문제 풀기").click();
    preview().contains("button", "문제 풀기 시작").click();
    preview().contains("button", "학습 안내 확인").click();
    cy.get('[role="dialog"]')
      .contains("button", "홈으로")
      .scrollIntoView()
      .click();
    cy.get('[role="dialog"]').should("not.exist");
    cy.location("pathname").should("eq", "/");
    preview().find('input[type="radio"]').should("not.exist");
    preview()
      .contains("button", "3문제 풀기")
      .should("have.attr", "aria-expanded", "false")
      .and("be.focused")
      .click();
    preview().contains("button", "학습 안내 확인").click();
    cy.get('[role="dialog"] input[type="checkbox"]').should("not.be.checked");
    cy.get('[role="dialog"]').type("{esc}");
    cy.get('[role="dialog"]').should("not.exist");
    cy.then(() => expect(saves).to.have.length(0));
  });

  for (const entry of ["오늘의 문제", "이어서 풀기", "전문검수문제"] as const) {
    it(`${entry}: missing confirmation API keeps the screen open with a readable error`, () => {
      cy.viewport(393, 838);
      mockScreenApis();
      cy.intercept("GET", "**/api/policy-preferences", {
        statusCode: 404,
        body: { error: "Not Found", status: 404 },
      });
      let available = false;
      cy.intercept("POST", "**/api/policy-preferences", (req) => {
        expect(req.body).to.deep.equal({
          action: "LEARNING_ACK",
          confirmed: true,
        });
        req.reply(
          available
            ? {
                userId: "layout-user",
                learningAcknowledged: true,
                uploadHideNotice: false,
                marketingPersonalInfo: false,
                marketingPush: false,
                marketingEmail: false,
              }
            : { statusCode: 404, body: { error: "Not Found", status: 404 } },
        );
      }).as("missingPolicySave");
      cy.setCookie("access_token", "layout-test-only");
      cy.visit("/", { onBeforeLoad: prepareStorage });
      if (entry === "오늘의 문제") {
        const preview = () => cy.get('section[aria-label="오늘의 문제"]');
        preview().contains("button", "3문제 풀기").click();
        preview().contains("button", "문제 풀기 시작").click();
        preview().contains("button", "학습 안내 확인").click();
      } else if (entry === "이어서 풀기") {
        cy.get('section[aria-labelledby="continue-learning-title"]')
          .contains("button", "이어서")
          .click();
        cy.location("pathname").should("eq", "/learning/cbt");
        cy.location("search").should("include", "attempt=layout-attempt");
      } else {
        cy.get('section[aria-label="학습 바로가기"]')
          .contains("button", "전문검수문제")
          .click();
        cy.location("pathname").should("eq", "/questionbank/handcrafted");
      }
      cy.get('[role="dialog"]').should(
        "contain.text",
        "지금은 이용 안내 확인 기능을 사용할 수 없어요.",
      );
      cy.get('[role="dialog"] input[type="checkbox"]').check();
      cy.contains("button", "학습 시작하기").click();
      cy.wait("@missingPolicySave");
      cy.get('[role="dialog"]')
        .should("contain.text", "지금은 확인 내용을 저장할 수 없어요.")
        .and("not.contain.text", "Not Found")
        .and("not.contain.text", "404");
      if (entry === "오늘의 문제") {
        cy.get('section[aria-label="오늘의 문제"] input[type="radio"]').should(
          "not.exist",
        );
        cy.get('[role="dialog"]').screenshot("learning-notice-unavailable");
        cy.then(() => {
          available = true;
        });
        cy.contains("button", "학습 시작하기").click();
        cy.wait("@missingPolicySave");
        cy.get('[role="dialog"]').should("not.exist");
        cy.get('section[aria-label="오늘의 문제"] input[type="radio"]').should(
          "exist",
        );
      }
    });
  }

  it("reading privacy during email signup keeps the verified final step and input", () => {
    cy.viewport(393, 838);
    cy.intercept("POST", "**/api/auth/send-verify", { success: true });
    cy.intercept("POST", "**/api/auth/check-verify", {
      verificationToken: "audit-only",
    });
    cy.intercept("https://developers.kakao.com/**", { body: "" });
    cy.visit("/signup", {
      onBeforeLoad(win) {
        win.sessionStorage.setItem(
          "signup_draft",
          JSON.stringify({
            realName: "테스트",
            nickname: "테스트닉",
            grade: "6학년",
            university: "",
            signupSource: "기타",
            agreeToTerms: false,
            agreeToPrivacy: false,
          }),
        );
      },
    });
    cy.contains("button", "이메일로 가입하기").click();
    cy.get('input[type="email"]').type("audit@example.com");
    cy.contains("button", "인증번호 받기").click();
    cy.get('input[placeholder="인증번호를 적어주세요"]').type("123456");
    cy.contains("button", /^인증하기$/).click();
    cy.get('input[type="password"]').first().type("AuditPassword1!");
    cy.get('input[type="password"]').last().type("AuditPassword1!");
    cy.get('section[aria-label="회원가입 동의"]')
      .contains("label", "회원가입 및 회원 서비스")
      .parent()
      .contains("button", "내용 보기")
      .click();
    cy.get('[role="dialog"]')
      .should("contain.text", "제10조")
      .find('a[href="/legal/privacy-annex"]')
      .should("not.exist");
    cy.get('[role="dialog"]')
      .contains("button", "확인")
      .scrollIntoView()
      .click();
    cy.location("pathname").should("eq", "/signup");
    cy.contains("비밀번호를 입력해주세요.").should("exist");
    cy.get('input[type="password"]').each(($input) =>
      cy.wrap($input).should("have.value", "AuditPassword1!"),
    );
    cy.visit("/legal/privacy?version=2026-12-06");
    cy.get('a[href="/legal/privacy-annex"]').should("not.exist");
  });
});
