import { ApiProperty } from "@nestjs/swagger";
import { Type } from "class-transformer";
import {
  ArrayMaxSize,
  IsArray,
  IsIn,
  IsInt,
  IsNumber,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from "class-validator";
import type { Epoca } from "@boilerplate/types";

// Caja que contiene a la Argentina continental: RECSO sólo tiene ensayos acá.
export const LIMITES = { latMin: -55.1, latMax: -21.7, lonMin: -73.6, lonMax: -53.6 };
const LAT_FUERA = "La latitud tiene que caer en la Argentina (entre -55,1 y -21,7).";
const LON_FUERA = "La longitud tiene que caer en la Argentina (entre -73,6 y -53,6).";

export class RindeCampoDto {
  @ApiProperty({ example: "2023/24" })
  @IsString()
  @Matches(/^\d{4}\/\d{2}$/, { message: "La campaña tiene que tener el formato 2023/24." })
  campana: string;

  @ApiProperty({ enum: ["primera", "segunda"] })
  @IsIn(["primera", "segunda"])
  epoca: Epoca;

  @ApiProperty({ example: 3450 })
  @IsInt({ message: "El rinde va en kg/ha, sin decimales." })
  @Min(1, { message: "El rinde tiene que ser mayor que cero." })
  @Max(10000, { message: "El rinde no puede pasar de 10.000 kg/ha." })
  rindeKgHa: number;
}

export class CampoDto {
  @ApiProperty({ example: "La Esperanza, lote 4" })
  @IsString()
  @MinLength(1, { message: "Poné un nombre para el campo." })
  @MaxLength(80, { message: "El nombre puede tener hasta 80 caracteres." })
  nombre: string;

  @ApiProperty({ example: -33.89 })
  @IsNumber({}, { message: "La latitud tiene que ser un número." })
  @Min(LIMITES.latMin, { message: LAT_FUERA })
  @Max(LIMITES.latMax, { message: LAT_FUERA })
  lat: number;

  @ApiProperty({ example: -60.57 })
  @IsNumber({}, { message: "La longitud tiene que ser un número." })
  @Min(LIMITES.lonMin, { message: LON_FUERA })
  @Max(LIMITES.lonMax, { message: LON_FUERA })
  lon: number;

  @ApiProperty({ type: [RindeCampoDto] })
  @IsArray()
  @ArrayMaxSize(40, { message: "Se pueden cargar hasta 40 rindes por campo." })
  @ValidateNested({ each: true })
  @Type(() => RindeCampoDto)
  rindes: RindeCampoDto[];
}
