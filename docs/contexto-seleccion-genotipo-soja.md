# Selección de genotipo de soja a partir de ensayos de RECSO

Documento de contexto para el proyecto. Describe el problema, los datos de entrada, lo que se quiere conseguir en la v0 y lo que sigue en la v2. La solución es genérica: funciona para cualquier campo con coordenadas e historial. Estado al 28/11/2026.

## 1. El problema

Se quiere un sistema que funcione como un "cerebro" de ensayos comparativos de cultivares. Se le presenta un campo con sus datos de ambiente y el sistema recomienda qué genotipo de soja tiene el mejor rendimiento esperado en ese campo. Opcionalmente también ordena por margen sobre semilla.

- **El genotipo es la salida del modelo, no un input.**
- **Alcance de la v0:** soja de primera y de segunda, con los ensayos de secano de RECSO. Otros cultivos y otras redes quedan para después.

## 2. Qué se quiere conseguir en la v0

Dado un campo, el sistema devuelve por cada grupo de madurez un ranking de cultivares con:

- rinde esperado en kg/ha en el índice ambiental del campo, con su rango de incertidumbre;
- cantidad de ensayos y de campañas que sostienen el resultado;
- en qué porcentaje de ensayos cercanos el cultivar llevó "+" o "a" (frecuencia en el grupo líder);
- ajuste de su respuesta al ambiente (pendiente y R² contra la media del ensayo), sin umbral que lo descarte;
- margen sobre semilla, además del rendimiento.

Cada resultado tiene que mostrar de qué ensayos, campañas y localidades sale (trazabilidad).

## 3. Datos de entrada

### 3.1 Datos de RECSO

RECSO es la Red Nacional de Evaluación de Cultivares de Soja. La creó el INTA en 1980 y funciona con ASA desde 2004. En 2025/26 reunió más de 350 ensayos en 66 localidades, con 88 cultivares de 12 empresas, coeficientes de variación menores a 17 % y un 8 % de ensayos descartados.

La fuente es SoyVAR, la app de INTA Marcos Juárez que reúne las últimas 15 campañas (`https://www.recsoargentina.com/soyvar`, embebida desde `https://soyvar.shinyapps.io/soyvarpublish/`). No tiene descarga ni API. **La mayor parte de los datos ya está parseada en CSV.**

El CSV contiene, o debería contener:

- **Por ensayo:** campaña, localidad, grupo de madurez, código del ensayo (la época de siembra va dentro del código), cantidad de cultivares y media general en kg/ha.
- **Por cultivar en cada ensayo:** rinde en kg/ha, índice sobre la media y marca de significancia. "+" es el que más rindió y "a" marca a los que no se diferencian estadísticamente de él.

Lo que no viene: coordenadas, fecha exacta de siembra, coeficiente de variación por ensayo, empresa y características agronómicas del cultivar (fenología, botánicas y enfermedades; SoyVAR las muestra, pero no se sabe si se pueden extraer).

Pendiente: confirmar el esquema real del CSV y qué campañas faltan.

Contacto público de RECSO: Ing. Cristian Vissani, coordinador, INTA EEA Marcos Juárez, `vissani.cristian@inta.gob.ar`. No hay licencia ni términos de uso publicados.

### 3.2 Lo que carga el usuario (tres datos, todos obligatorios)

1. **Coordenadas del campo.**
2. **Rindes propios de soja por campaña,** en kg/ha, separados para soja de primera y de segunda. Su promedio es el índice ambiental del campo. Se pueden excluir años no cosechados.
3. **Época de siembra:** primera, segunda o ambas. Si son ambas, hay una corrida para cada una.

Un campo con dos ambientes distintos se corre dos veces, una por ambiente, cada una con sus coordenadas e historial.

### 3.3 Lo que obtiene el sistema por su cuenta

- **Ensayos de RECSO** a partir del CSV.
- **Coordenadas de las localidades de ensayo,** por geocodificación (OpenStreetMap) con una marca de confianza. Los nombres de localidad son ambiguos (hay localidades homónimas en varias provincias), así que hay que validar a mano o contra un listado oficial.
- **Costo de semilla y precio de la soja:** ver sección 6.
- **Densidad, kilos por bolsa y peso de mil semillas:** no se conocen de antemano. En la v0 se usan valores de referencia. La v2 los reemplaza (ver sección 8).

## 4. Ajustes del modelo (cuatro, con valor por defecto)

