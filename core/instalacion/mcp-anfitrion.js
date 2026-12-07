// @ts-check
/**
 * mcp-anfitrion.js — Escribe la entrada del servidor MCP `fragua` en la configuración de cada herramienta
 * (spec 2026-12-03-antigravity-y-mcp, requisito 001).
 *
 * Funciones PURAS: reciben el texto previo del archivo (o null si no existe) y devuelven el texto nuevo; no leen ni escriben
 * archivos (la escritura segura es del instalador). Dirigido por `perfil.mcp` de `core/enrutador/perfiles.js`: ningún dato de
 * una herramienta vive aquí salvo la forma del servidor de Fragua.
 *
 * Reglas de seguridad:
 *  - El secreto del servidor HTTP (`FRAGUA_MCP_TOKEN`) nunca se escribe: solo su referencia (`bearer_token_env_var` en Codex,
 *    expansión de variable en `headers` donde la herramienta la admite). Sin referencia confirmada solo se ofrece stdio.
 *  - No se activa nada que salte la aprobación (`trust`, `autoApprove`, `default_tools_approval_mode = "approve"`); si el
 *    archivo de la persona ya lo trae, se conserva y se avisa.
 *  - La fusión no pierde nada de lo que la persona tenía y es idempotente; lo que no se puede interpretar se devuelve con
 *    `error` y sin tocar.
 *  - El TOML se edita por líneas (sin serializador): solo cambian las líneas de `[mcp_servers.fragua]`.
 */

import { perfilDe } from '../enrutador/perfiles.js';

export const NOMBRE_SERVIDOR = 'fragua';
/** Variable de entorno de la que `fragua mcp --transporte http` toma el secreto (mínimo 16 caracteres; 32 si está expuesto). */
export const VARIABLE_TOKEN = 'FRAGUA_MCP_TOKEN';
export const PUERTO_POR_DEFECTO = 3003;
export const RUTA_HTTP = '/mcp';
/** Perfiles del servidor `fragua mcp --perfil`. */
export const PERFILES_SERVIDOR = Object.freeze(['completo', 'verificacion', 'guardian']);

/** Claves de una entrada que definen el transporte: al cambiar de transporte se retiran todas las del anterior. */
const CLAVES_TRANSPORTE = Object.freeze(['type', 'command', 'args', 'url', 'httpUrl', 'serverUrl']);

/**
 * Lo que hay en `obj` siguiendo una raíz con puntos (`mcp.servers`); undefined si no está.
 * @param {any} obj @param {string} raiz @returns {any}
 */
export const valorEnRaiz = (obj, raiz) => raiz.split('.').reduce((o, k) => (o !== null && typeof o === 'object' && Object.hasOwn(o, k) ? o[k] : undefined), obj);

/** `{ a: { b: valor } }` a partir de la raíz `a.b`, conservando lo que `obj` ya tuviera en el camino. @returns {any} */
function conRaiz(/** @type {any} */ obj, /** @type {string[]} */ partes, /** @type {any} */ valor) {
  const [k, ...resto] = partes;
  return { ...obj, [k]: resto.length ? conRaiz(esObjeto(obj?.[k]) ? obj[k] : {}, resto, valor) : valor };
}

/**
 * @typedef {Object} ResultadoFusion
 * @property {string} texto      Texto resultante (el original, intacto, si `cambiado` es false o hay `error`).
 * @property {boolean} cambiado
 * @property {string} [error]    Por qué no se pudo fusionar; el archivo no se debe tocar.
 * @property {string[]} avisos
 *
 * @typedef {Object} PlanMcp
 * @property {string} clave
 * @property {boolean} confirmado         true: hay dialecto confirmado y `fusionar` escribe; false: solo se ofrece el fragmento.
 * @property {string|null} ruta           Archivo del proyecto (relativo); null si no hay dialecto confirmado.
 * @property {'json'|'toml'|null} formato
 * @property {'stdio'|'http'} transporte  El que realmente se ofrece.
 * @property {'stdio'|'http'} transporteSolicitado
 * @property {string} fragmento           Texto exacto de la entrada (para mostrar o pegar a mano; «sin confirmar» si no hay dialecto).
 * @property {(previo: string|null) => ResultadoFusion} fusionar
 * @property {string|null} aprobacion     Aprobación humana que exige la herramienta (texto para el instalador y `doctor`).
 * @property {string|null} variableEntorno  Variable que la persona debe definir (solo con HTTP).
 * @property {string[]} avisos
 * @property {string} [error]             Opciones no válidas: no hay nada que escribir.
 *
 * @typedef {Object} OpcionesMcp
 * @property {'stdio'|'http'} [transporte]
 * @property {string} [url]        HTTP: URL completa del servidor (por defecto `http://127.0.0.1:<puerto>/mcp`).
 * @property {number} [puerto]     HTTP: puerto local (por defecto 3003).
 * @property {string} [cwd]        stdio: carpeta del proyecto que verá el servidor (`--cwd`).
 * @property {string} [perfil]     Perfil del servidor (por defecto `verificacion`).
 * @property {{ command: string, args?: string[] }} [lanzador]  Cómo se lanza `fragua` (por defecto el comando `fragua`).
 */

