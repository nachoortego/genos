# Plan v0: selección de genotipo de soja (RECSO)

Complementa `docs/contexto-seleccion-genotipo-soja.md`. Contrasta ese plan con los datos reales, responde los puntos abiertos, define el motor de cálculo y deja el plan de trabajo para la sesión que lo implementa. Estado al 28/11/2026.

Convención: **[verificado]** sale de mirar los datos; **[hipótesis]** hay que confirmarlo; **[default]** es una decisión propuesta que se puede cambiar.

> El xlsx "Datos completos para trabajo integrador 2026" **no** es referencia ni caso de prueba: se adjuntó por error y le faltan datos.

## 1. Qué trae el CSV de SoyVAR

Revisado un solo archivo: `soyvar_2024-25_2023-24_parte1de8_…csv` (708 filas, 30 ensayos, 12 localidades).

### Esquema [verificado]

Formato largo: una fila por cultivar y ensayo.

| Columna               | Ejemplo         | Nota                                                                                                                         |
| --------------------- | --------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| `fuente`              | `SOYVAR`        | Constante                                                                                                                    |
| `campana`             | `2024/25`       |                                                                                                                              |
| `localidad`           | `BERROTARÁN`    | Mayúsculas, con tildes, **sin provincia**                                                                                    |
| `grupo_madurez`       | `4c`, `4L`      | En este archivo solo GM 4                                                                                                    |
| `codigo_ensayo`       | `25BER4c1`      | Ver abajo                                                                                                                    |
| `n_entradas_pub`      | `17`            | Coincide con las filas del ensayo en los 30 ensayos: la extracción está completa                                             |
| `media_pub_kg_ha`     | `3283`          | Es el promedio aritmético de todas las entradas (diferencia < 0,5 kg/ha). El índice ambiental del ensayo se puede recalcular |
| `ensayo_ok`, `motivo` | `true`, vacío   | El parser ya prevé marcar ensayos descartados. En este archivo no hay ninguno                                                |
| `orden`               | `1..33`         | Orden por rinde dentro del ensayo                                                                                            |
| `cultivar`            | `DM 40E23 SE`   | Nombre tal como lo publica SoyVAR                                                                                            |
| `rinde_kg_ha`         | `3620`          |                                                                                                                              |
| `sig`                 | `+`, `a`, vacío | Un solo `+` por ensayo                                                                                                       |
| `indice_pct`          | `110.2`         | rinde / media × 100                                                                                                          |
| `descargado`          | timestamp       | Trazabilidad de la extracción                                                                                                |

### Código de ensayo

Patrón [verificado]: `AA` + `LLL` + `GM` + dígito opcional + letra opcional.

- `AA` es el año de cosecha: `24` = 2023/24, `25` = 2024/25.
- `LLL` es la localidad en 3 letras, con mayúsculas y minúsculas mezcladas (`AdM` = Adelia María).
- Ejemplos con dígito y letra: `25PER4L1I`, `25PER4L2I`, `25PER4LA`, `24ROJ4L1B`, `24ROJ4L1G`, `24ROJ4L2G`.

**El dígito final** (informado por quien lleva el proyecto el 28/11/2026; verificarlo en la fase 1 contra un informe de RECSO) es el **orden cronológico de la fecha de siembra** para ese GM en esa localidad y campaña:

- `1`: primera época, la fecha óptima de la región (octubre o principios de noviembre en la zona núcleo).
- `2`: segunda fecha, más tardía (fines de noviembre o diciembre). Suele ser siembra tardía o soja sobre un antecesor como trigo.
- `3`: tercera fecha. Es excepcional: tres fechas escalonadas en la misma localidad y campaña.

Esto explica lo que se ve en los datos:

- En Pergamino 2024/25, `4L1I` tiene media 4.249 y `4L2I` 2.955. Cuadra con una fecha tardía o de segunda.
- En Rojas 2023/24, `4L2G` (5.198) rinde más que `4L1G` (4.935). Una segunda fecha no siempre rinde menos. Por eso **el `2` no equivale a "soja de segunda"**: puede ser una primera tardía.

**[default]** Cómo se mapea el código a la época del campo:

| Código                        | Época que se usa en la v0                                                                                                            |
| ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| `1` o sin dígito (`25PER4LA`) | Primera. Sin dígito se marca `fecha_inferida = true`. En Pergamino, `4LA` (4.707) rinde como `4L1I`                                  |
| `2` o `3`                     | "Tardía o segunda". Un campo de soja de segunda se compara con estos ensayos y la interfaz avisa que pueden incluir primeras tardías |

Cuando haya fecha de siembra o antecesor por ensayo (nivel 1 de la sección 8.3 del contexto), este mapeo se reemplaza por el dato real.

**La letra final** (`I`, `A`, `B`, `G`) **[hipótesis]** identifica un sitio o manejo dentro de la localidad. `24ROJ4L1B` (3.484) y `24ROJ4L1G` (4.935) son la misma localidad, campaña, GM y fecha, con 1.450 kg/ha de diferencia. Se tratan como ensayos distintos. El mínimo de "3 localidades" cuenta localidades distintas, no ensayos.

### Anomalías [verificado]

- `25PER4L1I` tiene un `+` y ninguna `a` entre 33 cultivares. Con CV cercanos a 10 % es poco creíble. **[default]** Si un ensayo no tiene ninguna `a`, la frecuencia en el grupo líder de ese ensayo se marca "sin dato" en lugar de contarla como cero.
- No hay CV, DMS ni repeticiones. La incertidumbre tiene que salir de la variación entre ensayos, no de dentro de cada ensayo.

### Nombres de cultivares [verificado]

61 nombres en un archivo. Problemas:

- Espacios inconsistentes: `DM 40R21 STS` y `DM40R26`.
- Marca adelante o atrás: `4323 E NS` y `NS 4642 STS`.
- Prefijos distintos de la misma marca: `BIO 4.12 STS`, `BIOCERES 4.52`, `BIO E 4.53 SE` y `E 4.53 STS SE`. Los dos últimos pueden ser el mismo cultivar.
- Nombres casi iguales que son cultivares distintos: `DM 40E23 SE` y `DM40E25 SE` (el número final es el año de registro).

**[default]** Clave canónica (mayúsculas, sin espacios ni puntos) más una tabla de alias revisada a mano. La clave nunca une dos nombres con distinto número. Los casos dudosos van a una lista para que los revise una persona.

### Cobertura (por los nombres de archivo, sin abrir los demás)

| Campañas             | Partes descargadas | Estado                                   |
| -------------------- | ------------------ | ---------------------------------------- |
| 2024/25 y 2023/24    | 8 de 8             | Completas                                |
| 2021/22 a 2017/18    | 1 de 8             | Faltan 7 partes                          |
| 2022/23              | ninguna            | Falta                                    |
| 2025/26              | ninguna            | Falta. Confirmar si SoyVAR ya la publica |
| 2016/17 y anteriores | ninguna            | Falta                                    |

Con el default de 5 campañas (2021/22 a 2025/26) **hoy hay datos completos de 2 campañas**. Hay que bajar como mínimo 2022/23, 2025/26 si existe, y las partes 2 a 8 de 2021/22.

No se sabe cómo se reparten las "partes": la parte 1 mezcla Córdoba, Buenos Aires y Santa Fe y trae solo GM 4. Puede haber filas repetidas entre partes. La ingesta deduplica por `(codigo_ensayo, cultivar)`.

## 2. Respuestas a los puntos abiertos

