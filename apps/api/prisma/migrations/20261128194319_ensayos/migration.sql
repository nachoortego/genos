-- CreateTable
CREATE TABLE "localidades" (
    "id" TEXT NOT NULL,
    "nombre" TEXT NOT NULL,
    "provincia" TEXT,
    "lat" DOUBLE PRECISION,
    "lon" DOUBLE PRECISION,
    "confianza" TEXT,
    "fuente_geo" TEXT,
    "revisada" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "localidades_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "cultivares" (
    "id" TEXT NOT NULL,
    "clave" TEXT NOT NULL,
    "nombre" TEXT NOT NULL,
    "empresa" TEXT,

    CONSTRAINT "cultivares_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "cultivares_alias" (
    "id" TEXT NOT NULL,
    "cultivar_id" TEXT NOT NULL,
    "alias" TEXT NOT NULL,
    "fuente" TEXT NOT NULL,

    CONSTRAINT "cultivares_alias_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ensayos" (
    "id" TEXT NOT NULL,
    "codigo" TEXT NOT NULL,
    "fuente" TEXT NOT NULL,
    "campana" TEXT NOT NULL,
    "localidad_id" TEXT NOT NULL,
    "grupo_madurez" TEXT NOT NULL,
    "epoca" "Epoca" NOT NULL,
    "orden_fecha" INTEGER,
    "fecha_inferida" BOOLEAN NOT NULL,
    "sufijo" TEXT,
    "sitio_codigo" TEXT NOT NULL,
    "n_entradas" INTEGER NOT NULL,
    "media_kg_ha" DOUBLE PRECISION NOT NULL,
    "valido" BOOLEAN NOT NULL,
    "motivo" TEXT,

    CONSTRAINT "ensayos_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "resultados" (
    "id" TEXT NOT NULL,
    "ensayo_id" TEXT NOT NULL,
    "cultivar_id" TEXT NOT NULL,
    "rinde_kg_ha" DOUBLE PRECISION NOT NULL,
    "indice_pct" DOUBLE PRECISION NOT NULL,
    "sig" TEXT,
    "orden" INTEGER NOT NULL,

    CONSTRAINT "resultados_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ingestas_datos" (
    "id" TEXT NOT NULL,
    "fuente" TEXT NOT NULL,
    "hash" TEXT NOT NULL,
    "archivos" TEXT[],
    "filas" INTEGER NOT NULL,
    "ensayos" INTEGER NOT NULL,
    "cultivares" INTEGER NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ingestas_datos_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "localidades_nombre_key" ON "localidades"("nombre");

-- CreateIndex
CREATE UNIQUE INDEX "cultivares_clave_key" ON "cultivares"("clave");

-- CreateIndex
CREATE INDEX "cultivares_alias_cultivar_id_idx" ON "cultivares_alias"("cultivar_id");

-- CreateIndex
CREATE UNIQUE INDEX "cultivares_alias_alias_fuente_key" ON "cultivares_alias"("alias", "fuente");

-- CreateIndex
CREATE UNIQUE INDEX "ensayos_codigo_key" ON "ensayos"("codigo");

-- CreateIndex
CREATE INDEX "ensayos_grupo_madurez_epoca_campana_idx" ON "ensayos"("grupo_madurez", "epoca", "campana");

-- CreateIndex
CREATE INDEX "ensayos_localidad_id_idx" ON "ensayos"("localidad_id");

-- CreateIndex
CREATE INDEX "resultados_cultivar_id_idx" ON "resultados"("cultivar_id");

-- CreateIndex
CREATE UNIQUE INDEX "resultados_ensayo_id_cultivar_id_key" ON "resultados"("ensayo_id", "cultivar_id");

-- AddForeignKey
ALTER TABLE "cultivares_alias" ADD CONSTRAINT "cultivares_alias_cultivar_id_fkey" FOREIGN KEY ("cultivar_id") REFERENCES "cultivares"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ensayos" ADD CONSTRAINT "ensayos_localidad_id_fkey" FOREIGN KEY ("localidad_id") REFERENCES "localidades"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "resultados" ADD CONSTRAINT "resultados_ensayo_id_fkey" FOREIGN KEY ("ensayo_id") REFERENCES "ensayos"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "resultados" ADD CONSTRAINT "resultados_cultivar_id_fkey" FOREIGN KEY ("cultivar_id") REFERENCES "cultivares"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
