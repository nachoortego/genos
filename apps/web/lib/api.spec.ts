import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { ApiError, isAuthRejection } from "./api";

describe("isAuthRejection", () => {
  it("un 401 o un 403 de la API rechazan la sesión", () => {
    assert.equal(isAuthRejection(new ApiError("Invalid token", 401)), true);
    assert.equal(
      isAuthRejection(new ApiError("Verify your email", 403, "EMAIL_NOT_VERIFIED")),
      true,
    );
  });

  it("un 429 o un 5xx no cierran la sesión", () => {
    assert.equal(isAuthRejection(new ApiError("Too Many Requests", 429)), false);
    assert.equal(isAuthRejection(new ApiError("Internal server error", 500)), false);
    assert.equal(isAuthRejection(new ApiError("Bad Gateway", 502)), false);
  });

  it("un corte de red no cierra la sesión", () => {
    assert.equal(isAuthRejection(new TypeError("Failed to fetch")), false);
  });
});
