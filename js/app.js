import { S, on, initSync, savePage, saveCfg, saveMarks, tile, uid, clone, signInGoogle, signInEmail, resetPassword, signOut, exportData, importData } from './store.js';
import { SHAPES, COLORS, svg, safeColor, inkify } from './shapes.js';
import * as NT from './notion.js';
import { COVER_COLORS, PATTERNS, coverHTML, resizeImage, defaultCover } from './covers.js';

// ---------------- utilidades ----------------
const $ = (s, r = document) => r.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pad = (n) => String(n).padStart(2, '0');
const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parse = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d || 1, 12); };
const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
const today = () => ymd(new Date());
const isDate = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s || '');
const weekStartOf = (d) => { const x = new Date(d); x.setHours(12, 0, 0, 0); return addDays(x, -((x.getDay() - (S.cfg.weekStart || 0) + 7) % 7)); };
const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const DIAS = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
const DIAS3 = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
const DL = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'];
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const fmtShort = (s) => { const d = parse(s); return `${d.getDate()}/${pad(d.getMonth() + 1)}`; };
const fmtLong = (s) => { const d = parse(s); return `${d.getDate()} de ${MESES[d.getMonth()]} de ${d.getFullYear()}`; };
const ICON = {
  l: '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M14.5 5.5 8 12l6.5 6.5" fill="none" stroke="currentColor" stroke-width="1.5"/></svg>',
  r: '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M9.5 5.5 16 12l-6.5 6.5" fill="none" stroke="currentColor" stroke-width="1.5"/></svg>',
  pen: '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M5 19l1-4L15.5 5.5a2.1 2.1 0 0 1 3 3L9 18l-4 1Z" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/></svg>',
  ok: '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M5.5 12.5l4 4 9-9.5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  zoom: '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M14 5h5v5M10 19H5v-5M19 5l-6 6M5 19l6-6" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/></svg>',
  dots: '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><circle cx="6" cy="12" r="1.4"/><circle cx="12" cy="12" r="1.4"/><circle cx="18" cy="12" r="1.4"/></svg>',
};
const catOf = (id) => S.cfg.cats.find((c) => c.id === id) || S.cfg.cats[0] || { id: '', name: '', shape: 'ponto', color: '#1d1c1a', strike: false };
const habOf = (id) => S.cfg.habits.find((h) => h.id === id);
const styleOf = (b, i, c) => { const k = c ? inkify(c) : ''; return `${b ? 'font-weight:600;' : ''}${i ? 'font-style:italic;' : ''}${k && k !== 'currentColor' ? 'color:' + k + ';' : ''}`; };

const view = $('#view');
const bar = $('#bar');
let R = {};
let cur = null;
let editing = false;
const OFF = {};
let WADD = null;
let pendingRender = false;
let SHEET = null;
let ZOOM = null; // grade ampliada

// ---------------- rotas ----------------
function route() {
  let h = decodeURIComponent(location.hash.slice(1));
  if (!h || h === 'inicio') { const home = S.cfg.home || 'dia'; h = home.startsWith('f:') ? 'f/' + home.slice(2) : home; }
  const [a, b] = h.split('/');
  let r;
  if (a === 'dia') r = { view: 'page', kind: 'd', key: isDate(b) ? b : today() };
  else if (a === 'semana') r = { view: 'page', kind: 'w', key: ymd(weekStartOf(isDate(b) ? parse(b) : new Date())) };
  else if (a === 'ano') r = { view: 'page', kind: 'y', key: /^\d{4}$/.test(b || '') ? b : String(new Date().getFullYear()) };
  else if (a === 'mes') r = { view: 'page', kind: 'm', key: /^\d{4}-\d{2}$/.test(b || '') ? b : today().slice(0, 7) };
  else if (a === 'f') r = S.pages[b] && !S.pages[b].del ? { view: 'page', kind: 'p', key: b } : { view: 'casa' };
  else if (a === 'modelo') r = { view: 'page', kind: 't', key: ['dia', 'semana', 'mes', 'ano'].includes(b) ? b : 'dia' };
  else if (a === 'casa' || a === 'cadernos') r = { view: 'casa' };
  else if (a === 'c') r = S.cfg.books.some((x) => x.id === b) ? { view: 'caderno', key: b } : { view: 'casa' };
  else if (a === 'ajustes') r = { view: 'ajustes' };
  else r = { view: 'page', kind: 'd', key: today() };
  r.tab = { d: 'dia', w: 'semana', m: 'mes', y: 'mes', p: 'casa', t: 'ajustes' }[r.kind] || { casa: 'casa', caderno: 'casa', ajustes: 'ajustes' }[r.view];
  return r;
}
const go = (h) => { if (location.hash.slice(1) === h) render(); else location.hash = h; };

// ---------------- páginas ----------------
const TPLK = { d: 'dia', w: 'semana', m: 'mes', y: 'ano' };
/** Chave do período atual de cada modelo (para comparar com as versões). */
function nowKey(kn) {
  const n = new Date();
  return { dia: ymd(n), semana: ymd(weekStartOf(n)), mes: ymd(n).slice(0, 7), ano: String(n.getFullYear()) }[kn];
}
// Versões dos modelos: S.cfg.tplv[modelo] = [{from, tiles}]. Uma página ainda não editada usa a
// versão que valia no período dela; mudar o modelo vale dali para frente.
function ensureBase(kn) {
  const v = ((S.cfg.tplv ||= {})[kn] ||= []);
  if (!v.length) v.push({ from: '0000', tiles: clone(S.cfg.tpl[kn] || []) });
  return v;
}
function setTplFrom(kn, from, tiles) {
  const v = ensureBase(kn).filter((x) => x.from < from);
  v.push({ from, tiles: clone(tiles) });
  S.cfg.tplv[kn] = v;
  S.cfg.tpl[kn] = clone(tiles);
  saveCfg();
}
function tplFor(kn, key) {
  const v = S.cfg.tplv?.[kn];
  if (!v?.length) return S.cfg.tpl[kn] || [];
  let pick = v[0];
  for (const x of v) if (x.from <= key) pick = x;
  return pick.tiles;
}
function getPage(kind, key) {
  if (kind === 't') { ensureBase(key); return { id: 'tpl', kind: 't', key, tiles: S.cfg.tpl[key] || (S.cfg.tpl[key] = []) }; }
  const id = kind === 'p' ? key : kind + '-' + key;
  const p = S.pages[id];
  if (p && !p.del) return p;
  return { id, kind, key, tiles: clone(tplFor(TPLK[kind], key)), virtual: true };
}
function commit(p = cur) {
  if (p.kind === 't') { setTplFrom(p.key, nowKey(p.key), p.tiles); S.cfg.tpl[p.key] = p.tiles; return; }
  delete p.virtual; savePage(p);
}
let cT = null;
function commitSoon(p = cur) { clearTimeout(cT); cT = setTimeout(() => commit(p), 400); }
function ctxDate(p) {
  if (p.kind === 'd') return parse(p.key);
  if (p.kind === 'w') return addDays(parse(p.key), 3);
  if (p.kind === 'm') return parse(p.key + '-01');
  if (p.kind === 'y') { const n = new Date(); return +p.key === n.getFullYear() ? n : parse(p.key + '-01-01'); }
  return new Date();
}
const findTile = (p, id) => p.tiles.find((t) => t.id === id);
/** Grade ligada: devolve a página e a grade original. */
function src(t) {
  if (!t?.link) return null;
  const p = S.pages[t.link.pg], st = p && !p.del ? p.tiles.find((x) => x.id === t.link.tile) : null;
  return st && !st.link ? { p, t: st } : null;
}
const tgt = (p, t) => src(t) || { p, t };
function dayItems(key) {
  const p = S.pages['d-' + key];
  if (!p || p.del) return [];
  const out = [];
  for (const t of p.tiles) if (t.type === 'lista') for (const it of t.items) out.push({ t, it });
  return out;
}
function listTileOf(p) {
  let t = p.tiles.find((x) => x.type === 'lista');
  if (!t) { t = tile('lista', { title: 'Tarefas', showTitle: false }); p.tiles.unshift(t); }
  return t;
}

// ---------------- itens ----------------
const notionOk = (p) => p.kind !== 't';
function addItem(p, t, text, cat) {
  const it = { id: uid(), text, cat, done: false, created: today(), props: {} };
  t.items.push(it); commit(p);
  if (notionOk(p)) NT.queueItem(p.id, t.id, it.id);
  return it;
}
function setDone(p, t, it, v) {
  it.done = v; it.doneAt = v ? today() : '';
  commit(p); if (notionOk(p)) NT.queueItem(p.id, t.id, it.id);
}
function removeItem(p, t, it) {
  const i = t.items.indexOf(it);
  t.items.splice(i, 1); commit(p);
  if (it.nid && notionOk(p)) NT.queueArchive(it.nid);
  toast('Apagado', 'desfazer', () => { it.nid = ''; t.items.splice(i, 0, it); commit(p); if (notionOk(p)) NT.queueItem(p.id, t.id, it.id); render(); });
}
function migrate(p, t, it) {
  const next = ymd(addDays(parse(p.key), 1));
  t.items.splice(t.items.indexOf(it), 1); commit(p);
  const np = getPage('d', next), nt = listTileOf(np);
  it.done = false; it.doneAt = '';
  nt.items.push(it); commit(np);
  NT.queueItem(np.id, nt.id, it.id);
  toast('Levado para amanhã');
}

// ---------------- render ----------------
// ---------------- barra de baixo ----------------
const BAR_ICONS = {
  casa: '<path d="M4.5 10.5 12 4.5l7.5 6V19a.5.5 0 0 1-.5.5h-4.5v-5h-5v5H5a.5.5 0 0 1-.5-.5Z"/>',
  ajustes: '<path d="M4 7h10M18 7h2M4 17h4M12 17h8"/><circle cx="16" cy="7" r="2"/><circle cx="10" cy="17" r="2"/>',
  dia: '<circle cx="12" cy="12" r="3.8"/><path d="M12 3.5v2M12 18.5v2M3.5 12h2M18.5 12h2M6 6l1.4 1.4M16.6 16.6 18 18M6 18l1.4-1.4M16.6 7.4 18 6"/>',
  semana: '<rect x="4" y="5.5" width="16" height="13" rx="2"/><path d="M4 9.5h16M8 9.5v9M12 9.5v9M16 9.5v9"/>',
  mes: '<rect x="4" y="5.5" width="16" height="14" rx="2"/><path d="M4 9.5h16M8 3.5v4M16 3.5v4"/><path d="M8 13h.01M12 13h.01M16 13h.01M8 16.5h.01M12 16.5h.01" stroke-width="2.2"/>',
  ano: '<rect x="4" y="4.5" width="16" height="15" rx="2"/><path d="M9.3 4.5v15M14.7 4.5v15M4 9.5h16M4 14.5h16"/>',
  caderno: '<path d="M6 4.5h11.5a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H6Z"/><path d="M8.5 4.5v15M11 8.5h5"/>',
  folha: '<path d="M6.5 4.5h7l4 4v11h-11Z"/><path d="M13.5 4.5v4h4M9 12.5h6M9 15.5h4"/>',
  estrela: '<path d="M12 4.2l2.3 4.9 5.3.6-3.9 3.6 1.1 5.3L12 15.9l-4.8 2.7 1.1-5.3-3.9-3.6 5.3-.6Z"/>',
};
const biSvg = (name) => `<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round">${BAR_ICONS[name] || BAR_ICONS.folha}</svg>`;
const DEFAULT_BAR = [{ k: 'casa', v: 'icone' }, { k: 'dia', v: 'texto' }, { k: 'semana', v: 'texto' }, { k: 'mes', v: 'texto' }, { k: 'ajustes', v: 'icone' }];
const barList = () => (Array.isArray(S.cfg.bar) && S.cfg.bar.length ? S.cfg.bar : DEFAULT_BAR);
function barInfo(k) {
  if (k.startsWith('f:')) { const p = S.pages[k.slice(2)]; return p && !p.del ? { href: '#f/' + p.id, label: p.title || 'Folha', icon: 'folha' } : null; }
  if (k.startsWith('c:')) { const b = S.cfg.books.find((x) => x.id === k.slice(2)); return b ? { href: '#c/' + b.id, label: b.name, icon: 'caderno' } : null; }
  return { casa: { href: '#casa', label: 'Casa', icon: 'casa' }, dia: { href: '#dia', label: 'Dia', icon: 'dia' }, semana: { href: '#semana', label: 'Semana', icon: 'semana' }, mes: { href: '#mes', label: 'Mês', icon: 'mes' }, ano: { href: '#ano', label: 'Ano', icon: 'ano' }, ajustes: { href: '#ajustes', label: 'Ajustes', icon: 'ajustes' } }[k] || null;
}
const barIcon = (e, info) => { const ic = e.icon || info.icon; return BAR_ICONS[ic] ? biSvg(ic) : `<span class="barsym">${svg(ic, '#1d1c1a', false, 22)}</span>`; };
function barKey() {
  if (R.view === 'casa') return ['casa'];
  if (R.view === 'ajustes') return ['ajustes'];
  if (R.view === 'caderno') return ['c:' + R.key, 'casa'];
  if (R.view === 'page') {
    if (R.kind === 'p') { const b = S.cfg.books.find((x) => x.sheets.includes(R.key)); return ['f:' + R.key, b ? 'c:' + b.id : '', 'casa']; }
    return [{ d: 'dia', w: 'semana', m: 'mes', y: 'ano', t: 'ajustes' }[R.kind]];
  }
  return [];
}
function renderBar() {
  const list = barList().map((e) => ({ e, info: barInfo(e.k) })).filter((x) => x.info);
  const keys = barKey(), on = keys.find((k) => list.some((x) => x.e.k === k));
  bar.innerHTML = list.map(({ e, info }) => {
    const label = (e.label || '').trim() || info.label;
    return `<a href="${info.href}" class="${e.k === on ? 'on' : ''}${e.v === 'icone' ? ' ico' : ''}" aria-label="${esc(label)}">${e.v === 'icone' ? barIcon(e, info) : esc(label)}</a>`;
  }).join('');
}
function barSettingsHTML() {
  const list = barList();
  const rows = list.map((e, i) => {
    const info = barInfo(e.k) || { label: '(apagado)', icon: 'folha' };
    return `<div class="er barrow" data-bar="${i}"><span class="barprev">${e.v === 'icone' ? barIcon(e, info) : `<b>${esc((e.label || '').trim() || info.label)}</b>`}</span>
      <input data-barlabel value="${esc(e.label || '')}" placeholder="${esc(info.label)}" aria-label="Nome na barra">
      ${seg('barv', e.v || 'texto', [['texto', 'Texto'], ['icone', 'Ícone']])}
      ${e.v === 'icone' ? `<button class="chipb" data-baricon>${barIcon(e, info)} trocar</button>` : ''}
      <span class="mv"><button class="ib sm" data-barmv="-1" aria-label="Para a esquerda">↑</button><button class="ib sm" data-barmv="1" aria-label="Para a direita">↓</button><button class="ib sm" data-bardel aria-label="Tirar da barra">×</button></span></div>`;
  }).join('');
  const used = new Set(list.map((e) => e.k));
  const opt = (k, l) => (used.has(k) ? '' : `<option value="${esc(k)}">${esc(l)}</option>`);
  const sheets = S.cfg.books.flatMap((b) => b.sheets.map((id) => S.pages[id]).filter((p) => p && !p.del).map((p) => opt('f:' + p.id, b.name + ' › ' + (p.title || 'Sem título')))).join('');
  return `<section class="set"><h2>Barra de baixo</h2><p class="muted">Escolha o que aparece embaixo e se cada um é texto ou ícone. Ajustes também fica sempre no alto da casinha.</p>${rows}
    ${list.length < 6 ? `<select data-baradd aria-label="Adicionar à barra"><option value="">+ adicionar à barra…</option>
      <optgroup label="Páginas">${opt('casa', 'Casa')}${opt('dia', 'Dia (hoje)')}${opt('semana', 'Semana')}${opt('mes', 'Mês')}${opt('ano', 'Ano')}${opt('ajustes', 'Ajustes')}</optgroup>
      <optgroup label="Cadernos">${S.cfg.books.map((b) => opt('c:' + b.id, b.name)).join('')}</optgroup>
      <optgroup label="Folhas">${sheets}</optgroup></select>` : '<p class="muted">A barra cabe até 6 itens.</p>'}
    <button class="lk" data-barreset>voltar ao padrão</button></section>`;
}
const barIconPop = () => `<p class="muted" style="margin:4px 6px">Ícones</p><div class="shg">${Object.keys(BAR_ICONS).map((k) => `<button data-v="${k}" aria-label="${k}">${biSvg(k)}</button>`).join('')}</div><p class="muted" style="margin:6px">Símbolos</p><div class="shg">${SHAPES.map(([id, n]) => `<button data-v="${id}" aria-label="${n}">${svg(id, '#1d1c1a', false, 22)}</button>`).join('')}</div>`;

