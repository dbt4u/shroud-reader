// Example page for shroud-reader: two drop fields, Baum der Weisheit with Flammenblut and technical view.
// Security: save files are untrusted. Their text only ever reaches the page as text (textContent,
// text nodes, attributes), never as HTML. The page's Content Security Policy blocks all network access.
// SPDX-License-Identifier: MIT
import { readKsdAsync, kind, strings, fogOfWar, entities, openCatalog, VERSION } from '../src/shroud-reader.js';
import rawCatalog from '../catalog/enshrouded.js';
import { createWisdomTree } from './wisdom-tree.js';

const $ = (id) => document.getElementById(id);
const store = { get: (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } }, put: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* ignore */ } } };

// Switch "Technisch": off = Flammenblut view (as in the game), on = blocks and keys.
const sw = document.createElement('label');
sw.className = 'wt-sw'; sw.title = 'Technische Ansicht mit Blöcken, Schlüsseln und Kennungen';
const box = document.createElement('input');
box.type = 'checkbox'; box.id = 'tech';
sw.append(box, ' Technisch');
let technical = !!store.get('sr-tech');
sw.querySelector('input').checked = technical;
sw.querySelector('input').onchange = (e) => { technical = e.target.checked; store.put('sr-tech', technical); render(); };

const tree = createWisdomTree(document.body, { storageKey: 'sr-wt', actions: sw, nodes: [{ label: 'Noch kein Spielstand geladen' }] });

// zstd: native DecompressionStream where the browser has it, otherwise vendor/fzstd.js.
async function zstdDecoder() {
  try {
    new DecompressionStream('zstd');
    return async (frame) => new Uint8Array(await new Response(new Blob([frame]).stream().pipeThrough(new DecompressionStream('zstd'))).arrayBuffer());
  } catch { /* not supported */ }
  try {
    const m = await import('../vendor/fzstd.js');
    return async (frame) => m.decompress(frame);
  } catch { return null; }
}

const fmt = (n) => n == null ? '?' : n.toLocaleString('de-DE');
const when = (d) => d.toLocaleString('de-DE', { dateStyle: 'long', timeStyle: 'short' });
const names = { character: 'Charakter', world: 'Welt', global: 'Global', unknown: 'Unbekannt' };
const loaded = new Map();
const catalog = openCatalog(rawCatalog);

async function load(files, want) {
  const unz = await zstdDecoder();
  $('msg').textContent = unz ? '' : 'Dieser Browser kann zstd nicht entpacken, gezeigt werden Kopf und Blockliste.';
  for (const f of files) {
    try {
      const k = await readKsdAsync(new Uint8Array(await f.arrayBuffer()), { zstd: unz || undefined });
      const kd = kind(k);
      if (want && kd !== want) { $('msg').textContent = `${f.name} ist ein Spielstand vom Typ „${names[kd]}“, nicht „${names[want]}“.`; continue; }
      const broken = k.blocks.filter((b) => b.error).length;
      if (broken) $('msg').textContent = `${f.name}: ${broken} Block/Blöcke ließen sich nicht lesen.`;
      for (const [n, v] of loaded) if (kind(v.ksd) === kd) loaded.delete(n);
      loaded.set(f.name, { ksd: k, ent: unz ? entities(k, { catalog }) : null });
      const box = document.querySelector(`.drop[data-kind="${kd}"]`);
      if (box) { box.classList.add('ok'); box.querySelector('.st').textContent = `✓ ${f.name}, gespeichert ${when(k.header.time)}`; }
    } catch (e) { $('msg').textContent = `${f.name}: ${e.message}`; }
  }
  render();
}

function render() {
  const fog = [...loaded.values()].map((x) => x.ent?.fog).find(Boolean);
  if (fog) drawFog(fog);
  if (technical) renderTechnical(); else renderFriendly();
}

// --- Flammenblut view: like the Tagebuch, Karte and Charakter screens in the game ---------
const mist = (label, why) => ({ label, cls: 'fog', badge: 'noch im Nebel', title: why || 'Das können wir aus dem Spielstand noch nicht lesen.' });

const title = (x, id) => x?.de || x?.en || `Unbekannt (${id})`;
const sorted = (list) => list.sort((a, b) => (a.text ?? a).localeCompare(b.text ?? b, 'de'));