/** @param {any} x */
const esObjeto = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);

/** JSON canónico (claves ordenadas) para comparar sin depender del orden. @param {any} x @returns {string} */
function canon(x) {
  if (Array.isArray(x)) return '[' + x.map(canon).join(',') + ']';
  if (esObjeto(x)) return '{' + Object.keys(x).sort().map((k) => JSON.stringify(k) + ':' + canon(x[k])).join(',') + '}';
  return JSON.stringify(x);
}

/** @param {string} error @param {string|null} previo @returns {ResultadoFusion} */
const falla = (error, previo) => ({ texto: previo ?? '', cambiado: false, error, avisos: [] });

/**
 * Valida una URL de servidor: http(s), sin usuario ni contraseña y sin parámetros que parezcan secretos.
 * @param {string} u @returns {string|null} el motivo del rechazo, o null si es válida
 */
function motivoUrlInvalida(u) {
  let url;
  try { url = new URL(u); } catch { return `la URL «${u}» no es válida`; }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return 'la URL debe ser http o https';
  if (url.username || url.password) return 'la URL no puede llevar usuario ni contraseña (el secreto va por la variable ' + VARIABLE_TOKEN + ')';
  for (const k of url.searchParams.keys()) {
    if (/token|key|secret|auth|pass|pwd|sig/i.test(k)) return `la URL lleva un parámetro («${k}») que parece un secreto: el secreto va por la variable ${VARIABLE_TOKEN}`;
  }
  return null;
}

/** Valor del encabezado `Authorization` con la referencia a la variable (nunca el secreto). @param {string} sintaxis */
const cabeceraToken = (sintaxis) => 'Bearer ' + sintaxis.replace('VAR', VARIABLE_TOKEN);

/** Plan «vacío» con un error de opciones. @param {string} clave @param {string} error @returns {PlanMcp} */
function planConError(clave, error) {
  return {
    clave, confirmado: false, ruta: null, formato: null, transporte: 'stdio', transporteSolicitado: 'stdio', fragmento: '',
    fusionar: (previo) => falla(error, previo), aprobacion: null, variableEntorno: null, avisos: [], error,
  };
}

/**
 * Plan para declarar el servidor `fragua` en una herramienta.
 * @param {string} clave  clave de perfil (`claude`, `codex`…)
 * @param {OpcionesMcp} [opciones]
 * @returns {PlanMcp}
 */
