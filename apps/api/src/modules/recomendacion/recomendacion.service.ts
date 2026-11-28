import { Injectable, UnprocessableEntityException } from "@nestjs/common";
import type { RespuestaRecomendacion } from "@boilerplate/types";
import { PrismaService } from "../../prisma/prisma.service";
import { CamposService } from "../campos/campos.service";
import type { PedidoRecomendacionDto } from "./dto/recomendacion.dto";
import { recomendar, type EnsayoMotor } from "./motor";

interface Cache {
  ingestaId: string;
  version: string;
  ensayos: EnsayoMotor[];
}

/**
 * Lee los ensayos válidos con localidad geocodificada y le pasa al motor los
 * que corresponden. Los ensayos se cachean en memoria por ingesta: una ingesta
 * nueva invalida el caché en el pedido siguiente.
 */
@Injectable()
export class RecomendacionService {
  private cache: Cache | null = null;

  constructor(
    private readonly prisma: PrismaService,
    private readonly campos: CamposService,
  ) {}

  async recomendar(
    userId: string,
    pedido: PedidoRecomendacionDto,
  ): Promise<RespuestaRecomendacion> {
    // 404 si el campo no existe o es de otro usuario.
    const campo = await this.campos.get(userId, pedido.campoId);
    const { ensayos, version } = await this.datos();
    const respuesta = recomendar({
      campo,
      epoca: pedido.epoca,
      ajustes: pedido.ajustes,
      precioUsdT: pedido.precioSoja.usdPorT,
      ensayos,
      versionDatos: version,
    });
    if (!respuesta) {
      throw new UnprocessableEntityException(
        `El campo no tiene rindes de ${pedido.epoca}: cargá al menos uno para ubicar su ambiente.`,
      );
    }
    return respuesta;
  }

  private async datos(): Promise<Cache> {
    const ingesta = await this.prisma.ingestaDatos.findFirst({ orderBy: { createdAt: "desc" } });
    if (!ingesta) return { ingestaId: "", version: "sin ensayos cargados", ensayos: [] };
    if (this.cache?.ingestaId === ingesta.id) return this.cache;

    const filas = await this.prisma.ensayo.findMany({
      where: { valido: true, localidad: { lat: { not: null }, lon: { not: null } } },
      include: { localidad: true, resultados: { include: { cultivar: true } } },
      orderBy: { codigo: "asc" },
    });
    const ensayos: EnsayoMotor[] = filas.map((e) => ({
      codigo: e.codigo,
      campana: e.campana,
      localidad: e.localidad.nombre,
      confianzaUbicacion: e.localidad.confianza,
      lat: e.localidad.lat!,
      lon: e.localidad.lon!,
      grupoMadurez: e.grupoMadurez,
      epoca: e.epoca,
      mediaKgHa: e.mediaKgHa,
      fechaInferida: e.fechaInferida,
      resultados: e.resultados.map((r) => ({
        clave: r.cultivar.clave,
        cultivar: r.cultivar.nombre,
        rindeKgHa: r.rindeKgHa,
        sig: r.sig === "+" || r.sig === "a" ? r.sig : null,
      })),
    }));
    const fecha = ingesta.createdAt.toISOString().slice(0, 10);
    this.cache = {
      ingestaId: ingesta.id,
      version: `SoyVAR ${fecha} · ${ingesta.hash.slice(0, 8)} · ${ingesta.ensayos} ensayos`,
      ensayos,
    };
    return this.cache;
  }
}
