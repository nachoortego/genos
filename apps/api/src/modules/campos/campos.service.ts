import { BadRequestException, Injectable, NotFoundException } from "@nestjs/common";
import type { Campo as CampoRow, RindeCampo as RindeRow } from "@prisma/client";
import type { Campo, CampoInput } from "@boilerplate/types";
import { PrismaService } from "../../prisma/prisma.service";
import { ordenarRindes, problemaEnRindes } from "./rindes";

type CampoConRindes = CampoRow & { rindes: RindeRow[] };

function toCampo(row: CampoConRindes): Campo {
  return {
    id: row.id,
    nombre: row.nombre,
    lat: row.lat,
    lon: row.lon,
    rindes: ordenarRindes(
      row.rindes.map((r) => ({ campana: r.campana, epoca: r.epoca, rindeKgHa: r.rindeKgHa })),
    ),
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

/**
 * Campos privados: cada consulta filtra por el dueño. Un campo de otro usuario
 * responde 404, igual que uno que no existe, para no revelar que existe.
 */
@Injectable()
export class CamposService {
  constructor(private readonly prisma: PrismaService) {}

  async list(userId: string): Promise<Campo[]> {
    const rows = await this.prisma.campo.findMany({
      where: { userId },
      include: { rindes: true },
      orderBy: { updatedAt: "desc" },
    });
    return rows.map(toCampo);
  }

  async get(userId: string, id: string): Promise<Campo> {
    return toCampo(await this.findOwned(userId, id));
  }

  async create(userId: string, input: CampoInput): Promise<Campo> {
    this.assertRindes(input);
    const row = await this.prisma.campo.create({
      data: {
        userId,
        nombre: input.nombre.trim(),
        lat: input.lat,
        lon: input.lon,
        rindes: { create: input.rindes.map(rindeData) },
      },
      include: { rindes: true },
    });
    return toCampo(row);
  }

  async update(userId: string, id: string, input: CampoInput): Promise<Campo> {
    this.assertRindes(input);
    await this.findOwned(userId, id);
    const row = await this.prisma.$transaction(async (tx) => {
      await tx.rindeCampo.deleteMany({ where: { campoId: id } });
      return tx.campo.update({
        where: { id },
        data: {
          nombre: input.nombre.trim(),
          lat: input.lat,
          lon: input.lon,
          rindes: { create: input.rindes.map(rindeData) },
        },
        include: { rindes: true },
      });
    });
    return toCampo(row);
  }

  async remove(userId: string, id: string): Promise<void> {
    await this.findOwned(userId, id);
    await this.prisma.campo.delete({ where: { id } });
  }

  private async findOwned(userId: string, id: string): Promise<CampoConRindes> {
    const row = await this.prisma.campo.findFirst({
      where: { id, userId },
      include: { rindes: true },
    });
    if (!row) throw new NotFoundException("No encontramos ese campo.");
    return row;
  }

  private assertRindes(input: CampoInput) {
    const problema = problemaEnRindes(input.rindes);
    if (problema) throw new BadRequestException(problema);
  }
}

function rindeData(r: CampoInput["rindes"][number]) {
  return { campana: r.campana, epoca: r.epoca, rindeKgHa: r.rindeKgHa };
}
