// Tipos de archivo aceptados, límites y conversión a lo que recibe el LLM.
// Todo en memoria: nada se escribe a disco ni a la base.

import ExcelJS from "exceljs";

export const MAX_BYTES = 10 * 1024 * 1024;
export const MAX_CARACTERES = 50_000;
export const MAX_FILAS_EXCEL = 2_000;

export type TipoArchivo = "texto" | "excel" | "pdf" | "imagen";

/** Lo que se le manda al extractor. */
export type EntradaLlm =
  | { tipo: "texto"; texto: string }
  | { tipo: "pdf"; nombre: string; base64: string }
  | { tipo: "imagen"; mime: "image/jpeg" | "image/png" | "image/webp"; base64: string };

const EXTENSIONES: Record<string, TipoArchivo> = {
  txt: "texto",
  csv: "texto",
  xlsx: "excel",
  pdf: "pdf",
  jpg: "imagen",
  jpeg: "imagen",
  png: "imagen",
  webp: "imagen",
};

/** Para el `accept` del input de la web. */
export const ACCEPT = Object.keys(EXTENSIONES)
  .map((e) => `.${e}`)
  .join(",");

export class TipoNoAceptado extends Error {
  constructor(readonly mensaje: string) {
    super(mensaje);
  }
}

export const MENSAJE_TIPO = "Subí un CSV, un Excel (.xlsx), un PDF o una foto (JPG, PNG o WebP).";
export const MENSAJE_XLS = "Guardalo como .xlsx o CSV y probá de nuevo.";

const extension = (nombre: string) => /\.([a-z0-9]+)$/i.exec(nombre)?.[1]?.toLowerCase() ?? "";

const empieza = (buf: Buffer, bytes: number[], desde = 0) =>
  buf.length >= desde + bytes.length && bytes.every((b, i) => buf[desde + i] === b);

const ascii = (s: string) => [...s].map((c) => c.charCodeAt(0));

/** Mime de imagen según los primeros bytes, o null si no es una imagen aceptada. */
function mimeImagen(buf: Buffer): "image/jpeg" | "image/png" | "image/webp" | null {
  if (empieza(buf, [0xff, 0xd8, 0xff])) return "image/jpeg";
  if (empieza(buf, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return "image/png";
  if (empieza(buf, ascii("RIFF")) && empieza(buf, ascii("WEBP"), 8)) return "image/webp";
  return null;
}

/**
 * Valida extensión y primeros bytes (no el mimetype del navegador). Tira
 * TipoNoAceptado si no cuadra.
 */
export function tipoDeArchivo(nombre: string, buf: Buffer): TipoArchivo {
  const ext = extension(nombre);
  if (ext === "xls") throw new TipoNoAceptado(MENSAJE_XLS);
  const tipo = EXTENSIONES[ext];
  if (!tipo) throw new TipoNoAceptado(MENSAJE_TIPO);

  const ok =
    (tipo === "pdf" && empieza(buf, ascii("%PDF"))) ||
    (tipo === "excel" && empieza(buf, [0x50, 0x4b, 0x03, 0x04])) ||
    (tipo === "imagen" && mimeImagen(buf) !== null) ||
    // Texto: sin bytes nulos en el primer KB (descarta binarios renombrados).
    (tipo === "texto" && !buf.subarray(0, 1024).includes(0));
  if (!ok) throw new TipoNoAceptado(MENSAJE_TIPO);
  return tipo;
}

/** UTF-8 y, si no es UTF-8 válido, Latin-1 (los CSV de Excel en Windows). */
export function decodificarTexto(buf: Buffer): string {
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(buf).replace(/^﻿/, "");
  } catch {
    return new TextDecoder("latin1").decode(buf);
  }
}

const celdaCsv = (v: string) => (/[",\n\r]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);

function textoDeCelda(valor: ExcelJS.CellValue): string {
  if (valor === null || valor === undefined) return "";
  if (valor instanceof Date) return valor.toISOString().slice(0, 10);
  if (typeof valor === "object") {
    if ("result" in valor) return textoDeCelda(valor.result as ExcelJS.CellValue);
    if ("richText" in valor) return valor.richText.map((t) => t.text).join("");
    if ("text" in valor) return String(valor.text);
    if ("error" in valor) return "";
    return "";
  }
  return String(valor);
}

/** Un .xlsx a CSV: una sección por hoja, con su nombre. Corta en MAX_FILAS_EXCEL filas en total. */
export async function excelACsv(buf: Buffer): Promise<string> {
  const libro = new ExcelJS.Workbook();
  try {
    // exceljs tipa su propio Buffer; el de Node sirve igual.
    await libro.xlsx.load(buf as unknown as ExcelJS.Buffer);
  } catch {
    throw new TipoNoAceptado(MENSAJE_TIPO);
  }
  const secciones: string[] = [];
  let filas = 0;
  for (const hoja of libro.worksheets) {
    if (filas >= MAX_FILAS_EXCEL) break;
    const lineas: string[] = [];
    hoja.eachRow({ includeEmpty: false }, (fila) => {
      if (filas >= MAX_FILAS_EXCEL) return;
      const valores = Array.isArray(fila.values) ? fila.values.slice(1) : [];
      const celdas = valores.map((v) => celdaCsv(textoDeCelda(v as ExcelJS.CellValue)));
      if (celdas.some((c) => c !== "")) {
        lineas.push(celdas.join(","));
        filas++;
      }
    });
    secciones.push(`# Hoja: ${hoja.name}\n${lineas.join("\n")}`);
  }
  const csv = secciones.join("\n\n");
  return filas >= MAX_FILAS_EXCEL ? `${csv}\n\n# (cortado en ${MAX_FILAS_EXCEL} filas)` : csv;
}

/** Arma la entrada del extractor a partir de un archivo ya validado. */
export async function entradaDeArchivo(nombre: string, buf: Buffer): Promise<EntradaLlm> {
  const tipo = tipoDeArchivo(nombre, buf);
  if (tipo === "texto") return { tipo: "texto", texto: decodificarTexto(buf) };
  if (tipo === "excel") return { tipo: "texto", texto: await excelACsv(buf) };
  if (tipo === "pdf")
    return { tipo: "pdf", nombre: "documento.pdf", base64: buf.toString("base64") };
  return { tipo: "imagen", mime: mimeImagen(buf)!, base64: buf.toString("base64") };
}
