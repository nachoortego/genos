# LotCard

Tarjeta de lote con su recomendación de genotipo: la pieza central del producto.

## Partes

1. `gn-eyebrow`: cultivo y campaña.
2. `gn-card__title`: nombre del lote.
3. Badge de estado de los datos (completos / incompletos).
4. `gn-kv`: parámetros del lote (ambiente, siembra, napa, superficie) en mono.
5. `gn-pick`: el resultado, con la semilla (isotipo) y el badge **Recomendado**.
6. Acciones: un primario y, como mucho, un fantasma.

Los valores del ejemplo son ilustrativos.

## Lo que pone quien lo usa

Los datos del lote, el estado de los datos y el resultado del modelo. Si faltan datos, usá el badge `--warning` y explicá qué falta.
