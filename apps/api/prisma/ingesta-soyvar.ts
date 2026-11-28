// Ingesta de los ensayos de SoyVAR (RECSO, INTA–ASA) desde los CSV
// "ensayos_limpios" en data/raw/soyvar-limpio/ (versionado en git). Es
// idempotente: la base queda igual a los archivos, y los ensayos de SoyVAR que
// ya no estén en ningún archivo se borran.
//
//   docker compose exec api pnpm db:ingesta [carpeta]
//
// Las coordenadas de las localidades salen de data/localidades.csv, que escribe
// analysis/geocodificar.py. Si falta, las localidades quedan sin coordenadas.
import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { PrismaClient } from "@prisma/client";
import {
  armarLote,
  filasComoObjetos,
  parsearCsv,
  parsearLocalidades,
} from "../src/modules/ensayos/ingesta";

const FUENTE = "SOYVAR";
const carpeta = resolve(process.argv[2] ?? join(__dirname, "../../../data/raw/soyvar-limpio"));
const archivoLocalidades = resolve(join(__dirname, "../../../data/localidades.csv"));

async function main() {
  const archivos = readdirSync(carpeta)
    .filter((a) => a.endsWith(".csv"))
    .toSorted();
  if (!archivos.length) throw new Error(`No hay CSV en ${carpeta}.`);

  const hash = createHash("sha256");
  const filas = archivos.flatMap((a) => {
    const texto = readFileSync(join(carpeta, a), "utf8");
    hash.update(texto);
    return filasComoObjetos(parsearCsv(texto));
  });
  const lote = armarLote(filas);
  const geo = existsSync(archivoLocalidades)
    ? new Map(
        parsearLocalidades(readFileSync(archivoLocalidades, "utf8")).map((l) => [l.nombre, l]),
      )
    : new Map();
  if (existsSync(archivoLocalidades)) hash.update(readFileSync(archivoLocalidades, "utf8"));
  const sinCoordenadas = lote.localidades.filter((n) => geo.get(n)?.lat == null);

  const prisma = new PrismaClient();
  try {
    await prisma.$transaction(
      async (tx) => {
        for (const nombre of lote.localidades) {
          const g = geo.get(nombre);
          const datos = g
            ? {
                provincia: g.provincia,
                lat: g.lat,
                lon: g.lon,
                confianza: g.confianza,
                fuenteGeo: g.fuenteGeo,
                revisada: g.revisada,
              }
            : {};
          await tx.localidad.upsert({
            where: { nombre },
            create: { nombre, ...datos },
            update: datos,
          });
        }
        const localidadId = new Map(
          (await tx.localidad.findMany({ select: { id: true, nombre: true } })).map((l) => [
            l.nombre,
            l.id,
          ]),
        );

        for (const c of lote.cultivares) {
          const { id } = await tx.cultivar.upsert({
            where: { clave: c.clave },
            create: { clave: c.clave, nombre: c.nombre },
            update: { nombre: c.nombre },
          });
          await tx.cultivarAlias.createMany({
            data: c.alias.map((alias) => ({ cultivarId: id, alias, fuente: FUENTE })),
            skipDuplicates: true,
          });
        }
        const cultivarId = new Map(
          (await tx.cultivar.findMany({ select: { id: true, clave: true } })).map((c) => [
            c.clave,
            c.id,
          ]),
        );

        const codigos = lote.ensayos.map((e) => e.codigo);
        await tx.ensayo.deleteMany({ where: { fuente: FUENTE, codigo: { notIn: codigos } } });
        for (const e of lote.ensayos) {
          const datos = {
            fuente: FUENTE,
            campana: e.campana,
            localidadId: localidadId.get(e.localidad)!,
            grupoMadurez: e.grupoMadurez,
            epoca: e.codigoParseado.epoca,
            ordenFecha: e.codigoParseado.ordenFecha,
            fechaInferida: e.codigoParseado.fechaInferida,
            sufijo: e.codigoParseado.sufijo,
            sitioCodigo: e.codigoParseado.sitio,
            nEntradas: e.nEntradas,
            mediaKgHa: e.mediaKgHa,
            valido: e.valido,
            motivo: e.motivo,
          };
          await tx.ensayo.upsert({
            where: { codigo: e.codigo },
            create: { codigo: e.codigo, ...datos },
            update: datos,
          });
        }
        const ensayoId = new Map(
          (
            await tx.ensayo.findMany({
              where: { fuente: FUENTE },
              select: { id: true, codigo: true },
            })
          ).map((e) => [e.codigo, e.id]),
        );

        // Los resultados se reemplazan enteros: es más simple que comparar
        // fila por fila y la transacción evita que alguien vea la base a medias.
        await tx.resultado.deleteMany({ where: { ensayo: { fuente: FUENTE } } });
        await tx.resultado.createMany({
          data: lote.resultados.map((r) => ({
            ensayoId: ensayoId.get(r.codigo)!,
            cultivarId: cultivarId.get(r.clave)!,
            rindeKgHa: r.rindeKgHa,
            indicePct: r.indicePct,
            sig: r.sig,
            orden: r.orden,
          })),
        });

        await tx.ingestaDatos.create({
          data: {
            fuente: FUENTE,
            hash: hash.digest("hex"),
            archivos,
            filas: lote.filas,
            ensayos: lote.ensayos.length,
            cultivares: lote.cultivares.length,
          },
        });
      },
      { timeout: 300_000, maxWait: 10_000 },
    );
  } finally {
    await prisma.$disconnect();
  }

  const validos = lote.ensayos.filter((e) => e.valido).length;
  console.log(
    `Ingesta OK: ${archivos.length} archivo(s), ${lote.filas} filas, ${lote.resultados.length} resultados, ` +
      `${lote.ensayos.length} ensayos (${validos} válidos), ${lote.cultivares.length} cultivares, ` +
      `${lote.localidades.length} localidades.`,
  );
  if (sinCoordenadas.length) {
    console.warn(
      `Sin coordenadas (no entran en ninguna recomendación): ${sinCoordenadas.join(", ")}.`,
    );
  }
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