function applyTheme() {
  const t = ['claro', 'escuro', 'auto'].includes(S.cfg.theme) ? S.cfg.theme : 'claro';
  const root = document.documentElement;
  if (root.dataset.theme !== t) root.dataset.theme = t;
  try { localStorage.setItem('ponto:theme', t); } catch (e) {}
  const dark = t === 'escuro' || (t === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches);
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#171614' : '#f5f3ee');
}
matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change', applyTheme);
function render(force) {
  applyTheme();
  const ae = document.activeElement;
  if (force && ae && view.contains(ae)) ae.blur();
  else if (ae && view.contains(ae) && ae.matches('textarea,input,[contenteditable]') && !ae.matches('.addin')) { pendingRender = true; return; }
  pendingRender = false;
  R = route();
  renderBar();
  document.body.dataset.view = R.view;
  if (R.view === 'page') { cur = getPage(R.kind, R.key); view.innerHTML = pageHTML(cur); sizeAreas(); tickClocks(); }
  else if (R.view === 'casa') view.innerHTML = casaHTML();
  else if (R.view === 'caderno') view.innerHTML = bookHTML(S.cfg.books.find((x) => x.id === R.key));
  else if (R.view === 'ajustes') view.innerHTML = settingsHTML();
}
let rS = null;
const renderSoon = () => { clearTimeout(rS); rS = setTimeout(render, 120); };
function refreshTile(id) {
  const el = view.querySelector(`[data-tile="${id}"]`), t = cur && findTile(cur, id);
  if (!el || !t) return render();
  el.outerHTML = tileHTML(t, cur);
  sizeAreas(); tickClocks();
}
function sizeAreas() {
  view.querySelectorAll('textarea.ta').forEach(autosize);
  requestAnimationFrame(() => view.querySelectorAll('.tile.ov-ampliar:not(.zoomed)').forEach((el) => {
    const tb = el.querySelector('.tb');
    if (!el.contains(document.activeElement)) tb.scrollTop = 0;
    el.classList.toggle('over', tb.scrollHeight > tb.clientHeight + 2);
  }));
}
function autosize(ta) { ta.style.height = 'auto'; ta.style.height = ta.scrollHeight + 'px'; }

function pageHTML(p) {
  const kindName = { d: 'dia', w: 'semana', m: 'mes', y: 'ano' }[p.kind];
  let title = '', sub = '', kick = '', nav = !!kindName;
  if (p.kind === 'd') {
    const d = parse(p.key);
    kick = DIAS[d.getDay()] + (p.key === today() ? ' · hoje' : '');
    title = `${d.getDate()} de ${MESES[d.getMonth()]}`;
    sub = `<button class="lk" data-go="ano/${d.getFullYear()}">${d.getFullYear()}</button>` + (p.key === today() ? '' : ' · <button class="lk" data-go="dia">ir para hoje</button>');
  } else if (p.kind === 'w') {
    const a = parse(p.key), b = addDays(a, 6);
    title = a.getMonth() === b.getMonth() ? `${a.getDate()} – ${b.getDate()} de ${MESES[a.getMonth()]}` : `${a.getDate()} ${MESES[a.getMonth()].slice(0, 3)} – ${b.getDate()} ${MESES[b.getMonth()].slice(0, 3)}`;
    const now = ymd(weekStartOf(new Date())) === p.key;
    kick = 'semana' + (now ? ' · esta' : '');
    sub = `<button class="lk" data-go="ano/${b.getFullYear()}">${b.getFullYear()}</button>` + (now ? '' : ' · <button class="lk" data-go="semana">esta semana</button>');
  } else if (p.kind === 'm') {
    const d = parse(p.key + '-01');
    title = cap(MESES[d.getMonth()]); kick = 'mês';
    sub = `<button class="lk" data-go="ano/${d.getFullYear()}">${d.getFullYear()}</button>` + (p.key === today().slice(0, 7) ? '' : ' · <button class="lk" data-go="mes">este mês</button>');
  } else if (p.kind === 'y') {
    title = p.key; kick = 'ano';
    sub = '' + (+p.key === new Date().getFullYear() ? '' : ' · <button class="lk" data-go="ano">este ano</button>');
  } else if (p.kind === 'p') {
    title = p.title || '';
    const book = S.cfg.books.find((b) => b.sheets.includes(p.id));
    sub = book ? `<a class="lk" href="#c/${book.id}">${esc(book.name)}</a>` : '';
  } else {
    title = 'Modelo ' + { dia: 'do dia', semana: 'da semana', mes: 'do mês', ano: 'do ano' }[p.key];
    sub = 'Vale a partir ' + { dia: 'de hoje', semana: 'desta semana', mes: 'deste mês', ano: 'deste ano' }[p.key] + '. O que já passou continua como estava.';
  }
  const ts = p.kind === 'p' ? p.ts || 'm' : S.cfg.ts || 'm';
  const tf = ((p.kind === 'p' ? p.tf : S.cfg.tf) || 'serif') === 'serif' ? ' serif' : '';
  const showT = p.kind !== 'p' || p.showTitle !== false;
  let h1 = '';
  if (p.kind === 'p' && editing) h1 = `<input class="h1in ts-${ts}${tf}" data-ptitle value="${esc(p.title)}" placeholder="Título da folha" aria-label="Título da folha">`;
  else if (showT && title) h1 = `<h1 class="ts-${ts}${tf}">${esc(title)}</h1>`;
  const showSub = sub && (showT || editing || p.kind !== 'p');
  const head = `<header class="ph${!h1 && !showSub ? ' bare' : ''}">
    <div class="pht">${kick && showT ? `<p class="kick">${kick}</p>` : ''}${h1}${showSub ? `<p class="sub">${sub}</p>` : ''}</div>
    <div class="pha">${nav ? `<button class="ib" data-nav="-1" aria-label="Anterior">${ICON.l}</button><button class="ib" data-nav="1" aria-label="Próximo">${ICON.r}</button>` : ''}
    <button class="ib edit${editing ? ' on' : ''}" data-edit aria-label="${editing ? 'Pronto' : 'Editar'}" title="${editing ? 'Pronto' : 'Editar'}">${editing ? ICON.ok : ICON.pen}</button></div></header>`;
  const tiles = p.tiles.map((t) => tileHTML(t, p)).join('');
  const empty = !p.tiles.length ? `<p class="empty">Folha em branco. Toque no lápis para colocar grades.</p>` : '';
  return head + empty + `<div class="grid">${tiles}</div>` + (editing ? editBar(p) : '');
}
function loginHint() {
  if (!S.configured || S.user || !S.ready || sessionStorage.getItem('ponto:nohint')) return '';
  return `<p class="hint">Entre na sua conta para ver tudo em qualquer aparelho. <a href="#ajustes">Entrar</a> · <button class="lk" data-nohint>agora não</button></p>`;
}
function editBar(p) {
  const ts = p.kind === 'p' ? p.ts || 'm' : S.cfg.ts || 'm';
  const homeKey = p.kind === 'p' ? 'f:' + p.id : TPLK[p.kind];
  return `<div class="eb">
    <p class="lab">Adicionar grades</p>
    <div class="chips"><button data-addt="1">+ 1 grade</button><button data-addt="2x2">+ 4 (2 × 2)</button><button data-addt="2x3">+ 6 (2 × 3)</button><button data-addt="3x2">+ 6 (3 × 2)</button></div>
    <p class="lab">Título da página</p>
    <div class="chips">${p.kind === 'p' ? `<button data-pshow aria-pressed="${p.showTitle !== false}">${p.showTitle !== false ? 'Mostrando' : 'Escondido'}</button>` : ''}
      ${['p', 'm', 'g'].map((s) => `<button data-pts="${s}" aria-pressed="${ts === s}">${{ p: 'Pequeno', m: 'Médio', g: 'Grande' }[s]}</button>`).join('')}
      ${['sans', 'serif'].map((f) => `<button data-ptf="${f}" aria-pressed="${((p.kind === 'p' ? p.tf : S.cfg.tf) || 'serif') === f}"${f === 'serif' ? ' class="serif"' : ''}>${f === 'serif' ? 'Serifada' : 'Normal'}</button>`).join('')}</div>
    <p class="lab">Página</p>
    <div class="chips">
      ${homeKey && p.kind !== 't' ? (S.cfg.home === homeKey ? '<span class="tag">É a página inicial</span>' : `<button data-home="${homeKey}">Abrir o app aqui</button>`) : ''}
      ${TPLK[p.kind] ? `<button data-tplsave>Usar como modelo</button><button data-tplapply>Voltar ao modelo</button><a class="btn" href="#modelo/${TPLK[p.kind]}">Editar modelo</a>` : ''}
      ${NT.ready() && p.kind !== 't' ? '<button data-pull>Trazer do Notion…</button>' : ''}
      ${p.kind === 'p' ? '<button data-pdel class="danger">Apagar folha</button>' : ''}
    </div></div>`;
}

function tileHTML(lt, lp) {
  const S2 = src(lt), t0 = S2 ? S2.t : lt, p = S2 ? S2.p : lp;
  // a grade ligada usa o conteúdo da original, mas tamanho e título próprios
  const t = S2 ? { ...t0, id: lt.id, w: lt.w, h: lt.h, ov: lt.ov, title: lt.title || t0.title, showTitle: lt.showTitle, tsz: lt.tsz, tf: lt.tf, tb: lt.tb, ti: lt.ti, tc: lt.tc, items: t0.items, link: lt.link, flt: lt.flt, sort: lt.sort, doneLast: lt.doneLast } : lt;
  const w = [2, 3, 4, 6].includes(t.w) ? t.w : 6, h = +t.h || 0;
  const title = t.showTitle && t.title ? `<h2 class="tt ts-${t.tsz || 'm'}${t.tf === 'serif' ? ' serif' : ''}" style="${styleOf(t.tb, t.ti, t.tc)}">${esc(t.title)}</h2>` : '';
  let body = '';
  if (t.type === 'lista') body = listHTML(t, p);
  else if (t.type === 'texto') body = `<textarea class="ta" data-ta rows="2" style="${styleOf(t.xb, t.xi, t.xc)}" placeholder="${esc(!title && t.title ? t.title : 'Escreva…')}" aria-label="${esc(t.title || 'Texto')}">${esc(t.text)}</textarea>`;
  else if (t.type === 'mes') body = monthHTML(t, p);
  else if (t.type === 'semana') body = weekHTML(t, p);
  else if (t.type === 'habitos') body = habitsHTML(t, p);
  else if (t.type === 'relogio') body = clockHTML(t);
  else if (t.type === 'contagem') body = countHTML(t);
  else if (t.type === 'contador') body = counterHTML(t, p);
  if (lt.link && !S2) body = `<p class="muted">A grade ligada foi apagada. ${editing ? 'Toque em ⋯ para desligar.' : ''}</p>`;
  if (S2 && editing) body = `<button class="lk linkb" data-golink>ligada a: ${esc(linkLabel(S2.p, S2.t))} ›</button>` + body;
  const ov = h ? (t.ov || 'rola') : 'cresce';
  const zoomed = ZOOM === t.id;
  return `<section class="tile ty-${t.type}${h ? ' fixh ov-' + ov : ''}${editing ? ' ed' : ''}${zoomed ? ' zoomed' : ''}" data-tile="${t.id}" style="--w:${w};${h ? `--h:${h};` : ''}">
    ${editing ? `<button class="tmenu" data-tmenu aria-label="Ajustar grade">${ICON.dots}</button>` : ''}${zoomed ? `<button class="tmenu" data-unzoom aria-label="Fechar">${ICON.ok}</button>` : ''}${title}<div class="tb">${body}</div>${h && ov === 'ampliar' && !zoomed ? `<button class="zoomb" data-zoom aria-label="Ampliar grade">${ICON.zoom}</button>` : ''}</section>`;
}

const CHECK = (on) => `<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><rect x="4.5" y="4.5" width="15" height="15" rx="3.5" fill="${on ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="1.5"/>${on ? '<path d="M8.2 12.3l2.6 2.6 5-5.4" fill="none" style="stroke:var(--paper)" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>' : ''}</svg>`;
const BULLET = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><circle cx="12" cy="12" r="2.6" fill="currentColor"/></svg>';
/** Símbolo como aparece: fixos ficam sempre vazados ou sempre preenchidos. */
const filledOf = (it) => { const f = catOf(it.cat).fix; return f ? f === 'cheio' : !!it.done; };
function marker(t, it, i) {
  const ls = t.ls || 'simbolos', k = catOf(it?.cat ?? t.addCat);
  if (ls === 'simbolos' && it && k.fix) return svg(k.shape, k.color, k.fix === 'cheio', 18);
  if (ls === 'check') return CHECK(!!it?.done);
  if (ls === 'bullets') return BULLET;
  if (ls === 'numeros') return `<span class="num">${i + 1}.</span>`;
  return svg(k.shape, k.color, !!it?.done, 18);
}
/** O que a grade mostra: filtro e ordem configurados no lápis. */
function visibleItems(t) {
  const f = t.flt || {}, td = today(), wk = pullBounds().map(ymd);
  let list = t.items.filter((it) => {
    if (f.st === 'afazer' && it.done) return false;
    if (f.st === 'feitas' && !it.done) return false;
    if (f.cats?.length && !f.cats.includes(it.cat)) return false;
    if (f.due === 'com' && !it.due) return false;
    if (f.due === 'sem' && it.due) return false;
    if (f.due === 'hoje' && it.due !== td) return false;
    if (f.due === 'semana' && !(it.due && it.due >= wk[0] && it.due <= wk[1])) return false;
    if (f.due === 'atrasadas' && !(it.due && it.due < td && !it.done)) return false;
    if (f.q && !String(it.text).toLowerCase().includes(f.q.toLowerCase())) return false;
    return true;
  });
  const so = t.sort || 'manual', ci = new Map(S.cfg.cats.map((c, i) => [c.id, i]));
  const cmp = {
    prazo: (a, b) => (a.due || '9999') < (b.due || '9999') ? -1 : (a.due || '9999') > (b.due || '9999') ? 1 : 0,
    simbolo: (a, b) => (ci.get(a.cat) ?? 99) - (ci.get(b.cat) ?? 99),
    alfa: (a, b) => String(a.text).localeCompare(String(b.text), 'pt-BR', { sensitivity: 'base' }),
    recentes: (a, b) => (b.created || '').localeCompare(a.created || ''),
  }[so];
  if (cmp) list = list.map((it, i) => [it, i]).sort((x, y) => cmp(x[0], y[0]) || x[1] - y[1]).map((x) => x[0]);
  if (t.doneLast) list = [...list.filter((it) => !it.done), ...list.filter((it) => it.done)];
  return list;
}
const filtered = (t) => { const f = t.flt || {}; return !!(f.st && f.st !== 'todas' || f.cats?.length || f.due || f.q); };
function listHTML(t, p) {
  const c = catOf(t.addCat), ls = t.ls || 'simbolos';
  const vis = visibleItems(t);
  const items = vis.map((it, i) => {
    const k = catOf(it.cat);
    const strike = ls === 'simbolos' ? k.strike : t.lstrike !== false;
    const st = ls === 'simbolos' ? styleOf(k.b, k.i, k.tcol ? k.color : '') : '';
    return `<li class="it${it.done ? ' done' : ''}${it.done && strike ? ' strike' : ''}${ls !== 'simbolos' && it.done && !strike ? ' dim' : ''}" data-item="${it.id}">
      ${ls === 'simbolos' && k.fix ? `<button class="sym ls-${ls} fixed" data-open aria-label="${esc(k.name)}: ${esc(it.text)}">${marker(t, it, i)}</button>` : `<button class="sym ls-${ls}" data-toggle aria-label="${it.done ? 'Desmarcar' : 'Concluir'}: ${esc(it.text)}">${marker(t, it, i)}</button>`}
      <button class="tx" data-open style="${st}">${esc(it.text)}${it.due && t.showDue !== false ? `<span class="due${!it.done && it.due < today() ? ' late' : ''}">${fmtShort(it.due)}</span>` : ''}</button></li>`;
  }).join('');
  const ph = !t.showTitle && t.title && !t.items.length ? t.title : 'Adicionar…';
  const badge = editing && (filtered(t) || (t.sort && t.sort !== 'manual')) ? `<p class="fbadge">${filtered(t) ? `filtro: mostrando ${vis.length} de ${t.items.length}` : ''}${t.sort && t.sort !== 'manual' ? `${filtered(t) ? ' · ' : ''}ordem: ${{ prazo: 'prazo', simbolo: 'símbolo', alfa: 'A–Z', recentes: 'mais novas' }[t.sort]}` : ''}</p>` : '';
  return `${badge}<ul class="items" style="${styleOf(t.xb, t.xi, t.xc)}">${items}</ul>
    <div class="add">${ls === 'simbolos' ? `<button class="sym" data-addcat aria-label="Símbolo: ${esc(c.name)}">${svg(c.shape, c.color, false, 18)}</button>` : `<span class="sym ls-${ls}" aria-hidden="true">${ls === 'numeros' ? `<span class="num">${vis.length + 1}.</span>` : marker(t, null, 0)}</span>`}<input class="addin" data-addin placeholder="${esc(ph)}" enterkeyhint="enter" autocomplete="off" autocapitalize="sentences" aria-label="Nova linha"></div><div class="slash" hidden></div>`;
}

