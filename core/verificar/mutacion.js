/**
 * verificar/mutacion.js — medición por mutación de `fragua verificar --mutacion`
 *
 * Usa `medirMutacion` del ciclo (ADR-20) sin copiarla: spike S0.1 confirma que no necesita estado,
 * diario ni presupuesto; solo el `runner` (un SandboxRunner real, del que lee `runner.o`), los
 * topes `motor.*` y los archivos. Aquí solo se decide qué significa el resultado:
 *
 *  - `null` (nada que alterar), línea base que falla, `sinCobertura` y medición parcial (por tiempo o
 *    infraestructura) o con menos de `mutacion_min_concluyentes` alteraciones concluyentes son
 *    NO CONCLUYENTES: con `--mutacion-minima` el comando falla cerrado, nunca es éxito.
 *  - `tope_alteraciones` no es parcial en este sentido: es el muestreo normal (hay más candidatas que
 *    `mutacion_max`), igual que lo trata el enrutador del ciclo.
 */

import { redactar } from '../ciclo/redactar.js';

/** Se imprime siempre que se mide por mutación (docs/PROBLEMAS-CONOCIDOS.md). */
export const AVISO_ADVERSARIO =
  'Límite conocido: la puntuación mide si las pruebas detectan cambios accidentales; un adversario deliberado '
  + 'puede imitar la señal de aserción y obtener una puntuación alta sin probar nada (docs/PROBLEMAS-CONOCIDOS.md). '
  + 'No sustituye a la revisión humana de código no confiable.';

/** @typedef {'medida'|'cumple_el_minimo'|'bajo_el_minimo'|'no_concluyente'} VeredictoMutacion */

/**
 * @param {any} r  ResultadoMutacion o null
 * @param {{ minima?: number|null, minConcluyentes: number, archivos: string[], omitida?: string }} o
 */
