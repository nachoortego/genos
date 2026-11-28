# Genos

**Genética que se siembra.** Genos es una plataforma para consultoras agropecuarias: un catálogo y un modelo de genotipos que recomienda el mejor material para cada lote según sus parámetros (ambiente, fecha de siembra, napa, grupo de madurez) campaña a campaña.

Este documento es el manual de marca y la referencia para el equipo de frontend. Los valores exactos viven en `tokens.json`; los componentes, en `components/` (CSS en `components/bundle.css`); los logos, en Assets. Para implementar, leé también la sección **Desarrollo**.

---

## 1. Esencia

**El nombre.** *Genos* juega con dos lecturas:

- **γένος** (griego): linaje, descendencia, estirpe. Lo que hereda una semilla.
- **GenOS**: un sistema operativo para la genética. El software que ordena esa herencia y la vuelve decisión.

**El símbolo.** Una arveja partida en dos mitades, en homenaje a los experimentos de Gregor Mendel, que descubrió las leyes de la herencia cruzando arvejas:

- **Mitad lisa, amarilla** y **mitad rugosa, verde**: los dos rasgos que Mendel cruzó (color y textura de la semilla).
- **Dos mitades, un solo grano**: un alelo de cada progenitor, un genotipo.
- La semilla es también la **“o” de genos**: isotipo y logotipo son la misma pieza.

**Personalidad.** Rigurosa pero cercana. Habla como un ingeniero agrónomo con buen criterio: datos claros, sin vueltas, sin promesas que no se puedan sostener.

---

## 2. Logo

### Versiones

| Pieza | Archivo | Uso |
|---|---|---|
| Logotipo (logo largo) | `genos-logotipo.svg` | Uso principal, sobre fondos claros (Crema, blanco). |
| Logotipo negativo | `genos-logotipo-negativo.svg` | Sobre Monte u otros fondos oscuros. |
| Logotipo monocromo | `genos-logotipo-mono-monte.svg`, `-mono-blanco.svg` | Una tinta: sellos, grabados, documentos en blanco y negro, fondos fotográficos. |
| Isotipo (logo reducido) | `genos-isotipo.svg` | Avatar, redes, marca de agua, espacios cuadrados. |
| Isotipo negativo | `genos-isotipo-negativo.svg` | Sobre fondos oscuros. |
| Isotipo monocromo | `genos-isotipo-mono-monte.svg`, `-mono-blanco.svg` | Una tinta. Las mitades se separan con un corte en S. |
| Ícono de app / favicon | `genos-app-icon.svg`, `favicon.svg` y PNG | Siempre sobre el cuadrado Monte. |

El texto del logotipo está **vectorizado** (Outfit SemiBold 600, interletrado −22/1000): no hace falta tener la fuente para usarlo. **Nunca** se rearma el logo escribiendo “genos” con la fuente: usá siempre el SVG.

### Construcción

- La unidad **X** es el diámetro de la arveja, igual a la altura de las minúsculas (x-height) del logotipo.
- La arveja ocupa exactamente el lugar y la altura de la “o”.
- El corte entre mitades es una curva en S; la mitad derecha tiene 5 ondas (textura rugosa).

### Área de resguardo

- **Logotipo:** dejá libre al menos **½ X** en los cuatro lados.
- **Isotipo:** dejá libre al menos **¼ del diámetro** alrededor.
- Ningún texto, borde ni imagen puede entrar en esa zona.

### Tamaños mínimos

| Pieza | Digital | Impreso |
|---|---|---|
| Logotipo | 72 px de ancho | 20 mm de ancho |
| Isotipo | 24 px | 6 mm |
| Favicon | 16 px (usar `favicon.svg`, con fondo Monte) | — |

Por debajo de 24 px la textura rugosa no se distingue: está bien, la semilla bicolor sigue funcionando.

### Usos incorrectos

- No cambiar los colores de las mitades ni invertirlas (amarilla siempre a la izquierda).
- No girar, deformar, inclinar ni agregar sombras, contornos o degradés.
- No reemplazar la arveja por una “o” tipográfica ni escribir el logo con otra fuente.
- No agregarle hojas, tallos ni brotes: es una semilla, no una planta.
- No usar el logotipo color sobre Monte (usar el negativo) ni sobre fotos con poco contraste (usar el monocromo).
- No separar el isotipo del logotipo para armar “isotipo + genos”: en el logo largo la semilla ya es la “o”.

---

## 3. Color

### Paleta de marca

| Token | HEX | RGB | CMYK aprox. | Rol |
|---|---|---|---|---|
| `brand-monte` | #17331F | 23 51 31 | 75 30 85 75 | Principal. Logotipo, fondos de marca, botón primario. |
| `brand-amarilla` | #F2C230 | 242 194 48 | 0 22 85 0 | Acento. Mitad lisa de la semilla, lo destacado, lo elegido. |
| `brand-verde` | #4C8C2B | 76 140 43 | 70 20 100 5 | Mitad rugosa sobre claro. Gráfica, no texto chico. |
| `brand-verde-claro` | #6FB03F | 111 176 63 | 60 5 95 0 | Mitad rugosa sobre oscuro. |
| `brand-vaina` | #A9C47F | 169 196 127 | 35 5 60 0 | Apoyo suave: fondos de sección, ilustración. |
| `brand-crema` | #F7F4EA | 247 244 234 | 2 2 7 0 | Fondo de marca. |

Los valores CMYK son una aproximación de partida: para imprenta, pedí prueba de color sobre el papel final.

### Proporción

