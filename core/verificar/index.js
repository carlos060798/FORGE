/**
 * verificar/index.js — `fragua verificar`: veredicto aislado sobre el código y las pruebas que ya existen
 *
 * Sin modelo y sin gasto: este módulo NO importa proveedores de modelo, integraciones ni lee claves
 * (lo vigila tests/verificar.test.js). Compone piezas del ciclo sin copiarlas: detectores de lenguaje,
 * `comprobarEntorno`/`construirSandbox` (compartidos con `fragua run`), `SandboxRunner`, las reglas
 * del enrutador y la redacción.
 *
 * Carpeta de sesión: SIEMPRE fuera del proyecto, en el temporal del sistema, derivada del hash del
 * cwd (`<tmp>/forge-verificar-<hash>/.sdd/motor/<runId>`). Así (spike S0.1) el `proyectoId` del
 * sandbox es propio de las verificaciones de ese proyecto y su barrido de huérfanos no mata los
 * contenedores del ciclo ni de otro proyecto, y no se crea nada dentro de un proyecto ajeno.
 */

import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { createHash, randomBytes } from 'crypto';
import { detectStack } from '../stack-detector.js';
import { leerEstadoProyecto } from '../state-store.js';
import { leerConfigCiclo, leerRutasProtegidas } from '../ciclo/config.js';
import { redactar } from '../ciclo/redactar.js';
import { clasificar, sinPruebasEjecutadas } from '../ciclo/router.js';
import { hayEvidenciaDePruebas } from '../ciclo/sospecha.js';
import { adquirir, ErrorBloqueado } from '../ciclo/candado.js';
import { dividirComando } from '../sandbox/sandbox-runner.js';
import { leerPuertas } from '../puertas/config.js';
import { ejecutarPuertas, juzgarPuertas } from '../puertas/ejecutar.js';
import { comprobarEntorno, construirSandbox } from '../sandbox/crear-sandbox.js';
import { lenguajeCubierto, IMAGENES_BASE } from '../sandbox/preparar-imagen.js';
import { crearResultado, codigoDeSalida, loNoComprobado, SIN_RESUMEN } from './resultado.js';
import { autorDePruebas, sinAutor } from './autor.js';

/**
 * Resultados cuyo rojo→verde comprobó ESTE módulo en esta ejecución. Es el único origen del hecho que llega a la evidencia:
 * una clave `rojoVerde` en un objeto de resultado (o en su JSON) no lo sube (spec 2026-12-04-verificar-rojo-verde, CA-004).
 * @type {WeakSet<object>}
 */
const ROJO_COMPROBADO = new WeakSet();

/**
 * Con `--registrar`, la foto del proyecto tomada antes de correr las pruebas: con ella se anota la constancia que usa
 * `fragua step` (core/evidencia/constancias.js). Como el rojo→verde, solo la aporta este módulo.
 * @type {WeakMap<object, any>}
 */
const FOTOS = new WeakMap();

/**
 * Qué se vio correr al comprobar un paquete: con eso ./paquetes.js decide si una prueba marcada como saltada se ejecutó.
 * @type {WeakMap<object, { ningunaSaltada: boolean, enteros: string[] }>}
 */
const CORRIERON = new WeakMap();

/**
 * ¿La salida de un comando que terminó con 0 dice que no ejecutó ninguna prueba?
 * Solo sirve para DEGRADAR un «pasa» a «sin pruebas»: nunca convierte un fallo en éxito, así que un
 * texto manipulado no puede mejorar el veredicto. Reconoce el resumen de node:test (`tests 0`) y el
 * de Go (todos los paquetes «[no test files]»). pytest y unittest ya se cubren con el código 5.
 * @param {string} salida
 * @returns {boolean}
 */
