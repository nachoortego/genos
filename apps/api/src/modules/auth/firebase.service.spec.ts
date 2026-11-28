import { afterEach, beforeEach, describe, it } from "node:test";
import assert from "node:assert/strict";
import { FirebaseService } from "./firebase.service";

describe("FirebaseService.onModuleInit", () => {
  const original = { ...process.env };

  beforeEach(() => {
    delete process.env.GOOGLE_APPLICATION_CREDENTIALS;
    delete process.env.FIREBASE_AUTH_EMULATOR_HOST;
  });

  afterEach(() => {
    process.env = { ...original };
  });

  it("en producción no arranca con el emulador de Auth configurado", () => {
    process.env.NODE_ENV = "production";
    process.env.FIREBASE_AUTH_EMULATOR_HOST = "127.0.0.1:9099";
    assert.throws(() => new FirebaseService().onModuleInit(), /Auth emulator/);
  });

  it("en dev el emulador está permitido", () => {
    process.env.NODE_ENV = "development";
    process.env.FIREBASE_AUTH_EMULATOR_HOST = "127.0.0.1:9099";
    const firebase = new FirebaseService();
    firebase.onModuleInit();
    assert.equal(firebase.isEnabled(), false);
  });
});