Aproximadamente **60 % Crema / blanco · 25 % Monte · 10 % verdes · 5 % Amarilla.** La amarilla es escasa a propósito: marca lo importante (el genotipo recomendado, la acción principal en modo oscuro). Si todo es amarillo, nada se destaca.

### Colores de interfaz

La interfaz usa tokens **semánticos** (`surface-*`, `ink-*`, `primary`, `accent`, `link`, `success`, `warning`, `danger`, `info`, `data-1…6`) con valor para **tema claro y oscuro**. Nunca uses un HEX suelto en el código: usá el token. Todos los pares texto/fondo indicados en cada token cumplen **WCAG AA (4,5:1)** en ambos temas; bordes de controles y foco, 3:1.

- `brand-verde` sobre Crema da 3,8:1: sirve para gráfica y texto grande (24 px o más), **no** para texto de cuerpo. Para links y texto verde usá `link`.
- `accent` (amarilla) nunca lleva texto blanco: siempre `on-accent` (Monte).
- Los estados (`success`, `warning`, `danger`) siempre van con ícono o texto: el color solo nunca es la única señal.
- Para gráficos de genotipos usá `data-1` a `data-6` en ese orden. `data-6` (Monte) se reserva para el testigo o la referencia.

---

## 4. Tipografía

| Familia | Uso | Pesos | Licencia |
|---|---|---|---|
| **Outfit** | Marca, títulos, texto e interfaz | Variable 100–900 (usamos 400, 500, 600, 700) | SIL OFL 1.1 |
| **IBM Plex Mono** | Datos: parámetros de lote, códigos de genotipo, cifras, rótulos (`eyebrow`) | 400, 500, 600 | SIL OFL 1.1 |

Los archivos `.woff2` están en `fonts/`. Escala (ver Typography): `display-xl` 64, `display-l` 48, `h1` 36, `h2` 28, `h3` 22, `h4` 18, `body-l` 18, `body` 16, `body-s` 14, `label` 14, `caption` 12, `data` 14, `data-l` 28, `eyebrow` 12.

Reglas:

- Títulos en Outfit 600, con interletrado negativo (ya está en los tokens). Nunca todo en mayúsculas, salvo el `eyebrow` en mono.
- Cifras y parámetros en IBM Plex Mono, con `font-variant-numeric: tabular-nums` en tablas.
- Texto de cuerpo nunca por debajo de 14 px en pantalla ni de 9 pt en impresos.
- Alineado a la izquierda. Largo de línea ideal entre 60 y 75 caracteres.

---

## 5. Forma, espacio y elevación

- **Espaciado** en base 4 px (`space-1` = 4 … `space-20` = 80). No uses valores fuera de la escala.
- **Radios redondeados**, como la semilla: `radius-sm` 10 en botones e inputs, `radius-lg` 22 en tarjetas, `radius-full` en pills y avatares.
- **Elevación** sutil: `shadow-1` en tarjetas, `shadow-2` solo en elementos flotantes (menús, modales). Preferí bordes (`border`) antes que sombras.
- Sin degradés, sin brillos, sin texturas de fondo. La única textura de la marca es el borde rugoso de la semilla.

---

## 6. Iconografía e imágenes

- Íconos de trazo, **Lucide** (lucide.dev, licencia ISC): trazo 1,75 px, 20 px en interfaz y 24 px en navegación, color `ink` o `ink-muted`. Los íconos de estado toman el color del estado.
- Nada de emojis en la interfaz.
- **Fotografía**: campo real, lotes, siembra, semillas en mano, ensayos. Luz natural, colores sin saturar. Nada de imágenes de banco de ADN azul ni laboratorios genéricos.
- La arveja se puede usar como **patrón gráfico** (mitades, discos) en piezas de marketing, siempre en colores de la paleta.

---

## 7. Voz y tono

Genos le habla a ingenieros agrónomos y consultores. Escribimos en **español rioplatense**, con **voseo**, profesional y directo.

| Sí | No |
|---|---|
| “Cargá los datos del lote para ver la recomendación.” | “¡Descubrí la magia de la genética! 🚀” |
| “Para este ambiente sugerimos un GM IV largo.” | “El mejor genotipo garantizado para tu campo.” |
| “No hay datos de napa para este lote. La recomendación puede variar.” | “Ups, algo salió mal.” |
| “3 genotipos cumplen con los parámetros.” | “¡Encontramos opciones increíbles para vos!” |

- **Concretos**: decimos qué, cuánto y por qué. Mostramos la base de cada recomendación.
- **Honestos**: no prometemos rindes; hablamos de probabilidades, ensayos y datos.
- **Vocabulario del campo** bien usado: ambiente, lote, campaña, GM (grupo de madurez), fecha de siembra, densidad, napa, testigo, ensayo.
- **Formatos**: coma decimal (`3,5 t/ha`), punto de miles (`3.480 ha`), campañas `26/27`, quincenas `2ª quinc. oct.`, unidades con espacio (`80 pl/m²`).
- Botones con verbo en infinitivo o imperativo con voseo, cortos: “Ver recomendación”, “Cargar lote”, “Exportar informe”.

---

## 8. Accesibilidad

- Contraste AA en todos los pares de tokens, en ambos temas (verificado).
- Áreas táctiles de 44 px como mínimo (botones e inputs estándar). El tamaño `sm` (36 px) es solo para tablas densas en escritorio.
- Foco siempre visible: anillo de 2 px con `focus`, separado 2 px.
- Nunca transmitir información solo con color: en gráficos, combinar color con etiqueta directa o forma.
