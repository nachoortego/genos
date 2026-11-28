# Desarrollo

Guía para implementar la marca Genos en la web y en la app.

## Qué usar de este sistema

| Archivo | Para qué |
|---|---|
| `tokens.json` | Fuente única de colores (claro/oscuro), tipografía, espaciado, radios y sombras. |
| `tokens.css` | Los mismos tokens como variables CSS (`--brand-monte`, `--space-4`, `--radius-lg`…) y clases de estilo tipográfico (`.h1`, `.body`, `.eyebrow`…). Se genera desde `tokens.json`. |
| `components/bundle.css` | Componentes base en CSS puro con prefijo `gn-` (botones, campos, badges, tarjetas, tabla, alertas, navegación, KPI). Sin dependencias. |
| `fonts/*.woff2` | Outfit (variable) e IBM Plex Mono 400/500/600. |
| Assets › Logos y Favicon y app | SVG y PNG listos para usar. |

## Temas

El tema claro es el de base. Para el oscuro, poné `data-theme="dark"` en `<html>` (o en cualquier contenedor):

```html
<html lang="es" data-theme="light">
```

```js
// respetar la preferencia del sistema
const dark = window.matchMedia('(prefers-color-scheme: dark)').matches;
document.documentElement.dataset.theme = dark ? 'dark' : 'light';
```

Usá siempre los tokens semánticos (`--surface-100`, `--ink`, `--primary`…), no los de marca, para que el cambio de tema funcione solo.

## Fuentes

```css
@font-face { font-family: "Outfit"; src: url("/fonts/Outfit-Variable.woff2") format("woff2"); font-weight: 100 900; font-display: swap; }
@font-face { font-family: "IBM Plex Mono"; src: url("/fonts/IBMPlexMono-Regular.woff2") format("woff2"); font-weight: 400; font-display: swap; }
@font-face { font-family: "IBM Plex Mono"; src: url("/fonts/IBMPlexMono-Medium.woff2") format("woff2"); font-weight: 500; font-display: swap; }
@font-face { font-family: "IBM Plex Mono"; src: url("/fonts/IBMPlexMono-SemiBold.woff2") format("woff2"); font-weight: 600; font-display: swap; }

body { font-family: var(--font-sans); color: var(--ink); background: var(--surface-000); }
```

Alternativa: ambas familias están en Google Fonts (`family=Outfit:wght@400;500;600;700&family=IBM+Plex+Mono:wght@400;500;600`).

## Favicon e íconos

```html
<link rel="icon" href="/favicon.ico" sizes="48x48">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<link rel="manifest" href="/site.webmanifest">
<meta name="theme-color" content="#17331F">
```

```json
{
  "name": "Genos",
  "short_name": "Genos",
  "theme_color": "#17331F",
  "background_color": "#F7F4EA",
  "display": "standalone",
  "icons": [
    { "src": "/icon-192.png", "sizes": "192x192", "type": "image/png" },
    { "src": "/icon-512.png", "sizes": "512x512", "type": "image/png" },
    { "src": "/icon-maskable-512.png", "sizes": "512x512", "type": "image/png", "purpose": "maskable" }
  ]
}
```

## Logo en el código

```html
<a href="/" class="gn-logo" aria-label="Genos, inicio">
  <img src="/brand/genos-logotipo.svg" alt="Genos" class="gn-only-light" height="28">
  <img src="/brand/genos-logotipo-negativo.svg" alt="Genos" class="gn-only-dark" height="28">
</a>
```

El logotipo tiene proporción 3,64 : 1. En la barra de navegación, 28 px de alto. Respetá el área de resguardo (½ X, ver Logo).

## Tailwind (opcional)

Si el proyecto usa Tailwind, mapeá los tokens a las variables CSS, sin copiar los HEX:

```js
// tailwind.config.js
module.exports = {
  darkMode: ['selector', '[data-theme="dark"]'],
  theme: {
    extend: {
      colors: {
        surface: { 0: 'var(--surface-000)', 100: 'var(--surface-100)', 200: 'var(--surface-200)', inverse: 'var(--surface-inverse)' },
        ink: { DEFAULT: 'var(--ink)', muted: 'var(--ink-muted)', subtle: 'var(--ink-subtle)', inverse: 'var(--ink-inverse)' },
        primary: { DEFAULT: 'var(--primary)', hover: 'var(--primary-hover)', on: 'var(--on-primary)' },
        accent: { DEFAULT: 'var(--accent)', hover: 'var(--accent-hover)', on: 'var(--on-accent)' },
        border: { DEFAULT: 'var(--border)', strong: 'var(--border-strong)' },
        link: 'var(--link)', focus: 'var(--focus)',
        success: 'var(--success)', warning: 'var(--warning)', danger: 'var(--danger)', info: 'var(--info)',
        monte: 'var(--brand-monte)', amarilla: 'var(--brand-amarilla)', arveja: 'var(--brand-verde)', vaina: 'var(--brand-vaina)', crema: 'var(--brand-crema)'
      },
      fontFamily: { sans: ['Outfit', 'ui-sans-serif', 'system-ui'], mono: ['"IBM Plex Mono"', 'ui-monospace', 'monospace'] },
      borderRadius: { xs: '6px', sm: '10px', md: '14px', lg: '22px' }
    }
  }
};
```

## Convenciones

- Prefijo de clases `gn-`, nomenclatura BEM (`gn-card__title`, `gn-btn--primary`).
- Cifras en tablas: `font-family: var(--font-mono)` + `font-variant-numeric: tabular-nums`, alineadas a la derecha.
- Formato numérico es-AR: `new Intl.NumberFormat('es-AR')` (coma decimal, punto de miles).
- Fechas: `dd/mm/aaaa` en tablas; “2ª quinc. oct.” para ventanas de siembra.
- Íconos: `lucide` (o `lucide-react`), `stroke-width={1.75}`, `size={20}`.
