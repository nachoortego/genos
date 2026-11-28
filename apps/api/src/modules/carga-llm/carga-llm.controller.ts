import {
  type ArgumentsHost,
  Body,
  Catch,
  Controller,
  type ExceptionFilter,
  Get,
  HttpCode,
  PayloadTooLargeException,
  Post,
  UploadedFile,
  UseFilters,
  UseInterceptors,
} from "@nestjs/common";
import { FileInterceptor } from "@nestjs/platform-express";
import { ApiBearerAuth, ApiBody, ApiConsumes, ApiTags } from "@nestjs/swagger";
import { Throttle } from "@nestjs/throttler";
import { IsOptional, IsString } from "class-validator";
import type { Response } from "express";
import type { EstadoCargaAsistida, ExtraccionCampo } from "@boilerplate/types";
import { MAX_BYTES } from "./archivos";
import { CargaLlmService, MENSAJES } from "./carga-llm.service";

export class ExtraerDto {
  @IsOptional()
  @IsString()
  texto?: string;
}

/** Multer corta los archivos de más de 10 MB con su propio mensaje en inglés: lo cambiamos. */
@Catch(PayloadTooLargeException)
class LimiteArchivoFilter implements ExceptionFilter {
  catch(e: PayloadTooLargeException, host: ArgumentsHost) {
    const res = host.switchToHttp().getResponse<Response>();
    const propio = Object.values(MENSAJES).includes(e.message as never);
    res.status(413).json({
      statusCode: 413,
      error: "Payload Too Large",
      message: propio ? e.message : MENSAJES.archivoGrande,
    });
  }
}

// Prefijo propio: `/campos/extraer/estado` tiene dos segmentos y no lo toma `GET /campos/:id`.
@ApiTags("carga-llm")
@ApiBearerAuth()
@Controller("campos/extraer")
export class CargaLlmController {
  constructor(private readonly carga: CargaLlmService) {}

  @Get("estado")
  estado(): EstadoCargaAsistida {
    return { disponible: this.carga.disponible };
  }

  @Post()
  @HttpCode(200)
  // Más estricto que el global: cada pedido cuesta.
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @UseFilters(LimiteArchivoFilter)
  @UseInterceptors(FileInterceptor("archivo", { limits: { fileSize: MAX_BYTES, files: 1 } }))
  @ApiConsumes("multipart/form-data")
  @ApiBody({
    schema: {
      type: "object",
      properties: {
        texto: { type: "string", description: "Hasta 50.000 caracteres." },
        archivo: {
          type: "string",
          format: "binary",
          description: "CSV, XLSX, PDF, JPG, PNG o WebP; hasta 10 MB.",
        },
      },
    },
  })
  extraer(
    @Body() body: ExtraerDto,
    @UploadedFile() archivo?: Express.Multer.File,
  ): Promise<ExtraccionCampo> {
    return this.carga.extraer({ texto: body?.texto, archivo });
  }
}