/** Items of a list of slots, equal items added up. Places kept for an item (count 0) are left out. */
function contents(slots) {
  const sum = new Map();
  for (const s of slots) if (s.anzahl) sum.set(s.item_id, (sum.get(s.item_id) || 0) + s.anzahl);
  return sorted([...sum].map(([id, n]) => ({ text: `${title(catalog.item(id), id)} × ${fmt(n)}`, title: catalog.item(id)?.en || '' })));
}

/** One container with its content. */
function boxNode(c) {
  const label = c.name || c.art_de || c.art || 'Behälter';
  return { label, badge: c.kind === 'chest' ? `${c.belegt} / ${c.plaetze}` : c.belegt, title: c.kind === 'chest' ? `${c.art_de || c.art || ''}, ${c.belegt} von ${c.plaetze} Plätzen belegt` : c.art_de || c.art || '',
    items: contents(c.slots) };
}

/** Several containers of the same name: Feldziege 1, Feldziege 2. */
function numbered(nodes) {
  const total = {}, at = {};
  for (const n of nodes) total[n.label] = (total[n.label] || 0) + 1;
  return nodes.map((n) => (total[n.label] > 1 ? { ...n, label: `${n.label} ${(at[n.label] = (at[n.label] || 0) + 1)}` } : n));
}

const CLASSES = { BuildTools: 'Bauen', Equipment: 'Ausrüstung', Weapons: 'Waffen', Materials: 'Materialien', Consumables: 'Verbrauchbares', Ammunition: 'Munition',
  Customization: 'Aussehen', Collectibles: 'Sammelstücke', ColorPalette: 'Farben', Blueprints: 'Blaupausen', WeaponGem: 'Juwelen', Tools: 'Werkzeuge', AnimalFood: 'Tierfutter',
  Instrument: 'Instrumente', FishingRod: 'Angeln', Currency: 'Währung' };
const groups = (map) => [...map].map(([label, items]) => ({ label, badge: fmt(items.length), items: sorted(items) })).sort((a, b) => a.label.localeCompare(b.label, 'de'));
const put = (map, key, x) => map.set(key, [...(map.get(key) || []), x]);

function byClass(ids) {
  const map = new Map();
  for (const id of ids) { const x = catalog.item(id), top = (x.class || '').split('/')[0]; put(map, CLASSES[top] || 'Sonstiges', { text: title(x, id), title: x.en || '' }); }
  return groups(map);
}

function recipesByWorkshop(ids) {
  const map = new Map();
  for (const id of ids) {
    const x = catalog.recipe(id), at = catalog.workshop(x.at[0]);
    const needs = x.in.map(([i, n]) => `${n} × ${title(catalog.item(i), i)}`);
    if (x.any.length) needs.push('Zutat nach Wahl');
    put(map, at?.de || at?.en || 'Ohne Werkstatt', { text: title(x.de || x.en ? x : catalog.item(x.out[0]?.[0]), id), title: needs.join(', ') });
  }
  return groups(map);
}