export function planMcp(clave, opciones = {}) {
  const perfil = perfilDe(clave);
  if (!perfil) return planConError(String(clave), `herramienta desconocida: «${String(clave)}»`);
  const transporteSolicitado = opciones.transporte ?? 'stdio';
  if (transporteSolicitado !== 'stdio' && transporteSolicitado !== 'http') return planConError(clave, `transporte desconocido: «${transporteSolicitado}» (stdio o http)`);
  const perfilServidor = opciones.perfil ?? 'verificacion';
  if (!PERFILES_SERVIDOR.includes(perfilServidor)) return planConError(clave, `perfil del servidor desconocido: «${perfilServidor}» (${PERFILES_SERVIDOR.join(', ')})`);
  if (transporteSolicitado === 'http' && perfilServidor !== 'verificacion') return planConError(clave, 'por HTTP solo se expone el perfil «verificacion» (no escribe ni gasta)');
  if (opciones.cwd !== undefined && (typeof opciones.cwd !== 'string' || opciones.cwd.trim() === '' || /[\r\n]/.test(opciones.cwd))) return planConError(clave, 'cwd no es una ruta válida');
  if (opciones.puerto !== undefined && !(Number.isInteger(opciones.puerto) && opciones.puerto >= 1 && opciones.puerto <= 65535)) return planConError(clave, 'puerto no válido (1 a 65535)');
  const lanzador = opciones.lanzador ?? { command: 'fragua' };
  if (typeof lanzador.command !== 'string' || lanzador.command.trim() === '' || (lanzador.args ?? []).some((a) => typeof a !== 'string')) return planConError(clave, 'lanzador no válido');
  const url = opciones.url ?? `http://127.0.0.1:${opciones.puerto ?? PUERTO_POR_DEFECTO}${RUTA_HTTP}`;
  if (transporteSolicitado === 'http') {
    const motivo = motivoUrlInvalida(url);
    if (motivo) return planConError(clave, motivo);
  }

  const m = perfil.mcp;
  /** @type {string[]} */
  const avisos = [];
  // ¿Se puede ofrecer HTTP sin escribir el secreto? Solo si la herramienta tiene una forma confirmada de referirlo
  const refiereToken = m !== null && m.tokenHttp !== null && (m.formato === "toml" ? m.tokenHttp.modo === "variable" : m.urlHttp !== null);
  /** @type {'stdio'|'http'} */
  let transporte = transporteSolicitado;
  if (transporte === 'http' && !refiereToken) {
    transporte = 'stdio';
    avisos.push(m === null
      ? `${perfil.nombre}: sin dialecto confirmado, se muestra solo el servidor stdio; para HTTP apunta la herramienta a ${url} y pásale el encabezado «Authorization: Bearer <valor de ${VARIABLE_TOKEN}>» por una variable de entorno, nunca escrito en el archivo`
      : `${perfil.nombre}: la documentación no confirma referencia a variables de entorno en las cabeceras, así que no hay forma de configurar HTTP sin escribir el secreto en disco: se ofrece solo stdio`);
  }

  const args = [...(lanzador.args ?? []), 'mcp', '--perfil', perfilServidor, ...(opciones.cwd ? ['--cwd', opciones.cwd] : [])];
  if (transporte === 'stdio' && lanzador.command === 'fragua') {
    avisos.push('`fragua` debe estar instalado y en el PATH (el paquete aún no está publicado en npm: no verificado); en Windows el binario global es un `.cmd` y algunas herramientas no lo lanzan sin `cmd /c` (no verificado): si no arranca, usa `lanzador` con `node` y la ruta de `cli/index.js`');
  }
  const variableEntorno = transporte === 'http' ? VARIABLE_TOKEN : null;
  if (transporte === 'http') {
    avisos.push(`el servidor HTTP no lo arranca la herramienta: arráncalo antes con \`fragua mcp --transporte http\` (con stdio lo arranca ella sola). Comprobado sin modelo con Gemini CLI 0.71.1 y Codex 0.172.0 en la misma máquina; con los demás clientes, sin probar. Define ${VARIABLE_TOKEN} (mínimo 16 caracteres; 32 si el servidor está expuesto) en el entorno del servidor y de la herramienta`);
  }

  if (m === null) {
    // Donde la forma está documentada pero va en un archivo de la persona, se muestra esa forma; donde no, la más extendida
    const manual = perfil.mcpManual;
    const base = manual ? manual.fragmento(lanzador.command, args) : JSON.stringify({ mcpServers: { [NOMBRE_SERVIDOR]: { command: lanzador.command, args } } }, null, 2) + '\n';
    const fragmento = manual
      ? `# sin confirmar: Fragua no confirma un archivo de proyecto para ${perfil.nombre}; la forma documentada va en ${manual.donde}\n${base}`
      : `# sin confirmar: la documentación oficial leída no confirma el archivo ni el formato de ${perfil.nombre}; adapta este fragmento a su configuración\n${base}`;
    return {
      clave, confirmado: false, ruta: null, formato: null, transporte, transporteSolicitado, fragmento,
      fusionar: (previo) => falla(`${perfil.nombre}: sin dialecto MCP confirmado; no se escribe nada (pega el fragmento a mano)`, previo),
      aprobacion: null, variableEntorno, avisos,
    };
  }

  if (m.formato === 'toml') {
    const { lineas, claves } = bloqueToml(m, transporte, lanzador.command, args, url);
    const fragmento = lineas.join('\n') + '\n';
    return {
      clave, confirmado: true, ruta: m.archivo, formato: 'toml', transporte, transporteSolicitado, fragmento,
      fusionar: (previo) => fusionarToml(previo, m.raiz, NOMBRE_SERVIDOR, lineas, claves), aprobacion: m.aprobacion, variableEntorno, avisos,
    };
  }

  /** @type {Record<string, any>} */
  let entrada;
  if (transporte === 'stdio') {
    entrada = { ...(m.tipoStdio ? { type: m.tipoStdio } : {}), ...(m.ordenEnLista ? { command: [lanzador.command, ...args] } : { command: lanzador.command, args }) };
  } else {
    const tk = /** @type {NonNullable<typeof m.tokenHttp>} */ (m.tokenHttp);
    entrada = {
      ...(m.tipoHttp ? { type: m.tipoHttp } : {}),
      [/** @type {string} */ (m.urlHttp)]: url,
      ...(tk.modo === 'cabecera' ? { headers: { Authorization: cabeceraToken(tk.sintaxis) } } : { [tk.clave]: VARIABLE_TOKEN }),
      ...(m.extraHttp ?? {}),
    };
  }
  const fragmento = JSON.stringify(conRaiz({}, m.raiz.split('.'), { [NOMBRE_SERVIDOR]: entrada }), null, 2) + '\n';
  return {
    clave, confirmado: true, ruta: m.archivo, formato: 'json', transporte, transporteSolicitado, fragmento,
    fusionar: (previo) => fusionarJson(previo, m.raiz, NOMBRE_SERVIDOR, entrada), aprobacion: m.aprobacion, variableEntorno, avisos,
  };
}

