import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { ForbiddenException, UnauthorizedException } from "@nestjs/common";
import type { ConfigService } from "@nestjs/config";
import type { JwtService } from "@nestjs/jwt";
import { Prisma, type User } from "@prisma/client";
import type { PrismaService } from "../../prisma/prisma.service";
import { AuthService, parseEmailList } from "./auth.service";
import type { FirebaseIdentity, FirebaseService } from "./firebase.service";

// Tabla `users` en memoria con lo justo que usa AuthService.
function fakePrisma(rows: User[], opts: { failFirstCreate?: User } = {}) {
  let failCreate = opts.failFirstCreate;
  const match = (where: Partial<User>) =>
    rows.find((u) =>
      Object.entries(where).every(([k, v]) => u[k as keyof User] === v && v !== undefined),
    ) ?? null;

  return {
    user: {
      findUnique: async ({ where }: { where: Partial<User> }) => match(where),
      update: async ({ where, data }: { where: { id: string }; data: Partial<User> }) => {
        const row = rows.find((u) => u.id === where.id)!;
        Object.assign(row, data);
        return row;
      },
      create: async ({ data }: { data: Partial<User> }) => {
        if (failCreate) {
          // Simula que otra request creó la fila entre el findUnique y el create.
          rows.push(failCreate);
          failCreate = undefined;
          throw new Prisma.PrismaClientKnownRequestError("Unique constraint failed", {
            code: "P2002",
            clientVersion: "test",
          });
        }
        const row = user({ ...data, id: `id-${rows.length + 1}` });
        rows.push(row);
        return row;
      },
    },
  };
}

function user(data: Partial<User>): User {
  return {
    id: "id-1",
    email: "x@example.com",
    password: null,
    firebaseUid: null,
    name: null,
    role: "user",
    createdAt: new Date(),
    updatedAt: new Date(),
    ...data,
  };
}

function service(rows: User[], adminEmails = "", opts = {}) {
  const prisma = fakePrisma(rows, opts) as unknown as PrismaService;
  const config = { get: () => adminEmails } as unknown as ConfigService;
  return new AuthService(prisma, {} as JwtService, {} as FirebaseService, config);
}

const identity = (data: Partial<FirebaseIdentity> = {}): FirebaseIdentity => ({
  uid: "fb-1",
  email: "ana@example.com",
  emailVerified: true,
  name: "Ana",
  ...data,
});

async function rejectsWithCode(promise: Promise<unknown>, code: string) {
  await assert.rejects(promise, (error: unknown) => {
    assert.ok(error instanceof ForbiddenException);
    assert.equal((error.getResponse() as { code: string }).code, code);
    return true;
  });
}

describe("AuthService.resolveFirebaseUser", () => {
  it("crea el usuario en el primer login con rol user", async () => {
    const rows: User[] = [];
    const created = await service(rows).resolveFirebaseUser(identity());

    assert.equal(rows.length, 1);
    assert.equal(created.email, "ana@example.com");
    assert.equal(created.firebaseUid, "fb-1");
    assert.equal(created.role, "user");
  });

  it("crea como admin a un email de ADMIN_EMAILS", async () => {
    const created = await service([], " Otro@x.com, ANA@example.com ").resolveFirebaseUser(
      identity(),
    );
    assert.equal(created.role, "admin");
  });

  it("devuelve el usuario ya vinculado por uid con el rol de la base", async () => {
    const rows = [user({ firebaseUid: "fb-1", email: "ana@example.com", role: "editor" })];
    const found = await service(rows, "ana@example.com").resolveFirebaseUser(identity());

    assert.equal(found.role, "editor");
    assert.equal(rows.length, 1);
  });

  it("vincula por email una fila sin uid y conserva su rol", async () => {
    const rows = [user({ email: "ana@example.com", role: "admin" })];
    const found = await service(rows).resolveFirebaseUser(identity());

    assert.equal(found.firebaseUid, "fb-1");
    assert.equal(found.role, "admin");
    assert.equal(rows.length, 1);
  });

  it("rechaza un email sin verificar sin crear ni vincular nada", async () => {
    const rows = [user({ email: "ana@example.com", role: "admin" })];
    await rejectsWithCode(
      service(rows).resolveFirebaseUser(identity({ emailVerified: false })),
      "EMAIL_NOT_VERIFIED",
    );
    assert.equal(rows[0].firebaseUid, null);
    assert.equal(rows.length, 1);
  });

  it("rechaza una identidad sin email", async () => {
    await rejectsWithCode(
      service([]).resolveFirebaseUser(identity({ email: null })),
      "EMAIL_NOT_VERIFIED",
    );
  });

  it("no revincula un email que ya tiene otro uid", async () => {
    const rows = [user({ email: "ana@example.com", firebaseUid: "fb-viejo" })];
    await rejectsWithCode(
      service(rows).resolveFirebaseUser(identity()),
      "EMAIL_LINKED_TO_OTHER_ACCOUNT",
    );
    assert.equal(rows[0].firebaseUid, "fb-viejo");
  });

  it("si otra request lo creó en paralelo, devuelve esa fila", async () => {
    const rows: User[] = [];
    const concurrent = user({ id: "id-otra", email: "ana@example.com", firebaseUid: "fb-1" });
    const found = await service(rows, "", { failFirstCreate: concurrent }).resolveFirebaseUser(
      identity(),
    );
    assert.equal(found.id, "id-otra");
  });
});

const firebaseWith = (verifyIdToken: () => Promise<FirebaseIdentity>) =>
  ({ isEnabled: () => true, verifyIdToken }) as unknown as FirebaseService;
const jwtWith = (verify: () => unknown) => ({ verify }) as unknown as JwtService;

describe("AuthService.verifyToken", () => {
  const config = { get: () => "" } as unknown as ConfigService;
  const dbError = new Error("Can't reach database server");
  const prismaDown = {
    user: {
      findUnique: async () => {
        throw dbError;
      },
    },
  } as unknown as PrismaService;

  const demoFirebase = { isEnabled: () => false } as unknown as FirebaseService;

  it("Firebase: un token rechazado es un 401", async () => {
    const firebase = firebaseWith(async () => {
      throw new Error("auth/id-token-expired");
    });
    const auth = new AuthService(prismaDown, {} as JwtService, firebase, config);
    await assert.rejects(auth.verifyToken("x"), UnauthorizedException);
  });

  it("Firebase: con el token válido, un error de la base no es un 401", async () => {
    const firebase = firebaseWith(async () => identity());
    const auth = new AuthService(prismaDown, {} as JwtService, firebase, config);
    await assert.rejects(auth.verifyToken("x"), (error: unknown) => error === dbError);
  });

  it("demo: un JWT inválido es un 401", async () => {
    const jwt = jwtWith(() => {
      throw new Error("invalid signature");
    });
    const auth = new AuthService(prismaDown, jwt, demoFirebase, config);
    await assert.rejects(auth.verifyToken("x"), UnauthorizedException);
  });

  it("demo: con el JWT válido, un error de la base no es un 401", async () => {
    const jwt = jwtWith(() => ({ sub: "1" }));
    const auth = new AuthService(prismaDown, jwt, demoFirebase, config);
    await assert.rejects(auth.verifyToken("x"), (error: unknown) => error === dbError);
  });
});

describe("parseEmailList", () => {
  it("normaliza mayúsculas y espacios e ignora vacíos", () => {
    assert.deepEqual([...parseEmailList(" A@x.com,,b@y.com ")], ["a@x.com", "b@y.com"]);
    assert.equal(parseEmailList(undefined).size, 0);
  });
});
