# Field

Campo de formulario: label, control (input o select), ayuda opcional y mensaje de error.

## Estructura

```html
<div class="gn-field">
  <label class="gn-field__label" for="id">Label</label>
  <input class="gn-input" id="id">
  <span class="gn-field__help">Ayuda</span>
</div>
```

- Label siempre visible (nunca solo placeholder).
- `gn-input--mono` para valores numéricos y técnicos (densidad, napa, coordenadas).
- Select: envolver en `.gn-select` con el ícono `chevron-down` (`gn-select__chevron`).
- Error: `aria-invalid="true"` en el control + `gn-field__error` enlazado con `aria-describedby`. El mensaje dice cómo resolverlo.

## Lo que pone quien lo usa

`id`/`for`, validación y el texto del error. Unidades dentro del valor o en la ayuda, con el formato es-AR.
