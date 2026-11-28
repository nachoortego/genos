import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { corsOriginCheck } from "./cors";

function check(allowed: string[], origin: string | undefined) {
  let result: { err: Error | null; allow?: boolean } | undefined;
  corsOriginCheck(allowed)(origin, (err, allow) => {
    result = { err, allow };
  });
  return result;
}

describe("corsOriginCheck", () => {
  it("permite una origin de la lista", () => {
    assert.deepEqual(check(["https://app.example.com"], "https://app.example.com"), {
      err: null,
      allow: true,
    });
  });

  it("permite requests sin Origin (no vienen de un browser)", () => {
    assert.deepEqual(check([], undefined), { err: null, allow: true });
  });

  it("no permite otra origin y no lo trata como un error", () => {
    assert.deepEqual(check(["https://app.example.com"], "https://evil.example"), {
      err: null,
      allow: false,
    });
  });
});
