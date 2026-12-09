import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import vm from "node:vm";
import ts from "typescript";

const sourceOrigin = "https://pillchat-tau.vercel.app";
const reviewOrigin = "https://pillchat-ios-review.vercel.app";
const version = "1.0.4";
const environment = {
  NEXT_PUBLIC_IOS_REVIEW_APP_VERSION: version,
  NEXT_PUBLIC_IOS_REVIEW_SOURCE_ORIGIN: sourceOrigin,
  NEXT_PUBLIC_IOS_REVIEW_TARGET_ORIGIN: reviewOrigin,
};
const { outputText } = ts.transpileModule(
  readFileSync(
    new URL("../lib/client/iosReviewEntry.ts", import.meta.url),
    "utf8",
  ),
  { compilerOptions: { module: ts.ModuleKind.CommonJS } },
);

function load(origin, env = environment) {
  const exports = {};
  vm.runInNewContext(outputText, {
    exports,
    URL,
    window: { location: { origin } },
    process: { env },
  });
  return exports;
}

test("only the configured iOS app version opens the isolated review root", () => {
  const { iosReviewEntry, openIosReview } = load(sourceOrigin);
  const opened = [];
  const app = (isApp, isIOS, installedVersion) => ({
    env: { isApp: () => isApp },
    device: { isIOS: () => isIOS },
    app: { getCurrentAppVersion: () => installedVersion },
    navigation: { resetToRoot: (url) => opened.push(url) },
  });
  const entry = iosReviewEntry();
  assert.equal(openIosReview(app(false, true, version), entry), false);
  assert.equal(openIosReview(app(true, false, version), entry), false);
  assert.equal(openIosReview(app(true, true, "1.0.3"), entry), false);
  assert.equal(openIosReview(app(true, true, "1.0.5"), entry), false);
  assert.equal(openIosReview(app(true, true, version), entry), true);
  assert.deepEqual(opened, [reviewOrigin + "/"]);
});

test("missing configuration, preview hosts and unsafe destinations cannot redirect", () => {
  assert.equal(load(sourceOrigin, {}).iosReviewEntry(), undefined);
  assert.equal(load(reviewOrigin).iosReviewEntry(), undefined);
  assert.equal(load("https://preview.vercel.app").iosReviewEntry(), undefined);
  for (const target of [
    "http://pillchat-ios-review.vercel.app",
    reviewOrigin + "/login?token=example",
    sourceOrigin,
  ]) {
    assert.equal(
      load(sourceOrigin, {
        ...environment,
        NEXT_PUBLIC_IOS_REVIEW_TARGET_ORIGIN: target,
      }).iosReviewEntry(),
      undefined,
    );
  }
});

test("production can keep the released iOS build on the production origin", () => {
  const { iosReviewEntry } = load(sourceOrigin, {
    ...environment,
    NEXT_PUBLIC_IOS_REVIEW_ROUTING_ENABLED: "false",
  });
  assert.equal(iosReviewEntry(), undefined);
});