export function juzgarMedicion(r, o) {
  const minima = typeof o.minima === 'number' ? o.minima : null;
  /** @type {string[]} */
  const motivos = [];
  if (r === null && o.omitida) {
    motivos.push(o.omitida);
  } else if (r === null) {
    motivos.push('no hay ningún cambio posible que medir en esos archivos (lenguaje no cubierto, código sin nada que alterar, archivos inexistentes o rechazados, o todo fuera de lo cambiado)');
  } else {
    if (r.sinAnalizar?.length) motivos.push(`hay un <script> en línea que no se puede analizar y no cuenta como probado (${r.sinAnalizar.slice(0, 10).map((/** @type {any} */ x) => `${x.ruta}:${x.linea}`).join(', ')})`);
    if (r.lineaBase === 'infraestructura') motivos.push(`el entorno falló al ejecutar las pruebas sin alterar nada${r.detalleInfra ? `: ${String(r.detalleInfra).slice(-160)}` : ''}`);
    else if (r.lineaBase === 'falla') motivos.push('las pruebas fallan sin alterar nada (línea base): una alteración detectada no significaría nada');
    if (r.sinCobertura) motivos.push(`no se pudo medir la cobertura (${r.motivoSinCobertura ?? 'sin detalle'}): no se sabe si las pruebas ejecutan el código alterado`);
    if (r.parcial && r.motivoParcial === 'tiempo') motivos.push('la medición se cortó por tiempo');
    if (r.parcial && r.motivoParcial === 'infraestructura' && r.lineaBase === 'ok') motivos.push('la medición se interrumpió por un fallo del entorno');
    if (r.lineaBase === 'ok' && (r.probadas ?? 0) < o.minConcluyentes) {
      motivos.push(`solo ${r.probadas ?? 0} alteraciones concluyentes (el mínimo es ${o.minConcluyentes})${r.tiempoAgotado ? `; ${r.tiempoAgotado} agotaron el tiempo y no cuentan como detectadas` : ''}${r.noConcluyentes ? `; ${r.noConcluyentes} se descartaron por no compilar, no cargar el módulo o fallar el entorno` : ''}`);
    }
    if (typeof r.puntuacion !== 'number' && motivos.length === 0) motivos.push('no hubo ninguna alteración concluyente');
  }
  const concluyente = motivos.length === 0;
  const puntuacion = r && typeof r.puntuacion === 'number' ? r.puntuacion : null;
  /** @type {VeredictoMutacion} */
  let veredicto;
  if (!concluyente) veredicto = 'no_concluyente';
  else if (minima === null) veredicto = 'medida';
  else veredicto = /** @type {number} */ (puntuacion) >= minima ? 'cumple_el_minimo' : 'bajo_el_minimo';

  const infra = r !== null && (r.lineaBase === 'infraestructura' || r.motivoParcial === 'infraestructura');
  return {
    solicitada: true,
    archivos: o.archivos,
    probadas: r?.probadas ?? 0,
    detectadas: r?.detectadas ?? 0,
    // Alteraciones concluyentes (detectadas + sobrevivientes): el denominador de la puntuación
    concluyentes: r?.probadas ?? 0,
    descartadas: r?.noConcluyentes ?? 0,
    // Cambios que agotaron el tiempo: ni detectados ni sobrevivientes
    tiempoAgotado: r?.tiempoAgotado ?? 0,
    puntuacion: concluyente ? puntuacion : null,
    puntuacionBruta: puntuacion,
    concluyente,
    veredicto,
    minima,
    minConcluyentes: o.minConcluyentes,
    motivos: motivos.map((m) => redactar(m)),
    parcial: r?.parcial === true,
    motivoParcial: r?.motivoParcial ?? null,
    sinCobertura: r?.sinCobertura === true,
    lineaBase: r?.lineaBase ?? 'no_medida',
    infraestructura: infra,
    candidatas: r?.candidatas ?? 0,
    fueraDeLoCambiado: r?.fueraDeLoCambiado ?? 0,
    rechazadas: (r?.rechazadas ?? []).slice(0, 20).map((x) => ({ ruta: redactar(String(x.ruta)), motivo: String(x.motivo) })),
    sobrevivientes: (r?.sobrevivientes ?? []).slice(0, 10).map((s) => ({
      ruta: redactar(String(s.ruta)), linea: s.linea, operador: s.operador,
      antes: redactar(String(s.antes ?? '')).slice(0, 120), despues: redactar(String(s.despues ?? '')).slice(0, 120),
    })),
    copiaSinBorrar: r?.copiaSinBorrar === true,
    aviso: AVISO_ADVERSARIO,
  };
}

/**
 * Mide y juzga. Importa la medición solo aquí (es pesada: acorn).
 * @param {{
 *   cwd: string, archivos: string[], runner: any,
 *   motor: { mutacion_max: number, mutacion_max_archivos: number, mutacion_min_concluyentes: number, mutacion_timeout_s: number },
 *   vetadas?: string[], originalDe?: (ruta: string) => string|null, minima?: number|null, dirTemporal?: string,
 * }} o
 */
export async function medir(o) {
  const { medirMutacion } = await import('../ciclo/mutacion.js');
  const r = await medirMutacion({
    cwd: o.cwd, archivos: o.archivos, runner: o.runner,
    max: o.motor.mutacion_max, maxArchivos: o.motor.mutacion_max_archivos,
    timeoutMs: o.motor.mutacion_timeout_s * 1000,
    vetadas: o.vetadas, originalDe: o.originalDe, dirTemporal: o.dirTemporal,
  });
  return juzgarMedicion(r, { minima: o.minima, minConcluyentes: o.motor.mutacion_min_concluyentes, archivos: o.archivos });
}

// ── Errores puestos a propósito para sostener un rojo→verde (automático) ─────

/** Errores que se prueban y tiempo máximo de todos juntos. */
export const ERRORES_MAX = 5;
export const TOPE_ERRORES_MS = 120_000;

/** Más grande que esto no se analiza: el costo crece con el cuadrado del tamaño y suele ser código generado o datos. */
export const ARCHIVO_MAX = 128 * 1024;

