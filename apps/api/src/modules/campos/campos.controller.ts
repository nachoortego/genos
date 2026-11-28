import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
  Req,
  UnauthorizedException,
} from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import type { Request } from "express";
import { CamposService } from "./campos.service";
import { CampoDto } from "./dto/campo.dto";

function userId(req: Request): string {
  if (!req.user) throw new UnauthorizedException();
  return req.user.id;
}

@ApiTags("campos")
@ApiBearerAuth()
@Controller("campos")
export class CamposController {
  constructor(private readonly campos: CamposService) {}

  @Get()
  list(@Req() req: Request) {
    return this.campos.list(userId(req));
  }

  @Get(":id")
  get(@Req() req: Request, @Param("id") id: string) {
    return this.campos.get(userId(req), id);
  }

  @Post()
  create(@Req() req: Request, @Body() body: CampoDto) {
    return this.campos.create(userId(req), body);
  }

  @Patch(":id")
  update(@Req() req: Request, @Param("id") id: string, @Body() body: CampoDto) {
    return this.campos.update(userId(req), id, body);
  }

  @Delete(":id")
  @HttpCode(204)
  remove(@Req() req: Request, @Param("id") id: string) {
    return this.campos.remove(userId(req), id);
  }
}
