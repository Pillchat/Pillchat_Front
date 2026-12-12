import assert from "node:assert/strict";
import test from "node:test";
import React from "react";
import { loader, storage } from "./helpers/load-ts.mjs";

const flush = () => new Promise(setImmediate);
const nativeFile = "app/(auth)/login/_utils/nachocodeNativeOAuth.ts";
const completeFile = "app/(auth)/login/_utils/completeNachocodeOAuthLogin.ts";
const hookFile = "app/(auth)/login/_hooks/useKakaoOAuth.ts";
const googleHookFile = "app/(auth)/login/_hooks/useGoogleOAuth.ts";
const target = "/learning/weakness?range=wrong";
const success = {
  success: true,
  data: { access_token: "service-access", refresh_token: "service-refresh" },
};

test("Google login times out without a native callback and allows a fresh attempt", async () => {
  const env = environment({ provider: "google" });
  const first = env.render().startGoogleLogin();
  await flush();
  assert.equal(env.render().isGoogleLoginLoading, true);
  await env.render().startGoogleLogin();
  assert.equal(env.callbacks.length, 1);

  env.timer.fire(60_000);
  await first;
  assert.equal(env.render().isGoogleLoginLoading, false);
  assert.match(env.render().googleLoginError, /응답이 지연/);

  const retry = env.render().startGoogleLogin();
  await flush();
  env.callbacks[0]({ status: "success" }, "late-google-token");
  assert.equal(env.requests.length, 0);
  assert.equal(env.render().isGoogleLoginLoading, true);
  env.callbacks[1]({ status: "success" }, "current-google-token");
  await retry;
  assert.equal(env.requests.length, 1);
  assert.equal(env.requests[0][0], "/api/auth/oauth/google/native");
  assert.equal(env.requests[0][1].token, "current-google-token");
  assert.equal(env.render().isGoogleLoginLoading, false);
  assert.deepEqual(env.routes, [target]);
});

test("cancelled Google login cannot exchange a late token or change the current page", async () => {
  const env = environment({ provider: "google" });
  const attempt = env.render().startGoogleLogin();
  await flush();
  env.render().cancelGoogleLogin();
  await attempt;
  env.callbacks[0]({ status: "success" }, "cancelled-google-token");
  await flush();
  assert.equal(env.render().isGoogleLoginLoading, false);
  assert.equal(env.timer.pending(), 0);
  assert.equal(env.requests.length, 0);
  assert.deepEqual(env.routes, []);
});

function clock() {
  let nextId = 0;
  const timers = new Map();
  return {
    globals: {
      setTimeout(callback, delay) {
        const id = ++nextId;
        timers.set(id, { callback, delay });
        return id;
      },
      clearTimeout(id) {
        timers.delete(id);
      },
    },
    fire(delay) {
      const due = [...timers].filter(([, timer]) => timer.delay === delay);
      assert.ok(due.length, `expected a ${delay}ms deadline`);
      for (const [id, timer] of due) {
        timers.delete(id);
        timer.callback();
      }
    },
    pending: () => timers.size,
  };
}

function stateHooks() {
  let cursor = 0;
  const values = [],
    effects = [];
  return {
    effects,
    reset() {
      cursor = 0;
    },
    react: {
      ...React,
      useState(initial) {
        const i = cursor++;
        if (!(i in values))
          values[i] = typeof initial === "function" ? initial() : initial;
        return [
          values[i],
          (value) => {
            values[i] = typeof value === "function" ? value(values[i]) : value;
          },
        ];
      },
      useRef(initial) {
        const i = cursor++;
        return values[i] ?? (values[i] = { current: initial });
      },
      useEffect(effect) {
        effects.push(effect);
      },
    },
  };
}