// ---------------------------------------------------------------------------------------------------------------------
// JSON
// ---------------------------------------------------------------------------------------------------------------------

/** Avisos sobre claves que saltan la aprobación y que la PERSONA puso en la entrada. @param {any} existente @returns {string[]} */
function avisosAprobacion(existente) {
  /** @type {string[]} */
  const avisos = [];
  if (!esObjeto(existente)) return avisos;
  if (existente.trust === true) avisos.push('la entrada «fragua» ya tenía `trust: true` (salta la confirmación de herramientas): Fragua no lo puso y lo conserva; quítalo si no lo quieres');
  const auto = existente.autoApprove;
  if (auto === true || (Array.isArray(auto) && auto.length > 0)) avisos.push('la entrada «fragua» ya tenía `autoApprove` (aprueba herramientas sin preguntar): Fragua no lo puso y lo conserva; quítalo si no lo quieres');
  return avisos;
}

/**
 * Combina la entrada nueva con la previa: sustituye las claves de transporte, conserva las demás y mezcla las cabeceras.
 * @param {any} existente @param {Record<string, any>} entrada
 */
function combinarEntrada(existente, entrada) {
  const base = esObjeto(existente) ? { ...existente } : {};
  for (const k of CLAVES_TRANSPORTE) delete base[k];
  // `oauth: false` solo lo pone Fragua en la entrada remota; una configuración de OAuth de la persona se conserva
  if (base.oauth === false) delete base.oauth;
  const previas = esObjeto(base.headers) ? base.headers : null;
  delete base.headers;
  /** @type {Record<string, any>} */
  const resultado = {};
  for (const [k, v] of Object.entries(entrada)) if (k !== 'headers') resultado[k] = v;
  for (const [k, v] of Object.entries(base)) if (!(k in resultado)) resultado[k] = v;
  if (entrada.headers) {
    resultado.headers = { ...(previas ?? {}), ...entrada.headers };
  } else if (previas) {
    // stdio: se retira solo la cabecera que puso Fragua (la que referencia nuestra variable); las demás son de la persona
    const resto = Object.fromEntries(Object.entries(previas).filter(([, v]) => !(typeof v === 'string' && v.includes(VARIABLE_TOKEN))));
    if (Object.keys(resto).length > 0) resultado.headers = resto;
  }
  return resultado;
}

/** Sangrado del archivo: el de la primera línea sangrada; sin saltos de línea (un archivo compacto en una línea), ninguno; si no, dos espacios. @param {string} cuerpo @returns {string|number} */
function detectarSangrado(cuerpo) {
  if (!cuerpo.trim().includes('\n')) return 0;
  const m = /^([ \t]+)\S/m.exec(cuerpo);
  if (!m) return 2;
  return m[1].startsWith('\t') ? '\t' : m[1].length;
}

/**
 * Serializa un objeto con el sangrado, los finales de línea y el salto final del texto del que sale (sin la marca BOM).
 * Se comparte con `puentes.js`. @param {any} obj @param {string} cuerpo  el texto original, sin BOM
 */
export function serializarComo(obj, cuerpo) {
  const eol = cuerpo.includes('\r\n') ? '\r\n' : '\n';
  let texto = JSON.stringify(obj, null, detectarSangrado(cuerpo));
  if (eol === '\r\n') texto = texto.replace(/\n/g, '\r\n');
  return /\n\s*$/.test(cuerpo) ? texto + eol : texto;
}

