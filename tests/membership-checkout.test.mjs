import assert from "node:assert/strict";
import test from "node:test";
import { loader } from "./helpers/load-ts.mjs";

test("the iOS checkout normalizes catalog IDs in both store environments", async () => {
  const url = "https://app.nachocode.io/api/iap/product";
  const product = "pass-15";
  const userId = "test-user";
  const checkoutBody = {
    os: "ios",
    environment: "production",
    appUserId: userId,
    nachoProductId: product,
  };
  const account = {
    data: {
      appId: "1234",
      iapLogId: "987",
      productId: "pillchat.pass15d",
      productType: "consumable",
    },
  };

  for (const [detectedIos, os, environment, expected] of [
    [true, "ios", "production", 1234],
    [false, "ios", "production", 1234],
    [false, "android", "production", "1234"],
    [true, "ios", "sandbox", 1234],
  ]) {
    const originalFetch = async () => Response.json(account);
    const window = { fetch: originalFetch };
    const { purchaseWithNachocode } = loader({ window })(
      "lib/client/nachocodePurchase.ts",
    );
    const sdk = {
      device: detectedIos ? { isIOS: () => true } : undefined,
      iap: {
        async purchase(key, user, callback) {
          assert.equal(key, product);
          assert.equal(user, userId);
          for (const [destination, body] of [
            ["/api/subscription/my", checkoutBody],
            [url, { ...checkoutBody, appUserId: "different-user" }],
            [url, "{"],
          ]) {
            const response = await window.fetch(destination, {
              method: "POST",
              body: typeof body === "string" ? body : JSON.stringify(body),
            });
            assert.deepEqual(await response.json(), account);
          }
          const response = await window.fetch(url, {
            method: "POST",
            body: JSON.stringify({ ...checkoutBody, os, environment }),
          });
          if (expected === 1234) assert.equal(window.fetch, originalFetch);
          assert.deepEqual(await response.json(), {
            data: {
              ...account.data,
              appId: expected,
              iapLogId: expected === 1234 ? 987 : "987",
            },
          });
          callback({ os, status: { success: false } });
        },
      },
    };

    const { iosFailure } = await purchaseWithNachocode(sdk, product, userId);
    assert.equal(
      iosFailure,
      expected === 1234
        ? "IAP-IOS-NATIVE-RESULT"
        : os === "ios"
          ? "IAP-IOS-CATALOG-UNSEEN"
          : undefined,
    );
    assert.equal(window.fetch, originalFetch);
    sdk.iap.purchase = () => {
      throw new Error("SDK unavailable");
    };
    await assert.rejects(
      purchaseWithNachocode(sdk, product, userId),
      /SDK unavailable/,
    );
    assert.equal(window.fetch, originalFetch);
  }
});

test("iOS checkout keeps native request and App Store product failures distinct", async () => {
  const { purchaseWithNachocode } = loader({ window: { fetch } })(
    "lib/client/nachocodePurchase.ts",
  );
  for (const [message, code] of [
    ["Invalid purchase data", "IAP-IOS-NATIVE-REQUEST"],
    ["Product not found.", "IAP-IOS-STORE-PRODUCT"],
    [
      "In app purchase is still processing. Please try again later.",
      "IAP-IOS-PREVIOUS-REQUEST",
    ],
    ["Account-specific failure details", "IAP-IOS-CATALOG-UNSEEN"],
    [123, "IAP-IOS-CATALOG-UNSEEN"],
  ]) {
    const sdk = {
      iap: {
        async purchase(_key, _user, callback) {
          callback({
            os: "ios",
            status: { success: false, error: { message } },
          });
        },
      },
    };
    const { iosFailure } = await purchaseWithNachocode(
      sdk,
      "pass-15",
      "test-user",
    );
    assert.equal(iosFailure, code);
  }
});

