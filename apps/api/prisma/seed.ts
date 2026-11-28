// Seed de desarrollo: crea los usuarios del login demo. Es idempotente (upsert
// por email) y no corre con NODE_ENV=production, que es como corren los dos
// ambientes del VPS. Lo corre el compose de dev al levantar la API; a mano:
// `pnpm --filter @boilerplate/api db:seed`.
import { PrismaClient, type Epoca } from "@prisma/client";
import * as bcrypt from "bcryptjs";

const DEMO_USERS = [
  { email: "admin@admin.com", password: "admin123", name: "Admin", role: "admin" },
  { email: "user@user.com", password: "user123", name: "User", role: "user" },
];

// Campos de ejemplo para ver la recomendación (simulada) apenas se entra. Ids
// fijos para que el seed siga siendo idempotente. La lista sale ordenada por
// última edición, así que el último de cada usuario aparece primero.
type CampoDemo = {
  id: string;
  email: string;
  nombre: string;
  lat: number;
  lon: number;
  rindes: [campana: string, epoca: Epoca, kgHa: number][];
};

const DEMO_CAMPOS: CampoDemo[] = [
  {
    id: "demo-nueve-de-julio",
    email: "user@user.com",
    nombre: "9 de Julio, lote bajo",
    lat: -35.44,
    lon: -60.88,
    rindes: [
      ["2025/26", "primera", 3350],
      ["2024/25", "primera", 3180],
      ["2023/24", "primera", 3420],
      ["2022/23", "primera", 1720],
    ],
  },
  {
    id: "demo-casilda",
    email: "user@user.com",
    nombre: "Casilda, lote alto",
    lat: -33.04,
    lon: -61.17,
    rindes: [
      ["2024/25", "primera", 3650],
      ["2023/24", "primera", 3480],
      ["2024/25", "segunda", 2700],
    ],
  },
  {
    id: "demo-pergamino",
    email: "user@user.com",
    nombre: "Pergamino norte",
    lat: -33.84,
    lon: -60.62,
    rindes: [
      ["2025/26", "primera", 4120],
      ["2024/25", "primera", 3880],
      ["2023/24", "primera", 4010],
      ["2022/23", "primera", 2150],
      ["2021/22", "primera", 3640],
      ["2024/25", "segunda", 2950],
      ["2023/24", "segunda", 3120],
      ["2021/22", "segunda", 2680],
    ],
  },
  {
    id: "demo-venado-tuerto",
    email: "admin@admin.com",
    nombre: "Venado Tuerto oeste",
    lat: -33.73,
    lon: -62.06,
    rindes: [
      ["2025/26", "primera", 3950],
      ["2024/25", "primera", 3720],
      ["2023/24", "primera", 3810],
      ["2024/25", "segunda", 2760],
    ],
  },
];

// Campos demo que quedaron fuera de la región de la v0 (Santa Fe y Buenos Aires):
// se borran de las bases de dev que los tengan.
const DEMO_RETIRADOS = ["demo-rio-cuarto", "demo-saenz-pena"];

async function main() {
  if (process.env.NODE_ENV === "production") {
    console.log("Seed omitido: NODE_ENV=production.");
    return;
  }

  const prisma = new PrismaClient();
  try {
    for (const demo of DEMO_USERS) {
      const password = await bcrypt.hash(demo.password, 10);
      await prisma.user.upsert({
        where: { email: demo.email },
        update: { password, name: demo.name, role: demo.role },
        create: { ...demo, password },
      });
    }
    await prisma.campo.deleteMany({ where: { id: { in: DEMO_RETIRADOS } } });
    for (const c of DEMO_CAMPOS) {
      const owner = await prisma.user.findUniqueOrThrow({ where: { email: c.email } });
      const datos = { nombre: c.nombre, lat: c.lat, lon: c.lon };
      const rindes = c.rindes.map(([campana, epoca, rindeKgHa]) => ({ campana, epoca, rindeKgHa }));
      await prisma.$transaction([
        prisma.campo.upsert({
          where: { id: c.id },
          update: { ...datos, userId: owner.id },
          create: { id: c.id, userId: owner.id, ...datos },
        }),
        prisma.rindeCampo.deleteMany({ where: { campoId: c.id } }),
        prisma.rindeCampo.createMany({ data: rindes.map((r) => ({ ...r, campoId: c.id })) }),
      ]);
    }
    console.log(
      `Seed listo: ${DEMO_USERS.map((u) => u.email).join(", ")} y ${DEMO_CAMPOS.length} campos de ejemplo`,
    );
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
