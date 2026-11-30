import assert from "node:assert/strict";
import test from "node:test";
import { loader } from "./helpers/load-ts.mjs";

function directory(phase, args = [], env = {}) {
  const config = loader({ process: { argv: ["node", "next", ...args], env } })(
    "next.config.ts",
  ).default;
  return config(phase).distDir;
}

test("development servers and production builds have independent chunk directories", () => {
  assert.equal(directory("phase-development-server"), ".next-dev");
  assert.equal(
    directory("phase-development-server", ["dev", "--port", "3002"]),
    ".next-dev",
  );
  assert.equal(
    directory("phase-production-build", ["build"], { PORT: "3002" }),
    ".next",
  );
});
