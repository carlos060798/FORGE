/* ============================================================
   Fragua Docs — datos v5.0.0-beta.4 (bilingüe ES/EN)
   Actualizado: 2026-12-31. Resumen de la documentación del repositorio:
   si algo difiere de docs/ESTADO-ACTUAL.md, manda ese documento. Este sitio
   no viaja en el paquete y la fase que lo generaría desde docs/ no se hizo.
   ============================================================ */

const UI = {
  es: {
    brand_tag: "v5.0.0-beta.4",
    search_placeholder: "Buscar…",
    search_input_placeholder: "Buscar en la documentación…",
    search_navigate: "navegar",
    search_open: "abrir",
    search_close: "cerrar",
    footer_text: "Fragua (antes FORGE) v5.0.0-beta.4 · beta pública experimental · MIT License",
    search_no_results: "Sin resultados",
    groups: {
      start: "Empezar",
      overview: "El framework",
      technical: "Arquitectura",
      operate: "Operación",
      extend: "Extensibilidad"
    }
  },
  en: {
    brand_tag: "v5.0.0-beta.4",
    search_placeholder: "Search…",
    search_input_placeholder: "Search the docs…",
    search_navigate: "navigate",
    search_open: "open",
    search_close: "close",
    footer_text: "Fragua (formerly FORGE) v5.0.0-beta.4 · public experimental beta · MIT License",
    search_no_results: "No results",
    groups: {
      start: "Start",
      overview: "The framework",
      technical: "Architecture",
      operate: "Operation",
      extend: "Extensibility"
    }
  }
};

const GROUP_ORDER = ["start", "overview", "technical", "operate", "extend"];

/* Diagramas en SVG, sin librerías: los colores salen del tema (styles.css). */
const DIAGRAMAS = {
  camino: {
    es: `<div class="diagrama" tabindex="0" role="group" aria-label="El camino de una idea: contar, acordar, firmar, construir y comprobar"><svg viewBox="0 0 860 250" role="img" aria-label="El camino de una idea: contar, acordar, firmar, construir y comprobar"><defs><marker id="f1058036365" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path class="d-pt " d="M0 0L10 5L0 10z"/></marker><marker id="f1058036365mal" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path class="d-pt mal" d="M0 0L10 5L0 10z"/></marker><marker id="f1058036365bien" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path class="d-pt bien" d="M0 0L10 5L0 10z"/></marker></defs><rect class="d-caja " x="10" y="70" width="148" height="86" rx="9"/><text class="d-tit" x="84" y="100.5" text-anchor="middle">1 · Contar</text><text class="d-sub" x="84" y="117.5" text-anchor="middle">CHAT</text><text class="d-sub" x="84" y="134.5" text-anchor="middle">/forge «tu idea»</text><path class="d-fl " d="M158 113H180" marker-end="url(#f1058036365)"/><rect class="d-caja " x="182" y="70" width="148" height="86" rx="9"/><text class="d-tit" x="256" y="100.5" text-anchor="middle">2 · Acordar</text><text class="d-sub" x="256" y="117.5" text-anchor="middle">CHAT</text><text class="d-sub" x="256" y="134.5" text-anchor="middle">spec, plan y tareas</text><path class="d-fl " d="M330 113H352" marker-end="url(#f1058036365)"/><rect class="d-caja persona" x="354" y="70" width="148" height="86" rx="9"/><text class="d-tit" x="428" y="100.5" text-anchor="middle">3 · Firmar</text><text class="d-sub" x="428" y="117.5" text-anchor="middle">TERMINAL</text><text class="d-sub" x="428" y="134.5" text-anchor="middle">fragua aprobar spec</text><path class="d-fl " d="M502 113H524" marker-end="url(#f1058036365)"/><rect class="d-caja motor" x="526" y="70" width="148" height="86" rx="9"/><text class="d-tit" x="600" y="100.5" text-anchor="middle">4 · Construir</text><text class="d-sub" x="600" y="117.5" text-anchor="middle">MOTOR</text><text class="d-sub" x="600" y="134.5" text-anchor="middle">fragua run</text><path class="d-fl " d="M674 113H696" marker-end="url(#f1058036365)"/><rect class="d-caja bien" x="698" y="70" width="148" height="86" rx="9"/><text class="d-tit" x="772" y="100.5" text-anchor="middle">5 · Comprobar</text><text class="d-sub" x="772" y="117.5" text-anchor="middle">TERMINAL</text><text class="d-sub" x="772" y="134.5" text-anchor="middle">pedido · verificar</text><path class="d-fl " d="M428 156V205H256V158" marker-end="url(#f1058036365)"/><text class="d-et " x="342" y="224" text-anchor="middle">cambia lo acordado: se firma de nuevo</text><path class="d-fl " d="M600 70V32H428V68" marker-end="url(#f1058036365)"/><text class="d-et " x="514" y="24" text-anchor="middle">se detiene y te pregunta</text></svg></div>`,
    en: `<div class="diagrama" tabindex="0" role="group" aria-label="The path of an idea: tell, agree, sign, build and check"><svg viewBox="0 0 860 250" role="img" aria-label="The path of an idea: tell, agree, sign, build and check"><defs><marker id="f1058036365" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path class="d-pt " d="M0 0L10 5L0 10z"/></marker><marker id="f1058036365mal" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path class="d-pt mal" d="M0 0L10 5L0 10z"/></marker><marker id="f1058036365bien" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path class="d-pt bien" d="M0 0L10 5L0 10z"/></marker></defs><rect class="d-caja " x="10" y="70" width="148" height="86" rx="9"/><text class="d-tit" x="84" y="100.5" text-anchor="middle">1 · Tell</text><text class="d-sub" x="84" y="117.5" text-anchor="middle">CHAT</text><text class="d-sub" x="84" y="134.5" text-anchor="middle">/forge "your idea"</text><path class="d-fl " d="M158 113H180" marker-end="url(#f1058036365)"/><rect class="d-caja " x="182" y="70" width="148" height="86" rx="9"/><text class="d-tit" x="256" y="100.5" text-anchor="middle">2 · Agree</text><text class="d-sub" x="256" y="117.5" text-anchor="middle">CHAT</text><text class="d-sub" x="256" y="134.5" text-anchor="middle">spec, plan and tasks</text><path class="d-fl " d="M330 113H352" marker-end="url(#f1058036365)"/><rect class="d-caja persona" x="354" y="70" width="148" height="86" rx="9"/><text class="d-tit" x="428" y="100.5" text-anchor="middle">3 · Sign</text><text class="d-sub" x="428" y="117.5" text-anchor="middle">TERMINAL</text><text class="d-sub" x="428" y="134.5" text-anchor="middle">fragua aprobar spec</text><path class="d-fl " d="M502 113H524" marker-end="url(#f1058036365)"/><rect class="d-caja motor" x="526" y="70" width="148" height="86" rx="9"/><text class="d-tit" x="600" y="100.5" text-anchor="middle">4 · Build</text><text class="d-sub" x="600" y="117.5" text-anchor="middle">ENGINE</text><text class="d-sub" x="600" y="134.5" text-anchor="middle">fragua run</text><path class="d-fl " d="M674 113H696" marker-end="url(#f1058036365)"/><rect class="d-caja bien" x="698" y="70" width="148" height="86" rx="9"/><text class="d-tit" x="772" y="100.5" text-anchor="middle">5 · Check</text><text class="d-sub" x="772" y="117.5" text-anchor="middle">TERMINAL</text><text class="d-sub" x="772" y="134.5" text-anchor="middle">pedido · verificar</text><path class="d-fl " d="M428 156V205H256V158" marker-end="url(#f1058036365)"/><text class="d-et " x="342" y="224" text-anchor="middle">the agreement changes: sign again</text><path class="d-fl " d="M600 70V32H428V68" marker-end="url(#f1058036365)"/><text class="d-et " x="514" y="24" text-anchor="middle">it stops and asks you</text></svg></div>`
  },
  contexto: {
    es: `<div class="diagrama" tabindex="0" role="group" aria-label="Quién habla con quién: persona, asistente, Fragua, modelo y contenedor"><svg viewBox="0 0 860 430" role="img" aria-label="Quién habla con quién: persona, asistente, Fragua, modelo y contenedor"><defs><marker id="f1831271870" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path class="d-pt " d="M0 0L10 5L0 10z"/></marker><marker id="f1831271870mal" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path class="d-pt mal" d="M0 0L10 5L0 10z"/></marker><marker id="f1831271870bien" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path class="d-pt bien" d="M0 0L10 5L0 10z"/></marker></defs><rect class="d-zona" x="20" y="100" width="300" height="220" rx="12"/><text class="d-zt" x="34" y="120">Tu asistente de código</text><rect class="d-zona" x="400" y="100" width="240" height="220" rx="12"/><text class="d-zt" x="414" y="120">Fragua, en tu equipo</text><rect class="d-caja persona" x="330" y="14" width="170" height="50" rx="9"/><text class="d-tit" x="415" y="35" text-anchor="middle">Persona</text><text class="d-sub" x="415" y="52" text-anchor="middle">cuenta, firma y decide</text><rect class="d-caja " x="45" y="140" width="250" height="58" rx="9"/><text class="d-tit" x="170" y="165" text-anchor="middle">Chat</text><text class="d-sub" x="170" y="182" text-anchor="middle">comandos, skills y agentes</text><rect class="d-caja " x="45" y="240" width="250" height="58" rx="9"/><text class="d-tit" x="170" y="265" text-anchor="middle">Guardián</text><text class="d-sub" x="170" y="282" text-anchor="middle">intenta frenar lo peligroso</text><rect class="d-caja motor" x="425" y="140" width="190" height="58" rx="9"/><text class="d-tit" x="520" y="165" text-anchor="middle">fragua run</text><text class="d-sub" x="520" y="182" text-anchor="middle">ciclo verificado</text><rect class="d-caja motor" x="425" y="240" width="190" height="58" rx="9"/><text class="d-tit" x="520" y="265" text-anchor="middle">comprobar · verificar</text><text class="d-sub" x="520" y="282" text-anchor="middle">sin ningún modelo</text><rect class="d-caja " x="700" y="140" width="150" height="58" rx="9"/><text class="d-tit" x="775" y="165" text-anchor="middle">Modelo</text><text class="d-sub" x="775" y="182" text-anchor="middle">API, local, plan</text><rect class="d-caja " x="700" y="240" width="150" height="58" rx="9"/><text class="d-tit" x="775" y="265" text-anchor="middle">Contenedor</text><text class="d-sub" x="775" y="282" text-anchor="middle">Docker, sin red</text><rect class="d-caja dato" x="230" y="360" width="280" height="54" rx="9"/><text class="d-tit" x="370" y="383" text-anchor="middle">.sdd/ en tu proyecto</text><text class="d-sub" x="370" y="400" text-anchor="middle">spec, firmas, estado y registro</text><path class="d-fl " d="M330 40H170V138" marker-end="url(#f1831271870)"/><text class="d-et " x="205" y="32" text-anchor="middle">la idea</text><path class="d-fl " d="M500 40H590V138" marker-end="url(#f1831271870)"/><text class="d-et " x="600" y="70" text-anchor="start">la firma</text><path class="d-fl " d="M170 198V238" marker-end="url(#f1831271870)"/><path class="d-fl " d="M170 298V387H228" marker-end="url(#f1831271870)"/><text class="d-et " x="180" y="345" text-anchor="start">escribe</text><path class="d-fl " d="M615 162H698" marker-end="url(#f1831271870)"/><text class="d-et " x="657" y="154" text-anchor="middle">pide</text><path class="d-fl " d="M615 185L698 252" marker-end="url(#f1831271870)"/><text class="d-et " x="676" y="216" text-anchor="middle">prueba</text><path class="d-fl " d="M615 272H698" marker-end="url(#f1831271870)"/><path class="d-fl " d="M425 170H362V358" marker-end="url(#f1831271870)"/><text class="d-et " x="370" y="345" text-anchor="start">estado</text></svg></div>`,
    en: `<div class="diagrama" tabindex="0" role="group" aria-label="Who talks to whom: person, assistant, Fragua, model and container"><svg viewBox="0 0 860 430" role="img" aria-label="Who talks to whom: person, assistant, Fragua, model and container"><defs><marker id="f1831271870" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path class="d-pt " d="M0 0L10 5L0 10z"/></marker><marker id="f1831271870mal" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path class="d-pt mal" d="M0 0L10 5L0 10z"/></marker><marker id="f1831271870bien" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path class="d-pt bien" d="M0 0L10 5L0 10z"/></marker></defs><rect class="d-zona" x="20" y="100" width="300" height="220" rx="12"/><text class="d-zt" x="34" y="120">Your coding assistant</text><rect class="d-zona" x="400" y="100" width="240" height="220" rx="12"/><text class="d-zt" x="414" y="120">Fragua, on your computer</text><rect class="d-caja persona" x="330" y="14" width="170" height="50" rx="9"/><text class="d-tit" x="415" y="35" text-anchor="middle">Person</text><text class="d-sub" x="415" y="52" text-anchor="middle">tells, signs, decides</text><rect class="d-caja " x="45" y="140" width="250" height="58" rx="9"/><text class="d-tit" x="170" y="165" text-anchor="middle">Chat</text><text class="d-sub" x="170" y="182" text-anchor="middle">commands, skills and agents</text><rect class="d-caja " x="45" y="240" width="250" height="58" rx="9"/><text class="d-tit" x="170" y="265" text-anchor="middle">Guard</text><text class="d-sub" x="170" y="282" text-anchor="middle">tries to stop what is dangerous</text><rect class="d-caja motor" x="425" y="140" width="190" height="58" rx="9"/><text class="d-tit" x="520" y="165" text-anchor="middle">fragua run</text><text class="d-sub" x="520" y="182" text-anchor="middle">verified cycle</text><rect class="d-caja motor" x="425" y="240" width="190" height="58" rx="9"/><text class="d-tit" x="520" y="265" text-anchor="middle">comprobar · verificar</text><text class="d-sub" x="520" y="282" text-anchor="middle">no model at all</text><rect class="d-caja " x="700" y="140" width="150" height="58" rx="9"/><text class="d-tit" x="775" y="165" text-anchor="middle">Model</text><text class="d-sub" x="775" y="182" text-anchor="middle">API, local, plan</text><rect class="d-caja " x="700" y="240" width="150" height="58" rx="9"/><text class="d-tit" x="775" y="265" text-anchor="middle">Container</text><text class="d-sub" x="775" y="282" text-anchor="middle">Docker, no network</text><rect class="d-caja dato" x="230" y="360" width="280" height="54" rx="9"/><text class="d-tit" x="370" y="383" text-anchor="middle">.sdd/ in your project</text><text class="d-sub" x="370" y="400" text-anchor="middle">spec, signatures, state and log</text><path class="d-fl " d="M330 40H170V138" marker-end="url(#f1831271870)"/><text class="d-et " x="205" y="32" text-anchor="middle">the idea</text><path class="d-fl " d="M500 40H590V138" marker-end="url(#f1831271870)"/><text class="d-et " x="600" y="70" text-anchor="start">the signature</text><path class="d-fl " d="M170 198V238" marker-end="url(#f1831271870)"/><path class="d-fl " d="M170 298V387H228" marker-end="url(#f1831271870)"/><text class="d-et " x="180" y="345" text-anchor="start">writes</text><path class="d-fl " d="M615 162H698" marker-end="url(#f1831271870)"/><text class="d-et " x="657" y="154" text-anchor="middle">asks</text><path class="d-fl " d="M615 185L698 252" marker-end="url(#f1831271870)"/><text class="d-et " x="676" y="216" text-anchor="middle">tests</text><path class="d-fl " d="M615 272H698" marker-end="url(#f1831271870)"/><path class="d-fl " d="M425 170H362V358" marker-end="url(#f1831271870)"/><text class="d-et " x="370" y="345" text-anchor="start">state</text></svg></div>`
  },
  ciclo: {
    es: `<div class="diagrama" tabindex="0" role="group" aria-label="El ciclo de una tarea: pruebas que fallan, código, ejecución y errores a propósito"><svg viewBox="0 0 860 330" role="img" aria-label="El ciclo de una tarea: pruebas que fallan, código, ejecución y errores a propósito"><defs><marker id="f985231557" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path class="d-pt " d="M0 0L10 5L0 10z"/></marker><marker id="f985231557mal" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path class="d-pt mal" d="M0 0L10 5L0 10z"/></marker><marker id="f985231557bien" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path class="d-pt bien" d="M0 0L10 5L0 10z"/></marker></defs><rect class="d-caja " x="10" y="90" width="120" height="66" rx="9"/><text class="d-tit" x="70" y="119" text-anchor="middle">planner</text><text class="d-sub" x="70" y="136" text-anchor="middle">divide la tarea</text><rect class="d-caja " x="170" y="90" width="130" height="66" rx="9"/><text class="d-tit" x="235" y="119" text-anchor="middle">qa</text><text class="d-sub" x="235" y="136" text-anchor="middle">escribe pruebas</text><rect class="d-caja " x="350" y="90" width="130" height="66" rx="9"/><text class="d-tit" x="415" y="119" text-anchor="middle">coder</text><text class="d-sub" x="415" y="136" text-anchor="middle">implementa</text><rect class="d-caja motor" x="530" y="90" width="130" height="66" rx="9"/><text class="d-tit" x="595" y="119" text-anchor="middle">Ejecución</text><text class="d-sub" x="595" y="136" text-anchor="middle">código de salida</text><rect class="d-caja motor" x="710" y="90" width="140" height="66" rx="9"/><text class="d-tit" x="780" y="119" text-anchor="middle">Mutación</text><text class="d-sub" x="780" y="136" text-anchor="middle">siembra errores</text><path class="d-fl " d="M130 123H168" marker-end="url(#f985231557)"/><path class="d-fl " d="M300 123H348" marker-end="url(#f985231557)"/><text class="d-et " x="324" y="114" text-anchor="middle">fallan</text><path class="d-fl " d="M480 123H528" marker-end="url(#f985231557)"/><path class="d-fl bien" d="M660 123H708" marker-end="url(#f985231557bien)"/><text class="d-et bien" x="684" y="114" text-anchor="middle">pasan</text><path class="d-fl mal" d="M595 90V40H415V88" marker-end="url(#f985231557mal)"/><text class="d-et mal" x="505" y="30" text-anchor="middle">fallan y quedan intentos</text><path class="d-fl bien" d="M780 156V238" marker-end="url(#f985231557bien)"/><text class="d-et bien" x="788" y="190" text-anchor="start">las notan</text><rect class="d-caja bien" x="690" y="240" width="160" height="56" rx="9"/><text class="d-tit" x="770" y="264" text-anchor="middle">Tarea completada</text><text class="d-sub" x="770" y="281" text-anchor="middle">con su registro</text><path class="d-fl " d="M595 156V238" marker-end="url(#f985231557)"/><text class="d-et " x="585" y="200" text-anchor="end">tope, gasto o entorno</text><rect class="d-caja persona" x="470" y="240" width="180" height="56" rx="9"/><text class="d-tit" x="560" y="264" text-anchor="middle">Decide una persona</text><text class="d-sub" x="560" y="281" text-anchor="middle">fragua resume</text></svg></div>`,
    en: `<div class="diagrama" tabindex="0" role="group" aria-label="One task's cycle: failing tests, code, run and planted errors"><svg viewBox="0 0 860 330" role="img" aria-label="One task's cycle: failing tests, code, run and planted errors"><defs><marker id="f985231557" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path class="d-pt " d="M0 0L10 5L0 10z"/></marker><marker id="f985231557mal" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path class="d-pt mal" d="M0 0L10 5L0 10z"/></marker><marker id="f985231557bien" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path class="d-pt bien" d="M0 0L10 5L0 10z"/></marker></defs><rect class="d-caja " x="10" y="90" width="120" height="66" rx="9"/><text class="d-tit" x="70" y="119" text-anchor="middle">planner</text><text class="d-sub" x="70" y="136" text-anchor="middle">splits the task</text><rect class="d-caja " x="170" y="90" width="130" height="66" rx="9"/><text class="d-tit" x="235" y="119" text-anchor="middle">qa</text><text class="d-sub" x="235" y="136" text-anchor="middle">writes tests</text><rect class="d-caja " x="350" y="90" width="130" height="66" rx="9"/><text class="d-tit" x="415" y="119" text-anchor="middle">coder</text><text class="d-sub" x="415" y="136" text-anchor="middle">implements</text><rect class="d-caja motor" x="530" y="90" width="130" height="66" rx="9"/><text class="d-tit" x="595" y="119" text-anchor="middle">Run</text><text class="d-sub" x="595" y="136" text-anchor="middle">exit code</text><rect class="d-caja motor" x="710" y="90" width="140" height="66" rx="9"/><text class="d-tit" x="780" y="119" text-anchor="middle">Mutation</text><text class="d-sub" x="780" y="136" text-anchor="middle">plants errors</text><path class="d-fl " d="M130 123H168" marker-end="url(#f985231557)"/><path class="d-fl " d="M300 123H348" marker-end="url(#f985231557)"/><text class="d-et " x="324" y="114" text-anchor="middle">fail</text><path class="d-fl " d="M480 123H528" marker-end="url(#f985231557)"/><path class="d-fl bien" d="M660 123H708" marker-end="url(#f985231557bien)"/><text class="d-et bien" x="684" y="114" text-anchor="middle">pass</text><path class="d-fl mal" d="M595 90V40H415V88" marker-end="url(#f985231557mal)"/><text class="d-et mal" x="505" y="30" text-anchor="middle">they fail, attempts left</text><path class="d-fl bien" d="M780 156V238" marker-end="url(#f985231557bien)"/><text class="d-et bien" x="788" y="190" text-anchor="start">noticed</text><rect class="d-caja bien" x="690" y="240" width="160" height="56" rx="9"/><text class="d-tit" x="770" y="264" text-anchor="middle">Task completed</text><text class="d-sub" x="770" y="281" text-anchor="middle">with its record</text><path class="d-fl " d="M595 156V238" marker-end="url(#f985231557)"/><text class="d-et " x="585" y="200" text-anchor="end">cap, spending or environment</text><rect class="d-caja persona" x="470" y="240" width="180" height="56" rx="9"/><text class="d-tit" x="560" y="264" text-anchor="middle">A person decides</text><text class="d-sub" x="560" y="281" text-anchor="middle">fragua resume</text></svg></div>`
  },
  puerta: {
    es: `<div class="diagrama" tabindex="0" role="group" aria-label="Lo que propone un modelo y lo que llega al disco"><svg viewBox="0 0 860 250" role="img" aria-label="Lo que propone un modelo y lo que llega al disco"><defs><marker id="f671172546" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path class="d-pt " d="M0 0L10 5L0 10z"/></marker><marker id="f671172546mal" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path class="d-pt mal" d="M0 0L10 5L0 10z"/></marker><marker id="f671172546bien" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path class="d-pt bien" d="M0 0L10 5L0 10z"/></marker></defs><rect class="d-caja " x="10" y="95" width="170" height="62" rx="9"/><text class="d-tit" x="95" y="122" text-anchor="middle">Propuesta</text><text class="d-sub" x="95" y="139" text-anchor="middle">archivos, no órdenes</text><rect class="d-caja motor" x="250" y="95" width="170" height="62" rx="9"/><text class="d-tit" x="335" y="122" text-anchor="middle">Una sola puerta</text><text class="d-sub" x="335" y="139" text-anchor="middle">aplicarArchivos</text><rect class="d-caja mal" x="540" y="10" width="310" height="62" rx="9"/><text class="d-tit" x="695" y="37" text-anchor="middle">Se rechaza</text><text class="d-sub" x="695" y="54" text-anchor="middle">fuera del proyecto, pruebas, secretos</text><rect class="d-caja persona" x="540" y="95" width="310" height="62" rx="9"/><text class="d-tit" x="695" y="122" text-anchor="middle">Se detiene y te pregunta</text><text class="d-sub" x="695" y="139" text-anchor="middle">dependencia, configuración o red nueva</text><rect class="d-caja bien" x="540" y="180" width="310" height="62" rx="9"/><text class="d-tit" x="695" y="207" text-anchor="middle">Se escribe y se prueba</text><text class="d-sub" x="695" y="224" text-anchor="middle">dentro del alcance de la tarea</text><path class="d-fl " d="M180 126H248" marker-end="url(#f671172546)"/><path class="d-fl mal" d="M420 115L538 45" marker-end="url(#f671172546mal)"/><path class="d-fl " d="M420 126H538" marker-end="url(#f671172546)"/><path class="d-fl bien" d="M420 137L538 208" marker-end="url(#f671172546bien)"/></svg></div>`,
    en: `<div class="diagrama" tabindex="0" role="group" aria-label="What a model proposes and what reaches the disk"><svg viewBox="0 0 860 250" role="img" aria-label="What a model proposes and what reaches the disk"><defs><marker id="f671172546" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path class="d-pt " d="M0 0L10 5L0 10z"/></marker><marker id="f671172546mal" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path class="d-pt mal" d="M0 0L10 5L0 10z"/></marker><marker id="f671172546bien" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path class="d-pt bien" d="M0 0L10 5L0 10z"/></marker></defs><rect class="d-caja " x="10" y="95" width="170" height="62" rx="9"/><text class="d-tit" x="95" y="122" text-anchor="middle">Proposal</text><text class="d-sub" x="95" y="139" text-anchor="middle">files, not commands</text><rect class="d-caja motor" x="250" y="95" width="170" height="62" rx="9"/><text class="d-tit" x="335" y="122" text-anchor="middle">A single gate</text><text class="d-sub" x="335" y="139" text-anchor="middle">aplicarArchivos</text><rect class="d-caja mal" x="540" y="10" width="310" height="62" rx="9"/><text class="d-tit" x="695" y="37" text-anchor="middle">Rejected</text><text class="d-sub" x="695" y="54" text-anchor="middle">outside the project, tests, secrets</text><rect class="d-caja persona" x="540" y="95" width="310" height="62" rx="9"/><text class="d-tit" x="695" y="122" text-anchor="middle">It stops and asks you</text><text class="d-sub" x="695" y="139" text-anchor="middle">new dependency, configuration or network</text><rect class="d-caja bien" x="540" y="180" width="310" height="62" rx="9"/><text class="d-tit" x="695" y="207" text-anchor="middle">Written and tested</text><text class="d-sub" x="695" y="224" text-anchor="middle">within the task's scope</text><path class="d-fl " d="M180 126H248" marker-end="url(#f671172546)"/><path class="d-fl mal" d="M420 115L538 45" marker-end="url(#f671172546mal)"/><path class="d-fl " d="M420 126H538" marker-end="url(#f671172546)"/><path class="d-fl bien" d="M420 137L538 208" marker-end="url(#f671172546bien)"/></svg></div>`
  },
  comprobar: {
    es: `<div class="diagrama" tabindex="0" role="group" aria-label="Las tres preguntas de fragua comprobar"><svg viewBox="0 0 860 230" role="img" aria-label="Las tres preguntas de fragua comprobar"><defs><marker id="f1893621763" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path class="d-pt " d="M0 0L10 5L0 10z"/></marker><marker id="f1893621763mal" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path class="d-pt mal" d="M0 0L10 5L0 10z"/></marker><marker id="f1893621763bien" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path class="d-pt bien" d="M0 0L10 5L0 10z"/></marker></defs><rect class="d-caja motor" x="10" y="20" width="170" height="66" rx="9"/><text class="d-tit" x="95" y="49" text-anchor="middle">Sin el cambio</text><text class="d-sub" x="95" y="66" text-anchor="middle">¿tus pruebas fallan?</text><path class="d-fl bien" d="M180 53H228" marker-end="url(#f1893621763bien)"/><text class="d-et bien" x="204" y="44" text-anchor="middle">sí</text><path class="d-fl mal" d="M95 86V158" marker-end="url(#f1893621763mal)"/><text class="d-et mal" x="105" y="125" text-anchor="start">no</text><rect class="d-caja motor" x="230" y="20" width="170" height="66" rx="9"/><text class="d-tit" x="315" y="49" text-anchor="middle">Con el cambio</text><text class="d-sub" x="315" y="66" text-anchor="middle">¿pasan?</text><path class="d-fl bien" d="M400 53H448" marker-end="url(#f1893621763bien)"/><text class="d-et bien" x="424" y="44" text-anchor="middle">sí</text><path class="d-fl mal" d="M315 86V158" marker-end="url(#f1893621763mal)"/><text class="d-et mal" x="325" y="125" text-anchor="start">no</text><rect class="d-caja motor" x="450" y="20" width="170" height="66" rx="9"/><text class="d-tit" x="535" y="49" text-anchor="middle">Con un error puesto</text><text class="d-sub" x="535" y="66" text-anchor="middle">¿lo notan?</text><path class="d-fl bien" d="M620 53H668" marker-end="url(#f1893621763bien)"/><text class="d-et bien" x="644" y="44" text-anchor="middle">sí</text><path class="d-fl mal" d="M535 86V158" marker-end="url(#f1893621763mal)"/><text class="d-et mal" x="545" y="125" text-anchor="start">no</text><rect class="d-caja bien" x="670" y="20" width="180" height="66" rx="9"/><text class="d-tit" x="760" y="49" text-anchor="middle">DEMOSTRADO</text><text class="d-sub" x="760" y="66" text-anchor="middle">salvo aviso grave</text><rect class="d-caja mal" x="10" y="160" width="610" height="52" rx="9"/><text class="d-tit" x="315" y="190.5" text-anchor="middle">Dice qué falta, y termina con error</text></svg></div>`,
    en: `<div class="diagrama" tabindex="0" role="group" aria-label="The three questions of fragua comprobar"><svg viewBox="0 0 860 230" role="img" aria-label="The three questions of fragua comprobar"><defs><marker id="f1893621763" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path class="d-pt " d="M0 0L10 5L0 10z"/></marker><marker id="f1893621763mal" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path class="d-pt mal" d="M0 0L10 5L0 10z"/></marker><marker id="f1893621763bien" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path class="d-pt bien" d="M0 0L10 5L0 10z"/></marker></defs><rect class="d-caja motor" x="10" y="20" width="170" height="66" rx="9"/><text class="d-tit" x="95" y="49" text-anchor="middle">Without the change</text><text class="d-sub" x="95" y="66" text-anchor="middle">do your tests fail?</text><path class="d-fl bien" d="M180 53H228" marker-end="url(#f1893621763bien)"/><text class="d-et bien" x="204" y="44" text-anchor="middle">yes</text><path class="d-fl mal" d="M95 86V158" marker-end="url(#f1893621763mal)"/><text class="d-et mal" x="105" y="125" text-anchor="start">no</text><rect class="d-caja motor" x="230" y="20" width="170" height="66" rx="9"/><text class="d-tit" x="315" y="49" text-anchor="middle">With the change</text><text class="d-sub" x="315" y="66" text-anchor="middle">do they pass?</text><path class="d-fl bien" d="M400 53H448" marker-end="url(#f1893621763bien)"/><text class="d-et bien" x="424" y="44" text-anchor="middle">yes</text><path class="d-fl mal" d="M315 86V158" marker-end="url(#f1893621763mal)"/><text class="d-et mal" x="325" y="125" text-anchor="start">no</text><rect class="d-caja motor" x="450" y="20" width="170" height="66" rx="9"/><text class="d-tit" x="535" y="49" text-anchor="middle">With a planted error</text><text class="d-sub" x="535" y="66" text-anchor="middle">do they notice it?</text><path class="d-fl bien" d="M620 53H668" marker-end="url(#f1893621763bien)"/><text class="d-et bien" x="644" y="44" text-anchor="middle">yes</text><path class="d-fl mal" d="M535 86V158" marker-end="url(#f1893621763mal)"/><text class="d-et mal" x="545" y="125" text-anchor="start">no</text><rect class="d-caja bien" x="670" y="20" width="180" height="66" rx="9"/><text class="d-tit" x="760" y="49" text-anchor="middle">DEMOSTRADO</text><text class="d-sub" x="760" y="66" text-anchor="middle">unless a serious warning</text><rect class="d-caja mal" x="10" y="160" width="610" height="52" rx="9"/><text class="d-tit" x="315" y="190.5" text-anchor="middle">It says what is missing, and exits with an error</text></svg></div>`
  },
};

const PAGES = {
  "inicio": {
    seccion: "start",
    es: {
      titulo: "Inicio",
      html: `
      <div class="hero">
        <h1>Tu asistente escribe el código. Fragua lo comprueba.</h1>
        <p class="lead">Fragua es un marco de desarrollo guiado por especificaciones, en español. Tú apruebas qué se construye, y un cambio se acepta cuando sus pruebas lo demuestran, no cuando un modelo dice que está listo.</p>
        <div class="acciones">
          <a class="boton principal" href="#instalacion">Instalar Fragua</a>
          <a class="boton" href="#como-funciona">Ver cómo funciona</a>
          <a class="boton" href="#comparacion">Comparar con otros marcos</a>
        </div>
        <p class="estado">5.0.0-beta.4 · beta pública experimental · licencia MIT · Windows 10 y 11 · Claude Code y Codex CLI. No la uses en producción.</p>
      </div>

      <h2>Pruébalo con un cambio que ya tienes</h2>
      <p>Sin especificación, sin clave y sin gastar en modelos. Necesitas Node 20, Git, Docker en marcha y un proyecto en JavaScript, TypeScript, Python o Go con pruebas.</p>
      <pre><code class="bash">npm install -g fragua@beta
cd tu-proyecto
fragua comprobar</code></pre>
      <p>En Windows, si PowerShell se niega a ejecutarlo, escribe <code>npm.cmd</code> y <code>fragua.cmd</code>. Salida real de un cambio de una línea:</p>
      <pre><code class="text">$ fragua comprobar
…
DEMOSTRADO: tus pruebas fallan sin el cambio, pasan con él y notan un error puesto a propósito.
Comparado con: HEAD, el último commit (tienes cambios sin confirmar)
Código cambiado: src/total.js
Pruebas que lo demuestran: tests/total.test.js: total
Errores puestos a propósito: detectan 1 de 1</code></pre>
      <p>Si falta algo, dice qué. «Demostrado» habla de tus pruebas: no asegura que el código haga lo que querías. ¿Sin Docker? <code>fragua comprobar --sin-aislar</code>, en tu equipo y con tus permisos.</p>

      <h2>Elige tu entrada</h2>
      <div class="tarjetas">
        <a class="tarjeta" href="https://github.com/carlos060798/FORGE/blob/main/docs/QUIERO-INTEGRARLO-EN-MI-EQUIPO.md"><b>Programo</b><span>Comprobar cambios o construir con especificación, pruebas y registro.</span></a>
        <a class="tarjeta" href="https://github.com/carlos060798/FORGE/blob/main/docs/QUIERO-CREAR-ALGO.md"><b>No programo</b><span>Una página web sencilla con ayuda para instalar, y entender qué te están construyendo.</span></a>
        <a class="tarjeta" href="#por-que-fragua"><b>Estoy evaluando</b><span>Qué problema resuelve, qué ganas, qué cuesta y qué falta.</span></a>
      </div>

      <h2>El camino completo</h2>
      ${DIAGRAMAS.camino.es}
      <p>Los pasos 1 y 2 van en el chat de tu asistente; la firma y la comprobación, en tu terminal. Cada flecha tiene su explicación en <a href="#como-funciona">Cómo funciona</a>.</p>

      <h2>Qué hay en esta documentación</h2>
      <div class="tarjetas pares">
        <a class="tarjeta" href="#ciclo-verificado"><b>Ciclo verificado</b><span>Qué pasa con cada tarea y cuándo se detiene.</span></a>
        <a class="tarjeta" href="#arquitectura"><b>Arquitectura</b><span>Piezas, proveedores, estado e interfaces.</span></a>
        <a class="tarjeta" href="#api-comandos"><b>Comandos</b><span>Las órdenes de la terminal y del chat.</span></a>
        <a class="tarjeta" href="#limitaciones"><b>Limitaciones</b><span>Lo que no hace y lo que está sin probar.</span></a>
      </div>
    `
    },
    en: {
      titulo: "Home",
      html: `
      <div class="hero">
        <h1>Your assistant writes the code. Fragua checks it.</h1>
        <p class="lead">Fragua is a spec-driven development framework, in Spanish. You approve what gets built, and a change is accepted when its tests prove it, not when a model says it is ready.</p>
        <div class="acciones">
          <a class="boton principal" href="#instalacion">Install Fragua</a>
          <a class="boton" href="#como-funciona">See how it works</a>
          <a class="boton" href="#comparacion">Compare with other frameworks</a>
        </div>
        <p class="estado">5.0.0-beta.4 · public experimental beta · MIT license · Windows 10 and 11 · Claude Code and Codex CLI. Do not use it in production.</p>
      </div>

      <h2>Try it on a change you already have</h2>
      <p>No specification, no key and no model spending. You need Node 20, Git, Docker running and a JavaScript, TypeScript, Python or Go project with tests.</p>
      <pre><code class="bash">npm install -g fragua@beta
cd your-project
fragua comprobar</code></pre>
      <p>On Windows, if PowerShell refuses to run it, type <code>npm.cmd</code> and <code>fragua.cmd</code>. Real output for a one-line change. Fragua speaks Spanish; this says that the tests fail without the change, pass with it and notice an error planted on purpose:</p>
      <pre><code class="text">$ fragua comprobar
…
DEMOSTRADO: tus pruebas fallan sin el cambio, pasan con él y notan un error puesto a propósito.
Comparado con: HEAD, el último commit (tienes cambios sin confirmar)
Código cambiado: src/total.js
Pruebas que lo demuestran: tests/total.test.js: total
Errores puestos a propósito: detectan 1 de 1</code></pre>
      <p>If something is missing, it says what. «Demostrado» (proven) is about your tests: it does not assure that the code does what you wanted. No Docker? <code>fragua comprobar --sin-aislar</code>, on your computer and with your permissions.</p>

      <h2>Choose your way in</h2>
      <div class="tarjetas">
        <a class="tarjeta" href="https://github.com/carlos060798/FORGE/blob/main/docs/QUIERO-INTEGRARLO-EN-MI-EQUIPO.md"><b>I program</b><span>Check changes, or build with a specification, tests and a record (Spanish).</span></a>
        <a class="tarjeta" href="https://github.com/carlos060798/FORGE/blob/main/docs/QUIERO-CREAR-ALGO.md"><b>I do not program</b><span>A simple web page with help to install, and understanding what is being built for you (Spanish).</span></a>
        <a class="tarjeta" href="#por-que-fragua"><b>I am evaluating</b><span>What problem it solves, what you gain, what it costs and what is missing.</span></a>
      </div>

      <h2>The whole path</h2>
      ${DIAGRAMAS.camino.en}
      <p>Steps 1 and 2 happen in your assistant's chat; signing and checking, in your terminal. Every arrow is explained in <a href="#como-funciona">How it works</a>.</p>

      <h2>What this documentation has</h2>
      <div class="tarjetas pares">
        <a class="tarjeta" href="#ciclo-verificado"><b>Verified cycle</b><span>What happens to each task and when it stops.</span></a>
        <a class="tarjeta" href="#arquitectura"><b>Architecture</b><span>Pieces, providers, state and interfaces.</span></a>
        <a class="tarjeta" href="#api-comandos"><b>Commands</b><span>Terminal and chat commands.</span></a>
        <a class="tarjeta" href="#limitaciones"><b>Limitations</b><span>What it does not do and what is untested.</span></a>
      </div>
    `
    }
  },
  "por-que-fragua": {
    seccion: "start",
    es: {
      titulo: "Por qué Fragua",
      html: `
      <h1>Por qué Fragua</h1>
      <p class="lead">Un asistente de código escribe deprisa y suele terminar diciendo que todo funciona. Fragua existe para que esa frase no sea la prueba.</p>

      <h2>El problema y la respuesta</h2>
      <div class="table-wrap"><table>
        <thead><tr><th>Lo que pasa</th><th>Qué hace Fragua</th><th>Qué queda en tus manos</th></tr></thead>
        <tbody>
          <tr><td>El asistente dice «listo» y no lo está</td><td>Decide el código de salida de las pruebas, no el texto de un modelo</td><td>Que las pruebas midan lo que te importa</td></tr>
          <tr><td>Las pruebas pasan aunque el código esté mal</td><td>Exige que fallen sin el cambio y siembra errores para ver si los notan</td><td>Mirar los errores que no notaron</td></tr>
          <tr><td>Quien escribe el código ajusta las pruebas</td><td>En el ciclo, un rol escribe las pruebas y otro implementa sin poder tocarlas</td><td>Aceptar o no los avisos</td></tr>
          <tr><td>Se construye algo distinto de lo pedido</td><td>Firmas una especificación; si el texto cambia, la firma deja de valer</td><td>Leer el resumen antes de firmar</td></tr>
          <tr><td>El gasto se descontrola</td><td>Tope de 2 USD por sesión con clave, o de llamadas y tokens al día con tu plan</td><td>Poner también un límite en tu proveedor</td></tr>
          <tr><td>El código generado corre con tus permisos</td><td>Puede ejecutarse en un contenedor Docker sin red</td><td>Elegir Docker al escribir la especificación</td></tr>
          <tr><td>No queda rastro de quién decidió qué</td><td>Especificación, firmas, estado y registro viven en <code>.sdd/</code>, dentro de tu proyecto</td><td>Guardar esa carpeta en Git</td></tr>
        </tbody>
      </table></div>

      <h2>Qué ganas</h2>
      <ul>
        <li><strong>Un sí o un no que puedes repetir.</strong> <code>fragua comprobar</code> da el mismo examen a un cambio tuyo, de un asistente o de otra persona, sin usar ningún modelo.</li>
        <li><strong>Saber qué no se comprobó.</strong> <code>fragua pedido</code> pone cada cosa que pediste como comprobada, no cumple, míralo tú o sin comprobar.</li>
        <li><strong>Una firma tuya de verdad.</strong> Se hace en un terminal, con un código, y queda ligada al contenido exacto.</li>
        <li><strong>Marcha atrás.</strong> <code>fragua run --copia</code> trabaja aparte, y <code>fragua volver</code> devuelve tus archivos a un punto guardado.</li>
        <li><strong>Libertad de modelo.</strong> Clave de API, modelo local o, de forma experimental, tu suscripción.</li>
        <li><strong>Todo en español,</strong> con una ruta en lenguaje claro para quien no programa.</li>
      </ul>

      <h2>Qué cuesta</h2>
      <ul>
        <li><strong>Más pasos.</strong> Para un retoque, usa <code>fragua defecto</code> o solo <code>fragua comprobar</code>; la especificación completa sobra.</li>
        <li><strong>Más llamadas al modelo</strong> que pedir el código una vez. No se ha medido cuánto; ves una estimación antes de firmar.</li>
        <li><strong>Docker,</strong> si quieres aislamiento.</li>
        <li><strong>Las tareas van de una en una.</strong></li>
      </ul>

      <h2>Qué falta por demostrar</h2>
      <div class="callout warn">
        <p>Ninguna herramienta está probada de principio a fin con un modelo real en esta versión, no hay tasa de éxito medida y no la ha usado nadie ajeno al proyecto, que se sepa. Fragua es experimental y la mantiene una persona. Más: <a href="#limitaciones">Limitaciones</a> y <a href="#madurez">Análisis de madurez</a>.</p>
      </div>

      <h2>¿Es para ti?</h2>
      <div class="compare">
        <div class="compare-col good"><div class="compare-label">Sí, si</div><ul>
          <li>Usas Claude Code o Codex y ya no te fías de un «funciona».</li>
          <li>Quieres saber si las pruebas de un cambio sirven de algo.</li>
          <li>Necesitas que conste qué se acordó y quién lo aprobó.</li></ul></div>
        <div class="compare-col bad"><div class="compare-label">No, todavía, si</div><ul>
          <li>Buscas algo para producción o con soporte.</li>
          <li>Tu proyecto es de Java, Rust u otro lenguaje no admitido.</li>
          <li>Necesitas varios agentes en paralelo o funciones de equipo.</li></ul></div>
      </div>
      <p>¿Dudas entre varios? <a href="#comparacion">Comparación con otros marcos</a>.</p>
    `
    },
    en: {
      titulo: "Why Fragua",
      html: `
      <h1>Why Fragua</h1>
      <p class="lead">A coding assistant writes fast and usually ends by saying that everything works. Fragua exists so that this sentence is not the proof.</p>

      <h2>The problem and the answer</h2>
      <div class="table-wrap"><table>
        <thead><tr><th>What happens</th><th>What Fragua does</th><th>What is left to you</th></tr></thead>
        <tbody>
          <tr><td>The assistant says «done» and it is not</td><td>The tests' exit code decides, not a model's text</td><td>That the tests measure what matters to you</td></tr>
          <tr><td>Tests pass even though the code is wrong</td><td>It requires them to fail without the change and plants errors to see if they notice</td><td>Looking at the errors they missed</td></tr>
          <tr><td>Whoever writes the code adjusts the tests</td><td>In the cycle, one role writes the tests and another implements without being able to touch them</td><td>Accepting the warnings or not</td></tr>
          <tr><td>Something different from the request gets built</td><td>You sign a specification; if the text changes, the signature is no longer valid</td><td>Reading the summary before signing</td></tr>
          <tr><td>Spending gets out of hand</td><td>A cap of 2 USD per session with a key, or of calls and tokens per day with your plan</td><td>Also setting a limit at your provider</td></tr>
          <tr><td>Generated code runs with your permissions</td><td>It can run in a Docker container with no network</td><td>Choosing Docker when writing the specification</td></tr>
          <tr><td>There is no trace of who decided what</td><td>Specification, signatures, state and log live in <code>.sdd/</code>, inside your project</td><td>Keeping that folder in Git</td></tr>
        </tbody>
      </table></div>

      <h2>What you gain</h2>
      <ul>
        <li><strong>A yes or no you can repeat.</strong> <code>fragua comprobar</code> gives the same exam to a change of yours, an assistant's or someone else's, with no model.</li>
        <li><strong>Knowing what was not checked.</strong> <code>fragua pedido</code> marks each thing you asked for as checked, not met, look at it yourself or unchecked.</li>
        <li><strong>A signature that is really yours.</strong> It is made in a terminal, with a code, and is tied to the exact content.</li>
        <li><strong>A way back.</strong> <code>fragua run --copia</code> works separately, and <code>fragua volver</code> returns your files to a saved point.</li>
        <li><strong>Your choice of model.</strong> API key, local model or, experimentally, your subscription.</li>
        <li><strong>All in Spanish,</strong> with a plain-language route for people who do not program.</li>
      </ul>

      <h2>What it costs</h2>
      <ul>
        <li><strong>More steps.</strong> For a small fix use <code>fragua defecto</code> or just <code>fragua comprobar</code>; the full specification is too much.</li>
        <li><strong>More model calls</strong> than asking for the code once. How many has not been measured; you see an estimate before signing.</li>
        <li><strong>Docker,</strong> if you want isolation.</li>
        <li><strong>Tasks run one at a time.</strong></li>
      </ul>

      <h2>What is still to be proven</h2>
      <div class="callout warn">
        <p>No tool has been tested end to end with a real model in this version, there is no measured success rate and nobody outside the project is known to have used it. Fragua is experimental and maintained by one person. More: <a href="#limitaciones">Limitations</a> and <a href="#madurez">Maturity analysis</a>.</p>
      </div>

      <h2>Is it for you?</h2>
      <div class="compare">
        <div class="compare-col good"><div class="compare-label">Yes, if</div><ul>
          <li>You use Claude Code or Codex and no longer trust an «it works».</li>
          <li>You want to know whether a change's tests are worth anything.</li>
          <li>You need a record of what was agreed and who approved it.</li></ul></div>
        <div class="compare-col bad"><div class="compare-label">Not yet, if</div><ul>
          <li>You want something for production or with support.</li>
          <li>Your project is in Java, Rust or another unsupported language.</li>
          <li>You need several agents in parallel or team features.</li></ul></div>
      </div>
      <p>Torn between several? <a href="#comparacion">Comparison with other frameworks</a>.</p>
    `
    }
  },
  "como-funciona": {
    seccion: "start",
    es: {
      titulo: "Cómo funciona",
      html: `
      <h1>Cómo funciona</h1>
      <p class="lead">El marco entero en cinco diagramas: el camino de una idea, quién participa, qué pasa con cada tarea, qué puede escribir un modelo y qué se exige para aceptar un cambio.</p>
      <p class="leyenda">En los diagramas, el borde ámbar es una decisión tuya; el azul, código de Fragua que decide sin modelo; el verde, un final bueno; y el rojo, un rechazo.</p>

      <h2>1. El camino de una idea</h2>
      ${DIAGRAMAS.camino.es}
      <ol>
        <li><strong>Contar.</strong> En el chat, <code>/forge</code> y lo que quieres, con tus palabras. El asistente pregunta lo que falta.</li>
        <li><strong>Acordar.</strong> Prepara la especificación (qué y por qué, con criterios que se puedan comprobar), el plan y las tareas.</li>
        <li><strong>Firmar.</strong> Lees un resumen y firmas con <code>fragua aprobar spec</code>. Si después cambia algo de lo aprobado, hay que firmar otra vez.</li>
        <li><strong>Construir.</strong> <code>fragua run</code> hace las tareas de una en una. Si no puede seguir, se detiene y pregunta.</li>
        <li><strong>Comprobar.</strong> <code>fragua pedido</code> compara lo pedido con lo comprobado, y <code>fragua verificar</code> ejecuta las pruebas.</li>
      </ol>
      <p>Hay rutas más cortas: <code>fragua defecto</code> para un fallo suelto, <code>fragua comprobar</code> para un cambio ya hecho y <code>fragua comprobar-sitio</code> para una página. Las condiciones exactas de cada paso, en <a href="#flujos-operativos">Flujos operativos</a>.</p>

      <h2>2. Quién habla con quién</h2>
      ${DIAGRAMAS.contexto.es}
      <p>El asistente conversa y propone; la terminal es donde decides tú. El motor pide archivos al modelo y ejecuta las pruebas en el contenedor o, si lo eliges, en tu equipo y sin aislamiento. El guardián es una red de seguridad que se puede esquivar, no un límite.</p>

      <h2>3. El ciclo de una tarea</h2>
      ${DIAGRAMAS.ciclo.es}
      <p>Las pruebas se escriben antes y tienen que fallar. Quien implementa no puede tocarlas. Cada flecha la decide un código de salida y el estado guardado, nunca el texto de una respuesta. Si las pruebas notan pocos errores sembrados, el ciclo avisa o, si así lo configuraste, las refuerza antes de aceptar. Detalle: <a href="#ciclo-verificado">Ciclo verificado</a>.</p>

      <h2>4. Lo que propone un modelo y lo que llega al disco</h2>
      ${DIAGRAMAS.puerta.es}
      <p>En el ciclo, un modelo no ejecuta órdenes ni escribe directamente: devuelve archivos y una sola puerta decide. En el chat de tu asistente esa puerta no existe; ahí solo está el guardián.</p>

      <h2>5. Qué exige <code>fragua comprobar</code></h2>
      ${DIAGRAMAS.comprobar.es}
      <p>Tres preguntas, y las tres tienen que salir bien. La tercera descubre pruebas que pasan sin comprobar nada.</p>

      <h2>Las cuatro capas del marco</h2>
      <div class="tarjetas pares">
        <div class="tarjeta"><b>Metodología</b><span>Comandos, skills, agentes y plantillas en Markdown que sigue tu asistente.</span></div>
        <div class="tarjeta"><b>Motor</b><span>El ciclo, los topes, el aislamiento y los proveedores, en JavaScript.</span></div>
        <div class="tarjeta"><b>Controles</b><span>Firma, guardián, comprobaciones y registro.</span></div>
        <div class="tarjeta"><b>Adaptadores</b><span>La variante que recibe cada herramienta de código, generada de la misma fuente.</span></div>
      </div>
      <p>Es una forma de explicarlo, no una regla del código. Las piezas reales y sus límites están en <a href="#arquitectura">Arquitectura</a> y <a href="#componentes">Componentes</a>.</p>
    `
    },
    en: {
      titulo: "How it works",
      html: `
      <h1>How it works</h1>
      <p class="lead">The whole framework in five diagrams: the path of an idea, who takes part, what happens to each task, what a model may write and what it takes to accept a change.</p>
      <p class="leyenda">In the diagrams, an amber border is a decision of yours; blue, Fragua code that decides with no model; green, a good ending; and red, a rejection.</p>

      <h2>1. The path of an idea</h2>
      ${DIAGRAMAS.camino.en}
      <ol>
        <li><strong>Tell.</strong> In the chat, <code>/forge</code> and what you want, in your own words. The assistant asks for what is missing.</li>
        <li><strong>Agree.</strong> It prepares the specification (what and why, with criteria that can be checked), the plan and the tasks.</li>
        <li><strong>Sign.</strong> You read a summary and sign with <code>fragua aprobar spec</code>. If anything approved changes afterwards, it must be signed again.</li>
        <li><strong>Build.</strong> <code>fragua run</code> does the tasks one at a time. If it cannot go on, it stops and asks.</li>
        <li><strong>Check.</strong> <code>fragua pedido</code> compares what was asked with what was checked, and <code>fragua verificar</code> runs the tests.</li>
      </ol>
      <p>There are shorter routes: <code>fragua defecto</code> for a single bug, <code>fragua comprobar</code> for a change already made and <code>fragua comprobar-sitio</code> for a page. The exact conditions of each step are in <a href="#flujos-operativos">Operational flows</a>.</p>

      <h2>2. Who talks to whom</h2>
      ${DIAGRAMAS.contexto.en}
      <p>The assistant converses and proposes; the terminal is where you decide. The engine asks the model for files and runs the tests in the container or, if you choose so, on your computer with no isolation. The guard is a safety net that can be bypassed, not a boundary.</p>

      <h2>3. One task's cycle</h2>
      ${DIAGRAMAS.ciclo.en}
      <p>Tests are written first and must fail. Whoever implements cannot touch them. Each arrow is decided by an exit code and the saved state, never by the text of an answer. If the tests notice few planted errors, the cycle warns or, if you configured it so, strengthens them before accepting. Detail: <a href="#ciclo-verificado">Verified cycle</a>.</p>

      <h2>4. What a model proposes and what reaches the disk</h2>
      ${DIAGRAMAS.puerta.en}
      <p>In the cycle, a model does not run commands or write directly: it returns files and a single gate decides. That gate does not exist in your assistant's chat; there, only the guard does.</p>

      <h2>5. What <code>fragua comprobar</code> requires</h2>
      ${DIAGRAMAS.comprobar.en}
      <p>Three questions, and all three must come out right. The third uncovers tests that pass without checking anything.</p>

      <h2>The framework's four layers</h2>
      <div class="tarjetas pares">
        <div class="tarjeta"><b>Methodology</b><span>Commands, skills, agents and templates in Markdown that your assistant follows.</span></div>
        <div class="tarjeta"><b>Engine</b><span>The cycle, the caps, the isolation and the providers, in JavaScript.</span></div>
        <div class="tarjeta"><b>Controls</b><span>Signature, guard, checks and log.</span></div>
        <div class="tarjeta"><b>Adapters</b><span>The variant each coding tool receives, generated from the same source.</span></div>
      </div>
      <p>This is a way of explaining it, not a rule of the code. The real pieces and their limits are in <a href="#arquitectura">Architecture</a> and <a href="#componentes">Components</a>.</p>
    `
    }
  },
  "comparacion": {
    seccion: "start",
    es: {
      titulo: "Comparación",
      html: `
      <h1>Comparación con otros marcos</h1>
      <p class="lead">Casi todos ayudan a escribir una especificación. Lo que cambia es quién decide si el resultado está bien.</p>
      <div class="callout">
        <p><strong>Cómo se hizo.</strong> Leyendo código y documentación públicos el 2026-12-29, <strong>sin instalar ni ejecutar</strong> las otras herramientas. «No encontrado» no significa que no exista. La hizo el propio proyecto: léela con esa reserva y comprueba la fuente antes de decidir.</p>
      </div>

      <h2>Cuál elegir</h2>
      <div class="table-wrap"><table>
        <thead><tr><th>Si necesitas</th><th>Mira primero</th></tr></thead>
        <tbody>
          <tr><td>Saber si las pruebas demuestran un cambio, con errores sembrados y aislamiento</td><td><strong>Fragua</strong></td></tr>
          <tr><td>Una firma humana ligada al texto exacto de la especificación</td><td><strong>Fragua</strong></td></tr>
          <tr><td>Trabajar en español de principio a fin</td><td><strong>Fragua</strong></td></tr>
          <tr><td>Muchas herramientas de código y una comunidad grande</td><td><a href="https://github.com/github/spec-kit">Spec Kit</a>, <a href="https://github.com/Fission-AI/OpenSpec">OpenSpec</a> o <a href="https://github.com/obra/superpowers">Superpowers</a></td></tr>
          <tr><td>Especificaciones ligeras, por diferencias, sobre un proyecto existente</td><td><a href="https://github.com/Fission-AI/OpenSpec">OpenSpec</a></td></tr>
          <tr><td>Un método ágil completo por roles</td><td><a href="https://github.com/bmad-code-org/BMAD-METHOD">BMAD</a></td></tr>
          <tr><td>Varios agentes en paralelo</td><td><a href="https://github.com/Johnson-Durui/ApexCluster">ApexCluster</a>, <a href="https://github.com/asklokesh/loki-mode">Loki Mode</a> o <a href="https://kiro.dev/docs/">Kiro</a></td></tr>
          <tr><td>Un examen rápido, sin Docker</td><td><a href="https://github.com/Truedone/truedone">Truedone</a> o <a href="https://github.com/Johnson-Durui/ApexCluster">ApexCluster</a></td></tr>
          <tr><td>Un producto con soporte comercial</td><td><a href="https://kiro.dev/docs/">Kiro</a></td></tr>
        </tbody>
      </table></div>

      <h2>Marcos de especificación</h2>
      <div class="table-wrap"><table>
        <thead><tr><th></th><th>Fragua β4</th><th><a href="https://github.com/github/spec-kit">Spec Kit</a> 1.5.1</th><th><a href="https://github.com/Fission-AI/OpenSpec">OpenSpec</a> 2.5.0</th><th><a href="https://github.com/obra/superpowers">Superpowers</a> 7.1.0</th><th><a href="https://github.com/bmad-code-org/BMAD-METHOD">BMAD</a> 7.3.0</th><th><a href="https://kiro.dev/docs/">Kiro</a></th></tr></thead>
        <tbody>
          <tr><td>Especificación y plan</td><td class="gana">Sí</td><td>Sí</td><td>Sí</td><td>Sí</td><td>Sí</td><td>Sí</td></tr>
          <tr><td>Quién decide si está bien</td><td class="gana">El resultado de las pruebas</td><td>El asistente; admite pasos de terminal</td><td>El asistente</td><td>Instrucciones y otro agente</td><td>Revisión con contexto nuevo</td><td>Pruebas de propiedades, opcionales</td></tr>
          <tr><td>Lo que rige hoy, reunido</td><td class="gana">Sí</td><td>No comparado</td><td>Sí</td><td>No comparado</td><td>No comparado</td><td>No comparado</td></tr>
          <tr><td>Ruta corta para defectos</td><td class="gana">Sí</td><td>Sí</td><td>No comparado</td><td>No comparado</td><td>No comparado</td><td>Sí</td></tr>
          <tr><td>Aislamiento</td><td class="gana">Docker sin red</td><td>No encontrado</td><td>No encontrado</td><td>Copia de Git</td><td>Copias de Git</td><td>Del sistema; apagado de serie</td></tr>
          <tr><td>Herramientas de código</td><td class="gana">11, ninguna probada entera</td><td>Unas 40</td><td>Más de 30</td><td>16</td><td>6 y skills</td><td>La suya</td></tr>
          <tr><td>Estrellas en GitHub</td><td class="gana">17</td><td>157 567</td><td>78 074</td><td>345 615</td><td>57 513</td><td>—</td></tr>
        </tbody>
      </table></div>

      <h2>Herramientas que comprueban cambios</h2>
      <div class="table-wrap"><table>
        <thead><tr><th></th><th>Fragua β4</th><th><a href="https://github.com/asklokesh/loki-mode">Loki Mode</a></th><th><a href="https://github.com/Truedone/truedone">Truedone</a></th><th><a href="https://github.com/Johnson-Durui/ApexCluster">ApexCluster</a></th><th><a href="https://github.com/bmad-code-org/bmad-loop">bmad-loop</a></th></tr></thead>
        <tbody>
          <tr><td>Las pruebas fallan antes y pasan después</td><td class="gana">Sí</td><td>Sí</td><td>Sí</td><td>No: repite en copia limpia</td><td>No encontrado</td></tr>
          <tr><td>Errores sembrados en el código nuevo</td><td class="gana">Sí</td><td>No encontrado</td><td>No encontrado</td><td>No encontrado</td><td>No encontrado</td></tr>
          <tr><td>Contenedor sin red</td><td class="gana">Sí, si usas Docker</td><td>Sí al verificar</td><td>Docker opcional; no se vio corte de red</td><td>En su banco de trabajo</td><td>Copia de Git</td></tr>
          <tr><td>Especificación con aprobación</td><td class="gana">Sí, firmada</td><td>Convierte el encargo en condiciones</td><td>No</td><td>Parcial</td><td>La de BMAD</td></tr>
          <tr><td>Lenguajes</td><td class="gana">JavaScript, TypeScript, Python, Go</td><td>Los mismos, según la función</td><td>JavaScript, TypeScript, Python</td><td>Cualquier orden</td><td>Cualquier orden</td></tr>
          <tr><td>Tope de gasto de serie</td><td class="gana">2 USD por sesión</td><td>Opcional</td><td>No usa modelo</td><td>Tokens y tiempo</td><td>Tokens, configurable</td></tr>
        </tbody>
      </table></div>

      <h2>Dónde gana Fragua</h2>
      <ul>
        <li>Detecta pruebas flojas que un «falla y luego pasa» acepta. En lo revisado no se encontró otra que reúna rojo, verde, errores sembrados y contenedor sin red.</li>
        <li>La firma está ligada al contenido: si cambia el texto, deja de valer.</li>
        <li>Trae un tope de gasto activo de serie.</li>
        <li>Está pensada primero para Windows y en español.</li>
      </ul>

      <h2>Dónde pierde</h2>
      <ul>
        <li><strong>Adopción:</strong> ningún usuario externo conocido, frente a comunidades de decenas de miles.</li>
        <li><strong>Evidencia:</strong> ninguna herramienta anfitriona probada de principio a fin con un modelo.</li>
        <li><strong>Velocidad:</strong> las tareas van de una en una.</li>
        <li><strong>Lenguajes:</strong> sin Java, Rust ni otros.</li>
        <li><strong>Equipos:</strong> la firma solo se comprueba en el equipo de quien firmó.</li>
      </ul>
      <p>Fragua es un marco independiente: tiene su especificación, su firma, su ciclo y su verificación, y no necesita otro debajo. La misma comparación, en el repositorio: <a href="https://github.com/carlos060798/FORGE/blob/main/docs/QUE-ES-FRAGUA.md#comparación-con-otros-marcos">QUE-ES-FRAGUA.md</a>. ¿Ves un dato mal? <a href="https://github.com/carlos060798/FORGE/issues">Avísanos</a>.</p>
    `
    },
    en: {
      titulo: "Comparison",
      html: `
      <h1>Comparison with other frameworks</h1>
      <p class="lead">Almost all of them help you write a specification. What changes is who decides whether the result is right.</p>
      <div class="callout">
        <p><strong>How it was done.</strong> By reading public code and documentation on 2026-12-29, <strong>without installing or running</strong> the other tools. «Not found» does not mean it does not exist. The project itself made it: read it with that caveat and check the source before deciding.</p>
      </div>

      <h2>Which one to choose</h2>
      <div class="table-wrap"><table>
        <thead><tr><th>If you need</th><th>Look first at</th></tr></thead>
        <tbody>
          <tr><td>To know whether the tests prove a change, with planted errors and isolation</td><td><strong>Fragua</strong></td></tr>
          <tr><td>A human signature tied to the exact text of the specification</td><td><strong>Fragua</strong></td></tr>
          <tr><td>To work in Spanish from start to finish</td><td><strong>Fragua</strong></td></tr>
          <tr><td>Many coding tools and a large community</td><td><a href="https://github.com/github/spec-kit">Spec Kit</a>, <a href="https://github.com/Fission-AI/OpenSpec">OpenSpec</a> or <a href="https://github.com/obra/superpowers">Superpowers</a></td></tr>
          <tr><td>Light specifications, by differences, on an existing project</td><td><a href="https://github.com/Fission-AI/OpenSpec">OpenSpec</a></td></tr>
          <tr><td>A complete agile method by roles</td><td><a href="https://github.com/bmad-code-org/BMAD-METHOD">BMAD</a></td></tr>
          <tr><td>Several agents in parallel</td><td><a href="https://github.com/Johnson-Durui/ApexCluster">ApexCluster</a>, <a href="https://github.com/asklokesh/loki-mode">Loki Mode</a> or <a href="https://kiro.dev/docs/">Kiro</a></td></tr>
          <tr><td>A quick exam, without Docker</td><td><a href="https://github.com/Truedone/truedone">Truedone</a> or <a href="https://github.com/Johnson-Durui/ApexCluster">ApexCluster</a></td></tr>
          <tr><td>A product with commercial support</td><td><a href="https://kiro.dev/docs/">Kiro</a></td></tr>
        </tbody>
      </table></div>

      <h2>Specification frameworks</h2>
      <div class="table-wrap"><table>
        <thead><tr><th></th><th>Fragua β4</th><th><a href="https://github.com/github/spec-kit">Spec Kit</a> 1.5.1</th><th><a href="https://github.com/Fission-AI/OpenSpec">OpenSpec</a> 2.5.0</th><th><a href="https://github.com/obra/superpowers">Superpowers</a> 7.1.0</th><th><a href="https://github.com/bmad-code-org/BMAD-METHOD">BMAD</a> 7.3.0</th><th><a href="https://kiro.dev/docs/">Kiro</a></th></tr></thead>
        <tbody>
          <tr><td>Specification and plan</td><td class="gana">Yes</td><td>Yes</td><td>Yes</td><td>Yes</td><td>Yes</td><td>Yes</td></tr>
          <tr><td>Who decides if it is right</td><td class="gana">The result of the tests</td><td>The assistant; allows terminal steps</td><td>The assistant</td><td>Instructions and another agent</td><td>Review with fresh context</td><td>Property tests, optional</td></tr>
          <tr><td>What applies today, gathered</td><td class="gana">Yes</td><td>Not compared</td><td>Yes</td><td>Not compared</td><td>Not compared</td><td>Not compared</td></tr>
          <tr><td>Short route for bugs</td><td class="gana">Yes</td><td>Yes</td><td>Not compared</td><td>Not compared</td><td>Not compared</td><td>Yes</td></tr>
          <tr><td>Isolation</td><td class="gana">Docker, no network</td><td>Not found</td><td>Not found</td><td>Git worktree</td><td>Git worktrees</td><td>From the system; off by default</td></tr>
          <tr><td>Coding tools</td><td class="gana">11, none tested end to end</td><td>About 40</td><td>More than 30</td><td>16</td><td>6 and skills</td><td>Its own</td></tr>
          <tr><td>GitHub stars</td><td class="gana">17</td><td>157,567</td><td>78,074</td><td>345,615</td><td>57,513</td><td>—</td></tr>
        </tbody>
      </table></div>

      <h2>Tools that check changes</h2>
      <div class="table-wrap"><table>
        <thead><tr><th></th><th>Fragua β4</th><th><a href="https://github.com/asklokesh/loki-mode">Loki Mode</a></th><th><a href="https://github.com/Truedone/truedone">Truedone</a></th><th><a href="https://github.com/Johnson-Durui/ApexCluster">ApexCluster</a></th><th><a href="https://github.com/bmad-code-org/bmad-loop">bmad-loop</a></th></tr></thead>
        <tbody>
          <tr><td>Tests fail before and pass after</td><td class="gana">Yes</td><td>Yes</td><td>Yes</td><td>No: repeats in a clean copy</td><td>Not found</td></tr>
          <tr><td>Errors planted in the new code</td><td class="gana">Yes</td><td>Not found</td><td>Not found</td><td>Not found</td><td>Not found</td></tr>
          <tr><td>Container with no network</td><td class="gana">Yes, if you use Docker</td><td>Yes when verifying</td><td>Docker optional; no network cut seen</td><td>In its benchmark</td><td>Git worktree</td></tr>
          <tr><td>Specification with approval</td><td class="gana">Yes, signed</td><td>Turns the request into conditions</td><td>No</td><td>Partial</td><td>BMAD's</td></tr>
          <tr><td>Languages</td><td class="gana">JavaScript, TypeScript, Python, Go</td><td>The same, depending on the function</td><td>JavaScript, TypeScript, Python</td><td>Any command</td><td>Any command</td></tr>
          <tr><td>Spending cap by default</td><td class="gana">2 USD per session</td><td>Optional</td><td>Uses no model</td><td>Tokens and time</td><td>Tokens, configurable</td></tr>
        </tbody>
      </table></div>

      <h2>Where Fragua wins</h2>
      <ul>
        <li>It catches weak tests that a «fails, then passes» accepts. Among those reviewed, no other was found that combines red, green, planted errors and a container with no network.</li>
        <li>The signature is tied to the content: if the text changes, it is no longer valid.</li>
        <li>It has a spending cap active by default.</li>
        <li>It is designed for Windows first, and in Spanish.</li>
      </ul>

      <h2>Where it loses</h2>
      <ul>
        <li><strong>Adoption:</strong> no known external users, against communities of tens of thousands.</li>
        <li><strong>Evidence:</strong> no host tool tested end to end with a model.</li>
        <li><strong>Speed:</strong> tasks run one at a time.</li>
        <li><strong>Languages:</strong> no Java, Rust or others.</li>
        <li><strong>Teams:</strong> the signature can only be checked on the computer of whoever signed.</li>
      </ul>
      <p>Fragua is an independent framework: it has its own specification, signature, cycle and verification, and needs no other one underneath. The same comparison, in the repository: <a href="https://github.com/carlos060798/FORGE/blob/main/docs/QUE-ES-FRAGUA.md#comparación-con-otros-marcos">QUE-ES-FRAGUA.md</a> (Spanish). See a wrong fact? <a href="https://github.com/carlos060798/FORGE/issues">Tell us</a>.</p>
    `
    }
  },
  "vision-general": {
    seccion: "overview",
    es: {
      titulo: "Visión General",
      html: `
      <h1>Visión General</h1>
      <p class="lead">Fragua (antes FORGE) es un framework de <strong>Desarrollo Guiado por Especificaciones (SDD)</strong> pensado para herramientas de código que se usan en terminal. Las herramientas objetivo de esta beta son <strong>Claude Code y Codex CLI</strong>; las demás son experimentales (tabla más abajo). Lleva una idea escrita en lenguaje natural hasta código con pruebas, pasando por una especificación que <strong>una persona aprueba</strong> antes de que los agentes escriban nada. No garantiza que el código resultante sea correcto.</p>

      <div class="callout warn">
        <p><strong>Fragua es experimental: la 5.0.0-beta.4 (2026-12-31) es una beta pública experimental.</strong> No la uses en producción ni sobre código que no puedas perder. Publicar en npm es un paso aparte. Solo si <code>npm view fragua version</code> responde con un número y <code>npm view fragua repository.url</code> nombra <code>carlos060798/FORGE</code>, instala con <code>npm install -g fragua@beta</code>; si responde <code>E404</code>, el paquete no está publicado: instala desde el repositorio. Linux es experimental. Cuenta qué te pasó en el <a href="https://github.com/carlos060798/FORGE/issues/new?template=review_beta.md">formulario de la beta</a>; qué está probado y qué viene, en el <a href="https://github.com/carlos060798/FORGE/blob/main/docs/PLAN-DE-MEJORAS.md">plan de mejoras</a>. Qué hace y qué no, con simulaciones: <a href="https://github.com/carlos060798/FORGE/blob/main/docs/QUE-ES-FRAGUA.md">QUE-ES-FRAGUA.md</a>. Qué trae la beta.4: <a href="https://github.com/carlos060798/FORGE/blob/main/docs/ACTUALIZAR.md#qué-trae-la-beta4">notas de la versión</a>. Tres tareas cortas para probarla, programes o no: <a href="https://github.com/carlos060798/FORGE/blob/main/docs/PROBAR-EN-5-MINUTOS.md#tareas-de-20-minutos">Prueba Fragua y cuéntame</a>.</p>
      </div>

      <h2>Qué propone</h2>
      <p>El veredicto sobre el código lo da el <strong>código de salida de las pruebas</strong>, y no la opinión de un modelo. Las pruebas corren donde elijas al escribir la especificación: en tu equipo, <strong>sin aislamiento</strong>, o en un contenedor Docker sin red. Un agente escribe pruebas que deben fallar, otro implementa sin poder tocarlas, y un tope de gasto detiene el ciclo. Ver <a href="#ciclo-verificado">Ciclo verificado</a>.</p>

      <h2>En números</h2>
      <table>
        <thead><tr><th>Pieza</th><th>Cantidad</th></tr></thead>
        <tbody>
          <tr><td>Agentes</td><td>18 agentes (el preset <code>lean</code> activa 6; el ciclo usa 3)</td></tr>
          <tr><td>Comandos</td><td>38 comandos (<code>/forge</code>, <code>/compact</code>, <code>/sdd</code> y 35 etapas <code>/sdd.&lt;nombre&gt;</code>)</td></tr>
          <tr><td>Skills</td><td>42 skills</td></tr>
          <tr><td>Dependencias de npm</td><td>1 obligatoria (<code>acorn</code>) y 1 opcional (<code>@anthropic-ai/sdk</code>)</td></tr>
          <tr><td>Lenguajes con ciclo verificado</td><td>JavaScript y TypeScript, Python, Go</td></tr>
        </tbody>
      </table>

      <h2>Para quién sí y para quién no</h2>
      <ul>
        <li><strong>Si programas:</strong> comprueba un cambio que ya tienes con <code>fragua comprobar</code> (sin modelo; con Docker o, si tú lo decides, sin aislar), o construye con especificación, pruebas y trazabilidad. Construir usa tu clave de API, un modelo local o, de forma experimental, tu suscripción.</li>
        <li><strong>Si no programas:</strong> una página web sencilla, sin clave ni Docker y con ayuda para instalar: <a href="https://github.com/carlos060798/FORGE/blob/main/docs/QUIERO-CREAR-ALGO.md">QUIERO-CREAR-ALGO.md</a>. No se ha probado con personas.</li>
        <li><strong>No, todavía:</strong> construir sin ayuda un programa con cuentas, datos o pagos si no programas, ni nada que vaya a producción.</li>
      </ul>

      <h2>Herramientas: objetivo de la beta y experimentales</h2>
      <table>
        <thead><tr><th>Herramienta</th><th>Estado en esta beta</th><th>Qué se observó y qué no</th></tr></thead>
        <tbody>
          <tr><td><strong>Claude Code</strong></td><td>Objetivo</td><td>Recibe comandos, subagentes, skills y el guardián por hooks. Probado con pruebas automáticas y emulación de la instalación; al guardián se le vio bloquear en sesiones sin interfaz, no en una interactiva.</td></tr>
          <tr><td><strong>Codex CLI</strong></td><td>Objetivo</td><td>Recibe skills, roles, agentes nativos y el guardián por hooks. Comprobado en parte y sin modelo (Codex 0.172.0); no probado de extremo a extremo con un modelo.</td></tr>
          <tr><td>Antigravity, Gemini CLI, opencode, Cursor, Windsurf, GitHub Copilot, Kiro, Zed, Goose, la carpeta común y la genérica</td><td>Experimentales</td><td>Se escriben los archivos según la documentación de cada una; ninguna se ha usado en una sesión real, y en Kiro, Zed y Goose no hay guardián. Gemini CLI se comprobó en parte, sin modelo (0.71.1).</td></tr>
        </tbody>
      </table>
      <p>Windows 10 y 11 es la referencia; Linux es experimental y macOS está sin probar.</p>

      <h2>Cómo se usa</h2>
      <p>Fragua instala una variante por herramienta: Claude Code recibe comandos y subagentes; las demás reciben skills, comandos adaptados, roles y, en varias, agentes nativos y un guardián por hooks (se registra sin pedirlo en Claude Code, Codex, Antigravity y opencode; en el resto, es opcional); fuera de Claude Code, nada de eso está probado de extremo a extremo con un modelo en una sesión real (ver docs/ANFITRIONES.md). La CLI <code>fragua</code> instala, diagnostica y verifica. Ver <a href="#instalacion">Instalación</a>.</p>

      <div class="callout tip">
        <p><strong>Siguiente paso:</strong> <a href="#instalacion">Instalación y primer uso</a>, o la guía de una página <a href="https://github.com/carlos060798/FORGE/blob/main/docs/PRIMEROS-15-MINUTOS.md">Primeros pasos</a>.</p>
      </div>
    `
    },
    en: {
      titulo: "Overview",
      html: `
      <h1>Overview</h1>
      <p class="lead">Fragua (formerly FORGE) is a <strong>Spec-Driven Development (SDD)</strong> framework designed for coding tools used in a terminal. The target tools of this beta are <strong>Claude Code and Codex CLI</strong>; the others are experimental (table below). It takes an idea written in natural language to code with tests, through a specification that <strong>a person approves</strong> before any agent writes code. It does not guarantee that the resulting code is correct.</p>

      <div class="callout warn">
        <p><strong>Fragua is experimental: 5.0.0-beta.4 (2026-12-31) is a public experimental beta.</strong> Do not use it in production or on code you cannot afford to lose. Publishing to npm is a separate step. Only if <code>npm view fragua version</code> answers with a number and <code>npm view fragua repository.url</code> names <code>carlos060798/FORGE</code>, install with <code>npm install -g fragua@beta</code>; if it answers <code>E404</code>, the package is not published: install from the repository. Linux is experimental. Tell us what happened in the <a href="https://github.com/carlos060798/FORGE/issues/new?template=review_beta.md">beta form</a>; what is tested and what comes next is in the <a href="https://github.com/carlos060798/FORGE/blob/main/docs/PLAN-DE-MEJORAS.md">improvement plan</a> (Spanish). What it does and does not do, with simulations: <a href="https://github.com/carlos060798/FORGE/blob/main/docs/QUE-ES-FRAGUA.md">QUE-ES-FRAGUA.md</a> (Spanish). What beta.4 brings: <a href="https://github.com/carlos060798/FORGE/blob/main/docs/ACTUALIZAR.md#qué-trae-la-beta4">release notes</a>. Three short tasks to try it, whether you program or not: <a href="https://github.com/carlos060798/FORGE/blob/main/docs/PROBAR-EN-5-MINUTOS.md#tareas-de-20-minutos">Try Fragua and tell me</a> (both in Spanish).</p>
      </div>

      <h2>What it proposes</h2>
      <p>The verdict on the code is the <strong>exit code of the tests</strong>, not a model's opinion. The tests run where you choose while writing the specification: on your computer, <strong>with no isolation</strong>, or in a Docker container with no network. One agent writes tests that must fail, another implements without being able to touch them, and a spending cap stops the cycle. See <a href="#ciclo-verificado">Verified cycle</a>.</p>

      <h2>In numbers</h2>
      <table>
        <thead><tr><th>Piece</th><th>Count</th></tr></thead>
        <tbody>
          <tr><td>Agents</td><td>18 agents (the <code>lean</code> preset activates 6; the cycle uses 3)</td></tr>
          <tr><td>Commands</td><td>38 commands (<code>/forge</code>, <code>/compact</code>, <code>/sdd</code> and 35 <code>/sdd.&lt;name&gt;</code> stages)</td></tr>
          <tr><td>Skills</td><td>42 skills</td></tr>
          <tr><td>npm dependencies</td><td>1 required (<code>acorn</code>) and 1 optional (<code>@anthropic-ai/sdk</code>)</td></tr>
          <tr><td>Languages with the verified cycle</td><td>JavaScript and TypeScript, Python, Go</td></tr>
        </tbody>
      </table>

      <h2>Who it is for</h2>
      <ul>
        <li><strong>If you program:</strong> check a change you already have with <code>fragua comprobar</code> (no model; with Docker or, if you decide so, without isolation), or build with specification, tests and traceability. Building uses your API key, a local model or, experimentally, your subscription.</li>
        <li><strong>If you do not program:</strong> a simple web page, with no key and no Docker and with help to install: <a href="https://github.com/carlos060798/FORGE/blob/main/docs/QUIERO-CREAR-ALGO.md">QUIERO-CREAR-ALGO.md</a> (Spanish). It has not been tried with people.</li>
        <li><strong>Not yet:</strong> building a program with accounts, data or payments on your own if you do not program, nor anything headed for production.</li>
      </ul>

      <h2>Tools: beta targets and experimental ones</h2>
      <table>
        <thead><tr><th>Tool</th><th>Status in this beta</th><th>What was observed and what was not</th></tr></thead>
        <tbody>
          <tr><td><strong>Claude Code</strong></td><td>Target</td><td>Receives commands, subagents, skills and the hooks-based guard. Tested with automated tests and an emulated installation; the guard was seen blocking in sessions without an interface, not in an interactive one.</td></tr>
          <tr><td><strong>Codex CLI</strong></td><td>Target</td><td>Receives skills, roles, native agents and the hooks-based guard. Partly checked and without a model (Codex 0.172.0); not tested end to end with a model.</td></tr>
          <tr><td>Antigravity, Gemini CLI, opencode, Cursor, Windsurf, GitHub Copilot, Kiro, Zed, Goose, the common folder and the generic one</td><td>Experimental</td><td>Files are written according to each tool's documentation; none has been used in a real session, and Kiro, Zed and Goose have no guard. Gemini CLI was partly checked, without a model (0.71.1).</td></tr>
        </tbody>
      </table>
      <p>Windows 10 and 11 is the reference; Linux is experimental and macOS is untested.</p>

      <h2>How it is used</h2>
      <p>Fragua installs one variant per tool: Claude Code receives commands and subagents; the others receive skills, adapted commands, roles and, for several, native agents and a hooks-based guard (registered without asking in Claude Code, Codex, Antigravity and opencode; optional in the rest); outside Claude Code, none of it has been tested end to end with a model in a real session (see docs/ANFITRIONES.md). The <code>fragua</code> CLI installs, diagnoses and verifies. See <a href="#instalacion">Installation</a>.</p>

      <div class="callout tip">
        <p><strong>Next:</strong> <a href="#instalacion">Installation and first use</a>, or the one-page guide <a href="https://github.com/carlos060798/FORGE/blob/main/docs/PRIMEROS-15-MINUTOS.md">First steps</a> (Spanish).</p>
      </div>
    `
    }
  },
  "ciclo-verificado": {
    seccion: "overview",
    es: {
      titulo: "Ciclo verificado",
      html: `
      <h1>Ciclo verificado</h1>
      <p class="lead">Es el modo por defecto de la 5.0 para tareas de código. Una tarea solo se da por buena si sus pruebas pasan (con <code>pruebas_en: docker</code>, en un contenedor sin red; con <code>pruebas_en: equipo</code>, en tu equipo y sin aislamiento), y lo decide el código de salida, no un modelo.</p>

      ${DIAGRAMAS.ciclo.es}

      <h2>Los cinco pasos</h2>
      <ol>
        <li>Un agente escribe pruebas que <strong>deben fallar</strong> antes de que exista el código. Si no fallan, se pide revisión.</li>
        <li>Otro agente implementa y <strong>no puede tocar las pruebas</strong>.</li>
        <li>Con <code>pruebas_en: equipo</code> las pruebas corren en tu equipo, sin aislamiento. Con <code>pruebas_en: docker</code> corren en <strong>Docker, sin red</strong>, con raíz de solo lectura y límites de tiempo y memoria.</li>
        <li><strong>Decide el código de salida</strong> de las pruebas. Además se mide cuánto detectan las pruebas alterando el código (mutación) y se desconfía de un «pasa» sospechoso.</li>
        <li><strong>Tope de gasto</strong> por sesión (2 USD por defecto) y pausa para que decida una persona cuando el ciclo no puede terminar solo.</li>
      </ol>

      <h2>Cuándo se pausa y te pregunta</h2>
      <table>
        <thead><tr><th>Motivo</th><th>Qué significa</th></tr></thead>
        <tbody>
          <tr><td>Dependencia o configuración</td><td>El modelo quiso añadir un paquete o tocar una configuración protegida. No se aplica solo.</td></tr>
          <tr><td>Sin progreso o iteraciones agotadas</td><td>Las pruebas siguen fallando igual tras varios intentos.</td></tr>
          <tr><td>Tope de gasto</td><td>La siguiente llamada no cabe en lo que queda del tope: no se hace y se guarda lo hecho. Con tu suscripción el tope es de llamadas y tokens por día.</td></tr>
          <tr><td>Entorno</td><td>Docker no responde o falló el contenedor.</td></tr>
          <tr><td>Pruebas débiles</td><td>Las pruebas pasan pero detectan poco del código.</td></tr>
        </tbody>
      </table>

      <h2>Opciones para ejecutarlo</h2>
      <ul>
        <li><strong>Antes de gastar:</strong> al firmar y al construir ves una estimación de llamadas y el tope. <code>fragua run --ver-contexto</code> enseña lo que recibirán los agentes, sin gastar.</li>
        <li><strong>Sin tocar tu carpeta:</strong> <code>fragua run --copia</code> trabaja en una rama propia de Git. <code>fragua copia</code> enseña qué cambió; <code>fragua copia traer</code> lo trae y <code>fragua copia descartar</code> lo descarta. Para dejarlo fijo: <code>motor.trabajar_en: copia</code>.</li>
        <li><strong>Si se cortó a medias:</strong> <code>fragua resume</code> retoma donde estaba; <code>fragua run</code> no empieza encima y sale con 3.</li>
        <li><strong>Si le falta un dato:</strong> <code>fragua resume --nota "&lt;dato&gt;"</code>. La nota no cambia lo que firmaste.</li>
        <li><strong>Un resultado acordado antes:</strong> con <code>fragua ejemplos</code> firmas qué debe salir con unos datos, en JavaScript, TypeScript o Python; si el código no lo da, la tarea no se aprueba.</li>
        <li><strong>Al terminar</strong> dice cuántos errores puestos a propósito no notaron tus pruebas, y en qué línea.</li>
      </ul>

      <h2>Qué comprueba y qué no</h2>
      <ul>
        <li>El modelo no puede leer rutas vetadas ni escribir fuera del proyecto, ni ejecutar un comando propio: <code>ejecutar_pruebas</code> no admite parámetros.</li>
        <li>Con <code>pruebas_en: docker</code>, el código generado solo corre en un contenedor sin red.</li>
        <li><strong>No garantiza</strong> que las pruebas sean buenas: la medición por mutación lo mide, pero un adversario deliberado podría engañarla. Cada punto enlaza a su prueba en <a href="https://github.com/carlos060798/FORGE/blob/main/docs/GARANTIAS-Y-LIMITES.md">GARANTIAS-Y-LIMITES.md</a>.</li>
        <li>Con el mismo usuario del sistema, un agente comprometido podría falsificar un registro firmado. Es un límite declarado, no oculto.</li>
      </ul>

      <div class="callout warn">
        <p><strong>Estado.</strong> El aislamiento con Docker real está probado en Windows (Docker Desktop) y, en la integración continua, en Ubuntu (2026-12-31). Linux sigue siendo experimental y macOS está sin probar. Sin Docker puedes elegir <code>pruebas_en: equipo</code> en la especificación: se ejecuta <strong>sin aislamiento</strong> y se avisa. El motor clásico (<code>--motor clasico</code>) está retirado: sale con 7 y no ejecuta nada. Lo nuevo de la beta.4 solo tiene pruebas automáticas, sin un modelo real.</p>
      </div>

      <p>Más: <a href="https://github.com/carlos060798/FORGE/blob/main/docs/ciclo-verificado.md">ciclo-verificado.md</a> y <a href="https://github.com/carlos060798/FORGE/blob/main/docs/QUE-PASA-SI-FALLA.md">qué hacer si falla</a>.</p>
    `
    },
    en: {
      titulo: "Verified cycle",
      html: `
      <h1>Verified cycle</h1>
      <p class="lead">It is the default mode in 5.0 for code tasks. A task is only accepted if its tests pass (with <code>pruebas_en: docker</code>, in a container with no network; with <code>pruebas_en: equipo</code>, on your computer and with no isolation), and the exit code decides, not a model.</p>

      ${DIAGRAMAS.ciclo.en}

      <h2>The five steps</h2>
      <ol>
        <li>One agent writes tests that <strong>must fail</strong> before the code exists. If they do not fail, a review is requested.</li>
        <li>Another agent implements and <strong>cannot touch the tests</strong>.</li>
        <li>With <code>pruebas_en: equipo</code> the tests run on your computer, with no isolation. With <code>pruebas_en: docker</code> they run in <strong>Docker, with no network</strong>, read-only root and time and memory limits.</li>
        <li>The tests' <strong>exit code decides</strong>. The tests are also measured by altering the code (mutation), and a suspicious «pass» is distrusted.</li>
        <li>A <strong>spending cap</strong> per session (2 USD by default), and a pause for a person to decide when the cycle cannot finish alone.</li>
      </ol>

      <h2>When it pauses and asks you</h2>
      <table>
        <thead><tr><th>Reason</th><th>Meaning</th></tr></thead>
        <tbody>
          <tr><td>Dependency or configuration</td><td>The model wanted to add a package or touch a protected configuration. It is not applied on its own.</td></tr>
          <tr><td>No progress or iterations exhausted</td><td>The tests keep failing the same way after several attempts.</td></tr>
          <tr><td>Spending cap</td><td>The next call does not fit in what is left of the cap: it is not made and the work done is saved. With your subscription the cap is on calls and tokens per day.</td></tr>
          <tr><td>Environment</td><td>Docker does not respond or the container failed.</td></tr>
          <tr><td>Weak tests</td><td>The tests pass but detect little of the code.</td></tr>
        </tbody>
      </table>

      <h2>Options to run it</h2>
      <ul>
        <li><strong>Before spending:</strong> when you sign and when you build you see an estimate of calls and the cap. <code>fragua run --ver-contexto</code> shows what the agents will receive, without spending.</li>
        <li><strong>Without touching your folder:</strong> <code>fragua run --copia</code> works on its own Git branch. <code>fragua copia</code> shows what changed; <code>fragua copia traer</code> brings it in and <code>fragua copia descartar</code> discards it. To make it permanent: <code>motor.trabajar_en: copia</code>.</li>
        <li><strong>If it was cut halfway:</strong> <code>fragua resume</code> picks up where it was; <code>fragua run</code> does not start on top of it and exits with 3.</li>
        <li><strong>If a fact is missing:</strong> <code>fragua resume --nota "&lt;fact&gt;"</code>. The note does not change what you signed.</li>
        <li><strong>A result agreed beforehand:</strong> with <code>fragua ejemplos</code> you sign what must come out for given data, in JavaScript, TypeScript or Python; if the code does not give it, the task is not approved.</li>
        <li><strong>At the end</strong> it says how many errors planted on purpose your tests did not notice, and on which line.</li>
      </ul>

      <h2>What it checks and what it does not</h2>
      <ul>
        <li>The model cannot read forbidden paths, write outside the project or run its own command: <code>ejecutar_pruebas</code> takes no parameters.</li>
        <li>With <code>pruebas_en: docker</code>, generated code only runs in a container with no network.</li>
        <li>It does <strong>not</strong> guarantee the tests are good: mutation measures that, but a deliberate adversary could fool it. Each point links to its test in <a href="https://github.com/carlos060798/FORGE/blob/main/docs/GARANTIAS-Y-LIMITES.md">GARANTIAS-Y-LIMITES.md</a> (Spanish).</li>
        <li>With the same operating-system user, a compromised agent could forge a signed record. It is a declared limit, not a hidden one.</li>
      </ul>

      <div class="callout warn">
        <p><strong>Status.</strong> Isolation with real Docker is tested on Windows (Docker Desktop) and, in continuous integration, on Ubuntu (2026-12-31). Linux is still experimental and macOS is untested. Without Docker you can choose <code>pruebas_en: equipo</code> in the specification: it runs <strong>without isolation</strong> and says so. The classic engine (<code>--motor clasico</code>) is retired: it exits with 7 and runs nothing. What is new in beta.4 only has automated tests, without a real model.</p>
      </div>

      <p>More: <a href="https://github.com/carlos060798/FORGE/blob/main/docs/ciclo-verificado.md">ciclo-verificado.md</a> and <a href="https://github.com/carlos060798/FORGE/blob/main/docs/QUE-PASA-SI-FALLA.md">what to do if it fails</a> (Spanish).</p>
    `
    }
  },
  capacidades: {
    seccion: "overview",
    es: {
      titulo: "Capacidades",
      html: `
      <h1>Capacidades</h1>
      <p class="lead">Fragua es un framework de desarrollo guiado por especificaciones en español: una persona aprueba la especificación, otro rol escribe las pruebas, el veredicto lo da el código de salida y un tope de gasto limita las llamadas al modelo. Herramientas objetivo: Claude Code y Codex CLI, con Windows como referencia; las demás herramientas son experimentales.</p>

      <div class="callout warn">
        <p><strong>Fragua es experimental y la mantiene una persona.</strong> La 5.0.0-beta.4 (2026-12-31) es una beta pública experimental: no la uses en producción ni sobre código que no puedas perder. Sus órdenes y formatos pueden cambiar y no hay plazos garantizados, salvo el acuse de recibo de un aviso de seguridad (14 días naturales). La fuente de referencia con cifras y fechas es <a href="https://github.com/carlos060798/FORGE/blob/main/docs/ESTADO-ACTUAL.md">ESTADO-ACTUAL.md</a>.</p>
      </div>

      <h2>Qué hace</h2>
      <ol>
        <li>Primero se escribe <strong>qué</strong> se quiere.</li>
        <li><strong>Una persona lo aprueba</strong> en su terminal.</li>
        <li>Se escriben pruebas que <strong>fallan</strong> y después el código.</li>
        <li>La tarea se da por buena según el <strong>código de salida de las pruebas</strong>, no según lo que opine un modelo.</li>
        <li>Todo queda en archivos dentro de la carpeta <code>.sdd/</code> de tu proyecto, así que se puede retomar entre sesiones.</li>
      </ol>
      <p>La aprobación prueba que alguien ejecutó la orden en una terminal con la clave local de ese equipo. No prueba quién revisó la especificación, no se puede comprobar en otro equipo ni sirve de prueba ante un tercero. Un agente con el mismo usuario del sistema podría falsificarla.</p>

      <h2>El pipeline</h2>
      <pre><code class="text">idea → discovery → ir → design → spec → [aprobación humana] → plan → tasks → code → done</code></pre>
      <p>Cada etapa deja un artefacto en <code>.sdd/</code> y se puede reanudar. No se pasa de <code>spec</code> a <code>plan</code> sin <code>fragua aprobar spec</code>. Orquesta 18 agentes, 38 comandos y 42 skills desde una fuente neutral; un enrutador de anfitriones genera lo que cada herramienta entiende.</p>

      <h2>Dónde corren las pruebas</h2>
      <p>Se elige en la cabecera de cada especificación y la elección vale cuando la apruebas.</p>
      <table>
        <thead><tr><th>Elección</th><th>Qué pasa</th><th>Qué necesitas</th></tr></thead>
        <tbody>
          <tr><td><code>pruebas_en: equipo</code> (lo que proponen las especificaciones nuevas)</td><td>Las pruebas corren en tu equipo, <strong>sin aislamiento</strong>: el código que escribió el modelo se ejecuta con tus permisos.</td><td>Las herramientas de tu proyecto</td></tr>
          <tr><td><code>pruebas_en: docker</code></td><td>Las pruebas corren en un contenedor sin red.</td><td>Docker en marcha</td></tr>
          <tr><td>Sin el campo (especificaciones anteriores)</td><td>Igual que <code>docker</code>.</td><td>Docker en marcha</td></tr>
        </tbody>
      </table>
      <p>La orden <code>fragua verificar</code> y el servidor de herramientas (<code>fragua mcp</code>, herramienta <code>ejecutar_pruebas</code>) exigen Docker en cualquier caso. <code>fragua comprobar</code> también lo usa, salvo que una persona elija <code>--sin-aislar</code>. Los lenguajes del ciclo son JavaScript y TypeScript, Python y Go. Más en <a href="#ciclo-verificado">Ciclo verificado</a>.</p>

      <h2>Sin construir con un modelo</h2>
      <table>
        <thead><tr><th>Quiero…</th><th>Orden</th></tr></thead>
        <tbody>
          <tr><td>Saber si mis pruebas demuestran un cambio que ya tengo</td><td><code>fragua comprobar</code></td></tr>
          <tr><td>Ver, criterio a criterio, si se cumplió lo que pedí</td><td><code>fragua pedido</code> (con <code>--probar</code> usa la aplicación en tu Chrome o Edge)</td></tr>
          <tr><td>Arreglar un fallo pequeño sin plan ni tareas</td><td><code>fragua defecto</code>: se cierra con una prueba que falla antes y pasa después, y con tu firma</td></tr>
          <tr><td>Saber qué rige hoy</td><td><code>fragua vigente</code> reúne los requisitos de lo que cerraste y aprobaste; no comprueba que el código los cumpla</td></tr>
          <tr><td>Abrir lo que construí</td><td><code>fragua abrir</code></td></tr>
          <tr><td>Guardar una versión y volver a ella</td><td><code>fragua versiones guardar</code> y <code>fragua volver</code></td></tr>
          <tr><td>Revisar una página web y prepararla para subirla</td><td><code>fragua comprobar-sitio</code> y <code>fragua preparar-publicacion</code> (no publica nada)</td></tr>
        </tbody>
      </table>
      <p>Todas las órdenes: <a href="#api-comandos">API y Comandos</a>. Con ejemplos completos: <a href="https://github.com/carlos060798/FORGE/blob/main/docs/CASOS-DE-USO.md">CASOS-DE-USO.md</a>.</p>

      <h2>Qué es agnóstico y qué no</h2>
      <p>Tres niveles, de más a menos independiente de la herramienta. Ninguna herramienta, tampoco Claude Code, está probada de principio a fin con un modelo en esta versión.</p>
      <table>
        <thead><tr><th>Nivel</th><th>Qué es</th><th>Estado fuera de Claude Code</th></tr></thead>
        <tbody>
          <tr><td><strong>Motor</strong></td><td><code>fragua run</code>, <code>resume</code>, <code>verificar</code>, el servidor MCP y la API HTTP. El ciclo verificado y el aislamiento con Docker</td><td>No depende de la herramienta anfitriona. Con llamadas reales solo hay ejecuciones sueltas: con Anthropic y dos con Gemini por la vía compatible con OpenAI. OpenAI y Ollama, contra servidores falsos</td></tr>
          <tr><td><strong>Metodología</strong></td><td>Comandos, agentes y skills</td><td>Una fuente neutral y una variante por herramienta. Sin subagentes, un rol se ejecuta en la misma conversación</td></tr>
          <tr><td><strong>Guardián</strong></td><td>Reglas que bloquean comandos destructivos, secretos y escrituras de agentes de solo lectura</td><td>Por hooks. Gemini CLI y Windsurf fallan abiertos; Kiro, Zed y Goose no tienen guardián. Es una red de seguridad, no un límite de seguridad</td></tr>
        </tbody>
      </table>
      <p>Qué se comprobó en cada herramienta de verdad, qué con una simulación y qué sale solo de su documentación: <a href="https://github.com/carlos060798/FORGE/blob/main/docs/ANFITRIONES.md">ANFITRIONES.md</a>.</p>

      <h2>Qué no hace</h2>
      <ul>
        <li>No es un modelo ni un asistente: usa el tuyo, con tu clave, un modelo local o tu suscripción, y el gasto es tuyo. No es un servicio en la nube.</li>
        <li>No garantiza que el código sea correcto ni seguro: pasar las pruebas solo dice que pasan esas pruebas.</li>
        <li>Su guardián no es una barrera de seguridad: detiene errores comunes y se puede esquivar.</li>
        <li>Probar en el equipo no aísla: una prueba puede escribir fuera de su carpeta de trabajo.</li>
        <li>Sin comprobar: la elección «equipo» no se ha usado nunca con un modelo real; ninguna herramienta de código está probada de principio a fin; no se ha probado con personas ajenas al proyecto. Linux es experimental y macOS está sin probar; las integraciones con GitHub, GitLab y Jira solo se han probado contra servidores simulados, y el flujo de integración continua no se ha ejecutado ni en GitHub ni en GitLab.</li>
      </ul>

      <div class="callout tip">
        <p><strong>Coste.</strong> Con <strong>tu clave de API</strong> es un gasto <strong>aparte de tu suscripción</strong> a la herramienta de código. Con <strong>tu suscripción</strong> (experimental, Claude Code o Codex) gastas el cupo de tu plan: no se mide en dinero y el tope es de 60 llamadas y 600.000 tokens por proyecto y día; revisa las condiciones de tu proveedor. El tope en dinero (2 USD por sesión) es una estimación propia, no contrastada con ninguna factura, y antes de cada llamada comprueba que cabe entera (<a href="https://github.com/carlos060798/FORGE/blob/main/docs/PROBLEMAS-CONOCIDOS.md">G-11 en PROBLEMAS-CONOCIDOS.md</a>): pon además un límite en la cuenta de tu proveedor.</p>
        <p><strong>Datos.</strong> Fragua se ejecuta en tu equipo; no hay una cuenta ni un servidor de Fragua que reciba tus datos. Las instrucciones y los fragmentos de tu código que el ciclo incluye en las llamadas al modelo van al proveedor que tú configures. Qué queda escrito con datos tuyos y cómo se borra: <a href="https://github.com/carlos060798/FORGE/blob/main/docs/PRIMEROS-15-MINUTOS.md">PRIMEROS-15-MINUTOS.md</a>, apartado 6.</p>
      </div>

      <p>Más: <a href="https://github.com/carlos060798/FORGE/blob/main/docs/QUE-ES-FRAGUA.md">qué es Fragua, qué hace y qué no, con simulaciones</a> · <a href="https://github.com/carlos060798/FORGE/blob/main/README.md">README</a>.</p>
    `
    },
    en: {
      titulo: "Capabilities",
      html: `
      <h1>Capabilities</h1>
      <p class="lead">Fragua is a specification-driven development framework in Spanish: a person approves the specification, a different role writes the tests, the verdict comes from the exit code and a spending cap limits the calls to the model. Target tools: Claude Code and Codex CLI, with Windows as the reference; the other tools are experimental.</p>

      <div class="callout warn">
        <p><strong>Fragua is experimental and maintained by one person.</strong> 5.0.0-beta.4 (2026-12-31) is a public experimental beta: do not use it in production or on code you cannot afford to lose. Its commands and formats may change and there are no guaranteed deadlines, except acknowledging a security report within 14 calendar days. The reference source with figures and dates is <a href="https://github.com/carlos060798/FORGE/blob/main/docs/ESTADO-ACTUAL.md">ESTADO-ACTUAL.md</a> (Spanish).</p>
      </div>

      <h2>What it does</h2>
      <ol>
        <li>First you write <strong>what</strong> you want.</li>
        <li><strong>A person approves it</strong> in their terminal.</li>
        <li>Tests that <strong>fail</strong> are written, then the code.</li>
        <li>A task is accepted according to the <strong>exit code of the tests</strong>, not according to what a model thinks.</li>
        <li>Everything stays in files inside your project's <code>.sdd/</code> folder, so work can be resumed between sessions.</li>
      </ol>
      <p>The approval proves that someone ran the command in a terminal with that computer's local key. It does not prove who reviewed the specification, it cannot be checked on another computer and it is not proof to a third party. An agent running as the same operating-system user could forge it.</p>

      <h2>The pipeline</h2>
      <pre><code class="text">idea → discovery → ir → design → spec → [human approval] → plan → tasks → code → done</code></pre>
      <p>Each stage leaves an artifact in <code>.sdd/</code> and can be resumed. You cannot move from <code>spec</code> to <code>plan</code> without <code>fragua aprobar spec</code>. It orchestrates 18 agents, 38 commands and 42 skills from one neutral source; a host router generates what each tool understands.</p>

      <h2>Where the tests run</h2>
      <p>It is chosen in the header of each specification and the choice holds when you approve it.</p>
      <table>
        <thead><tr><th>Choice</th><th>What happens</th><th>What you need</th></tr></thead>
        <tbody>
          <tr><td><code>pruebas_en: equipo</code> (what new specifications propose)</td><td>The tests run on your computer, <strong>with no isolation</strong>: the code the model wrote runs with your permissions.</td><td>Your project's tools</td></tr>
          <tr><td><code>pruebas_en: docker</code></td><td>The tests run in a container with no network.</td><td>Docker running</td></tr>
          <tr><td>No field (older specifications)</td><td>Same as <code>docker</code>.</td><td>Docker running</td></tr>
        </tbody>
      </table>
      <p><code>fragua verificar</code> and the tools server (<code>fragua mcp</code>, tool <code>ejecutar_pruebas</code>) require Docker in every case. <code>fragua comprobar</code> uses it too, unless a person chooses <code>--sin-aislar</code>. The cycle's languages are JavaScript and TypeScript, Python and Go. More in <a href="#ciclo-verificado">Verified cycle</a>.</p>

      <h2>Without building with a model</h2>
      <table>
        <thead><tr><th>I want to…</th><th>Command</th></tr></thead>
        <tbody>
          <tr><td>Know whether my tests prove a change I already have</td><td><code>fragua comprobar</code></td></tr>
          <tr><td>See, criterion by criterion, whether what I asked for was met</td><td><code>fragua pedido</code> (with <code>--probar</code> it uses the application in your Chrome or Edge)</td></tr>
          <tr><td>Fix a small bug without a plan or tasks</td><td><code>fragua defecto</code>: it closes with a test that fails before and passes after, and with your signature</td></tr>
          <tr><td>Know what is in force today</td><td><code>fragua vigente</code> gathers the requirements of what you closed and approved; it does not check that the code meets them</td></tr>
          <tr><td>Open what I built</td><td><code>fragua abrir</code></td></tr>
          <tr><td>Save a version and go back to it</td><td><code>fragua versiones guardar</code> and <code>fragua volver</code></td></tr>
          <tr><td>Review a web page and prepare it for upload</td><td><code>fragua comprobar-sitio</code> and <code>fragua preparar-publicacion</code> (it publishes nothing)</td></tr>
        </tbody>
      </table>
      <p>All the commands: <a href="#api-comandos">API and Commands</a>. With complete examples: <a href="https://github.com/carlos060798/FORGE/blob/main/docs/CASOS-DE-USO.md">CASOS-DE-USO.md</a> (Spanish).</p>

      <h2>What is host-agnostic and what is not</h2>
      <p>Three levels, from most to least independent of the tool. No tool, Claude Code included, has been tested end to end with a model in this version.</p>
      <table>
        <thead><tr><th>Level</th><th>What it is</th><th>Status outside Claude Code</th></tr></thead>
        <tbody>
          <tr><td><strong>Engine</strong></td><td><code>fragua run</code>, <code>resume</code>, <code>verificar</code>, the MCP server and the HTTP API. The verified cycle and Docker isolation</td><td>Does not depend on the host tool. With real calls there are only isolated runs: with Anthropic, and two with Gemini through the OpenAI-compatible route. OpenAI and Ollama, against fake servers</td></tr>
          <tr><td><strong>Methodology</strong></td><td>Commands, agents and skills</td><td>One neutral source and one variant per tool. Without subagents, a role runs in the same conversation</td></tr>
          <tr><td><strong>Guardian</strong></td><td>Rules that block destructive commands, secrets and writes by read-only agents</td><td>Through hooks. Gemini CLI and Windsurf fail open; Kiro, Zed and Goose have no guardian. It is a safety net, not a security boundary</td></tr>
        </tbody>
      </table>
      <p>What was checked in each real tool, what with a simulation and what comes only from its documentation: <a href="https://github.com/carlos060798/FORGE/blob/main/docs/ANFITRIONES.md">ANFITRIONES.md</a> (Spanish).</p>

      <h2>What it does not do</h2>
      <ul>
        <li>It is not a model or an assistant: it uses yours, with your key, a local model or your subscription, and the spending is yours. It is not a cloud service.</li>
        <li>It does not guarantee the code is correct or secure: passing the tests only says those tests pass.</li>
        <li>Its guardian is not a security barrier: it stops common mistakes and can be bypassed.</li>
        <li>Testing on your computer does not isolate: a test can write outside its working folder.</li>
        <li>Unchecked: the «equipo» choice has never been used with a real model; no coding tool is tested end to end; it has not been tried with people outside the project. Linux is experimental and macOS is untested; the GitHub, GitLab and Jira integrations were only tested against simulated servers, and the continuous integration workflow has never run on GitHub or GitLab.</li>
      </ul>

      <div class="callout tip">
        <p><strong>Cost.</strong> With <strong>your API key</strong> the spending is <strong>separate from your subscription</strong> to the coding tool. With <strong>your subscription</strong> (experimental, Claude Code or Codex) you use up your plan's quota: it is not measured in money and the cap is 60 calls and 600,000 tokens per project and day; check your provider's terms. The money cap (2 USD per session) is Fragua's own estimate, not checked against any invoice, and before each call it checks that the whole call fits (<a href="https://github.com/carlos060798/FORGE/blob/main/docs/PROBLEMAS-CONOCIDOS.md">G-11 in PROBLEMAS-CONOCIDOS.md</a>, Spanish): also set a limit in your provider's account.</p>
        <p><strong>Data.</strong> Fragua runs on your computer; there is no Fragua account or server that receives your data. The instructions and the fragments of your code that the cycle includes in the model calls go to the provider you configure. What is written with your data and how to delete it: <a href="https://github.com/carlos060798/FORGE/blob/main/docs/PRIMEROS-15-MINUTOS.md">PRIMEROS-15-MINUTOS.md</a> (Spanish), section 6.</p>
      </div>

      <p>More: <a href="https://github.com/carlos060798/FORGE/blob/main/docs/QUE-ES-FRAGUA.md">what Fragua is, what it does and does not do, with simulations</a> (Spanish) · <a href="https://github.com/carlos060798/FORGE/blob/main/README.en.md">README</a>.</p>
    `
    }
  },
  limitaciones: {
    seccion: "overview",
    es: {
      titulo: "Limitaciones",
      html: `
      <h1>Limitaciones</h1>
      <p class="lead">Lo que está probado, lo que no, y los límites que conviene conocer antes de usarlo. La fuente al día es <a href="https://github.com/carlos060798/FORGE/blob/main/docs/ESTADO-ACTUAL.md">ESTADO-ACTUAL.md</a>.</p>

      <div class="callout warn">
        <p><strong>Lee esto primero.</strong> Fragua es una beta pública experimental, la mantiene una persona y varias partes no se han probado fuera de Windows.</p>
      </div>

      <h2>Sin probar</h2>
      <table>
        <thead><tr><th>Qué</th><th>Estado</th></tr></thead>
        <tbody>
          <tr><td>Aislamiento con Docker real en Linux y macOS</td><td>Probado en Windows (Docker Desktop) y, en la integración continua, en Ubuntu (2026-12-31). En el equipo Linux de una persona y en macOS, sin probar. Linux es experimental.</td></tr>
          <tr><td>OpenAI y Ollama con modelo real</td><td>Probados con dobles de prueba; sin ejecución real.</td></tr>
          <tr><td>Integraciones con GitHub, GitLab y Jira</td><td>Probadas solo contra servidores simulados.</td></tr>
          <tr><td>Flujo de integración continua</td><td>Nunca ejecutado en GitHub ni en GitLab.</td></tr>
          <tr><td>Construir con tu suscripción</td><td>Experimental. Revisa las condiciones de tu proveedor.</td></tr>
          <tr><td>Lo nuevo de la beta.4</td><td>Pruebas automáticas y casos pequeños; nada con un modelo real ni con personas. La comprobación al terminar tu asistente no se ha probado en una sesión real.</td></tr>
          <tr><td>Gasto calculado frente a una factura</td><td>No comparado todavía.</td></tr>
          <tr><td>Modelo real con tareas grandes</td><td>Probado con Anthropic en tareas pequeñas de JavaScript, Python y Go.</td></tr>
        </tbody>
      </table>

      <h2>Límites de diseño</h2>
      <table>
        <thead><tr><th>Límite</th><th>Detalle</th></tr></thead>
        <tbody>
          <tr><td>La aprobación no prueba revisión</td><td><code>fragua aprobar spec</code> prueba que alguien ejecutó la aprobación en una terminal real, no que la leyó. Con el mismo usuario del sistema, un agente comprometido podría falsificar el registro firmado.</td></tr>
          <tr><td>El guardián es una red de seguridad</td><td>Analiza texto: alias, funciones de shell o scripts ejecutados después no se resuelven. No es un límite. La defensa principal son los permisos de la herramienta de código.</td></tr>
          <tr><td>Sin colaboración multiusuario</td><td>El estado vive en <code>.sdd/</code> y no hay bloqueo entre personas. Está en el plan, no implementado.</td></tr>
          <tr><td>Cobertura de lenguajes</td><td>El ciclo verificado cubre JavaScript y TypeScript, Python y Go.</td></tr>
          <tr><td>Sin Docker</td><td><code>pruebas_en: equipo</code> ejecuta el código generado en tu equipo, sin aislamiento, y lo avisa. <code>fragua comprobar --sin-aislar</code> hace lo mismo con tus pruebas, con tus permisos y con red. <code>fragua verificar</code> no funciona sin Docker.</td></tr>
          <tr><td>Mantenimiento</td><td>Una persona, sin plazos de respuesta garantizados.</td></tr>
        </tbody>
      </table>

      <h2>Requisitos duros</h2>
      <ul>
        <li>Node.js ≥ 20. El guardián es un proceso de Node: sin Node no se ejecuta. En Claude Code, que bloquee en ese caso exige la versión 2.1.295 o posterior, y no está probado en una sesión real.</li>
        <li>Docker en marcha, si la especificación elige aislar las pruebas y para <code>comprobar</code> (salvo con <code>--sin-aislar</code>) y <code>verificar</code>.</li>
        <li>Para construir, un proveedor: una clave de API en tu entorno (con un tope de gasto en su cuenta), un modelo local o, de forma experimental, tu suscripción. Comprobar no usa ningún modelo.</li>
      </ul>

      <p>Detalle completo: <a href="https://github.com/carlos060798/FORGE/blob/main/docs/PROBLEMAS-CONOCIDOS.md">PROBLEMAS-CONOCIDOS.md</a> y <a href="https://github.com/carlos060798/FORGE/blob/main/docs/limitations.md">limitations.md</a>.</p>
    `
    },
    en: {
      titulo: "Limitations",
      html: `
      <h1>Limitations</h1>
      <p class="lead">What is tested, what is not, and the limits worth knowing before you use it. The up-to-date source is <a href="https://github.com/carlos060798/FORGE/blob/main/docs/ESTADO-ACTUAL.md">ESTADO-ACTUAL.md</a> (Spanish).</p>

      <div class="callout warn">
        <p><strong>Read this first.</strong> Fragua is a public experimental beta, maintained by one person, and several parts have not been tested outside Windows.</p>
      </div>

      <h2>Not tested</h2>
      <table>
        <thead><tr><th>What</th><th>Status</th></tr></thead>
        <tbody>
          <tr><td>Isolation with real Docker on Linux and macOS</td><td>Tested on Windows (Docker Desktop) and, in continuous integration, on Ubuntu (2026-12-31). On a person's Linux computer and on macOS, untested. Linux is experimental.</td></tr>
          <tr><td>OpenAI and Ollama with a real model</td><td>Tested with test doubles; no real run.</td></tr>
          <tr><td>GitHub, GitLab and Jira integrations</td><td>Tested only against simulated servers.</td></tr>
          <tr><td>Continuous integration workflow</td><td>Never run on GitHub or GitLab.</td></tr>
          <tr><td>Building with your subscription</td><td>Experimental. Check your provider's terms.</td></tr>
          <tr><td>What is new in beta.4</td><td>Automated tests and small cases; nothing with a real model or with people. The check when your assistant finishes has not been tried in a real session.</td></tr>
          <tr><td>Computed spending against an invoice</td><td>Not compared yet.</td></tr>
          <tr><td>Real model on large tasks</td><td>Tested with Anthropic on small JavaScript, Python and Go tasks.</td></tr>
        </tbody>
      </table>

      <h2>Design limits</h2>
      <table>
        <thead><tr><th>Limit</th><th>Detail</th></tr></thead>
        <tbody>
          <tr><td>Approval does not prove review</td><td><code>fragua aprobar spec</code> proves someone ran the approval in a real terminal, not that they read it. With the same operating-system user, a compromised agent could forge the signed record.</td></tr>
          <tr><td>The guard is a safety net</td><td>It analyses text: aliases, shell functions or scripts run later are not resolved. It is not a boundary. The main defence is the coding tool's permissions.</td></tr>
          <tr><td>No multi-user collaboration</td><td>State lives in <code>.sdd/</code> and there is no locking between people. It is planned, not implemented.</td></tr>
          <tr><td>Language coverage</td><td>The verified cycle covers JavaScript and TypeScript, Python and Go.</td></tr>
          <tr><td>Without Docker</td><td><code>pruebas_en: equipo</code> runs generated code on your machine, without isolation, and says so. <code>fragua comprobar --sin-aislar</code> does the same with your tests, with your permissions and with network. <code>fragua verificar</code> does not work without Docker.</td></tr>
          <tr><td>Maintenance</td><td>One person, with no guaranteed response times.</td></tr>
        </tbody>
      </table>

      <h2>Hard requirements</h2>
      <ul>
        <li>Node.js ≥ 20. The guard is a Node process: without Node it does not run. In Claude Code, blocking in that case needs version 2.1.295 or later, and it has not been tested in a real session.</li>
        <li>Docker running, if the specification chooses to isolate the tests and for <code>comprobar</code> (except with <code>--sin-aislar</code>) and <code>verificar</code>.</li>
        <li>To build, a provider: an API key in your environment (with a spending cap in its account), a local model or, experimentally, your subscription. Checking uses no model.</li>
      </ul>

      <p>Full detail: <a href="https://github.com/carlos060798/FORGE/blob/main/docs/PROBLEMAS-CONOCIDOS.md">PROBLEMAS-CONOCIDOS.md</a> and <a href="https://github.com/carlos060798/FORGE/blob/main/docs/limitations.md">limitations.md</a> (Spanish).</p>
    `
    }
  },
  madurez: {
    seccion: "overview",
    es: {
      titulo: "Análisis de Madurez",
      html: `
      <h1>Análisis de Madurez</h1>
      <p class="lead">Estado de cada área de Fragua 5.0.0-beta.4 según lo que declara ESTADO-ACTUAL.md (versión del 2026-12-30; las mediciones tienen su propia fecha allí). Qué está respaldado por pruebas automáticas, qué se probó con Docker o un modelo real y qué no. Cifras y commits en <a href="https://github.com/carlos060798/FORGE/blob/main/docs/ESTADO-ACTUAL.md">ESTADO-ACTUAL.md</a>.</p>

      <div class="callout warn">
        <p>Una suite verde no es lo mismo que una prueba en producción: <strong>no hay usuarios externos medidos todavía</strong>. Fragua es experimental.</p>
      </div>

      <h2>Última pasada de la suite</h2>
      <p>2026-12-30, Windows 11, sin Docker real, sobre el commit <code>521b5631</code>: 10619 pruebas, 10530 pasan, <strong>1 falla</strong>, 82 saltadas y 6 por hacer. No está en verde: la que falla es la regla I1, que pide firmas pendientes de la persona titular. Aparte, el banco de cambios sembrados de <code>fragua comprobar</code>, con Docker real, acertó 28 de 28 el mismo día; son casos pequeños hechos a propósito y no miden cuántos errores reales se detectan.</p>

      <h2>Por áreas</h2>

      <table>
        <thead><tr><th>Área</th><th>Respaldo</th><th>Qué falta</th></tr></thead>
        <tbody>
          <tr><td>Ciclo verificado (pruebas, implementación, mutación)</td><td>Pruebas automáticas; Docker real en Windows; modelo real en tareas pequeñas</td><td>Linux y macOS; tareas grandes; otros proveedores</td></tr>
          <tr><td>Aislamiento del código generado</td><td>Pruebas con Docker real en Windows (cifra y commit en ESTADO-ACTUAL.md): sin red, sin privilegios, raíz de solo lectura, tiempo y memoria acotados</td><td>Repetirlo en Linux</td></tr>
          <tr><td>Aprobación humana con registro firmado</td><td>Pruebas automáticas</td><td>Una terminal real en cada plataforma; separación del usuario del sistema</td></tr>
          <tr><td>Guardián de hooks</td><td>Pruebas y batería de evasiones; se le vio bloquear en Claude Code sin interfaz</td><td>Una sesión interactiva y otra herramienta. Es una red de seguridad, no un límite</td></tr>
          <tr><td>Comprobar un cambio (<code>fragua comprobar</code>)</td><td>Pruebas automáticas y casos sembrados con Docker real en Windows</td><td>Proyectos reales; Linux y macOS</td></tr>
          <tr><td>Lo nuevo de la beta.4 (<code>pedido</code>, <code>ejemplos</code>, <code>defecto</code>, <code>vigente</code>, <code>copia</code>, <code>abrir</code>, <code>versiones</code>)</td><td>Pruebas automáticas</td><td>Un modelo real, personas y revisión independiente</td></tr>
          <tr><td>Veredicto en integración continua</td><td>Pruebas automáticas del flujo y la plantilla</td><td>Ejecutarlo en GitHub y en GitLab</td></tr>
          <tr><td>Construir con tu suscripción</td><td>Experimental; pruebas automáticas</td><td>Una medición con un modelo real</td></tr>
          <tr><td>Cadena de evidencia y puertas de calidad</td><td>Pruebas automáticas; Docker falso para las puertas</td><td>Puertas con Docker real y modelo real</td></tr>
          <tr><td>Servidor MCP (perfil de verificación)</td><td>Pruebas automáticas; comprobado sin modelo con Gemini CLI 0.71.1 y Codex 0.172.0</td><td>Una sesión con un modelo</td></tr>
          <tr><td>API HTTP local y panel</td><td>Pruebas automáticas; desactivados por defecto</td><td>Uso externo</td></tr>
          <tr><td>Proveedores OpenAI y Ollama</td><td>Conformidad con dobles de prueba</td><td>Una ejecución con modelo real</td></tr>
          <tr><td>Integraciones GitHub, GitLab y Jira</td><td>Servidores simulados</td><td>Cuentas reales</td></tr>
          <tr><td>Instalación en otras herramientas</td><td>Pruebas automáticas; en parte y sin modelo en Codex CLI 0.172.0 y Gemini CLI 0.71.1</td><td>De principio a fin con un modelo en cualquiera. Cada herramienta recibe su variante (Claude Code: comandos, subagentes y hooks); el guardián por hooks se registra sin pedirlo en Claude Code, Codex, Antigravity y opencode y es opcional en el resto (falla abierto en varias)</td></tr>
          <tr><td>Distribución</td><td>En npm, con la etiqueta <code>beta</code></td><td>Revisión independiente; usuarios externos</td></tr>
        </tbody>
      </table>
    `
    },
    en: {
      titulo: "Maturity Analysis",
      html: `
      <h1>Maturity Analysis</h1>
      <p class="lead">Status of each area of Fragua 5.0.0-beta.4 according to what ESTADO-ACTUAL.md declares (2026-12-30 version; the measurements carry their own date there). What is backed by automated tests, what was tried with real Docker or a real model, and what was not. Figures and commits in <a href="https://github.com/carlos060798/FORGE/blob/main/docs/ESTADO-ACTUAL.md">ESTADO-ACTUAL.md</a> (Spanish).</p>

      <div class="callout warn">
        <p>A green suite is not the same as proof in production: <strong>no external users have been measured yet</strong>. Fragua is experimental.</p>
      </div>

      <h2>Latest run of the suite</h2>
      <p>2026-12-30, Windows 11, without real Docker, on commit <code>521b5631</code>: 10619 tests, 10530 pass, <strong>1 fails</strong>, 82 skipped and 6 to do. It is not green: the one that fails is rule I1, which asks for signatures still pending from the project owner. Separately, the bank of seeded changes for <code>fragua comprobar</code>, with real Docker, got 28 of 28 right on the same day; they are small cases made on purpose and do not measure how many real errors are detected.</p>

      <h2>By area</h2>

      <table>
        <thead><tr><th>Area</th><th>Backing</th><th>What is missing</th></tr></thead>
        <tbody>
          <tr><td>Verified cycle (tests, implementation, mutation)</td><td>Automated tests; real Docker on Windows; real model on small tasks</td><td>Linux and macOS; large tasks; other providers</td></tr>
          <tr><td>Isolation of generated code</td><td>Tests with real Docker on Windows (figure and commit in ESTADO-ACTUAL.md): no network, no privileges, read-only root, bounded time and memory</td><td>Repeat on Linux</td></tr>
          <tr><td>Human approval with signed record</td><td>Automated tests</td><td>A real terminal on each platform; separation from the system user</td></tr>
          <tr><td>Hook guard</td><td>Tests and an evasion battery; it was seen blocking in Claude Code without an interface</td><td>An interactive session and another tool. It is a safety net, not a boundary</td></tr>
          <tr><td>Checking a change (<code>fragua comprobar</code>)</td><td>Automated tests and seeded cases with real Docker on Windows</td><td>Real projects; Linux and macOS</td></tr>
          <tr><td>What is new in beta.4 (<code>pedido</code>, <code>ejemplos</code>, <code>defecto</code>, <code>vigente</code>, <code>copia</code>, <code>abrir</code>, <code>versiones</code>)</td><td>Automated tests</td><td>A real model, people and an independent review</td></tr>
          <tr><td>Verdict in continuous integration</td><td>Automated tests of the workflow and the template</td><td>Running it on GitHub and on GitLab</td></tr>
          <tr><td>Building with your subscription</td><td>Experimental; automated tests</td><td>A measurement with a real model</td></tr>
          <tr><td>Evidence chain and quality gates</td><td>Automated tests; fake Docker for gates</td><td>Gates with real Docker and a real model</td></tr>
          <tr><td>MCP server (verification profile)</td><td>Automated tests; checked without a model with Gemini CLI 0.71.1 and Codex 0.172.0</td><td>A session with a model</td></tr>
          <tr><td>Local HTTP API and dashboard</td><td>Automated tests; off by default</td><td>External use</td></tr>
          <tr><td>OpenAI and Ollama providers</td><td>Conformance with test doubles</td><td>A run with a real model</td></tr>
          <tr><td>GitHub, GitLab and Jira integrations</td><td>Simulated servers</td><td>Real accounts</td></tr>
          <tr><td>Installation in other tools</td><td>Automated tests; partly, and without a model, in Codex CLI 0.172.0 and Gemini CLI 0.71.1</td><td>End to end with a model in any of them. Each tool receives its own variant (Claude Code: commands, subagents and hooks); the hooks-based guard is registered without asking in Claude Code, Codex, Antigravity and opencode and is optional in the rest (fails open in several)</td></tr>
          <tr><td>Distribution</td><td>On npm, under the <code>beta</code> tag</td><td>Independent review; external users</td></tr>
        </tbody>
      </table>
    `
    }
  },
  arquitectura: {
    seccion: "technical",
    es: {
      titulo: "Arquitectura del Sistema",
      html: `
      <h1>Arquitectura del Sistema</h1>
      <p class="lead">Cómo está organizado Fragua (paquete <code>fragua</code>): qué piezas hay, cómo se relacionan y por dónde pasan los datos. Resume <a href="https://github.com/carlos060798/FORGE/blob/main/docs/architecture.md">architecture.md</a>.</p>

      <div class="callout warn">
        <p><strong>Estado de la fuente.</strong> <code>architecture.md</code> se revisó el 2026-12-30 contra la 5.0.0-beta.4, salvo el diagrama de componentes y las tablas de riesgos y de observabilidad, que son del 2026-11-10. Si algo difiere de <a href="https://github.com/carlos060798/FORGE/blob/main/docs/ESTADO-ACTUAL.md">ESTADO-ACTUAL.md</a> o de <a href="https://github.com/carlos060798/FORGE/blob/main/docs/referencia-cli.md">referencia-cli.md</a>, mandan esos.</p>
      </div>

      <h2>Vista general</h2>
      ${DIAGRAMAS.contexto.es}
      <p>El camino de una tarea, la puerta de escritura y las reglas de <code>comprobar</code>, también en diagramas: <a href="#como-funciona">Cómo funciona</a>.</p>

      <h2>Dos formas de usarlo, un mismo contenido</h2>
      <p>Las dos superficies comparten los artefactos de <code>.sdd/</code> pero no el mecanismo de ejecución.</p>
      <table>
        <thead><tr><th>Superficie</th><th>Qué la ejecuta</th><th>Qué aporta</th><th>Qué la protege</th></tr></thead>
        <tbody>
          <tr><td><strong>Dentro de la herramienta de código</strong></td><td>La propia herramienta lee lo que Fragua instala para ella. En Claude Code: comandos, agentes y skills; las demás reciben su variante (ver <a href="https://github.com/carlos060798/FORGE/blob/main/docs/ANFITRIONES.md">ANFITRIONES.md</a>)</td><td>La metodología guiada: descubrir, interpretar, especificar, planificar, implementar</td><td>Los hooks de <code>guardian/</code>, una red de seguridad, no un límite</td></tr>
          <tr><td><strong>Motor propio (<code>fragua run</code> / <code>fragua resume</code>)</strong></td><td>Código de <code>core/</code> con un proveedor de modelos configurado</td><td>El <a href="#ciclo-verificado">ciclo verificado</a>: implementar hasta que las pruebas pasen, con tope de gasto</td><td>El aislamiento con Docker si lo eliges (<code>pruebas_en: docker</code>), el estado sellado y los perfiles de agente</td></tr>
        </tbody>
      </table>
      <p>Los comandos son texto para el modelo, no código ejecutable. Lo que sí es código, y se prueba como tal, es <code>core/</code> y <code>cli/</code>. Con <code>pruebas_en: equipo</code> en una especificación aprobada, las pruebas corren en tu equipo, sin aislamiento.</p>

      <h2>Piezas principales</h2>
      <table>
        <thead><tr><th>Directorio</th><th>Qué es</th></tr></thead>
        <tbody>
          <tr><td><code>commands/</code>, <code>agents/</code>, <code>skills/</code>, <code>plantillas/</code></td><td>La metodología en Markdown</td></tr>
          <tr><td><code>cli/</code></td><td>La orden <code>fragua</code>: <code>index.js</code> despacha; instalar, verificar, aprobar</td></tr>
          <tr><td><code>core/</code></td><td>El motor, en JavaScript ESM sin compilar: <code>engine-cli.js</code> (<code>run</code>, <code>resume</code>), <code>ciclo/</code>, <code>sandbox/</code>, <code>llm-providers/</code>, <code>mcp/</code>, <code>api/</code>, <code>evidencia/</code>, <code>verificar/</code>, <code>puertas/</code>, <code>integraciones/</code> y la máquina de estados</td></tr>
          <tr><td><code>guardian/</code></td><td>Los hooks: guardián de herramientas, memoria de agentes, convenciones y contexto</td></tr>
          <tr><td><code>.sdd/</code> del proyecto</td><td>Estado, especificaciones, eventos y estado del ciclo</td></tr>
        </tbody>
      </table>
      <p><strong>No hay una arquitectura de capas estricta.</strong> Versiones anteriores presentaban un «modelo de seis capas» como si fuera una regla; nada en el código ni en las pruebas lo impone. Lo que sí está acotado es un puñado de dependencias prohibidas, listadas en <a href="#componentes">Componentes</a>.</p>

      <h2>Proveedores de modelos</h2>
      <p>El motor no fija un proveedor. Lo resuelve en este orden: la variable <code>FRAGUA_LLM_PROVIDER</code> de tu entorno, <code>llm.provider</code> en <code>.sdd/sdd.config.yaml</code> y, si nadie lo fija, las credenciales del entorno (<code>ANTHROPIC_API_KEY</code>, <code>OPENAI_API_KEY</code>, <code>OLLAMA_BASE_URL</code>, <code>GEMINI_API_KEY</code>, en ese orden). <strong>Sin ninguna señal el motor se detiene y no supone un proveedor.</strong> Un nombre desconocido también detiene la orden.</p>
      <table>
        <thead><tr><th>Proveedor</th><th>Estado de la prueba</th></tr></thead>
        <tbody>
          <tr><td><code>anthropic</code></td><td>Ejecuciones sueltas con llamadas reales, anteriores a esta versión</td></tr>
          <tr><td><code>openai</code> y compatibles, <code>ollama</code></td><td>Solo con servidores falsos</td></tr>
          <tr><td><code>gemini</code> (alias <code>google</code>)</td><td>Por HTTP, sin SDK; solo con un servidor falso. Constan dos ejecuciones reales con Gemini, pero por la vía compatible con OpenAI</td></tr>
          <tr><td><code>suscripcion-claude</code>, <code>suscripcion-codex</code></td><td>Experimental: el ciclo usa la sesión iniciada en Claude Code o Codex. Lo activa una persona con <code>fragua config set llm.provider</code></td></tr>
          <tr><td><code>stub</code></td><td>Respuestas fijas para pruebas; ninguna llamada real. Solo vale si lo pides tú</td></tr>
        </tbody>
      </table>
      <p>Los niveles son neutrales (<code>alto</code>, <code>medio</code>, <code>economico</code>). Un archivo del proyecto no puede dirigir la clave a otro servidor: la dirección y la clave del archivo se descartan salvo destinos que tú autorices. <strong>Ningún proveedor se ha probado con las funciones nuevas de 5.0 usando un modelo real.</strong></p>

      <h2>Estado y memoria</h2>
      <table>
        <thead><tr><th>Estado</th><th>Dónde</th></tr></thead>
        <tbody>
          <tr><td>Etapa del pipeline</td><td><code>.sdd/estado.json</code></td></tr>
          <tr><td>Eventos (solo adición)</td><td><code>.sdd/events.jsonl</code></td></tr>
          <tr><td>Estado del ciclo</td><td><code>.sdd/motor/</code>: puntos de guardado, diario, gasto y tope por sesión. La sesión y los puntos llevan un sello con una clave que vive <strong>fuera del proyecto</strong></td></tr>
          <tr><td>Memoria de agentes y observabilidad</td><td><code>.sdd/memoria/</code>, <code>.sdd/observabilidad/</code></td></tr>
        </tbody>
      </table>
      <ul>
        <li>Un estado sin sello válido <strong>se ignora</strong> y la tarea empieza de cero. Así un repositorio ajeno no puede traer un estado fabricado que el ciclo acepte (el sello usa una clave local del usuario, no es una garantía entre personas), y por eso un estado guardado en otro equipo, o tras perder la clave, no se puede reanudar.</li>
        <li>El ciclo guarda un punto tras cada nodo. Si el proceso se corta, al reanudar solo se repite el nodo en curso; un diario de llamadas evita pagar dos veces una respuesta ya recibida.</li>
      </ul>

      <h2>Orquestación</h2>
      <ul>
        <li><strong>El motor de tareas</strong> (<code>core/orchestrator.js</code>) ejecuta las tareas por niveles de dependencias. Con el ciclo verificado, las tareas de código se ejecutan en secuencia.</li>
        <li><strong>El ciclo verificado</strong> (<code>core/ciclo/</code>) decide el grafo con funciones puras: depende del código de salida y del estado, nunca del texto de un modelo. Un solo motor, sin librerías externas. Repite implementación y pruebas hasta <code>motor.max_iteraciones</code> (5 por defecto).</li>
        <li><strong>La salida de los agentes son archivos</strong>, no texto libre: un único punto decide qué se escribe, dónde y con qué contenido.</li>
        <li><strong>Circuit breaker.</strong> Cuenta fallos consecutivos de tareas (2 por agente por defecto) y degrada un único nivel global de ejecución (<code>confirmado</code>, <code>local</code>, <code>sandbox</code>) guardado en <code>.sdd/execution-level.json</code>; el guardián lo lee.</li>
        <li><strong>Agentes.</strong> Los 18 agentes son Markdown con cabecera. Lo que cada rol del ciclo (<code>planner</code>, <code>qa</code>, <code>coder</code>) puede hacer lo fija un perfil por rol, y el proyecto solo puede apretarlo. Siete agentes son de solo lectura en el guardián, y solo cuando este conoce la identidad del agente; si falta, avisa y esas guardas quedan desactivadas.</li>
      </ul>

      <h2>Interfaces hacia fuera</h2>
      <table>
        <thead><tr><th>Interfaz</th><th>Para qué</th></tr></thead>
        <tbody>
          <tr><td>CLI <code>fragua</code></td><td>Instalar, diagnosticar, lanzar y reanudar el ciclo, comprobar un cambio, verificar, aprobar. Ver <a href="#api-comandos">Referencia de comandos</a></td></tr>
          <tr><td>Servidor MCP</td><td>Que otro agente use las herramientas del ciclo. Perfil <code>completo</code>, <code>verificacion</code> (solo <code>verificar</code>, sin gasto) o <code>guardian</code>. No es una capa interna del ciclo</td></tr>
          <tr><td>API HTTP local</td><td>Lanzar y decidir tareas del ciclo desde un programa. Solo <code>127.0.0.1</code>, con token</td></tr>
          <tr><td>Panel (<code>fragua ui</code>)</td><td>Panel de solo lectura sobre <code>.sdd/</code>, solo <code>127.0.0.1</code>. Sin autenticación</td></tr>
          <tr><td>Integraciones externas</td><td>GitHub, GitLab y Jira con operaciones fijas. Probadas solo contra servidores falsos</td></tr>
          <tr><td>Esquemas del contrato público</td><td>Formatos versionados en <code>docs/contrato/</code>. Ver <a href="#contratos">Contratos</a></td></tr>
        </tbody>
      </table>

      <h2>Defensas en el código</h2>
      <p>Una regla atraviesa las defensas: <strong>el archivo del proyecto, que puede venir de un repositorio ajeno, nunca decide algo que protege a quien lo usa; solo puede apretar.</strong> Qué prueba cada una: <a href="https://github.com/carlos060798/FORGE/blob/main/docs/GARANTIAS-Y-LIMITES.md">GARANTIAS-Y-LIMITES.md</a>.</p>
      <ul>
        <li>El repositorio no dirige la clave a otro servidor, no sube el tope de gasto ni baja los precios, no pide más recursos del contenedor y no presenta una tarea como verificada con un estado fabricado.</li>
        <li>El modelo no lee rutas vetadas ni escribe fuera del proyecto; si cambia dependencias o configuración que se ejecuta sola, hay una pausa para que decida una persona.</li>
        <li>El guardián actúa antes de cada herramienta; ante un error propio, en unas herramientas bloquea y en otras deja pasar.</li>
      </ul>
      <p><strong>No cubren:</strong> secretos partidos o codificados, órdenes disimuladas que el guardián no reconoce, el núcleo del sistema compartido entre el contenedor y tu equipo, un adversario que imite las señales de la medición de pruebas, ni la preparación de la imagen, que instala dependencias con red.</p>

      <h2>Observabilidad</h2>
      <p>Registros de solo adición: <code>.sdd/events.jsonl</code> (transiciones y eventos del ciclo), <code>.sdd/motor/&lt;sesión&gt;/gasto.jsonl</code> (libro de gasto del ciclo, con los recuentos del proveedor y una lista interna de precios) y, en <code>.sdd/observabilidad/</code>, <code>consumo.jsonl</code> (una <strong>estimación</strong> del hook por tamaño), <code>mutaciones.jsonl</code>, <code>agent-tool-audit.jsonl</code> y <code>dlq.jsonl</code>. Son cifras distintas con fuentes distintas.</p>

      <p>Más: <a href="https://github.com/carlos060798/FORGE/blob/main/docs/architecture.md">architecture.md</a> · <a href="https://github.com/carlos060798/FORGE/blob/main/docs/mapa-de-modulos.md">mapa-de-modulos.md</a>.</p>
    `
    },
    en: {
      titulo: "System Architecture",
      html: `
      <h1>System Architecture</h1>
      <p class="lead">How Fragua (package <code>fragua</code>) is organized: which pieces exist, how they relate and where data flows. It summarizes <a href="https://github.com/carlos060798/FORGE/blob/main/docs/architecture.md">architecture.md</a> (Spanish).</p>

      <div class="callout warn">
        <p><strong>Status of the source.</strong> <code>architecture.md</code> was reviewed on 2026-12-30 against 5.0.0-beta.4, except the component diagram and the risk and observability tables, which are from 2026-11-10. If anything differs from <a href="https://github.com/carlos060798/FORGE/blob/main/docs/ESTADO-ACTUAL.md">ESTADO-ACTUAL.md</a> or <a href="https://github.com/carlos060798/FORGE/blob/main/docs/referencia-cli.md">referencia-cli.md</a>, those prevail.</p>
      </div>

      <h2>Overview</h2>
      ${DIAGRAMAS.contexto.en}
      <p>A task's path, the write gate and the rules of <code>comprobar</code>, also in diagrams: <a href="#como-funciona">How it works</a>.</p>

      <h2>Two ways to use it, one content</h2>
      <p>The two surfaces share the <code>.sdd/</code> artifacts but not the execution mechanism.</p>
      <table>
        <thead><tr><th>Surface</th><th>What runs it</th><th>What it provides</th><th>What protects it</th></tr></thead>
        <tbody>
          <tr><td><strong>Inside the coding tool</strong></td><td>The tool itself reads what Fragua installs for it. In Claude Code: commands, agents and skills; the others receive their variant (see <a href="https://github.com/carlos060798/FORGE/blob/main/docs/ANFITRIONES.md">ANFITRIONES.md</a>)</td><td>The guided methodology: discover, interpret, specify, plan, implement</td><td>The <code>guardian/</code> hooks, a safety net, not a boundary</td></tr>
          <tr><td><strong>Own engine (<code>fragua run</code> / <code>fragua resume</code>)</strong></td><td>Code in <code>core/</code> with a configured model provider</td><td>The <a href="#ciclo-verificado">verified cycle</a>: implement until the tests pass, with a spending cap</td><td>Docker isolation if you choose it (<code>pruebas_en: docker</code>), sealed state and agent profiles</td></tr>
        </tbody>
      </table>
      <p>Commands are text for the model, not executable code. What is code, and is tested as such, is <code>core/</code> and <code>cli/</code>. With <code>pruebas_en: equipo</code> in an approved specification, the tests run on your computer, with no isolation.</p>

      <h2>Main pieces</h2>
      <table>
        <thead><tr><th>Directory</th><th>What it is</th></tr></thead>
        <tbody>
          <tr><td><code>commands/</code>, <code>agents/</code>, <code>skills/</code>, <code>plantillas/</code></td><td>The methodology in Markdown</td></tr>
          <tr><td><code>cli/</code></td><td>The <code>fragua</code> command: <code>index.js</code> dispatches; install, verify, approve</td></tr>
          <tr><td><code>core/</code></td><td>The engine, in uncompiled ESM JavaScript: <code>engine-cli.js</code> (<code>run</code>, <code>resume</code>), <code>ciclo/</code>, <code>sandbox/</code>, <code>llm-providers/</code>, <code>mcp/</code>, <code>api/</code>, <code>evidencia/</code>, <code>verificar/</code>, <code>puertas/</code>, <code>integraciones/</code> and the state machine</td></tr>
          <tr><td><code>guardian/</code></td><td>The hooks: tool guardian, agent memory, conventions and context</td></tr>
          <tr><td>The project's <code>.sdd/</code></td><td>State, specifications, events and cycle state</td></tr>
        </tbody>
      </table>
      <p><strong>There is no strict layered architecture.</strong> Earlier versions presented a «six-layer model» as if it were a rule; nothing in the code or the tests enforces it. What is bounded is a handful of forbidden dependencies, listed in <a href="#componentes">Components</a>.</p>

      <h2>Model providers</h2>
      <p>The engine does not fix a provider. It resolves it in this order: the <code>FRAGUA_LLM_PROVIDER</code> variable in your environment, <code>llm.provider</code> in <code>.sdd/sdd.config.yaml</code> and, if nobody sets it, the environment credentials (<code>ANTHROPIC_API_KEY</code>, <code>OPENAI_API_KEY</code>, <code>OLLAMA_BASE_URL</code>, <code>GEMINI_API_KEY</code>, in that order). <strong>With no signal at all the engine stops and does not assume a provider.</strong> An unknown name also stops the command.</p>
      <table>
        <thead><tr><th>Provider</th><th>Test status</th></tr></thead>
        <tbody>
          <tr><td><code>anthropic</code></td><td>One-off runs with real calls, from before this version</td></tr>
          <tr><td><code>openai</code> and compatibles, <code>ollama</code></td><td>Only against fake servers</td></tr>
          <tr><td><code>gemini</code> (alias <code>google</code>)</td><td>Over HTTP, no SDK; only against a fake server. Two real runs with Gemini are on record, but through the OpenAI-compatible route</td></tr>
          <tr><td><code>suscripcion-claude</code>, <code>suscripcion-codex</code></td><td>Experimental: the cycle uses the session open in Claude Code or Codex. A person activates it with <code>fragua config set llm.provider</code></td></tr>
          <tr><td><code>stub</code></td><td>Fixed answers for tests; no real call. It only applies if you ask for it</td></tr>
        </tbody>
      </table>
      <p>The levels are neutral (<code>alto</code>, <code>medio</code>, <code>economico</code>). A project file cannot send the key to another server: the file's address and key are discarded except for destinations you authorize. <strong>No provider has been tried with the new 5.0 features using a real model.</strong></p>

      <h2>State and memory</h2>
      <table>
        <thead><tr><th>State</th><th>Where</th></tr></thead>
        <tbody>
          <tr><td>Pipeline stage</td><td><code>.sdd/estado.json</code></td></tr>
          <tr><td>Events (append only)</td><td><code>.sdd/events.jsonl</code></td></tr>
          <tr><td>Cycle state</td><td><code>.sdd/motor/</code>: save points, journal, spending and cap per session. The session and the points carry a seal made with a key that lives <strong>outside the project</strong></td></tr>
          <tr><td>Agent memory and observability</td><td><code>.sdd/memoria/</code>, <code>.sdd/observabilidad/</code></td></tr>
        </tbody>
      </table>
      <ul>
        <li>A state without a valid seal <strong>is ignored</strong> and the task starts from scratch. So a foreign repository cannot bring a fabricated state that the cycle accepts (the seal uses a key local to the user, it is not a guarantee between people), and that is why a state saved on another computer, or after losing the key, cannot be resumed.</li>
        <li>The cycle saves a point after each node. If the process is cut, on resume only the node in progress is repeated; a call journal avoids paying twice for a response already received.</li>
      </ul>

      <h2>Orchestration</h2>
      <ul>
        <li><strong>The task engine</strong> (<code>core/orchestrator.js</code>) runs tasks by dependency levels. With the verified cycle, code tasks run in sequence.</li>
        <li><strong>The verified cycle</strong> (<code>core/ciclo/</code>) decides the graph with pure functions: it depends on the exit code and the state, never on a model's text. One engine, with no external libraries. It repeats implementation and tests up to <code>motor.max_iteraciones</code> (5 by default).</li>
        <li><strong>Agent output is files</strong>, not free text: a single point decides what is written, where and with what content.</li>
        <li><strong>Circuit breaker.</strong> It counts consecutive task failures (2 per agent by default) and degrades a single global execution level (<code>confirmado</code>, <code>local</code>, <code>sandbox</code>) saved in <code>.sdd/execution-level.json</code>; the guardian reads it.</li>
        <li><strong>Agents.</strong> The 18 agents are Markdown with a header. What each cycle role (<code>planner</code>, <code>qa</code>, <code>coder</code>) can do is set by a per-role profile, and the project can only tighten it. Seven agents are read-only in the guardian, and only when the guardian knows the agent's identity; if it is missing it warns and those guards are off.</li>
      </ul>

      <h2>Outward interfaces</h2>
      <table>
        <thead><tr><th>Interface</th><th>What for</th></tr></thead>
        <tbody>
          <tr><td><code>fragua</code> CLI</td><td>Install, diagnose, launch and resume the cycle, check a change, verify, approve. See <a href="#api-comandos">Command reference</a></td></tr>
          <tr><td>MCP server</td><td>Lets another agent use the cycle's tools. Profile <code>completo</code>, <code>verificacion</code> (only <code>verificar</code>, no spending) or <code>guardian</code>. It is not an internal layer of the cycle</td></tr>
          <tr><td>Local HTTP API</td><td>Launch and decide cycle tasks from a program. Only <code>127.0.0.1</code>, with a token</td></tr>
          <tr><td>Panel (<code>fragua ui</code>)</td><td>Read-only panel over <code>.sdd/</code>, only <code>127.0.0.1</code>. No authentication</td></tr>
          <tr><td>External integrations</td><td>GitHub, GitLab and Jira with fixed operations. Tested only against fake servers</td></tr>
          <tr><td>Public contract schemas</td><td>Versioned formats in <code>docs/contrato/</code>. See <a href="#contratos">Contracts</a></td></tr>
        </tbody>
      </table>

      <h2>Defences in the code</h2>
      <p>One rule runs through the defences: <strong>the project file, which may come from someone else's repository, never decides anything that protects whoever uses it; it can only tighten.</strong> What tests each one: <a href="https://github.com/carlos060798/FORGE/blob/main/docs/GARANTIAS-Y-LIMITES.md">GARANTIAS-Y-LIMITES.md</a> (Spanish).</p>
      <ul>
        <li>The repository does not send the key to another server, does not raise the spending cap or lower the prices, does not ask for more container resources and does not present a task as verified with a fabricated state.</li>
        <li>The model does not read forbidden paths or write outside the project; if it changes dependencies or configuration that runs on its own, there is a pause for a person to decide.</li>
        <li>The guardian acts before each tool; on an error of its own it blocks in some tools and lets the action through in others.</li>
      </ul>
      <p><strong>They do not cover:</strong> split or encoded secrets, disguised commands the guardian does not recognize, the system kernel shared between the container and your computer, an adversary who imitates the signals of the test measurement, or image preparation, which installs dependencies with network access.</p>

      <h2>Observability</h2>
      <p>Append-only records: <code>.sdd/events.jsonl</code> (transitions and cycle events), <code>.sdd/motor/&lt;session&gt;/gasto.jsonl</code> (the cycle's spending ledger, using the provider's counts and an internal price list) and, in <code>.sdd/observabilidad/</code>, <code>consumo.jsonl</code> (a hook <strong>estimate</strong> by size), <code>mutaciones.jsonl</code>, <code>agent-tool-audit.jsonl</code> and <code>dlq.jsonl</code>. They are different figures with different sources.</p>

      <p>More: <a href="https://github.com/carlos060798/FORGE/blob/main/docs/architecture.md">architecture.md</a> · <a href="https://github.com/carlos060798/FORGE/blob/main/docs/mapa-de-modulos.md">mapa-de-modulos.md</a> (Spanish).</p>
    `
    }
  },
  componentes: {
    seccion: "technical",
    es: {
      titulo: "Componentes del Sistema",
      html: `
      <h1>Componentes del Sistema</h1>
      <p class="lead">Qué hay en cada directorio del repositorio, qué hace cada módulo clave y dónde se extiende. Resume <a href="https://github.com/carlos060798/FORGE/blob/main/docs/mapa-de-modulos.md">mapa-de-modulos.md</a>.</p>

      <div class="callout warn">
        <p><strong>Estado de la fuente.</strong> <code>mapa-de-modulos.md</code> está al día en nombres y carpetas desde el 2026-12-30. No se ha vuelto a comprobar el detalle de los módulos que ya describía, las dependencias entre capas (2026-12-06) ni la tabla «Dónde extender». Para el inventario completo, mira el árbol del repositorio y <a href="https://github.com/carlos060798/FORGE/blob/main/docs/CATALOGO-DE-FUNCIONALIDADES.md">CATALOGO-DE-FUNCIONALIDADES.md</a>.</p>
      </div>

      <h2>Directorios de primer nivel</h2>
      <table>
        <thead><tr><th>Directorio</th><th>Qué contiene</th></tr></thead>
        <tbody>
          <tr><td><code>core/</code></td><td>El motor, en JavaScript ESM sin compilar. Sin dependencia del anfitrión (Claude Code) salvo por tres archivos compartidos con los hooks</td></tr>
          <tr><td><code>cli/</code></td><td>La orden <code>fragua</code>. <code>cli/index.js</code> despacha; cada comando vive en <code>cli/comandos/</code> o en un archivo propio</td></tr>
          <tr><td><code>guardian/</code></td><td>Los hooks (guardián de herramientas, memoria de agentes, convenciones, contexto). Autónomos: se copian al proyecto del usuario</td></tr>
          <tr><td><code>commands/</code></td><td>Los 38 comandos (<code>/forge</code>, <code>/compact</code>, <code>/sdd</code> y las 35 etapas <code>/sdd.&lt;nombre&gt;</code>), en Markdown. Son la fuente de las skills generadas</td></tr>
          <tr><td><code>agents/</code></td><td>Los 18 agentes, un Markdown con cabecera cada uno</td></tr>
          <tr><td><code>skills/</code></td><td>Las 42 skills propias. <code>skills-generadas/</code> guarda una skill por comando, generada con <code>npm run generar-skills</code></td></tr>
          <tr><td><code>plantillas/</code></td><td>Plantillas de los artefactos SDD: especificación, plan, tareas, ADR, constitución</td></tr>
          <tr><td><code>presets/</code>, <code>configuracion-ejemplo/</code></td><td>Los presets <code>lean</code>, <code>startup</code> y <code>enterprise</code>, y el <code>sdd.config.yaml</code> que se instala</td></tr>
          <tr><td><code>docs/</code>, <code>docs-site/</code></td><td>La documentación vigente y el código fuente de este sitio, que no viaja en el paquete</td></tr>
          <tr><td><code>instalador/</code></td><td>El instalador de doble clic para Windows, sin firmar. No viaja en el paquete</td></tr>
          <tr><td><code>tests/</code></td><td>Un archivo <code>&lt;módulo&gt;.test.js</code> por módulo de <code>core/</code>, más pruebas de contrato, documentación y evaluación del guardián</td></tr>
          <tr><td><code>.sdd/</code></td><td>Artefactos del propio repositorio: especificaciones, ADR, constitución, glosario. Es el método aplicado al propio proyecto</td></tr>
        </tbody>
      </table>

      <h2>Dependencias entre capas</h2>
      <ul>
        <li><code>core/</code> no importa nada de <code>cli/</code>.</li>
        <li><code>guardian/</code> no importa el motor, con una excepción: <code>guardian/shared/guardian-reglas.js</code> y <code>protegidos.js</code> reexportan <code>core/evidencia/</code>. El instalador los sustituye por copias autónomas, porque <code>core/</code> no existe en el proyecto del usuario.</li>
        <li>En sentido contrario, <code>core/entorno.js</code> reexporta <code>guardian/shared/entorno.js</code>: el punto único de lectura de las variables <code>FRAGUA_*</code> y <code>FORGE_*</code> vive en los hooks.</li>
        <li>De npm solo se usa <code>acorn</code> (obligatoria) y <code>@anthropic-ai/sdk</code> (opcional; se carga solo al usar el proveedor <code>anthropic</code>). Añadir otra exige un ADR.</li>
      </ul>

      <h2><code>core/</code>: el ciclo verificado</h2>
      <p>Un grafo de nodos sin framework cuyas transiciones son una función pura que decide por el estado y los códigos de salida, nunca por el texto de un modelo. Nodos: planificador, recuperador, pruebas, implementador, ejecución, mutación, refuerzo y revisión humana. Con <code>motor.mutacion: no</code> el nodo de mutación no existe y un pase termina en éxito.</p>
      <table>
        <thead><tr><th>Módulo</th><th>Responsabilidad</th></tr></thead>
        <tbody>
          <tr><td><code>core/ciclo/grafo.js</code>, <code>router.js</code></td><td>Aristas del grafo y decisiones deterministas</td></tr>
          <tr><td><code>nodos.js</code></td><td>Los nodos del ciclo</td></tr>
          <tr><td><code>estado.js</code>, <code>checkpoint-archivos.js</code>, <code>sello.js</code></td><td>Estado del ciclo, puntos de guardado en archivos y su sello de autenticidad</td></tr>
          <tr><td><code>presupuesto.js</code></td><td>Libro de costos y tope de gasto por sesión</td></tr>
          <tr><td><code>protocolo-archivos.js</code>, <code>contratos.js</code></td><td>De la salida de un agente a archivos en disco, y el contrato de salida de cada agente</td></tr>
          <tr><td><code>herramientas-coder.js</code>, <code>turnos.js</code></td><td>El implementador por turnos y sus herramientas</td></tr>
          <tr><td><code>perfiles.js</code></td><td>Capacidades de cada rol: herramientas, rutas, topes. El proyecto solo puede apretar, nunca ampliar</td></tr>
          <tr><td><code>control-salida.js</code>, <code>dato-no-confiable.js</code></td><td>Revisión por contenido de lo que el agente escribe, y delimitador de lo que llega al modelo</td></tr>
          <tr><td><code>mutacion.js</code>, <code>pruebas-confiables.js</code>, <code>sospecha.js</code></td><td>Medición de las pruebas por mutación y señales de que un pase no demuestra nada</td></tr>
          <tr><td><code>candado.js</code>, <code>diario.js</code>, <code>respaldo.js</code>, <code>restos.js</code></td><td>Candado entre procesos, diario de llamadas pagadas, respaldo de archivos y barrido de restos</td></tr>
        </tbody>
      </table>

      <h2><code>core/</code>: aislamiento, evidencia y puertas</h2>
      <table>
        <thead><tr><th>Módulo</th><th>Responsabilidad</th></tr></thead>
        <tbody>
          <tr><td><code>core/sandbox/</code></td><td>Política de aislamiento convertida en argumentos de <code>docker run</code>, envoltorio de la CLI de Docker, ejecución de las pruebas en un contenedor sobre una copia desechable del proyecto, imagen con las dependencias declaradas (instaladas sin red en la ejecución) y diagnóstico de Docker de <code>fragua doctor</code></td></tr>
          <tr><td><code>core/verificar/</code></td><td><code>fragua verificar</code>: veredicto aislado sobre código existente, sin modelo</td></tr>
          <tr><td><code>core/evidencia/</code></td><td>Cadena de informes firmados, matriz criterio a prueba, reglas del guardián y lista de configuración protegida</td></tr>
          <tr><td><code>core/puertas/</code></td><td>Puertas de calidad declarables en <code>sdd.config.yaml</code>, ejecutadas en el mismo contenedor sin red</td></tr>
          <tr><td><code>core/aprobaciones-identidad.js</code></td><td>Aprobaciones con terminal real, código de un solo uso y registro firmado</td></tr>
          <tr><td><code>core/estado-usuario.js</code></td><td>Estado que un repositorio no puede fabricar: vive fuera del árbol del proyecto</td></tr>
        </tbody>
      </table>

      <h2><code>core/</code>: modelos, memoria y servidores</h2>
      <table>
        <thead><tr><th>Módulo</th><th>Responsabilidad</th></tr></thead>
        <tbody>
          <tr><td><code>core/llm-providers/</code></td><td>Proveedores de modelo. <code>niveles.js</code> define niveles neutrales (alto, medio, económico)</td></tr>
          <tr><td><code>core/precios.js</code></td><td>Lista incluida de modelos y precios</td></tr>
          <tr><td><code>core/recuperacion/</code></td><td>Recuperación de contexto por archivos y por similitud</td></tr>
          <tr><td><code>core/mcp/</code></td><td>Servidor MCP por entrada y salida estándar, sin librerías externas, con perfiles de herramientas</td></tr>
          <tr><td><code>core/api/</code></td><td>API HTTP local para lanzar y decidir tareas</td></tr>
          <tr><td><code>core/integraciones/</code></td><td>GitHub, GitLab y Jira ejecutadas por el anfitrión, no por el modelo. Un adaptador por plataforma en <code>proveedores/</code></td></tr>
          <tr><td><code>core/instalacion/</code></td><td>Perfiles de instalación, tabla de herramientas de destino y conversión de comandos a skills</td></tr>
          <tr><td><code>core/contrato/</code>, <code>core/schemas/</code></td><td>Validador de un subconjunto de JSON Schema y los esquemas de los formatos públicos</td></tr>
          <tr><td><code>core/state-machine.js</code>, <code>state-store.js</code></td><td>La máquina de estados del pipeline de etapas y su almacén</td></tr>
        </tbody>
      </table>

      <h2><code>core/</code>: órdenes para acordar, revisar y volver atrás</h2>
      <table>
        <thead><tr><th>Módulo</th><th>Orden</th></tr></thead>
        <tbody>
          <tr><td><code>core/pedido/</code></td><td><code>fragua pedido</code></td></tr>
          <tr><td><code>core/ejemplos/</code></td><td><code>fragua ejemplos</code></td></tr>
          <tr><td><code>core/defecto/</code></td><td><code>fragua defecto</code></td></tr>
          <tr><td><code>core/vigente/</code></td><td><code>fragua vigente</code></td></tr>
          <tr><td><code>core/copia/</code></td><td><code>fragua copia</code> y <code>fragua run --copia</code></td></tr>
          <tr><td><code>core/abrir/</code></td><td><code>fragua abrir</code></td></tr>
          <tr><td><code>core/versiones/</code></td><td><code>fragua versiones</code> y <code>fragua volver</code></td></tr>
          <tr><td><code>core/sitio/</code>, <code>core/publicacion/</code></td><td><code>fragua comprobar-sitio</code> y <code>fragua preparar-publicacion</code></td></tr>
        </tbody>
      </table>

      <h2>Los 18 agentes</h2>
      <p>Agrupados por función; el nivel de modelo de la cabecera es <code>alto</code> o <code>medio</code>.</p>
      <table>
        <thead><tr><th>Grupo</th><th>Agentes</th></tr></thead>
        <tbody>
          <tr><td>Estratégicos (alto)</td><td><code>arquitecto</code>, <code>critico</code>, <code>revisor</code>, <code>seguridad</code></td></tr>
          <tr><td>De diseño técnico (alto)</td><td><code>asesor-datos</code></td></tr>
          <tr><td>De diseño de interfaz (medio)</td><td><code>director-de-arte</code>, <code>disenador-de-producto</code>, <code>redactor-de-interfaz</code>, <code>critico-visual</code>. <code>product-designer</code> (alto) es un alias de <code>disenador-de-producto</code> que se retirará en la próxima versión mayor</td></tr>
          <tr><td>De implementación (medio)</td><td><code>desarrollador-backend</code>, <code>desarrollador-frontend</code>, <code>tester</code>, <code>operaciones</code></td></tr>
          <tr><td>De soporte (medio)</td><td><code>disenador-api</code>, <code>architecture-designer</code>, <code>investigador</code>, <code>documentador</code></td></tr>
        </tbody>
      </table>
      <p>Siete son de solo lectura según su cabecera <code>herramientas:</code> (<code>leer</code>, <code>buscar</code> y <code>terminal</code>, sin <code>escribir</code>): <code>arquitecto</code>, <code>asesor-datos</code>, <code>critico</code>, <code>disenador-api</code>, <code>investigador</code>, <code>revisor</code> y <code>seguridad</code>. Tienen terminal, así que un revisor que ejecuta órdenes puede alterar lo que revisa: el guardián intenta impedirles escribir; es una red de seguridad, no un límite. El ciclo verificado reutiliza tres: <code>arquitecto</code> (planifica), <code>tester</code> (pruebas) y el agente que declare cada tarea (implementa). Detalle: <a href="https://github.com/carlos060798/FORGE/blob/main/docs/INVENTARIO-AGENTES-Y-SKILLS.md">INVENTARIO-AGENTES-Y-SKILLS.md</a>.</p>

      <h2><code>guardian/</code></h2>
      <table>
        <thead><tr><th>Hook</th><th>Cuándo actúa</th></tr></thead>
        <tbody>
          <tr><td><code>pre-tool-guard.js</code></td><td>Antes de cada herramienta: bloquea comandos destructivos, escrituras sobre secretos y configuración protegida. Es una red de seguridad, no un límite (<a href="https://github.com/carlos060798/FORGE/blob/main/SECURITY.md">SECURITY.md</a>)</td></tr>
          <tr><td><code>post-write-conventions.js</code></td><td>Tras escribir: comprueba convenciones</td></tr>
          <tr><td><code>agent-memory.js</code>, <code>context-manager.js</code></td><td>Memoria persistente de agentes y gestión del contexto</td></tr>
          <tr><td><code>ast-indexer.js</code>, <code>ast-query.js</code>, <code>query-memory.js</code></td><td>Índice de código con <code>acorn</code> y consultas de memoria</td></tr>
          <tr><td><code>model-registry.js</code></td><td>Nivel neutral de esfuerzo de un agente para el registro de consumo (no elige proveedor)</td></tr>
        </tbody>
      </table>

      <h2>Dónde se guarda el estado</h2>
      <table>
        <thead><tr><th>Dónde</th><th>Qué</th></tr></thead>
        <tbody>
          <tr><td><code>.sdd/estado.json</code></td><td>Etapa del pipeline y especificación activa</td></tr>
          <tr><td><code>.sdd/especificaciones/</code>, <code>.sdd/arquitectura/</code></td><td>Especificaciones y ADR</td></tr>
          <tr><td><code>.sdd/motor/&lt;sesión&gt;/</code></td><td>Puntos de guardado, diario y gasto del ciclo</td></tr>
          <tr><td><code>.sdd/aprobaciones.jsonl</code></td><td>Registro firmado de aprobaciones</td></tr>
          <tr><td>Carpeta del usuario fuera del proyecto</td><td>Clave local de firma y estado de las integraciones. Nunca se versiona</td></tr>
        </tbody>
      </table>

      <h2>Dónde extender</h2>
      <table>
        <thead><tr><th>Quiero añadir…</th><th>Toca</th></tr></thead>
        <tbody>
          <tr><td>Un agente</td><td><code>agents/&lt;nombre&gt;.md</code>, <code>.claude-plugin/plugin.json</code> y los presets</td></tr>
          <tr><td>Un comando</td><td><code>commands/&lt;nombre&gt;.md</code>, <code>.claude-plugin/plugin.json</code> y <code>npm run generar-skills</code></td></tr>
          <tr><td>Un proveedor de modelo</td><td><code>core/llm-providers/</code> y su registro en <code>index.js</code>; guía en <a href="https://github.com/carlos060798/FORGE/blob/main/docs/guia-anadir-proveedor.md">guia-anadir-proveedor.md</a></td></tr>
          <tr><td>Una puerta de calidad</td><td>La sección <code>puertas:</code> de <code>sdd.config.yaml</code>; guía en <a href="https://github.com/carlos060798/FORGE/blob/main/docs/puertas-de-calidad.md">puertas-de-calidad.md</a></td></tr>
          <tr><td>Una plataforma de trabajo</td><td>Un adaptador en <code>core/integraciones/proveedores/</code></td></tr>
          <tr><td>Un lenguaje para el ciclo</td><td>Su imagen base y sus manifiestos en <code>core/sandbox/preparar-imagen.js</code></td></tr>
        </tbody>
      </table>
      <p>Antes de cualquier cambio, el método del repositorio: especificación en <code>.sdd/especificaciones/</code>, pruebas primero y un ADR si la decisión no es trivial. Detalle en <a href="https://github.com/carlos060798/FORGE/blob/main/CONTRIBUTING.md">CONTRIBUTING.md</a>. Ver también <a href="#arquitectura">Arquitectura</a> y <a href="#extensibilidad">Extensibilidad</a>.</p>
    `
    },
    en: {
      titulo: "System Components",
      html: `
      <h1>System Components</h1>
      <p class="lead">What is in each directory of the repository, what each key module does and where it is extended. It summarizes <a href="https://github.com/carlos060798/FORGE/blob/main/docs/mapa-de-modulos.md">mapa-de-modulos.md</a> (Spanish).</p>

      <div class="callout warn">
        <p><strong>Status of the source.</strong> <code>mapa-de-modulos.md</code> is up to date in names and folders since 2026-12-30. The detail of the modules it already described, the dependencies between layers (2026-12-06) and the «Where to extend» table have not been checked again. For the full inventory, look at the repository tree and <a href="https://github.com/carlos060798/FORGE/blob/main/docs/CATALOGO-DE-FUNCIONALIDADES.md">CATALOGO-DE-FUNCIONALIDADES.md</a> (Spanish).</p>
      </div>

      <h2>Top-level directories</h2>
      <table>
        <thead><tr><th>Directory</th><th>What it contains</th></tr></thead>
        <tbody>
          <tr><td><code>core/</code></td><td>The engine, in uncompiled ESM JavaScript. No dependency on the host (Claude Code) except for three files shared with the hooks</td></tr>
          <tr><td><code>cli/</code></td><td>The <code>fragua</code> command. <code>cli/index.js</code> dispatches; each command lives in <code>cli/comandos/</code> or in its own file</td></tr>
          <tr><td><code>guardian/</code></td><td>The hooks (tool guardian, agent memory, conventions, context). Standalone: they are copied into the user's project</td></tr>
          <tr><td><code>commands/</code></td><td>The 38 commands (<code>/forge</code>, <code>/compact</code>, <code>/sdd</code> and the 35 stages <code>/sdd.&lt;name&gt;</code>), in Markdown. They are the source of the generated skills</td></tr>
          <tr><td><code>agents/</code></td><td>The 18 agents, one Markdown file with a header each</td></tr>
          <tr><td><code>skills/</code></td><td>The 42 own skills. <code>skills-generadas/</code> holds one skill per command, generated with <code>npm run generar-skills</code></td></tr>
          <tr><td><code>plantillas/</code></td><td>Templates for the SDD artifacts: specification, plan, tasks, ADR, constitution</td></tr>
          <tr><td><code>presets/</code>, <code>configuracion-ejemplo/</code></td><td>The <code>lean</code>, <code>startup</code> and <code>enterprise</code> presets, and the <code>sdd.config.yaml</code> that gets installed</td></tr>
          <tr><td><code>docs/</code>, <code>docs-site/</code></td><td>The current documentation and the source of this site, which does not ship in the package</td></tr>
          <tr><td><code>instalador/</code></td><td>The double-click installer for Windows, unsigned. It does not ship in the package</td></tr>
          <tr><td><code>tests/</code></td><td>One <code>&lt;module&gt;.test.js</code> file per <code>core/</code> module, plus contract, documentation and guardian-evaluation tests</td></tr>
          <tr><td><code>.sdd/</code></td><td>The repository's own artifacts: specifications, ADRs, constitution, glossary. It is the method applied to the project itself</td></tr>
        </tbody>
      </table>

      <h2>Dependencies between layers</h2>
      <ul>
        <li><code>core/</code> imports nothing from <code>cli/</code>.</li>
        <li><code>guardian/</code> does not import the engine, with one exception: <code>guardian/shared/guardian-reglas.js</code> and <code>protegidos.js</code> re-export <code>core/evidencia/</code>. The installer replaces them with standalone copies, because <code>core/</code> does not exist in the user's project.</li>
        <li>The other way round, <code>core/entorno.js</code> re-exports <code>guardian/shared/entorno.js</code>: the single point for reading the <code>FRAGUA_*</code> and <code>FORGE_*</code> variables lives in the hooks.</li>
        <li>From npm only <code>acorn</code> (required) is used and <code>@anthropic-ai/sdk</code> (optional; loaded only when the <code>anthropic</code> provider is used). Adding another requires an ADR.</li>
      </ul>

      <h2><code>core/</code>: the verified cycle</h2>
      <p>A graph of nodes with no framework whose transitions are a pure function that decides by state and exit codes, never by a model's text. Nodes: planner, retriever, tests, implementer, execution, mutation, reinforcement and human review. With <code>motor.mutacion: no</code> the mutation node does not exist and a pass ends in success.</p>
      <table>
        <thead><tr><th>Module</th><th>Responsibility</th></tr></thead>
        <tbody>
          <tr><td><code>core/ciclo/grafo.js</code>, <code>router.js</code></td><td>Graph edges and deterministic decisions</td></tr>
          <tr><td><code>nodos.js</code></td><td>The cycle's nodes</td></tr>
          <tr><td><code>estado.js</code>, <code>checkpoint-archivos.js</code>, <code>sello.js</code></td><td>Cycle state, file save points and their authenticity seal</td></tr>
          <tr><td><code>presupuesto.js</code></td><td>Cost ledger and spending cap per session</td></tr>
          <tr><td><code>protocolo-archivos.js</code>, <code>contratos.js</code></td><td>From an agent's output to files on disk, and each agent's output contract</td></tr>
          <tr><td><code>herramientas-coder.js</code>, <code>turnos.js</code></td><td>The turn-based implementer and its tools</td></tr>
          <tr><td><code>perfiles.js</code></td><td>Each role's capabilities: tools, paths, caps. The project can only tighten, never widen</td></tr>
          <tr><td><code>control-salida.js</code>, <code>dato-no-confiable.js</code></td><td>Content review of what the agent writes, and a delimiter for what reaches the model</td></tr>
          <tr><td><code>mutacion.js</code>, <code>pruebas-confiables.js</code>, <code>sospecha.js</code></td><td>Measuring the tests by mutation and signals that a pass proves nothing</td></tr>
          <tr><td><code>candado.js</code>, <code>diario.js</code>, <code>respaldo.js</code>, <code>restos.js</code></td><td>Cross-process lock, journal of paid calls, file backup and leftover sweeping</td></tr>
        </tbody>
      </table>

      <h2><code>core/</code>: isolation, evidence and gates</h2>
      <table>
        <thead><tr><th>Module</th><th>Responsibility</th></tr></thead>
        <tbody>
          <tr><td><code>core/sandbox/</code></td><td>Isolation policy turned into <code>docker run</code> arguments, Docker CLI wrapper, running the tests in a container over a disposable copy of the project, an image with the declared dependencies (installed without network at run time) and the Docker check of <code>fragua doctor</code></td></tr>
          <tr><td><code>core/verificar/</code></td><td><code>fragua verificar</code>: an isolated verdict on existing code, with no model</td></tr>
          <tr><td><code>core/evidencia/</code></td><td>Chain of signed reports, criterion-to-test matrix, guardian rules and the protected-configuration list</td></tr>
          <tr><td><code>core/puertas/</code></td><td>Quality gates declarable in <code>sdd.config.yaml</code>, run in the same container with no network</td></tr>
          <tr><td><code>core/aprobaciones-identidad.js</code></td><td>Approvals with a real terminal, a one-time code and a signed record</td></tr>
          <tr><td><code>core/estado-usuario.js</code></td><td>State a repository cannot fabricate: it lives outside the project tree</td></tr>
        </tbody>
      </table>

      <h2><code>core/</code>: models, memory and servers</h2>
      <table>
        <thead><tr><th>Module</th><th>Responsibility</th></tr></thead>
        <tbody>
          <tr><td><code>core/llm-providers/</code></td><td>Model providers. <code>niveles.js</code> defines neutral levels (alto, medio, económico)</td></tr>
          <tr><td><code>core/precios.js</code></td><td>Bundled list of models and prices</td></tr>
          <tr><td><code>core/recuperacion/</code></td><td>Context retrieval by file and by similarity</td></tr>
          <tr><td><code>core/mcp/</code></td><td>MCP server over standard input and output, with no external libraries, with tool profiles</td></tr>
          <tr><td><code>core/api/</code></td><td>Local HTTP API to launch and decide tasks</td></tr>
          <tr><td><code>core/integraciones/</code></td><td>GitHub, GitLab and Jira, run by the host, not by the model. One adapter per platform in <code>proveedores/</code></td></tr>
          <tr><td><code>core/instalacion/</code></td><td>Installation profiles, the target-tool table and the conversion of commands to skills</td></tr>
          <tr><td><code>core/contrato/</code>, <code>core/schemas/</code></td><td>A validator for a subset of JSON Schema and the schemas of the public formats</td></tr>
          <tr><td><code>core/state-machine.js</code>, <code>state-store.js</code></td><td>The stage pipeline's state machine and its store</td></tr>
        </tbody>
      </table>

      <h2><code>core/</code>: commands to agree, review and go back</h2>
      <table>
        <thead><tr><th>Module</th><th>Command</th></tr></thead>
        <tbody>
          <tr><td><code>core/pedido/</code></td><td><code>fragua pedido</code></td></tr>
          <tr><td><code>core/ejemplos/</code></td><td><code>fragua ejemplos</code></td></tr>
          <tr><td><code>core/defecto/</code></td><td><code>fragua defecto</code></td></tr>
          <tr><td><code>core/vigente/</code></td><td><code>fragua vigente</code></td></tr>
          <tr><td><code>core/copia/</code></td><td><code>fragua copia</code> and <code>fragua run --copia</code></td></tr>
          <tr><td><code>core/abrir/</code></td><td><code>fragua abrir</code></td></tr>
          <tr><td><code>core/versiones/</code></td><td><code>fragua versiones</code> and <code>fragua volver</code></td></tr>
          <tr><td><code>core/sitio/</code>, <code>core/publicacion/</code></td><td><code>fragua comprobar-sitio</code> and <code>fragua preparar-publicacion</code></td></tr>
        </tbody>
      </table>

      <h2>The 18 agents</h2>
      <p>Grouped by function; the model level in the header is <code>alto</code> or <code>medio</code>.</p>
      <table>
        <thead><tr><th>Group</th><th>Agents</th></tr></thead>
        <tbody>
          <tr><td>Strategic (alto)</td><td><code>arquitecto</code>, <code>critico</code>, <code>revisor</code>, <code>seguridad</code></td></tr>
          <tr><td>Technical design (alto)</td><td><code>asesor-datos</code></td></tr>
          <tr><td>Interface design (medio)</td><td><code>director-de-arte</code>, <code>disenador-de-producto</code>, <code>redactor-de-interfaz</code>, <code>critico-visual</code>. <code>product-designer</code> (alto) is an alias of <code>disenador-de-producto</code> that will be removed in the next major version</td></tr>
          <tr><td>Implementation (medio)</td><td><code>desarrollador-backend</code>, <code>desarrollador-frontend</code>, <code>tester</code>, <code>operaciones</code></td></tr>
          <tr><td>Support (medio)</td><td><code>disenador-api</code>, <code>architecture-designer</code>, <code>investigador</code>, <code>documentador</code></td></tr>
        </tbody>
      </table>
      <p>7 agents are strictly read-only according to the <code>herramientas:</code> header of their file (<code>leer</code>, <code>buscar</code> and <code>terminal</code>, no <code>escribir</code>): <code>arquitecto</code>, <code>asesor-datos</code>, <code>critico</code>, <code>disenador-api</code>, <code>investigador</code>, <code>revisor</code> and <code>seguridad</code>. They do have a terminal, so a reviewer that runs commands can alter what it reviews: the guardian tries to stop them from writing; it is a safety net, not a boundary. The other 11 agents can write files. The verified cycle reuses three: <code>arquitecto</code> (plans), <code>tester</code> (tests) and the agent each task declares (implements). Detail: <a href="https://github.com/carlos060798/FORGE/blob/main/docs/INVENTARIO-AGENTES-Y-SKILLS.md">INVENTARIO-AGENTES-Y-SKILLS.md</a> (Spanish).</p>

      <h2><code>guardian/</code></h2>
      <table>
        <thead><tr><th>Hook</th><th>When it acts</th></tr></thead>
        <tbody>
          <tr><td><code>pre-tool-guard.js</code></td><td>Before each tool: blocks destructive commands, writes over secrets and protected configuration. It is a safety net, not a boundary (<a href="https://github.com/carlos060798/FORGE/blob/main/SECURITY.md">SECURITY.md</a>)</td></tr>
          <tr><td><code>post-write-conventions.js</code></td><td>After writing: checks conventions</td></tr>
          <tr><td><code>agent-memory.js</code>, <code>context-manager.js</code></td><td>Persistent agent memory and context management</td></tr>
          <tr><td><code>ast-indexer.js</code>, <code>ast-query.js</code>, <code>query-memory.js</code></td><td>Code index with <code>acorn</code> and memory queries</td></tr>
          <tr><td><code>model-registry.js</code></td><td>A neutral effort level for an agent, for the consumption record (it does not choose a provider)</td></tr>
        </tbody>
      </table>

      <h2>Where state is kept</h2>
      <table>
        <thead><tr><th>Where</th><th>What</th></tr></thead>
        <tbody>
          <tr><td><code>.sdd/estado.json</code></td><td>Pipeline stage and active specification</td></tr>
          <tr><td><code>.sdd/especificaciones/</code>, <code>.sdd/arquitectura/</code></td><td>Specifications and ADRs</td></tr>
          <tr><td><code>.sdd/motor/&lt;session&gt;/</code></td><td>The cycle's save points, journal and spending</td></tr>
          <tr><td><code>.sdd/aprobaciones.jsonl</code></td><td>Signed record of approvals</td></tr>
          <tr><td>User folder outside the project</td><td>Local signing key and integration state. Never versioned</td></tr>
        </tbody>
      </table>

      <h2>Where to extend</h2>
      <table>
        <thead><tr><th>I want to add…</th><th>It touches</th></tr></thead>
        <tbody>
          <tr><td>An agent</td><td><code>agents/&lt;name&gt;.md</code>, <code>.claude-plugin/plugin.json</code> and the presets</td></tr>
          <tr><td>A command</td><td><code>commands/&lt;name&gt;.md</code>, <code>.claude-plugin/plugin.json</code> and <code>npm run generar-skills</code></td></tr>
          <tr><td>A model provider</td><td><code>core/llm-providers/</code> and its registration in <code>index.js</code>; guide in <a href="https://github.com/carlos060798/FORGE/blob/main/docs/guia-anadir-proveedor.md">guia-anadir-proveedor.md</a> (Spanish)</td></tr>
          <tr><td>A quality gate</td><td>The <code>puertas:</code> section of <code>sdd.config.yaml</code>; guide in <a href="https://github.com/carlos060798/FORGE/blob/main/docs/puertas-de-calidad.md">puertas-de-calidad.md</a> (Spanish)</td></tr>
          <tr><td>A work platform</td><td>An adapter in <code>core/integraciones/proveedores/</code></td></tr>
          <tr><td>A language for the cycle</td><td>Its base image and manifests in <code>core/sandbox/preparar-imagen.js</code></td></tr>
        </tbody>
      </table>
      <p>Before any change, the repository's method: a specification in <code>.sdd/especificaciones/</code>, tests first and an ADR if the decision is not trivial. Detail in <a href="https://github.com/carlos060798/FORGE/blob/main/CONTRIBUTING.md">CONTRIBUTING.md</a>. See also <a href="#arquitectura">Architecture</a> and <a href="#extensibilidad">Extensibility</a>.</p>
    `
    }
  },
  contratos: {
    seccion: "technical",
    es: {
      titulo: "Contratos de Artefactos",
      html: `
      <h1>Contratos de Artefactos</h1>
      <p class="lead">Los esquemas JSON y la política de compatibilidad de lo que Fragua entrega a otras herramientas. Resume <a href="https://github.com/carlos060798/FORGE/blob/main/docs/contrato/LEEME.md">docs/contrato/LEEME.md</a>.</p>

      <div class="callout warn">
        <p><strong>La forma es preliminar hasta 5.0.0.</strong> Hasta entonces puede cambiar: por ejemplo, la 1.1 del estado del ciclo se editó varias veces mientras el paquete estaba sin publicar. Una prueba (<code>tests/contrato-publico.test.js</code>) genera artefactos reales con el código y los valida contra los esquemas.</p>
      </div>

      <h2>Qué esquemas hay</h2>
      <table>
        <thead><tr><th>Archivo</th><th>Describe</th></tr></thead>
        <tbody>
          <tr><td><code>resultado-verificar.schema.json</code></td><td>Salida de <code>fragua verificar --json</code> y <code>fragua comprobar --json</code>, y el archivo de <code>--registrar</code>. Versión por el campo <code>formato</code> (entero <code>1</code>); esquema en 1.11</td></tr>
          <tr><td><code>veredicto.schema.json</code></td><td>Vocabulario del veredicto de verificación y su mapa a otros vocabularios</td></tr>
          <tr><td><code>estado-ciclo.schema.json</code></td><td>Estado de una tarea del ciclo verificado (puntos de guardado); <code>schemaVersion</code> <code>"1.0"</code>, esquema en 1.5</td></tr>
          <tr><td><code>estado-cambio.schema.json</code></td><td>Salida de <code>fragua status --json</code>: en qué paso está el cambio y qué falta</td></tr>
          <tr><td><code>estado-pipeline.schema.json</code></td><td>El <code>.sdd/estado.json</code> real del proyecto (<code>schemaVersion</code> opcional)</td></tr>
          <tr><td><code>tarea.schema.json</code></td><td>Tarea normalizada (campo <code>tarea</code> del estado del ciclo)</td></tr>
          <tr><td><code>tarea-entrada.schema.json</code></td><td>Tarea de entrada del motor (<code>{ tareas: [...] }</code>)</td></tr>
          <tr><td><code>tarea-sdd.schema.json</code></td><td>El archivo de tareas que genera <code>/sdd.tareas</code></td></tr>
          <tr><td><code>evento.schema.json</code></td><td>Una línea de <code>events.jsonl</code> (el sobre)</td></tr>
          <tr><td><code>tipos-evento.json</code></td><td>Los tipos de evento, cuáles son contrato y en qué archivo viven</td></tr>
        </tbody>
      </table>
      <p>La versión de un esquema es la de su <code>$id</code> (<code>.../contrato/&lt;nombre&gt;/&lt;mayor&gt;.&lt;menor&gt;</code>), no la del paquete. Los esquemas usan un <strong>subconjunto</strong> de JSON Schema; <code>format</code> es solo anotación y no se valida. <code>x-interno: true</code> marca un campo que <strong>no</strong> es contrato. Ver los esquemas desde la terminal: <code>fragua esquema</code> (lista) y <code>fragua esquema &lt;nombre&gt;</code> (imprime uno).</p>

      <h2>Política de compatibilidad</h2>
      <p><strong>Un consumidor debe ignorar los campos que no conoce</strong> y los valores nuevos de listas cerradas que no use para decidir.</p>
      <ul>
        <li><strong>Compatibles</strong> (suben la versión menor): añadir un campo opcional; añadir un valor a un <code>enum</code> que el consumidor ya debe tratar como abierto; ampliar el texto de <code>avisos</code>; marcar como interno algo antes no documentado.</li>
        <li><strong>Que rompen</strong> (suben la versión mayor y exigen una nota en <code>CHANGELOG.md</code>): quitar o renombrar un campo; cambiar un tipo o el significado de un valor; hacer obligatorio un campo opcional; quitar un valor de un <code>enum</code>.</li>
        <li>Un artefacto con una versión que el lector no conoce se <strong>rechaza</strong> con un mensaje que dice qué versiones entiende. Un esquema ya publicado no cambia sin subir su <code>$id</code>: la suite guarda una copia congelada de cada versión y falla si difiere.</li>
        <li><code>revision.motivo</code> es una lista abierta para terceros: ignora los valores que no conozcas. El lector de Fragua, en cambio, descarta un punto de guardado con un motivo que su versión no conoce, así que un Fragua más antiguo no reanuda lo que escribió uno más nuevo con un motivo nuevo.</li>
      </ul>

      <h2>Qué no se compromete</h2>
      <ul>
        <li>El texto de <code>motivo</code>, <code>avisos</code> y <code>salida</code> de <code>verificar</code> y los campos marcados <code>x-interno</code>.</li>
        <li>Del estado del ciclo: <code>plan</code>, <code>contexto</code>, <code>implementador</code>, <code>turnos</code>, <code>sospecha</code>, el detalle de la revisión y otros campos internos.</li>
        <li>El <code>payload</code> de cada evento (salvo lo que <code>tipos-evento.json</code> declare como contrato) y todos los tipos <code>ciclo:*</code>, <code>integracion:*</code>, <code>agent_*</code> y <code>runner_*</code>.</li>
        <li>El orden de las claves, los nombres de archivos y carpetas de <code>.sdd/motor/</code> y las salidas de texto de cualquier orden. <code>fragua run</code> <strong>no tiene <code>--json</code></strong>: no hay salida estructurada que congelar.</li>
      </ul>

      <h2>Códigos de salida (sí son contrato)</h2>
      <table>
        <thead><tr><th>Orden</th><th>Código</th><th>Significado</th></tr></thead>
        <tbody>
          <tr><td rowspan="5"><code>fragua verificar</code></td><td>0</td><td><code>pasa</code></td></tr>
          <tr><td>1</td><td><code>falla</code> (también si las pruebas pasan con avisos graves que una persona no ha aceptado), <code>sin_pruebas</code> o uso incorrecto</td></tr>
          <tr><td>4</td><td><code>infraestructura</code>: no hay aislamiento; no se ejecutó nada en tu equipo</td></tr>
          <tr><td>5</td><td><code>no_verificable</code>: no hay un lenguaje que se pueda verificar en aislamiento; no se ejecutó nada</td></tr>
          <tr><td>16</td><td><code>ocupado</code>: otra verificación del mismo proyecto está en curso; no se ejecutó nada y se puede repetir después</td></tr>
          <tr><td rowspan="4"><code>fragua run</code> y <code>fragua resume</code></td><td>0 / 1 / 3 / 4 / 5 / 6</td><td>ok / fallo / revisión pendiente / sin aislamiento / reservado (era del motor clásico, retirado) / falta la clave del proveedor</td></tr>
          <tr><td>7 a 11</td><td>configuración del modo no válida / riesgo no declarado / bajada de modo sin aprobar / piso de modelo del modo / el proveedor no admite herramientas</td></tr>
          <tr><td>12 y 15</td><td>ningún proveedor de modelos configurado / el proveedor elegido necesita un paquete opcional que no está instalado</td></tr>
          <tr><td>17</td><td>algo de lo que firmaste cambió: no se construye nada hasta que vuelvas a firmar</td></tr>
        </tbody>
      </table>
      <p>Para <code>verificar --informe-entrega</code>: 0 si el informe se generó, la verificación pasó, el registro trae una aprobación comprobable y no se usó el proveedor de pruebas; 1 si no permite entregar o no se generó o guardó; 4 si aquella verificación no se completó por un fallo del entorno. El <code>codigoSalida</code> del resultado coincide con el código del proceso. Lista completa de códigos: <a href="#api-comandos">Referencia de comandos</a>.</p>

      <h2>Mapa de vocabularios</h2>
      <table>
        <thead><tr><th>Concepto</th><th>Valores</th></tr></thead>
        <tbody>
          <tr><td>Veredicto de verificación</td><td><code>pasa</code>, <code>falla</code>, <code>sin_pruebas</code>, <code>infraestructura</code>, <code>no_verificable</code>, <code>ocupado</code></td></tr>
          <tr><td>Categoría de una ejecución</td><td><code>pass</code>, <code>fail</code>, <code>timeout</code>, <code>infra_error</code></td></tr>
          <tr><td>Resultado de la tarea</td><td><code>en_curso</code>, <code>exito</code>, <code>revision_pendiente</code>, <code>aceptada_por_humano</code>, <code>abortada</code></td></tr>
          <tr><td>Veredicto de la mutación</td><td><code>medida</code>, <code>cumple_el_minimo</code>, <code>bajo_el_minimo</code>, <code>no_concluyente</code></td></tr>
        </tbody>
      </table>
      <p>La categoría describe una ejecución; el resultado, la tarea entera; el veredicto, una verificación: son conceptos distintos. Los motivos de revisión están en <code>estado-ciclo.revision.motivo</code>.</p>

      <h2>Eventos</h2>
      <p>Hay <strong>dos</strong> archivos <code>events.jsonl</code> con el mismo sobre: <code>.sdd/events.jsonl</code> (<code>run</code>, <code>resume</code>, la API HTTP, las integraciones y <code>verificar --registrar</code>) y <code>.sdd/observabilidad/events.jsonl</code> (<code>status</code>, <code>step</code>, <code>state</code>). Los lectores toleran líneas corruptas y tipos desconocidos. El campo <code>id</code> de un evento no es único entre procesos.</p>

      <h2>Pendiente</h2>
      <ul>
        <li><code>fragua run --json</code> no existe; añadirlo es una función nueva con su propia especificación.</li>
        <li>Lectores con rechazo explícito de versión desconocida para el resultado y los eventos: hoy solo lo hace el estado del ciclo.</li>
      </ul>

      <p>Más: <a href="https://github.com/carlos060798/FORGE/blob/main/docs/cadena-de-evidencia.md">cadena-de-evidencia.md</a> · <a href="https://github.com/carlos060798/FORGE/tree/main/docs/contrato/">docs/contrato/</a>.</p>
    `
    },
    en: {
      titulo: "Artifact Contracts",
      html: `
      <h1>Artifact Contracts</h1>
      <p class="lead">The JSON schemas and the compatibility policy for what Fragua hands to other tools. It summarizes <a href="https://github.com/carlos060798/FORGE/blob/main/docs/contrato/LEEME.md">docs/contrato/LEEME.md</a> (Spanish).</p>

      <div class="callout warn">
        <p><strong>The shape is preliminary until 5.0.0.</strong> Until then it may change: for example, version 1.1 of the cycle state was edited several times while the package was unpublished. A test (<code>tests/contrato-publico.test.js</code>) generates real artifacts with the code and validates them against the schemas.</p>
      </div>

      <h2>Which schemas exist</h2>
      <table>
        <thead><tr><th>File</th><th>Describes</th></tr></thead>
        <tbody>
          <tr><td><code>resultado-verificar.schema.json</code></td><td>Output of <code>fragua verificar --json</code> and <code>fragua comprobar --json</code>, and the <code>--registrar</code> file. Versioned by the <code>formato</code> field (integer <code>1</code>); schema at 1.11</td></tr>
          <tr><td><code>veredicto.schema.json</code></td><td>The verification verdict vocabulary and its map to other vocabularies</td></tr>
          <tr><td><code>estado-ciclo.schema.json</code></td><td>State of a verified-cycle task (save points); <code>schemaVersion</code> <code>"1.0"</code>, schema at 1.5</td></tr>
          <tr><td><code>estado-cambio.schema.json</code></td><td>Output of <code>fragua status --json</code>: which step the change is at and what is missing</td></tr>
          <tr><td><code>estado-pipeline.schema.json</code></td><td>The project's real <code>.sdd/estado.json</code> (optional <code>schemaVersion</code>)</td></tr>
          <tr><td><code>tarea.schema.json</code></td><td>Normalized task (the <code>tarea</code> field of the cycle state)</td></tr>
          <tr><td><code>tarea-entrada.schema.json</code></td><td>The engine's input task (<code>{ tareas: [...] }</code>)</td></tr>
          <tr><td><code>tarea-sdd.schema.json</code></td><td>The tasks file generated by <code>/sdd.tareas</code></td></tr>
          <tr><td><code>evento.schema.json</code></td><td>One line of <code>events.jsonl</code> (the envelope)</td></tr>
          <tr><td><code>tipos-evento.json</code></td><td>The event types, which are contract and which file they live in</td></tr>
        </tbody>
      </table>
      <p>A schema's version is that of its <code>$id</code> (<code>.../contrato/&lt;name&gt;/&lt;major&gt;.&lt;minor&gt;</code>), not the package's. The schemas use a <strong>subset</strong> of JSON Schema; <code>format</code> is only an annotation and is not validated. <code>x-interno: true</code> marks a field that is <strong>not</strong> contract. To see the schemas from the terminal: <code>fragua esquema</code> (list) and <code>fragua esquema &lt;name&gt;</code> (prints one).</p>

      <h2>Compatibility policy</h2>
      <p><strong>A consumer must ignore fields it does not know</strong> and new values in closed lists that it does not use to decide.</p>
      <ul>
        <li><strong>Compatible</strong> (raise the minor version): adding an optional field; adding a value to an <code>enum</code> the consumer must already treat as open; extending the text of <code>avisos</code>; marking as internal something previously undocumented.</li>
        <li><strong>Breaking</strong> (raise the major version and require a note in <code>CHANGELOG.md</code>): removing or renaming a field; changing a type or the meaning of a value; making an optional field required; removing a value from an <code>enum</code>.</li>
        <li>An artifact with a version the reader does not know is <strong>rejected</strong> with a message saying which versions it understands. An already published schema does not change without raising its <code>$id</code>: the suite keeps a frozen copy of each version and fails if it differs.</li>
        <li><code>revision.motivo</code> is an open list for third parties: ignore values you do not know. Fragua's own reader, by contrast, discards a save point with a reason its version does not know, so an older Fragua does not resume what a newer one wrote with a new reason.</li>
      </ul>

      <h2>What is not committed to</h2>
      <ul>
        <li>The text of <code>motivo</code>, <code>avisos</code> and <code>salida</code> from <code>verificar</code> and the fields marked <code>x-interno</code>.</li>
        <li>From the cycle state: <code>plan</code>, <code>contexto</code>, <code>implementador</code>, <code>turnos</code>, <code>sospecha</code>, the review detail and other internal fields.</li>
        <li>Each event's <code>payload</code> (except what <code>tipos-evento.json</code> declares as contract) and all the <code>ciclo:*</code>, <code>integracion:*</code>, <code>agent_*</code> and <code>runner_*</code> types.</li>
        <li>Key order, the file and folder names under <code>.sdd/motor/</code> and the text output of any command. <code>fragua run</code> <strong>has no <code>--json</code></strong>: there is no structured output to freeze.</li>
      </ul>

      <h2>Exit codes (these are contract)</h2>
      <table>
        <thead><tr><th>Command</th><th>Code</th><th>Meaning</th></tr></thead>
        <tbody>
          <tr><td rowspan="5"><code>fragua verificar</code></td><td>0</td><td><code>pasa</code></td></tr>
          <tr><td>1</td><td><code>falla</code> (also if the tests pass with serious warnings that a person has not accepted), <code>sin_pruebas</code> or incorrect use</td></tr>
          <tr><td>4</td><td><code>infraestructura</code>: no isolation; nothing was run on your computer</td></tr>
          <tr><td>5</td><td><code>no_verificable</code>: there is no language that can be verified in isolation; nothing was run</td></tr>
          <tr><td>16</td><td><code>ocupado</code>: another verification of the same project is running; nothing was run and it can be repeated afterwards</td></tr>
          <tr><td rowspan="4"><code>fragua run</code> and <code>fragua resume</code></td><td>0 / 1 / 3 / 4 / 5 / 6</td><td>ok / failure / review pending / no isolation / reserved (it belonged to the classic engine, retired) / provider key missing</td></tr>
          <tr><td>7 to 11</td><td>invalid mode configuration / undeclared risk / mode lowered without approval / the mode's model floor / the provider does not support tools</td></tr>
          <tr><td>12 and 15</td><td>no model provider configured / the chosen provider needs an optional package that is not installed</td></tr>
          <tr><td>17</td><td>something you signed changed: nothing is built until you sign again</td></tr>
        </tbody>
      </table>
      <p>For <code>verificar --informe-entrega</code>: 0 if the report was generated, the verification passed, the record carries a checkable approval and the test provider was not used; 1 if it does not allow delivery or was not generated or saved; 4 if that verification did not complete because of an environment failure. The result's <code>codigoSalida</code> matches the process exit code. Full list of codes: <a href="#api-comandos">Command reference</a>.</p>

      <h2>Vocabulary map</h2>
      <table>
        <thead><tr><th>Concept</th><th>Values</th></tr></thead>
        <tbody>
          <tr><td>Verification verdict</td><td><code>pasa</code>, <code>falla</code>, <code>sin_pruebas</code>, <code>infraestructura</code>, <code>no_verificable</code>, <code>ocupado</code></td></tr>
          <tr><td>Category of a run</td><td><code>pass</code>, <code>fail</code>, <code>timeout</code>, <code>infra_error</code></td></tr>
          <tr><td>Task result</td><td><code>en_curso</code>, <code>exito</code>, <code>revision_pendiente</code>, <code>aceptada_por_humano</code>, <code>abortada</code></td></tr>
          <tr><td>Mutation verdict</td><td><code>medida</code>, <code>cumple_el_minimo</code>, <code>bajo_el_minimo</code>, <code>no_concluyente</code></td></tr>
        </tbody>
      </table>
      <p>The category describes one run; the result, the whole task; the verdict, one verification: they are different concepts. Review reasons are in <code>estado-ciclo.revision.motivo</code>.</p>

      <h2>Events</h2>
      <p>There are <strong>two</strong> <code>events.jsonl</code> files with the same envelope: <code>.sdd/events.jsonl</code> (<code>run</code>, <code>resume</code>, the HTTP API, the integrations and <code>verificar --registrar</code>) and <code>.sdd/observabilidad/events.jsonl</code> (<code>status</code>, <code>step</code>, <code>state</code>). Readers tolerate corrupt lines and unknown types. An event's <code>id</code> is not unique across processes.</p>

      <h2>Pending</h2>
      <ul>
        <li><code>fragua run --json</code> does not exist; adding it is a new feature with its own specification.</li>
        <li>Readers that explicitly reject an unknown version for the result and the events: today only the cycle state does.</li>
      </ul>

      <p>More: <a href="https://github.com/carlos060798/FORGE/blob/main/docs/cadena-de-evidencia.md">cadena-de-evidencia.md</a> · <a href="https://github.com/carlos060798/FORGE/tree/main/docs/contrato/">docs/contrato/</a> (Spanish).</p>
    `
    }
  },
  instalacion: {
    seccion: "start",
    es: {
      titulo: "Instalación y Primer Uso",
      html: `
      <h1>Instalación y Primer Uso</h1>

      <div class="callout warn">
        <p><strong>Experimental.</strong> Publicar en npm es un paso aparte. Solo si <code>npm view fragua version</code> responde con un número y <code>npm view fragua repository.url</code> nombra <code>carlos060798/FORGE</code>, instala con <code>npm install -g fragua@beta</code>; si responde <code>E404</code>, el paquete no está publicado: instala desde el repositorio. Esta página describe la 5.0.0-beta.4 (2026-12-31). No uses la 5.0.0-beta.1: tiene un <a href="https://github.com/carlos060798/FORGE/blob/main/SECURITY.md">problema de seguridad</a>.</p>
      </div>

      <h2>Requisitos</h2>
      <table>
        <thead><tr><th>Requisito</th><th>Por qué</th></tr></thead>
        <tbody>
          <tr><td>Node.js ≥ 20</td><td>La CLI y los hooks. Sin Node el guardián no se ejecuta.</td></tr>
          <tr><td>Docker (opcional)</td><td>Con <code>pruebas_en: docker</code> las pruebas corren en un contenedor sin red. También lo usan <code>fragua verificar</code> y <code>fragua comprobar</code> (este, salvo con <code>--sin-aislar</code>).</td></tr>
          <tr><td>Un proveedor de modelos, solo para construir</td><td>Una clave en tu entorno (por ejemplo <code>ANTHROPIC_API_KEY</code>; nunca se lee del archivo del proyecto), un modelo local o, de forma experimental, tu suscripción. Comprobar un cambio o una página no lo necesita.</td></tr>
          <tr><td>Una herramienta de código</td><td>Claude Code o Codex CLI (objetivo de esta beta); las demás herramientas son experimentales. Claude Code recibe comandos y subagentes; las demás, su variante (ver docs/ANFITRIONES.md).</td></tr>
        </tbody>
      </table>

      <h2>Instalar</h2>
      <pre><code class="bash">git clone https://github.com/carlos060798/FORGE
cd FORGE
npm install
npm install -g .
cd &lt;tu-proyecto&gt;
fragua init       # ruta guiada por defecto
fragua doctor     # comprueba Node, Docker, clave, hooks y proveedor</code></pre>

      <p><code>fragua init</code> sin opciones sigue la <strong>ruta guiada</strong>: instala el perfil <strong>esencial</strong> (seis comandos en el menú <code>/</code>), los seis agentes del preset <strong>lean</strong> y el diseño (<code>/sdd.diseñar</code> y sus agentes), y enseña una pantalla corta; con <code>--detalle</code>, todo lo que instaló. Para tener todos los comandos, agentes y skills: <code>--ruta tecnico</code>. El nivel de exigencia se elige con <code>--modo personal|mvp|producto|plataforma</code>. <code>--perfil</code> y <code>--preset</code> son los nombres antiguos y siguen funcionando. La orden de terminal es <code>fragua</code>.</p>

      <p>En Windows, sin usar la terminal, la carpeta <code>instalador/</code> del repositorio trae un instalador de doble clic. No está firmado, instala la 5.0.0-beta.3 de npm y no se ha probado en un Windows recién instalado: <a href="https://github.com/carlos060798/FORGE/blob/main/docs/INSTALAR.md#sin-terminal-doble-clic-windows">cómo usarlo</a>.</p>

      <h2>Si ya tienes un cambio</h2>
      <p>No hace falta <code>fragua init</code> ni un modelo. En la carpeta de tu proyecto, con git y Docker:</p>
      <pre><code class="bash">fragua comprobar</code></pre>
      <p>Dice si tus pruebas demuestran el cambio. Para que Claude Code o Codex lo comprueben al terminar: <code>fragua update --comprobar-al-terminar</code>. Está apagado por defecto, lo activa una persona en su terminal y no se ha probado en una sesión real.</p>

      <h2>Primera tarea</h2>
      <p>Dentro de tu herramienta de código, en tu proyecto, en este orden (los nombres son los de Claude Code; en otra herramienta la invocación cambia, ver docs/USO-EN-OTRAS-HERRAMIENTAS.md). En la ruta guiada firmas todo junto, una sola vez:</p>
      <pre><code class="text">/forge "una idea en una frase"
fragua aprobar spec                         (en una terminal)
…dile a tu asistente que ya firmaste, y construye</code></pre>
      <p>En la ruta técnica vas etapa por etapa y firmas dos veces, la especificación y las tareas:</p>
      <pre><code class="text">/sdd.especificar "una idea en una frase"   →  fragua aprobar spec   (en una terminal)
/sdd.planificar
/sdd.tareas                                 →  fragua aprobar spec --tasks &lt;archivo&gt;
/sdd.implementar                            →  ciclo de pruebas y código (equipo o Docker)
/sdd.estado</code></pre>
      <p><code>fragua aprobar spec</code> exige una terminal real y teclear un código: sin esa aprobación no se puede pasar de la especificación al plan.</p>

      <h2>Plantillas de proyecto</h2>
      <pre><code class="bash">fragua init --template api-rest    # API REST
fragua init --template cli-tool    # CLI con subcomandos
fragua init --template saas-mvp    # SaaS mínimo</code></pre>

      <div class="callout tip">
        <p>Guía de una página con qué hacer en cada pausa: <a href="https://github.com/carlos060798/FORGE/blob/main/docs/PRIMEROS-15-MINUTOS.md">Primeros pasos</a>. Todos los subcomandos: <a href="https://github.com/carlos060798/FORGE/blob/main/docs/referencia-cli.md">referencia de la CLI</a>.</p>
      </div>
    `
    },
    en: {
      titulo: "Installation and First Use",
      html: `
      <h1>Installation and First Use</h1>

      <div class="callout warn">
        <p><strong>Experimental.</strong> Publishing to npm is a separate step. Only if <code>npm view fragua version</code> answers with a number and <code>npm view fragua repository.url</code> names <code>carlos060798/FORGE</code>, install with <code>npm install -g fragua@beta</code>; if it answers <code>E404</code>, the package is not published: install from the repository. This page describes 5.0.0-beta.4 (2026-12-31). Do not use 5.0.0-beta.1: it has a <a href="https://github.com/carlos060798/FORGE/blob/main/SECURITY.md">security problem</a>.</p>
      </div>

      <h2>Requirements</h2>
      <table>
        <thead><tr><th>Requirement</th><th>Why</th></tr></thead>
        <tbody>
          <tr><td>Node.js ≥ 20</td><td>The CLI and hooks. Without Node the guard does not run.</td></tr>
          <tr><td>Docker (optional)</td><td>With <code>pruebas_en: docker</code> the tests run in a container with no network. <code>fragua verificar</code> and <code>fragua comprobar</code> use it too (the latter, except with <code>--sin-aislar</code>).</td></tr>
          <tr><td>A model provider, only to build</td><td>A key in your environment (for example <code>ANTHROPIC_API_KEY</code>; never read from the project file), a local model or, experimentally, your subscription. Checking a change or a page does not need it.</td></tr>
          <tr><td>A coding tool</td><td>Claude Code or Codex CLI (targets of this beta); the other tools are experimental. Claude Code receives commands and subagents; the others, their own variant (see docs/ANFITRIONES.md).</td></tr>
        </tbody>
      </table>

      <h2>Install</h2>
      <pre><code class="bash">git clone https://github.com/carlos060798/FORGE
cd FORGE
npm install
npm install -g .
cd &lt;your-project&gt;
fragua init       # guided route by default
fragua doctor     # checks Node, Docker, key, hooks and provider</code></pre>

      <p><code>fragua init</code> with no options follows the <strong>guided route</strong>: it installs the <strong>essential</strong> profile (six commands in the <code>/</code> menu), the six agents of the <strong>lean</strong> preset and design (<code>/sdd.diseñar</code> and its agents), and shows a short screen; with <code>--detalle</code>, everything it installed. To get every command, agent and skill: <code>--ruta tecnico</code>. The level of rigour is chosen with <code>--modo personal|mvp|producto|plataforma</code>. <code>--perfil</code> and <code>--preset</code> are the old names and still work. The terminal command is <code>fragua</code>.</p>

      <p>On Windows, without using the terminal, the repository's <code>instalador/</code> folder has a double-click installer. It is not signed, it installs 5.0.0-beta.3 from npm and it has not been tried on a freshly installed Windows: <a href="https://github.com/carlos060798/FORGE/blob/main/docs/INSTALAR.md#sin-terminal-doble-clic-windows">how to use it</a> (Spanish).</p>

      <h2>If you already have a change</h2>
      <p>You need neither <code>fragua init</code> nor a model. In your project's folder, with git and Docker:</p>
      <pre><code class="bash">fragua comprobar</code></pre>
      <p>It says whether your tests prove the change. To have Claude Code or Codex check it when they finish: <code>fragua update --comprobar-al-terminar</code>. It is off by default, a person turns it on in their terminal and it has not been tried in a real session.</p>

      <h2>First task</h2>
      <p>Inside your coding tool, in your project, in this order (the names are those of Claude Code; in another tool the invocation changes, see docs/USO-EN-OTRAS-HERRAMIENTAS.md). On the guided route you sign everything together, only once:</p>
      <pre><code class="text">/forge "an idea in one sentence"
fragua aprobar spec                           (in a terminal)
…tell your assistant that you have signed, and it builds</code></pre>
      <p>On the technical route you go stage by stage and sign twice, the specification and the tasks:</p>
      <pre><code class="text">/sdd.especificar "an idea in one sentence"   →  fragua aprobar spec   (in a terminal)
/sdd.planificar
/sdd.tareas                                   →  fragua aprobar spec --tasks &lt;file&gt;
/sdd.implementar                              →  tests-and-code cycle (computer or Docker)
/sdd.estado</code></pre>
      <p><code>fragua aprobar spec</code> needs a real terminal and typing a code: without that approval you cannot move from specification to plan.</p>

      <h2>Project templates</h2>
      <pre><code class="bash">fragua init --template api-rest    # REST API
fragua init --template cli-tool    # CLI with subcommands
fragua init --template saas-mvp    # minimal SaaS</code></pre>

      <div class="callout tip">
        <p>One-page guide with what to do at each pause: <a href="https://github.com/carlos060798/FORGE/blob/main/docs/PRIMEROS-15-MINUTOS.md">First steps</a> (Spanish). All subcommands: <a href="https://github.com/carlos060798/FORGE/blob/main/docs/referencia-cli.md">CLI reference</a> (Spanish).</p>
      </div>
    `
    }
  },
  configuracion: {
    seccion: "operate",
    es: {
      titulo: "Configuración",
      html: `
      <h1>Configuración</h1>
      <p class="lead">Referencia de <code>.sdd/sdd.config.yaml</code>, el archivo de configuración de cada proyecto, y de lo que el entorno del usuario puede decidir por encima de él. Resume <a href="https://github.com/carlos060798/FORGE/blob/main/docs/configuration.md">configuration.md</a>.</p>

      <h2>Cómo se lee el archivo</h2>
      <p><code>fragua init</code> copia <code>configuracion-ejemplo/sdd.config.yaml</code> a <code>.sdd/sdd.config.yaml</code> si no existe (no lo sobrescribe). <strong>No hay un analizador YAML completo</strong>: cada parte del código lee las secciones que le interesan con expresiones regulares por líneas.</p>
      <ul>
        <li>Las claves que lee el ciclo (<code>motor</code>, <code>sandbox</code>, <code>presupuesto</code>, <code>revision</code>, <code>modelos</code>, <code>precios</code>, <code>perfiles</code>, <code>integraciones</code>, <code>puertas</code>) son claves escalares de un nivel, con exactamente 2 espacios de sangría. Una clave conocida con otra sangría lanza un error en vez de ignorarse.</li>
        <li>Lo que podría esconder una sección o una clave (llaves, anclas, referencias, fusiones, mayúsculas o caracteres invisibles distintos, secciones repetidas o mal sangradas) <strong>detiene la orden</strong>, con la línea y lo que hay que escribir. Un archivo que existe y no se puede leer tampoco equivale a no tener configuración: la orden se detiene.</li>
        <li>Límite: no es un validador de YAML. Una sección con el nombre mal escrito de otra manera (por ejemplo <code>sandox:</code>) es para Fragua una sección distinta y no se avisa.</li>
        <li>Un valor con dos puntos (por ejemplo <code>qwen2.5-coder:7b</code>) va entre comillas. <code>fragua config get|set</code> solo maneja claves de uno o dos niveles.</li>
      </ul>
      <p>No todas las claves del archivo de ejemplo tienen un lector en código. En el documento fuente cada clave lleva una etiqueta: <strong>código</strong> (la lee y la valida código del repositorio), <strong>hook</strong> (la lee un hook de <code>guardian/</code>), <strong>prompt</strong> (la lee el texto de un comando, es decir, la aplica el modelo y no código determinista) o <strong>declarativa</strong> (ningún archivo del repositorio la lee: cambiarla no tiene efecto comprobable).</p>

      <h2>Quién manda sobre quién</h2>
      <p>Un archivo del proyecto puede venir de un repositorio ajeno, así que lo que protege al usuario (gasto, recursos, destinos, credenciales) no puede decidirlo ese archivo. <strong>Entorno del usuario &gt; orden de la CLI &gt; archivo del proyecto</strong> para todo lo que afecta a gasto, recursos, credenciales y destinos.</p>
      <table>
        <thead><tr><th>Asunto</th><th>Reglas</th></tr></thead>
        <tbody>
          <tr><td>Tope de gasto</td><td><code>FRAGUA_BUDGET_USD</code> manda sobre <code>presupuesto.tope_usd</code>. Sin la variable, el archivo puede <strong>bajar</strong> el tope pero no subirlo por encima de 2,00 USD: lo que pase de ahí se ignora con un aviso. Ampliar durante una ejecución: <code>fragua resume --presupuesto-extra</code>, que solo lo ejecuta la persona, en su terminal y con código</td></tr>
          <tr><td>Tope de la suscripción (experimental)</td><td>60 llamadas y 600.000 tokens por proyecto y día. <code>FRAGUA_BUDGET_CALLS</code> y <code>FRAGUA_BUDGET_TOKENS</code> solo lo bajan; para subirlo, tú en tu terminal: <code>fragua config set suscripcion.llamadas_dia</code> o <code>suscripcion.tokens_dia</code>. El archivo del proyecto no lo decide</td></tr>
          <tr><td>Precios</td><td>Para un modelo de la tabla incluida vale el <strong>mayor</strong> entre el precio del proyecto y el de la tabla. Un modelo que no está en la tabla se cobra al precio más caro conocido, salvo que el usuario lo nombre en <code>FRAGUA_PRECIOS_PROPIOS</code> (vale el precio del proyecto) o en <code>FRAGUA_PRECIOS_CERO</code> (se acepta el precio 0)</td></tr>
          <tr><td>Recursos del contenedor</td><td><code>FRAGUA_SANDBOX_*</code> mandan sobre <code>sandbox.*</code> y no tienen techo. El proyecto sí lo tiene (4 CPU, 4096 MB, 1024 procesos, 1800 s y 16 MiB de salida); lo que pase se recorta con un aviso</td></tr>
          <tr><td>Mecanismo de aislamiento</td><td>Un <code>sandbox.runtime</code> distinto de <code>runc</code> (o vacío) exige que el usuario lo autorice en <code>FRAGUA_RUNTIMES_PERMITIDOS</code>; si no, el ciclo no empieza (código 4)</td></tr>
          <tr><td>Modo de ejecución</td><td>Solo existe el ciclo verificado. El motor clásico está retirado: <code>motor.modo: clasico</code> o <code>--motor clasico</code> salen con 7 sin ejecutar nada, también con <code>--force</code>. Para probar en el equipo, la especificación aprobada dice <code>pruebas_en: equipo</code></td></tr>
          <tr><td>Proveedor de modelos</td><td><code>FRAGUA_LLM_PROVIDER</code> manda sobre <code>llm.provider</code>. Las credenciales (<code>api_key</code>, <code>api_version</code>) del archivo se ignoran: solo valen en el entorno. Un <code>llm.base_url</code> solo se acepta si es una dirección de la propia máquina que el usuario pidió o un host que el usuario permite (<code>FRAGUA_LLM_HOSTS</code>)</td></tr>
          <tr><td>Perfiles de agente por rol</td><td>El entorno del usuario y, después, la sección <code>perfiles:</code>. El proyecto <strong>solo puede apretar</strong>; lo que intente ampliar se ignora y se anota</td></tr>
          <tr><td>Integraciones y puertas</td><td>El archivo declara; el token va en una variable de entorno. La sección <code>puertas:</code> solo añade exigencias y sus topes solo pueden bajar</td></tr>
          <tr><td>Rutas protegidas</td><td><code>protecciones.no_tocar_archivos</code>: si la lista está declarada y no se puede leer entera, la orden para en vez de dejar rutas sin proteger</td></tr>
        </tbody>
      </table>

      <h2>Ruta, perfil de instalación y preset lean por defecto</h2>
      <p>Lo que <code>fragua init</code> hace sin opciones (ADR-24, en propuesta, pendiente de aceptación formal del dueño). La ruta (<code>guiado</code>, por defecto, o <code>tecnico</code>) elige el perfil, las palabras y la ayuda; no cambia ninguna comprobación. El perfil decide qué comandos recibe la instalación:</p>
      <table>
        <thead><tr><th>Perfil</th><th>Qué instala</th><th>Cómo se pide</th></tr></thead>
        <tbody>
          <tr><td><code>esencial</code> (por defecto)</td><td>Los comandos <code>forge</code>, <code>sdd.especificar</code>, <code>sdd.planificar</code>, <code>sdd.tareas</code>, <code>sdd.implementar</code> y <code>sdd.estado</code>; los agentes activos y las skills que esos comandos usan; configuración corta. La ruta guiada suma <code>sdd.diseñar</code>, los agentes de diseño y sus skills</td><td>Sin opciones, o <code>--ruta guiado</code></td></tr>
          <tr><td><code>completo</code></td><td>Todos los de <code>commands/</code>, los agentes, las skills y la configuración completa</td><td><code>--ruta tecnico</code> (alias antiguo: <code>--perfil completo</code>)</td></tr>
        </tbody>
      </table>
      <p>El perfil se guarda en la sección <code>instalacion</code> (<code>instalacion.integracion</code>, <code>instalacion.perfil</code>, <code>instalacion.carpeta_skills</code>). Precedencia: opción de la línea de comandos &gt; configuración guardada &gt; por defecto. <code>fragua update</code> no borra nada ya instalado.</p>
      <p><strong>Preset de agentes <code>lean</code>.</strong> El bloque <code>agentes:</code> de la configuración de ejemplo es el de <code>presets/lean.yaml</code>: seis agentes activos, todos con <code>modelo: medio</code> (nivel neutral): <code>arquitecto</code>, <code>disenador-api</code>, <code>asesor-datos</code>, <code>desarrollador-backend</code>, <code>desarrollador-frontend</code> y <code>tester</code>. Con lean no hay revisor ni crítico activos; la revisión la hace la persona. <strong>Limitación importante:</strong> <code>activo: true</code> solo decide qué agentes copia la instalación con el perfil esencial, y <code>modelo</code> no tiene lector en el código; no está verificado que el pipeline aplique ninguno de los dos.</p>

      <h2>Referencia por sección</h2>
      <table>
        <thead><tr><th>Sección</th><th>Qué hay</th><th>Lectura</th></tr></thead>
        <tbody>
          <tr><td>Raíz</td><td><code>idioma</code> y <code>ruta</code> (<code>guiado</code> o <code>tecnico</code>: palabras y ayuda; se cambia con <code>fragua config set ruta tecnico</code>). Su nombre anterior, <code>perfil</code> (<code>guiado</code> o <code>experto</code>), se sigue leyendo; no es el perfil de instalación</td><td><code>idioma</code> declarativa; <code>ruta</code> código y prompt</td></tr>
          <tr><td><code>llm</code></td><td><code>provider</code> (<code>anthropic</code>, <code>openai</code>, <code>ollama</code>, <code>gemini</code>, <code>stub</code> y alias; experimentales, con tu permiso: <code>suscripcion-claude</code> y <code>suscripcion-codex</code>), <code>cache</code> (solo Anthropic), <code>base_url</code>, <code>timeout_s</code> (de 1 a 3600; por defecto 120 s, y 600 s con la suscripción). <code>api_key</code> y <code>api_version</code> se ignoran con un aviso. Sin proveedor fijado y sin credencial, el motor se detiene con el código 12; un nombre que no se reconoce es un error, no cae en otro proveedor</td><td>código</td></tr>
          <tr><td><code>agentes</code></td><td>Un bloque por agente con <code>activo</code> y <code>modelo</code>. El nivel real de cada agente sale de la cabecera <code>nivel:</code> de <code>agents/&lt;nombre&gt;.md</code>; <code>timeout_ms</code> de este archivo no se lee</td><td><code>activo</code> código (instalación); el resto, declarativa</td></tr>
          <tr><td><code>rutas</code></td><td>Rutas de <code>.sdd/</code>. El código usa los valores fijos del ejemplo; cambiarlos no mueve nada</td><td>declarativa</td></tr>
          <tr><td><code>comportamiento</code></td><td><code>marcador_clarificacion</code> lo lee <code>fragua aprobar</code> (una marca propia se suma a la de fábrica; con alguna pendiente no se aprueba la spec); <code>numeracion_especificaciones</code> y <code>requerir_aprobacion_plan</code> son prompt; el resto, declarativas. La aprobación de la spec no depende de esta sección</td><td>mixta</td></tr>
          <tr><td><code>control_versiones</code>, <code>figma</code>, <code>mapeos</code>, <code>compresion</code></td><td>Sin lector en el código. El servidor experimental de Figma se retiró el 2026-12-04</td><td>declarativas</td></tr>
          <tr><td><code>calidad</code></td><td><code>longitud_funcion_maxima</code> (el hook solo avisa); <code>cobertura_tests_minima</code> la lee el hook pero <strong>ningún código la aplica</strong>: para exigir un umbral usa una puerta (<code>puertas.cobertura</code>)</td><td>hook / declarativa</td></tr>
          <tr><td><code>protecciones</code></td><td><code>no_tocar_archivos</code> (código); <code>comandos_prohibidos</code>, <code>requerir_confirmacion</code> y <code>ramas_protegidas</code> son declarativas</td><td>mixta</td></tr>
          <tr><td><code>memoria</code></td><td><code>umbral_bytes</code>, <code>backend</code> (<code>indice</code>, por defecto, <code>sqlite</code> o <code>markdown</code>), <code>recuperacion_por_defecto</code>, <code>consumo_max_mb</code>. Deben ir dentro de <code>memoria:</code></td><td>hook</td></tr>
          <tr><td><code>sesion</code></td><td><code>modo</code> (<code>normal</code>, <code>rapido</code>, <code>prototipo</code>) y <code>omitir_pasos</code></td><td>prompt / declarativa</td></tr>
          <tr><td><code>abrir</code></td><td>Para <code>fragua abrir</code>: <code>orden</code> (cómo arranca tu programa), <code>direccion</code> (dónde queda, en este equipo) y <code>carpeta</code> (la de una página)</td><td>código</td></tr>
        </tbody>
      </table>

      <h3><code>motor</code></h3>
      <p>Motor del ciclo verificado (todas con lector en código). Varias claves validan y lanzan un error si el valor no es válido.</p>
      <table>
        <thead><tr><th>Clave</th><th>Valores</th><th>Defecto</th><th>Efecto</th></tr></thead>
        <tbody>
          <tr><td><code>modo</code></td><td><code>ciclo</code></td><td><code>ciclo</code></td><td>corrige cada tarea hasta que sus pruebas pasan. <code>clasico</code> está retirado: código 7</td></tr>
          <tr><td><code>trabajar_en</code></td><td><code>carpeta</code> | <code>copia</code></td><td><code>carpeta</code></td><td><code>copia</code> construye en una rama propia de Git sin tocar tu carpeta, como <code>fragua run --copia</code></td></tr>
          <tr><td><code>max_iteraciones</code></td><td>entero</td><td>5</td><td>ejecuciones fallidas antes de pedir revisión humana</td></tr>
          <tr><td><code>sin_progreso</code></td><td>entero ≥ 0</td><td>3</td><td>fallos seguidos con la misma salida antes de pedir revisión; 0 lo desactiva</td></tr>
          <tr><td><code>mutacion</code></td><td><code>no</code> | <code>informar</code> | <code>exigir</code></td><td><code>informar</code></td><td>medición de mutación tras un pase</td></tr>
          <tr><td><code>mutacion_minima</code></td><td>0 a 1</td><td>0.6</td><td>con <code>exigir</code></td></tr>
          <tr><td><code>implementador</code></td><td><code>bloque</code> | <code>turnos</code></td><td><code>bloque</code></td><td><code>turnos</code> lee, busca y edita por pasos; con un proveedor que no admita herramientas la orden se detiene (código 11). Solo Anthropic está probado con un modelo real</td></tr>
          <tr><td><code>nivel_maximo</code></td><td><code>alto</code> | <code>medio</code> | <code>economico</code> (o <code>opus</code>, <code>sonnet</code>, <code>haiku</code>)</td><td><code>alto</code></td><td>nivel más alto que puede usar un agente; <code>FRAGUA_NIVEL_MAXIMO</code> manda</td></tr>
          <tr><td><code>recuperador</code>, <code>embeddings</code>, <code>contexto_max_bytes</code></td><td>ver la fuente</td><td><code>archivos</code>, <code>hash</code>, 65536</td><td>fuente y tope del contexto entregado a cada agente</td></tr>
          <tr><td><code>compactacion</code>, <code>memoria_en_prompt</code> y sus claves</td><td><code>si</code> | <code>no</code></td><td><code>si</code></td><td>Con <code>turnos</code>: resumen de turnos antiguos y memoria en el primer mensaje. Sin probar con un modelo real</td></tr>
        </tbody>
      </table>

      <h3><code>sandbox</code>, <code>presupuesto</code> y <code>revision</code></h3>
      <table>
        <thead><tr><th>Sección</th><th>Claves y defectos</th></tr></thead>
        <tbody>
          <tr><td><code>sandbox</code></td><td><code>cpus</code> 1 (techo del proyecto 4), <code>memoria</code> 512m (4096 MB), <code>pids</code> 256 (1024), <code>timeout_s</code> 120 (1800), <code>salida_max_bytes</code> 1048576 (16 MiB), <code>runtime</code> (vacío: el de Docker) y <code>requerido</code>. Con <code>requerido: true</code> el ciclo usa el contenedor aunque la especificación pida el equipo (sin Docker, código 4), y nadie puede usar <code>comprobar --sin-aislar</code></td></tr>
          <tr><td><code>presupuesto</code></td><td><code>tope_usd</code> 2.00 (el archivo no puede subirlo; una llamada que no cabe entera no se hace), <code>umbral_degradacion_usd</code> 1.50 (desde ahí se usa un modelo más barato), <code>degradar_a</code> (<code>escalon</code> o <code>local</code>) y <code>sin_precio</code> (<code>avisar</code> o <code>rechazar</code>)</td></tr>
          <tr><td><code>revision</code></td><td>No está en el ejemplo y es estricta: una clave desconocida, repetida, sin valor o mal sangrada impide empezar. <code>modo</code> (<code>no</code>, <code>informar</code>, <code>exigir</code>; por defecto <code>no</code>), <code>pasos</code> (<code>calidad</code>, <code>seguridad</code>), <code>nivel</code>, <code>tope_usd</code> (0.50 por tarea), <code>max_bytes</code> y <code>max_hallazgos</code>. Ver <a href="#ciclo-verificado">Ciclo verificado</a></td></tr>
          <tr><td><code>modelos</code> y <code>precios</code></td><td>Opcionales. <code>modelos</code>: solo las claves <code>alto</code>, <code>medio</code>, <code>economico</code> (o <code>opus</code>, <code>sonnet</code>, <code>haiku</code>). <code>precios</code>: USD por millón de tokens, <code>&lt;identificador&gt;_entrada</code> y <code>_salida</code> en pareja. Sin ellas se usa la lista incluida en <code>core/precios.js</code></td></tr>
          <tr><td>Sin ejemplo, con lector</td><td><code>perfiles</code> (por rol <code>planner</code>, <code>qa</code>, <code>coder</code>; solo puede apretar), <code>puertas</code> (<code>tipos</code>, <code>linter</code>, <code>seguridad</code>, <code>cobertura</code> y topes; ver <a href="https://github.com/carlos060798/FORGE/blob/main/docs/puertas-de-calidad.md">puertas-de-calidad.md</a>), <code>integraciones</code> (ver <a href="https://github.com/carlos060798/FORGE/blob/main/docs/INTEGRACIONES.md">INTEGRACIONES.md</a>) e <code>instalacion</code></td></tr>
        </tbody>
      </table>

      <h2><code>forge.config.json</code></h2>
      <p>Archivo aparte, de los hooks, en la raíz del proyecto. Si falta o es inválido se usan los valores por defecto (<code>memoria.umbral_compresion_bytes</code> 40000, <code>memoria.max_archivos_agente</code> 3, <code>routing.*</code>, <code>guardrails.write_safety</code> <code>true</code>, <code>guardrails.verify_local_imports</code> <code>false</code>, <code>ignore_patterns</code>). Los efectos de <code>memoria.max_archivos_agente</code>, <code>routing.*</code> e <code>ignore_patterns</code> no se han verificado; solo consta que el lector los devuelve.</p>

      <h2>Presets</h2>
      <p>El nombre nuevo del nivel de exigencia es <code>--modo</code>: <code>lean</code> es <code>personal</code>, <code>startup</code> es <code>mvp</code> y <code>enterprise</code> es <code>producto</code>. <code>fragua init --preset &lt;nombre&gt;</code> sigue funcionando y <strong>reemplaza</strong> <code>.sdd/sdd.config.yaml</code> por <code>presets/&lt;nombre&gt;.yaml</code> y le añade los bloques <code>rutas</code>, <code>protecciones</code>, <code>figma</code>, <code>mapeos</code>, <code>memoria</code>, <code>compresion</code> y <code>control_versiones</code> del archivo anterior. Las secciones <code>motor</code>, <code>sandbox</code>, <code>presupuesto</code>, <code>llm</code>, <code>sesion</code> y <code>perfil</code> del archivo anterior <strong>se pierden</strong> y vuelven a sus valores por defecto.</p>
      <table>
        <thead><tr><th>Preset</th><th>Agentes activos</th><th><code>requerir_aprobacion_plan</code></th><th><code>cobertura_tests_minima</code></th></tr></thead>
        <tbody>
          <tr><td><code>lean</code></td><td>6</td><td><code>false</code></td><td>60</td></tr>
          <tr><td><code>startup</code></td><td>13</td><td><code>true</code></td><td>75</td></tr>
          <tr><td><code>enterprise</code></td><td>14</td><td><code>true</code> (y <code>requerir_aprobacion_tareas: true</code>)</td><td>85</td></tr>
        </tbody>
      </table>

      <h2>Modificar la configuración</h2>
      <pre><code class="bash">fragua config show agentes          # una sección
fragua config get sesion.modo      # una clave
fragua config set sesion.modo rapido
fragua config validate</code></pre>
      <p><code>config set</code> cambia el valor de una clave conservando la sangría y el comentario de su línea. <code>llm.api_key</code> no se escribe: las credenciales van en el entorno. Para fijar el proveedor: <code>fragua config set llm.provider ollama</code>. Para usar tu suscripción: <code>fragua config set llm.provider suscripcion-claude</code> (o <code>suscripcion-codex</code>), tú en tu terminal y con código. <code>config validate</code> sale con 1 si encuentra errores.</p>

      <div class="callout warn">
        <p><strong>No verificado.</strong> Si el pipeline aplica <code>agentes.&lt;nombre&gt;.activo</code> de algún modo no determinista; los efectos de <code>forge.config.json</code> indicados arriba; y que Claude Code aplique las claves marcadas «prompt» siempre que se ejecuta el comando, porque depende del modelo.</p>
      </div>
    `
    },
    en: {
      titulo: "Configuration",
      html: `
      <h1>Configuration</h1>
      <p class="lead">Reference for <code>.sdd/sdd.config.yaml</code>, each project's configuration file, and for what the user's environment can decide above it. It summarizes <a href="https://github.com/carlos060798/FORGE/blob/main/docs/configuration.md">configuration.md</a> (Spanish).</p>

      <h2>How the file is read</h2>
      <p><code>fragua init</code> copies <code>configuracion-ejemplo/sdd.config.yaml</code> to <code>.sdd/sdd.config.yaml</code> if it does not exist (it does not overwrite it). <strong>There is no full YAML parser</strong>: each part of the code reads the sections it cares about with line-based regular expressions.</p>
      <ul>
        <li>The keys the cycle reads (<code>motor</code>, <code>sandbox</code>, <code>presupuesto</code>, <code>revision</code>, <code>modelos</code>, <code>precios</code>, <code>perfiles</code>, <code>integraciones</code>, <code>puertas</code>) are one-level scalar keys with exactly 2 spaces of indentation. A known key with other indentation raises an error instead of being ignored.</li>
        <li>Anything that could hide a section or a key (braces, anchors, references, merges, different capitalization or invisible characters, repeated or badly indented sections) <strong>stops the command</strong>, with the line and what to write. A file that exists but cannot be read is not the same as having no configuration either: the command stops.</li>
        <li>Limit: it is not a YAML validator. A section whose name is misspelled in some other way (for example <code>sandox:</code>) is a different section to Fragua and no warning is given.</li>
        <li>A value containing a colon (for example <code>qwen2.5-coder:7b</code>) goes in quotes. <code>fragua config get|set</code> only handles keys one or two levels deep.</li>
      </ul>
      <p>Not every key in the example file has a reader in code. In the source document each key carries a label: <strong>código</strong> (code in the repository reads and validates it), <strong>hook</strong> (a <code>guardian/</code> hook reads it), <strong>prompt</strong> (the text of a command reads it, meaning the model applies it, not deterministic code) or <strong>declarativa</strong> (no file in the repository reads it: changing it has no verifiable effect).</p>

      <h2>Who overrides whom</h2>
      <p>A project file may come from someone else's repository, so what protects the user (spending, resources, destinations, credentials) cannot be decided by that file. <strong>User environment &gt; CLI command &gt; project file</strong> for everything that affects spending, resources, credentials and destinations.</p>
      <table>
        <thead><tr><th>Subject</th><th>Rules</th></tr></thead>
        <tbody>
          <tr><td>Spending cap</td><td><code>FRAGUA_BUDGET_USD</code> overrides <code>presupuesto.tope_usd</code>. Without the variable, the file can <strong>lower</strong> the cap but not raise it above 2.00 USD: anything above is ignored with a warning. To extend during a run: <code>fragua resume --presupuesto-extra</code>, which only the person runs, in their terminal and with a code</td></tr>
          <tr><td>Subscription cap (experimental)</td><td>60 calls and 600,000 tokens per project and day. <code>FRAGUA_BUDGET_CALLS</code> and <code>FRAGUA_BUDGET_TOKENS</code> only lower it; to raise it, you in your terminal: <code>fragua config set suscripcion.llamadas_dia</code> or <code>suscripcion.tokens_dia</code>. The project file does not decide it</td></tr>
          <tr><td>Prices</td><td>For a model in the bundled table, the <strong>higher</strong> of the project's price and the table's applies. A model not in the table is charged at the highest known price, unless the user names it in <code>FRAGUA_PRECIOS_PROPIOS</code> (the project's price applies) or in <code>FRAGUA_PRECIOS_CERO</code> (price 0 is accepted)</td></tr>
          <tr><td>Container resources</td><td><code>FRAGUA_SANDBOX_*</code> override <code>sandbox.*</code> and have no ceiling. The project does (4 CPUs, 4096 MB, 1024 processes, 1800 s and 16 MiB of output); anything above is trimmed with a warning</td></tr>
          <tr><td>Isolation mechanism</td><td>A <code>sandbox.runtime</code> other than <code>runc</code> (or empty) requires the user to authorize it in <code>FRAGUA_RUNTIMES_PERMITIDOS</code>; otherwise the cycle does not start (code 4)</td></tr>
          <tr><td>Execution mode</td><td>Only the verified cycle exists. The classic engine is retired: <code>motor.modo: clasico</code> or <code>--motor clasico</code> exit with 7 without running anything, even with <code>--force</code>. To test on your computer, the approved specification says <code>pruebas_en: equipo</code></td></tr>
          <tr><td>Model provider</td><td><code>FRAGUA_LLM_PROVIDER</code> overrides <code>llm.provider</code>. The file's credentials (<code>api_key</code>, <code>api_version</code>) are ignored: they only count in the environment. An <code>llm.base_url</code> is accepted only if it is an address on the machine itself that the user asked for or a host the user allows (<code>FRAGUA_LLM_HOSTS</code>)</td></tr>
          <tr><td>Per-role agent profiles</td><td>The user's environment and then the <code>perfiles:</code> section. The project <strong>can only tighten</strong>; whatever it tries to widen is ignored and noted</td></tr>
          <tr><td>Integrations and gates</td><td>The file declares; the token goes in an environment variable. The <code>puertas:</code> section only adds requirements and its caps can only go down</td></tr>
          <tr><td>Protected paths</td><td><code>protecciones.no_tocar_archivos</code>: if the list is declared and cannot be read in full, the command stops instead of leaving paths unprotected</td></tr>
        </tbody>
      </table>

      <h2>Route, installation profile and the lean preset by default</h2>
      <p>What <code>fragua init</code> does with no options (ADR-24, proposed, awaiting the owner's formal acceptance). The route (<code>guiado</code>, the default, or <code>tecnico</code>) chooses the profile, the wording and the help; it changes no check. The profile decides which commands the installation receives:</p>
      <table>
        <thead><tr><th>Profile</th><th>What it installs</th><th>How to ask for it</th></tr></thead>
        <tbody>
          <tr><td><code>esencial</code> (default)</td><td>The commands <code>forge</code>, <code>sdd.especificar</code>, <code>sdd.planificar</code>, <code>sdd.tareas</code>, <code>sdd.implementar</code> and <code>sdd.estado</code>; the active agents and the skills those commands use; a short configuration. The guided route adds <code>sdd.diseñar</code>, the design agents and their skills</td><td>No options, or <code>--ruta guiado</code></td></tr>
          <tr><td><code>completo</code></td><td>All of <code>commands/</code>, the agents, the skills and the full configuration</td><td><code>--ruta tecnico</code> (old alias: <code>--perfil completo</code>)</td></tr>
        </tbody>
      </table>
      <p>The profile is stored in the <code>instalacion</code> section (<code>instalacion.integracion</code>, <code>instalacion.perfil</code>, <code>instalacion.carpeta_skills</code>). Precedence: command-line option &gt; saved configuration &gt; default. <code>fragua update</code> does not delete anything already installed.</p>
      <p><strong>The <code>lean</code> agent preset.</strong> The <code>agentes:</code> block of the example configuration is the one from <code>presets/lean.yaml</code>: six active agents, all with <code>modelo: medio</code> (a neutral level): <code>arquitecto</code>, <code>disenador-api</code>, <code>asesor-datos</code>, <code>desarrollador-backend</code>, <code>desarrollador-frontend</code> and <code>tester</code>. With lean there is no active reviewer or critic; the review is done by the person. <strong>Important limitation:</strong> <code>activo: true</code> only decides which agents the installation copies with the essential profile, and <code>modelo</code> has no reader in the code; it has not been verified that the pipeline applies either of them.</p>

      <h2>Reference by section</h2>
      <table>
        <thead><tr><th>Section</th><th>What is in it</th><th>Reading</th></tr></thead>
        <tbody>
          <tr><td>Root</td><td><code>idioma</code> and <code>ruta</code> (<code>guiado</code> or <code>tecnico</code>: wording and help; changed with <code>fragua config set ruta tecnico</code>). Its previous name, <code>perfil</code> (<code>guiado</code> or <code>experto</code>), is still read; it is not the installation profile</td><td><code>idioma</code> declarativa; <code>ruta</code> código and prompt</td></tr>
          <tr><td><code>llm</code></td><td><code>provider</code> (<code>anthropic</code>, <code>openai</code>, <code>ollama</code>, <code>gemini</code>, <code>stub</code> and aliases; experimental, with your permission: <code>suscripcion-claude</code> and <code>suscripcion-codex</code>), <code>cache</code> (Anthropic only), <code>base_url</code>, <code>timeout_s</code> (1 to 3600; 120 s by default, and 600 s with the subscription). <code>api_key</code> and <code>api_version</code> are ignored with a warning. With no provider set and no credential, the engine stops with code 12; an unrecognized name is an error, it does not fall back to another provider</td><td>código</td></tr>
          <tr><td><code>agentes</code></td><td>One block per agent with <code>activo</code> and <code>modelo</code>. Each agent's real level comes from the <code>nivel:</code> header of <code>agents/&lt;name&gt;.md</code>; <code>timeout_ms</code> in this file is not read</td><td><code>activo</code> código (installation); the rest, declarativa</td></tr>
          <tr><td><code>rutas</code></td><td>Paths under <code>.sdd/</code>. The code uses the fixed values from the example; changing them moves nothing</td><td>declarativa</td></tr>
          <tr><td><code>comportamiento</code></td><td><code>marcador_clarificacion</code> is read by <code>fragua aprobar</code> (your own marker is added to the built-in one; with any pending, the spec is not approved); <code>numeracion_especificaciones</code> and <code>requerir_aprobacion_plan</code> are prompt; the rest are declarativa. Spec approval does not depend on this section</td><td>mixed</td></tr>
          <tr><td><code>control_versiones</code>, <code>figma</code>, <code>mapeos</code>, <code>compresion</code></td><td>No reader in the code. The experimental Figma server was removed on 2026-12-04</td><td>declarativa</td></tr>
          <tr><td><code>calidad</code></td><td><code>longitud_funcion_maxima</code> (the hook only warns); <code>cobertura_tests_minima</code> is read by the hook but <strong>no code enforces it</strong>: to require a threshold use a gate (<code>puertas.cobertura</code>)</td><td>hook / declarativa</td></tr>
          <tr><td><code>protecciones</code></td><td><code>no_tocar_archivos</code> (código); <code>comandos_prohibidos</code>, <code>requerir_confirmacion</code> and <code>ramas_protegidas</code> are declarativa</td><td>mixed</td></tr>
          <tr><td><code>memoria</code></td><td><code>umbral_bytes</code>, <code>backend</code> (<code>indice</code>, the default, <code>sqlite</code> or <code>markdown</code>), <code>recuperacion_por_defecto</code>, <code>consumo_max_mb</code>. They must sit inside <code>memoria:</code></td><td>hook</td></tr>
          <tr><td><code>sesion</code></td><td><code>modo</code> (<code>normal</code>, <code>rapido</code>, <code>prototipo</code>) and <code>omitir_pasos</code></td><td>prompt / declarativa</td></tr>
          <tr><td><code>abrir</code></td><td>For <code>fragua abrir</code>: <code>orden</code> (how your program starts), <code>direccion</code> (where it is served, on this computer) and <code>carpeta</code> (a page's folder)</td><td>código</td></tr>
        </tbody>
      </table>

      <h3><code>motor</code></h3>
      <p>The verified cycle's engine (all with a reader in code). Several keys validate and raise an error if the value is not valid.</p>
      <table>
        <thead><tr><th>Key</th><th>Values</th><th>Default</th><th>Effect</th></tr></thead>
        <tbody>
          <tr><td><code>modo</code></td><td><code>ciclo</code></td><td><code>ciclo</code></td><td>fixes each task until its tests pass. <code>clasico</code> is retired: code 7</td></tr>
          <tr><td><code>trabajar_en</code></td><td><code>carpeta</code> | <code>copia</code></td><td><code>carpeta</code></td><td><code>copia</code> builds on its own Git branch without touching your folder, like <code>fragua run --copia</code></td></tr>
          <tr><td><code>max_iteraciones</code></td><td>integer</td><td>5</td><td>failed runs before asking for human review</td></tr>
          <tr><td><code>sin_progreso</code></td><td>integer ≥ 0</td><td>3</td><td>consecutive failures with the same output before asking for review; 0 disables it</td></tr>
          <tr><td><code>mutacion</code></td><td><code>no</code> | <code>informar</code> | <code>exigir</code></td><td><code>informar</code></td><td>mutation measurement after a pass</td></tr>
          <tr><td><code>mutacion_minima</code></td><td>0 to 1</td><td>0.6</td><td>with <code>exigir</code></td></tr>
          <tr><td><code>implementador</code></td><td><code>bloque</code> | <code>turnos</code></td><td><code>bloque</code></td><td><code>turnos</code> reads, searches and edits step by step; with a provider that does not support tools the command stops (code 11). Only Anthropic is tested with a real model</td></tr>
          <tr><td><code>nivel_maximo</code></td><td><code>alto</code> | <code>medio</code> | <code>economico</code> (o <code>opus</code>, <code>sonnet</code>, <code>haiku</code>)</td><td><code>alto</code></td><td>highest level an agent can use; <code>FRAGUA_NIVEL_MAXIMO</code> overrides</td></tr>
          <tr><td><code>recuperador</code>, <code>embeddings</code>, <code>contexto_max_bytes</code></td><td>see the source</td><td><code>archivos</code>, <code>hash</code>, 65536</td><td>source and cap of the context handed to each agent</td></tr>
          <tr><td><code>compactacion</code>, <code>memoria_en_prompt</code> and their keys</td><td><code>si</code> | <code>no</code></td><td><code>si</code></td><td>With <code>turnos</code>: summary of old turns and memory in the first message. Not tried with a real model</td></tr>
        </tbody>
      </table>

      <h3><code>sandbox</code>, <code>presupuesto</code> and <code>revision</code></h3>
      <table>
        <thead><tr><th>Section</th><th>Keys and defaults</th></tr></thead>
        <tbody>
          <tr><td><code>sandbox</code></td><td><code>cpus</code> 1 (project ceiling 4), <code>memoria</code> 512m (4096 MB), <code>pids</code> 256 (1024), <code>timeout_s</code> 120 (1800), <code>salida_max_bytes</code> 1048576 (16 MiB), <code>runtime</code> (empty: Docker's own) and <code>requerido</code>. With <code>requerido: true</code> the cycle uses the container even if the specification asks for your computer (without Docker, code 4), and nobody can use <code>comprobar --sin-aislar</code></td></tr>
          <tr><td><code>presupuesto</code></td><td><code>tope_usd</code> 2.00 (the file cannot raise it; a call that does not fit entirely is not made), <code>umbral_degradacion_usd</code> 1.50 (from there a cheaper model is used), <code>degradar_a</code> (<code>escalon</code> or <code>local</code>) and <code>sin_precio</code> (<code>avisar</code> or <code>rechazar</code>)</td></tr>
          <tr><td><code>revision</code></td><td>Not in the example and strict: an unknown, repeated, valueless or badly indented key prevents starting. <code>modo</code> (<code>no</code>, <code>informar</code>, <code>exigir</code>; <code>no</code> by default), <code>pasos</code> (<code>calidad</code>, <code>seguridad</code>), <code>nivel</code>, <code>tope_usd</code> (0.50 per task), <code>max_bytes</code> and <code>max_hallazgos</code>. See <a href="#ciclo-verificado">Verified cycle</a></td></tr>
          <tr><td><code>modelos</code> and <code>precios</code></td><td>Optional. <code>modelos</code>: only the keys <code>alto</code>, <code>medio</code>, <code>economico</code> (or <code>opus</code>, <code>sonnet</code>, <code>haiku</code>). <code>precios</code>: USD per million tokens, <code>&lt;identifier&gt;_entrada</code> and <code>_salida</code> as a pair. Without them the list bundled in <code>core/precios.js</code> is used</td></tr>
          <tr><td>No example, with a reader</td><td><code>perfiles</code> (per role <code>planner</code>, <code>qa</code>, <code>coder</code>; it can only tighten), <code>puertas</code> (<code>tipos</code>, <code>linter</code>, <code>seguridad</code>, <code>cobertura</code> and caps; see <a href="https://github.com/carlos060798/FORGE/blob/main/docs/puertas-de-calidad.md">puertas-de-calidad.md</a>), <code>integraciones</code> (see <a href="https://github.com/carlos060798/FORGE/blob/main/docs/INTEGRACIONES.md">INTEGRACIONES.md</a>) and <code>instalacion</code></td></tr>
        </tbody>
      </table>

      <h2><code>forge.config.json</code></h2>
      <p>A separate file, for the hooks, at the project root. If it is missing or invalid the defaults are used (<code>memoria.umbral_compresion_bytes</code> 40000, <code>memoria.max_archivos_agente</code> 3, <code>routing.*</code>, <code>guardrails.write_safety</code> <code>true</code>, <code>guardrails.verify_local_imports</code> <code>false</code>, <code>ignore_patterns</code>). The concrete effects of <code>memoria.max_archivos_agente</code>, <code>routing.*</code> and <code>ignore_patterns</code> have not been verified; all that is on record is that the reader returns them.</p>

      <h2>Presets</h2>
      <p>The new name for the level of rigour is <code>--modo</code>: <code>lean</code> is <code>personal</code>, <code>startup</code> is <code>mvp</code> and <code>enterprise</code> is <code>producto</code>. <code>fragua init --preset &lt;name&gt;</code> still works and <strong>replaces</strong> <code>.sdd/sdd.config.yaml</code> with <code>presets/&lt;name&gt;.yaml</code> and adds the <code>rutas</code>, <code>protecciones</code>, <code>figma</code>, <code>mapeos</code>, <code>memoria</code>, <code>compresion</code> and <code>control_versiones</code> blocks from the previous file. The previous file's <code>motor</code>, <code>sandbox</code>, <code>presupuesto</code>, <code>llm</code>, <code>sesion</code> and <code>perfil</code> sections <strong>are lost</strong> and go back to the code's defaults.</p>
      <table>
        <thead><tr><th>Preset</th><th>Active agents</th><th><code>requerir_aprobacion_plan</code></th><th><code>cobertura_tests_minima</code></th></tr></thead>
        <tbody>
          <tr><td><code>lean</code></td><td>6</td><td><code>false</code></td><td>60</td></tr>
          <tr><td><code>startup</code></td><td>13</td><td><code>true</code></td><td>75</td></tr>
          <tr><td><code>enterprise</code></td><td>14</td><td><code>true</code> (and <code>requerir_aprobacion_tareas: true</code>)</td><td>85</td></tr>
        </tbody>
      </table>

      <h2>Changing the configuration</h2>
      <pre><code class="bash">fragua config show agentes          # one section
fragua config get sesion.modo      # one key
fragua config set sesion.modo rapido
fragua config validate</code></pre>
      <p><code>config set</code> changes a key's value keeping the indentation and the comment of its line. <code>llm.api_key</code> is not written: credentials go in the environment. To set the provider: <code>fragua config set llm.provider ollama</code>. To use your subscription: <code>fragua config set llm.provider suscripcion-claude</code> (or <code>suscripcion-codex</code>), you in your terminal and with a code. <code>config validate</code> exits with 1 if it finds errors.</p>

      <div class="callout warn">
        <p><strong>Not verified.</strong> Whether the pipeline applies <code>agentes.&lt;name&gt;.activo</code> in some non-deterministic way; the effects of <code>forge.config.json</code> listed above; and that Claude Code applies the keys marked «prompt» every time the command runs, because it depends on the model.</p>
      </div>
    `
    }
  },
  "planes-uso": {
    seccion: "operate",
    es: {
      titulo: "Planes de Uso",
      html: `
      <h1>Planes de Uso</h1>
      <p class="lead">Qué instalar y qué elegir al empezar: perfil, preset, dónde corren las pruebas, proveedor de modelos y herramienta de código. Una tabla por decisión, tomada de <a href="https://github.com/carlos060798/FORGE/blob/main/docs/getting-started.md">getting-started.md</a>, <a href="https://github.com/carlos060798/FORGE/blob/main/docs/configuration.md">configuration.md</a> y <a href="https://github.com/carlos060798/FORGE/blob/main/docs/QUE-ES-FRAGUA.md">QUE-ES-FRAGUA.md</a>.</p>

      <div class="callout warn">
        <p><strong>Fragua es experimental.</strong> La 5.0.0-beta.4 (2026-12-31) es una beta pública experimental: no la uses en producción ni sobre código que no puedas perder. Si la pruebas, <a href="https://github.com/carlos060798/FORGE/issues/new?template=review_beta.md">cuenta qué te pasó</a>.</p>
      </div>

      <h2>Requisitos</h2>
      <table>
        <thead><tr><th>Requisito</th><th>Para qué</th><th>Comprobación</th></tr></thead>
        <tbody>
          <tr><td>Node.js ≥ 20</td><td>Todo</td><td><code>node --version</code></td></tr>
          <tr><td>Claude Code o Codex CLI (objetivo de la beta; las demás son experimentales)</td><td>Los comandos <code>/sdd.*</code>. Con otra herramienta se instalan como skills (en Gemini CLI, también comandos); ninguna está probada de extremo a extremo con un modelo</td><td><code>claude --version</code></td></tr>
          <tr><td>Docker en marcha</td><td>El ciclo verificado cuando la especificación dice <code>pruebas_en: docker</code> o no declara el campo, y también <code>fragua verificar</code> y <code>fragua comprobar</code>; sin él salen con código 4. Con <code>pruebas_en: equipo</code> las pruebas corren en tu equipo, sin aislamiento</td><td><code>docker version</code></td></tr>
          <tr><td>Un proveedor de modelos: clave en el entorno (por ejemplo <code>ANTHROPIC_API_KEY</code>), modelo local o, de forma experimental, tu suscripción</td><td>Las llamadas al modelo del ciclo; comprobar no lo necesita. Con clave es un gasto <strong>aparte de tu suscripción</strong> a la herramienta de código</td><td><code>fragua doctor</code></td></tr>
          <tr><td>Proyecto en JavaScript/TypeScript, Python o Go</td><td>Lenguajes que el ciclo sabe probar</td><td>—</td></tr>
        </tbody>
      </table>

      <h2>Instalar Fragua</h2>
      <p>La publicación en npm es un paso aparte que puede no haberse dado cuando leas esto. Solo si <code>npm view fragua version</code> responde con un número y <code>npm view fragua repository.url</code> nombra <code>carlos060798/FORGE</code>, instala con <code>npm install -g fragua@beta</code>. Si responde <code>E404</code>, no está publicado. Desde el repositorio se instala la versión de la rama que descargues. Si <code>fragua --version</code> responde <code>5.0.0-beta.1</code>, no la uses: tiene un <a href="https://github.com/carlos060798/FORGE/blob/main/SECURITY.md">problema de seguridad</a>; instala la de npm.</p>
      <pre><code class="bash">git clone https://github.com/carlos060798/FORGE
cd FORGE
npm install
npm install -g .
fragua --version   # 5.0.0-beta.4</code></pre>
      <p>En Windows, con la configuración que trae, PowerShell puede negarse a ejecutar <code>npm</code> y <code>fragua</code>: escribe <code>npm.cmd</code> y <code>fragua.cmd</code>, o usa el Símbolo del sistema. Sin instalar globalmente: <code>node /ruta/a/FORGE/cli/index.js &lt;orden&gt;</code>.</p>

      <h2>¿Construir o solo comprobar?</h2>
      <p>Si ya tienes un cambio, escrito por ti o por tu asistente, empieza por <code>fragua comprobar</code>: no necesita <code>fragua init</code>, ni especificación, ni modelo. Lo que sigue es para construir con Fragua.</p>

      <h2>¿Qué ruta de instalación?</h2>
      <table>
        <thead><tr><th>Ruta</th><th>Qué instala</th><th>Cuándo</th></tr></thead>
        <tbody>
          <tr><td><code>guiado</code> (por defecto)</td><td>El perfil esencial: los comandos <code>forge</code>, <code>sdd.especificar</code>, <code>sdd.planificar</code>, <code>sdd.tareas</code>, <code>sdd.implementar</code> y <code>sdd.estado</code>, los agentes activos del preset lean, las skills que esos comandos usan y una configuración corta. Además, el diseño: <code>sdd.diseñar</code>, sus agentes y sus skills</td><td>Para empezar</td></tr>
          <tr><td><code>tecnico</code> (<code>--ruta tecnico</code>)</td><td>Los 38 comandos, los 18 agentes y las 42 skills</td><td>Si quieres todas las etapas</td></tr>
        </tbody>
      </table>
      <p><code>fragua update</code> vuelve a copiar el núcleo sin tocar <code>.sdd/</code> ni tus ajustes. Para cambiar de ruta después: <code>fragua update --ruta tecnico</code>. <code>--perfil</code> es el nombre antiguo.</p>

      <h2>¿Qué preset?</h2>
      <p>El nombre nuevo del nivel de exigencia es <code>--modo</code> (<code>personal</code>, <code>mvp</code>, <code>producto</code> o <code>plataforma</code>); <code>--preset</code> sigue funcionando.</p>
      <table>
        <thead><tr><th>Preset</th><th>Qué es</th></tr></thead>
        <tbody>
          <tr><td><code>lean</code> (por defecto)</td><td>Seis agentes activos: <code>arquitecto</code>, <code>disenador-api</code>, <code>asesor-datos</code>, <code>desarrollador-backend</code>, <code>desarrollador-frontend</code> y <code>tester</code>. Con lean no hay revisor ni crítico activos; la revisión la hace la persona</td></tr>
          <tr><td><code>startup</code>, <code>enterprise</code> (<code>--preset</code>)</td><td><strong>Nacen con requisitos sin cumplir:</strong> exigen declarar una puerta de seguridad (<code>puertas.seguridad</code>) y probar en contenedor. Hasta declarar la puerta, <code>fragua run</code> y <code>fragua verificar</code> no dan nada por bueno, y <code>enterprise</code> usa además un modo aún no soportado del todo. Para empezar, quédate con el preset por defecto</td></tr>
        </tbody>
      </table>
      <p>También hay plantillas de partida: <code>--template api-rest|cli-tool|saas-mvp</code> (IR, especificación y configuración). Ver <a href="#ejemplos">Ejemplos</a>.</p>

      <h2>¿Dónde corren las pruebas?</h2>
      <table>
        <thead><tr><th>Elección</th><th>Cuándo tiene sentido</th></tr></thead>
        <tbody>
          <tr><td><code>pruebas_en: equipo</code></td><td>No tienes Docker o quieres empezar rápido. Las pruebas corren en tu equipo, <strong>sin aislamiento</strong>, con tus permisos. Tu aprobación cubre también las tareas, la configuración y las órdenes de prueba: si cambian, apruebas otra vez</td></tr>
          <tr><td><code>pruebas_en: docker</code></td><td>Quieres que el código que escribe el modelo corra en un contenedor sin red. Docker real solo está probado en Windows (Docker Desktop)</td></tr>
        </tbody>
      </table>

      <h2>¿Qué proveedor de modelos?</h2>
      <p>Fragua no elige uno por ti. Si nadie lo fija (<code>FRAGUA_LLM_PROVIDER</code> o <code>llm.provider</code>), lo deduce de las credenciales del entorno en este orden: <code>ANTHROPIC_API_KEY</code>, <code>OPENAI_API_KEY</code>, <code>OLLAMA_BASE_URL</code>, <code>GEMINI_API_KEY</code>. Sin ninguna, el motor se detiene (código 12). Con llamadas reales solo constan ejecuciones sueltas con Anthropic y dos con Gemini por la vía compatible con OpenAI; OpenAI y Ollama solo se probaron contra servidores falsos.</p>
      <p><strong>Tu suscripción (experimental).</strong> El ciclo puede usar la sesión que ya tienes en Claude Code o Codex. Lo activas tú, en tu terminal y con código: <code>fragua config set llm.provider suscripcion-claude</code> (o <code>suscripcion-codex</code>). Revisa antes las condiciones de tu proveedor.</p>

      <h2>Coste y tope</h2>
      <p>El tope de Fragua (2 USD por sesión) es una estimación propia, no contrastada con ninguna factura, y antes de cada llamada comprueba que cabe entera (<a href="https://github.com/carlos060798/FORGE/blob/main/docs/PROBLEMAS-CONOCIDOS.md">G-11 en PROBLEMAS-CONOCIDOS.md</a>): pon además un límite en la cuenta de tu proveedor. Con tu suscripción no se mide en dinero: el tope es de 60 llamadas y 600.000 tokens por proyecto y día. Antes de firmar y de construir ves una estimación de las llamadas. No hay tasa de éxito, tiempo ni gasto de un modelo real contrastado con una factura, así que esta página no da costes por proyecto.</p>

      <h2>Primer uso</h2>
      <pre><code class="bash">cd /ruta/a/mi-proyecto
fragua init
fragua doctor</code></pre>
      <p><code>fragua doctor</code> revisa Node, la instalación del proyecto, la configuración, los hooks, la clave, Docker y, si hay clave, hace una llamada mínima al modelo. Informa de problemas en pantalla pero <strong>sale con código 0</strong> aunque los haya; para un script, <code>--estricto</code> sale con 1. Con <code>--sin-ping</code> no llama al modelo. Después abre tu herramienta de código en el proyecto y sigue <a href="https://github.com/carlos060798/FORGE/blob/main/docs/PRIMEROS-15-MINUTOS.md">PRIMEROS-15-MINUTOS.md</a>. La aprobación de la especificación es obligatoria y se hace en una terminal real: <code>fragua aprobar spec</code> te pide teclear un código que ves en pantalla; sin ella no se puede planificar.</p>
      <p>Para ver el estado y retomar: <code>fragua status</code>, <code>fragua logs --last 20</code>, <code>fragua ui</code> (panel local de solo lectura) y <code>fragua resume</code> (retoma lo interrumpido o lo que espera tu decisión). Ver <a href="#flujos-operativos">Flujos operativos</a>.</p>
    `
    },
    en: {
      titulo: "Usage Plans",
      html: `
      <h1>Usage Plans</h1>
      <p class="lead">What to install and what to choose when starting: profile, preset, where the tests run, model provider and coding tool. One table per decision, taken from <a href="https://github.com/carlos060798/FORGE/blob/main/docs/getting-started.md">getting-started.md</a>, <a href="https://github.com/carlos060798/FORGE/blob/main/docs/configuration.md">configuration.md</a> and <a href="https://github.com/carlos060798/FORGE/blob/main/docs/QUE-ES-FRAGUA.md">QUE-ES-FRAGUA.md</a> (Spanish).</p>

      <div class="callout warn">
        <p><strong>Fragua is experimental.</strong> 5.0.0-beta.4 (2026-12-31) is a public experimental beta: do not use it in production or on code you cannot afford to lose. If you try it, <a href="https://github.com/carlos060798/FORGE/issues/new?template=review_beta.md">tell us what happened</a>.</p>
      </div>

      <h2>Requirements</h2>
      <table>
        <thead><tr><th>Requirement</th><th>What for</th><th>Check</th></tr></thead>
        <tbody>
          <tr><td>Node.js ≥ 20</td><td>Everything</td><td><code>node --version</code></td></tr>
          <tr><td>Claude Code or Codex CLI (beta targets; the others are experimental)</td><td>The <code>/sdd.*</code> commands. With another tool they are installed as skills (in Gemini CLI, commands too); none is tested end to end with a model</td><td><code>claude --version</code></td></tr>
          <tr><td>Docker running</td><td>The verified cycle when the specification says <code>pruebas_en: docker</code> or does not declare the field, and also <code>fragua verificar</code> and <code>fragua comprobar</code>; without it they exit with code 4. With <code>pruebas_en: equipo</code> the tests run on your computer, with no isolation</td><td><code>docker version</code></td></tr>
          <tr><td>A model provider: a key in the environment (for example <code>ANTHROPIC_API_KEY</code>), a local model or, experimentally, your subscription</td><td>The cycle's model calls; checking does not need it. With a key it is spending <strong>separate from your subscription</strong> to the coding tool</td><td><code>fragua doctor</code></td></tr>
          <tr><td>A JavaScript/TypeScript, Python or Go project</td><td>The languages the cycle knows how to test</td><td>—</td></tr>
        </tbody>
      </table>

      <h2>Installing Fragua</h2>
      <p>Publishing to npm is a separate step that may not have happened when you read this. Only if <code>npm view fragua version</code> answers with a number and <code>npm view fragua repository.url</code> names <code>carlos060798/FORGE</code>, install with <code>npm install -g fragua@beta</code>. If it answers <code>E404</code>, it is not published. From the repository you install the version of the branch you download. If <code>fragua --version</code> answers <code>5.0.0-beta.1</code>, do not use it: it has a <a href="https://github.com/carlos060798/FORGE/blob/main/SECURITY.md">security problem</a>; install the one on npm.</p>
      <pre><code class="bash">git clone https://github.com/carlos060798/FORGE
cd FORGE
npm install
npm install -g .
fragua --version   # 5.0.0-beta.4</code></pre>
      <p>On Windows, with the stock settings, PowerShell may refuse to run <code>npm</code> and <code>fragua</code>: type <code>npm.cmd</code> and <code>fragua.cmd</code>, or use the Command Prompt. Without installing globally: <code>node /path/to/FORGE/cli/index.js &lt;command&gt;</code>.</p>

      <h2>Build, or only check?</h2>
      <p>If you already have a change, written by you or by your assistant, start with <code>fragua comprobar</code>: it needs no <code>fragua init</code>, no specification and no model. What follows is for building with Fragua.</p>

      <h2>Which installation route?</h2>
      <table>
        <thead><tr><th>Route</th><th>What it installs</th><th>When</th></tr></thead>
        <tbody>
          <tr><td><code>guiado</code> (default)</td><td>The essential profile: the commands <code>forge</code>, <code>sdd.especificar</code>, <code>sdd.planificar</code>, <code>sdd.tareas</code>, <code>sdd.implementar</code> and <code>sdd.estado</code>, the active agents of the lean preset, the skills those commands use and a short configuration. Plus design: <code>sdd.diseñar</code>, its agents and its skills</td><td>To get started</td></tr>
          <tr><td><code>tecnico</code> (<code>--ruta tecnico</code>)</td><td>All 38 commands, the 18 agents and the 42 skills</td><td>If you want every stage</td></tr>
        </tbody>
      </table>
      <p><code>fragua update</code> copies the core again without touching <code>.sdd/</code> or your settings. To change route later: <code>fragua update --ruta tecnico</code>. <code>--perfil</code> is the old name.</p>

      <h2>Which preset?</h2>
      <p>The new name for the level of rigour is <code>--modo</code> (<code>personal</code>, <code>mvp</code>, <code>producto</code> or <code>plataforma</code>); <code>--preset</code> still works.</p>
      <table>
        <thead><tr><th>Preset</th><th>What it is</th></tr></thead>
        <tbody>
          <tr><td><code>lean</code> (default)</td><td>Six active agents: <code>arquitecto</code>, <code>disenador-api</code>, <code>asesor-datos</code>, <code>desarrollador-backend</code>, <code>desarrollador-frontend</code> and <code>tester</code>. With lean there is no active reviewer or critic; the review is done by the person</td></tr>
          <tr><td><code>startup</code>, <code>enterprise</code> (<code>--preset</code>)</td><td><strong>They are born with unmet requirements:</strong> they require declaring a security gate (<code>puertas.seguridad</code>) and testing in a container. Until the gate is declared, <code>fragua run</code> and <code>fragua verificar</code> accept nothing as good, and <code>enterprise</code> also uses a mode that is not fully supported yet. To start, stay with the default preset</td></tr>
        </tbody>
      </table>
      <p>There are also starter templates: <code>--template api-rest|cli-tool|saas-mvp</code> (IR, specification and configuration). See <a href="#ejemplos">Examples</a>.</p>

      <h2>Where do the tests run?</h2>
      <table>
        <thead><tr><th>Choice</th><th>When it makes sense</th></tr></thead>
        <tbody>
          <tr><td><code>pruebas_en: equipo</code></td><td>You have no Docker or want to start quickly. The tests run on your computer, <strong>with no isolation</strong>, with your permissions. Your approval also covers the tasks, the configuration and the test commands: if they change, you approve again</td></tr>
          <tr><td><code>pruebas_en: docker</code></td><td>You want the code the model writes to run in a container with no network. Real Docker is only tested on Windows (Docker Desktop)</td></tr>
        </tbody>
      </table>

      <h2>Which model provider?</h2>
      <p>Fragua does not pick one for you. If nobody sets it (<code>FRAGUA_LLM_PROVIDER</code> or <code>llm.provider</code>), it deduces it from the environment credentials in this order: <code>ANTHROPIC_API_KEY</code>, <code>OPENAI_API_KEY</code>, <code>OLLAMA_BASE_URL</code>, <code>GEMINI_API_KEY</code>. With none, the engine stops (code 12). The only real calls on record are one-off runs with Anthropic and two with Gemini through the OpenAI-compatible route; OpenAI and Ollama were only tried against fake servers.</p>
      <p><strong>Your subscription (experimental).</strong> The cycle can use the session you already have in Claude Code or Codex. You activate it, in your terminal and with a code: <code>fragua config set llm.provider suscripcion-claude</code> (or <code>suscripcion-codex</code>). Check your provider's terms first.</p>

      <h2>Cost and cap</h2>
      <p>Fragua's cap (2 USD per session) is its own estimate, not checked against any invoice, and before each call it checks that the whole call fits (<a href="https://github.com/carlos060798/FORGE/blob/main/docs/PROBLEMAS-CONOCIDOS.md">G-11 in PROBLEMAS-CONOCIDOS.md</a>, Spanish): also set a limit in your provider's account. With your subscription it is not measured in money: the cap is 60 calls and 600,000 tokens per project and day. Before signing and building you see an estimate of the calls. There is no success rate, time or spending of a real model checked against an invoice, so this page gives no per-project costs.</p>

      <h2>First use</h2>
      <pre><code class="bash">cd /path/to/my-project
fragua init
fragua doctor</code></pre>
      <p><code>fragua doctor</code> checks Node, the project installation, the configuration, the hooks, the key, Docker and, if there is a key, makes a minimal call to the model. It reports problems on screen but <strong>exits with code 0</strong> even if there are some; for a script, <code>--estricto</code> exits with 1. With <code>--sin-ping</code> it does not call the model. Then open your coding tool in the project and follow <a href="https://github.com/carlos060798/FORGE/blob/main/docs/PRIMEROS-15-MINUTOS.md">PRIMEROS-15-MINUTOS.md</a> (Spanish). Approving the specification is mandatory and is done in a real terminal: <code>fragua aprobar spec</code> asks you to type a code you see on screen; without it you cannot plan.</p>
      <p>To see the state and resume: <code>fragua status</code>, <code>fragua logs --last 20</code>, <code>fragua ui</code> (local read-only panel) and <code>fragua resume</code> (resumes what was interrupted or what awaits your decision). See <a href="#flujos-operativos">Operational Flows</a>.</p>
    `
    }
  },
  "flujos-operativos": {
    seccion: "operate",
    es: {
      titulo: "Flujos Operativos",
      html: `
      <h1>Flujos Operativos</h1>
      <p class="lead">Qué etapas tiene el trabajo con Fragua, qué comando ejecuta cada una y qué comprueba el código en cada transición. Resume <a href="https://github.com/carlos060798/FORGE/blob/main/docs/workflows.md">workflows.md</a>.</p>

      <p>Hay dos niveles que conviene no mezclar:</p>
      <ol>
        <li><strong>Los comandos <code>/sdd.*</code></strong> (<code>commands/*.md</code>): textos que sigue el modelo dentro de la herramienta de código. Guían el trabajo, pero lo que hacen depende de que el modelo siga el texto.</li>
        <li><strong>La máquina de estados y el ciclo verificado</strong> (<code>core/state-machine.js</code>, <code>core/ciclo/</code>): código determinista. Las comprobaciones que no dependen del modelo están aquí.</li>
      </ol>

      <h2>Máquina de estados del pipeline</h2>
      <p>Nueve pasos. Solo existen las transiciones de la tabla; cualquier otra se rechaza con la lista de las válidas.</p>
      <table>
        <thead><tr><th>Desde</th><th>Hacia</th><th>Condición que comprueba el código</th></tr></thead>
        <tbody>
          <tr><td><code>idea</code></td><td><code>discovery</code></td><td>ninguna</td></tr>
          <tr><td><code>discovery</code></td><td><code>ir</code></td><td><code>ir_generado</code> verdadero</td></tr>
          <tr><td><code>ir</code></td><td><code>design</code></td><td><code>ir_path</code> registrado</td></tr>
          <tr><td><code>design</code></td><td><code>spec</code></td><td><code>product_design_aprobado</code> verdadero</td></tr>
          <tr><td><code>spec</code></td><td><code>plan</code></td><td>hay spec activa o borrador y <code>spec_aprobado</code> verdadero (se aprueba con <code>fragua aprobar spec</code>, que exige un terminal real)</td></tr>
          <tr><td><code>plan</code></td><td><code>tasks</code></td><td><code>plan.md</code> escrito en la carpeta de la especificación activa</td></tr>
          <tr><td><code>tasks</code></td><td><code>code</code></td><td>una prueba en rojo registrada</td></tr>
          <tr><td><code>code</code></td><td><code>done</code></td><td>ninguna tarea abierta y una verificación en verde de lo que hay ahora</td></tr>
        </tbody>
      </table>
      <pre><code class="text">idea → discovery → ir → design → spec → plan → tasks → code → done</code></pre>
      <ul>
        <li>En la ruta guiada, <code>fragua</code> y <code>fragua status</code> enseñan cinco pasos (Idea, Acordar, Preparar, Construir y Cerrar) y un solo siguiente paso; las nueve etapas salen con <code>--detalle</code>.</li>
        <li>Se consulta y se mueve a mano, sin modelo, con <code>fragua status</code>, <code>fragua step &lt;paso&gt;</code>, <code>fragua validate</code> y <code>fragua state</code> (ver <a href="#api-comandos">Referencia de comandos</a>).</li>
        <li>A <code>code</code> solo se pasa con una prueba en rojo registrada y a <code>done</code> con las tareas cerradas y una verificación en verde de lo que hay; la dejan <code>fragua verificar --registrar</code> y <code>fragua run</code>.</li>
        <li>Para empezar otra especificación no hace falta reiniciar: con la nueva activa y aprobada (<code>fragua aprobar spec</code>), <code>fragua step plan</code> vuelve a planificar y deja de contar lo de la anterior (plan, evidencia, tareas cerradas). Hasta entonces nada avanza.</li>
        <li><code>fragua step &lt;paso&gt; --force --motivo "escribe aquí el motivo"</code> salta las condiciones y la evidencia; exige un motivo de al menos 10 caracteres, deja un evento firmado <code>pipeline_step_forzado</code> y <code>fragua status</code> lo muestra. No exige un terminal ni una persona.</li>
        <li>Los comandos <code>/sdd.*</code> registran su avance en <code>fase_actual</code> con su propio vocabulario; la máquina lo traduce cuando falta <code>pipeline_step</code>. Verificación y despliegue <strong>no</strong> son pasos de la máquina: <code>code</code> pasa directamente a <code>done</code>.</li>
      </ul>

      <h2>Los comandos, por etapa</h2>
      <p>Descripciones tomadas de la cabecera de cada archivo de <code>commands/</code> (38 comandos). «Perfil esencial» marca los seis comandos que <code>fragua init</code> instala siempre; sin opciones, la ruta guiada añade <code>/sdd.diseñar</code>.</p>
      <table>
        <thead><tr><th>Etapa</th><th>Comando</th><th>Qué hace</th></tr></thead>
        <tbody>
          <tr><td rowspan="4">Entrada</td><td><code>/forge</code> (perfil esencial)</td><td>Punto de entrada principal: tomas una idea en lenguaje natural y Fragua la especifica, construye, prueba y verifica</td></tr>
          <tr><td><code>/sdd</code></td><td>Hub: lee el estado del proyecto y guía al siguiente paso</td></tr>
          <tr><td><code>/sdd.construir</code></td><td>Pipeline completo en un solo comando</td></tr>
          <tr><td><code>/sdd.ayuda</code></td><td>Guía de comandos, flujos y agentes</td></tr>
          <tr><td rowspan="4">Descubrimiento y diseño</td><td><code>/sdd.descubrir</code></td><td>Preguntas concretas y un documento de contexto base cuando la descripción es vaga</td></tr>
          <tr><td><code>/sdd.interpretar</code></td><td>Convierte una idea en texto libre en un IR (JSON validado)</td></tr>
          <tr><td><code>/sdd.diseñar</code> (ruta guiada)</td><td>Fase de diseño; requiere <code>.sdd/ir.json</code></td></tr>
          <tr><td><code>/sdd.constitucion</code></td><td>Crea o actualiza la constitución del proyecto</td></tr>
          <tr><td rowspan="4">Especificación</td><td><code>/sdd.especificar</code> (perfil esencial)</td><td>Convierte una intención en una especificación con criterios de aceptación Dado/Cuando/Entonces, sin detalles de implementación</td></tr>
          <tr><td><code>/sdd.aclarar</code></td><td>Resuelve marcadores <code>[NECESITA_ACLARACION]</code> y ambigüedades de la spec activa</td></tr>
          <tr><td><code>/sdd.checklist</code></td><td>Aplica un checklist de calidad a la spec activa</td></tr>
          <tr><td><code>/sdd.importar</code></td><td>Importa una especificación externa al formato del proyecto</td></tr>
          <tr><td rowspan="4">Planificación</td><td><code>/sdd.planificar</code> (perfil esencial)</td><td>Plan técnico desde la spec: arquitectura, contratos de API, modelo de datos, archivos afectados, riesgos</td></tr>
          <tr><td><code>/sdd.analizar</code></td><td>Comprueba consistencia y cobertura cruzada entre constitución, spec, plan y tareas antes de implementar</td></tr>
          <tr><td><code>/sdd.tareas</code> (perfil esencial)</td><td>Desglosa el plan en tareas atómicas, ordenadas por dependencias, con criterios de verificación y agente responsable</td></tr>
          <tr><td><code>/sdd.adr</code></td><td>Indexa, lista y gestiona las decisiones arquitectónicas</td></tr>
          <tr><td>Implementación</td><td><code>/sdd.implementar</code> (perfil esencial)</td><td>Ejecuta las tareas con los agentes: todas en secuencia, una concreta (por ejemplo <code>T003</code>) o <code>continuar</code>. Para código verificado en contenedor, el camino es la CLI (<code>fragua run</code>)</td></tr>
          <tr><td rowspan="5">Verificación y despliegue</td><td><code>/sdd.verificar</code></td><td>Comprueba que el código cumple los criterios de aceptación de la spec, con el agente <code>revisor</code></td></tr>
          <tr><td><code>/sdd.qa</code></td><td>Prueba el producto en un navegador real generando casos E2E; usa un MCP de navegador</td></tr>
          <tr><td><code>/sdd.compliance</code></td><td>Instrucciones al modelo para un diagnóstico orientativo; no certifica nada ni es asesoría legal</td></tr>
          <tr><td><code>/sdd.desplegar</code></td><td>Instrucciones al modelo para publicar: no seguir si fallan las pruebas, pedir confirmación explícita y comprobar después. Ningún código lo impone</td></tr>
          <tr><td><code>/sdd.canary</code></td><td>Instrucciones al modelo para consultar unas pocas veces la salud de un servicio recién publicado; no queda nada vigilando</td></tr>
          <tr><td rowspan="3">Estado, sesión y mantenimiento</td><td><code>/sdd.estado</code> (perfil esencial)</td><td>Estado actual: fase, spec activa, progreso de tareas, siguiente paso recomendado</td></tr>
          <tr><td><code>/sdd.modo</code>, <code>/sdd.configurar</code></td><td>Muestra o cambia <code>sesion.modo</code>; ajusta <code>sdd.config.yaml</code></td></tr>
          <tr><td><code>/sdd.mapear</code>, <code>/sdd.comprimir</code> (alias <code>/sdd.optimizar</code>, <code>/compact</code>), <code>/sdd.glosario</code>, <code>/sdd.snapshot</code>, <code>/sdd.release</code>, <code>/sdd.retro</code>, <code>/sdd.defect-report</code>, <code>/sdd.exportar</code></td><td>Índice del proyecto, compresión de archivos, glosario, <code>SNAPSHOT.md</code>, propuesta de versión y <code>CHANGELOG.md</code> (revísalo tú), retrospectiva, reporte de calidad y bundle portable</td></tr>
          <tr><td>Creación</td><td><code>/sdd.crear-agente</code>, <code>/sdd.crear-app</code>, <code>/sdd.crear-mcp</code></td><td>Asistente para crear un agente; una app web o CLI mínima desde una descripción; un servidor MCP empaquetado como <code>.mcpb</code></td></tr>
        </tbody>
      </table>

      <h2>El ciclo verificado</h2>
      <p><code>fragua run</code> (motor <code>ciclo</code>, el predeterminado desde 5.0.0) ejecuta las tareas de código fuera del flujo de comandos y con comprobaciones deterministas. Detalle en <a href="#ciclo-verificado">Ciclo verificado</a>.</p>
      <ul>
        <li>Solo se ejecuta en la etapa <code>code</code> (o avanza solo desde <code>tasks</code>); con <code>--force</code> se salta esa comprobación.</li>
        <li>Cada tarea de código se corrige hasta que sus pruebas pasan. Dónde corren lo dice la especificación aprobada: <code>pruebas_en: equipo</code> (sin aislamiento) o <code>pruebas_en: docker</code> (sin red); sin el campo, Docker, y sin Docker sale con código 4.</li>
        <li>Los agentes que intervienen son <code>arquitecto</code> (planifica), <code>tester</code> (escribe las pruebas) y el agente que nombra cada tarea (implementa).</li>
        <li>Hay un tope de gasto por sesión (2,00 USD por defecto). Cuando una tarea no puede terminar sola, queda esperando tu decisión y el comando sale con código 3; se decide con <code>fragua resume --decision continuar|aceptar|abortar</code>. <code>aceptar</code>, <code>--nota</code> y <code>--presupuesto-extra</code> solo los ejecuta una persona, en su terminal y con código.</li>
        <li>Si algo se cortó a medias, <code>fragua resume</code> lo retoma. Con <code>--copia</code>, el trabajo queda en una rama propia y se trae o se descarta con <code>fragua copia</code>.</li>
        <li>Opcionalmente se miden las pruebas por mutación y se ejecutan las puertas de calidad declaradas en <code>sdd.config.yaml</code>.</li>
      </ul>
      <h2>El camino corto: un fallo pequeño</h2>
      <p>Para arreglar un fallo no hacen falta plan ni tareas:</p>
      <pre><code class="bash">fragua defecto nuevo "&lt;qué pasa&gt;" --esperado "&lt;qué debería pasar&gt;"
# escribe una prueba que falle por ese fallo y corrígelo
fragua defecto cerrar</code></pre>
      <ul>
        <li>Solo se cierra si una prueba falla antes del arreglo y pasa después, y con tu firma. Si solo falta la firma, sale con 3.</li>
        <li>Con más de 5 archivos, más de 120 líneas de código, más de 3 requisitos o dependencias cambiadas deja de ser un fallo pequeño: toca la ruta normal.</li>
        <li>Al cerrar se actualiza <code>.sdd/VIGENTE.md</code>, lo que rige hoy según las especificaciones cerradas y firmadas (<code>fragua vigente</code>). No comprueba que el código lo siga cumpliendo.</li>
      </ul>

      <h2>Sin modelo</h2>
      <p><code>fragua verificar</code> da el veredicto de las pruebas en el contenedor y <code>fragua comprobar</code> dice si demuestran un cambio que ya tienes. Qué pasa si algo falla: <a href="https://github.com/carlos060798/FORGE/blob/main/docs/QUE-PASA-SI-FALLA.md">QUE-PASA-SI-FALLA.md</a> y <a href="https://github.com/carlos060798/FORGE/blob/main/docs/PROBLEMAS-CONOCIDOS.md">PROBLEMAS-CONOCIDOS.md</a>.</p>

      <div class="callout warn">
        <p><strong>No verificado.</strong> Que cada comando <code>/sdd.*</code> ejecute sus pasos tal como los describen sus textos: depende del modelo que los sigue; las pruebas automáticas comprueban los textos de los comandos, no una ejecución real con un modelo. Tampoco se ha comprobado línea a línea la correspondencia entre comandos y pasos de la máquina de estados, porque los comandos escriben <code>fase_actual</code>, no <code>pipeline_step</code>.</p>
      </div>
    `
    },
    en: {
      titulo: "Operational Flows",
      html: `
      <h1>Operational Flows</h1>
      <p class="lead">What stages the work with Fragua has, which command runs each one and what the code checks at each transition. It summarizes <a href="https://github.com/carlos060798/FORGE/blob/main/docs/workflows.md">workflows.md</a> (Spanish).</p>

      <p>There are two levels that should not be mixed:</p>
      <ol>
        <li><strong>The <code>/sdd.*</code> commands</strong> (<code>commands/*.md</code>): texts the model follows inside the coding tool. They guide the work, but what they do depends on the model following the text.</li>
        <li><strong>The state machine and the verified cycle</strong> (<code>core/state-machine.js</code>, <code>core/ciclo/</code>): deterministic code. The checks that do not depend on the model are here.</li>
      </ol>

      <h2>The pipeline state machine</h2>
      <p>Nine steps. Only the transitions in the table exist; any other is rejected with the list of valid ones.</p>
      <table>
        <thead><tr><th>From</th><th>To</th><th>Condition the code checks</th></tr></thead>
        <tbody>
          <tr><td><code>idea</code></td><td><code>discovery</code></td><td>none</td></tr>
          <tr><td><code>discovery</code></td><td><code>ir</code></td><td><code>ir_generado</code> true</td></tr>
          <tr><td><code>ir</code></td><td><code>design</code></td><td><code>ir_path</code> recorded</td></tr>
          <tr><td><code>design</code></td><td><code>spec</code></td><td><code>product_design_aprobado</code> true</td></tr>
          <tr><td><code>spec</code></td><td><code>plan</code></td><td>there is an active spec or draft and <code>spec_aprobado</code> is true (approved with <code>fragua aprobar spec</code>, which requires a real terminal)</td></tr>
          <tr><td><code>plan</code></td><td><code>tasks</code></td><td><code>plan.md</code> written in the active specification's folder</td></tr>
          <tr><td><code>tasks</code></td><td><code>code</code></td><td>a recorded failing test</td></tr>
          <tr><td><code>code</code></td><td><code>done</code></td><td>no open task and a passing verification of what exists now</td></tr>
        </tbody>
      </table>
      <pre><code class="text">idea → discovery → ir → design → spec → plan → tasks → code → done</code></pre>
      <ul>
        <li>On the guided route, <code>fragua</code> and <code>fragua status</code> show five steps (Idea, Acordar, Preparar, Construir and Cerrar) and a single next step; the nine stages appear with <code>--detalle</code>.</li>
        <li>It can be queried and moved by hand, with no model, using <code>fragua status</code>, <code>fragua step &lt;step&gt;</code>, <code>fragua validate</code> and <code>fragua state</code> (see <a href="#api-comandos">Command reference</a>).</li>
        <li><code>code</code> is only reached with a recorded failing test and <code>done</code> with the tasks closed and a passing verification of what exists; <code>fragua verificar --registrar</code> and <code>fragua run</code> leave it.</li>
        <li>To start another specification you do not need to reset: with the new one active and approved (<code>fragua aprobar spec</code>), <code>fragua step plan</code> plans again and stops counting the previous one's plan, evidence and closed tasks. Until then nothing advances.</li>
        <li><code>fragua step &lt;step&gt; --force --motivo "write the reason here"</code> skips the conditions and the evidence; it requires a reason of at least 10 characters, leaves a signed <code>pipeline_step_forzado</code> event and <code>fragua status</code> shows it. It does not require a terminal or a person.</li>
        <li>The <code>/sdd.*</code> commands record their progress in <code>fase_actual</code> with their own vocabulary; the machine translates it when <code>pipeline_step</code> is missing. Verification and deployment are <strong>not</strong> steps of the machine: <code>code</code> goes straight to <code>done</code>.</li>
      </ul>

      <h2>The commands, by stage</h2>
      <p>Descriptions taken from the header of each file in <code>commands/</code> (38 commands). «Essential profile» marks the six commands that <code>fragua init</code> always installs; with no options, the guided route adds <code>/sdd.diseñar</code>.</p>
      <table>
        <thead><tr><th>Stage</th><th>Command</th><th>What it does</th></tr></thead>
        <tbody>
          <tr><td rowspan="4">Entry</td><td><code>/forge</code> (essential profile)</td><td>Main entry point: you give a natural-language idea and Fragua specifies, builds, tests and verifies it</td></tr>
          <tr><td><code>/sdd</code></td><td>Hub: reads the project state and guides to the next step</td></tr>
          <tr><td><code>/sdd.construir</code></td><td>The full pipeline in a single command</td></tr>
          <tr><td><code>/sdd.ayuda</code></td><td>Guide to commands, flows and agents</td></tr>
          <tr><td rowspan="4">Discovery and design</td><td><code>/sdd.descubrir</code></td><td>Concrete questions and a base context document when the description is vague</td></tr>
          <tr><td><code>/sdd.interpretar</code></td><td>Turns a free-text idea into an IR (validated JSON)</td></tr>
          <tr><td><code>/sdd.diseñar</code> (guided route)</td><td>Design phase; requires <code>.sdd/ir.json</code></td></tr>
          <tr><td><code>/sdd.constitucion</code></td><td>Creates or updates the project constitution</td></tr>
          <tr><td rowspan="4">Specification</td><td><code>/sdd.especificar</code> (essential profile)</td><td>Turns an intent into a specification with Given/When/Then acceptance criteria, without implementation details</td></tr>
          <tr><td><code>/sdd.aclarar</code></td><td>Resolves <code>[NECESITA_ACLARACION]</code> markers and ambiguities in the active spec</td></tr>
          <tr><td><code>/sdd.checklist</code></td><td>Applies a quality checklist to the active spec</td></tr>
          <tr><td><code>/sdd.importar</code></td><td>Imports an external specification into the project's format</td></tr>
          <tr><td rowspan="4">Planning</td><td><code>/sdd.planificar</code> (essential profile)</td><td>Technical plan from the spec: architecture, API contracts, data model, affected files, risks</td></tr>
          <tr><td><code>/sdd.analizar</code></td><td>Checks consistency and cross-coverage between constitution, spec, plan and tasks before implementing</td></tr>
          <tr><td><code>/sdd.tareas</code> (essential profile)</td><td>Breaks the plan into atomic tasks, ordered by dependencies, with verification criteria and a responsible agent</td></tr>
          <tr><td><code>/sdd.adr</code></td><td>Indexes, lists and manages architectural decisions</td></tr>
          <tr><td>Implementation</td><td><code>/sdd.implementar</code> (essential profile)</td><td>Runs the tasks with the agents: all in sequence, a specific one (for example <code>T003</code>) or <code>continuar</code>. For code verified in a container, the path is the CLI (<code>fragua run</code>)</td></tr>
          <tr><td rowspan="5">Verification and deployment</td><td><code>/sdd.verificar</code></td><td>Checks that the code meets the spec's acceptance criteria, with the <code>revisor</code> agent</td></tr>
          <tr><td><code>/sdd.qa</code></td><td>Tests the product in a real browser by generating E2E cases; uses a browser MCP</td></tr>
          <tr><td><code>/sdd.compliance</code></td><td>Instructions to the model for an orientative diagnosis; it certifies nothing and is not legal advice</td></tr>
          <tr><td><code>/sdd.desplegar</code></td><td>Instructions to the model for publishing: do not continue if the tests fail, ask for explicit confirmation and check afterwards. No code enforces it</td></tr>
          <tr><td><code>/sdd.canary</code></td><td>Instructions to the model to query a freshly published service's health a few times; nothing is left watching</td></tr>
          <tr><td rowspan="3">State, session and maintenance</td><td><code>/sdd.estado</code> (essential profile)</td><td>Current state: phase, active spec, task progress, recommended next step</td></tr>
          <tr><td><code>/sdd.modo</code>, <code>/sdd.configurar</code></td><td>Shows or changes <code>sesion.modo</code>; adjusts <code>sdd.config.yaml</code></td></tr>
          <tr><td><code>/sdd.mapear</code>, <code>/sdd.comprimir</code> (aliases <code>/sdd.optimizar</code>, <code>/compact</code>), <code>/sdd.glosario</code>, <code>/sdd.snapshot</code>, <code>/sdd.release</code>, <code>/sdd.retro</code>, <code>/sdd.defect-report</code>, <code>/sdd.exportar</code></td><td>Project index, file compression, glossary, <code>SNAPSHOT.md</code>, version proposal and <code>CHANGELOG.md</code> (review it yourself), retrospective, quality report and portable bundle</td></tr>
          <tr><td>Creation</td><td><code>/sdd.crear-agente</code>, <code>/sdd.crear-app</code>, <code>/sdd.crear-mcp</code></td><td>Assistant to create an agent; a minimal web or CLI app from a description; an MCP server packaged as <code>.mcpb</code></td></tr>
        </tbody>
      </table>

      <h2>The verified cycle</h2>
      <p><code>fragua run</code> (the <code>ciclo</code> engine, the default since 5.0.0) runs code tasks outside the command flow and with deterministic checks. Detail in <a href="#ciclo-verificado">Verified cycle</a>.</p>
      <ul>
        <li>It only runs at the <code>code</code> stage (or advances on its own from <code>tasks</code>); <code>--force</code> skips that check.</li>
        <li>Each code task is fixed until its tests pass. Where they run is stated by the approved specification: <code>pruebas_en: equipo</code> (no isolation) or <code>pruebas_en: docker</code> (no network); without the field, Docker, and without Docker it exits with code 4.</li>
        <li>The agents involved are <code>arquitecto</code> (plans), <code>tester</code> (writes the tests) and the agent each task names (implements).</li>
        <li>There is a spending cap per session (2.00 USD by default). When a task cannot finish alone, it waits for your decision and the command exits with code 3; you decide with <code>fragua resume --decision continuar|aceptar|abortar</code>. <code>aceptar</code>, <code>--nota</code> and <code>--presupuesto-extra</code> are only run by a person, in their terminal and with a code.</li>
        <li>If something was cut halfway, <code>fragua resume</code> picks it up. With <code>--copia</code>, the work stays on its own branch and you bring it in or discard it with <code>fragua copia</code>.</li>
        <li>Optionally the tests are measured by mutation and the quality gates declared in <code>sdd.config.yaml</code> are run.</li>
      </ul>
      <h2>The short path: a small bug</h2>
      <p>Fixing a bug needs no plan or tasks:</p>
      <pre><code class="bash">fragua defecto nuevo "&lt;what happens&gt;" --esperado "&lt;what should happen&gt;"
# write a test that fails because of that bug, and fix it
fragua defecto cerrar</code></pre>
      <ul>
        <li>It only closes if a test fails before the fix and passes after it, and with your signature. If only the signature is missing, it exits with 3.</li>
        <li>With more than 5 files, more than 120 lines of code, more than 3 requirements or changed dependencies it is no longer a small bug: take the normal route.</li>
        <li>Closing updates <code>.sdd/VIGENTE.md</code>, what is in force today according to the closed and signed specifications (<code>fragua vigente</code>). It does not check that the code still meets it.</li>
      </ul>

      <h2>Without a model</h2>
      <p><code>fragua verificar</code> gives the verdict of the tests in the container and <code>fragua comprobar</code> says whether they prove a change you already have. What happens if something fails: <a href="https://github.com/carlos060798/FORGE/blob/main/docs/QUE-PASA-SI-FALLA.md">QUE-PASA-SI-FALLA.md</a> and <a href="https://github.com/carlos060798/FORGE/blob/main/docs/PROBLEMAS-CONOCIDOS.md">PROBLEMAS-CONOCIDOS.md</a> (Spanish).</p>

      <div class="callout warn">
        <p><strong>Not verified.</strong> That each <code>/sdd.*</code> command runs its steps as its text describes: it depends on the model following them; the automated tests check the commands' texts, not a real run with a model. The fine correspondence between commands and state-machine steps has not been checked line by line either, because the commands write <code>fase_actual</code>, not <code>pipeline_step</code>.</p>
      </div>
    `
    }
  },
  ejemplos: {
    seccion: "operate",
    es: {
      titulo: "Ejemplos de Uso",
      html: `
      <h1>Ejemplos de Uso</h1>
      <p class="lead">Recorridos con órdenes y salidas reales, copiadas de la terminal sin modelo, sin clave y sin Docker. Salen de <a href="https://github.com/carlos060798/FORGE/blob/main/docs/PROBAR-EN-5-MINUTOS.md">PROBAR-EN-5-MINUTOS.md</a>, de <a href="https://github.com/carlos060798/FORGE/blob/main/README.md">README.md</a> y de <a href="https://github.com/carlos060798/FORGE/blob/main/docs/QUE-ES-FRAGUA.md">QUE-ES-FRAGUA.md</a>. «…» marca lo recortado o lo que cambia de una ejecución a otra.</p>

      <div class="callout warn">
        <p><strong>Lo que enseñan y lo que no.</strong> Demuestran cómo se comporta la maquinaria, <strong>no la calidad del código que escribiría un modelo</strong>. Fragua es experimental: la 5.0.0-beta.4 (2026-12-31) es una beta pública experimental, sin ninguna tarea medida con un modelo real. En Windows, si PowerShell se niega a ejecutar <code>npm</code> o <code>fragua</code>, escribe <code>npm.cmd</code> y <code>fragua.cmd</code>, o usa el Símbolo del sistema.</p>
      </div>

      <h2>Ejemplo 1 — Probar sin clave ni gasto (tiempo no medido)</h2>
      <p><strong>Contexto:</strong> quieres formarte una opinión sin clave de ningún modelo, sin gasto y sin Docker. El archivo de origen dice «cinco minutos» en su nombre por intención: nadie ha medido cuánto tarda. Necesitas Windows 10 u 11, Node.js 20 o más nuevo y Git.</p>
      <pre><code class="bash"># 1. Comprobar si el paquete está publicado; si responde E404, no lo está
npm view fragua version
npm view fragua repository.url

# 2. Si está publicado: npm install -g fragua@beta. Si no, desde el repositorio
git clone https://github.com/carlos060798/FORGE
cd FORGE
npm install
npm install -g .
cd ..

# 3. Una carpeta para probar
mkdir prueba-fragua
cd prueba-fragua
fragua init --integracion claude</code></pre>
      <p><code>init</code> copia en esa carpeta los archivos para tu asistente de código (aquí, Claude Code; con otro, cambia <code>claude</code> por <code>codex</code> o <code>gemini</code>).</p>

      <h3>Comprobar una página con un enlace roto</h3>
      <p>Con un <code>index.html</code> cuyo único enlace apunta a <code>tareas.html</code>, que no existe:</p>
      <pre><code class="bash">fragua comprobar-sitio</code></pre>
      <p>Parte de la salida real:</p>
      <pre><code class="text">Sitio «.» — nivel manual-local: el código leyó el sitio; no ejecutó nada ni lo abrió en un navegador.
Aprobación: sin aprobación verificable: este informe no lo firma ni lo aprueba ninguna persona.
…
  Resultado: FALLA · 1 página(s), 1 archivo(s)
  Errores (1):
    - index.html:4 — El enlace «tareas.html» apunta a un archivo que no existe en el sitio (se distinguen mayúsculas y minúsculas, como en la mayoría de los servidores).
…
Estado: CON ERRORES: corrige los errores antes de publicar.</code></pre>
      <p><code>fragua comprobar-sitio</code> lee el sitio: no ejecuta nada del sitio, no usa red, no llama a ningún modelo y no publica ni borra nada.</p>

      <h3>Preguntar al guardián</h3>
      <p>Se le pasa la orden <strong>como texto</strong>; no se ejecuta. En PowerShell:</p>
      <pre><code class="text">'{"tool_name":"Bash","tool_input":{"command":"echo $ANTHROPIC_API_KEY"}}' | fragua.cmd guardian evaluar</code></pre>
      <pre><code class="text">Fragua evitó esta acción (lectura de una variable de entorno sensible (clave, token o contraseña): el agente no necesita ver la clave para usarla).
Cómo hacerlo bien: usa .env.example para saber qué variables hacen falta y pásalas por el entorno, sin leerlas ni mostrarlas.
Comando bloqueado: echo $ANTHROPIC_API_KEY</code></pre>
      <p>Es una red de seguridad que lee texto, no una barrera ni un límite de seguridad: hay formas de pedir lo mismo que no reconoce. Una simulación lo demuestra: una orden codificada pasa (código 0).</p>

      <h2>Ejemplo 2 — Sin la aprobación de una persona no se pasa a planificar</h2>
      <p>En un proyecto que está en la etapa de especificación, con la especificación sin aprobar (en uno recién instalado la orden contesta otra cosa: que de <code>idea</code> no se salta a <code>plan</code>):</p>
      <pre><code class="text">$ fragua step plan
✗ Todavía no se puede pasar a ese paso.
  Por qué: Falta algo de lo anterior. La spec debe aprobarse antes de planificar (se aprueba con fragua aprobar spec).
  Qué hacer: En Claude Code, pide /forge para preparar el plan y las tareas: después lo firmas todo junto, una sola vez.
…</code></pre>
      <p><code>fragua aprobar spec</code> exige un terminal interactivo real y teclear un código de un solo uso. Prueba que alguien ejecutó la orden con la clave local de ese equipo, no que revisó la especificación. <code>--force</code> deja un evento firmado y no exige un terminal ni una persona.</p>

      <h2>Ejemplo 3 — El ciclo completo, sin modelo</h2>
      <p>Con las pruebas en el equipo y el <strong>proveedor de pruebas</strong>, que responde un guion fijo: enseña la maquinaria, no lo que haría un modelo. Con Fragua recién instalado esa orden sola no da esta salida: hace falta un proyecto con <code>package.json</code> y orden de pruebas, ya en la etapa de código; la especificación con <code>pruebas_en: equipo</code> y su <code>tareas.json</code>, aprobados por ti; y el proveedor de pruebas pedido desde tu entorno (<code>FRAGUA_LLM_PROVIDER=stub</code>) con un guion de respuestas (<code>FRAGUA_STUB_GUION</code>). No necesita Docker ni clave.</p>
      <pre><code class="text">$ fragua run --tasks tareas.json
…
⚠  Pruebas en tu equipo, sin aislamiento: el código que escribe el modelo se ejecuta con tus permisos. Lo elegiste en la especificación (pruebas_en: equipo). Para aislarlo, pon pruebas_en: docker y vuelve a aprobarla.
❯ Motor: ciclo en tu equipo, sin aislamiento · sesión … · tope $2.00
…
✓ Pipeline completado: 1 tareas en …
⚠ *** SIN MODELO REAL / NO REAL MODEL: respuestas de relleno del proveedor de pruebas (stub); el resultado NO es evidencia. ***</code></pre>

      <h2>Qué hace y qué no, en once simulaciones</h2>
      <p>Cada fila es una prueba de <code>tests/simulaciones.test.js</code>, que en una copia del repositorio se repite con <code>node --test tests/simulaciones.test.js</code>. Se ejecutan en Windows 11, sin Docker, sin claves y sin ningún modelo.</p>
      <table>
        <thead><tr><th>Id</th><th>Simulación</th><th>Resultado comprobado</th></tr></thead>
        <tbody>
          <tr><td>S01</td><td>Instalar en un proyecto vacío (<code>fragua init --integracion claude</code>)</td><td>Termina con 0; instala siete comandos (los seis esenciales y <code>/sdd.diseñar</code>) y la plantilla de especificación propone probar en el equipo</td></tr>
          <tr><td>S02</td><td>Instalar la variante de otra herramienta (<code>--integracion codex</code>)</td><td>Termina con 0; deja <code>AGENTS.md</code> y las skills. <strong>No</strong> prueba que la herramienta las use bien</td></tr>
          <tr><td>S03</td><td>Construir una tarea sin Docker (<code>fragua run</code> con <code>pruebas_en: equipo</code> aprobada)</td><td>Termina con 0: las pruebas fallan, se escribe el código y pasan; avisa de que no hay aislamiento</td></tr>
          <tr><td>S04</td><td>Pedir que se imprima una clave del entorno</td><td>El guardián la bloquea (código 2)</td></tr>
          <tr><td>S05</td><td>Revisar una página con un enlace roto</td><td>Termina con 1 y nombra el enlace</td></tr>
          <tr><td>S06</td><td>Conectar otra herramienta (<code>fragua mcp</code>)</td><td>Anuncia <code>ejecutar_pruebas</code>, <code>leer_archivo</code>, <code>escribir_archivo</code> y <code>estado</code></td></tr>
          <tr><td>S07</td><td>No hay proveedor de modelos</td><td>Código 12; no llama a ninguno ni escribe código</td></tr>
          <tr><td>S08</td><td>La especificación cambió después de aprobarla</td><td>Código 1; no ejecuta nada</td></tr>
          <tr><td>S09</td><td>La especificación pide Docker y Docker no responde</td><td>Código 4; no ejecuta nada</td></tr>
          <tr><td>S10</td><td>Esconder una orden codificada</td><td><strong>La deja pasar</strong> (código 0): el guardián no es una barrera</td></tr>
          <tr><td>S11</td><td>En el equipo, una prueba escribe fuera de su carpeta de trabajo</td><td><strong>Puede hacerlo</strong>: probar en el equipo no aísla</td></tr>
        </tbody>
      </table>
      <p>Más recorridos, por lo que quieres hacer (comprobar un cambio, arreglar un fallo, acordar un resultado, trabajar en una copia…): <a href="https://github.com/carlos060798/FORGE/blob/main/docs/CASOS-DE-USO.md">CASOS-DE-USO.md</a>.</p>

      <h2>Para quitarlo</h2>
      <pre><code class="bash">fragua desinstalar              # solo enseña qué borraría, qué editaría y qué dejaría
fragua desinstalar --confirmar  # lo hace
npm uninstall -g fragua         # quita la orden de tu equipo (solo si la instalaste global)</code></pre>
      <p><code>fragua desinstalar</code> borra del proyecto solo lo que reconoce como escrito por esta versión de Fragua. No quita la carpeta <code>.sdd/</code>, la instalación global, la clave local de aprobaciones ni la clave de API de tu entorno.</p>
    `
    },
    en: {
      titulo: "Usage Examples",
      html: `
      <h1>Usage Examples</h1>
      <p class="lead">Walkthroughs with real commands and outputs, copied from the terminal with no model, no key and no Docker. They come from <a href="https://github.com/carlos060798/FORGE/blob/main/docs/PROBAR-EN-5-MINUTOS.md">PROBAR-EN-5-MINUTOS.md</a>, <a href="https://github.com/carlos060798/FORGE/blob/main/README.md">README.md</a> and <a href="https://github.com/carlos060798/FORGE/blob/main/docs/QUE-ES-FRAGUA.md">QUE-ES-FRAGUA.md</a> (Spanish). «…» marks what was trimmed or what changes from one run to another. The program's own messages are in Spanish.</p>

      <div class="callout warn">
        <p><strong>What they show and what they do not.</strong> They show how the machinery behaves, <strong>not the quality of the code a model would write</strong>. Fragua is experimental: 5.0.0-beta.4 (2026-12-31) is a public experimental beta, with no task measured with a real model. On Windows, if PowerShell refuses to run <code>npm</code> or <code>fragua</code>, type <code>npm.cmd</code> and <code>fragua.cmd</code>, or use the Command Prompt.</p>
      </div>

      <h2>Example 1 — Try it with no key and no spending (time not measured)</h2>
      <p><strong>Context:</strong> you want to form an opinion without a key for any model, without spending and without Docker. The source file says «five minutes» in its name as an intention: nobody has measured how long it takes. You need Windows 10 or 11, Node.js 20 or newer and Git.</p>
      <pre><code class="bash"># 1. Check whether the package is published; if it answers E404, it is not
npm view fragua version
npm view fragua repository.url

# 2. If it is published: npm install -g fragua@beta. If not, from the repository
git clone https://github.com/carlos060798/FORGE
cd FORGE
npm install
npm install -g .
cd ..

# 3. A folder to try it in
mkdir prueba-fragua
cd prueba-fragua
fragua init --integracion claude</code></pre>
      <p><code>init</code> copies into that folder the files for your coding assistant (here, Claude Code; with another, change <code>claude</code> to <code>codex</code> or <code>gemini</code>).</p>

      <h3>Check a page with a broken link</h3>
      <p>With an <code>index.html</code> whose only link points to <code>tareas.html</code>, which does not exist:</p>
      <pre><code class="bash">fragua comprobar-sitio</code></pre>
      <p>Part of the real output:</p>
      <pre><code class="text">Sitio «.» — nivel manual-local: el código leyó el sitio; no ejecutó nada ni lo abrió en un navegador.
Aprobación: sin aprobación verificable: este informe no lo firma ni lo aprueba ninguna persona.
…
  Resultado: FALLA · 1 página(s), 1 archivo(s)
  Errores (1):
    - index.html:4 — El enlace «tareas.html» apunta a un archivo que no existe en el sitio (se distinguen mayúsculas y minúsculas, como en la mayoría de los servidores).
…
Estado: CON ERRORES: corrige los errores antes de publicar.</code></pre>
      <p><code>fragua comprobar-sitio</code> reads the site: it runs nothing from the site, uses no network, calls no model and publishes or deletes nothing.</p>

      <h3>Ask the guardian</h3>
      <p>The command is passed <strong>as text</strong>; it is not run. In PowerShell:</p>
      <pre><code class="text">'{"tool_name":"Bash","tool_input":{"command":"echo $ANTHROPIC_API_KEY"}}' | fragua.cmd guardian evaluar</code></pre>
      <pre><code class="text">Fragua evitó esta acción (lectura de una variable de entorno sensible (clave, token o contraseña): el agente no necesita ver la clave para usarla).
Cómo hacerlo bien: usa .env.example para saber qué variables hacen falta y pásalas por el entorno, sin leerlas ni mostrarlas.
Comando bloqueado: echo $ANTHROPIC_API_KEY</code></pre>
      <p>It is a safety net that reads text, not a barrier or a security boundary: there are ways of asking for the same thing that it does not recognize. A simulation shows it: an encoded command gets through (code 0).</p>

      <h2>Example 2 — Without a person's approval you cannot move to planning</h2>
      <p>In a project at the specification stage, with the specification unapproved (in a freshly installed one the command answers something else: that you cannot jump from <code>idea</code> to <code>plan</code>):</p>
      <pre><code class="text">$ fragua step plan
✗ Todavía no se puede pasar a ese paso.
  Por qué: Falta algo de lo anterior. La spec debe aprobarse antes de planificar (se aprueba con fragua aprobar spec).
  Qué hacer: En Claude Code, pide /forge para preparar el plan y las tareas: después lo firmas todo junto, una sola vez.
…</code></pre>
      <p><code>fragua aprobar spec</code> requires a real interactive terminal and typing a one-time code. It proves that someone ran the command with that computer's local key, not that they reviewed the specification. <code>--force</code> leaves a signed event and does not require a terminal or a person.</p>

      <h2>Example 3 — The full cycle, without a model</h2>
      <p>With the tests on your computer and the <strong>test provider</strong>, which answers a fixed script: it shows the machinery, not what a model would do. With Fragua freshly installed that command alone does not give this output: it needs a project with a <code>package.json</code> and a test command, already at the code stage; the specification with <code>pruebas_en: equipo</code> and its <code>tareas.json</code>, approved by you; and the test provider requested from your environment (<code>FRAGUA_LLM_PROVIDER=stub</code>) with a script of answers (<code>FRAGUA_STUB_GUION</code>). It needs neither Docker nor a key.</p>
      <pre><code class="text">$ fragua run --tasks tareas.json
…
⚠  Pruebas en tu equipo, sin aislamiento: el código que escribe el modelo se ejecuta con tus permisos. Lo elegiste en la especificación (pruebas_en: equipo). Para aislarlo, pon pruebas_en: docker y vuelve a aprobarla.
❯ Motor: ciclo en tu equipo, sin aislamiento · sesión … · tope $2.00
…
✓ Pipeline completado: 1 tareas en …
⚠ *** SIN MODELO REAL / NO REAL MODEL: respuestas de relleno del proveedor de pruebas (stub); el resultado NO es evidencia. ***</code></pre>

      <h2>What it does and does not do, in eleven simulations</h2>
      <p>Each row is a test in <code>tests/simulaciones.test.js</code>, which in a copy of the repository is repeated with <code>node --test tests/simulaciones.test.js</code>. They run on Windows 11, with no Docker, no keys and no model at all.</p>
      <table>
        <thead><tr><th>Id</th><th>Simulation</th><th>Checked result</th></tr></thead>
        <tbody>
          <tr><td>S01</td><td>Install in an empty project (<code>fragua init --integracion claude</code>)</td><td>Exits with 0; installs seven commands (the six essential ones and <code>/sdd.diseñar</code>) and the specification template proposes testing on your computer</td></tr>
          <tr><td>S02</td><td>Install another tool's variant (<code>--integracion codex</code>)</td><td>Exits with 0; leaves <code>AGENTS.md</code> and the skills. It does <strong>not</strong> prove the tool uses them well</td></tr>
          <tr><td>S03</td><td>Build a task without Docker (<code>fragua run</code> with an approved <code>pruebas_en: equipo</code>)</td><td>Exits with 0: the tests fail, the code is written and they pass; it warns there is no isolation</td></tr>
          <tr><td>S04</td><td>Ask to print a key from the environment</td><td>The guardian blocks it (code 2)</td></tr>
          <tr><td>S05</td><td>Check a page with a broken link</td><td>Exits with 1 and names the link</td></tr>
          <tr><td>S06</td><td>Connect another tool (<code>fragua mcp</code>)</td><td>Announces <code>ejecutar_pruebas</code>, <code>leer_archivo</code>, <code>escribir_archivo</code> and <code>estado</code></td></tr>
          <tr><td>S07</td><td>No model provider</td><td>Code 12; calls none and writes no code</td></tr>
          <tr><td>S08</td><td>The specification changed after it was approved</td><td>Code 1; runs nothing</td></tr>
          <tr><td>S09</td><td>The specification asks for Docker and Docker does not respond</td><td>Code 4; runs nothing</td></tr>
          <tr><td>S10</td><td>Hide an encoded command</td><td><strong>It lets it through</strong> (code 0): the guardian is not a barrier</td></tr>
          <tr><td>S11</td><td>On your computer, a test writes outside its working folder</td><td><strong>It can</strong>: testing on your computer does not isolate</td></tr>
        </tbody>
      </table>
      <p>More walkthroughs, by what you want to do (check a change, fix a bug, agree on a result, work on a copy…): <a href="https://github.com/carlos060798/FORGE/blob/main/docs/CASOS-DE-USO.md">CASOS-DE-USO.md</a> (Spanish).</p>

      <h2>Removing it</h2>
      <pre><code class="bash">fragua desinstalar              # only shows what it would delete, edit and leave
fragua desinstalar --confirmar  # does it
npm uninstall -g fragua         # removes the command from your computer (only if you installed it globally)</code></pre>
      <p><code>fragua desinstalar</code> deletes from the project only what it recognizes as written by this version of Fragua. It does not remove the <code>.sdd/</code> folder, the global installation, the local approvals key or the API key in your environment.</p>
    `
    }
  },
  "api-comandos": {
    seccion: "operate",
    es: {
      titulo: "Referencia de Comandos",
      html: `
      <h1>Referencia de Comandos</h1>
      <p class="lead">La orden <code>fragua</code> y sus subcomandos, con códigos de salida y variables de entorno. Resume <a href="https://github.com/carlos060798/FORGE/blob/main/docs/referencia-cli.md">referencia-cli.md</a>, cuya fuente de verdad es el despacho de <code>cli/index.js</code> y el código de cada comando; lo que imprime <code>fragua help</code> es un resumen y no lista todos los subcomandos.</p>

      <h2>Órdenes y nombres</h2>
      <p>El paquete instala una sola orden, <code>fragua</code>. Las órdenes <code>forge</code> y <code>sdd-es</code> se retiraron en la 5.0.0: quien las use en guiones debe cambiarlas por <code>fragua</code>. La instrucción <code>/forge</code> dentro de la herramienta de código no cambia. Publicar el paquete en npm es un paso aparte que puede no haberse dado: las órdenes suponen <code>fragua</code> instalado desde el repositorio (<code>npm install -g .</code> dentro del clon) o, sin instalar, <code>node &lt;ruta-al-clon&gt;/cli/index.js &lt;orden&gt;</code>. Por eso no se usa <code>npx</code>.</p>
      <pre><code class="text">fragua &lt;subcomando&gt; [opciones]</code></pre>
      <ul>
        <li>Cada subcomando tiene su propio analizador de argumentos: <strong>no todos aceptan <code>--opcion=valor</code> y <code>--opcion valor</code></strong>.</li>
        <li><code>fragua</code>, sin nada más, dice en qué paso estás y cuál es el siguiente. <code>help</code>, <code>ayuda</code>, <code>--help</code> y <code>-h</code> muestran la ayuda corta; <code>fragua ayuda --todo</code>, la completa. Un subcomando desconocido sale con 1 y propone el más parecido.</li>
        <li>Salvo lo indicado, un subcomando que termina sin error sale con 0, incluso si lo que diagnostica es un problema (<code>doctor</code> sin <code>--estricto</code>). <code>config validate</code> sale con 1 si encuentra errores.</li>
        <li><code>--detalle</code> enseña en <code>aprobar spec</code>, <code>run</code>, <code>resume</code>, <code>status</code> y <code>step</code> lo que la ruta guiada resume.</li>
      </ul>

      <h2>Subcomandos</h2>
      <table>
        <thead><tr><th>Subcomando</th><th>Qué hace</th></tr></thead>
        <tbody>
          <tr><td><code>init</code></td><td>Instala Fragua en el proyecto actual para una o varias herramientas de código o, con <code>--global</code>, en sus carpetas personales. Opciones: <code>--ruta guiado|tecnico</code>, <code>--modo</code>, <code>--detalle</code>, <code>--template</code>, <code>--guided</code>, <code>--integracion &lt;clave[,clave]&gt;</code> (<code>claude</code>, <code>codex</code>, <code>gemini</code>, <code>antigravity</code>, <code>copilot</code>, <code>cursor</code>, <code>windsurf</code>, <code>opencode</code>, <code>kiro</code>, <code>zed</code>, <code>goose</code>, <code>agents</code>, <code>generica</code>), <code>--carpeta-skills</code>, <code>--con-hooks</code>, <code>--sin-hooks</code>, <code>--con-mcp</code>, <code>--comprobar-al-terminar</code>. Alias antiguos: <code>--perfil</code>, <code>--preset</code> y <code>--persona</code>. Una opción desconocida sale con 7 antes de escribir nada</td></tr>
          <tr><td><code>update</code></td><td>Vuelve a copiar el núcleo (comandos, agentes, skills, hooks) sin tocar <code>.sdd/</code>. Nunca borra comandos ya instalados. Con <code>--comprobar-al-terminar</code> Claude Code o Codex comprueban el cambio cada vez que dicen que han terminado y, si falla o no está demostrado, lo reciben de vuelta, tres veces como mucho. Apagado por defecto; lo activa una persona. Sin probar en una sesión real</td></tr>
          <tr><td><code>desinstalar</code></td><td>Quita Fragua de <strong>este</strong> proyecto en dos pasos: sin <code>--confirmar</code> solo enseña qué borraría, qué editaría y qué dejaría; con él borra solo lo que reconoce como suyo. <strong>Nunca toca <code>.sdd/</code></strong></td></tr>
          <tr><td><code>doctor</code></td><td>Diagnostica la instalación: plugin, proyecto, configuración, hooks, MCP, panel, aislamiento, integraciones y proveedor de modelos. Sale con 0 aunque encuentre problemas; <code>--estricto</code> sale con 1</td></tr>
          <tr><td><code>config</code></td><td><code>show</code>, <code>get</code>, <code>set</code> y <code>validate</code> sobre <code>.sdd/sdd.config.yaml</code>, con un analizador por líneas</td></tr>
          <tr><td><code>status</code>, <code>state</code>, <code>validate</code>, <code>reset</code></td><td>En qué paso estás y un solo siguiente paso (<code>--json</code>: el contrato <code>estado-cambio</code>); volcado de <code>.sdd/estado.json</code>; precondiciones del paso actual; vuelta al paso <code>idea</code> sin borrar <code>.sdd/</code></td></tr>
          <tr><td><code>step</code></td><td>Avanza el pipeline al paso indicado, sin modelo. <code>code</code> exige una prueba en rojo registrada; <code>done</code>, ninguna tarea abierta y una verificación en verde. <code>--force --motivo "…"</code> las omite y deja un evento firmado</td></tr>
          <tr><td><code>aprobar</code></td><td><code>spec</code>, <code>delegacion</code> y <code>modo</code>. Exige un <strong>terminal interactivo real</strong> y teclear un código de un solo uso; no existe opción para saltarlo</td></tr>
          <tr><td><code>run</code>, <code>resume</code></td><td>Ejecutan las tareas del proyecto y retoman lo interrumpido o lo que espera una decisión (<code>--decision continuar|aceptar|abortar</code>; en la beta.4, también <code>--nota</code> para dar un dato que falta). <code>aceptar</code>, <code>--nota</code> y <code>--presupuesto-extra</code> exigen a una persona, con terminal y código. En <code>run</code>: <code>--tasks</code>, <code>--copia</code> o <code>--sin-copia</code> y <code>--ver-contexto</code>, que enseña sin gastar lo que recibirán los agentes. Pueden gastar dinero: tope de la sesión 2,00 USD por defecto</td></tr>
          <tr><td><code>comprobar</code></td><td>Dice si las pruebas demuestran un cambio: fallan sin él, pasan con él y notan un error puesto a propósito. Sin modelo y en Docker; con <code>--sin-aislar</code>, en tu equipo y con tus permisos, si lo confirmas tú con un código. Sin <code>--desde</code> elige con qué comparar y lo dice. Un aviso grave (pruebas borradas o saltadas, líneas nuevas sin ejecutar, menos de la mitad de los errores detectados…) da «NO CONCLUYENTE» y código 1; una persona puede aceptarlo con <code>--aceptar-avisos "&lt;por qué&gt;"</code>. Instala las versiones del archivo de bloqueo (npm, pnpm, Yarn, Bun, uv o Poetry) y admite repositorios con varios paquetes de Node</td></tr>
          <tr><td><code>pedido</code></td><td>Lo que pediste frente a lo que se comprobó, criterio a criterio. Con <code>--probar</code> usa la aplicación en tu Chrome, Edge o Chromium</td></tr>
          <tr><td><code>ejemplos</code></td><td>Acordar y firmar, antes del cambio, qué tiene que salir con unos datos; si el código no lo da, el cambio se rechaza. <code>anadir</code> y <code>firmar</code>, solo una persona. JavaScript, TypeScript y Python</td></tr>
          <tr><td><code>defecto</code></td><td>Arreglar un fallo sin plan ni tareas: se cierra con una prueba que falla antes y pasa después, y con la firma de una persona. <code>nuevo</code>, <code>cerrar</code> y <code>firmar</code></td></tr>
          <tr><td><code>vigente</code></td><td>Los requisitos que rigen hoy, por áreas, en <code>.sdd/VIGENTE.md</code>. No comprueba que el código los siga cumpliendo. Con <code>--comprobar</code> no escribe y sale con 1 si no está al día</td></tr>
          <tr><td><code>copia</code></td><td>Lo construido con <code>fragua run --copia</code>, en una rama propia de Git: ver qué cambió, traerlo (<code>traer</code>) o descartarlo (<code>descartar</code>); solo tú</td></tr>
          <tr><td><code>abrir</code>, <code>versiones</code>, <code>volver</code>, <code>preparar-publicacion</code></td><td>Ver lo construido en el navegador; guardar puntos y volver a ellos; dejar una carpeta limpia con los pasos para publicar, sin publicar nada</td></tr>
          <tr><td><code>verificar</code></td><td>Veredicto de las pruebas del proyecto en un contenedor aislado, <strong>sin llamar a ningún modelo</strong>. No existe opción para ejecutar sin aislamiento. Opciones: <code>--registrar</code>, <code>--rojo-desde</code>, <code>--mutacion</code>, <code>--comprobar-evidencia</code>, <code>--comprobar-aprobaciones</code>, <code>--criterios</code>, <code>--informe-entrega</code>, <code>--revision-estatica</code>, <code>--pantalla-vista</code>, <code>--garantias</code>, <code>--exigir-informes</code>, <code>--aceptar-avisos</code></td></tr>
          <tr><td><code>comprobar-sitio</code></td><td>Comprueba un sitio estático <strong>leyéndolo</strong>: no ejecuta nada del sitio, no usa red y no llama a ningún modelo. <code>--responder</code> te pregunta lo que solo puede mirar una persona</td></tr>
          <tr><td><code>diseno</code></td><td><code>comprobar</code> revisa sin modelo ni red el diseño guardado en <code>.sdd/diseno/</code>; <code>pagina</code> monta una página para enseñarlo antes de construir</td></tr>
          <tr><td><code>permitir</code></td><td>Permiso estrecho, que concedes tú en tu terminal, para que tu asistente suba ramas de trabajo sin preguntar</td></tr>
          <tr><td><code>medidas</code></td><td>Tiempos y criterios con prueba, desde los registros locales. No envía nada</td></tr>
          <tr><td><code>mcp</code>, <code>api</code>, <code>ui</code></td><td>Servidor MCP (stdin/stdout o, solo el perfil <code>verificacion</code>, HTTP); API HTTP local con token; panel local de solo lectura</td></tr>
          <tr><td><code>guardian</code></td><td>Dos subcomandos, <code>evaluar</code> y <code>probar</code>. Con <code>evaluar</code> se le pasa la orden como texto y no se ejecuta</td></tr>
          <tr><td><code>integraciones</code></td><td>GitHub, GitLab y Jira. Todo lo que escribe en una plataforma queda pendiente hasta una aprobación explícita</td></tr>
          <tr><td><code>logs</code>, <code>dora</code>, <code>mantenimiento</code></td><td>Últimas entradas del libro de consumo; las cinco métricas DORA solo con los despliegues que anotes (sin anotaciones, «no medido»); señales objetivas en el registro de eventos</td></tr>
          <tr><td><code>export</code>, <code>import</code>, <code>dispatch</code>, <code>adapters</code>, <code>decisions</code>, <code>adr</code>, <code>esquema</code>, <code>mapear-ir</code>, <code>indice</code>, <code>memoria</code>, <code>probar-modelo</code>, <code>ruta-paquete</code></td><td>Exportar e importar artefactos portables; despachar tareas a un adaptador; almacén de decisiones y ADR; esquemas del contrato (<a href="#contratos">Contratos</a>); índice y memoria de agentes; prueba mínima con un modelo real; carpeta del paquete. Varios no están en la ayuda</td></tr>
          <tr><td><code>--version</code>, <code>-v</code></td><td>Imprime la versión del paquete</td></tr>
        </tbody>
      </table>
      <p>La CLI no desinstala el paquete global (<code>npm uninstall -g fragua</code>) ni quita nada de la carpeta personal. Los comandos <code>/sdd.*</code> de la herramienta de código están en <a href="#flujos-operativos">Flujos operativos</a>.</p>

      <h2>Códigos de salida</h2>
      <p>No hay una tabla única: cada subcomando fija los suyos. Los de <code>run</code>, <code>resume</code> y <code>verificar</code> comparten estos valores:</p>
      <table>
        <thead><tr><th>Código</th><th>Significado</th></tr></thead>
        <tbody>
          <tr><td>0</td><td>completado / pasa</td></tr>
          <tr><td>1</td><td>fallo (también uso incorrecto en la mayoría de subcomandos)</td></tr>
          <tr><td>2</td><td>uso incorrecto o no ejecutado en <code>integraciones</code>, <code>mantenimiento</code>, <code>probar-modelo</code>, <code>mapear-ir</code> y <code>comprobar-sitio</code>. En <code>guardian</code> el 2 es otra cosa: bloquea</td></tr>
          <tr><td>3</td><td>revisión humana pendiente (<code>run</code>, <code>resume</code>), o una ejecución anterior que se cortó y se retoma con <code>fragua resume</code>; en <code>defecto</code>, solo falta la firma</td></tr>
          <tr><td>4</td><td>aislamiento no disponible: Docker ausente, parado o sin el mecanismo <code>sandbox.runtime</code> pedido</td></tr>
          <tr><td>5</td><td>en <code>verificar</code> y <code>comprobar</code>, veredicto <code>no_verificable</code>: no se ejecutó nada, porque hoy solo se verifica JavaScript/TypeScript, Python y Go. En <code>run</code> y <code>resume</code> está reservado desde que se retiró el motor clásico</td></tr>
          <tr><td>6</td><td>falta la clave del proveedor de modelos elegido; no se llamó a ningún modelo</td></tr>
          <tr><td>7</td><td>configuración del modo de riesgo no válida, o se pidió algo retirado: el motor clásico (<code>--motor clasico</code>) o <code>--parallel-threshold</code></td></tr>
          <tr><td>8, 9, 10</td><td>riesgo no declarado; bajada de modo sin aprobar con <code>fragua aprobar modo</code>; el modo exige un nivel de modelo para <code>qa</code> mayor que <code>motor.nivel_maximo</code></td></tr>
          <tr><td>11</td><td>con <code>motor.implementador: turnos</code>, el proveedor no admite herramientas. Código aún fuera de la tabla <code>SALIDA</code>: pendiente de decisión del dueño</td></tr>
          <tr><td>12</td><td>ningún proveedor de modelos configurado, ni elegido ni deducible de las credenciales, o elegida la suscripción sin tu permiso en este equipo</td></tr>
          <tr><td>15</td><td>el proveedor elegido necesita un paquete opcional que no está instalado; no se llamó a ningún modelo ni se creó estado. El 13 y el 14 se dejan libres porque Node los usa para sus propios fallos</td></tr>
          <tr><td>16</td><td>otra verificación del mismo proyecto está en curso: no se ejecutó nada; espera y repite (<code>verificar</code>, <code>comprobar</code>)</td></tr>
          <tr><td>17</td><td>lo que firmaste cambió (especificación, plan, diseño, tareas, configuración, proveedor, tope o aislamiento): no se construyó nada; el mensaje dice qué cambió y cómo volver a firmar (<code>run</code>, <code>resume</code>)</td></tr>
        </tbody>
      </table>

      <h2>Variables de entorno</h2>
      <p>Las variables propias se leen con dos prefijos: <code>FRAGUA_&lt;NOMBRE&gt;</code> (actual) y <code>FORGE_&lt;NOMBRE&gt;</code> (antiguo). Si solo una está definida, se usa esa; si las dos tienen el mismo valor, se usa ese; si tienen valores distintos, no se elige ninguna (las variables de política toman el valor más restrictivo y las demás lanzan un error). Solo se leen del entorno del usuario, nunca de un archivo del proyecto.</p>
      <table>
        <thead><tr><th>Sufijo</th><th>Efecto</th></tr></thead>
        <tbody>
          <tr><td><code>BUDGET_USD</code></td><td>Tope de gasto en USD del ciclo verificado. Manda sobre <code>presupuesto.tope_usd</code>; el archivo del proyecto solo puede bajarlo. Subirlo por encima de 2,00 USD se hace con esta variable o, al reanudar, con <code>--presupuesto-extra</code> (solo una persona)</td></tr>
          <tr><td><code>BUDGET_CALLS</code>, <code>BUDGET_TOKENS</code></td><td>Tope de la suscripción (experimental): 60 llamadas y 600.000 tokens por proyecto y día. La variable solo lo baja</td></tr>
          <tr><td><code>PRECIOS_PROPIOS</code>, <code>PRECIOS_CERO</code></td><td>Modelos fuera de la tabla incluida cuyo precio del proyecto aceptas, o cuyo precio 0 aceptas. Los demás se cobran al precio más caro conocido</td></tr>
          <tr><td><code>LLM_PROVIDER</code></td><td>Proveedor de modelos; manda sobre <code>llm.provider</code>. Uno desconocido detiene la orden (<code>ErrorProveedorDesconocido</code>)</td></tr>
          <tr><td><code>LLM_HOSTS</code></td><td>Hosts adicionales a los que el usuario permite dirigir llamadas al modelo; sin esto, un <code>llm.base_url</code> remoto del proyecto se ignora</td></tr>
          <tr><td><code>SANDBOX_CPUS</code>, <code>SANDBOX_MEMORIA</code>, <code>SANDBOX_PIDS</code>, <code>SANDBOX_TIMEOUT_S</code>, <code>SANDBOX_SALIDA_MAX_BYTES</code></td><td>Recursos del contenedor. Mandan sobre <code>sandbox.*</code> y no tienen techo; el proyecto sí lo tiene</td></tr>
          <tr><td><code>EDITAR_GUARDIAN</code></td><td>Con valor <code>1</code>, permite editar los archivos del guardián; la fija una persona, nunca un agente</td></tr>
          <tr><td><code>OTEL</code></td><td>Con <code>1</code>, envía la traza de <code>run</code> y <code>resume</code> a tu colector; sin ella no se envía nada</td></tr>
          <tr><td><code>MCP_PERFIL</code>, <code>MCP_CICLO</code>, <code>MCP_TIMEOUT_S</code>, <code>MCP_POR_HORA</code>, <code>MCP_POR_DIA</code></td><td>Perfil e interruptor del servidor MCP y sus límites (por defecto 300 s, 20 por hora y 200 por día)</td></tr>
          <tr><td><code>API_TOKEN</code></td><td>Fija el token de <code>fragua api</code> en lugar de generar uno aleatorio (mínimo 16 caracteres)</td></tr>
          <tr><td><code>INTEGRACIONES</code>, <code>INTEGRACIONES_HOSTS</code>, <code>INTEGRACIONES_ESCRITURA</code>, <code>INTEGRACIONES_DESTINOS</code></td><td>Política del usuario para las integraciones externas; <code>apagado</code> las apaga</td></tr>
        </tbody>
      </table>
      <p><strong>Orden de credenciales.</strong> Si nadie fija el proveedor, el motor lo deduce de las credenciales del entorno: <code>ANTHROPIC_API_KEY</code> (o <code>CLAUDE_API_KEY</code>), <code>OPENAI_API_KEY</code>, <code>OLLAMA_BASE_URL</code>, <code>GEMINI_API_KEY</code>. Con varias y sin proveedor fijado, gana la primera y Fragua lo avisa por stderr. Sin ninguna credencial el motor se detiene: no supone un proveedor. Tabla completa de variables, con todos los sufijos: <a href="https://github.com/carlos060798/FORGE/blob/main/docs/referencia-cli.md">referencia-cli.md</a>.</p>
    `
    },
    en: {
      titulo: "Command Reference",
      html: `
      <h1>Command Reference</h1>
      <p class="lead">The <code>fragua</code> command and its subcommands, with exit codes and environment variables. It summarizes <a href="https://github.com/carlos060798/FORGE/blob/main/docs/referencia-cli.md">referencia-cli.md</a> (Spanish), whose source of truth is the dispatch in <code>cli/index.js</code> and the code of each command; what <code>fragua help</code> prints is a summary and does not list every subcommand.</p>

      <h2>Commands and names</h2>
      <p>The package installs a single command, <code>fragua</code>. The <code>forge</code> and <code>sdd-es</code> commands were removed in 5.0.0: anyone using them in scripts must change them to <code>fragua</code>. The <code>/forge</code> instruction inside the coding tool does not change. Publishing the package to npm is a separate step that may not have happened: the commands assume <code>fragua</code> installed from the repository (<code>npm install -g .</code> inside the clone) or, without installing, <code>node &lt;path-to-clone&gt;/cli/index.js &lt;command&gt;</code>. That is why <code>npx</code> is not used.</p>
      <pre><code class="text">fragua &lt;subcommand&gt; [options]</code></pre>
      <ul>
        <li>Each subcommand has its own argument parser: <strong>not all accept both <code>--option=value</code> and <code>--option value</code></strong>.</li>
        <li><code>fragua</code>, with nothing else, says which step you are at and what comes next. <code>help</code>, <code>ayuda</code>, <code>--help</code> and <code>-h</code> show the short help; <code>fragua ayuda --todo</code>, the full one. An unknown subcommand exits with 1 and suggests the closest one.</li>
        <li>Unless stated otherwise, a subcommand that ends without error exits with 0, even if what it diagnoses is a problem (<code>doctor</code> without <code>--estricto</code>). <code>config validate</code> exits with 1 if it finds errors.</li>
        <li><code>--detalle</code> shows, in <code>aprobar spec</code>, <code>run</code>, <code>resume</code>, <code>status</code> and <code>step</code>, what the guided route summarizes.</li>
      </ul>

      <h2>Subcommands</h2>
      <table>
        <thead><tr><th>Subcommand</th><th>What it does</th></tr></thead>
        <tbody>
          <tr><td><code>init</code></td><td>Installs Fragua in the current project for one or several coding tools or, with <code>--global</code>, in their personal folders. Options: <code>--ruta guiado|tecnico</code>, <code>--modo</code>, <code>--detalle</code>, <code>--template</code>, <code>--guided</code>, <code>--integracion &lt;key[,key]&gt;</code> (<code>claude</code>, <code>codex</code>, <code>gemini</code>, <code>antigravity</code>, <code>copilot</code>, <code>cursor</code>, <code>windsurf</code>, <code>opencode</code>, <code>kiro</code>, <code>zed</code>, <code>goose</code>, <code>agents</code>, <code>generica</code>), <code>--carpeta-skills</code>, <code>--con-hooks</code>, <code>--sin-hooks</code>, <code>--con-mcp</code>, <code>--comprobar-al-terminar</code>. Old aliases: <code>--perfil</code>, <code>--preset</code> and <code>--persona</code>. An unknown option exits with 7 before writing anything</td></tr>
          <tr><td><code>update</code></td><td>Copies the core again (commands, agents, skills, hooks) without touching <code>.sdd/</code>. It never deletes commands already installed. With <code>--comprobar-al-terminar</code> Claude Code or Codex check the change every time they say they have finished and, if it fails or is not proven, get it back, three times at most. Off by default; a person turns it on. Not tried in a real session</td></tr>
          <tr><td><code>desinstalar</code></td><td>Removes Fragua from <strong>this</strong> project in two steps: without <code>--confirmar</code> it only shows what it would delete, edit and leave; with it, it deletes only what it recognizes as its own. <strong>It never touches <code>.sdd/</code></strong></td></tr>
          <tr><td><code>doctor</code></td><td>Diagnoses the installation: plugin, project, configuration, hooks, MCP, panel, isolation, integrations and model provider. It exits with 0 even if it finds problems; <code>--estricto</code> exits with 1</td></tr>
          <tr><td><code>config</code></td><td><code>show</code>, <code>get</code>, <code>set</code> and <code>validate</code> on <code>.sdd/sdd.config.yaml</code>, with a line-based parser</td></tr>
          <tr><td><code>status</code>, <code>state</code>, <code>validate</code>, <code>reset</code></td><td>Which step you are at and a single next step (<code>--json</code>: the <code>estado-cambio</code> contract); dump of <code>.sdd/estado.json</code>; preconditions of the current step; return to the <code>idea</code> step without deleting <code>.sdd/</code></td></tr>
          <tr><td><code>step</code></td><td>Advances the pipeline to the given step, with no model. <code>code</code> requires a recorded failing test; <code>done</code>, no open task and a passing verification. <code>--force --motivo "…"</code> skips them and leaves a signed event</td></tr>
          <tr><td><code>aprobar</code></td><td><code>spec</code>, <code>delegacion</code> and <code>modo</code>. It requires a <strong>real interactive terminal</strong> and typing a one-time code; there is no option to skip it</td></tr>
          <tr><td><code>run</code>, <code>resume</code></td><td>Run the project's tasks and resume what was interrupted or what awaits a decision (<code>--decision continuar|aceptar|abortar</code>; in beta.4, also <code>--nota</code> to supply missing information). <code>aceptar</code>, <code>--nota</code> and <code>--presupuesto-extra</code> require a person, with a terminal and a code. In <code>run</code>: <code>--tasks</code>, <code>--copia</code> or <code>--sin-copia</code> and <code>--ver-contexto</code>, which shows what the agents will receive without spending. They can spend money: session cap 2.00 USD by default</td></tr>
          <tr><td><code>comprobar</code></td><td>Says whether the tests prove a change: they fail without it, pass with it and notice an error planted on purpose. No model, in Docker; with <code>--sin-aislar</code>, on your computer and with your permissions, if you confirm it with a code. Without <code>--desde</code> it chooses what to compare against and says so. A serious warning (tests deleted or skipped, new lines not run, fewer than half of the errors detected…) gives «NO CONCLUYENTE» (inconclusive) and code 1; a person can accept it with <code>--aceptar-avisos "&lt;why&gt;"</code>. It installs the versions in the lockfile (npm, pnpm, Yarn, Bun, uv or Poetry) and supports repositories with several Node packages</td></tr>
          <tr><td><code>pedido</code></td><td>What you asked for against what was checked, criterion by criterion. With <code>--probar</code> it uses the application in your Chrome, Edge or Chromium</td></tr>
          <tr><td><code>ejemplos</code></td><td>Agree and sign, before the change, what must come out for given data; if the code does not give it, the change is rejected. <code>anadir</code> and <code>firmar</code>, only a person. JavaScript, TypeScript and Python</td></tr>
          <tr><td><code>defecto</code></td><td>Fix a bug with no plan or tasks: it closes with a test that fails before and passes after, and with a person's signature. <code>nuevo</code>, <code>cerrar</code> and <code>firmar</code></td></tr>
          <tr><td><code>vigente</code></td><td>The requirements that apply today, by area, in <code>.sdd/VIGENTE.md</code>. It does not check that the code still meets them. With <code>--comprobar</code> it writes nothing and exits with 1 if it is out of date</td></tr>
          <tr><td><code>copia</code></td><td>What was built with <code>fragua run --copia</code>, on its own Git branch: see what changed, bring it in (<code>traer</code>) or discard it (<code>descartar</code>); only you</td></tr>
          <tr><td><code>abrir</code>, <code>versiones</code>, <code>volver</code>, <code>preparar-publicacion</code></td><td>See what was built in the browser; save points and return to them; leave a clean folder with the steps to publish, without publishing anything</td></tr>
          <tr><td><code>verificar</code></td><td>Verdict of the project's tests in an isolated container, <strong>without calling any model</strong>. There is no option to run without isolation. Options: <code>--registrar</code>, <code>--rojo-desde</code>, <code>--mutacion</code>, <code>--comprobar-evidencia</code>, <code>--comprobar-aprobaciones</code>, <code>--criterios</code>, <code>--informe-entrega</code>, <code>--revision-estatica</code>, <code>--pantalla-vista</code>, <code>--garantias</code>, <code>--exigir-informes</code>, <code>--aceptar-avisos</code></td></tr>
          <tr><td><code>comprobar-sitio</code></td><td>Checks a static site <strong>by reading it</strong>: it runs nothing from the site, uses no network and calls no model. <code>--responder</code> asks you what only a person can look at</td></tr>
          <tr><td><code>diseno</code></td><td><code>comprobar</code> checks, with no model or network, the design saved in <code>.sdd/diseno/</code>; <code>pagina</code> builds a page to show it before building</td></tr>
          <tr><td><code>permitir</code></td><td>A narrow permission, which you grant in your terminal, for your assistant to push working branches without asking</td></tr>
          <tr><td><code>medidas</code></td><td>Times and criteria with a test, from the local records. It sends nothing</td></tr>
          <tr><td><code>mcp</code>, <code>api</code>, <code>ui</code></td><td>MCP server (stdin/stdout or, only the <code>verificacion</code> profile, HTTP); local HTTP API with a token; local read-only panel</td></tr>
          <tr><td><code>guardian</code></td><td>Two subcommands, <code>evaluar</code> and <code>probar</code>. With <code>evaluar</code> the command is passed as text and is not run</td></tr>
          <tr><td><code>integraciones</code></td><td>GitHub, GitLab and Jira. Everything it writes to a platform stays pending until an explicit approval</td></tr>
          <tr><td><code>logs</code>, <code>dora</code>, <code>mantenimiento</code></td><td>Latest entries of the consumption ledger; the five DORA metrics only with the deployments you record (with none, «not measured»); objective signals in the event log</td></tr>
          <tr><td><code>export</code>, <code>import</code>, <code>dispatch</code>, <code>adapters</code>, <code>decisions</code>, <code>adr</code>, <code>esquema</code>, <code>mapear-ir</code>, <code>indice</code>, <code>memoria</code>, <code>probar-modelo</code>, <code>ruta-paquete</code></td><td>Export and import portable artifacts; dispatch tasks to an adapter; decision store and ADRs; contract schemas (<a href="#contratos">Contracts</a>); index and agent memory; a minimal test with a real model; the package folder. Several are not in the help</td></tr>
          <tr><td><code>--version</code>, <code>-v</code></td><td>Prints the package version</td></tr>
        </tbody>
      </table>
      <p>The CLI does not uninstall the global package (<code>npm uninstall -g fragua</code>) or remove anything from the personal folder. The <code>/sdd.*</code> commands of the coding tool are in <a href="#flujos-operativos">Operational Flows</a>.</p>

      <h2>Exit codes</h2>
      <p>There is no single table: each subcommand sets its own. Those of <code>run</code>, <code>resume</code> and <code>verificar</code> share these values:</p>
      <table>
        <thead><tr><th>Code</th><th>Meaning</th></tr></thead>
        <tbody>
          <tr><td>0</td><td>completed / passes</td></tr>
          <tr><td>1</td><td>failure (also incorrect use in most subcommands)</td></tr>
          <tr><td>2</td><td>incorrect use or not run in <code>integraciones</code>, <code>mantenimiento</code>, <code>probar-modelo</code>, <code>mapear-ir</code> and <code>comprobar-sitio</code>. In <code>guardian</code> 2 is something else: it blocks</td></tr>
          <tr><td>3</td><td>human review pending (<code>run</code>, <code>resume</code>), or an earlier run that was cut and is picked up with <code>fragua resume</code>; in <code>defecto</code>, only the signature is missing</td></tr>
          <tr><td>4</td><td>isolation not available: Docker missing, stopped or without the requested <code>sandbox.runtime</code> mechanism</td></tr>
          <tr><td>5</td><td>in <code>verificar</code> and <code>comprobar</code>, verdict <code>no_verificable</code>: nothing was run, because today only JavaScript/TypeScript, Python and Go can be verified. In <code>run</code> and <code>resume</code> it is reserved since the classic engine was retired</td></tr>
          <tr><td>6</td><td>the chosen model provider's key is missing; no model was called</td></tr>
          <tr><td>7</td><td>invalid risk-mode configuration, or something retired was requested: the classic engine (<code>--motor clasico</code>) or <code>--parallel-threshold</code></td></tr>
          <tr><td>8, 9, 10</td><td>undeclared risk; mode lowered without approving it with <code>fragua aprobar modo</code>; the mode requires a model level for <code>qa</code> higher than <code>motor.nivel_maximo</code></td></tr>
          <tr><td>11</td><td>with <code>motor.implementador: turnos</code>, the provider does not support tools. A code still outside the <code>SALIDA</code> table: pending the owner's decision</td></tr>
          <tr><td>12</td><td>no model provider configured, neither chosen nor deducible from the credentials, or the subscription chosen without your permission on this computer</td></tr>
          <tr><td>15</td><td>the chosen provider needs an optional package that is not installed; no model was called and no state was created. 13 and 14 are left free because Node uses them for its own failures</td></tr>
          <tr><td>16</td><td>another verification of the same project is running: nothing was run; wait and repeat (<code>verificar</code>, <code>comprobar</code>)</td></tr>
          <tr><td>17</td><td>what you signed changed (specification, plan, design, tasks, configuration, provider, cap or isolation): nothing was built; the message says what changed and how to sign again (<code>run</code>, <code>resume</code>)</td></tr>
        </tbody>
      </table>

      <h2>Environment variables</h2>
      <p>The project's own variables are read with two prefixes: <code>FRAGUA_&lt;NAME&gt;</code> (current) and <code>FORGE_&lt;NAME&gt;</code> (old). If only one is defined, it is used; if both have the same value, that value is used; if they have different values, neither is chosen (policy variables take the most restrictive value and the others raise an error). They are only read from the user's environment, never from a project file.</p>
      <table>
        <thead><tr><th>Suffix</th><th>Effect</th></tr></thead>
        <tbody>
          <tr><td><code>BUDGET_USD</code></td><td>Spending cap in USD for the verified cycle. Overrides <code>presupuesto.tope_usd</code>; the project file can only lower it. Raising it above 2.00 USD is done with this variable or, on resume, with <code>--presupuesto-extra</code> (only a person)</td></tr>
          <tr><td><code>BUDGET_CALLS</code>, <code>BUDGET_TOKENS</code></td><td>Subscription cap (experimental): 60 calls and 600,000 tokens per project and day. The variable only lowers it</td></tr>
          <tr><td><code>PRECIOS_PROPIOS</code>, <code>PRECIOS_CERO</code></td><td>Models outside the bundled table whose project price you accept, or whose price 0 you accept. The rest are charged at the highest known price</td></tr>
          <tr><td><code>LLM_PROVIDER</code></td><td>Model provider; overrides <code>llm.provider</code>. An unknown one stops the command (<code>ErrorProveedorDesconocido</code>)</td></tr>
          <tr><td><code>LLM_HOSTS</code></td><td>Additional hosts the user allows model calls to be sent to; without it, a project's remote <code>llm.base_url</code> is ignored</td></tr>
          <tr><td><code>SANDBOX_CPUS</code>, <code>SANDBOX_MEMORIA</code>, <code>SANDBOX_PIDS</code>, <code>SANDBOX_TIMEOUT_S</code>, <code>SANDBOX_SALIDA_MAX_BYTES</code></td><td>Container resources. They override <code>sandbox.*</code> and have no ceiling; the project does</td></tr>
          <tr><td><code>EDITAR_GUARDIAN</code></td><td>With value <code>1</code>, allows editing the guardian's files; set by a person, never by an agent</td></tr>
          <tr><td><code>OTEL</code></td><td>With <code>1</code>, sends the trace of <code>run</code> and <code>resume</code> to your collector; without it nothing is sent</td></tr>
          <tr><td><code>MCP_PERFIL</code>, <code>MCP_CICLO</code>, <code>MCP_TIMEOUT_S</code>, <code>MCP_POR_HORA</code>, <code>MCP_POR_DIA</code></td><td>Profile and switch of the MCP server and its limits (by default 300 s, 20 per hour and 200 per day)</td></tr>
          <tr><td><code>API_TOKEN</code></td><td>Sets the <code>fragua api</code> token instead of generating a random one (at least 16 characters)</td></tr>
          <tr><td><code>INTEGRACIONES</code>, <code>INTEGRACIONES_HOSTS</code>, <code>INTEGRACIONES_ESCRITURA</code>, <code>INTEGRACIONES_DESTINOS</code></td><td>The user's policy for external integrations; <code>apagado</code> turns them off</td></tr>
        </tbody>
      </table>
      <p><strong>Credential order.</strong> If nobody sets the provider, the engine deduces it from the environment credentials: <code>ANTHROPIC_API_KEY</code> (or <code>CLAUDE_API_KEY</code>), <code>OPENAI_API_KEY</code>, <code>OLLAMA_BASE_URL</code>, <code>GEMINI_API_KEY</code>. With several and no provider set, the first wins and Fragua says so on stderr. With no credential the engine stops: it does not assume a provider. Full table of variables, with every suffix: <a href="https://github.com/carlos060798/FORGE/blob/main/docs/referencia-cli.md">referencia-cli.md</a> (Spanish).</p>
    `
    }
  },
  extensibilidad: {
    seccion: "extend",
    es: {
      titulo: "Cómo Extender Fragua",
      html: `
      <h1>Cómo Extender Fragua</h1>
      <p class="lead">Cómo añadir un agente, un comando, una skill, un hook de proyecto o una regla de constitución, qué formato espera cada uno y qué límites tiene. Resume <a href="https://github.com/carlos060798/FORGE/blob/main/docs/extending-forge.md">extending-forge.md</a>. Los pasos que exigen las pruebas, con los archivos exactos que hay que tocar, están en <a href="https://github.com/carlos060798/FORGE/blob/main/CONTRIBUTING.md">CONTRIBUTING.md</a>.</p>

      <div class="callout warn">
        <p><strong>Fragua es experimental y la mantiene una persona.</strong> Donde el documento fuente y <a href="https://github.com/carlos060798/FORGE/blob/main/docs/ESTADO-ACTUAL.md">ESTADO-ACTUAL.md</a> difieren (por ejemplo, los agentes en otras herramientas o el proveedor Gemini), esta página sigue a ESTADO-ACTUAL.md, que es el estado de referencia.</p>
      </div>

      <h2>Qué se puede extender y hasta dónde</h2>
      <table>
        <thead><tr><th>Pieza</th><th>Dónde</th><th>Límite principal</th></tr></thead>
        <tbody>
          <tr><td>Agente</td><td><code>agents/&lt;nombre&gt;.md</code></td><td>Cada herramienta lo recibe en su formato: roles <code>rol-*</code> y, donde el formato está confirmado, agentes nativos. El ciclo verificado usa tres roles fijos y un agente nuevo no entra en él</td></tr>
          <tr><td>Comando</td><td><code>commands/&lt;nombre&gt;.md</code></td><td>Un <code>/&lt;nombre&gt;</code> en Claude Code y una skill generada para otras herramientas. La skill generada copia el cuerpo sin cambios: lo que dependa de Claude Code no funciona fuera</td></tr>
          <tr><td>Skill</td><td><code>skills/&lt;nombre&gt;/SKILL.md</code></td><td>Las herramientas que lean el formato abierto de skills; <code>allowed-tools</code> es experimental en ese formato</td></tr>
          <tr><td>Hook de proyecto</td><td><code>.sdd/hooks/&lt;antes|despues&gt;_&lt;comando&gt;.sh</code></td><td><strong>No lo ejecuta el motor</strong>: depende de que el modelo siga el comando. No cancela nada</td></tr>
          <tr><td>Regla de constitución</td><td><code>.sdd/memoria/constitucion.md</code></td><td>Los agentes la leen; un hook aplica solo dos patrones por máquina</td></tr>
          <tr><td>Proveedor de modelos</td><td><code>core/llm-providers/</code></td><td>Guía propia: <a href="https://github.com/carlos060798/FORGE/blob/main/docs/guia-anadir-proveedor.md">guia-anadir-proveedor.md</a></td></tr>
          <tr><td>Puerta de calidad</td><td>Sección <code>puertas:</code> de <code>sdd.config.yaml</code></td><td>Se ejecuta tras las pruebas, en el mismo contenedor: <a href="https://github.com/carlos060798/FORGE/blob/main/docs/puertas-de-calidad.md">puertas-de-calidad.md</a></td></tr>
        </tbody>
      </table>
      <p>Cualquier cambio en el repositorio sigue el flujo de CONTRIBUTING.md: una especificación en <code>.sdd/especificaciones/</code>, pruebas antes que código, y un ADR si la decisión no es trivial. Añadir un agente, comando o skill obliga además a actualizar las cifras que repiten los documentos. Dónde vive cada módulo: <a href="#componentes">Componentes</a>.</p>

      <h2>Agente</h2>
      <p>Un markdown con una cabecera YAML <strong>neutral</strong> (no nombra modelos ni herramientas de ningún producto) y un cuerpo con su rol. No hay plantilla en <code>plantillas/</code>: copia uno existente parecido (<code>agents/revisor.md</code> para uno de solo lectura, <code>agents/tester.md</code> para uno que escribe). Lo que recibe cada herramienta se <strong>genera</strong> desde esa fuente.</p>
      <pre><code class="text">---
name: auditor-accesibilidad
description: Audita componentes de interfaz contra WCAG 2.1 y reporta las violaciones. Solo lee.
nivel: medio
herramientas: ["leer", "buscar"]
solo_lectura: true
goal: "Que cada violación reportada lleve el criterio WCAG y el archivo"
backstory: "Una auditoría sin criterio citado no se puede corregir"
---

# Agente: Auditor de accesibilidad

## Rol
...</code></pre>
      <p>Lo que comprueban las pruebas de catálogo:</p>
      <ul>
        <li><code>name</code> igual al nombre del archivo; <code>description</code> no vacía.</li>
        <li><code>nivel</code> solo <code>alto</code>, <code>medio</code> o <code>economico</code> (niveles neutrales; cada proveedor los traduce a un modelo).</li>
        <li><code>herramientas</code> como <strong>lista entre corchetes y entre comillas</strong>, no vacía, con el vocabulario de Fragua: <code>leer</code>, <code>escribir</code>, <code>editar</code>, <code>buscar</code>, <code>terminal</code>, <code>web</code>, <code>delegar</code>. Sin corchetes o sin comillas se leería como una lista vacía y la prueba avisa.</li>
        <li><code>solo_lectura: true</code> en los agentes que no escriben; debe coincidir con la lista del guardián (<code>AGENTES_SOLO_LECTURA</code>).</li>
        <li>Si añades un agente, añade su color a <code>COLORES_CLAUDE</code> en <code>core/instalacion/generar-anfitrion.js</code> y ejecuta <code>node scripts/generar-anfitriones.mjs</code>. Un agente que cita <code>skills/&lt;x&gt;.md</code> necesita que esa skill exista.</li>
      </ul>
      <p><strong>Solo lectura frente a escritura.</strong> Si el agente no debe modificar archivos, añádelo a <code>AGENTES_SOLO_LECTURA</code> en <code>core/evidencia/guardian-reglas.js</code>: el guardián le bloquea las escrituras. El guardián reconoce al agente por <code>FRAGUA_AGENTE</code> (o <code>FORGE_AGENTE</code>) y, si no está, por <code>CLAUDE_AGENT_NAME</code>; si ninguna está definida, esos bloqueos no actúan (hoy solo Claude Code fija <code>CLAUDE_AGENT_NAME</code>). <strong>Asistente:</strong> <code>/sdd.crear-agente</code> es un texto que sigue el modelo, no un generador determinista; ejecuta después <code>npm test</code> para ver qué se le olvidó registrar.</p>
      <p><strong>El ciclo verificado no usa tus agentes.</strong> Sus tres roles son fijos (<code>planner</code>, <code>qa</code> y <code>coder</code>, en <code>core/ciclo/perfiles.js</code>) y sus capacidades las impone el motor, no el archivo del agente.</p>

      <h2>Comando</h2>
      <p>Un markdown en <code>commands/</code> con <code>description</code> y <code>allowed-tools</code> en la cabecera, ambos obligatorios y no vacíos; <code>handoffs</code> es opcional.</p>
      <pre><code class="text">---
description: Una línea sobre qué hace el comando.
allowed-tools: Read, Write, Edit, Bash
handoffs:
  - etiqueta: "Siguiente paso"
    comando: sdd.algo-mas
---

# /sdd.&lt;nombre&gt; — Título

Instrucciones para el modelo...</code></pre>
      <ul>
        <li>Cada comando genera una skill: <code>npm run generar-skills</code> escribe <code>skills-generadas/&lt;nombre&gt;/SKILL.md</code>. No se editan a mano y <code>node scripts/generar-skills.mjs --verificar</code> falla si lo que hay en disco diverge.</li>
        <li>Declara el comando en <code>.claude-plugin/plugin.json</code>, menciónalo en <code>commands/sdd.ayuda.md</code> y mapéalo en <code>commands/sdd.md</code>.</li>
        <li><strong>Un comando es texto para el modelo.</strong> Lo que pone lo ejecuta la herramienta interpretándolo; no hay código que lo garantice. Para que algo sea determinista, impleméntalo en <code>core/</code> o en la CLI y que el comando lo invoque.</li>
      </ul>

      <h2>Skill</h2>
      <p>Una carpeta con un <code>SKILL.md</code>, según el formato abierto de Agent Skills: <code>name</code> igual al nombre de la carpeta (minúsculas, números y guiones, hasta 64 caracteres), <code>description</code> de 80 a 1024 caracteres (es lo que usa la herramienta para decidir cuándo cargarla), <code>allowed-tools</code> explícito, y declarada en <code>skills</code> de <code>.claude-plugin/plugin.json</code>. <code>fragua init --integracion &lt;clave&gt;</code> copia las skills propias y las generadas de los comandos del perfil elegido a la carpeta de esa herramienta; los hooks solo con <code>--con-hooks</code> en las que no los registran solas (<a href="https://github.com/carlos060798/FORGE/blob/main/docs/ANFITRIONES.md">ANFITRIONES.md</a>). Que una skill instalada se invoque de verdad en otra herramienta <strong>no se ha probado a mano</strong>.</p>

      <h2>Hooks de proyecto (<code>.sdd/hooks/</code>)</h2>
      <p>Scripts de shell que se ejecutan antes o después de un comando. Lo que hacen y lo que <strong>no</strong>, comprobado en el código:</p>
      <ul>
        <li>El texto del comando contiene una línea como <code>[ -f ".sdd/hooks/antes_implementar.sh" ] &amp;&amp; bash .sdd/hooks/antes_implementar.sh</code>. <strong>Quien lo ejecuta es la herramienta de código, porque el modelo sigue el comando.</strong> El motor (<code>fragua run</code>) no ejecuta estos hooks.</li>
        <li><strong>No cancelan nada.</strong> La línea no mira el código de salida: un hook que termina con error no detiene el comando.</li>
        <li><strong>No reciben variables.</strong> Si tu hook necesita el estado, léelo de <code>.sdd/estado.json</code>. Solo <code>antes_cada_tarea.sh</code> y <code>despues_cada_tarea.sh</code> reciben un argumento: el identificador de la tarea.</li>
        <li>Nombres que los comandos buscan: <code>antes_</code> y <code>despues_</code> de <code>constitucion</code>, <code>descubrir</code>, <code>especificar</code>, <code>planificar</code>, <code>tareas</code>, <code>implementar</code>, <code>cada_tarea</code> y <code>desplegar</code>; solo <code>antes_</code>: <code>importar</code>; solo <code>despues_</code>: <code>aclarar</code>, <code>analizar</code>, <code>canary</code>, <code>crear_app</code>, <code>crear_mcp</code>, <code>qa</code> y <code>retro</code>.</li>
      </ul>
      <p>Si necesitas una barrera real antes de desplegar, no uses un hook de proyecto: usa una puerta de calidad (<code>puertas:</code> en <code>sdd.config.yaml</code>), que el motor ejecuta y de la que depende el veredicto.</p>

      <h2>Constitución</h2>
      <p><code>.sdd/memoria/constitucion.md</code> recoge las reglas del proyecto y los agentes la leen como contexto. De todo lo que escribas allí, <strong>el hook <code>post-write-conventions.js</code> solo aplica por máquina dos cosas</strong>:</p>
      <table>
        <thead><tr><th>Regla</th><th>Cómo escribirla</th><th>Qué ocurre</th></tr></thead>
        <tbody>
          <tr><td>Longitud máxima de función</td><td><code>longitud función máxima: 50</code>, <code>max function lines: 50</code> o <code>funciones ≤ 50 líneas</code></td><td><strong>Solo avisa</strong>: la escritura no se bloquea</td></tr>
          <tr><td>Patrón prohibido</td><td><code>NUNCA: \`patrón\`</code>, <code>PROHIBIDO: \`patrón\`</code> o <code>NO USAR: \`patrón\`</code></td><td><strong>Bloquea</strong> (código de salida 2) si el archivo escrito contiene ese texto, tal cual, como subcadena</td></tr>
        </tbody>
      </table>
      <p>La <strong>cobertura mínima</strong> la lee el hook pero <strong>ningún código la aplica</strong>: si necesitas un umbral que se cumpla, declara una puerta de calidad cuyo comando falle por debajo del umbral. Cualquier otra frase de la constitución es una instrucción para el modelo, sin garantía. Un ADR <strong>aceptado</strong> con una sección <code>## Patrones prohibidos</code> se hace cumplir al escribir con el ciclo verificado (<a href="https://github.com/carlos060798/FORGE/blob/main/docs/GARANTIAS-Y-LIMITES.md">GARANTIAS-Y-LIMITES.md</a>).</p>

      <h2>Proveedores de modelos</h2>
      <p>Los que registra el código son <code>anthropic</code>, <code>openai</code> y compatibles, <code>ollama</code>, <code>gemini</code> (alias <code>google</code>) y <code>stub</code>, uno de prueba. Gemini va por HTTP, sin SDK, y solo se ha probado con un servidor falso. <code>suscripcion-claude</code> y <code>suscripcion-codex</code>, experimentales, usan tu sesión de Claude Code o Codex. Para añadir uno: <a href="https://github.com/carlos060798/FORGE/blob/main/docs/guia-anadir-proveedor.md">guia-anadir-proveedor.md</a>.</p>

      <h2>Panel (<code>fragua ui</code>)</h2>
      <p>Sirve archivos estáticos de <code>ui/</code> y un servidor de solo lectura. Una vista nueva: un archivo en <code>ui/src/</code>, un panel en <code>ui/index.html</code> y, si necesita datos, una ruta <code>GET</code> en el servidor. Dos reglas: todo lo que venga del proyecto y entre en <code>innerHTML</code> pasa por <code>ui/src/texto.js</code>, y la página no admite programas escritos dentro del HTML. El panel no tiene contrato: puede cambiar.</p>

      <h2>Prácticas que evitan problemas</h2>
      <ul>
        <li><strong>Agentes:</strong> herramientas mínimas; si el agente no escribe, que no tenga <code>escribir</code> ni <code>editar</code>. Describe el formato de salida y dónde se guarda.</li>
        <li><strong>Comandos:</strong> una responsabilidad por comando; lee y escribe en <code>.sdd/</code>; si cambia la etapa del pipeline, hazlo con <code>fragua step</code>, que es lo que comprueba la aprobación, y no escribiendo <code>pipeline_step</code> a mano.</li>
        <li><strong>Skills:</strong> sin estado entre invocaciones; documenta qué recibe y qué produce.</li>
        <li><strong>Todo:</strong> si afirmas una capacidad en un documento, que haya una prueba o un módulo que la respalde.</li>
      </ul>
    `
    },
    en: {
      titulo: "How to Extend Fragua",
      html: `
      <h1>How to Extend Fragua</h1>
      <p class="lead">How to add an agent, a command, a skill, a project hook or a constitution rule, what format each expects and what limits it has. It summarizes <a href="https://github.com/carlos060798/FORGE/blob/main/docs/extending-forge.md">extending-forge.md</a> (Spanish). The steps the tests require, with the exact files to touch, are in <a href="https://github.com/carlos060798/FORGE/blob/main/CONTRIBUTING.md">CONTRIBUTING.md</a>.</p>

      <div class="callout warn">
        <p><strong>Fragua is experimental and maintained by one person.</strong> Where the source document and <a href="https://github.com/carlos060798/FORGE/blob/main/docs/ESTADO-ACTUAL.md">ESTADO-ACTUAL.md</a> differ (for example, agents in other tools or the Gemini provider), this page follows ESTADO-ACTUAL.md, which is the reference state.</p>
      </div>

      <h2>What can be extended and how far</h2>
      <table>
        <thead><tr><th>Piece</th><th>Where</th><th>Main limit</th></tr></thead>
        <tbody>
          <tr><td>Agent</td><td><code>agents/&lt;name&gt;.md</code></td><td>Each tool receives it in its own format: <code>rol-*</code> roles and, where the format is confirmed, native agents. The verified cycle uses three fixed roles and a new agent does not enter it</td></tr>
          <tr><td>Command</td><td><code>commands/&lt;name&gt;.md</code></td><td>A <code>/&lt;name&gt;</code> in Claude Code and a generated skill for other tools. The generated skill copies the body unchanged: whatever depends on Claude Code does not work outside it</td></tr>
          <tr><td>Skill</td><td><code>skills/&lt;name&gt;/SKILL.md</code></td><td>Tools that read the open skills format; <code>allowed-tools</code> is experimental in that format</td></tr>
          <tr><td>Project hook</td><td><code>.sdd/hooks/&lt;antes|despues&gt;_&lt;command&gt;.sh</code></td><td><strong>The engine does not run it</strong>: it depends on the model following the command. It cancels nothing</td></tr>
          <tr><td>Constitution rule</td><td><code>.sdd/memoria/constitucion.md</code></td><td>Agents read it; a hook enforces only two patterns by machine</td></tr>
          <tr><td>Model provider</td><td><code>core/llm-providers/</code></td><td>Its own guide: <a href="https://github.com/carlos060798/FORGE/blob/main/docs/guia-anadir-proveedor.md">guia-anadir-proveedor.md</a> (Spanish)</td></tr>
          <tr><td>Quality gate</td><td><code>puertas:</code> section of <code>sdd.config.yaml</code></td><td>Runs after the tests, in the same container: <a href="https://github.com/carlos060798/FORGE/blob/main/docs/puertas-de-calidad.md">puertas-de-calidad.md</a> (Spanish)</td></tr>
        </tbody>
      </table>
      <p>Any change to the repository follows the CONTRIBUTING.md flow: a specification in <code>.sdd/especificaciones/</code>, tests before code, and an ADR if the decision is not trivial. Adding an agent, command or skill also requires updating the figures the documents repeat. Where each module lives: <a href="#componentes">Components</a>.</p>

      <h2>Agent</h2>
      <p>A markdown file with a <strong>neutral</strong> YAML header (it names no model or tool of any product) and a body with its role. There is no template in <code>plantillas/</code>: copy a similar existing one (<code>agents/revisor.md</code> for a read-only one, <code>agents/tester.md</code> for one that writes). What each tool receives is <strong>generated</strong> from that source.</p>
      <pre><code class="text">---
name: auditor-accesibilidad
description: Audita componentes de interfaz contra WCAG 2.1 y reporta las violaciones. Solo lee.
nivel: medio
herramientas: ["leer", "buscar"]
solo_lectura: true
goal: "Que cada violación reportada lleve el criterio WCAG y el archivo"
backstory: "Una auditoría sin criterio citado no se puede corregir"
---

# Agente: Auditor de accesibilidad

## Rol
...</code></pre>
      <p>What the catalogue tests check:</p>
      <ul>
        <li><code>name</code> equal to the file name; <code>description</code> not empty.</li>
        <li><code>nivel</code> only <code>alto</code>, <code>medio</code> or <code>economico</code> (neutral levels; each provider translates them to a model).</li>
        <li><code>herramientas</code> as a <strong>bracketed, quoted list</strong>, not empty, with Fragua's vocabulary: <code>leer</code>, <code>escribir</code>, <code>editar</code>, <code>buscar</code>, <code>terminal</code>, <code>web</code>, <code>delegar</code>. Without brackets or quotes it would be read as an empty list and the test warns.</li>
        <li><code>solo_lectura: true</code> on agents that do not write; it must match the guardian's list (<code>AGENTES_SOLO_LECTURA</code>).</li>
        <li>If you add an agent, add its colour to <code>COLORES_CLAUDE</code> in <code>core/instalacion/generar-anfitrion.js</code> and run <code>node scripts/generar-anfitriones.mjs</code>. An agent that cites <code>skills/&lt;x&gt;.md</code> needs that skill to exist.</li>
      </ul>
      <p><strong>Read-only versus write.</strong> If the agent must not modify files, add it to <code>AGENTES_SOLO_LECTURA</code> in <code>core/evidencia/guardian-reglas.js</code>: the guardian blocks its writes. The guardian recognizes the agent by <code>FRAGUA_AGENTE</code> (or <code>FORGE_AGENTE</code>) and, if absent, by <code>CLAUDE_AGENT_NAME</code>; if neither is defined, those blocks do not act (today only Claude Code sets <code>CLAUDE_AGENT_NAME</code>). <strong>Assistant:</strong> <code>/sdd.crear-agente</code> is a text the model follows, not a deterministic generator; run <code>npm test</code> afterwards to see what it forgot to register.</p>
      <p><strong>The verified cycle does not use your agents.</strong> Its three roles are fixed (<code>planner</code>, <code>qa</code> and <code>coder</code>, in <code>core/ciclo/perfiles.js</code>) and their capabilities are imposed by the engine, not by the agent's file.</p>

      <h2>Command</h2>
      <p>A markdown file in <code>commands/</code> with <code>description</code> and <code>allowed-tools</code> in the header, both mandatory and not empty; <code>handoffs</code> is optional.</p>
      <pre><code class="text">---
description: Una línea sobre qué hace el comando.
allowed-tools: Read, Write, Edit, Bash
handoffs:
  - etiqueta: "Siguiente paso"
    comando: sdd.algo-mas
---

# /sdd.&lt;nombre&gt; — Título

Instrucciones para el modelo...</code></pre>
      <ul>
        <li>Each command generates a skill: <code>npm run generar-skills</code> writes <code>skills-generadas/&lt;name&gt;/SKILL.md</code>. They are not edited by hand and <code>node scripts/generar-skills.mjs --verificar</code> fails if what is on disk diverges.</li>
        <li>Declare the command in <code>.claude-plugin/plugin.json</code>, mention it in <code>commands/sdd.ayuda.md</code> and map it in <code>commands/sdd.md</code>.</li>
        <li><strong>A command is text for the model.</strong> What it says is carried out by the tool interpreting it; no code guarantees it. To make something deterministic, implement it in <code>core/</code> or in the CLI and have the command call it.</li>
      </ul>

      <h2>Skill</h2>
      <p>A folder with a <code>SKILL.md</code>, following the open Agent Skills format: <code>name</code> equal to the folder name (lowercase, digits and hyphens, up to 64 characters), <code>description</code> of 80 to 1024 characters (it is what the tool uses to decide when to load it), explicit <code>allowed-tools</code>, and declared in <code>skills</code> of <code>.claude-plugin/plugin.json</code>. <code>fragua init --integracion &lt;key&gt;</code> copies the own skills and those generated from the commands of the chosen profile into that tool's folder; hooks only with <code>--con-hooks</code> in the tools that do not register them on their own (<a href="https://github.com/carlos060798/FORGE/blob/main/docs/ANFITRIONES.md">ANFITRIONES.md</a>). That an installed skill is really invoked in another tool <strong>has not been tried by hand</strong>.</p>

      <h2>Project hooks (<code>.sdd/hooks/</code>)</h2>
      <p>Shell scripts that run before or after a command. What they do and what they do <strong>not</strong> do, checked in the code:</p>
      <ul>
        <li>The command's text contains a line such as <code>[ -f ".sdd/hooks/antes_implementar.sh" ] &amp;&amp; bash .sdd/hooks/antes_implementar.sh</code>. <strong>What runs it is the coding tool, because the model follows the command.</strong> The engine (<code>fragua run</code>) does not run these hooks.</li>
        <li><strong>They cancel nothing.</strong> The line does not look at the exit code: a hook that ends with an error does not stop the command.</li>
        <li><strong>They receive no variables.</strong> If your hook needs the state, read it from <code>.sdd/estado.json</code>. Only <code>antes_cada_tarea.sh</code> and <code>despues_cada_tarea.sh</code> receive an argument: the task identifier.</li>
        <li>Names the commands look for: <code>antes_</code> and <code>despues_</code> of <code>constitucion</code>, <code>descubrir</code>, <code>especificar</code>, <code>planificar</code>, <code>tareas</code>, <code>implementar</code>, <code>cada_tarea</code> and <code>desplegar</code>; only <code>antes_</code>: <code>importar</code>; only <code>despues_</code>: <code>aclarar</code>, <code>analizar</code>, <code>canary</code>, <code>crear_app</code>, <code>crear_mcp</code>, <code>qa</code> and <code>retro</code>.</li>
      </ul>
      <p>If you need a real barrier before deploying, do not use a project hook: use a quality gate (<code>puertas:</code> in <code>sdd.config.yaml</code>), which the engine runs and on which the verdict depends.</p>

      <h2>Constitution</h2>
      <p><code>.sdd/memoria/constitucion.md</code> holds the project's rules and agents read it as context. Of everything you write there, <strong>the <code>post-write-conventions.js</code> hook only enforces two things by machine</strong>:</p>
      <table>
        <thead><tr><th>Rule</th><th>How to write it</th><th>What happens</th></tr></thead>
        <tbody>
          <tr><td>Maximum function length</td><td><code>longitud función máxima: 50</code>, <code>max function lines: 50</code> or <code>funciones ≤ 50 líneas</code></td><td><strong>It only warns</strong>: the write is not blocked</td></tr>
          <tr><td>Forbidden pattern</td><td><code>NUNCA: \`patrón\`</code>, <code>PROHIBIDO: \`patrón\`</code> or <code>NO USAR: \`patrón\`</code></td><td><strong>It blocks</strong> (exit code 2) if the written file contains that text, as is, as a substring</td></tr>
        </tbody>
      </table>
      <p>The <strong>minimum coverage</strong> is read by the hook but <strong>no code enforces it</strong>: if you need a threshold that holds, declare a quality gate whose command fails below the threshold. Any other sentence in the constitution is an instruction to the model, with no guarantee. An <strong>accepted</strong> ADR with a <code>## Patrones prohibidos</code> section is enforced on writing with the verified cycle (<a href="https://github.com/carlos060798/FORGE/blob/main/docs/GARANTIAS-Y-LIMITES.md">GARANTIAS-Y-LIMITES.md</a>, Spanish).</p>

      <h2>Model providers</h2>
      <p>The ones the code registers are <code>anthropic</code>, <code>openai</code> and compatibles, <code>ollama</code>, <code>gemini</code> (alias <code>google</code>) and <code>stub</code>, a test one. Gemini goes over HTTP, with no SDK, and has only been tried against a fake server. <code>suscripcion-claude</code> and <code>suscripcion-codex</code>, experimental, use your Claude Code or Codex session. To add one: <a href="https://github.com/carlos060798/FORGE/blob/main/docs/guia-anadir-proveedor.md">guia-anadir-proveedor.md</a> (Spanish).</p>

      <h2>Panel (<code>fragua ui</code>)</h2>
      <p>It serves static files from <code>ui/</code> and a read-only server. A new view: a file in <code>ui/src/</code>, a panel in <code>ui/index.html</code> and, if it needs data, a <code>GET</code> route on the server. Two rules: everything that comes from the project and goes into <code>innerHTML</code> passes through <code>ui/src/texto.js</code>, and the page does not allow programs written inside the HTML. The panel has no contract: it may change.</p>

      <h2>Practices that avoid problems</h2>
      <ul>
        <li><strong>Agents:</strong> minimal tools; if the agent does not write, it should not have <code>escribir</code> or <code>editar</code>. Describe the output format and where it is saved.</li>
        <li><strong>Commands:</strong> one responsibility per command; read and write in <code>.sdd/</code>; if it changes the pipeline stage, do it with <code>fragua step</code>, which is what checks the approval, and not by writing <code>pipeline_step</code> by hand.</li>
        <li><strong>Skills:</strong> no state between invocations; document what they receive and what they produce.</li>
        <li><strong>Everything:</strong> if you claim a capability in a document, there should be a test or a module that backs it.</li>
      </ul>
    `
    }
  },
  integraciones: {
    seccion: "extend",
    es: {
      titulo: "Integraciones MCP",
      html: `
      <h1>Integraciones MCP</h1>
      <p class="lead">Con qué servicios externos se puede conectar Fragua: su propio servidor MCP, los MCP de tu herramienta de código y las integraciones con GitHub, GitLab y Jira. Resume <a href="https://github.com/carlos060798/FORGE/blob/main/docs/INTEGRACIONES.md">INTEGRACIONES.md</a>, <a href="https://github.com/carlos060798/FORGE/blob/main/docs/integraciones-externas.md">integraciones-externas.md</a> y <a href="https://github.com/carlos060798/FORGE/blob/main/docs/servidor-mcp.md">servidor-mcp.md</a>.</p>

      <div class="callout warn">
        <p><strong>Todo probado solo contra dobles.</strong> Las integraciones con GitHub, GitLab y Jira están implementadas en código, <strong>apagadas por defecto</strong> y probadas solo contra servidores simulados; ninguna operación se ha ejecutado contra una cuenta real. Las skills <code>github-connect</code> y <code>vercel-deploy</code> se probaron con dobles, no contra los servicios, y sin probar en una herramienta real. Fragua es experimental: la 5.0.0-beta.4 (2026-12-31) es una beta pública experimental.</p>
      </div>

      <h2>Tres cosas distintas</h2>
      <table>
        <thead><tr><th>Qué</th><th>Qué es</th></tr></thead>
        <tbody>
          <tr><td>El servidor MCP de Fragua (<code>fragua mcp</code>)</td><td>Lo que Fragua <strong>ofrece</strong> a otra herramienta: sus herramientas de ciclo o de verificación</td></tr>
          <tr><td>Los MCP de tu herramienta (Vercel, GitHub, Figma)</td><td>Los que usa <strong>tu herramienta de código</strong> junto a Fragua. Fragua no tiene un comando dedicado para ellos: con el MCP instalado, se lo pides al asistente en la conversación</td></tr>
          <tr><td>Integraciones externas (<code>fragua integraciones</code>)</td><td>Lo que <strong>Fragua hace por su cuenta</strong> con GitHub, GitLab y Jira Cloud: traer una incidencia como tarea y devolver el resultado como comentario o solicitud de cambio en borrador</td></tr>
        </tbody>
      </table>

      <h2>El servidor MCP de Fragua</h2>
      <p><code>fragua mcp</code> arranca un servidor del protocolo MCP por entrada y salida estándar o, con <code>--transporte http</code>, por HTTP. No lo usa el propio ciclo, que llama directamente a las mismas funciones.</p>
      <table>
        <thead><tr><th>Perfil</th><th>Herramientas</th></tr></thead>
        <tbody>
          <tr><td><code>completo</code> (por defecto)</td><td><code>ejecutar_pruebas</code> (sin argumentos: ejecuta el comando que Fragua detecta, en el entorno aislado), <code>leer_archivo</code> (hasta 256 KB), <code>escribir_archivo</code> (hasta 1 MB, con respaldo; rol <code>implementacion</code> o <code>pruebas</code>) y <code>estado</code> (en qué paso está el cambio; solo lectura)</td></tr>
          <tr><td><code>verificacion</code></td><td>Solo <code>verificar</code>, sin lectura, escritura ni gasto. Con <code>demostrar_cambio: true</code> hace el examen de <code>fragua comprobar</code></td></tr>
          <tr><td><code>guardian</code></td><td>Solo <code>guardian_evaluar</code>: dice si el guardián permitiría o bloquearía una acción. Es <strong>consultivo</strong>, no una barrera</td></tr>
        </tbody>
      </table>
      <ul>
        <li>Se configura en el cliente, por ejemplo con Claude Code: <code>claude mcp add forge -- fragua mcp</code>. <code>fragua</code> debe estar instalado y en el <code>PATH</code>; si tu cliente no lo encuentra, usa <code>node</code> y la ruta de <code>cli/index.js</code>. Comprobado sin modelo con Gemini CLI 0.71.1 y Codex 0.172.0; falta una sesión con un modelo.</li>
        <li>Rechaza las mismas rutas que el ciclo (fuera del proyecto, <code>.git</code>, <code>.sdd</code>, <code>.claude</code>, <code>node_modules</code>, secretos, enlaces simbólicos) y no aplica cambios en dependencias o configuración que otras herramientas ejecutan solas: exigen revisión humana.</li>
        <li><code>ejecutar_pruebas</code> necesita <strong>Docker</strong>; sin Docker devuelve un error y no ejecuta nada en tu equipo. Solo una ejecución a la vez por proyecto, compartida con el ciclo.</li>
        <li>Exponerlo por HTTP fuera de la máquina exige un secreto de 32 caracteres o más en <code>FRAGUA_MCP_TOKEN</code> y un proxy TLS delante; sin OAuth.</li>
        <li>El interruptor <code>FRAGUA_MCP_CICLO=apagado</code> (o un valor no reconocido) hace que ninguna herramienta ejecute.</li>
      </ul>

      <h2>El veredicto en integración continua</h2>
      <p>Un flujo reutilizable de GitHub Actions (<code>.github/workflows/verificar-reutilizable.yml</code>) y una plantilla de GitLab CI (<code>templates/veredicto-fragua.yml</code>) ejecutan <code>fragua comprobar</code> sobre una solicitud de cambio, comparada con su base.</p>
      <ul>
        <li>En la beta.4 no basta con que las pruebas pasen: si no demuestran el cambio, sale en rojo. Con <code>demostrar: false</code> solo se ejecutan, como hasta la beta.3.</li>
        <li>Una solicitud que solo toca documentación da <code>no_aplicable</code> y código 0 si las pruebas pasan.</li>
        <li>Sin base con la que comparar, o con el historial recortado, termina con 1 sin ejecutar nada.</li>
        <li><strong>Nunca se ha ejecutado en GitHub ni en GitLab.</strong> Cómo se configura: <a href="https://github.com/carlos060798/FORGE/blob/main/docs/verificar-en-ci.md">verificar-en-ci.md</a>.</li>
      </ul>

      <h2>Los MCP de tu herramienta</h2>
      <ul>
        <li><strong>Vercel, GitHub:</strong> con su MCP instalado en tu herramienta, pídeselo al asistente en la conversación. Las skills <code>github-connect</code> y <code>vercel-deploy</code> muestran primero y publican tras confirmar, sin pisar <code>.sdd/</code>.</li>
        <li><strong>Figma:</strong> sin integración propia; se usa el MCP de Figma de tu herramienta. El servidor experimental del repositorio se retiró el 2026-12-04.</li>
        <li>Principios: las integraciones son siempre opcionales y Fragua funciona sin ningún MCP; los MCP gestionan la autenticación, Fragua no guarda tokens de ellos.</li>
      </ul>

      <h2>Integraciones externas: GitHub, GitLab y Jira</h2>
      <p>Una tarea puede <strong>nacer de una incidencia o ticket</strong> y su resultado puede <strong>volver como comentario o como solicitud de cambio en borrador</strong>, sin que ningún modelo vea una credencial ni disponga de una herramienta de red, y sin ningún cambio para quien no lo configure.</p>
      <h3>Qué hace</h3>
      <ul>
        <li><strong>Leer</strong> una incidencia (GitHub, GitLab) o un ticket (Jira Cloud): título, descripción, etiquetas y comentarios.</li>
        <li><strong>Comentar</strong>, con un marcador oculto para no duplicar.</li>
        <li><strong>Proponer un cambio</strong> como rama nueva con prefijo <code>forge/</code> y solicitud en <strong>borrador</strong> (GitHub y GitLab; en Jira, <code>proponer</code> se trata como <code>comentar</code>).</li>
        <li><strong>Crear en GitHub las incidencias de las historias</strong> de una especificación, sin duplicarlas.</li>
        <li><strong>Auditar</strong> cada operación (sin contenido ni credenciales) y cortar cuando se supera un tope por sesión y por proveedor.</li>
      </ul>
      <h3>Qué no hace</h3>
      <ul>
        <li>No está encendido: sin la sección <code>integraciones:</code>, o con todo <code>apagado</code>, no abre ninguna conexión nueva.</li>
        <li>No da herramientas de red, credenciales ni URL a ningún modelo. Toda operación corre en el proceso de Fragua.</li>
        <li>No fusiona, aprueba, cierra, reabre, asigna, cambia de estado ni borra nada en ninguna plataforma, ni escribe en ramas existentes o protegidas.</li>
        <li>No admite Jira Data Center, Bitbucket, Azure DevOps ni Linear; no recibe eventos ni hace OAuth interactivo; no es un cliente MCP.</li>
        <li><strong>No detecta inyección de instrucciones.</strong> El texto de la plataforma se trata como dato por estructura (delimitado, acotado, sin autoridad sobre reglas, topes ni herramientas).</li>
      </ul>
      <h3>Configuración y modos</h3>
      <p>Sección <code>integraciones:</code> de <code>.sdd/sdd.config.yaml</code>, con claves planas y exactamente dos espacios de sangría; una clave mal sangrada, repetida, sin valor o desconocida es un error que impide empezar. Por proveedor: <code>&lt;proveedor&gt;_modo</code> (<code>apagado</code>, <code>solo_lectura</code>, <code>comentar</code>, <code>proponer</code>), <code>&lt;proveedor&gt;_token_env</code> (el <strong>nombre</strong> de la variable de entorno, nunca el token; empieza por <code>FRAGUA_</code> o <code>FORGE_</code>) y <code>&lt;proveedor&gt;_destinos</code> (lista cerrada, sin comodines). Además <code>gitlab_host</code>, <code>jira_sitio</code>, <code>jira_usuario_env</code>, <code>jira_token_tipo</code> y <code>topes_operaciones_por_sesion</code> (por defecto 20).</p>
      <table>
        <thead><tr><th>Modo</th><th>Leer</th><th>Comentar</th><th>Proponer cambio</th></tr></thead>
        <tbody>
          <tr><td><code>apagado</code> (por defecto)</td><td>No</td><td>No</td><td>No</td></tr>
          <tr><td><code>solo_lectura</code></td><td>Sí</td><td>No</td><td>No</td></tr>
          <tr><td><code>comentar</code></td><td>Sí</td><td>Sí</td><td>No</td></tr>
          <tr><td><code>proponer</code></td><td>Sí</td><td>Sí</td><td>Sí (rama <code>forge/…</code> y solicitud en borrador)</td></tr>
        </tbody>
      </table>
      <p><strong>El modo de escritura se concede en el entorno de quien ejecuta, no en el proyecto:</strong> <code>comentar</code> y <code>proponer</code> en el archivo son una petición; solo valen si en tu entorno defines <code>FRAGUA_INTEGRACIONES_ESCRITURA</code> con los proveedores. Un GitLab autoalojado o un sitio de Jira solo reciben credenciales si lo autorizas tú en <code>FRAGUA_INTEGRACIONES_HOSTS</code>. <code>FRAGUA_INTEGRACIONES=apagado</code> detiene toda operación posterior, pero no cancela una petición que ya salió.</p>
      <h3>Flujo: leer, ciclo, publicar, aprobar</h3>
      <pre><code class="text">fragua integraciones leer github org/repo#123
fragua run --tasks .sdd/integraciones/entrada/&lt;id&gt;.tareas.json
fragua integraciones publicar &lt;id&gt; --tipo comentario|propuesta
fragua integraciones aprobar &lt;id&gt; --huella &lt;huella&gt;</code></pre>
      <p><code>publicar</code> arma la publicación desde el estado del ciclo y la deja pendiente con vista previa; no escribe en la plataforma. <strong>Toda escritura exige un paso de aprobación con la huella de lo mostrado.</strong> Fragua no comprueba quién teclea la orden: en una herramienta con hooks, el guardián intenta impedir que el agente apruebe una publicación o encienda el interruptor (es una red de seguridad, no un límite; se le vio bloquear en sesiones sin interfaz, no en una interactiva), y sin hooks, o por una forma indirecta, no hay quien lo impida. Las historias de una especificación (solo GitHub) siguen el mismo paso: <code>fragua integraciones historias</code> simula, con <code>--preparar</code> deja las que faltan pendientes, y se crean con <code>aprobar</code>.</p>
      <h3>Límites</h3>
      <ul>
        <li><strong>Nada probado contra una plataforma real.</strong> Los servidores falsos siguen ejemplos inventados, no capturas. Hay pruebas opt-in con cuentas reales escritas y no ejecutadas.</li>
        <li>El cliente valida el nombre del host, no la dirección a la que resuelve. Solo HTTPS, host en la lista, una redirección como mucho, y se rechazan <code>localhost</code>, IP literales y puertos distintos de 443.</li>
        <li>No demuestra que el token tenga el mínimo alcance en GitHub ni en Jira.</li>
        <li>El contador de operaciones es un archivo de anexado sin candado: dos procesos a la vez pueden pasarse del tope por una unidad.</li>
        <li>Un revisor que apruebe sin leer anula la barrera; la vista previa y el borrador la reducen, no la eliminan.</li>
        <li>Sin revisión independiente de seguridad de este módulo todavía.</li>
      </ul>
      <p>Más: <a href="https://github.com/carlos060798/FORGE/blob/main/docs/integraciones-externas.md">integraciones-externas.md</a> · <a href="https://github.com/carlos060798/FORGE/blob/main/docs/servidor-mcp.md">servidor-mcp.md</a> · <a href="https://github.com/carlos060798/FORGE/blob/main/docs/PROBLEMAS-CONOCIDOS.md">PROBLEMAS-CONOCIDOS.md</a>.</p>
    `
    },
    en: {
      titulo: "MCP Integrations",
      html: `
      <h1>MCP Integrations</h1>
      <p class="lead">Which external services Fragua can connect with: its own MCP server, the MCPs of your coding tool and the integrations with GitHub, GitLab and Jira. It summarizes <a href="https://github.com/carlos060798/FORGE/blob/main/docs/INTEGRACIONES.md">INTEGRACIONES.md</a>, <a href="https://github.com/carlos060798/FORGE/blob/main/docs/integraciones-externas.md">integraciones-externas.md</a> and <a href="https://github.com/carlos060798/FORGE/blob/main/docs/servidor-mcp.md">servidor-mcp.md</a> (Spanish).</p>

      <div class="callout warn">
        <p><strong>Everything tested only against doubles.</strong> The GitHub, GitLab and Jira integrations are implemented in code, <strong>off by default</strong> and tested only against simulated servers; no operation has been run against a real account. The <code>github-connect</code> and <code>vercel-deploy</code> skills were tested with doubles, not against the services, and not in a real tool. Fragua is experimental: 5.0.0-beta.4 (2026-12-31) is a public experimental beta.</p>
      </div>

      <h2>Three different things</h2>
      <table>
        <thead><tr><th>What</th><th>What it is</th></tr></thead>
        <tbody>
          <tr><td>Fragua's MCP server (<code>fragua mcp</code>)</td><td>What Fragua <strong>offers</strong> to another tool: its cycle or verification tools</td></tr>
          <tr><td>Your tool's MCPs (Vercel, GitHub, Figma)</td><td>The ones <strong>your coding tool</strong> uses alongside Fragua. Fragua has no dedicated command for them: with the MCP installed, you ask the assistant in the conversation</td></tr>
          <tr><td>External integrations (<code>fragua integraciones</code>)</td><td>What <strong>Fragua does on its own</strong> with GitHub, GitLab and Jira Cloud: bring in an issue as a task and send the result back as a comment or a draft change request</td></tr>
        </tbody>
      </table>

      <h2>Fragua's MCP server</h2>
      <p><code>fragua mcp</code> starts an MCP protocol server over standard input and output or, with <code>--transporte http</code>, over HTTP. The cycle itself does not use it: it calls the same functions directly.</p>
      <table>
        <thead><tr><th>Profile</th><th>Tools</th></tr></thead>
        <tbody>
          <tr><td><code>completo</code> (default)</td><td><code>ejecutar_pruebas</code> (no arguments: runs the command Fragua detects, in the isolated environment), <code>leer_archivo</code> (up to 256 KB), <code>escribir_archivo</code> (up to 1 MB, with a backup; role <code>implementacion</code> or <code>pruebas</code>) and <code>estado</code> (which step the change is at; read-only)</td></tr>
          <tr><td><code>verificacion</code></td><td>Only <code>verificar</code>, with no reading, writing or spending. With <code>demostrar_cambio: true</code> it runs the same check as <code>fragua comprobar</code></td></tr>
          <tr><td><code>guardian</code></td><td>Only <code>guardian_evaluar</code>: says whether the guardian would allow or block an action. It is <strong>advisory</strong>, not a barrier</td></tr>
        </tbody>
      </table>
      <ul>
        <li>It is configured in the client, for example with Claude Code: <code>claude mcp add forge -- fragua mcp</code>. <code>fragua</code> must be installed and on the <code>PATH</code>; if your client cannot find it, use <code>node</code> and the path of <code>cli/index.js</code>. Checked without a model with Gemini CLI 0.71.1 and Codex 0.172.0; a session with a model is missing.</li>
        <li>It rejects the same paths as the cycle (outside the project, <code>.git</code>, <code>.sdd</code>, <code>.claude</code>, <code>node_modules</code>, secrets, symbolic links) and does not apply changes to dependencies or configuration that other tools run on their own: they require human review.</li>
        <li><code>ejecutar_pruebas</code> needs <strong>Docker</strong>; without Docker it returns an error and runs nothing on your computer. Only one run at a time per project, shared with the cycle.</li>
        <li>Exposing it over HTTP beyond the machine requires a secret of 32 characters or more in <code>FRAGUA_MCP_TOKEN</code> and a TLS proxy in front; no OAuth.</li>
        <li>The <code>FRAGUA_MCP_CICLO=apagado</code> switch (or an unrecognized value) makes every tool refuse to run.</li>
      </ul>

      <h2>The verdict in continuous integration</h2>
      <p>A reusable GitHub Actions workflow (<code>.github/workflows/verificar-reutilizable.yml</code>) and a GitLab CI template (<code>templates/veredicto-fragua.yml</code>) run <code>fragua comprobar</code> on a change request, compared with its base.</p>
      <ul>
        <li>In beta.4 it is not enough for the tests to pass: if they do not prove the change, it comes out red. With <code>demostrar: false</code> they are only run, as up to beta.3.</li>
        <li>A request that only touches documentation gives <code>no_aplicable</code> and code 0 if the tests pass.</li>
        <li>With no base to compare against, or with a truncated history, it ends with 1 without running anything.</li>
        <li><strong>It has never run on GitHub or GitLab.</strong> How to set it up: <a href="https://github.com/carlos060798/FORGE/blob/main/docs/verificar-en-ci.md">verificar-en-ci.md</a> (Spanish).</li>
      </ul>

      <h2>Your tool's MCPs</h2>
      <ul>
        <li><strong>Vercel, GitHub:</strong> with their MCP installed in your tool, ask the assistant in the conversation. The <code>github-connect</code> and <code>vercel-deploy</code> skills show first and publish after confirmation, without overwriting <code>.sdd/</code>.</li>
        <li><strong>Figma:</strong> no integration of its own; your tool's Figma MCP is used. The repository's experimental server was removed on 2026-12-04.</li>
        <li>Principles: integrations are always optional and Fragua works without any MCP; the MCPs handle authentication, Fragua stores no tokens for them.</li>
      </ul>

      <h2>External integrations: GitHub, GitLab and Jira</h2>
      <p>A task can <strong>be born from an issue or ticket</strong> and its result can <strong>go back as a comment or a draft change request</strong>, without any model seeing a credential or having a network tool, and with no change for whoever does not configure it.</p>
      <h3>What it does</h3>
      <ul>
        <li><strong>Read</strong> an issue (GitHub, GitLab) or a ticket (Jira Cloud): title, description, labels and comments.</li>
        <li><strong>Comment</strong>, with a hidden marker to avoid duplicates.</li>
        <li><strong>Propose a change</strong> as a new branch with the <code>forge/</code> prefix and a <strong>draft</strong> request (GitHub and GitLab; in Jira, <code>proponer</code> is treated as <code>comentar</code>).</li>
        <li><strong>Create the issues for a specification's stories on GitHub</strong>, without duplicating them.</li>
        <li><strong>Audit</strong> each operation (with no content or credentials) and cut off when a cap per session and per provider is exceeded.</li>
      </ul>
      <h3>What it does not do</h3>
      <ul>
        <li>It is not switched on: without the <code>integraciones:</code> section, or with everything <code>apagado</code>, it opens no new connection.</li>
        <li>It gives no network tools, credentials or URLs to any model. Every operation runs in Fragua's own process.</li>
        <li>It does not merge, approve, close, reopen, assign, change state or delete anything on any platform, nor write to existing or protected branches.</li>
        <li>It does not support Jira Data Center, Bitbucket, Azure DevOps or Linear; it receives no events and does no interactive OAuth; it is not an MCP client.</li>
        <li><strong>It does not detect prompt injection.</strong> The platform's text is treated as data by structure (delimited, bounded, with no authority over rules, caps or tools).</li>
      </ul>
      <h3>Configuration and modes</h3>
      <p>The <code>integraciones:</code> section of <code>.sdd/sdd.config.yaml</code>, with flat keys and exactly two spaces of indentation; a badly indented, repeated, valueless or unknown key is an error that prevents starting. Per provider: <code>&lt;provider&gt;_modo</code> (<code>apagado</code>, <code>solo_lectura</code>, <code>comentar</code>, <code>proponer</code>), <code>&lt;provider&gt;_token_env</code> (the <strong>name</strong> of the environment variable, never the token; starts with <code>FRAGUA_</code> or <code>FORGE_</code>) and <code>&lt;provider&gt;_destinos</code> (closed list, no wildcards). Also <code>gitlab_host</code>, <code>jira_sitio</code>, <code>jira_usuario_env</code>, <code>jira_token_tipo</code> and <code>topes_operaciones_por_sesion</code> (20 by default).</p>
      <table>
        <thead><tr><th>Mode</th><th>Read</th><th>Comment</th><th>Propose change</th></tr></thead>
        <tbody>
          <tr><td><code>apagado</code> (default)</td><td>No</td><td>No</td><td>No</td></tr>
          <tr><td><code>solo_lectura</code></td><td>Yes</td><td>No</td><td>No</td></tr>
          <tr><td><code>comentar</code></td><td>Yes</td><td>Yes</td><td>No</td></tr>
          <tr><td><code>proponer</code></td><td>Yes</td><td>Yes</td><td>Yes (<code>forge/…</code> branch and draft request)</td></tr>
        </tbody>
      </table>
      <p><strong>Write mode is granted in the environment of whoever runs it, not in the project:</strong> <code>comentar</code> and <code>proponer</code> in the file are a request; they only count if you define <code>FRAGUA_INTEGRACIONES_ESCRITURA</code> with the providers in your environment. A self-hosted GitLab or a Jira site only receives credentials if you authorize it in <code>FRAGUA_INTEGRACIONES_HOSTS</code>. <code>FRAGUA_INTEGRACIONES=apagado</code> stops every later operation, but does not cancel a request that already went out.</p>
      <h3>Flow: read, cycle, publish, approve</h3>
      <pre><code class="text">fragua integraciones leer github org/repo#123
fragua run --tasks .sdd/integraciones/entrada/&lt;id&gt;.tareas.json
fragua integraciones publicar &lt;id&gt; --tipo comentario|propuesta
fragua integraciones aprobar &lt;id&gt; --huella &lt;huella&gt;</code></pre>
      <p><code>publicar</code> builds the publication from the cycle's state and leaves it pending with a preview; it does not write to the platform. <strong>Every write requires an approval step with the fingerprint of what was shown.</strong> Fragua does not check who types the command: in a tool with hooks, the guardian tries to stop the agent from approving a publication or switching the switch on (it is a safety net, not a boundary; it was seen blocking in sessions without an interface, not in an interactive one), and without hooks, or through an indirect route, nothing stops it. A specification's stories (GitHub only) follow the same step: <code>fragua integraciones historias</code> simulates, with <code>--preparar</code> it leaves the missing ones pending, and they are created with <code>aprobar</code>.</p>
      <h3>Limits</h3>
      <ul>
        <li><strong>Nothing tested against a real platform.</strong> The fake servers follow invented examples, not captures. Opt-in tests with real accounts are written and not run.</li>
        <li>The client validates the host name, not the address it resolves to. Only HTTPS, host on the list, at most one redirect, and <code>localhost</code>, literal IPs and ports other than 443 are rejected.</li>
        <li>It does not prove the token has the minimum scope on GitHub or Jira.</li>
        <li>The operations counter is an append-only file with no lock: two processes at once can exceed the cap by one.</li>
        <li>A reviewer who approves without reading defeats the barrier; the preview and the draft reduce the risk, they do not remove it.</li>
        <li>No independent security review of this module yet.</li>
      </ul>
      <p>More: <a href="https://github.com/carlos060798/FORGE/blob/main/docs/integraciones-externas.md">integraciones-externas.md</a> · <a href="https://github.com/carlos060798/FORGE/blob/main/docs/servidor-mcp.md">servidor-mcp.md</a> · <a href="https://github.com/carlos060798/FORGE/blob/main/docs/PROBLEMAS-CONOCIDOS.md">PROBLEMAS-CONOCIDOS.md</a> (Spanish).</p>
    `
    }
  },
  recomendaciones: {
    seccion: "extend",
    es: {
      titulo: "Recomendaciones",
      html: `
      <h1>Recomendaciones</h1>
      <p class="lead">Por dónde empezar y qué falta por hacer, ordenado como lo ordena el proyecto. Resume <a href="https://github.com/carlos060798/FORGE/blob/main/docs/0-INDICE.md">0-INDICE.md</a>, <a href="https://github.com/carlos060798/FORGE/blob/main/docs/roadmap.md">roadmap.md</a> y <a href="https://github.com/carlos060798/FORGE/blob/main/docs/PLAN-DE-MEJORAS.md">PLAN-DE-MEJORAS.md</a>. Si algo difiere de <a href="https://github.com/carlos060798/FORGE/blob/main/docs/ESTADO-ACTUAL.md">ESTADO-ACTUAL.md</a>, manda ese documento.</p>

      <div class="callout warn">
        <p><strong>Fragua es experimental.</strong> Es una beta pública experimental (5.0.0-beta.4, del 2026-12-31) mantenida por una sola persona, sin soporte garantizado. Las órdenes, los archivos y los formatos pueden cambiar de una versión a la siguiente. No la uses en producción ni sobre código que no tengas guardado en otro sitio. La hoja de ruta es una lista de intenciones, <strong>sin fechas ni promesas</strong>.</p>
      </div>

      <h2>Cómo empezar: la ruta recomendada</h2>
      <p>Cinco documentos, en este orden; el resto es referencia.</p>
      <ol>
        <li><a href="https://github.com/carlos060798/FORGE/blob/main/docs/QUE-ES-FRAGUA.md">QUE-ES-FRAGUA.md</a>: la idea, dónde corren las pruebas y lo que hace y no hace.</li>
        <li><a href="https://github.com/carlos060798/FORGE/blob/main/docs/PROBAR-EN-5-MINUTOS.md">PROBAR-EN-5-MINUTOS.md</a>: probar Fragua sin clave, sin gasto y sin Docker, y contar qué te pasó.</li>
        <li><a href="https://github.com/carlos060798/FORGE/blob/main/docs/QUIERO-CREAR-ALGO.md">Quiero crear algo</a>: la puerta de quien no programa y quiere una página web sencilla.</li>
        <li><a href="https://github.com/carlos060798/FORGE/blob/main/docs/QUIERO-INTEGRARLO-EN-MI-EQUIPO.md">Quiero integrarlo en mi equipo</a>: la puerta de quien programa.</li>
        <li><a href="https://github.com/carlos060798/FORGE/blob/main/docs/PRIMEROS-15-MINUTOS.md">PRIMEROS-15-MINUTOS.md</a>: de la instalación a la primera tarea con un modelo real, con los datos que escribe Fragua y cómo se quitan.</li>
      </ol>
      <p>Con ejemplos completos, según lo que quieras hacer: <a href="https://github.com/carlos060798/FORGE/blob/main/docs/CASOS-DE-USO.md">CASOS-DE-USO.md</a>.</p>
      <p>Dentro de este sitio, la <a href="#planes-uso">guía de planes de uso</a> ayuda a elegir el camino y <a href="#capacidades">Capacidades</a> dice qué hace y qué no.</p>

      <h2>Qué está probado y qué no</h2>
      <p>Lo probado con pruebas automáticas lo está casi todo solo en <strong>Windows 11</strong>: la instalación, el diagnóstico del entorno, que no se pase de la especificación al plan sin aprobación y el recorrido completo con un <strong>proveedor de pruebas</strong> que responde con un guion fijo, no con un modelo.</p>
      <table>
        <thead><tr><th>Asunto</th><th>Estado</th></tr></thead>
        <tbody>
          <tr><td>Un <strong>modelo real</strong></td><td>No se ha medido ninguno: ni tasa de éxito, ni tiempo, ni gasto contrastado con una factura</td></tr>
          <tr><td>Linux</td><td>Experimental. Las pruebas automáticas se pasaron en un contenedor, sin Docker dentro; no se ha usado de verdad</td></tr>
          <tr><td>macOS</td><td>Sin probar</td></tr>
          <tr><td>Herramientas de código distintas de Claude Code</td><td>Ninguna probada de principio a fin con un modelo</td></tr>
          <tr><td>GitHub, GitLab y Jira</td><td>Solo contra servicios simulados; ninguna cuenta real</td></tr>
          <tr><td>Camino para quien no programa</td><td>No se ha probado con personas</td></tr>
          <tr><td>Revisión independiente</td><td>No la hay para esta beta</td></tr>
          <tr><td>Publicación en npm</td><td>La versión que describe este sitio es la 5.0.0-beta.4 (2026-12-31). Repite <code>npm view fragua version</code> el día que quieras instalarla</td></tr>
          <tr><td>Equipos de varias personas</td><td>No hay funciones de equipo</td></tr>
        </tbody>
      </table>

      <h2>Qué se está haciendo, por orden</h2>
      <h3>Plan «marco mínimo viable para el desarrollador individual»</h3>
      <ol>
        <li><strong>CI verde en Linux y Windows (en curso).</strong> Hay trabajos de integración continua escritos. Falta comprobar la CI de GitHub en Linux sobre los commits de la beta; leer sus registros exige la sesión del dueño.</li>
        <li><strong>Puerta de entrada corta (en curso).</strong> Perfil de instalación <code>esencial</code>, preajuste <code>lean</code> por defecto y un «Siguiente paso» en el diagnóstico. Falta medir con personas cuánto se tarda: el objetivo es 15 minutos y nunca se ha medido.</li>
        <li><strong>Beta publicada con la etiqueta <code>beta</code>.</strong> Este sitio describe la 5.0.0-beta.4. Publicar y anunciar son pasos del dueño. La beta sale con una brecha declarada: no existe un conjunto de tareas reales con su tasa de éxito ni la comparación del gasto calculado con el facturado.</li>
        <li><strong>Uso real (planificado).</strong> Usar Fragua en proyectos reales, anotar tiempo, gasto y fallos con datos y publicar los resultados sean cuales sean. Hay una <a href="https://github.com/carlos060798/FORGE/blob/main/docs/uso-real/PLANTILLA.md">plantilla de registro</a>.</li>
      </ol>
      <h3>Agnosticismo del anfitrión (en curso, sin destinos nuevos)</h3>
      <p>La lista de herramientas de destino está congelada: lo que queda abierto es probar las que ya hay, cada una a mano, y probar el proveedor Gemini con una clave real (hoy solo contra un servidor falso). Estado real en <a href="#componentes">Componentes</a> y en <a href="https://github.com/carlos060798/FORGE/blob/main/docs/ANFITRIONES.md">ANFITRIONES.md</a>.</p>

      <h2>Visión posterior</h2>
      <p>Nada de esto empieza antes de cerrar lo anterior, salvo que el dueño decida otra cosa.</p>
      <table>
        <thead><tr><th>Línea</th><th>Estado</th></tr></thead>
        <tbody>
          <tr><td>Equipos pequeños y ciclo en integración continua</td><td>Planificado: solo especificación en borrador; necesita decisión del dueño. Lo que ya existe es el <a href="#integraciones">veredicto</a>, sin ejecutar en GitHub ni GitLab</td></tr>
          <tr><td>Aislamiento opcional (nivel base sin Docker)</td><td>Necesita decisión del dueño: cambia una garantía. Esa especificación no está implementada; hoy se elige con <code>pruebas_en: equipo</code> o, al comprobar, <code>--sin-aislar</code></td></tr>
          <tr><td>Ciclo desde otros anfitriones por MCP</td><td>En curso: solo <code>verificar</code> por MCP, sin gasto, está implementado</td></tr>
          <tr><td>Varios proveedores de modelos</td><td>En curso: batería de conformidad con servidores falsos; sin probar con un modelo real en OpenAI, Ollama y Gemini</td></tr>
          <tr><td>Integraciones con GitHub, GitLab y Jira</td><td>En curso; no probado con cuentas reales (<a href="#integraciones">Integraciones</a>)</td></tr>
          <tr><td>Despliegue con aprobación</td><td>Planificado: solo especificación</td></tr>
        </tbody>
      </table>
      <p>Ideas sin fecha, no verificadas contra el código actual y que son intenciones, no compromisos: elegir el modelo por complejidad de la tarea, análisis incremental en proyectos grandes, índice persistente de decisiones, marketplace de plantillas, embeddings locales para la memoria, modo headless completo y carga en caliente de plugins.</p>

      <h2>Lo que Fragua no hará</h2>
      <ul>
        <li>Añadir proveedores a medida sin pasar la batería de conformidad.</li>
        <li>Ofrecer una interfaz de terminal propia: la interfaz de referencia es Claude Code.</li>
        <li>Incluir un ORM o un cliente de base de datos propios.</li>
        <li>Usar WebSockets en el panel: el flujo es unidireccional y SSE basta.</li>
      </ul>

      <h2>Cómo influir</h2>
      <ul>
        <li>Cuenta cómo te fue en el <a href="https://github.com/carlos060798/FORGE/issues/new?template=review_beta.md">formulario de opinión</a> (cuenta de GitHub; lo que escribas es público; vale en español o inglés).</li>
        <li><strong>Un fallo de seguridad no va en el formulario ni en ningún sitio público:</strong> sigue <a href="https://github.com/carlos060798/FORGE/blob/main/SECURITY.md">SECURITY.md</a>.</li>
        <li>Para contribuir, mira <a href="https://github.com/carlos060798/FORGE/blob/main/CONTRIBUTING.md">CONTRIBUTING.md</a>; para pedir ayuda, <a href="https://github.com/carlos060798/FORGE/blob/main/SUPPORT.md">SUPPORT.md</a>.</li>
        <li>Las prioridades las fija el dueño y no hay plazos. Lo que más ayuda saber: si lograste instalarlo y dónde te atascaste, qué esperabas que hiciera y no hace, y, si usaste un modelo real, qué tarea, qué pasó y cuánto marcó tu factura.</li>
      </ul>
    `
    },
    en: {
      titulo: "Recommendations",
      html: `
      <h1>Recommendations</h1>
      <p class="lead">Where to start and what is still to do, ordered the way the project orders it. It summarizes <a href="https://github.com/carlos060798/FORGE/blob/main/docs/0-INDICE.md">0-INDICE.md</a>, <a href="https://github.com/carlos060798/FORGE/blob/main/docs/roadmap.md">roadmap.md</a> and <a href="https://github.com/carlos060798/FORGE/blob/main/docs/PLAN-DE-MEJORAS.md">PLAN-DE-MEJORAS.md</a> (Spanish). If anything differs from <a href="https://github.com/carlos060798/FORGE/blob/main/docs/ESTADO-ACTUAL.md">ESTADO-ACTUAL.md</a>, that document prevails.</p>

      <div class="callout warn">
        <p><strong>Fragua is experimental.</strong> It is a public experimental beta (5.0.0-beta.4, 2026-12-31) maintained by one person, with no guaranteed support. Commands, files and formats may change from one version to the next. Do not use it in production or on code you have not saved elsewhere. The roadmap is a list of intentions, <strong>with no dates or promises</strong>.</p>
      </div>

      <h2>How to start: the recommended route</h2>
      <p>Five documents, in this order; everything else is reference (all in Spanish).</p>
      <ol>
        <li><a href="https://github.com/carlos060798/FORGE/blob/main/docs/QUE-ES-FRAGUA.md">QUE-ES-FRAGUA.md</a>: the idea, where tests run, and what it does and does not do.</li>
        <li><a href="https://github.com/carlos060798/FORGE/blob/main/docs/PROBAR-EN-5-MINUTOS.md">PROBAR-EN-5-MINUTOS.md</a>: try Fragua with no key, no spending and no Docker, and tell us what happened.</li>
        <li><a href="https://github.com/carlos060798/FORGE/blob/main/docs/QUIERO-CREAR-ALGO.md">Quiero crear algo</a> (I want to create something): the door for people who do not program and want a simple web page.</li>
        <li><a href="https://github.com/carlos060798/FORGE/blob/main/docs/QUIERO-INTEGRARLO-EN-MI-EQUIPO.md">Quiero integrarlo en mi equipo</a> (I want to bring it into my team): the door for people who program.</li>
        <li><a href="https://github.com/carlos060798/FORGE/blob/main/docs/PRIMEROS-15-MINUTOS.md">PRIMEROS-15-MINUTOS.md</a>: from installation to the first task with a real model, including what data Fragua writes and how to remove it.</li>
      </ol>
      <p>With complete examples, by what you want to do: <a href="https://github.com/carlos060798/FORGE/blob/main/docs/CASOS-DE-USO.md">CASOS-DE-USO.md</a>.</p>
      <p>Inside this site, the <a href="#planes-uso">usage plans guide</a> helps you pick a path and <a href="#capacidades">Capabilities</a> says what it does and does not do.</p>

      <h2>What is tested and what is not</h2>
      <p>Most of what is tested by automated tests was only run on <strong>Windows 11</strong>: installation, the environment check, no move from specification to plan without approval, and the full run with a <strong>test provider</strong> that answers with a fixed script, not with a model.</p>
      <table>
        <thead><tr><th>Topic</th><th>Status</th></tr></thead>
        <tbody>
          <tr><td>A <strong>real model</strong></td><td>None has been measured: no success rate, no time, no cost checked against an invoice</td></tr>
          <tr><td>Linux</td><td>Experimental. The automated tests passed in a container, without Docker inside; it has not been used for real</td></tr>
          <tr><td>macOS</td><td>Untested</td></tr>
          <tr><td>Coding tools other than Claude Code</td><td>None tested end to end with a model</td></tr>
          <tr><td>GitHub, GitLab and Jira</td><td>Only against simulated services; no real account</td></tr>
          <tr><td>Path for people who do not program</td><td>Not tested with people</td></tr>
          <tr><td>Independent review</td><td>There is none for this beta</td></tr>
          <tr><td>npm publication</td><td>This site describes 5.0.0-beta.4 (2026-12-31). Repeat <code>npm view fragua version</code> the day you want to install it</td></tr>
          <tr><td>Multi-person teams</td><td>No team features</td></tr>
        </tbody>
      </table>

      <h2>What is being done, in order</h2>
      <h3>Plan: "minimum viable framework for the individual developer"</h3>
      <ol>
        <li><strong>Green CI on Linux and Windows (in progress).</strong> Continuous-integration jobs are written. What is missing is checking GitHub's CI on Linux over the beta commits; reading its logs needs the owner's session.</li>
        <li><strong>Short entry door (in progress).</strong> The <code>esencial</code> install profile, the <code>lean</code> preset by default and a "next step" in the diagnosis. What is missing is measuring with people how long it takes: the goal is 15 minutes and it has never been measured.</li>
        <li><strong>Beta published with the <code>beta</code> tag.</strong> This site describes 5.0.0-beta.4. Publishing and announcing are the owner's steps. The beta goes out with a declared gap: there is no set of real tasks with its success rate, nor a comparison of estimated against billed cost.</li>
        <li><strong>Real use (planned).</strong> Use Fragua on real projects, record time, cost and failures with data, and publish the results whatever they are. There is a <a href="https://github.com/carlos060798/FORGE/blob/main/docs/uso-real/PLANTILLA.md">logging template</a>.</li>
      </ol>
      <h3>Host agnosticism (in progress, no new targets)</h3>
      <p>The list of target tools is frozen: what remains open is testing the existing ones, each by hand, and testing the Gemini provider with a real key (today only against a fake server). Real status in <a href="#componentes">Components</a> and in <a href="https://github.com/carlos060798/FORGE/blob/main/docs/ANFITRIONES.md">ANFITRIONES.md</a> (Spanish).</p>

      <h2>Later vision</h2>
      <p>None of this starts before the above is closed, unless the owner decides otherwise.</p>
      <table>
        <thead><tr><th>Line</th><th>Status</th></tr></thead>
        <tbody>
          <tr><td>Small teams and the cycle in continuous integration</td><td>Planned: specification only, in draft; needs an owner decision. What already exists is the <a href="#integraciones">verdict</a>, not yet run on GitHub or GitLab</td></tr>
          <tr><td>Optional isolation (a base level without Docker)</td><td>Needs an owner decision: it changes a guarantee. That specification is not implemented; today you choose with <code>pruebas_en: equipo</code> or, when checking, <code>--sin-aislar</code></td></tr>
          <tr><td>The cycle from other hosts over MCP</td><td>In progress: only <code>verificar</code> over MCP, with no spending, is implemented</td></tr>
          <tr><td>Several model providers</td><td>In progress: a conformance suite with fake servers; not tried with a real model on OpenAI, Ollama and Gemini</td></tr>
          <tr><td>GitHub, GitLab and Jira integrations</td><td>In progress; not tested with real accounts (<a href="#integraciones">Integrations</a>)</td></tr>
          <tr><td>Deployment with approval</td><td>Planned: specification only</td></tr>
        </tbody>
      </table>
      <p>Ideas with no date, not re-verified against current code and intentions, not commitments: choosing the model by task complexity, incremental analysis on large projects, a persistent index of decisions, a template marketplace, local embeddings for memory, a full headless mode and hot-loading plugins.</p>

      <h2>What Fragua will not do</h2>
      <ul>
        <li>Add custom providers without passing the conformance suite.</li>
        <li>Offer a terminal interface of its own: the reference interface is Claude Code.</li>
        <li>Include its own ORM or database client.</li>
        <li>Use WebSockets in the panel: the flow is one-way and SSE is enough.</li>
      </ul>

      <h2>How to influence it</h2>
      <ul>
        <li>Tell us how it went in the <a href="https://github.com/carlos060798/FORGE/issues/new?template=review_beta.md">feedback form</a> (GitHub account needed; what you write is public; Spanish or English).</li>
        <li><strong>A security flaw does not go in the form or anywhere public:</strong> follow <a href="https://github.com/carlos060798/FORGE/blob/main/SECURITY.md">SECURITY.md</a>.</li>
        <li>To contribute, see <a href="https://github.com/carlos060798/FORGE/blob/main/CONTRIBUTING.md">CONTRIBUTING.md</a>; to ask for help, <a href="https://github.com/carlos060798/FORGE/blob/main/SUPPORT.md">SUPPORT.md</a>.</li>
        <li>Priorities are set by the owner and there are no deadlines. What helps most: whether you managed to install it and where you got stuck, what you expected it to do and it does not, and, if you used a real model, which task, what happened and what your bill showed.</li>
      </ul>
    `
    }
  }
};
