// @ts-check
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join, isAbsolute, relative } from "node:path";
import { c, info, aviso, error, paso, escribirSeguro } from "./comun.js";
import { perfilesDelProyecto } from "./instalar.js";
import { nombresDe, ordenesDe } from "../../core/instalacion/invocacion.js";
import { describirEleccion, huellaAtrasada, pruebasEnDeTexto } from "../../core/ciclo/entorno-pruebas.js";
import { motivoDeAclaracionesPendientes } from "../../core/aclaraciones.js";
import { primeraOrden } from "../../core/instalacion/puerta-de-entrada.js";
import { leerRuta } from "../../core/ruta-del-proyecto.js";
import { hayTareasDeLaSpec, localizarPlan } from "../../core/plan-activo.js";
import { avisoDePermiso } from "../../core/llm-providers/aviso-permiso.js";

/** Firmar no autoriza a gastar la suscripción: si falta, se dice aquí y no al ir a construir. */
function decirPermisoPendiente() {
  const a = avisoDePermiso(process.cwd());
  if (a) aviso(a.texto, a.hacer);
}

/** El comando como lo pide cada herramienta instalada en este proyecto. */
const orden = (/** @type {string} */ comando) => ordenesDe(perfilesDelProyecto(), comando);

/**
 * Qué toca después de firmar, según lo que ya está escrito: con plan y tareas se construye, no se vuelve a planificar.
 * @param {string} cwd @param {Record<string, any>} estado @returns {string}
 */
export function siguienteTrasFirmar(cwd, estado) {
  const donde = nombresDe(perfilesDelProyecto());
  if (!localizarPlan(cwd, estado).ok) return `${orden("sdd.planificar")} en ${donde}`;
  if (!hayTareasDeLaSpec(cwd, estado)) return `${orden("sdd.tareas")} en ${donde} (el plan ya está escrito)`;
  return `vuelve al chat de ${donde} y di que ya firmaste; el plan y las tareas ya están, así que toca construir (${orden("sdd.implementar")})`;
}

/**
 * fragua aprobar spec [--tasks <archivo>] [--detalle] | fragua aprobar delegacion <carpeta>/<archivo>.md
 *
 * Exige un terminal interactivo real y que la persona teclee un código de un solo uso; deja la aprobación en
 * `.sdd/aprobaciones.jsonl` con quién, cuándo, qué y el hash del archivo. NO existe opción para saltarse el
 * terminal. La aprobación de una spec lleva además la huella de lo que se ejecutaría (ADR-66): con --tasks entran las
 * tareas de un archivo aparte. Límite: con el mismo usuario del SO no hay separación criptográfica total (ver
 * core/aprobaciones-identidad.js y la spec 2026-11-06-aprobaciones-con-identidad).
 */
