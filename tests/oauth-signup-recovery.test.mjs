import assert from "node:assert/strict";
import test from "node:test";
import React from "react";
import { loader, storage } from "./helpers/load-ts.mjs";

const target = "/learning/weakness?range=wrong";
const loginHref = `/login?returnTo=${encodeURIComponent(target)}`;
const flush = () => new Promise(setImmediate);
const nodes = (tree) =>
  Array.isArray(tree)
    ? tree.flatMap(nodes)
    : tree && typeof tree === "object"
      ? [tree, ...nodes(tree.props?.children)]
      : [];
const tokens = { access_token: "test-access", refresh_token: "test-refresh" };
const success = () => Response.json({ success: true, data: tokens });

function setup(fetcher, extraGlobals = {}) {
  const window = {
    location: { origin: "https://pillchat.test", search: "" },
    sessionStorage: storage(),
  };
  window.sessionStorage.setItem("pillchat:login-return-to", target);
  const routes = [],
    saved = [],
    effects = [],
    calls = [],
    values = [];
  let cursor = 0;
  const load = loader(
    {
      window,
      fetch: async (url, options) => {
        calls.push({ url, ...options });
        return fetcher(url, options);
      },
      ...extraGlobals,
    },
    {
      react: {
        ...React,
        useState(initial) {
          const index = cursor++;
          if (!(index in values))
            values[index] = typeof initial === "function" ? initial() : initial;
          return [
            values[index],
            (value) => {
              values[index] =
                typeof value === "function" ? value(values[index]) : value;
            },
          ];
        },
        useRef(initial) {
          const index = cursor++;
          return values[index] ?? (values[index] = { current: initial });
        },
        useEffect(effect) {
          effects.push(effect);
        },
      },
      "next/navigation": {
        useRouter: () => ({ replace: (url) => routes.push(url) }),
      },
      "@/hooks": {
        useAuth: () => ({
          saveTokensAndSetupRefresh: (...args) => saved.push(args),
        }),
      },
      "@/components/atoms": { IconInput: () => null, SolidButton: () => null },
      "@/components/molecules": { StepHeader: () => null },
      "@/components/legal/SignupConsentForm": { SignupConsentForm: () => null },
      "../../signup/_components/SignupInfoFlow": { SignupInfoFlow: () => null },
    },
  );
  const sessions = load("app/(auth)/login/_utils/oauthSignup.ts");
  sessions.savePendingOAuthSignup({
    provider: "kakao",
    oauthSignupToken: "verified-signup",
    rememberMe: true,
  });
  const Page = load("app/(auth)/onboarding/oauth/page.tsx").default;
  const render = () => {
    cursor = 0;
    return nodes(Page());
  };
  render();
  const unmount = effects[0]();
  const view = render();
  const nickname = view.find((node) => node.props?.name === "nickname");
  nickname.props.onChange({ target: { value: "필챗러42" } });
  const consent = view.find((node) => node.props?.value?.version);
  consent.props.onChange({
    ...consent.props.value,
    age14: true,
    terms: true,
    privacy: true,
  });
  const button = (label) =>
    render().find((node) => node.props?.content === label);
  const submit = () => button("동의하고 가입하기").props.onClick();
  const back = () => button("회원가입 동의").props.onIconClick();
  return {
    render,
    sessions,
    routes,
    saved,
    calls,
    button,
    submit,
    back,
    unmount,
    window,
  };
}

test("expired or consumed signup token stops retry and offers login restart without losing return target", async () => {
  const env = setup(() =>
    Response.json(
      {
        success: false,
        code: "EXPIRED_OAUTH_SIGNUP_TOKEN",
        message: "expired",
      },
      { status: 400 },
    ),
  );
  env.submit();
  await flush();
  assert.equal(env.sessions.getPendingOAuthSignup(), null);
  assert.equal(env.button("동의하고 가입하기").props.disabled, true);
  env.submit();
  await flush();
  assert.equal(env.calls.length, 1);
  assert.equal(
    env
      .render()
      .some(
        (node) =>
          node.props?.role === "alert" &&
          node.props.children.includes("가입 인증이 만료"),
      ),
    true,
  );
  env.button("로그인 다시 시작하기").props.onClick();
  assert.deepEqual(env.routes, [loginHref]);
  assert.equal(
    env.window.sessionStorage.getItem("pillchat:login-return-to"),
    target,
  );
  assert.equal(env.saved.length, 0);
});

test("temporary signup failure preserves explicit consent and allows successful retry", async () => {
  let attempts = 0;
  const env = setup(() =>
    ++attempts === 1
      ? Response.json(
          { success: false, message: "잠시 후 다시 시도해주세요." },
          { status: 503 },
        )
      : success(),
  );
  env.submit();
  await flush();
  assert.equal(
    env.sessions.getPendingOAuthSignup().oauthSignupToken,
    "verified-signup",
  );
  assert.equal(env.button("동의하고 가입하기").props.disabled, false);
  assert.ok(env.button("로그인 다시 시작하기"));
  env.submit();
  await flush();
  assert.equal(env.calls.length, 2);
  const body = JSON.parse(env.calls[1].body);
  assert.equal(body.nickname, "필챗러42");
  assert.equal(body.consents.terms, true);
  assert.equal(body.consents.marketingEmail, false);
  assert.deepEqual(env.saved, [["test-access", "test-refresh", true]]);
  assert.deepEqual(env.routes, [target]);
  assert.equal(env.sessions.getPendingOAuthSignup(), null);
});

test("same-tick submit clicks make one request and leaving prevents a late login", async () => {
  let resolve;
  const env = setup(
    () =>
      new Promise((done) => {
        resolve = done;
      }),
  );
  const click = env.button("동의하고 가입하기").props.onClick;
  click();
  click();
  assert.equal(env.calls.length, 1);
  env.back();
  assert.equal(env.calls[0].signal.aborted, true);
  assert.deepEqual(env.routes, [loginHref]);
  resolve(success());
  await flush();
  assert.deepEqual(env.saved, []);
  assert.deepEqual(env.routes, [loginHref]);
});

test("unmount aborts signup and ignores a late successful response", async () => {
  let resolve;
  const env = setup(
    () =>
      new Promise((done) => {
        resolve = done;
      }),
  );
  env.submit();
  env.unmount();
  assert.equal(env.calls[0].signal.aborted, true);
  resolve(success());
  await flush();
  assert.deepEqual(env.saved, []);
  assert.deepEqual(env.routes, []);
});

test("signup timeout unlocks retry and keeps consent and pending session", async () => {
  const timers = [];
  const env = setup(() => new Promise(() => {}), {
    setTimeout: (fn) => {
      timers.push(fn);
      return timers.length;
    },
    clearTimeout() {},
  });
  env.submit();
  assert.equal(env.button("가입 중...").props.disabled, true);
  timers[0]();
  await flush();
  assert.equal(env.calls[0].signal.aborted, true);
  assert.equal(env.button("동의하고 가입하기").props.disabled, false);
  assert.equal(
    env.sessions.getPendingOAuthSignup().oauthSignupToken,
    "verified-signup",
  );
  assert.ok(env.button("로그인 다시 시작하기"));
  assert.equal(env.saved.length, 0);
});

test("empty persisted signup tokens cannot enter onboarding", () => {
  const window = { sessionStorage: storage() };
  window.sessionStorage.setItem(
    "oauth_signup_session",
    JSON.stringify({ provider: "kakao", oauthSignupToken: "  " }),
  );
  assert.equal(
    loader({ window })(
      "app/(auth)/login/_utils/oauthSignup.ts",
    ).getPendingOAuthSignup(),
    null,
  );
});
