import test from "node:test";
import assert from "node:assert/strict";
import { loader, storage, jwt } from "./helpers/load-ts.mjs";

function client(response) {
  const localStorage = storage();
  const accessToken = jwt("policy-user");
  localStorage.setItem("access_token", accessToken);
  const calls = [];
  const load = loader({
    window: { localStorage, sessionStorage: storage() },
    document: { cookie: `access_token=${accessToken}` },
    fetch: async (url, options) => {
      calls.push({ url, ...options });
      return response.clone();
    },
  });
  return { ...load("lib/client/policyPreferences.ts"), calls };
}

test("missing policy GET and POST endpoints report unavailable without inventing acknowledgement", async () => {
  for (const status of [404, 405]) {
    const api = client(Response.json({ error: "Not Found" }, { status }));
    const updates = [
      { action: "LEARNING_ACK", confirmed: true },
      { action: "UPLOAD_ACK", confirmed: true, hideNotice: true },
      {
        action: "MARKETING",
        marketingPersonalInfo: false,
        marketingPush: false,
        marketingEmail: false,
      },
    ];
    for (const request of [
      () => api.readPolicyPreferences(),
      ...updates.map((data) => () => api.savePolicyPreferences(data)),
    ]) {
      await assert.rejects(request, (error) => {
        assert.equal(error.status, status);
        assert.equal(api.isPolicyApiUnavailable(error), true);
        assert.match(error.message, /지금은 확인 내용을 저장할 수 없어요/);
        assert.doesNotMatch(error.message, /404|Not Found/);
        return true;
      });
    }
    assert.equal(api.calls.length, 4);
    assert.ok(api.calls.every(({ url }) => url === "/api/policy-preferences"));
  }
});

test("authentication, validation and temporary failures retain their actual cause", async () => {
  for (const status of [401, 403, 422, 503]) {
    const api = client(
      Response.json({ code: "ORIGINAL", message: "원래 오류" }, { status }),
    );
    await assert.rejects(
      api.savePolicyPreferences({ action: "LEARNING_ACK", confirmed: true }),
      (error) => {
        assert.equal(api.isPolicyApiUnavailable(error), false);
        assert.equal(error.status, status);
        assert.equal(error.message, "원래 오류");
        return true;
      },
    );
  }
});

test("successful account acknowledgement is returned only from the real API response", async () => {
  const prefs = {
    userId: "policy-user",
    learningAcknowledged: true,
    uploadHideNotice: false,
    marketingPersonalInfo: false,
    marketingPush: false,
    marketingEmail: false,
  };
  const api = client(Response.json(prefs));
  const update = { action: "LEARNING_ACK", confirmed: true };
  assert.deepEqual({ ...(await api.savePolicyPreferences(update)) }, prefs);
  assert.equal(api.calls[0].method, "POST");
  assert.deepEqual(JSON.parse(api.calls[0].body), update);
});

test("policy preferences use the authenticated account and save only selected settings", async () => {
  const calls = [];
  const load = loader(
    {},
    {
      "next/server": { NextRequest: Request, NextResponse: Response },
      "@/lib/server/backendProxy": {
        backendProxy: async (request, path) => {
          calls.push([
            request.method,
            path,
            request.headers.get("authorization"),
            request.method === "PUT" ? await request.json() : null,
          ]);
          return Response.json({
            userId: "321",
            version: "2026-12-06",
            confirmed: [
              "LEARNING_GUIDE",
              ...(path.endsWith("/confirmations") ? ["LEARNING_UPLOAD"] : []),
            ],
            marketing: {
              privacyAgreed: true,
              pushAgreed: false,
              emailAgreed: true,
            },
          });
        },
      },
    },
  );
  const route = load("app/api/policy-preferences/route.ts");
  const request = (body) =>
    new Request("https://pillchat.test/api/policy-preferences", {
      method: body ? "POST" : "GET",
      headers: {
        authorization: "Bearer fixture",
        "Content-Type": "application/json",
      },
      body: body ? JSON.stringify(body) : undefined,
    });
  const loaded = await (await route.GET(request())).json();
  assert.equal(loaded.userId, "321");
  assert.equal(loaded.learningAcknowledged, true);
  assert.equal(loaded.marketingEmail, true);
  const once = { action: "UPLOAD_ACK", confirmed: true, hideNotice: false };
  assert.equal(
    (await (await route.POST(request(once))).json()).uploadHideNotice,
    false,
  );
  assert.equal(
    (await (await route.POST(request({ ...once, hideNotice: true }))).json())
      .uploadHideNotice,
    true,
  );
  await route.POST(
    request({
      action: "MARKETING",
      marketingPersonalInfo: true,
      marketingPush: false,
      marketingEmail: true,
    }),
  );
  assert.deepEqual(calls, [
    ["GET", "/api/account-policy", "Bearer fixture", null],
    ["GET", "/api/account-policy", "Bearer fixture", null],
    [
      "PUT",
      "/api/account-policy/confirmations",
      "Bearer fixture",
      { version: "2026-12-06", notice: "LEARNING_UPLOAD" },
    ],
    [
      "PUT",
      "/api/account-policy/marketing",
      "Bearer fixture",
      {
        version: "2026-12-06",
        marketing: {
          privacyAgreed: true,
          pushAgreed: false,
          emailAgreed: true,
        },
      },
    ],
  ]);
});
