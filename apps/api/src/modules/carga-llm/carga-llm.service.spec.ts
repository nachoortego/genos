import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  BadGatewayException,
  BadRequestException,
  PayloadTooLargeException,
  ServiceUnavailableException,
  UnsupportedMediaTypeException,
} from "@nestjs/common";
import OpenAI from "openai";
import type { EntradaLlm } from "./archivos";
import { CargaLlmService } from "./carga-llm.service";
import { clasificarErrorOpenAi, ErrorExtractor, type ExtractorLlm } from "./extractor";

const SECRETO = "Lote Secreto 77";
const salida = {
  nombre: SECRETO,
  lat: -33.9,
  lon: -60.6,
  citaCoordenadas: null,
  rindes: [
    { campanaTexto: "2023/24", epoca: "primera", valor: 3500, unidad: "kg/ha", cita: SECRETO },
  ],
  dudas: [],
};

function extractor(respuesta: () => unknown): ExtractorLlm & { entradas: EntradaLlm[] } {
  const entradas: EntradaLlm[] = [];
  return {
    modelo: "falso",
    entradas,
    async extraer(e) {
      entradas.push(e);
      return respuesta();
    },
  };
}

function servicio(ex: ExtractorLlm | null) {
  const logs: string[] = [];
  const registro = { log: (m: string) => logs.push(m), warn: (m: string) => logs.push(m) };
  return { s: new CargaLlmService(ex, registro), logs };
}

const archivo = (originalname: string, buffer: Buffer) => ({
  originalname,
  size: buffer.length,
  buffer,
});

describe("CargaLlmService", () => {
  it("sin key da 503 y no está disponible", async () => {
    const { s } = servicio(null);
    assert.equal(s.disponible, false);
    await assert.rejects(s.extraer({ texto: "hola" }), ServiceUnavailableException);
  });

  it("texto y archivo a la vez, o ninguno, da 400", async () => {
    const { s } = servicio(extractor(() => salida));
    await assert.rejects(
      s.extraer({ texto: "a", archivo: archivo("a.csv", Buffer.from("x")) }),
      BadRequestException,
    );
    await assert.rejects(s.extraer({}), BadRequestException);
    await assert.rejects(s.extraer({ texto: "   " }), BadRequestException);
  });

  it("texto de más de 50.000 caracteres da 413", async () => {
    const { s } = servicio(extractor(() => salida));
    await assert.rejects(s.extraer({ texto: "x".repeat(50_001) }), PayloadTooLargeException);
  });

  it("tipo no aceptado o bytes que no coinciden dan 415", async () => {
    const { s } = servicio(extractor(() => salida));
    await assert.rejects(
      s.extraer({ archivo: archivo("a.docx", Buffer.from("PK\x03\x04")) }),
      UnsupportedMediaTypeException,
    );
    await assert.rejects(
      s.extraer({ archivo: archivo("a.pdf", Buffer.from("no soy un pdf")) }),
      UnsupportedMediaTypeException,
    );
  });

  it("un PDF va en base64 sin el nombre original", async () => {
    const ex = extractor(() => salida);
    const { s } = servicio(ex);
    await s.extraer({ archivo: archivo(`${SECRETO}.pdf`, Buffer.from("%PDF-1.7 ...")) });
    assert.equal(ex.entradas[0].tipo, "pdf");
    assert.ok(!JSON.stringify(ex.entradas[0]).includes(SECRETO));
  });

  it("429 o timeout del proveedor dan 503; otro error, 502", async () => {
    await assert.rejects(
      servicio(
        extractor(() => {
          throw new ErrorExtractor("ocupado", "429");
        }),
      ).s.extraer({ texto: "a" }),
      ServiceUnavailableException,
    );
    await assert.rejects(
      servicio(
        extractor(() => {
          throw new ErrorExtractor("fallo", "500");
        }),
      ).s.extraer({ texto: "a" }),
      BadGatewayException,
    );
    await assert.rejects(
      servicio(
        extractor(() => {
          throw new Error("raro");
        }),
      ).s.extraer({ texto: "a" }),
      BadGatewayException,
    );
  });

  it("una salida que no cumple el esquema da 502", async () => {
    const { s } = servicio(extractor(() => ({ ...salida, rindes: "no" })));
    await assert.rejects(s.extraer({ texto: "a" }), BadGatewayException);
  });

  it("devuelve el borrador normalizado", async () => {
    const { s } = servicio(extractor(() => salida));
    const r = await s.extraer({ texto: `Campo ${SECRETO}` });
    assert.equal(r.borrador.nombre, SECRETO);
    assert.deepEqual(r.borrador.rindes, [
      { campana: "2023/24", epoca: "primera", rindeKgHa: 3500 },
    ]);
  });

  it("no loguea el contenido ni lo extraído", async () => {
    const ok = servicio(extractor(() => salida));
    await ok.s.extraer({ texto: `Campo ${SECRETO}` });
    const mal = servicio(
      extractor(() => {
        throw new ErrorExtractor("fallo", "500");
      }),
    );
    await mal.s.extraer({ texto: `Campo ${SECRETO}` }).catch(() => undefined);
    const logs = [...ok.logs, ...mal.logs];
    assert.ok(logs.length >= 2);
    for (const l of logs) assert.ok(!l.includes(SECRETO), l);
  });
});

describe("clasificarErrorOpenAi", () => {
  const headers = new Headers();
  it("429 y timeout son 'ocupado'", () => {
    assert.equal(
      clasificarErrorOpenAi(new OpenAI.RateLimitError(429, {}, "x", headers)).tipo,
      "ocupado",
    );
    assert.equal(clasificarErrorOpenAi(new OpenAI.APIConnectionTimeoutError()).tipo, "ocupado");
  });
  it("el resto es 'fallo', sin el mensaje del proveedor", () => {
    const e = clasificarErrorOpenAi(
      new OpenAI.InternalServerError(500, {}, "detalle interno", headers),
    );
    assert.equal(e.tipo, "fallo");
    assert.equal(e.codigo, "500");
    assert.ok(!e.message.includes("detalle interno"));
  });
});
