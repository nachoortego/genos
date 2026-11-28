# Button

Botones de acción con cinco variantes y dos tamaños; usá `<button>` para acciones y `<a class="gn-btn">` para navegar.

## Variantes

- `gn-btn--primary`: la acción principal de la pantalla. Una sola por vista. En claro es Monte; en oscuro, Arveja amarilla.
- `gn-btn--accent`: acción destacada de creación (“Cargar lote”). No la combines con un primario al lado.
- `gn-btn--secondary`: acciones de apoyo (exportar, filtrar).
- `gn-btn--ghost`: cancelar, acciones terciarias, barras de herramientas.
- `gn-btn--danger`: acciones destructivas, siempre con confirmación.

## Tamaños

- Estándar: 44 px de alto (área táctil mínima).
- `gn-btn--sm`: 36 px, solo en tablas densas de escritorio.

## Contenido

Verbo + objeto, corto, con voseo o infinitivo: “Ver recomendación”, “Cargar lote”. Ícono opcional (Lucide, 18 px) antes del texto; flecha después para “seguir”.

## Lo que pone quien lo usa

`type="button"` o `submit`, el texto, `disabled` mientras carga y un texto de estado (“Guardando…”).
