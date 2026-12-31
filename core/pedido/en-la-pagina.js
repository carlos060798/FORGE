// @ts-check
/**
 * en-la-pagina.js — Lo único que Fragua ejecuta dentro de la página: leer lo que se ve y encontrar un campo o un botón por su nombre
 *
 * Son funciones fijas, escritas aquí. Lo que viene de los pasos llega como argumento, nunca como código. Corren en un mundo aparte del
 * de la página, que no puede cambiarlas ni verlas. Se envían como texto: cada una tiene que bastarse sola.
 */

/** El texto a la vista, también dentro de los componentes web. Con `valores`, lo escrito en los campos (nunca las contraseñas). */
export const TEXTO_A_LA_VISTA = /* js */ `function (valores) {
  const partes = [];
  const mirar = (raiz) => {
    partes.push(raiz instanceof ShadowRoot ? [...raiz.children].map((e) => e.innerText ?? '').join('\\n') : (raiz.body?.innerText ?? ''));
    for (const e of raiz.querySelectorAll('*')) {
      if (e.shadowRoot) mirar(e.shadowRoot);
      // Además, el texto propio de cada elemento por separado: innerText pega el de un botón con lo que lo sigue
      if (!/^(SCRIPT|STYLE|NOSCRIPT|TEMPLATE|TEXTAREA|OPTION)$/.test(e.tagName)) {
        const propio = [...e.childNodes].filter((n) => n.nodeType === 3 && n.data.trim() !== '').map((n) => n.data);
        if (propio.length > 0 && e.getClientRects().length > 0 && getComputedStyle(e).visibility === 'visible') partes.push(...propio);
      }
      if (valores && /^(INPUT|TEXTAREA|SELECT)$/.test(e.tagName) && !/^(password|hidden|checkbox|radio)$/.test(e.type) && e.getClientRects().length > 0) {
        partes.push(e.tagName === 'SELECT' ? (e.selectedOptions[0]?.text ?? '') : e.value);
      }
    }
  };
  mirar(document);
  return partes.join('\\n').slice(0, 500000);
}`;

/** La dirección en la que está la página. */
export const DIRECCION = 'function () { return document.location.href; }';

/**
 * Busca por el nombre que lee una persona: la etiqueta, el texto o la ayuda del campo. Nombre exacto antes que parecido.
 * Devuelve el centro del elemento, o null. Si es una lista o una fecha, le pone el valor.
 */
export const BUSCAR = /* js */ `function (tipo, nombre, valor) {
  const llano = (t) => String(t ?? '').normalize('NFC').replace(/[\\s*:]+/g, ' ').trim().toLowerCase();
  const buscado = llano(nombre);
  const todos = [];
  const juntar = (raiz) => { for (const e of raiz.querySelectorAll('*')) { todos.push(e); if (e.shadowRoot) juntar(e.shadowRoot); } };
  juntar(document);
  const visible = (e) => { const s = getComputedStyle(e); return e.getClientRects().length > 0 && s.visibility !== 'hidden' && s.display !== 'none'; };
  const deIds = (e) => (e.getAttribute('aria-labelledby') ?? '').split(/\\s+/).filter(Boolean).map((i) => e.getRootNode().getElementById?.(i)?.innerText ?? '').join(' ');
  const etiquetas = (e) => [...(e.labels ?? [])].map((l) => l.innerText);
  const CAMPO = 'input:not([type=hidden]):not([type=button]):not([type=submit]):not([type=reset]):not([type=image]):not([type=checkbox]):not([type=radio]):not([type=file]), textarea, select, [contenteditable=""], [contenteditable=true], [role=textbox]';
  const BOTON = 'button, a[href], summary, label, input[type=button], input[type=submit], input[type=reset], input[type=image], input[type=checkbox], input[type=radio], [role=button], [role=link], [role=tab], [role=checkbox], [role=switch], [role=radio], [role=menuitem], [role=option]';
  const nombres = (e) => (tipo === 'campo'
    ? [...etiquetas(e), e.getAttribute('aria-label'), deIds(e), e.getAttribute('placeholder'), e.title, e.getAttribute('name')]
    : [e.innerText, e.getAttribute('aria-label'), deIds(e), /^(button|submit|reset)$/.test(e.type ?? '') ? e.value : '', ...etiquetas(e), e.title, e.getAttribute('alt'), ...[...e.querySelectorAll('img[alt]')].map((i) => i.alt)]).map(llano).filter(Boolean);
  const candidatos = todos.filter((e) => e.matches(tipo === 'campo' ? CAMPO : BOTON) && visible(e));
  let el = candidatos.find((e) => nombres(e).includes(buscado)) ?? candidatos.find((e) => nombres(e).some((n) => n.includes(buscado)));
  // Hay páginas que hacen pulsable cualquier cosa: vale el elemento más interior con exactamente ese texto
  if (!el && tipo === 'boton') el = todos.filter((e) => visible(e) && llano(e.innerText) === buscado).pop();
  if (!el) return null;
  if (el.disabled || el.getAttribute('aria-disabled') === 'true') return { estado: 'apagado' };
  el.scrollIntoView({ block: 'center', inline: 'center', behavior: 'instant' });
  if (tipo === 'campo') {
    const avisar = () => { for (const t of ['input', 'change']) el.dispatchEvent(new Event(t, { bubbles: true, composed: true })); };
    if (el.tagName === 'SELECT') {
      const o = [...el.options].find((x) => llano(x.text) === llano(valor)) ?? [...el.options].find((x) => x.value === valor);
      if (!o) return { estado: 'sin_opcion' };
      el.value = o.value; avisar();
      return { estado: 'puesto' };
    }
    if (/^(date|time|datetime-local|month|week|color|range)$/.test(el.type)) {
      el.value = valor; avisar();
      return { estado: el.value === valor ? 'puesto' : 'sin_opcion' };
    }
    el.focus();
    if (el.select) el.select(); else document.getSelection()?.selectAllChildren(el);
    return { estado: 'listo' };
  }
  const r = el.getBoundingClientRect();
  const x = Math.min(Math.max(r.left + r.width / 2, 1), innerWidth - 2);
  const y = Math.min(Math.max(r.top + r.height / 2, 1), innerHeight - 2);
  let encima = document.elementFromPoint(x, y);
  while (encima?.shadowRoot) { const dentro = encima.shadowRoot.elementFromPoint(x, y); if (!dentro || dentro === encima) break; encima = dentro; }
  let libre = false;
  for (let e = encima; e; e = e.parentNode ?? e.host) if (e === el) libre = true;
  return { estado: libre || el.contains(encima) ? 'listo' : 'tapado', x, y };
}`;