| Ajuste                       | Valores               | Por defecto                |
| ---------------------------- | --------------------- | -------------------------- |
| Campañas a usar              | 5, 7, 10, 12 o 15     | 5                          |
| Radio de búsqueda de ensayos | 0 a 300 km            | 150 km                     |
| Grupos de madurez a evaluar  | de 3 corto a 6 largo  | 4 corto, 4 largo y 5 corto |
| Elegir por                   | Rinde, margen o ambos | Ambos lado a lado          |

- **Campañas:** el máximo es 15 porque SoyVAR cubre las últimas 15. Más campañas estabilizan el índice del ambiente pero suman cultivares que ya no se venden.
- **Radio:** un radio chico deja pocos ensayos y uno grande mezcla ambientes distintos.
- **Sin banda sobre el rinde histórico:** se usan todos los ensayos disponibles dentro del radio y de las campañas elegidas, para maximizar la información de cada búsqueda.
- **Grupos de madurez:** la mayoría de la soja que se siembra es 4 corto, 4 largo y 5 corto.

## 5. Reglas fijas de la v0

- Cada época (primera o segunda) se corre por separado, con su historial y sus ensayos.
- Un cultivar se compara solo con ensayos de su grupo de madurez y de la época del campo. El resultado se muestra por grupo.
- Mínimos para dar un resultado: 3 localidades dentro del radio, y 5 ensayos y 2 campañas por cultivar. Si no se cumplen, el sistema avisa en lugar de dar un resultado.
- Se informa la frecuencia en el grupo líder ("+" y "a").
- No hay un umbral de R² que descarte cultivares. Se muestra el ajuste.
- Los datos del campo son privados.

## 6. Economía: precios que usa el sistema

**Margen sobre semilla** = rinde esperado en toneladas por el precio de la soja, menos el costo de semilla por hectárea. Con el mismo costo de semilla para todos los cultivares, el orden por margen coincide con el orden por rinde. Solo cambia cuando hay diferencias de costo entre cultivares.

### Semilla

- **Referencia oficial:** informe de Resultados Agrícolas del Ministerio de Agricultura, junio 2026, campaña 2026/27, zona núcleo norte. Semilla de soja de primera: 59,5 USD/ha. De segunda: 68,0 USD/ha. La semilla pesa en promedio 7,8 % de los gastos directos de los cultivos.
- **Por cultivar:** lista de Campo Simple (`https://www.camposimple.com.ar/default/semillas/soja.html`), consultada el 28/11/2026. Son 14 cultivares de Don Mario, Stine y NS, en USD por bigbag de 800 kg, de 840 a 1.120 USD, o 1,05 a 1,40 USD por kilo. Con 44,8 kg/ha equivalen a 47 a 63 USD/ha.
- **Límites de esa lista:** es de un solo distribuidor, sin fecha de vigencia, sin aclarar IVA ni condiciones de pago, y faltan otros semilleros. Los nombres comerciales no coinciden con los de RECSO (por ejemplo "46EA23 - Stine" y "ST 46EA23"), así que hace falta una tabla de equivalencias.
- **Regla propuesta:** si hay precio por cultivar se usa. Si no, se usa el costo de referencia regional.
- La lista está en `precios-semilla-camposimple.json`.

### Precio de la soja

- **FOB oficial** del Ministerio de Agricultura: 493 USD/t al 27/11/2026, en `https://www.magyp.gob.ar/mercadosagropecuarios/precios.php`. Se publica cada día en una página web. No se confirmó una API ni una serie descargable.
- **Chicago (CBOT):** unos 1.228 a 1.244 centavos por bushel el 17/11/2026, que equivalen a unos 451 a 457 USD/t (conversión propia). No se encontró la cotización del día.
- **Precio de cosecha usado por el Ministerio** en su informe de junio 2026: 327 USD/t (futuros de Buenos Aires para Rosario).
- **Importante:** el FOB es precio de exportación. Para el margen del productor hay que descontar derechos de exportación y gastos.

## 7. Qué ya se hizo

- **Cobertura de las redes de ensayo del país:** se catalogaron 11 redes y se analizaron 710 informes del repositorio del INTA. El repositorio (`repositorio.inta.gob.ar`) tiene OAI-PMH y OpenSearch, no REST. Buenos Aires y Córdoba concentran el conocimiento. Soja es el cultivo con la red más grande y consistente.
- **Elección de soja con RECSO como primera etapa,** por volumen, consistencia y vigencia. Trigo (red de INASE, con Excel público) sería la segunda opción y maíz la tercera.
- **Artifacts de referencia** (privados):
  - Cobertura de ensayos: `https://claude.ai/artifact/BeAeSghAn3A8ScNSswW7Ge`
  - Requisitos del modelo: `https://claude.ai/artifact/4qmNCBghWAxTwbwPCxFp7e`

