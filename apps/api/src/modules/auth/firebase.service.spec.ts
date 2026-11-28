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

  it("en producción sin credenciales no cae al login demo", () => {
    process.env.NODE_ENV = "production";
    delete process.env.ALLOW_DEMO_AUTH;
    assert.throws(() => new FirebaseService().onModuleInit(), /demo auth/);
  });

  it("en producción, ALLOW_DEMO_AUTH=true habilita el login demo", () => {
    process.env.NODE_ENV = "production";
    process.env.ALLOW_DEMO_AUTH = "true";
    const firebase = new FirebaseService();
    firebase.onModuleInit();
    assert.equal(firebase.isEnabled(), false);
  });

  it("en dev el emulador está permitido", () => {
    process.env.NODE_ENV = "development";
    process.env.FIREBASE_AUTH_EMULATOR_HOST = "127.0.0.1:9099";
    const firebase = new FirebaseService();
    firebase.onModuleInit();
    assert.equal(firebase.isEnabled(), false);
  });
});
