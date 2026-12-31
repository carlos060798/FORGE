// @ts-check
/**
 * plan-de-reanudacion.js — Qué hace `fragua resume` con cada tarea (spec 2026-12-23-identidad-y-dependencias, CA-001-05).
 *
 * El estado de una tarea sale de varias fuentes (lo que anotó el motor, la lista del proyecto, las tareas de la sesión y sus puntos
 * de guardado). Cuando cada parte del código las combinaba por su cuenta se contradecían: tareas pedidas que no se atendían, decisiones
 * que no hacían nada. Aquí se decide una sola vez, sin leer disco, reloj ni entorno, para poder probarlo caso a caso.
 */

/**
 * @typedef {'revision'|'a_medias'|'otra_sesion'|null} Punto  dónde está su punto de guardado: en la sesión actual y esperando decisión,
 *   en la actual pero sin llegar a pedirla, en una sesión anterior, o en ninguna
 * @typedef {{ id: string, estado: string, motivo?: string, detalle?: string, error?: string }} Pendiente
 * @typedef {{
 *   pendientes: Pendiente[], cerradasAMano: string[], sinEmpezar: string[], retiradas: string[], fuera: string[], olvidadas: string[],
 *   rechazo: 'nada_que_decidir'|'tarea_desconocida'|'cortada'|null,
 *   aplicar: string[], omitir: string[], rechazadas: { id: string, porque: 'otra_sesion'|'no_escribe_codigo'|'nada_construido' }[],
 *   ejecutar: any[], enRevision: { taskId: string, motivo?: string, detalle?: string }[], sinDefinicion: string[], enEspera: string[],
 * }} Plan
 */

/**
 * @param {{
 *   decision?: string, tarea?: string,
 *   sucesos: Map<string, { estado: string, motivo?: string, detalle?: string, error?: string }>,
 *   lista: any[], cerradas: string[],
 *   sesion: { origen: 'lista'|'tasks'|null, tareas: any[] }|null,
 *   anteriores?: string[], restos?: string[],
 *   punto: (id: string) => Punto,
 *   escribeCodigo: (tarea: any) => boolean,
 * }} f
 *   `lista`: tareas abiertas de la lista vigente; `cerradas`: identificadores que la persona cerró en ella; `anteriores`: los que se pidieron
 *   en otras sesiones del ciclo; `restos`: abortadas de las que una sesión cortada dejó archivos cambiados
 * @returns {Plan}
 */
