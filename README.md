# Calculadora de Propinas

![Preview de calculadora-propinas](https://assets.gamecode.me/assets/projects/calculadora-propinas/full_desktop_light.png)

![Stack](https://img.shields.io/badge/stack-HTML%20%2B%20CSS%20%2B%20JS-127a5c)
![No build](https://img.shields.io/badge/build-none-0d5c46)
![Size](https://img.shields.io/badge/size-%3C60KB-1a1a1a)

Calculadora de propinas pensada para LATAM: formato de moneda local
(`$1.234,56`), split entre personas, historial persistente y dark mode.
Cero dependencias, cero build tools — abris `index.html` y funciona.

Este es el **tercer proyecto** de la serie de fundamentals de
[GameCode](https://gamecode.me). Tutorial paso a paso:
[gamecode.me/proyectos/calculadora-propinas](https://gamecode.me/proyectos/calculadora-propinas).

---

## Preview

```
+----------------------------------------+
|  Propinas          [sol/luna]          |
|                                        |
|  Monto                 Moneda          |
|  [ $ 1.234,56    ]    [ ARS v ]        |
|                                        |
|  Propina                               |
|  [5%][10%][15*][20%][25%][Custom]      |
|                                        |
|  Personas    [ - ][  2  ][ + ]         |
|                                        |
|  Propina total         $185,18         |
|  Total a pagar       $1.419,74         |
|  ---------------------------------     |
|  Propina por persona    $92,59         |
|  Total por persona     $709,87  (hero) |
|  [ Guardar ]    [ Limpiar ]            |
|                                        |
|  Ultimas cuentas                       |
|  + items con restaurar / eliminar      |
+----------------------------------------+
```

---

## Stack

- **HTML5** semantico (`<main>`, `<section>`, `aria-live`, `role="radiogroup"`)
- **CSS3** con custom properties, grid, container-ish layout, `color-mix()`
- **JavaScript ES2022+** vanilla, IIFE, `Intl.NumberFormat`, `localStorage`
- **Fuentes**: Space Grotesk (UI) + JetBrains Mono (numeros) — via Google Fonts
- **Iconos**: SVG inline (cero libs)

**Prohibidos**: frameworks, bundlers, TypeScript, Tailwind, SASS.

---

## Como correr

### Opcion 1: doble click

1. Descarga o clona el repo.
2. Abre `index.html` en cualquier navegador moderno.
3. Listo.

### Opcion 2: server local (opcional, solo para recargar en vivo)

```bash
# con Python 3
python3 -m http.server 5500

# o con Node
npx serve .
```

Abri `http://localhost:5500`.

---

## Features

- Input de monto con parseo LATAM (`1.234,56`) y reformateo en blur.
- Chips de propina (`5/10/15/20/25%`) + input custom (0-100).
- Split por personas con stepper `+` / `−` y validacion.
- Selector de moneda: **ARS, COP, MXN, USD, CLP, PEN** (simbolo + decimales locales).
- Display en tiempo real con animacion sutil al cambiar valores.
- Historial de las ultimas 5 cuentas (localStorage) con restaurar / eliminar.
- Dark / Light toggle con persistencia y `prefers-color-scheme` como default.
- Shortcuts de teclado: `Esc` limpia, `+` / `−` ajustan personas, flechas navegan chips.
- Accesibilidad: `aria-live="polite"`, `inputmode="decimal"`, focus visible,
  `role="radiogroup"` en chips, skip link, soporte `prefers-reduced-motion`.
- Responsive: mobile, tablet, desktop — sin breakpoints magicos.

---

## Como personalizar

### Agregar una moneda nueva

Editá `script.js`, objeto `CURRENCIES`:

```js
const CURRENCIES = {
  // ...existentes
  BRL: { symbol: 'R$', name: 'Real brasilero', decimals: 2 },
};
```

Y sumá la `<option>` en `index.html` dentro del `<select id="currency">`.

### Cambiar los porcentajes preset

Editá `script.js`, constante `PRESETS`, **y** los `data-tip` de los
`.chip` en `index.html` (debe quedar 1 a 1).

```js
const PRESETS = [10, 12, 15, 18, 22];
```

### Cambiar la paleta

Editá `styles.css`, bloque `:root` (light) y `[data-theme='dark']`. Los
tokens que mas pegan: `--accent`, `--bg`, `--surface`.

### Cambiar el idioma del formato

En `formatCurrency()` y `formatAmountForInput()` cambiá
`new Intl.NumberFormat('es-AR', ...)` por el locale deseado
(`es-MX`, `es-CO`, `pt-BR`, etc.).

---

## Decisiones tecnicas

- **Parseo LATAM custom**: no uso `parseFloat` directo porque
  `"1.234,56"` se rompe. La funcion `parseAmount()` tolera formato con
  coma decimal, puntos de miles, o numeros con punto decimal.
- **Estado en memoria + render unico**: el patron es "mutar `state` →
  llamar `render()`". Simple, suficiente para un form de 5 campos.
- **`Intl.NumberFormat('es-AR')`**: es el locale LATAM mas estable para
  `1.234,56`. Otros locales rotan decimales segun version de Node/browser.
- **Sin `alert()`**: errores inline con `role="alert"` + clase
  `.has-error` para feedback visual en el campo.
- **Animacion de numeros**: clase `.is-updating` por 260ms, sin `requestAnimationFrame`
  loops — suficiente para la sensacion financiera premium sin bundle cost.

---

## Archivos

```
calculadora-propinas/
├─ index.html       # HTML semantico (~140 lineas)
├─ styles.css       # 13 secciones comentadas (~500 lineas)
├─ script.js        # 12 modulos IIFE (~430 lineas)
├─ assets/
│  └─ README.md
├─ README.md        # este archivo
├─ LICENSE          # MIT
└─ .gitignore
```

---

## Roadmap (v2, fuera de scope)

- Export PDF de la cuenta (via `window.print()` con `@media print`).
- Modo "split desigual" (cada persona paga un monto distinto).
- Comparativa: cuanto es la propina en USD (tipo de cambio via API).
- PWA instalable con offline.

---

## Licencia

[MIT](./LICENSE) — usalo, forkealo, publicalo en tu portfolio.

---

Hecho con ganas por [GameCode](https://gamecode.me) ·
Tutorial: [/proyectos/calculadora-propinas](https://gamecode.me/proyectos/calculadora-propinas)
