import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { BadRequestException, NotFoundException } from "@nestjs/common";
import type { PrismaService } from "../../prisma/prisma.service";
import { CamposService } from "./campos.service";

type Rinde = {
  id: string;
  campoId: string;
  campana: string;
  epoca: "primera" | "segunda";
  rindeKgHa: number;
};
type Row = {
  id: string;
  userId: string;
  nombre: string;
  lat: number;
  lon: number;
  createdAt: Date;
  updatedAt: Date;
};

// Tablas `campos` y `rindes_campo` en memoria con lo justo que usa CamposService.
function fakePrisma() {
  const campos: Row[] = [];
  let rindes: Rinde[] = [];
  let seq = 0;
  const withRindes = (c: Row) => ({ ...c, rindes: rindes.filter((r) => r.campoId === c.id) });
  const addRindes = (campoId: string, create: Omit<Rinde, "id" | "campoId">[]) => {
    for (const r of create) rindes.push({ ...r, id: `r${++seq}`, campoId });
  };

  const client = {
    campo: {
      findMany: async ({ where }: { where: { userId: string } }) =>
        campos.filter((c) => c.userId === where.userId).map(withRindes),
      findFirst: async ({ where }: { where: { id: string; userId: string } }) => {
        const c = campos.find((x) => x.id === where.id && x.userId === where.userId);
        return c ? withRindes(c) : null;
      },
      create: async ({
        data,
      }: {
        data: Omit<Row, "id" | "createdAt" | "updatedAt"> & { rindes: { create: Rinde[] } };
      }) => {
        const { rindes: nested, ...rest } = data;
        const row: Row = { ...rest, id: `c${++seq}`, createdAt: new Date(), updatedAt: new Date() };
        campos.push(row);
        addRindes(row.id, nested.create);
        return withRindes(row);
      },
      update: async ({
        where,
        data,
      }: {
        where: { id: string };
        data: Partial<Row> & { rindes: { create: Rinde[] } };
      }) => {
        const row = campos.find((c) => c.id === where.id)!;
        const { rindes: nested, ...rest } = data;
        Object.assign(row, rest, { updatedAt: new Date() });
        addRindes(row.id, nested.create);
        return withRindes(row);
      },
      delete: async ({ where }: { where: { id: string } }) => {
        campos.splice(
          campos.findIndex((c) => c.id === where.id),
          1,
        );
        rindes = rindes.filter((r) => r.campoId !== where.id);
      },
    },
    rindeCampo: {
      deleteMany: async ({ where }: { where: { campoId: string } }) => {
        rindes = rindes.filter((r) => r.campoId !== where.campoId);
      },
    },
    $transaction: async <T>(fn: (tx: unknown) => Promise<T>) => fn(client),
  };
  return client;
}

const input = {
  nombre: "  Lote 4  ",
  lat: -33.9,
  lon: -60.6,
  rindes: [
    { campana: "2022/23", epoca: "primera" as const, rindeKgHa: 2100 },
    { campana: "2023/24", epoca: "primera" as const, rindeKgHa: 3900 },
  ],
};

function service() {
  return new CamposService(fakePrisma() as unknown as PrismaService);
}

describe("CamposService", () => {
  it("crea el campo con sus rindes ordenados y el nombre sin espacios de más", async () => {
    const campo = await service().create("u1", input);
    assert.equal(campo.nombre, "Lote 4");
    assert.deepEqual(
      campo.rindes.map((r) => r.campana),
      ["2023/24", "2022/23"],
    );
  });

  it("cada usuario ve sólo sus campos", async () => {
    const s = service();
    await s.create("u1", input);
    await s.create("u2", { ...input, nombre: "Otro" });
    assert.deepEqual(
      (await s.list("u1")).map((c) => c.nombre),
      ["Lote 4"],
    );
  });

  it("el campo de otro usuario responde 404 al leer, editar y borrar", async () => {
    const s = service();
    const ajeno = await s.create("u2", input);
    await assert.rejects(s.get("u1", ajeno.id), NotFoundException);
    await assert.rejects(s.update("u1", ajeno.id, input), NotFoundException);
    await assert.rejects(s.remove("u1", ajeno.id), NotFoundException);
    assert.equal((await s.get("u2", ajeno.id)).id, ajeno.id);
  });

  it("editar reemplaza todos los rindes", async () => {
    const s = service();
    const campo = await s.create("u1", input);
    const editado = await s.update("u1", campo.id, {
      ...input,
      rindes: [{ campana: "2024/25", epoca: "segunda", rindeKgHa: 2800 }],
    });
    assert.deepEqual(editado.rindes, [{ campana: "2024/25", epoca: "segunda", rindeKgHa: 2800 }]);
  });

  it("rechaza una campaña repetida en la misma época", async () => {
    await assert.rejects(
      service().create("u1", { ...input, rindes: [input.rindes[0], input.rindes[0]] }),
      BadRequestException,
    );
  });
});
