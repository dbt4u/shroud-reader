// Baum der Weisheit: floating, draggable, collapsible tree panel.
// Taken from the Nebeltüte map and made data driven.
// SPDX-License-Identifier: MIT
//
// createWisdomTree(host, {
//   title: 'Baum der Weisheit',
//   storageKey: 'wt',                 // localStorage prefix for position, width, open state
//   tabs: [{ id, label }],            // optional; nodes with `tab` show only on their tab
//   actions: Element,                 // optional; placed in the header, e.g. a switch
//   nodes: [{ label, title?, color?, tab?, open?, items?: [string|{text,title}], children?: [node] }]
// }) -> { set(nodes, tabs?), el }

const get = (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
const put = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* private mode */ } };
const h = (tag, attrs = {}, ...kids) => {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v == null) continue;
    if (k === 'style') e.style.cssText = v; else if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else e.setAttribute(k, v);
  }
  e.append(...kids.flat().filter((x) => x != null));
  return e;
};

export function createWisdomTree(host, opts = {}) {
  const key = opts.storageKey || 'wt';
  const title = opts.title || 'Baum der Weisheit';
  const el = h('div', { class: 'wt', role: 'tree' });
  const toggle = h('button', { class: 'wt-t', title: title + ' auf-/zuklappen', 'aria-expanded': 'true' }, '▾');
  const head = h('div', { class: 'wt-h', title: 'Ziehen zum Verschieben, Doppelklick setzt zurück' }, h('span', { class: 'wt-ti' }, title), opts.actions ?? null, toggle);
  if (opts.actions) opts.actions.addEventListener('pointerdown', (e) => e.stopPropagation());
  const tabBar = h('div', { class: 'wt-tabs', role: 'tablist' });
  const body = h('div', { class: 'wt-b' });
  el.append(head, tabBar, body);
  host.append(el);

  let state = get(key + '-open') || {};
  let tab = get(key + '-tab');

  const node = (n, path) => {
    const id = path + '/' + n.label;
    const d = h('details', { class: n.cls, 'data-tab': n.tab, style: n.color ? `--c:${n.color}` : null });
    d.open = id in state ? state[id] : !!n.open;
    d.addEventListener('toggle', () => { state[id] = d.open; put(key + '-open', state); });
    d.append(h('summary', { title: n.title }, h('span', { class: 'wt-l' }, n.label), n.badge != null ? h('span', { class: 'wt-n' }, String(n.badge)) : null));
    if (n.items?.length) {
      d.append(h('ol', {}, n.items.map((it) => (typeof it === 'string' ? h('li', {}, it) : h('li', { title: it.title }, it.text)))));
    }
    for (const c of n.children || []) d.append(node(c, id));
    if (n.html) d.append(n.html);
    return d;
  };

  const showTab = (t) => {
    tab = t; put(key + '-tab', t);
    tabBar.querySelectorAll('button').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.tab === t)));
    body.querySelectorAll(':scope > details').forEach((d) => { d.hidden = !!d.dataset.tab && d.dataset.tab !== t; });
  };

  function set(nodes, tabs = opts.tabs) {
    body.replaceChildren(...(nodes || []).map((n) => node(n, '')));
    tabBar.replaceChildren(...(tabs || []).map((t) => h('button', { role: 'tab', 'data-tab': t.id, onclick: () => showTab(t.id) }, t.label)));
    tabBar.hidden = !tabs?.length;
    if (tabs?.length) showTab(tabs.some((t) => t.id === tab) ? tab : tabs[0].id);
  }

  // collapse
  const collapse = (c) => { el.classList.toggle('collapsed', c); toggle.textContent = c ? '▸' : '▾'; toggle.setAttribute('aria-expanded', String(!c)); put(key + '-col', c); };
  toggle.addEventListener('click', (e) => { e.stopPropagation(); collapse(!el.classList.contains('collapsed')); });
  toggle.addEventListener('pointerdown', (e) => e.stopPropagation());
  collapse(!!get(key + '-col'));

  // drag
  const place = (x, y) => {
    const r = el.getBoundingClientRect();
    x = Math.max(0, Math.min(innerWidth - r.width, x)); y = Math.max(0, Math.min(innerHeight - 40, y));
    Object.assign(el.style, { left: x + 'px', top: y + 'px', right: 'auto', bottom: 'auto', maxHeight: Math.max(120, innerHeight - y - 10) + 'px' });
  };
  const pos = get(key + '-pos'); if (pos) place(...pos);
  const w = get(key + '-w'); if (w) el.style.width = w + 'px';
  let d0 = null;
  head.addEventListener('pointerdown', (e) => { const r = el.getBoundingClientRect(); d0 = [e.clientX - r.left, e.clientY - r.top]; head.setPointerCapture(e.pointerId); e.preventDefault(); });
  head.addEventListener('pointermove', (e) => { if (d0) place(e.clientX - d0[0], e.clientY - d0[1]); });
  const end = () => { if (!d0) return; d0 = null; const r = el.getBoundingClientRect(); put(key + '-pos', [r.left, r.top]); };
  head.addEventListener('pointerup', end); head.addEventListener('pointercancel', end);
  // Anchor at left/top so width changes keep the panel where it is.
  const anchor = () => requestAnimationFrame(() => { const r = el.getBoundingClientRect(); place(r.left, r.top); });
  anchor();
  addEventListener('resize', anchor);
  head.addEventListener('dblclick', () => {
    Object.assign(el.style, { left: '', top: '', right: '', bottom: '', width: '', maxHeight: '' });
    for (const k of ['-pos', '-w']) try { localStorage.removeItem(key + k); } catch { /* ignore */ }
    anchor();
  });

  // width: drag the left or right edge of the panel
  const EDGE = 7, minW = 180;
  const edgeAt = (e) => { const r = el.getBoundingClientRect(); return e.clientX - r.left < EDGE ? 'l' : r.right - e.clientX < EDGE ? 'r' : null; };
  let rz = null;
  el.addEventListener('pointermove', (e) => {
    if (rz) {
      const dx = e.clientX - rz.x;
      const w = Math.max(minW, Math.min(innerWidth - 20, rz.side === 'r' ? rz.w + dx : rz.w - dx));
      el.style.width = w + 'px';
      if (rz.side === 'l') el.style.left = Math.max(0, rz.left + rz.w - w) + 'px';
      return;
    }
    el.style.cursor = edgeAt(e) ? 'ew-resize' : '';
  });
  el.addEventListener('pointerdown', (e) => {
    const side = edgeAt(e);
    if (!side) return;
    const r = el.getBoundingClientRect();
    rz = { side, x: e.clientX, w: r.width, left: r.left };
    el.setPointerCapture(e.pointerId); e.preventDefault(); e.stopPropagation();
  }, true);
  const rzEnd = () => {
    if (!rz) return;
    rz = null;
    const r = el.getBoundingClientRect();
    put(key + '-w', Math.round(r.width)); put(key + '-pos', [r.left, r.top]);
  };
  el.addEventListener('pointerup', rzEnd); el.addEventListener('pointercancel', rzEnd);
  el.addEventListener('pointerleave', () => { if (!rz) el.style.cursor = ''; });

  set(opts.nodes, opts.tabs);
  return { el, set };
}
