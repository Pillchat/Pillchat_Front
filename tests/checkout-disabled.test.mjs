import assert from "node:assert/strict";
import test from "node:test";
import { loader } from "./helpers/load-ts.mjs";

test("disabled checkout URLs redirect before authentication, including stale deep links", () => {
  const { middleware } = loader(
    {},
    {
      "./constants/membership": { MEMBERSHIP_CHECKOUT_ENABLED: false },
      "next/server": {
        NextResponse: {
          redirect: (url) => ({ destination: String(url) }),
          next: () => ({ headers: new Headers() }),
        },
      },
    },
  )("middleware.ts");
  for (const path of [
    "/membership",
    "/membership/",
    "/membership/checkout",
    "/membership?purchaseId=321",
  ]) {
    const url = new URL(path, "https://pillchat.example");
    for (const token of [undefined, { value: "existing-session" }]) {
      assert.equal(
        middleware({
          nextUrl: url,
          url: url.href,
          cookies: { get: () => token },
        }).destination,
        "https://pillchat.example/mypage",
      );
    }
  }
});

test("disabled checkout page redirects without rendering checkout", () => {
  const { default: Page } = loader(
    {},
    {
      "@/constants/membership": { MEMBERSHIP_CHECKOUT_ENABLED: false },
      "./_components/MembershipCheckout": () => {
        throw new Error("Disabled checkout must not render");
      },
      "next/navigation": {
        redirect: (path) => {
          throw new Error(`REDIRECT:${path}`);
        },
      },
    },
  )("app/(setting)/membership/page.tsx");
  assert.throws(() => Page(), /REDIRECT:\/mypage/);
});

test("subscription API never forwards a product lookup or purchase confirmation", async () => {
  let forwarded = 0;
  const { GET } = loader(
    {},
    {
      "@/constants/membership": { MEMBERSHIP_CHECKOUT_ENABLED: false },
      "next/server": {
        NextResponse: { json: (body, options) => Response.json(body, options) },
      },
      "@/lib/server/backendProxy": {
        backendProxy: () => {
          forwarded++;
          throw new Error("Checkout must not reach the backend");
        },
      },
    },
  )("app/api/subscription/my/route.ts");
  for (const suffix of ["", "?purchaseId=321"]) {
    const response = await GET(
      new Request(`https://pillchat.example/api/subscription/my${suffix}`),
    );
    assert.equal(response.status, 404);
    assert.equal(response.headers.get("cache-control"), "no-store");
    assert.equal((await response.json()).code, "MEMBERSHIP_CHECKOUT_DISABLED");
  }
  assert.equal(forwarded, 0);
});