function renderFriendly() {
  const all = [...loaded.values()].map((x) => x.ent).filter(Boolean);
  const ch = all.find((e) => e.kind === 'character'), wo = all.find((e) => e.kind === 'world');
  const nodes = [];

  // Tagebuch: left column world, right column character
  const named = wo ? [...new Set(Object.values(wo.names).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'de')) : [];
  const signs = wo ? wo.objects.filter((o) => o.kind === 'schild').map((o) => ({ text: o.name.replace(/\n+/g, ' '), title: o.art_de || '' })) : [];
  const section = (label, kinds, color) => {
    const list = (wo?.containers || []).filter((c) => kinds.includes(c.kind));
    if (!list.length) return null;
    return { label, badge: list.length, color, children: numbered(list.map(boxNode).sort((a, b) => a.label.localeCompare(b.label, 'de'))) };
  };
  if (wo) nodes.push({ label: 'Weltfortschritt', tab: 'tb', color: '#ffd27a', open: true, children: [
    mist('Quests', 'Dafür brauchen wir das Quest-Verzeichnis des Spiels.'),
    wo.world.flame_level != null ? { label: 'Die Flamme', badge: `Stufe ${wo.world.flame_level}`, color: '#ff9a5c',
      items: [`Flammenstufe ${wo.world.flame_level}`, `${wo.bases.length} Flammenaltäre`] } : mist('Die Flamme'),
    mist('Überlebende'),
    { label: 'Basen', badge: wo.bases.length, color: '#9fd36b',
      items: wo.bases.map((b, i) => ({ text: `${b.name ?? `Basis ${i + 1}`}${b.stufe ? ` · Stufe ${b.stufe}` : ""}`, title: b.mitte ? `${b.baugebiet_m} m Baugebiet, Mitte ${Math.round(b.mitte.x)} / ${Math.round(b.mitte.z)}, ${fmt(Math.round(b.size / 1024))} KB Bauwerk` : `${fmt(Math.round(b.size / 1024))} KB Bauwerk` })) },
    section('Truhen', ['chest'], '#f3d2a8'),
    section('Werkstätten', ['station'], '#ffb27a'),
    section('Tiere und Tröge', ['animal', 'trough'], '#bff5c6'),
    section('Vitrinen', ['showcase'], '#e2c6ff'),
    signs.length ? { label: 'Schilder', badge: signs.length, color: '#f3d2a8', items: signs } : null,
  ].filter(Boolean) });
  if (ch) nodes.push({ label: 'Persönliches Wissen', tab: 'tb', color: '#c084fc', open: true, children: [
    { label: 'Wissen', badge: fmt(ch.knowledge?.known), color: '#e2c6ff', items: ch.knowledge ? [
      `${fmt(ch.knowledge.known)} Dinge kennst du`, `${fmt(ch.knowledge.seen)} hast du schon gesehen`, `${fmt(ch.knowledge.made)} hast du hergestellt`] : [] },
    ch.knowledge ? { label: 'Gegenstände', badge: fmt(ch.knowledge.items.length), color: '#e2c6ff', title: 'Gegenstände, die du kennst', children: byClass(ch.knowledge.items) } : null,
    ch.knowledge ? { label: 'Rezepte', badge: fmt(ch.knowledge.recipes.length), color: '#ffd27a', title: 'Rezepte, die du kennst', children: recipesByWorkshop(ch.knowledge.recipes) } : null,
    mist('Geschichten', 'Dafür brauchen wir das Tagebuch-Verzeichnis des Spiels.'),
    mist('Sets'), mist('Tutorial'),
  ].filter(Boolean) });

  // Welt
  if (wo) nodes.push({ label: wo.world.name || 'Welt', tab: 'we', color: '#7fd1ff', open: true, children: [
    { label: 'Zuletzt gespeichert', badge: when(wo.world.saved_at) },
    wo.world.flame_level != null ? { label: 'Flammenstufe', badge: wo.world.flame_level } : null,
    ch ? { label: 'Karte', color: '#bff5c6', items: [`${(ch.fog.revealed * 100).toFixed(1)} % aufgedeckt`, `${fmt(ch.markers.length)} eigene Marker`] } : null,
    { label: 'Basen', badge: wo.bases.length },
    { label: 'Eigene Namen', badge: named.length, items: named },
    mist('Einstellungen', 'Schwierigkeit und Regeln stehen in game_settings, die Reihenfolge ist noch offen.'),
  ].filter(Boolean) });

  // Charakter
  const bySymbol = {}, inv = ch?.inventory;
  for (const m of ch?.markers || []) (bySymbol[m.symbol_name || 'Ohne Zuordnung'] ||= []).push(m);
  if (ch) nodes.push({ label: ch.character.name || 'Charakter', tab: 'ch', color: '#ff9a9a', open: true, children: [
    { label: 'Zuletzt gespeichert', badge: when(ch.character.saved_at) },
    ...(inv ? [
      { label: 'Ausrüstung', badge: inv.equipment.length, color: '#f3d2a8', items: inv.equipment.map((e) => ({
        text: `${e.slot_de}: ${title(catalog.item(e.item_id), e.item_id)}`, title: catalog.item(e.item_id)?.en || '' })) },
      { label: 'Inventar', badge: `${inv.bag.belegt} / ${inv.bag.plaetze}`, color: '#bff5c6', items: contents(inv.bag.slots) },
      { label: 'Rucksack', badge: `${inv.backpack.belegt} / ${inv.backpack.plaetze}`, color: '#bff5c6', title: 'Zusätzliche Plätze durch den getragenen Rucksack', items: contents(inv.backpack.slots) },
    ] : [mist('Rucksack')]),
    { label: 'Marker', badge: ch.markers.length, color: '#ffd27a', children: Object.entries(bySymbol)
      .sort((a, b) => b[1].length - a[1].length)
      .map(([sym, list]) => ({ label: sym, badge: list.length, items: list.map((m) => ({ text: m.text || '(ohne Text)', title: `${Math.round(m.x)} / ${Math.round(m.z)} m` })) })) },
    { label: 'Karte', badge: (ch.fog.revealed * 100).toFixed(1) + ' %' },
    mist('Fähigkeiten'),
  ] });

  nodes.push({ label: 'Über', color: '#9a9a9a', items: [`shroud-reader ${VERSION}`, `Katalog: Enshrouded ${catalog.meta.version}, ${fmt(catalog.meta.items)} Gegenstände`, 'Spielstände bleiben auf diesem Gerät.'] });
  // Tagebuch: left column from the world, right column from the character; shown as soon as one is loaded.
  const tabs = [];
  if (wo) tabs.push({ id: 'we', label: 'Welt' });
  if (ch) tabs.push({ id: 'ch', label: 'Charakter' });
  if (wo || ch) tabs.push({ id: 'tb', label: 'Tagebuch' });
  if (!tabs.length) nodes.unshift({ label: 'Lade eine Welt oder einen Charakter', cls: 'fog' });
  tree.set(nodes, tabs);
}

