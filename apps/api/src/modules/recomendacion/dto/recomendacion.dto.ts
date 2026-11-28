import { ApiProperty } from "@nestjs/swagger";
import { Type } from "class-transformer";
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsIn,
  IsInt,
  IsNumber,
  IsString,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from "class-validator";
import type { CampanasAUsar, ElegirPor, Epoca, GrupoMadurez } from "@boilerplate/types";

export const GRUPOS: GrupoMadurez[] = ["3c", "3L", "4c", "4L", "5c", "5L", "6c", "6L", "7-8"];

export class AjustesDto {
  @ApiProperty({ example: 5, description: "Últimas N campañas con ensayos (1 a 30)." })
  @IsInt({ message: "Las campañas van en un número entero." })
  @Min(1, { message: "Usá al menos una campaña." })
  @Max(30, { message: "Se pueden usar hasta 30 campañas." })
  campanas: CampanasAUsar;

  @ApiProperty({ example: 150 })
  @IsNumber()
  @Min(0)
  @Max(300, { message: "El radio puede ser de hasta 300 km." })
  radioKm: number;

  @ApiProperty({ enum: GRUPOS, isArray: true })
  @IsArray()
  @ArrayMinSize(1, { message: "Elegí al menos un grupo de madurez." })
  @ArrayMaxSize(GRUPOS.length)
  @IsIn(GRUPOS, { each: true })
  gruposMadurez: GrupoMadurez[];

  @ApiProperty({ enum: ["rinde", "margen", "ambos"] })
  @IsIn(["rinde", "margen", "ambos"])
  elegirPor: ElegirPor;
}

export class PrecioSojaDto {
  @ApiProperty({ example: 327 })
  @IsNumber()
  @Min(1)
  @Max(2000)
  usdPorT: number;

  @ApiProperty({ example: "MAGyP, precio de cosecha" })
  @IsString()
  @MaxLength(120)
  fuente: string;

  @ApiProperty({ example: "2026-06" })
  @IsString()
  @MaxLength(40)
  fecha: string;
}

export class PedidoRecomendacionDto {
  @ApiProperty()
  @IsString()
  @MaxLength(40)
  campoId: string;

  @ApiProperty({ enum: ["primera", "segunda"] })
  @IsIn(["primera", "segunda"])
  epoca: Epoca;

  @ApiProperty({ type: AjustesDto })
  @ValidateNested()
  @Type(() => AjustesDto)
  ajustes: AjustesDto;

  @ApiProperty({ type: PrecioSojaDto })
  @ValidateNested()
  @Type(() => PrecioSojaDto)
  precioSoja: PrecioSojaDto;
}