test("checkout preserves structured errors before either native bridge loses them", async () => {
  const window = {
    fetch: async () =>
      Response.json({
        data: {
          appId: "1234",
          iapLogId: 987,
          productId: "pass15",
          productType: "consumable",
        },
      }),
  };
  const { purchaseWithNachocode } = loader({ window })(
    "lib/client/nachocodePurchase.ts",
  );
  for (const [os, nativeEvent, expected] of [
    ["ios", { errorCode: "ERR-NNI-MET-02" }, "ERR-NNI-MET-02"],
    ["ios", { data: { errorCode: "ERR-NNI-ILA-21" } }, "ERR-NNI-ILA-21"],
    ["android", { statusCode: "ERR-NNA-ILA-12" }, "ERR-NNA-ILA-12"],
    ["android", { data: { errorCode: "arbitrary user data" } }, undefined],
  ]) {
    const forwarded = [];
    const originalCallback = (payload) => forwarded.push(payload);
    const sdk = {
      native: { handleCallback: originalCallback },
      iap: {
        async purchase(key, user, callback) {
          const response = await window.fetch(
            "https://app.nachocode.io/api/iap/product",
            {
              method: "POST",
              body: JSON.stringify({
                os,
                environment: "production",
                appUserId: user,
                nachoProductId: key,
              }),
            },
          );
          await response.json();
          const payload = JSON.stringify({
            method: "iapPurchase",
            ...nativeEvent,
          });
          sdk.native.handleCallback("malformed");
          sdk.native.handleCallback('{"method":"init"}');
          sdk.native.handleCallback(payload);
          assert.deepEqual(forwarded, [
            "malformed",
            '{"method":"init"}',
            payload,
          ]);
          callback({ status: { success: false } });
        },
      },
    };
    const attempt = await purchaseWithNachocode(sdk, "pass-15", "test-user");
    assert.equal(attempt.nativeFailure?.code, expected);
    assert.equal(sdk.native.handleCallback, originalCallback);
    assert.equal(attempt.result.status.success, false);
    assert.equal(sdk.native.handleCallback, originalCallback);
  }
});

test("a missing native response releases the screen, and a late callback cannot unlock a newer attempt", async () => {
  let timeout;
  const callbacks = [];
  const window = { fetch };
  const { purchaseWithNachocode } = loader({
    window,
    setTimeout(fn) {
      timeout = fn;
      return 1;
    },
    clearTimeout() {},
  })("lib/client/nachocodePurchase.ts");
  const originalCallback = () => {};
  const sdk = {
    native: { handleCallback: originalCallback },
    iap: {
      async purchase(_key, _user, callback) {
        callbacks.push(callback);
      },
    },
  };
  const purchase = () => purchaseWithNachocode(sdk, "pass-15", "user-1");
  const first = purchase();
  await assert.rejects(purchase(), /still processing/);
  timeout();
  await assert.rejects(first, /No response/);
  assert.equal(window.fetch, fetch);
  assert.equal(sdk.native.handleCallback, originalCallback);

  const next = purchase();
  await Promise.resolve();
  callbacks[0]({ status: { success: true }, purchaseId: 100 });
  await assert.rejects(purchase(), /still processing/);
  callbacks[1]({ status: { success: false } });
  assert.equal((await next).result.status.success, false);

  const malformed = purchase();
  await Promise.resolve();
  callbacks[2](null);
  await assert.rejects(malformed, /Invalid native purchase result/);
  assert.equal(sdk.native.handleCallback, originalCallback);
});

test("only a valid unexpired pass blocks a new checkout", () => {
  const { isMembershipActive, membershipEndTime } = loader(
    {},
    {
      "@/lib/client/fetch": { fetchAPI() {} },
    },
  )("lib/client/membership.ts");
  const now = Date.parse("2026-12-04T00:00:00Z");
  assert.equal(membershipEndTime("2026-12-04T09:00:00"), now);
  assert.equal(membershipEndTime("2026-12-04T00:00:00Z"), now);
  assert.equal(
    isMembershipActive({ passDays: 30, endDate: "2026-12-05T00:00:00Z" }, now),
    true,
  );
  for (const membership of [
    undefined,
    {},
    { passDays: null, endDate: "2099-01-01" },
    { passDays: -1, endDate: "2099-01-01" },
    { passDays: 15, endDate: "invalid" },
    { passDays: 15, endDate: "2026-12-04T00:00:00Z" },
    { passDays: 15, endDate: "2026-12-04T09:00:00" },
  ]) {
    assert.equal(isMembershipActive(membership, now), false);
  }
});

