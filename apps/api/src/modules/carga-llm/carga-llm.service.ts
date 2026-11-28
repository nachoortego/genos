import {
  BadGatewayException,
  BadRequestException,
  Inject,
  Injectable,
  Logger,
  Optional,
  PayloadTooLargeException,
  ServiceUnavailableException,
  UnsupportedMediaTypeException,
} from "@nestjs/common";
import type { ExtraccionCampo } from "@boilerplate/types";
import {
  MAX_BYTES,
  MAX_CARACTERES,
  TipoNoAceptado,
  entradaDeArchivo,
  type EntradaLlm,
} from "./archivos";
import { ErrorExtractor, EXTRACTOR_LLM, type ExtractorLlm } from "./extractor";
import { cumpleEsquema, normalizar } from "./normalizar";

export const LOGGER_CARGA_LLM = Symbol("LOGGER_CARGA_LLM");

/** Lo mínimo que usa el servicio del logger. */
export interface RegistroCarga {
  log(mensaje: string): void;
  warn(mensaje: string): void;
}

export type ArchivoSubido = { originalname: string; size: number; buffer: Buffer };

export const MENSAJES = {
  apagada: "La carga desde un archivo o texto no está habilitada en este ambiente.",
  vacio: "Pegá un texto o subí un archivo.",
  archivoGrande: "El archivo puede tener hasta 10 MB.",
  textoLargo: "El texto puede tener hasta 50.000 caracteres.",
  ocupado: "El servicio que lee el documento está ocupado. Probá de nuevo en un rato.",
  fallo: "No pudimos leer el documento. Probá de nuevo o cargá los datos a mano.",
} as const;

/**
 * Arma la entrada, llama al extractor y normaliza. Nunca loguea el contenido
 * ni lo extraído: sólo tipo, tamaño, duración, modelo y código de error.
 */
@Injectable()
export class CargaLlmService {
  private readonly registro: RegistroCarga;

  constructor(
    @Inject(EXTRACTOR_LLM) private readonly extractor: ExtractorLlm | null,
    @Optional() @Inject(LOGGER_CARGA_LLM) registro?: RegistroCarga,
  ) {
    this.registro = registro ?? new Logger("CargaLlm");
  }

  get disponible(): boolean {
    return this.extractor !== null;
  }

  async extraer(pedido: { texto?: string; archivo?: ArchivoSubido }): Promise<ExtraccionCampo> {
    if (!this.extractor) throw new ServiceUnavailableException(MENSAJES.apagada);

    const hayTexto = typeof pedido.texto === "string" && pedido.texto.trim() !== "";
    const hayArchivo = !!pedido.archivo;
    if (hayTexto === hayArchivo) throw new BadRequestException(MENSAJES.vacio);

    let entrada: EntradaLlm;
    let tipo: string;
    let tamano: number;
    if (hayArchivo) {
      const archivo = pedido.archivo!;
      if (archivo.size > MAX_BYTES || archivo.buffer.length > MAX_BYTES) {
        throw new PayloadTooLargeException(MENSAJES.archivoGrande);
      }
      if (archivo.buffer.length === 0) throw new BadRequestException(MENSAJES.vacio);
      try {
        entrada = await entradaDeArchivo(archivo.originalname, archivo.buffer);
      } catch (e) {
        if (e instanceof TipoNoAceptado) throw new UnsupportedMediaTypeException(e.mensaje);
        throw e;
      }
      tipo = entrada.tipo === "texto" ? "archivo-texto" : entrada.tipo;
      tamano = archivo.buffer.length;
      if (entrada.tipo === "texto" && entrada.texto.length > MAX_CARACTERES) {
        throw new PayloadTooLargeException(MENSAJES.textoLargo);
      }
    } else {
      const texto = pedido.texto!;
      if (texto.length > MAX_CARACTERES) throw new PayloadTooLargeException(MENSAJES.textoLargo);
      entrada = { tipo: "texto", texto };
      tipo = "texto";
      tamano = texto.length;
    }

    const inicio = Date.now();
    const meta = () =>
      `tipo=${tipo} tamano=${tamano} modelo=${this.extractor!.modelo} ms=${Date.now() - inicio}`;

    let crudo: unknown;
    try {
      crudo = await this.extractor.extraer(entrada);
    } catch (e) {
      const err = e instanceof ErrorExtractor ? e : new ErrorExtractor("fallo", "desconocido");
      this.registro.warn(`extraccion fallida ${meta()} error=${err.codigo}`);
      if (err.tipo === "ocupado") throw new ServiceUnavailableException(MENSAJES.ocupado);
      throw new BadGatewayException(MENSAJES.fallo);
    }

    if (!cumpleEsquema(crudo)) {
      this.registro.warn(`extraccion fallida ${meta()} error=esquema`);
      throw new BadGatewayException(MENSAJES.fallo);
    }
    const resultado = normalizar(crudo);
    this.registro.log(
      `extraccion ok ${meta()} rindes=${resultado.borrador.rindes.length} avisos=${resultado.avisos.length}`,
    );
    return resultado;
  }
}