export function planDeReanudacion(f) {
  const { sucesos } = f;
  const cerrada = new Set(f.cerradas);
  const deSesion = f.sesion?.tareas ?? [];
  const enLista = new Set([...f.lista.map((t) => t.id), ...f.cerradas]);
  // Si la sesión salió de la lista, la lista manda: lo que se quitó de ella ya no se quiere
  const quitada = new Set(f.sesion?.origen === 'lista' ? deSesion.filter((t) => !enLista.has(t.id)).map((t) => t.id) : []);
  // Cada tarea con su propia definición: la de la sesión si vino de `--tasks`; si no, la de la lista
  const definiciones = new Map((f.sesion?.origen === 'tasks' ? [...f.lista, ...deSesion] : [...deSesion, ...f.lista]).map((t) => [t.id, t]));
  const alcance = deSesion.length === 0 ? f.lista : deSesion.filter((t) => !quitada.has(t.id));

  const sinCerrar = [...sucesos].filter(([, v]) => v.estado !== 'completada').map(([id, v]) => ({ id, ...v }));
  const pendientes = sinCerrar.filter((t) => !cerrada.has(t.id));
  const sinEmpezar = alcance.map((t) => t.id).filter((id) => !sucesos.has(id) && !cerrada.has(id));
  const esperan = pendientes.filter((t) => t.estado === 'en_revision');

  /** @type {Plan} */
  const plan = {
    pendientes, sinEmpezar,
    cerradasAMano: sinCerrar.filter((t) => cerrada.has(t.id) && t.estado !== 'omitida').map((t) => t.id),
    retiradas: [...quitada].filter((id) => !['completada', 'en_revision'].includes(String(sucesos.get(id)?.estado))),
    fuera: f.lista.map((t) => t.id).filter((id) => !sucesos.has(id) && !cerrada.has(id) && !alcance.some((a) => a.id === id)),
    olvidadas: [...new Set(f.anteriores ?? [])].filter((id) => !sucesos.has(id) && !enLista.has(id) && !definiciones.has(id)),
    rechazo: null, aplicar: [], omitir: [], rechazadas: [], ejecutar: [], enRevision: [], sinDefinicion: [], enEspera: [],
  };

  const decididas = new Set();
  /** Se deciden y además se ejecutan desde el principio: nunca llegaron a pedir la decisión desde el ciclo */
  const deCero = new Set();
  if (f.decision) {
    // Lo que se cortó no espera una decisión, pero se puede abortar: si nadie espera otra, o si se nombra
    const cortadas = pendientes.filter((t) => t.estado === 'en_progreso');
    const abortables = f.decision !== 'abortar' ? [] : [...cortadas, ...pendientes.filter((t) => (f.restos ?? []).includes(t.id))]
      .filter((t) => (f.tarea ? t.id === f.tarea : esperan.length === 0 && !quitada.has(t.id)));
    if (abortables.length === 0) {
      if (cortadas.length > 0 && f.decision !== 'abortar' && (f.tarea ? cortadas.some((t) => t.id === f.tarea) : esperan.length === 0)) return { ...plan, rechazo: 'cortada' };
      if (esperan.length === 0) return { ...plan, rechazo: 'nada_que_decidir' };
      if (f.tarea && !esperan.some((t) => t.id === f.tarea)) return { ...plan, rechazo: 'tarea_desconocida' };
    }
    // Se cortó justo al ir a pausarla: el ciclo ya espera la decisión
    for (const { id } of abortables) { decididas.add(id); (f.punto(id) === 'revision' ? plan.aplicar : plan.omitir).push(id); }
    for (const { id } of esperan.filter((t) => !f.tarea || t.id === f.tarea)) {
      decididas.add(id);
      const punto = f.punto(id);
      const definicion = definiciones.get(id);
      if (punto === 'revision') plan.aplicar.push(id);
      else if (f.decision === 'abortar') plan.omitir.push(id);
      else if (punto === 'otra_sesion') plan.rechazadas.push({ id, porque: 'otra_sesion' });
      else if (definicion && !f.escribeCodigo(definicion)) plan.rechazadas.push({ id, porque: 'no_escribe_codigo' });
      else if (f.decision === 'aceptar') plan.rechazadas.push({ id, porque: 'nada_construido' });
      else deCero.add(id);
    }
  }
  const rechazada = new Set(plan.rechazadas.map((r) => r.id));
  plan.enRevision = esperan.filter((t) => !decididas.has(t.id) || rechazada.has(t.id)).map((t) => ({ taskId: t.id, motivo: t.motivo, ...(t.detalle ? { detalle: t.detalle } : {}) }));

  // Lo que se retomaría sin mediar decisión: lo que falló o se cortó, y lo que no llegó a empezar
  const interrumpidas = pendientes.filter((t) => t.estado === 'fallida' || t.estado === 'en_progreso').map((t) => t.id).filter((id) => !quitada.has(id) && !decididas.has(id));
  // Con una tarea esperando a la persona se relanza lo que ya había empezado, pero no se empieza nada nuevo; abortar no pone en marcha ninguna otra
  const abortando = f.decision === 'abortar';
  const sinNuevas = abortando || plan.enRevision.length > 0;
  plan.enEspera = [...(abortando ? interrumpidas : []), ...(sinNuevas ? sinEmpezar : [])];
  const elegidas = new Set([...plan.aplicar, ...deCero, ...(abortando ? [] : interrumpidas), ...(sinNuevas ? [] : sinEmpezar)]);
  plan.sinDefinicion = [...elegidas].filter((id) => !definiciones.has(id));
  plan.ejecutar = [...definiciones.values()].filter((t) => elegidas.has(t.id));
  return plan;
}
