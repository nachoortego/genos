import { defineConfig } from "prisma/config";

// Con este archivo Prisma no carga .env solo: DATABASE_URL viene del entorno
// (los compose la arman). Para correr Prisma desde el host, exportala antes.
export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "tsx prisma/seed.ts",
  },
});
