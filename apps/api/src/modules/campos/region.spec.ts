import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { dentroDeLaRegion } from "./region";

const contorno = (ruta: string) => readFileSync(ruta, "utf8").split("export const CONTORNO")[1];

describe("región de la v0 (Santa Fe y Buenos Aires)", () => {
  it("acepta campos de Santa Fe y Buenos Aires", () => {
    for (const [lat, lon] of [
      [-33.89, -60.57], // Pergamino
      [-33.74, -61.97], // Venado Tuerto
      [-32.95, -60.64], // Rosario
      [-29.15, -59.65], // Reconquista
      [-35.44, -60.88], // 9 de Julio
      [-38.72, -62.27], // Bahía Blanca
      [-37.32, -59.13], // Tandil
    ])
      assert.equal(dentroDeLaRegion(lat, lon), true, `${lat}, ${lon}`);
  });

  it("rechaza otras provincias y países", () => {
    for (const [lat, lon] of [
      [-33.1, -64.3], // Río Cuarto
      [-38.95, -68.06], // Neuquén
      [-26.81, -60.41], // Sáenz Peña
      [-31.73, -60.45], // Paraná, Entre Ríos
      [-32.7, -62.1], // Marcos Juárez, Córdoba
      [-34.0, -56.0], // Uruguay
    ])
      assert.equal(dentroDeLaRegion(lat, lon), false, `${lat}, ${lon}`);
  });

  it("la web usa el mismo contorno", () => {
    assert.equal(
      contorno(join(__dirname, "../../../../web/lib/region.ts")),
      contorno(join(__dirname, "region.ts")),
    );
  });
});