function environment({
  provider = "kakao",
  sdk = true,
  exchange = async () => success,
  init,
  fetch: fetcher,
  realExchange = false,
} = {}) {
  const timer = clock();
  const hooks = stateHooks();
  const callbacks = [],
    requests = [],
    saved = [],
    routes = [],
    events = new Map();
  let initCalls = 0;
  const window = {
    crypto: globalThis.crypto,
    sessionStorage: storage(),
    localStorage: storage(),
    location: {
      origin: "https://pillchat.test",
      pathname: "/login",
      search: `?returnTo=${encodeURIComponent(target)}`,
    },
    addEventListener(name, listener) {
      events.set(name, listener);
    },
    removeEventListener(name, listener) {
      if (events.get(name) === listener) events.delete(name);
    },
    ...(sdk
      ? {
          Nachocode: {
            initAsync: (...args) => {
              initCalls++;
              return init ? init(...args) : Promise.resolve();
            },
            env: { isApp: () => true },
            [provider]: {
              login(callback) {
                callbacks.push(callback);
              },
            },
          },
        }
      : {}),
  };
  const load = loader(
    {
      window,
      fetch: fetcher,
      ...timer.globals,
      process: {
        env: {
          NEXT_PUBLIC_NACHOCODE_API_KEY: "test-app-key",
          NEXT_PUBLIC_KAKAO_REST_API_KEY: "test-rest-key",
        },
      },
    },
    {
      react: hooks.react,
      "next/navigation": {
        useRouter: () => ({ replace: (route) => routes.push(route) }),
      },
      "@/hooks": {
        useAuth: () => ({
          saveTokensAndSetupRefresh: (...args) => saved.push(args),
        }),
      },
      ...(!realExchange
        ? {
            "@/lib/client/oauthRequest": {
              requestOAuthJson: (...args) => {
                requests.push(args);
                return exchange(...args);
              },
            },
          }
        : {}),
    },
  );
  const useHook =
    provider === "google"
      ? load(googleHookFile).useGoogleOAuth
      : load(hookFile).useKakaoOAuth;
  const render = () => {
    hooks.reset();
    return useHook(true);
  };
  render();
  const unmount = hooks.effects[0]();
  load("lib/client/loginReturn.ts").rememberLoginReturnTo();
  return {
    load,
    window,
    timer,
    callbacks,
    requests,
    saved,
    routes,
    render,
    unmount,
    initCalls: () => initCalls,
    restoreFromHistory() {
      events.get("pageshow")?.({ persisted: true });
    },
  };
}

test("native init timeout releases login and retry does not switch to web", async () => {
  let finishInit;
  let attempts = 0;
  const env = environment({
    init: () =>
      ++attempts === 1
        ? new Promise((resolve) => {
            finishInit = resolve;
          })
        : Promise.resolve(),
  });
  const first = env.render().startKakaoLogin();
  env.timer.fire(10_000);
  await first;
  assert.equal(env.render().isKakaoLoginLoading, false);
  assert.match(env.render().kakaoLoginError, /준비가 지연/);
  assert.equal(env.window.location.href, undefined);
  finishInit();
  await flush();
  assert.equal(env.callbacks.length, 0);
  const retry = env.render().startKakaoLogin();
  await flush();
  assert.equal(env.callbacks.length, 1);
  env.callbacks[0]({ status: "success" }, { accessToken: "native-retry" });
  await retry;
  assert.equal(env.saved.length, 1);
  assert.deepEqual(env.routes, [target]);
  env.unmount();
});

test("synchronous double click starts only one native login and clears stale signup state", async () => {
  const env = environment();
  env.window.sessionStorage.setItem("signup_draft", "old-profile");
  env.window.sessionStorage.setItem("oauth_signup_session", "old-signup");
  const hook = env.render();
  const first = hook.startKakaoLogin();
  const second = hook.startKakaoLogin();
  await flush();
  assert.equal(env.initCalls(), 1);
  assert.equal(env.callbacks.length, 1);
  assert.equal(env.window.sessionStorage.getItem("signup_draft"), null);
  assert.equal(env.window.sessionStorage.getItem("oauth_signup_session"), null);
  assert.equal(
    env.window.sessionStorage.getItem("pillchat:login-return-to"),
    target,
  );
  env.callbacks[0]({ status: "success" }, { accessToken: "native-token" });
  await Promise.all([first, second]);
  assert.equal(env.requests.length, 1);
  assert.equal(env.saved.length, 1);
  assert.deepEqual(env.routes, [target]);
  env.unmount();
});

test("SDK-reported cancellation releases busy state and permits a fresh login", async () => {
  const env = environment();
  const first = env.render().startKakaoLogin();
  await flush();
  // The official SDK contract exposes error + message, not a cancellation code.
  env.callbacks[0]({
    status: "error",
    statusCode: 0,
    message: "사용자가 로그인을 취소했습니다.",
  });
  await first;
  assert.equal(env.render().isKakaoLoginLoading, false);
  assert.equal(env.render().kakaoLoginError, "사용자가 로그인을 취소했습니다.");
  assert.equal(env.requests.length, 0);
  const retry = env.render().startKakaoLogin();
  await flush();
  env.callbacks[1](
    { status: "success" },
    { accessToken: "fresh-native-token" },
  );
  await retry;
  assert.equal(env.saved.length, 1);
  env.unmount();
});

