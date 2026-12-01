import assert from "node:assert/strict";
import test from "node:test";
import React from "react";
import { loader, storage } from "./helpers/load-ts.mjs";

const utilPath = "app/(auth)/login/_utils/kakaoOAuth.ts";
const callbackPath =
  "app/(auth)/login/oauth/kakao/_components/KakaoOAuthCallback.tsx";
const origin = "https://pillchat.test";
const tokenData = {
  access_token: "test-access",
  refresh_token: "test-refresh",
};
const success = () => Response.json({ success: true, data: tokenData });
const flush = () => new Promise(setImmediate);
const env = () => ({
  window: {
    location: { origin, search: "", pathname: "/login/oauth/kakao" },
    sessionStorage: storage(),
    crypto: globalThis.crypto,
  },
  process: { env: { NEXT_PUBLIC_KAKAO_REST_API_KEY: "test-public-key" } },
});

test("web login requests fresh state and consumes it before any token exchange", () => {
  const globals = env();
  const api = loader(globals)(utilPath);
  const first = new URL(api.buildKakaoOAuthUrl({ rememberMe: true }));
  const second = new URL(api.buildKakaoOAuthUrl({ rememberMe: false }));
  assert.notEqual(
    first.searchParams.get("state"),
    second.searchParams.get("state"),
  );
  assert.throws(() =>
    api.consumeKakaoOAuthRequest(first.searchParams.get("state")),
  );
  assert.equal(
    api.getStoredKakaoOAuthState(),
    second.searchParams.get("state"),
  );
  assert.deepEqual(
    JSON.parse(
      JSON.stringify(
        api.consumeKakaoOAuthRequest(second.searchParams.get("state")),
      ),
    ),
    {
      redirectUri: `${origin}/login/oauth/kakao`,
      rememberMe: false,
    },
  );
  assert.throws(() =>
    api.consumeKakaoOAuthRequest(second.searchParams.get("state")),
  );
});

test("cross-environment, wrong-path and malformed redirect settings fail before leaving the app", () => {
  for (const configured of [
    "https://other.test/login/oauth/kakao",
    `${origin}/signup`,
    `${origin}/login/oauth/kakao?x=1`,
    "not a URL",
  ]) {
    const globals = env();
    globals.process.env.NEXT_PUBLIC_KAKAO_REDIRECT_URI = configured;
    const api = loader(globals)(utilPath);
    assert.throws(() => api.buildKakaoOAuthUrl({ rememberMe: false }));
    assert.equal(api.getStoredKakaoOAuthState(), null);
  }
});

test("expired or corrupted web login state requires a new login", () => {
  for (const corrupt of [false, true]) {
    const globals = env();
    const api = loader(globals)(utilPath);
    const state = new URL(
      api.buildKakaoOAuthUrl({ rememberMe: true }),
    ).searchParams.get("state");
    globals.window.sessionStorage.setItem(
      "kakao_oauth_request",
      corrupt
        ? "not-json"
        : JSON.stringify({
            state,
            redirectUri: `${origin}/login/oauth/kakao`,
            createdAt: Date.now() - 31 * 60 * 1000,
          }),
    );
    assert.throws(() => api.consumeKakaoOAuthRequest(state));
    assert.equal(api.getStoredKakaoOAuthState(), null);
  }
});

test("a cancelled old attempt cannot clear a newer login request", () => {
  const globals = env();
  const api = loader(globals)(utilPath);
  const old = new URL(
    api.buildKakaoOAuthUrl({ rememberMe: true }),
  ).searchParams.get("state");
  const current = new URL(
    api.buildKakaoOAuthUrl({ rememberMe: true }),
  ).searchParams.get("state");
  api.clearStoredKakaoOAuth(old);
  assert.equal(api.getStoredKakaoOAuthState(), current);
});

test("blocked storage or missing secure random fails before requesting authorization", () => {
  const globals = env();
  globals.window.sessionStorage.setItem = () => {
    throw new Error("blocked");
  };
  assert.throws(
    () => loader(globals)(utilPath).buildKakaoOAuthUrl({ rememberMe: false }),
    /저장/,
  );
  const noCrypto = env();
  noCrypto.window.crypto = undefined;
  assert.throws(
    () => loader(noCrypto)(utilPath).buildKakaoOAuthUrl({ rememberMe: false }),
    /안전한/,
  );
});

function callback(globals, fetch) {
  const refs = [],
    states = [],
    effects = [],
    saves = [],
    routes = [];
  let cursor = 0;
  const load = loader(
    { ...globals, fetch },
    {
      react: {
        ...React,
        useRef(initial) {
          const i = cursor++;
          return (refs[i] ??= { current: initial });
        },
        useState(initial) {
          const i = cursor++;
          states[i] ??= initial;
          return [
            states[i],
            (v) => {
              states[i] = v;
            },
          ];
        },
        useEffect(effect) {
          effects.push(effect);
        },
      },
      "@/hooks": {
        useAuth: () => ({
          saveTokensAndSetupRefresh: (...args) => saves.push(args),
        }),
      },
      "next/navigation": {
        useRouter: () => ({ replace: (path) => routes.push(path) }),
        useSearchParams: () =>
          new URLSearchParams(globals.window.location.search),
      },
    },
  );
  const render = () => {
    cursor = 0;
    return load(callbackPath).KakaoOAuthCallback();
  };
  render();
  return { run: () => effects[0](), render, saves, routes, states };
}