export function salidaSinPruebas(salida) {
  const texto = String(salida ?? '');
  // node:test: resumen «ℹ tests 0» (reporter spec) o «# tests 0» (TAP)
  const resumen = [...texto.matchAll(/^[ \t]*(?:ℹ|#)[ \t]+tests[ \t]+(\d{1,9})[ \t]*\r?$/gm)];
  if (resumen.length > 0) return resumen.every((m) => Number(m[1]) === 0);
  // Go: ninguna línea «ok» y al menos un «[no test files]»
  const sinArchivos = /\[no test files\]/.test(texto);
  const conPruebas = /^ok\s+\S+/m.test(texto) || /^(?:---\s+)?(?:PASS|FAIL)\b/m.test(texto);
  return sinArchivos && !conPruebas;
}

/** Un archivo que por su nombre es de pruebas, no una ayuda que node:test también ejecuta. @param {string} ruta */
const seLlamaPrueba = (ruta) => /(?:^|\/)test-[^/]+$|[-_.](?:test|spec)\.[cm]?[jt]sx?$/i.test(ruta);

/** ¿Ese archivo del proyecto declara alguna prueba? En una ayuda, solo si la declara fuera de toda función. Solo lee texto. @param {string} cwd @param {string} ruta @param {any} m  los módulos que cuentan */
function declaraPruebas(cwd, ruta, m) {
  const abs = path.resolve(cwd, ruta);
  if (!abs.startsWith(cwd + path.sep)) return false;
  try {
    const texto = fs.readFileSync(abs, 'utf8');
    return m.contarPruebas(texto, m.lenguajeDe(ruta)).pruebas > 0 && (seLlamaPrueba(ruta) || /^(?:test|it|describe|suite)(?:\.\w+)*\(/m.test(texto));
  } catch { return false; }
}

/** Qué archivo hace que se reconozca cada lenguaje cubierto (stack-detector + preparar-imagen). */
const MANIFIESTO_DE = { javascript: 'package.json', typescript: 'package.json + tsconfig.json', python: 'requirements.txt (o pyproject.toml)', go: 'go.mod' };

/**
 * Motivo legible de «no verificable»: qué se detectó, qué se cubre y qué añadir.
 * @param {string} lenguaje
 */
export function motivoSinLenguaje(lenguaje) {
  const cubiertos = Object.keys(IMAGENES_BASE).map((l) => `${l} (${/** @type {Record<string, string>} */ (MANIFIESTO_DE)[l] ?? '?'})`).join(', ');
  const detectado = !lenguaje || lenguaje === 'unknown'
    ? 'No se detectó ningún lenguaje: falta un manifiesto reconocido en la raíz del proyecto.'
    : `Se detectó "${lenguaje}", que el verificador aislado no cubre todavía.`;
  const sitio = lenguaje === 'estatico' ? ' Es un sitio estático: compruébalo leyéndolo con `fragua comprobar-sitio`.' : '';
  return `${detectado} Lenguajes que se pueden verificar y el archivo que los reconoce: ${cubiertos}. No se ejecutó nada.${sitio}`;
}

/**
 * Carpeta propia de las verificaciones de un proyecto, en el temporal del sistema.
 * @param {string} cwd  ruta absoluta del proyecto
 * @param {string} [temporal]
 */
export function carpetaDeVerificacion(cwd, temporal = os.tmpdir()) {
  const hash = createHash('sha256').update(path.resolve(cwd)).digest('hex').slice(0, 16);
  return path.join(temporal, `forge-verificar-${hash}`);
}

/**
 * @typedef {{ cwd?: string, comando?: string, cli?: import('../sandbox/docker-cli.js').DockerCli, temporal?: string,
 *   mutacion?: { archivos?: string[], desde?: string, minima?: number }, registrar?: boolean, rojoDesde?: string, autorPruebas?: string,
 *   aceptarAvisos?: { motivo: string, persona?: import('./graves.js').Persona }, configDe?: string,
 *   sinAislar?: import('./sin-aislar.js').SinAislar, hasta?: number }} OpcionesVerificar
 *   `sinAislar`: la autorización ya dada (./sin-aislar.js) para probar en el equipo; sin ella siempre se aísla o se para
 *   `hasta`: plazo de toda la comprobación, en milisegundos desde 1970
 *   `configDe`: solo por dentro, al comprobar un paquete: la raíz del repositorio, de donde sale la configuración
 *   `aceptarAvisos`: una persona da por buenos los avisos graves que salgan, con su motivo; `persona` solo la da quien importa este módulo (las pruebas)
 */

/**
 * Verifica y, según las opciones, mide por mutación y registra. Con `--mutacion-minima`, una medición
 * por debajo del mínimo o no concluyente convierte «pasa» en «falla» (código 1): falla cerrado. Lo mismo hace un aviso grave
 * (./graves.js) que una persona no haya aceptado. Se decide aquí para que valga igual en pantalla, en JSON, en el registro y por MCP.
 * @param {OpcionesVerificar} [opciones]
 * @returns {Promise<ReturnType<typeof crearResultado>>}
 */
export async function verificar(opciones = {}) {
  const cwd = path.resolve(opciones.cwd ?? process.cwd());
  // E1-08: con un estado ilegible no se ejecuta ni se juzga nada
  leerEstadoProyecto(cwd);
  const graves = await import('./graves.js');
  const aceptar = opciones.aceptarAvisos;
  const motivoAceptado = aceptar ? graves.motivoDeAceptacion(aceptar.motivo) : null;
  if (aceptar) {
    // Antes de ejecutar nada: quien no puede aceptar no espera minutos para saberlo
    const impide = motivoAceptado === null ? 'Aceptar avisos graves exige un motivo con palabras: di por qué es correcto.' : graves.impedimentoParaAceptar(aceptar.persona);
    if (impide) return crearResultado({ veredicto: 'falla', motivoCodigo: motivoAceptado === null ? 'uso_invalido' : 'aceptar_exige_persona', motivo: impide });
  }
  const r = await ejecutar(opciones);
  if (opciones.sinAislar) {
    const { autorizado, quien, cuando } = opciones.sinAislar;
    /** @type {any} */ (r).sinAislar = { autorizado, quien: redactar(quien), cuando };
  }
  const pedida = opciones.mutacion !== undefined;
  const minima = typeof opciones.mutacion?.minima === 'number' ? opciones.mutacion.minima : null;
  if (pedida && r.mutacion === null) {
    const { juzgarMedicion } = await import('./mutacion.js');
    r.mutacion = juzgarMedicion(null, {
      minima, minConcluyentes: 0, archivos: opciones.mutacion?.archivos ?? [],
      omitida: `no se midió: la verificación terminó antes con el veredicto "${r.veredicto}"`,
    });
  }
  const m = r.mutacion;
  if (m && minima !== null && r.veredicto === 'pasa' && (m.veredicto === 'no_concluyente' || m.veredicto === 'bajo_el_minimo')) {
    const infra = m.veredicto === 'no_concluyente' && m.infraestructura === true;
    r.veredicto = infra ? 'infraestructura' : 'falla';
    r.codigoSalida = codigoDeSalida(r.veredicto);
    delete /** @type {any} */ (r).motivoCodigo;   // el del «sí» con aviso ya no vale
    r.motivo = redactar(m.veredicto === 'bajo_el_minimo'
      ? `Las pruebas pasan, pero solo detectan ${m.detectadas} de ${m.probadas} cambios deliberados (${Math.round((m.puntuacion ?? 0) * 100)} %; el mínimo es ${Math.round(minima * 100)} %).`
      : `Las pruebas pasan, pero la medición por mutación no es concluyente y con --mutacion-minima eso no cuenta como éxito: ${(m.motivos ?? []).join('; ')}.`);
    // Con el veredicto en contra, el resultado no puede llevar a la vez un «comprobado»
    const rv = /** @type {any} */ (r).rojoVerde;
    if (rv?.comprobado === true) { rv.comprobado = false; rv.motivo = 'las pruebas fallan sin el cambio, pero la medición por mutación pedida no llega.'; }
  }
  // Lo que una persona acordó, antes de mirar los avisos: aceptar un aviso no salva un ejemplo que no se cumple
  if (r.codigoPruebas !== null) await (await import('../ejemplos/comprobar.js')).comprobarEjemplos(r, { cwd, carpeta: carpetaDeVerificacion(cwd, opciones.temporal), rojoDesde: opciones.rojoDesde, cli: opciones.cli, temporal: opciones.temporal, sinAislar: opciones.sinAislar, hasta: opciones.hasta });
  const conGraves = /** @type {any} */ (r);
  // La medición pedida mira más errores que la automática: si se pidió sobre este cambio y sin un mínimo propio, vale la misma regla
  if (m && minima === null && opciones.rojoDesde !== undefined && opciones.mutacion?.desde !== undefined && !opciones.mutacion.archivos?.length
    && m.veredicto === 'medida' && graves.pocosDetectados(m.detectadas, m.probadas - m.detectadas)) {
    const detalle = `En la medición pedida, tus pruebas solo notan ${m.detectadas} de ${m.probadas} errores puestos a propósito.`;
    conGraves.avisosGraves = [...(conGraves.avisosGraves ?? []), { codigo: 'pocos_errores_detectados', detalle, archivos: m.archivos }];
    r.avisos.push(detalle);
  }
  if (r.veredicto === 'pasa' && conGraves.avisosGraves) {
    const aceptacion = motivoAceptado === null ? null : await graves.pedirAceptacion(conGraves.avisosGraves, motivoAceptado, aceptar?.persona);
    if (aceptacion) { conGraves.aceptacion = aceptacion; conGraves.motivoCodigo = 'avisos_aceptados'; } else graves.impedirExito(conGraves, motivoAceptado === null ? undefined : 'No se aceptaron: el código no coincide o no hubo respuesta.');
  } else if (motivoAceptado !== null && !conGraves.avisosGraves) r.avisos.push('Pediste aceptar avisos graves y no hay ninguno: no se ha aceptado nada.');
  if (m && m.probadas === 0) r.avisos.push('Mutación: 0 variantes probadas; no se probó ningún cambio deliberado y eso no dice nada de las pruebas.');
  // E2-04: quién escribió las pruebas y qué queda sin comprobar; van en el resultado y en su registro
  const sinEjecutar = r.veredicto === 'no_verificable' || r.veredicto === 'ocupado';
  const extras = /** @type {any} */ (r);
  extras.autorPruebas = sinEjecutar ? sinAutor('no se ejecutó nada') : await autorDePruebas(cwd, { declarado: opciones.autorPruebas });
  extras.noComprobado = loNoComprobado(extras, { forzados: avancesForzados(cwd), rojoMedido: ROJO_COMPROBADO.has(r) });
  if (opciones.registrar === true && (r.veredicto === 'no_verificable' || r.veredicto === 'ocupado')) {
    // No hubo verificación: no se deja evidencia de algo que no ocurrió (C-09, CA-005)
    r.registro = { error: r.veredicto === 'ocupado' ? 'no se registra: no hubo verificación (otra estaba en curso)' : 'no se registra: no hubo verificación (proyecto sin lenguaje cubierto)' };
  } else if (opciones.registrar === true) {
    const { registrarVerificacion } = await import('./registro.js');
    const reg = registrarVerificacion(cwd, r, { rojoVerde: ROJO_COMPROBADO.has(r) && r.veredicto === 'pasa', antes: FOTOS.get(r) });
    if (reg.ok === true && reg.sinConstancia) r.avisos.push(redactar(reg.sinConstancia));
    r.registro =reg.ok === true ? { id: reg.id, archivo: reg.archivo, garantia: reg.garantia, ...(reg.sinModeloReal ? { sinModeloReal: true } : {}) } : { error: reg.error };
    // Pidió evidencia y no quedó: un éxito sin su registro no es lo que se pidió
    if (!reg.ok && r.codigoSalida === 0) r.codigoSalida = 1;
  }
  return r;
}

/** Cuántos avances forzados constan en `.sdd/estado.json`. @param {string} cwd */
function avancesForzados(cwd) {
  const lista = leerEstadoProyecto(cwd).avances_forzados;
  return Array.isArray(lista) ? lista.length : 0;
}

/**
 * @param {OpcionesVerificar} opciones
 * @returns {Promise<ReturnType<typeof crearResultado>>}
 */
async function ejecutar(opciones) {
  const t0 = Date.now();
  const cwd = path.resolve(opciones.cwd ?? process.cwd());
  /** @type {string[]} */
  const avisos = [];

  // Un cambio en un repositorio con varios paquetes: cada paquete con sus pruebas (P3)
  if (opciones.rojoDesde !== undefined && opciones.configDe === undefined && !opciones.comando && !opciones.mutacion) {
    const { verificarPorPaquetes } = await import('./paquetes.js');
    const v = await verificarPorPaquetes(opciones, ejecutar, (r) => CORRIERON.get(r));
    if (v) {
      if (v.resultado.rojoVerde?.comprobado === true && v.partes.every((p) => ROJO_COMPROBADO.has(p))) ROJO_COMPROBADO.add(v.resultado);
      const nivel = FOTOS.get(v.partes[0])?.nivel;
      if (nivel !== undefined) FOTOS.set(v.resultado, { ...(await import('../evidencia/constancias.js')).fotografiar(cwd), nivel });
      return v.resultado;
    }
  }

  const config = leerConfigCiclo(opciones.configDe ?? cwd);
  const stack = detectStack(cwd);
  const lenguaje = stack.lenguaje;
  const comando = (opciones.comando ?? stack.test_cmd ?? '').trim();
  const rechazo = (/** @type {string} */ motivo, /** @type {string} */ motivoCodigo = 'uso_invalido') => crearResultado({
    veredicto: 'falla', motivoCodigo, motivo, comando: comando || null, lenguaje, duracionMs: Date.now() - t0, avisos,
  });

  // Sin lenguaje cubierto no hay imagen de aislamiento: no se ejecuta nada y se dice qué falta (C-09). Va antes del
  // comando: un --comando explícito no da imagen, y «falla» haría creer que las pruebas fallan.
  if (!lenguajeCubierto(lenguaje)) {
    return crearResultado({ veredicto: 'no_verificable', motivo: motivoSinLenguaje(lenguaje), comando: comando || null, lenguaje, duracionMs: Date.now() - t0, avisos });
  }
  if (!comando) return rechazo('No hay comando de pruebas: el proyecto no declara ninguno que se reconozca. Indícalo con --comando "<comando>".');
  // Sin intérprete de órdenes: un operador (&&, |, ;, >, <) es un error claro, y no se ejecuta nada
  try { dividirComando(comando); } catch (e) { return rechazo(e instanceof Error ? e.message : String(e)); }

  // Puertas declaradas (core/puertas): lectura ESTRICTA antes de tocar Docker. Un error de la sección es un rechazo
  // claro y no se ejecuta nada; no hay opción de línea de comandos ni variable para saltarlas.
  const puertasLeidas = leerPuertas(cwd);
  if (puertasLeidas.ok === false) return rechazo(puertasLeidas.errores.join(' | '));
  avisos.push(...puertasLeidas.avisos);

  // Archivos a mutar: se resuelven ANTES de tocar Docker, para rechazar rápido y sin ejecutar nada
  /** @type {string[]} */
  let aMutar = [];
  /** @type {((ruta: string) => string|null)|undefined} */
  let originalDe;
  if (opciones.mutacion) {
    const p = await resolverArchivos(cwd, opciones.mutacion);
    if (p.ok === false) return rechazo(p.error, p.deReferencia ? 'referencia_invalida' : undefined);
    aMutar = p.archivos;
    originalDe = p.originalDe;
    if (p.aviso) avisos.push(p.aviso);
  }

  // Rojo→verde (C-04): qué revertir se decide ANTES de tocar Docker; una referencia inválida se rechaza sin ejecutar nada
  /** @type {any} */
  let planRojo = null;
  if (opciones.rojoDesde !== undefined) {
    const { planDeRojo } = await import('./demostracion.js');
    const p = await planDeRojo(cwd, opciones.rojoDesde);
    if (p.ok === false) return rechazo(/** @type {any} */ (p).error, 'referencia_invalida');
    planRojo = p;
    const iguales = /** @type {any} */ (p).soloFinDeLinea.length;
    const deps = /** @type {any} */ (p).dependencias;
    if (deps.length > 0) avisos.push(`Cambiaron dependencias (${deps.slice(0, 5).join(', ')}): el código de antes se prueba con las de ahora.`);
    if (iguales > 0) avisos.push(`${iguales} archivo(s) solo difieren de ${opciones.rojoDesde} en los finales de línea: no cuentan como cambio.`);
  }

  // Pruebas borradas, saltadas o más flojas: solo lee, así que va antes de Docker y el aviso sale aunque no lo haya
  const referencia = opciones.rojoDesde ?? opciones.mutacion?.desde;
  /** @type {import('./graves.js').AvisoGrave[]} */ let graves = [];
  // Al comprobar un paquete lo mira ./paquetes.js sobre el repositorio entero: una prueba puede haberse borrado en otro, o movido
  if (referencia !== undefined && opciones.configDe === undefined) {
    const p = await (await import('./pruebas-cambiadas.js')).revisarPruebas(cwd, referencia);
    avisos.push(...p.avisos);
    graves = p.graves;
  }

  // Sin aislar solo si llega la autorización; un fallo de Docker nunca lleva aquí
  const local = opciones.sinAislar ? await import('./sin-aislar.js') : null;
  const impide = local?.impedimentoLocal(cwd, lenguaje) ?? null;
  const entorno = local ? (impide === null ? { ok: /** @type {const} */ (true), cli: undefined, aviso: local.avisoLocal(cwd, lenguaje) } : { ok: /** @type {const} */ (false), error: impide, salida: 4 })
    : await comprobarEntorno({ cwd, lenguaje, testCmd: comando, runtime: config.sandbox.runtime, cli: opciones.cli });
  if (entorno.ok === false) {
    return crearResultado({
      veredicto: entorno.salida === 1 ? 'falla' : 'infraestructura',
      motivo: entorno.error, comando, lenguaje, duracionMs: Date.now() - t0, avisos,
    });
  }
  if ('aviso' in entorno && entorno.aviso) avisos.push(entorno.aviso);   // AY-08: avisa sin bloquear

  const raiz = carpetaDeVerificacion(cwd, opciones.temporal);
  const runId = `verificar-${Date.now().toString(36)}-${randomBytes(3).toString('hex')}`;
  const dirMotor = path.join(raiz, '.sdd', 'motor', runId);

  // La carpeta de sesión es predecible (hash del proyecto): se crea privada y se comprueba que no sea un
  // enlace ni de otro usuario, para que nadie la prepare antes en un temporal compartido
  try {
    fs.mkdirSync(raiz, { recursive: true, mode: 0o700 });
    const st = fs.lstatSync(raiz);
    const mio = typeof process.getuid !== 'function' || st.uid === process.getuid();
    if (!st.isDirectory() || st.isSymbolicLink() || !mio) {
      return crearResultado({ veredicto: 'infraestructura', motivo: 'La carpeta temporal de verificación no es segura (es un enlace o pertenece a otro usuario): no se usa.', comando, lenguaje, duracionMs: Date.now() - t0, avisos });
    }
  } catch (e) {
    return crearResultado({ veredicto: 'infraestructura', motivo: `No se pudo preparar la carpeta temporal de verificación: ${e instanceof Error ? e.message : e}`, comando, lenguaje, duracionMs: Date.now() - t0, avisos });
  }

  // Una verificación a la vez por proyecto: comparten el barrido de contenedores huérfanos
  let liberar;
  try {
    liberar = adquirir(path.join(raiz, 'verificar.lock'), 'La verificación de este proyecto');
  } catch (e) {
    if (e instanceof ErrorBloqueado) {
      // E1-10 (contrato 1.6): ocupado no es infraestructura; el entorno está bien, solo hay que esperar
      return crearResultado({ veredicto: 'ocupado', motivoCodigo: 'verificacion_en_curso', motivo: e.message, comando, lenguaje, duracionMs: Date.now() - t0, avisos });
    }
    throw e;
  }

  const sandbox = opciones.sinAislar && local ? local.construirSinAislar({ cwd, runId, dirMotor, lenguaje, testCmd: comando, sandbox: config.sandbox, sinAislar: opciones.sinAislar })
    : construirSandbox({ cwd, runId, dirMotor, cli: /** @type {any} */ (entorno.cli), lenguaje, testCmd: comando, sandbox: config.sandbox });
  if (opciones.hasta !== undefined) (await import('./sin-aislar.js')).conPlazo(sandbox, opciones.hasta);
  const dejarDeVigilar = local?.limpiarSiSeCorta(raiz, liberar);
  // Sin aislar, todas las copias van en la carpeta de esta comprobación: así se borran también si se corta
  const temporal = local ? path.join(raiz, 'temporal') : opciones.temporal;
  try {
    if (local && temporal) { local.barrerSesiones(raiz); fs.mkdirSync(temporal, { recursive: true, mode: 0o700 }); }
    const barridos = await sandbox.barrerHuerfanos();
    if (barridos > 0) avisos.push(`Se eliminaron ${barridos} contenedor(es) de una verificación anterior.`);
    const sinBorrar = sandbox.barrerCopias();
    // Carga diferida: restos.js arrastra la medición por mutación, que aquí no se necesita para empezar
    const { barrerMutacionesDeProcesosMuertos } = await import('../ciclo/restos.js');
    barrerMutacionesDeProcesosMuertos();
    if (sinBorrar.length > 0) avisos.push(`No se pudieron borrar ${sinBorrar.length} copia(s) de trabajo anteriores: ${sinBorrar.join(', ')}`);

    const foto = opciones.registrar === true ? (await import('../evidencia/constancias.js')).fotografiar(cwd) : null;
    const r = await sandbox.test(cwd);
    const pruebas = { hayPruebas: true, pruebasIntactas: true };
    const categoria = clasificar(r, pruebas);
    /** @type {import('./resultado.js').Veredicto} */
    let veredicto;
    let motivo = null;
    /** @type {string|null} */
    let motivoCodigo = null;
    if (categoria === 'infra_error') {
      veredicto = 'infraestructura';
      motivo = r.stderr ? String(r.stderr).trim().split('\n').pop() ?? null : 'el entorno de ejecución falló';
    } else if (sinPruebasEjecutadas(r, comando)) {
      veredicto = 'sin_pruebas';
      motivo = 'El comando terminó sin encontrar ninguna prueba (código 5).';
    } else if (categoria === 'pass') {
      if (salidaSinPruebas([r.stdout, r.stderr].filter(Boolean).join('\n'))) {
        veredicto = 'sin_pruebas';
        motivo = 'El comando terminó con 0 pero su salida dice que no ejecutó ninguna prueba.';
      } else {
        // Un código 0 con todo saltado, con archivos vacíos o con el proceso cerrado antes de tiempo no es un éxito
        const { pruebasQueNoCorrieron } = await import('./lectura.js');
        const contar = { ...await import('./pruebas-cambiadas.js'), ...await import('../ciclo/mutacion.js') };
        const nada = pruebasQueNoCorrieron([r.stdout, r.stderr].filter(Boolean).join('\n'), (ruta) => declaraPruebas(cwd, ruta, contar),
          (ruta) => contar.esArchivoDePruebas(ruta) && fs.existsSync(path.join(cwd, ruta)));
        veredicto = nada?.veredicto ?? 'pasa';
        motivo = nada?.motivo ?? null;
        motivoCodigo = nada?.motivoCodigo ?? null;
        if (nada === null && !hayEvidenciaDePruebas([r.stdout, r.stderr].filter(Boolean).join('\n'))) avisos.push(SIN_RESUMEN);
      }
    } else {
      veredicto = 'falla';
      if (categoria === 'timeout') motivo = 'Las pruebas superaron el tiempo máximo.';
    }

    // Puertas: solo si las pruebas PASAN, en el mismo contenedor sin red, en serie. Su resultado entra en el
    // veredicto (falla cerrado) ANTES de la mutación: con una puerta rota no se gasta en medir.
    /** @type {Record<string, any>|null} */
    let puertas = null;
    if (puertasLeidas.declarada) {
      puertas = {
        declaradas: puertasLeidas.puertas.map((p) => ({ nombre: p.nombre, comando: redactar(p.comando) })),
        topes: puertasLeidas.topes, ejecutadas: false, motivo: null, resultados: [],
      };
      if (veredicto === 'pasa') {
        try {
          const { resultados } = await ejecutarPuertas({ puertas: puertasLeidas.puertas, topes: puertasLeidas.topes, runner: sandbox, cwd });
          puertas.ejecutadas = true;
          puertas.resultados = resultados;
          const j = juzgarPuertas(resultados);
          if (j) { veredicto = j.veredicto; motivo = j.motivo; }
        } catch (e) {
          veredicto = 'infraestructura';
          motivo = `No se pudieron ejecutar las puertas: ${e instanceof Error ? e.message : String(e)}`;
          puertas.motivo = motivo;
        }
      } else {
        puertas.motivo = `No se ejecutaron: las pruebas no pasan (veredicto «${veredicto}»).`;
      }
    }

    // Rojo: las mismas pruebas sobre el código de la referencia, en el mismo aislamiento. Solo si el verde pasó.
    /** @type {Record<string, any>|null} */
    let rojoVerde = null;
    if (planRojo) {
      if (veredicto === 'pasa') {
        const { demostrar } = await import('./demostracion.js');
        const { conUnContenedor } = await import('../sandbox/contenedor-medicion.js');
        rojoVerde = await conUnContenedor(sandbox, (suyo) => demostrar({ cwd, plan: planRojo, sandbox: suyo, comando, lenguaje, temporal: temporal }));
        if (rojoVerde.comprobado === true) { graves.push(...rojoVerde.graves); avisos.push(...rojoVerde.graves.map((/** @type {any} */ g) => g.detalle)); }
        if (rojoVerde.aviso) { avisos.push(rojoVerde.aviso); motivoCodigo = rojoVerde.avisoCodigo; }
        // Con otras versiones que las bloqueadas no se demuestra nada sobre el proyecto real (P3)
        const sinBloqueo = sandbox.ultimaImagen?.sinBloqueo;
        if (rojoVerde.comprobado === true && sinBloqueo) rojoVerde = { ...rojoVerde, comprobado: false, motivoCodigo: 'bloqueo_no_respetado', motivo: `las dependencias no son las versiones de ${sinBloqueo}: con las tuyas el resultado puede ser otro.` };
        if (rojoVerde.comprobado !== true) { veredicto = 'falla'; motivoCodigo = rojoVerde.motivoCodigo; motivo = `Se pidió comprobar rojo→verde y no quedó comprobado: ${rojoVerde.motivo}`; }
      } else {
        rojoVerde = { referencia: planRojo.referencia, comprobado: false, rojo: 'no_ejecutado', revertidos: [], quitados: [], motivo: `no se ejecutó: el verde no pasa (veredicto «${veredicto}»)` };
      }
    }

    /** @type {Record<string, any>|null} */
    let mutacion = null;
    if (opciones.mutacion && veredicto === 'pasa') {
      const { medir, juzgarMedicion } = await import('./mutacion.js');
      const minima = typeof opciones.mutacion.minima === 'number' ? opciones.mutacion.minima : null;
      try {
        mutacion = await medir({
          cwd, archivos: aMutar, runner: sandbox, motor: config.motor,
          vetadas: leerRutasProtegidas(cwd), originalDe, minima, dirTemporal: temporal,
        });
      } catch (e) {
        mutacion = juzgarMedicion(null, {
          minima, minConcluyentes: config.motor.mutacion_min_concluyentes, archivos: aMutar,
          omitida: `la medición falló: ${e instanceof Error ? e.message : String(e)}`,
        });
      }
      if (mutacion.copiaSinBorrar) avisos.push('La copia temporal de la medición por mutación no se pudo borrar del todo.');
    }

    if (sandbox.copiasSinBorrar.length > 0) avisos.push(`No se pudieron borrar ${sandbox.copiasSinBorrar.length} copia(s) de trabajo: ${sandbox.copiasSinBorrar.join(', ')}`);
    if (local && /** @type {any} */ (sandbox).sinTope) avisos.push(local.AVISO_SIN_TOPE);
    let visto = { ningunaSaltada: false, enteros: /** @type {string[]} */ ([]) };
    if (graves.length > 0 || opciones.configDe !== undefined) {
      const { leerResumen } = await import('./lectura.js');
      const { sinLasQueCorrieron } = await import('./graves.js');
      visto = { ningunaSaltada: leerResumen([r.stdout, r.stderr].filter(Boolean).join('\n'))?.saltadas === 0, enteros: rojoVerde?.enteros ?? [] };
      graves = sinLasQueCorrieron(graves, visto);
    }
    const res = crearResultado({
      veredicto, motivo, motivoCodigo, avisosGraves: graves,
      codigoPruebas: r.exitCode,
      comando, lenguaje,
      imagen: sandbox.ultimaImagen?.imagen ?? null,
      duracionMs: Date.now() - t0,
      cortePorTiempo: r.timedOut,
      cortePorMemoria: r.oomKilled,
      salida: [r.stdout, r.stderr].filter(Boolean).join('\n'),
      avisos, mutacion, puertas, rojoVerde,
    });
    if (rojoVerde?.comprobado === true) ROJO_COMPROBADO.add(res);
    if (opciones.configDe !== undefined) CORRIERON.set(res, visto);
    if (foto) FOTOS.set(res, { ...foto, nivel: (await import('../evidencia/constancias.js')).nivelDeEjecutor(sandbox) });
    return res;
  } finally {
    dejarDeVigilar?.();
    if (local && temporal) { try { fs.rmSync(temporal, { recursive: true, force: true }); } catch { /* se barre en la próxima */ } }
    liberar();
    // Sin restos en el temporal: la sesión se borra; la carpeta del proyecto solo si quedó vacía
    if (sandbox.copiasSinBorrar.length === 0) {
      try { fs.rmSync(dirMotor, { recursive: true, force: true }); } catch { /* se barre en la próxima */ }
      for (const d of [path.dirname(dirMotor), path.dirname(path.dirname(dirMotor)), raiz]) {
        try { fs.rmdirSync(d); } catch { break; }
      }
    }
  }
}

/**
 * Archivos que se mutan: `--archivos` (vía principal) manda sobre `--desde`; sin ninguno, se rechaza.
 * @param {string} cwd
 * @param {{ archivos?: string[], desde?: string, minima?: number }} m
 * @returns {Promise<{ ok: true, archivos: string[], originalDe?: (ruta: string) => string|null, aviso?: string } | { ok: false, error: string, deReferencia?: boolean }>}
 */
async function resolverArchivos(cwd, m) {
  const dadas = (m.archivos ?? []).map((a) => String(a).trim().replace(/\\/g, '/')).filter(Boolean);
  if (dadas.length > 0) return { ok: true, archivos: [...new Set(dadas)] };
  if (m.desde === undefined || m.desde === '') {
    return { ok: false, error: '--mutacion necesita saber qué medir: indica los archivos con --archivos <a,b> o los cambiados desde una referencia con --desde <ref>. No se muta el proyecto entero.' };
  }
  const { cambiosDesde } = await import('./cambios.js');
  const { validarRuta } = await import('../ciclo/protocolo-archivos.js');
  const { lenguajeDe } = await import('../ciclo/mutacion.js');
  const vetadas = leerRutasProtegidas(cwd);
  const c = await cambiosDesde(cwd, m.desde, {
    esValida: (ruta) => Boolean(lenguajeDe(ruta)) && validarRuta(cwd, ruta, { vetadas }).ok === true,
  });
  if (c.ok === false) return { ok: false, error: c.error, deReferencia: true };
  return {
    ok: true, archivos: c.archivos, originalDe: c.originalDe,
    aviso: `--desde ${m.desde} (${c.commit.slice(0, 12)}): ${c.archivos.length} archivo(s) añadidos o modificados; los borrados no se miden. Con filtros de git que cambian el contenido puede haber archivos de más.`,
  };
}