test("missing native callback times out; late success cannot authenticate or corrupt retry", async () => {
  const env = environment();
  const first = env.render().startKakaoLogin();
  await flush();
  env.timer.fire(120_000);
  await first;
  assert.equal(env.render().isKakaoLoginLoading, false);
  assert.match(env.render().kakaoLoginError, /응답이 지연/);
  const retry = env.render().startKakaoLogin();
  await flush();
  env.callbacks[0](
    { status: "success" },
    { accessToken: "stale-native-token" },
  );
  await flush();
  assert.equal(env.requests.length, 0);
  assert.equal(env.render().isKakaoLoginLoading, true);
  env.callbacks[1](
    { status: "success" },
    { accessToken: "fresh-native-token" },
  );
  await retry;
  assert.equal(env.requests.length, 1);
  assert.equal(env.requests[0][1].token, "fresh-native-token");
  assert.equal(env.saved.length, 1);
  env.unmount();
});

test("leaving login during native UI ignores its callback and never exchanges a token", async () => {
  const env = environment();
  const pending = env.render().startKakaoLogin();
  await flush();
  env.unmount();
  await pending;
  env.callbacks[0]({ status: "success" }, { accessToken: "late-native-token" });
  await flush();
  assert.equal(env.requests.length, 0);
  assert.equal(env.saved.length, 0);
  assert.deepEqual(env.routes, []);
  assert.equal(env.timer.pending(), 0);
});

test("leaving login during backend exchange prevents late token and signup writes", async () => {
  for (const result of [
    success,
    {
      success: true,
      data: { requiresOnboarding: true, oauthSignupToken: "late-signup" },
    },
  ]) {
    let finishExchange;
    const env = environment({
      exchange: () =>
        new Promise((resolve) => {
          finishExchange = resolve;
        }),
    });
    const pending = env.render().startKakaoLogin();
    await flush();
    env.callbacks[0]({ status: "success" }, { accessToken: "native-token" });
    await flush();
    assert.equal(env.requests.length, 1);
    env.unmount();
    assert.equal(env.requests[0][2].signal.aborted, true);
    finishExchange(result);
    await pending;
    assert.equal(env.saved.length, 0);
    assert.equal(
      env.window.sessionStorage.getItem("oauth_signup_session"),
      null,
    );
    assert.deepEqual(env.routes, []);
  }
});

test("native exchange timeout uses the shared request deadline and unlocks login without retrying POST", async () => {
  let requests = 0,
    signal,
    finishExchange;
  const env = environment({
    realExchange: true,
    fetch: (_url, options) => {
      requests++;
      signal = options.signal;
      return new Promise((resolve) => {
        finishExchange = resolve;
      });
    },
  });
  const pending = env.render().startKakaoLogin();
  await flush();
  env.callbacks[0]({ status: "success" }, { accessToken: "native-token" });
  await flush();
  env.timer.fire(15_000);
  await pending;
  assert.equal(signal.aborted, true);
  assert.equal(requests, 1);
  assert.equal(env.render().isKakaoLoginLoading, false);
  assert.match(env.render().kakaoLoginError, /응답이 지연/);
  finishExchange(Response.json(success));
  await flush();
  assert.equal(env.saved.length, 0);
  assert.deepEqual(env.routes, []);
  env.unmount();
});

test("unavailable native verification starts fresh web authorization without replaying the token", async () => {
  const calls = [];
  const env = environment({
    realExchange: true,
    fetch: async (url, { body }) => {
      calls.push([url, JSON.parse(body)]);
      return Response.json(
        { success: false, code: "OAUTH_PROVIDER_UNAVAILABLE" },
        { status: 503 },
      );
    },
  });
  const pending = env.render().startKakaoLogin();
  await flush();
  env.callbacks[0]({ status: "success" }, { accessToken: "native-token" });
  await pending;

  const url = new URL(env.window.location.href);
  assert.equal(
    url.origin + url.pathname,
    "https://kauth.kakao.com/oauth/authorize",
  );
  assert.equal(url.searchParams.get("response_type"), "code");
  assert.equal(
    url.searchParams.get("redirect_uri"),
    "https://pillchat.test/login/oauth/kakao",
  );
  assert.equal(
    url.searchParams.get("state"),
    env.window.sessionStorage.getItem("kakao_oauth_state"),
  );
  assert.match(url.searchParams.get("state"), /^[a-f0-9]{32}$/);
  assert.equal(
    env.window.sessionStorage.getItem("kakao_oauth_remember_me"),
    "true",
  );
  assert.deepEqual(calls, [
    ["/api/auth/oauth/kakao/native", { token: "native-token" }],
  ]);
  assert.deepEqual(env.saved, []);
  env.unmount();
});