// --- Technical view: blocks, keys, ids --------------------------------------------------------
function renderTechnical() {
  const tabs = [], nodes = [];
  for (const [file, { ksd: k }] of loaded) {
    const kd = kind(k), id = file;
    tabs.push({ id, label: names[kd] + (file.includes('backup') ? ' ' + file.split('.').pop() : '') });
    const h = k.header;
    const kids = [
      { label: 'Kopf', color: '#ffd27a', items: [
        `Datei ${file}`, `Revision ${fmt(h.revision)}`, `Gespeichert ${h.time.toLocaleString('de-DE')}`,
        `Größe ${fmt(h.fileSize)} Byte`, `GUID ${h.guid}`] },
      { label: 'Blöcke', badge: k.blocks.length, color: '#7fd1ff', children: k.blocks.map((b) => ({
        label: b.name ?? `block ${b.index}`, badge: `${b.codec} · ${fmt(b.size)} B`, color: b.codec === 'zstd' ? '#c084fc' : '#9fd36b',
        items: [`Typ 0x${b.type.toString(16)} · Flag ${b.flag}`, `Schlüssel 0x${b.key.toString(16)}`, `Offset ${fmt(b.offset)}`] })) },
    ];
    for (const n of ['character_data', 'custom_strings', 'world_metadata']) {
      const b = k.blocks.find((x) => x.name === n);
      const s = b?.data ? [...new Set(strings(b.data, 4))] : [];
      if (s.length) kids.push({ label: n, badge: s.length, color: '#f3d2a8', items: s });
    }
    const fog = fogOfWar(k);
    if (fog) kids.push({ label: 'fogofwar', badge: (fog.revealed * 100).toFixed(2) + ' %', color: '#e2c6ff', items: ['1280 × 1280, ein Byte je Zelle'] });
    nodes.push({ label: names[kd], tab: id, open: true, children: kids });
  }
  nodes.push({ label: 'Über', color: '#9a9a9a', items: [`shroud-reader ${VERSION}`] });
  tree.set(nodes, tabs);
}

function drawFog(fog) {
  const c = $('fog'), ctx = c.getContext('2d'), img = ctx.createImageData(fog.width, fog.height);
  for (let i = 0; i < fog.cells.length; i++) {
    const v = fog.cells[i], o = i * 4;
    img.data[o] = v ? 191 : 17; img.data[o + 1] = v ? 245 : 22; img.data[o + 2] = v ? 198 : 18; img.data[o + 3] = 255;
  }
  ctx.putImageData(img, 0, 0); c.style.display = 'block';
}

let target = null;
$('file').onchange = (e) => { load([...e.target.files], target); e.target.value = ''; };
for (const drop of document.querySelectorAll('.drop')) {
  const pick = () => { target = drop.dataset.kind; $('file').click(); };
  drop.onclick = pick;
  drop.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(); } };
  for (const t of ['dragenter', 'dragover']) drop.addEventListener(t, (e) => { e.preventDefault(); drop.classList.add('over'); });
  for (const t of ['dragleave', 'drop']) drop.addEventListener(t, (e) => { e.preventDefault(); drop.classList.remove('over'); });
  drop.addEventListener('drop', (e) => load([...e.dataTransfer.files], drop.dataset.kind));
}
