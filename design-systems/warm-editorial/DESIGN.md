---
version: alpha
name: Warm Editorial
colors:
  fondo: "#FAF8F4"
  superficie: "#FFFFFF"
  texto: "#1A1410"
  texto-secundario: "#6B5D52"
  acento: "#A93226"
  texto-sobre-acento: "#FFFFFF"
  borde-campo: "#8A7767"
  foco: "#1A1410"
  error: "#A93226"
  exito: "#1E7D47"
colors-dark:
  fondo: "#17120E"
  superficie: "#231C16"
  texto: "#F3EDE4"
  texto-secundario: "#C9B8A8"
  acento: "#FF8A75"
  texto-sobre-acento: "#17120E"
  borde-campo: "#8F7C6B"
  foco: "#F3EDE4"
  error: "#FF8A75"
  exito: "#7FD3A0"
typography:
  principal: "'Playfair Display', ui-serif, serif"
  apoyo: "'Source Serif 4', Georgia, serif"
  cuerpo: 17px
  ratio: 1.333
  interlineado: 1.65
spacing:
  base: 8px
  escala: [8, 16, 24, 32, 48, 80, 96]
rounded:
  control: 2px
  contenedor: 0px
contrast-pairs:
  - [texto, fondo, 4.5]
  - [texto, superficie, 4.5]
  - [texto-secundario, fondo, 4.5]
  - [texto-sobre-acento, acento, 4.5]
  - [acento, fondo, 4.5]
  - [borde-campo, fondo, 3]
  - [foco, fondo, 3]
fonts:
  - familia: "Playfair Display"
    licencia: "OFL-1.1"
    url-licencia: "https://github.com/google/fonts/blob/main/ofl/playfairdisplay/OFL.txt"
  - familia: "Source Serif 4"
    licencia: "OFL-1.1"
    url-licencia: "https://github.com/google/fonts/blob/main/ofl/sourceserif4/OFL.txt"
  - familia: "Inter"
    licencia: "OFL-1.1"
    url-licencia: "https://github.com/google/fonts/blob/main/ofl/inter/OFL.txt"
  - familia: "JetBrains Mono"
    licencia: "OFL-1.1"
    url-licencia: "https://github.com/google/fonts/blob/main/ofl/jetbrainsmono/OFL.txt"
---

# DESIGN SYSTEM: Warm Editorial

> **Dirección**: Cálido, editorial, humano. Inspirado en revistas de calidad. Serif para display, sans-serif para cuerpo. Tonos tierra.

## Resumen (Overview)

Como una revista bien editada. Contenido primero, estructura visible. Tipografía como elemento de diseño.
Cálido sin ser informal. Elegante sin ser frío.

**Palabras clave**: editorial · cálido · legible · humano · curado · artesanal

### Instrucciones para quien genera la pantalla

