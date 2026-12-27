// @ts-check
/**
 * sitio/arreglos.js — «Cómo arreglarlo» en español llano para cada hallazgo de `comprobar-sitio`
 * (spec 2026-11-30-camino-ligero-accesible, RF-006).
 *
 * Cada código que produce core/sitio/comprobar.js tiene aquí una explicación para una persona sin formación técnica.
 * El mensaje original (con archivo y línea) no se toca: esto se añade debajo. La prueba
 * tests/camino-ligero-accesible.test.js falla si aparece un código nuevo sin explicación.
 */

/** @type {Readonly<Record<string, string>>} */
export const COMO_ARREGLARLO = Object.freeze({
  ancla_inexistente: 'El enlace salta a una parte de la página que no existe. Revisa el nombre después del «#» o añade esa parte a la página; si no la necesitas, quita el «#…» del enlace.',
  archivo_no_comprobado: 'Ese archivo no se pudo mirar (es muy grande o es un acceso directo). Haz el archivo más pequeño, o sustituye el acceso directo por una copia real, y vuelve a comprobar.',
  archivo_sensible: 'Ese archivo guarda contraseñas o claves y no debe estar en un sitio que se publica. Sácalo de la carpeta del sitio y, si ya lo compartiste, cambia esas claves.',
  cierre_sobrante: 'Sobra una marca que cierra algo que nunca se abrió. Borra ese cierre sobrante o añade la marca de apertura que falta justo donde empieza esa parte.',
  color_fuera_de_paleta: 'La página usa un color que no está en tu archivo de diseño (DESIGN.md). Cámbialo por uno de la paleta o añádelo allí, con su contraste.',
  control_sin_nombre: 'Un campo o un botón no dice qué es. Ponle una etiqueta visible o un texto corto.',
  diseno_contraste: 'Dos colores de tu archivo de diseño no se leen bien juntos. Oscurece o aclara el de la letra hasta llegar al mínimo que dice el aviso.',
  encabezados: 'Los títulos de la página no siguen un orden. Deja un solo título principal y baja de nivel de uno en uno.',
  estado_solo_color: 'Un aviso de error o de éxito se distingue solo por el color. Añade una palabra o un signo que lo diga.',
  foto_sin_credito: 'Falta anotar de quién es una foto y con qué permiso la usas. Añade el nombre del archivo en CREDITOS-TERCEROS.md, con el autor y la licencia, o escribe que es tuya.',
  fuente_sin_credito: 'Falta anotar la licencia de una letra que usas. Añade su nombre y su licencia en un archivo CREDITOS-TERCEROS.md.',
  movimiento_sin_reduccion: 'Algo se mueve y no se respeta a quien pide menos movimiento en su equipo. Añade la regla «@media (prefers-reduced-motion: reduce)» que lo detenga.',
  rasgo_de_plantilla: 'La página tiene un rasgo muy repetido en diseños hechos sin pensar. Revisa lo que dice el aviso y decide si de verdad lo quieres.',
  zoom_bloqueado: 'La página no deja ampliar con los dedos. Quita «user-scalable=no» y «maximum-scale=1» de la línea de la vista para móvil.',
  enlace_fuera_del_sitio: 'El enlace apunta a un lugar fuera de la carpeta del sitio y no funcionará al abrirlo en otro equipo. Copia lo que necesitas dentro de la carpeta del sitio y apunta ahí con una ruta corta, sin «C:» ni barras al principio.',
  enlace_roto: 'El enlace apunta a un archivo que no existe. Comprueba que el archivo está en la carpeta del sitio y que el nombre está escrito igual, con las mismas mayúsculas y minúsculas.',
  etiqueta_sin_cerrar: 'Una marca de la página se abre y no se cierra, y el navegador puede mostrarla mal. Añade la marca de cierre donde termina esa parte (la misma palabra con una barra: por ejemplo «</p>»).',
  formulario_externo: 'Un formulario manda lo que escribe la gente a otra empresa. Antes de publicar, decide si confías en ese destino; si son datos de alumnos o de clientes, pide permiso o no uses ese formulario.',
  imagen_grande: 'La imagen pesa bastante y puede tardar en cargar en un móvil. Si puedes, guárdala con menos calidad o con un tamaño más pequeño (por ejemplo, con el editor de fotos de tu equipo).',
  imagen_pesada: 'La imagen pesa demasiado y el sitio se verá lento en un móvil. Reduce su tamaño o su calidad con un editor de fotos y vuelve a guardarla en la carpeta del sitio.',
  imagen_sin_alt: 'La imagen no tiene una descripción para quien no la puede ver. Añade a la imagen un texto corto que diga qué muestra (el atributo «alt»).',
  lectura_fallida: 'No se pudo leer ese archivo o carpeta, así que no se comprobó. Revisa que existe y que tu usuario puede abrirlo, y vuelve a comprobar.',
  limite_superado: 'El sitio es más grande de lo que esta revisión básica puede mirar. Divide el sitio en partes más pequeñas o quita archivos que no uses; mientras tanto, el resultado no cuenta como correcto.',
  script_externo: 'La página carga un programa que viene de otro sitio de internet y tu navegador lo ejecutará. Si no lo necesitas, quítalo; si lo necesitas, asegúrate de que confías en esa empresa.',
  scripts_propios: 'La página trae programas propios que el navegador ejecutará al abrirla. Esta revisión no los ejecuta ni los prueba: ábrela tú en el navegador y comprueba que todo funciona antes de publicar.',
  secreto: 'Parece haber una clave o contraseña escrita en la página. Bórrala del sitio y cambia esa clave en el servicio donde la creaste, porque ya podría haberse visto.',
  sin_doctype: 'Falta la primera línea que le dice al navegador qué tipo de página es. Añade «<!doctype html>» como primera línea del archivo.',
  sin_idioma: 'No se dice en qué idioma está la página. Escribe «lang="es"» (o el idioma que corresponda) dentro de la marca «<html>», al principio del archivo.',
  sin_pagina_de_inicio: 'Falta la página principal del sitio. Crea un archivo llamado «index.html» en la carpeta del sitio, con el contenido de la portada.',
  sin_titulo: 'La página no tiene título, que es el texto de la pestaña del navegador. Añade «<title>Un título corto</title>» dentro de la parte «<head>».',
  usa_carpeta_de_herramienta: 'Tu página usa archivos de una carpeta que normalmente guarda cosas de la herramienta con la que trabajas, y esos archivos se publicarían. Si son tuyos, muévelos a otra carpeta del sitio; si no los reconoces, quita esa referencia y pide a alguien de confianza que los mire.',
  sin_viewport: 'Falta la indicación para que la página se adapte a la pantalla de un móvil. Añade dentro de «<head>» la línea «<meta name="viewport" content="width=device-width, initial-scale=1">».',
});

/**
 * @param {string} codigo
 * @returns {string | null}
 */
export function comoArreglarlo(codigo) {
  return Object.prototype.hasOwnProperty.call(COMO_ARREGLARLO, codigo) ? COMO_ARREGLARLO[codigo] : null;
}
