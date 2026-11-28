import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { ForbiddenException, UnauthorizedException, type ExecutionContext } from "@nestjs/common";
import type { Reflector } from "@nestjs/core";
import { AuthGuard } from "./auth.guard";
import type { AuthService } from "./auth.service";

function run(verifyToken: () => Promise<unknown>, authorization = "Bearer token") {
  const request: Record<string, unknown> = { headers: { authorization } };
  const context = {
    getHandler: () => undefined,
    getClass: () => undefined,
    switchToHttp: () => ({ getRequest: () => request }),
  } as unknown as ExecutionContext;
  const reflector = { getAllAndOverride: () => false } as unknown as Reflector;
  const guard = new AuthGuard({ verifyToken } as unknown as AuthService, reflector);
  return { result: guard.canActivate(context), request };
}

describe("AuthGuard", () => {
  it("deja pasar y guarda el usuario en el request", async () => {
    const user = { id: "1" };
    const { result, request } = run(async () => user);
    assert.equal(await result, true);
    assert.equal(request.user, user);
  });

  it("exige el header Authorization", async () => {
    await assert.rejects(run(async () => ({}), "").result, UnauthorizedException);
  });

  it("un 403 de AuthService llega tal cual", async () => {
    const error = new ForbiddenException();
    await assert.rejects(
      run(async () => {
        throw error;
      }).result,
      (thrown: unknown) => thrown === error,
    );
  });

  it("un error de infraestructura no se convierte en 401", async () => {
    const error = new Error("Can't reach database server");
    await assert.rejects(
      run(async () => {
        throw error;
      }).result,
      (thrown: unknown) => thrown === error,
    );
  });
});
