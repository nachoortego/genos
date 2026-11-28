-- CreateEnum
CREATE TYPE "Epoca" AS ENUM ('primera', 'segunda');

-- CreateTable
CREATE TABLE "campos" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "nombre" TEXT NOT NULL,
    "lat" DOUBLE PRECISION NOT NULL,
    "lon" DOUBLE PRECISION NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "campos_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "rindes_campo" (
    "id" TEXT NOT NULL,
    "campo_id" TEXT NOT NULL,
    "campana" TEXT NOT NULL,
    "epoca" "Epoca" NOT NULL,
    "rinde_kg_ha" INTEGER NOT NULL,

    CONSTRAINT "rindes_campo_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "campos_user_id_idx" ON "campos"("user_id");

-- CreateIndex
CREATE UNIQUE INDEX "rindes_campo_campo_id_campana_epoca_key" ON "rindes_campo"("campo_id", "campana", "epoca");

-- AddForeignKey
ALTER TABLE "campos" ADD CONSTRAINT "campos_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "rindes_campo" ADD CONSTRAINT "rindes_campo_campo_id_fkey" FOREIGN KEY ("campo_id") REFERENCES "campos"("id") ON DELETE CASCADE ON UPDATE CASCADE;