function monthHTML(t, p) {
  const base = ctxDate(p), off = OFF[t.id] || 0;
  const first = new Date(base.getFullYear(), base.getMonth() + off, 1, 12);
  const n = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
  const ws = S.cfg.weekStart || 0, blanks = (first.getDay() - ws + 7) % 7, td = today();
  let cells = '';
  for (let i = 0; i < blanks; i++) cells += '<span></span>';
  for (let d = 1; d <= n; d++) {
    const k = ymd(new Date(first.getFullYear(), first.getMonth(), d, 12));
    const its = dayItems(k);
    const dots = its.slice(0, 4).map(({ it }) => { const c = catOf(it.cat); return svg(c.shape, c.color, filledOf(it), 8); }).join('') + (its.length > 4 ? '<i>+</i>' : '');
    cells += `<button class="cd${its.length ? ' has' : ''}${k === td ? ' now' : ''}${p.kind === 'd' && k === p.key ? ' sel' : ''}" data-go="dia/${k}" aria-label="${d} de ${MESES[first.getMonth()]}"><b>${d}</b><span class="dots">${dots}</span></button>`;
  }
  const yr = first.getFullYear() !== new Date().getFullYear() ? ' ' + first.getFullYear() : '';
  return `<div class="ch"><button class="ib sm" data-off="-1" aria-label="Mês anterior">${ICON.l}</button><button class="chl" data-go="mes/${ymd(first).slice(0, 7)}">${cap(MESES[first.getMonth()])}${yr}</button><button class="ib sm" data-off="1" aria-label="Próximo mês">${ICON.r}</button></div>
    <div class="dows">${[0, 1, 2, 3, 4, 5, 6].map((i) => `<span>${DL[(i + ws) % 7]}</span>`).join('')}</div><div class="days">${cells}</div>`;
}

function weekHTML(t, p) {
  const a = addDays(weekStartOf(ctxDate(p)), 7 * (OFF[t.id] || 0)), td = today();
  let rows = '';
  for (let i = 0; i < 7; i++) {
    const d = addDays(a, i), k = ymd(d);
    const its = dayItems(k).map(({ t: lt, it }) => { const c = catOf(it.cat); return `<li class="${it.done ? 'done' : ''}${it.done && c.strike ? ' strike' : ''}"><button class="sym xs" data-wtog="${k}|${lt.id}|${it.id}" aria-label="Concluir ${esc(it.text)}">${svg(c.shape, c.color, filledOf(it), 14)}</button><span>${esc(it.text)}</span></li>`; }).join('');
    rows += `<div class="wd${k === td ? ' now' : ''}"><button class="wl" data-go="dia/${k}"><span>${DIAS3[d.getDay()]}</span><b>${d.getDate()}</b></button>
      <div class="wc"><ul>${its}</ul>${WADD === k ? `<input class="addin" data-waddin="${k}" placeholder="Adicionar em ${DIAS[d.getDay()]}…" enterkeyhint="enter" autocomplete="off">` : ''}</div>
      <button class="ib sm wadd" data-wadd="${k}" aria-label="Adicionar em ${DIAS[d.getDay()]}">+</button></div>`;
  }
  const b = addDays(a, 6);
  return `<div class="ch"><button class="ib sm" data-off="-1" aria-label="Semana anterior">${ICON.l}</button><button class="chl" data-go="semana/${ymd(a)}">${a.getDate()} ${MESES[a.getMonth()].slice(0, 3)} – ${b.getDate()} ${MESES[b.getMonth()].slice(0, 3)}</button><button class="ib sm" data-off="1" aria-label="Próxima semana">${ICON.r}</button></div><div class="wk">${rows}</div>`;
}

function habitsHTML(t, p) {
  const base = ctxDate(p), off = OFF[t.id] || 0, td = today();
  let days = [], label;
  if (t.period === 'semana') {
    const a = addDays(weekStartOf(base), 7 * off);
    for (let i = 0; i < 7; i++) days.push(addDays(a, i));
    const b = days[6];
    label = `${a.getDate()} ${MESES[a.getMonth()].slice(0, 3)} – ${b.getDate()} ${MESES[b.getMonth()].slice(0, 3)}`;
  } else {
    const f = new Date(base.getFullYear(), base.getMonth() + off, 1, 12), n = new Date(f.getFullYear(), f.getMonth() + 1, 0).getDate();
    for (let i = 1; i <= n; i++) days.push(new Date(f.getFullYear(), f.getMonth(), i, 12));
    label = cap(MESES[f.getMonth()]);
  }
  const hs = (t.habits || []).map(habOf).filter(Boolean);
  if (!hs.length) return `<p class="muted">Nenhum hábito nesta grade. ${editing ? 'Toque em ⋯ para escolher.' : 'Toque em editar para escolher.'}</p>`;
  const rows = hs.map((h) => {
    const m = S.marks.m[h.id] || {};
    let count = 0;
    const cells = days.map((d) => {
      const k = ymd(d), on = !!m[k]; if (on) count++;
      return `<button class="hc${on ? ' on' : ''}${k === td ? ' now' : ''}" data-hab="${h.id}|${k}" aria-label="${esc(h.name)}, ${d.getDate()}/${pad(d.getMonth() + 1)}" aria-pressed="${on}">${svg(h.shape, h.color, on, 26)}<i>${t.period === 'semana' ? DL[d.getDay()] : d.getDate()}</i></button>`;
    }).join('');
    return `<div class="hab"><div class="hn">${svg(h.shape, h.color, false, 13)}<span>${esc(h.name)}</span><small>${count}/${days.length}</small></div><div class="hcs ${t.period === 'semana' ? 'wk7' : 'mo'}">${cells}</div></div>`;
  }).join('');
  return `<div class="ch"><button class="ib sm" data-off="-1" aria-label="Anterior">${ICON.l}</button><span class="chl">${label}</span><button class="ib sm" data-off="1" aria-label="Próximo">${ICON.r}</button></div>${rows}`;
}

// ---------------- widgets ----------------
/** Chave do período do contador: total, por dia, semana ou mês (pela data da página). */
function cntKey(per, d) {
  if (per === 'dia') return ymd(d);
  if (per === 'semana') return 'w' + ymd(weekStartOf(d));
  if (per === 'mes') return 'm' + ymd(d).slice(0, 7);
  return 'all';
}
function counterHTML(t, p) {
  const per = t.cper || 'sempre', key = cntKey(per, ctxDate(p));
  const cs = (t.counters || []).map((id) => (S.cfg.counters || []).find((c) => c.id === id)).filter(Boolean);
  if (!cs.length) return `<p class="muted">Nenhum contador nesta grade. ${editing ? 'Toque em ⋯ para escolher.' : 'Toque no lápis para escolher.'}</p>`;
  const lbl = { sempre: '', dia: 'hoje', semana: 'nesta semana', mes: 'neste mês' }[per];
  return `<div class="cnts">${cs.map((c) => {
    const n = S.marks.c?.[c.id]?.[key] || 0, goal = +c.goal || 0;
    return `<div class="cn"><div class="cnh">${svg(c.shape, c.color, goal ? n >= goal : n > 0, 14)}<span>${esc(c.name)}</span></div>
      <div class="cnr"><button class="ib sm cnb" data-cnt="${c.id}|-1" aria-label="Menos um">−</button><b>${n}</b><button class="ib sm cnb" data-cnt="${c.id}|1" aria-label="Mais um">+</button></div>
      <small>${goal ? `de ${goal}` : ''}${goal && lbl ? ' ' : ''}${lbl}</small></div>`;
  }).join('')}</div>`;
}
function clockHTML(t) {
  if (t.clk === 'digital') return `<div class="clk dig" data-clock data-sec="${t.sec ? 1 : 0}"><b class="ct"></b><span class="cdt"></span></div>`;
  let ticks = '';
  for (let i = 0; i < 12; i++) ticks += `<line x1="50" y1="${i % 3 ? 9 : 7}" x2="50" y2="12" transform="rotate(${i * 30} 50 50)" stroke="currentColor" stroke-width="${i % 3 ? 1 : 1.6}"/>`;
  return `<div class="clk ana" data-clock data-sec="${t.sec ? 1 : 0}"><svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="46" fill="none" stroke="currentColor" stroke-width="1"/>${ticks}
    <line class="hh" x1="50" y1="52" x2="50" y2="28" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/><line class="mh" x1="50" y1="54" x2="50" y2="16" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>
    ${t.sec ? '<line class="sh" x1="50" y1="58" x2="50" y2="12" stroke="#b53b2c" stroke-width=".8"/>' : ''}<circle cx="50" cy="50" r="2" fill="currentColor"/></svg><span class="cdt"></span></div>`;
}
function tickClocks() {
  const els = view.querySelectorAll('[data-clock]');
  if (!els.length) return;
  const n = new Date(), h = n.getHours(), m = n.getMinutes(), sec = n.getSeconds();
  const date = `${DIAS[n.getDay()]}, ${n.getDate()} de ${MESES[n.getMonth()]}`;
  els.forEach((el) => {
    const ct = el.querySelector('.ct');
    if (ct) ct.textContent = `${pad(h)}:${pad(m)}${el.dataset.sec === '1' ? ':' + pad(sec) : ''}`;
    el.querySelector('.hh')?.setAttribute('transform', `rotate(${(h % 12) * 30 + m / 2} 50 50)`);
    el.querySelector('.mh')?.setAttribute('transform', `rotate(${m * 6 + sec / 10} 50 50)`);
    el.querySelector('.sh')?.setAttribute('transform', `rotate(${sec * 6} 50 50)`);
    const cd = el.querySelector('.cdt'); if (cd.textContent !== date) cd.textContent = date;
  });
}
setInterval(tickClocks, 1000);
function countHTML(t) {
  if (!isDate(t.date)) return `<p class="muted">Escolha a data em ${editing ? '⋯' : 'editar › ⋯'}.</p>`;
  const days = Math.round((parse(t.date) - parse(today())) / 864e5);
  const txt = days > 1 ? 'dias' : days === 1 ? 'dia' : days === 0 ? 'é hoje' : days === -1 ? 'dia atrás' : 'dias atrás';
  return `<div class="cnt"><b>${days === 0 ? '✦' : Math.abs(days)}</b><span>${txt}${t.showTitle || !t.title ? '' : ' · ' + esc(t.title)}</span><small>${(() => { const d = parse(t.date); return `${d.getDate()} ${MESES[d.getMonth()].slice(0, 3)} ${d.getFullYear()}`; })()}</small></div>`;
}