| Punto abierto                                             | Respuesta                                                                                                                                                                                                                                                                                  |
| --------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Esquema real del CSV                                      | Resuelto en la sección 1                                                                                                                                                                                                                                                                   |
| Campañas que faltan                                       | Tabla de cobertura de la sección 1                                                                                                                                                                                                                                                         |
| Términos de uso de RECSO y SoyVAR                         | Los datos no lo resuelven. **[default]** Uso interno mientras sea prototipo, los CSV crudos fuera de git y cita "Fuente: RECSO (INTA–ASA), SoyVAR" en cada resultado. Antes de mostrárselo a terceros, escribirle a Vissani. Lo hace una persona, no el agente                             |
| Nombres de cultivares                                     | Clave canónica y tabla de alias (sección 1). Un LLM puede proponer equivalencias fuera de línea, incluidas las de Campo Simple, pero la tabla la aprueba una persona                                                                                                                       |
| Precio FOB automático                                     | No hace falta en la v0. Con costo de semilla igual para todos, el precio cambia el nivel del margen pero no el orden. **[default]** Precio neto al productor como parámetro editable, con fecha y fuente, que arranca con un valor de referencia cargado a mano. Nada de scraping en la v0 |
| Vigencia de la lista de semilla                           | Se guarda la fecha de consulta (28/11/2026) junto al precio y se muestra                                                                                                                                                                                                                   |
| Características de cultivares en SoyVAR                   | Fuera de la v0                                                                                                                                                                                                                                                                             |
| Densidad y peso de mil semillas                           | v2. La v0 sigue con 44,8 kg/ha                                                                                                                                                                                                                                                             |
| SisINTA, GeoINTA y cartas de suelos                       | v2. No bloquean                                                                                                                                                                                                                                                                            |
| **Nuevo:** qué significan el dígito y la letra del código | El dígito es el orden de la fecha de siembra, con el mapeo de la sección 1. La letra queda como hipótesis y no bloquea                                                                                                                                                                     |
| **Nuevo:** provincia de cada localidad                    | El CSV no la trae. Tabla de localidades geocodificada y revisada a mano (son del orden de 100)                                                                                                                                                                                             |
| **Nuevo:** escala del índice ambiental                    | La mezcla de años se corrige emparejando por campaña. La brecha entre lote y ensayo no se puede medir: se controla con un chequeo de sensibilidad de ±15 % (sección 3.2)                                                                                                                   |

## 3. Motor de cálculo

### 3.1 Decisión: estadística determinista, sin red neuronal y sin LLM en el cálculo

| Opción                                         | Veredicto                      | Por qué                                                                                                                                                                                                    |
| ---------------------------------------------- | ------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Red neuronal o ML de caja negra                | No                             | Son miles de filas por GM, con desbalance fuerte. Sobreajusta, no da intervalos honestos y rompe la trazabilidad                                                                                           |
| LLM en el cálculo                              | No                             | Los números tienen que ser reproducibles y auditables. Además, los datos del campo son privados                                                                                                            |
| LLM fuera de línea                             | Sí, acotado                    | Proponer equivalencias de nombres (con aprobación humana). Más adelante, redactar la explicación de un resultado ya calculado                                                                              |
| AMMI o GGE                                     | No en la v0                    | Piden ensayos balanceados, y acá los cultivares cambian todos los años                                                                                                                                     |
| **Regresión de Finlay–Wilkinson por cultivar** | **Sí, v0**                     | Es lo que pide el plan (pendiente y R² contra la media del ensayo). Es explicable y cada número se rastrea hasta sus ensayos                                                                               |
| Modelo mixto con regresión aleatoria (BLUP)    | v0.1, si la validación lo pide | Es el mismo modelo pero achica las pendientes inestables de cultivares con pocos ensayos hacia la media del GM. Se adopta solo si la medición de la fase 4 muestra que el de la fila anterior es inestable |

### 3.2 Cálculo de la v0

Para una época, un GM y un ajuste (campañas y radio):

1. **Ensayos elegibles:** `ensayo_ok`, de la época y del GM, dentro de las campañas elegidas y a una distancia del campo menor o igual al radio (haversine contra la tabla de localidades). Si hay menos de 3 localidades, el sistema avisa y no da resultado.
   - **Campañas [decidido 28/11/2026]:** "últimas N campañas" son las últimas N **con ensayos de ese GM y esa época**, no las últimas N del calendario. Hoy 2023/24 y 2024/25 sólo traen GM 4: para los demás GM, las 5 campañas son 2017/18 a 2021/22. La interfaz muestra qué campañas se usaron.
