import assert from "node:assert/strict";
import test from "node:test";
import { loader } from "./helpers/load-ts.mjs";

const { iosDeployment, iosReviewBackendReady } = loader({ AbortSignal })(
  "lib/server/iosDeployment.ts",
);

const review = {
  NEXT_PUBLIC_MEMBERSHIP_CHECKOUT_ENABLED: "true",
  NEXT_PUBLIC_APPLE_SIGN_IN_ENABLED: "true",
  NEXT_PUBLIC_NACHOCODE_SANDBOX: "true",
  NEXT_PUBLIC_NACHOCODE_API_KEY: "test-client-key",
  NEXT_PUBLIC_API_HOST: "https://review-api.example",
  PILLCHAT_IOS_WEB_ORIGIN: "https://ios.example",
  PILLCHAT_LEGACY_WEB_ORIGIN: "https://current.example",
  PILLCHAT_LEGACY_API_ORIGIN: "https://api.example",
};

test("default builds keep checkout off and review builds must have separate HTTPS origins", () => {
  assert.equal(iosDeployment({}), null);
  assert.equal(iosDeployment(review).web, "https://ios.example");
  for (const configuration of [
    { PILLCHAT_IOS_WEB_ORIGIN: "https://current.example" },
    { PILLCHAT_IOS_WEB_ORIGIN: "https://ios.example/not-an-origin" },
    { NEXT_PUBLIC_API_HOST: "http://review-api.example" },
    { NEXT_PUBLIC_API_HOST: "https://api.example:8443" },
    { NEXT_PUBLIC_APPLE_SIGN_IN_ENABLED: "false" },
    { NEXT_PUBLIC_NACHOCODE_API_KEY: "" },
    { NEXT_PUBLIC_NACHOCODE_SANDBOX: "false" },
  ])
    assert.throws(() => iosDeployment({ ...review, ...configuration }));
});

test("the same app origin can switch to production at release", () => {
  const release = iosDeployment({
    ...review,
    NEXT_PUBLIC_NACHOCODE_SANDBOX: "false",
    NEXT_PUBLIC_API_HOST: review.PILLCHAT_LEGACY_API_ORIGIN,
  });
  assert.equal(release.web, "https://ios.example");
  assert.equal(release.api, "https://api.example");
  assert.equal(release.sandbox, false);
});

test("iOS review loads the SDK when the native app does not inject it", async () => {
  const window = {};
  const native = { env: { isApp: () => true } };
  const scripts = [];
  const document = {
    createElement: () => ({}),
    head: {
      appendChild(script) {
        scripts.push(script);
        queueMicrotask(() => {
          window.Nachocode = native;
          script.onload();
        });
      },
    },
  };
  const load = (env) =>
    loader({ process: { env }, window, document, setTimeout, clearTimeout })(
      "lib/client/nativeApp.ts",
    ).loadNativeSdk;

  assert.equal(await load({})(), null);
  assert.equal(scripts.length, 0);
  const loadReviewSdk = load(review);
  assert.deepEqual(await Promise.all([loadReviewSdk(), loadReviewSdk()]), [
    native,
    native,
  ]);
  assert.equal(await loadReviewSdk(), native);
  assert.equal(scripts.length, 1);
  assert.match(scripts[0].src, /^https:\/\/cdn\.nachocode\.io\//);
});

test("runtime rejects a production, missing, or redirected review API", async () => {
  const host = "https://review-api.example";
  assert.equal(
    await iosReviewBackendReady(
      host,
      async () => new Response(null, { status: 404 }),
    ),
    false,
  );
  assert.equal(
    await iosReviewBackendReady(host, async () =>
      Response.json({
        channel: "ios-review",
        paymentEnvironment: "production",
      }),
    ),
    false,
  );
  assert.equal(
    await iosReviewBackendReady(host, async () =>
      Response.redirect("https://api.example"),
    ),
    false,
  );
  assert.equal(
    await iosReviewBackendReady(host, async (url, options) => {
      assert.equal(url.href, `${host}/api/runtime/ios-review`);
      assert.equal(options.redirect, "error");
      return Response.json({
        channel: "ios-review",
        paymentEnvironment: "sandbox",
      });
    }),
    true,
  );
});

test("the review deployment blocks legacy host and fails closed before forwarding login or checkout", async () => {
  let backendStatus = 503;
  let backendCalls = 0;
  class TestNextResponse extends Response {
    static next() {
      return new TestNextResponse(null);
    }
  }
  const { middleware } = loader(
    {
      process: { env: { ...review, NODE_ENV: "production" } },
      AbortSignal,
      fetch: async () => {
        backendCalls++;
        return new Response(
          JSON.stringify({
            channel: "ios-review",
            paymentEnvironment: "sandbox",
          }),
          {
            status: backendStatus,
            headers: { "Content-Type": "application/json" },
          },
        );
      },
    },
    { "next/server": { NextResponse: TestNextResponse } },
  )("middleware.ts");
  const request = (origin, path) => ({
    url: `${origin}${path}`,
    nextUrl: new URL(path, origin),
  });
  assert.equal(
    (await middleware(request("https://current.example", "/login"))).status,
    404,
  );
  assert.equal(backendCalls, 0);
  assert.equal(
    (
      await middleware(
        request(review.PILLCHAT_IOS_WEB_ORIGIN, "/api/auth/login"),
      )
    ).status,
    503,
  );
  backendStatus = 200;
  assert.equal(
    (
      await middleware(
        request(review.PILLCHAT_IOS_WEB_ORIGIN, "/api/subscription/my"),
      )
    ).status,
    200,
  );
});
