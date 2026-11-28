import { Body, Controller, HttpCode, Post, Req, UnauthorizedException } from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import type { Request } from "express";
import { PedidoRecomendacionDto } from "./dto/recomendacion.dto";
import { RecomendacionService } from "./recomendacion.service";

@ApiTags("recomendacion")
@ApiBearerAuth()
@Controller("recomendacion")
export class RecomendacionController {
  constructor(private readonly recomendacion: RecomendacionService) {}

  // POST porque el pedido lleva ajustes y precio; no cambia nada en la base.
  @Post()
  @HttpCode(200)
  recomendar(@Req() req: Request, @Body() body: PedidoRecomendacionDto) {
    if (!req.user) throw new UnauthorizedException();
    return this.recomendacion.recomendar(req.user.id, body);
  }
}