2. **Índice ambiental del ensayo:** `media_pub_kg_ha` (verificado que es la media de las entradas).
3. **Posición del campo, x₀.** El plan original toma el promedio de los rindes del campo. Hay dos sesgos:
   - **Escala:** el rinde de lote suele ser menor que el de microparcela, así que con x₀ en escala de lote el campo queda como un ambiente peor de lo que es para la regresión.
   - **Años:** el promedio mezcla campañas que pueden no coincidir con las de los ensayos. Por ejemplo, una sequía como 2022/23.

   **[default]** Emparejar por campaña. Para cada campaña con rinde del campo y ensayos cercanos de esa época, se calcula r_c = rinde del campo / media de las medias de esos ensayos. Después, x₀ = mediana(r_c) × media de las medias de los ensayos elegibles. Si no hay ninguna campaña en común, se usa el promedio simple y se avisa. Se muestran los dos valores para comparar.

   **Esto corrige los años, no la escala.** r_c junta la brecha entre lote y microparcela con la calidad propia del lote, y con datos de RECSO no se pueden separar. **[default]** No se corrige la escala. El resultado informa si el primero del ranking cambia al recalcular con x₀ × 0,85 y x₀ × 1,15. Si cambia, la interfaz avisa que el orden depende de esa brecha. Más adelante se puede sumar un parámetro de brecha si aparece una fuente para estimarla.

4. **Por cultivar:** regresión rinde = a + b·media_ensayo con mínimos cuadrados sobre sus ensayos elegibles. Mínimos: 5 ensayos y 2 campañas.
   - Si no los cumple, no se oculta: aparece abajo como "datos insuficientes", con lo que tenga. Así se ven los cultivares nuevos, que son los que se venden.
   - Si x₀ cae fuera del rango de medias de sus ensayos, se marca "extrapolación".
5. **Salida por cultivar:**
   - ŷ(x₀) con intervalo de predicción al 80 %;
   - b y R²;
   - cantidad de ensayos, campañas y localidades;
   - frecuencia de "+" o "a", sobre los ensayos que tienen dato de significancia;
   - índice relativo medio;
   - margen = ŷ/1000 × precio − costo de semilla por ha.
6. **Ranking por GM** según ŷ, según el margen, o los dos lado a lado. Los cultivares cuyo intervalo se superpone con el del primero se marcan como "no distinguible del primero", para no vender un orden falso.
7. **Trazabilidad:** cada fila abre la lista de sus ensayos con código, campaña, localidad, distancia, rinde, media y marca de significancia.

Todo es determinista: la misma entrada da la misma salida. La versión de los datos queda guardada con cada consulta.

### 3.3 Medir antes de decidir (fase 4)

El contexto deja la validación fuera de la v0 como funcionalidad del producto. **[default, mi recomendación]** Hacer igual un backtest corto como análisis, sin pantalla. Sin él no hay forma de saber si el ranking le gana a algo trivial ni de elegir el radio por defecto.

- Dejar una campaña afuera, predecir los rindes de esa campaña en cada localidad con las demás y comparar contra lo observado:
  - correlación de rangos;
  - acierto del cultivar ganador;
  - error en kg/ha.
- Comparar contra dos referencias simples: el índice relativo medio del cultivar y su frecuencia en el grupo líder.
- Barrer radios de 50, 100, 150, 200 y 300 km y campañas 5, 7 y 10. Para cada combinación medir el error y cuántos cultivares cumplen los mínimos.
- Repetir con el modelo mixto (sección 3.1) y adoptarlo solo si mejora.

### 3.4 La regresión explicada, con datos reales

**Idea.** Cada ensayo es un ambiente. Su media, el promedio de todos los cultivares, mide qué tan bueno fue ese ambiente ese año: suelo, lluvia, fecha y manejo juntos. Para cada cultivar se ponen en un gráfico sus rindes (eje y) contra la media de cada ensayo donde estuvo (eje x), y se ajusta una recta:

```
rinde_cultivar = a + b × media_ensayo
```

- **b, la pendiente, es la respuesta al ambiente.**
  - Con b = 1, el cultivar acompaña al promedio.
  - Con b > 1, saca más ventaja en ambientes buenos y pierde más en los malos.
  - Con b < 1, es más estable: defiende en ambientes pobres y se queda atrás en los buenos.