/** Lo que va justo antes de una llave que NO abre una función: datos, tipos, clases. Lo que no se reconoce se toma por función. */
const NO_ES_FUNCION = /(?:[=:,([{<|&?]|\b(?:return|default|struct|interface|const|var|type|import|export)|\b(?:class|interface|enum|namespace|module)\b[^{}()]*)$/;
/** En Go, un valor con su tipo: `= []int{`, `: map[string]T{`. */
const VALOR_DE_GO = /[=(,:[][ \t]*(?:\[[^\]\n]*\]|map\[[^\]\n]*\]|[&*\w.])*$/;

/**
 * Qué posiciones de un archivo están dentro de una función. Una constante fuera de ellas (una tabla, un ajuste) suele quedar sin
 * vigilar por una prueba buena; dentro, no. Ante la duda, dentro: es lo exigente. Se analiza una vez por archivo.
 * @param {string} ruta @param {string} contenido
 * @returns {Promise<(posicion: number) => boolean>}
 */
export async function dentroDeFuncion(ruta, contenido) {
  const { enmascarar, lenguajeDe } = await import('../ciclo/mutacion.js');
  const lenguaje = lenguajeDe(ruta);
  /** @type {[number, number][]} */ const tramos = [];
  const mirar = (/** @type {number} */ p) => tramos.some(([i, f]) => p >= i && p < f);
  if (lenguaje === 'javascript' || lenguaje === 'typescript') {
    const { parse } = await import('acorn');
    for (const sourceType of /** @type {const} */ (['module', 'script'])) {
      /** @type {any} */ let ast;
      try { ast = parse(contenido, { ecmaVersion: 'latest', sourceType, allowHashBang: true, allowReturnOutsideFunction: true }); } catch { continue; }
      const pila = [ast];
      while (pila.length > 0) {
        const nodo = pila.pop();
        if (/Function/.test(nodo.type)) { tramos.push([nodo.start, nodo.end]); continue; }
        for (const v of Object.values(nodo)) for (const x of Array.isArray(v) ? v : [v]) if (x && typeof x.type === 'string') pila.push(x);
      }
      return mirar;
    }
  }
  if (lenguaje === null || lenguaje === 'html') return () => true;
  const tapado = enmascarar(contenido, /** @type {any} */ (lenguaje));
  if (lenguaje === 'python') {
    // Desde cada «def» hasta la siguiente línea con texto y la misma sangría o menos
    let posicion = 0;
    /** @type {{ inicio: number, sangria: number }[]} */ let abiertas = [];
    let parentesis = 0;
    for (const l of tapado.split('\n')) {
      const sangria = /^[ \t]*/.exec(l)?.[0].length ?? 0;
      if (sangria < l.length && parentesis <= 0) {
        for (const x of abiertas) if (sangria <= x.sangria) tramos.push([x.inicio, posicion]);
        abiertas = abiertas.filter((x) => sangria > x.sangria);
        if (/^[ \t]*(?:async[ \t]+)?def\b/.test(l)) abiertas.push({ inicio: posicion, sangria });
      }
      if (/\blambda\b/.test(l)) tramos.push([posicion, posicion + l.length]);
      for (const c of l) { if (c === '(' || c === '[' || c === '{') parentesis++; else if (c === ')' || c === ']' || c === '}') parentesis--; }
      posicion += l.length + 1;
    }
    for (const x of abiertas) tramos.push([x.inicio, tapado.length]);
    return mirar;
  }
  // Go y TypeScript con tipos: por las llaves, y las flechas sin ellas por su línea
  /** @type {{ inicio: number, funcion: boolean }[]} */ const pila = [];
  let inicioDeLinea = 0;
  for (let i = 0; i < tapado.length; i++) {
    const c = tapado[i];
    if (c === '\n') { if (tapado.slice(inicioDeLinea, i).includes('=>')) tramos.push([inicioDeLinea, i]); inicioDeLinea = i + 1; } else if (c === '}') {
      const x = pila.pop();
      if (x?.funcion) tramos.push([x.inicio, i + 1]);
    } else if (c === '{') {
      const previo = tapado.slice(Math.max(0, i - 200), i).trimEnd();
      const cabecera = lenguaje === 'go' && /^func\b/.test(tapado.slice(inicioDeLinea, i).trimStart()) && !/\b(?:interface|struct)$/.test(previo);
      pila.push({ inicio: i, funcion: cabecera || !(NO_ES_FUNCION.test(previo) || (lenguaje === 'go' && VALOR_DE_GO.test(previo))) });
    }
  }
  for (const x of pila) if (x.funcion) tramos.push([x.inicio, tapado.length]);
  return mirar;
}

/** Lo que parece una comprobación escrita, también con una función propia. */
const COMPROBACION = /(?<![\w$])(?:assert|expect|should|verify|check|comprob|debe)\w*(?:\.\w+)*\s*\(|(?<![\w$.])(?:(?:not)?(?:deep|loose)?(?:strict)?equal|throws|rejects)\s*\(|\.should\b|(?<![\w$])(?:t|tb|b)\.(?:Error|Fatal|Fail)\w*\s*\(|\bself\.(?:assert|fail)\w*\s*\(|^[ \t]*assert\b|\bpytest\.raises\b/im;

/**
 * ¿Alguna de esas pruebas contiene una comprobación? Se busca en su propio cuerpo; si no se encuentra, en su archivo.
 * @param {string} cwd @param {import('./lectura.js').Prueba[]} R
 */
async function tienenComprobaciones(cwd, R) {
  const fs = await import('node:fs');
  const path = await import('node:path');
  const { enmascarar, lenguajeDe } = await import('../ciclo/mutacion.js');
  const { archivosPresentes } = await import('./cambios.js');
  const { esArchivoDePruebas } = await import('./pruebas-cambiadas.js');
  const { validarRuta } = await import('../ciclo/protocolo-archivos.js');
  // La ruta viene del informe, que lo escribe el código que se juzga: nada de fuera del proyecto ni sin tope
  const leer = (/** @type {string} */ ruta) => {
    if (validarRuta(cwd, ruta).ok !== true) return null;
    try { const abs = path.join(cwd, ruta); const st = fs.statSync(abs); return st.isFile() && st.size <= 1024 * 1024 ? fs.readFileSync(abs, 'utf8') : null; } catch { return null; }
  };
  /** @type {string[]|null} */ let todos = null;
  for (const p of R) {
    let rutas = [p.archivo];
    if (leer(p.archivo) === null) {
      // En Go y unittest el «archivo» es un paquete o un módulo: se busca la prueba por su nombre
      if (todos === null) { const l = await archivosPresentes(cwd); todos = l.ok ? l.archivos.filter(esArchivoDePruebas) : []; }
      rutas = todos;
    }
    const corto = (p.nombre.slice(0, 2000).split(/ > |::|\//).pop() ?? '').replace(/\[.*\]$/, '').replace(/^\w+\.(?=test)/, '');
    for (const ruta of rutas) {
      const texto = leer(ruta);
      if (texto === null) continue;
      const lenguaje = lenguajeDe(ruta);
      if (lenguaje === null || lenguaje === 'html') continue;
      const tapado = enmascarar(texto, /** @type {any} */ (lenguaje));
      const js = lenguaje === 'javascript' || lenguaje === 'typescript';
      // jest da el nombre completo sin separar: vale cualquier título con el que termine
      const titulos = js ? [...texto.matchAll(/(?<![\w$.])(?:test|it)(?:\.\w+)*\s*\(\s*(["'`])((?:\\.|(?!\1)[^\\])*)\1/g)].filter((m) => m[2] === corto || p.nombre.endsWith(m[2])).map((m) => m.index ?? 0)
        : [...tapado.matchAll(new RegExp(`\\b(?:def|func)\\s+${corto.replace(/[^\w]/g, '')}\\b`, 'g'))].map((m) => m.index ?? 0);
      if (titulos.length === 0) { if (rutas.length === 1 && COMPROBACION.test(tapado)) return true; continue; }
      for (const i of titulos) {
        const resto = tapado.slice(i + 4);
        const fin = resto.search(js ? /(?<![\w$.])(?:test|it|describe)(?:\.\w+)*\s*\(/ : lenguaje === 'python' ? /^\s*(?:async\s+)?def\s/m : /^func\s/m);
        if (COMPROBACION.test(fin === -1 ? resto : resto.slice(0, fin))) return true;
      }
    }
  }
  return false;
}

/** Los primeros sitios, sin repetir línea. @param {{ ruta: string, linea: number }[]} l */
function lugares(l) {
  const u = [...new Set(l.map((a) => `${redactar(a.ruta)}:${a.linea}`))];
  return u.slice(0, 3).join(', ') + (u.length > 3 ? ` y ${u.length - 3} más` : '');
}

/**
 * Pone hasta 5 errores, de uno en uno, en las líneas de código que cambiaron (nunca en pruebas) y mira si las pruebas que
 * demuestran el cambio (`R`) los notan:
 *   detectado   alguna de `R` falla en una comprobación
 *   vivo        todas las de `R` pasan, aunque falle otra prueba (entonces lleva `porOtra`: vale para exigir la mitad, no para demostrar el cambio)
 *   descartado  lo demás: no compila, una excepción, tiempo agotado, salida ilegible
 *
 *  1. algún detectado                                                  → se sostiene; se listan los vivos y se avisa de una
 *     comprobación que solo nota que falte el valor. Va en `graves`, que impide el éxito (./graves.js): lo que ninguna prueba
 *     ejecuta, detectar menos de la mitad y unas pruebas sin comprobaciones
 *  2. algún descartado, faltó medir alguno o ninguna prueba los ejecuta → `no_medido`
 *  3. algún vivo que no es una constante fuera de una función           → `errores_no_detectados`
 *  4. no había error que poner, o solo viven esas constantes: con una comprobación escrita en `R` se sostiene con aviso;
 *     sin ninguna, `sin_comprobaciones`
 *
 * No usa `medirMutacion` (congelada) porque aquí importa QUÉ prueba falla, no si falla alguna; sí sus errores y sus líneas.
 * @param {{ cwd: string, plan: any, R: import('./lectura.js').Prueba[], lector: any, leer: (e: any) => import('./lectura.js').Lectura|null,
 *   coberturaDe?: ((ruta: string, linea: number) => boolean)|null, lenguaje?: string, temporal?: string, topeMs?: number, ahora?: () => number }} o
 * @returns {Promise<{ medida: Record<string, any>, motivoCodigo?: string, motivo?: string, aviso?: string, avisoCodigo?: string, graves?: import('./graves.js').AvisoGrave[] }>}
 */
export async function medirErrores(o) {
  const fs = await import('node:fs');
  const os = await import('node:os');
  const path = await import('node:path');
  const { alteracionesDe, aplicarAlteracion, enmascarar, lenguajeDe, lineasCambiadas, seleccionarPorArchivo } = await import('../ciclo/mutacion.js');
  const { pocosDetectados } = await import('./graves.js');
  const { crearCopia } = await import('../sandbox/staging.js');
  const { clasificar } = await import('../ciclo/router.js');
  const { escribirEnCopia } = await import('./demostracion.js');
  const ahora = o.ahora ?? Date.now;
  const limite = ahora() + (o.topeMs ?? TOPE_ERRORES_MS);

  // Errores posibles en las líneas cambiadas; un archivo nuevo cuenta entero
  /** @type {{ ruta: string, contenido: string }[]} */ const fuentes = [];
  /** @type {string[]} */ const grandes = [];
  /** @type {string[]} */ const otraCodificacion = [];
  /** @type {Map<string, Set<number>>} */ const cambiadas = new Map();
  const nuevos = new Set(o.plan.quitar);
  for (const ruta of o.plan.deCodigo) {
    let contenido;
    let bytes;
    try { bytes = fs.readFileSync(path.join(o.cwd, ruta)); } catch { continue; }   // borrado: no hay dónde ponerlos
    contenido = bytes.toString('utf8');
    // Escribirlo de vuelta cambiaría otros bytes, y las pruebas notarían eso y no el error
    if (lenguajeDe(ruta) !== null && !Buffer.from(contenido, 'utf8').equals(bytes)) { otraCodificacion.push(ruta); continue; }
    if (contenido.length > ARCHIVO_MAX) { grandes.push(ruta); continue; }
    fuentes.push({ ruta, contenido });
    const original = nuevos.has(ruta) ? null : o.plan.originalDe(ruta);
    if (original !== null) cambiadas.set(ruta, new Set(lineasCambiadas(original, contenido)));
  }
  const posibles = alteracionesDe(fuentes).filter((a) => cambiadas.get(a.ruta)?.has(a.linea) ?? true);
  const cubiertos = o.coberturaDe ? posibles.filter((a) => /** @type {any} */ (o.coberturaDe)(a.ruta, a.linea)) : posibles;
  const contenidoDe = new Map(fuentes.map((f) => [f.ruta, f.contenido]));
  /** @type {Map<string, (p: number) => boolean>} */ const funciones = new Map();
  const cadaLinea = /** @type {any} */ (o.coberturaDe)?.cadaLinea === true;
  for (const f of fuentes) if (cadaLinea || posibles.some((a) => a.ruta === f.ruta)) funciones.set(f.ruta, await dentroDeFuncion(f.ruta, f.contenido));
  /** @type {Set<any>} */ const sueltas = new Set();
  for (const a of posibles) if (a.operador === 'constante' && !funciones.get(a.ruta)?.(a.inicio)) sueltas.add(a);
  // Primero los que no son constantes sueltas: veinte ajustes no pueden tapar una función sin vigilar. Lo descartado se repone
  const firmes = cubiertos.filter((a) => !sueltas.has(a));
  const elegir = (/** @type {any[]} */ l, /** @type {number} */ max) => { const x = seleccionarPorArchivo(l, max); const s = new Set(x); return [...x, ...seleccionarPorArchivo(l.filter((a) => !s.has(a)), max)]; };
  const orden = [...elegir(firmes, ERRORES_MAX), ...elegir([...sueltas], ERRORES_MAX)];

  const ficha = (/** @type {any} */ a) => ({ ruta: redactar(String(a.ruta)), linea: a.linea, operador: String(a.operador), antes: redactar(a.antes).slice(0, 120), despues: redactar(a.despues).slice(0, 120) });
  /** @type {any[]} */ const vivos = [];
  /** @type {any[]} */ const descartados = [];
  /** @type {Set<any>} */ const deOtras = new Set();
  let detectados = 0;
  let fijosDetectados = 0;
  let soloRetornos = true;
  let sinTiempo = false;
  let noSeEscribe = false;
  if (orden.length > 0) {
    const madre = fs.mkdtempSync(path.join(o.temporal ?? os.tmpdir(), 'forge-rojo-'));
    try {
      const copia = path.join(madre, 'copia');
      crearCopia(o.cwd, copia, { privada: true });
      const ids = new Set(o.R.map((p) => p.id));
      for (const a of orden) {
        if (detectados + vivos.length >= ERRORES_MAX) break;
        // Con uno detectado ya se sostiene: no se reponen los descartados
        if (detectados > 0 && detectados + vivos.length + descartados.length >= ERRORES_MAX) break;
        if (descartados.length >= ERRORES_MAX * 2) break;
        if (ahora() >= limite) { sinTiempo = true; break; }
        const original = /** @type {string} */ (contenidoDe.get(a.ruta));
        const destino = path.join(copia, a.ruta);
        try { escribirEnCopia(destino, aplicarAlteracion(original, a)); } catch { noSeEscribe = true; break; }
        let e;
        try { e = await o.lector.test(copia); } finally { fs.writeFileSync(destino, original, 'utf8'); }
        const cat = clasificar(e, { hayPruebas: true, pruebasIntactas: true });
        if (cat === 'infra_error') { sinTiempo = true; break; }
        const l = cat === 'timeout' ? null : o.leer(e);
        const suyas = l === null ? [] : l.pruebas.filter((p) => ids.has(p.id));
        if (suyas.some((p) => p.estado === 'falla' && p.comprobacion)) { detectados++; if (sueltas.has(a)) fijosDetectados++; if (a.operador !== 'retorno') soloRetornos = false; }
        else if (suyas.length === ids.size && suyas.every((p) => p.estado === 'pasa')) { vivos.push(a); if (!sueltas.has(a) && l?.pruebas.some((p) => !ids.has(p.id) && p.estado === 'falla' && p.comprobacion)) deOtras.add(a); }
        else descartados.push(a);
      }
    } finally {
      try { fs.rmSync(madre, { recursive: true, force: true }); } catch { /* se barre con el temporal */ }
    }
  }
  // Que lo demás salga bien no dice nada de una función que ninguna prueba ejecuta
  const pendientes = posibles.filter((a) => !cubiertos.includes(a) && !sueltas.has(a)).map((a) => ({ ruta: a.ruta, linea: a.linea }));
  const sinEjecutar = pendientes[0];
  // El informe solo sabe del lenguaje de las pruebas: de un guion en otro no se afirma que nadie lo ejecute, se dice que no se midió
  const familia = (/** @type {unknown} */ l) => (l === 'typescript' ? 'javascript' : l);
  const seMide = (/** @type {string} */ ruta) => { const l = lenguajeDe(ruta); return l !== null && l !== 'html' && (o.lenguaje === undefined || familia(l) === familia(o.lenguaje)); };
  /** @type {{ ruta: string, linea: number }[]} */ const noEjecutados = pendientes.filter((a) => seMide(a.ruta));
  const ajeno = pendientes.find((a) => !seMide(a.ruta));
  // Y las líneas donde no se puede poner un error (una llamada suelta), si el informe dice línea a línea cuáles no se ejecutan
  if (cadaLinea) {
    for (const f of fuentes.filter((x) => seMide(x.ruta))) {
      let inicio = 0;
      const texto = enmascarar(f.contenido, /** @type {any} */ (lenguajeDe(f.ruta)));
      texto.split('\n').forEach((l, i) => {
        const p = l.search(/\w/);
        if (p !== -1 && !/^\W*(?:else|try|finally|break|continue)\W*$/.test(l) && (cambiadas.get(f.ruta)?.has(i + 1) ?? true) && funciones.get(f.ruta)?.(inicio + p) && !(/** @type {any} */ (o.coberturaDe)(f.ruta, i + 1))) noEjecutados.push({ ruta: f.ruta, linea: i + 1 });
        inicio += l.length + 1;
      });
    }
  }
  const lineasSinEjecutar = [...new Map(noEjecutados.map((a) => [`${a.ruta}:${a.linea}`, a])).values()].sort((a, b) => (a.ruta === b.ruta ? a.linea - b.linea : a.ruta < b.ruta ? -1 : 1));
  // Los valores fijos de fuera de una función se cuentan aparte: una prueba buena no suele vigilarlos
  const fijosVivos = vivos.filter((a) => sueltas.has(a)).length;
  // Un arreglo que además retoca código que ya tenía sus pruebas: lo que notan esas también está vigilado
  const sinNotar = vivos.filter((a) => !sueltas.has(a) && !deOtras.has(a));
  const notados = detectados - fijosDetectados + vivos.length - fijosVivos - sinNotar.length;
  const medida = {
    probados: detectados + vivos.length + descartados.length, detectados, descartados: descartados.length, posibles: posibles.length, vivos: vivos.map((a) => ({ ...ficha(a), ...(deOtras.has(a) ? { porOtra: true } : {}) })),
    valoresFijos: { probados: fijosDetectados + fijosVivos, detectados: fijosDetectados },
    // null: no se midió qué líneas se ejecutan
    sinEjecutar: o.coberturaDe ? lineasSinEjecutar.slice(0, 50).map((a) => ({ ruta: redactar(a.ruta), linea: a.linea })) : null,
  };
  /** @type {import('./graves.js').AvisoGrave[]} */ const graves = [];
  if (lineasSinEjecutar.length > 0) graves.push({ codigo: 'lineas_sin_ejecutar', detalle: `Ninguna prueba ejecuta parte de lo que cambiaste (${lugares(lineasSinEjecutar)}).`, archivos: [...new Set(lineasSinEjecutar.map((a) => redactar(a.ruta)))] });
  if (detectados > 0) {
    const pocos = pocosDetectados(notados, sinNotar.length);
    if (pocos) graves.push({ codigo: 'pocos_errores_detectados', detalle: `Tus pruebas solo notan ${notados} de ${notados + sinNotar.length} errores puestos a propósito; sin notar: ${lugares(sinNotar)}.`, archivos: [...new Set(sinNotar.map((a) => redactar(a.ruta)))] });
    /** @type {string[]} */ const avisos = [];
    // El fallo pudo salir de un assert del propio código
    if (fuentes.some((f) => /\bassert(?:\.\w+)*\s*\(|^[ \t]*assert\s|AssertionError/m.test(f.contenido)) && !await tienenComprobaciones(o.cwd, o.R)) graves.push({ codigo: 'sin_comprobaciones', detalle: 'Las pruebas que fallan sin el cambio no contienen ninguna comprobación (assert, expect…): lo que falla puede ser una del propio código.', archivos: [] });
    if (!pocos && soloRetornos && sinNotar.length > 0) avisos.push(`Lo único que notaron tus pruebas fue que se dejara de devolver un valor; los otros errores (${lugares(sinNotar)}) pasaron sin notarse: mira que comprueben cuál es el valor.`);
    if (grandes.length + otraCodificacion.length > 0) avisos.push(`De lo que cambiaste, no pude medir ${redactar(String([...grandes, ...otraCodificacion][0]))}: ${grandes.length > 0 ? 'es demasiado grande' : 'no está en UTF-8'}.`);
    if (ajeno) avisos.push(`De lo que cambiaste, no pude medir ${redactar(ajeno.ruta)}: está en otro lenguaje que tus pruebas.`);
    return { medida, graves, ...(avisos.length > 0 ? { aviso: avisos.join(' ') } : {}) };
  }
  if (descartados.length > 0 || sinTiempo || noSeEscribe || grandes.length > 0 || otraCodificacion.length > 0 || (posibles.length > 0 && cubiertos.length === 0) || (sinEjecutar && firmes.length === 0)) {
    const porque = grandes.length > 0 ? `${redactar(String(grandes[0]))} es demasiado grande para analizarlo` : otraCodificacion.length > 0 ? `${redactar(String(otraCodificacion[0]))} no está en UTF-8` : noSeEscribe ? 'no se pudo escribir en la copia' : sinTiempo ? 'no dio tiempo a probar los errores puestos a propósito' : descartados.length === 0 ? `ninguna prueba ejecuta lo que cambiaste${sinEjecutar ? ` en ${redactar(String(sinEjecutar.ruta))}:${sinEjecutar.linea}` : ''}` : `con ${descartados.length} de los errores puestos a propósito las pruebas se rompen sin que falle una comprobación`;
    return { medida, motivoCodigo: 'no_medido', motivo: `las pruebas fallan sin el cambio, pero no se pudo medir si comprueban algo: ${porque}.` };
  }
  const firme = vivos.find((a) => !sueltas.has(a));
  if (firme) return { medida, motivoCodigo: 'errores_no_detectados', motivo: `tus pruebas no notan ninguno de los ${vivos.length} errores puestos a propósito en lo que cambiaste (por ejemplo, ${redactar(firme.ruta)}:${firme.linea}): no comprueban lo que hace tu cambio.` };
  if (!await tienenComprobaciones(o.cwd, o.R)) return { medida, motivoCodigo: 'sin_comprobaciones', motivo: 'las pruebas que fallan sin el cambio no contienen ninguna comprobación (assert, expect…): solo dicen que el código existe.' };
  return {
    medida, graves, avisoCodigo: vivos.length > 0 ? 'solo_constantes' : 'sin_errores_que_medir',
    aviso: vivos.length > 0 ? 'Solo cambiaste valores fijos: no pude medir si tu prueba detectaría uno equivocado.' : 'En lo que cambiaste no hay ningún error que se pueda poner a propósito: no pude medir si tu prueba detectaría uno.',
  };
}