## 8. Versión 2 (segunda iteración, alcanzable)

### 8.1 Densidad de siembra y costo de semilla

Falta definir la densidad de siembra para calcular el costo de semilla.

- **Cuenta:** kilos de semilla por hectárea = densidad (plantas por m²) × peso de mil semillas (g) ÷ 100. Costo por hectárea = kilos por hectárea × USD por kilo.
- **Referencia de la v0:** 28 plantas por m² y 160 g por mil semillas, o sea 44,8 kg/ha.
- **Qué falta:** una fuente de densidades recomendadas por época, grupo de madurez y ambiente, y el peso de mil semillas de cada cultivar (ficha técnica del semillero). Un criterio de partida, tomado del informe de una cátedra, es 25 a 30 plantas por m² en soja de primera y 35 a 40 en soja de segunda. Hay que verificarlo contra recomendaciones del INTA o de los semilleros antes de usarlo.

### 8.2 Clase de suelo a partir de las coordenadas

Objetivo: inferir la clase de suelo del campo (serie, capacidad de uso e índice de productividad) a partir de sus coordenadas, con datos públicos del INTA, para no pedírselo al usuario y para agrupar ensayos de ambiente parecido.

**No encontré una API pública nacional del INTA que devuelva la clase de suelo por coordenadas.** Lo que existe:

| Fuente                                                                             | Qué da                                                                                                                                                                                                                                                             | Estado                                                                                                                                                                                             |
| ---------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Cartas de suelos vectoriales del INTA, provincia de Buenos Aires (escala 1:50.000) | Mapa de suelos y series. Se consulta por punto dentro de polígono, de forma local                                                                                                                                                                                  | Verificado: Zenodo 7837681, licencia CC BY 4.0, abril 2023, archivo `1_Mapa_de_Suelos_BA_50000_V2.rar` de 107 MB. Falta comprobar los atributos (serie, capacidad de uso, índice de productividad) |
| Cartas de suelos de Córdoba                                                        | Mapa continuo en el geoportal MapasCordoba, con descarga en SHP, KML y JSON, y mapas de productividad derivados                                                                                                                                                    | Según un trabajo de IDERA, sin probar                                                                                                                                                              |
| SisINTA                                                                            | Más de 7.000 perfiles de suelo georreferenciados, con búsqueda por ubicación. El paquete de R SISINTAR trae `buscar_perfiles` (por ubicación y fechas), `check_sisinta` y una función de inicio de sesión                                                          | No verificado: el host `sisinta.inta.gob.ar` no respondió desde mi entorno. Puede requerir credenciales                                                                                            |
| Visor GeoINTA (`visor.geointa.inta.gob.ar`)                                        | Mapas de suelos, consumibles por WMS según una publicación                                                                                                                                                                                                         | No verificado: no respondió desde mi entorno. Conviene pedir el GetCapabilities desde otra red                                                                                                     |
| WMS de IDESF, provincia de Santa Fe (`https://aswe.santafe.gov.ar/idesf/wms`)      | La capa `minprod_aptitud_neta_suelos` responde consultas por punto, pero solo da la aptitud por departamento (por ejemplo clase A o B1 y hectáreas). La capa `ind_produccion`, "Suelos-índice de productividad (INTA)", falla hoy con un error de PostGIS por SRID | Probado: la primera es demasiado gruesa y la segunda no es usable                                                                                                                                  |

**Enfoque recomendado:** usar las cartas vectoriales por provincia como fuente principal, cargadas en una base espacial propia (GeoPackage o PostGIS) y consultadas por punto. SisINTA se usa como complemento (perfil más cercano) si se confirma el acceso. IDESF queda como respaldo grueso para Santa Fe.

**Pendientes para esta etapa:**

- Confirmar qué atributos trae cada carta vectorial (serie, clase de capacidad de uso, índice de productividad) y su vigencia.
- Cubrir las provincias sin fuente verificada (Santa Fe, Entre Ríos, La Pampa y el resto).
- Usar la clase de suelo como covariable para agrupar ensayos de ambiente parecido.

### 8.3 Fecha de siembra (análisis de costo)

Hoy el sistema distingue solo la época (primera o segunda), que viene dentro del código del ensayo. Agregar la fecha de siembra exacta permitiría comparar cada campo con ensayos sembrados en fechas parecidas.

**Qué se sabe de los datos.**