- **R² es qué tan bien describe la recta al cultivar.** Un R² bajo indica que su comportamiento depende de algo que la media del ensayo no captura, como sanidad, fecha o suelo. No lo descarta, pero baja la confianza.
- **El rinde esperado en el campo es ŷ = a + b × x₀,** donde x₀ es el índice ambiental del campo (sección 3.2, paso 3). Como cada cultivar tiene su propia pendiente, **el orden puede cambiar según el ambiente**: no hay un único "mejor", sino un mejor para cada nivel de ambiente.
- **El intervalo sale de cuánto se apartan los ensayos de la recta.** Es más ancho con pocos ensayos y cuando x₀ queda lejos del centro de los datos:

```
s  = desvío de los residuos, con n − 2 grados de libertad
se = s × √(1 + 1/n + (x₀ − x̄)² / Σ(x − x̄)²)
intervalo 80 % = ŷ ± t(0,90; n − 2) × se
```

**Ejemplo real.** GM 4 corto, 15 ensayos de 2023/24 y 2024/25 en 11 localidades, del CSV `parte1de8`, con todas las fechas mezcladas. Es solo una ilustración, no un resultado:

| Cultivar    | a    | b    | R²   | En grupo líder | ŷ con x₀ = 3.000 | ŷ con x₀ = 4.500 |
| ----------- | ---- | ---- | ---- | -------------- | ---------------- | ---------------- |
| DM 40E23 SE | 650  | 0,88 | 0,94 | 12 de 15       | 3.303 ± 368      | 4.630 ± 358      |
| 4323 E NS   | 586  | 0,87 | 0,86 | 9 de 15        | 3.200 ± 590      | 4.508 ± 574      |
| LG 4311     | −102 | 1,02 | 0,93 | 9 de 15        | 2.953 ± 457      | 4.481 ± 445      |

Cómo leerlo:

- **DM 40E23 SE es estable** (b < 1) y le saca unos 350 kg/ha a LG 4311 en un ambiente de 3.000. En uno de 4.500 la ventaja baja a unos 150.
- **LG 4311 es el que más responde al ambiente** (b ≈ 1). Las rectas se cruzan cerca de los 5.400 kg/ha: en un campo de ambiente mejor que ese, LG 4311 pasaría adelante. Ahí se ve por qué la posición del campo, x₀, decide el orden.
- **4323 E NS tiene un R² más bajo.** Su intervalo es más ancho y se superpone con los otros dos: queda marcado como "no distinguible del primero".

**Límites que hay que tener presentes.**

- **Pendientes inestables:** con 5 ensayos, una sola localidad rara cambia mucho la pendiente. Por eso se mide en la fase 4 y existe la opción del modelo mixto.
- **Extrapolación:** no se predice fuera del rango de medias de los ensayos del cultivar sin marcarlo.
- **Circularidad:** la media del ensayo incluye al propio cultivar. Con 16 a 33 entradas por ensayo el efecto es chico. Si el backtest muestra que pesa, se usa la media sin el cultivar.

## 4. Arquitectura en este repo

- **Ingesta (TypeScript, script en `apps/api`):**
  - lee `data/raw/soyvar/*.csv` (con `data/raw/` en `.gitignore`);
  - deduplica, parsea el código y normaliza nombres;
  - carga en Postgres. Es idempotente.
- **Prisma:**
  - `Localidad` (nombre, provincia, lat, lon, confianza, fuente de geocodificación, revisada);
  - `Ensayo` (código, campaña, localidad, GM, época, fecha o sitio, n de entradas, media, ok, motivo);
  - `Cultivar` (nombre canónico, empresa si se conoce);
  - `CultivarAlias` (alias, fuente);
  - `Resultado` (ensayo, cultivar, rinde, sig, índice, orden);
  - `PrecioSemilla` (cultivar o referencia regional, USD por ha o por kg, fuente, fecha);
  - `Campo` y `RindeCampo`, privados del usuario dueño.
