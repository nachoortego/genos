# Logo

Las piezas de la marca Genos: logotipo (logo largo, la arveja como “o”) e isotipo (logo reducido, la arveja sola).

## Cuándo usar cada una

- **Logotipo** (`genos-logotipo.svg`): por defecto. Barra de navegación, documentos, landing, firma de mail.
- **Logotipo negativo**: sobre Monte o fondos oscuros. En la app, usá ambos con `gn-only-light` / `gn-only-dark` para que cambien con el tema.
- **Isotipo**: espacios cuadrados o muy chicos (avatar, ícono dentro de una tarjeta, marca de agua).
- **Ícono de app / favicon**: siempre con el cuadrado Monte.
- **Monocromos**: cuando hay una sola tinta o fondos fotográficos.

## Reglas

- Área de resguardo: ½ X alrededor del logotipo (X = diámetro de la arveja); ¼ del diámetro alrededor del isotipo.
- Mínimos: logotipo 72 px de ancho, isotipo 24 px, favicon 16 px.
- Siempre como `<img>` o SVG del archivo, con `alt="Genos"`. Nunca reescribirlo con la fuente.
- En la navegación, 28 px de alto.

## Lo que pone quien lo usa

El `alt` (o `aria-label` del link que lo contiene) y el tamaño por alto, nunca por ancho y alto a la vez.
