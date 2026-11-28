import { ApiProperty } from "@nestjs/swagger";
import { Transform, Type } from "class-transformer";
import {
  ArrayMaxSize,
  ArrayMinSize,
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
  ValidateBy,
  ValidateNested,
  type ValidationOptions,
} from "class-validator";
import type { Epoca } from "@boilerplate/types";

import { dentroDeLaRegion, LIMITES, REGION_NOMBRE } from "../region";

// La v0 trabaja sólo con campos de Santa Fe y Buenos Aires (ver ../region.ts).
export { LIMITES };
export const FUERA_DE_REGION = `Por ahora Genos trabaja con campos de ${REGION_NOMBRE}: esas coordenadas caen afuera.`;

/** Valida lat y lon juntas contra el contorno de la región; va en `lon`. */
function EnLaRegion(opciones?: ValidationOptions) {
  return ValidateBy(
    {
      name: "enLaRegion",
      validator: {
        validate: (lon: unknown, args) => {
          const lat = (args?.object as { lat?: unknown } | undefined)?.lat;
          // Si lat o lon no son números, ya lo avisan sus propios validadores.
          if (typeof lat !== "number" || typeof lon !== "number") return true;
          return dentroDeLaRegion(lat, lon);
        },
        defaultMessage: () => FUERA_DE_REGION,
      },
    },
    opciones,
  );
}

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
  @Transform(({ value }: { value: unknown }) => (typeof value === "string" ? value.trim() : value))
  @IsString({ message: "Poné un nombre para el campo." })
  @MinLength(1, { message: "Poné un nombre para el campo." })
  @MaxLength(80, { message: "El nombre puede tener hasta 80 caracteres." })
  nombre: string;

  @ApiProperty({ example: -33.89 })
  @IsNumber({}, { message: "La latitud tiene que ser un número." })
  lat: number;

  @ApiProperty({ example: -60.57 })
  @IsNumber({}, { message: "La longitud tiene que ser un número." })
  @EnLaRegion()
  lon: number;

  @ApiProperty({ type: [RindeCampoDto] })
  @IsArray({ message: "Los rindes tienen que venir en una lista." })
  @ArrayMinSize(1, {
    message: "Cargá al menos un rinde: es lo que ubica a tu campo entre los ensayos.",
  })
  @ArrayMaxSize(40, { message: "Se pueden cargar hasta 40 rindes por campo." })
  @ValidateNested({ each: true })
  @Type(() => RindeCampoDto)
  rindes: RindeCampoDto[];
}