- **Motor:** funciones puras en TypeScript dentro de un módulo `recomendacion` de la API, testeadas con `node:test` sobre datos sintéticos con resultado conocido. Mínimos cuadrados, intervalo y haversine no necesitan librerías pesadas.
- **Análisis (Python, `analysis/`, no se deploya):** perfilado de los CSV y backtest. Lee los mismos datos ya normalizados. Si se adopta el modelo mixto, primero se valida en Python y después se porta o se evalúa si conviene un servicio aparte.
- **Geocodificación:** Nominatim, 1 pedido por segundo, User-Agent genérico. Resultado en un CSV versionado `data/localidades.csv` (coordenadas públicas de localidades, no datos de RECSO) con columnas `confianza` y `revisada`. Las dudosas, como las homónimas o las de baja confianza, se listan para revisión humana.
- **Web:** una página con formulario (lat y lon, rindes por campaña y época, época, cuatro ajustes), resultado por GM, panel de trazabilidad y avisos. Estados de carga, vacío y error (regla 10 de AGENTS.md).

## 5. Fases para la sesión que implementa

Cada fase termina con algo verificable. Las compuertas (⛔) se cortan y se reportan al humano.

| Fase | Qué hace                                                                                                                                              | Termina cuando hay                                                                                                                                                                                              | Compuerta                                                                                                                                                                       |
| ---- | ----------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 0    | Leer AGENTS.md, `get_context` del MCP hub-context y este plan. Rama `feat/v0-seleccion-soja`                                                          | Nada                                                                                                                                                                                                            | Ninguna                                                                                                                                                                         |
| 1    | Copiar los CSV a `data/raw/soyvar/` (ignorado por git). Perfilar todos                                                                                | `docs/datos/perfil-soyvar.md` con: cobertura por campaña, GM y fecha (dígito); duplicados entre partes; patrones de código, incluidos los que no encajan; anomalías de `sig`; cultivares por campaña y rotación | Ninguna. Intentar verificar el mapeo del código (sección 1) contra un informe público de RECSO y dejar el resultado en el perfil. Si no se puede, seguir con el default         |
| 2    | Tabla de localidades geocodificada. Clave canónica de cultivares y propuestas de alias                                                                | `data/localidades.csv` y `data/cultivares-alias.csv`, con la lista de dudosos                                                                                                                                   | ⛔ Revisión humana de los dudosos (se puede seguir con lo que no es dudoso)                                                                                                     |
| 3    | Schema de Prisma, migración e ingesta idempotente                                                                                                     | Base cargada. Conteos iguales al perfil                                                                                                                                                                         | Ninguna                                                                                                                                                                         |
| 4    | Backtest en Python (sección 3.3), con un comando para repetirlo                                                                                       | `docs/datos/backtest-v0.md` con la recomendación de radio, campañas y modelo                                                                                                                                    | ⛔ Solo con 4 campañas o más: si Finlay–Wilkinson no le gana a las referencias simples, parar y reportar. Con menos campañas (hoy hay 2), el resultado es preliminar y no frena |
| 5    | Motor en TypeScript con tests                                                                                                                         | Tests verdes, incluidos casos de "datos insuficientes", "extrapolación" y "menos de 3 localidades"                                                                                                              | Ninguna                                                                                                                                                                         |
| 6    | Endpoints (`POST /recomendacion`, CRUD de campos privados) y la página web                                                                            | Recorrido completo en local                                                                                                                                                                                     | Ninguna                                                                                                                                                                         |
| 7    | Criterios de la sección 10 del contexto, probados con 3 campos sintéticos de zonas distintas (norte de Buenos Aires, sur de Córdoba, sur de Santa Fe) | Lista de criterios cumplidos con evidencia                                                                                                                                                                      | Ninguna                                                                                                                                                                         |

## 6. Qué tiene que hacer una persona (no el agente)

1. Bajar de SoyVAR 2022/23, las partes 2 a 8 de 2021/22 y, si existe, 2025/26. Para correr 7, 10 o 15 campañas, también las anteriores.
2. Revisar las localidades y los alias dudosos que liste la fase 2.
3. Escribirle a RECSO por los términos de uso antes de mostrar resultados a terceros.
4. El proyecto no está registrado en el Hub (`get_context` no lo encontró). Solo hace falta para deployar.
