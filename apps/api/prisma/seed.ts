// Seed de desarrollo: crea los usuarios del login demo. Es idempotente (upsert
// por email) y no corre con NODE_ENV=production, que es como corren los dos
// ambientes del VPS. Lo corre el compose de dev al levantar la API; a mano:
// `pnpm --filter @boilerplate/api db:seed`.
import { PrismaClient } from "@prisma/client";
import * as bcrypt from "bcryptjs";

const DEMO_USERS = [
  { email: "admin@admin.com", password: "admin123", name: "Admin", role: "admin" },
  { email: "user@user.com", password: "user123", name: "User", role: "user" },
];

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
    console.log(`Seed listo: ${DEMO_USERS.map((u) => u.email).join(", ")}`);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