export async function cmdAprobar(subArgs) {
  const objetivo = subArgs[0];
  if (objetivo === "modo") return aprobarModo(subArgs.slice(1));
  const resto = subArgs.slice(1);
  const archivoTareas = objetivo === "spec" ? sacarTareas(resto) : undefined;
  const detalle = objetivo === "spec" && resto.includes("--detalle");
  if (detalle) resto.splice(resto.indexOf("--detalle"), 1);
  const desconocida = resto.find((a) => a.startsWith("-"));
  if (desconocida) error(`Opción desconocida: ${desconocida}. «fragua aprobar spec» solo admite --tasks <archivo> y --detalle; ninguna opción evita el terminal real ni el código que tecleas tú.`);
  if (objetivo !== "spec" && objetivo !== "delegacion") {
    aviso("Uso: fragua aprobar spec [--tasks <archivo>] [--detalle] | fragua aprobar delegacion <carpeta>/<archivo>.md | fragua aprobar modo <riesgo> --motivo \"escribe aquí el motivo\"");
    aviso("  modo: registra que TÚ apruebas BAJAR el modo de riesgo del proyecto (subir no necesita aprobación).");
    aviso("  spec: aprueba la spec activa y, si ya están escritos, su plan y sus tareas.");
    aviso("        con --tasks apruebas además las tareas de ese archivo, para ejecutarlas con las pruebas en tu equipo.");
    aviso("        con --detalle se lee el texto exacto que se firma, en vez del resumen, y de dónde sale la estimación del gasto.");
    aviso("  delegacion: registra que TÚ aprobaste un archivo marcado «aprobado_por_delegacion».");
    process.exitCode = 1;
    return;
  }
  const idm = await import("../../core/aprobaciones-identidad.js");
  const real = {
    stdin: process.stdin, stdout: process.stdout,
    leerLinea: (p) => idm.leerLineaDeTerminal(process.stdin, process.stdout, p),
    escribir: (t) => process.stdout.write(t),
  };
  const aprobar = async (datos) => {
    try { return await idm.aprobarConIdentidad({ cwd: process.cwd(), ...datos, ...real }); } catch (e) {
      if (e instanceof idm.ErrorIdentidad) error(e.message);
      throw e;
    }
  };

  if (objetivo === "delegacion") {
    const rel = subArgs[1];
    if (!rel || !/^[\w.-]+\/[\w.-]+\.md$/.test(rel)) { aviso("Uso: fragua aprobar delegacion <carpeta>/<archivo>.md  (dentro de .sdd/especificaciones/)"); process.exitCode = 1; return; }
    const abs = join(process.cwd(), ".sdd", "especificaciones", rel);
    let sha = null;
    try { sha = idm.hashDeArchivo(process.cwd(), abs); } catch (e) { error(`No se lee ${rel}: ${e.message}`); }
    if (sha === null) { error(`No existe .sdd/especificaciones/${rel}`); }
    if (rel.endsWith("/spec.md")) exigirSinAclaraciones(abs, sha);
    const r = await aprobar({ tipo: "delegacion", id: rel, artefacto: `.sdd/especificaciones/${rel}`, sha256: sha });
    info(`Aprobación registrada en .sdd/aprobaciones.jsonl (${r.quien.email ?? r.quien.usuarioSO}, ${r.cuando}).`);
    return;
  }

  const estadoPath = join(process.cwd(), ".sdd", "estado.json");
  if (!existsSync(estadoPath)) {
    // `init` no crea estado.json: lo crea la primera orden de cada ruta. Sin él no hay nada que aprobar, y eso no es un éxito.
    aviso("Todavía no hay ninguna spec que aprobar: falta .sdd/estado.json.", `ejecuta ${primeraOrden(leerRuta(process.cwd()), perfilesDelProyecto())} en ${nombresDe(perfilesDelProyecto())}; esa orden lo crea.`);
    process.exitCode = 1;
    return;
  }
  // El lector común (E1-08): BOM aceptado; JSON roto, escalar, lista o null detienen sin tocar el archivo
  const { leerEstadoDeRuta } = await import("../../core/state-store.js");
  let estado;
  try { estado = leerEstadoDeRuta(estadoPath); } catch (e) {
    aviso(e instanceof Error ? e.message : String(e), `no lo borres: guarda una copia y revísalo con ${orden("sdd.estado")}.`); process.exitCode = 1; return;
  }
  const specActiva = idm.specActivaDeEstado(estado);
  if (!specActiva && !estado.spec_draft_path) {
    aviso("No hay spec activa ni borrador para aprobar.", `ejecuta primero ${primeraOrden(leerRuta(process.cwd()), perfilesDelProyecto())} en ${nombresDe(perfilesDelProyecto())} para generar la spec.`);
    process.exitCode = 1;
    return;
  }
  // Aprobada de verdad = booleano en estado.json Y registro firmado con el hash vigente de la spec.
  // Un `spec_aprobado: true` sin registro (a mano, de una versión anterior o con la spec cambiada) se vuelve a aprobar.
  if (estado.spec_aprobado) {
    const pendiente = idm.verificarAprobacionDeSpec(process.cwd(), estado);
    if (pendiente === null) {
      // Aprobada, pero con las pruebas en el equipo la huella puede haber quedado atrás: entonces se renueva
      let atrasada = null;
      try { atrasada = huellaAtrasada(process.cwd(), estado); } catch (e) { error(`No se aprobó nada: ${e.message}`); }
      // Terminadas antes de una firma que no preguntó por ellas: se firma de nuevo para que la persona las confirme
      const { situacionDeTareas } = await import("../../core/tareas-hechas.js");
      const porConfirmar = situacionDeTareas(process.cwd(), estado).porConfirmar;
      if (atrasada === null && archivoTareas === undefined && porConfirmar.length === 0) {
        info("La spec ya está aprobada ✓");
        decirPermisoPendiente();
        info(`   Siguiente paso: ${siguienteTrasFirmar(process.cwd(), estado)}`);
        return;
      }
      aviso(atrasada === null ? (archivoTareas === undefined ? `Se aprueba de nuevo para que confirmes las tareas ya terminadas: ${porConfirmar.join(", ")}.` : `Se aprueba de nuevo para incluir las tareas de ${archivoTareas}.`) : `La spec está aprobada, pero tu aprobación ya no cubre lo que se ejecutaría. ${atrasada}`, "nada: se aprueba de nuevo ahora.");
    } else {
      aviso(`estado.json dice que la spec está aprobada, pero no consta de forma verificable: ${pendiente.split(" Ejecuta:")[0]}`, "nada: se aprueba de nuevo ahora para dejar el registro.");
    }
  }
  // Qué se aprueba: el archivo de la spec (borrador indicado, o spec.md de la spec activa) y su hash
  const rutaSpec = idm.specDeEstado(process.cwd(), estado).ruta;
  let sha = null;
  try { sha = idm.hashDeArchivo(process.cwd(), rutaSpec); } catch (e) { error(`No se lee la spec: ${e.message}`); }
  if (sha === null) error(`No se encuentra el archivo de la spec a aprobar (${relative(process.cwd(), rutaSpec)}): no se aprueba algo que no se puede leer ni fijar con un hash.`);

  // La firma cubre lo que hay ahora: sin el plan y las tareas, la ruta guiada dejaría de ser de una sola firma. No impide firmar
  if (leerRuta(process.cwd()) === "guiado" && archivoTareas === undefined && !(localizarPlan(process.cwd(), estado).ok && hayTareasDeLaSpec(process.cwd(), estado))) {
    aviso("Todavía faltan el plan o las tareas: si firmas ahora, tendrás que firmar otra vez cuando estén.", `para firmar una sola vez, pide antes ${primeraOrden("guiado", perfilesDelProyecto())} en ${nombresDe(perfilesDelProyecto())} y que los prepare.`);
  }

  exigirSinAclaraciones(rutaSpec, sha);
  await exigirCriteriosLegibles(rutaSpec);
  await exigirTrazabilidad(rutaSpec);

  // La persona lee dónde correrán las pruebas antes de confirmar: aprobar la spec es aprobar esa elección (ADR-65)
  // En la ruta guiada lo dice el resumen, con lo demás (spec 2026-12-29-hablar-claro-y-casillas, RF-001)
  const enClaro = leerRuta(process.cwd()) === "guiado" && !detalle;
  const spec = readFileSync(rutaSpec, "utf8");
  try { const donde = describirEleccion(pruebasEnDeTexto(spec)); if (!enClaro) info(donde); } catch (e) { error(`No se aprobó nada: ${e.message}`); }
  // N10: y cuánto puede gastar lo que firma. Se carga aquí: arrastra el motor, y las demás órdenes no lo necesitan
  const { textoAntesDeGastar } = await import("../../core/gasto/estimacion.js");
  // Sin terminal no se llega al resumen: la estimación se dice aquí. Con terminal, una sola vez, dentro del resumen
  const enElResumen = enClaro && process.stdin.isTTY === true && process.stdout.isTTY === true;
  const estimacion = textoAntesDeGastar(process.cwd(), { tareas: tareasDeArchivo(archivoTareas), detalle, orden: "fragua aprobar spec --detalle", conTope: !enElResumen });
  if (!enElResumen) for (const linea of estimacion) info(linea);
  const { resumenParaFirmar } = await import("../../core/firma-clara.js");
  await aprobar({
    ...(enClaro ? { enClaro: (lectura) => ({ resumen: resumenParaFirmar({ cwd: process.cwd(), spec, lectura, estimacion }), exacto: textoDeLaSpec(spec) }) } : {}),
    tipo: "spec", id: String(specActiva ?? estado.spec_draft_path), artefacto: relative(process.cwd(), rutaSpec).split("\\").join("/"), sha256: sha,
    ...(archivoTareas === undefined ? {} : { archivoTareas }),
  });
  const nuevo = { ...estado, spec_aprobado: true, ultima_actualizacion: new Date().toISOString() };
  // Por escritura segura: no se aprueba "a través" de un enlace hacia fuera del proyecto
  if (!escribirSeguro(estadoPath, JSON.stringify(nuevo, null, 2))) {
    error("No se aprobó nada: .sdd/estado.json o su carpeta es un enlace.");
  }
  info("✅ Spec aprobada y registrada en .sdd/aprobaciones.jsonl.");
  decirPermisoPendiente();
  info(`   Siguiente paso: ${siguienteTrasFirmar(process.cwd(), nuevo)}`);
}