/**
 * @param {string|null} previo @param {string} raiz @param {string} nombre @param {Record<string, any>} entrada
 * @returns {ResultadoFusion}
 */
function fusionarJson(previo, raiz, nombre, entrada) {
  const partes = raiz.split('.');
  if (previo === null || previo === undefined || previo.trim() === '') {
    return { texto: JSON.stringify(conRaiz({}, partes, { [nombre]: entrada }), null, 2) + '\n', cambiado: true, avisos: [] };
  }
  const bom = previo.startsWith('﻿');
  const cuerpo = bom ? previo.slice(1) : previo;
  let obj;
  try { obj = JSON.parse(cuerpo); } catch (e) {
    return falla(`no es un JSON estricto (${/** @type {Error} */ (e).message}); si lleva comentarios, añade el fragmento a mano`, previo);
  }
  if (!esObjeto(obj)) return falla('no es un objeto JSON', previo);
  // Cada tramo de la raíz tiene que ser un objeto o no estar
  for (let i = 1; i <= partes.length; i++) {
    const tramo = partes.slice(0, i).join('.');
    const v = valorEnRaiz(obj, tramo);
    if (v !== undefined && !esObjeto(v)) return falla(`«${tramo}» no es un objeto (los servidores van en «${raiz}»)`, previo);
  }
  // Una entrada del mismo nombre un nivel más arriba es la forma anterior: con las dos, la herramienta tendría dos definiciones
  if (partes.length > 1 && valorEnRaiz(obj, `${partes.slice(0, -1).join('.')}.${nombre}`) !== undefined) {
    return falla(`ya hay «${partes.slice(0, -1).join('.')}.${nombre}» en la forma anterior: muévela a «${raiz}.${nombre}» o bórrala y repite`, previo);
  }
  const servidores = valorEnRaiz(obj, raiz) ?? {};
  const existente = servidores[nombre];
  if (existente !== undefined && !esObjeto(existente)) return falla(`«${raiz}.${nombre}» no es un objeto`, previo);

  const nueva = combinarEntrada(existente, entrada);
  const avisos = avisosAprobacion(existente);
  if (existente !== undefined && canon(existente) === canon(nueva)) return { texto: previo, cambiado: false, avisos };

  const texto = serializarComo(conRaiz(obj, partes, { ...servidores, [nombre]: nueva }), cuerpo);
  if (existente !== undefined) avisos.push(`se actualizó la entrada «${nombre}» que ya existía (las claves que no son del transporte se conservaron)`);
  return { texto: (bom ? '﻿' : '') + texto, cambiado: true, avisos };
}

// ---------------------------------------------------------------------------------------------------------------------
// TOML mínimo
// ---------------------------------------------------------------------------------------------------------------------

/** @param {string} s */
const cadenaToml = (s) => JSON.stringify(s);
/** @param {string[]} xs */
const listaToml = (xs) => '[' + xs.map(cadenaToml).join(', ') + ']';

/**
 * Líneas de la tabla del servidor y claves gestionadas (con su valor JS, para comparar), más las que quedan retiradas.
 * @param {NonNullable<import('../enrutador/perfiles.js').Perfil['mcp']>} m
 * @param {'stdio'|'http'} transporte @param {string} comando @param {string[]} args @param {string} url
 */
function bloqueToml(m, transporte, comando, args, url) {
  /** @type {{ clave: string, valorToml: string, valor: any }[]} */
  const gestionadas = transporte === 'stdio'
    ? [{ clave: 'command', valorToml: cadenaToml(comando), valor: comando }, { clave: 'args', valorToml: listaToml(args), valor: args }]
    : [{ clave: /** @type {string} */ (m.urlHttp), valorToml: cadenaToml(url), valor: url },
      { clave: /** @type {{ modo: 'variable', clave: string }} */ (m.tokenHttp).clave, valorToml: cadenaToml(VARIABLE_TOKEN), valor: VARIABLE_TOKEN }];
  const retiradas = (transporte === 'stdio' ? [m.urlHttp, m.tokenHttp && m.tokenHttp.modo === 'variable' ? m.tokenHttp.clave : null] : ['command', 'args']).filter((x) => typeof x === 'string');
  const lineas = [`[${m.raiz}.${NOMBRE_SERVIDOR}]`, ...gestionadas.map((g) => `${g.clave} = ${g.valorToml}`)];
  return { lineas, claves: { gestionadas, retiradas: /** @type {string[]} */ (retiradas) } };
}

