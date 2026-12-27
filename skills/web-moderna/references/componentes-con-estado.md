---
origen: propio
licencia: MIT
cambios: texto original escrito para Fragua
---

# Componentes con estado

## Pestañas
- Úsalas solo para vistas hermanas del mismo objeto. Si son pasos, es un asistente; si son páginas, es navegación.
- Patrón de teclado: Tab entra al grupo, las flechas cambian de pestaña, Tab sale al panel. Roles `tablist`, `tab` (con `aria-selected`) y `tabpanel`.
- La pestaña activa se distingue por algo más que el color (subrayado grueso, peso).

## Avisos breves (toast)
- Para confirmar algo que ya pasó («Nota guardada»), nunca para un error que exige actuar: ese va junto a lo que falló.
- Región `role="status"` (o `aria-live="polite"`) que ya exista en la página antes de escribir en ella.
- Duración suficiente para leerlo (unos 5 s o más); se puede cerrar y no desaparece mientras tiene el foco o el puntero encima. Si lleva una acción («Deshacer»), que también esté disponible en otro sitio.

## Acordeones
- `<details>` y `<summary>` dan apertura, teclado y anuncio sin JavaScript. Varios con el mismo atributo `name` se comportan como grupo exclusivo (comprueba el soporte).
- No escondas en un acordeón lo que la mayoría necesita ver.

## Esqueletos de carga
- Reproducen la forma del contenido que viene, con el mismo tamaño, para que nada salte al llegar.
- Solo si la espera supera ~300 ms; por debajo, nada. Por encima de unos segundos, texto que diga qué se espera.
- El brillo animado se detiene con `prefers-reduced-motion: reduce`. La región que carga lleva `aria-busy="true"` mientras dura.

## Vacío y error
Cada componente que muestra datos tiene su vacío (qué es · la única acción) y su error (qué pasó · qué sigue igual · qué hacer). Ver la skill `microtexto`.
