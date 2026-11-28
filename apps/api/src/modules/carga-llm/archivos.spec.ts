import { describe, it } from "node:test";
import assert from "node:assert/strict";
import ExcelJS from "exceljs";
import {
  decodificarTexto,
  entradaDeArchivo,
  excelACsv,
  MENSAJE_XLS,
  tipoDeArchivo,
  TipoNoAceptado,
} from "./archivos";

const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0]);

describe("tipoDeArchivo", () => {
  it("acepta por extensión y primeros bytes", () => {
    assert.equal(tipoDeArchivo("a.csv", Buffer.from("x,y")), "texto");
    assert.equal(tipoDeArchivo("a.PDF", Buffer.from("%PDF-1.7")), "pdf");
    assert.equal(tipoDeArchivo("a.png", PNG), "imagen");
    assert.equal(tipoDeArchivo("a.jpg", Buffer.from([0xff, 0xd8, 0xff, 0xe0])), "imagen");
  });
  it("rechaza bytes que no coinciden con la extensión", () => {
    assert.throws(() => tipoDeArchivo("a.pdf", PNG), TipoNoAceptado);
    assert.throws(() => tipoDeArchivo("a.png", Buffer.from("%PDF")), TipoNoAceptado);
    assert.throws(() => tipoDeArchivo("a.csv", Buffer.from([1, 0, 2])), TipoNoAceptado);
  });
  it("rechaza tipos no aceptados y .xls con su mensaje", () => {
    assert.throws(() => tipoDeArchivo("a.docx", Buffer.from("PK")), TipoNoAceptado);
    assert.throws(
      () => tipoDeArchivo("a.xls", Buffer.from("x")),
      (e: TipoNoAceptado) => e.mensaje === MENSAJE_XLS,
    );
  });
});

describe("decodificarTexto", () => {
  it("UTF-8 y, si falla, Latin-1", () => {
    assert.equal(decodificarTexto(Buffer.from("campaña", "utf8")), "campaña");
    assert.equal(decodificarTexto(Buffer.from("campaña", "latin1")), "campaña");
  });
});

describe("excelACsv", () => {
  it("pasa un .xlsx a CSV con el nombre de la hoja", async () => {
    const libro = new ExcelJS.Workbook();
    const hoja = libro.addWorksheet("Rindes");
    hoja.addRow(["Campaña", "Época", "Rinde"]);
    hoja.addRow(["2023/24", "primera", 3450]);
    hoja.addRow(["2022/23", "segunda, tarde", 2100]);
    const buf = Buffer.from(await libro.xlsx.writeBuffer());

    const csv = await excelACsv(buf);
    assert.equal(
      csv,
      '# Hoja: Rindes\nCampaña,Época,Rinde\n2023/24,primera,3450\n2022/23,"segunda, tarde",2100',
    );
    assert.deepEqual(await entradaDeArchivo("lote.xlsx", buf), { tipo: "texto", texto: csv });
  });
});
