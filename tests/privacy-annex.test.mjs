import assert from "node:assert/strict";
import test from "node:test";
import { loader } from "./helpers/load-ts.mjs";

const { parsePrivacyAnnex } = loader()("lib/server/privacyAnnex.ts");
const fixture = {
  processor: "검증용 업체",
  data: "테스트 문서",
  purpose: "개발 검증",
  countries: "대한민국",
  retention: "테스트 세션 동안",
  deletion: "테스트 종료 즉시",
};

test("privacy annex publication requires each field of every entry", () => {
  for (const value of [undefined, "not-json", "[]", "{}", "[null]"]) {
    assert.equal(parsePrivacyAnnex(value), null);
  }
  for (const invalid of ["", "추후 기재", "확인 중", null]) {
    assert.equal(
      parsePrivacyAnnex(
        JSON.stringify([fixture, { ...fixture, retention: invalid }]),
      ),
      null,
    );
  }
  const approved = parsePrivacyAnnex(JSON.stringify([fixture]));
  assert.equal(JSON.stringify(approved), JSON.stringify([fixture]));
});