- Los informes de RECSO publican la fecha de siembra de cada ensayo. En la subregión II-4 de 2025/26 hubo 22 ambientes sembrados entre el 30 de octubre y el 29 de diciembre.
- RECSO cuenta de 80 a 100 ambientes por año para más de 350 ensayos. Un ambiente es una localidad en una fecha de siembra.
- La extracción de SoyVAR descripta en la sección 3.1 no trae la fecha. Falta confirmar si el código del ensayo la codifica o si hay una tabla de ambientes con fechas.

**Tres niveles, de menor a mayor costo** (las estimaciones de esfuerzo son mías, no medidas):

| Nivel  | Qué hace                                                                                          | Datos                                                              | Modelo                                        | Esfuerzo estimado                                                                                    |
| ------ | ------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------ | --------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| 0, hoy | Filtra por época (primera o segunda)                                                              | Ya está                                                            | Ya está                                       | Cero                                                                                                 |
| 1      | Filtra por una ventana de días alrededor de la fecha del campo                                    | Una columna nueva con la fecha de cada ensayo                      | Un filtro y un ajuste nuevo (ventana en días) | 1 a 2 días si la fecha sale de SoyVAR o del código. Más si hay que leerla de los PDF de los informes |
| 2      | Usa la fecha como variable continua y modela su interacción con el cultivar y el grupo de madurez | La misma columna, con suficiente variación por localidad y campaña | Modelo mixto, con riesgo de sobreajuste       | Varios días de modelado y validación. Conviene dejarlo para la v2                                    |

**Qué se pierde.**

- Una ventana angosta descarta ensayos. Con la fecha repartida en 60 días, una ventana de 15 días a cada lado se queda con aproximadamente la mitad si las fechas se reparten parejo, pero la cifra real depende del CSV. Hay que medirla.
- La fecha ya influye en la media de cada ensayo, que es el índice ambiental. Lo que la fecha agrega es la interacción entre cultivar y fecha, que es más difícil de estimar.
- La fecha que da el usuario es una intención y puede cambiar.

**Cómo medir antes de decidir.** Con el CSV de RECSO, contar por campaña cuántos ensayos caen dentro del radio y de la ventana para distintas fechas y distintos radios. Si el recorte deja menos de 3 localidades o de 5 ensayos por cultivar, el nivel 1 no alcanza.

**Recomendación.** Mantener la época en la v0, agregar el nivel 1 como ajuste opcional cuando se confirme que la fecha está disponible, y dejar el nivel 2 para después de validar el modelo.

## 9. Fuera de la v0 y de la v2

- ~~Carga automática de datos del campo con un LLM.~~ Implementada el 28/11/2026 como borrador del formulario, con OpenAI (modelo nano de GPT). Es la única excepción a "los datos del campo no salen a servicios externos": se manda sólo lo que el usuario sube, con consentimiento en cada envío. Ver `docs/especificacion-carga-llm.md`. No participa del ranking.
- Clima: serie diaria, balance hídrico y heladas.
- Sanidad y características del cultivar: fenología, características botánicas, enfermedades, tecnología y empresa.
- Calidad del grano.
- Validación dejando una campaña afuera.
- Precios de semilla de más semilleros.
- Otros cultivos (trigo, maíz) y otras redes.

## 10. Criterios para dar por lista la v0

- Con las campañas del CSV de RECSO cargadas, un campo con coordenadas, historial y época devuelve un ranking por grupo de madurez, con rinde esperado, rango, cantidad de ensayos y de campañas, frecuencia en el grupo líder y margen.
- Cada resultado se puede rastrear hasta los ensayos que lo sostienen.
- Los cuatro ajustes cambian el resultado y la interfaz avisa cuando faltan ensayos para dar uno.
- Funciona para campos de zonas distintas, no solo para uno.

## 11. Puntos abiertos

- Términos de uso de RECSO y SoyVAR para reutilizar los datos.
- Esquema real del CSV y campañas que faltan.
- Qué variables concretas trae cada categoría de características de cultivares en SoyVAR.
- Fuente automática y confiable para el precio FOB y fecha de vigencia de las listas de semilla.
- Nombres de cultivares entre campañas y entre fuentes, que pueden escribirse distinto.
- Fuente de densidades de siembra y del peso de mil semillas por cultivar.
- Acceso real a SisINTA y al visor GeoINTA, y atributos de las cartas de suelos vectoriales.

## 12. Cómo prefiere trabajar quien lleva el proyecto

- Español rioplatense, directo y sin rodeos.
- Pocas preguntas y pocas decisiones a la vez. Proponer un valor por defecto y avanzar.
- No anclarse en el método del informe de la cátedra que se usó como punto de partida. Es una referencia, no una especificación.
- Distinguir siempre lo verificado de lo estimado y decir qué falta confirmar.