/** La especificación entera para el terminal: sin caracteres de control ni invisibles, que podrían esconder parte. @param {string} spec */
const textoDeLaSpec = (spec) => spec.replace(/\r\n?/g, "\n").replace(/[^\P{Cc}\n\t]|\p{Cf}/gu, "�");

/**
 * D2-06: con bocetos dibujados, no se firma un diseño cuyos criterios, flujos o notas no casan. Sin bocetos (la firma
 * intermedia de la especificación) no hay nada que comprobar todavía.
 * @param {string} rutaSpec
 */
async function exigirTrazabilidad(rutaSpec) {
  const base = join(process.cwd(), ".sdd", "diseno");
  const leer = (/** @type {string} */ r) => { try { return readFileSync(r, "utf8"); } catch { return null; } };
  let nombres = [];
  try { nombres = readdirSync(join(base, "pantallas")).filter((n) => /\.html?$/i.test(n)); } catch { return; }
  if (nombres.length === 0) return;
  const { comprobarTrazabilidad } = await import("../../core/diseno/trazabilidad.js");
  const { hallazgos } = comprobarTrazabilidad({
    flujos: leer(join(base, "flujos.md")), notas: leer(join(base, "pantallas.md")),
    specs: { [relative(process.cwd(), rutaSpec).split("\\").join("/")]: leer(rutaSpec) ?? "" },
    pantallas: Object.fromEntries(nombres.map((n) => [n, leer(join(base, "pantallas", n)) ?? ""])),
  });
  const errores = hallazgos.filter((h) => h.gravedad === "error");
  if (errores.length > 0) error(`No se aprobó nada: el diseño no casa con la especificación.\n${errores.slice(0, 10).map((h) => `  ${h.codigo} ${h.archivo ?? ""}: ${h.detalle}`).join("\n")}`);
}

