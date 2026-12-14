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
    ["접기", "3문제 풀기", "이어서"].includes(text)
  ) {
    entry().should("have.attr", "aria-label").and("include", text);
    entry().scrollIntoView().click();
    return;
  }
  preview().contains("button", text).scrollIntoView().click();
}

const resultDialog = () =>
  cy.get('[role="dialog"]:contains("오늘의 문제 결과")');

function confirmResult(correct?: number, total = 3) {
  resultDialog().should("be.visible");
  resultDialog()
    .find('[role="progressbar"]')
    .should("have.attr", "aria-valuemax", String(total));
  if (correct !== undefined)
    resultDialog()
      .find('[role="progressbar"]')
      .should("have.attr", "aria-valuenow", String(correct));
  resultDialog()
    .contains("button", /^확인$/)
    .click();
  resultDialog().should("not.exist");
}

function chooseSubject(name: string) {
  preview().find('button[aria-haspopup="dialog"]').click();
  cy.get('[role="dialog"]').find('input[type="search"]').type(name);
  cy.get('[role="dialog"] [role="group"][aria-label="과목 선택"]')
    .contains("button", name)
    .click();
  cy.get('[role="dialog"]').should("not.exist");
}

function chooseUnit(name: string) {
  preview().find('button[aria-haspopup="dialog"]').should("be.visible");
  preview().then(($section) => {
    if ($section.find('button[aria-label^="단원 변경"]').length) {
      preview().find('button[aria-label^="단원 변경"]').click();
    }
  });
  preview()
    .find('[role="group"][aria-label="단원 선택"]')
    .contains("button", name)
    .click();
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

  function startPreview() {
    press("3문제 풀기");
    chooseUnit("전체 단원");
    press("문제 풀기 시작");
  }

  it("기존 문항이 교체되면 제출 수를 보존하고 새 문항을 받는다", () => {
    cy.viewport(390, 844);
    const state = {
      studyDate: "2026-11-20",
      accountLimit: true,
      answers: [{ questionId: "gi-041", choiceId: "A" }],
    };
    cy.intercept(
      "GET",
      "**/api/learning/handcrafted/daily-preview/state",
      state,
    );
    cy.intercept("POST", "**/api/learning/handcrafted/daily-preview/answers", {
      statusCode: 422,
      body: { code: "INVALID_DAILY_PREVIEW_ANSWER" },
    });
    let generation = 0;
    cy.intercept("GET", "**/api/learning/handcrafted/daily-preview", (req) => {
      generation++;
      req.reply(
        [1, 2, 3].map((index) => ({
          id: "bank:" + (generation * 10 + index),
          subject: "약물치료학",
          chapter: "내분비",
          stem: generation + "차 공개 문항 " + index,
          choices: [
            { id: "A", text: "보기 A" },
            { id: "B", text: "보기 B" },
          ],
          correctChoiceId: "A",
          explanation: "해설",
        })),
      );
    });
    cy.reload();
    press("2문제 풀기");
    chooseUnit("내분비");
    press("문제 풀기 시작");
    preview().contains("1차 공개 문항").should("be.visible");
    preview().find('input[value="A"]').check();
    press("정답 확인");
    preview().contains("출제 문항이 변경됐어요").should("be.visible");
    press("문제 풀기 시작");
    preview().contains("2차 공개 문항").should("be.visible");
    preview().contains("1 / 2").should("be.visible");
  });

  it("자정을 넘겨 앱으로 돌아오면 같은 단원의 새 문항을 받는다", () => {
    cy.viewport(390, 844);
    let day = 1;
    cy.intercept("GET", "**/api/learning/handcrafted/daily-preview", (req) => {
      req.reply([
        {
          id: "bank:" + day,
          subject: "약물치료학",
          chapter: "순환 단원",
          stem: day + "일차 문항",
          choices: [
            { id: "A", text: "보기 A" },
            { id: "B", text: "보기 B" },
          ],
          correctChoiceId: "A",
          explanation: "해설",
        },
      ]);
    }).as("dailyPool");
    press("3문제 풀기");
    cy.wait("@dailyPool");
    chooseUnit("순환 단원");
    press("문제 풀기 시작");
    preview().contains("1일차 문항").should("be.visible");
    cy.then(() => {
      day = 2;
    });
    cy.clock().invoke("setSystemTime", Date.UTC(2026, 10, 20, 15, 0));
    cy.window().then((win) =>
      win.dispatchEvent(new win.Event("pillchat:resume")),
    );
    press("3문제 풀기");
    cy.wait("@dailyPool");
    press("문제 풀기 시작");
    preview().contains("2일차 문항").should("be.visible");
    preview().contains("1일차 문항").should("not.exist");
  });

  it("서버에 저장된 무료 풀이 한도를 다른 기기에서도 적용한다", () => {
    const studyDate = "2026-11-20";
    const answers = [
      { questionId: "gi-041", choiceId: "A" },
      { questionId: "gi-006", choiceId: "A" },
    ];
    cy.intercept(
      "GET",
      "**/api/learning/handcrafted/daily-preview/state",
      (req) => {
        req.reply({ studyDate, accountLimit: true, answers });
      },
    );
    cy.intercept(
      "POST",
      "**/api/learning/handcrafted/daily-preview/answers",
      (req) => {
        expect(req.body.studyDate).to.equal(studyDate);
        expect(answers.map((answer) => answer.questionId)).not.to.include(
          req.body.questionId,
        );
        answers.push({
          questionId: req.body.questionId,
          choiceId: req.body.choiceId,
        });
        req.reply({ studyDate, accountLimit: true, answers });
      },
    ).as("saveDailyAnswer");
    cy.viewport(390, 844);
    cy.reload();
    press("1문제 풀기");
    chooseUnit("내분비");
    press("문제 풀기 시작");
    preview().find('input[value="A"]').check();
    press("정답 확인");
    cy.wait("@saveDailyAnswer");
    press("결과 보기");
    confirmResult(undefined, 1);
    cy.window().then((win) => {
      win.localStorage.removeItem("pillchat:home-preview:v1:layout-user");
    });
    cy.reload();
    preview().contains("오늘의 문제를 전부 풀었습니다!").should("be.visible");
  });

  it("첫 풀이 전에 과목과 단원을 선택하고 새로고침해도 선택한 단원을 유지한다", () => {
    cy.viewport(390, 844);
    preview().find('input[type="radio"]').should("not.exist");
    entry().should("have.attr", "aria-expanded", "false");
    press("3문제 풀기");
    preview().contains("h3", "학습 범위 선택").should("be.focused");
    preview()
      .find('button[aria-haspopup="dialog"]')
      .should("contain.text", "약물치료학");
    preview().find('input[type="checkbox"]').should("not.exist");
    preview().find('button[aria-label^="단원 변경"]').should("not.exist");
    preview().contains("button", "문제 풀기 시작").should("be.disabled");
    capture("scope-options", true);
    chooseUnit("위장관");
    preview()
      .find('button[aria-label^="단원 변경"]')
      .should("be.focused")
      .and("contain.text", "위장관")
      .and("have.css", "outline-width", "0px");
    preview()
      .find('[role="group"][aria-label="단원 선택"]')
      .should("not.be.visible");
    capture("scope-selected", true);
    press("문제 풀기 시작");
    preview().contains("약물치료학 · 위장관").should("be.visible");
    cy.reload();
    preview().contains("약물치료학 · 위장관").should("be.visible");
  });

  it("과목 선택은 검색 가능한 앱 시트로 열리고 닫으면 기존 단원을 유지한다", () => {
    cy.viewport(320, 568);
    press("3문제 풀기");
    chooseUnit("위장관");
    preview().find('button[aria-haspopup="dialog"]').click();
    cy.get('[role="dialog"]')
      .should("be.visible")
      .within(() => {
        cy.contains("과목을 골라주세요").should("be.focused");
        cy.get('button[aria-pressed="true"]').should(
          "contain.text",
          "약물치료학",
        );
        cy.get('input[type="search"]').type("없는 과목");
        cy.contains("선택 가능한 검색 결과가 없어요.").should("be.visible");
        cy.get('button[aria-label="검색어 지우기"]').click();
        cy.contains("button", "약물치료학").should("be.visible");
      });
    expectNoHorizontalOverflow();
    capture("subject-picker");
    cy.get('[role="dialog"]').type("{esc}");
    cy.get('[role="dialog"]').should("not.exist");
    preview().find('button[aria-haspopup="dialog"]').should("be.focused");
    preview()
      .find('button[aria-label^="단원 변경"]')
      .should("contain.text", "위장관");
  });

  it("다른 과목을 선택하고 변경해도 풀이 기록과 하루 3문제 한도가 유지된다", () => {
    cy.intercept("GET", "**/api/learning/handcrafted/daily-preview", [
      ...Array.from({ length: 3 }, (_, index) => ({
        id: `bank:${index + 100}`,
        subject: "예방약학",
        chapter: "역학과 선별검사",
        stem: `예방약학 미리보기 ${index + 1}`,
        choices: [
          { id: "A", text: "첫 번째 보기" },
          { id: "B", text: "두 번째 보기" },
        ],
        correctChoiceId: "A",
        explanation: "미리보기 해설",
      })),
    ]).as("previewCatalog");
    cy.viewport(390, 844);
    cy.reload();
    press("3문제 풀기");
    cy.wait("@previewCatalog");
    chooseSubject("예방약학");
    chooseUnit("역학과 선별검사");
    press("문제 풀기 시작");
    preview().contains("예방약학 · 역학과 선별검사").should("be.visible");
    preview().find('input[value="A"]').check();
    press("정답 확인");
    cy.reload();
    preview().contains("예방약학 · 역학과 선별검사").should("be.visible");
    preview().contains("2 / 3").should("be.visible");
    press("과목 변경");
    cy.wait("@previewCatalog");
    chooseSubject("약물치료학");
    press("선택 접기");
    preview().contains("예방약학 · 역학과 선별검사").should("be.visible");
    press("과목 변경");
    chooseSubject("약물치료학");
    chooseUnit("내분비");
    press("문제 풀기 시작");
    preview().contains("약물치료학 · 내분비").should("be.visible");
    preview().contains("2 / 3").should("be.visible");
    for (const next of ["다음 문제", "결과 보기"]) {
      preview().find('input[value="A"]').check();
      press("정답 확인");
      press(next);
    }
    confirmResult();
    preview().contains("오늘의 문제를 전부 풀었습니다!").should("be.visible");
    preview().contains("button", "과목 변경").should("not.exist");
    cy.window().then((win) => {
      const saved = JSON.parse(
        win.localStorage.getItem("pillchat:home-preview:v1:layout-user")!,
      );
      expect(saved.submitted).to.have.length(3);
      expect(saved.submitted[0]).to.match(/^bank:/);
      expect(saved.subject).to.equal("약물치료학");
    });
  });

  it("서버에서 받은 과목별 단원만 표시하고 선택한 단원에서 문제를 낸다", () => {
    let releaseCatalog: () => void = () => {};
    const catalogReady = new Cypress.Promise<void>((resolve) => {
      releaseCatalog = () => resolve();
    });
    const catalog = [
      ["약물치료학", "심혈관질환"],
      ["의약품분석학", "중화적정법"],
      ["의약품분석학", "분광광도법"],
    ].map(([subject, chapter], index) => ({
      id: `bank:${index + 200}`,
      subject,
      chapter,
      stem: `${chapter} 미리보기 문제`,
      choices: [
        { id: "A", text: "첫 번째 보기" },
        { id: "B", text: "두 번째 보기" },
      ],
      correctChoiceId: "A",
      explanation: "미리보기 해설",
    }));
    cy.intercept(
      "GET",
      "**/api/learning/handcrafted/daily-preview",
      (request) => catalogReady.then(() => request.reply(catalog)),
    ).as("previewCatalog");
    cy.viewport(390, 844);
    press("3문제 풀기");
    preview()
      .contains('[role="status"]', "학습 범위를 불러오는 중이에요.")
      .should("be.visible");
    preview().find('button[aria-haspopup="dialog"]').should("not.exist");
    preview().contains("button", "내분비").should("not.exist");
    preview().contains("button", "위장관").should("not.exist");
    preview().contains("button", "문제 풀기 시작").should("not.exist");
    cy.then(() => releaseCatalog());
    cy.wait("@previewCatalog");
    preview().contains("button", "심혈관질환").should("be.visible");
    chooseSubject("의약품분석학");
    preview()
      .find('[role="group"][aria-label="단원 선택"] button')
      .should("have.length", 3);
    preview().contains("button", "내분비").should("not.exist");
    preview().contains("button", "위장관").should("not.exist");
    preview().contains("button", "심혈관질환").should("not.exist");
    chooseUnit("분광광도법");
    preview()
      .find('button[aria-label^="단원 변경"]')
      .should("contain.text", "분광광도법");
    chooseUnit("중화적정법");
    preview()
      .find('button[aria-label^="단원 변경"]')
      .should("contain.text", "중화적정법");
    chooseUnit("분광광도법");
    press("문제 풀기 시작");
    preview().contains("의약품분석학 · 분광광도법").should("be.visible");
    preview().contains("분광광도법 미리보기 문제").should("be.visible");
    preview().find('input[value="A"]').check();
    press("정답 확인");
    press("결과 보기");
    confirmResult(1, 1);
    entry().should("be.enabled").and("contain.text", "2문제 풀기");
    preview().contains("오늘의 문제를 전부 풀었습니다!").should("not.exist");
  });

  it("단원 선택 후 새로고침해도 저장된 순서와 채점 결과를 유지한다", () => {
    cy.viewport(390, 844);
    startPreview();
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
    // The last explanation stays mounted until the result is acknowledged.
    preview().find('input[type="radio"]').should("have.length", 5);
    resultDialog()
      .find('[role="progressbar"]')
      .should("have.attr", "aria-valuetext", "3문제 중 2문제 정답");
    confirmResult(2);
    preview().contains("2/3 문제 정답").should("be.visible");
    preview().contains("미리보기 완료").should("not.exist");
    preview().contains("오늘의 미리보기").should("not.exist");
    preview()
      .contains("h2", "오늘의 문제를 전부 풀었습니다!")
      .should("be.focused");
    entry().should("be.enabled").and("have.text", "더 풀기");
    cy.get('[data-bottom-navigation] a[href="/mypage"]').click();
    cy.location("pathname", { timeout: 15000 }).should("eq", "/mypage");
    cy.go("back");
    preview().contains("2/3 문제 정답").should("be.visible");
    cy.reload();
    preview().contains("2/3 문제 정답").should("be.visible");
    preview().contains("button", "직접 과목·단원 선택").should("not.exist");

    cy.clock().invoke("setSystemTime", Date.UTC(2026, 10, 20, 15, 0));
    cy.window().then((win) =>
      win.dispatchEvent(new win.Event("pillchat:resume")),
    );
    preview().find('input[type="radio"]').should("not.exist");
    startPreview();
    preview().contains("1 / 3").should("be.visible");
  });

  it("직접 접으면 화면 이동·새로고침·앱 복귀·날짜 변경 후에도 접힘을 유지한다", () => {
    cy.viewport(390, 844);
    startPreview();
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
    cy.go("back");
    cy.location("pathname").should("eq", "/");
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
    cy.clock().invoke("setSystemTime", Date.UTC(2026, 10, 20, 15, 0));
    cy.window().then((win) =>
      win.dispatchEvent(new win.Event("pillchat:resume")),
    );
    expectCollapsed("3문제 풀기");
    preview().contains("전문검수 3문제 · 무료").should("be.visible");
    preview().contains("h2", "오늘의 문제").should("be.visible");

    startPreview();
    preview().find('input[type="radio"]').should("have.length", 5);
    cy.window().should((win) => {
      const progress = JSON.parse(win.localStorage.getItem(progressKey)!);
      expect(progress.studyDate).to.equal("2026-11-21");
      expect(progress.attempt.scopeConfirmed).to.equal(true);
    });
    preview()
      .contains("button", "접기")
      .should("have.attr", "aria-expanded", "true");
    preview().find('input[type="radio"]').should("have.length", 5);
  });

  it("펼친 상태에서는 앱 재진입·화면 복귀 시 제출하지 않은 선택만 초기화한다", () => {
    cy.viewport(390, 844);
    startPreview();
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
    cy.go("back");
    cy.location("pathname").should("eq", "/");
    preview().find('input[type="radio"]').should("have.length", 5);
    preview().contains("2 / 3").should("be.visible");
    cy.window().then((win) => {
      expect(win.localStorage.getItem(key)).to.equal(saved);
    });
  });

  it("오늘의 문제 완료 기록을 유지하고 활성 이용권이 있으면 더 풀기로 전문검수문제에 이동한다", () => {
    cy.viewport(390, 844);
    const subscription = cy.stub().as("subscription");
    cy.intercept("GET", "**/api/subscription/my*", (req) => {
      subscription();
      req.reply({
        planName: "필챗 패스",
        passDays: 15,
        endDate: "2099-12-31T14:59:59Z",
      });
    });
    startPreview();
    for (let index = 0; index < 3; index++) {
      preview().find('input[value="A"]').check();
      press("정답 확인");
      press(index < 2 ? "다음 문제" : "결과 보기");
    }
    for (const width of [390, 320]) {
      cy.viewport(width, 568);
      resultDialog().should("be.visible");
      resultDialog()
        .find('[role="progressbar"]')
        .should("have.attr", "aria-valuenow", "1");
      expectNoHorizontalOverflow();
    }
    capture("result-ring");
    confirmResult(1);
    const expectComplete = () => {
      preview().should("be.visible");
      preview()
        .contains("h2", "오늘의 문제를 전부 풀었습니다!")
        .should("be.visible");
      entry()
        .should("be.visible")
        .and("be.enabled")
        .and("have.text", "더 풀기");
      preview().find('input[type="radio"]').should("not.exist");
      cy.location("pathname").should("eq", "/");
    };
    expectComplete();
    for (const width of [390, 320]) {
      cy.viewport(width, 844);
      expectComplete();
      expectNoHorizontalOverflow();
    }
    capture("completed");
    cy.reload();
    expectComplete();
    cy.window().then((win) =>
      win.dispatchEvent(new win.Event("pillchat:resume")),
    );
    expectComplete();
    cy.get("@subscription").should("not.have.been.called");
    cy.contains("button", "기록 보기").then(($record) => {
      entry()
        .should("have.css", "background-color", $record.css("background-color"))
        .and("have.css", "color", $record.css("color"));
    });
    entry().click();
    cy.location("pathname").should("eq", "/questionbank/handcrafted");
    cy.go("back");
    expectComplete();
    preview().contains("1/3 문제 정답").should("be.visible");
  });

  it("이용권이 없으면 결과 모달의 더 풀기로 결제 페이지에 이동하고 완료 기록을 유지한다", () => {
    cy.viewport(320, 568);
    cy.intercept("GET", "**/api/subscription/my*", {
      planName: "무료",
      passDays: null,
      endDate: null,
    });
    startPreview();
    for (let index = 0; index < 3; index++) {
      preview().find('input[value="A"]').check();
      press("정답 확인");
      press(index < 2 ? "다음 문제" : "결과 보기");
    }
    resultDialog()
      .contains("button", /^확인$/)
      .then(($confirm) => {
        resultDialog()
          .contains("button", /^더 풀기$/)
          .should(($more) => {
            const confirm = $confirm[0].getBoundingClientRect();
            const more = $more[0].getBoundingClientRect();
            expect(more.top).to.equal(confirm.top);
            expect(more.left).to.be.greaterThan(confirm.right);
            expect(more.height).to.be.at.least(44);
          });
      });
    expectNoHorizontalOverflow();
    resultDialog()
      .contains("button", /^더 풀기$/)
      .click();
    cy.location("pathname").should("eq", "/membership");
    cy.window().then((win) => {
      const progress = JSON.parse(
        win.localStorage.getItem("pillchat:home-preview:v1:layout-user")!,
      );
      expect(progress.submitted).to.have.length(3);
      expect(progress.attempt.position).to.equal(3);
      expect(progress.attempt.answers).to.have.length(3);
    });
    cy.go("back");
    resultDialog().should("not.exist");
    preview().contains("1/3 문제 정답").should("be.visible");
    entry().should("be.enabled").and("have.text", "더 풀기");
    cy.reload();
    preview().contains("1/3 문제 정답").should("be.visible");
    entry().should("be.enabled").and("have.text", "더 풀기");
  });

  for (const correct of [0, 3]) {
    it(`${correct}/3 결과를 표시하고 닫기·새로고침 후에도 완료 기록을 유지한다`, () => {
      cy.intercept(
        "GET",
        "**/api/learning/handcrafted/daily-preview",
        Array.from({ length: 3 }, (_, index) => ({
          id: `bank:${index + 500}`,
          subject: "예방약학",
          chapter: "역학",
          stem: `결과 확인 문제 ${index + 1}`,
          choices: [
            { id: "A", text: "정답 보기" },
            { id: "B", text: "오답 보기" },
          ],
          correctChoiceId: "A",
          explanation: "결과 확인 해설",
        })),
      ).as("resultQuestions");
      cy.viewport(390, 844);
      press("3문제 풀기");
      cy.wait("@resultQuestions");
      chooseSubject("예방약학");
      chooseUnit("전체 단원");
      press("문제 풀기 시작");
      for (let index = 0; index < 3; index++) {
        preview()
          .find(`input[value="${correct ? "A" : "B"}"]`)
          .check();
        press("정답 확인");
        press(index < 2 ? "다음 문제" : "결과 보기");
      }
      resultDialog()
        .find('[role="progressbar"]')
        .should("have.attr", "aria-valuenow", String(correct))
        .and("have.attr", "aria-valuemax", "3");
      resultDialog().type("{esc}");
      resultDialog().should("not.exist");
      entry().should("be.enabled").and("have.text", "더 풀기");
      preview().contains(`${correct}/3 문제 정답`).should("be.visible");
      cy.reload();
      resultDialog().should("not.exist");
      entry().should("be.enabled").and("have.text", "더 풀기");
      preview().contains(`${correct}/3 문제 정답`).should("be.visible");
    });
  }

  it("320px 홈에서 출석·랜덤 문제·학습 정보를 모두 표시한다", () => {
    cy.viewport(320, 568);
    cy.contains("매일 출석").should("be.visible");
    expectNoHorizontalOverflow();
    capture("320-home");
    press("3문제 풀기");
    expectNoHorizontalOverflow();
    chooseUnit("전체 단원");
    expectNoHorizontalOverflow();
    press("문제 풀기 시작");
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
    startPreview();

    preview()
      .contains(
        "h3",
        "이 정보를 바탕으로 할 때 처방된 인슐린으로 적절한 것은 무엇인가?",
      )
      .should("have.css", "font-weight", "700")
      .and("have.css", "font-size", "16px")
      .then(($prompt) => {
        const contextId = $prompt.attr("aria-describedby");
        expect(contextId).to.be.a("string");
        preview()
          .find(`[id="${contextId}"]`)
          .find('[data-question-content="context"]')
          .should("contain.text", "48세 남자가 약국에 방문하여")
          .and("have.css", "font-weight", "400")
          .and("have.css", "line-height", "28px");
      });

    preview().find('input[value="B"]').check();
    expectNoHorizontalOverflow();
    capture("conclusion-only");
    capture("conclusion-only-detail", true);
    press("정답 확인");
    preview().find('[role="status"]').should("contain.text", "오답이에요");
  });
});