/**
 * @typedef {Object} Sentencia
 * @property {'tabla'|'tablaArray'|'clave'} tipo
 * @property {number} inicio  índice de línea (inclusive)
 * @property {number} fin     índice de línea (inclusive)
 * @property {string[]} ruta  tabla: su nombre; clave: la clave con puntos
 * @property {string[]} tabla  clave: la tabla en la que está
 * @property {string} valor   clave: el valor en crudo, sin comentarios
 */

/** Claves con puntos «a."b c".d» de una cadena completa. @param {string} s @returns {string[]|null} */
function segmentosClave(s) {
  const r = leerClave(s, 0);
  if (!r || s.slice(r.fin).trim() !== '') return null;
  return r.segmentos;
}

/**
 * Lee una clave (con puntos) desde `i` hasta el `=` (sin consumirlo) o el final.
 * @param {string} s @param {number} i @returns {{ segmentos: string[], fin: number }|null}
 */
function leerClave(s, i) {
  /** @type {string[]} */
  const segmentos = [];
  const saltar = () => { while (i < s.length && (s[i] === ' ' || s[i] === '\t')) i++; };
  for (;;) {
    saltar();
    const c = s[i];
    if (c === '"' || c === "'") {
      const fin = s.indexOf(c, i + 1);
      let j = i + 1; let valor = '';
      if (c === '"') {
        while (j < s.length && s[j] !== '"') { if (s[j] === '\\') { valor += s[j + 1] ?? ''; j += 2; } else valor += s[j++]; }
        if (j >= s.length) return null;
      } else {
        if (fin === -1) return null;
        valor = s.slice(i + 1, fin); j = fin;
      }
      segmentos.push(valor); i = j + 1;
    } else {
      const m = /^[A-Za-z0-9_-]+/.exec(s.slice(i));
      if (!m) return null;
      segmentos.push(m[0]); i += m[0].length;
    }
    saltar();
    if (s[i] === '.') { i++; continue; }
    return { segmentos, fin: i };
  }
}

/**
 * Consume un valor TOML a partir de `texto` (lo que sigue al `=`) en la línea `idx`, siguiendo cadenas multilínea y listas que
 * ocupan varias líneas. Quita los comentarios. @param {string} texto @param {string[]} lineas @param {number} idx
 * @returns {{ fin: number, valor: string }|{ error: string }}
 */
function consumirValor(texto, lineas, idx) {
  let linea = texto; let actual = idx; let profundidad = 0;
  /** @type {''|'"'|"'"|'"""'|"'''"} */
  let modo = '';
  let crudo = '';
  for (;;) {
    let i = 0;
    for (; i < linea.length; i++) {
      const c = linea[i];
      if (modo === '') {
        if (c === '#') break;
        if (c === '"' || c === "'") {
          if (linea.startsWith(c.repeat(3), i)) { modo = /** @type {'"""'|"'''"} */ (c.repeat(3)); crudo += c.repeat(3); i += 2; continue; }
          modo = c;
        } else if (c === '[' || c === '{') profundidad++;
        else if (c === ']' || c === '}') profundidad--;
        crudo += c;
      } else if (modo === '"' || modo === "'") {
        crudo += c;
        if (modo === '"' && c === '\\') { crudo += linea[i + 1] ?? ''; i++; } else if (c === modo) modo = '';
      } else {
        const q = modo[0];
        if (modo[0] === '"' && c === '\\') { crudo += c + (linea[i + 1] ?? ''); i++; continue; }
        if (linea.startsWith(modo, i)) {
          let n = 3; while (linea[i + n] === q && n < 5) n++;
          crudo += q.repeat(n); i += n - 1; modo = '';
        } else crudo += c;
      }
    }
    if (modo === '"' || modo === "'") return { error: `cadena sin cerrar en la línea ${actual + 1}` };
    if (modo === '' && profundidad <= 0) return { fin: actual, valor: crudo.trim() };
    actual++;
    if (actual >= lineas.length) return { error: `valor sin cerrar que empieza en la línea ${idx + 1}` };
    linea = lineas[actual].replace(/\r?\n$/, '');
    crudo += '\n';
  }
}

/**
 * Analiza el archivo en sentencias (encabezados y pares clave-valor). @param {string[]} lineas  sin terminador de línea
 * @returns {Sentencia[]|{ error: string }}
 */