test("back-forward cache return releases web-login guard and starts a new authorization request", async () => {
  const env = environment({ sdk: false });
  await env.render().startKakaoLogin();
  const first = new URL(env.window.location.href);
  assert.equal(env.render().isKakaoLoginLoading, true);
  env.restoreFromHistory();
  assert.equal(env.render().isKakaoLoginLoading, false);
  assert.equal(env.window.sessionStorage.getItem("kakao_oauth_state"), null);
  await env.render().startKakaoLogin();
  const second = new URL(env.window.location.href);
  assert.notEqual(
    first.searchParams.get("state"),
    second.searchParams.get("state"),
  );
  assert.equal(env.saved.length, 0);
  env.unmount();
});

for (const [name, result, data] of [
  ["missing SDK result", undefined, undefined],
  ["success without token", { status: "success" }, {}],
  ["non-string token", { status: "success" }, { accessToken: {} }],
]) {
  test(`${name} fails safely without calling the backend`, async () => {
    const env = environment();
    const pending = env.render().startKakaoLogin();
    await flush();
    env.callbacks[0](result, data);
    await pending;
    assert.equal(env.render().isKakaoLoginLoading, false);
    assert.ok(env.render().kakaoLoginError);
    assert.equal(env.requests.length, 0);
    env.unmount();
  });
}

test("backend business error stays visible and a subsequent attempt can succeed", async () => {
  let calls = 0;
  const env = environment({
    exchange: async () => {
      if (++calls === 1)
        throw Object.assign(new Error("이미 사용 중인 이메일입니다."), {
          code: "ALREADY_EXIST_EMAIL",
        });
      return success;
    },
  });
  const first = env.render().startKakaoLogin();
  await flush();
  env.callbacks[0]({ status: "success" }, { accessToken: "native-first" });
  await first;
  assert.equal(env.render().kakaoLoginError, "이미 사용 중인 이메일입니다.");
  assert.equal(env.render().isKakaoLoginLoading, false);
  assert.equal(env.window.location.href, undefined);
  const retry = env.render().startKakaoLogin();
  await flush();
  env.callbacks[1]({ status: "success" }, { accessToken: "native-second" });
  await retry;
  assert.equal(env.saved.length, 1);
  env.unmount();
});

test("already-aborted native request does not initialize or launch the SDK", async () => {
  const env = environment();
  const controller = new AbortController();
  controller.abort();
  await assert.rejects(
    env.load(nativeFile).isNachocodeApp({ signal: controller.signal }),
    { name: "AbortError" },
  );
  assert.throws(
    () =>
      env
        .load(nativeFile)
        .getNachocodeNativeOAuthToken("kakao", { signal: controller.signal }),
    { name: "AbortError" },
  );
  assert.equal(env.initCalls(), 0);
  assert.equal(env.callbacks.length, 0);
  env.unmount();
});

test("native completion rejects malformed service tokens and cleans old draft after valid login", async () => {
  let payload = {
    success: true,
    data: { access_token: {}, refresh_token: "refresh" },
  };
  const env = environment({ exchange: async () => payload });
  const complete = () =>
    env.load(completeFile).completeNachocodeOAuthLogin({
      provider: "kakao",
      rememberMe: true,
      saveTokensAndSetupRefresh: (...args) => env.saved.push(args),
    });
  const rejected = complete();
  env.callbacks[0]({ status: "success" }, { accessToken: "native-first" });
  await assert.rejects(rejected, /토큰 데이터가 없습니다/);
  assert.equal(env.saved.length, 0);
  env.window.sessionStorage.setItem("signup_draft", "old-profile");
  env.window.sessionStorage.setItem("oauth_signup_session", "old-signup");
  payload = success;
  const valid = complete();
  env.callbacks[1]({ status: "success" }, { accessToken: "native-second" });
  assert.equal(await valid, "authenticated");
  assert.equal(env.window.sessionStorage.getItem("signup_draft"), null);
  assert.equal(env.window.sessionStorage.getItem("oauth_signup_session"), null);
  env.unmount();
});
