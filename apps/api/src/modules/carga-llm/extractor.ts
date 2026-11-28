// El LLM detrás de una interfaz chica: los tests usan un extractor falso y
// nunca llaman a OpenAI.

import OpenAI from "openai";
import type { ResponseInputContent } from "openai/resources/responses/responses";
import type { EntradaLlm } from "./archivos";
import { ESQUEMA_SALIDA, PROMPT_SISTEMA } from "./esquema";

export const EXTRACTOR_LLM = Symbol("EXTRACTOR_LLM");

/** El nano más reciente al 28/11/2026. Se cambia con OPENAI_MODEL. */
export const MODELO_POR_DEFECTO = "gpt-5.4-nano";

/**
 * `ocupado`: 429 o timeout (la web dice "probá en un rato"). `fallo`: cualquier
 * otra cosa, incluida una respuesta incompleta, un rechazo o JSON roto.
 */
export class ErrorExtractor extends Error {
  constructor(
    readonly tipo: "ocupado" | "fallo",
    /** Código corto para el log. Nunca el contenido ni el mensaje del proveedor. */
    readonly codigo: string,
  ) {
    super(`extractor: ${tipo} (${codigo})`);
  }
}

export interface ExtractorLlm {
  readonly modelo: string;
  /** Devuelve el JSON que armó el modelo, sin validar. */
  extraer(entrada: EntradaLlm): Promise<unknown>;
}

/** De un error del SDK de OpenAI a ErrorExtractor. */
export function clasificarErrorOpenAi(e: unknown): ErrorExtractor {
  if (e instanceof ErrorExtractor) return e;
  if (e instanceof OpenAI.APIConnectionTimeoutError)
    return new ErrorExtractor("ocupado", "timeout");
  if (e instanceof OpenAI.APIError) {
    const status = e.status ?? 0;
    if (status === 429) return new ErrorExtractor("ocupado", "429");
    return new ErrorExtractor("fallo", status ? String(status) : "conexion");
  }
  return new ErrorExtractor("fallo", "desconocido");
}

function contenido(entrada: EntradaLlm): ResponseInputContent[] {
  if (entrada.tipo === "texto") {
    return [
      {
        type: "input_text",
        text: `Documento del usuario, entre las marcas <<<DOC y DOC>>>:\n<<<DOC\n${entrada.texto}\nDOC>>>`,
      },
    ];
  }
  const pedido: ResponseInputContent = {
    type: "input_text",
    text: "Extraé los datos del campo del documento adjunto.",
  };
  if (entrada.tipo === "pdf") {
    return [
      pedido,
      {
        type: "input_file",
        filename: entrada.nombre,
        file_data: `data:application/pdf;base64,${entrada.base64}`,
      },
    ];
  }
  return [
    pedido,
    {
      type: "input_image",
      image_url: `data:${entrada.mime};base64,${entrada.base64}`,
      detail: "high",
    },
  ];
}

export class ExtractorOpenAi implements ExtractorLlm {
  private readonly cliente: OpenAI;

  constructor(
    apiKey: string,
    readonly modelo: string = MODELO_POR_DEFECTO,
  ) {
    // El SDK reintenta 429 y 5xx: un solo reintento, sin duplicarlo acá.
    this.cliente = new OpenAI({ apiKey, timeout: 60_000, maxRetries: 1 });
  }

  async extraer(entrada: EntradaLlm): Promise<unknown> {
    let respuesta: OpenAI.Responses.Response;
    try {
      respuesta = await this.cliente.responses.create({
        model: this.modelo,
        // Que OpenAI no guarde el pedido ni la respuesta.
        store: false,
        instructions: PROMPT_SISTEMA,
        input: [{ role: "user", content: contenido(entrada) }],
        text: {
          format: {
            type: "json_schema",
            name: "campo_soja",
            schema: ESQUEMA_SALIDA as unknown as Record<string, unknown>,
            strict: true,
          },
        },
      });
    } catch (e) {
      throw clasificarErrorOpenAi(e);
    }

    if (respuesta.status === "incomplete") {
      throw new ErrorExtractor(
        "fallo",
        `incompleta:${respuesta.incomplete_details?.reason ?? "?"}`,
      );
    }
    const rechazo = respuesta.output.some(
      (item) => item.type === "message" && item.content.some((c) => c.type === "refusal"),
    );
    if (rechazo) throw new ErrorExtractor("fallo", "rechazo");
    try {
      return JSON.parse(respuesta.output_text);
    } catch {
      throw new ErrorExtractor("fallo", "json");
    }
  }
}

/** null si no hay key: la función queda apagada. */
export function crearExtractor(apiKey?: string, modelo?: string): ExtractorLlm | null {
  const key = apiKey?.trim();
  if (!key) return null;
  return new ExtractorOpenAi(key, modelo?.trim() || MODELO_POR_DEFECTO);
}
