import test from "node:test";
import assert from "node:assert/strict";
import { loader, storage, jwt } from "./helpers/load-ts.mjs";

function client(response) {
  const localStorage = storage();
  localStorage.setItem("access_token", jwt("policy-user"));
  const calls = [];
  const load = loader({
    window: { localStorage, sessionStorage: storage() },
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