test("checkout is visible locally, opt-in for release builds, and can be explicitly disabled", () => {
  const enabled = (env) =>
    loader({ process: { env } })("constants/membership.ts")
      .MEMBERSHIP_CHECKOUT_ENABLED;
  assert.equal(enabled({ NODE_ENV: "development" }), true);
  assert.equal(enabled({ NODE_ENV: "production" }), false);
  assert.equal(
    enabled({
      NODE_ENV: "development",
      NEXT_PUBLIC_MEMBERSHIP_CHECKOUT_ENABLED: "false",
    }),
    false,
  );
  assert.equal(
    enabled({
      NODE_ENV: "production",
      NEXT_PUBLIC_MEMBERSHIP_CHECKOUT_ENABLED: "true",
    }),
    true,
  );
});

test("enabled checkout still requires authentication and preserves the return path", () => {
  const { middleware } = loader(
    {},
    {
      "./constants/membership": { MEMBERSHIP_CHECKOUT_ENABLED: true },
      "next/server": {
        NextResponse: {
          redirect: (url) => ({ destination: String(url) }),
          next: () => ({ allowed: true, headers: new Headers() }),
        },
      },
    },
  )("middleware.ts");
  const url = new URL("https://pillchat.example/membership");
  const request = {
    nextUrl: url,
    url: url.href,
    cookies: { get: () => undefined },
  };
  assert.match(
    middleware(request).destination,
    /\/login\?returnTo=%2Fmembership$/,
  );
  assert.equal(
    middleware({ ...request, cookies: { get: () => ({ value: "session" }) } })
      .allowed,
    true,
  );
});

test("in sandbox only the authenticated approved account can look up a pass or confirm a purchase", async () => {
  const requests = [];
  const { GET } = loader(
    {
      process: {
        env: {
          NEXT_PUBLIC_NACHOCODE_SANDBOX: "true",
          MEMBERSHIP_CHECKOUT_ALLOWED_EMAIL: "approved@example.test",
        },
      },
    },
    {
      "@/constants/membership": { MEMBERSHIP_CHECKOUT_ENABLED: true },
      "@/lib/server/fetch": {
        serverFetch: async (path, { request }) => {
          assert.equal(path, "/api/profile/me");
          switch (request.headers.get("authorization")) {
            case "Bearer approved-test-token":
              return { id: 42, email: "Approved@example.test" };
            case "Bearer other-test-token":
              return { id: 43, email: "other@example.test" };
            default:
              throw new Error("No authenticated profile");
          }
        },
      },
      "next/server": {
        NextResponse: { json: (body, options) => Response.json(body, options) },
      },
      "@/lib/server/backendProxy": {
        backendProxy: (request) => {
          requests.push(request);
          return Response.json({ planName: "필챗 패스" });
        },
      },
    },
  )("app/api/subscription/my/route.ts");
  const request = (suffix, token = "approved-test-token") => ({
    nextUrl: new URL(`https://pillchat.example/api/subscription/my${suffix}`),
    headers: new Headers({ authorization: `Bearer ${token}` }),
  });
  const read = request("");
  const confirm = request("?purchaseId=321");
  await GET(read);
  await GET(confirm);
  assert.equal(requests[0], read);
  assert.equal(requests[1], confirm);
  for (const id of ["", "0", "-1", "1.5", "abc", "9007199254740992"]) {
    const response = await GET(request(`?purchaseId=${id}`));
    assert.equal(response.status, 400);
  }
  for (const token of ["other-test-token", "forged-test-token"]) {
    const response = await GET(
      request("?purchaseId=321&email=approved@example.test", token),
    );
    assert.equal(response.status, 404);
    assert.equal(response.headers.get("cache-control"), "no-store");
    assert.equal((await response.json()).code, "MEMBERSHIP_CHECKOUT_DISABLED");
  }
  assert.equal(requests.length, 2);
});