function begin(globals) {
  const api = loader(globals)(utilPath);
  const state = new URL(
    api.buildKakaoOAuthUrl({ rememberMe: true }),
  ).searchParams.get("state");
  globals.window.location.search = `?code=test-one-use-code&state=${state}`;
}

test("Strict Mode effect replay exchanges once and applies the successful login once", async () => {
  const globals = env();
  begin(globals);
  let resolve,
    calls = 0;
  const view = callback(globals, () => {
    calls++;
    return new Promise((r) => {
      resolve = r;
    });
  });
  const cleanup = view.run();
  cleanup();
  view.run();
  assert.equal(calls, 1);
  resolve(success());
  await flush();
  assert.equal(view.saves.length, 1);
  assert.deepEqual(view.routes, ["/"]);
});

test("reload during exchange cannot submit the same code again; detached response cannot log in", async () => {
  const globals = env();
  begin(globals);
  let resolve,
    calls = 0;
  const fetch = () => {
    calls++;
    return new Promise((r) => {
      resolve = r;
    });
  };
  const first = callback(globals, fetch);
  const cleanup = first.run();
  cleanup();
  const second = callback(globals, fetch);
  second.run();
  await flush();
  assert.equal(calls, 1);
  assert.ok(second.states.includes("error"));
  resolve(success());
  await flush();
  assert.equal(first.saves.length, 0);
  assert.equal(second.saves.length, 0);
});

test("cancelled and mismatched callbacks make no exchange and allow returning to login", async () => {
  for (const query of [
    "?error=access_denied",
    "?code=x&state=wrong",
    "?state=x",
  ]) {
    const globals = env();
    begin(globals);
    globals.window.location.search = query;
    let calls = 0;
    const view = callback(globals, () => {
      calls++;
      return success();
    });
    view.run();
    await flush();
    assert.equal(calls, 0);
    assert.ok(view.states.includes("error"));
    assert.equal(view.saves.length, 0);
  }
});

test("OAuth request deadline includes stalled response bodies and never retries a consumed code", async () => {
  let timeout,
    resolveBody,
    calls = 0,
    signal;
  const api = loader({
    setTimeout: (fn) => {
      timeout = fn;
      return 1;
    },
    clearTimeout() {},
    fetch: async (_url, options) => {
      calls++;
      signal = options.signal;
      return {
        ok: true,
        json: () =>
          new Promise((r) => {
            resolveBody = r;
          }),
      };
    },
  })("lib/client/oauthRequest.ts");
  const pending = api.requestOAuthJson("/api/auth/oauth/kakao", {
    code: "one-use",
  });
  await flush();
  timeout();
  await assert.rejects(pending, (e) => e.code === "OAUTH_TIMEOUT");
  assert.equal(signal.aborted, true);
  assert.equal(calls, 1);
  resolveBody({ success: true, data: tokenData });
  await flush();
});

test("OAuth request preserves business error codes and handles offline/malformed responses", async () => {
  const outcomes = [
    [
      () =>
        Response.json(
          {
            success: false,
            code: "EXPIRED_OAUTH_SIGNUP_TOKEN",
            message: "expired",
          },
          { status: 400 },
        ),
      "EXPIRED_OAUTH_SIGNUP_TOKEN",
    ],
    [
      () => {
        throw new TypeError("offline");
      },
      "OAUTH_NETWORK_ERROR",
    ],
    [() => Response.json({ success: true }), "OAUTH_INVALID_RESPONSE"],
  ];
  for (const [fetch, code] of outcomes) {
    const api = loader({ fetch })("lib/client/oauthRequest.ts");
    await assert.rejects(
      api.requestOAuthJson("/api/auth/oauth/kakao", {}),
      (e) => e.code === code,
    );
  }
});

test("backend proxy deadline bounds response body wait and returns a safe retryable failure", async () => {
  let timeout,
    calls = 0;
  const api = loader({
    setTimeout: (fn) => {
      timeout = fn;
      return 1;
    },
    clearTimeout() {},
    fetch: async () => {
      calls++;
      return { json: () => new Promise(() => {}) };
    },
  })("lib/server/oauthRequest.ts");
  const pending = api.postOAuthBackend("https://backend.invalid/oauth", {
    code: "one-use",
  });
  await flush();
  timeout();
  await assert.rejects(
    pending,
    (e) => e instanceof api.OAuthBackendUnavailableError,
  );
  assert.equal(calls, 1);
});

test("web proxy keeps an actionable account-link error and rejects malformed input without calling backend", async () => {
  let calls = 0;
  const load = loader(
    {
      process: { env: { NEXT_PUBLIC_API_HOST: "https://backend.invalid" } },
      fetch: async () => {
        calls++;
        return Response.json({ code: "ALREADY_EXIST_EMAIL" }, { status: 409 });
      },
    },
    { "next/server": { NextResponse: Response } },
  );
  const route = load("app/api/auth/oauth/kakao/route.ts");
  const result = await route.POST({
    json: async () => ({
      code: "one-use",
      redirectUri: `${origin}/login/oauth/kakao`,
    }),
  });
  assert.equal(result.status, 409);
  const data = await result.json();
  assert.equal(data.code, "ALREADY_EXIST_EMAIL");
  assert.match(data.message, /계정 연결/);
  assert.equal(
    (
      await route.POST({
        json: async () => {
          throw new Error("invalid json");
        },
      })
    ).status,
    400,
  );
  assert.equal(calls, 1);
});
