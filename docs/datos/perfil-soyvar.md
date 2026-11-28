# Perfil de los ensayos de SoyVAR

Fuente única de la ingesta desde el 28/11/2026: `ensayos_limpios.csv`, un consolidado ya limpio de SoyVAR (RECSO, INTA–ASA). Está versionado en `data/raw/soyvar-limpio/` (decisión del 28/11/2026 para la hackatón, aunque RECSO no publica licencia; cita "Fuente: RECSO (INTA–ASA), SoyVAR") y se carga con:

```bash
docker compose exec api pnpm db:ingesta
```

La ingesta (`apps/api/prisma/ingesta-soyvar.ts`) es idempotente. La base queda igual a los CSV de esa carpeta, y cada corrida queda registrada en `ingestas_datos` con el sha256 de los archivos. Si después se agregan campañas en otro CSV con las mismas columnas, va a la misma carpeta y se vuelve a correr. Las filas repetidas entre archivos se deduplican por (código, clave de cultivar).

Convención: **[verificado]** sale de los datos; **[hipótesis]** hay que confirmarlo.

## Qué trae [verificado]

| Qué                     | Valor                                |
| ----------------------- | ------------------------------------ |
| Filas (cultivar×ensayo) | 17.041, sin duplicados               |
| Ensayos                 | 1.078 (1.070 válidos)                |
| Localidades             | 112                                  |
| Cultivares (clave)      | 321, con 323 nombres publicados      |
| Entradas por ensayo     | entre 5 y 33, mediana 16             |
| Campañas                | 2017/18 a 2021/22, 2023/24 y 2024/25 |

Lo que se verificó contra los datos:

- `n_entradas_pub` coincide con la cantidad de filas en todos los ensayos.
- `media_pub_kg_ha` es la media de los rindes, con 0,5 kg/ha de diferencia como mucho. La ingesta lo vuelve a chequear en la base.
- Contiene 7.999 de las 8.003 filas de los 9 CSV crudos que había antes (`data/raw/soyvar/`), con los mismos rindes. Las 4 que faltan son de ensayos que el parser anterior ya había descartado por "sin tabla/encabezado".
- La clave de cultivar une nombres que sólo difieren en espacios: `DM 40E23 SE` / `DM 40E23SE` y `DM 63I64 IPRO` con un espacio duro. Ninguna clave une nombres con distinto número.

### Columnas

El CSV trae las columnas `red_id, clave_fuente, campana, localidad, grupo_madurez, epoca, n_entradas_pub, media_pub_kg_ha, valido, motivo, cultivar, clave_cultivar, rinde_kg_ha, indice_pct, sig, fuente`.

**`epoca` no trae la época: trae el código de ensayo de RECSO** (`22AdM4c1`). La ingesta lo guarda como `ensayos.codigo` y saca la época del dígito de fecha. No trae `orden`: la ingesta lo recalcula por rinde dentro de cada ensayo.

### Ensayos inválidos (`valido = False`)

| Ensayo                                                  | Motivo                                  |
| ------------------------------------------------------- | --------------------------------------- |
| `18LaC5c1`                                              | 16 índices no coinciden con rinde/media |
| 7 ensayos de GM 7-8 de 2021/22 (`22*7-81`, `22PAR7-82`) | Menos de 4 cultivares                   |

Se cargan con `valido = false` para la trazabilidad, pero el motor no los usa.

## Código de ensayo [verificado]

Los 1.078 códigos siguen el patrón `AA` + sitio + GM + dígito opcional + letras opcionales, si se usa el GM de su columna como ancla. En todos, `AA` coincide con el año de cosecha de la campaña. Casos que el patrón del plan no preveía:

- El sitio puede tener dígitos o Ñ: `209dJ3L1` (9 de Julio), `19VCÑ…`.
- El GM `7-8` tiene guion: `22SCH7-81`.
- Hay sufijos de dos letras: `SF`, `CF`, `ST`, `DM`, `PR`.
- Hay dígitos de fecha 3 (14 ensayos) y **4 (10 ensayos)**.

