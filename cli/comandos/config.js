// @ts-check
import { modelosInvalidos } from "../../core/instalacion/modelos-config.js";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { c, info, aviso, titulo, error, escribirSeguro } from "./comun.js";
import { POR_DEFECTO } from "../../core/ciclo/config.js";
import { prepararYaml } from "../../core/config-proyecto.js";

// ─── Config CLI (B3) ───────────────────────────────────────────────────────────

/**
 * Lee sdd.config.yaml como texto plano (sin parser YAML — cero deps).
 * @returns {string} contenido del archivo
 */
function leerConfigYaml() {
  const configPath = join(process.cwd(), ".sdd", "sdd.config.yaml");
  if (!existsSync(configPath)) {
    error("No se encontró .sdd/sdd.config.yaml — ejecuta 'fragua init' primero.");
  }
  return readFileSync(configPath, "utf8");
}

/** Una línea de primer nivel (otra sección u otra clave) cierra la sección en curso. */
const esDePrimerNivel = (/** @type {string} */ l) => l.length > 0 && !/^[ \t#]/.test(l);
const escapar = (/** @type {string} */ s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * Lo que sigue a «clave:» separado en su valor (sin comillas) y el comentario de la línea (con los espacios que lo preceden).
 * Entre comillas vale lo de dentro; sin comillas, una almohadilla precedida de espacio abre comentario (`a#b` no).
 * @param {string} resto
 * @returns {{ valor: string|null, comentario: string }}
 */
function partirValor(resto) {
  const comillas = /^[ \t]*(["'])(.*?)\1([ \t]+#.*)?[ \t]*$/.exec(resto);
  if (comillas) return { valor: comillas[2], comentario: comillas[3] ?? "" };
  const comentario = /[ \t]+#.*$/.exec(resto)?.[0] ?? "";
  const valor = resto.slice(0, resto.length - comentario.length).trim().replace(/^["']|["']$/g, "");
  return { valor: valor === "" ? null : valor, comentario };
}

/**
 * Las líneas de una sección de primer nivel: dónde está su cabecera, la última línea sangrada y la sangría de sus claves.
 * @param {string[]} lineas  @param {string} seccion
 */
function bloqueDe(lineas, seccion) {
  const cabecera = new RegExp(`^${escapar(seccion)}:(?=[ \\t]|$)(.*)$`);
  const inicio = lineas.findIndex((l) => cabecera.test(l));
  if (inicio === -1) return null;
  let sangria = "", ultima = -1, fin = inicio + 1;
  for (; fin < lineas.length && !esDePrimerNivel(lineas[fin]); fin++) {
    const m = /^([ \t]+)(\S)/.exec(lineas[fin]);
    if (!m) continue;
    ultima = fin;
    if (sangria === "" && m[2] !== "#") sangria = m[1];
  }
  return { inicio, fin, ultima, sangria, enLinea: partirValor(/** @type {RegExpExecArray} */ (cabecera.exec(lineas[inicio]))[1]).valor };
}

/**
 * La línea de una clave de uno o dos niveles («perfil», «sesion.modo»). Solo las claves directas de la sección.
 * @param {string[]} lineas  @param {string} clave
 * @returns {{ i: number, cabeza: string, resto: string }|{ seccion: true }|null}
 */
function localizar(lineas, clave) {
  const partes = clave.split(".");
  if (partes.length > 2) return null;
  const [seccion, sub] = partes;
  const bloque = bloqueDe(lineas, seccion);
  if (!bloque) return null;
  if (sub === undefined) {
    if (bloque.enLinea === null && bloque.sangria !== "") return { seccion: true };
    const m = /^([^:]+:)(.*)$/.exec(lineas[bloque.inicio]);
    return m ? { i: bloque.inicio, cabeza: m[1], resto: m[2] } : null;
  }
  const directa = new RegExp(`^(${bloque.sangria}${escapar(sub)}:)(?=[ \\t]|$)(.*)$`);
  for (let i = bloque.inicio + 1; bloque.sangria !== "" && i < bloque.fin; i++) {
    const m = directa.exec(lineas[i]);
    if (m) return { i, cabeza: m[1], resto: m[2] };
  }
  return null;
}

/**
 * El valor de una clave, sin comillas ni comentario.
 * @param {string} yaml
 * @param {string} clave  e.g. "sesion.modo" o "perfil"
 * @returns {string|null}
 */
export function yamlGet(yaml, clave) {
  const donde = localizar(yaml.split(/\r?\n/), clave);
  return donde === null || "seccion" in donde ? null : partirValor(donde.resto).valor;
}

/**
 * Cambia el valor de una clave que ya tiene su línea. Conserva la sangría, el comentario y los finales de línea.
 * @param {string} yaml
 * @param {string} clave
 * @param {string} valor
 * @returns {string|null} yaml modificado, o null si la clave no tiene línea (o es una sección)
 */
export function yamlSet(yaml, clave, valor) {
  const eol = yaml.includes("\r\n") ? "\r\n" : "\n";
  const lineas = yaml.split(/\r?\n/);
  const donde = localizar(lineas, clave);
  if (donde === null || "seccion" in donde) return null;
  const separacion = /^[ \t]*/.exec(donde.resto)?.[0] || " ";
  lineas[donde.i] = `${donde.cabeza}${separacion}${valor}${partirValor(donde.resto).comentario}`;
  return lineas.join(eol);
}

/** Las claves que `config set` puede crear si faltan, por sección: las que algo lee. Lo que no está aquí no se crea. */
const CLAVES_CREABLES = /** @type {Record<string, readonly string[]>} */ ({
  llm: ["provider", "model", "base_url", "api_version", "cache", "timeout_s"],
  motor: Object.keys(POR_DEFECTO.motor),
  sandbox: [...Object.keys(POR_DEFECTO.sandbox), "requerido"],
  presupuesto: Object.keys(POR_DEFECTO.presupuesto),
  modelos: ["alto", "medio", "economico", "opus", "sonnet", "haiku"],
  sesion: ["modo"],
  abrir: ["orden", "direccion", "carpeta"],
  instalacion: ["perfil", "integracion", "integraciones", "carpeta_skills", "con_hooks", "con_mcp", "tipo"],
});

/**
 * Añade `sub: valor` dentro de su sección (al final de ella), o la sección entera al final del archivo si no estaba.
 * @param {string} yaml  @param {string} seccion  @param {string} sub  @param {string} valor
 * @returns {string}
 * @throws {Error} si el resultado no se podría leer
 */
function yamlCrear(yaml, seccion, sub, valor) {
  const marca = yaml.startsWith("\uFEFF") ? "\uFEFF" : "";
  const texto = yaml.slice(marca.length);
  const eol = texto.includes("\r\n") ? "\r\n" : "\n";
  const lineas = texto.split(/\r?\n/);
  const bloque = bloqueDe(lineas, seccion);
  let nuevo;
  if (bloque === null) {
    const antes = texto.replace(/(\r?\n)+$/, "");
    nuevo = `${antes}${antes ? eol + eol : ""}${seccion}:${eol}  ${sub}: ${valor}${eol}`;
  } else {
    if (bloque.enLinea !== null) throw new Error(`la sección «${seccion}:» está escrita en una sola línea; escríbela como bloque (una clave por línea).`);
    lineas.splice(bloque.ultima === -1 ? bloque.inicio + 1 : bloque.ultima + 1, 0, `${bloque.sangria || "  "}${sub}: ${valor}`);
    nuevo = lineas.join(eol);
  }
  prepararYaml(nuevo);
  return marca + nuevo;
}

/**
 * Extrae y muestra una sección del YAML de forma legible.
 * Una sección va desde "nombre:" hasta la siguiente línea no indentada.
 */
function mostrarSeccion(yaml, seccion) {
  const lineas = yaml.split(/\r?\n/);
  const inicio = lineas.findIndex((l) => l.match(new RegExp(`^${seccion}:\\s*`)));
  if (inicio === -1) {
    console.log(`(sección "${seccion}" no encontrada en sdd.config.yaml)`);
    return;
  }
  const bloque = [lineas[inicio]];
  for (let i = inicio + 1; i < lineas.length; i++) {
    const l = lineas[i];
    // Una nueva sección de nivel raíz empieza con un carácter no-espacio y no-#
    if (l.length > 0 && !l.startsWith(" ") && !l.startsWith("\t") && !l.startsWith("#")) break;
    bloque.push(l);
  }
  console.log(bloque.join("\n").trimEnd());
}

/**
 * Lo que la ejecución no podría leer. Usa los mismos lectores que ella: esta orden no da por bueno un archivo que
 * después detiene `run`. Los valores de la sección de integraciones no se miran aquí: `run` no los lee y esta orden
 * no carga ese paquete (los revisa `fragua doctor` cuando hay integraciones activas).
 * @param {string} cwd
 * @returns {Promise<string[]>}
 */
async function problemasDeLectura(cwd) {
  const { leerConfigCiclo, leerRutasProtegidas } = await import("../../core/ciclo/config.js");
  const { ROLES_DE_PERFIL, resolverPerfil } = await import("../../core/ciclo/perfiles.js");
  const { leerTimeoutLlmMs } = await import("../../core/llm-providers/index.js");
  const { leerPuertas } = await import("../../core/puertas/config.js");
  const { MOTOR_CLASICO_RETIRADO } = await import("../../core/orchestrator.js");
  const lectores = [
    () => { if (leerConfigCiclo(cwd).motor.modo !== "ciclo") problemas.add(MOTOR_CLASICO_RETIRADO); },
    () => leerRutasProtegidas(cwd),
    () => ROLES_DE_PERFIL.forEach((rol) => resolverPerfil(rol, { cwd, usuario: {} })),
    () => leerTimeoutLlmMs(cwd),
    () => { const p = leerPuertas(cwd); if (p.ok === false) p.errores.forEach((x) => problemas.add(x)); },
  ];
  /** @type {Set<string>} */
  const problemas = new Set();
  for (const leer of lectores) {
    try { leer(); } catch (e) { problemas.add(e instanceof Error ? e.message : String(e)); }
  }
  return [...problemas];
}

/** `config validate`: secciones obligatorias y modelos y, además, lo mismo que lee la ejecución. Avisa; no sale con error. @param {string} cwd */
async function validar(cwd) {
  const { leerTextoDeConfig, normalizarYaml } = await import("../../core/config-proyecto.js");
  titulo("Validando sdd.config.yaml...");
  const cerrar = (/** @type {boolean} */ ok) => {
    console.log("");
    if (ok) info("sdd.config.yaml válido ✓");
    else { aviso("Hay errores en sdd.config.yaml — revisa arriba", "corrige cada punto de arriba y repite fragua config validate."); process.exitCode = 1; }
  };
  let yaml;
  try {
    const texto = leerTextoDeConfig(cwd);
    if (texto === "" && !existsSync(join(cwd, ".sdd", "sdd.config.yaml"))) error("No se encontró .sdd/sdd.config.yaml — ejecuta 'fragua init' primero.");
    yaml = normalizarYaml(texto);
  } catch (e) {
    aviso(e instanceof Error ? e.message : String(e), "corrige el archivo y repite fragua config validate.");
    return cerrar(false);
  }
  let ok = true;
  const obligatorias = ["agentes:", "comportamiento:", "rutas:", "memoria:"];
  for (const clave of obligatorias) {
    if (yaml.includes(clave)) {
      info(`${clave} presente ✓`);
    } else {
      aviso(`Falta clave obligatoria: ${clave}`, "añade esa sección en .sdd/sdd.config.yaml (ejemplo en .sdd/docs/configuration.md)."); ok = false;
    }
  }
  const proveedor = yamlGet(yaml, "llm.provider");
  if (proveedor !== null) {
    const { esProveedorValido, PROVEEDORES_PRINCIPALES } = await import("../../core/llm-providers/index.js");
    if (!esProveedorValido(proveedor)) {
      aviso(`llm.provider: "${proveedor}" no es un proveedor de modelos (válidos: ${PROVEEDORES_PRINCIPALES.join(", ")}, sus alias o una URL http(s) de Ollama)`, "corrígelo con fragua config set llm.provider <nombre>."); ok = false;
    }
  }
  const umbral = yaml.match(/umbral_bytes:\s*(\d+)/);
  if (umbral && parseInt(umbral[1], 10) <= 0) {
    aviso("memoria.umbral_bytes debe ser > 0", "pon un número mayor que 0."); ok = false;
  }
  const invalidos = modelosInvalidos(yaml);
  if (invalidos.length) {
    aviso(`modelo desconocido: ${invalidos.map((v) => `"${v}"`).join(", ")} (válidos: alto | medio | economico, sus alias opus | sonnet | haiku, o un modelo de la tabla de precios de un proveedor)`, "corrige el valor en .sdd/sdd.config.yaml."); ok = false;
  }
  for (const problema of await problemasDeLectura(cwd)) {
    aviso(problema, "corrige lo que dice en .sdd/sdd.config.yaml."); ok = false;
  }
  cerrar(ok);
}

export async function cmdConfig(args) {
  const sub = args[0] ?? "show";
  const configPath = join(process.cwd(), ".sdd", "sdd.config.yaml");

  if (sub === "show") {
    const yaml = leerConfigYaml();
    const seccion = args[1];
    if (seccion) {
      titulo(`Sección: ${seccion}`);
      mostrarSeccion(yaml, seccion);
    } else {
      titulo("sdd.config.yaml completo:");
      console.log(yaml);
    }
    return;
  }

  if (sub === "get") {
    const clave = args[1];
    if (!clave) { error("Uso: fragua config get <clave>  (ej: ruta)"); }
    const yaml = leerConfigYaml();
    const valor = yamlGet(yaml, clave);
    const donde = localizar(yaml.split(/\r?\n/), clave);
    if (donde !== null && "seccion" in donde) {
      aviso(`"${clave}" es una sección, no una clave`, `mírala entera con fragua config show ${clave}.`);
    } else if (valor === null) {
      aviso(`Clave "${clave}" no encontrada en sdd.config.yaml`, "mira las claves que hay con fragua config show.");
      process.exitCode = 1;
    } else {
      console.log(`${clave}: ${c.verde(valor)}`);
    }
    return;
  }

  if (sub === "set") {
    const clave = args[1];
    const valor = args[2];
    if (!clave || valor === undefined) {
      error("Uso: fragua config set <clave> <valor>  (ej: llm.provider ollama)");
    }
    if (clave === "suscripcion.llamadas_dia" || clave === "suscripcion.tokens_dia") return subirTopeDeSuscripcion(clave, valor);
    if (/[\r\n]/.test(valor)) error("El valor no puede llevar saltos de línea.");
    if (/(^|\.)api_key$/i.test(clave)) {
      aviso(`"${clave}" es una credencial: no se escribe en .sdd/sdd.config.yaml, que suele compartirse con el proyecto.`,
        "defínela en una variable de entorno (ANTHROPIC_API_KEY, OPENAI_API_KEY o GEMINI_API_KEY).");
      process.exit(1);
    }
    const yaml = leerConfigYaml();
    const donde = localizar(yaml.replace(/^\uFEFF/, "").split(/\r?\n/), clave);
    const [seccion, nombre] = clave.split(".");
    if ((donde !== null && "seccion" in donde) || (nombre === undefined && seccion in CLAVES_CREABLES)) {
      aviso(`"${clave}" es una sección, no una clave: no se cambió nada`,
        seccion === "llm" ? "cambia una clave suya, por ejemplo fragua config set llm.provider ollama." : `cambia una clave suya (las que hay: fragua config show ${seccion}).`);
      process.exit(1);
    }
    if (clave === "llm.provider") {
      const { esProveedorValido, PROVEEDORES_PRINCIPALES, PROVEEDORES_VALIDOS } = await import("../../core/llm-providers/index.js");
      if (!esProveedorValido(valor)) {
        aviso(`"${valor}" no es un proveedor de modelos: no se cambió nada. Válidos: ${PROVEEDORES_PRINCIPALES.join(", ")} (alias: ${PROVEEDORES_VALIDOS.filter((v) => !PROVEEDORES_PRINCIPALES.includes(v)).join(", ")}) o una URL http(s) de Ollama`,
          "elige uno, por ejemplo fragua config set llm.provider ollama.");
        process.exit(1);
      }
    }
    let yamlNuevo;
    if (donde === null) {
      if (clave.split(".").length !== 2 || !CLAVES_CREABLES[seccion]?.includes(nombre)) {
        aviso(`Clave "${clave}" no encontrada en sdd.config.yaml y Fragua no la conoce: no se crea`, "mira las claves que hay con fragua config show.");
        process.exit(1);
      }
      try { yamlNuevo = yamlCrear(yaml, seccion, nombre, valor); } catch (e) {
        error(`No se cambió nada: ${e instanceof Error ? e.message : e}`);
      }
      console.log(`${c.amarillo("+")}  ${clave}: ${c.verde(valor)}`);
    } else {
      const actual = yamlGet(yaml.replace(/^\uFEFF/, ""), clave);
      if (actual === valor) {
        info(`"${clave}" ya tiene el valor "${valor}" — sin cambios.`);
        await pedirPermisoDeGasto(clave, valor);
        return;
      }
      const marca = yaml.startsWith("\uFEFF") ? "\uFEFF" : "";
      const cambiado = yamlSet(yaml.slice(marca.length), clave, valor);
      if (cambiado === null) error(`No se pudo actualizar "${clave}".`);
      yamlNuevo = marca + cambiado;
      console.log(`${c.amarillo("~")}  ${clave}: ${c.rojo(actual ?? "(vacío)")} → ${c.verde(valor)}`);
    }
    const antes = new Set(await problemasDeLectura(process.cwd()));
    // Por escritura segura: si `.sdd` o el archivo son un enlace (o un enlace duro a otro lugar), no se escribe a través de él
    if (!escribirSeguro(configPath, /** @type {string} */ (yamlNuevo))) {
      error("No se cambió nada: el archivo de configuración o su carpeta es un enlace.");
    }
    // La misma lectura que hace la ejecución: un valor que detendría `run` no se queda en el archivo. Lo que ya estaba mal no cuenta
    const nuevos = (await problemasDeLectura(process.cwd())).filter((p) => !antes.has(p));
    if (nuevos.length > 0) {
      if (!escribirSeguro(configPath, yaml)) error("El valor no es válido y no se pudo restaurar .sdd/sdd.config.yaml: revísalo con fragua config validate.");
      aviso(`"${valor}" no vale para "${clave}": no se cambió nada. ${nuevos.join(" ")}`, "mira los valores que admite en .sdd/docs/configuration.md.");
      process.exit(1);
    }
    info(`Actualizado en .sdd/sdd.config.yaml`);
    await pedirPermisoDeGasto(clave, valor);
    return;
  }

  if (sub === "validate") return validar(process.cwd());

  // subcomando desconocido: se muestra el uso y sale con 1 (con --help o help, con 0)
  if (!["help", "--help", "-h", "ayuda"].includes(sub)) { console.error(`✗ Subcomando desconocido: "${sub}"`); process.exitCode = 1; }
  console.log(`
Uso: fragua config <subcomando>

  show [sección]         Muestra la config completa o solo una sección
                         Ej: fragua config show agentes
  get <clave>            Obtiene el valor de una clave
                         Ej: fragua config get ruta
  set <clave> <valor>    Cambia el valor de una clave; una clave que Fragua conoce y falta se crea en su sección
                         Ej: fragua config set llm.provider ollama
                         Ej: fragua config set ruta tecnico
                         Ej: fragua config set memoria.umbral_bytes 40000
  validate               Valida la estructura del archivo
`);
}

/**
 * E1-12 (ADR-81): el tope diario de la suscripción no vive en el proyecto ni en una variable (que solo puede bajarlo): lo fija
 * la persona en su terminal tecleando un código. Sin terminal sale con 1 y lo dice.
 * @param {string} clave @param {string} valor
 */
async function subirTopeDeSuscripcion(clave, valor) {
  if (!/^\d+$/.test(valor)) error(`${clave} tiene que ser un entero ≥ 0.`);
  const { subirTopesConPersona } = await import("../../core/llm-providers/permiso-suscripcion.js");
  const { leerLineaDeTerminal } = await import("../../core/aprobaciones-identidad.js");
  const topes = clave === "suscripcion.llamadas_dia" ? { llamadas: Number(valor) } : { tokens: Number(valor) };
  const hecho = await subirTopesConPersona({
    cwd: process.cwd(), topes, stdin: process.stdin, stdout: process.stdout,
    escribir: (t) => process.stdout.write(t), leerLinea: (p) => leerLineaDeTerminal(process.stdin, process.stdout, p),
  });
  if (hecho) { info("Tope guardado en este equipo, fuera del proyecto."); return; }
  aviso("No se cambió el tope: hace falta una terminal real y teclear el código.", `ejecuta tú, en tu propia terminal: fragua config set ${clave} ${valor}`);
  process.exitCode = 1;
}

/** Elegir la suscripción no basta para gastarla: la persona confirma en su terminal (ADR-80). */
async function pedirPermisoDeGasto(clave, valor) {
  const proveedor = String(valor).toLowerCase();
  if (clave !== "llm.provider" || !proveedor.startsWith("suscripcion-")) return;
  const { concederConPersona, suscripcionPermitida } = await import("../../core/llm-providers/permiso-suscripcion.js");
  if (suscripcionPermitida(process.cwd(), proveedor)) return;
  const { leerLineaDeTerminal } = await import("../../core/aprobaciones-identidad.js");
  const concedido = await concederConPersona({
    cwd: process.cwd(), proveedor, stdin: process.stdin, stdout: process.stdout,
    escribir: (t) => process.stdout.write(t), leerLinea: (p) => leerLineaDeTerminal(process.stdin, process.stdout, p),
  });
  if (concedido) { info("Permiso concedido en este equipo."); return; }
  aviso("Proveedor guardado, pero SIN permiso de gasto: no se llamará a ningún modelo.",
    `ejecuta tú, en tu propia terminal: fragua config set llm.provider ${proveedor}`);
  process.exitCode = 1;
}