/** No se firma una especificación cuyos criterios no llegarían a nadie. @param {string} rutaSpec */
async function exigirCriteriosLegibles(rutaSpec) {
  const { criteriosMalFormados, textoCriteriosMalFormados } = await import("../../core/evidencia/criterios.js");
  const malos = criteriosMalFormados(readFileSync(rutaSpec, "utf8"));
  if (malos.length > 0) error(`No se aprobó nada: la especificación tiene ${textoCriteriosMalFormados(malos)}`);
}

/** Las tareas de `--tasks` para la estimación; si no se leen, el motivo lo dice la propia firma. @param {string|undefined} archivo @returns {any[]|undefined} */
function tareasDeArchivo(archivo) {
  if (archivo === undefined) return undefined;
  try { const t = JSON.parse(readFileSync(archivo, "utf8")); return Array.isArray(t) ? t : []; } catch { return []; }
}

/** Con aclaraciones pendientes no se aprueba (spec 2026-12-05-aclaraciones-pendientes-no-se-aprueban). */
function exigirSinAclaraciones(ruta, sha) {
  const motivo = motivoDeAclaracionesPendientes(process.cwd(), ruta, sha);
  if (motivo !== null) error(`No se aprobó nada: ${motivo}`);
}

/**
 * Saca de los argumentos `--tasks <archivo>` o `--tasks=<archivo>`.
 * @param {string[]} args  se modifica
 * @returns {string|undefined}
 */
function sacarTareas(args) {
  const i = args.findIndex((a) => a === "--tasks" || a.startsWith("--tasks="));
  if (i === -1) return undefined;
  const junto = args[i].includes("=");
  const valor = junto ? args[i].slice(args[i].indexOf("=") + 1) : args[i + 1];
  if (!valor || (!junto && valor.startsWith("-"))) error("--tasks necesita el archivo de tareas: fragua aprobar spec --tasks <archivo>");
  args.splice(i, junto ? 1 : 2);
  return valor;
}

/**
 * fragua aprobar modo <riesgo> --motivo "..." — bajada de modo de riesgo (spec 2026-11-27-modos-de-riesgo-y-persona, HU-005).
 * Mismo mecanismo que `aprobar spec`: terminal real y código tecleado; sin TTY o sin motivo no registra nada.
 * @param {string[]} args
 */
async function aprobarModo(args) {
  const idm = await import("../../core/aprobaciones-identidad.js");
  const { aprobarBajadaDeModo } = await import("../../core/modos/aprobacion.js");
  const nuevo = args.find((a, i) => !a.startsWith("-") && args[i - 1] !== "--motivo");
  const desconocida = args.find((a) => a.startsWith("-") && a !== "--motivo" && !a.startsWith("--motivo="));
  if (desconocida) error(`Opción desconocida: ${desconocida}. «fragua aprobar modo» solo admite --motivo.`);
  if (!nuevo) error("Uso: fragua aprobar modo <prototipo|personal|mvp|producto|plataforma> --motivo \"escribe aquí el motivo\"");
  try {
    const r = await aprobarBajadaDeModo({
      cwd: process.cwd(), nuevo, motivo: idm.motivoDeArgs(args),
      stdin: process.stdin, stdout: process.stdout,
      leerLinea: (p) => idm.leerLineaDeTerminal(process.stdin, process.stdout, p),
      escribir: (t) => process.stdout.write(t),
    });
    info(`Bajada de modo aprobada (${r.id}) y registrada en .sdd/aprobaciones.jsonl (${r.quien.email ?? r.quien.usuarioSO}, ${r.cuando}).`);
    info("   Cambia ahora modo.riesgo en .sdd/sdd.config.yaml; cada informe posterior dirá «modo rebajado».");
  } catch (e) {
    if (e instanceof idm.ErrorIdentidad) error(e.message);
    throw e;
  }
}
