#!/usr/bin/env node
// @ts-check
/**
 * FORGE — CLI de instalación multiplataforma (Windows / macOS / Linux).
 *
 *
 * Uso:
 *   fragua init             instala en el proyecto actual (.claude/ + .sdd/)
 *   fragua init --global    instala en $HOME/.claude (todos los proyectos)
 *   fragua update           re-copia commands/agents/skills/hooks sin tocar .sdd/ (en settings solo migra lo que escribió Fragua)
 *   fragua doctor           diagnostica la instalación
 *   fragua --version        muestra la versión
 */


import "../core/programas.js"; // el primero: decide cómo se buscan los programas antes de que nadie lance uno
import { existsSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { leerVariable } from "../core/entorno.js";
import { PRODUCTO } from "../core/nombres.js";
import { error, pluginVersion, PLUGIN_DIR } from "./comandos/comun.js";
import { OPCIONES_INSTALACION, cmdInit, cmdUpdate } from "./comandos/instalar.js";
import { cmdDoctor } from "./comandos/doctor.js";
import { cmdConfig } from "./comandos/config.js";
import { cmdUi } from "./comandos/ui.js";
import { cmdLogs } from "./comandos/logs.js";
import { cmdAprobar } from "./comandos/aprobar.js";
import { argumentoDesconocido, compruebaOpciones } from "./comandos/argumentos-init.js";
import { PUERTA, primeraOrden } from "../core/instalacion/puerta-de-entrada.js";
import { CODIGOS_SALIDA_MODO } from "../core/modos/tabla.js";

// ─── Colores (degradan a texto plano si no hay TTY) ─────────────────────────────

const TEXTO_USO = `
${PRODUCTO} — CLI (v${pluginVersion()})
La orden de terminal es «fragua».

Uso:
  fragua init [--global] [--ui] [--template api-rest|cli-tool|saas-mvp]
                                     Instala Fragua (proyecto actual o global)
                                     --ruta <guiado|tecnico>: guiado (por defecto) trae el camino principal y el diseño, en
                                     lenguaje llano; tecnico lo instala todo. Se guarda en el proyecto
                                     --detalle: todo lo que se instaló, con lo técnico (la ruta guiada enseña una pantalla corta)
                                     --modo <personal|mvp|producto|plataforma>: qué está en juego; fija las puertas (solo sube)
                                     --guided: asistente en lenguaje llano; pregunta qué está en juego, recomienda un modo y
                                     no escribe nada hasta la última respuesta (también por tubería, una respuesta por línea)
  fragua update [--global]        Re-copia núcleo sin tocar tu .sdd/; en settings.json solo pasa a la forma actual el
                                     registro que escribió una versión anterior (guarda antes una copia)
  Opciones de init/update: --integracion <clave[,clave...]>: claude, codex, gemini, antigravity, copilot, cursor, windsurf, opencode, kiro, zed, goose, agents, generica
                           --carpeta-skills <ruta> (solo generica)   update también admite --ruta
                           --con-mcp     declara el servidor MCP de Fragua en la herramienta (donde su formato está confirmado)
                           --con-hooks   registra el guardián en los hooks de cursor, copilot, gemini, codex, antigravity, windsurf u opencode (opcional;
                                         update lo recuerda). --sin-hooks lo desactiva y update lo respeta.
                           --comprobar-al-terminar  cuando Claude Code o Codex dicen que han terminado, comprueba el cambio y, si falla o
                                         no está demostrado, se lo devuelve (tres veces como mucho). Apagado por defecto; lo activa una
                                         persona. Con --sin-aislar, en tu equipo en vez de en Docker, si la especificación
                                         aprobada dice pruebas_en: equipo. --sin-comprobar-al-terminar lo quita
  fragua desinstalar [--confirmar]  Quita Fragua de este proyecto: sin --confirmar solo enseña qué borraría y qué dejaría;
                                     con él borra solo lo que Fragua escribió. Nunca toca .sdd/ ni tus archivos
  fragua doctor [--detalle]       Diagnóstico (resumen o todo; --estricto, para guiones)
                                     --estricto: sale con 1 si hay algún problema (por defecto sale con 0)
                                     --siguiente-modo: lista qué falta para el modo de riesgo siguiente
                                     Con proveedor y clave, hace una llamada real y mínima al modelo (puede cobrarse);
                                     --sin-ping: no la hace
  fragua guardian probar --anfitrion <claude|codex|antigravity|opencode>
                                     Comprueba el guardián instalado con tres eventos de prueba que solo se evalúan, no se ejecutan
                                     (simulación: no prueba que la herramienta cargue el hook). Sale con 0 si responde como debe
  fragua guardian evaluar [--anfitrion <nombre>]
                                     Evalúa un evento de herramienta (JSON por la entrada estándar): sale con 0 si lo permite y con 2 si lo bloquea
  fragua abrir [--no-navegador] [--port N] [--cwd <carpeta>]
                                     Enseña en el navegador lo que has construido. Una página, sin ejecutar nada; un programa,
                                     con la orden que declara el proyecto y solo si la confirmas tú en tu terminal
  fragua ejemplos [anadir|firmar]    Acuerdas qué tiene que salir antes de que se programe («descuento(100) da 90») y lo firmas tú en tu
                                     terminal. comprobar rechaza el cambio que no lo cumpla, aunque sus pruebas pasen
  fragua pedido [--probar] [--detalle] [--json] [--cwd <carpeta>]
                                     Lo que pediste frente a lo que se comprobó, criterio a criterio. --probar usa la aplicación en
                                     tu Chrome, Edge o Chromium, sin ventana y con un perfil vacío; un programa lo confirmas tú
  fragua ui [--port N] [--no-open]  Abre en el navegador el dashboard que trae el paquete
                                     (por eso «init --ui» ya no copia nada al proyecto)
  fragua config show [sección]    Muestra sdd.config.yaml o una sección
  fragua config get <clave>       Obtiene el valor de una clave
  fragua config set <clave> <v>   Cambia un valor en sdd.config.yaml
                                     «config set ruta guiado|tecnico»: palabras y ayuda de este proyecto (guiado por
                                     defecto). No cambia ninguna comprobación ni garantía
  fragua config validate          Valida la estructura del config
  fragua logs [--last N]          Historial de consumo de tokens (default: 20 entradas)
  fragua dora [--dias N] [--entorno X] [--json]
                                     Métricas DORA solo con los despliegues que anotes (30 días, produccion); sin dato, «no medido»
  fragua dora registrar --resultado ok|fallo [--commit <ref>] [--planificado|--por-incidente] [--entorno X] [--fecha ISO] [--id X]
  fragua dora fallo|recuperado <id> [--fecha ISO]
  fragua export [--format=speckit|openspec] [--out=dir]
                                     Exporta .sdd/ a un formato propio (no conforme con Spec Kit ni OpenSpec)
                                     No exporta aprobaciones, evidencia, configuración ni código;
                                     importar no restaura la especificación
  fragua import --from=speckit --dir=<dir> [--merge]
  fragua import --from=openspec --file=fragua-export.json [--merge]
                                     Importa artefactos portables de vuelta a .sdd/. No exporta aprobaciones, evidencia,
                                     configuración ni código; importar no restaura la especificación
  fragua verificar [--cwd <dir>] [--comando "<pruebas>"] [--json]
                                     Veredicto de las pruebas en contenedor aislado, sin modelo
  fragua verificar --pantalla-vista [--capturas <a.png,b.png>]
                                     La marcas tú, en tu terminal: viste la pantalla. Puedes adjuntar dos capturas tuyas
  fragua verificar --revision-estatica [--archivos <a,b> | --desde <ref>]
                                     Revisa con reglas fijas (secretos y valores inseguros) los archivos cambiados; no
                                     ejecuta nada ni llama a ningún modelo. Sale 1 con un hallazgo P0 o P1
  fragua comprobar [--desde <ref>] [--detalle] [--cwd <dir>] [--registrar]
                                     Dice si tus pruebas demuestran el cambio que ya tienes: fallan sin él, pasan con él y
                                     notan un error puesto a propósito. --detalle: cada garantía con SÍ o NO
                                     --sin-aislar: sin Docker, en tu equipo y con tus permisos; lo decide una persona
  fragua defecto nuevo "<qué pasa>" [--esperado "<qué debería pasar>"] [--area "<área>"] [--desde <ref>]
                                     Arreglar un fallo sin plan ni tareas: escribe el documento corto que lo describe
  fragua defecto cerrar [<id>]       Lo cierra si una prueba lo demuestra (falla antes, pasa después) y lo firmas tú; deja una
                                     constancia. «fragua defecto», sin más, los enseña. Ayuda: fragua defecto --help
  fragua vigente [--comprobar] [--con <especificación>] [--detalle]
                                     Lo que el sistema hace hoy, según las especificaciones cerradas y firmadas: .sdd/VIGENTE.md.
                                     --comprobar no escribe y sale con 1 si no está al día
  fragua diseno comprobar <direcciones|pantallas|microtexto|todo> [--ruta guiado|tecnico]
                                     Comprueba sin modelo ni red el diseño guardado en .sdd/diseno/
  fragua diseno pagina               Monta .sdd/diseno/index.html para enseñar el diseño antes de construir
  fragua comprobar-sitio [carpeta] [--json] [--registrar] [--exigir-revision] [--responder] [--declarar <casilla> ...]
                                     Lee un sitio estático (sin ejecutarlo, sin red ni modelo): estructura, enlaces, imágenes y
                                     secretos, y separa lo que comprobó el código de lo que falta que mire una persona.
                                     Nivel manual-local, sin aprobación verificable. Ayuda: fragua comprobar-sitio --help
  fragua mapear-ir [--cwd <proyecto>]
                                     Convierte .sdd/ir.json y .sdd/product-design.json en .sdd/spec-draft.json (paso 1 de /sdd.construir; sin red ni modelo)
  fragua versiones [guardar ["qué tiene"]]
                                     Puntos guardados a los que volver, con fecha; «guardar» añade uno. Con y sin Git
  fragua copia [traer|descartar|limpiar]
                                     Lo construido con «run --copia»: qué cambió, y traerlo a tu carpeta o tirarlo (solo tú).
                                     Si los dos cambiasteis el mismo archivo, lo dice y no toca nada
  fragua volver <número>          Enseña qué cambiará, guarda lo que tienes ahora y, con el código que tecleas tú, deja los
                                     archivos como estaban. No toca tu repositorio de Git, tus claves ni .sdd
  fragua preparar-publicacion [carpeta] [--destino <carpeta>] [--servicio <nombre>]
                                     Carpeta limpia fuera del código, sin claves ni archivos de Fragua, y los pasos para
                                     subirla. Se niega si hay una clave o un error. No publica nada
  fragua medidas [--json]         Desde los registros locales: tiempo hasta la primera evidencia, recuperación tras una pausa,
                                     criterios con prueba y posibles falsos éxitos. No envía nada
  fragua permitir [subir --rama "agente/*" [--dias N] | --quitar]
                                     Permiso estrecho, que concedes tú en tu terminal, para subir ramas de trabajo sin pregunta
  fragua status [--json] [--detalle]
                                     Paso N de 5, un solo siguiente paso y avisos; --detalle añade los datos técnicos;
                                     --json: el contrato estado-cambio
                                     (el mismo objeto que pintan «fragua ui» y la herramienta MCP «estado»)
  fragua step <paso> [--force --motivo "escribe aquí el motivo"]
                                     Avanzar el pipeline al paso indicado (sin LLM); code y done exigen evidencia
  fragua state                    Volcar estado.json formateado
  fragua validate                 Verificar precondiciones del paso actual
  fragua reset --force            Resetear pipeline a 'idea' (queda anotado; admite --motivo)
  fragua adr <raíz> "<glob>" [--update-ledger]
                                     Busca ADRs en el código y, con --update-ledger, los añade al registro
  fragua probar-modelo [--tope USD] [--conservar]
                                     Prueba mínima del ciclo con un modelo real. Necesita un proveedor real: su clave
                                     (ANTHROPIC_API_KEY, OPENAI_API_KEY o GEMINI_API_KEY), OLLAMA_BASE_URL o
                                     FRAGUA_LLM_PROVIDER. Gasta como máximo el tope (0,50 USD por defecto) y resume
                                     formato, iteraciones y coste
  fragua mantenimiento [--escribir] [--json]
                                     Señales del registro de eventos (fallos repetidos, regresiones); con --escribir
                                     deja un borrador de idea por señal en .sdd/mantenimiento/ideas/. Sale 1 si hay señales
  fragua api [--port N] [--cwd <ruta>]
                                     API HTTP local (127.0.0.1) con token: lanzar el ciclo verificado, ver su
                                     estado y decidir las revisiones. Escribe en una sola línea JSON la URL y el token
  fragua mcp [--cwd <ruta>] [--perfil completo|verificacion|guardian] [--transporte stdio|http] [--port N]
                                     Servidor MCP por stdin/stdout con cuatro herramientas: ejecutar pruebas
                                     en el entorno aislado, leer y escribir archivos con las reglas del ciclo
                                     y consultar el estado (solo lectura; ninguna aprueba ni avanza).
                                     --perfil verificacion expone solo "verificar" (para otra herramienta; ver docs/mcp-verificar.md).
                                     --perfil guardian expone solo "guardian_evaluar" (consultivo: el modelo puede no llamarla).
                                     --transporte http sirve SOLO el perfil verificacion por Streamable HTTP (revisión 2026-07-28 y las
                                     que abren con initialize, sin sesiones) en 127.0.0.1:3003 con un secreto que imprime en una línea JSON.
                                     Para exponerlo: [--host <ip>] --host-permitido <nombre> (repetible) y FRAGUA_MCP_TOKEN de 32 caracteres
                                     o más; sin TLS ni OAuth: va detrás de un proxy TLS (ver docs/DESPLIEGUE.md).
                                     Configúralo en tu cliente: {"mcpServers":{"forge":{"command":"fragua","args":["mcp"]}}} (con «fragua» instalado y en el PATH)
  fragua aprobar spec [--tasks <archivo>] [--detalle]
                                     Aprueba la especificación activa (terminal real; muestra dónde correrán las
                                     pruebas y lo que se ejecutaría). Con --tasks, también las tareas de ese archivo.
                                     La ruta guiada enseña un resumen con lo que puede gastar; --detalle, el texto exacto
  fragua run [--tasks <json>] [--detalle] [--copia | --sin-copia] [--force]
                                     Ejecuta las tareas: cada tarea de código
                                     se corrige hasta que sus pruebas pasan. Dónde corren lo dice la
                                     especificación: pruebas_en: equipo (sin aislamiento) o docker.
                                     Antes de gastar enseña una estimación
                                     --copia: construye en una copia aparte (rama propia de Git) y no toca tu carpeta;
                                     siempre así: fragua config set motor.trabajar_en copia
  fragua run --ver-contexto [<tarea>]
                                     Enseña lo que recibirán los agentes, sin gastar
  fragua resume [--decision continuar|aceptar|abortar]
                   [--iteraciones-extra N] [--presupuesto-extra USD] [--nota "<dato>"] [--detalle]
                                     Retoma lo que se cortó a medias (abortar lo deshace). Si una tarea espera tu decisión,
                                     la muestra sin gastar nada hasta que indiques --decision
                                     (aceptar, --nota y --presupuesto-extra solo los ejecutas tú: terminal y código).
                                     --nota da un dato que falta y sigue sin repetir lo hecho
                                     --detalle, en aprobar, run, resume y status: los textos técnicos, de dónde sale la
                                     estimación del gasto y qué líneas no vigilan tus pruebas
                                     Códigos de salida: 0 completado · 1 fallo ·
                                     3 revisión pendiente · 4 Docker no disponible
  fragua --version                Muestra la versión
  fragua --help                   Ayuda corta; esta, la completa: fragua ayuda --todo

  Hay otras órdenes internas que esta ayuda no lista; están en docs/referencia-cli.md.

  (Instala el paquete y usa «fragua»: ejecutar sin instalarlo otras órdenes parecidas descarga paquetes ajenos.)

Tras instalar, abre tu herramienta de código y pide la primera tarea:
  Ruta guiada:       ${primeraOrden("guiado")} "describe tu idea aquí" (${PUERTA.guiado.resumen})
  Ruta técnica:      ${primeraOrden("tecnico")} "describe tu idea aquí" (${PUERTA.tecnico.resumen})
  Otra herramienta:  la misma orden con su sintaxis (por ejemplo /sdd-especificar en Cursor,
                     $sdd-especificar en Codex); detalle por herramienta en docs/USO-EN-OTRAS-HERRAMIENTAS.md
`;

function uso() {
  console.log(TEXTO_USO);
}

/** Ayuda corta (E2-06): 25 líneas como mucho, según la ruta del proyecto (J-04). La completa es TEXTO_USO. */
function textoCorto(ruta) {
  const tecnica = ruta === "tecnico" ? `
  fragua run [--tasks <json>]     Ejecuta las tareas hasta que sus pruebas pasen (gasta modelo)
  fragua resume                   Retoma lo interrumpido
  fragua step <paso>              Avanza una etapa (comprueba antes)
  fragua defecto                  Cierra un fallo pequeño con una prueba y tu firma` : `
  fragua comprobar-sitio          Revisa una página web sencilla`;
  return `${PRODUCTO} — v${pluginVersion()} (ruta ${ruta === "tecnico" ? "técnica" : "guiada"})

  fragua                          Dónde estás y el siguiente paso
  fragua init                     Instala Fragua en este proyecto
  fragua doctor                   Revisa la instalación
  fragua status                   Paso N de 5 y avisos
  fragua abrir                    Enseña en el navegador lo que has construido
  fragua ejemplos                 Acuerdas qué tiene que salir, antes del cambio
  fragua pedido                   Lo que pediste y lo que se comprobó
  fragua aprobar spec             Apruebas la especificación (solo tú, en tu terminal)
  fragua verificar                Ejecuta las pruebas aisladas, sin modelo
  fragua comprobar                Dice si tus pruebas demuestran el cambio que ya tienes
  fragua diseno comprobar todo    Revisa el diseño, sin modelo${tecnica}
  fragua versiones                Puntos guardados; fragua volver <número> los recupera
  fragua preparar-publicacion     Carpeta limpia y pasos para publicar
  fragua update                   Pone al día lo instalado
  fragua desinstalar              Quita Fragua de este proyecto
  fragua --version                La versión

Cambiar de ruta: fragua config set ruta ${ruta === "tecnico" ? "guiado" : "tecnico"}
Todas las órdenes y opciones: fragua ayuda --todo`;
}

/** `fragua`, `fragua --help` y `fragua ayuda [--todo]`. */
async function cmdAyuda(args) {
  if (args.some((a) => ["--todo", "todo", "completa"].includes(a))) return uso();
  const { leerRuta } = await import("../core/estado-local.js");
  console.log(textoCorto(leerRuta(process.cwd())));
}

/** `fragua` sin argumentos: dónde se está y un solo siguiente paso. */
async function cmdSiguiente() {
  try {
    const { estadoCambio, resumenDeCambio } = await import("../core/estado-local.js");
    const estado = await estadoCambio(process.cwd());
    console.log(resumenDeCambio(estado));
    if (estado.lectura === "ilegible") process.exitCode = 1; // E1-08: dicho y además en el código de salida
  } catch (e) {
    error(`No se pudo leer el estado del proyecto: ${e instanceof Error ? e.message : e}\n  Todas las órdenes: fragua --help`);
  }
}

/** La ruta del proyecto, con las mismas palabras al terminar `init` y `doctor`. */
async function decirRuta() {
  const { leerRuta } = await import("../core/estado-local.js");
  const ruta = leerRuta(process.cwd());
  console.log(`Ruta: ${ruta} (cambiar: fragua config set ruta ${ruta === "tecnico" ? "guiado" : "tecnico"}; no cambia ninguna garantía)`);
}

/**
 * `config get|set ruta`: la clave `ruta` es de este eje y puede no estar aún en el archivo.
 * @returns {Promise<boolean>} true si ya está atendida
 */
async function configDeRuta(args) {
  const [sub, clave, valor] = args;
  if (clave !== "ruta" || (sub !== "get" && sub !== "set")) return false;
  const { leerRuta, guardarRuta } = await import("../core/estado-local.js");
  if (sub === "get") { console.log(`ruta: ${leerRuta(process.cwd())}`); return true; }
  const r = guardarRuta(process.cwd(), valor);
  if (r.ok === false) error(r.motivo);
  else console.log(`ruta: ${r.ruta} (no cambia ninguna comprobación ni garantía)`);
  return true;
}

/**
 * Ayuda de un subcomando (`fragua <subcomando> --help`): su bloque del texto de uso(); `verificar` usa su propio USO.
 * @param {string} comando
 * @returns {Promise<string|null>}
 */
async function ayudaDe(comando) {
  if (comando === 'verificar') return (await import('./verificar.js')).USO;
  if (comando === 'comprobar') return (await import('./verificar.js')).USO_COMPROBAR;
  if (comando === 'comprobar-sitio') return (await import('./comandos/comprobar-sitio.js')).USO;
  if (comando === 'diseno') return (await import('./comandos/diseno-comprobar.js')).USO;
  if (comando === 'abrir') return (await import('./comandos/abrir.js')).USO;
  if (comando === 'ejemplos') return (await import('./comandos/ejemplos.js')).USO;
  if (comando === 'pedido') return (await import('./comandos/pedido.js')).USO;
  if (comando === 'defecto') return (await import('./comandos/defecto.js')).USO;
  if (comando === 'vigente') return (await import('./comandos/vigente.js')).USO;
  if (comando === 'mapear-ir') return (await import('./comandos/mapear-ir.js')).USO;
  if (comando === 'medidas') return (await import('./comandos/medidas.js')).USO;
  if (comando === 'versiones') return (await import('./comandos/versiones.js')).USO_VERSIONES;
  if (comando === 'copia') return (await import('./comandos/copia.js')).USO;
  if (comando === 'volver') return (await import('./comandos/versiones.js')).USO_VOLVER;
  if (comando === 'preparar-publicacion') return (await import('./comandos/preparar-publicacion.js')).USO;
  if (comando === 'permitir') return (await import('./comandos/permitir.js')).USO;
  const lineas = TEXTO_USO.split('\n');
  // E1-11: todas las formas de la orden (config show/get/set/validate, guardian probar/evaluar…), no solo la primera
  const esDeLaOrden = (/** @type {string} */ l) => l.startsWith(`  fragua ${comando} `) || l.trimEnd() === `  fragua ${comando}`;
  const inicio = lineas.findIndex(esDeLaOrden);
  if (inicio === -1) return null;
  const bloque = [];
  for (let i = inicio; i < lineas.length; i++) {
    if (!esDeLaOrden(lineas[i])) continue;
    bloque.push(lineas[i]);
    for (let j = i + 1; j < lineas.length && lineas[j].trim() !== '' && !/^  fragua /.test(lineas[j]); j++) bloque.push(lineas[j]);
  }
  if (comando === 'init') {
    const o = lineas.findIndex((l) => l.startsWith('  Opciones de init/update'));
    for (let i = o; o !== -1 && i < lineas.length && lineas[i].trim() !== '' && (i === o || !/^  fragua /.test(lineas[i])); i++) bloque.push(lineas[i]);
  }
  return `Uso:\n${bloque.join('\n')}`;
}

/** Lo que se puede hacer dentro de la copia de Fragua: mirar y comprobar el código. Lo demás usa un `.sdd/` que allí no cuenta (ADR-100). */
const EN_LA_COPIA = ["comprobar", "verificar", "abrir", "copia", "doctor", "guardian", "esquema", "ruta-paquete", "--version", "-v", "--help", "-h", "help", "ayuda"];
/** De `fragua verificar`, lo que trata del trabajo entero y no del código. */
const DEL_PROYECTO = ["--comprobar-aprobaciones", "--informe-entrega", "--pantalla-vista"];

/** La carpeta de `--cwd`, o la actual. @param {string[]} args */
function carpetaPedida(args) {
  const i = args.findIndex((a) => a === "--cwd" || a.startsWith("--cwd="));
  return resolve((i === -1 ? undefined : args[i].includes("=") ? args[i].slice(6) : args[i + 1]) ?? ".");
}

/** Si se cortó un `fragua volver`, deja los archivos como estaban antes. false: siguen a medias. @param {string[]} args */
async function sinVueltaAMedias(args) {
  const { codigoOProyecto } = await import("../core/copia/raiz.js");
  const carpeta = codigoOProyecto(carpetaPedida(args));
  if (!existsSync(join(carpeta, ".sdd", "versiones", "en-curso.json"))) return true;
  try { return (await import("./comandos/versiones.js")).avisarDeVueltaCortada(carpeta, (t) => console.error(t)); } catch (e) { console.error(`⚠  ${e instanceof Error ? e.message : e}`); return false; }
}

/** Con una copia abierta, mirar la carpeta no mira lo que construyó Fragua: se dice, por stderr. @param {string[]} args */
async function avisarDeOtraCopia(args) {
  const { codigoOProyecto, mismaCarpeta } = await import("../core/copia/raiz.js");
  const carpeta = carpetaPedida(args);
  const codigo = codigoOProyecto(carpeta);
  if (!mismaCarpeta(codigo, carpeta)) console.error(`⚠  Esto mira tu carpeta. Lo que Fragua está construyendo está en la copia: ${args[0] === "defecto" ? "si el arreglo está allí, tráelo antes con fragua copia traer" : `fragua ${args[0]} --cwd "${codigo}"`}`);
}

/** Comprobar cuando el asistente termina: la persona lo confirma antes de tocar nada. false: no sigue. @param {string[]} args @param {boolean} global */
async function pedirAlTerminar(args, global) {
  const poner = args.includes("--comprobar-al-terminar");
  const quitar = args.includes("--sin-comprobar-al-terminar");
  const sinAislar = args.includes("--sin-aislar");
  if (!poner && !quitar && !sinAislar) return true;
  let no = null;
  if (poner && quitar) no = "--comprobar-al-terminar y --sin-comprobar-al-terminar se excluyen: elige una.";
  else if (sinAislar && !poner) no = "--sin-aislar aquí solo acompaña a --comprobar-al-terminar.";
  else if (global) no = "comprobar al terminar se activa por proyecto: quita --global.";
  else if (poner) no = await (await import("./comandos/al-terminar.js")).pedirActivacion({ sinAislar });
  if (no !== null) { console.error(`✗ No se ha hecho nada: ${no}`); process.exitCode = 1; }
  return no === null;
}
/** @param {string[]} args */
async function cambiarAlTerminar(args) {
  if (!args.includes("--comprobar-al-terminar") && !args.includes("--sin-comprobar-al-terminar")) return;
  const { activar, desactivar } = await import("./comandos/al-terminar.js");
  const { herramientasDelProyecto } = await import("./comandos/instalar.js");
  process.exitCode = args.includes("--comprobar-al-terminar") ? await activar({ sinAislar: args.includes("--sin-aislar"), claves: herramientasDelProyecto() }) : desactivar();
}

async function main() {
  const args    = process.argv.slice(2);
  const comando = args[0];

  // `--help` / `-h` con subcomando muestra su ayuda y no ejecuta nada (antes `init --help` instalaba).
  // run y resume lo gestionan ellos; integraciones, su propio módulo.
  if (comando && !comando.startsWith('-') && (args.includes('--help') || args.includes('-h')) && !['run', 'resume', 'integraciones'].includes(comando)) {
    const ayuda = await ayudaDe(comando);
    if (ayuda) { console.log(ayuda); return; }
    // E1-11: una orden sin ayuda propia (las internas) tampoco se ejecuta al pedir ayuda
    console.log(`fragua ${comando}: orden interna, sin ayuda propia. No se ha ejecutado. Las órdenes de uso normal: fragua --help`);
    return;
  }
  // Una vuelta cortada se deshace antes de nada; el aviso va por stderr para no ensuciar una salida JSON
  if (comando !== "versiones" && comando !== "volver" && !(await sinVueltaAMedias(args)) && ["run", "resume", "preparar-publicacion"].includes(String(comando))) { process.exitCode = 1; return; }
  if (comando !== undefined && (!EN_LA_COPIA.includes(comando) || args.some((a) => DEL_PROYECTO.includes(a)))) {
    const { ErrorCopia, fichaDeLaCarpeta, textoDentroDeLaCopia } = await import("../core/copia/raiz.js");
    try {
      const dentro = fichaDeLaCarpeta(process.cwd()) ?? fichaDeLaCarpeta(carpetaPedida(args));
      if (dentro) error(textoDentroDeLaCopia(dentro));
    } catch (e) { if (e instanceof ErrorCopia) error(e.message); throw e; }
  }
  if (comando === "verificar" || comando === "comprobar" || (comando === "defecto" && args[1] === "cerrar")) await avisarDeOtraCopia(args);
  // Una opción mal escrita detiene la orden antes de hacer nada
  const desconocido = comando !== undefined && compruebaOpciones(comando) ? argumentoDesconocido(args.slice(1), comando) : null;
  if (desconocido !== null) {
    if (comando !== "init") error(`fragua ${comando} no conoce «${desconocido}». No se ha hecho nada.\n  Qué hacer: lo que admite está en fragua ${comando} --help.`);
    error(`fragua init no conoce «${desconocido}». No se ha escrito nada.\n  Qué hacer: revisa cómo está escrito; lo que admite está en fragua init --help.`, CODIGOS_SALIDA_MODO.CONFIGURACION);
  }

  const global  = args.includes("--global") || args.includes("-g");
  const guided  = args.includes("--guided");
  const withUi  = args.includes("--ui");
  const presetIdx = args.findIndex(a => a === "--preset" || a.startsWith("--preset="));
  // La opción sin valor llega como "" (no como «no pedida»): init la rechaza antes de escribir nada
  const preset  = presetIdx !== -1
    ? (args[presetIdx].includes("=") ? args[presetIdx].split("=").slice(1).join("=") : (args[presetIdx + 1] ?? ""))
    : null;
  const templateIdx = args.findIndex(a => a === "--template" || a.startsWith("--template="));
  const template = templateIdx !== -1
    ? (args[templateIdx].includes("=") ? args[templateIdx].split("=").slice(1).join("=") : (args[templateIdx + 1] ?? ""))
    : null;

  const valorDe = (nombre) => {
    const i = args.findIndex((a) => a === nombre || a.startsWith(nombre + "="));
    return i === -1 ? null : (args[i].includes("=") ? args[i].split("=").slice(1).join("=") : (args[i + 1] ?? ""));
  };
  OPCIONES_INSTALACION.integracion = valorDe("--integracion");
  OPCIONES_INSTALACION.perfil = valorDe("--perfil");
  OPCIONES_INSTALACION.carpetaSkills = valorDe("--carpeta-skills");
  OPCIONES_INSTALACION.conHooks = args.includes("--con-hooks");
  OPCIONES_INSTALACION.sinHooks = args.includes("--sin-hooks");
  OPCIONES_INSTALACION.conMcp = args.includes("--con-mcp");
  OPCIONES_INSTALACION.detalle = args.includes("--detalle");
  OPCIONES_INSTALACION.modo = valorDe("--modo");
  OPCIONES_INSTALACION.persona = valorDe("--persona");
  OPCIONES_INSTALACION.ruta = valorDe("--ruta");

  switch (comando) {
    case "init":
      if (!(await pedirAlTerminar(args, global))) break;
      await cmdInit(global, guided, withUi, preset, template);
      if (!global && !guided && !process.exitCode) await decirRuta(); // el asistente ya la dice en su resumen
      if (!process.exitCode) await cambiarAlTerminar(args);
      break;
    case "update":
      if (args.some((a) => a === "--comprobar-al-terminar" || a === "--sin-comprobar-al-terminar")) {
        if (await pedirAlTerminar(args, global)) await cambiarAlTerminar(args); // solo eso: no actualiza lo demás
        break;
      }
      cmdUpdate(global);
      break;
    case "desinstalar":
      process.exitCode = await (await import("./comandos/desinstalar.js")).cmdDesinstalar(args.slice(1));
      break;
    case "permitir":
      process.exitCode = await (await import("./comandos/permitir.js")).cmdPermitir(args.slice(1));
      break;
    case "doctor":
      await decirRuta(); // antes del informe: sus apartados no cambian
      await cmdDoctor(args.slice(1));
      break;
    case "guardian":
      process.exitCode = await (await import("./comandos/guardian.js")).cmdGuardian(args.slice(1));
      break;
    case "memoria":
      process.exitCode = (await import("./comandos/guardian.js")).cmdMemoria(args.slice(1));
      break;
    case "indice":
      process.exitCode = (await import("./comandos/guardian.js")).cmdIndice(args.slice(1));
      break;
    case "esquema":
      process.exitCode = (await import("./esquema.js")).cmdEsquema(args.slice(1));
      break;
    case "config":
      if (!(await configDeRuta(args.slice(1)))) await cmdConfig(args.slice(1));
      break;
    case "ui":
      cmdUi(args.slice(1)).catch(e => error(e.message));
      break;
    case "abrir":
      process.exitCode = await (await import("./comandos/abrir.js")).cmdAbrir(args.slice(1));
      break;
    case "ejemplos":
      process.exitCode = await (await import("./comandos/ejemplos.js")).cmdEjemplos(args.slice(1));
      break;
    case "pedido":
      process.exitCode = await (await import("./comandos/pedido.js")).cmdPedido(args.slice(1));
      break;
    case "defecto": {
      const eleccionDeLaSpec = args.includes("--sin-aislar") ? (await import("./comandos/eleccion-de-la-spec.js")).eleccionDeLaSpec : undefined;
      process.exitCode = await (await import("./comandos/defecto.js")).cmdDefecto(args.slice(1), { eleccionDeLaSpec });
      break;
    }
    case "vigente":
      process.exitCode = (await import("./comandos/vigente.js")).cmdVigente(args.slice(1));
      break;
    case "logs":
      cmdLogs(args.slice(1));
      break;
    case "dora": {
      // Carga perezosa: lee el registro de despliegues y las fechas de git; sin red ni modelo (spec 2026-12-05-metricas-dora-con-datos-propios)
      const { cmdDora } = await import("./comandos/dora.js");
      process.exitCode = cmdDora(args.slice(1));
      break;
    }
    case "export":
      import("./export.js").then(({ cmdExport }) => cmdExport(args.slice(1))).catch(e => error(e.message));
      break;
    case "import":
      import("./import.js").then(({ cmdImport }) => cmdImport(args.slice(1))).catch(e => error(e.message));
      break;
    case "status":
    case "step":
    case "state":
    case "validate":
    case "reset":
      import("./runner.js").then(({ runForgeCommand }) => runForgeCommand(comando, args.slice(1))).catch(e => error(e.message));
      break;
    case "dispatch":
      import("./dispatch.js").then(({ cmdDispatch }) => cmdDispatch(args.slice(1))).catch(e => error(e.message));
      break;
    case "adapters":
      import("./dispatch.js").then(({ cmdAdapters }) => cmdAdapters()).catch(e => error(e.message));
      break;
    case "decisions":
      import("./decisions.js").then(({ cmdDecisions }) => cmdDecisions(args.slice(1))).catch(e => error(e.message));
      break;
    case "aprobar":
      await cmdAprobar(args.slice(1));
      break;
    case "integraciones": {
      // Carga perezosa: solo quien invoca este comando importa el paquete de integraciones (HU-005)
      const { cmdIntegraciones } = await import("./integraciones.js");
      await cmdIntegraciones(args.slice(1));
      break;
    }
    case "verificar": {
      // Carga perezosa: sin modelo, sin proveedores ni integraciones (spec 2026-10-13-verificar-sin-modelo)
      const { cmdVerificar } = await import("./verificar.js");
      const persona = args.includes("--pantalla-vista") ? { confirmar: (await import("./comandos/confirmar-persona.js")).confirmarEnTerminal } : undefined;
      process.exitCode = await cmdVerificar(args.slice(1), { persona });
      break;
    }
    case "comprobar": {
      // El gancho de fin de turno de la herramienta: solo hace algo si una persona lo activó aquí
      if (args.includes("--al-terminar")) { process.exitCode = await (await import("./comandos/al-terminar.js")).cmdAlTerminar(args.slice(1)); break; }
      const { cmdComprobar } = await import("./verificar.js");
      const eleccionDeLaSpec = args.includes("--sin-aislar") ? (await import("./comandos/eleccion-de-la-spec.js")).eleccionDeLaSpec : undefined;
      process.exitCode = await cmdComprobar(args.slice(1), { eleccionDeLaSpec });
      break;
    }
    case "comprobar-sitio": {
      // Carga perezosa: lee archivos del sitio; sin modelo, sin red, sin ejecutar nada (spec 2026-11-29-camino-ligero-sitio-estatico)
      const { cmdComprobarSitio } = await import("./comandos/comprobar-sitio.js");
      const persona = args.some((a) => a.startsWith("--marcar") || a.startsWith("--responder")) ? await import("./comandos/confirmar-persona.js") : undefined;
      process.exitCode = await cmdComprobarSitio(args.slice(1), { confirmar: persona?.confirmarEnTerminal, leerLinea: persona?.preguntarEnTerminal });
      break;
    }
    case "versiones":
      process.exitCode = await (await import("./comandos/versiones.js")).cmdVersiones(args.slice(1));
      break;
    case "copia": {
      const { confirmarEnTerminal } = await import("./comandos/confirmar-persona.js");
      process.exitCode = await (await import("./comandos/copia.js")).cmdCopia(args.slice(1), { confirmar: confirmarEnTerminal });
      break;
    }
    case "volver": {
      const { confirmarEnTerminal } = await import("./comandos/confirmar-persona.js");
      process.exitCode = await (await import("./comandos/versiones.js")).cmdVolver(args.slice(1), { confirmar: confirmarEnTerminal });
      break;
    }
    case "preparar-publicacion":
      process.exitCode = (await import("./comandos/preparar-publicacion.js")).cmdPrepararPublicacion(args.slice(1));
      break;
    case "diseno": {
      // Carga perezosa: solo lee .sdd/diseno/ (y src/ para el microtexto); sin modelo, sin red, sin ejecutar nada (estudio de diseño 340, D2-B7)
      const { cmdDiseno } = await import("./comandos/diseno-comprobar.js");
      process.exitCode = await cmdDiseno(args.slice(1));
      break;
    }
    case "mapear-ir": {
      // Carga perezosa: solo lee .sdd/ir.json y .sdd/product-design.json y escribe .sdd/spec-draft.json (spec 2026-12-01-agnosticismo-defectos-pequenos)
      const { cmdMapearIr } = await import("./comandos/mapear-ir.js");
      process.exitCode = cmdMapearIr(args.slice(1));
      break;
    }
    case "api": {
      // API HTTP local con token (spec 2026-10-03-api-http). Por stdout sale una sola línea JSON con la URL y el token.
      const valor = (flag) => { const i = args.indexOf(flag); return i !== -1 && args[i + 1] ? args[i + 1] : undefined; };
      const { crearServidorApi } = await import("../core/api/servidor.js");
      const api = crearServidorApi({ cwd: valor("--cwd") ?? process.cwd(), token: leerVariable('API_TOKEN') || undefined });
      const { url } = await api.escuchar(valor("--port") === undefined ? 3002 : Number(valor("--port")));
      console.log(JSON.stringify({ url, token: api.token }));
      process.stderr.write(`Fragua API en ${url}. Envía el token en la cabecera "Authorization: Bearer ...". Ctrl+C para parar.\n`);
      await new Promise((resolver) => { process.on("SIGINT", resolver); process.on("SIGTERM", resolver); });
      await api.cerrar();
      break;
    }
    case "medidas": {
      // E6-05: solo lee los registros locales; sin red ni modelo
      const { cmdMedidas } = await import("./comandos/medidas.js");
      process.exitCode = cmdMedidas(args.slice(1));
      break;
    }
    case "mantenimiento": {
      // Señales objetivas del registro de eventos -> borradores de idea (core/mantenimiento.js). No despliega ni corrige.
      const { detectarSenales, leerEventosDe, escribirBorradores } = await import("../core/mantenimiento.js");
      let senales;
      try { senales = detectarSenales(leerEventosDe(process.cwd())); } catch (e) {
        console.error(`No se pudo leer el registro de eventos: ${e instanceof Error ? e.message : String(e)}`);
        process.exit(2);
      }
      const creados = args.includes("--escribir") ? escribirBorradores(process.cwd(), senales, new Date().toISOString()) : [];
      if (args.includes("--json")) {
        console.log(JSON.stringify({ senales, borradores: creados }, null, 2));
      } else if (senales.length === 0) {
        console.log("Sin señales de mantenimiento.");
      } else {
        for (const s of senales) console.log(`- ${s.tipo}: ${s.detalle}`);
        console.log(creados.length > 0 ? `Borradores creados:\n${creados.map((c) => `  ${c}`).join("\n")}` : args.includes("--escribir") ? "Sin borradores nuevos: cada señal ya tiene el suyo en .sdd/mantenimiento/ideas/." : "Usa --escribir para dejar un borrador por señal en .sdd/mantenimiento/ideas/.");
      }
      process.exitCode = senales.length > 0 ? 1 : 0;
      break;
    }
    case "probar-modelo": {
      // Prueba mínima del ciclo con un modelo real y un tope de gasto bajo (ver core/probar-modelo.js)
      const valor = (flag) => { const i = args.indexOf(flag); return i !== -1 && args[i + 1] ? args[i + 1] : undefined; };
      const { probarModelo, textoDelInforme } = await import("../core/probar-modelo.js");
      const informe = await probarModelo({
        tope: valor("--tope") === undefined ? undefined : Number(valor("--tope")),
        conservar: args.includes("--conservar"),
      });
      console.log(textoDelInforme(informe));
      process.exit(informe.ok ? 0 : informe.motivoNoEjecutada ? 2 : 1);
      break;
    }
    case "mcp": {
      // Servidor MCP por stdin/stdout: nada más que mensajes del protocolo debe salir por stdout
      // Un argumento mal escrito no arranca el servidor: antes se ignoraba y se exponía el perfil por defecto (completo)
      const { leerArgumentosMcp } = await import("../core/mcp/argumentos.js");
      const a = leerArgumentosMcp(args.slice(1));
      if (a.ok === false) { process.stderr.write(`[fragua mcp] ${a.error}\n`); process.exitCode = 1; break; }
      try {
        if (a.transporte === "http") {
          // Streamable HTTP sin sesiones, solo perfil verificacion, en 127.0.0.1 salvo --host (specs 2026-12-02-mcp-http y mcp-desplegable)
          const { crearServidorMcpHttp, RUTA } = await import("../core/mcp/transporte-http.js");
          const s = await crearServidorMcpHttp({
            cwd: a.cwd ?? process.cwd(), perfil: a.perfil, host: a.host, hostsPermitidos: a.hostsPermitidos, origenesPermitidos: a.origenesPermitidos,
            ...(a.port !== undefined ? { port: a.port } : {}),
          });
          // Expuesto, el secreto es el que puso la persona y NO se imprime: en un servicio acabaría en el registro
          const arranque = s.expuesto ? { url: `${s.url}${RUTA}`, expuesto: true, interfaz: s.interfaz, hosts: s.hosts } : { url: `${s.url}${RUTA}`, token: s.token };
          process.stdout.write(JSON.stringify(arranque) + "\n");
          const aviso = s.expuesto ? ` EXPUESTO (escucha en ${s.interfaz}): no hay TLS propio ni OAuth, pon delante un proxy TLS. El secreto es el de FRAGUA_MCP_TOKEN.` : "";
          process.stderr.write(`[fragua mcp] Streamable HTTP (perfil verificacion) en ${s.url}${RUTA}.${aviso} Envía el secreto en "Authorization: Bearer ...". Ctrl+C para parar.\n`);
          await new Promise((resolver) => { for (const senal of ["SIGINT", "SIGTERM"]) process.once(senal, () => resolver(undefined)); });
          await s.cerrar();
          break;
        }
        const { iniciarServidor } = await import("../core/mcp/servidor.js");
        await iniciarServidor({ cwd: a.cwd, perfil: a.perfil });
      } catch (e) {
        process.stderr.write(`[fragua mcp] ${e instanceof Error ? e.message : e}\n`);
        process.exitCode = 1;
      }
      break;
    }
    case "adr": {
      // fragua adr <raíz> <glob> [--update-ledger]: busca ADRs en el código. Los comandos y skills del plugin
      // llaman a esto en lugar de a una ruta relativa que no existe en el proyecto del usuario.
      const { spawnSync } = await import("node:child_process");
      const script = fileURLToPath(new URL("../utils/adr-parser.js", import.meta.url));
      const r = spawnSync(process.execPath, [script, ...args.slice(1)], { stdio: "inherit" });
      process.exit(r.status ?? 1);
      break;
    }
    case "run":
    case "resume": {
      if (args.includes("--help") || args.includes("-h")) { uso(); break; }
      // Paradas previas al ciclo, sin modelo (D2-06); ni --force las salta
      const i = args.findIndex((a) => a === "--cwd" || a.startsWith("--cwd="));
      const carpeta = i === -1 ? undefined : args[i].includes("=") ? args[i].slice(6) : args[i + 1];
      const { comprobarArranque, textoDeArranque } = await import("../core/arranque.js");
      const proyecto = carpeta ?? process.cwd();
      let parada = textoDeArranque(proyecto);
      const { hablaClaro, textoDeParada } = await import("../core/salida-guiada.js");
      if (parada && hablaClaro(proyecto, args.includes("--detalle") || args.includes("--force"))) {
        const [primera] = comprobarArranque(proyecto);
        parada = textoDeParada({ claro: true, codigo: primera.codigo, mensaje: parada.replace(/^[^\n]*\n/, "") });
      }
      if (parada) { console.error(parada); process.exitCode = 1; break; }
      const { main: engineMain } = await import("../core/engine-cli.js");
      process.argv = [process.argv[0], process.argv[1], comando, ...args.slice(1)];
      await engineMain();
      break;
    }
    case "ruta-paquete":
      // Carpeta del paquete instalado: lo que usan las skills y los comandos de las herramientas que no exponen una variable propia
      console.log(PLUGIN_DIR.replaceAll(String.fromCharCode(92), "/"));
      break;
    case "--version":
    case "-v":
      console.log(pluginVersion());
      break;
    case "--help":
    case "-h":
    case "help":
    case "ayuda":
      await cmdAyuda(args.slice(1));
      break;
    case undefined:
      await cmdSiguiente();
      break;
    default:
      {
        const conocidas = [...new Set([...TEXTO_USO.matchAll(/^ {2}fragua ([a-z][a-z-]*)/gm)].map((m) => m[1]))];
        error(await (await import("./comandos/orden-desconocida.js")).mensajeDeOrdenDesconocida(comando, conocidas));
      }
  }
}

// Quien lee puede cerrar antes de tiempo (`fragua doctor | head`): no es un fallo. La orden acaba, con su propio código de salida.
// En `mcp` sí lo es: sin nadie que lea, el servidor sobra.
if (process.argv[2] !== "mcp") for (const salida of [process.stdout, process.stderr]) salida.on("error", (/** @type {NodeJS.ErrnoException} */ e) => { if (e.code !== "EPIPE") throw e; });

main();