// ---------------- casa e cadernos ----------------
const liveSheets = (b) => b.sheets.map((id) => S.pages[id]).filter((p) => p && !p.del);
function greeting() { const h = new Date().getHours(); return h < 5 ? 'Boa noite' : h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite'; }
const bookCover = (b) => coverHTML(b, S.pages['capa-' + b.id]?.img, S.cfg.books.indexOf(b));
const touched = (b) => Math.max(b.u || 0, ...b.sheets.map((id) => S.pages[id]?.u || 0));
function sortedBooks() {
  const mode = S.cfg.bookSort || 'recente';
  const cmp = mode === 'alfa' ? (a, b) => a.name.localeCompare(b.name, 'pt-BR', { sensitivity: 'base' }) : (a, b) => touched(b) - touched(a);
  return [...S.cfg.books.filter((b) => b.fav).sort(cmp), ...S.cfg.books.filter((b) => !b.fav).sort(cmp)];
}
const STAR = (on) => `<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M12 4.2l2.3 4.9 5.3.6-3.9 3.6 1.1 5.3L12 15.9l-4.8 2.7 1.1-5.3-3.9-3.6 5.3-.6Z" fill="${on ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round"/></svg>`;
function casaHTML() {
  const name = (S.cfg.name || '').trim();
  const d = new Date();
  const mode = S.cfg.bookSort || 'recente';
  const cols = [2, 3, 4].includes(S.cfg.bookCols) ? S.cfg.bookCols : 3;
  const books = sortedBooks().map((b) => {
    const n = liveSheets(b).length;
    return `<a class="bk" href="#c/${b.id}">${bookCover(b)}<b>${b.fav ? `<i class="star" aria-label="Favorito">${STAR(true)}</i>` : ''}${esc(b.name)}</b><span>${n ? n + (n === 1 ? ' folha' : ' folhas') : 'vazio'}</span></a>`;
  }).join('');
  return `<a class="gear" href="#ajustes" aria-label="Ajustes">${biSvg('ajustes')}</a><header class="hello"><h1>${greeting()}${name ? ', ' + esc(name) : ''}</h1><p class="sub">${cap(DIAS[d.getDay()])}, ${d.getDate()} de ${MESES[d.getMonth()]}</p></header>
    <div class="sortrow"><span class="sorts">${[['recente', 'mexidos por último'], ['alfa', 'A–Z']].map(([v, l]) => `<button class="lk${mode === v ? ' on' : ''}" data-bsort="${v}" aria-pressed="${mode === v}">${l}</button>`).join('')}</span>
      <span class="sorts" aria-label="Cadernos por linha">${[2, 3, 4].map((n) => `<button class="lk${cols === n ? ' on' : ''}" data-bcols="${n}" aria-pressed="${cols === n}" aria-label="${n} por linha">${n}</button>`).join('')}<span class="muted">por linha</span></span></div>
    <div class="lib bc${cols}">${books}<button class="bk" data-newbook><span class="cover new"><span>+</span></span><b>Novo caderno</b><span>&nbsp;</span></button></div>
    <div class="quick"><a href="#dia">Hoje</a><a href="#semana">Esta semana</a><a href="#mes">Este mês</a><a href="#ano">Este ano</a></div>${loginHint()}`;
}
function bookHTML(b) {
  const sheets = liveSheets(b);
  return `<header class="ph bkh"><button class="mini" data-cover aria-label="Editar capa">${bookCover(b)}<span>capa</span></button><div class="pht"><a class="lk back" href="#casa">‹ cadernos</a>
      ${editing ? `<input class="h1in ts-m" data-bname value="${esc(b.name)}" aria-label="Nome do caderno">` : `<h1 class="ts-m">${esc(b.name)}</h1>`}</div>
    <div class="pha"><button class="ib${b.fav ? ' faved' : ''}" data-bfav aria-pressed="${!!b.fav}" aria-label="${b.fav ? 'Tirar dos favoritos' : 'Favoritar'}">${STAR(!!b.fav)}</button><button class="ib edit${editing ? ' on' : ''}" data-edit aria-label="${editing ? 'Pronto' : 'Editar'}" title="${editing ? 'Pronto' : 'Editar'}">${editing ? ICON.ok : ICON.pen}</button></div></header>
    <ul class="sheets" data-book="${b.id}">${sheets.map((p) => `<li><a href="#f/${p.id}">${esc(p.title || 'Sem título')}</a>${S.cfg.home === 'f:' + p.id ? '<span class="tag">abre o app</span>' : ''}${editing ? `<span class="mv"><button class="ib sm" data-smv="${p.id}|-1" aria-label="Subir">↑</button><button class="ib sm" data-smv="${p.id}|1" aria-label="Descer">↓</button></span>` : ''}</li>`).join('') || '<li class="muted">Nenhuma folha ainda.</li>'}</ul>
    <div class="chips" data-book="${b.id}"><button data-newsheet>+ Nova folha</button>${editing ? '<button class="danger" data-bdel>Apagar caderno</button>' : ''}</div>`;
}

// ---------------- ajustes ----------------
const STATUS = { local: 'Só neste aparelho', conectando: 'Conectando…', sincronizando: 'Sincronizando…', salvando: 'Salvando…', ok: 'Tudo salvo na conta', offline: 'Sem internet — salvo no aparelho', erro: 'Erro ao sincronizar' };
const listOf = (kind) => (kind === 'cats' ? S.cfg.cats : kind === 'counters' ? (S.cfg.counters ||= []) : S.cfg.habits);
function editorRows(kind) {
  const list = listOf(kind);
  return list.map((c) => `<div class="er" data-er="${kind}|${c.id}">
    <button class="sym" data-ershape aria-label="Trocar símbolo">${svg(c.shape, c.color, false, 22)}</button>
    <span class="pv" aria-hidden="true">${svg(c.shape, c.color, true, 22)}</span>
    <input data-ername value="${esc(c.name)}" aria-label="Nome">
    <button class="swb" data-ercolor style="background:${safeColor(c.color)}" aria-label="Cor"></button>
    ${kind === 'counters' ? `<label class="sc">meta<input data-ergoal value="${esc(c.goal || '')}" inputmode="numeric" placeholder="—" aria-label="Meta"></label>` : ''}
    ${kind === 'cats' ? `<label class="sc" title="Atalho: escreva /atalho e espaço numa lista">/<input data-ershort value="${esc(c.short || '')}" placeholder="atalho" maxlength="12" autocapitalize="off" autocomplete="off" spellcheck="false" aria-label="Atalho"></label>` : ''}
    <button class="ib sm" data-erdel aria-label="Apagar">×</button>
    ${kind === 'cats' ? `<div class="ckr"><span class="muted">Ao tocar no símbolo:</span><select data-erfix aria-label="Comportamento">${[['', 'concluir (vazado → preenchido)'], ['vazio', 'nada: sempre vazado'], ['cheio', 'nada: sempre preenchido']].map(([v, l]) => `<option value="${v}"${(c.fix || '') === v ? ' selected' : ''}>${l}</option>`).join('')}</select></div>` : ''}
    ${kind === 'cats' ? `<div class="ckr"><span class="muted">Quando escrito:</span>${[['strike', 'riscar ao concluir'], ['tcol', 'texto na cor'], ['b', 'negrito'], ['i', 'itálico']].map(([f, l]) => `<label class="ck"><input type="checkbox" data-erflag="${f}" ${c[f] ? 'checked' : ''}> ${l}</label>`).join('')}</div>` : ''}</div>`).join('');
}
function rulesHTML(c) {
  c.rules = NT.rules(c);
  const fields = [['sempre', 'Sempre'], ['cat', 'Símbolo'], ['done', 'Feito'], ['caderno', 'Caderno'], ['folha', 'Folha'], ['grade', 'Título da grade'], ...S.cfg.props.map((pr) => ['p:' + pr.id, pr.name || 'Sem nome'])];
  const tpls = [['', 'Sem template'], ['default', 'Template padrão do banco'], ...(c.templates || []).map((x) => [x.id, x.name])];
  const tplSel = (attr, v) => `<select ${attr} aria-label="Template do Notion">${tpls.map(([id, l]) => `<option value="${esc(id)}"${(v || '') === id ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select>`;
  const names = Object.keys(c.schema || {});
  const av = (r) => {
    const opt = (list) => `<select data-rav aria-label="Valor no Ponto">${list.map(([v, l]) => `<option value="${esc(v)}"${String(r.av) === String(v) ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select>`;
    if (r.f === 'sempre') return '';
    if (r.f === 'cat') return opt(S.cfg.cats.map((x) => [x.id, x.name]));
    if (r.f === 'caderno') return opt([['', ''], ...S.cfg.books.map((x) => [x.name, x.name])]);
    if (r.f === 'folha') return `<input data-rav value="${esc(r.av || '')}" placeholder="nome da folha, ou dia / semana / mês" aria-label="Folha">`;
    if (r.f === 'done') return opt([['sim', 'sim'], ['não', 'não']]);
    const pr = S.cfg.props.find((x) => 'p:' + x.id === r.f);
    if (pr?.type === 'check') return opt([['sim', 'marcada'], ['não', 'desmarcada']]);
    if (pr?.type === 'opcao') return opt([['', ''], ...String(pr.options || '').split(',').map((o) => o.trim()).filter(Boolean).map((o) => [o, o])]);
    return `<input data-rav value="${esc(r.av || '')}" placeholder="valor" aria-label="Valor no Ponto">`;
  };
  return `<p class="lab">Template ao criar (quando nenhuma regra escolher outro)</p>${tplSel('data-tpldef', c.tplDefault)}
    <p class="lab">Regras</p>
    ${c.rules.map((r) => `<div class="rule" data-rule="${r.id}">
    <div class="rl"><span class="rk">No Ponto</span><select data-rf aria-label="Campo no Ponto">${fields.map(([v, l]) => `<option value="${esc(v)}"${r.f === v ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select>${av(r)}</div>
    <div class="rl"><span class="rk">No Notion</span><input data-rprop list="np-${c.id}" value="${esc(r.prop || '')}" placeholder="Propriedade (opcional)" aria-label="Propriedade no Notion"><input data-rval value="${esc(r.val || '')}" placeholder="Valor ou fórmula" aria-label="Valor no Notion"></div>
    ${r.dir !== 'in' ? `<div class="rl"><span class="rk">Template</span>${tplSel('data-rtpl', r.tpl)}</div>` : ''}
    <div class="rl">${seg('rdir', r.dir || 'both', [['both', '↔ Os dois'], ['out', '→ Ao enviar'], ['in', '← Ao trazer']])}<button class="ib sm" data-rdel aria-label="Apagar regra">×</button></div></div>`).join('')}
    <datalist id="np-${c.id}">${names.map((x) => `<option value="${esc(x)}">`).join('')}</datalist>
    <div class="chips"><button data-rnew>+ Nova regra</button></div>`;
}
function notionHTML() {
  const n = S.cfg.notion || {};
  const cs = NT.conns();
  const list = cs.map((c) => `<div class="conn" data-conn="${c.id}">
    <div class="row"><input class="grow" data-cname value="${esc(c.name)}" aria-label="Nome do banco"></div>
    <p class="muted">${c.schema ? `${Object.keys(c.schema).length} colunas · ${(c.templates || []).length} templates` : 'Colunas ainda não lidas'}</p>
    <div class="row">${seg('cauto', c.auto === false ? 0 : 1, [[1, 'Envio automático'], [0, 'Só quando eu mandar']])}</div>
    <div class="chips"><button data-csend>Enviar…</button><button data-cpull>Trazer…</button><button class="lk" data-cschema>atualizar colunas e templates</button></div>
    <details class="help"${OPEN_RULES.has(c.id) ? ' open' : ''} data-rulesbox><summary>Regras, templates e fórmulas</summary>
      <p class="muted">Ex.: no Ponto, símbolo Faculdade ↔ no Notion, Área = Faculdade. "Ao enviar" preenche a coluna lá; "ao trazer" escolhe o símbolo, o feito ou uma propriedade sua aqui. Vale a primeira regra que bater. Propriedades suas com o mesmo nome de uma coluna vão e voltam sozinhas.</p>
      <p class="muted">Fórmulas no valor: {texto} {simbolo} {feito} {data} {prazo} {criada} {concluida} {notas} {folha} {caderno} {grade} {hoje} {prop:Matéria}. Datas aceitam dias a mais ou a menos: {prazo-1}, {hoje+7}.</p>
      ${rulesHTML(c)}</details>
    <button class="lk danger" data-cdel>desconectar este banco</button></div>`).join('');
  return `<section class="set"><h2>Notion</h2>
    <p class="muted">Grades ficam só no app até você ligar uma a um banco (lápis › ⋯ da grade › Notion). Ligada, tudo que entra nela vai para lá automaticamente; se preferir, troque o banco para "só quando eu mandar" e use "Enviar…". Como montar o conector: NOTION.md.</p>
    <label class="f">Endereço do conector<input data-nf="url" value="${esc(n.url || '')}" placeholder="https://ponto-notion.seu-nome.workers.dev" inputmode="url"></label>
    ${n.token ? `<p>Conta do Notion conectada${n.workspace ? `: <b>${esc(n.workspace)}</b>` : ''}</p><div class="chips"><button data-ntest>Testar</button><button data-noauth>Trocar páginas que o Ponto vê</button><button class="lk danger" data-nout>desconectar conta</button></div>`
      : `<div class="chips"><button class="btn prim" data-noauth>Conectar com o Notion</button></div>
      <details class="help"><summary>Ou usar um token próprio</summary><label class="f">Chave do conector (PONTO_KEY)<input data-nf="key" value="${esc(n.key || '')}" type="password" autocomplete="off"></label><div class="chips"><button data-ntest>Testar conexão</button></div></details>`}
    ${list}
    ${NT.linked() ? `<p class="lab">Conectar ${cs.length ? 'outro' : 'um'} banco</p>
    ${n.token ? `<div class="chips"><button data-nlist>Escolher entre meus bancos…</button></div>` : ''}` : ''}
    ${NT.linked() ? `<label class="f">${n.token ? 'Ou cole o link' : 'Link'} do banco do Notion (ou de uma página, para criar um banco novo dentro dela)<input id="nparent" placeholder="https://www.notion.so/…"></label>
    <div class="chips"><button data-nuse>Usar este banco</button><button data-ncreate>Criar banco novo nesta página</button></div>` : ''}
    <p class="msg" id="nmsg">${NT.N.pending ? NT.N.pending + ' na fila para o Notion. ' : ''}${esc(NT.N.error)}</p></section>`;
}
const OPEN_RULES = new Set();
function settingsHTML() {
  const homeOpts = [['dia', 'Dia (hoje)'], ['semana', 'Semana'], ['mes', 'Mês'], ...S.cfg.books.flatMap((b) => b.sheets.map((id) => S.pages[id]).filter((p) => p && !p.del).map((p) => ['f:' + p.id, b.name + ' › ' + (p.title || 'Sem título')]))];
  let conta;
  if (!S.configured) conta = '<p class="muted">Sincronização desligada (sem Firebase em js/config.js).</p>';
  else if (!S.ready) conta = `<p class="muted">${navigator.onLine ? 'Carregando login…' : 'Sem internet. Tudo continua salvo neste aparelho.'}</p>`;
  else if (S.user) conta = `<p>${esc(S.user.email || S.user.name)}</p><p class="muted">${STATUS[S.status] || ''}${S.status === 'erro' && S.error ? ': ' + esc(S.error) : ''}</p><button class="btn" data-logout>Sair</button>`;
  else conta = `<p class="muted">Entre com a mesma conta do Atelier e da Oficina para ver o Ponto em qualquer aparelho.</p>
    <button class="btn prim" data-google>Entrar com Google</button>
    <div class="login"><input id="em" type="email" autocomplete="email" placeholder="e-mail"><input id="pw" type="password" autocomplete="current-password" placeholder="senha">
    <div class="chips"><button data-login>Entrar</button><button data-signup>Criar conta</button><button class="lk" data-reset>esqueci a senha</button></div></div><p class="msg" id="msg"></p>`;
  const props = S.cfg.props.map((pr) => `<div class="er" data-pr="${pr.id}"><input data-prname value="${esc(pr.name)}" aria-label="Nome da propriedade">
    <select data-prtype aria-label="Tipo">${[['texto', 'Texto'], ['data', 'Data'], ['numero', 'Número'], ['opcao', 'Opções'], ['check', 'Caixinha']].map(([v, l]) => `<option value="${v}"${pr.type === v ? ' selected' : ''}>${l}</option>`).join('')}</select>
    ${pr.type === 'opcao' ? `<input data-propts value="${esc(pr.options || '')}" placeholder="opções, separadas, por vírgula" aria-label="Opções">` : ''}
    <button class="ib sm" data-prdel aria-label="Apagar">×</button></div>`).join('');
  return `<header class="ph"><div class="pht"><h1 class="ts-m">Ajustes</h1></div></header>
  <section class="set"><h2>Conta</h2>${conta}</section>
  <section class="set"><h2>Seu nome</h2><input data-name value="${esc(S.cfg.name || '')}" placeholder="Como quer ser chamada" aria-label="Seu nome" autocomplete="nickname"></section>
  ${barSettingsHTML()}
  <section class="set"><h2>Aparência</h2>${seg('theme', S.cfg.theme || 'claro', [['claro', 'Claro'], ['escuro', 'Escuro'], ['auto', 'Igual ao celular']])}</section>
  <section class="set"><h2>Ao abrir o app</h2><select data-home aria-label="Página inicial">${homeOpts.map(([v, l]) => `<option value="${esc(v)}"${S.cfg.home === v ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select></section>
  <section class="set"><h2>Símbolos</h2><p class="muted">Vazado é a fazer; preenchido é feito. Toque no símbolo ou na cor para trocar.</p>${editorRows('cats')}<button class="lk" data-newcat>+ novo símbolo</button></section>
  <section class="set"><h2>Hábitos</h2>${editorRows('habits')}<button class="lk" data-newhab>+ novo hábito</button></section>
  <section class="set"><h2>Contadores</h2><p class="muted">Para contar quantas vezes você fez algo. Coloque numa grade do tipo Contador.</p>${editorRows('counters')}<button class="lk" data-newcnt>+ novo contador</button></section>
  <section class="set"><h2>Propriedades das tarefas</h2><p class="muted">Sempre existem: prazo, criada em, concluída em e notas. Crie outras aqui.</p>${props}<button class="lk" data-newprop>+ nova propriedade</button></section>
  <section class="set"><h2>Modelos</h2><div class="chips"><a class="btn" href="#modelo/dia">Dia</a><a class="btn" href="#modelo/semana">Semana</a><a class="btn" href="#modelo/mes">Mês</a><a class="btn" href="#modelo/ano">Ano</a></div><p class="muted">Mudar um modelo vale do período atual para frente; dias, semanas, meses e anos que já passaram ficam como estavam.</p>
    <p class="lab">Semana começa no</p><div class="chips"><button data-ws="0" aria-pressed="${!S.cfg.weekStart}">Domingo</button><button data-ws="1" aria-pressed="${S.cfg.weekStart === 1}">Segunda</button></div></section>
  ${notionHTML()}
  <section class="set"><h2>Cópia de segurança</h2><div class="chips"><button data-export>Baixar cópia (.json)</button><label class="btn">Restaurar cópia<input type="file" accept="application/json,.json" data-import hidden></label></div></section>
  <p class="muted foot">Ponto · seus dados ficam no aparelho e, com a conta, no Firebase.</p>`;
}

// ---------------- folhas de ajuste (sheets) ----------------
function openSheet(draw, h = {}) {
  closeSheet();
  const bg = document.createElement('div');
  bg.className = 'sbg';
  bg.innerHTML = '<div class="sheet" role="dialog" aria-modal="true"></div>';
  document.body.append(bg);
  const sh = bg.firstChild;
  const redraw = () => { sh.innerHTML = draw(); sh.querySelectorAll('textarea').forEach(autosize); };
  redraw();
  bg.addEventListener('click', (e) => {
    if (e.target === bg || e.target.closest('[data-close]')) return closeSheet();
    h.click?.(e, redraw);
  });
  sh.addEventListener('input', (e) => { if (e.target.tagName === 'TEXTAREA') autosize(e.target); h.input?.(e, redraw); });
  sh.addEventListener('change', (e) => h.change?.(e, redraw));
  SHEET = { bg, onClose: h.close };
  requestAnimationFrame(() => bg.classList.add('in'));
}
function closeSheet() {
  if (!SHEET) return;
  const s = SHEET; SHEET = null; closePop();
  s.onClose?.(); s.bg.remove();
  render();
}
const seg = (attr, cur, opts) => `<div class="seg">${opts.map(([v, l]) => `<button data-${attr}="${v}" aria-pressed="${String(cur) === String(v)}">${l}</button>`).join('')}</div>`;
const swatches = (key, curV) => `<div class="sws"><button class="sw none" data-col="${key}|" aria-pressed="${!curV}" aria-label="Padrão"></button>${COLORS.map(([c, n]) => `<button class="sw" style="background:${c}" data-col="${key}|${c}" aria-pressed="${curV === c}" aria-label="${n}"></button>`).join('')}</div>`;

const TYPE_NAME = { lista: 'lista', texto: 'texto', mes: 'mês', semana: 'semana', habitos: 'hábitos', contador: 'contador', relogio: 'relógio', contagem: 'contagem' };
function pageName(p) {
  if (p.kind === 'p') { const b = S.cfg.books.find((x) => x.sheets.includes(p.id)); return (b ? b.name + ' › ' : '') + (p.title || 'Sem título'); }
  if (p.kind === 'd') { const d = parse(p.key); return `Dia ${d.getDate()}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`; }
  if (p.kind === 'w') { const d = parse(p.key); return `Semana de ${d.getDate()}/${pad(d.getMonth() + 1)}`; }
  if (p.kind === 'm') { const d = parse(p.key + '-01'); return cap(MESES[d.getMonth()]) + ' ' + d.getFullYear(); }
  return p.id;
}
const linkLabel = (p, t) => `${pageName(p)} › ${t.title || TYPE_NAME[t.type] || 'grade'}`;
/** Grades de outras páginas que podem ser ligadas (folhas primeiro, depois dias/semanas/meses mais recentes). */
function linkOptions(p, t) {
  const order = { p: 0, d: 1, w: 2, m: 3 };
  const pages = Object.values(S.pages).filter((x) => x && !x.del && x.tiles && order[x.kind] != null && x.id !== p.id)
    .sort((a, b) => order[a.kind] - order[b.kind] || (a.kind === 'p' ? pageName(a).localeCompare(pageName(b), 'pt-BR') : (b.key || '').localeCompare(a.key || '')))
    .slice(0, 120);
  const cur2 = t.link ? t.link.pg + '|' + t.link.tile : '';
  return pages.map((pg) => {
    const opts = pg.tiles.filter((x) => !x.link && ['lista', 'texto', 'contador', 'habitos'].includes(x.type))
      .map((x) => `<option value="${esc(pg.id + '|' + x.id)}"${cur2 === pg.id + '|' + x.id ? ' selected' : ''}>${esc((x.title || TYPE_NAME[x.type]) + ' (' + TYPE_NAME[x.type] + ')')}</option>`).join('');
    return opts ? `<optgroup label="${esc(pageName(pg))}">${opts}</optgroup>` : '';
  }).join('');
}
function tileSheet(tid) {
  const p = cur, t = findTile(p, tid);
  if (!t) return;
  const draw = () => `<div class="shh"><h3>Grade</h3><button class="lk" data-close>pronto</button></div>
    <label class="f">Título ou pergunta<input data-ttl value="${esc(t.title)}" placeholder="Ex.: Pelo que sou grata hoje?"></label>
    <div class="row">${seg('show', t.showTitle ? 1 : 0, [[1, 'Mostrar título'], [0, 'Sem título']])}</div>
    ${t.showTitle ? `<div class="row">${seg('tf', t.tf || 'sans', [['sans', 'Normal'], ['serif', '<span class="serif">Serifada</span>']])}</div><div class="row">${seg('tsz', t.tsz || 'm', [['p', 'P'], ['m', 'M'], ['g', 'G']])}<div class="seg"><button data-fmt="tb" aria-pressed="${!!t.tb}"><b>N</b></button><button data-fmt="ti" aria-pressed="${!!t.ti}"><i>I</i></button></div></div>${swatches('tc', t.tc)}` : '<p class="muted">Sem título a grade começa direto no conteúdo. O texto acima vira a dica do campo.</p>'}
    <p class="lab">Ligar a uma grade de outra página</p>
    <select data-tlink aria-label="Grade ligada"><option value="">Não ligada (conteúdo próprio)</option>${linkOptions(p, t)}</select>
    <p class="muted">${t.link ? 'Esta grade mostra e edita o conteúdo da original: o que mudar aqui muda lá. Tamanho e título continuam desta página.' : 'Ligada, ela mostra a mesma lista, texto ou contador de outra página, e tudo que você muda vale para as duas.'}</p>
    ${t.link ? '' : `<p class="lab">Tipo</p>${seg('type', t.type, [['lista', 'Lista'], ['texto', 'Texto'], ['mes', 'Mês'], ['semana', 'Semana'], ['habitos', 'Hábitos'], ['contador', 'Contador'], ['relogio', 'Relógio'], ['contagem', 'Contagem']])}`}
    ${t.type === 'contador' && !t.link ? `<p class="lab">Contar</p>${seg('cper', t.cper || 'sempre', [['sempre', 'No total'], ['dia', 'Por dia'], ['semana', 'Por semana'], ['mes', 'Por mês']])}
      <p class="lab">Contadores nesta grade</p><div class="chips">${(S.cfg.counters || []).map((c) => `<button data-cntt="${c.id}" aria-pressed="${(t.counters || []).includes(c.id)}">${svg(c.shape, c.color, (t.counters || []).includes(c.id), 14)} ${esc(c.name)}</button>`).join('')}</div>
      <div class="row"><input class="grow" data-nc placeholder="Novo contador (ex.: copos de água)" aria-label="Novo contador"><input data-ncg inputmode="numeric" placeholder="meta" aria-label="Meta" style="width:80px;flex:none"><button class="btn" data-newc>Criar</button></div>` : ''}
    ${t.type === 'lista' && !t.link ? `<p class="lab">Estilo da lista</p>${seg('ls', t.ls || 'simbolos', [['simbolos', 'Símbolos'], ['check', 'Caixinha'], ['bullets', 'Marcadores'], ['numeros', 'Números']])}
      <div class="row">${seg('sdue', t.showDue === false ? 0 : 1, [[1, 'Prazo ao lado'], [0, 'Sem prazo ao lado']])}</div>
      ${(t.ls || 'simbolos') !== 'simbolos' ? `<div class="row">${seg('lstrike', t.lstrike === false ? 0 : 1, [[1, 'Riscar ao concluir'], [0, 'Não riscar']])}</div>` : '<p class="muted">Cada símbolo segue o que está em Ajustes › Símbolos.</p>'}
      ${NT.linked() && NT.conns().length ? `<p class="lab">Notion</p>
        <select data-tndb aria-label="Banco do Notion desta grade"><option value=""${!NT.connFor(t) ? ' selected' : ''}>Só no app (sem Notion)</option>${NT.conns().map((c) => `<option value="${c.id}"${t.ndb === c.id ? ' selected' : ''}>${esc(c.name)}</option>`).join('')}</select>
        ${NT.connFor(t) ? `<p class="muted">${NT.connFor(t).auto === false ? 'Este banco só recebe quando você manda.' : 'Tudo que entra nesta grade vai para lá.'}</p><div class="chips"><button data-tpull>Trazer…</button><button data-tsend>Enviar…</button></div>` : ''}` : ''}` : ''}
    ${t.type === 'lista' ? `<details class="help"${t.flt || t.sort ? ' open' : ''}><summary>Filtro e ordem${t.link ? ' (só desta grade)' : ''}</summary>
        <p class="lab">Mostrar</p>${seg('fst', t.flt?.st || 'todas', [['todas', 'Todas'], ['afazer', 'A fazer'], ['feitas', 'Feitas']])}
        <p class="lab">Só estes símbolos</p><div class="chips cats">${S.cfg.cats.map((c) => `<button data-fcat="${c.id}" aria-pressed="${!!t.flt?.cats?.includes(c.id)}">${svg(c.shape, c.color, false, 16)} ${esc(c.name)}</button>`).join('')}</div>
        <p class="lab">Prazo</p>${seg('fdue', t.flt?.due || '', [['', 'Qualquer'], ['com', 'Com prazo'], ['sem', 'Sem prazo'], ['hoje', 'Hoje'], ['semana', 'Esta semana'], ['atrasadas', 'Atrasadas']])}
        <label class="f">Contém o texto<input data-fq value="${esc(t.flt?.q || '')}" placeholder="ex.: lista"></label>
        <p class="lab">Ordem</p>${seg('fsort', t.sort || 'manual', [['manual', 'Como entraram'], ['prazo', 'Prazo'], ['simbolo', 'Símbolo'], ['alfa', 'A–Z'], ['recentes', 'Mais novas']])}
        <div class="row">${seg('fdl', t.doneLast ? 1 : 0, [[0, 'Feitas no lugar'], [1, 'Feitas no fim']])}</div>
        ${filtered(t) ? '<button class="lk" data-fclear>limpar filtro</button>' : ''}
      </details>` : ''}
    ${t.type === 'relogio' ? `<p class="lab">Relógio</p><div class="row">${seg('clk', t.clk || 'analogico', [['analogico', 'Analógico'], ['digital', 'Digital']])}${seg('sec', t.sec ? 1 : 0, [[0, 'Sem segundos'], [1, 'Com segundos']])}</div>` : ''}
    ${t.type === 'contagem' ? `<label class="f">Contar até<input type="date" data-cdate value="${esc(t.date || '')}"></label>` : ''}
    <p class="lab">Largura</p>${seg('w', t.w || 6, [[2, '1/3'], [3, '1/2'], [4, '2/3'], [6, 'Inteira']])}
    <p class="lab">Altura</p>${seg('h', t.h || 0, [[0, 'Cresce com o conteúdo'], [2, 'P'], [3, 'M'], [5, 'G'], [8, 'GG']])}
    ${t.h ? `<p class="lab">Quando o conteúdo passar do tamanho</p>${seg('ov', t.ov || 'rola', [['cresce', 'A grade cresce'], ['rola', 'Rolar dentro da grade'], ['ampliar', 'Tocar para ampliar']])}
      <p class="muted">${{ cresce: 'O tamanho escolhido vira o mínimo; a página fica mais comprida se precisar.', rola: 'A grade mantém a proporção e você rola dentro dela.', ampliar: 'A grade mantém a proporção; um ícone discreto no canto abre ela inteira.' }[t.ov || 'rola']}</p>` : '<p class="muted">A grade vai crescendo e você rola a página.</p>'}
    ${t.type === 'lista' || t.type === 'texto' ? `<p class="lab">Texto</p><div class="row"><div class="seg"><button data-fmt="xb" aria-pressed="${!!t.xb}"><b>N</b></button><button data-fmt="xi" aria-pressed="${!!t.xi}"><i>I</i></button></div></div>${swatches('xc', t.xc)}` : ''}
    ${t.type === 'habitos' ? `<p class="lab">Período</p>${seg('per', t.period || 'mes', [['mes', 'Mensal'], ['semana', 'Semanal']])}
      <p class="lab">Hábitos nesta grade</p><div class="chips">${S.cfg.habits.map((h) => `<button data-habt="${h.id}" aria-pressed="${(t.habits || []).includes(h.id)}">${svg(h.shape, h.color, (t.habits || []).includes(h.id), 14)} ${esc(h.name)}</button>`).join('')}</div>
      <div class="row"><input class="grow" data-nh placeholder="Novo hábito" aria-label="Novo hábito"><button class="btn" data-newh>Criar</button></div>` : ''}
    <p class="lab">Grade</p><div class="chips"><button data-mv="-1">↑ Antes</button><button data-mv="1">↓ Depois</button><button data-dup>Duplicar</button><button class="danger" data-tdel>Apagar</button></div>`;
  openSheet(draw, {
    click(e, redraw) {
      const b = e.target.closest('button');
      if (!b) return;
      const d = b.dataset;
      if (d.type) {
        t.type = d.type;
        if (t.type === 'lista') t.items ||= [];
        if (t.type === 'texto' && t.text == null) t.text = '';
        if (t.type === 'habitos') { t.habits ||= S.cfg.habits.map((h) => h.id); t.period ||= 'mes'; }
        if (t.type === 'contador') { t.counters ||= (S.cfg.counters || []).map((c) => c.id); t.cper ||= 'sempre'; }
      } else if (d.w) t.w = +d.w;
      else if (d.h) t.h = +d.h;
      else if (d.ov) t.ov = d.ov;
      else if (d.tsz) t.tsz = d.tsz;
      else if (d.tf) t.tf = d.tf;
      else if (d.ls) t.ls = d.ls;
      else if (d.fst) (t.flt ||= {}).st = d.fst;
      else if (d.fcat) { const f = (t.flt ||= {}); f.cats ||= []; const i = f.cats.indexOf(d.fcat); i >= 0 ? f.cats.splice(i, 1) : f.cats.push(d.fcat); }
      else if (d.fdue != null) (t.flt ||= {}).due = d.fdue;
      else if (d.fsort) t.sort = d.fsort;
      else if (d.fdl) t.doneLast = d.fdl === '1';
      else if ('fclear' in d) t.flt = {};
      else if ('tpull' in d) { closeSheet(); return pullSheet({ tile: t, page: p }); }
      else if ('tsend' in d) { closeSheet(); return sendSheet({ tile: t, page: p }); }
      else if (d.sdue) t.showDue = d.sdue === '1';
      else if (d.lstrike) t.lstrike = d.lstrike === '1';
      else if (d.clk) t.clk = d.clk;
      else if (d.sec) t.sec = d.sec === '1';
      else if (d.cper) t.cper = d.cper;
      else if (d.cntt) { t.counters ||= []; const i = t.counters.indexOf(d.cntt); i >= 0 ? t.counters.splice(i, 1) : t.counters.push(d.cntt); }
      else if ('newc' in d) {
        const inp = $('[data-nc]', SHEET.bg), name = inp.value.trim();
        if (!name) return inp.focus();
        const i = (S.cfg.counters ||= []).length;
        const c = { id: 'k-' + uid(), name, shape: SHAPES[(i * 5 + 2) % SHAPES.length][0], color: COLORS[(i * 3 + 4) % COLORS.length][0], goal: ($('[data-ncg]', SHEET.bg).value || '').replace(/\D/g, '') };
        S.cfg.counters.push(c); saveCfg(); (t.counters ||= []).push(c.id);
      }
      else if (d.show) t.showTitle = d.show === '1';
      else if (d.fmt) t[d.fmt] = !t[d.fmt];
      else if (d.col) { const [k, v] = d.col.split('|'); t[k] = v; }
      else if (d.per) t.period = d.per;
      else if (d.habt) { t.habits ||= []; const i = t.habits.indexOf(d.habt); i >= 0 ? t.habits.splice(i, 1) : t.habits.push(d.habt); }
      else if ('newh' in d) {
        const inp = $('[data-nh]', SHEET.bg), name = inp.value.trim();
        if (!name) return inp.focus();
        const h = { id: 'h-' + uid(), name, shape: SHAPES[(S.cfg.habits.length * 3) % SHAPES.length][0], color: COLORS[(S.cfg.habits.length * 5 + 2) % COLORS.length][0] };
        S.cfg.habits.push(h); saveCfg(); (t.habits ||= []).push(h.id);
      } else if (d.mv) {
        const i = p.tiles.indexOf(t), j = i + +d.mv;
        if (j < 0 || j >= p.tiles.length) return;
        p.tiles.splice(i, 1); p.tiles.splice(j, 0, t);
      } else if ('dup' in d) {
        const c = clone(t); c.id = uid(); (c.items || []).forEach((it) => { it.id = uid(); delete it.nid; });
        p.tiles.splice(p.tiles.indexOf(t) + 1, 0, c);
      } else if ('tdel' in d) {
        if (!confirm('Apagar esta grade?')) return;
        p.tiles.splice(p.tiles.indexOf(t), 1); commit(p); closeSheet(); return;
      } else return;
      commit(p); render(); redraw();
    },
    input(e) {
      if (e.target.matches('[data-ttl]')) { t.title = e.target.value; commitSoon(p); renderSoon(); }
      else if (e.target.matches('[data-cdate]')) { t.date = e.target.value; commit(p); render(); }
      else if (e.target.matches('[data-fq]')) { (t.flt ||= {}).q = e.target.value; commitSoon(p); renderSoon(); }
    },
    change(e, redraw) {
      if (e.target.matches('[data-tlink]')) {
        const v = e.target.value;
        if (!v) { const s2 = src(t); if (s2 && confirm('Desligar? Esta grade fica com uma cópia do conteúdo atual.')) { const c = clone(s2.t); Object.assign(t, { type: c.type, items: (c.items || []).map((x) => ({ ...x, id: uid(), nid: '' })), text: c.text, counters: c.counters, cper: c.cper, habits: c.habits, period: c.period, ls: c.ls }); } delete t.link; }
        else { const [pg, tile2] = v.split('|'); t.link = { pg, tile: tile2 }; const s2 = src(t); if (s2) { t.type = s2.t.type; if (!t.title) t.title = s2.t.title; } }
        commit(p); render(); redraw(); return;
      }
      if (e.target.matches('[data-tndb]')) {
        t.ndb = e.target.value; commit(p);
        const c = NT.connFor(t);
        if (c && c.auto !== false && p.kind !== 't') t.items.forEach((it) => NT.queueItem(p.id, t.id, it.id));
        redraw();
      }
    },
  });
}

function itemSheet(p, tid, iid) {
  const t = findTile(p, tid), it = t?.items.find((x) => x.id === iid);
  if (!t || !it) return;
  const before = JSON.stringify(it);
  it.props ||= {};
  const propField = (pr) => {
    const v = it.props[pr.id] ?? '';
    if (pr.type === 'data') return `<input type="date" data-prop="${pr.id}" value="${esc(v)}">`;
    if (pr.type === 'numero') return `<input type="number" inputmode="decimal" data-prop="${pr.id}" value="${esc(v)}">`;
    if (pr.type === 'check') return `<input type="checkbox" data-prop="${pr.id}" ${v ? 'checked' : ''}>`;
    if (pr.type === 'opcao') return `<select data-prop="${pr.id}"><option value=""></option>${String(pr.options || '').split(',').map((o) => o.trim()).filter(Boolean).map((o) => `<option${o === v ? ' selected' : ''}>${esc(o)}</option>`).join('')}</select>`;
    return `<input data-prop="${pr.id}" value="${esc(v)}">`;
  };
  const draw = () => {
    const k = catOf(it.cat);
    return `<div class="shh">${k.fix ? `<span class="sym big">${svg(k.shape, k.color, k.fix === 'cheio', 26)}</span>` : `<button class="sym big" data-done aria-label="${it.done ? 'Desmarcar' : 'Concluir'}">${svg(k.shape, k.color, it.done, 26)}</button>`}<button class="lk" data-close>pronto</button></div>
    <textarea class="ta big" data-itext rows="1" aria-label="Texto">${esc(it.text)}</textarea>
    <div class="chips cats">${S.cfg.cats.map((c) => `<button data-icat="${c.id}" aria-pressed="${c.id === it.cat}">${svg(c.shape, c.color, false, 16)} ${esc(c.name)}</button>`).join('')}</div>
    <div class="props">
      <label>Prazo<input type="date" data-due value="${esc(it.due || '')}"></label>
      <label>Concluída em<input type="date" data-doneat value="${esc(it.doneAt || '')}"></label>
      <label>Criada em<span>${it.created ? fmtLong(it.created) : '—'}</span></label>
      ${S.cfg.props.map((pr) => `<label>${esc(pr.name || 'Sem nome')}${propField(pr)}</label>`).join('')}
    </div>
    <label class="f">Notas<textarea class="ta" data-notes rows="2">${esc(it.notes || '')}</textarea></label>
    <p class="muted">${NT.ready() && p.kind !== 't' ? (it.nid ? 'No Notion ✓' : 'Vai para o Notion') : ''}</p>
    <div class="chips">${p.kind === 'd' ? '<button data-mig>Levar para amanhã</button>' : ''}<button class="danger" data-idel>Apagar</button></div>`;
  };
  const set = () => { commitSoon(p); };
  openSheet(draw, {
    click(e, redraw) {
      const b = e.target.closest('button'); if (!b) return;
      const d = b.dataset;
      if ('done' in d) { it.done = !it.done; it.doneAt = it.done ? today() : ''; }
      else if (d.icat) it.cat = d.icat;
      else if ('mig' in d) { closeSheet(); migrate(p, t, it); render(); return; }
      else if ('idel' in d) { SHEET.onClose = null; closeSheet(); removeItem(p, t, it); render(); return; }
      else return;
      set(); redraw();
    },
    input(e) {
      const el = e.target, d = el.dataset;
      if ('itext' in d) it.text = el.value.replace(/\n/g, ' ');
      else if ('notes' in d) it.notes = el.value;
      else if ('due' in d) it.due = el.value;
      else if ('doneat' in d) it.doneAt = el.value;
      else if (d.prop) it.props[d.prop] = el.type === 'checkbox' ? el.checked : el.value;
      else return;
      set();
    },
    change(e) { if (e.target.dataset.prop && e.target.type === 'checkbox') { it.props[e.target.dataset.prop] = e.target.checked; set(); } },
    close() {
      if (!it.text.trim()) { const i = t.items.indexOf(it); if (i >= 0) t.items.splice(i, 1); if (it.nid) NT.queueArchive(it.nid); commit(p); return; }
      if (JSON.stringify(it) !== before) { commit(p); if (notionOk(p)) NT.queueItem(p.id, t.id, it.id); }
    },
  });
}

// ---------------- cores (hex + favoritas) ----------------
const isHex = (v) => /^#[0-9a-f]{6}$/i.test(v || '');
function colorField(key, val, { auto } = {}) {
  const favs = S.cfg.favColors || [];
  const sw = (c, extra = '') => `<button class="sw" style="background:${c}" data-cset="${key}|${c}" aria-pressed="${val === c}" aria-label="${c}"${extra}></button>`;
  return `<div class="cf" data-cf="${key}">
    <div class="sws">${auto ? `<button class="sw none" data-cset="${key}|" aria-pressed="${!val}" aria-label="Automática"></button>` : ''}${COVER_COLORS.map(([c]) => sw(c)).join('')}</div>
    ${favs.length ? `<div class="sws favs"><span class="muted">Favoritas</span>${favs.map((c) => `<span class="favw">${sw(c)}<button class="unfav" data-cunfav="${c}" aria-label="Tirar ${c} das favoritas">×</button></span>`).join('')}</div>` : ''}
    <div class="row hexrow"><span class="swb" data-cprev style="background:${isHex(val) ? val : 'transparent'}"></span>
      <input class="hex" data-chex="${key}" value="${esc(val || '')}" placeholder="#3f5a4a" maxlength="7" autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="Código hex">
      <label class="btn">Escolher<input type="color" data-cpick="${key}" value="${isHex(val) ? val : '#3f5a4a'}"></label>
      <button class="btn" data-cfav="${key}" ${isHex(val) && !favs.includes(val.toLowerCase()) ? '' : 'disabled'}>☆ Favoritar</button></div></div>`;
}
/** Trata cliques/entradas de colorField. set(key, valor) aplica; devolve true se tratou. */
function colorEvent(e, set, redraw) {
  const el = e.target.closest('[data-cset],[data-cfav],[data-cunfav]') || e.target, d = el.dataset || {};
  if (e.type === 'click') {
    if (d.cset != null) { const [k, v] = d.cset.split('|'); set(k, v); redraw(); return true; }
    if (d.cfav) { const v = el.closest('[data-cf]').querySelector('[data-chex]').value.trim().toLowerCase(); if (isHex(v)) { S.cfg.favColors = [...new Set([...(S.cfg.favColors || []), v])].slice(-30); saveCfg(); redraw(); } return true; }
    if (d.cunfav) { S.cfg.favColors = (S.cfg.favColors || []).filter((c) => c !== d.cunfav); saveCfg(); redraw(); return true; }
  }
  if (d.chex && e.type === 'input') {
    let v = el.value.trim(); if (v && v[0] !== '#') v = '#' + v;
    const row = el.closest('[data-cf]');
    if (isHex(v)) { set(d.chex, v.toLowerCase(), true); row.querySelector('[data-cprev]').style.background = v; const f = row.querySelector('[data-cfav]'); if (f) f.disabled = (S.cfg.favColors || []).includes(v.toLowerCase()); }
    return true;
  }
  if (d.cpick && (e.type === 'change' || e.type === 'input')) { set(d.cpick, el.value.toLowerCase(), e.type === 'input'); if (e.type === 'change') redraw(); else { const row = el.closest('[data-cf]'); row.querySelector('[data-cprev]').style.background = el.value; row.querySelector('[data-chex]').value = el.value; } return true; }
  return false;
}

// ---------------- capa ----------------
function coverSheet(b) {
  b.cover = { ...defaultCover(S.cfg.books.indexOf(b)), ...(b.cover || {}) };
  const c = b.cover;
  const imgPage = () => S.pages['capa-' + b.id];
  const draw = () => `<div class="shh"><h3>Capa de ${esc(b.name)}</h3><button class="lk" data-close>pronto</button></div>
    <div class="cvprev">${bookCover(b)}</div>
    <p class="lab">Fundo</p>${seg('cvk', c.kind, [['cor', 'Cor'], ['estampa', 'Estampa'], ['imagem', 'Imagem']])}
    ${c.kind === 'estampa' ? `<div class="pats">${PATTERNS.map(([id, n]) => `<button data-cvpat="${id}" aria-pressed="${c.pattern === id}" aria-label="${n}">${coverHTML({ name: '', cover: { ...c, kind: 'estampa', pattern: id, label: 'nenhuma', spine: false, band: false } }, null)}<small>${n}</small></button>`).join('')}</div>` : ''}
    ${c.kind === 'imagem' ? `<div class="chips"><label class="btn">${imgPage()?.img ? 'Trocar imagem' : 'Escolher imagem'}<input type="file" accept="image/*" data-cvimg hidden></label>${imgPage()?.img ? '<button data-cvimgdel>Remover imagem</button>' : ''}</div><p class="muted">A imagem é cortada em 3:4 e reduzida para sincronizar rápido.</p>` : ''}
    <p class="lab">${c.kind === 'imagem' ? 'Cor de fundo (aparece por trás da imagem)' : c.kind === 'estampa' ? 'Cor da estampa' : 'Cor'}</p>${colorField('color', c.color)}
    <p class="lab">Lombada</p>${seg('cvspine', c.spine ? 1 : 0, [[1, 'Com lombada'], [0, 'Sem lombada']])}
    ${c.spine ? colorField('spineColor', c.spineColor, { auto: true }) : ''}
    <p class="lab">Etiqueta para escrever</p>${seg('cvlabel', c.label || 'nenhuma', [['nenhuma', 'Nenhuma'], ['circulo', 'Círculo'], ['quadrado', 'Quadrado'], ['retangulo', 'Retângulo']])}
    ${c.label && c.label !== 'nenhuma' ? `<label class="f">Escrito na etiqueta<input data-cvtext value="${esc(c.labelText ?? '')}" placeholder="${esc(b.name)} (o nome do caderno)"></label>
      <div class="row">${seg('cvpos', c.labelPos || 'alto', [['alto', 'No alto'], ['meio', 'No meio'], ['baixo', 'Embaixo']])}</div>
      <div class="row">${seg('cvfont', c.labelFont || 'serif', [['sans', 'Normal'], ['serif', '<span class="serif">Serifada</span>']])}${seg('cvhide', c.labelHide ? 1 : 0, [[0, 'Com texto'], [1, 'Em branco']])}</div>` : ''}
    <p class="lab">Elástico</p>${seg('cvband', c.band ? 1 : 0, [[0, 'Sem elástico'], [1, 'Com elástico']])}
    ${c.band ? colorField('bandColor', c.bandColor || '#1d1c1a') : ''}`;
  const save = (soon) => { b.u = Date.now(); if (soon) cfgSoon(); else saveCfg(); };
  const prev = () => { const el = SHEET?.bg.querySelector('.cvprev'); if (el) el.innerHTML = bookCover(b); };
  const setColor = (k, v, live) => { c[k] = v; save(live); if (live) prev(); };
  openSheet(draw, {
    click(e, redraw) {
      if (colorEvent(e, setColor, redraw)) return;
      const d = e.target.closest('button')?.dataset; if (!d) return;
      if (d.cvk) c.kind = d.cvk;
      else if (d.cvpat) { c.pattern = d.cvpat; c.kind = 'estampa'; }
      else if (d.cvspine) c.spine = d.cvspine === '1';
      else if (d.cvlabel) c.label = d.cvlabel;
      else if (d.cvpos) c.labelPos = d.cvpos;
      else if (d.cvfont) c.labelFont = d.cvfont;
      else if (d.cvhide) c.labelHide = d.cvhide === '1';
      else if (d.cvband) c.band = d.cvband === '1';
      else if ('cvimgdel' in d) { const p = imgPage(); if (p) { p.img = ''; savePage(p); } c.kind = 'cor'; }
      else return;
      save(); redraw();
    },
    input(e, redraw) {
      if (colorEvent(e, setColor, redraw)) return;
      if (e.target.matches('[data-cvtext]')) { c.labelText = e.target.value; save(true); prev(); }
    },
    async change(e, redraw) {
      if (colorEvent(e, setColor, redraw)) return;
      if (e.target.matches('[data-cvimg]') && e.target.files[0]) {
        try {
          const img = await resizeImage(e.target.files[0]);
          savePage({ id: 'capa-' + b.id, kind: 'capa', key: b.id, img, tiles: [] });
          c.kind = 'imagem'; save(); redraw();
        } catch (err) { toast('Não consegui abrir essa imagem'); }
      }
    },
  });
}

// ---------------- escolher banco da conta ----------------
async function sourcesSheet() {
  let list = null, msg = 'Carregando seus bancos…', q = '';
  const draw = () => `<div class="shh"><h3>Seus bancos do Notion</h3><button class="lk" data-close>fechar</button></div>
    <input data-sq value="${esc(q)}" placeholder="Procurar" aria-label="Procurar banco" style="width:100%">
    <p class="muted">${esc(msg)}</p>
    <div class="srcs">${(list || []).filter((x) => !q || x.name.toLowerCase().includes(q.toLowerCase())).map((x, i) => `<button data-src="${i}" ${NT.conns().some((c) => c.ds === x.ds) ? 'disabled' : ''}>${esc(x.name)}${NT.conns().some((c) => c.ds === x.ds) ? ' <span class="muted">· já conectado</span>' : ''}</button>`).join('')}</div>
    <p class="muted">Não aparece? Use "Trocar páginas que o Ponto vê" e marque a página do banco.</p>`;
  openSheet(draw, {
    async click(e, redraw) {
      const b = e.target.closest('[data-src]'); if (!b) return;
      msg = 'Conectando…'; redraw();
      try { const c = await NT.addSource(list[+b.dataset.src]); msg = `"${c.name}" conectado.`; } catch (err) { msg = 'Erro: ' + err.message; }
      redraw();
    },
    input(e) { if ('sq' in e.target.dataset) { q = e.target.value; const box = SHEET.bg.querySelector('.srcs'); const tmp = document.createElement('div'); tmp.innerHTML = draw(); box.innerHTML = tmp.querySelector('.srcs').innerHTML; } },
  });
  try { list = await NT.listSources(); msg = list.length ? 'Toque num banco para conectar.' : 'Nenhum banco compartilhado com o Ponto ainda.'; }
  catch (err) { msg = 'Erro: ' + err.message; }
  if (SHEET) { const sh = SHEET.bg.querySelector('.sheet'); sh.innerHTML = draw(); }
}
// volta do login do Notion
addEventListener('message', (e) => {
  if (e.data?.type !== 'ponto-notion') return;
  try { if (new URL(NT.base()).origin !== e.origin) return; } catch (err) { return; }
  if (e.data.error) return toast('Notion: ' + e.data.error);
  if (NT.receiveAccount(e.data)) { toast('Notion conectado'); render(); }
});
if (location.hash.startsWith('#notion=')) {
  try { const d = JSON.parse(decodeURIComponent(location.hash.slice(8))); if (NT.receiveAccount(d)) setTimeout(() => toast('Notion conectado'), 300); } catch (e) {}
  history.replaceState(null, '', location.pathname + '#ajustes');
}

// ---------------- atalhos: /atalho + espaço ----------------
const shortOf = (code) => S.cfg.cats.find((c) => c.short && c.short.toLowerCase() === code.toLowerCase());
function slash(el, t, sp = cur) {
  const box = el.closest('.tb')?.querySelector('.slash');
  const m = el.value.match(/(^|\s)\/([^\s/]+)\s$/);
  if (m) {
    const c = shortOf(m[2]);
    if (c) {
      el.value = el.value.slice(0, m.index + m[1].length);
      if ('waddin' in el.dataset) WCAT = c.id; else { t.addCat = c.id; commitSoon(sp); const b = el.parentElement.querySelector('[data-addcat]'); if (b) b.innerHTML = svg(c.shape, c.color, false, 18); }
      if (box) box.hidden = true;
      return;
    }
  }
  const q = el.value.match(/(?:^|\s)\/([^\s/]*)$/);
  if (!box) return;
  if (!q) { box.hidden = true; return; }
  const list = S.cfg.cats.filter((c) => c.short && c.short.toLowerCase().startsWith(q[1].toLowerCase()));
  box.hidden = !list.length;
  box.innerHTML = list.map((c) => `<button data-slash="${esc(c.short)}">${svg(c.shape, c.color, false, 14)}<b>/${esc(c.short)}</b> ${esc(c.name)}</button>`).join('');
}
let WCAT = null;

// ---------------- popover ----------------
let POP = null;
function closePop() { if (POP) { POP.el.remove(); document.removeEventListener('pointerdown', POP.out, true); POP = null; } }
function pop(anchor, html, onPick) {
  closePop();
  const el = document.createElement('div');
  el.className = 'pop'; el.innerHTML = html; document.body.append(el);
  const r = anchor.getBoundingClientRect();
  const left = Math.max(8, Math.min(r.left, innerWidth - el.offsetWidth - 8));
  let top = r.bottom + 6;
  if (top + el.offsetHeight > innerHeight - 8) top = Math.max(8, r.top - el.offsetHeight - 6);
  el.style.left = left + 'px'; el.style.top = top + 'px';
  el.addEventListener('click', (e) => {
    const b = e.target.closest('[data-v]'); if (b) { onPick(b.dataset.v); closePop(); return; }
    if (e.target.closest('[data-popcharok]')) { const v = [...el.querySelector('[data-popchar]').value.trim()].slice(0, 2).join(''); if (v) { onPick('txt:' + v); closePop(); } return; }
    if (e.target.closest('[data-pophexok]')) { let v = el.querySelector('[data-pophex]').value.trim(); if (v && v[0] !== '#') v = '#' + v; if (/^#[0-9a-f]{6}$/i.test(v)) { onPick(v.toLowerCase()); closePop(); } }
  });
  el.addEventListener('change', (e) => { if (e.target.type === 'color') { onPick(e.target.value); closePop(); } });
  const out = (e) => { if (!el.contains(e.target)) closePop(); };
  document.addEventListener('pointerdown', out, true);
  POP = { el, out };
}
const catPop = () => S.cfg.cats.map((c) => `<button data-v="${c.id}">${svg(c.shape, c.color, false, 18)}<span>${esc(c.name)}</span></button>`).join('') + '<a class="lk" href="#ajustes">editar símbolos</a>';
const shapePop = (color) => `<div class="shg">${SHAPES.map(([id, n]) => `<button data-v="${id}" aria-label="${n}" title="${n}">${svg(id, color, false, 22)}</button>`).join('')}</div>
  <div class="row hexrow"><input class="hex" data-popchar maxlength="4" placeholder="letra ou emoji" aria-label="Letra ou emoji como símbolo"><button class="btn" data-popcharok>usar</button></div>`;
const colorPop = () => `<div class="sws">${COLORS.map(([c, n]) => `<button class="sw" style="background:${c}" data-v="${c}" aria-label="${n}"></button>`).join('')}${(S.cfg.favColors || []).map((c) => `<button class="sw" style="background:${c}" data-v="${c}" aria-label="${c}"></button>`).join('')}<label class="sw custom" aria-label="Outra cor">+<input type="color"></label></div>
  <div class="row hexrow"><input class="hex" data-pophex placeholder="#hex" maxlength="7" aria-label="Código hex"><button class="btn" data-pophexok>usar</button></div>`;

// ---------------- toast ----------------
let toastT = null;
function toast(msg, action, fn) {
  let el = $('#toast');
  el.innerHTML = `<span>${esc(msg)}</span>${action ? `<button class="lk">${esc(action)}</button>` : ''}`;
  el.classList.add('in');
  if (action) el.querySelector('button').onclick = () => { el.classList.remove('in'); fn(); };
  clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove('in'), 4500);
}

// ---------------- eventos ----------------
view.addEventListener('click', async (e) => {
  const b = e.target.closest('button,[data-go]');
  if (!b) return;
  const d = b.dataset;
  const tEl = b.closest('[data-tile]'), lt = tEl && cur ? findTile(cur, tEl.dataset.tile) : null;
  const L = lt ? tgt(cur, lt) : null, t = L?.t || null;
  const itEl = b.closest('[data-item]'), it = itEl && t?.items ? t.items.find((x) => x.id === itEl.dataset.item) : null;

  if (d.go) { go(d.go); return; }
  if ('edit' in d) { editing = !editing; render(); return; }
  if ('nohint' in d) { sessionStorage.setItem('ponto:nohint', 1); render(); return; }
  if (d.nav) {
    const n = +d.nav;
    if (cur.kind === 'd') go('dia/' + ymd(addDays(parse(cur.key), n)));
    else if (cur.kind === 'w') go('semana/' + ymd(addDays(parse(cur.key), 7 * n)));
    else if (cur.kind === 'm') { const x = parse(cur.key + '-01'); go('mes/' + ymd(new Date(x.getFullYear(), x.getMonth() + n, 1, 12)).slice(0, 7)); }
    else if (cur.kind === 'y') go('ano/' + (+cur.key + n));
    return;
  }
  if (R.view === 'page') return pageClick(b, d, t, it, L?.p || cur, lt);
  if (R.view === 'casa' || R.view === 'caderno') return booksClick(b, d);
  if (R.view === 'ajustes') return settingsClick(b, d);
});

function pageClick(b, d, t, it, dp = cur, lt = t) {
  const p = cur;
  if ('tmenu' in d) return tileSheet(lt.id);
  if ('zoom' in d && t) { ZOOM = lt.id; document.body.classList.add('zooming'); refreshTile(lt.id); return; }
  if ('unzoom' in d) { const id = ZOOM; ZOOM = null; document.body.classList.remove('zooming'); refreshTile(id); return; }
  if (d.slash && t) {
    const el = b.closest('.tb').querySelector('.addin');
    el.value = el.value.replace(/(^|\s)\/([^\s/]*)$/, '$1/' + d.slash + ' ');
    slash(el, t, dp); el.focus(); return;
  }
  if ('toggle' in d && it) { if (catOf(it.cat).fix) return itemSheet(dp, t.id, it.id); setDone(dp, t, it, !it.done); refreshTile(lt.id); return; }
  if ('open' in d && it) return itemSheet(dp, t.id, it.id);
  if ('addcat' in d && t) return pop(b, catPop(), (v) => { t.addCat = v; commit(dp); refreshTile(lt.id); view.querySelector(`[data-tile="${lt.id}"] .addin`)?.focus(); });
  if (d.off && t) { OFF[lt.id] = (OFF[lt.id] || 0) + +d.off; refreshTile(lt.id); return; }
  if (d.hab) {
    const [hid, k] = d.hab.split('|');
    const m = (S.marks.m[hid] ||= {});
    if (m[k]) delete m[k]; else m[k] = 1;
    saveMarks(); refreshTile(lt.id); return;
  }
  if (d.wtog) {
    const [k, tid, iid] = d.wtog.split('|');
    const dp2 = S.pages['d-' + k], lt2 = dp2 && findTile(dp2, tid), x = lt2?.items.find((i) => i.id === iid);
    if (x && !catOf(x.cat).fix) { setDone(dp2, lt2, x, !x.done); refreshTile(lt.id); }
    return;
  }
  if (d.wadd) { WADD = WADD === d.wadd ? null : d.wadd; refreshTile(lt.id); view.querySelector(`[data-waddin="${d.wadd}"]`)?.focus(); return; }
  if (d.cnt) {
    const [cid, n] = d.cnt.split('|'), key = cntKey(lt.cper || t.cper, ctxDate(dp));
    const m = ((S.marks.c ||= {})[cid] ||= {});
    m[key] = Math.max(0, (m[key] || 0) + +n);
    if (!m[key]) delete m[key];
    saveMarks(); refreshTile(lt.id); return;
  }
  if (d.golink) { const s2 = src(lt); if (s2) go(s2.p.kind === 'p' ? 'f/' + s2.p.id : { d: 'dia/', w: 'semana/', m: 'mes/' }[s2.p.kind] + s2.p.key); return; }
  if (d.addt) {
    const mk = (w, h) => tile('texto', { w, h, title: '' });
    const n = { 1: [[6, 0]], '2x2': Array(4).fill([3, 3]), '2x3': Array(6).fill([3, 3]), '3x2': Array(6).fill([2, 3]) }[d.addt];
    const added = n.map(([w, h]) => mk(w, h));
    p.tiles.push(...added); commit(p); render();
    if (added.length === 1) tileSheet(added[0].id);
    return;
  }
  if (d.ptf) { if (p.kind === 'p') { p.tf = d.ptf; commit(p); } else { S.cfg.tf = d.ptf; saveCfg(); } render(); return; }
  if (d.pts) { if (p.kind === 'p') p.ts = d.pts; else { S.cfg.ts = d.pts; saveCfg(); } if (p.kind === 'p') commit(p); render(); return; }
  if ('pshow' in d) { p.showTitle = p.showTitle === false; commit(p); render(); return; }
  if (d.home) { S.cfg.home = d.home; saveCfg(); toast('Agora o app abre nesta página'); render(); return; }
  if ('tplsave' in d) {
    const tpl = clone(p.tiles);
    tpl.forEach((x) => { if (x.items) x.items = []; if ('text' in x) x.text = ''; });
    setTplFrom(TPLK[p.kind], p.key, tpl); toast('Modelo atualizado daqui para frente'); return;
  }
  if ('tplapply' in d) {
    if (!confirm('Trocar as grades desta página pelas do modelo? O que está escrito nela será apagado.')) return;
    p.tiles = clone(tplFor(TPLK[p.kind], p.key)); commit(p); render(); return;
  }
  if ('pdel' in d) {
    if (!confirm('Apagar esta folha?')) return;
    p.del = true; commit(p);
    const bk = S.cfg.books.find((x) => x.sheets.includes(p.id));
    S.cfg.books.forEach((x) => { x.sheets = x.sheets.filter((id) => id !== p.id); });
    if (S.cfg.home === 'f:' + p.id) S.cfg.home = 'dia';
    saveCfg(); editing = false; go(bk ? 'c/' + bk.id : 'casa'); return;
  }
  if ('pull' in d) return pullSheet({});
}

/** Segunda passada (ou hoje, se for segunda) até o domingo que vem. No domingo: a semana que passou e a próxima. */
function pullBounds() {
  const t = parse(today()), dow = t.getDay();
  if (dow === 0) return [addDays(t, -6), addDays(t, 7)];
  const mon = addDays(t, -(dow - 1));
  return [mon, addDays(mon, 6)];
}
const fmtR = (a, b) => `${a.getDate()}/${pad(a.getMonth() + 1)} a ${b.getDate()}/${pad(b.getMonth() + 1)}`;
/** Trazer do Notion. opts: {conn} (vai para as páginas dos dias) ou {tile, page} (para uma grade). */
function pullSheet(opts = {}) {
  const [a, b] = pullBounds();
  let from = ymd(a), to = ymd(b), busy = false, msg = '';
  let conn = opts.conn || (opts.tile ? NT.connFor(opts.tile) : NT.connById(S.cfg.notion.def) || NT.conns()[0]);
  let dest = opts.tile ? 'grade' : 'dias';
  const draw = () => `<div class="shh"><h3>Trazer do Notion</h3><button class="lk" data-close>fechar</button></div>
    ${!opts.tile && NT.conns().length > 1 ? `<p class="lab">Banco</p>${seg('pconn', conn?.id, NT.conns().map((c) => [c.id, esc(c.name)]))}` : `<p class="muted">De: ${esc(conn?.name || '—')}</p>`}
    ${opts.tile ? `<p class="lab">Onde colocar</p>${seg('pdest', dest, [['grade', 'Nesta grade'], ['dias', 'No dia de cada tarefa']])}` : ''}
    <p class="lab">O quê</p>
    <button class="btn prim wide" data-pw>Esta semana · ${fmtR(a, b)}</button>
    <button class="btn wide" data-pall>Tudo</button>
    <div class="row"><label class="f grow">De<input type="date" data-pf value="${from}"></label><label class="f grow">Até<input type="date" data-pt value="${to}"></label></div>
    <button class="btn wide" data-pr>Trazer de ${fmtR(parse(from), parse(to))}</button>
    <p class="msg">${busy ? 'Trazendo…' : esc(msg)}</p>
    <p class="muted">Com período, vem o que tem data (Data, Prazo ou outra coluna de data) dentro dele. O que já está aqui é atualizado; o símbolo segue as regras desse banco.</p>`;
  const run = async (x, y, redraw) => {
    if (busy) return;
    if (!conn) { msg = 'Conecte um banco em Ajustes › Notion.'; redraw(); return; }
    if (x && y && x > y) [x, y] = [y, x];
    busy = true; redraw();
    try {
      const target = dest === 'grade' && opts.tile ? { tile: opts.tile, page: opts.page } : { days: (k) => getPage('d', k) };
      const r = await NT.pull(conn, x, y, target);
      if (target.tile) commit(opts.page);
      msg = r.added || r.updated ? `${r.added} novas · ${r.updated} atualizadas` : 'Nada novo.';
    } catch (err) { msg = 'Notion: ' + err.message; }
    busy = false; redraw(); render();
  };
  openSheet(draw, {
    click(e, redraw) {
      const d = e.target.closest('button')?.dataset; if (!d) return;
      if (d.pconn) { conn = NT.connById(d.pconn); redraw(); }
      else if (d.pdest) { dest = d.pdest; redraw(); }
      else if ('pw' in d) run(ymd(a), ymd(b), redraw);
      else if ('pall' in d) run(null, null, redraw);
      else if ('pr' in d) run(from, to, redraw);
    },
    input(e) {
      const d = e.target.dataset;
      if ('pf' in d && isDate(e.target.value)) from = e.target.value;
      else if ('pt' in d && isDate(e.target.value)) to = e.target.value;
      else return;
      const btn = SHEET.bg.querySelector('[data-pr]'); if (btn) btn.textContent = `Trazer de ${fmtR(parse(from), parse(to))}`;
    },
  });
}

/** Enviar para o Notion quando eu mandar. opts: {conn} (todas as grades ligadas a ele) ou {tile, page} (uma grade, com o filtro dela). */
function sendSheet(opts = {}) {
  const conn = opts.conn || NT.connFor(opts.tile);
  const f = { st: 'afazer', cat: '', due: '', prop: '', val: '', grade: opts.tile ? 'filtro' : 'todas', only: 'novas' };
  const pool = () => {
    const out = [];
    if (opts.tile) {
      const items = f.grade === 'filtro' ? visibleItems(opts.tile) : opts.tile.items;
      items.forEach((it) => out.push({ p: opts.page, t: opts.tile, it }));
    } else {
      for (const p of Object.values(S.pages)) {
        if (p.del || !p.tiles) continue;
        for (const t of p.tiles) if (t.type === 'lista' && NT.connFor(t)?.id === conn?.id) for (const it of t.items) out.push({ p, t, it });
      }
    }
    const wk = pullBounds().map(ymd);
    return out.filter(({ it }) => {
      if (f.st === 'afazer' && it.done) return false;
      if (f.st === 'feitas' && !it.done) return false;
      if (f.cat && it.cat !== f.cat) return false;
      if (f.due === 'com' && !it.due) return false;
      if (f.due === 'semana' && !(it.due && it.due >= wk[0] && it.due <= wk[1])) return false;
      if (f.due === 'atrasadas' && !(it.due && it.due < today() && !it.done)) return false;
      if (f.prop) { const v = it.props?.[f.prop]; if (String(v ?? '').trim().toLowerCase() !== f.val.trim().toLowerCase() && !(v === true && /^(sim|s|1|x)$/i.test(f.val))) return false; }
      if (f.only === 'novas' && it.nid) return false;
      return true;
    });
  };
  const draw = () => {
    const n = pool().length;
    return `<div class="shh"><h3>Enviar para o Notion</h3><button class="lk" data-close>fechar</button></div>
    <p class="muted">Para: ${esc(conn?.name || '—')}${opts.tile ? ' · desta grade' : ' · todas as grades ligadas a este banco'}</p>
    ${opts.tile ? `<p class="lab">Quais</p>${seg('sgrade', f.grade, [['filtro', 'O que o filtro da grade mostra'], ['todas', 'Tudo da grade']])}` : ''}
    <p class="lab">Estado</p>${seg('sst', f.st, [['afazer', 'Não concluídas'], ['feitas', 'Concluídas'], ['todas', 'Todas']])}
    <p class="lab">Símbolo</p><div class="chips cats"><button data-scat="" aria-pressed="${!f.cat}">Qualquer</button>${S.cfg.cats.map((c) => `<button data-scat="${c.id}" aria-pressed="${f.cat === c.id}">${svg(c.shape, c.color, false, 16)} ${esc(c.name)}</button>`).join('')}</div>
    <p class="lab">Prazo</p>${seg('sdue', f.due, [['', 'Qualquer'], ['com', 'Com prazo'], ['semana', 'Nesta semana'], ['atrasadas', 'Atrasadas']])}
    ${S.cfg.props.length ? `<p class="lab">Com a característica</p><div class="row"><select data-sprop><option value="">—</option>${S.cfg.props.map((pr) => `<option value="${pr.id}"${f.prop === pr.id ? ' selected' : ''}>${esc(pr.name)}</option>`).join('')}</select><input class="grow" data-sval value="${esc(f.val)}" placeholder="igual a…"></div>` : ''}
    <p class="lab">Já enviadas antes</p>${seg('sonly', f.only, [['novas', 'Só as que ainda não foram'], ['todas', 'Atualizar também']])}
    <button class="btn prim wide" data-sgo ${n ? '' : 'disabled'}>Enviar ${n} ${n === 1 ? 'tarefa' : 'tarefas'}</button>`;
  };
  openSheet(draw, {
    click(e, redraw) {
      const d = e.target.closest('button')?.dataset; if (!d) return;
      if (d.sgrade) f.grade = d.sgrade; else if (d.sst) f.st = d.sst; else if (d.scat != null) f.cat = d.scat;
      else if (d.sdue != null) f.due = d.sdue; else if (d.sonly) f.only = d.sonly;
      else if ('sgo' in d) { const list = pool(); list.forEach(({ p, t, it }) => NT.queueItem(p.id, t.id, it.id, true)); closeSheet(); toast(`${list.length} na fila para o Notion`); return; }
      else return;
      redraw();
    },
    input(e, redraw) {
      if ('sval' in e.target.dataset) { f.val = e.target.value; const b = SHEET.bg.querySelector('[data-sgo]'); const n = pool().length; b.textContent = `Enviar ${n} ${n === 1 ? 'tarefa' : 'tarefas'}`; b.disabled = !n; }
    },
    change(e, redraw) { if ('sprop' in e.target.dataset) { f.prop = e.target.value; redraw(); } },
  });
}

function booksClick(b, d) {
  const book = R.view === 'caderno' ? S.cfg.books.find((x) => x.id === R.key) : null;
  if ('cover' in d && book) return coverSheet(book);
  if (d.bsort) { S.cfg.bookSort = d.bsort; saveCfg(); render(); return; }
  if (d.bcols) { S.cfg.bookCols = +d.bcols; saveCfg(); render(); return; }
  if ('bfav' in d && book) { book.fav = !book.fav; saveCfg(); render(); toast(book.fav ? 'Favoritado' : 'Saiu dos favoritos'); return; }
  if ('newbook' in d) { const nb = { id: uid(), name: 'Novo caderno', sheets: [], u: Date.now() }; S.cfg.books.push(nb); saveCfg(); editNext = true; go('c/' + nb.id); setTimeout(() => view.querySelector('[data-bname]')?.select(), 50); return; }
  if ('newsheet' in d && book) {
    const p = { id: 'f-' + uid(), kind: 'p', key: '', title: 'Nova folha', showTitle: true, ts: 'm', tiles: [tile('lista', { title: '', showTitle: false })] };
    p.key = p.id; savePage(p);
    book.sheets.push(p.id); saveCfg(); editNext = true; go('f/' + p.id); return;
  }
  if ('bdel' in d && book) {
    if (book.sheets.some((id) => S.pages[id] && !S.pages[id].del) && !confirm(`Apagar o caderno "${book.name}" e as folhas dele?`)) return;
    book.sheets.forEach((id) => { const p = S.pages[id]; if (p) { p.del = true; savePage(p); } });
    S.cfg.books = S.cfg.books.filter((x) => x !== book); saveCfg(); go('casa'); return;
  }
  if (d.smv && book) {
    const [id, n] = d.smv.split('|'), i = book.sheets.indexOf(id), j = i + +n;
    if (j < 0 || j >= book.sheets.length) return;
    book.sheets.splice(i, 1); book.sheets.splice(j, 0, id); saveCfg(); render();
  }
}

async function settingsClick(b, d) {
  const msg = (s) => { const m = $('#msg'); if (m) m.textContent = s; };
  const nmsg = (s) => { const m = $('#nmsg'); if (m) m.textContent = s; };
  const er = b.closest('[data-er]');
  if (er) {
    const [kind, id] = er.dataset.er.split('|');
    const list = listOf(kind), c = list.find((x) => x.id === id);
    if ('ershape' in d) return pop(b, shapePop(c.color), (v) => { c.shape = v; saveCfg(); render(); });
    if ('ercolor' in d) return pop(b, colorPop(), (v) => { c.color = v; saveCfg(); render(); });
    if ('erdel' in d) {
      if (kind === 'cats' && list.length < 2) return toast('Precisa ter pelo menos um símbolo');
      if (!confirm(`Apagar "${c.name}"?`)) return;
      list.splice(list.indexOf(c), 1); saveCfg(); render();
    }
    return;
  }
  const br = b.closest('[data-bar]');
  if (br) {
    const list = (S.cfg.bar = barList().map((x) => ({ ...x }))), i = +br.dataset.bar, e = list[i];
    if (d.barv) e.v = d.barv;
    else if ('baricon' in d) return pop(b, barIconPop(), (v) => { e.icon = v; saveCfg(); render(); });
    else if (d.barmv) { const j = i + +d.barmv; if (j < 0 || j >= list.length) return; list.splice(i, 1); list.splice(j, 0, e); }
    else if ('bardel' in d) { if (list.length < 2) return toast('Deixe pelo menos um item'); list.splice(i, 1); }
    else return;
    saveCfg(); render(); return;
  }
  if ('barreset' in d) { S.cfg.bar = null; saveCfg(); render(); return; }
  const cn = b.closest('[data-conn]'), conn = cn && NT.connById(cn.dataset.conn);
  if (conn) {
    const rl = b.closest('[data-rule]');
    OPEN_RULES.add(conn.id);
    if (rl) {
      const r = conn.rules.find((x) => x.id === rl.dataset.rule);
      if (d.rdir) { r.dir = d.rdir; saveCfg(); render(); }
      if ('rdel' in d) { conn.rules = conn.rules.filter((x) => x !== r); saveCfg(); render(); }
      return;
    }
    if ('rnew' in d) { (conn.rules ||= []).push({ id: uid(), dir: 'both', f: 'cat', av: S.cfg.cats[0]?.id, prop: '', val: '', tpl: '' }); saveCfg(); render(); return; }
    if ('cdef' in d) { S.cfg.notion.def = conn.id; saveCfg(); render(); return; }
    if (d.cauto) { conn.auto = d.cauto === '1'; saveCfg(); render(); toast(conn.auto ? 'Envio automático ligado' : 'Agora só envia quando você mandar'); return; }
    if ('cpull' in d) return pullSheet({ conn });
    if ('csend' in d) return sendSheet({ conn });
    if ('cschema' in d) { b.textContent = 'lendo…'; try { await NT.loadSchema(conn, false); toast('Colunas e templates atualizados'); } catch (e) { toast('Notion: ' + e.message); } render(); return; }
    if ('cdel' in d) { if (!confirm(`Desconectar "${conn.name}"? Nada é apagado no Notion.`)) return; NT.removeConn(conn.id); render(); return; }
    return;
  }
  const pr = b.closest('[data-pr]');
  if (pr && 'prdel' in d) { S.cfg.props = S.cfg.props.filter((x) => x.id !== pr.dataset.pr); saveCfg(); render(); return; }
  if ('newcat' in d) { const i = S.cfg.cats.length; S.cfg.cats.push({ id: uid(), name: 'Novo', shape: SHAPES[(i * 3 + 1) % SHAPES.length][0], color: COLORS[(i * 5) % COLORS.length][0], strike: true }); saveCfg(); render(); view.querySelector('[data-er^="cats"]:last-of-type [data-ername]')?.select(); return; }
  if ('newcnt' in d) { const i = (S.cfg.counters ||= []).length; S.cfg.counters.push({ id: 'k-' + uid(), name: 'Novo contador', shape: SHAPES[(i * 5 + 2) % SHAPES.length][0], color: COLORS[(i * 3 + 4) % COLORS.length][0], goal: '' }); saveCfg(); render(); return; }
  if ('newhab' in d) { const i = S.cfg.habits.length; S.cfg.habits.push({ id: 'h-' + uid(), name: 'Novo hábito', shape: SHAPES[(i * 3) % SHAPES.length][0], color: COLORS[(i * 5 + 2) % COLORS.length][0] }); saveCfg(); render(); return; }
  if ('newprop' in d) { S.cfg.props.push({ id: uid(), name: 'Nova propriedade', type: 'texto', options: '' }); saveCfg(); NT.queueSchema(); render(); return; }
  if (d.ws) { S.cfg.weekStart = +d.ws; saveCfg(); render(); return; }
  if (d.theme) { S.cfg.theme = d.theme; saveCfg(); render(); return; }
  if ('google' in d) { try { await signInGoogle(); } catch (e) { msg(authMsg(e)); } return; }
  if ('login' in d || 'signup' in d) {
    const em = $('#em').value.trim(), pw = $('#pw').value;
    if (!em || !pw) return msg('Preencha e-mail e senha.');
    try { await signInEmail(em, pw, 'signup' in d); } catch (e) { msg(authMsg(e)); }
    return;
  }
  if ('reset' in d) { const em = $('#em').value.trim(); if (!em) return msg('Escreva seu e-mail acima.'); try { await resetPassword(em); msg('Enviamos um link para ' + em + '.'); } catch (e) { msg(authMsg(e)); } return; }
  if ('logout' in d) { await signOut(); render(); return; }
  if ('noauth' in d) { try { NT.connectAccount(); } catch (e) { nmsg(e.message); } return; }
  if ('nout' in d) { if (confirm('Desconectar a conta do Notion deste app?')) { NT.disconnectAccount(); render(); } return; }
  if ('nlist' in d) return sourcesSheet();
  if ('ntest' in d) { nmsg('Testando…'); try { await NT.testConnection(); nmsg('Conectado ao Notion ✓'); } catch (e) { nmsg('Não conectou: ' + e.message); } return; }
  if ('ncreate' in d || 'nuse' in d) {
    const link = $('#nparent').value.trim();
    if (!link) return nmsg('Cole o link primeiro.');
    nmsg('Conectando…');
    try {
      if ('ncreate' in d) await NT.createDatabase(link); else await NT.addDatabase(link);
      render(); toast('Banco conectado');
    } catch (e) { nmsg('Erro: ' + e.message); }
    return;
  }
  if ('export' in d) {
    const blob = new Blob([JSON.stringify(exportData(), null, 1)], { type: 'application/json' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `ponto-${today()}.json`; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }
}
function authMsg(e) {
  const c = e.code || '';
  if (c.includes('wrong-password') || c.includes('invalid-credential')) return 'E-mail ou senha incorretos.';
  if (c.includes('user-not-found')) return 'Não existe conta com esse e-mail.';
  if (c.includes('email-already')) return 'Esse e-mail já tem conta. Use "Entrar".';
  if (c.includes('weak-password')) return 'A senha precisa de pelo menos 6 caracteres.';
  if (c.includes('popup-closed')) return '';
  if (c.includes('unauthorized-domain')) return 'Este endereço não está autorizado no Firebase (Authentication › Domínios autorizados).';
  return e.message || 'Algo deu errado.';
}

view.addEventListener('input', (e) => {
  const el = e.target, d = el.dataset;
  if (R.view === 'page') {
    const tEl = el.closest('[data-tile]'), lt = tEl && findTile(cur, tEl.dataset.tile), L = lt && tgt(cur, lt);
    if ('ta' in d && L) { L.t.text = el.value; autosize(el); commitSoon(L.p); }
    else if (('addin' in d || 'waddin' in d) && L) slash(el, L.t, L.p);
    else if ('ptitle' in d) { cur.title = el.value; commitSoon(); }
    return;
  }
  if (R.view === 'caderno' && 'bname' in d) {
    const bk = S.cfg.books.find((x) => x.id === R.key); bk.name = el.value; bk.u = Date.now(); cfgSoon();
    const m = view.querySelector('.mini'); if (m) m.innerHTML = bookCover(bk) + '<span>capa</span>';
    return;
  }
  if (R.view === 'ajustes') {
    const er = el.closest('[data-er]');
    if (er && 'ergoal' in d) { const [, id] = er.dataset.er.split('|'); (S.cfg.counters || []).find((x) => x.id === id).goal = el.value.replace(/\D/g, ''); cfgSoon(); return; }
    if (er && 'ershort' in d) { const [, id] = er.dataset.er.split('|'); const v = el.value.replace(/[^\p{L}\p{N}_-]/gu, '').toLowerCase(); if (v !== el.value) el.value = v; S.cfg.cats.find((x) => x.id === id).short = v; cfgSoon(); return; }
    if (er && 'ername' in d) { const [kind, id] = er.dataset.er.split('|'); listOf(kind).find((x) => x.id === id).name = el.value; cfgSoon(); return; }
    const pr = el.closest('[data-pr]');
    if (pr) {
      const x = S.cfg.props.find((y) => y.id === pr.dataset.pr);
      if ('prname' in d) x.name = el.value; else if ('propts' in d) x.options = el.value;
      cfgSoon(true); return;
    }
    if ('name' in d) { S.cfg.name = el.value; cfgSoon(); return; }
    if ('barlabel' in d) { const i = +el.closest('[data-bar]').dataset.bar; S.cfg.bar = barList().map((x) => ({ ...x })); S.cfg.bar[i].label = el.value; cfgSoon(); renderBar(); return; }
    if (d.nf) { S.cfg.notion = { ...S.cfg.notion, [d.nf]: el.value.trim() }; cfgSoon(); return; }
    const cn = el.closest('[data-conn]'), conn = cn && NT.connById(cn.dataset.conn);
    if (conn && 'cname' in d) { conn.name = el.value; cfgSoon(); return; }
    const rl = el.closest('[data-rule]');
    if (conn && rl && el.tagName === 'INPUT') { const r = conn.rules.find((x) => x.id === rl.dataset.rule); if ('rprop' in d) r.prop = el.value; else if ('rval' in d) r.val = el.value; else if ('rav' in d) r.av = el.value; cfgSoon(); }
  }
});
let cfgT = null, cfgSchema = false;
function cfgSoon(schema) { if (schema) cfgSchema = true; clearTimeout(cfgT); cfgT = setTimeout(() => { saveCfg(); if (cfgSchema) { cfgSchema = false; NT.queueSchema(); } }, 500); }

view.addEventListener('change', async (e) => {
  const el = e.target, d = el.dataset;
  if (R.view !== 'ajustes') return;
  const cn = el.closest('[data-conn]'), conn = cn && NT.connById(cn.dataset.conn);
  if (conn) OPEN_RULES.add(conn.id);
  if (conn && 'tpldef' in d) { conn.tplDefault = el.value; saveCfg(); return; }
  const rl = el.closest('[data-rule]');
  if (conn && rl && el.tagName === 'SELECT') {
    const r = conn.rules.find((x) => x.id === rl.dataset.rule);
    if ('rf' in d) { r.f = el.value; r.av = el.value === 'cat' ? S.cfg.cats[0]?.id : el.value === 'done' ? 'sim' : ''; saveCfg(); render(); }
    else if ('rav' in d) { r.av = el.value; saveCfg(); }
    else if ('rtpl' in d) { r.tpl = el.value; saveCfg(); }
    return;
  }
  if ('baradd' in d && el.value) { S.cfg.bar = [...barList(), { k: el.value, v: ['casa', 'ajustes'].includes(el.value) ? 'icone' : 'texto' }]; saveCfg(); render(); return; }
  if ('home' in d) { S.cfg.home = el.value; saveCfg(); toast('Página inicial salva'); return; }
  if ('prtype' in d) { const x = S.cfg.props.find((y) => y.id === el.closest('[data-pr]').dataset.pr); x.type = el.value; saveCfg(); NT.queueSchema(); render(); return; }
  if ('erfix' in d) { const [, id] = el.closest('[data-er]').dataset.er.split('|'); S.cfg.cats.find((x) => x.id === id).fix = el.value; saveCfg(); render(); return; }
  if (d.erflag) { const [, id] = el.closest('[data-er]').dataset.er.split('|'); S.cfg.cats.find((x) => x.id === id)[d.erflag] = el.checked; saveCfg(); return; }
  if ('import' in d && el.files[0]) {
    try { importData(JSON.parse(await el.files[0].text())); toast('Cópia restaurada'); render(); }
    catch (err) { toast(err.message); }
  }
});

view.addEventListener('keydown', (e) => {
  const el = e.target;
  if (e.key !== 'Enter' || e.isComposing) { if (e.key === 'Escape' && el.dataset.waddin) { WADD = null; render(); } return; }
  if (el.matches('[data-addin]')) {
    e.preventDefault();
    const text = el.value.trim(); if (!text) return;
    const lt = findTile(cur, el.closest('[data-tile]').dataset.tile), L = tgt(cur, lt);
    addItem(L.p, L.t, text, L.t.addCat || S.cfg.cats[0]?.id);
    refreshTile(lt.id);
    view.querySelector(`[data-tile="${lt.id}"] .addin`)?.focus();
  } else if (el.matches('[data-waddin]')) {
    e.preventDefault();
    const text = el.value.trim(), k = el.dataset.waddin, tid = el.closest('[data-tile]').dataset.tile;
    if (!text) { WADD = null; refreshTile(tid); return; }
    const dp = getPage('d', k), lt = listTileOf(dp);
    addItem(dp, lt, text, WCAT || lt.addCat || S.cfg.cats[0]?.id); WCAT = null;
    refreshTile(tid);
    view.querySelector(`[data-waddin="${k}"]`)?.focus();
  }
});
view.addEventListener('focusout', () => { setTimeout(() => { if (pendingRender && !SHEET) render(); }, 0); });

// ---------------- toque longo para reordenar tarefas ----------------
let DR = null, noClick = false;
view.addEventListener('pointerdown', (e) => {
  const li = e.target.closest('ul.items > li.it');
  if (!li || (e.pointerType === 'mouse' && e.button !== 0)) return;
  DR = { li, ul: li.parentElement, x: e.clientX, y: e.clientY, active: false };
  DR.timer = setTimeout(() => {
    if (!DR) return;
    DR.active = true;
    li.classList.add('dragging'); document.body.classList.add('dragmode');
    navigator.vibrate?.(12);
  }, 420);
});
view.addEventListener('pointermove', (e) => {
  if (!DR) return;
  if (!DR.active) { if (Math.hypot(e.clientX - DR.x, e.clientY - DR.y) > 8) { clearTimeout(DR.timer); DR = null; } return; }
  e.preventDefault();
  let before = null;
  for (const it of DR.ul.querySelectorAll(':scope > li.it')) {
    if (it === DR.li) continue;
    const r = it.getBoundingClientRect();
    if (e.clientY < r.top + r.height / 2) { before = it; break; }
  }
  if (before !== DR.li.nextElementSibling) DR.ul.insertBefore(DR.li, before);
  if (e.clientY < 70) scrollBy(0, -8); else if (e.clientY > innerHeight - 90) scrollBy(0, 8);
});
function endDrag() {
  if (!DR) return;
  clearTimeout(DR.timer);
  const d = DR; DR = null;
  if (!d.active) return;
  d.li.classList.remove('dragging'); document.body.classList.remove('dragmode');
  noClick = true; setTimeout(() => { noClick = false; }, 60);
  const lt = findTile(cur, d.ul.closest('[data-tile]').dataset.tile), L = tgt(cur, lt);
  const ids = [...d.ul.querySelectorAll(':scope > li.it')].map((x) => x.dataset.item);
  const items = L.t.items, pos = ids.map((id) => items.findIndex((x) => x.id === id)).filter((i) => i >= 0).sort((a, b) => a - b);
  const moved = ids.map((id) => items.find((x) => x.id === id)).filter(Boolean);
  pos.forEach((at, k) => { items[at] = moved[k]; });
  if ((lt.sort && lt.sort !== 'manual') || lt.doneLast) { lt.sort = 'manual'; lt.doneLast = false; commit(cur); toast('Ordem manual ligada nesta grade'); }
  commit(L.p); refreshTile(lt.id);
}
addEventListener('pointerup', endDrag);
addEventListener('pointercancel', () => { if (DR && !DR.active) { clearTimeout(DR.timer); DR = null; } else endDrag(); });
document.addEventListener('touchmove', (e) => { if (DR?.active) e.preventDefault(); }, { passive: false });
view.addEventListener('contextmenu', (e) => { if (e.target.closest('ul.items > li.it')) e.preventDefault(); });
view.addEventListener('click', (e) => { if (noClick) { e.stopPropagation(); e.preventDefault(); } }, true);

// deslizar para mudar de dia/semana/mês
let sx = 0, sy = 0, st = 0;
view.addEventListener('touchstart', (e) => { const t = e.touches[0]; sx = t.clientX; sy = t.clientY; st = Date.now(); }, { passive: true });
view.addEventListener('touchend', (e) => {
  if (document.body.classList.contains('dragmode') || noClick) return;
  if (R.view !== 'page' || !['d', 'w', 'm', 'y'].includes(R.kind) || editing) return;
  if (e.target.closest('input,textarea,.hcs,.days,.wk')) return;
  const t = e.changedTouches[0], dx = t.clientX - sx, dy = t.clientY - sy;
  if (Math.abs(dx) > 70 && Math.abs(dy) < 45 && Date.now() - st < 600) view.querySelector(`[data-nav="${dx < 0 ? 1 : -1}"]`)?.click();
}, { passive: true });
document.addEventListener('keydown', (e) => {
  if (SHEET && e.key === 'Escape') return closeSheet();
  if (ZOOM && e.key === 'Escape') return view.querySelector('[data-unzoom]')?.click();
  if (e.target.matches('input,textarea,select,[contenteditable]') || SHEET || e.metaKey || e.ctrlKey || e.altKey) return;
  if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') view.querySelector(`[data-nav="${e.key === 'ArrowRight' ? 1 : -1}"]`)?.click();
});

let editNext = false;
addEventListener('hashchange', () => { editing = editNext; editNext = false; ZOOM = null; document.body.classList.remove('zooming'); WADD = null; closeSheet(); render(true); window.scrollTo(0, 0); });
on('change', () => { if (!SHEET) render(); else pendingRender = true; });
on('status', () => { if (R.view === 'ajustes') render(); });
on('auth', () => render());
NT.onNotion(() => { const m = $('#nmsg'); if (m) m.textContent = (NT.N.pending ? NT.N.pending + ' na fila para o Notion. ' : 'Notion em dia. ') + (NT.N.error || ''); });

// dia virou enquanto o app estava aberto
let lastDay = today();
document.addEventListener('visibilitychange', () => { if (!document.hidden && today() !== lastDay) { lastDay = today(); render(); } });

render();
setTimeout(() => { initSync(); NT.kick(3000); }, 0);
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
