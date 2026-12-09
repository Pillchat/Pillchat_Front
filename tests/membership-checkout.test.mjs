import assert from "node:assert/strict";
import test from "node:test";
import { loader } from "./helpers/load-ts.mjs";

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

test("enabled membership reads use the existing backend contract and reject invalid purchase IDs", async () => {
  const requests = [];
  const { GET } = loader(
    {},
    {
      "@/constants/membership": { MEMBERSHIP_CHECKOUT_ENABLED: true },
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
  const request = (suffix) => ({
    nextUrl: new URL(`https://pillchat.example/api/subscription/my${suffix}`),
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
  assert.equal(requests.length, 2);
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
  assert.deepEqual(JSON.parse(JSON.stringify(calls)), [
    ["/api/subscription/my", "GET", null],
    ["/api/subscription/my", "GET", { purchaseId: 321 }],
  ]);
});