> Usa el sistema Warm Editorial: fondos pergamino (#FAF8F4), tipografía Playfair Display para headings (serif, con itálica), Source Serif 4 para cuerpo, Inter para UI. Acento rojo oscuro (#C0392B) solo en acciones. Tonos tierra (#6B5D52, #A89585). Bordes casi cuadrados (border-radius 2px en botones, 0 en cards). Sin gradientes. Sin bordes redondeados grandes. Espaciado generoso. El diseño se siente como una revista de calidad: curado, elegante, tipográficamente rico.

## Colores (Colors)

```css
/* Fondos */
--bg-base:       #FAF8F4;   /* pergamino cálido */
--bg-surface:    #FFFFFF;
--bg-subtle:     #F2EDE6;   /* secciones alternadas */
--bg-emphasis:   #E8DDD2;   /* hover */

/* Texto */
--text-primary:  #1A1410;   /* casi negro cálido */
--text-secondary:#6B5D52;   /* marrón medio */
--text-muted:    #705F50;   /* gris cálido */
--text-inverse:  #FAF8F4;

/* Acento */
--accent:        #B73023;   /* rojo editorial */
--accent-hover:  #A93226;
--accent-subtle: #FDECEA;

/* Secundario */
--accent2:       #8B6914;   /* dorado oscuro para detalles */

/* Estado */
--success:       #007328;
--warning:       #A64300;
--error:         #B73023;
--info:          #00689F;

/* Bordes */
--border:        #DDD0C4;
--border-strong: #B8A99A;
```

Los valores que mandan son los tokens de arriba (`colors` y `colors-dark`), con sus pares de contraste calculados; el bloque anterior es la paleta de trabajo.

## Tipografía (Typography)

```css
/* Fuentes — la clave del sistema */
--font-display: 'Playfair Display', 'Georgia', serif;  /* headings */
--font-body:    'Source Serif 4', 'Georgia', serif;    /* body (serif también) */
--font-ui:      'Inter', system-ui, sans-serif;        /* labels, nav, botones */
--font-mono:    'JetBrains Mono', monospace;

/* Escala */
--text-xs:   12px / 1.4;   /* labels UI */
--text-sm:   14px / 1.5;
--text-base: 17px / 1.7;   /* cuerpo más generoso */
--text-lg:   20px / 1.6;
--text-xl:   24px / 1.4;
--text-2xl:  30px / 1.3;
--text-3xl:  38px / 1.15;
--text-4xl:  48px / 1.05;

/* Pesos display */
--display-normal: 400;
--display-italic: 400 italic;  /* uso frecuente de itálica en editorial */
--display-bold:   700;
```

**Reglas específicas**:
- H1: Playfair Display, 38–48px, weight 700, tracking -0.01em
- H2: Playfair Display, 30px, weight 400 (elegante sin negrita)
- Subtítulo / pullquote: Playfair Display italic, 20–24px
- Body: Source Serif 4, 17px, line-height 1.7 (más espacio para lectura)
- UI (botones, nav, labels): Inter, 13–14px

Escala fluida: título `clamp(2.25rem, 1.5rem + 3vw, 3.75rem)`; el cuerpo no baja de 17px.

## Composición (Layout)

- **Grid**: 12 columnas, gutter 24px, max-width 1100px (más angosto = más editorial)
- **Columnas de contenido**: max 65–70 caracteres por línea (aprox 680px a 17px)
- **Sidebar editorial**: a la derecha, 30% del ancho
- **Espaciado**: múltiplos de 8px, generoso (secciones con 80–96px entre ellas)
- **Drop cap**: primera letra grande en artículos principales

### Anchos

```
Desktop  (≥1024px): layout de revista 2–3 col, tipografía grande
Tablet   (640–1023px): 1–2 col, tipografía reducida un nivel
Mobile   (<640px): 1 col, heading 28px max, mayor padding lateral (20px)
```

## Elevación y profundidad (Elevation & Depth)

```css
/* Casi sin sombras — la jerarquía viene de la tipografía y los bordes */
--shadow-sm: 0 1px 4px rgba(26,20,16,0.08);
--shadow-md: 0 4px 16px rgba(26,20,16,0.10);
```

Sin sombras de colores. Sin elevation artificial. El peso visual viene del tamaño y grosor tipográfico.

## Formas (Shapes)

Casi cuadrado: 2 px en botones y 0 en tarjetas; filetes finos de color tierra.

## Movimiento (Motion & Micro-interaction)

Fundidos de 200 ms al abrir contenido; sin rebotes.

Con `prefers-reduced-motion: reduce` no hay desplazamientos: el cambio de estado es instantáneo o un fundido corto.

## Voz y contenido (Voice & Content Strategy)

Narrativa y cercana, de usted por defecto; los botones dicen lo que se abre («Leer la historia»).

## Componentes (Components)

### Botones
```css
/* Primario — sin bordes redondeados, más recto */
.btn-primary {
  background: var(--accent);
  color: white;
  padding: 12px 28px;
  border-radius: 2px;   /* casi cuadrado, editorial */
  font-family: var(--font-ui);
  font-weight: 500;
  font-size: 13px;
  letter-spacing: 0.06em;
  text-transform: uppercase;
}

/* Outline editorial */
.btn-outline {
  background: transparent;
  border: 1.5px solid var(--text-primary);
  color: var(--text-primary);
  padding: 12px 28px;
  border-radius: 2px;
  font-family: var(--font-ui);
  font-size: 13px;
  letter-spacing: 0.06em;
  text-transform: uppercase;
}
```

### Cards
```css
.card {
  background: var(--bg-surface);
  border: 1px solid var(--border);
  border-radius: 0;   /* cuadrado, editorial */
  padding: 28px 32px;
}

/* Card con acento en borde izquierdo — solo para featured */
.card-featured {
  border-left: 3px solid var(--accent);
  padding-left: 28px;
}
```

### Divisores
```css
.divider {
  border: none;
  border-top: 1px solid var(--border);
  margin: 32px 0;
}

/* Ornamental — para secciones principales */
.divider-ornamental::before {
  content: '✦';
  display: block;
  text-align: center;
  color: var(--accent2);
  margin-bottom: 8px;
}
```

### Pullquotes
```css
.pullquote {
  font-family: var(--font-display);
  font-style: italic;
  font-size: 22px;
  line-height: 1.4;
  color: var(--text-secondary);
  border-left: 3px solid var(--accent);
  padding-left: 20px;
  margin: 32px 0;
}
```

## Sí y no (Do's and Don'ts)

**✅ Hacer:**
- Mezclar tamaños tipográficos con contraste fuerte (48px headline + 17px body)
- Usar itálica del display font para énfasis y citas
- Espaciado generoso entre párrafos (margin-bottom: 24px en body)
- Líneas divisoras delgadas entre secciones
- Fechas, categorías y bylines en Inter 12px uppercase

**❌ No hacer:**
- Fondos de colores brillantes o saturados
- Bordes muy redondeados (max 4px en botones, 0 en cards)
- Gradientes (ninguno)
- Iconos tipo emoji o ilustraciones de dibujos animados
- Demasiados elementos en una pantalla (editorial es curado)
- Tablas sin estilo cuidadoso de bordes
- Imágenes sin ratio definido (usar aspect-ratio: 16/9 o 3/2)