| Dígito  | Ensayos | Época que usa la v0       |
| ------- | ------- | ------------------------- |
| `1`     | 911     | Primera                   |
| ninguno | 4       | Primera, `fecha_inferida` |
| `2`     | 139     | Tardía o segunda          |
| `3`     | 14      | Tardía o segunda          |
| `4`     | 10      | Tardía o segunda          |

El mapeo sigue siendo el default de la sección 1 del plan. No se verificó contra un informe de RECSO.

**El sitio del código no siempre es la localidad publicada [hipótesis].** En 8 localidades, algunos ensayos tienen otras letras de sitio. Por ejemplo, `FON` (Fontezuela) figura en PERGAMINO, `MBY` (Monte Buey) en JUSTINIANO POSSE, y `JVG` y `CCJ` en METÁN. Parece que SoyVAR agrupa sitios vecinos bajo una localidad. Para la distancia se usa la localidad publicada, y las letras quedan en `ensayos.sitio_codigo` por si la geocodificación (fase 2) necesita separar sitios.

## Cobertura de ensayos válidos por GM y campaña [verificado]

Cada celda dice primera / tardía o segunda.

| GM  | 17/18 | 18/19 | 19/20 | 20/21 | 21/22 | 23/24 | 24/25 |
| --- | ----- | ----- | ----- | ----- | ----- | ----- | ----- |
| 3c  | 18/0  | 19/3  | 19/2  | 20/5  | 14/4  | –     | –     |
| 3L  | 22/1  | 22/4  | 22/2  | 24/5  | 17/5  | –     | –     |
| 4c  | 22/1  | 23/4  | 22/3  | 24/5  | 21/5  | 42/9  | 40/9  |
| 4L  | 24/2  | 28/5  | 26/4  | 24/6  | 22/5  | 44/10 | 43/12 |
| 5c  | 20/1  | 24/5  | 25/4  | 22/5  | 21/6  | –     | –     |
| 5L  | 14/1  | 16/5  | 19/3  | 14/2  | 11/2  | –     | –     |
| 6c  | –     | –     | 19/3  | 14/2  | 12/2  | –     | –     |
| 6L  | –     | –     | 18/2  | 14/2  | 7/2   | –     | –     |
| 7-8 | –     | 12/1  | 13/2  | 11/1  | –     | –     | –     |

**2023/24 y 2024/25 sólo traen GM 4.** Para los demás GM, la campaña más reciente es 2021/22. El default de 5 campañas (2021/22 a 2025/26) deja a esos GM con una sola campaña, así que ningún cultivar llega al mínimo de 2 campañas. Hay dos salidas:

- bajar los GM 3, 5, 6 y 7-8 de 2023/24 y 2024/25, si SoyVAR los publica;
- que el motor tome las últimas N campañas con datos para cada GM, en lugar de las últimas N del calendario.

**Decidido (28/11/2026): la segunda.** El motor toma las últimas N campañas con ensayos de ese GM y esa época (plan, sección 3.1).

## Significancia (`sig`) [verificado]

- 1.072 `+`, 8.811 `a` y 7.158 vacíos.
- 27 ensayos válidos no tienen ninguna `a`. Con el default del plan, su frecuencia en el grupo líder cuenta como "sin dato".
- 6 ensayos válidos no tienen exactamente un `+`.

## Cultivares y rotación [verificado]

| Campaña | Cultivares |
| ------- | ---------- |
| 2017/18 | 89         |
| 2018/19 | 94         |
| 2019/20 | 123        |
| 2020/21 | 105        |
| 2021/22 | 117        |
| 2023/24 | 44         |
| 2024/25 | 50         |

De los 321 cultivares, 171 aparecen en 2 campañas o más y 150 en una sola.

## Pendiente

1. ~~Decidir cómo cuentan las campañas para los GM sin 2023/24 ni 2024/25.~~ Decidido: últimas N con datos.
2. Bajar 2022/23 y, si existen, 2025/26 y los GM distintos de 4 de 2023/24 y 2024/25.
3. ~~Geocodificar las 112 localidades.~~ Hecho: `data/localidades.csv` (con `python3 -I analysis/geocodificar.py`). 99 quedaron con confianza alta; las 13 restantes tienen una nota y esperan revisión humana (columna `revisada`). La ingesta carga las coordenadas.