test("the authenticated profile returns an account-bound checkout permission", async () => {
  for (const [configuredEmail, accountEmail, allowed] of [
    ["approved@example.test", "Approved@example.test", true],
    ["approved@example.test", "other@example.test", false],
    ["", "", false],
  ]) {
    const { GET } = loader(
      {
        process: {
          env: {
            NEXT_PUBLIC_NACHOCODE_SANDBOX: "true",
            MEMBERSHIP_CHECKOUT_ALLOWED_EMAIL: configuredEmail,
          },
        },
      },
      {
        "@/constants/membership": { MEMBERSHIP_CHECKOUT_ENABLED: true },
        "@/lib/server/fetch": {
          serverFetch: async () => ({ id: 42, email: accountEmail }),
        },
        "next/server": {
          NextResponse: {
            json: (body, options) => Response.json(body, options),
          },
        },
      },
    )("app/api/auth/inquiry-myprofile/route.ts");
    const response = await GET(
      new Request("https://pillchat.example/api/auth/inquiry-myprofile"),
    );
    assert.equal(response.headers.get("cache-control"), "no-store");
    assert.equal((await response.json()).membershipCheckoutAllowed, allowed);
  }
});

test("production menu and purchase confirmation use the authenticated profile ID", async () => {
  for (const [profile, allowedEmail, allowed] of [
    [{ id: 43, email: "other@example.test" }, "tester@example.test", true],
    [{ id: 44 }, undefined, true],
    [null, undefined, false],
    [{ email: "tester@example.test" }, "tester@example.test", false],
    [{ id: 0 }, undefined, false],
    [{ id: -1 }, undefined, false],
    [{ id: 1.5 }, undefined, false],
    [{ id: "invalid" }, undefined, false],
  ]) {
    const load = loader(
      {
        process: {
          env: {
            NODE_ENV: "production",
            NEXT_PUBLIC_MEMBERSHIP_CHECKOUT_ENABLED: "true",
            MEMBERSHIP_CHECKOUT_ALLOWED_EMAIL: allowedEmail,
          },
        },
      },
      {
        "@/lib/server/fetch": { serverFetch: async () => profile },
        "next/server": { NextResponse: { json: Response.json.bind(Response) } },
        "@/lib/server/backendProxy": {
          backendProxy: () => Response.json({ purchaseStatus: "SUCCESS" }),
        },
      },
    );
    const menu = await load("app/api/auth/inquiry-myprofile/route.ts").GET({});
    assert.equal((await menu.json()).membershipCheckoutAllowed, allowed);
    const { GET } = load("app/api/subscription/my/route.ts");
    for (const suffix of ["", "?purchaseId=321"]) {
      const nextUrl = new URL(
        "https://pillchat.example/api/subscription/my" + suffix,
      );
      assert.equal((await GET({ nextUrl })).status, allowed ? 200 : 404);
    }
  }
});

test("membership client preserves purchase confirmation query parameters", async () => {
  const calls = [];
  const { readMembership } = loader(
    {},
    {
      "@/lib/client/fetch": {
        fetchAPI: (...args) => {
          calls.push(args);
          return Promise.resolve({});
        },
      },
    },
  )("lib/client/membership.ts");
  await readMembership();
  await readMembership(321);
  await readMembership(undefined, true);
  await readMembership(487, true);
  assert.deepEqual(JSON.parse(JSON.stringify(calls)), [
    ["/api/subscription/my", "GET", null],
    ["/api/subscription/my", "GET", { purchaseId: 321 }],
    ["/api/subscription/my", "GET", { playTest: true }],
    ["/api/subscription/my", "GET", { purchaseId: 487, playTest: true }],
  ]);
});
