import test from "node:test";
import assert from "node:assert/strict";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { loader } from "./helpers/load-ts.mjs";
const load = loader();
const { policyVersionFor, POLICY_VERSION } = load("lib/legal/policy.ts");
const { validSignupConsents, emptySignupConsents } = load(
  "lib/legal/consents.ts",
);
test("signup always uses revised policies and mypage switches at midnight Seoul", () => {
  const before = Date.parse("2026-12-05T14:59:59.999Z");
  assert.equal(policyVersionFor("signup", before), POLICY_VERSION);
  assert.equal(policyVersionFor("mypage", before), "2026-02-09");
  assert.equal(policyVersionFor("mypage", before + 1), POLICY_VERSION);
});
test("all required consent is necessary while all optional consent may be refused", () => {
  const consent = {
    ...emptySignupConsents(),
    age14: true,
    terms: true,
    privacy: true,
  };
  assert.equal(validSignupConsents(consent), true);
  for (const key of ["age14", "terms", "privacy"])
    assert.equal(validSignupConsents({ ...consent, [key]: false }), false);
  assert.equal(
    validSignupConsents({ ...consent, version: "2026-02-09" }),
    false,
  );
  assert.equal(validSignupConsents({ ...consent, marketingPush: true }), false);
  assert.equal(
    validSignupConsents({ ...consent, marketingEmail: true }),
    false,
  );
  assert.equal(
    validSignupConsents({
      ...consent,
      marketingPersonalInfo: true,
      marketingPush: true,
    }),
    true,
  );
});
test("legal renderer preserves bold email links and escapes untrusted markup", () => {
  const { LegalContent } = load("components/legal/LegalContent.tsx");
  const html = renderToStaticMarkup(
    React.createElement(LegalContent, {
      content:
        "문의: [**help@example.com**](mailto:help@example.com)\n\n<script>no</script>",
    }),
  );
  assert.match(html, /href="mailto:help@example.com"/);
  assert.match(html, /<strong[^>]*>help@example.com<\/strong>/);
  assert.doesNotMatch(html, /<script>/);
});

test("production privacy does not offer a link to the unpublished annex", async () => {
  const production = loader(
    { process: { env: { NODE_ENV: "production" } } },
    {
      "next/navigation": {
        notFound() {
          throw new Error("NOT_FOUND");
        },
      },
      "next/link": ({ children, ...props }) =>
        React.createElement("a", props, children),
      "@/components/molecules/CustomHeader": { CustomHeader: () => null },
    },
  );
  const page = production("app/(setting)/legal/[document]/page.tsx").default;
  const html = renderToStaticMarkup(
    await page({
      params: Promise.resolve({ document: "privacy" }),
      searchParams: Promise.resolve({ version: POLICY_VERSION }),
    }),
  );
  assert.doesNotMatch(html, /href="\/legal\/privacy-annex"/);
  const annex = production(
    "app/(setting)/legal/privacy-annex/page.tsx",
  ).default;
  assert.throws(() => annex(), /NOT_FOUND/);
});