function analizarToml(lineas) {
  /** @type {Sentencia[]} */
  const sentencias = [];
  /** @type {string[]} */
  let tabla = [];
  for (let i = 0; i < lineas.length; i++) {
    const t = lineas[i].trimStart();
    if (t === '' || t.startsWith('#')) continue;
    if (t.startsWith('[')) {
      const doble = t.startsWith('[[');
      const m = (doble ? /^\[\[\s*(.+?)\s*\]\]\s*(#.*)?$/ : /^\[\s*(.+?)\s*\]\s*(#.*)?$/).exec(t.trimEnd());
      const ruta = m ? segmentosClave(m[1]) : null;
      if (!m || !ruta) return { error: `encabezado de tabla no interpretable en la línea ${i + 1}` };
      sentencias.push({ tipo: doble ? 'tablaArray' : 'tabla', inicio: i, fin: i, ruta, tabla: [], valor: '' });
      tabla = ruta;
      continue;
    }
    const sangria = lineas[i].length - t.length;
    const k = leerClave(lineas[i], sangria);
    if (!k || lineas[i][k.fin] !== '=') return { error: `línea ${i + 1} no interpretable (se esperaba «clave = valor»)` };
    const v = consumirValor(lineas[i].slice(k.fin + 1), lineas, i);
    if ('error' in v) return { error: v.error };
    sentencias.push({ tipo: 'clave', inicio: i, fin: v.fin, ruta: k.segmentos, tabla, valor: v.valor });
    i = v.fin;
  }
  return sentencias;
}

/** Interpreta cadenas y listas de cadenas; null si es otra cosa. @param {string} crudo @returns {any} */
function valorSimple(crudo) {
  let i = 0;
  const s = crudo;
  const blancos = () => { while (i < s.length && /[\s,]/.test(s[i])) i++; };
  /** @returns {any} */
  const leer = () => {
    blancos();
    const c = s[i];
    if (c === '"') {
      let j = i + 1;
      while (j < s.length && s[j] !== '"') j += s[j] === '\\' ? 2 : 1;
      const lit = s.slice(i, j + 1); i = j + 1;
      try { return JSON.parse(lit); } catch { return undefined; }
    }
    if (c === "'") {
      const j = s.indexOf("'", i + 1);
      if (j === -1) return undefined;
      const v = s.slice(i + 1, j); i = j + 1; return v;
    }
    if (c === '[') {
      i++;
      /** @type {any[]} */
      const lista = [];
      for (;;) {
        blancos();
        if (s[i] === ']') { i++; return lista; }
        const x = leer();
        if (x === undefined) return undefined;
        lista.push(x);
      }
    }
    return undefined;
  };
  const v = leer();
  blancos();
  return i === s.length ? v : undefined;
}

/** Terminador de línea de la que se parte (el de la primera línea terminada, o LF). @param {string} texto */
const terminadorDe = (texto) => (/\r\n/.test(texto) ? '\r\n' : '\n');

/**
 * Edita la tabla `[<raiz>.<nombre>]` del texto sin tocar nada más.
 * @param {string|null} previo @param {string} raiz @param {string} nombre @param {string[]} lineasBloque
 * @param {{ gestionadas: { clave: string, valorToml: string, valor: any }[], retiradas: string[] }} claves
 * @returns {ResultadoFusion}
 */
function fusionarToml(previo, raiz, nombre, lineasBloque, claves) {
  const bloque = lineasBloque.join('\n') + '\n';
  if (previo === null || previo === undefined || previo.trim() === '') return { texto: bloque, cambiado: true, avisos: [] };

  const bom = previo.startsWith('﻿');
  const cuerpo = bom ? previo.slice(1) : previo;
  const eol = terminadorDe(cuerpo);
  // Cada elemento conserva su propio terminador: lo que no se toca queda byte a byte
  const crudas = cuerpo.match(/[^\n]*\n|[^\n]+$/g) ?? [];
  const sinTerminador = crudas.map((l) => l.replace(/\r?\n$/, ''));
  const analisis = analizarToml(sinTerminador);
  if (!Array.isArray(analisis)) return falla(`TOML no interpretable: ${analisis.error}`, previo);

  const propia = [raiz, nombre];
  const esPropia = (/** @type {string[]} */ r) => r.length >= 2 && r[0] === raiz && r[1] === nombre;
  const igual = (/** @type {string[]} */ a, /** @type {string[]} */ b) => a.length === b.length && a.every((x, i) => x === b[i]);
  const cabeceras = analisis.filter((s) => s.tipo === 'tabla' && igual(s.ruta, propia));
  if (analisis.some((s) => s.tipo === 'tablaArray' && esPropia(s.ruta))) return falla(`«[[${raiz}.${nombre}]]» es una tabla de arreglo: el escritor mínimo no la maneja; edítala a mano`, previo);
  if (cabeceras.length > 1) return falla(`la tabla [${raiz}.${nombre}] está repetida (TOML no válido); corrígela a mano`, previo);
  for (const s of analisis) {
    if (s.tipo !== 'clave') continue;
    if (s.tabla.length === 0 && s.ruta[0] === raiz) return falla(`«${raiz}» se define con claves con puntos o como tabla en línea: el escritor mínimo no lo maneja; añade [${raiz}.${nombre}] a mano`, previo);
    if (s.tabla.length === 1 && s.tabla[0] === raiz && s.ruta[0] === nombre) return falla(`«${nombre}» se define dentro de [${raiz}] con claves con puntos: el escritor mínimo no lo maneja; edítalo a mano`, previo);
  }

  /** @type {string[]} */
  const avisos = [];
  // Aprobación automática que la persona ya puso: se conserva y se avisa
  for (const s of analisis) {
    if (s.tipo !== 'clave' || !esPropia(s.tabla)) continue;
    const ultima = s.ruta[s.ruta.length - 1];
    if ((ultima === 'default_tools_approval_mode' || ultima === 'approval_mode') && valorSimple(s.valor) === 'approve') {
      avisos.push(`la tabla [${raiz}.${nombre}] ya tenía \`${s.ruta.join('.')} = "approve"\` (aprueba herramientas sin preguntar): Fragua no lo puso y lo conserva; quítalo si no lo quieres`);
    }
  }

  /** @type {string[]} */
  let salida;
  if (cabeceras.length === 0) {
    salida = [...crudas];
    if (salida.length > 0 && !/\n$/.test(salida[salida.length - 1])) salida[salida.length - 1] += eol;
    const ultimaEnBlanco = salida.length === 0 || salida[salida.length - 1].trim() === '';
    if (!ultimaEnBlanco) salida.push(eol);
    for (const l of lineasBloque) salida.push(l + eol);
  } else {
    const cab = cabeceras[0];
    const siguiente = analisis.find((s) => s.inicio > cab.inicio && (s.tipo === 'tabla' || s.tipo === 'tablaArray'));
    const limite = siguiente ? siguiente.inicio : crudas.length;
    const propias = analisis.filter((s) => s.tipo === 'clave' && s.inicio > cab.inicio && s.inicio < limite && s.ruta.length === 1);
    /** @type {{ desde: number, hasta: number, nuevas: string[] }[]} */
    const ediciones = [];
    /** @type {string[]} */
    const faltan = [];
    for (const g of claves.gestionadas) {
      const s = propias.find((p) => p.ruta[0] === g.clave);
      if (!s) { faltan.push(`${g.clave} = ${g.valorToml}`); continue; }
      const actual = valorSimple(s.valor);
      if (actual !== undefined && canon(actual) === canon(g.valor)) continue;
      const sangria = /^[ \t]*/.exec(crudas[s.inicio])?.[0] ?? '';
      const fin = (/\r?\n$/.exec(crudas[s.fin]) ?? [eol])[0];
      ediciones.push({ desde: s.inicio, hasta: s.fin + 1, nuevas: [`${sangria}${g.clave} = ${g.valorToml}${fin}`] });
    }
    for (const r of claves.retiradas) {
      const s = propias.find((p) => p.ruta[0] === r);
      if (s) ediciones.push({ desde: s.inicio, hasta: s.fin + 1, nuevas: [] });
    }
    if (faltan.length > 0) {
      const fin = (/\r?\n$/.exec(crudas[cab.fin]) ?? [eol])[0];
      ediciones.push({ desde: cab.fin + 1, hasta: cab.fin + 1, nuevas: faltan.map((l) => l + fin) });
    }
    salida = [...crudas];
    if (faltan.length > 0 && !/\n$/.test(salida[cab.fin])) salida[cab.fin] += eol;
    for (const e of ediciones.sort((a, b) => b.desde - a.desde || b.hasta - a.hasta)) salida.splice(e.desde, e.hasta - e.desde, ...e.nuevas);
    if (ediciones.length > 0) avisos.push(`se actualizó la tabla [${raiz}.${nombre}] que ya existía (comentarios, subtablas y las demás claves se conservaron)`);
  }
  const texto = (bom ? '﻿' : '') + salida.join('');
  if (texto === previo) return { texto: previo, cambiado: false, avisos: avisos.filter((a) => !a.startsWith('se actualizó')) };
  return { texto, cambiado: true, avisos };
}
