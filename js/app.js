import { S, TP, saveTasks, on, initSync, savePage, saveCfg, saveMarks, tile, uid, clone, signInGoogle, signInEmail, resetPassword, signOut, exportData, importData } from './store.js';
import { SHAPES, COLORS, svg, safeColor, inkify, PH, registerIcons } from './shapes.js';
import * as NT from './notion.js';
import * as GC from './gcal.js';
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
  grip: '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><g fill="currentColor"><circle cx="9" cy="6" r="1.4"/><circle cx="15" cy="6" r="1.4"/><circle cx="9" cy="12" r="1.4"/><circle cx="15" cy="12" r="1.4"/><circle cx="9" cy="18" r="1.4"/><circle cx="15" cy="18" r="1.4"/></g></svg>',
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
let ADDING = null; // grade de lista com o campo de adicionar aberto
let ZOOM = null; // grade ampliada

// ---------------- rotas ----------------
function route(hash = location.hash) {
  let h = decodeURIComponent(hash.replace(/^#/, ''));
  if (!h || h === 'inicio') { const home = S.cfg.home || 'dia'; h = home.startsWith('f:') ? 'f/' + home.slice(2) : home; }
  const [a, b] = h.split('/');
  let r;
  if (a === 'dia') r = { view: 'page', kind: 'd', key: isDate(b) ? b : today() };
  else if (a === 'semana') r = { view: 'page', kind: 'w', key: ymd(weekStartOf(isDate(b) ? parse(b) : new Date())) };
  else if (a === 'ano') r = { view: 'page', kind: 'y', key: /^\d{4}$/.test(b || '') ? b : String(new Date().getFullYear()) };
  else if (a === 'mes') r = { view: 'page', kind: 'm', key: /^\d{4}-\d{2}$/.test(b || '') ? b : today().slice(0, 7) };
  else if (a === 'periodo') { const L = plist(b), c = h.split('/')[2]; const P = L && (pitems(L).find((x) => x.id === c) || pcurrent(L)); r = { view: 'page', kind: 'r', key: (b || '') + ':' + (P?.id || '') }; }
  else if (a === 'f') r = S.pages[b] && !S.pages[b].del ? { view: 'page', kind: 'p', key: b } : { view: 'casa' };
  else if (a === 'modelo') r = (S.cfg.modelos || []).some((m) => m.id === b) ? { view: 'page', kind: 'x', key: b } : { view: 'page', kind: 't', key: ['dia', 'semana', 'mes', 'ano'].includes(b) ? b : 'dia' };
  else if (a === 'casa' || a === 'cadernos') r = { view: 'casa' };
  else if (a === 'c') r = S.cfg.books.some((x) => x.id === b) ? { view: 'caderno', key: b } : { view: 'casa' };
  else if (a === 'ajustes') r = { view: 'ajustes', sub: b || '' };
  else if (a === 'busca') r = { view: 'busca' };
  else if (a === 'tarefas') r = { view: 'tarefas' };
  else r = { view: 'page', kind: 'd', key: today() };
  r.tab = { d: 'dia', w: 'semana', m: 'mes', y: 'mes', p: 'casa', t: 'ajustes', x: 'ajustes', r: 'casa' }[r.kind] || { casa: 'casa', caderno: 'casa', ajustes: 'ajustes' }[r.view];
  return r;
}
const go = (h) => { if (location.hash.slice(1) === h) render(); else location.hash = h; };

// ---------------- páginas ----------------
const TPLK = { d: 'dia', w: 'semana', m: 'mes', y: 'ano' };
// ---------------- períodos livres (trimestre, período da faculdade, férias…) ----------------
// S.cfg.periodos = [{id, name, tpl, items: [{id, name, start, end}]}]
const PLISTS = () => (S.cfg.periodos ||= []);
const plist = (id) => PLISTS().find((x) => x.id === id);
const pitems = (L) => [...(L?.items || [])].filter((x) => isDate(x.start) && isDate(x.end)).sort((a, b) => a.start.localeCompare(b.start));
const pcurrent = (L) => { const t = today(), xs = pitems(L); return xs.find((x) => x.start <= t && t <= x.end) || xs.find((x) => x.start > t) || xs.at(-1); };
const pOf = (p) => { const [lid, pid] = String(p.key).split(':'); const L = plist(lid); return { L, P: L && (L.items || []).find((x) => x.id === pid) }; };
const fmtR2 = (a, b) => { const x = parse(a), y = parse(b); return x.getFullYear() === y.getFullYear() ? `${x.getDate()} ${MESES[x.getMonth()].slice(0, 3)} – ${y.getDate()} ${MESES[y.getMonth()].slice(0, 3)} ${y.getFullYear()}` : `${x.getDate()} ${MESES[x.getMonth()].slice(0, 3)} ${x.getFullYear()} – ${y.getDate()} ${MESES[y.getMonth()].slice(0, 3)} ${y.getFullYear()}`; };
const periodTiles = () => [tile('mes', { id: 'pcal', title: 'Calendário do período', showTitle: false, pcal: 'mes' }), tile('tarefas', { id: 'plst', title: 'Metas do período', scope: 'aqui' }), tile('texto', { id: 'pnot', title: 'Notas', text: '' })];
const isT = (p) => p.kind === 't' || p.kind === 'x';
const KN = { dia: 'Dia', semana: 'Semana', mes: 'Mês', ano: 'Ano', folha: 'Folha' };
const WD1 = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'], WDN = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
const MES3 = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const lastOf = (d) => new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
/** Esse dia é o n-ésimo (1–5, ou -1 = último) dia da semana wd do mês? */
const isNth = (d, n, wd) => d.getDay() === +wd && (+n === -1 ? d.getDate() + 7 > lastOf(d) : Math.ceil(d.getDate() / 7) === +n);
/** Data do n-ésimo (−1 = último) dia da semana wd no mês de m0. */
function nthDate(m0, n, wd) {
  if (+n === -1) { let d = new Date(m0.getFullYear(), m0.getMonth(), lastOf(m0), 12); while (d.getDay() !== +wd) d = addDays(d, -1); return d; }
  let d = new Date(m0.getFullYear(), m0.getMonth(), 1, 12); while (d.getDay() !== +wd) d = addDays(d, 1);
  const r = addDays(d, 7 * (+n - 1)); return r.getMonth() === m0.getMonth() ? r : null;
}
/** Em relação a outra data: referência (X), relação (depois/antes/mesma semana/no dia) e o que contar. */
const relWds = (w) => (Array.isArray(w.wds) && w.wds.length ? w.wds.map(Number) : w.wds?.length === 0 && (w.rel === 'semana') ? [] : [+(w.awd ?? 2)]);
const relOffs = (w) => { const xs = [...(w.offs || []), ...String(w.offx || '').split(/[^\d]+/).filter(Boolean).map(Number)].filter((n) => n > 0 && n < 400); return xs.length ? [...new Set(xs)] : [1]; };
function relRefs(w, d) {
  const refs = [];
  if (w.ref === 'data') { if (isDate(w.rdate)) refs.push(parse(w.rdate)); }
  else if (w.ref === 'pini' || w.ref === 'pfim') { const L = plist(w.rpl) || PLISTS()[0]; if (L) for (const P of pitems(L)) refs.push(parse(w.ref === 'pini' ? P.start : P.end)); }
  else for (const off of [-2, -1, 0, 1, 2]) {
    const m0 = new Date(d.getFullYear(), d.getMonth() + off, 1, 12);
    if (w.ref === 'diames') { const n = +(w.rdom ?? 1), L = lastOf(m0); refs.push(new Date(m0.getFullYear(), m0.getMonth(), n === -1 ? L : Math.min(n, L), 12)); }
    else { const r = nthDate(m0, w.rn ?? 1, w.rwd ?? 1); if (r) refs.push(r); }
  }
  return refs;
}
function relTargets(w, r) {
  const rel = w.rel || 'depois';
  if (rel === 'dia') return [ymd(r)];
  if (rel === 'semana') { const ws = weekStartOf(r), wds = relWds(w); return [0, 1, 2, 3, 4, 5, 6].map((i) => addDays(ws, i)).filter((x) => !wds.length || wds.includes(x.getDay())).map(ymd); }
  const dir = rel === 'antes' ? -1 : 1;
  if (w.cnt === 'dias') return relOffs(w).map((o) => ymd(addDays(r, dir * o)));
  const an = +(w.an ?? 1), out = [];
  for (const wd of relWds(w)) {
    let t = w.incl ? r : addDays(r, dir); while (t.getDay() !== wd) t = addDays(t, dir);
    if (an === 0) { while (t.getMonth() === r.getMonth()) { out.push(ymd(t)); t = addDays(t, 7 * dir); } continue; } // todas no mês
    if (an === -1) { if (t.getMonth() !== r.getMonth()) continue; while (addDays(t, 7 * dir).getMonth() === r.getMonth()) t = addDays(t, 7 * dir); }
    else t = addDays(t, 7 * dir * (an - 1));
    out.push(ymd(t));
  }
  return out;
}
const aposHit = (w, d) => { const key = ymd(d); return relRefs(w, d).some((r) => relTargets(w, r).includes(key)); };
// ---------------- "a cada N dias/semanas/meses/anos" ----------------
// w = {mode:'cada', ev:N, un: dia|semana|mes|ano, st:'aaaa-mm-dd', cont: corridos|uteis, wds:[…], mm: mesmo|dia|nesimo|util, mdom:[…], mn, mwd, mu, mclamp: ultimo|pula,
//      ya: data|nesimo, ym, yn, ywd, fds: mantem|seg|sex|perto|pula, fim: nunca|ate|vezes, ate, vezes, exc:[…], base: data|feita}
const isWE = (d) => d.getDay() === 0 || d.getDay() === 6;
const CADA_UN = { dia: ['dia', 'dias'], semana: ['semana', 'semanas'], mes: ['mês', 'meses'], ano: ['ano', 'anos'] };
function cadaShift(d, fds) {
  if (!isWE(d) || !fds || fds === 'mantem') return d;
  if (fds === 'pula') return null;
  const sat = d.getDay() === 6;
  if (fds === 'seg') return addDays(d, sat ? 2 : 1);
  if (fds === 'sex') return addDays(d, sat ? -1 : -2);
  return addDays(d, sat ? -1 : 1); // perto: sábado → sexta, domingo → segunda
}
/** n-ésimo dia útil do mês (n < 0 conta do fim: −1 = último). */
function nthUtil(y, m, n) {
  const L = new Date(y, m + 1, 0).getDate(), xs = [];
  for (let i = 1; i <= L; i++) { const d = new Date(y, m, i, 12); if (!isWE(d)) xs.push(d); }
  return n > 0 ? xs[n - 1] || null : xs[xs.length + n] || null;
}
const addMonthsDay = (y, m, day, clamp) => { const L = new Date(y, m + 1, 0).getDate(); if (day > L && clamp === 'pula') return null; return new Date(y, m, day === -1 ? L : Math.min(day, L), 12); };
const CADA_C = new Map();
/** Todas as datas da série (do início até o fim, no máximo 3 anos à frente de hoje). */
function cadaDates(w) {
  const td = today(), key = JSON.stringify([w.ev, w.un, w.st, w.cont, w.wds, w.mm, w.mdom, w.mn, w.mwd, w.mu, w.mclamp, w.ya, w.ym, w.yn, w.ywd, w.fds, w.fim, w.ate, w.vezes, w.exc, S.cfg.weekStart, td]);
  const hit = CADA_C.get(key); if (hit) return hit;
  const N = Math.max(1, Math.round(+w.ev || 1)), st = isDate(w.st) ? w.st : td, s0 = parse(st), un = w.un || 'semana';
  const horizon = ymd(addDays(parse(td > st ? td : st), 366 * 3));
  const end = w.fim === 'ate' && isDate(w.ate) ? (w.ate < horizon ? w.ate : horizon) : horizon;
  const maxN = w.fim === 'vezes' ? Math.max(1, Math.round(+w.vezes || 1)) : Infinity;
  const exc = new Set(w.exc || []), out = [], seen = new Set();
  const shiftable = un !== 'semana' && !(un === 'dia' && w.cont === 'uteis') && !(un === 'mes' && w.mm === 'util');
  const add = (d) => {
    if (!d) return; if (shiftable) d = cadaShift(d, w.fds); if (!d) return;
    const k = ymd(d); if (k < st || k > end || seen.has(k) || exc.has(k)) return;
    seen.add(k); out.push(k);
  };
  for (let i = 0; i < 6000 && out.length < maxN; i++) {
    let slot = [];
    if (un === 'dia') {
      if (w.cont === 'uteis') { // a cada N dias úteis
        if (i === 0) { let d = s0, c = 0; while (ymd(d) <= end && out.length < maxN && c < 6000) { if (!isWE(d)) { if (c % N === 0) add(d); c++; } d = addDays(d, 1); } }
        break;
      }
      slot = [addDays(s0, i * N)];
      if (ymd(slot[0]) > end) break;
    } else if (un === 'semana') {
      const ws = addDays(weekStartOf(s0), 7 * N * i);
      if (ymd(ws) > end) break;
      const wds = (w.wds?.length ? w.wds : [s0.getDay()]).map(Number);
      slot = [0, 1, 2, 3, 4, 5, 6].map((j) => addDays(ws, j)).filter((d) => wds.includes(d.getDay()));
    } else if (un === 'mes') {
      const m0 = new Date(s0.getFullYear(), s0.getMonth() + N * i, 1, 12), y = m0.getFullYear(), m = m0.getMonth();
      if (ymd(m0) > end) break;
      const mm = w.mm || 'mesmo';
      if (mm === 'mesmo') slot = [addMonthsDay(y, m, s0.getDate(), w.mclamp)];
      else if (mm === 'dia') slot = (w.mdom?.length ? w.mdom : [s0.getDate()]).map((n) => addMonthsDay(y, m, +n, w.mclamp));
      else if (mm === 'nesimo') slot = [nthDate(m0, w.mn ?? 1, w.mwd ?? s0.getDay())];
      else slot = [nthUtil(y, m, +(w.mu ?? 1))];
    } else {
      const y = s0.getFullYear() + N * i;
      if (y + '-01-01' > end) break;
      if ((w.ya || 'data') === 'data') slot = [addMonthsDay(y, s0.getMonth(), s0.getDate(), w.mclamp)];
      else slot = [nthDate(new Date(y, +(w.ym ?? s0.getMonth()), 1, 12), w.yn ?? 1, w.ywd ?? s0.getDay())];
    }
    slot.filter(Boolean).sort((a, b) => a - b).forEach(add);
  }
  out.sort();
  const r = { list: out.slice(0, maxN), set: new Set(out.slice(0, maxN)) };
  if (CADA_C.size > 200) CADA_C.clear();
  CADA_C.set(key, r);
  return r;
}
/** "Contar da última vez que foi feita" (só nas recorrentes): a próxima é N depois da conclusão. */
function cadaFromDone(w, o) {
  const N = Math.max(1, Math.round(+w.ev || 1)), un = w.un || 'dia', base = o?.lastDone;
  let d = base ? parse(base) : parse(isDate(w.st) ? w.st : today());
  if (base) d = un === 'dia' ? addDays(d, N) : un === 'semana' ? addDays(d, 7 * N) : un === 'mes' ? new Date(d.getFullYear(), d.getMonth() + N, Math.min(d.getDate(), new Date(d.getFullYear(), d.getMonth() + N + 1, 0).getDate()), 12) : new Date(d.getFullYear() + N, d.getMonth(), d.getDate(), 12);
  if (base && w.cont === 'uteis' && un === 'dia') { d = parse(base); let c = 0; while (c < N) { d = addDays(d, 1); if (!isWE(d)) c++; } }
  d = cadaShift(d, w.fds === 'pula' ? 'seg' : w.fds) || d;
  const k = ymd(d), td = today();
  return k < td ? td : k; // atrasada: aparece hoje
}
const cadaHit = (w, key, o) => (w.base === 'feita' && o ? cadaFromDone(w, o) === key : cadaDates(w).set.has(key));
// ---------------- modelos com regras ----------------
// S.cfg.modelos = [{id, name, kind: dia|semana|mes|ano|folha, tiles, when: {mode, wd, dom, n, nwd, months}}]
// A ordem é a prioridade: vale o primeiro que servir; se nenhum servir, vale o modelo padrão.
/** Uma condição de modelo vale para esse dia/semana/mês? */
function condMatch(w, kn, key, o) {
  if (!w.mode || w.mode === 'manual') return false;
  if (kn === 'dia') {
    const d = parse(key);
    if (w.months?.length && !w.months.includes(d.getMonth())) return false;
    if (w.mode === 'cada') return cadaHit(w, key, o);
    if (w.mode === 'semana') return (w.wd || []).includes(d.getDay());
    if (w.mode === 'diames') return (w.dom || []).some((n) => +n === d.getDate() || (+n === -1 && d.getDate() === lastOf(d)));
    if (w.mode === 'nesimo') return isNth(d, w.n ?? 1, w.nwd ?? 1);
    if (w.mode === 'apos') return aposHit(w, d);
    const ws = weekStartOf(d);
    if (w.mode === 'primeira') return ymd(ws) <= ymd(new Date(d.getFullYear(), d.getMonth(), 1));
    if (w.mode === 'ultima') return ymd(addDays(ws, 6)) >= ymd(new Date(d.getFullYear(), d.getMonth(), lastOf(d)));
    if (w.mode === 'meses') return true;
    return false;
  }
  if (kn === 'semana') {
    const a = parse(key), days = [...Array(7)].map((_, i) => addDays(a, i)), mid = days[3];
    if (w.months?.length && !w.months.includes(mid.getMonth())) return false;
    if (w.mode === 'primeira') return days.some((d) => d.getDate() === 1);
    if (w.mode === 'ultima') return days.some((d) => d.getDate() === lastOf(d));
    if (w.mode === 'diames') return days.some((d) => (w.dom || []).some((n) => +n === d.getDate() || (+n === -1 && d.getDate() === lastOf(d))));
    if (w.mode === 'nesimo') return days.some((d) => isNth(d, w.n ?? 1, w.nwd ?? 1));
    if (w.mode === 'cada') return days.some((d) => cadaHit(w, ymd(d)));
    if (w.mode === 'meses') return true;
    return false;
  }
  if (kn === 'mes' && w.mode === 'cada') { if (w.months?.length && !w.months.includes(+key.slice(5, 7) - 1)) return false; const s = cadaDates(w).set; for (const k of s) if (k.startsWith(key)) return true; return false; }
  if (kn === 'mes') return w.mode === 'meses' && (w.months || []).includes(+key.slice(5, 7) - 1);
  return false;
}
const condsOf = (m) => { const w = (m.when ||= { mode: 'manual' }); return (w.conds ||= [{ mode: w.mode || 'manual', wd: w.wd, dom: w.dom, n: w.n, nwd: w.nwd, months: w.months }]); };
function tplMatch(m, kn, key) {
  if (m.kind !== kn) return false;
  const cs = condsOf(m);
  if (!cs.length || cs[0].mode === 'manual') return false;
  let ok = condMatch(cs[0], kn, key);
  for (const c of cs.slice(1)) { const x = condMatch(c, kn, key); ok = c.join === 'ou' ? ok || x : ok && x; }
  return ok;
}
/** Vale o primeiro modelo que servir (pela ordem); os marcados "juntar embaixo" se somam a ele. */
function pickTpl(kn, key) {
  const hits = (S.cfg.modelos || []).filter((m) => tplMatch(m, kn, key));
  const main = hits.find((m) => !m.junta);
  const extra = hits.filter((m) => m.junta && m !== main);
  if (!main?.src && !extra.some((m) => m.src)) {
    const base = main ? main.tiles || [] : tplFor(kn, key);
    if (!extra.length) return base;
    return [...base, ...extra.flatMap((m) => clone(m.tiles || []).map((t) => ({ ...t, id: t.id + '-' + m.id.slice(0, 4) })))];
  }
  const target = { kind: KIND_OF[kn], key, id: KIND_OF[kn] + '-' + key };
  const base = main ? adaptTiles(clone(main.tiles || []), main, target) : clone(tplFor(kn, key));
  return [...base, ...extra.flatMap((m) => adaptTiles(clone(m.tiles || []).map((t) => ({ ...t, id: t.id + '-' + m.id.slice(0, 4) })), m, target))];
}
function condSummary(w, kind) {
  const mo = w.months?.length ? ` (só em ${w.months.map((i) => MES3[i]).join(', ')})` : '';
  const fem = ![0, 6].includes(+(w.nwd ?? 1));
  const nth = (n) => (+n === -1 ? (fem ? 'última' : 'último') : n + (fem ? 'ª' : 'º'));
  const doms = (w.dom || []).map((n) => (+n === -1 ? 'último dia' : 'dia ' + n)).join(', ');
  const sem = kind === 'semana';
  const txt = {
    manual: 'Só quando você escolher',
    semana: (w.wd || []).length ? wdPhrase(w.wd) : 'escolha os dias da semana',
    diames: doms ? (sem ? 'semana que tem o ' + doms : 'todo ' + doms + ' do mês') : 'escolha os dias do mês',
    nesimo: `${sem ? (fem ? 'semana da ' : 'semana do ') : fem ? 'na ' : 'no '}${nth(w.n ?? 1)} ${WDN[w.nwd ?? 1]} do mês`,
    primeira: sem ? 'primeira semana de cada mês' : 'dias da primeira semana de cada mês',
    ultima: sem ? 'última semana de cada mês' : 'dias da última semana de cada mês',
    meses: w.months?.length ? 'nos meses ' + w.months.map((i) => MES3[i]).join(', ') : 'escolha os meses',
    apos: w.mode === 'apos' ? aposSummary(w) : '',
    cada: w.mode === 'cada' ? cadaSummary(w) : '',
  }[w.mode || 'manual'] || '';
  return txt + (w.mode && w.mode !== 'manual' && w.mode !== 'meses' ? mo : '');
}
function cadaSummary(w) {
  const N = Math.max(1, Math.round(+w.ev || 1)), un = w.un || 'semana', st = isDate(w.st) ? w.st : today(), s0 = parse(st);
  const fdt = (k) => `${+k.slice(8)}/${+k.slice(5, 7)}/${k.slice(0, 4)}`;
  const lista = (xs) => (xs.length > 1 ? xs.slice(0, -1).join(', ') + ' e ' + xs.at(-1) : xs[0] || '');
  const g = (wd) => ![0, 6].includes(+wd), nt = (n, wd) => (+n === -1 ? (g(wd) ? 'última' : 'último') : n + (g(wd) ? 'ª' : 'º'));
  const each = N === 1 ? { dia: 'todo dia', semana: 'toda semana', mes: 'todo mês', ano: 'todo ano' }[un] : N === 2 && un === 'dia' && w.cont !== 'uteis' ? 'dia sim, dia não' : `a cada ${N} ${CADA_UN[un][1]}`;
  let s = each;
  if (un === 'dia' && w.cont === 'uteis') s = N === 1 ? 'todo dia útil' : `a cada ${N} dias úteis`;
  if (w.base === 'feita') return `${N} ${CADA_UN[un][N === 1 ? 0 : 1]}${un === 'dia' && w.cont === 'uteis' ? ' úteis' : ''} depois da última vez que foi feita`;
  if (un === 'semana') { const wds = (w.wds?.length ? w.wds : [s0.getDay()]).map(Number); s += wds.length === 7 ? ', todos os dias' : ', ' + lista(wds.map((x) => (g(x) ? 'na ' : 'no ') + WDN[x])); }
  if (un === 'mes') {
    const mm = w.mm || 'mesmo';
    if (mm === 'mesmo') s += `, no dia ${s0.getDate()}`;
    else if (mm === 'dia') { const ds = (w.mdom?.length ? w.mdom : [s0.getDate()]).map(Number).sort((a, b) => (a === -1) - (b === -1) || a - b); s += ', ' + (ds.length === 1 && ds[0] === -1 ? 'no último dia' : (ds.length > 1 ? 'nos dias ' : 'no dia ') + lista(ds.map((x) => (x === -1 ? 'último' : String(x))))); }
    else if (mm === 'nesimo') { const wd = w.mwd ?? s0.getDay(); s += `, ${g(wd) ? 'na' : 'no'} ${nt(w.mn ?? 1, wd)} ${WDN[wd]}`; }
    else { const u = +(w.mu ?? 1); s += u === -1 ? ', no último dia útil' : u === -2 ? ', no penúltimo dia útil' : `, no ${u}º dia útil`; }
  }
  if (un === 'ano') {
    if ((w.ya || 'data') === 'data') s += `, em ${s0.getDate()} de ${MESES[s0.getMonth()]}`;
    else { const wd = w.ywd ?? s0.getDay(); s += `, ${g(wd) ? 'na' : 'no'} ${nt(w.yn ?? 1, wd)} ${WDN[wd]} de ${MESES[+(w.ym ?? s0.getMonth())]}`; }
  }
  s += `, a partir de ${fdt(st)}`;
  const shiftable = un !== 'semana' && !(un === 'dia' && w.cont === 'uteis') && !(un === 'mes' && w.mm === 'util');
  if (shiftable && w.fds && w.fds !== 'mantem') s += { seg: '; no fim de semana, passa para segunda', sex: '; no fim de semana, volta para sexta', perto: '; no fim de semana, vai para o dia útil mais perto', pula: '; pula se cair no fim de semana' }[w.fds];
  if (w.fim === 'ate' && isDate(w.ate)) s += `; até ${fdt(w.ate)}`;
  if (w.fim === 'vezes') s += `; ${Math.max(1, +w.vezes || 1)} ${+w.vezes === 1 ? 'vez' : 'vezes'}`;
  if ((w.exc || []).length) s += `; exceto ${w.exc.length === 1 ? 'em ' + fdt(w.exc[0]) : w.exc.length + ' datas'}`;
  return s;
}
const pluralWd = (x) => WDN[x].replace(/^(\S+)/, (m) => m + 's'); // segundas, terças, sábados…
const contr = (t) => t.replace(/\bde a /g, 'da ').replace(/\bde o /g, 'do ').replace(/\bde um /g, 'de um ');
/** "toda segunda e terça", "todo sábado e domingo", "todo dia", "dias úteis". */
function wdPhrase(wd) {
  const xs = [...new Set(wd.map(Number))].sort((a, b) => a - b);
  if (xs.length === 7) return 'todo dia';
  if (xs.join() === '1,2,3,4,5') return 'de segunda a sexta';
  if (xs.join() === '0,6') return 'todo sábado e domingo';
  const ord = xs.slice().sort((a, b) => ((a - (S.cfg.weekStart || 0) + 7) % 7) - ((b - (S.cfg.weekStart || 0) + 7) % 7));
  const lista = (ys) => (ys.length > 1 ? ys.slice(0, -1).join(', ') + ' e ' + ys.at(-1) : ys[0]);
  const fem = ord.filter((x) => x >= 1 && x <= 5), mas = ord.filter((x) => x === 0 || x === 6);
  return [fem.length ? 'toda ' + lista(fem.map((x) => WDN[x])) : '', mas.length ? 'todo ' + lista(mas.map((x) => WDN[x])) : ''].filter(Boolean).join(' e ');
}
function aposSummary(w) { return contr(aposSummary0(w)); }
function aposSummary0(w) {
  const g = (wd) => ![0, 6].includes(+wd), nt = (n, wd) => (+n === -1 ? (g(wd) ? 'última' : 'último') : n + (g(wd) ? 'ª' : 'º'));
  const rwd = w.rwd ?? 1, rel = w.rel || 'depois';
  const L = (w.ref === 'pini' || w.ref === 'pfim') && (plist(w.rpl) || PLISTS()[0]);
  const ref = w.ref === 'data' ? (isDate(w.rdate) ? fmtShort(w.rdate) + '/' + w.rdate.slice(0, 4) : 'uma data')
    : w.ref === 'diames' ? (+w.rdom === -1 ? 'o último dia do mês' : 'o dia ' + (w.rdom ?? 1) + ' do mês')
    : w.ref === 'pini' ? `o começo de cada período${L ? ' (' + (L.name || 'Períodos') + ')' : ''}` : w.ref === 'pfim' ? `o fim de cada período${L ? ' (' + (L.name || 'Períodos') + ')' : ''}`
    : `${g(rwd) ? 'a' : 'o'} ${nt(w.rn ?? 1, rwd)} ${WDN[rwd]} do mês`;
  if (rel === 'dia') return 'no próprio dia: ' + ref;
  const lista = (xs) => (xs.length > 1 ? xs.slice(0, -1).join(', ') + ' e ' + xs.at(-1) : xs[0] || '');
  if (rel === 'semana') { const wds = relWds(w); return `${wds.length ? lista(wds.map((x) => WDN[x])) : 'todos os dias'} da semana de ${ref}`; } // "de o dia" vira "do dia" em contr()
  const dir = rel === 'antes' ? 'antes de' : 'depois de';
  if (w.cnt === 'dias') { const os = relOffs(w).sort((a, b) => a - b); return `${lista(os.map(String))} ${os.length === 1 && os[0] === 1 ? 'dia' : 'dias'} ${dir} ${ref}`; }
  const an = +(w.an ?? 1), wds = relWds(w);
  const quem = an === 0 ? `${wds.every((x) => [0, 6].includes(x)) ? 'todos os' : 'todas as'} ${lista(wds.map(pluralWd))} do mês` : lista(wds.map((x) => `${an === -1 ? (rel === 'antes' ? (g(x) ? 'a primeira' : 'o primeiro') : (g(x) ? 'a última' : 'o último')) : (g(x) ? 'a ' : 'o ') + nt(an, x)} ${WDN[x]}`));
  return `${quem}${an === -1 ? ' do mês' : ''} ${dir} ${ref}${w.incl ? ' (contando o próprio dia)' : ''}`;
}
function tplSummary(m) {
  const cs = condsOf(m);
  if (!cs.length || cs[0].mode === 'manual') return 'Só quando você escolher';
  const t = cs.map((c, i) => (i ? (c.join === 'ou' ? ' ou ' : ' e ') : '') + condSummary(c, m.kind)).join('');
  return cap(t) + (m.junta ? ' · junta embaixo' : '');
}
/** Troca os ids da ordem de uma arrumação personalizada (quando as grades ganham ids novos). */
function remapLay(lay, ids) {
  const out = {};
  for (const [mode, v] of Object.entries(lay || {})) if (v) out[mode] = { ...v, order: (v.order || []).map((id) => ids.get(id) || id) };
  return out;
}
// ---------------- modelo dos períodos ----------------
// As grades de uma página de período têm id = id da grade do modelo + '-' + fim do id do período.
const psfx = (pid) => '-' + String(pid).slice(-4);
const sfxLay = (L, pid) => remapLay(L.tplLay, new Map((L.tpl || []).map((t) => [t.id, t.id + psfx(pid)])));
const CONTENT_KEYS = ['items', 'text', 'note', 'coll', 'imgId', 'inner', 'lock'];
const tileShape = (t) => { const o = { ...t }; delete o.id; CONTENT_KEYS.forEach((k) => delete o[k]); return JSON.stringify(o, Object.keys(o).sort()); };
const hasContent = (t) => !!((t.items && t.items.length) || String(t.text || '').trim() || String(t.note || '').trim() || t.imgId);
/** Uma página de período foi personalizada (grades ou arrumação diferentes do modelo de onde veio)? */
function periodCustomized(pg, oldTpl, oldLay, pid) {
  const sx = psfx(pid);
  if (pg.tiles.length !== oldTpl.length) return true;
  for (let i = 0; i < oldTpl.length; i++) { const a = oldTpl[i], b = pg.tiles[i]; if (!b || b.id !== a.id + sx || tileShape(a) !== tileShape(b)) return true; }
  const want = oldLay && Object.keys(oldLay).length ? remapLay(oldLay, new Map(oldTpl.map((t) => [t.id, t.id + sx]))) : {};
  return JSON.stringify(pg.lay || {}) !== JSON.stringify(want);
}
/** "Usar como modelo" numa página de período: vale para os próximos períodos da lista, menos os que você personalizou. */
function setPeriodTpl(p) {
  const { L, P } = pOf(p); if (!L) return { skip: 0 };
  const sx0 = P ? psfx(P.id) : null;
  const oldTpl = clone(L.tpl || periodTiles()), oldLay = clone(L.tplLay || {});
  // as grades que vieram do modelo mantêm o id de origem (assim o que já está escrito nos próximos períodos acompanha)
  const used = new Set(), ids = new Map();
  const tpl = clone(p.tiles).map((t) => {
    let id = sx0 && t.id.endsWith(sx0) ? t.id.slice(0, -sx0.length) : uid();
    if (used.has(id)) id = uid(); used.add(id); ids.set(t.id, id);
    t.id = id; if (t.items) t.items = []; if ('text' in t) t.text = ''; delete t.coll;
    return t;
  });
  L.tpl = tpl; L.tplLay = p.lay ? remapLay(p.lay, ids) : {};
  let skip = 0;
  for (const X of pitems(L)) {
    if (!P || X.start <= P.start) continue; // só os seguintes
    const pg = S.pages['r-' + X.id];
    if (!pg || pg.del) continue; // ainda não aberto: já nasce com o modelo novo
    if (periodCustomized(pg, oldTpl, oldLay, X.id)) { skip++; continue; }
    const sx = psfx(X.id), old = new Map(pg.tiles.map((t) => [t.id, t]));
    // não troca se algo escrito ficaria sem lugar
    if (pg.tiles.some((t) => (hasContent(t) || (t.type === 'tarefas' && S.tasks.some((it) => it.home === pg.id + '|' + t.id))) && !tpl.some((n) => n.id + sx === t.id))) { skip++; continue; }
    pg.tiles = tpl.map((n) => { const x = clone(n), o = old.get(n.id + sx); x.id = n.id + sx; if (o) for (const k of CONTENT_KEYS) if (o[k] !== undefined) x[k] = clone(o[k]); return x; });
    if (L.tplLay && Object.keys(L.tplLay).length) pg.lay = sfxLay(L, X.id); else delete pg.lay;
    savePage(pg);
  }
  saveCfg();
  return { skip };
}
/** Copia grades com ids novos (para aplicar um modelo numa página). */
function freshTiles(tiles, keepContent = true) {
  return clone(tiles).map((t) => {
    t.id = uid();
    if (t.items) t.items = keepContent ? t.items.map((it) => ({ ...it, id: uid(), done: false, doneAt: '', nid: undefined, np: undefined, gev: undefined })) : [];
    if (!keepContent && 'text' in t) t.text = '';
    return t;
  });
}
const KIND_OF = { dia: 'd', semana: 'w', mes: 'm', ano: 'y' };
/** Página (dia/semana/mês/ano) de um tipo que contém a data k. */
function pageAt(kind, k) {
  const d = parse(k);
  if (kind === 'd') return { kind, key: k };
  if (kind === 'w') return { kind, key: ymd(weekStartOf(d)) };
  if (kind === 'm') return { kind, key: k.slice(0, 7) };
  if (kind === 'y') return { kind, key: k.slice(0, 4) };
  return null;
}
/**
 * Adapta grades de um modelo à página onde ele entra: as datas das tarefas andam junto
 * (o que era "do dia do modelo" vira "do dia desta página") e grades ligadas à semana/mês/ano
 * da página do modelo passam a apontar para a semana/mês/ano desta página.
 */
function adaptTiles(tiles, m, target) {
  if (!m?.src) return tiles;
  const tday = ctxDay(target), shift = Math.round((parse(tday) - parse(m.src)) / 864e5);
  const ids = new Map(m.ids || []);
  for (const t of tiles) {
    if (shift && t.items) for (const it of t.items) { if (isDate(it.due)) it.due = ymd(addDays(parse(it.due), shift)); it.created = today(); }
    if (t.link?.pg) {
      if (t.link.pg === m.srcPage) { // grade ligada a outra grade da própria página do modelo
        const nt = tiles.find((x) => x.id === ids.get(t.link.tile) || x.id === t.link.tile);
        if (nt && nt !== t) t.link = { pg: target.id, tile: nt.id };
        continue;
      }
      const lp = S.pages[t.link.pg];
      if (!lp || !['d', 'w', 'm', 'y'].includes(lp.kind)) continue;
      const [a, b] = pageRange(lp);
      if (!(m.src >= a && m.src <= b)) continue; // só o que é "a semana/mês/ano do modelo"
      const at = pageAt(lp.kind, tday), id2 = lp.kind + '-' + at.key;
      if (id2 === lp.id) continue;
      const np = getPage(lp.kind, at.key), st = lp.tiles.find((x) => x.id === t.link.tile);
      const match = np.tiles.find((x) => x.id === t.link.tile) || (st && (np.tiles.find((x) => !x.link && x.type === st.type && x.title === st.title) || np.tiles.filter((x) => !x.link && x.type === st.type)[lp.tiles.filter((x) => x.type === st.type).indexOf(st)]));
      if (match) { if (np.virtual) { delete np.virtual; savePage(np); } t.link = { pg: np.id, tile: match.id }; }
    }
  }
  return tiles;
}
// ---------------- quando acontece (recorrentes e rotinas) ----------------
const whenOf = (o) => ((o.when ||= {}).conds ||= [{ mode: 'semana', wd: [1] }]);
function whenMatch(o, key) {
  const cs = whenOf(o);
  if (!cs.length || cs[0].mode === 'manual') return false;
  let ok = condMatch(cs[0], 'dia', key, o);
  for (const c of cs.slice(1)) { const x = condMatch(c, 'dia', key, o); ok = c.join === 'ou' ? ok || x : ok && x; }
  return ok;
}
const whenSummary = (o) => { const cs = whenOf(o); return cs.length && cs[0].mode !== 'manual' ? cap(cs.map((c, i) => (i ? (c.join === 'ou' ? ' ou ' : ' e ') : '') + condSummary(c, 'dia')).join('')) : 'Só quando eu puser'; };
function nextOccs(o, from = today(), n = 1, lim = 800) {
  const out = []; let d = parse(from);
  for (let i = 0; i < lim && out.length < n; i++, d = addDays(d, 1)) { const k = ymd(d); if (whenMatch(o, k)) out.push(k); }
  return out;
}
/** Lista do dia onde entram as recorrentes (a marcada para isso, ou a primeira lista própria). */

// ---------------- tarefas recorrentes ----------------
// S.cfg.recorrentes = [{id, text, cat, when:{conds}, next, inst:{pg, tile, item}}]
// Existe só a próxima: quando o dia dela passa, entra a seguinte.
function findItem(ref) {
  const it = ref && S.tasks.find((x) => x.id === ref.item);
  return it ? { p: TP, t: TT, it } : null;
}
function applyRecurring() {
  const td = today(); let dirty = false, tdirty = false;
  for (const r of S.cfg.recorrentes || []) {
    if (!String(r.text || '').trim()) continue;
    const f0 = findItem(r.inst), feita = whenOf(r).some((c) => c.mode === 'cada' && c.base === 'feita');
    if (f0?.it.done) { const dn = f0.it.doneAt || td; if (r.lastDone !== dn) { r.lastDone = dn; dirty = true; } }
    if (feita && f0 && !f0.it.done) { // a próxima só nasce quando esta for feita; se a regra mudou, a pendente vai para a data nova
      const nx0 = nextOccs(r, td)[0];
      if (nx0 && f0.it.day > td && f0.it.day !== nx0) { setDay(f0.it, nx0); r.next = nx0; tdirty = true; dirty = true; sendTask(f0.it); }
      continue;
    }
    const nx = nextOccs(r, td)[0] || null;
    if (r.next && r.next >= td && r.next !== nx) { // a regra mudou: a que ainda não foi feita sai
      const f2 = findItem(r.inst);
      if (f2 && !f2.it.done) { delTask(f2.it); tdirty = true; }
      r.next = null; r.inst = null; dirty = true;
    }
    if (!nx || r.next === nx) continue;
    const id = 'rc' + r.id.slice(0, 8) + nx.replace(/-/g, '');
    if (!taskById(id)) {
      const it = newTask({ id, text: r.text, cat: r.cat || S.cfg.cats[0]?.id, day: nx, rec: r.id });
      tdirty = true; sendTask(it); // vai para o Notion como qualquer tarefa
    }
    r.inst = { item: id };
    r.next = nx; dirty = true;
  }
  if (tdirty) saveTasks();
  if (dirty) saveCfg();
}
let recT = null;
const recurSoon = (ms = 600) => { clearTimeout(recT); recT = setTimeout(() => { try { applyRecurring(); } catch (e) { console.warn(e); } }, ms); };
// ---------------- rotinas ----------------
// S.cfg.rotinas = [{id, name, v:2, ls, group: dia|semana|mes|pper:<lista>, when:{conds}, items:[{id, text, cat}]}]
// Cada ocorrência é UMA lista (página 'rt-…'), mostrada em todos os dias do mesmo grupo (ex.: terça e quarta da mesma semana).
function rtGroup(r, k) {
  const g = r.group || 'dia';
  if (g === 'semana') return ymd(weekStartOf(parse(k)));
  if (g === 'mes') return k.slice(0, 7);
  if (g.startsWith('pper:')) { const L = plist(g.slice(5)), P = L && pitems(L).find((x) => x.start <= k && k <= x.end); return P ? 'p' + P.id : k; }
  return k;
}
const rtId = (r, gk) => 'rt-' + r.id + '-' + gk;
/** Dias em que a rotina acontece dentro de um grupo (ex.: a terça e a quarta daquela semana). */
function rtDays(r, k) {
  const g = r.group || 'dia';
  let a = k, b = k;
  if (g === 'semana') { a = ymd(weekStartOf(parse(k))); b = ymd(addDays(parse(a), 6)); }
  else if (g === 'mes') { a = k.slice(0, 7) + '-01'; b = ymd(new Date(+k.slice(0, 4), +k.slice(5, 7), 0, 12)); }
  else if (g.startsWith('pper:')) { const L = plist(g.slice(5)), P = L && pitems(L).find((x) => x.start <= k && k <= x.end); if (P) { a = P.start; b = P.end; } }
  const out = [];
  for (let d = parse(a); ymd(d) <= b; d = addDays(d, 1)) if (whenMatch(r, ymd(d))) out.push(ymd(d));
  return out.length ? out : [k];
}
/** Data em que cada item precisa ser feito: o dia da semana escolhido no item, ou o próprio dia (em rotinas de um dia só). */
function rtDue(r, ri, days) {
  if (ri.wd != null && ri.wd !== '') return days.find((k) => parse(k).getDay() === +ri.wd) || '';
  return (r.group || 'dia') === 'dia' || days.length === 1 ? days[0] : '';
}
const rtShow = (r) => ({ showDue: (r.show || 'nada') !== 'nada', dueFmt: r.show === 'dia' ? 'wd' : '' });
/** Tarefas de uma ocorrência da rotina (ex.: a semana de 30/11 da rotina RG). */
const rtTasks = (r, gk) => S.tasks.filter((it) => it.rot?.r === r.id && it.rot.g === gk);
/** Cria (uma vez) as tarefas de uma ocorrência na masterlist; a página 'rt-…' só marca que já foi criada. */
function ensureInst(r, gk, k) {
  const id = rtId(r, gk);
  if (S.pages[id] && !S.pages[id].del) return id;
  if (!rtTasks(r, gk).length) {
    const days = rtDays(r, k || today());
    for (const ri of r.items || []) if (String(ri.text || '').trim()) sendTask(newTask({ text: ri.text, cat: ri.cat || S.cfg.cats[0]?.id, day: rtDue(r, ri, days), rot: { r: r.id, g: gk, i: ri.id } }));
    saveTasks();
  }
  savePage({ id, kind: 'rt', key: r.id + '|' + gk, rid: r.id, gk, tiles: [] });
  return id;
}
function routineTile(r) { return { id: 'rt-' + r.id.slice(0, 8), type: 'tarefas', w: 6, title: '', showTitle: true, rtid: r.id }; }
/** Põe nas páginas de dia as rotinas daquele dia (como grade ligada à lista da ocorrência). */
function applyRoutines(p) {
  const rs = (S.cfg.rotinas || []).filter((r) => r.v === 2 && whenMatch(r, p.key));
  if (!rs.length) return;
  const seen = (p.rtSeen ||= []);
  let changed = false;
  for (const r of rs) {
    if (seen.includes(r.id) || p.tiles.some((t) => t.rtid === r.id)) continue;
    const gk = rtGroup(r, p.key);
    if (p.key < today() && !S.pages[rtId(r, gk)]) continue; // não cria rotina no passado
    ensureInst(r, gk, p.key);
    p.tiles.push(routineTile(r));
    seen.push(r.id); changed = true;
  }
  if (changed && !p.virtual) savePage(p);
}
/** Grade de rotina: aponta para a lista da ocorrência do grupo da página (num modelo, a de hoje). */

/** Grades de rotina de versões antigas (lista ligada) viram visualizações de tarefas. */
function fixRtTiles(p) {
  for (const t of p.tiles || []) if (t.rtid && t.type !== 'tarefas') { t.type = 'tarefas'; delete t.link; delete t.items; }
}
/** Pôr uma rotina numa página qualquer (mesmo fora dos dias dela). */
function putRoutineTile(p, r) {
  ensureInst(r, rtGroup(r, ctxDay(p)), ctxDay(p));
  p.tiles.push({ ...routineTile(r), id: 'rt-' + uid() });
}
/** Depois de mudar a rotina: as ocorrências de hoje em diante acompanham (o que já foi feito fica). */
function syncRoutine(r) {
  const seen = new Set();
  for (const k of nextOccs(r, today(), 60, 400)) {
    const gk = rtGroup(r, k); if (seen.has(gk)) continue; seen.add(gk);
    const inst = S.pages[rtId(r, gk)]; if (!inst || inst.del) continue;
    const days = rtDays(r, k), by = new Map(rtTasks(r, gk).filter((x) => x.rot.i).map((x) => [x.rot.i, x]));
    for (const ri of r.items || []) {
      if (!String(ri.text || '').trim()) continue;
      const x = by.get(ri.id);
      if (x) { by.delete(ri.id); const before = JSON.stringify(x); x.text = ri.text; x.cat = ri.cat || x.cat; if (!x.done) x.day = rtDue(r, ri, days); if (JSON.stringify(x) !== before) sendTask(x); }
      else sendTask(newTask({ text: ri.text, cat: ri.cat || S.cfg.cats[0]?.id, day: rtDue(r, ri, days), rot: { r: r.id, g: gk, i: ri.id } }));
    }
    for (const x of by.values()) if (!x.done) delTask(x); // item tirado da rotina (o que já foi feito fica)
  }
  saveTasks();
}

/** Rotinas antigas (tarefas fixas por dia da semana) viram tarefas recorrentes. */
function migrateRot() {
  const old = (S.cfg.rotinas || []).filter((r) => r.v !== 2);
  if (!old.length) return;
  const td = today(), tp = S.pages['d-' + td];
  for (const r of old) for (const ri of r.items || []) {
    if (!String(ri.text || '').trim()) continue;
    const rec = { id: ri.id, text: ri.text, cat: ri.cat, when: { conds: [{ mode: 'semana', wd: [...(r.days || [])] }] } };
    const hit = tp && tp.tiles.flatMap((t) => (t.items || []).map((it) => ({ t, it }))).find(({ it }) => it.rid === ri.id);
    if (hit) { rec.next = td; rec.inst = { pg: tp.id, tile: hit.t.id, item: hit.it.id }; }
    (S.cfg.recorrentes ||= []).push(rec);
  }
  S.cfg.rotinas = S.cfg.rotinas.filter((r) => r.v === 2);
  saveCfg();
}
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
  if (kind === 't') { ensureBase(key); return { id: 'tpl', kind: 't', key, tiles: S.cfg.tpl[key] || (S.cfg.tpl[key] = []), lay: ((S.cfg.tplLay ||= {})[key] ||= {}) }; }
  if (kind === 'r') {
    const [lid, pid] = key.split(':'), L = plist(lid);
    if (!L || !pid) return { id: 'r-vazio', kind: 'r', key, tiles: [], virtual: true };
    const p0 = S.pages['r-' + pid];
    if (p0 && !p0.del) return p0;
    const vp = { id: 'r-' + pid, kind: 'r', key, tiles: clone(L.tpl || periodTiles()).map((t) => ({ ...t, id: t.id + '-' + pid.slice(-4) })), virtual: true };
    if (L.tplLay && Object.keys(L.tplLay).length) vp.lay = sfxLay(L, pid);
    return vp;
  }
  if (kind === 'x') { const m = (S.cfg.modelos || []).find((x) => x.id === key); return { id: 'tplx-' + key, kind: 'x', key, tiles: m ? (m.tiles ||= []) : [], lay: m ? (m.lay ||= {}) : {} }; }
  const id = kind === 'p' ? key : kind + '-' + key;
  let p = S.pages[id];
  if (!p || p.del) {
    p = { id, kind, key, tiles: clone(pickTpl(TPLK[kind], key)), virtual: true };
    const hit = TPLK[kind] && (S.cfg.modelos || []).find((m) => tplMatch(m, TPLK[kind], key) && !m.junta);
    const lay = hit ? hit.lay : S.cfg.tplLay?.[TPLK[kind]];
    if (lay && Object.keys(lay).length) p.lay = clone(lay);
  }
  if (kind === 'd') applyRoutines(p);
  fixRtTiles(p);
  return p;
}
/** Listas comuns ligadas ao mesmo banco do Notion mostram a mesma coisa: o que muda numa, muda nas outras. */
function syncSameDb(p) {
  for (const t of p.tiles || []) {
    if (t.type !== 'lista' || !t.ndb || t.link) continue;
    const js = JSON.stringify(t.items || []);
    for (const q of Object.values(S.pages)) {
      if (!q || q.del || !q.tiles || q === p) continue;
      let ch = false;
      for (const u of q.tiles) if (u.type === 'lista' && u.ndb === t.ndb && !u.link && JSON.stringify(u.items || []) !== js) { u.items = JSON.parse(js); ch = true; }
      if (ch) savePage(q);
    }
    for (const u of p.tiles) if (u !== t && u.type === 'lista' && u.ndb === t.ndb && !u.link) u.items = JSON.parse(js);
  }
}
function commit(p = cur) {
  if (p.kind === 't') { setTplFrom(p.key, nowKey(p.key), p.tiles); S.cfg.tpl[p.key] = p.tiles; return; }
  if (p.kind === 'x') { const m = (S.cfg.modelos || []).find((x) => x.id === p.key); if (m) { m.tiles = p.tiles; saveCfg(); } return; }
  delete p.virtual; savePage(p);
  if (p.tiles?.some((t) => t.type === 'lista' && t.ndb)) syncSameDb(p);
}
let cT = null;
function commitSoon(p = cur) { clearTimeout(cT); cT = setTimeout(() => commit(p), 400); }
function ctxDate(p) {
  if (p.kind === 'r') { const { P } = pOf(p); if (!P) return new Date(); const t = today(); return parse(t >= P.start && t <= P.end ? t : P.start); }
  if (p.kind === 'd') return parse(p.key);
  if (p.kind === 'w') return addDays(parse(p.key), 3);
  if (p.kind === 'm') return parse(p.key + '-01');
  if (p.kind === 'y') { const n = new Date(); return +p.key === n.getFullYear() ? n : parse(p.key + '-01-01'); }
  return new Date();
}
/** Acha uma grade da página (inclusive a que está dentro de uma carta). */
const findTile = (p, id) => { for (const t of p.tiles) { if (t.id === id) return t; if (t.inner?.id === id) return t.inner; } return undefined; };
/** Grade ligada: devolve a página e a grade original. */
function src(t) {
  if (!t?.link) return null;
  const p = S.pages[t.link.pg], st = p && !p.del ? p.tiles.find((x) => x.id === t.link.tile) : null;
  return st && !st.link ? { p, t: st } : null;
}
const tgt = (p, t) => src(t) || { p, t };
/** Dias que a página cobre (dia, semana, mês, ano, período; folha = a semana de hoje). */
function pageDays(p) {
  let a, b;
  if (p.kind === 'd') a = b = p.key;
  else if (p.kind === 'w') { a = p.key; b = ymd(addDays(parse(p.key), 6)); }
  else if (p.kind === 'm') { a = p.key + '-01'; b = ymd(new Date(+p.key.slice(0, 4), +p.key.slice(5, 7), 0, 12)); }
  else if (p.kind === 'y') { a = p.key + '-01-01'; b = p.key + '-12-31'; }
  else if (p.kind === 'r') { const P = pOf(p).P; if (P) { a = P.start; b = P.end; } }
  if (!a) { const ws = weekStartOf(parse(today())); a = ymd(ws); b = ymd(addDays(ws, 6)); }
  const out = []; for (let d = parse(a); ymd(d) <= b && out.length < 400; d = addDays(d, 1)) out.push(ymd(d));
  return out;
}
/** "Todas as tarefas dos dias": as tarefas de todas as listas das páginas dos dias (inclusive as vindas do Notion). */
/** Primeiro e último dia que a página cobre. */
function spanOf(p) { const ds = pageDays(p); return [ds[0], ds.at(-1)]; }
/** O que aparece numa visualização: tarefas das listas (padrão: sim) e das rotinas (padrão: não; todas ou só algumas). */
const srcLists = (v) => v?.srcLists !== false;
// cada rotina se escolhe à parte (srcRotIds); "srcRot" sem lista é o formato antigo = todas
const rotOk = (v, rid) => !!v && ((v.srcRotIds || []).includes(rid) || (!!v.srcRot && !v.srcRotIds?.length));
const anyRot = (v) => !!v && ((v.srcRotIds || []).length > 0 || !!v.srcRot);
/** Tarefas de rotina com dia próprio igual a key (as sem dia não aparecem em dia nenhum). */
/** De hoje em diante, a ocorrência da rotina já existe (para aparecer nos calendários). */
function rotEnsureOn(key, v) {
  if (!anyRot(v) || key < today()) return;
  for (const r of (S.cfg.rotinas || []).filter((x) => x.v === 2 && rotOk(v, x.id) && whenMatch(x, key))) ensureInst(r, rtGroup(r, key), key);
}
const okSrc = (v, it) => (it.rot ? rotOk(v, it.rot.r) : srcLists(v));
/** Tarefas planejadas para o dia (as das rotinas só se a visualização pedir). */
function dayItems(key, v) {
  rotEnsureOn(key, v);
  return S.tasks.filter((it) => it.day === key && !it.arq && okSrc(v, it)).map((it) => ({ p: TP, t: TT, it, rot: !!it.rot }));
}


// ---------------- itens ----------------
const notionOk = (p) => !isT(p);
// ---------------- Google Agenda ----------------
let GDIAG = null;
function gcalHTML() {
  const g = S.cfg.gcal || {};
  if (!GC.workerOk()) return '<p class="muted">Usa o mesmo conector do Notion. Primeiro coloque o endereço do conector em Ajustes › Notion; depois siga o passo a passo do arquivo AGENDA-E-AVISOS.md.</p>';
  const diag = GDIAG ? `<div class="gdiag">${GDIAG.map((x) => `<p class="${x.ok ? 'ok' : 'bad'}">${x.ok ? '✓' : '✗'} ${esc(x.txt)}</p>`).join('')}${GDIAG.redirect ? `<p class="muted">Endereço de redirecionamento para pôr no Google Cloud (Credenciais › seu ID do cliente OAuth › URIs de redirecionamento autorizados):</p><code class="gred">${esc(GDIAG.redirect)}</code>` : ''}</div>` : '';
  const btns = `<button data-gdiag>${GDIAG === null ? 'Verificar conexão' : 'Verificar de novo'}</button>`;
  if (!GC.linked()) return `<p class="muted">Conecte para ver os eventos ao tocar num dia do calendário, criar e editar eventos.</p>${g.lastErr ? `<p class="muted danger">Último erro: ${esc(g.lastErr)}</p>` : ''}<div class="chips"><button class="btn prim" data-gcon>Conectar Google Agenda</button>${btns}</div>${diag}`;
  return `<p class="muted">Agendas que aparecem no Ponto:</p>
    ${g.list ? `<div class="chips">${g.list.map((c) => `<button data-gcal="${esc(c.id)}" aria-pressed="${(g.cals || []).includes(c.id)}"><i class="gdot" style="background:${esc(c.color || '#888')}"></i>${esc(c.name)}</button>`).join('')}</div>` : '<p class="muted">Carregando agendas…</p>'}
    <p class="muted">No calendário do mês, em ⋯ › “Ao tocar num dia”, escolha “Mostrar o dia aqui” para ver eventos e tarefas do dia, criar eventos e ir para a página do dia. Em Símbolos, marque “não mostrar nos calendários” nos que não devem aparecer.</p>
    <div class="chips"><button data-greload>Atualizar lista de agendas</button>${btns}<button class="danger" data-goff>Desconectar</button></div>${diag}`;
}
function avisosHTML() {
  const A = (() => { try { return JSON.parse(localStorage.getItem('ponto:avisos')) || {}; } catch (e) { return {}; } })();
  const times = A.times || ['08:00', '13:00', '20:00'];
  const can = 'Notification' in window && 'serviceWorker' in navigator && 'PushManager' in window;
  if (!can) return '<p class="muted">Este navegador não aceita notificações. No iPhone, instale o Ponto na tela de início (Compartilhar › Adicionar à Tela de Início) e abra por lá.</p>';
  if (!GC.workerOk()) return '<p class="muted">As notificações saem do conector (o mesmo do Notion). Coloque o endereço dele em Ajustes › Notion e siga o AGENDA-E-AVISOS.md.</p>';
  return `<p class="muted">Lembretes para abrir o Ponto, neste aparelho:</p>
    <div class="row avt">${times.map((t, i) => `<input type="time" data-avt="${i}" value="${t}" aria-label="Horário ${i + 1}">`).join('')}</div>
    <div class="chips">${A.on ? '<button data-avsave>Salvar horários</button><button data-avtest>Mandar um de teste</button><button class="danger" data-avoff>Desligar</button>' : '<button class="btn prim" data-avon>Ligar notificações</button>'}</div>
    ${A.on ? '<p class="muted">Ligadas neste aparelho.</p>' : ''}`;
}
const avGet = () => { try { return JSON.parse(localStorage.getItem('ponto:avisos')) || {}; } catch (e) { return {}; } };
const avSet = (v) => localStorage.setItem('ponto:avisos', JSON.stringify(v));
async function avSubscribe(times) {
  const base = S.cfg.notion.url.replace(/\/+$/, '');
  if ((await Notification.requestPermission()) !== 'granted') throw new Error('Permissão de notificação negada.');
  const reg = await navigator.serviceWorker.ready;
  const { key } = await (await fetch(base + '/push/key')).json();
  if (!key) throw new Error('O conector ainda não tem as chaves de notificação (veja AGENDA-E-AVISOS.md).');
  const raw = Uint8Array.from(atob(key.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((key.length + 3) % 4)), (c) => c.charCodeAt(0));
  const sub = (await reg.pushManager.getSubscription()) || (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: raw }));
  const r = await fetch(base + '/push/subscribe', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ sub: sub.toJSON(), times, tz: Intl.DateTimeFormat().resolvedOptions().timeZone }) });
  if (!r.ok) throw new Error((await r.json().catch(() => ({}))).message || 'O conector não aceitou.');
  return sub;
}
async function avisosClick(d) {
  const A = avGet(), times = [...view.querySelectorAll('[data-avt]')].map((x) => x.value).filter(Boolean);
  try {
    if ('avon' in d || 'avsave' in d) { await avSubscribe(times); avSet({ on: true, times }); toast(('avon' in d ? 'Notificações ligadas' : 'Horários salvos')); }
    else if ('avtest' in d) { const reg = await navigator.serviceWorker.ready, sub = await reg.pushManager.getSubscription(); if (!sub) throw new Error('Ligue as notificações de novo.'); const r = await fetch(S.cfg.notion.url.replace(/\/+$/, '') + '/push/test', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ sub: sub.toJSON() }) }); toast(r.ok ? 'Enviado: deve chegar em instantes' : 'O conector não conseguiu enviar'); }
    else if ('avoff' in d) { const reg = await navigator.serviceWorker.ready, sub = await reg.pushManager.getSubscription(); if (sub) { fetch(S.cfg.notion.url.replace(/\/+$/, '') + '/push/unsubscribe', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ endpoint: sub.endpoint }) }).catch(() => {}); await sub.unsubscribe(); } avSet({ ...A, on: false }); toast('Notificações desligadas'); }
  } catch (err) { toast(err.message); }
  render();
}
/** Tarefas de um dia: as da página do dia e as de qualquer outra página com data (prazo) nesse dia. */
/** Tarefas de um dia: as planejadas para ele e as com prazo nele. */
function dayTasks(k, v) {
  rotEnsureOn(k, v);
  return S.tasks.filter((it) => (it.day === k || it.due === k) && !it.arq && okSrc(v, it)).map((it) => ({ p: TP, t: TT, it, rot: !!it.rot }));
}
/** Toque num dia do calendário: eventos do Google + tarefas do Ponto + ir para o dia. */
function daySheet(k, tile) {
  const showCals = gcalsOf(tile);
  let evs = GC.linked() ? (GC.cached(k) || []).filter((e) => showCals.includes(e.cal)) : [], loading = GC.linked(), err = '';
  const d = parse(k);
  const tm = (x) => (x.allDay ? 'dia todo' : x.start.slice(11, 16) + (x.end ? '–' + x.end.slice(11, 16) : ''));
  const draw = () => {
    const its = dayTasks(k, tile).filter(({ it, rot }) => inCalT(tile, it, cur, rot));
    const cs = (it) => crOf(tile, it, cur);
    return `<div class="shh"><h3>${cap(DIAS[d.getDay()])}, ${d.getDate()} de ${MESES[d.getMonth()]}</h3><button class="lk" data-close>fechar</button></div>
    <button class="btn prim wide" data-dsgo>Ir para o dia</button>
    ${GC.linked() ? `<p class="lab">Agenda</p>${(evs || []).map((x, i) => `<button class="evrow" data-ev="${i}"><i class="gdot" style="background:${esc(x.colorId ? GC.COLORS[x.colorId] : GC.calOf(x.cal)?.color || '#888')}"></i><span class="evt">${esc(tm(x))}</span><span class="evn">${esc(x.title)}</span></button>`).join('') || (loading ? '' : '<p class="muted">Nenhum evento.</p>')}${loading ? '<p class="muted">Buscando eventos…</p>' : ''}${err ? `<p class="muted danger">${esc(err)}</p>` : ''}
      <button class="lk" data-evnew>+ evento</button>` : '<p class="muted">Conecte o Google Agenda em Ajustes para ver eventos aqui.</p>'}
    <p class="lab">Tarefas</p><div class="dsadd"><input data-dsnew placeholder="Nova tarefa neste dia" aria-label="Nova tarefa neste dia" enterkeyhint="done"><button class="chipb" data-dsaddb>adicionar</button></div>${its.length ? `<ul class="items dsl">${its.map(({ t, it, p: pg }) => { const c = catOf(it.cat); return `<li class="${it.done ? 'done' : ''}${it.done && c.strike ? ' strike' : ''}"><button class="sym" data-dstog="${pg.id}|${t.id}|${it.id}" aria-label="Concluir ${esc(it.text)}">${svg(c.shape, crSym(cs(it), c.color), filledOf(it), 18)}</button><span class="tx" style="${crText(cs(it))}">${esc(it.text)}${pg.id !== 'd-' + k ? `<small class="muted"> · ${esc(pageName(pg))}</small>` : ''}</span></li>`; }).join('')}</ul>` : '<p class="muted">Nenhuma tarefa neste dia.</p>'}`;
  };
  const load = (redraw) => { if (!GC.linked()) return; loading = true; GC.eventsOf(k, showCals).then((x) => { evs = x.filter((e) => showCals.includes(e.cal)); err = ''; }).catch((e2) => { err = e2.message; }).finally(() => { loading = false; if (SHEET) redraw(); }); };
  openSheet(draw, {
    click(e, redraw) {
      const b = e.target.closest('button'); if (!b) return;
      const dd = b.dataset;
      if ('dsgo' in dd) { closeSheet(); go('dia/' + k); }
      else if ('dsaddb' in dd) addHere(redraw);
      else if (dd.ev != null) eventSheet(k, evs[+dd.ev], () => daySheet(k));
      else if ('evnew' in dd) eventSheet(k, null, () => daySheet(k));
      else if (dd.dstog) { const [pid, tid, iid] = dd.dstog.split('|'); const p = S.pages[pid] || getPage('d', k), t = findTile(p, tid), it = t?.items.find((x) => x.id === iid); if (it && !catOf(it.cat).fix) { it.done = !it.done; it.doneAt = it.done ? today() : ''; commit(p); NT.queueItem(p.id, t.id, it.id); redraw(); } }
    },
    change(e, redraw) { if ('dsnew' in e.target.dataset) addHere(redraw); },
    close() { render(); },
  });
  function addHere(redraw) {
    const inp = SHEET?.bg.querySelector('[data-dsnew]'), tx = inp?.value.trim(); if (!tx) return;
    sendTask(newTask({ text: tx, day: k })); saveTasks();
    redraw(); setTimeout(() => SHEET?.bg.querySelector('[data-dsnew]')?.focus(), 30);
  }
  load(() => { if (SHEET) { const sh = SHEET.bg.querySelector('.sheet'); sh.innerHTML = draw(); } });
}
function eventSheet(k, ev, back, opts = {}) {
  const g = S.cfg.gcal || {}, sel = g.cals || [];
  // todas as agendas em que você pode escrever (as que aparecem no Ponto primeiro)
  const writable = (g.list || []).filter((c) => c.write).sort((a, b) => sel.includes(b.id) - sel.includes(a.id) || b.primary - a.primary);
  const e = ev ? { ...ev, date: ev.start.slice(0, 10), dateEnd: ev.allDay ? ymd(addDays(parse(ev.end.slice(0, 10)), -1)) : ev.end.slice(0, 10), from: ev.allDay ? '' : ev.start.slice(11, 16), to: ev.allDay ? '' : ev.end.slice(11, 16), repeat: undefined }
    : { cal: writable.find((c) => c.primary)?.id || writable[0]?.id, title: '', allDay: false, date: k, dateEnd: k, from: '09:00', to: '10:00', location: '', desc: '', colorId: '', reminder: 'padrao', repeat: '', ...(opts.preset || {}) };
  if (!e.from) e.from = '09:00';
  if (!e.to) e.to = '10:00';
  const oldCal = ev?.cal;
  let busy = false, done = false;
  const draw = () => `<div class="shh"><h3>${ev ? 'Evento' : opts.preset ? 'Enviar para a agenda' : 'Novo evento'}</h3><button class="lk" data-close>voltar</button></div>
    <label class="f">Título<input data-eft value="${esc(e.title)}" placeholder="Título"></label>
    <div class="row">${seg('efa', e.allDay ? 1 : 0, [[0, 'Com horário'], [1, 'Dia todo']])}</div>
    <div class="row"><label class="f grow">Começa<input type="date" data-efd value="${e.date}"></label>${e.allDay ? '' : `<label class="f"><span>&nbsp;</span><input type="time" data-eff value="${e.from}"></label>`}</div>
    <div class="row"><label class="f grow">Termina<input type="date" data-efde value="${e.dateEnd}"></label>${e.allDay ? '' : `<label class="f"><span>&nbsp;</span><input type="time" data-efto value="${e.to}"></label>`}</div>
    <p class="lab">Agenda</p>${writable.length ? `<div class="chips gcals">${writable.map((c) => `<button data-efcal="${esc(c.id)}" aria-pressed="${c.id === e.cal}"><i class="gdot" style="background:${esc(c.color || '#888')}"></i>${esc(c.name)}</button>`).join('')}</div>` : '<p class="muted">Nenhuma agenda em que você possa escrever. Toque em “Atualizar lista de agendas” em Ajustes › Google Agenda.</p>'}
    <p class="lab">Cor</p><div class="chips gcols"><button data-efcol="" aria-pressed="${!e.colorId}">da agenda</button>${Object.entries(GC.COLORS).map(([id, c]) => `<button data-efcol="${id}" aria-pressed="${e.colorId === id}" aria-label="Cor ${id}"><i class="gdot" style="background:${c}"></i></button>`).join('')}</div>
    <label class="f">Local<input data-efl value="${esc(e.location)}" placeholder="Onde"></label>
    <label class="f">Descrição<textarea class="ta" data-efs rows="2">${esc(e.desc)}</textarea></label>
    <p class="lab">Lembrete</p><select data-efr>${[['padrao', 'Padrão da agenda'], ['', 'Sem lembrete'], ['0', 'Na hora'], ['10', '10 minutos antes'], ['30', '30 minutos antes'], ['60', '1 hora antes'], ['1440', '1 dia antes']].map(([v, l]) => `<option value="${v}"${String(e.reminder) === v ? ' selected' : ''}>${l}</option>`).join('')}</select>
    ${ev?.recurring ? '<p class="muted">Este evento se repete: a mudança vale só para este dia.</p>' : `<p class="lab">Repetir</p>${seg('efrep', e.repeat ?? '', [['', 'Não'], ['DAILY', 'Todo dia'], ['WEEKLY', 'Toda semana'], ['MONTHLY', 'Todo mês'], ['YEARLY', 'Todo ano']])}`}
    <button class="btn prim wide" data-efsave${busy ? ' disabled' : ''}>${busy ? 'Salvando…' : 'Salvar no Google Agenda'}</button>
    ${ev ? '<div class="chips"><button class="danger" data-efdel>Apagar evento</button>' + (ev.link ? `<a class="btn" href="${esc(ev.link)}" target="_blank" rel="noopener">Abrir no Google</a>` : '') + '</div>' : ''}`;
  openSheet(draw, {
    click(ev2, redraw) {
      const b = ev2.target.closest('button'); if (!b) return;
      const d = b.dataset;
      if (d.efa) { e.allDay = d.efa === '1'; redraw(); }
      else if (d.efcal) { e.cal = d.efcal; redraw(); }
      else if (d.efcol != null) { e.colorId = d.efcol; redraw(); }
      else if (d.efrep != null) { e.repeat = d.efrep; redraw(); }
      else if ('efsave' in d) {
        if (!e.cal) return toast('Escolha uma agenda.');
        busy = true; redraw();
        (ev ? GC.update({ ...e, repeat: ev.recurring ? undefined : e.repeat }, oldCal) : GC.create(e)).then((r) => { done = true; opts.saved?.(r, e.cal); toast('Salvo no Google Agenda'); GC.eventsOf(e.date).catch(() => {}).finally(() => back()); }).catch((err) => { busy = false; toast(err.message); redraw(); });
      } else if ('efdel' in d) {
        if (!confirm('Apagar este evento do Google Agenda?')) return;
        GC.remove(ev).then(() => { done = true; opts.deleted?.(); toast('Evento apagado'); GC.eventsOf(k).catch(() => {}).finally(() => back()); }).catch((err) => toast(err.message));
      }
    },
    input(ev2) {
      const d = ev2.target.dataset, v = ev2.target.value;
      if ('eft' in d) e.title = v; else if ('efd' in d) { e.date = v; if (e.dateEnd < v) e.dateEnd = v; } else if ('efde' in d) e.dateEnd = v; else if ('eff' in d) e.from = v; else if ('efto' in d) e.to = v; else if ('efl' in d) e.location = v; else if ('efs' in d) e.desc = v;
    },
    change(ev2) { const d = ev2.target.dataset; if ('efr' in d) e.reminder = ev2.target.value; },
    close() { if (!done && opts.backOnClose) setTimeout(back, 0); },
  });
}
// ---------------- exportar planilha ----------------
/** Linhas da planilha de tarefas (masterlist ou um recorte dela). */
function taskRows(list) {
  const props = S.cfg.props;
  const where = (it) => { if (it.rot) return 'Rotina ' + (rotOf(it.rot.r)?.name || ''); if (it.rec) return 'Recorrente'; const hp = S.pages[String(it.home || '').split('|')[0]]; return hp?.tiles ? pageName(hp) : it.nid ? 'Notion' : ''; };
  return [['Tarefa', 'Símbolo', 'Concluída', 'Arquivada', 'Dia', 'Prazo', 'Concluída em', 'Criada em', 'Notas', 'Origem', 'No Notion', ...props.map((pr) => pr.name || 'Propriedade')],
    ...list.map((it) => [it.text, catOf(it.cat).name, !!it.done, !!it.arq, it.day || '', it.due || '', it.doneAt || '', it.created || '', it.notes || '', where(it), it.nid ? 'sim' : '', ...props.map((pr) => { const v = it.props?.[pr.id]; return pr.type === 'check' ? !!v : v ?? ''; })])];
}
function exportSheet(opts = {}) {
  const now = new Date();
  let from = ymd(new Date(now.getFullYear(), now.getMonth(), 1)), to = today();
  const inc = opts.book ? { d: false, w: false, m: false, y: false, r: false } : { d: true, w: true, m: true, y: true, r: true };
  const books = new Set(opts.book ? [opts.book] : []);
  const bookOf = (p) => S.cfg.books.find((b) => b.sheets.includes(p.id));
  const what = opts.book ? { tarefas: true, textos: true, habitos: false, contadores: false, humor: false } : { tarefas: true, textos: true, habitos: true, contadores: true, humor: true };
  const draw = () => `<div class="shh"><h3>Exportar planilha${opts.book ? ': ' + esc(S.cfg.books.find((x) => x.id === opts.book)?.name || '') : ''}</h3><button class="lk" data-close>fechar</button></div>
    <p class="lab">Período</p>
    <div class="chips"><button data-xq="mes">Este mês</button><button data-xq="mesp">Mês passado</button><button data-xq="ano">Este ano</button><button data-xq="tudo">Tudo</button></div>
    <div class="row"><label class="f grow">De<input type="date" data-xf value="${from}"></label><label class="f grow">Até<input type="date" data-xt value="${to}"></label></div>
    <p class="lab">Páginas com data (dentro do período)</p><div class="chips">${[['d', 'Dias'], ['w', 'Semanas'], ['m', 'Meses'], ['y', 'Anos'], ['r', 'Períodos']].map(([k, l]) => `<button data-xi="${k}" aria-pressed="${inc[k]}">${l}</button>`).join('')}</div>
    ${S.cfg.books.length ? `<p class="lab">Cadernos (todas as folhas, sem olhar a data)</p><div class="chips">${S.cfg.books.map((b) => `<button data-xb="${b.id}" aria-pressed="${books.has(b.id)}">${esc(b.name)}</button>`).join('')}</div>` : ''}
    <p class="lab">O que vai na planilha (uma aba cada)</p><div class="chips">${[['tarefas', 'Tarefas'], ['textos', 'Textos'], ['habitos', 'Hábitos'], ['contadores', 'Contadores'], ['humor', 'Humor']].map(([k, l]) => `<button data-xw="${k}" aria-pressed="${what[k]}">${l}</button>`).join('')}</div>
    <button class="btn prim wide" data-xgo>Baixar planilha</button>
    <p class="muted">Semanas, meses, anos e períodos entram quando têm algum dia dentro das datas escolhidas. Folhas não têm data: entram todas as do caderno marcado. Hábitos, contadores e humor seguem as datas.</p>`;
  const run = async () => {
    const { xlsx } = await import('./xlsx.js');
    const [a, b] = from <= to ? [from, to] : [to, from];
    const span = (p) => {
      if (p.kind === 'd') return [p.key, p.key];
      if (p.kind === 'w') return [p.key, ymd(addDays(parse(p.key), 6))];
      if (p.kind === 'm') return [p.key + '-01', ymd(new Date(+p.key.slice(0, 4), +p.key.slice(5, 7), 0))];
      if (p.kind === 'y') return [p.key + '-01-01', p.key + '-12-31'];
      if (p.kind === 'r') { const { P } = pOf(p); return P ? [P.start, P.end] : null; }
      return null;
    };
    const pages = Object.values(S.pages).filter((p) => p && !p.del && (p.kind === 'p' ? books.has(bookOf(p)?.id) : inc[p.kind] && (() => { const r = span(p); return r && r[1] >= a && r[0] <= b; })()));
    if (opts.book) pages.sort((x, y) => { const s2 = bookOf(x)?.sheets || []; return s2.indexOf(x.id) - s2.indexOf(y.id); });
    const KIND = { d: 'Dia', w: 'Semana', m: 'Mês', y: 'Ano', p: 'Folha', r: 'Período' };
    const label = (p) => (p.kind === 'p' ? `${bookOf(p)?.name || 'Caderno'} › ${p.title || 'Folha'}` : p.kind === 'r' ? (() => { const { L, P } = pOf(p); return `${L?.name || ''} › ${P?.name || ''}`; })() : p.kind === 'd' ? fmtShort(p.key) + '/' + p.key.slice(0, 4) : p.key);
    if (!opts.book) pages.sort((x, y) => (span(x)?.[0] || 'z').localeCompare(span(y)?.[0] || 'z'));
    const sheets = [];
    if (what.tarefas) {
      const homeBook = (it) => { const hp = S.pages[String(it.home || '').split('|')[0]]; return hp?.kind === 'p' && books.has(bookOf(hp)?.id); };
      const inR = (it) => { const k = it.day || it.due || it.created || ''; return k >= a && k <= b; };
      sheets.push({ name: 'Tarefas', rows: taskRows(S.tasks.filter((it) => (opts.book ? homeBook(it) : inR(it) || homeBook(it)))) });
      const rows = [['Tipo de página', 'Página', 'Início da página', 'Lista', 'Item', 'Marcado']];
      for (const p of pages) for (const t of p.tiles || []) if (t.type === 'lista' && !t.link) for (const it of t.items || []) rows.push([KIND[p.kind], label(p), span(p)?.[0] || '', t.title || '', it.text, !!it.done]);
      if (rows.length > 1) sheets.push({ name: 'Listas', rows });
      if (false) for (const it of []) rows.push([KIND[p.kind], label(p), span(p)?.[0] || '', t.title || '', catOf(it.cat).name, it.text, !!it.done, it.due || '', it.doneAt || '', it.created || '', it.notes || '', ...props.map((pr) => { const v = it.props?.[pr.id]; return pr.type === 'check' ? !!v : pr.type === 'numero' && v !== '' && v != null && !isNaN(+v) ? +v : v ?? ''; })]);
      sheets.push({ name: 'Tarefas', rows });
    }
    if (what.textos) {
      const rows = [['Tipo de página', 'Página', 'Início da página', 'Grade', 'Texto']];
      for (const p of pages) for (const t of p.tiles || []) if (!t.link && typeof t.text === 'string' && t.text.trim()) rows.push([KIND[p.kind], label(p), span(p)?.[0] || '', t.title || '', t.text]);
      sheets.push({ name: 'Textos', rows });
    }
    const days = []; for (let d = parse(a); ymd(d) <= b; d = addDays(d, 1)) days.push(ymd(d));
    if (what.habitos && S.cfg.habits.length) sheets.push({ name: 'Hábitos', rows: [['Data', 'Dia da semana', ...S.cfg.habits.map((h) => h.name)], ...days.map((k) => [k, DIAS[parse(k).getDay()], ...S.cfg.habits.map((h) => !!S.marks.m[h.id]?.[k])])] });
    if (what.contadores && (S.cfg.counters || []).length) sheets.push({ name: 'Contadores', rows: [['Data', 'Dia da semana', ...S.cfg.counters.map((c) => c.name)], ...days.map((k) => [k, DIAS[parse(k).getDay()], ...S.cfg.counters.map((c) => S.marks.c?.[c.id]?.[k] || 0)])] });
    if (what.humor) sheets.push({ name: 'Humor', rows: [['Data', 'Dia da semana', 'Humor', 'Nível'], ...days.filter((k) => S.marks.mood?.[k]).map((k) => { const v = S.marks.mood[k]; return [k, DIAS[parse(k).getDay()], moodsOf()[v - 1]?.[0] || '', v]; })] });
    if (!sheets.length) return toast('Escolha pelo menos uma aba.');
    const blob = xlsx(sheets), url = URL.createObjectURL(blob), aEl = document.createElement('a');
    const bname = opts.book && books.size === 1 ? S.cfg.books.find((x) => x.id === opts.book)?.name : '';
    aEl.href = url; aEl.download = bname ? `ponto-${bname.toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}.xlsx` : `ponto-${a}-a-${b}.xlsx`; document.body.appendChild(aEl); aEl.click(); aEl.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    toast('Planilha baixada');
  };
  openSheet(draw, {
    click(e, redraw) {
      const d = e.target.closest('button')?.dataset; if (!d) return;
      if (d.xq) { const y = now.getFullYear(), m = now.getMonth(); [from, to] = { mes: [ymd(new Date(y, m, 1)), today()], mesp: [ymd(new Date(y, m - 1, 1)), ymd(new Date(y, m, 0))], ano: [y + '-01-01', today()], tudo: ['2000-01-01', ymd(new Date(y + 5, 11, 31))] }[d.xq]; redraw(); }
      else if (d.xi) { inc[d.xi] = !inc[d.xi]; redraw(); }
      else if (d.xb) { books.has(d.xb) ? books.delete(d.xb) : books.add(d.xb); redraw(); }
      else if (d.xw) { what[d.xw] = !what[d.xw]; redraw(); }
      else if ('xgo' in d) run().catch((err) => toast('Não deu: ' + err.message));
    },
    input(e) { const d = e.target.dataset; if ('xf' in d && isDate(e.target.value)) from = e.target.value; else if ('xt' in d && isDate(e.target.value)) to = e.target.value; },
  });
}
/** Envia ao Notion o que a grade mostra (com o filtro dela). */
function sendTile(p, t) {
  if (t.type === 'tarefas') {
    const v = viewOf(t), items = visibleItems({ ...v, items: tasksFor(t, p) }, p);
    if (!items.length) return toast('Nada para enviar com esse filtro.');
    if (!NT.tasksConn()) return toast('Escolha o banco das tarefas em Ajustes › Notion.');
    items.forEach((it) => NT.queueItem('tarefas', 'all', it.id, true));
    NT.kick(50); toast(`${items.length} enviando ao Notion`); return;
  }
  const L = tgt(p, t), items = visibleItems(L.t, p);
  if (!items.length || !NT.connFor(L.t)) return toast('Nada para enviar.');
  if (L.p.virtual) commit(L.p);
  items.forEach((it) => NT.queueItem(L.p.id, L.t.id, it.id, true));
  NT.kick(50); toast(`${items.length} enviando ao Notion`);
}
/** Itens de uma lista comum viram tarefas da masterlist, presas a esta grade. */
function listToTasks(p, t) {
  const n = (t.items || []).length;
  for (const it of t.items || []) newTask({ ...it, id: it.id, home: HOME(p, t), day: p.kind === 'd' ? p.key : it.day || '', created: it.created || today() });
  if (n) { saveTasks(); S.tasks.slice(-n).forEach(sendTask); }
  delete t.items;
}
/** Lista comum ligada a um banco do Notion: atualiza ao abrir (no máximo a cada 15 minutos). */
const LIST_PULLED = {};
function listAutoPull(p, t, force = false) {
  const c = NT.connFor(t);
  if (!c || isT(p) || !navigator.onLine || (!force && Date.now() - (LIST_PULLED[t.id] || 0) < 15 * 60000)) return;
  LIST_PULLED[t.id] = Date.now();
  (c.schema ? Promise.resolve() : NT.loadSchema(c, false))
    .then(() => NT.pull(c, null, null, { tile: t, page: p }, c.pullConds, { mirror: true }))
    .then((r) => { if (r.added || r.updated || r.removed) { commit(p); renderSoon(); } })
    .catch((e) => console.warn('Notion (lista):', e.message));
}
// ---------------- masterlist: trazer as tarefas antigas ----------------
// Antes, cada lista guardava as próprias tarefas. Agora todas vão para a masterlist; a grade vira uma visualização.
const allTiles = (ts) => (ts || []).flatMap((t) => (t.inner ? [t, t.inner] : [t]));
/** Lista antiga que guarda tarefas (e não uma lista comum de itens). strict: depois da migração, só o que é claramente antigo. */
function legacyTaskList(p, t, strict) {
  if (t.type !== 'lista' || t.link) return false;
  if (t.rtid || t.from === 'dias' || (t.ls || 'simbolos') === 'simbolos') return true;
  if (strict) return false;
  return p.kind === 'd' || p.kind === 'rt' || !!t.ndb || (t.items || []).some((it) => it.nid);
}
let migO = 0;
function pushOldTask(it, o) {
  if (taskById(it.id)) return;
  const x = { ...it, ...o }; delete x.rid; delete x._src; delete x._day;
  x.created ||= today(); x.b = x.created.slice(0, 7); x.o = (migO ||= Date.now() - 1e7) + S.tasks.length;
  x.day ||= ''; x.due ||= ''; x.props ||= {};
  S.tasks.push(x);
}
/** Converte uma página: tarefas para a masterlist, listas de tarefas viram grades de Tarefas. */
function migratePage(p, strict, cnt, firstOwn = new Set()) {
  if (!p || p.del || !p.tiles) return false;
  let ch = false;
  if (p.kind === 'rt') {
    for (const t of p.tiles) for (const it of t.items || []) pushOldTask(it, { day: it.due || '', due: '', rot: { r: p.rid, g: p.gk, i: it.rid } });
    if (p.tiles.length) { p.tiles = []; ch = true; }
    return ch;
  }
  for (const t of allTiles(p.tiles)) {
    if (t.type !== 'lista') continue;
    if (t.rtid) { t.type = 'tarefas'; delete t.link; delete t.items; ch = true; continue; }
    if (t.link) { const sp = S.pages[t.link.pg], st = sp?.tiles && allTiles(sp.tiles).find((x) => x.id === t.link.tile); if (st && (st.type === 'tarefas' || legacyTaskList(sp, st, strict))) { t.type = 'tarefas'; t.scope = 'aqui'; t.homeRef = t.link.pg + '|' + t.link.tile; delete t.link; delete t.items; ch = true; } continue; }
    if (!legacyTaskList(p, t, strict)) continue;
    if (t.ndb && cnt) cnt.set(t.ndb, (cnt.get(t.ndb) || 0) + 1);
    for (const it of t.items || []) pushOldTask(it, { day: p.kind === 'd' ? p.key : it.day || '', home: p.id + '|' + t.id });
    if (t.from === 'dias') t.scope = 'dia';
    else if (p.kind === 'd') { t.scope = !firstOwn.has(p.id) || filtered(t) ? 'dia' : 'aqui'; firstOwn.add(p.id); }
    else t.scope = 'aqui';
    t.type = 'tarefas'; delete t.items; delete t.from; delete t.ndb; delete t.rot;
    ch = true;
  }
  return ch;
}
function migrateTpl(tiles, kind, cnt) {
  for (const t of allTiles(tiles)) {
    if (t.type !== 'lista') continue;
    if (t.rtid) { t.type = 'tarefas'; delete t.link; delete t.items; continue; }
    if (t.link || (t.items || []).length) continue; // modelo com itens escritos fica lista comum
    if (t.from === 'dias' || kind === 'dia' || (t.ls || 'simbolos') === 'simbolos' || t.ndb) {
      if (t.ndb && cnt) cnt.set(t.ndb, (cnt.get(t.ndb) || 0) + 1);
      t.scope = t.from === 'dias' || kind === 'dia' ? 'dia' : 'aqui';
      t.type = 'tarefas'; delete t.items; delete t.from; delete t.ndb; delete t.rot;
    }
  }
}
function migrateMaster() {
  if (S.cfg.mlv >= 1) return;
  const cnt = new Map(), firstOwn = new Set();
  for (const p of Object.values(S.pages)) if (migratePage(p, false, cnt, firstOwn)) savePage(p);
  for (const kn of Object.keys(S.cfg.tpl || {})) migrateTpl(S.cfg.tpl[kn], kn, cnt);
  for (const kn of Object.keys(S.cfg.tplv || {})) for (const v of S.cfg.tplv[kn] || []) migrateTpl(v.tiles, kn, cnt);
  for (const m of S.cfg.modelos || []) migrateTpl(m.tiles, m.kind || 'dia', cnt);
  for (const L of S.cfg.plists || []) if (L.tpl) migrateTpl(L.tpl, 'periodo', cnt);
  const n = S.cfg.notion;
  if (n && !n.tasks && (n.dbs || []).length) n.tasks = [...cnt].sort((a, b) => b[1] - a[1])[0]?.[0] || (n.dbs.length === 1 ? n.dbs[0].id : n.def || n.dbs[0].id);
  for (const r of S.cfg.recorrentes || []) if (r.inst?.item) r.inst = { item: r.inst.item };
  S.cfg.mlv = 1;
  saveTasks(); saveCfg();
}
/** A propriedade "Arquivo" (caixinha) que você criou vira o campo próprio das tarefas. */
function migrateArq() {
  if (S.cfg.arqv >= 1 || !(S.cfg.mlv >= 1)) return;
  const pr = S.cfg.props.find((x) => /^arquiv/i.test(String(x.name || '').trim()) && x.type === 'check');
  if (pr) {
    const k = 'p:' + pr.id;
    for (const it of S.tasks) { if (it.props?.[pr.id]) it.arq = true; if (it.props) delete it.props[pr.id]; }
    const fixConds = (cs) => (cs || []).forEach((c) => { if (c.k === k) { c.k = 'arq'; c.v = c.v === '0' ? '0' : '1'; delete c.op; } });
    const fixTile = (t) => {
      if (t.showProps) t.showProps = t.showProps.filter((x) => x !== pr.id);
      if (t.flt?.pf && pr.id in t.flt.pf) { const v = t.flt.pf[pr.id]; delete t.flt.pf[pr.id]; if (v === '1') t.flt.arq = 'so'; }
      fixConds(t.flt?.more); (t.crules || []).forEach((r) => fixConds(r.conds));
    };
    const tilesAll = (ts) => allTiles(ts).forEach(fixTile);
    for (const p of Object.values(S.pages)) if (p?.tiles) { tilesAll(p.tiles); savePage(p); }
    for (const kn of Object.keys(S.cfg.tpl || {})) tilesAll(S.cfg.tpl[kn]);
    for (const kn of Object.keys(S.cfg.tplv || {})) for (const v of S.cfg.tplv[kn] || []) tilesAll(v.tiles);
    for (const m of S.cfg.modelos || []) tilesAll(m.tiles);
    for (const c of S.cfg.notion?.dbs || []) { for (const m of c.map || []) if (m.f === k) m.f = 'arq'; for (const r of c.rules || []) { if (r.f === k) r.f = 'arq'; for (const q of r.more || []) if (q.f === k) q.f = 'arq'; } }
    S.cfg.props = S.cfg.props.filter((x) => x !== pr);
    saveTasks();
  }
  S.cfg.arqv = 1; saveCfg();
}
function startMaster() {
  try { migrateMaster(); } catch (e) { console.error('migração da masterlist', e); }
  try { migrateArq(); } catch (e) { console.error('migração do Arquivo', e); }
}
// Com conta: espera a primeira sincronização (para não converter uma cópia velha); sem conta: converte já.
on('synced', () => { if (!(S.cfg.mlv >= 1) || !(S.cfg.arqv >= 1)) { startMaster(); renderSoon(); } });
setTimeout(() => { if (!(S.cfg.mlv >= 1) || !(S.cfg.arqv >= 1)) { startMaster(); renderSoon(); } }, 30000); // sem rede por muito tempo: converte assim mesmo
// páginas que chegam de um aparelho ainda não atualizado
on('change', (k) => { if (S.cfg.mlv >= 1 && typeof k === 'string' && k.startsWith('pg:')) { const pg = S.pages[k.slice(3)]; if (migratePage(pg, true)) { savePage(pg); saveTasks(); } } });
// ---------------- masterlist ----------------
// Todas as tarefas moram numa lista só (S.tasks). Uma grade de Tarefas é só um jeito de olhar para ela.
const TT = TP.tiles[0];
const HOME = (p, t) => p.id + '|' + t.id;
let lastO = 0;
function newTask(o = {}) {
  const td = today();
  const it = { id: uid(), text: '', cat: S.cfg.cats[0]?.id, done: false, created: td, props: {}, day: '', due: '', ...o };
  it.o = lastO = Math.max(Date.now(), lastO + 1, (S.tasks.at(-1)?.o || 0) + 1);
  it.b = String(it.created || td).slice(0, 7);
  S.tasks.push(it);
  return it;
}
const taskById = (id) => S.tasks.find((x) => x.id === id);
const sendTask = (it) => NT.queueItem('tarefas', 'all', it.id);
function delTask(it) { const i = S.tasks.indexOf(it); if (i >= 0) S.tasks.splice(i, 1); if (it.nid) NT.queueArchive(it.nid); }
/** Muda o dia de uma tarefa (o prazo acompanha quando era o mesmo dia). */
function setDay(it, k) { if (it.due && it.due === it.day) it.due = k; it.day = k; }
/** Configuração de uma grade de Tarefas; ligada a outra, usa a visualização dela. */
function viewOf(t) { const s = t.link && src(t); return s && s.t.type === 'tarefas' ? { ...s.t, id: t.id, link: t.link, _home: HOME(s.p, s.t) } : t; }
/** Quais tarefas a grade olha: as do dia/período da página, as criadas nela, todas, ou as de uma rotina. */
function scopeOf(v, p) { if (v.rtid) return 'rot'; return v.scope || (p?.kind === 'p' ? 'aqui' : 'dia'); }
function tasksFor(t, p) {
  if (!p || isT(p)) return [];
  const v = viewOf(t), sc = scopeOf(v, p);
  if (sc === 'rot') {
    const r = rotOf(v.rtid); if (!r) return [];
    const k = ctxDay(p), gk = rtGroup(r, k);
    if (k >= today()) ensureInst(r, gk, k);
    return rtTasks(r, gk);
  }
  if (sc === 'aqui') { const h = v.homeRef || v._home || HOME(p, t); return S.tasks.filter((it) => it.home === h); }
  if (sc === 'todas') return S.tasks.filter((it) => okSrc(v, it));
  const [a, b] = spanOf(p);
  // tarefas presas a outra grade "só as criadas nela" desta página não se repetem aqui
  const pinned = new Set(p.tiles.filter((x) => x.type === 'tarefas' && x !== t && x.scope === 'aqui' && !x.homeRef).map((x) => HOME(p, x)));
  let rg = null; // rotinas sem dia aparecem nas páginas que cobrem vários dias (semana, mês…)
  if (a !== b && anyRot(v)) { rg = new Set(); const rs = (S.cfg.rotinas || []).filter((r) => r.v === 2 && rotOk(v, r.id)); for (const k of pageDays(p)) for (const r of rs) rg.add(r.id + '|' + rtGroup(r, k)); }
  return S.tasks.filter((it) => {
    if (!okSrc(v, it)) return false;
    if (it.day) return it.day >= a && it.day <= b && !pinned.has(it.home);
    return !!(rg && it.rot && rg.has(it.rot.r + '|' + it.rot.g));
  });
}
/** Tarefa nova criada numa grade de Tarefas: nasce com o dia da página (ou presa à grade) e com o que o filtro pede. */
function addTaskIn(t, p, text, cat) {
  const v = viewOf(t), sc = scopeOf(v, p), o = { text, cat };
  if (sc === 'rot') { const r = rotOf(v.rtid); if (r) { const k = ctxDay(p); o.rot = { r: r.id, g: rtGroup(r, k) }; if (v.rday === 'dia' || p.kind === 'd') o.day = k; } }
  else if (sc === 'aqui') o.home = v.homeRef || v._home || HOME(p, t);
  else { const [a, b] = spanOf(p); o.home = HOME(p, t); o.day = sc === 'dia' ? (a <= today() && today() <= b ? today() : a) : ''; if (p.kind === 'd') o.day = p.key; }
  if (!o.home && !isT(p)) o.home = HOME(p, t);
  const it = newTask(o);
  inheritFilter(it, v.rday && v.rday !== 'todas' && !v.flt?.due ? { ...(v.flt || {}), due: '' } : v.flt);
  saveTasks(); sendTask(it);
  return it;
}
function addItem(p, t, text, cat, flt) {
  const it = { id: uid(), text, cat, done: false, created: today(), props: {} };
  inheritFilter(it, flt);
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
/** Tarefas não feitas dos últimos 30 dias (sem recorrentes, que se renovam, e sem compromissos, que não se marcam). */
/** Tarefas não feitas dos últimos 30 dias (sem rotinas e recorrentes, que se renovam, e sem compromissos, que não se marcam). */
function pendingPast() {
  const td = today(), a = ymd(addDays(parse(td), -30));
  return S.tasks.filter((it) => it.day && it.day < td && it.day >= a && !it.done && !it.arq && !it.rec && !it.rot && !catOf(it.cat).fix)
    .map((it) => ({ p: TP, t: TT, it, k: it.day })).sort((x, y) => y.k.localeCompare(x.k));
}
function bringToToday(list) {
  for (const { it } of list) { setDay(it, today()); sendTask(it); }
  saveTasks();
}
function pendSheet() {
  const all = pendingPast(), sel = new Set(all.map((x) => x.it.id));
  const draw = () => {
    const byDay = new Map(); for (const x of all) (byDay.get(x.k) || byDay.set(x.k, []).get(x.k)).push(x);
    return `<div class="shh"><h3>Não feitas de dias anteriores</h3><button class="lk" data-close>fechar</button></div>
      ${[...byDay].map(([k, xs]) => { const d = parse(k); return `<p class="lab">${cap(DIAS[d.getDay()])}, ${fmtShort(k)}</p>${xs.map(({ it }) => { const c = catOf(it.cat); return `<button class="pendrow" data-pendt="${it.id}" aria-pressed="${sel.has(it.id)}"><span class="ck2">${sel.has(it.id) ? '✓' : ''}</span><span class="sym">${svg(c.shape, c.color, false, 16)}</span><span class="grow">${esc(it.text)}</span></button>`; }).join('')}`; }).join('')}
      <button class="btn prim wide" data-pendgo${sel.size ? '' : ' disabled'}>Trazer ${sel.size} para hoje</button>
      <p class="muted">As que você não trouxer continuam no dia delas.</p>`;
  };
  openSheet(draw, { click(e, redraw) {
    const d = e.target.closest('button')?.dataset; if (!d) return;
    if (d.pendt) { sel.has(d.pendt) ? sel.delete(d.pendt) : sel.add(d.pendt); redraw(); }
    else if ('pendgo' in d) { bringToToday(all.filter((x) => sel.has(x.it.id))); closeSheet(); toast(`${sel.size} ${sel.size === 1 ? 'trazida' : 'trazidas'} para hoje`); render(); }
  } });
}
function pendBanner(p) {
  if (p.kind !== 'd' || p.key !== today() || editing) return '';
  try { if (localStorage.getItem('ponto:pendok') === today()) return ''; } catch (e) {}
  const n = pendingPast().length;
  if (!n) return '';
  return `<div class="pend"><span class="grow">${n} ${n === 1 ? 'tarefa não feita' : 'tarefas não feitas'} de dias anteriores</span><button class="lk" data-pendpick>escolher</button><button class="chipb" data-pendall>Trazer para hoje</button><button class="ib sm" data-pendno aria-label="Deixar onde estão">×</button></div>`;
}
function migrate(p, t, it) {
  const next = ymd(addDays(parse(it.day && it.day >= today() ? it.day : today()), 1));
  setDay(it, next); it.done = false; it.doneAt = '';
  commit(p); NT.queueItem(p.id, t.id, it.id);
  toast('Levada para ' + fmtShort(next));
}

// ---------------- render ----------------
// ---------------- barra de baixo ----------------
const BAR_ICONS = {
  casa: '<path d="M4.5 10.5 12 4.5l7.5 6V19a.5.5 0 0 1-.5.5h-4.5v-5h-5v5H5a.5.5 0 0 1-.5-.5Z"/>',
  ajustes: '<path d="M4 7h10M18 7h2M4 17h4M12 17h8"/><circle cx="16" cy="7" r="2"/><circle cx="10" cy="17" r="2"/>',
  busca: '<circle cx="10.5" cy="10.5" r="5.5"/><path d="m15 15 4.5 4.5"/>',
  tarefas: '<path d="M10 7h9M10 12h9M10 17h9"/><path d="m4.5 7 1.2 1.2L7.8 6M4.5 12l1.2 1.2L7.8 11"/><circle cx="6" cy="17" r="1.3"/>',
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
  if (k.startsWith('r:')) { const L = plist(k.slice(2)); return L ? { href: '#periodo/' + L.id, label: L.name || 'Período', icon: 'ano' } : null; }
  if (k.startsWith('c:')) { const b = S.cfg.books.find((x) => x.id === k.slice(2)); return b ? { href: '#c/' + b.id, label: b.name, icon: 'caderno' } : null; }
  return { casa: { href: '#casa', label: 'Casa', icon: 'casa' }, dia: { href: '#dia', label: 'Dia', icon: 'dia' }, semana: { href: '#semana', label: 'Semana', icon: 'semana' }, mes: { href: '#mes', label: 'Mês', icon: 'mes' }, ano: { href: '#ano', label: 'Ano', icon: 'ano' }, ajustes: { href: '#ajustes', label: 'Ajustes', icon: 'ajustes' }, busca: { href: '#busca', label: 'Buscar', icon: 'busca' }, tarefas: { href: '#tarefas', label: 'Tarefas', icon: 'tarefas' } }[k] || null;
}
const barIcon = (e, info) => { const ic = e.icon || info.icon; return BAR_ICONS[ic] ? biSvg(ic) : `<span class="barsym">${svg(ic, '#1d1c1a', false, 22)}</span>`; };
function barKey() {
  if (R.view === 'casa') return ['casa'];
  if (R.view === 'ajustes') return ['ajustes'];
  if (R.view === 'busca') return ['busca'];
  if (R.view === 'tarefas') return ['tarefas'];
  if (R.view === 'caderno') return ['c:' + R.key, 'casa'];
  if (R.view === 'page') {
    if (R.kind === 'p') { const b = S.cfg.books.find((x) => x.sheets.includes(R.key)); return ['f:' + R.key, b ? 'c:' + b.id : '', 'casa']; }
    if (R.kind === 'r') return ['r:' + R.key.split(':')[0]];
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
    return `<div class="barrow" data-bar="${i}"><div class="er"><span class="barprev">${e.v === 'icone' ? barIcon(e, info) : `<b>${esc((e.label || '').trim() || info.label)}</b>`}</span>
      <input data-barlabel value="${esc(e.label || '')}" placeholder="${esc(info.label)}" aria-label="Nome na barra">
      <span class="mv">${i ? '<button class="ib sm" data-barmv="-1" aria-label="Para a esquerda">←</button>' : ''}${i < list.length - 1 ? '<button class="ib sm" data-barmv="1" aria-label="Para a direita">→</button>' : ''}<button class="ib sm" data-bardel aria-label="Tirar da barra">×</button></span></div>
      <div class="row barv">${seg('barv', e.v || 'texto', [['texto', 'Texto'], ['icone', 'Ícone']])}${e.v === 'icone' ? `<button class="chipb" data-baricon>${barIcon(e, info)} trocar ícone</button>` : ''}</div></div>`;
  }).join('');
  const used = new Set(list.map((e) => e.k));
  const opt = (k, l) => (used.has(k) ? '' : `<option value="${esc(k)}">${esc(l)}</option>`);
  const sheets = S.cfg.books.flatMap((b) => b.sheets.map((id) => S.pages[id]).filter((p) => p && !p.del).map((p) => opt('f:' + p.id, b.name + ' › ' + (p.title || 'Sem título')))).join('');
  return `<section class="set"><h2>Barra de baixo</h2><p class="muted">Até 7 atalhos, na ordem da barra.</p>${rows}
    ${list.length < 7 ? `<select data-baradd aria-label="Adicionar à barra"><option value="">+ adicionar à barra…</option>
      <optgroup label="Páginas">${opt('casa', 'Casa')}${opt('dia', 'Dia (hoje)')}${opt('semana', 'Semana')}${opt('mes', 'Mês')}${opt('ano', 'Ano')}${opt('tarefas', 'Tarefas (masterlist)')}${opt('busca', 'Buscar')}${opt('ajustes', 'Ajustes')}</optgroup>
      ${PLISTS().length ? `<optgroup label="Períodos">${PLISTS().map((L) => opt('r:' + L.id, L.name || 'Períodos')).join('')}</optgroup>` : ''}
      <optgroup label="Cadernos">${S.cfg.books.map((b) => opt('c:' + b.id, b.name)).join('')}</optgroup>
      <optgroup label="Folhas">${sheets}</optgroup></select>` : '<p class="muted">A barra cabe até 7 itens.</p>'}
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
  else if (R.view === 'casa') { document.body.classList.remove('fitpage'); view.innerHTML = casaHTML(); }
  else if (R.view === 'caderno') document.body.classList.remove('fitpage'), view.innerHTML = bookHTML(S.cfg.books.find((x) => x.id === R.key));
  else if (R.view === 'ajustes') { document.body.classList.remove('fitpage'); view.innerHTML = settingsView(); }
  else if (R.view === 'tarefas') { document.body.classList.remove('fitpage'); view.innerHTML = masterHTML(); }
  else if (R.view === 'busca') { document.body.classList.remove('fitpage'); view.innerHTML = searchView(); setTimeout(() => { const i = view.querySelector('[data-sq2]'); if (i && !SQ) i.focus(); }, 50); }
  snapSoon();
}
// ---------------- abrir instantâneo ----------------
// Guarda uma "foto" da tela inicial; o index.html pinta essa foto antes de qualquer script carregar.
let snapT = null;
function snapSoon() {
  clearTimeout(snapT);
  snapT = setTimeout(() => {
    if (editing || SHEET || document.hidden || LETTER_OPEN.size) return;
    const H = route('');
    if (R.view !== H.view || R.kind !== H.kind || R.key !== H.key) return;
    const n = new Date(), y = n.getFullYear(), m = n.getMonth();
    let until = Date.now() + 864e5 * 365;
    if (R.kind === 'd') until = new Date(y, m, n.getDate() + 1).getTime();
    else if (R.kind === 'w') until = addDays(parse(R.key), 7).getTime();
    else if (R.kind === 'm') until = new Date(y, m + 1, 1).getTime();
    else if (R.kind === 'y') until = new Date(y + 1, 0, 1).getTime();
    const v = view.innerHTML;
    if (v.length > 600000) return;
    try { localStorage.setItem('ponto:snap', JSON.stringify({ v, b: $('#bar').innerHTML, dv: document.body.dataset.view, fit: document.body.classList.contains('fitpage'), h: location.hash.replace(/^#/, ''), until })); } catch (e) {}
  }, 700);
}
let rS = null;
const renderSoon = () => { clearTimeout(rS); rS = setTimeout(render, 120); };
function refreshTile(id) {
  const el = view.querySelector(`[data-tile="${id}"]`), t = cur && findTile(cur, id);
  if (!el || !t) return render();
  // na paisagem e na página que encolhe inteira, a arrumação depende das outras grades: redesenha tudo
  const grid = el.closest('.grid');
  if (t.isInner || grid?.classList.contains('land') || grid?.classList.contains('fit')) return render();
  el.outerHTML = tileHTML(eff(t, cur), cur); // com a arrumação própria do modo (tamanho, altura, encaixe)
  sizeAreas(); tickClocks();
}
/** "Conteúdo encolhe para caber": diminui o conteúdo (em largura e/ou altura) até caber na grade. */
function scaleFit() {
  // "Versão reduzida quando faltar espaço": se o conteúdo não cabe, usa a versão reduzida.
  view.querySelectorAll('.tile.cp-auto').forEach((el) => {
    el.classList.remove('cp-on');
    const tb = el.querySelector('.tb'); if (!tb) return;
    const over = tb.scrollWidth > tb.clientWidth + 2 || (el.classList.contains('fixh') && !el.classList.contains('ov-cresce') && tb.scrollHeight > tb.clientHeight + 2);
    if (over) el.classList.add('cp-on');
  });
  view.querySelectorAll('.tile.scalefit').forEach((el) => {
    const tb = el.querySelector('.tb'), inner = el.querySelector('.tbi');
    if (!tb || !inner) return;
    const wfit = el.classList.contains('wfit'), hfit = el.classList.contains('ov-encolhe') && el.classList.contains('fixh');
    fitContent(tb, inner, { w: wfit, h: hfit, cx: el.classList.contains('hcenter'), cy: el.classList.contains('fcenter') });
  });
}
const ZOOM_OK = typeof CSS !== 'undefined' && CSS.supports?.('zoom', '0.5');
/**
 * Diminui o conteúdo até caber, sem perder qualidade: usa zoom (o texto é redesenhado no tamanho
 * menor, nítido, e se reorganiza na largura que sobra) e procura o maior tamanho que cabe.
 * Abaixo de um mínimo legível, para de diminuir e deixa rolar, para nada ficar escondido.
 */
function fitContent(tb, inner, { w = false, h = true, cx = false, cy = false, min = 0.35 } = {}) {
  inner.style.zoom = ''; inner.style.transform = ''; inner.style.width = ''; inner.style.margin = '';
  tb.style.overflow = '';
  const cw = tb.clientWidth, ch = tb.clientHeight;
  const fits = () => (!h || inner.getBoundingClientRect().height <= ch - 2) && (!w || inner.getBoundingClientRect().width <= cw + 1 && inner.scrollWidth * (+inner.style.zoom || 1) <= cw + 1);
  let z = 1;
  if (!fits()) {
    if (ZOOM_OK) {
      let lo = min, hi = 1;
      for (let i = 0; i < 8; i++) { const mid = (lo + hi) / 2; inner.style.zoom = mid; if (fits()) lo = mid; else hi = mid; }
      z = lo; inner.style.zoom = z;
    } else { // navegadores sem zoom: escala (menos nítido)
      const r = inner.getBoundingClientRect();
      z = Math.max(min, Math.min(1, h ? ch / r.height : 1, w ? cw / r.width : 1));
      inner.style.width = (w ? 'max-content' : cw / z + 'px'); inner.style.transform = `scale(${z})`; inner.style.transformOrigin = 'top left';
    }
    tb.style.overflow = fits() ? 'hidden' : 'auto';
  }
  const r = inner.getBoundingClientRect();
  const offY = cy ? Math.max(0, (ch - r.height) / 2) : 0, offX = cx && w ? Math.max(0, (cw - r.width) / 2) : 0;
  if (offX || offY) {
    if (ZOOM_OK) inner.style.margin = `${offY / z}px 0 0 ${offX / z}px`;
    else inner.style.transform = `translate(${offX}px, ${offY}px) scale(${z})`;
  }
  return z;
}
new ResizeObserver(() => { clearTimeout(window.__sf); window.__sf = setTimeout(scaleFit, 80); }).observe(view);
// ---------------- telas largas: computador e celular deitado ----------------
// O layout é o mesmo do celular em pé; só a arrumação das grades muda:
// - computador: mais colunas (as grades ficam lado a lado e a página fica mais curta);
// - celular deitado: as grades são distribuídas em colunas para caber tudo na tela (a ordem pode mudar).
const LAND = matchMedia('(orientation: landscape) and (max-height: 540px)');
// ---------------- arrumação própria por modo (retrato, paisagem, computador) ----------------
// Retrato é a arrumação principal (t.w em sextos, t.h, a ordem de p.tiles).
// Paisagem e computador são automáticas, a não ser que a página tenha uma arrumação própria:
// p.lay[modo] = {order: [ids]} e t.lay[modo] = {w (em doze avos), h, fitAlign, fitAlignH, ov}.
const MODE = () => (LAND.matches ? 'land' : innerWidth >= 1100 ? 'desk' : 'port');
const MODE_PT = { port: 'celular em pé', land: 'celular deitado', desk: 'computador' };
const LAY_KEYS = ['w', 'h', 'ov', 'fitAlign', 'fitAlignH'];
const customLay = (p) => { const m = MODE(); return m !== 'port' && p?.lay?.[m] ? m : null; };
const eff = (t, p) => { const m = customLay(p); return m ? { ...t, ...(t.lay?.[m] || {}), _cols: 12 } : t; };
/** Muda tamanho/alinhamento: na arrumação própria do modo, se houver; senão, na principal. */
function setLay(p, t, k, v) {
  const m = customLay(p);
  if (m) ((t.lay ||= {})[m] ||= {})[k] = v; else t[k] = v;
}
/** Cria a arrumação própria do modo a partir do que está na tela (a automática). */
function makeCustom(p) {
  const m = MODE(), grid = view.querySelector('.grid');
  if (m === 'port' || !grid) return;
  const row = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--row')) || 44, gap = parseFloat(getComputedStyle(grid).rowGap) || 10;
  const gw = grid.getBoundingClientRect().width;
  const els = [...grid.querySelectorAll('.tile')].map((el) => ({ el, r: el.getBoundingClientRect() }));
  els.sort((a, b) => Math.round(a.r.top / 20) - Math.round(b.r.top / 20) || a.r.left - b.r.left);
  for (const { el, r } of els) {
    const t = findTile(p, el.dataset.tile); if (!t) continue;
    const w = Math.max(1, Math.min(12, Math.round((r.width + gap) / ((gw + gap) / 12))));
    const lay = { w };
    if (m === 'land') lay.h = Math.max(1, Math.round((r.height + gap) / (row + gap)));
    else if (t.h) lay.h = t.h;
    ((t.lay ||= {})[m] = lay);
  }
  (p.lay ||= {})[m] = { order: els.map((x) => x.el.dataset.tile) };
}
function layoutWide() {
  const grid = view.querySelector('.grid');
  document.body.classList.toggle('land', LAND.matches);
  if (!grid || grid.classList.contains('fit') || R.view !== 'page') return;
  const tiles = [...grid.children].filter((x) => x.classList.contains('tile'));
  if (grid.classList.contains('custom')) return;
  if (LAND.matches && tiles.length > 1) packLand(grid, tiles);
  else if (!LAND.matches && innerWidth >= 1100 && tiles.length > 2) packDesk(grid, tiles);
}
/** Computador: a página vira 2 (ou 3) colunas lado a lado, cada uma com a arrumação do celular.
 *  A ordem de leitura se mantém: a primeira coluna, de cima para baixo, depois a segunda. */
function packDesk(grid, tiles) {
  const n = innerWidth >= 1800 ? 3 : 2, gap = parseFloat(getComputedStyle(grid).columnGap) || 14;
  const cw = (grid.clientWidth - gap * (n - 1)) / n;
  grid.style.width = cw + 'px';
  // grades que ficam na mesma linha no celular andam juntas
  const groups = []; let g = null, sum = 0;
  for (const t of tiles) {
    const w = +t.style.getPropertyValue('--w') || 6;
    if (!g || sum + w > 6) { g = { tiles: [], h: 0 }; groups.push(g); sum = 0; }
    g.tiles.push(t); sum += w;
  }
  for (const x of groups) { const r = x.tiles.map((t) => t.getBoundingClientRect()); x.h = Math.max(...r.map((b) => b.bottom)) - Math.min(...r.map((b) => b.top)) + gap; }
  grid.style.width = '';
  if (groups.length < 2) return;
  // divide em n partes seguidas, deixando as colunas o mais parecidas possível
  const H = groups.map((x) => x.h), pre = [0]; H.forEach((h, i) => pre.push(pre[i] + h));
  const tot = (a, b) => pre[b] - pre[a];
  let best = null;
  const cuts = (k, from, acc) => {
    if (k === 1) { const parts = [...acc, [from, H.length]]; const m = Math.max(...parts.map(([a, b]) => tot(a, b))); if (!best || m < best.m) best = { m, parts }; return; }
    for (let i = from + 1; i <= H.length - k + 1; i++) cuts(k - 1, i, [...acc, [from, i]]);
  };
  cuts(Math.min(n, groups.length), 0, []);
  grid.classList.add('cols');
  for (const [a, b] of best.parts) {
    const col = document.createElement('div');
    col.className = 'dcol';
    groups.slice(a, b).forEach((x) => col.append(...x.tiles));
    grid.append(col);
  }
}
const LAND_H = new Map();
/**
 * Página que cabe na tela ("Caber na tela"): a grade recolhida fica no mesmo lugar e a grade logo
 * abaixo dela nas mesmas colunas (ou, se não houver, a de cima) cresce para ocupar o espaço livre.
 */
function fitCollapse(grid) {
  const colls = [...grid.children].filter((x) => x.classList.contains('coll'));
  if (!colls.length) return;
  const tiles = [...grid.children].filter((x) => x.classList.contains('tile'));
  const g = grid.getBoundingClientRect(), cs = getComputedStyle(grid);
  const lines = (list, gp) => { const L = [0]; list.forEach((v, i) => L.push(L[i] + v + gp)); return L; };
  const rows = cs.gridTemplateRows.split(' ').map(parseFloat), cols = cs.gridTemplateColumns.split(' ').map(parseFloat);
  const rg = parseFloat(cs.rowGap) || 0, cg = parseFloat(cs.columnGap) || 0, RL = lines(rows, rg), CL = lines(cols, cg);
  const near = (L, v, off) => { let bi = 0; L.forEach((x, i) => { if (Math.abs(x - off - v) < Math.abs(L[bi] - off - v)) bi = i; }); return bi; };
  const pos = new Map(tiles.map((t) => { const r = t.getBoundingClientRect(); return [t, { c0: near(CL, r.left - g.left, 0), c1: near(CL, r.right - g.left, cg), r0: near(RL, r.top - g.top, 0), r1: near(RL, r.bottom - g.top, rg) }]; }));
  for (const [t, q] of pos) { t.style.gridColumn = `${q.c0 + 1} / ${q.c1 + 1}`; t.style.gridRow = `${q.r0 + 1} / ${q.r1 + 1}`; }
  for (const c of colls) {
    const q = pos.get(c);
    c.style.alignSelf = 'start'; c.style.zIndex = 1;
    const th = c.getBoundingClientRect().height + rg;
    const same = (t) => t !== c && !t.classList.contains('coll') && pos.get(t).c0 === q.c0 && pos.get(t).c1 === q.c1;
    const below = tiles.find((t) => same(t) && pos.get(t).r0 === q.r1);
    const above = !below && tiles.find((t) => same(t) && pos.get(t).r1 === q.r0);
    if (below) { below.style.gridRow = `${q.r0 + 1} / ${pos.get(below).r1 + 1}`; below.style.marginTop = th + 'px'; pos.get(below).r0 = q.r0; }
    else if (above) { above.style.gridRow = `${pos.get(above).r0 + 1} / ${q.r1 + 1}`; above.style.marginBottom = th + 'px'; c.style.alignSelf = 'end'; pos.get(above).r1 = q.r1; }
  }
}
function packLand(grid, tiles) {
  if (scrollY && !editing) scrollTo(0, 0);
  const barTop = $('#bar')?.getBoundingClientRect().top || innerHeight;
  const H = Math.max(140, barTop - grid.getBoundingClientRect().top - 8);
  const measure = (n) => { grid.style.setProperty('--lc', n); grid.classList.add('landm'); const hs = tiles.map((t) => t.getBoundingClientRect().height); grid.classList.remove('landm'); return hs; };
  // grades recolhidas contam com a altura de abertas: assim nenhuma muda de coluna ao recolher
  const isC = (t) => t.classList.contains('coll');
  const real = measure(innerWidth >= 1000 ? 3 : 2);
  const dist = (hs) => hs.map((h, i) => { const t = tiles[i], k = (cur?.id || '') + '|' + t.dataset.tile; if (!isC(t)) { LAND_H.set(k, h); return h; } return LAND_H.get(k) || (+t.dataset.xh ? +t.dataset.xh * 48 : 160); });
  let n = innerWidth >= 1000 ? 3 : 2, hs = dist(real);
  const gap = parseFloat(getComputedStyle(grid).columnGap) || 10;
  while (n < 4 && innerWidth / (n + 1) >= 240 && hs.reduce((a, b) => a + b + gap, 0) / n > H * 1.1) hs = dist(measure(++n));
  const hsReal = measure(n);
  // distribui: a maior grade vai para a coluna mais vazia
  const cols = [...Array(n)].map(() => ({ h: 0, ix: [] }));
  tiles.map((t, i) => i).sort((a, b) => hs[b] - hs[a]).forEach((i) => { const c = cols.reduce((m, x) => (x.h < m.h ? x : m)); c.ix.push(i); c.h += hs[i] + gap; });
  grid.classList.add('land');
  grid.style.setProperty('--lh', H + 'px');
  for (const c of cols) {
    if (!c.ix.length) continue;
    const col = document.createElement('div');
    col.className = 'lcol';
    c.ix.sort((a, b) => a - b).forEach((i) => { tiles[i].style.setProperty('--nh', Math.ceil(hsReal[i]) + 'px'); col.append(tiles[i]); });
    // recolhida: a grade de baixo (ou a de cima) na mesma coluna cresce para ocupar o espaço
    const ts = c.ix.map((i) => tiles[i]);
    ts.forEach((t, j) => { if (!isC(t)) return; const f = ts.slice(j + 1).find((x) => !isC(x)) || ts.slice(0, j).reverse().find((x) => !isC(x)); if (f) { f.style.flexGrow = '1'; col.style.height = 'var(--lh)'; } });
    grid.append(col);
  }
  // o que ainda não couber na sua grade diminui junto até caber (sem rolar)
  requestAnimationFrame(() => tiles.forEach((t) => {
    const tb = t.querySelector(':scope > .tb');
    if (!tb || tb.scrollHeight <= tb.clientHeight + 2 || t.classList.contains('scalefit') || t.classList.contains('ty-texto') || t.classList.contains('ty-nota')) return; // texto que você escreve não encolhe: rola
    const inner = document.createElement('div');
    inner.className = 'lfit';
    inner.append(...tb.childNodes);
    tb.append(inner);
    fitContent(tb, inner, { h: true, min: 0.35 });
  }));
}
let wideW = innerWidth;
LAND.addEventListener('change', () => render());
addEventListener('resize', () => {
  clearTimeout(window.__lw);
  window.__lw = setTimeout(() => {
    const typing = /INPUT|TEXTAREA/.test(document.activeElement?.tagName || '');
    if (typing || SHEET || Math.abs(innerWidth - wideW) < 40) return; // teclado abrindo não conta
    wideW = innerWidth; render();
  }, 200);
});
/**
 * Linhas da grade com altura fixa: cada grade de altura automática ocupa um número inteiro de linhas.
 * Sem isso, uma grade de altura fixa ao lado de uma automática deixava linhas vazias embaixo.
 */
function snapRows() {
  const grids = [...view.querySelectorAll('.grid:not(.fit):not(.land):not(.cols), .grid.cols > .dcol')];
  if (!grids.length) return;
  const gap = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--gap')) || 10, U = 2;
  for (const g of grids) {
    g.classList.add('snap');
    const ts = [...g.children].filter((t) => t.classList.contains('tile') && !t.classList.contains('zoomed'));
    ts.forEach((t) => t.classList.add('measure'));
    const hs = ts.map((t) => t.getBoundingClientRect().height);
    ts.forEach((t, i) => { t.classList.remove('measure'); t.style.gridRow = 'span ' + Math.max(1, Math.ceil((hs[i] + gap) / U)); });
  }
}
let rowSnapT = 0;
const rowSnapSoon = () => { cancelAnimationFrame(rowSnapT); rowSnapT = requestAnimationFrame(snapRows); };
function sizeAreas() {
  view.querySelectorAll('textarea.ta').forEach(autosize);
  layoutWide();
  snapRows();
  const fg = view.querySelector('.grid.fit'); if (fg && !editing) fitCollapse(fg);
  requestAnimationFrame(scaleFit);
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
    sub = `<button class="lk" data-go="semana/${p.key}">semana</button> · <button class="lk" data-go="mes/${p.key.slice(0, 7)}">mês</button> · <button class="lk" data-go="ano/${d.getFullYear()}">ano</button>${periodLinks(p.key)}` + (p.key === today() ? '' : ' · <button class="lk" data-go="dia">ir para hoje</button>');
  } else if (p.kind === 'w') {
    const a = parse(p.key), b = addDays(a, 6);
    title = a.getMonth() === b.getMonth() ? `${a.getDate()} – ${b.getDate()} de ${MESES[a.getMonth()]}` : `${a.getDate()} ${MESES[a.getMonth()].slice(0, 3)} – ${b.getDate()} ${MESES[b.getMonth()].slice(0, 3)}`;
    const now = ymd(weekStartOf(new Date())) === p.key;
    kick = 'semana' + (now ? ' · esta' : '');
    const mid = addDays(a, 3);
    sub = `<button class="lk" data-go="mes/${ymd(mid).slice(0, 7)}">mês</button> · <button class="lk" data-go="ano/${mid.getFullYear()}">ano</button>${periodLinks(ymd(mid))}` + (now ? '' : ' · <button class="lk" data-go="semana">esta semana</button>');
  } else if (p.kind === 'm') {
    const d = parse(p.key + '-01');
    title = cap(MESES[d.getMonth()]); kick = 'mês';
    sub = `<button class="lk" data-go="ano/${d.getFullYear()}">ano</button>` + (p.key === today().slice(0, 7) ? '' : ' · <button class="lk" data-go="mes">este mês</button>');
  } else if (p.kind === 'y') {
    title = p.key; kick = 'ano';
    sub = '' + (+p.key === new Date().getFullYear() ? '' : ' · <button class="lk" data-go="ano">este ano</button>');
  } else if (p.kind === 'p') {
    title = p.title || '';
    const book = S.cfg.books.find((b) => b.sheets.includes(p.id));
    sub = book ? `<a class="lk" href="#c/${book.id}">${esc(book.name)}</a>` : '';
  } else if (p.kind === 'r') {
    const { L, P } = pOf(p);
    nav = !!P;
    kick = esc(L?.name || 'Períodos');
    if (!P) { title = L ? 'Sem períodos' : 'Períodos'; sub = '<a class="lk" href="#ajustes/periodos">criar períodos nos Ajustes</a>'; }
    else {
      const t = today(), n = daysIn(P.start, P.end), inside = t >= P.start && t <= P.end;
      title = esc(P.name || 'Período');
      sub = `${fmtR2(P.start, P.end)} · ${inside ? `dia ${daysIn(P.start, t)} de ${n}` : `${n} dias`}` + (pcurrent(L)?.id === P.id ? '' : ` · <button class="lk" data-go="periodo/${L.id}">ir para hoje</button>`);
    }
  } else if (p.kind === 'x') {
    const m = (S.cfg.modelos || []).find((x) => x.id === p.key) || {};
    kick = 'modelo · ' + (KN[m.kind] || '').toLowerCase();
    title = m.name || 'Modelo';
    sub = esc(tplSummary(m)) + ' · <a class="lk" href="#ajustes/modelos">regras nos Ajustes</a>';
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
  const cm = customLay(p);
  let list = p.tiles;
  if (cm) { const o = p.lay[cm].order || []; list = [...p.tiles].sort((a, b) => (o.indexOf(a.id) + 1 || 1e4) - (o.indexOf(b.id) + 1 || 1e4)); }
  const tiles = list.map((t) => tileHTML(eff(t, p), p)).join('');
  const empty = !p.tiles.length ? `<p class="empty">Folha em branco. Toque no lápis para colocar grades.</p>` : '';
  const fit = fitOf(p) && !editing && MODE() === 'port';
  document.body.classList.toggle('fitpage', fit);
  const autoMode = MODE() !== 'port' && !cm;
  return head + empty + pendBanner(p) + `<div class="grid${fit ? ' fit' : ''}${editing ? ' editing' : ''}${cm ? ' g12 custom' : ''}${autoMode && editing ? ' autopack' : ''}">${tiles}</div>` + (editing ? editBar(p) : '');
}
function loginHint() {
  if (!S.configured || S.user || !S.ready || sessionStorage.getItem('ponto:nohint')) return '';
  return `<p class="hint">Entre na sua conta para ver tudo em qualquer aparelho. <a href="#ajustes">Entrar</a> · <button class="lk" data-nohint>agora não</button></p>`;
}
/** Página que cabe na tela: folhas guardam em si; dia/semana/mês/ano guardam nos ajustes. */
const fitOf = (p) => (p.kind === 'p' ? !!p.fit : isT(p) ? false : !!S.cfg.fitK?.[TPLK[p.kind]]);
function editBar(p) {
  const ts = p.kind === 'p' ? p.ts || 'm' : S.cfg.ts || 'm';
  const homeKey = p.kind === 'p' ? 'f:' + p.id : TPLK[p.kind];
  const m = MODE(), cm = customLay(p);
  const modeBox = m === 'port' ? '' : `<div class="modebox"><p class="lab">Arrumação no ${MODE_PT[m]}</p>${seg('laymode', cm ? 'custom' : 'auto', [['auto', 'Automática'], ['custom', 'Personalizada']])}
    <p class="muted">${cm ? `Mover e mudar o tamanho das grades agora vale só no ${MODE_PT[m]}. O conteúdo é o mesmo em todos os modos.` : `O app arruma sozinho as grades do celular em pé ${m === 'land' ? 'para caber na tela deitada' : 'em colunas lado a lado'}. Para escolher a ordem e o tamanho só no ${MODE_PT[m]}, toque em Personalizada.`}</p></div>`;
  return `<div class="eb">${modeBox}
    <p class="lab">Adicionar grades</p>
    <div class="chips"><button data-addt="1">+ 1 grade</button><button data-addt="2x2">+ 4 (2 × 2)</button><button data-addt="2x3">+ 6 (2 × 3)</button><button data-addt="3x2">+ 6 (3 × 2)</button></div>
    ${!isT(p) ? `<p class="lab">Tamanho das grades</p>${seg('pfit', fitOf(p) ? 1 : 0, [[0, 'Rolar a página'], [1, 'Caber na tela']])}
    <p class="muted">${fitOf(p) ? 'Todas as grades dividem a tela, sem rolar. A altura de cada uma (P, M, G…) vira o peso dela. Com uma grade só, ela ocupa a página inteira.' : 'Cada grade tem o tamanho dela e a página rola.'}${p.kind !== 'p' ? ` Vale para todas as páginas de ${{ d: 'dia', w: 'semana', m: 'mês', y: 'ano' }[p.kind]}.` : ''}</p>` : ''}
    <p class="lab">Título da página</p>
    <div class="chips">${p.kind === 'p' ? `<button data-pshow aria-pressed="${p.showTitle !== false}">${p.showTitle !== false ? 'Mostrando' : 'Escondido'}</button>` : ''}
      ${['p', 'm', 'g'].map((s) => `<button data-pts="${s}" aria-pressed="${ts === s}">${{ p: 'Pequeno', m: 'Médio', g: 'Grande' }[s]}</button>`).join('')}
      ${['sans', 'serif'].map((f) => `<button data-ptf="${f}" aria-pressed="${((p.kind === 'p' ? p.tf : S.cfg.tf) || 'serif') === f}"${f === 'serif' ? ' class="serif"' : ''}>${f === 'serif' ? 'Serifada' : 'Normal'}</button>`).join('')}</div>
    ${(homeKey && !isT(p)) || (NT.ready() && !isT(p)) || p.kind === 'p' ? `<p class="lab">Esta página</p>
    <div class="chips">
      ${homeKey && !isT(p) ? (S.cfg.home === homeKey ? '<span class="tag">É a página inicial</span>' : `<button data-home="${homeKey}">Abrir o app aqui</button>`) : ''}
      ${NT.ready() && !isT(p) ? '<button data-pull>Trazer do Notion…</button>' : ''}
      ${p.kind === 'p' ? '<button data-pdel class="danger">Apagar folha</button>' : ''}
    </div>` : ''}
    <p class="lab">Modelos</p>
    <div class="chips"><button data-tplpick>Aplicar um modelo…</button><button data-tplnew>Salvar como modelo…</button></div>
    ${TPLK[p.kind] ? `<p class="muted">Modelo padrão ${{ dia: 'do dia', semana: 'da semana', mes: 'do mês', ano: 'do ano' }[TPLK[p.kind]]} (como nascem as páginas novas):</p>
    <div class="chips"><button data-tplsave>Usar esta página como padrão</button><button data-tplapply>Voltar ao padrão</button><a class="btn" href="#modelo/${TPLK[p.kind]}">Editar o padrão</a></div>` : ''}
    ${p.kind === 'r' && pOf(p).L ? `<div class="chips"><button data-pltpl>Usar como modelo de “${esc(pOf(p).L.name)}”</button></div>` : ''}
    </div></div>`;
}

// ---------------- carta: envelope que guarda outra grade ----------------
const LETTER_OPEN = new Set();
let LETTER_AT = '';
async function hashPw(salt, pw) {
  const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(salt + '|' + pw));
  return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');
}
/** Valores iniciais de cada tipo de grade. */
function initType(t) {
  if (t.type === 'lista') { t.items ||= []; t.ls ||= 'check'; }
  if (t.type === 'tarefas') { delete t.items; delete t.from; }
  if (t.type === 'texto' && t.text == null) t.text = '';
  if (t.type === 'habitos') { t.habits ||= S.cfg.habits.map((h) => h.id); t.period ||= 'dia'; }
  if (t.type === 'contador') { t.counters ||= (S.cfg.counters || []).map((c) => c.id); t.cper ||= 'sempre'; }
  if (t.type === 'nota' && t.note == null) t.note = '';
  if (t.type === 'humor') t.mper ||= 'dia';
  return t;
}
function cartaOpts(t) {
  const open = LETTER_OPEN.has(t.id);
  return `<p class="lab">Dentro da carta</p><div class="chips">${TYPES.filter(([v]) => v !== 'carta').map(([v, l]) => `<button data-envin="${v}" aria-pressed="${t.inner?.type === v}">${l}</button>`).join('')}</div>
    ${t.inner ? `<div class="chips"><button data-envinner>Ajustar o que está dentro…</button></div>` : ''}
    <p class="lab">Cor do envelope</p>${swatches('envc', t.envc)}
    <p class="lab">Selo</p>${seg('sealk', t.sealk || 'estrela', [['estrela', 'Estrela'], ['simbolo', 'Desenho'], ['letra', 'Letra'], ['nenhum', 'Sem selo']])}
    ${t.sealk === 'simbolo' ? `<div class="row"><button class="btn" data-sealpick>${t.seals ? svg(t.seals, '#ffffff', true, 18) : ''} escolher desenho…</button></div>` : ''}
    ${t.sealk === 'letra' ? `<label class="f">Letra ou inicial<input data-sealtxt maxlength="2" value="${esc(t.sealt || '')}" placeholder="V"></label>` : ''}
    ${t.sealk !== 'nenhum' ? `<p class="lab">Cor do selo</p>${swatches('sealc', t.sealc)}` : ''}
    ${t.lock ? '<p class="muted">Com senha, um cadeado pequeno aparece no selo (ou no canto, se a carta não tiver selo).</p>' : ''}
    <p class="lab">Senha</p>
    ${t.lock ? `<p class="muted">Esta carta tem senha.${open ? '' : ' Para trocar ou tirar, abra a carta primeiro.'}</p>` : '<p class="muted">Sem senha: abre com um toque.</p>'}
    ${!t.lock || open ? `<div class="row"><input class="grow" type="password" data-envpw placeholder="${t.lock ? 'Nova senha' : 'Senha'}" autocomplete="new-password" aria-label="Senha"><button class="btn" data-envlockset>${t.lock ? 'Trocar' : 'Pôr senha'}</button></div>${t.lock ? '<button class="lk danger" data-envlockrm>tirar a senha</button>' : ''}` : ''}
    <p class="muted">A senha impede que o conteúdo apareça para quem pegar o app. Ela não criptografa os dados: quem tiver acesso à sua conta ou ao arquivo de cópia ainda consegue ler.</p>`;
}
function cartaHTML(t, p) {
  if (LETTER_AT !== location.hash) { LETTER_OPEN.clear(); LETTER_AT = location.hash; } // trocou de página: as cartas se fecham
  const open = LETTER_OPEN.has(t.id);
  if (!open || !t.inner) {
    const col = t.envc || '#e9dfcf';
    return `<button class="env${t.lock ? ' locked' : ''}" data-envopen="${t.id}" style="--envc:${esc(col)}" aria-label="Abrir carta">
      <svg class="envsvg" viewBox="0 0 200 130" preserveAspectRatio="none" aria-hidden="true">
        <rect x="1" y="1" width="198" height="128" rx="8" class="envbody"/>
        <path d="M1 128 L84 64 Q100 52 116 64 L199 128" class="envline"/>
        <path d="M1 3 L88 72 Q100 82 112 72 L199 3" class="envflap"/>
      </svg>
      ${sealHTML(t)}
    </button>`;
  }
  const was = editing; editing = false;
  let inner;
  try { inner = tileHTML({ ...t.inner, w: 6, h: 0, _innert: true }, p); } finally { editing = was; }
  return `<div class="letter">${inner}<button class="lk envclose" data-envclose="${t.id}">fechar a carta</button></div>`;
}
const LOCK_SVG = (n) => `<svg viewBox="0 0 24 24" width="${n}" height="${n}" aria-hidden="true"><rect x="5" y="11" width="14" height="9" rx="2" fill="currentColor"/><path d="M8 11V8a4 4 0 0 1 8 0v3" fill="none" stroke="currentColor" stroke-width="2"/></svg>`;
function sealHTML(t) {
  const k = t.sealk || 'estrela';
  if (k === 'nenhum') return t.lock ? `<span class="envlock">${LOCK_SVG(14)}</span>` : '';
  const col = t.sealc || '#b43a2e';
  let mark = '✦';
  if (k === 'simbolo' && t.seals) mark = svg(t.seals, '#ffffff', true, 18);
  else if (k === 'letra') mark = `<b class="sealtx">${esc((t.sealt || '').slice(0, 2)) || '✦'}</b>`;
  return `<span class="envseal" style="background:${esc(col)}">${mark}${t.lock ? `<i class="seallock">${LOCK_SVG(10)}</i>` : ''}</span>`;
}
function openLetter(t) {
  if (!t.lock) { LETTER_OPEN.add(t.id); render(); return; }
  let msg = '';
  const draw = () => `<div class="shh"><h3>Carta com senha</h3><button class="lk" data-close>cancelar</button></div>
    <form data-envform><input type="password" data-envtry placeholder="Senha" autocomplete="current-password" aria-label="Senha" style="width:100%"><button class="btn prim wide" type="submit">Abrir</button></form>
    <p class="msg danger">${esc(msg)}</p>`;
  const tryOpen = async (redraw) => {
    const v = SHEET?.bg.querySelector('[data-envtry]')?.value || '';
    if (await hashPw(t.lock.salt, v) === t.lock.h) { LETTER_OPEN.add(t.id); closeSheet(); render(); }
    else { msg = 'Senha errada.'; redraw(); setTimeout(() => SHEET?.bg.querySelector('[data-envtry]')?.focus(), 30); }
  };
  openSheet(draw, { click() {} });
  const form = SHEET.bg.querySelector('[data-envform]');
  SHEET.bg.addEventListener('submit', (e) => { e.preventDefault(); tryOpen(() => { SHEET.bg.querySelector('.sheet').innerHTML = draw(); }); });
  setTimeout(() => form?.querySelector('input')?.focus(), 60);
}
function tileHTML(lt, lp) {
  if (lt.type === 'mes' && lt.cview === 'dia') { lt.type = 'agenda'; delete lt.cview; } // a agenda do dia virou um tipo próprio
  const S2 = src(lt), t0 = S2 ? S2.t : lt, p = S2 ? S2.p : lp;
  // a grade ligada usa o conteúdo da original, mas tamanho e título próprios
  let t = S2 ? { ...t0, id: lt.id, w: lt.w, h: lt.h, ov: lt.ov, title: lt.title || t0.title, showTitle: lt.showTitle, tsz: lt.tsz, tf: lt.tf, tb: lt.tb, ti: lt.ti, tc: lt.tc, items: t0.items, link: lt.link, flt: lt.flt, crules: lt.crules, rday: lt.rday, rtid: lt.rtid, sort: lt.sort, showProps: lt.showProps ?? t0.showProps, doneLast: lt.doneLast, cper: lt.cper || t0.cper, cavg: lt.cavg, chist: lt.chist } : lt;
  if (t.type === 'tarefas' && t.rtid && !t.title) t = { ...t, title: rotOf(t.rtid)?.name || 'Rotina' }; // a grade de rotina leva o nome da rotina
  const w = Math.min(lt._cols || 6, Math.max(1, Math.round(+t.w || lt._cols || 6))), h = +t.h || 0;
  const tog = !!lt.tog && !lt._innert && !lt.isInner, coll = tog && !!lt.coll && !editing;
  const tname = t.title || cap(TYPE_NAME[t.type] || 'grade');
  const title = tog ? `<h2 class="tt tglt ts-${t.tsz || 'm'}${t.tf === 'serif' ? ' serif' : ''}" style="${styleOf(t.tb, t.ti, t.tc)}"><button class="tgl" data-tgl aria-expanded="${!lt.coll}" aria-label="${lt.coll ? 'Abrir' : 'Recolher'}: ${esc(tname)}"><span>${esc(tname)}</span><i class="chev" aria-hidden="true">${ICON.r}</i></button></h2>`
    : t.showTitle && t.title ? `<h2 class="tt ts-${t.tsz || 'm'}${t.tf === 'serif' ? ' serif' : ''}" style="${styleOf(t.tb, t.ti, t.tc)}">${esc(t.title)}</h2>` : '';
  let body = '';
  if (t.type === 'lista') { body = listHTML(t, p, lp); if (lt.ndb && !S2) listAutoPull(lp, lt); }
  else if (lt.type === 'tarefas') body = listHTML(lt, lp, lp);
  else if (t.type === 'texto') body = `<textarea class="ta${textCls(t)}" data-ta rows="2" style="${styleOf(t.xb, t.xi, t.xc)}" placeholder="${esc(!title && t.title ? t.title : 'Escreva…')}" aria-label="${esc(t.title || 'Texto')}">${esc(t.text)}</textarea>`;
  else if (t.type === 'mes') body = monthHTML(t, p);
  else if (t.type === 'agenda') body = dayCalHTML(t, p);
  else if (t.type === 'semana') body = weekHTML(t, p);
  else if (t.type === 'habitos') body = habitsHTML(t, lp);
  else if (t.type === 'relogio') body = clockHTML(t);
  else if (t.type === 'contagem') body = countHTML(t);
  else if (t.type === 'contador') body = counterHTML(t, lp);
  else if (t.type === 'nota') body = noteHTML(t);
  else if (t.type === 'imagem') body = imageHTML(t);
  else if (t.type === 'humor') body = moodHTML(t, lp);
  else if (t.type === 'timer') body = timerHTML(t);
  else if (t.type === 'resumo') body = resumoHTML(t, lp);
  else if (t.type === 'carta') body = cartaHTML(t, lp);
  if (lt.link && !S2) body = `<p class="muted">A grade ligada foi apagada. ${editing ? 'Toque em ⋯ para desligar.' : ''}</p>`;
  if (coll) return `<section class="tile coll ty-${t.type}${lt.coll ? ' isc' : ''}" data-tile="${t.id}" data-xh="${h || 0}" style="--w:${w};--fw:${h || 2};">${title}</section>`;
  if (lt.type === 'tarefas' && editing) body = `<p class="linkb muted">${esc(scopeLine(lt, lp))}</p>` + body;
  else if (S2 && editing && !lt.rtid) body = `<button class="lk linkb" data-golink>ligada a: ${esc(linkLabel(S2.p, S2.t))} ›</button>` + body;
  else if (S2 && editing && lt.rtid) body = `<p class="linkb muted">rotina · ${esc({ dia: 'lista só deste dia', semana: 'mesma lista na semana', mes: 'mesma lista no mês' }[rotOf(lt.rtid)?.group || 'dia'] || 'mesma lista no período')}</p>` + body;
  const ov = h ? (t.ov || 'rola') : 'cresce';
  const zoomed = ZOOM === t.id;
  const fitW = lt.fitW || 'quebra', scale = fitW === 'encolhe' || (h && ov === 'encolhe');
  return `<section class="tile${lt._innert || lt.isInner ? ' innert' : ''}${tog ? ' cantgl' + (lt.coll ? ' isc' : '') : ''} ty-${t.type}${(t.type === 'lista' || t.type === 'tarefas') && ADDING === lt.id ? ' adding' : ''}${h ? ' fixh ov-' + ov : ''}${editing ? ' ed' : ''}${zoomed ? ' zoomed' : ''}${scale ? ' scalefit' : ''}${fitW === 'rola' ? ' xscroll' : ''}${fitW === 'encolhe' ? ' wfit' : ''}${hasCompact(t) ? ' cp-' + (lt.compact || 'auto') : ''}${lt.fitAlign === 'centro' ? ' fcenter' : ''}${lt.fitAlignH === 'centro' ? ' hcenter' : ''}${fitW === 'quebra' ? ' wfill' : ''}" data-tile="${t.id}" style="--w:${w};${h ? `--h:${h};` : ''}--fw:${h || 2};">
    ${editing ? `<button class="tmenu" data-tmenu aria-label="Ajustar grade">${ICON.dots}</button><button class="tgrip" data-tgrip aria-label="Arrastar para mover">${ICON.grip}</button><span class="rz rz-r" data-rz="r" aria-hidden="true"></span><span class="rz rz-b" data-rz="b" aria-hidden="true"></span><span class="rz rz-c" data-rz="c" aria-hidden="true"></span>` : ''}${zoomed ? `<button class="tmenu" data-unzoom aria-label="Fechar">${ICON.ok}</button>` : ''}${!editing && lt.sendBtn && t.type === 'lista' && NT.ready() ? `<button class="tsendb" data-tsendb aria-label="Enviar ao Notion o que esta grade mostra" title="Enviar ao Notion">${ICON.send || '↗'}</button>` : ''}${title}<div class="tb">${scale ? `<div class="tbi">${body}</div>` : body}</div>${h && ov === 'ampliar' && !zoomed ? `<button class="zoomb" data-zoom aria-label="Ampliar grade">${ICON.zoom}</button>` : ''}</section>`;
}

const CHECK = (on) => `<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><rect x="4.5" y="4.5" width="15" height="15" rx="3.5" fill="${on ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="1.5"/>${on ? '<path d="M8.2 12.3l2.6 2.6 5-5.4" fill="none" style="stroke:var(--paper)" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>' : ''}</svg>`;
const BULLET = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><circle cx="12" cy="12" r="2.6" fill="currentColor"/></svg>';
/** Símbolo como aparece: fixos ficam sempre vazados ou sempre preenchidos. */
const filledOf = (it) => { const f = catOf(it.cat).fix; return f ? f === 'cheio' : !!it.done; };
function marker(t, it, i, col) {
  const ls = t.ls || 'simbolos', k = catOf(it?.cat ?? t.addCat), kc = col || k.color;
  if (ls === 'simbolos' && it && k.fix) return svg(k.shape, kc, k.fix === 'cheio', 18);
  if (ls === 'check') return CHECK(!!it?.done);
  if (ls === 'bullets') return BULLET;
  if (ls === 'numeros') return `<span class="num">${i + 1}.</span>`;
  return svg(k.shape, kc, !!it?.done, 18);
}
/** O que a grade mostra: filtro e ordem configurados no lápis. */
/** Dia de referência da página (para filtros "dia da página" e "segunda desta semana"). */
/** Escolha, por calendário, dos tipos de tarefa (símbolos) e das agendas do Google que aparecem nele. */
function calPick(t) {
  const own = !!t.calCats, def = t.type === 'semana' ? 'todos os tipos' : 'os marcados em Ajustes › Símbolos';
  const cats = S.cfg.cats.map((c) => `<button data-ccat="${c.id}" aria-pressed="${inCalT(t, { cat: c.id })}">${svg(c.shape, c.color, inCalT(t, { cat: c.id }), 14)} ${esc(c.name)}</button>`).join('');
  const g = S.cfg.gcal || {};
  const gc = GC.linked() && g.list?.length ? `<p class="lab">Agendas do Google neste calendário</p><div class="chips">${g.list.map((c) => `<button data-cgcal="${esc(c.id)}" aria-pressed="${gcalsOf(t).includes(c.id)}"><i class="gdot" style="background:${esc(c.color || '#888')}"></i>${esc(c.name)}</button>`).join('')}${t.gcals ? '<button class="lk" data-cgcal="*">usar as dos Ajustes</button>' : ''}</div>` : '';
  return `<p class="lab">Tipos de tarefa neste calendário</p><div class="chips">${cats}${own ? '<button class="lk" data-ccat="*">voltar ao padrão</button>' : ''}</div>
    <p class="muted">${own ? 'Escolha própria deste calendário.' : `Sem escolha própria: mostra ${def}.`}</p>${gc}`;
}
/** Só os símbolos marcados com "aparecer nos calendários" entram nos calendários (o padrão é não entrar). */
const inCal = (it) => catOf(it.cat).cal === true;
/** Cada calendário pode escolher os próprios tipos de tarefa (t.calCats); sem escolha, segue o padrão. */
const inCalT = (t, it, p = cur, rot = false) => (t?.calCats ? t.calCats.includes(it.cat) : t?.type === 'semana' || rot ? true : inCal(it)) && (!it.id || condsMatch(t?.flt?.more, it, p));
/** Agendas do Google de um calendário (t.gcals); sem escolha, as dos Ajustes. */
const gcalsOf = (t) => (t?.gcals?.length ? t.gcals : S.cfg.gcal?.cals || []);
/** Atalhos no topo para o período de cada lista que contém o dia (ex.: "Q4"). */
const periodLinks = (k) => PLISTS().map((L) => { const P = pitems(L).find((x) => x.start <= k && k <= x.end); return P ? ` · <button class="lk" data-go="periodo/${L.id}/${P.id}">${esc(P.name || L.name)}</button>` : ''; }).join('');
/** Período de uma lista de períodos que contém o dia da página (ou o próprio período, numa página de período). */
function periodFor(listId, p) {
  const L = plist(listId); if (!L) return null;
  if (p?.kind === 'r') { const { L: L2, P } = pOf(p); if (L2?.id === listId && P) return [P.start, P.end]; }
  const k = ctxDay(p), P = pitems(L).find((x) => x.start <= k && k <= x.end);
  return P ? [P.start, P.end, P] : null;
}
function ctxDay(p) {
  if (!p) return today();
  if (p.kind === 'r') return ymd(ctxDate(p));
  if (p.kind === 'd') return p.key;
  if (p.kind === 'w') return p.key;
  if (p.kind === 'm') return p.key === today().slice(0, 7) ? today() : p.key + '-01';
  if (p.kind === 'y') return p.key === today().slice(0, 4) ? today() : p.key + '-01-01';
  return today();
}
/** Data do dia da semana wd (0 = domingo) na semana da página. */
function wdDate(p, wd) {
  const a = weekStartOf(parse(ctxDay(p)));
  for (let i = 0; i < 7; i++) { const d = addDays(a, i); if (d.getDay() === +wd) return ymd(d); }
  return ctxDay(p);
}
function dueMatch(f, it, p) {
  const td = today();
  if (!f.due) return true;
  if (f.due === 'com') return !!it.due;
  if (f.due === 'sem') return !it.due;
  if (f.due === 'hoje') return it.due === td;
  if (f.due === 'semana') { const wk = pullBounds().map(ymd); return !!(it.due && it.due >= wk[0] && it.due <= wk[1]); }
  if (f.due === 'atrasadas') return !!(it.due && it.due < td && !it.done);
  if (f.due === 'pagina') return it.due === ctxDay(p);
  if (f.due === 'pmes') return !!it.due && it.due.slice(0, 7) === ctxDay(p).slice(0, 7);
  if (f.due === 'pano') return !!it.due && it.due.slice(0, 4) === ctxDay(p).slice(0, 4);
  if (f.due.startsWith('pper:')) { const r = periodFor(f.due.slice(5), p); return !!(r && it.due && it.due >= r[0] && it.due <= r[1]); }
  if (f.due === 'data') return !!f.d1 && it.due === f.d1;
  if (f.due === 'entre') { const [a, b] = [f.d1 || '0000', f.d2 || '9999'].sort(); return !!(it.due && it.due >= a && it.due <= b); }
  if (f.due === 'psemana') { const a = ymd(weekStartOf(parse(ctxDay(p)))), b = ymd(addDays(parse(a), 6)); return !!(it.due && it.due >= a && it.due <= b); }
  if (f.due.startsWith('wd')) return it.due === wdDate(p, f.due.slice(2));
  if (f.due === 'antes') return !!it.due && it.due < ctxDay(p);
  if (f.due === 'depois') return !!it.due && it.due > ctxDay(p);
  return true;
}
/** Condições combináveis: cada uma pode ser invertida (não); "e" junta, "ou" começa outra alternativa. */
const DATE_K = { data: 'due', dia: 'day', concl: 'doneAt', criada: 'created' };
function condTest(c, it, p) {
  let x = true;
  if (DATE_K[c.k]) { const v = String(it[DATE_K[c.k]] || '').slice(0, 10); x = dueMatch({ due: c.v || 'com', d1: c.d1, d2: c.d2 }, { ...it, due: v }, p); }
  else if (c.k === 'estado') x = c.v === 'feitas' ? !!it.done : !it.done;
  else if (c.k === 'arq') x = c.v === '0' ? !it.arq : !!it.arq;
  else if (c.k === 'simbolo') x = !c.v || it.cat === c.v;
  else if (c.k === 'texto') x = String(it.text || '').toLowerCase().includes(String(c.v || '').toLowerCase());
  else if (c.k?.startsWith('p:')) {
    const pid = c.k.slice(2), pr = S.cfg.props.find((y) => y.id === pid), v = it.props?.[pid], empty = v === '' || v == null || v === false;
    if (!pr) x = true;
    else if (pr.type === 'check') x = c.v === '0' ? !v : !!v;
    else if (c.op === 'vazia') x = empty;
    else if (c.op === 'tem' || !c.op) x = !empty;
    else x = c.v === '' || c.v == null ? true : propMatch(it, pid, c.v);
  }
  return c.not ? !x : x;
}
function condsMatch(cs, it, p) {
  if (!cs?.length) return true;
  let any = false, grp = true;
  cs.forEach((c, i) => { if (i && c.join === 'ou') { any ||= grp; grp = true; } grp = grp && condTest(c, it, p); });
  return any || grp;
}
/** Regra de cor que vale para o item (a primeira que bate). */
const crOf = (t, it, p) => (t?.crules || []).find((r) => r.conds?.length && condsMatch(r.conds, it, p)) || null;
const crText = (r) => (r ? `color:${r.color || CR_GRAY}` : '');
const crSym = (r, c) => (r && r.sym ? r.color || CR_GRAY : c);
const CR_GRAY = '#a09b91';
function visibleItems(t, p = cur) {
  const f = t.flt || {}, td = today(), wk = pullBounds().map(ymd);
  let list = t.items.filter((it) => {
    if (t.type === 'tarefas' && (f.arq === 'so' ? !it.arq : f.arq !== 'mostrar' && it.arq)) return false; // arquivadas
    if (f.due && dueMatch(f, it, p) === !!f.dnot) return false;
    if (!condsMatch(f.more, it, p)) return false;
    if (t.rday === 'dia' && (it.day || it.due) !== ctxDay(p)) return false;
    if (t.rday === 'diasem' && (it.day || it.due) && (it.day || it.due) !== ctxDay(p)) return false;
    if (f.st === 'afazer' && it.done) return false;
    if (f.st === 'feitas' && !it.done) return false;
    if (f.cats?.length && !f.cats.includes(it.cat)) return false;
    if (f.q && !String(it.text).toLowerCase().includes(f.q.toLowerCase())) return false;
    for (const [pid, val] of Object.entries(f.pf || {})) if (val !== '' && val != null && !propMatch(it, pid, val)) return false;
    return true;
  });
  const so = t.sort || 'manual', ci = new Map(S.cfg.cats.map((c, i) => [c.id, i]));
  const cmp = {
    prazo: (a, b) => (a.due || a.day || '9999') < (b.due || b.day || '9999') ? -1 : (a.due || a.day || '9999') > (b.due || b.day || '9999') ? 1 : 0,
    simbolo: (a, b) => (ci.get(a.cat) ?? 99) - (ci.get(b.cat) ?? 99),
    alfa: (a, b) => String(a.text).localeCompare(String(b.text), 'pt-BR', { sensitivity: 'base' }),
    recentes: (a, b) => (b.created || '').localeCompare(a.created || ''),
  }[so];
  if (cmp) list = list.map((it, i) => [it, i]).sort((x, y) => cmp(x[0], y[0]) || x[1] - y[1]).map((x) => x[0]);
  if (t.doneLast) list = [...list.filter((it) => !it.done), ...list.filter((it) => it.done)];
  return list;
}
const filtered = (t) => { const f = t.flt || {}; return !!(f.arq || f.st && f.st !== 'todas' || f.cats?.length || f.due || f.more?.length || f.q || Object.values(f.pf || {}).some((v) => v !== '' && v != null)); };
const isRelProp = (pr) => !!(pr && relOf(pr));
function propMatch(it, pid, val) {
  const pr = S.cfg.props.find((x) => x.id === pid); if (!pr) return true;
  const v = it.props?.[pid];
  if (pr.type === 'check') return val === '1' ? !!v : !v;
  if (isRelProp(pr) && /^[0-9a-f-]{32,36}$/i.test(val)) return (it.relIds?.[pid] || []).includes(val);
  if (pr.type === 'texto') return String(v ?? '').toLowerCase().includes(String(val).toLowerCase());
  return String(v ?? '').trim().toLowerCase() === String(val).trim().toLowerCase();
}
/** Item novo numa grade filtrada já nasce com o que o filtro pede. */
function inheritFilter(it, f) {
  if (!f) return;
  if (f.more?.length && !f.more.some((c, i) => i && c.join === 'ou')) {
    // uma alternativa só: o item novo já nasce cumprindo as condições que dá para cumprir
    for (const c of f.more) {
      if (c.not) continue;
      if (c.k === 'simbolo' && c.v) it.cat = c.v;
      else if (c.k === 'estado' && c.v === 'feitas') { it.done = true; it.doneAt = today(); }
      else if (c.k === 'arq') it.arq = c.v !== '0';
      else if (c.k === 'data' && c.v) { const t0 = it.due; inheritFilter(it, { due: c.v, d1: c.d1, d2: c.d2 }); if (t0) it.due = t0; }
      else if (c.k?.startsWith('p:') && c.op === 'igual' && c.v) { const pid = c.k.slice(2); if (it.props[pid] == null || it.props[pid] === '') inheritFilter(it, { pf: { [pid]: c.v } }); }
      else if (c.k?.startsWith('p:')) { const pr = S.cfg.props.find((y) => y.id === c.k.slice(2)); if (pr?.type === 'check') it.props[pr.id] = c.v !== '0'; }
    }
  }
  if (f.dnot) f = { ...f, due: '' };
  if (f.cats?.length && !f.cats.includes(it.cat)) it.cat = f.cats[0];
  if (f.st === 'feitas') { it.done = true; it.doneAt = today(); }
  if (f.arq === 'so') it.arq = true;
  if ((f.due === 'hoje' || f.due === 'semana' || f.due === 'com') && !it.due) it.due = today();
  if ((f.due === 'pagina' || f.due === 'psemana') && !it.due) it.due = ctxDay(cur);
  if (f.due?.startsWith('wd') && !it.due) it.due = wdDate(cur, f.due.slice(2));
  if (['pmes', 'pano'].includes(f.due) && !it.due) it.due = ctxDay(cur);
  if (f.due?.startsWith('pper:') && !it.due) { const r = periodFor(f.due.slice(5), cur); const k = ctxDay(cur); it.due = r ? (k >= r[0] && k <= r[1] ? k : r[0]) : k; }
  if (f.due === 'data' && !it.due && f.d1) it.due = f.d1;
  if (f.due === 'entre' && !it.due) { const k = ctxDay(cur); it.due = f.d1 && k < f.d1 ? f.d1 : f.d2 && k > f.d2 ? f.d2 : k; }
  for (const [pid, val] of Object.entries(f.pf || {})) {
    if (val === '' || val == null) continue;
    const pr = S.cfg.props.find((x) => x.id === pid); if (!pr) continue;
    if (pr.type === 'check') it.props[pid] = val === '1';
    else if (isRelProp(pr) && /^[0-9a-f-]{32,36}$/i.test(val)) { (it.relIds ||= {})[pid] = [val]; it.props[pid] = NT.relTitle(val); }
    else it.props[pid] = val;
  }
}
function propText(it, pr) {
  const v = it.props?.[pr.id];
  if (pr.type === 'check') return v ? pr.name : '';
  if (v === '' || v == null) return '';
  return pr.type === 'data' ? fmtShort(v) : String(v);
}
/** Uma linha que diz o que a grade de Tarefas mostra (aparece no lápis). */
function scopeLine(t, p) {
  const v = viewOf(t), sc = scopeOf(v, p);
  if (sc === 'rot') { const r = rotOf(v.rtid); return 'rotina ' + (r?.name || '') + ' · ' + ({ dia: 'deste dia', semana: 'mesma lista na semana', mes: 'mesma lista no mês' }[r?.group || 'dia'] || 'mesma lista no período'); }
  const base = sc === 'aqui' ? (v.homeRef || v._home ? 'tarefas criadas na grade de origem' : 'tarefas criadas nesta grade') : sc === 'todas' ? 'todas as tarefas' : ({ d: 'tarefas deste dia', w: 'tarefas dos dias da semana', m: 'tarefas dos dias do mês', y: 'tarefas dos dias do ano', r: 'tarefas dos dias do período' }[p.kind] || 'tarefas da semana de hoje');
  return (t.link ? 'mesma visualização de outra grade · ' : '') + base + (filtered(v) ? ' · com filtro' : '');
}
function listHTML(t, p, shown = p) {
  const tk = t.type === 'tarefas';
  if (tk) { // grade de Tarefas: um recorte da masterlist
    if (isT(shown)) return `<p class="muted">Num modelo, as tarefas não aparecem: cada página mostra as dela.</p>`;
    const v = viewOf(t), r = v.rtid && rotOf(v.rtid);
    t = { ...v, id: t.id, items: tasksFor(t, shown), ...(r ? { ls: r.ls || 'check', ...rtShow(r) } : {}) };
  }
  const c = catOf(t.addCat), ls = t.ls || (tk ? 'simbolos' : 'check');
  const vis = visibleItems(t, shown); // filtros como "dia da página" valem para a página que está MOSTRANDO a lista
  const items = vis.map((it, i) => {
    const k = catOf(it.cat);
    const strike = ls === 'simbolos' ? k.strike : t.lstrike !== false;
    const cr = crOf(t, it, shown);
    const st = (ls === 'simbolos' ? styleOf(k.b, k.i, k.tcol && !cr ? k.color : '') : '') + (cr ? ';' + crText(cr) : '');
    return `<li${cr ? ` style="--cr:${cr.color || CR_GRAY}"` : ''} class="it${cr ? ' crul' + (cr.sym ? ' crs' : '') : ''}${it.done ? ' done' : ''}${it.done && strike ? ' strike' : ''}${ls !== 'simbolos' && it.done && !strike ? ' dim' : ''}"${tk ? ' data-src="tarefas|all"' : ''} data-item="${it.id}">
      ${ls === 'simbolos' && k.fix ? `<button class="sym ls-${ls} fixed" data-open aria-label="${esc(k.name)}: ${esc(it.text)}">${marker(t, it, i, crSym(cr))}</button>` : `<button class="sym ls-${ls}" data-toggle aria-label="${it.done ? 'Desmarcar' : 'Concluir'}: ${esc(it.text)}">${marker(t, it, i, crSym(cr))}</button>`}
      <button class="tx" data-open style="${st}">${esc(it.text)}${tk && !it.due && it.day && !(shown?.kind === 'd' && it.day === shown.key && t.dueFmt !== 'wd') && t.showDue !== false ? `<span class="due">${t.dueFmt === 'wd' ? DIAS3[parse(it.day).getDay()] : fmtShort(it.day)}</span>` : ''}${it.due && t.showDue !== false && !(shown?.kind === 'd' && it.due === shown.key && t.dueFmt !== 'wd') ? `<span class="due${!it.done && it.due < today() ? ' late' : ''}">${t.dueFmt === 'wd' ? DIAS3[parse(it.due).getDay()] : fmtShort(it.due)}</span>` : ''}${(t.showProps || []).map((pid) => { const pr = S.cfg.props.find((x) => x.id === pid), tx = pr && propText(it, pr); return tx ? `<span class="pv">${esc(tx)}</span>` : ''; }).join('')}</button></li>`;
  }).join('');
  const ph = !t.showTitle && t.title && !t.items.length ? t.title : 'Nova linha';
  const badge = editing && (filtered(t) || (t.sort && t.sort !== 'manual')) ? `<p class="fbadge">${filtered(t) ? `filtro: mostrando ${vis.length} de ${t.items.length}` : ''}${t.sort && t.sort !== 'manual' ? `${filtered(t) ? ' · ' : ''}ordem: ${{ prazo: 'prazo', simbolo: 'símbolo', alfa: 'A–Z', recentes: 'mais novas' }[t.sort]}` : ''}</p>` : '';
  return `${badge}<ul class="items" style="${styleOf(t.xb, t.xi, t.xc)}">${items}</ul>
    <div class="add">${ls === 'simbolos' ? `<button class="sym" data-addcat aria-label="Símbolo: ${esc(c.name)}">${svg(c.shape, c.color, false, 18)}</button>` : `<span class="sym ls-${ls}" aria-hidden="true">${ls === 'numeros' ? `<span class="num">${vis.length + 1}.</span>` : marker(t, null, 0)}</span>`}<input class="addin" data-addin placeholder="${esc(ph)}" enterkeyhint="enter" autocomplete="off" autocapitalize="sentences" aria-label="Nova linha"></div><div class="slash" hidden></div><button class="plus" data-plus aria-label="Adicionar">+</button>`;
}

/** Cor do número do dia: fim de semana e dias de outro mês podem ter cor própria. */
function dayNumStyle(t, k, adj) {
  if (adj) return t.adjc ? `color:${t.adjc}` : '';
  const wd = parse(k).getDay();
  return wd === 6 && t.satc ? `color:${t.satc}` : wd === 0 && t.sunc ? `color:${t.sunc}` : '';
}
const dowsHTML = (t) => { const ws = S.cfg.weekStart || 0; return `<div class="dows">${[0, 1, 2, 3, 4, 5, 6].map((i) => { const d = (i + ws) % 7, c = d === 6 ? t.satc : d === 0 ? t.sunc : ''; return `<span${c ? ` style="color:${c}"` : ''}>${DL[d]}</span>`; }).join('')}</div>`; };
/** Calendário numa página de período: só os dias do período (mês a mês ou todos de uma vez). */
function periodCalHTML(t, p, range) {
  const [A, B] = range || pageRange(p), td = today(), ws = S.cfg.weekStart || 0, show = t.calShow || 'simbolos';
  const cell = (k, label, extra = '') => {
    const its = dayItems(k, t).filter(({ it, rot }) => inCalT(t, it, p, rot));
    const dots = show === 'simbolos' ? its.slice(0, 4).map(({ it }) => { const c = catOf(it.cat); return svg(c.shape, crSym(crOf(t, it, p), c.color), filledOf(it), 8); }).join('') + (its.length > 4 ? '<i>+</i>' : '') : '';
    const txt = show === 'texto' ? its.slice(0, 3).map(({ it }) => `<span class="${filledOf(it) && !catOf(it.cat).fix ? 'dn' : ''}" style="${crText(crOf(t, it, p))}">${esc(it.text)}</span>`).join('') : '';
    return `<button class="cd${extra}${its.length ? ' has' : ''}${k === td ? ' now' : ''}${show === 'texto' ? ' wt' : ''}" ${t.calClick !== 'dia' ? `data-calday="${k}"` : `data-go="dia/${k}"`}><b style="${dayNumStyle(t, k, !!extra)}">${label}</b>${show === 'simbolos' ? `<span class="dots">${dots}</span>` : show === 'texto' ? `<span class="ctx">${txt}</span>` : ''}</button>`;
  };
  const dows = dowsHTML(t);
  if (t.pcal === 'todos') {
    let cells = '';
    const a = parse(A), start = addDays(a, -((a.getDay() - ws + 7) % 7));
    for (let d = start; ymd(d) <= B; d = addDays(d, 1)) {
      const k = ymd(d);
      if (k < A) { cells += '<span></span>'; continue; }
      cells += cell(k, d.getDate() === 1 || k === A ? `${d.getDate()}<small class="mon">${MESES[d.getMonth()].slice(0, 3)}</small>` : d.getDate());
    }
    return `<div class="ch"><span class="chl">${fmtR2(A, B)}</span></div>${dows}<div class="days">${cells}</div>`;
  }
  const a = parse(A), b = parse(B), months = (b.getFullYear() - a.getFullYear()) * 12 + b.getMonth() - a.getMonth();
  const base0 = ctxDate(p), base = ymd(base0) < A || ymd(base0) > B ? parse(A) : base0, i0 = (base.getFullYear() - a.getFullYear()) * 12 + base.getMonth() - a.getMonth();
  const mi = Math.max(0, Math.min(months, i0 + (OFF[t.id] || 0)));
  const first = new Date(a.getFullYear(), a.getMonth() + mi, 1, 12), n = lastOf(first), blanks = (first.getDay() - ws + 7) % 7;
  let cells = '';
  // dias do mês vizinho que completam as semanas aparecem (mais claros) se estiverem no período
  const adj = (dt) => { const k = ymd(dt); return t.adj === false || k < A || k > B ? '<span></span>' : cell(k, dt.getDate(), ' adj'); };
  for (let i = blanks; i > 0; i--) cells += adj(addDays(first, -i));
  for (let d = 1; d <= n; d++) { const k = ymd(new Date(first.getFullYear(), first.getMonth(), d, 12)); cells += k < A || k > B ? '<span class="cd out"></span>' : cell(k, d); }
  const tail = (7 - ((blanks + n) % 7)) % 7, last = new Date(first.getFullYear(), first.getMonth(), n, 12);
  for (let i = 1; i <= tail; i++) cells += adj(addDays(last, i));
  return `<div class="ch"><button class="ib sm" data-off="-1" aria-label="Mês anterior"${mi <= 0 ? ' disabled' : ''}>${ICON.l}</button><span class="chl">${cap(MESES[first.getMonth()])}${first.getFullYear() !== new Date().getFullYear() ? ' ' + first.getFullYear() : ''}</span><button class="ib sm" data-off="1" aria-label="Próximo mês"${mi >= months ? ' disabled' : ''}>${ICON.r}</button></div>${dows}<div class="days">${cells}</div>`;
}
/** Calendário "só o dia", como na agenda: eventos em ordem e as tarefas marcadas para o calendário. */
const GC_FETCHED = new Map();
function dayCalHTML(t, p) {
  const k = ymd(addDays(parse(ctxDay(p)), OFF[t.id] || 0)), d = parse(k), td = today();
  const cals = gcalsOf(t), fk = k + '|' + cals.join(',');
  let evs = GC.linked() ? (GC.cached(k) || []).filter((e) => cals.includes(e.cal)) : [];
  if (GC.linked() && navigator.onLine && (!GC_FETCHED.has(fk) || Date.now() - GC_FETCHED.get(fk) > 10 * 60000)) {
    GC_FETCHED.set(fk, Date.now());
    GC.eventsOf(k, cals).then(() => renderSoon()).catch(() => {});
  }
  const tm = (x) => (x.allDay ? 'dia todo' : x.start.slice(11, 16));
  const end = (x) => (x.allDay || !x.end ? '' : x.end.slice(11, 16));
  const its = dayTasks(k, t).filter(({ it, rot }) => inCalT(t, it, p, rot));
  const now = k === td ? new Date().toTimeString().slice(0, 5) : '';
  let nowShown = !now;
  const evRows = evs.map((x, i) => {
    let line = '';
    if (!nowShown && !x.allDay && x.start.slice(11, 16) > now) { nowShown = true; line = `<div class="nowline"><span>${now}</span></div>`; }
    return line + `<button class="agev" data-calev="${k}|${i}"><span class="agt">${esc(tm(x))}${end(x) ? `<small>${esc(end(x))}</small>` : ''}</span><i class="agbar" style="background:${esc(x.colorId ? GC.COLORS[x.colorId] : GC.calOf(x.cal)?.color || '#888')}"></i><span class="agn">${esc(x.title)}${x.location ? `<small>${esc(x.location)}</small>` : ''}</span></button>`;
  }).join('') + (!nowShown && evs.length ? `<div class="nowline"><span>${now}</span></div>` : '');
  const tasks = its.map(({ t: lt, it, p: pg }) => { const c = catOf(it.cat); return `<li class="${it.done ? 'done' : ''}${it.done && c.strike ? ' strike' : ''}"><button class="sym" data-dstog2="${pg.id}|${lt.id}|${it.id}" aria-label="Concluir ${esc(it.text)}">${svg(c.shape, crSym(crOf(t, it, p), c.color), filledOf(it), 16)}</button><span class="tx" style="${crText(crOf(t, it, p))}">${esc(it.text)}</span></li>`; }).join('');
  return `<div class="ch"><button class="ib sm" data-off="-1" aria-label="Dia anterior">${ICON.l}</button><button class="chl" data-calday="${k}">${cap(DIAS3[d.getDay()])}, ${d.getDate()} ${MESES[d.getMonth()].slice(0, 3)}${k === td ? ' · hoje' : ''}</button><button class="ib sm" data-off="1" aria-label="Próximo dia">${ICON.r}</button></div>
    <div class="agenda">${GC.linked() ? evRows || '<p class="muted">Nenhum evento.</p>' : '<p class="muted">Conecte o Google Agenda em Ajustes para ver os eventos.</p>'}
    ${tasks ? `<ul class="items agtasks">${tasks}</ul>` : ''}
    ${GC.linked() ? `<button class="lk" data-calnew="${k}">+ evento</button>` : ''}</div>`;
}
function monthHTML(t, p) {
  if (t.plist) { const r = periodFor(t.plist, p); if (r) return periodCalHTML(t, p, r.slice(0, 2)) + (r[2] ? `<p class="pcalname">${esc(r[2].name || '')}</p>` : ''); return `<p class="muted">Nenhum período de “${esc(plist(t.plist)?.name || '')}” inclui este dia. Crie em Ajustes › Períodos.</p>`; }
  if (p.kind === 'r' && pOf(p).P) return periodCalHTML(t, p);
  const base = ctxDate(p), off = OFF[t.id] || 0;
  const first = new Date(base.getFullYear(), base.getMonth() + off, 1, 12);
  const n = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
  const ws = S.cfg.weekStart || 0, blanks = (first.getDay() - ws + 7) % 7, td = today();
  let cells = '';
  const adjOn = t.adj !== false;
  const mcell = (k, d, adj) => {
    const its = dayItems(k, t).filter(({ it, rot }) => inCalT(t, it, p, rot));
    const show = t.calShow || 'simbolos';
    const dots = show === 'simbolos' ? its.slice(0, 4).map(({ it }) => { const c = catOf(it.cat); return svg(c.shape, crSym(crOf(t, it, p), c.color), filledOf(it), 8); }).join('') + (its.length > 4 ? '<i>+</i>' : '') : '';
    const txt = show === 'texto' ? its.slice(0, 3).map(({ it }) => `<span class="${filledOf(it) && !catOf(it.cat).fix ? 'dn' : ''}" style="${crText(crOf(t, it, p))}">${esc(it.text)}</span>`).join('') : '';
    let heat = '';
    if (t.calHeat === 'humor') { const v = S.marks.mood?.[k]; if (v) heat = moodsOf()[v - 1] ? `background:${moodsOf()[v - 1][1]}55` : ''; }
    else if (t.calHeat) { const h = habOf(t.calHeat); if (h && S.marks.m[h.id]?.[k]) heat = `background:${h.color}40`; }
    return `<button class="cd${its.length ? ' has' : ''}${k === td ? ' now' : ''}${p.kind === 'd' && k === p.key ? ' sel' : ''}${show === 'texto' ? ' wt' : ''}${adj ? ' adj' : ''}" style="${heat}" ${t.calClick !== 'dia' ? `data-calday="${k}"` : `data-go="dia/${k}"`} aria-label="${parse(k).getDate()} de ${MESES[parse(k).getMonth()]}"><b style="${dayNumStyle(t, k, adj)}">${d}</b>${show === 'simbolos' ? `<span class="dots">${dots}</span>` : ''}${txt ? `<span class="ctx">${txt}</span>` : ''}</button>`;
  };
  for (let i = blanks; i > 0; i--) { const dd = addDays(first, -i); cells += adjOn ? mcell(ymd(dd), dd.getDate(), true) : '<span></span>'; }
  for (let d = 1; d <= n; d++) cells += mcell(ymd(new Date(first.getFullYear(), first.getMonth(), d, 12)), d);
  const tail = (7 - ((blanks + n) % 7)) % 7, nx = new Date(first.getFullYear(), first.getMonth() + 1, 1, 12);
  for (let i = 0; i < tail; i++) { const dd = addDays(nx, i); cells += adjOn ? mcell(ymd(dd), dd.getDate(), true) : '<span></span>'; }
  const yr = first.getFullYear() !== new Date().getFullYear() ? ' ' + first.getFullYear() : '';
  return `<div class="ch"><button class="ib sm" data-off="-1" aria-label="Mês anterior">${ICON.l}</button><button class="chl" data-go="mes/${ymd(first).slice(0, 7)}">${cap(MESES[first.getMonth()])}${yr}</button><button class="ib sm" data-off="1" aria-label="Próximo mês">${ICON.r}</button></div>
    ${dowsHTML(t)}<div class="days">${cells}</div>`;
}

function weekHTML(t, p) {
  const a = addDays(weekStartOf(ctxDate(p)), 7 * (OFF[t.id] || 0)), td = today();
  let rows = '';
  for (let i = 0; i < 7; i++) {
    const d = addDays(a, i), k = ymd(d);
    const its = dayItems(k, t).filter(({ it, rot }) => inCalT(t, it, p, rot)).map(({ p: sp, t: lt, it }) => { const c = catOf(it.cat), cr = crOf(t, it, p); return `<li class="${it.done ? 'done' : ''}${it.done && c.strike ? ' strike' : ''}"><button class="sym xs" data-wtog="${k}|${lt.id}|${it.id}|${sp?.id || ''}" aria-label="Concluir ${esc(it.text)}">${svg(c.shape, crSym(cr, c.color), filledOf(it), 14)}</button><span style="${crText(cr)}">${esc(it.text)}</span></li>`; }).join('');
    rows += `<div class="wd${k === td ? ' now' : ''}" ${t.calClick !== 'dia' ? `data-calday="${k}"` : `data-go="dia/${k}"`}><button class="wl" style="${dayNumStyle(t, k)}" ${t.calClick !== 'dia' ? `data-calday="${k}"` : `data-go="dia/${k}"`}><span>${DIAS3[d.getDay()]}</span><b>${d.getDate()}</b></button>
      <div class="wc"><ul>${its}</ul>${WADD === k ? `<input class="addin" data-waddin="${k}" placeholder="Adicionar em ${DIAS[d.getDay()]}…" enterkeyhint="enter" autocomplete="off">` : ''}</div>
      <button class="ib sm wadd" data-wadd="${k}" aria-label="Adicionar em ${DIAS[d.getDay()]}">+</button></div>`;
  }
  const b = addDays(a, 6);
  return `<div class="ch"><button class="ib sm" data-off="-1" aria-label="Semana anterior">${ICON.l}</button><button class="chl" data-go="semana/${ymd(a)}">${a.getDate()} ${MESES[a.getMonth()].slice(0, 3)} – ${b.getDate()} ${MESES[b.getMonth()].slice(0, 3)}</button><button class="ib sm" data-off="1" aria-label="Próxima semana">${ICON.r}</button></div><div class="wk">${rows}</div>`;
}

function habitsHTML(t, p) {
  const base = ctxDate(p), off = OFF[t.id] || 0, td = today();
  if (t.period === 'dia') {
    const k = incDay(p), hs = (t.habits || []).map(habOf).filter(Boolean);
    if (!hs.length) return `<p class="muted">Nenhum hábito nesta grade. ${editing ? 'Toque em ⋯ para escolher.' : 'Toque no lápis para escolher.'}</p>`;
    return `<div class="hday" style="--n:${hs.length}">${hs.map((h) => { const on = !!S.marks.m[h.id]?.[k]; return `<button class="hd${on ? ' on' : ''}" data-hab="${h.id}|${k}" aria-pressed="${on}" aria-label="${esc(h.name)}">${svg(h.shape, h.color, on, 26)}<span>${esc(h.name)}</span></button>`; }).join('')}</div>`;
  }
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
  const byWeek = t.period !== 'semana' && t.hweeks;
  const ws = S.cfg.weekStart || 0, lead = byWeek ? (days[0].getDay() - ws + 7) % 7 : 0;
  const head = byWeek ? `<div class="hcs wk7 hdow">${[0, 1, 2, 3, 4, 5, 6].map((i) => `<span>${DL[(i + ws) % 7]}</span>`).join('')}</div>` : '';
  const rows = hs.map((h) => {
    const m = S.marks.m[h.id] || {};
    let count = 0;
    const cells = '<span class="hblank"></span>'.repeat(lead) + days.map((d) => {
      const k = ymd(d), on = !!m[k]; if (on) count++;
      return `<button class="hc${on ? ' on' : ''}${k === td ? ' now' : ''}" data-hab="${h.id}|${k}" aria-label="${esc(h.name)}, ${d.getDate()}/${pad(d.getMonth() + 1)}" aria-pressed="${on}">${svg(h.shape, h.color, on, 26)}<i>${t.period === 'semana' ? DL[d.getDay()] : d.getDate()}</i></button>`;
    }).join('');
    let streak = 0;
    if (t.hstreak !== false) { let x = parse(today()); if (!m[ymd(x)]) x = addDays(x, -1); while (m[ymd(x)] && streak < 999) { streak++; x = addDays(x, -1); } }
    return `<div class="hab"><div class="hn">${svg(h.shape, h.color, false, 13)}<span>${esc(h.name)}</span>${streak > 1 ? `<em class="strk" title="Dias seguidos">${streak} seguidos</em>` : ''}<small>${count}/${days.length}</small></div>${byWeek ? head : ''}<div class="hcs ${t.period === 'semana' || byWeek ? 'wk7' : 'mo'}${byWeek ? ' bywk' : ''}">${cells}</div></div>`;
  }).join('');
  return `<div class="ch"><button class="ib sm" data-off="-1" aria-label="Anterior">${ICON.l}</button><span class="chl">${label}</span><button class="ib sm" data-off="1" aria-label="Próximo">${ICON.r}</button></div>${rows}`;
}

// ---------------- widgets ----------------
const textCls = (t) => ` xs-${t.xs || 'm'} xa-${t.xa || 'esq'}${t.xf === 'serif' ? ' serif' : ''}${t.xl ? ' lines-' + t.xl : ''}`;

/** Texto fixo com marcação simples: **negrito**, *itálico*, # título, - lista, > citação. */
function md(src) {
  const inl = (x) => esc(x).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/(^|[^*])\*(?!\s)(.+?)\*/g, '$1<i>$2</i>').replace(/~~(.+?)~~/g, '<s>$1</s>');
  const out = []; let list = null;
  for (const raw of String(src || '').split('\n')) {
    const l = raw.trimEnd();
    const li = l.match(/^\s*[-•]\s+(.*)/), ol = l.match(/^\s*\d+[.)]\s+(.*)/);
    if (li || ol) { const tag = li ? 'ul' : 'ol'; if (!list || list !== tag) { if (list) out.push(`</${list}>`); out.push(`<${tag}>`); list = tag; } out.push(`<li>${inl((li || ol)[1])}</li>`); continue; }
    if (list) { out.push(`</${list}>`); list = null; }
    if (/^#\s+/.test(l)) out.push(`<h4>${inl(l.replace(/^#\s+/, ''))}</h4>`);
    else if (/^>\s?/.test(l)) out.push(`<blockquote>${inl(l.replace(/^>\s?/, ''))}</blockquote>`);
    else if (/^-{3,}$/.test(l)) out.push('<hr>');
    else if (!l) out.push('<p class="sp"></p>');
    else out.push(`<p>${inl(l)}</p>`);
  }
  if (list) out.push(`</${list}>`);
  return out.join('');
}
function noteHTML(t) {
  if (!String(t.note || '').trim()) return `<p class="muted">${editing ? 'Toque em ⋯ para escrever o texto fixo.' : 'Texto fixo vazio.'}</p>`;
  return `<div class="note${textCls(t)}${t.quote ? ' quote' : ''}" style="${styleOf(t.xb, t.xi, t.xc)}">${md(t.note)}</div>`;
}

/** Imagem: guardada à parte (img-…), reduzida para sincronizar rápido. */
function imageHTML(t) {
  const img = S.pages['img-' + t.imgId]?.img;
  if (!img || !/^data:image\/(jpeg|png|webp);base64,/.test(img)) return `<div class="imgempty">${editing ? 'Toque em ⋯ para escolher uma imagem.' : 'Sem imagem.'}</div>`;
  return `<figure class="imgt fit-${t.ifit || 'cover'}"><img src="${img}" alt="${esc(t.cap || t.title || '')}" style="object-position:${t.ipos || 'center'}">${t.cap ? `<figcaption>${esc(t.cap)}</figcaption>` : ''}</figure>`;
}
async function resizeAny(file, max = 1280) {
  const url = URL.createObjectURL(file);
  try {
    const im = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url; });
    const r = Math.min(1, max / Math.max(im.width, im.height));
    const cv = document.createElement('canvas'); cv.width = Math.round(im.width * r); cv.height = Math.round(im.height * r);
    cv.getContext('2d').drawImage(im, 0, 0, cv.width, cv.height);
    let q = 0.82, out = cv.toDataURL('image/jpeg', q);
    while (out.length > 450000 && q > 0.4) { q -= 0.1; out = cv.toDataURL('image/jpeg', q); }
    return out;
  } finally { URL.revokeObjectURL(url); }
}

/** Humor: um por dia, 5 níveis; mês como calendário de cores ou ano em pixels. */
const MOODS_DEFAULT = [['Péssimo', '#6f86a6'], ['Ruim', '#9b8bb4'], ['Ok', '#d9c7a3'], ['Bom', '#8fb08a'], ['Ótimo', '#e0b443']];
let MOODS = MOODS_DEFAULT;
const moodsOf = () => (S.cfg.moods?.length >= 2 ? S.cfg.moods : MOODS_DEFAULT);
function moodHTML(t, p) {
  MOODS = moodsOf();
  const m = S.marks.mood || {}, day = incDay(p), cur = m[day];
  const picker0 = `<div class="mpick" role="group" aria-label="Humor de ${fmtShort(day)}">${MOODS.map(([l, c], i) => `<button class="mdot${cur === i + 1 ? ' on' : ''}" style="--mc:${c}" data-mood="${day}|${i + 1}" aria-label="${l}" title="${l}"></button>`).join('')}<small>${cur ? MOODS[cur - 1][0] : (day === today() ? 'Como foi hoje?' : fmtShort(day))}</small></div>`;
  const per = t.mper || 'mes';
  const picker = picker0;
  if (per === 'dia') return `${t.mlab !== false ? `<p class="mday">${p.kind === 'd' || day !== today() ? cap(DIAS[parse(day).getDay()]) + ', ' + fmtShort(day) : 'Hoje'}</p>` : ''}${picker}${t.mleg ? `<div class="mleg">${MOODS.map(([l, c]) => `<span><i style="background:${c}"></i>${l}</span>`).join('')}</div>` : ''}`;
  const base = ctxDate(p), off = OFF[t.id] || 0;
  let grid = '';
  if (per === 'mes') {
    const first = new Date(base.getFullYear(), base.getMonth() + off, 1, 12), n = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
    const ws = S.cfg.weekStart || 0, blanks = (first.getDay() - ws + 7) % 7;
    let cells = '';
    for (let i = 0; i < blanks; i++) cells += '<span></span>';
    for (let d = 1; d <= n; d++) { const k = ymd(new Date(first.getFullYear(), first.getMonth(), d, 12)), v = m[k]; cells += `<button class="mpx${k === today() ? ' now' : ''}" style="${v ? `background:${MOODS[v - 1][1]}` : ''}" data-moodpick="${k}" aria-label="${d}: ${v ? MOODS[v - 1][0] : 'sem humor'}">${d}</button>`; }
    grid = `<div class="ch"><button class="ib sm" data-off="-1" aria-label="Mês anterior">${ICON.l}</button><span class="chl">${cap(MESES[first.getMonth()])}</span><button class="ib sm" data-off="1" aria-label="Próximo mês">${ICON.r}</button></div><div class="mgrid">${cells}</div>`;
  } else {
    const y = base.getFullYear() + off;
    let cols = '';
    for (let mo = 0; mo < 12; mo++) {
      const n = new Date(y, mo + 1, 0).getDate();
      let c = `<span class="ml">${MESES[mo][0].toUpperCase()}</span>`;
      for (let d = 1; d <= 31; d++) { if (d > n) { c += '<i class="x"></i>'; continue; } const k = `${y}-${pad(mo + 1)}-${pad(d)}`, v = m[k]; c += `<i data-moodpick="${k}" style="${v ? `background:${MOODS[v - 1][1]}` : ''}" class="${k === today() ? 'now' : ''}" title="${d}/${mo + 1}"></i>`; }
      cols += `<div class="ycol">${c}</div>`;
    }
    grid = `<div class="ch"><button class="ib sm" data-off="-1" aria-label="Ano anterior">${ICON.l}</button><span class="chl">${y}</span><button class="ib sm" data-off="1" aria-label="Próximo ano">${ICON.r}</button></div><div class="ypx">${cols}</div>`;
  }
  return (t.mpick === false ? '' : picker) + grid + (t.mleg === false ? '' : '') + `<div class="mleg"${t.mleg === false ? ' hidden' : ''}>${MOODS.map(([l, c]) => `<span><i style="background:${c}"></i>${l}</span>`).join('')}</div>`;
}

/** Timer / Pomodoro: um por vez; continua se você trocar de página ou fechar o app. */
let TIMER = (() => { try { return JSON.parse(localStorage.getItem('ponto:timer')) || null; } catch (e) { return null; } })();
const saveTimer = () => { try { localStorage.setItem('ponto:timer', JSON.stringify(TIMER)); } catch (e) {} };
const mmss = (ms) => { const s2 = Math.max(0, Math.round(ms / 1000)); return `${pad(Math.floor(s2 / 60))}:${pad(s2 % 60)}`; };
function timerLeft(tid) { if (!TIMER || TIMER.tid !== tid) return null; return TIMER.running ? TIMER.end - Date.now() : TIMER.left; }
function timerHTML(t) {
  const foco = +t.foco || 25, pausa = +t.pausa || 5;
  const mine = TIMER && TIMER.tid === t.id, mode = mine ? TIMER.mode : 'foco';
  const dur = (mode === 'foco' ? foco : pausa) * 60000, left = mine ? timerLeft(t.id) : dur;
  const pct = Math.min(1, Math.max(0, 1 - left / dur));
  const done = S.marks.pomo?.[today()] || 0;
  return `<div class="tmr" data-timer="${t.id}" data-dur="${dur}">
    <div class="tring"><svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="44" fill="none" stroke="var(--line)" stroke-width="3"/><circle class="tarc" cx="50" cy="50" r="44" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" pathLength="100" stroke-dasharray="100" stroke-dashoffset="${100 - pct * 100}" transform="rotate(-90 50 50)"/></svg>
      <div class="tin"><small>${mode === 'foco' ? 'Foco' : 'Pausa'}</small><b class="tleft">${mmss(left)}</b></div></div>
    <div class="tbtns">${mine && TIMER.running ? '<button class="btn" data-tm="pause">Pausar</button>' : `<button class="btn prim" data-tm="start">${mine && TIMER.left < dur ? 'Continuar' : 'Começar'}</button>`}
      <button class="lk" data-tm="reset">zerar</button><button class="lk" data-tm="swap">${mode === 'foco' ? 'pausa' : 'foco'}</button></div>
    <small class="muted">${done} ${done === 1 ? 'foco concluído' : 'focos concluídos'} hoje</small></div>`;
}
function tickTimers() {
  if (!TIMER) return;
  if (TIMER.running && TIMER.end <= Date.now()) {
    const t0 = TIMER; TIMER = { ...t0, running: false, left: 0 };
    if (t0.mode === 'foco') {
      S.marks.pomo = { ...(S.marks.pomo || {}), [today()]: (S.marks.pomo?.[today()] || 0) + 1 };
      if (t0.cnt) { const m = ((S.marks.c ||= {})[t0.cnt] ||= {}); m[today()] = (m[today()] || 0) + 1; }
      saveMarks();
    }
    saveTimer(); beep(); navigator.vibrate?.([200, 100, 200]);
    toast(t0.mode === 'foco' ? 'Foco concluído. Hora da pausa.' : 'Pausa acabou.');
    if (R.view === 'page') render();
    return;
  }
  const el = view.querySelector(`[data-timer="${TIMER.tid}"]`);
  if (!el) return;
  const left = timerLeft(TIMER.tid), dur = +el.dataset.dur;
  el.querySelector('.tleft').textContent = mmss(left);
  el.querySelector('.tarc').setAttribute('stroke-dashoffset', String(100 - Math.min(1, Math.max(0, 1 - left / dur)) * 100));
}
setInterval(tickTimers, 1000);
function beep() { try { const a = new (window.AudioContext || window.webkitAudioContext)(); [0, 0.35].forEach((d) => { const o = a.createOscillator(), g = a.createGain(); o.frequency.value = 880; o.connect(g); g.connect(a.destination); g.gain.setValueAtTime(0.0001, a.currentTime + d); g.gain.exponentialRampToValueAtTime(0.2, a.currentTime + d + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, a.currentTime + d + 0.25); o.start(a.currentTime + d); o.stop(a.currentTime + d + 0.3); }); } catch (e) {} }
function timerAction(t, act) {
  const foco = (+t.foco || 25) * 60000, pausa = (+t.pausa || 5) * 60000;
  const mine = TIMER && TIMER.tid === t.id;
  const dur = (m) => (m === 'foco' ? foco : pausa);
  if (act === 'start') { const mode = mine ? TIMER.mode : 'foco'; const left = mine && TIMER.left > 0 ? TIMER.left : dur(mode); TIMER = { tid: t.id, mode, running: true, end: Date.now() + left, left, cnt: t.tcnt || '' }; }
  else if (act === 'pause' && mine) TIMER = { ...TIMER, running: false, left: TIMER.end - Date.now() };
  else if (act === 'reset') TIMER = { tid: t.id, mode: mine ? TIMER.mode : 'foco', running: false, left: dur(mine ? TIMER.mode : 'foco'), cnt: t.tcnt || '' };
  else if (act === 'swap') { const mode = mine && TIMER.mode === 'pausa' ? 'foco' : 'pausa'; TIMER = { tid: t.id, mode, running: false, left: dur(mode), cnt: t.tcnt || '' }; }
  saveTimer();
}

/** Chave do período do contador: total, por dia, semana ou mês (pela data da página). */
// ---------- períodos ----------
/** Intervalo [início, fim] (yyyy-mm-dd) de um período em torno da data d. */
function rangeOf(per, d) {
  if (per === 'dia') return [ymd(d), ymd(d)];
  if (per === 'semana') { const a = weekStartOf(d); return [ymd(a), ymd(addDays(a, 6))]; }
  if (per === 'mes') return [ymd(new Date(d.getFullYear(), d.getMonth(), 1, 12)), ymd(new Date(d.getFullYear(), d.getMonth() + 1, 0, 12))];
  if (per === 'ano') return [d.getFullYear() + '-01-01', d.getFullYear() + '-12-31'];
  return ['0000-00-00', '9999-12-31'];
}
/** Período da própria página (dia, semana, mês, ano); folhas usam hoje. */
function pageRange(p) {
  if (p.kind === 'd') return [p.key, p.key];
  if (p.kind === 'w') return [p.key, ymd(addDays(parse(p.key), 6))];
  if (p.kind === 'm') return rangeOf('mes', parse(p.key + '-01'));
  if (p.kind === 'y') return [p.key + '-01-01', p.key + '-12-31'];
  if (p.kind === 'r') { const { P } = pOf(p); if (P) return [P.start, P.end]; }
  return [today(), today()];
}
/** Dia em que um +1 entra: hoje, se hoje está no período da página; senão o primeiro dia dela. */
function incDay(p) { const [a, b] = pageRange(p), t = today(); return t >= a && t <= b ? t : a; }
const daysIn = (a, b) => Math.round((parse(b) - parse(a)) / 864e5) + 1;

// ---------- contadores: cada +1 fica guardado no dia; a grade mostra o dia ou a soma ----------
const AGG = { dia: 'hoje', semana: 'nesta semana', mes: 'neste mês', ano: 'neste ano', sempre: 'no total' };
function cntSum(cid, per, d) {
  const m = S.marks.c?.[cid] || {};
  const [a, b] = rangeOf(per, d);
  let n = 0;
  for (const [k, v] of Object.entries(m)) {
    if (/^\d{4}-\d{2}-\d{2}$/.test(k)) { if (k >= a && k <= b) n += v; continue; }
    // contagens antigas (guardadas por semana/mês/total)
    if (k === 'all') { if (per === 'sempre') n += v; }
    else if (k[0] === 'w') { const ws = k.slice(1); if ((per === 'semana' && ws === a) || (per === 'mes' && ws.slice(0, 7) === a.slice(0, 7)) || (per === 'ano' && ws.slice(0, 4) === a.slice(0, 4)) || per === 'sempre') n += v; }
    else if (k[0] === 'm') { const ym = k.slice(1); if ((per === 'mes' && ym === a.slice(0, 7)) || (per === 'ano' && ym.slice(0, 4) === a.slice(0, 4)) || per === 'sempre') n += v; }
  }
  return n;
}
function cntHist(cid, per, d) {
  if (per === 'sempre' || per === 'ano') per = 'mes';
  const out = [];
  for (let i = 6; i >= 0; i--) {
    const x = per === 'dia' ? addDays(d, -i) : per === 'semana' ? addDays(d, -7 * i) : new Date(d.getFullYear(), d.getMonth() - i, 15, 12);
    out.push(cntSum(cid, per, x));
  }
  return out;
}
/** Meta do contador para o período (dia, semana, mês, ano ou total). */
const goalOf = (c, per) => +(c.goals?.[per] ?? (c.goals ? '' : c.goal)) || 0;
function counterHTML(t, p) {
  const per = { sempre: 'sempre', dia: 'dia', semana: 'semana', mes: 'mes', ano: 'ano' }[t.cper] || 'sempre';
  const d = parse(incDay(p));
  const cs = (t.counters || []).map((id) => (S.cfg.counters || []).find((c) => c.id === id)).filter(Boolean);
  if (!cs.length) return `<p class="muted">Nenhum contador nesta grade. ${editing ? 'Toque em ⋯ para escolher.' : 'Toque no lápis para escolher.'}</p>`;
  return `<div class="cnts">${cs.map((c) => {
    const n = cntSum(c.id, per, d), goal = goalOf(c, per);
    let sub = AGG[per];
    if (t.cavg && per !== 'dia') { const [a, b] = rangeOf(per, d); const end = b > today() ? today() : b; const days = per === 'sempre' ? null : Math.max(1, daysIn(a, end)); if (days) sub += ` · ${(n / days).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}/dia`; }
    const hist = t.chist ? cntHist(c.id, per, d) : null, mx = hist ? Math.max(1, ...hist) : 1;
    return `<div class="cn"><div class="cnh">${svg(c.shape, c.color, goal ? n >= goal : n > 0, 14)}<span>${esc(c.name)}</span></div>
      <div class="cnr"><button class="ib sm cnb" data-cnt="${c.id}|-1" aria-label="Menos um">−</button><b data-cnt="${c.id}|1" class="cnv">${n}</b><button class="ib sm cnb" data-cnt="${c.id}|1" aria-label="Mais um">+</button></div>
      ${goal ? `<span class="cbar"><i style="width:${Math.min(100, (n / goal) * 100)}%;background:${inkify(c.color) === 'currentColor' ? 'var(--ink)' : c.color}"></i></span>` : ''}
      <small>${goal ? `${n} de ${goal} · ` : ''}${sub}</small>
      ${hist ? `<span class="spark" aria-label="Últimos períodos: ${hist.join(', ')}">${hist.map((v, i) => `<i style="height:${Math.max(6, (v / mx) * 100)}%;${i === 6 ? `background:${inkify(c.color) === 'currentColor' ? 'var(--ink)' : c.color}` : ''}" title="${v}"></i>`).join('')}</span>` : ''}</div>`;
  }).join('')}</div>`;
}

// ---------- resumo: tarefas, hábitos, contadores e humor de um período ----------
function resumoHTML(t, p) {
  const per = t.rper || ({ d: 'dia', w: 'semana', m: 'mes', y: 'ano', r: 'periodo' }[p.kind] || 'semana');
  const d = parse(incDay(p)), [a, b] = per === 'periodo' ? pageRange(p) : rangeOf(per, d);
  const sh = t.rshow || {};
  const end = b > today() ? today() : b, elapsed = end >= a ? daysIn(a, end) : 0;
  let html = `<p class="rsper">${{ dia: 'Hoje', semana: 'Esta semana', mes: 'Este mês', ano: 'Este ano' }[per]} · ${fmtShort(a)}${a !== b ? ' a ' + fmtShort(b) : ''}</p>`;
  if (sh.tarefas !== false) {
    let tot = 0, done = 0; const byCat = {};
    for (const it of S.tasks) {
      if (!it.day || it.day < a || it.day > b) continue; {
        if (catOf(it.cat).fix) continue;
        tot++; if (it.done) done++;
        const k = (byCat[it.cat] ||= [0, 0]); k[1]++; if (it.done) k[0]++;
      }
    }
    html += `<div class="rs"><div class="rsh"><span>Tarefas</span><b>${done}<small>/${tot}</small></b></div><span class="cbar"><i style="width:${tot ? (done / tot) * 100 : 0}%"></i></span>
      ${Object.entries(byCat).map(([cid, [x, y]]) => { const c = catOf(cid); return `<span class="rsc">${svg(c.shape, c.color, x === y, 13)}${esc(c.name)} <b>${x}/${y}</b></span>`; }).join('')}</div>`;
  }
  if (sh.habitos !== false && S.cfg.habits.length) {
    html += `<div class="rs"><div class="rsh"><span>Hábitos</span></div>${S.cfg.habits.map((h) => {
      const m = S.marks.m[h.id] || {}; const n = Object.keys(m).filter((k) => k >= a && k <= b).length;
      return `<div class="rsr">${svg(h.shape, h.color, n > 0, 13)}<span>${esc(h.name)}</span><span class="cbar sm"><i style="width:${elapsed ? Math.min(100, (n / elapsed) * 100) : 0}%;background:${h.color}"></i></span><b>${n}${elapsed ? `<small>/${elapsed}</small>` : ''}</b></div>`;
    }).join('')}</div>`;
  }
  if (sh.contadores !== false && (S.cfg.counters || []).length) {
    html += `<div class="rs"><div class="rsh"><span>Contadores</span></div>${S.cfg.counters.map((c) => `<div class="rsr">${svg(c.shape, c.color, true, 13)}<span>${esc(c.name)}</span><b>${cntSum(c.id, per, d)}</b></div>`).join('')}</div>`;
  }
  if (sh.humor !== false) {
    const ms = Object.entries(S.marks.mood || {}).filter(([k]) => k >= a && k <= b).map(([, v]) => v);
    if (ms.length) { const avg = ms.reduce((x, y) => x + y, 0) / ms.length; const L = MOODS[Math.round(avg) - 1]; html += `<div class="rs"><div class="rsh"><span>Humor</span><b class="moodb" style="background:${L[1]}" title="${L[0]}"></b></div><p class="muted">${L[0]} em média · ${ms.length} ${ms.length === 1 ? 'dia' : 'dias'}</p></div>`; }
  }
  return html;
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
  const prog = isDate(t.from) && t.from < t.date ? Math.min(1, Math.max(0, (parse(today()) - parse(t.from)) / (parse(t.date) - parse(t.from)))) : null;
  return `<div class="cnt"><b>${days === 0 ? '✦' : Math.abs(days)}</b>${prog != null ? `<span class="cbar"><i style="width:${prog * 100}%"></i></span><small>${Math.round(prog * 100)}% do caminho</small>` : ''}<span>${txt}${t.showTitle || !t.title ? '' : ' · ' + esc(t.title)}</span><small>${(() => { const d = parse(t.date); return `${d.getDate()} ${MESES[d.getMonth()].slice(0, 3)} ${d.getFullYear()}`; })()}</small></div>`;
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
/** "Este semestre", "Esta quinzena"… (o artigo se escolhe em Ajustes › Períodos). */
const periodLabel = (L) => { const n = String(L.name || 'período').trim(), low = n === n.toUpperCase() ? n : n.charAt(0).toLowerCase() + n.slice(1); return `${L.art === 'esta' ? 'Esta' : 'Este'} ${esc(low)}`; };
function casaHTML() {
  const name = (S.cfg.name || '').trim();
  const d = new Date();
  const mode = S.cfg.bookSort || 'recente';
  const cols = [2, 3, 4].includes(S.cfg.bookCols) ? S.cfg.bookCols : 3;
  const card = (b) => {
    const n = liveSheets(b).length;
    return `<a class="bk" href="#c/${b.id}">${bookCover(b)}<b>${b.fav ? `<i class="star" aria-label="Favorito">${STAR(true)}</i>` : ''}${esc(b.name)}</b><span>${n ? n + (n === 1 ? ' folha' : ' folhas') : 'vazio'}</span></a>`;
  };
  const all = sortedBooks(), favs = all.filter((b) => b.fav).map(card).join(''), rest = all.filter((b) => !b.fav).map(card).join('');
  const pq = PLISTS().filter((L) => !L.arch && pitems(L).length).map((L) => `<a href="#periodo/${L.id}">${periodLabel(L)}</a>`).join('');
  const nOpen = S.tasks.filter((it) => !it.done && !it.rot && !catOf(it.cat).fix).length;
  const quick = `<div class="quick"><a href="#tarefas">Tarefas${nOpen ? ` <small>${nOpen}</small>` : ''}</a><a href="#dia">Hoje</a><a href="#semana">Esta semana</a><a href="#mes">Este mês</a><a href="#ano">Este ano</a>${pq}</div>`;
  return `<a class="gear srch" href="#busca" aria-label="Buscar">${biSvg('busca')}</a><a class="gear" href="#ajustes" aria-label="Ajustes">${biSvg('ajustes')}</a><header class="hello"><h1>${greeting()}${name ? ', ' + esc(name) : ''}</h1><p class="sub">${cap(DIAS[d.getDay()])}, ${d.getDate()} de ${MESES[d.getMonth()]}</p></header>
    <div class="sortrow"><span class="sorts">${[['recente', 'mexidos por último'], ['alfa', 'A–Z']].map(([v, l]) => `<button class="lk${mode === v ? ' on' : ''}" data-bsort="${v}" aria-pressed="${mode === v}">${l}</button>`).join('')}</span>
      <span class="sorts" aria-label="Cadernos por linha">${[2, 3, 4].map((n) => `<button class="lk${cols === n ? ' on' : ''}" data-bcols="${n}" aria-pressed="${cols === n}" aria-label="${n} por linha">${n}</button>`).join('')}<span class="muted">por linha</span></span></div>
    ${favs ? `<div class="lib bc${cols}">${favs}</div>` : ''}${quick}
    <div class="lib bc${cols}">${rest}<button class="bk" data-newbook><span class="cover new"><span>+</span></span><b>Novo caderno</b><span>&nbsp;</span></button></div>${loginHint()}`;
}
function bookHTML(b) {
  const sheets = liveSheets(b);
  return `<header class="ph bkh"><button class="mini" data-cover aria-label="Editar capa">${bookCover(b)}<span>capa</span></button><div class="pht"><a class="lk back" href="#casa">‹ cadernos</a>
      ${editing ? `<input class="h1in ts-m" data-bname value="${esc(b.name)}" aria-label="Nome do caderno">` : `<h1 class="ts-m">${esc(b.name)}</h1>`}</div>
    <div class="pha"><button class="ib${b.fav ? ' faved' : ''}" data-bfav aria-pressed="${!!b.fav}" aria-label="${b.fav ? 'Tirar dos favoritos' : 'Favoritar'}">${STAR(!!b.fav)}</button><button class="ib edit${editing ? ' on' : ''}" data-edit aria-label="${editing ? 'Pronto' : 'Editar'}" title="${editing ? 'Pronto' : 'Editar'}">${editing ? ICON.ok : ICON.pen}</button></div></header>
    <ul class="sheets" data-book="${b.id}">${sheets.map((p) => `<li><a href="#f/${p.id}">${esc(p.title || 'Sem título')}</a>${S.cfg.home === 'f:' + p.id ? '<span class="tag">abre o app</span>' : ''}${editing ? `<span class="mv"><button class="ib sm" data-smv="${p.id}|-1" aria-label="Subir">↑</button><button class="ib sm" data-smv="${p.id}|1" aria-label="Descer">↓</button></span>` : ''}</li>`).join('') || '<li class="muted">Nenhuma folha ainda.</li>'}</ul>
    <div class="chips" data-book="${b.id}"><button data-newsheet>+ Nova folha</button><button data-bxlsx>Exportar planilha</button>${editing ? '<button class="danger" data-bdel>Apagar caderno</button>' : ''}</div>`;
}

// ---------------- ajustes ----------------
const STATUS = { local: 'Só neste aparelho', conectando: 'Conectando…', sincronizando: 'Sincronizando…', salvando: 'Salvando…', ok: 'Tudo salvo na conta', offline: 'Sem internet — salvo no aparelho', erro: 'Erro ao sincronizar' };
const listOf = (kind) => (kind === 'cats' ? S.cfg.cats : kind === 'counters' ? (S.cfg.counters ||= []) : S.cfg.habits);
const ER_OPEN = new Set();
view.addEventListener('toggle', (e) => { const id = e.target.dataset?.erm; if (id) e.target.open ? ER_OPEN.add(id) : ER_OPEN.delete(id); }, true);
/** Resumo de como um símbolo se comporta (aparece fechado; toque para ver as opções). */
function catSummary(c) {
  const bits = [c.fix === 'vazio' ? 'sempre vazado' : c.fix === 'cheio' ? 'sempre preenchido' : 'conclui ao tocar'];
  if (c.strike) bits.push('risca'); if (c.tcol) bits.push('texto na cor'); if (c.b) bits.push('negrito'); if (c.i) bits.push('itálico');
  bits.push(c.cal ? 'aparece nos calendários' : 'fora dos calendários');
  return bits.join(' · ');
}
function editorRows(kind) {
  const list = listOf(kind);
  return list.map((c) => `<div class="er" data-er="${kind}|${c.id}">
    <button class="sym" data-ershape aria-label="Trocar símbolo">${svg(c.shape, c.color, false, 22)}</button>
    <span class="pv" aria-hidden="true">${svg(c.shape, c.color, true, 22)}</span>
    <input data-ername value="${esc(c.name)}" aria-label="Nome">
    <button class="swb" data-ercolor style="background:${safeColor(c.color)}" aria-label="Cor"></button>

    ${kind === 'cats' ? `<label class="sc" title="Atalho: escreva /atalho e espaço numa lista">/<input data-ershort value="${esc(c.short || '')}" placeholder="atalho" maxlength="12" autocapitalize="off" autocomplete="off" spellcheck="false" aria-label="Atalho"></label>` : ''}
    <button class="ib sm" data-erdel aria-label="Apagar">×</button>
    ${kind === 'cats' ? `<details class="erm" data-erm="${c.id}"${ER_OPEN.has(c.id) ? ' open' : ''}><summary>${catSummary(c)}</summary><div class="ckr"><span class="muted">Ao tocar no símbolo:</span><select data-erfix aria-label="Comportamento">${[['', 'concluir (vazado → preenchido)'], ['vazio', 'não muda (sempre vazado)'], ['cheio', 'não muda (sempre preenchido)']].map(([v, l]) => `<option value="${v}"${(c.fix || '') === v ? ' selected' : ''}>${l}</option>`).join('')}</select></div><div class="ckr"><span class="muted">No texto da tarefa:</span>${[['strike', 'riscar ao concluir'], ['tcol', 'texto na cor'], ['b', 'negrito'], ['i', 'itálico'], ['cal', 'aparecer nos calendários']].map(([f, l]) => `<label class="ck"><input type="checkbox" data-erflag="${f}" ${c[f] ? 'checked' : ''}> ${l}</label>`).join('')}</div></details>` : ''}
    ${kind === 'counters' ? `<div class="ckr goals"><span class="muted">Metas:</span>${[['dia', 'por dia'], ['semana', 'por semana'], ['mes', 'por mês'], ['ano', 'por ano'], ['sempre', 'no total']].map(([per, l]) => `<label class="sc">${l}<input data-ergoalp="${per}" value="${esc(c.goals ? c.goals[per] ?? '' : per === 'sempre' ? c.goal || '' : '')}" inputmode="numeric" placeholder="—" aria-label="Meta ${l}"></label>`).join('')}</div>` : ''}
  </div>`).join('');
}
const TYPE_PT = { date: 'data', rich_text: 'texto', select: 'seleção', multi_select: 'várias seleções', status: 'status', checkbox: 'caixinha', number: 'número', relation: 'relação', url: 'link', email: 'e-mail', phone_number: 'telefone', people: 'pessoas', formula: 'fórmula do Notion', rollup: 'rollup', title: 'título', files: 'arquivos', created_time: 'criado em', last_edited_time: 'editado em', unique_id: 'ID', created_by: 'criado por', last_edited_by: 'editado por', button: 'botão', verification: 'verificação' };
const READONLY = ['formula', 'rollup', 'created_time', 'last_edited_time', 'unique_id', 'created_by', 'last_edited_by', 'button', 'verification', 'title'];
const COND_FIELDS = () => [['sempre', 'Sempre'], ['cat', 'Símbolo'], ['done', 'Concluída (símbolo marcado)'], ['arq', 'Arquivo'], ['due', 'Data'], ['doneAt', 'Concluída em'], ['text', 'Texto'], ['notes', 'Notas'], ['caderno', 'Caderno'], ['folha', 'Folha'], ['grade', 'Título da grade'], ...S.cfg.props.map((pr) => ['p:' + pr.id, pr.name || 'Sem nome'])];
const OPS = {
  cat: [['=', 'é'], ['!=', 'não é']],
  check: [['=', 'é']],
  data: [['preenchido', 'tem data'], ['vazio', 'não tem data'], ['hoje', 'é hoje'], ['atrasado', 'está atrasada'], ['semana', 'é nesta semana'], ['<', 'é antes de'], ['>', 'é depois de'], ['=', 'é igual a']],
  numero: [['=', '='], ['!=', '≠'], ['>', '>'], ['<', '<'], ['vazio', 'está vazio'], ['preenchido', 'está preenchido']],
  texto: [['=', 'é'], ['!=', 'não é'], ['contem', 'contém'], ['vazio', 'está vazio'], ['preenchido', 'está preenchido']],
};
const NO_AV = ['vazio', 'preenchido', 'hoje', 'atrasado', 'semana'];
function rulesHTML(c) {
  c.rules = NT.rules(c);
  const tpls = [['', 'Sem template'], ['default', 'Template padrão do banco'], ...(c.templates || []).map((x) => [x.id, x.name])];
  const tplSel = (attr, v) => `<select ${attr} aria-label="Template do Notion">${tpls.map(([id, l]) => `<option value="${esc(id)}"${(v || '') === id ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select>`;
  const names = Object.keys(c.schema || {});
  const opt = (attr, list, cur, label) => `<select ${attr} aria-label="${label}">${list.map(([v, l, dis]) => `<option value="${esc(v)}"${String(cur ?? '') === String(v) ? ' selected' : ''}${dis ? ' disabled' : ''}>${esc(l)}</option>`).join('')}</select>`;
  // ----- lado do Ponto: campo, condição, valor
  const av = (r) => {
    const ty = NT.condType(r.f), op = r.op || '=';
    if (r.f === 'sempre' || NO_AV.includes(op)) return '';
    if (r.f === 'cat') return opt('data-rav', S.cfg.cats.map((x) => [x.id, x.name]), r.av, 'Símbolo');
    if (r.f === 'caderno') return opt('data-rav', [['', ''], ...S.cfg.books.map((x) => [x.name, x.name])], r.av, 'Caderno');
    if (ty === 'check') return opt('data-rav', [['sim', 'marcado'], ['não', 'desmarcado']], r.av, 'Valor');
    const pr = S.cfg.props.find((x) => 'p:' + x.id === r.f);
    if (pr?.type === 'opcao' && ['=', '!='].includes(op)) return opt('data-rav', [['', ''], ...String(pr.options || '').split(',').map((o) => o.trim()).filter(Boolean).map((o) => [o, o])], r.av, 'Opção');
    return `<input data-rav value="${esc(r.av || '')}" placeholder="${ty === 'data' ? 'aaaa-mm-dd ou {hoje+7}' : 'valor'}" aria-label="Valor no Ponto">`;
  };
  const opSel = (r) => { const ty = NT.condType(r.f); const list = OPS[ty === 'opcao' ? 'texto' : ty] || OPS.texto; return r.f === 'sempre' ? '' : opt('data-rop', list, r.op || list[0][0], 'Condição'); };
  // ----- lado do Notion: coluna e valor (lista quando a coluna tem opções)
  const colList = (cur) => `<select data-rprop aria-label="Coluna do Notion"><option value="">${names.length ? 'coluna do Notion (opcional)' : 'atualize as colunas primeiro'}</option>${names.map((x) => `<option value="${esc(x)}"${cur === x ? ' selected' : ''}${READONLY.includes(c.schema[x]) ? ' disabled' : ''}>${esc(x)} · ${esc(TYPE_PT[c.schema[x]] || c.schema[x])}${c.schema[x] === 'formula' ? ' — é fórmula, não dá para ligar' : READONLY.includes(c.schema[x]) ? ' — calculada pelo Notion, não dá para ligar' : ''}</option>`).join('')}</select>`;
  const valCtl = (r) => {
    const ty = c.schema?.[r.prop], info = c.info?.[r.prop];
    if (!r.prop) return '';
    const listable = ['select', 'status', 'multi_select', 'relation', 'checkbox'].includes(ty);
    if (listable && !r.vf) {
      let list;
      if (ty === 'checkbox') list = [['sim', 'marcada'], ['não', 'desmarcada']];
      else if (ty === 'relation') { const pages = NT.relCached(c, r.prop); if (!pages) return `<button class="btn" data-rrel>Ver páginas de “${esc(r.prop)}”</button><button class="lk" data-rvf="1">usar fórmula</button>`; list = pages.map((x) => [x.id, x.title]); }
      else list = (info?.opts || []).map((o) => [o, o]);
      return `${opt('data-rvsel', [['', 'escolher…'], ...list], r.val, 'Valor no Notion')}<button class="lk" data-rvf="1">usar fórmula</button>`;
    }
    return `<input data-rval value="${esc(r.val || '')}" placeholder="${ty === 'date' ? 'data ou fórmula: {prop:Data-2}' : 'valor ou fórmula: digite {'}" aria-label="Valor no Notion" autocomplete="off" spellcheck="false">${listable ? '<button class="lk" data-rvf="0">escolher da lista</button>' : ''}`;
  };
  // ----- propriedades casadas
  const colSel = (mp) => {
    const ok = NT.compatTypes(mp.f);
    if (!names.length) return `<input data-mprop value="${esc(mp.prop || '')}" placeholder="Coluna do Notion" aria-label="Coluna do Notion">`;
    const items = names.filter((x) => c.schema[x] !== 'title').map((x) => { const ro = READONLY.includes(c.schema[x]), good = !ro && ok.includes(c.schema[x]); return [x, `${x} · ${TYPE_PT[c.schema[x]] || c.schema[x]}${c.schema[x] === 'formula' ? ' — é fórmula, não dá para ligar' : ro ? ' — calculada pelo Notion, não dá para ligar' : good ? '' : ' — não combina'}`, !good]; })
      .sort((a, b) => a[2] - b[2]);
    return opt('data-mprop', [['', 'coluna do Notion…'], ...items], mp.prop, 'Coluna do Notion');
  };
  const mapLabel = (f) => NT.MAP_FIELDS().find(([v]) => v === f)?.[1] || f;
  return `<p class="lab">Propriedades casadas</p>
    <p class="muted">Cada campo do Ponto fica ligado a uma coluna do Notion do mesmo tipo (data com data, número com número…): muda aqui, muda lá; ao trazer, vem o que está lá.</p>
    ${(() => { const f = names.filter((x) => READONLY.includes(c.schema[x]) && c.schema[x] !== 'title'); return f.length ? `<p class="muted ro">Não dá para ligar: ${f.map((x) => `<b>${esc(x)}</b> (${c.schema[x] === 'formula' ? 'fórmula' : esc(TYPE_PT[c.schema[x]] || c.schema[x])})`).join(', ')}. Elas são calculadas pelo próprio Notion, então nada que o Ponto mande consegue mudar o valor delas.</p>` : ''; })()}
    ${(c.map || []).map((mp) => {
      const ok = NT.compatTypes(mp.f), has = names.some((x) => ok.includes(c.schema[x])), bad = mp.prop && c.schema?.[mp.prop] && !ok.includes(c.schema[mp.prop]);
      return `<div class="rule" data-map="${mp.id}"><div class="rl"><select data-mf aria-label="Campo do Ponto">${NT.MAP_FIELDS().map(([v, l]) => `<option value="${esc(v)}"${mp.f === v ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select><span class="muted">⇄</span>${colSel(mp)}</div>
      <p class="muted">Precisa ser: ${ok.map((x) => TYPE_PT[x] || x).join(', ')}${bad ? ` · <span class="danger">“${esc(mp.prop)}” é ${esc(TYPE_PT[c.schema[mp.prop]] || c.schema[mp.prop])}${READONLY.includes(c.schema[mp.prop]) ? ': o Notion calcula sozinho, então não dá para ligar' : ', não vai ser enviada'}</span>` : ''}</p>
      ${names.length && !has ? `<div class="chips"><button data-mcreate>Criar coluna “${esc(mapLabel(mp.f))}” (${esc(TYPE_PT[NT.bestType(mp.f)])}) no Notion</button></div>` : ''}
      <div class="rl">${seg('mdir', mp.dir || 'both', [['both', '↔ Os dois'], ['out', '→ Ao enviar'], ['in', '← Ao trazer']])}<button class="ib sm" data-mdel aria-label="Desfazer">×</button></div></div>`;
    }).join('')}
    <div class="chips"><button data-mnew>+ Casar propriedade</button></div>
    ${(() => { const left = [['done', 'Concluída → caixinha'], ['due', 'Data'], ['doneAt', 'Concluída em'], ['created', 'Criada em'], ['notes', 'Notas']].filter(([f]) => !(c.map || []).some((m) => m.f === f));
      return left.length ? `<p class="muted">Ligar rápido (escolhe a coluna do mesmo tipo, de preferência com o mesmo nome):</p><div class="chips">${left.map(([f, l]) => `<button data-mquick="${f}">${l}</button>`).join('')}</div>` : ''; })()}
    <p class="lab">Template ao criar (quando nenhuma regra escolher outro)</p>${tplSel('data-tpldef', c.tplDefault)}
    <p class="lab">Regras</p>
    <p class="muted">Se no Ponto estiver assim, no Notion fica assado. Junte condições com “e” (todas precisam valer) ou “ou” (basta uma); elas são lidas em ordem, de cima para baixo. O valor pode vir de uma lista (seleção, status, relação) ou de uma fórmula: o Notion recebe o resultado.</p>
    ${c.rules.map((r) => `<div class="rule" data-rule="${r.id}">
    <div class="rl"><span class="rk">Se no Ponto</span>${opt('data-rf', COND_FIELDS(), r.f, 'Campo no Ponto')}${opSel(r)}${av(r)}</div>
    ${(r.more || []).map((q, i) => `<div class="rl rmore" data-cx="${i}">${opt('data-cj', [['e', 'e'], ['ou', 'ou']], q.join || 'e', 'E ou ou')}${opt('data-rf', COND_FIELDS().filter(([v]) => v !== 'sempre'), q.f, 'Campo no Ponto')}${opSel(q)}${av(q)}<button class="ib sm" data-cxdel aria-label="Tirar condição">×</button></div>`).join('')}
    ${r.f !== 'sempre' ? '<div class="rl"><button class="lk" data-cxadd>+ condição (e / ou)</button></div>' : ''}
    <div class="rl"><span class="rk">No Notion</span>${colList(r.prop)}${valCtl(r)}</div>
    <div class="fhelp" hidden></div>
    ${r.dir !== 'in' ? `<div class="rl"><span class="rk">Template</span>${tplSel('data-rtpl', r.tpl)}</div>` : ''}
    <div class="rl">${seg('rdir', r.dir || 'both', [['both', '↔ Os dois'], ['out', '→ Ao enviar'], ['in', '← Ao trazer']])}<button class="ib sm" data-rdel aria-label="Apagar regra">×</button></div></div>`).join('')}
    <div class="chips"><button data-rnew>+ Nova regra</button></div>`;
}
function notionHTML() {
  const n = S.cfg.notion || {};
  const cs = NT.conns(), tc = NT.tasksConn(), others = cs.filter((c) => c !== tc);
  const nLists = (c) => { let k = 0; for (const p of Object.values(S.pages)) if (p && !p.del && p.tiles) for (const t of p.tiles) if (t.type === 'lista' && t.ndb === c.id) k++; return k; };
  const addFlow = (role, open) => `<details class="help addconn"${open ? ' open' : ''}><summary>${role === 'tasks' ? (tc ? 'Trocar por outro banco' : '+ Ligar a masterlist a um banco') : '+ Conectar um banco'}</summary>
      ${n.token ? `<div class="chips"><button class="btn prim" data-nlist data-nrole="${role}">Escolher entre meus bancos…</button></div>` : ''}
      <label class="f">${n.token ? 'Ou cole o link' : 'Link'} do banco${role === 'tasks' ? ' (ou de uma página, para criar um banco novo de tarefas nela)' : ''}<input data-nparent placeholder="https://www.notion.so/…"></label>
      <div class="chips"><button data-nuse data-nrole="${role}">Usar este banco</button>${role === 'tasks' ? `<button data-ncreate data-nrole="tasks">Criar banco novo nesta página</button>` : ''}</div></details>`;
  const taskCard = (c) => `<div class="conn" data-conn="${c.id}">
    <div class="connh"><input class="cname" data-cname value="${esc(c.name)}" aria-label="Nome do banco"><small>${c.schema ? `${Object.keys(c.schema).length} colunas` : 'colunas não lidas'}</small></div>
    ${c.schema ? mapStatus(c) : ''}
    ${tog('cauto', c.auto !== false, 'Enviar sozinho', c.auto !== false ? 'Toda tarefa que você cria ou muda vai para lá.' : 'Só vai quando você tocar em “Enviar…”.')}
    ${tog('rotout', n.rotOut !== false, 'Tarefas das rotinas também', n.rotOut !== false ? 'As tarefas de cada rotina vão junto.' : 'As rotinas ficam só no Ponto.')}
    ${autoPullHTML(c)}
    <div class="chips"><button data-csend>Enviar…</button><button data-cpull>Trazer…</button></div>
    ${c.schema && c.schema.Arquivo !== 'checkbox' && !(c.map || []).some((m) => m.f === 'arq') ? `<p class="muted">Para o <b>Arquivo</b> das tarefas ir e voltar, crie no banco uma coluna de caixinha chamada “Arquivo” (ou case em Propriedades casadas).</p>` : c.schema ? '<p class="muted">Arquivo ↔ coluna “Arquivo” ✓</p>' : ''}
    <details class="help"${OPEN_RULES.has(c.id) ? ' open' : ''} data-rulesbox><summary>Propriedades casadas, regras e templates</summary>
      <p class="muted">Ex.: símbolo Faculdade ↔ Área = Faculdade no Notion. Vale a primeira regra que bater. Propriedades suas com o mesmo nome de uma coluna vão e voltam sozinhas. Nos valores, digite <b>{</b> para ver os campos.</p>
      ${rulesHTML(c)}</details>
    <div class="rowend"><button class="lk" data-cschema>atualizar colunas</button><button class="lk" data-ctasks="">desligar da masterlist</button></div></div>`;
  const listCard = (c) => { const k = nLists(c); return `<div class="conn" data-conn="${c.id}">${fold('cn:' + c.id, fsum(esc(c.name || 'Banco'), k ? `em ${k} ${k === 1 ? 'lista' : 'listas'}` : 'nenhuma lista ligada'), `
    <div class="connh"><input class="cname" data-cname value="${esc(c.name)}" aria-label="Nome do banco"><small>${c.schema ? `${Object.keys(c.schema).length} colunas` : 'colunas não lidas'}</small></div>
    <p class="muted">Para usar: numa página ou folha, crie uma grade do tipo <b>Lista</b> e, no lápis › ⋯ dela, escolha este banco em Notion.${k > 1 ? ' As listas ligadas a ele mostram sempre a mesma coisa.' : ''}</p>
    ${c.schema && Object.values(c.schema).includes('checkbox') ? `<p class="muted">Caixinha da lista ↔ ${(c.map || []).find((m) => m.f === 'done' && m.prop)?.prop ? `<b>${esc(c.map.find((m) => m.f === 'done').prop)}</b>` : 'nenhuma coluna'}</p>${(c.map || []).some((m) => m.f === 'done' && m.prop) ? '' : '<div class="chips"><button data-mquick="done">Ligar a caixinha da lista a uma coluna</button></div>'}` : ''}
    <div class="rowend"><button class="lk" data-cschema>atualizar colunas</button>${tc ? '' : '<button class="lk" data-ctasks="1">usar para as tarefas</button>'}<button class="lk danger" data-cdel>desconectar</button></div>`, false)}</div>`; };
  const conta = n.token
    ? `<div class="okline"><span class="okdot"></span><span class="grow">Conta conectada${n.workspace ? ` · <b>${esc(n.workspace)}</b>` : ''}</span><button class="lk" data-ntest>testar</button></div>`
    : `<p class="muted">Conecte a sua conta do Notion. Depois, ligue a masterlist de tarefas a um banco, uma vez só.</p><div class="chips"><button class="btn prim" data-noauth>Conectar com o Notion</button></div>`;
  const fila = `<p class="msg" id="nmsg">${NT.N.pending ? NT.N.pending + ' na fila para o Notion. ' : ''}${esc(NT.N.error)}</p>
    ${NT.N.failed.length ? `<div class="fail"><p><b>${NT.N.failed.length} não foram para o Notion</b></p>${NT.N.failed.slice(0, 5).map((f) => `<p class="muted">${esc(f.text || 'ajuste')} · ${esc(f.msg)}</p>`).join('')}<div class="chips"><button data-nretry>Tentar de novo</button><button class="lk" data-nclear>esquecer</button></div></div>` : ''}`;
  return `<section class="set"><h2>Notion</h2>
    ${conta}${fila}
    ${NT.linked() ? `<p class="lab">Banco da masterlist</p>
    ${tc ? `<p class="muted">Todas as tarefas do Ponto (inclusive as das rotinas e as recorrentes) vão e voltam deste banco, não importa em que grade aparecem: o que muda no Ponto muda lá, e o que muda lá muda no Ponto.</p>${taskCard(tc)}${addFlow('tasks', false)}`
      : `<p class="muted">Escolha o banco do Notion que guarda as suas tarefas. Ele fica ligado à masterlist inteira.</p>${others.length ? `<p class="lab">Usar um banco já conectado</p><div class="chips">${others.map((c) => `<button data-conn="${c.id}" data-ctasks="1">${esc(c.name || 'Banco')}</button>`).join('')}</div>` : ''}${addFlow('tasks', true)}`}` : ''}
    <details class="help"><summary>Avançado</summary>
      <label class="f">Endereço do conector<input data-nf="url" value="${esc(n.url || '')}" placeholder="https://ponto-notion.seu-nome.workers.dev" inputmode="url"></label>
      ${n.token ? `<div class="chips"><button data-noauth>Trocar páginas que o Ponto vê</button><button class="lk danger" data-nout>desconectar conta</button></div>`
        : `<label class="f">Chave do conector (PONTO_KEY)<input data-nf="key" value="${esc(n.key || '')}" type="password" autocomplete="off"></label><div class="chips"><button data-ntest>Testar conexão</button></div>`}
      <p class="muted">Como montar o conector: NOTION.md.</p></details></section>
  <section class="set"><h2>Outros bancos do Notion</h2>
    ${!NT.linked() ? '<p class="muted">Primeiro conecte a conta em Ajustes › Notion: masterlist de tarefas.</p>' : `
    <p class="muted">Bancos que não são de tarefas (ex.: livros que já li) aparecem em <b>listas comuns</b>, separados da masterlist. É uma via de mão dupla: o que você escreve ou marca na lista vai para o Notion, e o que muda no Notion aparece na lista. Por isso, listas ligadas ao mesmo banco mostram sempre a mesma coisa.</p>
    ${others.filter(() => tc).map(listCard).join('') || (tc ? '<p class="muted">Nenhum ainda.</p>' : '')}
    ${!tc && others.length ? `<p class="muted">${others.length === 1 ? 'Há 1 banco conectado' : `Há ${others.length} bancos conectados`} esperando: ligue primeiro a masterlist (na outra página) para separar o das tarefas.</p>` : ''}
    ${addFlow('list', !others.length)}`}</section>`;
}
const OPEN_RULES = new Set();
// ---------------- ajustes organizados em seções ----------------
const SET_GROUPS = [
  ['Você', [['conta', 'Conta', 'Login e sincronização', ['Conta']], ['aparencia', 'Aparência e nome', 'Seu nome, tema e começo da semana', ['Aparência']], ['abertura', 'Abertura e barra de baixo', 'Página que abre o app e atalhos da barra', ['Ao abrir o app', 'Barra de baixo']]]],
  ['Diário', [['periodos', 'Períodos', 'Trimestres, semestres da faculdade, férias…', ['Períodos']], ['simbolos', 'Símbolos', 'Formas, cores, atalhos e comportamento', ['Símbolos']], ['propriedades', 'Propriedades das tarefas', 'Campos extras das tarefas', ['Propriedades das tarefas']], ['recorrentes', 'Tarefas recorrentes', 'Repetem; a próxima entra quando passa o dia da anterior', ['Tarefas recorrentes']], ['rotinas', 'Rotinas', 'Listas com nome e ordem, que podem valer para vários dias', ['Rotinas']], ['modelos', 'Modelos', 'Como nasce cada dia, semana, mês e ano', ['Modelos']]]],
  ['Acompanhar', [['habitos', 'Hábitos', 'Os hábitos que você marca', ['Hábitos']], ['humor', 'Humor', 'Quais humores existem e suas cores', ['Humor']], ['contadores', 'Contadores', 'O que contar e as metas', ['Contadores']]]],
  ['Conexões', [['notion', 'Notion: masterlist de tarefas', 'O banco ligado a todas as tarefas', ['Notion']], ['notionb', 'Notion: outros bancos', 'Bancos para listas comuns (ex.: livros)', ['Outros bancos do Notion']], ['agenda', 'Google Agenda', 'Eventos no calendário do Ponto', ['Google Agenda']], ['avisos', 'Notificações', 'Lembretes para abrir o Ponto', ['Notificações']]]],
  ['Dados', [['dados', 'Exportar, cópia e apagar', 'Planilha por período, backup e apagar dados', ['Exportar planilha', 'Cópia de segurança', 'Apagar dados']]]],
];
/** Linha curta no cartão do banco: qual coluna é a data e qual é o "feito" (ou o aviso de que falta ligar). */
function mapStatus(c) {
  const m = (f) => (c.map || []).find((x) => x.f === f && x.prop && x.dir !== 'out' && c.schema?.[x.prop]);
  const date = m('due')?.prop || m('day')?.prop || (c.schema.Data === 'date' ? 'Data' : c.schema.Prazo === 'date' ? 'Prazo' : '');
  const done = m('done')?.prop || (c.schema.Feito === 'checkbox' ? 'Feito' : c.schema.Status === 'status' ? 'Status' : '');
  const anyDate = Object.values(c.schema).includes('date');
  return `<p class="mapst">${date ? `Data ↔ <b>${esc(date)}</b>` : `<span class="warn">${anyDate ? 'Nenhuma coluna de data ligada à Data' : 'Este banco não tem coluna de data'}</span>`} · ${done ? `Concluída ↔ <b>${esc(done)}</b>` : '<span class="warn">“Concluída” sem coluna</span>'}</p>
    ${(!date && anyDate) || (!done && Object.values(c.schema).some((ty) => ['checkbox', 'status'].includes(ty))) ? `<div class="chips">${!date && anyDate ? '<button data-mquick="due">Ligar a coluna de data</button>' : ''}${!done && Object.values(c.schema).some((ty) => ['checkbox', 'status'].includes(ty)) ? '<button data-mquick="done">Ligar a caixinha de concluída</button>' : ''}</div><p class="muted">Escolhe sozinho a coluna do tipo certo. Dá para trocar em “Regras, templates e fórmulas”.</p>` : ''}`;
}
/** Interruptor (liga/desliga) numa linha: o botão leva no data-* o valor que vai ficar ao tocar. */
const tog = (attr, on, label, sub = '') => `<div class="trow"><span><b>${label}</b>${sub ? `<small>${sub}</small>` : ''}</span><button class="tsw" role="switch" aria-checked="${!!on}" aria-label="${esc(label.replace(/<[^>]+>/g, ''))}" data-${attr}="${on ? 0 : 1}"><i></i></button></div>`;
function settingsView() {
  const html = settingsHTML();
  const parts = html.split(/(?=<section class="set)/).slice(1);
  const titleOf = (x) => (x.match(/<h2>([^<]*)<\/h2>/) || [])[1] || '';
  const all = SET_GROUPS.flatMap(([, xs]) => xs);
  const sec = all.find((x) => x[0] === R.sub);
  if (sec) {
    const body = parts.filter((x) => sec[3].includes(titleOf(x))).map((x) => (sec[3].length === 1 ? x.replace(/<h2>[^<]*<\/h2>/, '') : x)).join('');
    return `<header class="ph"><div class="pht"><p class="kick"><a class="lk" href="#ajustes">‹ Ajustes</a></p><h1 class="ts-m">${sec[1]}</h1></div></header><div class="setbody">${body}</div>`;
  }
  const extra = (k) => (k === 'conta' ? (S.user ? esc(S.user.email || S.user.name) : 'Sem login: tudo fica só neste aparelho') : k === 'notion' ? (NT.tasksConn() ? 'Ligada a “' + NT.tasksConn().name + '”' : NT.linked() ? 'Conta conectada · falta escolher o banco' : 'Não conectado') : k === 'notionb' ? (() => { const n = NT.conns().filter((c) => !NT.isTasksConn(c)).length; return NT.linked() ? (n ? n + (n === 1 ? ' banco' : ' bancos') : 'Nenhum') : 'Não conectado'; })() : k === 'agenda' ? (S.cfg.gcal?.on ? 'Conectada' : 'Não conectada') : '');
  return `<header class="ph"><div class="pht"><h1 class="ts-m">Ajustes</h1></div></header>
    ${SET_GROUPS.map(([g, xs]) => `<p class="lab setg">${g}</p><div class="setlist">${xs.map(([k, t, d]) => `<a class="setrow" href="#ajustes/${k}"><span><b>${t}</b><small>${esc(extra(k) || d)}</small></span><i aria-hidden="true">›</i></a>`).join('')}</div>`).join('')}`;
}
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
  const PT = { texto: 'Texto', data: 'Data', numero: 'Número', opcao: 'Opções', check: 'Caixinha', relacao: 'Relação do Notion' };
  const props = S.cfg.props.map((pr) => `<div class="rot prop" data-pr="${pr.id}">${fold('pr:' + pr.id, fsum(esc(pr.name || 'Sem nome'), PT[pr.type] + (pr.type === 'opcao' && pr.options ? ': ' + esc(pr.options) : '')), `<div class="er"><input data-prname value="${esc(pr.name)}" placeholder="Nome" aria-label="Nome da propriedade"><button class="ib sm" data-prdel aria-label="Apagar">×</button></div>
    <select data-prtype aria-label="Tipo">${[['texto', 'Texto'], ['data', 'Data'], ['numero', 'Número'], ['opcao', 'Opções'], ['check', 'Caixinha'], ['relacao', 'Relação do Notion']].map(([v, l]) => `<option value="${v}"${pr.type === v ? ' selected' : ''}>${l}</option>`).join('')}</select>
    ${pr.type === 'opcao' ? `<input data-propts value="${esc(pr.options || '')}" placeholder="opções, separadas, por vírgula" aria-label="Opções">` : ''}
    ${pr.type === 'relacao' ? `<div class="ckr">${NT.conns().length ? `<select data-prconn aria-label="Banco"><option value="">banco do Notion…</option>${NT.conns().map((c) => `<option value="${c.id}"${pr.rconn === c.id ? ' selected' : ''}>${esc(c.name)}</option>`).join('')}</select>
      ${pr.rconn ? `<select data-prcol aria-label="Coluna de relação"><option value="">coluna de relação…</option>${Object.entries(NT.connById(pr.rconn)?.schema || {}).filter(([, ty]) => ty === 'relation').map(([k]) => `<option${pr.rcol === k ? ' selected' : ''}>${esc(k)}</option>`).join('')}</select>` : ''}` : '<span class="muted">Conecte um banco do Notion primeiro.</span>'}
      <span class="muted">Nas tarefas, você escolhe as páginas dessa relação numa lista.</span></div>` : ''}`, !pr.name)}</div>`).join('');
  return `<header class="ph"><div class="pht"><h1 class="ts-m">Ajustes</h1></div></header>
  <section class="set"><h2>Conta</h2>${conta}</section>
  <section class="set"><h2>Aparência</h2>
    <label class="srow"><span>Seu nome</span><input data-name value="${esc(S.cfg.name || '')}" placeholder="Como quer ser chamada" autocomplete="nickname"></label>
    <div class="srow col"><span>Tema</span>${seg('theme', S.cfg.theme || 'claro', [['claro', 'Claro'], ['escuro', 'Escuro'], ['auto', 'Igual ao celular']])}</div>
    <div class="srow col"><span>A semana começa no</span>${seg('ws', S.cfg.weekStart === 1 ? 1 : 0, [[0, 'Domingo'], [1, 'Segunda']])}</div></section>
  <section class="set"><h2>Ao abrir o app</h2><select data-home aria-label="Página inicial">${homeOpts.map(([v, l]) => `<option value="${esc(v)}"${S.cfg.home === v ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select></section>
  ${barSettingsHTML()}
  <section class="set"><h2>Símbolos</h2><p class="muted">Vazado é a fazer; preenchido é feito. Toque no símbolo ou na cor para trocar.</p>${editorRows('cats')}<button class="lk" data-newcat>+ novo símbolo</button></section>
  <section class="set"><h2>Períodos</h2><p class="muted">Trimestres, semestres, férias… Cada período ganha a própria página.</p>${periodosHTML()}<button class="lk" data-plnew>+ nova lista de períodos</button></section>
  <section class="set"><h2>Tarefas recorrentes</h2><p class="muted">Só existe a próxima: quando o dia dela passa, entra a seguinte.</p>${recHTML()}<button class="lk" data-recnew>+ tarefa recorrente</button></section>
  <section class="set"><h2>Rotinas</h2><p class="muted">Uma lista com nome e itens em ordem, que aparece como grade nos dias em que acontece.</p>${rotinasHTML()}<button class="lk" data-rotnew>+ nova rotina</button></section>
  <section class="set"><h2>Hábitos</h2><p class="muted">O que você quer marcar a cada dia. Aparecem numa grade do tipo Hábitos.</p>${editorRows('habits')}<button class="lk" data-newhab>+ novo hábito</button></section>
  <section class="set"><h2>Humor</h2><p class="muted">Os humores da grade de humor, do pior para o melhor (de 2 a 9).</p>${moodsOf().map(([l, c], i) => `<div class="er" data-moodrow="${i}"><button class="swb" data-moodcolor style="background:${c}" aria-label="Cor"></button><input data-moodname value="${esc(l)}" aria-label="Nome do humor ${i + 1}">${i ? `<button class="ib sm" data-moodup aria-label="Subir">↑</button>` : ''}${moodsOf().length > 2 ? '<button class="ib sm" data-mooddel aria-label="Apagar">×</button>' : ''}</div>`).join('')}${moodsOf().length < 9 ? '<button class="lk" data-moodadd>+ humor</button>' : ''}</section>
  <section class="set"><h2>Contadores</h2><p class="muted">Para contar quantas vezes você fez algo. Coloque numa grade do tipo Contador.</p>${editorRows('counters')}<button class="lk" data-newcnt>+ novo contador</button></section>
  <section class="set"><h2>Propriedades das tarefas</h2><p class="muted">Campos extras das tarefas. Data, concluída em, criada em e notas já existem.</p>${props}<button class="lk" data-newprop>+ nova propriedade</button></section>
  <section class="set"><h2>Modelos</h2>
    <p class="lab">Como nasce cada página</p><div class="setlist mini">${[['dia', 'Dia'], ['semana', 'Semana'], ['mes', 'Mês'], ['ano', 'Ano']].map(([k, l]) => `<a class="setrow" href="#modelo/${k}"><span><b>${l}</b></span><i aria-hidden="true">›</i></a>`).join('')}</div>
    <p class="lab">Outros modelos</p>${modelosHTML()}<button class="lk" data-mdnew>+ novo modelo</button>
    <p class="muted">Cada modelo pode valer sozinho em certos dias (ex.: fins de semana). Em qualquer página, toque no lápis: “Aplicar um modelo…” ou “Salvar como modelo…”.</p></section>
  ${notionHTML()}
  <section class="set"><h2>Google Agenda</h2>${gcalHTML()}</section>
  <section class="set"><h2>Notificações</h2>${avisosHTML()}</section>
  <section class="set"><h2>Exportar planilha</h2><p class="muted">Tarefas, textos, hábitos, contadores e humor de um período, em .xlsx (Excel e Google Planilhas).</p><button class="btn" data-xlsx>Exportar planilha…</button></section>
  <section class="set"><h2>Cópia de segurança</h2><div class="chips"><button data-export>Baixar cópia (.json)</button><label class="btn">Restaurar cópia<input type="file" accept="application/json,.json" data-import hidden></label></div></section>
  <section class="set"><h2>Apagar dados</h2><p class="muted">Escolha o que apagar (tarefas, textos, hábitos, humor, contadores) e de quando. Modelos, ajustes e conexões ficam.</p><button class="btn danger" data-wipeitems>Escolher o que apagar…</button></section>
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
  SHEET = { bg, onClose: h.close, redraw };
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

const TYPES = [['carta', 'Carta (envelope)'], ['tarefas', 'Tarefas'], ['lista', 'Lista (to-do, tópicos, números)'], ['texto', 'Texto para escrever'], ['nota', 'Texto fixo'], ['imagem', 'Imagem'], ['mes', 'Calendário do mês'], ['semana', 'Semana'], ['agenda', 'Agenda do dia'], ['habitos', 'Hábitos'], ['contador', 'Contador'], ['humor', 'Humor'], ['resumo', 'Resumo'], ['timer', 'Timer / Pomodoro'], ['relogio', 'Relógio'], ['contagem', 'Contagem regressiva']];
const TYPE_NAME = { carta: 'carta', tarefas: 'tarefas', lista: 'lista', texto: 'texto', nota: 'texto fixo', imagem: 'imagem', mes: 'mês', semana: 'semana', habitos: 'hábitos', contador: 'contador', humor: 'humor', resumo: 'resumo', timer: 'timer', relogio: 'relógio', contagem: 'contagem' };
// ---------------- masterlist (todas as tarefas) ----------------
const ML = { q: '', st: 'afazer', g: 'dia', lim: 300, day: '' };
function mlFilter(it) {
  if (ML.st === 'arq' ? !it.arq : !!it.arq) return false;
  if (ML.st === 'afazer' && it.done) return false;
  if (ML.st === 'feitas' && !it.done) return false;
  if (ML.q && !nrmq(it.text + ' ' + (it.notes || '')).includes(nrmq(ML.q).trim())) return false;
  return true;
}
function mlRow(it) {
  const k = catOf(it.cat), late = !it.done && !!it.due && it.due < today();
  const hp = S.pages[String(it.home || '').split('|')[0]];
  const where = it.rot ? '' : hp?.tiles && hp.kind === 'p' ? pageName(hp) : '';
  return `<li class="it${it.done ? ' done' : ''}${it.done && k.strike ? ' strike' : ''}${it.arq ? ' dim' : ''}" data-src="tarefas|all" data-item="${it.id}">${k.fix ? `<button class="sym fixed" data-open aria-label="${esc(it.text)}">${svg(k.shape, k.color, k.fix === 'cheio', 18)}</button>` : `<button class="sym" data-toggle aria-label="${it.done ? 'Desmarcar' : 'Concluir'}: ${esc(it.text)}">${svg(k.shape, k.color, !!it.done, 18)}</button>`}
    <button class="tx" data-open style="${styleOf(k.b, k.i, k.tcol ? k.color : '')}">${esc(it.text)}${ML.g !== 'dia' && it.day ? `<span class="due">${fmtShort(it.day)}</span>` : ''}${it.due && it.due !== it.day ? `<span class="due${late ? ' late' : ''}">prazo ${fmtShort(it.due)}</span>` : ''}${where ? `<span class="pv">${esc(where)}</span>` : ''}${it.nid ? '<span class="pv nmark" title="No Notion">N</span>' : ''}</button></li>`;
}
function mlDayLabel(k) {
  if (!k) return 'Sem dia';
  const td = today(), d = parse(k);
  const rel = k === td ? 'Hoje' : k === ymd(addDays(parse(td), 1)) ? 'Amanhã' : k === ymd(addDays(parse(td), -1)) ? 'Ontem' : '';
  return `${rel ? rel + ' · ' : ''}${cap(DIAS3[d.getDay()])}, ${d.getDate()} ${MESES[d.getMonth()].slice(0, 3)}${d.getFullYear() !== new Date().getFullYear() ? ' ' + d.getFullYear() : ''}`;
}
function masterHTML() {
  const td = today(), all = S.tasks.filter(mlFilter), common = all.filter((it) => !it.rot), rots = all.filter((it) => it.rot);
  const groups = new Map(), add = (k, lab, it) => { (groups.get(k) || groups.set(k, { lab, xs: [] }).get(k)).xs.push(it); };
  let shown = 0;
  const list = [...common];
  if (ML.g === 'dia') {
    list.sort((a, b) => (a.day ? 0 : 1) - (b.day ? 0 : 1) || (ML.st === 'feitas' ? (b.day || '').localeCompare(a.day || '') : (a.day || '').localeCompare(b.day || '')) || (a.o || 0) - (b.o || 0));
    for (const it of list) { if (shown >= ML.lim) break; shown++; const late = ML.st !== 'feitas' && ML.st !== 'arq' && it.day && it.day < td && !it.done; add(late ? '0late' : it.day ? '1' + it.day : '9', late ? 'Atrasadas' : mlDayLabel(it.day), it); }
  } else if (ML.g === 'simbolo') {
    const ci = new Map(S.cfg.cats.map((c, i) => [c.id, i]));
    list.sort((a, b) => (ci.get(a.cat) ?? 99) - (ci.get(b.cat) ?? 99) || (a.day || 'z').localeCompare(b.day || 'z'));
    for (const it of list) { if (shown >= ML.lim) break; shown++; add(String(ci.get(it.cat) ?? 99).padStart(3, '0'), catOf(it.cat).name, it); }
  } else if (ML.g === 'origem') {
    for (const it of list) { if (shown >= ML.lim) break; shown++; const hp = S.pages[String(it.home || '').split('|')[0]]; const lab = it.rec ? 'Recorrentes' : hp?.kind === 'p' ? pageName(hp) : hp?.tiles ? { d: 'Páginas de dia', w: 'Páginas de semana', m: 'Páginas de mês', y: 'Páginas de ano', r: 'Períodos' }[hp.kind] || 'Outras' : it.nid ? 'Do Notion' : 'Masterlist e calendários'; add(lab, lab, it); }
  } else { list.sort((a, b) => (b.o || 0) - (a.o || 0)); for (const it of list.slice(0, ML.lim)) { shown++; add('x', '', it); } }
  const gs = [...groups.entries()].sort((a, b) => a[0].localeCompare(b[0]));
  // rotinas: uma dobra por rotina, com as ocorrências de hoje em diante (e as atrasadas)
  const byR = new Map(); for (const it of rots) { const r = rotOf(it.rot.r); if (!r) continue; (byR.get(r) || byR.set(r, []).get(r)).push(it); }
  const rotHTML = [...byR.entries()].map(([r, xs]) => {
    const occ = new Map(); for (const it of xs.sort((a, b) => (a.day || a.rot.g).localeCompare(b.day || b.rot.g))) (occ.get(it.rot.g) || occ.set(it.rot.g, []).get(it.rot.g)).push(it);
    const keys = [...occ.keys()].sort(), cur = keys.filter((g) => g >= rtGroup(r, td) || g.startsWith('p')).slice(0, 3), old = keys.filter((g) => !cur.includes(g));
    const gl = (g) => (r.group === 'semana' ? 'Semana de ' + fmtShort(g) : r.group === 'mes' ? cap(MESES[+g.slice(5, 7) - 1]) : r.group?.startsWith('pper:') ? 'Período' : mlDayLabel(g));
    const body = [...cur, ...old.slice(-3)].map((g) => `<p class="lab">${esc(gl(g))}</p><ul class="items">${occ.get(g).map(mlRow).join('')}</ul>`).join('');
    return fold('mlr:' + r.id, fsum('Rotina ' + esc(r.name || ''), `${xs.length} ${xs.length === 1 ? 'tarefa' : 'tarefas'}`), body || '<p class="muted">Nada.</p>', false, 'sub');
  }).join('');
  const total = common.length;
  return `<header class="ph"><div class="pht"><h1 class="ts-m">Tarefas</h1><p class="kick">Masterlist: todas as tarefas, de todas as grades, das rotinas e do Notion</p></div></header>
    <div class="mlnew"><input data-mlnew placeholder="Nova tarefa…" aria-label="Nova tarefa" enterkeyhint="done" autocomplete="off"><input type="date" data-mlday value="${esc(ML.day)}" aria-label="Dia (opcional)"><button class="chipb" data-mladd>adicionar</button></div>
    <div class="mlbar"><input type="search" data-mlq value="${esc(ML.q)}" placeholder="Procurar nas tarefas…" aria-label="Procurar nas tarefas">
      ${seg('mlst', ML.st, [['afazer', 'A fazer'], ['feitas', 'Feitas'], ['todas', 'Todas'], ['arq', 'Arquivadas']])}
      <div class="srow"><span class="muted">Agrupar</span>${seg('mlg', ML.g, [['dia', 'Por dia'], ['simbolo', 'Por símbolo'], ['origem', 'Por origem'], ['nada', 'Sem grupo']])}</div></div>
    ${gs.length ? gs.map(([, g]) => `${g.lab ? `<p class="lab${g.lab === 'Atrasadas' ? ' late' : ''}">${esc(g.lab)} <small>${g.xs.length}</small></p>` : ''}<ul class="items ml">${g.xs.map(mlRow).join('')}</ul>`).join('') : `<p class="muted">${ML.q ? 'Nada encontrado.' : ML.st === 'afazer' ? 'Nenhuma tarefa a fazer. 🎉' : 'Nenhuma tarefa.'}</p>`}
    ${total > shown ? `<button class="lk" data-mlmore>mostrar mais (${total - shown})</button>` : ''}
    ${rotHTML ? `<p class="lab">Rotinas</p>${rotHTML}` : ''}
    <div class="chips mlfoot"><button data-mlx>Exportar planilha (${all.length})</button>${ML.st !== 'arq' && S.tasks.some((it) => it.done && !it.arq) ? '<button data-mlarq>Arquivar as feitas</button>' : ''}${NT.tasksConn() ? '<button data-mlpull>Trazer do Notion…</button><button data-mlsend>Enviar para o Notion…</button>' : ''}</div>
    <p class="muted">Cada grade de Tarefas nas suas páginas é um recorte desta lista. A planilha leva o que está filtrado aqui (busca e “a fazer/feitas”), inclusive as rotinas.</p>`;
}
async function masterClick(b, d) {
  if (d.mlst) { ML.st = d.mlst; ML.lim = 300; render(); return true; }
  if (d.mlg) { ML.g = d.mlg; render(); return true; }
  if ('mlmore' in d) { ML.lim += 300; render(); return true; }
  if ('mlarq' in d) { const list = S.tasks.filter((it) => it.done && !it.arq); if (!list.length) return true; list.forEach((it) => { it.arq = true; sendTask(it); }); saveTasks(); toast(`${list.length} ${list.length === 1 ? 'arquivada' : 'arquivadas'}`, 'desfazer', () => { list.forEach((it) => { it.arq = false; sendTask(it); }); saveTasks(); render(); }); render(); return true; }
  if ('mladd' in d) { mlAdd(); return true; }
  if ('mlpull' in d) { pullSheet({ conn: NT.tasksConn() }); return true; }
  if ('mlsend' in d) { sendSheet({ conn: NT.tasksConn() }); return true; }
  if ('mlx' in d) {
    const { xlsx } = await import('./xlsx.js');
    const list = S.tasks.filter(mlFilter).sort((a, b) => (a.day || '9999').localeCompare(b.day || '9999'));
    const blob = xlsx([{ name: 'Tarefas', rows: taskRows(list) }]), url = URL.createObjectURL(blob), aEl = document.createElement('a');
    aEl.href = url; aEl.download = `ponto-tarefas-${today()}.xlsx`; document.body.appendChild(aEl); aEl.click(); aEl.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000); toast('Planilha baixada'); return true;
  }
  return false;
}
function mlAdd() {
  const el = view.querySelector('[data-mlnew]'), tx = el?.value.trim(); if (!tx) return;
  const day = view.querySelector('[data-mlday]')?.value || '';
  sendTask(newTask({ text: tx, day })); saveTasks();
  el.value = ''; render(true); view.querySelector('[data-mlnew]')?.focus();
}
// ---------------- busca ----------------
let SQ = '';
const nrmq = (x) => String(x || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
function pageHref(p) {
  if (!p) return '';
  if (p.kind === 'd') return '#dia/' + p.key;
  if (p.kind === 'w') return '#semana/' + p.key;
  if (p.kind === 'm') return '#mes/' + p.key;
  if (p.kind === 'y') return '#ano/' + p.key;
  if (p.kind === 'p') return '#f/' + p.id;
  if (p.kind === 'r') { const [l, pid] = String(p.key).split(':'); return '#periodo/' + l + '/' + pid; }
  return '';
}
function searchAll(q) {
  const n = nrmq(q).trim(); if (n.length < 2) return null;
  const tasks = [], texts = [], pages = [];
  const label = (p) => (p.kind === 'rt' ? 'Rotina ' + (rotOf(p.rid)?.name || '') : pageName(p));
  for (const it of S.tasks) if (nrmq(it.text + ' ' + (it.notes || '')).includes(n)) tasks.push({ p: TP, t: TT, it, where: it.rot ? 'Rotina ' + (rotOf(it.rot.r)?.name || '') : it.day ? 'Dia ' + fmtShort(it.day) : 'Sem dia', when: it.due || '' });
  for (const p of Object.values(S.pages)) {
    if (!p || p.del || !p.tiles) continue;
    if (p.kind === 'p' && nrmq(p.title).includes(n)) pages.push(p);
    const walk = (ts) => { for (const t of ts || []) {
      if (t.inner) walk([t.inner]);
      if (t.link) continue;
      for (const it of t.items || []) if (nrmq(it.text + ' ' + (it.notes || '')).includes(n)) tasks.push({ p, t, it, where: label(p), when: it.due || (p.kind === 'd' ? p.key : '') });
      const tx = t.type === 'texto' ? t.text : t.type === 'nota' ? t.note : '';
      if (tx && nrmq(tx).includes(n)) { const i = nrmq(tx).indexOf(n), a = Math.max(0, i - 30); texts.push({ p, t, where: label(p), snip: (a ? '…' : '') + tx.slice(a, i + n.length + 50) + (i + n.length + 50 < tx.length ? '…' : '') }); }
    } };
    walk(p.tiles);
  }
  tasks.sort((a, b) => (a.it.done - b.it.done) || String(b.it.day || b.when).localeCompare(String(a.it.day || a.when)));
  return { tasks, texts, pages };
}
function searchResultsHTML() {
  const r = searchAll(SQ);
  if (!r) return '<p class="muted">Escreva pelo menos duas letras. Procura em tarefas, notas das tarefas, textos e nomes de folhas.</p>';
  const n = r.tasks.length + r.texts.length + r.pages.length;
  if (!n) return `<p class="muted">Nada encontrado para “${esc(SQ)}”.</p>`;
  const hl = (x) => { const s0 = String(x || ''), i = nrmq(s0).indexOf(nrmq(SQ).trim()); return i < 0 ? esc(s0) : esc(s0.slice(0, i)) + '<mark>' + esc(s0.slice(i, i + SQ.trim().length)) + '</mark>' + esc(s0.slice(i + SQ.trim().length)); };
  return `${r.tasks.length ? `<p class="lab">Tarefas (${r.tasks.length})</p><div class="sres">${r.tasks.slice(0, 80).map(({ p, t, it, where, when }) => { const k = catOf(it.cat); return `<button class="sr${it.done ? ' dn' : ''}" data-sres="${p.id}|${t.id}|${it.id}"><span class="sym">${svg(k.shape, k.color, !!it.done, 16)}</span><span class="srt"><b>${hl(it.text)}</b><small>${esc(where)}${when ? ' · prazo ' + fmtShort(when) : ''}</small></span></button>`; }).join('')}</div>` : ''}
    ${r.texts.length ? `<p class="lab">Textos (${r.texts.length})</p><div class="sres">${r.texts.slice(0, 40).map(({ p, t, where, snip }) => `<button class="sr" ${pageHref(p) ? `data-go="${pageHref(p).slice(1)}"` : ''}><span class="srt"><b>${hl(snip)}</b><small>${esc(where)}${t.title ? ' · ' + esc(t.title) : ''}</small></span></button>`).join('')}</div>` : ''}
    ${r.pages.length ? `<p class="lab">Folhas (${r.pages.length})</p><div class="sres">${r.pages.map((p) => `<button class="sr" data-go="f/${p.id}"><span class="srt"><b>${hl(p.title)}</b><small>${esc(S.cfg.books.find((b) => b.sheets.includes(p.id))?.name || 'Folha')}</small></span></button>`).join('')}</div>` : ''}`;
}
function searchView() {
  return `<header class="ph"><div class="pht"><h1 class="ts-m">Buscar</h1></div></header>
    <div class="sbox"><input data-sq2 type="search" value="${esc(SQ)}" placeholder="Procurar em tudo…" aria-label="Procurar" enterkeyhint="search" autocomplete="off"></div>
    <div id="sres">${searchResultsHTML()}</div>`;
}
function pageName(p) {
  if (p.kind === 'p') { const b = S.cfg.books.find((x) => x.sheets.includes(p.id)); return (b ? b.name + ' › ' : '') + (p.title || 'Sem título'); }
  if (p.kind === 'd') { const d = parse(p.key); return `Dia ${d.getDate()}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`; }
  if (p.kind === 'w') { const d = parse(p.key); return `Semana de ${d.getDate()}/${pad(d.getMonth() + 1)}`; }
  if (p.kind === 'm') { const d = parse(p.key + '-01'); return cap(MESES[d.getMonth()]) + ' ' + d.getFullYear(); }
  if (p.kind === 'rt') return 'Rotina ' + (rotOf(p.rid)?.name || '');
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
    const opts = pg.tiles.filter((x) => !x.link && (t.type === 'tarefas' ? x.type === 'tarefas' && !x.rtid : ['lista', 'texto', 'nota', 'imagem', 'contador', 'habitos', 'humor'].includes(x.type)))
      .map((x) => `<option value="${esc(pg.id + '|' + x.id)}"${cur2 === pg.id + '|' + x.id ? ' selected' : ''}>${esc((x.title || TYPE_NAME[x.type]) + ' (' + TYPE_NAME[x.type] + ')')}</option>`).join('');
    return opts ? `<optgroup label="${esc(pageName(pg))}">${opts}</optgroup>` : '';
  }).join('');
}
// seções da folha de ajustes da grade (lembra quais estão abertas entre um toque e outro)
const TS_OPEN = new Set(['conteudo']);
const condArr = (t, key) => (key === 'f' ? ((t.flt ||= {}).more ||= []) : ((t.crules ||= [])[+key.slice(1)].conds ||= []));
const tsec = (k, label, html, hide) => (hide === 'hide' || !String(html).replace(/<!--.*?-->/g, '').trim() ? '' : `<details class="ts" data-ts="${k}"${TS_OPEN.has(k) ? ' open' : ''}><summary>${label}</summary><div class="tsb">${html}</div></details>`);
const TYPE_GROUPS = [['Escrever', ['tarefas', 'lista', 'texto', 'nota', 'imagem', 'carta']], ['Tempo', ['mes', 'semana', 'agenda', 'relogio', 'timer', 'contagem']], ['Acompanhar', ['habitos', 'contador', 'humor', 'resumo']]];
function typeChips(t) {
  const name = Object.fromEntries(TYPES);
  const hasR = (S.cfg.rotinas || []).some((r) => r.v === 2);
  return TYPE_GROUPS.map(([g, vs]) => `<p class="lab">${g}</p><div class="chips types">${vs.filter((v) => name[v] && !(t.isInner && v === 'carta')).map((v) => `<button data-type="${v}" aria-pressed="${t.type === v && !t.rtid}">${name[v]}</button>`).join('')}${g === 'Escrever' && hasR && !t.isInner ? `<button data-type="rotina" aria-pressed="${!!t.rtid}">Rotina</button>` : ''}</div>`).join('');
}
function tileSheet(tid) {
  const p = cur, t = findTile(p, tid);
  if (!t) return;
  if (!t.type || (t.type === 'texto' && !t.text && !t.title)) TS_OPEN.add('tipo');
  if (t.type === 'tarefas' && (filtered(t) || (t.sort && t.sort !== 'manual'))) TS_OPEN.add('filtro');
  const draw = () => `<div class="shh"><h3>Grade</h3><button class="lk" data-close>pronto</button></div>
    ${tsec('tipo', `Tipo: ${t.rtid ? 'Rotina' : (TYPES.find(([v]) => v === t.type) || [, t.type])[1]}`, typeChips(t), t.link && !t.rtid ? 'hide' : '')}
    ${tsec('conteudo', 'Conteúdo', `
    ${t.rtid ? `<p class="lab">Rotina</p><select data-trt aria-label="Rotina">${(S.cfg.rotinas || []).filter((r) => r.v === 2).map((r) => `<option value="${r.id}"${r.id === t.rtid ? ' selected' : ''}>${esc(r.name || 'Rotina sem nome')}</option>`).join('')}</select>
      <p class="lab">Nesta página, mostrar</p>${seg('trday', t.rday || 'todas', [['todas', 'Todas as tarefas'], ['dia', 'Só as do dia'], ['diasem', 'As do dia e as sem dia']])}
      <p class="muted">É a mesma lista nos dias do mesmo grupo (${esc({ dia: 'cada dia', semana: 'semana', mes: 'mês' }[rotOf(t.rtid)?.group || 'dia'] || 'período')}); esta escolha vale só para esta grade. O dia de cada tarefa se escolhe em Ajustes › Rotinas.</p>` : ''}
    ${t.type === 'carta' ? cartaOpts(t) : ''}
    ${t.type === 'resumo' ? `<p class="lab">Período</p>${seg('rper', t.rper || '', [['', 'O da página'], ['dia', 'Dia'], ['semana', 'Semana'], ['mes', 'Mês'], ['ano', 'Ano']])}
      <p class="lab">Mostrar</p><div class="chips">${[['tarefas', 'Tarefas'], ['habitos', 'Hábitos'], ['contadores', 'Contadores'], ['humor', 'Humor']].map(([k, l]) => `<button data-rshow="${k}" aria-pressed="${(t.rshow || {})[k] !== false}">${l}</button>`).join('')}</div>` : ''}
    ${t.type === 'contador' ? `<p class="lab">Mostrar</p>${seg('cper', t.cper || 'sempre', [['dia', 'Do dia'], ['semana', 'Soma da semana'], ['mes', 'Soma do mês'], ['ano', 'Soma do ano'], ['sempre', 'Total']])}
      <p class="muted">Cada +1 fica guardado no dia. Ponha o mesmo contador "do dia" no modelo do dia e "soma da semana" na página da semana.</p>
      <div class="row">${seg('cavg', t.cavg ? 1 : 0, [[0, 'Sem média'], [1, 'Média por dia']])}${seg('chist', t.chist ? 1 : 0, [[0, 'Sem histórico'], [1, 'Histórico']])}</div>` : ''}
    ${t.type === 'contador' && !t.link ? `
      <p class="lab">Contadores nesta grade</p><div class="chips">${(S.cfg.counters || []).map((c) => `<button data-cntt="${c.id}" aria-pressed="${(t.counters || []).includes(c.id)}">${svg(c.shape, c.color, (t.counters || []).includes(c.id), 14)} ${esc(c.name)}</button>`).join('')}</div>
      <div class="row"><input class="grow" data-nc placeholder="Novo contador (ex.: copos de água)" aria-label="Novo contador"><input data-ncg inputmode="numeric" placeholder="meta" aria-label="Meta" style="width:80px;flex:none"><button class="btn" data-newc>Criar</button></div>` : ''}
    ${t.type === 'tarefas' && t.link ? `<p class="muted">Usa a mesma visualização de outra grade (quais tarefas, filtro, estilo). Para mudar, edite a original ou desligue em “Ligar a outra grade”.</p>` : ''}
    ${t.type === 'tarefas' && !t.rtid && !t.link ? (() => { const sc = scopeOf(t, p), kk = isT(p) ? KIND_OF[p.key] || 'd' : p.kind; return `<p class="lab">Quais tarefas</p>${seg('tscope', sc, [['dia', { d: 'Do dia', w: 'Dos dias da semana', m: 'Dos dias do mês', y: 'Dos dias do ano', r: 'Dos dias do período' }[kk] || 'Da semana de hoje'], ['aqui', 'Criadas nesta grade'], ['todas', 'Todas']])}
      <p class="muted">${sc === 'dia' ? `Mostra as tarefas planejadas para ${kk === 'd' ? 'o dia' : 'os dias'} desta página, venham de onde vierem (outras grades, Notion, recorrentes). O que você escreve aqui entra na masterlist já com ${kk === 'd' ? 'este dia' : 'um dia desta página'}.` : sc === 'aqui' ? 'Como uma lista própria: mostra só as tarefas criadas nesta grade. Elas continuam na masterlist e vão para o Notion como as outras.' : 'Mostra a masterlist inteira. Use o filtro para recortar (ex.: só a matéria Cálculo, ou só as atrasadas).'}</p>
      ${sc !== 'aqui' ? srcBlockHTML(t) : ''}`; })() : ''}
    ${t.type === 'tarefas' || t.type === 'lista' ? `<div class="chips"><button data-tbulk>${t.type === 'tarefas' ? 'Mudar todas as tarefas' : 'Mudar todos os itens'} desta grade…</button>${t.type === 'tarefas' ? '<button data-go="tarefas">Abrir a masterlist</button>' : ''}</div>` : ''}
    ${(t.type === 'tarefas' && !t.link) || (t.type === 'lista' && !t.link) ? `<p class="lab">Estilo</p>${t.type === 'tarefas' ? (t.rtid ? '<p class="muted">O estilo da rotina se escolhe em Ajustes › Rotinas.</p>' : seg('ls', t.ls || 'simbolos', [['simbolos', 'Símbolos'], ['check', 'Caixinha']])) : seg('ls', t.ls === 'simbolos' ? 'check' : t.ls || 'check', [['check', 'Caixinha'], ['bullets', 'Marcadores'], ['numeros', 'Números']])}
      ${t.type === 'tarefas' ? `<div class="row">${seg('sdue', t.showDue === false ? 0 : 1, [[1, 'Data ao lado'], [0, 'Sem data ao lado']])}</div>
      ${S.cfg.props.length ? `<p class="lab">Propriedades ao lado da tarefa</p><div class="chips">${S.cfg.props.map((pr) => `<button data-sprop="${pr.id}" aria-pressed="${(t.showProps || []).includes(pr.id)}">${esc(pr.name || 'Sem nome')}</button>`).join('')}</div>` : ''}` : ''}
      ${(t.ls || (t.type === 'tarefas' ? 'simbolos' : 'check')) !== 'simbolos' ? `<div class="row">${seg('lstrike', t.lstrike === false ? 0 : 1, [[1, 'Riscar ao concluir'], [0, 'Não riscar']])}</div>` : '<p class="muted">Cada símbolo segue o que está em Ajustes › Símbolos.</p>'}
      ${t.type === 'lista' ? `<p class="muted">Uma lista comum é só desta grade: não entra na masterlist de tarefas.</p>` : ''}
      ${t.type === 'lista' && NT.linked() ? (() => { const lc = NT.conns().filter((c) => !NT.isTasksConn(c)), c = NT.connFor(t); return `<p class="lab">Notion</p>
        ${lc.length ? `<select data-tndb aria-label="Banco do Notion desta lista"><option value=""${!c ? ' selected' : ''}>Só no app (sem Notion)</option>${lc.map((x) => `<option value="${x.id}"${t.ndb === x.id ? ' selected' : ''}>${esc(x.name)}</option>`).join('')}</select>
        ${c ? `<p class="muted">A lista mostra o que está em “${esc(c.name)}” e atualiza sozinha ao abrir. O que você escreve aqui vai para lá.</p><div class="chips"><button data-tpull>Escolher o que trazer…</button></div>` : '<p class="muted">Ex.: um banco de livros que já li. O banco das tarefas não aparece aqui: as tarefas ficam na masterlist.</p>'}`
          : '<p class="muted">Conecte um banco para listas em Ajustes › Notion (o banco das tarefas não serve para listas).</p>'}`; })() : ''}` : ''}
    ${t.type === 'lista' && !t.link ? `<p class="lab">Mostrar</p>${seg('fst', t.flt?.st || 'todas', [['todas', 'Todos'], ['afazer', 'Não marcados'], ['feitas', 'Marcados']])}<div class="row">${seg('fdl', t.doneLast ? 1 : 0, [[0, 'Marcados no lugar'], [1, 'Marcados no fim']])}</div>` : ''}
    ${t.type === 'tarefas' && !t.link ? `<details class="help" data-ts="filtro"${TS_OPEN.has('filtro') ? ' open' : ''}><summary>Filtro e ordem</summary>
        <p class="lab">Mostrar</p>${seg('fst', t.flt?.st || 'todas', [['todas', 'Todas'], ['afazer', 'A fazer'], ['feitas', 'Feitas']])}
        <p class="lab">Arquivadas</p>${seg('farq', t.flt?.arq || '', [['', 'Esconder'], ['mostrar', 'Mostrar também'], ['so', 'Só as arquivadas']])}
        <p class="lab">Só estes símbolos</p><div class="chips cats">${S.cfg.cats.map((c) => `<button data-fcat="${c.id}" aria-pressed="${!!t.flt?.cats?.includes(c.id)}">${svg(c.shape, c.color, false, 16)} ${esc(c.name)}</button>`).join('')}</div>
        <p class="lab">Prazo</p>${seg('fdue', ['data', 'entre'].includes(t.flt?.due) || /^(pagina|psemana|pmes|pano|pper:|wd)/.test(t.flt?.due || '') ? '-' : t.flt?.due || '', [['', 'Qualquer'], ['com', 'Com data'], ['sem', 'Sem data'], ['hoje', 'Hoje'], ['semana', 'Esta semana'], ['atrasadas', 'Atrasadas']])}
        <p class="lab">Relativo à página que mostra esta lista</p>
        ${seg('fdue', t.flt?.due || '', [['pagina', 'Dia dela'], ['psemana', 'Semana dela'], ['pmes', 'Mês dela'], ['pano', 'Ano dela']])}
        ${PLISTS().length ? `<div class="chips">${PLISTS().map((L) => `<button data-fdue="pper:${L.id}" aria-pressed="${t.flt?.due === 'pper:' + L.id}">Período: ${esc(L.name || 'Períodos')}</button>`).join('')}</div>` : ''}
        <p class="muted">Num modelo, cada página nova mostra o que tem data no dia, semana, mês, ano ou período dela. Ou escolha um dia da semana dela:</p>
        <div class="chips wdc">${WD1.map((l, i) => `<button data-fdue="wd${i}" aria-pressed="${t.flt?.due === 'wd' + i}" aria-label="${WDN[i]}">${l}</button>`).join('')}</div>
        <p class="lab">Datas fixas</p>
        ${seg('fdue', t.flt?.due || '', [['data', 'Uma data'], ['entre', 'Entre duas datas']])}
        ${t.flt?.due === 'data' ? `<label class="f">Data<input type="date" data-fd1 value="${esc(t.flt.d1 || '')}"></label>` : ''}
        ${t.flt?.due === 'entre' ? `<div class="row"><label class="f grow">De<input type="date" data-fd1 value="${esc(t.flt.d1 || '')}"></label><label class="f grow">Até<input type="date" data-fd2 value="${esc(t.flt.d2 || '')}"></label></div>` : ''}
        ${t.flt?.due ? `<p class="lab">Com a data escolhida acima</p>${seg('fdnot', t.flt.dnot ? 1 : 0, [[0, 'Mostrar o que é'], [1, 'Mostrar o que NÃO é']])}` : ''}
        <label class="f">Contém o texto<input data-fq value="${esc(t.flt?.q || '')}" placeholder="ex.: lista"></label>
        ${S.cfg.props.length ? `<p class="lab">Propriedades</p><div class="pflt">${S.cfg.props.map((pr) => pfField(pr, t.flt?.pf?.[pr.id] ?? '')).join('')}</div>
        <p class="muted">O que você adiciona nesta grade já entra com os valores do filtro (símbolo, data e propriedades).</p>` : '<p class="muted">O que você adiciona nesta grade já entra com o símbolo e o prazo do filtro.</p>'}
        <p class="lab">Mais condições (e / ou / não)</p>${condEd(t.flt?.more, 'f')}
        <p class="lab">Ordem</p>${seg('fsort', t.sort || 'manual', [['manual', 'Como entraram'], ['prazo', 'Data'], ['simbolo', 'Símbolo'], ['alfa', 'A–Z'], ['recentes', 'Mais novas']])}
        <div class="row">${seg('fdl', t.doneLast ? 1 : 0, [[0, 'Feitas no lugar'], [1, 'Feitas no fim']])}</div>
        ${filtered(t) ? '<button class="lk" data-fclear>limpar filtro</button>' : ''}
      </details>${colorRulesHTML(t)}` : ''}
    ${t.type === 'relogio' ? `<p class="lab">Relógio</p><div class="row">${seg('clk', t.clk || 'analogico', [['analogico', 'Analógico'], ['digital', 'Digital']])}${seg('sec', t.sec ? 1 : 0, [[0, 'Sem segundos'], [1, 'Com segundos']])}</div>` : ''}
    ${t.type === 'contagem' ? `<div class="row"><label class="f grow">Contar até<input type="date" data-cdate value="${esc(t.date || '')}"></label><label class="f grow">Desde (para a barra de progresso)<input type="date" data-cfrom value="${esc(t.from || '')}"></label></div>` : ''}
    ${t.type === 'nota' ? `<label class="f">Texto fixo<textarea data-note rows="6" placeholder="Escreva aqui. **negrito**, *itálico*, # título, - lista, > citação">${esc(t.note || '')}</textarea></label>
      <div class="row">${seg('quote', t.quote ? 1 : 0, [[0, 'Normal'], [1, 'Citação']])}</div>` : ''}
    ${t.type === 'imagem' ? `<div class="chips"><label class="btn">${S.pages['img-' + t.imgId]?.img ? 'Trocar imagem' : 'Escolher imagem'}<input type="file" accept="image/*" data-timg hidden></label>${S.pages['img-' + t.imgId]?.img ? '<button data-timgdel>Remover</button>' : ''}</div>
      <p class="lab">Encaixe</p>${seg('ifit', t.ifit || 'cover', [['cover', 'Preencher a grade'], ['contain', 'Mostrar inteira']])}
      ${(t.ifit || 'cover') === 'cover' ? `<p class="lab">Foco</p>${seg('ipos', t.ipos || 'center', [['top', 'Em cima'], ['center', 'No meio'], ['bottom', 'Embaixo']])}` : ''}
      <label class="f">Legenda<input data-icap value="${esc(t.cap || '')}" placeholder="opcional"></label>` : ''}
    ${t.type === 'humor' ? `<p class="lab">Mostrar</p>${seg('mper', t.mper || 'mes', [['dia', 'Só o humor do dia'], ['mes', 'Mês'], ['ano', 'Ano em pixels']])}
      <div class="row">${t.mper === 'dia' ? seg('mlab', t.mlab === false ? 0 : 1, [[1, 'Com a data'], [0, 'Sem a data']]) : seg('mpick', t.mpick === false ? 0 : 1, [[1, 'Com os botões de hoje'], [0, 'Só a grade']])}${seg('mleg', (t.mper === 'dia' ? !!t.mleg : t.mleg !== false) ? 1 : 0, [[1, 'Com legenda'], [0, 'Sem legenda']])}</div>
      <p class="muted">Quais humores existem, nomes e cores: Ajustes › Humor.</p>` : ''}
    ${t.type === 'timer' ? `<div class="row"><label class="f grow">Foco (min)<input data-foco inputmode="numeric" value="${esc(t.foco || 25)}"></label><label class="f grow">Pausa (min)<input data-pausa inputmode="numeric" value="${esc(t.pausa || 5)}"></label></div>
      ${(S.cfg.counters || []).length ? `<label class="f">Ao terminar um foco, somar 1 em<select data-tcnt><option value="">nenhum contador</option>${S.cfg.counters.map((c) => `<option value="${c.id}"${t.tcnt === c.id ? ' selected' : ''}>${esc(c.name)}</option>`).join('')}</select></label>` : ''}` : ''}
    ${t.type === 'agenda' ? '<p class="muted">Os eventos do Google Agenda em ordem, com uma linha na hora atual, e as tarefas do dia da página.</p>' : ''}
    ${t.type === 'mes' || t.type === 'semana' || t.type === 'agenda' ? srcBlockHTML(t) + calPick(t) + `<details class="help" data-ts="filtro"${TS_OPEN.has('filtro') ? ' open' : ''}><summary>Filtro${t.flt?.more?.length ? ` (${t.flt.more.length})` : ''}</summary>
      <p class="muted">Além dos tipos acima, o calendário só mostra as tarefas que cumprem estas condições. “Da página” é a página que mostra o calendário.</p>${condEd(t.flt?.more, 'f')}</details>${colorRulesHTML(t)}` : ''}
    ${t.type === 'mes' && PLISTS().length ? `<p class="lab">O que o calendário mostra</p>${seg('plist', t.plist || '', [['', p.kind === 'r' ? 'Este período' : 'O mês'], ...PLISTS().map((L) => [L.id, 'Período: ' + (L.name || 'Períodos')])])}<p class="muted">Com uma lista de períodos, o calendário mostra só os dias do período dessa lista em que a página está (ex.: o semestre do dia).</p>` : ''}
    ${t.type === 'mes' && (p.kind === 'r' || t.plist) ? `<p class="lab">No período</p>${seg('pcal', t.pcal || 'mes', [['mes', 'Mês a mês (só os dias do período)'], ['todos', 'Todos os dias do período']])}` : ''}
    ${t.type === 'mes' || t.type === 'semana' ? `<p class="lab">Ao tocar num dia</p>${seg('calclick', t.calClick === 'dia' ? 'dia' : 'mostrar', [['mostrar', 'Abrir o resumo do dia'], ['dia', 'Ir direto para o dia']])}<p class="muted">O resumo mostra os eventos da agenda e as tarefas daquele dia, com o botão “Ir para o dia”.</p>` : ''}
    ${t.type === 'mes' ? `<details class="help" data-ts="calcores"${TS_OPEN.has('calcores') ? ' open' : ''}><summary>Dias vizinhos e cores dos dias</summary>
      <p class="lab">Dias do mês anterior e do seguinte</p>${seg('adj', t.adj === false ? 0 : 1, [[1, 'Mostrar'], [0, 'Não mostrar']])}
      <p class="muted">Completam as semanas do começo e do fim do mês.${t.plist || p.kind === 'r' ? ' No período, só aparecem os que estão dentro dele.' : ''}</p>
      ${t.adj === false ? '' : `<p class="lab">Cor dos dias vizinhos</p>${swatches('adjc', t.adjc)}`}
      <p class="lab">Cor do sábado</p>${swatches('satc', t.satc)}
      <p class="lab">Cor do domingo</p>${swatches('sunc', t.sunc)}</details>` : ''}
    ${t.type === 'semana' ? `<details class="help" data-ts="calcores"${TS_OPEN.has('calcores') ? ' open' : ''}><summary>Cores do sábado e do domingo</summary><p class="lab">Sábado</p>${swatches('satc', t.satc)}<p class="lab">Domingo</p>${swatches('sunc', t.sunc)}</details>` : ''}
    ${t.type === 'mes' ? `<p class="lab">Em cada dia</p>${seg('calshow', t.calShow || 'simbolos', [['simbolos', 'Símbolos'], ['texto', 'Texto das tarefas'], ['nada', 'Só o número']])}
      <p class="lab">Colorir os dias por</p><select data-calheat aria-label="Colorir dias"><option value="">nada</option><option value="humor"${t.calHeat === 'humor' ? ' selected' : ''}>humor</option>${S.cfg.habits.map((h) => `<option value="${h.id}"${t.calHeat === h.id ? ' selected' : ''}>hábito: ${esc(h.name)}</option>`).join('')}</select>` : ''}
    ${t.type === 'habitos' ? `<div class="row">${seg('hstreak', t.hstreak === false ? 0 : 1, [[1, 'Mostrar sequência'], [0, 'Sem sequência']])}</div>` : ''}
    ${t.type === 'habitos' ? `<p class="lab">Período</p>${seg('per', t.period || 'mes', [['dia', 'Só o dia'], ['semana', 'Semanal'], ['mes', 'Mensal']])}
      ${(t.period || 'mes') === 'mes' ? `<p class="lab">Dias do mês</p>${seg('hweeks', t.hweeks ? 1 : 0, [[0, 'Seguidos, em linha'], [1, 'Por semana (7 por linha)']])}` : ''}
      <p class="lab">Hábitos nesta grade</p><div class="chips">${S.cfg.habits.map((h) => `<button data-habt="${h.id}" aria-pressed="${(t.habits || []).includes(h.id)}">${svg(h.shape, h.color, (t.habits || []).includes(h.id), 14)} ${esc(h.name)}</button>`).join('')}</div>
      <div class="row"><input class="grow" data-nh placeholder="Novo hábito" aria-label="Novo hábito"><button class="btn" data-newh>Criar</button></div>` : ''}
    `)}
    ${tsec('titulo', 'Título e texto', `
    <label class="f">Título ou pergunta<input data-ttl value="${esc(t.title)}" placeholder="Ex.: Pelo que sou grata hoje?"></label>
    <div class="row">${seg('show', t.showTitle ? 1 : 0, [[1, 'Mostrar título'], [0, 'Sem título']])}</div>
    ${t.isInner ? '' : `<p class="lab">Recolher</p>${seg('tog', t.tog ? 1 : 0, [[0, 'Sempre aberta'], [1, 'Pode recolher']])}<p class="muted">${t.tog ? 'Toque no título para recolher a grade e deixar só ele; toque de novo para abrir.' + (t.title ? '' : ' Sem título, aparece o nome do tipo.') : 'Com “Pode recolher”, um toque no título deixa só ele à mostra.'}</p>`}
    ${t.showTitle ? `<div class="row">${seg('tf', t.tf || 'sans', [['sans', 'Normal'], ['serif', '<span class="serif">Serifada</span>']])}</div><div class="row">${seg('tsz', t.tsz || 'm', [['p', 'P'], ['m', 'M'], ['g', 'G']])}<div class="seg"><button data-fmt="tb" aria-pressed="${!!t.tb}"><b>N</b></button><button data-fmt="ti" aria-pressed="${!!t.ti}"><i>I</i></button></div></div>${swatches('tc', t.tc)}` : '<p class="muted">Sem título a grade começa direto no conteúdo. O texto acima vira a dica do campo.</p>'}
    ${t.type === 'texto' || t.type === 'nota' ? `<p class="lab">Aparência do texto</p><div class="row">${seg('xs', t.xs || 'm', [['p', 'P'], ['m', 'M'], ['g', 'G'], ['gg', 'GG']])}${seg('xa', t.xa || 'esq', [['esq', 'Esquerda'], ['centro', 'Centro'], ['dir', 'Direita']])}</div>
      <div class="row">${seg('xf', t.xf || 'sans', [['sans', 'Normal'], ['serif', '<span class="serif">Serifada</span>']])}${t.type === 'texto' ? seg('xl', t.xl || '', [['', 'Liso'], ['pautado', 'Pautado'], ['pontilhado', 'Pontilhado'], ['quadriculado', 'Quadriculado']]) : ''}</div>` : ''}
    ${['lista', 'tarefas', 'texto', 'nota'].includes(t.type) ? `<p class="lab">Texto</p><div class="row"><div class="seg"><button data-fmt="xb" aria-pressed="${!!t.xb}"><b>N</b></button><button data-fmt="xi" aria-pressed="${!!t.xi}"><i>I</i></button></div></div>${swatches('xc', t.xc)}` : ''}
    `)}
    ${tsec('tamanho', 'Tamanho e encaixe', `
    ${fitBox(eff(t, p), p)}
    `)}
    ${tsec('ligar', t.link ? 'Ligada a outra página' : 'Ligar a outra página', `
    <p class="lab">Ligar a uma grade de outra página</p>
    <select data-tlink aria-label="Grade ligada"><option value="">Não ligada (conteúdo próprio)</option>${linkOptions(p, t)}</select>
    <p class="muted">${t.type === 'tarefas' ? (t.link ? 'Usa a mesma visualização da outra grade: mudou lá, muda aqui.' : 'Ligada a outra grade de Tarefas, esta passa a usar a mesma visualização (quais tarefas, filtro e estilo). As tarefas são sempre as mesmas: a masterlist.') : t.link ? 'Esta grade mostra e edita o conteúdo da original: o que mudar aqui muda lá. Tamanho e título continuam desta página.' : 'Ligada, ela mostra a mesma lista, texto ou contador de outra página, e tudo que você muda vale para as duas.'}</p>
    `, t.rtid ? 'hide' : '')}
    ${t.type === 'tarefas' && NT.tasksConn() ? tsec('notion', 'Notion', `
    ${t.type === 'tarefas' && NT.tasksConn() ? `<p class="lab">Notion</p><p class="muted">As tarefas vão para “${esc(NT.tasksConn().name)}”, o banco das tarefas.</p><div class="chips"><button data-tsend>Enviar agora o que esta grade mostra</button></div>${seg('sendbtn', t.sendBtn ? 1 : 0, [[0, 'Sem botão na grade'], [1, 'Botão de enviar na grade']])}<p class="muted">Envia só o que passa pelo filtro desta grade, mesmo com o envio automático desligado.</p>` : ''}
    `) : ''}
    <p class="lab">Grade</p><div class="chips"><button data-dup>Duplicar</button><button class="danger" data-tdel>Apagar</button></div>`;
  setTimeout(() => SHEET?.bg.addEventListener('toggle', (e) => { const k = e.target.dataset?.ts; if (k) e.target.open ? TS_OPEN.add(k) : TS_OPEN.delete(k); }, true), 0);
  openSheet(draw, {
    click(e, redraw) {
      const b = e.target.closest('button');
      if (!b) return;
      const d = b.dataset;
      if (d.envin) {
        if (t.inner && JSON.stringify(t.inner).length > 120 && !confirm('Trocar o que está dentro da carta? O conteúdo atual será apagado.')) return;
        t.inner = initType({ id: uid(), isInner: true, w: 6, h: 0, title: '', showTitle: false, type: d.envin });
      }
      else if ('envlockrm' in d) { if (!LETTER_OPEN.has(t.id)) return toast('Abra a carta primeiro para tirar a senha.'); delete t.lock; toast('Senha tirada'); }
      else if ('envlockset' in d) {
        const pw = SHEET.bg.querySelector('[data-envpw]')?.value || '';
        if (pw.length < 3) return toast('A senha precisa ter pelo menos 3 caracteres.');
        if (t.lock && !LETTER_OPEN.has(t.id)) return toast('Abra a carta primeiro para trocar a senha.');
        const salt = uid();
        hashPw(salt, pw).then((h) => { t.lock = { salt, h }; commit(p); toast('Senha guardada'); if (SHEET) redraw(); });
        return;
      }
      else if (d.sealk) t.sealk = d.sealk;
      else if ('sealpick' in d) return pickSymbol(t.sealc || '#b43a2e', (v) => { t.seals = v; commit(p); tileSheet(tid); });
      else if ('envinner' in d) { if (!LETTER_OPEN.has(t.id) && t.lock) return toast('Abra a carta primeiro.'); return tileSheet(t.inner.id); }
      else if (d.type === 'rotina') { if (t.type === 'lista' && (t.items || []).length && !confirm('Os itens desta lista vão para a masterlist de tarefas. Continuar?')) return; listToTasks(p, t); t.type = 'tarefas'; delete t.link; t.rtid ||= (S.cfg.rotinas || []).find((r) => r.v === 2)?.id; if (!t.title) t.showTitle = true; }
      else if (d.type) {
        if (t.rtid) { delete t.rtid; delete t.rday; delete t.link; }
        if (d.type === 'tarefas' && t.type === 'lista') { if ((t.items || []).length && !confirm('Os itens desta lista viram tarefas na masterlist (e aparecem nesta grade). Continuar?')) return; listToTasks(p, t); t.scope = 'aqui'; }
        if (t.link && (d.type === 'tarefas') !== (t.type === 'tarefas')) delete t.link;
        t.type = d.type;
        if (t.type === 'tarefas') { delete t.items; delete t.from; delete t.ndb; }
        if (t.type === 'carta' && !t.inner) t.inner = initType({ id: uid(), isInner: true, w: 6, h: 0, title: '', showTitle: false, type: 'texto' });
        if (t.type === 'lista') { t.items ||= []; if (!t.ls || t.ls === 'simbolos') t.ls = 'check'; }
        if (t.type === 'texto' && t.text == null) t.text = '';
        if (t.type === 'habitos') { t.habits ||= S.cfg.habits.map((h) => h.id); t.period ||= 'mes'; }
        if (t.type === 'contador') { t.counters ||= (S.cfg.counters || []).map((c) => c.id); t.cper ||= 'sempre'; }
        if (t.type === 'nota' && t.note == null) t.note = t.text || '';
      } else if (d.w) setLay(p, t, 'w', +d.w);
      else if (d.h) setLay(p, t, 'h', +d.h);
      else if (d.ov) setLay(p, t, 'ov', d.ov);
      else if (d.fitw) t.fitW = d.fitw;
      else if (d.falign) setLay(p, t, 'fitAlign', d.falign);
      else if (d.falignh) setLay(p, t, 'fitAlignH', d.falignh);
      else if (d.tsz) t.tsz = d.tsz;
      else if (d.tf) t.tf = d.tf;
      else if (d.ls) t.ls = d.ls;
      else if (d.fst) (t.flt ||= {}).st = d.fst;
      else if (d.fcat) { const f = (t.flt ||= {}); f.cats ||= []; const i = f.cats.indexOf(d.fcat); i >= 0 ? f.cats.splice(i, 1) : f.cats.push(d.fcat); }
      else if (d.fdue != null) (t.flt ||= {}).due = d.fdue;
      else if (d.fsort) t.sort = d.fsort;
      else if (d.fdl) t.doneLast = d.fdl === '1';
      else if ('fclear' in d) t.flt = {};
      else if (d.fdnot) (t.flt ||= {}).dnot = d.fdnot === '1';
      else if (d.xadd) { const a = condArr(t, d.xadd); a.push({ join: 'e', k: 'data', v: a.length ? 'com' : 'psemana' }); }
      else if (d.xdel) { const [k, i] = d.xdel.split('|'); const a = condArr(t, k); a.splice(+i, 1); if (a[0]) delete a[0].join; }
      else if (d.xj) { const [k, i, v] = d.xj.split('|'); condArr(t, k)[+i].join = v; }
      else if (d.xnot) { const [k, i] = d.xnot.split('|'); const c = condArr(t, k)[+i]; c.not = !c.not; }
      else if ('cradd' in d) { const per = PLISTS()[0]; (t.crules ||= []).push({ color: CR_GRAY, sym: true, conds: [{ k: 'data', v: 'com' }, { join: 'e', not: true, k: 'data', v: per ? 'pper:' + per.id : 'psemana' }] }); TS_OPEN.add('cores'); }
      else if (d.crdel) t.crules.splice(+d.crdel, 1);
      else if (d.crup) { const i = +d.crup; [t.crules[i - 1], t.crules[i]] = [t.crules[i], t.crules[i - 1]]; }
      else if (d.crcol) { const [i, c] = d.crcol.split('|'); t.crules[+i].color = c; }
      else if (d.crsym) { const [i, v] = d.crsym.split('|'); t.crules[+i].sym = v === '1'; }
      else if ('tpull' in d) { closeSheet(); return pullSheet({ tile: t, page: p }); }
      else if (d.trday) t.rday = d.trday;
      else if (d.srcl) { if (d.srcl === '1') delete t.srcLists; else t.srcLists = false; }
      else if (d.srcro) {
        const [rid, on] = d.srcro.split('|');
        if (t.srcRot && !t.srcRotIds?.length) t.srcRotIds = (S.cfg.rotinas || []).filter((r) => r.v === 2).map((r) => r.id); // formato antigo (todas) vira a lista
        delete t.srcRot;
        const a = (t.srcRotIds ||= []), i = a.indexOf(rid);
        if (on === '1' && i < 0) a.push(rid); else if (on === '0' && i >= 0) a.splice(i, 1);
        if (!a.length) delete t.srcRotIds;
      }
      else if (d.farq != null) { (t.flt ||= {}).arq = d.farq || undefined; if (!d.farq) delete t.flt.arq; }
      else if (d.tscope) { t.scope = d.tscope; delete t.homeRef; }
      else if (d.tfrom) { if (d.tfrom === 'dias') { if ((t.items || []).length && !confirm('Esta grade tem itens próprios. Eles ficam guardados, mas não aparecem enquanto ela mostrar as tarefas dos dias. Continuar?')) return; t.from = 'dias'; } else delete t.from; }
      else if (d.tog) { t.tog = d.tog === '1'; if (!t.tog) delete t.coll; }
      else if (d.adj) t.adj = d.adj === '1';
      else if (d.tapon) { const c = NT.connFor(t); if (c) { (c.autoPull ||= {}).on = d.tapon === '1'; saveCfg(); if (c.autoPull.on) { toast('Trazer automático ligado'); autoPull(true, c.id); } } }
      else if ('tsend' in d) { closeSheet(); return sendSheet({ tile: t, page: p }); }
      else if ('tbulk' in d) { closeSheet(); return setTimeout(() => bulkSheet(p, t), 30); }
      else if (d.sdue) t.showDue = d.sdue === '1';
      else if (d.sprop) { const a = (t.showProps ||= []); const i = a.indexOf(d.sprop); i >= 0 ? a.splice(i, 1) : a.push(d.sprop); }
      else if (d.pfck) { const [pid, v] = d.pfck.split('|'); ((t.flt ||= {}).pf ||= {})[pid] = v; }
      else if (d.pfload) { const pr = S.cfg.props.find((x) => x.id === d.pfload), rel = pr && relOf(pr); if (rel) NT.relPages(rel.conn, rel.col).then(() => { if (SHEET) redraw(); }).catch((err) => toast('Notion: ' + err.message)); return; }
      else if (d.lstrike) t.lstrike = d.lstrike === '1';
      else if (d.clk) t.clk = d.clk;
      else if (d.sec) t.sec = d.sec === '1';
      else if (d.cper) t.cper = d.cper;
      else if (d.cavg) t.cavg = d.cavg === '1';
      else if (d.quote) t.quote = d.quote === '1';
      else if (d.ifit) t.ifit = d.ifit;
      else if (d.ipos) t.ipos = d.ipos;
      else if (d.mper) t.mper = d.mper;
      else if (d.mlab) t.mlab = d.mlab === '1';
      else if (d.mpick) t.mpick = d.mpick === '1';
      else if (d.mleg) t.mleg = d.mleg === '1';
      else if (d.compact) t.compact = d.compact;
      else if (d.hweeks) t.hweeks = d.hweeks === '1';
      else if (d.sendbtn) t.sendBtn = d.sendbtn === '1';
      else if ('tsend' in d) { sendTile(p, t); return; }
      else if (d.calshow) t.calShow = d.calshow;
      else if (d.calclick) t.calClick = d.calclick;
      else if (d.pcal) t.pcal = d.pcal;
      else if (d.cview) t.cview = d.cview;
      else if (d.ccat) { if (d.ccat === '*') delete t.calCats; else { t.calCats ||= S.cfg.cats.filter((c) => (t.type === 'semana' ? true : c.cal === true)).map((c) => c.id); const i = t.calCats.indexOf(d.ccat); i >= 0 ? t.calCats.splice(i, 1) : t.calCats.push(d.ccat); } }
      else if (d.cgcal) { if (d.cgcal === '*') delete t.gcals; else { t.gcals ||= [...(S.cfg.gcal?.cals || [])]; const i = t.gcals.indexOf(d.cgcal); i >= 0 ? t.gcals.splice(i, 1) : t.gcals.push(d.cgcal); } }
      else if (d.plist != null) t.plist = d.plist || undefined;
      else if (d.hstreak) t.hstreak = d.hstreak === '1';
      else if (d.xs) t.xs = d.xs;
      else if (d.xa) t.xa = d.xa;
      else if (d.xf) t.xf = d.xf;
      else if (d.xl != null) t.xl = d.xl;
      else if ('timgdel' in d) { const pg = S.pages['img-' + t.imgId]; if (pg) { pg.img = ''; savePage(pg); } }
      else if (d.chist) t.chist = d.chist === '1';
      else if (d.rper != null) t.rper = d.rper;
      else if (d.rshow) { t.rshow ||= {}; t.rshow[d.rshow] = t.rshow[d.rshow] === false; }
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
      else if (e.target.matches('[data-sealtxt]')) { t.sealt = e.target.value; commitSoon(p); renderSoon(); }
      else if (e.target.matches('[data-cdate]')) { t.date = e.target.value; commit(p); render(); }
      else if (e.target.matches('[data-note]')) { t.note = e.target.value; commitSoon(p); renderSoon(); }
      else if (e.target.matches('[data-icap]')) { t.cap = e.target.value; commitSoon(p); renderSoon(); }
      else if (e.target.matches('[data-cfrom]')) { t.from = e.target.value; commit(p); render(); }
      else if (e.target.matches('[data-foco]')) { t.foco = e.target.value.replace(/\D/g, '').slice(0, 3); commitSoon(p); renderSoon(); }
      else if (e.target.matches('[data-pausa]')) { t.pausa = e.target.value.replace(/\D/g, '').slice(0, 3); commitSoon(p); renderSoon(); }
      else if (e.target.matches('[data-fq]')) { (t.flt ||= {}).q = e.target.value; commitSoon(p); renderSoon(); }
      else if (e.target.matches('[data-fd1]') || e.target.matches('[data-fd2]')) { if (isDate(e.target.value) || !e.target.value) { (t.flt ||= {})[e.target.matches('[data-fd1]') ? 'd1' : 'd2'] = e.target.value; commitSoon(p); renderSoon(); } }
      else if (e.target.matches('[data-pf]')) { ((t.flt ||= {}).pf ||= {})[e.target.dataset.pf] = e.target.value; commitSoon(p); renderSoon(); }
      else if (e.target.matches('input[data-xv], [data-xd1], [data-xd2]')) {
        const dd = e.target.dataset, at = dd.xv || dd.xd1 || dd.xd2, [k, i] = at.split('|'), c = condArr(t, k)[+i];
        if (!c) return;
        c[dd.xv != null ? 'v' : dd.xd1 != null ? 'd1' : 'd2'] = e.target.value; commitSoon(p); renderSoon();
      }
    },
    async change(e, redraw) {
      if (e.target.matches('[data-timg]') && e.target.files[0]) {
        try { const img = await resizeAny(e.target.files[0]); t.imgId ||= uid(); savePage({ id: 'img-' + t.imgId, kind: 'img', key: t.imgId, img, tiles: [] }); commit(p); render(); redraw(); }
        catch (err) { toast('Não consegui abrir essa imagem'); }
        return;
      }
      if (e.target.matches('[data-tcnt]')) { t.tcnt = e.target.value; commit(p); return; }
      if (e.target.matches('[data-calheat]')) { t.calHeat = e.target.value; commit(p); render(); return; }
      if (e.target.matches('[data-trt]')) { t.rtid = e.target.value; commit(p); render(); redraw(); return; }
      if (e.target.matches('select[data-xk], select[data-xv], select[data-xop]')) {
        const dd = e.target.dataset, [k, i] = (dd.xk || dd.xv || dd.xop).split('|'), c = condArr(t, k)[+i];
        if (!c) return;
        if (dd.xk != null) { c.k = e.target.value; delete c.v; delete c.op; delete c.d1; delete c.d2; if (DATE_K[c.k]) c.v = 'com'; if (c.k === 'simbolo') c.v = S.cfg.cats[0]?.id; if (c.k === 'estado') c.v = 'afazer'; }
        else if (dd.xop != null) { c.op = e.target.value; if (c.op !== 'igual') delete c.v; }
        else c.v = e.target.value;
        commit(p); render(); redraw(); return;
      }
      if (e.target.matches('[data-tlink]') && t.type === 'tarefas') { // tarefas: liga só a visualização
        const v = e.target.value, s2 = src(t);
        if (!v) { if (s2) { const c = clone(s2.t); delete c.id; delete c.link; Object.assign(t, c); if ((c.scope || scopeOf(c, s2.p)) === 'aqui' && !c.homeRef) t.homeRef = HOME(s2.p, s2.t); } delete t.link; }
        else { const [pg, tile2] = v.split('|'); t.link = { pg, tile: tile2 }; }
        commit(p); render(); redraw(); return;
      }
      if (e.target.matches('[data-tlink]')) {
        const v = e.target.value;
        if (!v) { const s2 = src(t); if (s2 && confirm('Desligar? Esta grade fica com uma cópia do conteúdo atual.')) { const c = clone(s2.t); Object.assign(t, { type: c.type, items: (c.items || []).map((x) => ({ ...x, id: uid(), nid: '' })), text: c.text, counters: c.counters, cper: c.cper, habits: c.habits, period: c.period, ls: c.ls }); } delete t.link; }
        else { const [pg, tile2] = v.split('|'); t.link = { pg, tile: tile2 }; const s2 = src(t); if (s2) { t.type = s2.t.type; if (!t.title) t.title = s2.t.title; } }
        commit(p); render(); redraw(); return;
      }
      if (e.target.matches('[data-tndb]')) {
        t.ndb = e.target.value;
        const twin = t.ndb && Object.values(S.pages).flatMap((q) => (q?.tiles || []).filter((u) => u !== t && u.type === 'lista' && u.ndb === t.ndb))[0];
        if (twin) { t.items = clone(twin.items || []); toast('Esta lista agora mostra o mesmo que as outras ligadas a esse banco'); }
        commit(p);
        if (NT.connFor(t) && !isT(p)) { delete LIST_PULLED[t.id]; listAutoPull(p, t, true); }
        redraw();
      }
    },
  });
}

/** Tamanho e encaixe da grade, num bloco só. */
const WIDGETS = ['habitos', 'humor', 'contador'];
/** Só estes têm versão reduzida: hábitos "só o dia", humor "só o dia" e contadores. */
const hasCompact = (t) => (t.type === 'habitos' && t.period === 'dia') || (t.type === 'humor' && t.mper === 'dia') || t.type === 'contador';
const W_LABEL = { 1: '1/6', 2: '1/3', 3: '1/2', 4: '2/3', 5: '5/6', 6: 'a largura toda' };
const W12 = { 1: '1/12', 2: '1/6', 3: '1/4', 4: '1/3', 6: 'metade', 8: '2/3', 9: '3/4', 10: '5/6', 12: 'a largura toda' };
function fitBox(t, p) {
  const cm = customLay(p), m = MODE();
  const fw = t.fitW || 'quebra', ov = t.ov || 'rola', va = t.fitAlign || 'topo', ha = t.fitAlignH || 'esq', h = t.h || 0;
  const row = (l, html) => `<div class="fitrow"><span class="fitl">${l}</span>${html}</div>`;
  const said = [
    `Ocupa ${cm ? W12[t.w || 12] || t.w + '/12' : W_LABEL[t.w || 6]}${h ? ` e tem altura ${({ 2: 'P', 3: 'M', 5: 'G', 8: 'GG' })[h] || h + ' linhas'}` : ' e cresce para baixo conforme o conteúdo'}.`,
    { quebra: 'Na largura, o conteúdo se espalha e se reorganiza para ocupar o espaço.', encolhe: 'Se for largo demais, tudo diminui junto até caber.', rola: 'Se for largo demais, dá para rolar para o lado.' }[fw],
    h ? { cresce: 'Se passar da altura, a grade cresce.', encolhe: 'Se passar da altura, tudo diminui junto até caber.', rola: 'Se passar da altura, dá para rolar dentro dela.', ampliar: 'Se passar da altura, aparece um botão para abrir a grade inteira.' }[ov] : '',
    hasCompact(t) ? { auto: 'Se faltar espaço, vira a versão reduzida (só o essencial, ex.: só os símbolos).', sim: 'Sempre na versão reduzida (só o essencial).', nao: 'Nunca usa a versão reduzida.' }[t.compact || 'auto'] : '',
    va === 'centro' || ha === 'centro' ? `Conteúdo ${va === 'centro' && ha === 'centro' ? 'bem no meio' : va === 'centro' ? 'centralizado na altura' : 'centralizado na largura'}.` : '',
  ].filter(Boolean).join(' ');
  return `<div class="fitbox">
    ${m !== 'port' ? `<p class="fitmode">${cm ? `Tamanho e posição só no ${MODE_PT[m]}` : `Tamanho no celular em pé (no ${MODE_PT[m]} o app arruma sozinho)`}</p>` : ''}
    <p class="lab">Tamanho</p>
    ${row('Largura', cm ? seg('w', t.w || 12, [[2, '1/6'], [3, '1/4'], [4, '1/3'], [6, '1/2'], [8, '2/3'], [9, '3/4'], [12, 'Toda']]) : seg('w', t.w || 6, [[1, '1/6'], [2, '1/3'], [3, '1/2'], [4, '2/3'], [5, '5/6'], [6, 'Toda']]))}
    ${row('Altura', seg('h', h, [[0, 'Auto'], [2, 'P'], [3, 'M'], [5, 'G'], [8, 'GG']]))}
    <p class="lab">Se o conteúdo não couber</p>
    ${row('Na largura', seg('fitw', fw, [['quebra', 'Espalhar'], ['encolhe', 'Diminuir'], ['rola', 'Rolar ↔']]))}
    ${h ? row('Na altura', seg('ov', ov, [['cresce', 'Crescer'], ['encolhe', 'Diminuir'], ['rola', 'Rolar ↕'], ['ampliar', 'Abrir']])) : ''}
    ${hasCompact(t) ? row('Versão reduzida', seg('compact', t.compact || 'auto', [['auto', 'Se faltar'], ['sim', 'Sempre'], ['nao', 'Nunca']])) : ''}
    <p class="lab">Posição do conteúdo</p>
    ${row('Na altura', seg('falign', va, [['topo', 'Em cima'], ['centro', 'No meio']]))}
    ${row('Na largura', seg('falignh', ha, [['esq', 'À esquerda'], ['centro', 'No meio']]))}
    <p class="fitsum">${said}</p>
    <p class="muted">No lápis, arraste a borda direita, a de baixo ou o canto para mudar o tamanho e alinhar com as outras grades; a alça ⠿ muda a grade de lugar.</p>
  </div>`;
}
/** Editor de condições (filtros e regras de cor). key: 'f' = filtro da grade, 'r0', 'r1'… = regras de cor. */
const CK_FIELDS = () => [['dia', 'Dia'], ['data', 'Prazo'], ['concl', 'Concluída em'], ['criada', 'Criada em'], ['estado', 'Estado'], ['arq', 'Arquivo'], ['simbolo', 'Símbolo'], ['texto', 'Texto'], ...S.cfg.props.map((pr) => ['p:' + pr.id, pr.name || 'Sem nome'])];
const CK_DATES = (k) => [['com', k === 'data' ? 'tem data' : 'preenchida'], ['sem', 'vazia'], ['hoje', 'hoje'], ['semana', 'esta semana'], ...(k === 'data' ? [['atrasadas', 'atrasada']] : []),
  ['pagina', 'no dia da página'], ['psemana', 'na semana da página'], ['pmes', 'no mês da página'], ['pano', 'no ano da página'],
  ...PLISTS().map((L) => ['pper:' + L.id, 'no período da página (' + (L.name || 'Períodos') + ')']),
  ...WDN.map((n, i) => ['wd' + i, n + ' da semana da página']), ['antes', 'antes do dia da página'], ['depois', 'depois do dia da página'], ['data', 'numa data…'], ['entre', 'entre duas datas…']];
const opts = (list, v) => list.map(([a, b]) => `<option value="${esc(a)}"${String(a) === String(v ?? '') ? ' selected' : ''}>${esc(b)}</option>`).join('');
function condVal(c, key, i) {
  const at = `${key}|${i}`;
  if (DATE_K[c.k]) return `<select data-xv="${at}" aria-label="Quando">${opts(CK_DATES(c.k), c.v || 'com')}</select>
    ${c.v === 'data' ? `<input type="date" data-xd1="${at}" value="${esc(c.d1 || '')}" aria-label="Data">` : ''}
    ${c.v === 'entre' ? `<div class="row"><input class="grow" type="date" data-xd1="${at}" value="${esc(c.d1 || '')}" aria-label="De"><input class="grow" type="date" data-xd2="${at}" value="${esc(c.d2 || '')}" aria-label="Até"></div>` : ''}`;
  if (c.k === 'arq') return `<select data-xv="${at}" aria-label="Arquivo">${opts([['1', 'arquivada'], ['0', 'não arquivada']], c.v || '1')}</select>`;
  if (c.k === 'estado') return `<select data-xv="${at}" aria-label="Estado">${opts([['afazer', 'a fazer'], ['feitas', 'feita']], c.v || 'afazer')}</select>`;
  if (c.k === 'simbolo') return `<select data-xv="${at}" aria-label="Símbolo">${opts(S.cfg.cats.map((x) => [x.id, x.name]), c.v || S.cfg.cats[0]?.id)}</select>`;
  if (c.k === 'texto') return `<input data-xv="${at}" value="${esc(c.v || '')}" placeholder="contém…" aria-label="Contém o texto">`;
  const pr = S.cfg.props.find((y) => 'p:' + y.id === c.k);
  if (!pr) return '';
  if (pr.type === 'check') return `<select data-xv="${at}" aria-label="${esc(pr.name)}">${opts([['1', 'marcada'], ['0', 'desmarcada']], c.v || '1')}</select>`;
  const op = c.op || 'tem';
  let inp = '';
  if (op === 'igual') {
    if (pr.type === 'opcao') inp = `<select data-xv="${at}"><option value="">escolha…</option>${opts(String(pr.options || '').split(',').map((o) => o.trim()).filter(Boolean).map((o) => [o, o]), c.v)}</select>`;
    else inp = `<input data-xv="${at}"${pr.type === 'data' ? ' type="date"' : pr.type === 'numero' ? ' type="number" inputmode="decimal"' : ''} value="${esc(c.v || '')}" placeholder="${pr.type === 'texto' ? 'contém…' : 'valor'}" aria-label="Valor">`;
  }
  return `<select data-xop="${at}" aria-label="Como">${opts([['tem', 'preenchida'], ['vazia', 'vazia'], ['igual', pr.type === 'texto' ? 'contém…' : 'é igual a…']], op)}</select>${inp}`;
}
function condEd(cs, key, addLabel = '+ condição') {
  const rows = (cs || []).map((c, i) => `${i ? `<div class="cjoin">${seg('xj', `${key}|${i}|${c.join || 'e'}`, [[`${key}|${i}|e`, 'e'], [`${key}|${i}|ou`, 'ou']])}</div>` : ''}
    <div class="cond xc${i && c.join === 'ou' ? ' ou' : ''}"><div class="xch"><button class="notb" data-xnot="${key}|${i}" aria-pressed="${!!c.not}" aria-label="Inverter (não)">não</button><select data-xk="${key}|${i}" aria-label="Campo">${opts(CK_FIELDS(), c.k)}</select><button class="ib sm" data-xdel="${key}|${i}" aria-label="Tirar condição">×</button></div>
    <div class="xcv">${condVal(c, key, i)}</div></div>`).join('');
  return `${rows}<button class="lk" data-xadd="${key}">${addLabel}</button>${(cs || []).length > 1 ? '<p class="muted">Condições ligadas por “e” valem juntas; “ou” começa outra alternativa. “não” inverte a condição.</p>' : ''}`;
}
/** Regras de cor por condição (listas e calendários). */
/** "O que aparece aqui": as fontes de uma visualização. */
function srcBlockHTML(t) {
  const rs = (S.cfg.rotinas || []).filter((r) => r.v === 2);
  const rtog = (r) => { const on = rotOk(t, r.id); return `<div class="trow"><span><b>Rotina ${esc(r.name || 'sem nome')}</b>${on ? `<small>${t.type === 'tarefas' ? 'As com dia, no dia delas; as sem dia, nas páginas de semana, mês ou período.' : 'Só as tarefas que têm dia.'}</small>` : ''}</span><button class="tsw" role="switch" aria-checked="${on}" aria-label="Rotina ${esc(r.name || '')}" data-srcro="${r.id}|${on ? 0 : 1}"><i></i></button></div>`; };
  return `<p class="lab">O que aparece aqui</p>
    ${tog('srcl', srcLists(t), 'Tarefas comuns', 'Todas as que não são de rotina')}
    ${rs.map(rtog).join('')}`;
}
function colorRulesHTML(t) {
  const rs = t.crules || [];
  const sw = (ri, cur) => `<div class="sws">${[[CR_GRAY, 'Cinza claro'], ...COLORS].map(([c, n]) => `<button class="sw" style="background:${c}" data-crcol="${ri}|${c}" aria-pressed="${(cur || CR_GRAY) === c}" aria-label="${n}"></button>`).join('')}</div>`;
  return `<details class="help" data-ts="cores"${TS_OPEN.has('cores') ? ' open' : ''}><summary>Cores por condição${rs.length ? ` (${rs.length})` : ''}</summary>
    <p class="muted">Pinta de outra cor o que cumpre a condição. Ex.: tarefas de fora do período da página em cinza. Se mais de uma regra servir, vale a de cima.</p>
    ${rs.map((r, ri) => `<div class="crule"><div class="row"><b class="grow">Regra ${ri + 1}</b>${ri ? `<button class="ib sm" data-crup="${ri}" aria-label="Subir">↑</button>` : ''}<button class="lk danger" data-crdel="${ri}">apagar</button></div>
      ${sw(ri, r.color)}${seg('crsym', `${ri}|${r.sym ? 1 : 0}`, [[`${ri}|0`, 'Só o texto'], [`${ri}|1`, 'Texto e símbolo']])}
      <p class="lab">Quando</p>${condEd(r.conds, 'r' + ri)}</div>`).join('')}
    <button class="lk" data-cradd>+ regra de cor</button></details>`;
}
/** Campo de filtro para uma propriedade. */
function pfField(pr, v) {
  const name = esc(pr.name || 'Sem nome');
  if (pr.type === 'check') return `<div class="pfr"><span>${name}</span>${seg('pfck', `${pr.id}|${v}`, [[`${pr.id}|`, 'Qualquer'], [`${pr.id}|1`, 'Marcada'], [`${pr.id}|0`, 'Desmarcada']])}</div>`;
  const rel = relOf(pr);
  if (rel) {
    const pages = NT.relCached(rel.conn, rel.col);
    if (!pages) return `<div class="pfr"><span>${name}</span><button class="lk" data-pfload="${pr.id}">carregar páginas do Notion</button></div>`;
    return `<label class="pfr"><span>${name}</span><select data-pf="${pr.id}"><option value="">Qualquer</option>${pages.map((x) => `<option value="${x.id}"${x.id === v ? ' selected' : ''}>${esc(x.title)}</option>`).join('')}</select></label>`;
  }
  if (pr.type === 'opcao') return `<label class="pfr"><span>${name}</span><select data-pf="${pr.id}"><option value="">Qualquer</option>${String(pr.options || '').split(',').map((o) => o.trim()).filter(Boolean).map((o) => `<option${o === v ? ' selected' : ''}>${esc(o)}</option>`).join('')}</select></label>`;
  if (pr.type === 'data') return `<label class="pfr"><span>${name}</span><input type="date" data-pf="${pr.id}" value="${esc(v)}"></label>`;
  if (pr.type === 'numero') return `<label class="pfr"><span>${name}</span><input type="number" inputmode="decimal" data-pf="${pr.id}" value="${esc(v)}" placeholder="igual a"></label>`;
  return `<label class="pfr"><span>${name}</span><input data-pf="${pr.id}" value="${esc(v)}" placeholder="contém"></label>`;
}
/** Propriedade ligada a uma coluna de relação do Notion: {conn, col}. */
function relOf(pr) {
  if (pr.type === 'relacao' && pr.rconn && pr.rcol) { const c = NT.connById(pr.rconn); return c ? { conn: c, col: pr.rcol } : null; }
  for (const c of NT.conns()) { const m = (c.map || []).find((x) => x.f === 'p:' + pr.id && c.schema?.[x.prop] === 'relation'); if (m) return { conn: c, col: m.prop }; }
  return null;
}
// ---------------- mudar todas de uma vez ----------------
/** As tarefas que uma grade de lista mostra agora (respeita o filtro), já com a página e a grade onde cada uma mora. */
function bulkTargets(p, t) {
  if (t.type === 'tarefas') return visibleItems({ ...viewOf(t), items: tasksFor(t, p) }, p).map((it) => ({ P: TP, T: TT, it }));
  const L = tgt(p, t);
  return visibleItems(L.t, p).map((it) => ({ P: L.p, T: L.t, it }));
}
/** Grade desta página que mostra a tarefa (para "mudar todas desta lista" a partir da folha da tarefa). */

function bulkSheet(p, t) {
  const tk = t.type === 'tarefas', props = tk ? S.cfg.props.filter((pr) => !relOf(pr)) : [];
  let what = tk ? 'arq' : 'done', val = '1';
  const valUI = () => {
    if (what === 'done') return seg('bkv', val, [['1', 'Feitas'], ['0', 'A fazer']]);
    if (what === 'arq') return seg('bkv', val, [['1', 'Arquivar'], ['0', 'Desarquivar']]);
    if (what === 'cat') return `<div class="chips cats">${S.cfg.cats.map((c) => `<button data-bkcat="${c.id}" aria-pressed="${c.id === val}">${svg(c.shape, c.color, false, 16)} ${esc(c.name)}</button>`).join('')}</div>`;
    const pr = S.cfg.props.find((x) => 'p:' + x.id === what); if (!pr) return '';
    if (pr.type === 'check') return seg('bkv', val, [['1', 'Marcar'], ['0', 'Desmarcar']]);
    if (pr.type === 'opcao') return `<div class="chips">${['', ...String(pr.options || '').split(',').map((o) => o.trim()).filter(Boolean)].map((o) => `<button data-bkopt="${esc(o)}" aria-pressed="${o === val}">${o ? esc(o) : 'vazio'}</button>`).join('')}</div>`;
    return `<input data-bkin type="${pr.type === 'data' ? 'date' : pr.type === 'numero' ? 'number' : 'text'}" value="${esc(val === '1' ? '' : val)}" placeholder="vazio apaga o valor" aria-label="Valor">`;
  };
  const draw = () => {
    const n = bulkTargets(p, t).length;
    return `<div class="shh"><h3>Mudar todas de uma vez</h3><button class="lk" data-close>fechar</button></div>
      <p class="muted">Vale para ${n === 1 ? 'a' : 'as'} ${n} ${n === 1 ? 'tarefa' : 'tarefas'} que ${esc(t.title ? '“' + t.title + '”' : 'esta grade')} mostra agora${t.flt && Object.keys(t.flt).length ? ' (com o filtro dela)' : ''}.</p>
      <p class="lab">O que mudar</p><div class="chips">${tk ? `<button data-bkw="arq" aria-pressed="${what === 'arq'}">Arquivo</button>` : ''}${props.map((pr) => `<button data-bkw="p:${pr.id}" aria-pressed="${what === 'p:' + pr.id}">${esc(pr.name || 'Sem nome')}</button>`).join('')}<button data-bkw="done" aria-pressed="${what === 'done'}">${tk ? 'Feita' : 'Marcado'}</button>${tk ? `<button data-bkw="cat" aria-pressed="${what === 'cat'}">Símbolo</button>` : ''}</div>
      <p class="lab">Para</p>${valUI()}
      <button class="btn prim wide" data-bkgo${n ? '' : ' disabled'}>Aplicar a ${n} ${n === 1 ? 'tarefa' : 'tarefas'}</button>
      ${NT.ready() ? '<p class="muted">As que estão no Notion são atualizadas lá também.</p>' : ''}`;
  };
  const apply = () => {
    const xs = bulkTargets(p, t), pages = new Set(), pr = S.cfg.props.find((x) => 'p:' + x.id === what);
    for (const { P, T, it } of xs) {
      if (what === 'done') { if (catOf(it.cat).fix) continue; it.done = val === '1'; it.doneAt = it.done ? it.doneAt || today() : ''; }
      else if (what === 'arq') it.arq = val === '1';
      else if (what === 'cat') { if (!val) continue; it.cat = val; }
      else if (pr) { it.props ||= {}; it.props[pr.id] = pr.type === 'check' ? val === '1' : pr.type === 'numero' && val !== '' ? +val : val; }
      pages.add(P); if (notionOk(P)) NT.queueItem(P.id, T.id, it.id);
    }
    pages.forEach((P) => commit(P)); NT.kick?.(100);
    toast(`${xs.length} ${xs.length === 1 ? 'tarefa mudada' : 'tarefas mudadas'}`);
  };
  openSheet(draw, {
    click(e, redraw) {
      const d = e.target.closest('button')?.dataset; if (!d) return;
      if (d.bkw) { what = d.bkw; const q = S.cfg.props.find((x) => 'p:' + x.id === what); val = what === 'cat' ? S.cfg.cats[0]?.id : q && q.type !== 'check' ? '' : '1'; redraw(); }
      else if (d.bkv != null) { val = String(d.bkv); redraw(); }
      else if (d.bkcat) { val = d.bkcat; redraw(); }
      else if (d.bkopt != null) { val = d.bkopt; redraw(); }
      else if ('bkgo' in d) { apply(); closeSheet(); render(); }
    },
    input(e) { if ('bkin' in e.target.dataset) val = e.target.value; },
  });
}
function itemSheet(p, tid, iid) {
  const t = findTile(p, tid), it = t?.items.find((x) => x.id === iid);
  if (!t || !it) return;
  const before = JSON.stringify(it);
  it.props ||= {};
  let relOpen = null, relQ = '';
  const relData = {};
  const relList = (pid) => relData[pid] || (() => { const pr = S.cfg.props.find((x) => x.id === pid), rel = pr && relOf(pr); return rel ? NT.relCached(rel.conn, rel.col) : null; })();
  const propField = (pr) => {
    const v = it.props[pr.id] ?? '';
    const rel = relOf(pr);
    if (rel) {
      const ids = it.relIds?.[pr.id] || [];
      const chips = ids.length ? ids.map((id) => `<span class="relc">${esc(NT.relTitle(id) || (it.props[pr.id] || '').split(', ')[ids.indexOf(id)] || 'página')}<button data-relpick="${pr.id}|${id}" aria-label="Tirar">×</button></span>`).join('') : '<span class="muted">nenhuma</span>';
      let list = '';
      if (relOpen === pr.id) {
        const pages = relList(pr.id);
        list = pages ? `<div class="relbox"><input data-relq value="${esc(relQ)}" placeholder="Procurar página" aria-label="Procurar página"><div class="rellist">${pages.filter((x) => !relQ || x.title.toLowerCase().includes(relQ.toLowerCase())).slice(0, 80).map((x) => `<button data-relpick="${pr.id}|${x.id}" aria-pressed="${ids.includes(x.id)}">${esc(x.title)}</button>`).join('') || '<span class="muted">Nenhuma página. Se acabou de criar a relação no Notion, toque em “Atualizar colunas” no banco, nos Ajustes.</span>'}</div></div>` : '<p class="muted">Carregando páginas…</p>';
      }
      return `<span class="relf">${chips}<button class="lk" data-relopen="${pr.id}">${relOpen === pr.id ? 'fechar' : 'escolher'}</button></span>${list}`;
    }
    if (pr.type === 'data') return `<input type="date" data-prop="${pr.id}" value="${esc(v)}">`;
    if (pr.type === 'numero') return `<input type="number" inputmode="decimal" data-prop="${pr.id}" value="${esc(v)}">`;
    if (pr.type === 'check') return `<input type="checkbox" data-prop="${pr.id}" ${v ? 'checked' : ''}>`;
    if (pr.type === 'opcao') return `<select data-prop="${pr.id}"><option value=""></option>${String(pr.options || '').split(',').map((o) => o.trim()).filter(Boolean).map((o) => `<option${o === v ? ' selected' : ''}>${esc(o)}</option>`).join('')}</select>`;
    return `<input data-prop="${pr.id}" value="${esc(v)}">`;
  };
  const tk = p.kind === 'tk', from = OPEN_FROM, rr = it.rot && rotOf(it.rot.r);
  const draw = () => {
    const k = catOf(it.cat);
    return `<div class="shh">${k.fix ? `<span class="sym big">${svg(k.shape, k.color, k.fix === 'cheio', 26)}</span>` : `<button class="sym big" data-done aria-label="${it.done ? 'Desmarcar' : 'Concluir'}">${svg(k.shape, k.color, it.done, 26)}</button>`}<button class="lk" data-close>pronto</button></div>
    <textarea class="ta big" data-itext rows="1" aria-label="Texto">${esc(it.text)}</textarea>
    ${tk ? `<div class="chips cats">${S.cfg.cats.map((c) => `<button data-icat="${c.id}" aria-pressed="${c.id === it.cat}">${svg(c.shape, c.color, false, 16)} ${esc(c.name)}</button>`).join('')}</div>` : ''}
    ${rr ? `<p class="muted">Da rotina <b>${esc(rr.name || '')}</b>.</p>` : ''}
    ${tk && it.arq ? '<p class="muted">Arquivada: não aparece nas grades nem nos calendários (só na masterlist, em “Arquivadas”).</p>' : ''}
    <div class="props">
      ${tk ? `<label>Dia<input type="date" data-day value="${esc(it.day || '')}"></label>` : ''}
      ${tk ? `<label>Arquivo<input type="checkbox" data-iarq ${it.arq ? 'checked' : ''}></label>` : ''}
      <label>${tk ? 'Prazo' : 'Data'}<input type="date" data-due value="${esc(it.due || '')}"></label>
      ${it.done || it.doneAt ? `<label>Concluída em<input type="date" data-doneat value="${esc(it.doneAt || '')}"></label>` : ''}
      ${it.created ? `<label>Criada em<span>${fmtLong(it.created)}</span></label>` : ''}
      ${tk ? S.cfg.props.map((pr) => `<label>${esc(pr.name || 'Sem nome')}${propField(pr)}</label>`).join('') : ''}
    </div>
    ${tk ? '<p class="muted pdhelp"><b>Dia</b>: em que dia ela aparece no diário. <b>Prazo</b>: até quando precisa ficar pronta.</p>' : ''}
    <label class="f">Notas<textarea class="ta" data-notes rows="2">${esc(it.notes || '')}</textarea></label>
    ${it.np && Object.keys(it.np).length ? `<details class="help npv"><summary>No Notion (da última vez que trouxe)</summary><div class="props">${Object.entries(it.np).map(([k, v]) => `<label>${esc(k)}<span>${esc(v || '—')}</span></label>`).join('')}</div></details>` : ''}
    <p class="muted">${tk ? (NT.tasksConn() ? (it.nid ? 'No Notion ✓' : NT.sendsTask(it) ? 'Vai para o Notion' : '') : '') : NT.connFor(t) ? (it.nid ? 'No Notion ✓' : 'Vai para o Notion') : ''}</p>
    ${GC.linked() && !isT(p) ? `<div class="chips"><button data-gsend>${it.gev ? '<i class="gdot" style="background:#4a7"></i>Ver evento no Google Agenda' : 'Enviar para o Google Agenda…'}</button></div>` : ''}
    <div class="chips">${tk && !it.rot ? `<button data-mig>${it.day && it.day >= today() ? 'Levar para o dia seguinte' : 'Levar para amanhã'}</button>` : ''}${from || !tk ? '<button data-ibulk>Mudar todas desta lista…</button>' : ''}<button class="danger" data-idel>Apagar</button></div>`;
  };
  const set = () => { commitSoon(p); };
  openSheet(draw, {
    click(e, redraw) {
      const b = e.target.closest('button'); if (!b) return;
      const d = b.dataset;
      if ('done' in d) { it.done = !it.done; it.doneAt = it.done ? today() : ''; }
      else if ('gsend' in d) {
        const day = it.day || it.due || (p.kind === 'd' ? p.key : p.kind === 'tk' ? today() : ymd(ctxDate(p))), back = () => itemSheet(p, tid, iid);
        const o = { backOnClose: true, saved: (r, cal) => { if (r?.id) it.gev = { id: r.id, cal }; commit(p); }, deleted: () => { delete it.gev; commit(p); } };
        commit(p);
        if (it.gev) GC.getEvent(it.gev.cal, it.gev.id).then((ev) => eventSheet(day, ev, back, o)).catch(() => { delete it.gev; commit(p); toast('O evento não está mais na agenda; dá para enviar de novo.'); back(); });
        else eventSheet(day, null, back, { ...o, preset: { title: it.text, date: day, dateEnd: day, allDay: true, desc: it.notes || '' } });
        return;
      }
      else if (d.relopen) {
        relOpen = relOpen === d.relopen ? null : d.relopen; relQ = '';
        const pr = S.cfg.props.find((x) => x.id === d.relopen), rel = pr && relOf(pr);
        redraw();
        if (relOpen && rel && !relList(relOpen)) { const pid = relOpen; NT.relPages(rel.conn, rel.col).then((pages) => { relData[pid] = pages || []; if (SHEET) redraw(); }).catch((err) => { relData[pid] = []; toast('Notion: ' + err.message); if (SHEET) redraw(); }); }
        return;
      }
      else if (d.relpick) {
        const [pid, id] = d.relpick.split('|');
        const ids = ((it.relIds ||= {})[pid] ||= []);
        const i = ids.indexOf(id); i >= 0 ? ids.splice(i, 1) : ids.push(id);
        it.props[pid] = ids.map((x) => NT.relTitle(x)).filter(Boolean).join(', ');
      }
      else if (d.icat) it.cat = d.icat;
      else if ('mig' in d) { closeSheet(); migrate(p, t, it); render(); return; }
      else if ('ibulk' in d) { const w = from || { p, t }; closeSheet(); setTimeout(() => bulkSheet(w.p, w.t), 30); return; }
      else if ('idel' in d) { SHEET.onClose = null; closeSheet(); removeItem(p, t, it); render(); return; }
      else return;
      set(); redraw();
    },
    input(e) {
      const el = e.target, d = el.dataset;
      if ('itext' in d) it.text = el.value.replace(/\n/g, ' ');
      else if ('relq' in d) { relQ = el.value; const box = SHEET.bg.querySelector('.rellist'); const pages = relList(relOpen); if (box && pages) { const ids = it.relIds?.[relOpen] || []; box.innerHTML = pages.filter((x) => !relQ || x.title.toLowerCase().includes(relQ.toLowerCase())).slice(0, 80).map((x) => `<button data-relpick="${relOpen}|${x.id}" aria-pressed="${ids.includes(x.id)}">${esc(x.title)}</button>`).join('') || '<span class="muted">Nenhuma página.</span>'; } return; }
      else if ('notes' in d) it.notes = el.value;
      else if ('day' in d) it.day = el.value;
      else if ('due' in d) it.due = el.value;
      else if ('doneat' in d) it.doneAt = el.value;
      else if (d.prop) it.props[d.prop] = el.type === 'checkbox' ? el.checked : el.value;
      else return;
      set();
    },
    change(e) { if (e.target.dataset.prop && e.target.type === 'checkbox') { it.props[e.target.dataset.prop] = e.target.checked; set(); } if ('iarq' in e.target.dataset) { it.arq = e.target.checked; set(); } },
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
    ${c.label && c.label !== 'nenhuma' ? `<div class="row">${seg('cvstyle', c.labelStyle || 'simples', [['cracha', 'Crachá (topo colorido)'], ['simples', 'Simples']])}</div>
      ${c.labelStyle === 'cracha' ? `<div class="row"><label class="f grow">Topo<input data-cvtop value="${esc(c.labelTop ?? '')}" placeholder="OLÁ"></label><label class="f grow">Abaixo do topo<input data-cvsub value="${esc(c.labelSub ?? '')}" placeholder="meu nome é"></label></div>
        <p class="lab">Cor do topo</p>${colorField('labelTopColor', c.labelTopColor || '#d23a2c')}` : ''}
      <label class="f">Escrito na etiqueta<input data-cvtext value="${esc(c.labelText ?? '')}" placeholder="${esc(b.name)} (o nome do caderno)"></label>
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
      else if (d.cvstyle) c.labelStyle = d.cvstyle;
      else if (d.cvband) c.band = d.cvband === '1';
      else if ('cvimgdel' in d) { const p = imgPage(); if (p) { p.img = ''; savePage(p); } c.kind = 'cor'; }
      else return;
      save(); redraw();
    },
    input(e, redraw) {
      if (colorEvent(e, setColor, redraw)) return;
      if (e.target.matches('[data-cvtext]')) { c.labelText = e.target.value; save(true); prev(); }
      else if (e.target.matches('[data-cvtop]')) { c.labelTop = e.target.value; save(true); prev(); }
      else if (e.target.matches('[data-cvsub]')) { c.labelSub = e.target.value; save(true); prev(); }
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

// ---------------- assistente de fórmulas ----------------
function insertToken(inp, tok) {
  const v = inp.value, pos = inp.selectionStart ?? v.length;
  const open = v.lastIndexOf('{', pos - 1), close = v.lastIndexOf('}', pos - 1);
  const start = open > close ? open : pos;
  inp.value = v.slice(0, start) + tok + v.slice(pos);
  const at = start + tok.length; inp.focus(); inp.setSelectionRange(at, at);
}
function sampleFor(conn) {
  if (NT.isTasksConn(conn) && S.tasks.length) { const it = S.tasks[S.tasks.length - 1], [pid, tid] = String(it.home || '').split('|'), hp = S.pages[pid]; return { it, p: hp?.tiles ? hp : TP, t: hp?.tiles?.find((x) => x.id === tid) || TT }; }
  for (const p of Object.values(S.pages)) {
    if (!p || p.del || !p.tiles) continue;
    for (const t of p.tiles) if (t.type === 'lista' && NT.connFor(t)?.id === conn.id && t.items.length) return { it: t.items[t.items.length - 1], p, t };
  }
  return { it: { id: 'x', text: 'Lista 4 de Cálculo', cat: S.cfg.cats[0]?.id, done: false, due: ymd(addDays(new Date(), 3)), created: today(), notes: '', props: {} }, p: { id: 'd-' + today(), kind: 'd', key: today(), tiles: [] }, t: { title: 'Tarefas' } };
}
function formulaHelp(inp, conn) {
  const box = inp.closest('.rule').querySelector('.fhelp');
  if (!box) return;
  const v = inp.value, pos = inp.selectionStart ?? v.length;
  const open = v.lastIndexOf('{', pos - 1), close = v.lastIndexOf('}', pos - 1);
  const typing = open > close ? v.slice(open + 1, pos).toLowerCase() : null;
  if (!v.includes('{') && typing == null) { box.hidden = true; return; }
  const props = [...NT.PROPS_PONTO.map(([l, , ty]) => [`prop:${l}`, `Ponto · ${ty}`]), ...S.cfg.props.map((pr) => [`prop:${pr.name}`, `sua propriedade · ${{ data: 'data', numero: 'número', check: 'sim/não', opcao: 'opção' }[pr.type] || 'texto'}`])];
  const cols = Object.keys(conn.schema || {}).filter((k) => conn.schema[k] !== 'title').map((k) => [`notion:${k}`, `Notion · ${TYPE_PT[conn.schema[k]] || conn.schema[k]}`]);
  const all = [...props, ...cols, ...NT.FIELDS.map(([f, l]) => [f, l])];
  const tq = typing == null ? null : typing.replace(/^prop:?/, (m) => (m ? 'prop:' : '')).toLowerCase();
  const list = typing == null ? [] : all.filter(([f]) => f.toLowerCase().includes(tq) || (typing === 'prop' && f.startsWith('prop:')) || (typing === 'notion' && f.startsWith('notion:'))).slice(0, 30);
  const fmts = typing != null && typing.includes('|') ? NT.FORMATS.filter(([f]) => f.startsWith(typing.split('|').pop())) : [];
  const s0 = sampleFor(conn), out = NT.formula(v, s0.it, s0.p, s0.t), bad = NT.formulaProblems(v);
  box.hidden = false;
  box.innerHTML = `${list.length ? `<div class="fchips">${list.map(([f, l]) => `<button data-fins="{${esc(f)}}" title="${esc(l)}">{${esc(f)}}<small>${esc(l)}</small></button>`).join('')}</div>` : ''}
    ${fmts.length ? `<div class="fchips">${fmts.map(([f, l]) => `<button data-fins="{${esc(typing.split('|')[0])}|${f}}">|${f}<small>${l}</small></button>`).join('')}</div>` : ''}
    ${typing == null ? `<div class="fchips"><button data-fins="{">+ campo</button><button data-fins="{feito ? Concluída : Pendente}">se… então…<small>condição</small></button><button data-fins="{prazo|dd/mm}">formatar data</button></div>` : ''}
    <p class="fprev"><span class="muted">Fica assim:</span> ${esc(out || '—')}${bad.length ? ` <span class="danger">· não conheço: ${bad.map(esc).join(', ')}</span>` : ''}</p>
    <details class="fdoc"><summary>Como escrever</summary><p class="muted">{campo} insere o valor · {prop:Data+2} soma dias · {prop:Data|dd/mm} formata (maiusculas, minusculas, inicial, dd/mm, dd/mm/aaaa, semana, mes) · {feito ? A : B} escolhe pela condição · {simbolo = Faculdade ? A : B} compara · {prop:Nome} sua propriedade · {notion:Coluna} valor que veio do Notion.</p></details>`;
}
view.addEventListener('focusin', (e) => { const el = e.target; if (R.view === 'ajustes' && el.matches?.('[data-rval]')) { const cn = el.closest('[data-conn]'); const conn = cn && NT.connById(cn.dataset.conn); if (conn) formulaHelp(el, conn); } });
view.addEventListener('keyup', (e) => { const el = e.target; if (R.view === 'ajustes' && el.matches?.('[data-rval]') && ['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) { const cn = el.closest('[data-conn]'); const conn = cn && NT.connById(cn.dataset.conn); if (conn) formulaHelp(el, conn); } });

// ---------------- escolher banco da conta ----------------
/** Liga a masterlist a um banco (e oferece mandar as tarefas que já existem). */
function connectTasks(c) {
  NT.setTasksConn(c.id); NT.loadSchema(c, true).catch(() => {});
  if (S.tasks.length && confirm(`Mandar agora as ${S.tasks.length} tarefas do Ponto para “${c.name}”? (as que já estão lá são só atualizadas)`)) NT.queueEverything(c.id);
}
async function sourcesSheet(role = 'list') {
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
      try { const c = await NT.addSource(list[+b.dataset.src]); msg = `"${c.name}" conectado.`; if (role === 'tasks') { closeSheet(); connectTasks(c); render(); toast(`Masterlist ligada a “${c.name}”`); return; } } catch (err) { msg = 'Erro: ' + err.message; }
      redraw(); render();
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
addEventListener('message', (e) => {
  if (e.data?.type !== 'ponto-google') return;
  try { if (new URL(S.cfg.notion?.url || '').origin !== e.origin) return; } catch (err) { return; }
  try { GC.receive(e.data); toast('Google Agenda conectado'); GC.calendars().then(() => render()).catch((err) => { toast(err.message); render(); }); } catch (err) { toast('Google: ' + err.message); render(); }
});
// Login do Google feito em outra janela/aba do mesmo app (ex.: app instalado abre o login no navegador):
// quando a outra janela salva, esta pega o login também.
function adoptGoogle(raw) {
  try {
    const g = JSON.parse(raw || 'null')?.gcal;
    if (g?.refresh && g.refresh !== S.cfg.gcal?.refresh) { S.cfg.gcal = { ...(S.cfg.gcal || {}), ...g }; saveCfg(); toast('Google Agenda conectado'); GC.calendars().then(() => render()).catch((err) => { toast(err.message); render(); }); }
  } catch (e) {}
}
addEventListener('storage', (e) => { if (e.key === 'ponto:cfg') adoptGoogle(e.newValue); });
document.addEventListener('visibilitychange', () => { if (!document.hidden) adoptGoogle(localStorage.getItem('ponto:cfg')); });
if (location.hash.startsWith('#google=')) {
  try { const d = JSON.parse(decodeURIComponent(location.hash.slice(8))); GC.receive(d); setTimeout(() => { toast('Google Agenda conectado'); GC.calendars().then(() => render()).catch((err) => { toast(err.message); render(); }); }, 300); } catch (e) { setTimeout(() => toast('Google: ' + e.message), 300); }
  history.replaceState(null, '', location.pathname + '#ajustes/agenda');
}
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

// ---------------- seletor de símbolos (formas, 1.500 ícones, letra/emoji) ----------------
registerIcons(S.cfg.iconCache);
let PACK = null;
async function loadPack() {
  if (PACK) return PACK;
  const r = await fetch('icons/ph.json');
  PACK = await r.json();
  return PACK;
}
// busca em português → termos em inglês dos ícones
const PT = {
  livro: 'book', livros: 'books', caderno: 'notebook', nota: 'note', notas: 'note', lapis: 'pencil', caneta: 'pen', papel: 'paper', arquivo: 'file', pasta: 'folder',
  casa: 'house', lar: 'home', escola: 'school', faculdade: 'graduation', estudo: 'student', estudar: 'book', aula: 'chalkboard', prova: 'exam', exame: 'exam', formatura: 'graduation',
  trabalho: 'briefcase', reuniao: 'users', pessoas: 'users', pessoa: 'user', amigo: 'user', familia: 'users', bebe: 'baby', crianca: 'baby',
  coracao: 'heart', amor: 'heart', estrela: 'star', sol: 'sun', lua: 'moon', nuvem: 'cloud', chuva: 'rain', neve: 'snow', vento: 'wind', fogo: 'fire', agua: 'drop', gota: 'drop', raio: 'lightning', arco: 'rainbow',
  planta: 'plant', flor: 'flower', folha: 'leaf', arvore: 'tree', cacto: 'cactus', natureza: 'nature', montanha: 'mountains', praia: 'beach', mar: 'waves', onda: 'waves',
  comida: 'food', cafe: 'coffee', cha: 'tea', bebida: 'drink', vinho: 'wine', cerveja: 'beer', pizza: 'pizza', bolo: 'cake', fruta: 'apple', maca: 'apple', cozinha: 'cooking', receita: 'cooking', restaurante: 'fork',
  dinheiro: 'money', moeda: 'coin', banco: 'bank', carteira: 'wallet', cartao: 'credit', compras: 'shopping', mercado: 'shopping', loja: 'storefront', presente: 'gift', sacola: 'bag',
  saude: 'heartbeat', remedio: 'pill', medico: 'stethoscope', hospital: 'hospital', exercicio: 'barbell', academia: 'barbell', corrida: 'person-simple-run', yoga: 'person', pilates: 'person', bicicleta: 'bicycle', nadar: 'swimming', sono: 'bed', dormir: 'bed', cama: 'bed',
  musica: 'music', fone: 'headphones', filme: 'film', cinema: 'film', tv: 'television', jogo: 'game', jogos: 'game', foto: 'camera', camera: 'camera', arte: 'paint', pintura: 'palette', desenho: 'pencil',
  viagem: 'airplane', aviao: 'airplane', carro: 'car', onibus: 'bus', trem: 'train', mapa: 'map', lugar: 'map-pin', mundo: 'globe', mala: 'suitcase',
  telefone: 'phone', celular: 'device-mobile', computador: 'laptop', email: 'envelope', mensagem: 'chat', conversa: 'chat', link: 'link', internet: 'globe', codigo: 'code', wifi: 'wifi',
  calendario: 'calendar', relogio: 'clock', alarme: 'alarm', tempo: 'timer', hora: 'clock', agenda: 'calendar', data: 'calendar',
  tarefa: 'check', feito: 'check', certo: 'check', errado: 'x', lista: 'list', alvo: 'target', meta: 'target', objetivo: 'target', trofeu: 'trophy', medalha: 'medal', bandeira: 'flag', ideia: 'lightbulb', lampada: 'lightbulb',
  ferramenta: 'wrench', engenharia: 'gear', engrenagem: 'gear', config: 'gear', martelo: 'hammer', chave: 'key', cadeado: 'lock', seguranca: 'shield',
  gato: 'cat', cachorro: 'dog', passaro: 'bird', peixe: 'fish', borboleta: 'butterfly', inseto: 'bug', pata: 'paw',
  costura: 'needle', tesoura: 'scissors', roupa: 't-shirt', camisa: 't-shirt', vestido: 'dress', sapato: 'sneaker', oculos: 'eyeglasses',
  feliz: 'smiley', triste: 'sad', humor: 'smiley', rosto: 'smiley', chave_: 'key', sino: 'bell', aviso: 'warning', info: 'info', pergunta: 'question', busca: 'magnifying', lupa: 'magnifying',
  grafico: 'chart', estatistica: 'chart', calculadora: 'calculator', matematica: 'math', ciencia: 'flask', quimica: 'flask', fisica: 'atom', atomo: 'atom', planeta: 'planet', foguete: 'rocket',
  igreja: 'church', reza: 'hands', paz: 'peace', voluntario: 'hand-heart', ajuda: 'hand-heart', doacao: 'hand-heart',
};
const unaccent = (x) => x.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
function searchPack(q) {
  if (!PACK) return [];
  const words = unaccent(q).split(/\s+/).filter(Boolean);
  if (!words.length) return PACK.slice(0, 140);
  const terms = words.map((w) => [w, PT[w]].filter(Boolean));
  return PACK.filter(([n, tags]) => terms.every((alts) => alts.some((t) => n.includes(t) || tags.includes(t)))).slice(0, 240);
}
/** Folha para escolher um símbolo: formas, ícones (com busca) ou letra/emoji. extra: [{v, html, label}] opcionais (ícones da barra). */
function pickSymbol(color, onPick, extra = []) {
  let tab = 'formas', q = '';
  const ic = (n) => `<button data-sym="ph:${n}" aria-label="${n}" title="${n}">${svgPack(n, color)}</button>`;
  const svgPack = (n, c) => { const it = PACK.find((x) => x[0] === n); return `<svg viewBox="0 0 256 256" width="24" height="24" style="fill:${inkify(c)}">${it ? it[2] : ''}</svg>`; };
  const draw = () => `<div class="shh"><h3>Escolher símbolo</h3><button class="lk" data-close>fechar</button></div>
    ${seg('stab', tab, [['formas', 'Formas'], ['icones', 'Ícones'], ['texto', 'Letra ou emoji']])}
    ${tab === 'formas' ? `${extra.length ? `<p class="lab">Ícones da barra</p><div class="symg">${extra.map((x) => `<button data-sym="${x.v}" aria-label="${esc(x.label)}">${x.html}</button>`).join('')}</div>` : ''}
      <p class="lab">Formas (vazadas e preenchidas)</p><div class="symg">${SHAPES.map(([id, n]) => `<button data-sym="${id}" aria-label="${n}" title="${n}">${svg(id, color, false, 24)}</button>`).join('')}</div>` : ''}
    ${tab === 'icones' ? `<input data-symq value="${esc(q)}" placeholder="Procurar: livro, café, planta, dinheiro…" aria-label="Procurar ícone" style="width:100%;margin:10px 0">
      <div class="symg" data-symres>${PACK ? searchPack(q).map(([n]) => ic(n)).join('') || '<p class="muted">Nada com esse nome. Tente outra palavra (também em inglês).</p>' : '<p class="muted">Carregando 1.500 ícones…</p>'}</div>
      <p class="muted">Cada ícone tem versão vazada (a fazer) e preenchida (feito). Ícones: Phosphor.</p>` : ''}
    ${tab === 'texto' ? `<p class="muted">Use uma letra, número ou emoji como símbolo. Vazado fica num círculo pontilhado; feito, num círculo cheio.</p>
      <div class="row"><input class="grow" data-symchar maxlength="4" placeholder="A, ✿, 📚…" aria-label="Letra ou emoji"><button class="btn prim" data-symcharok>Usar</button></div>` : ''}`;
  openSheet(draw, {
    async click(e, redraw) {
      const b = e.target.closest('button'); if (!b) return;
      const d = b.dataset;
      if (d.stab) { tab = d.stab; redraw(); if (tab === 'icones' && !PACK) { try { await loadPack(); } catch (err) { toast('Não consegui carregar os ícones'); } if (SHEET) redraw(); } return; }
      if (d.sym) {
        if (d.sym.startsWith('ph:')) {
          const n = d.sym.slice(3), it = PACK?.find((x) => x[0] === n);
          if (it) { S.cfg.iconCache = { ...(S.cfg.iconCache || {}), [n]: [it[2], it[3]] }; registerIcons({ [n]: [it[2], it[3]] }); }
        }
        closeSheet(); onPick(d.sym); return;
      }
      if ('symcharok' in d) { const v = [...SHEET.bg.querySelector('[data-symchar]').value.trim()].slice(0, 2).join(''); if (v) { closeSheet(); onPick('txt:' + v); } }
    },
    input(e) {
      if ('symq' in e.target.dataset) { q = e.target.value; const box = SHEET.bg.querySelector('[data-symres]'); if (box && PACK) box.innerHTML = searchPack(q).map(([n]) => ic(n)).join('') || '<p class="muted">Nada com esse nome. Tente outra palavra (também em inglês).</p>'; }
    },
  });
}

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
let OPEN_FROM = null; // grade que mostrava a tarefa aberta (para "mudar todas desta lista")
view.addEventListener('click', async (e) => {
  const b = e.target.closest('button,[data-go],[data-moodpick],b[data-cnt],.wd[data-calday]');
  if (!b) return;
  const d = b.dataset;
  const tEl = b.closest('[data-tile]'), lt = tEl && cur ? findTile(cur, tEl.dataset.tile) : null;
  const L = lt ? tgt(cur, lt) : null, t = L?.t || null;
  const itEl = b.closest('[data-item]');
  if (itEl) OPEN_FROM = null;
  let it = itEl && t?.items ? t.items.find((x) => x.id === itEl.dataset.item) : null;
  if (itEl?.dataset.src && (R.view === 'page' || R.view === 'tarefas')) { // tarefa da masterlist: age nela
    const [pid, tid] = itEl.dataset.src.split('|'), P2 = S.pages[pid], T2 = P2 && findTile(P2, tid), it2 = T2?.items.find((x) => x.id === itEl.dataset.item);
    OPEN_FROM = lt && R.view === 'page' ? { p: cur, t: lt } : null;
    if (it2) return pageClick(b, d, T2, it2, P2, lt);
  }

  if (d.go) { go(d.go); return; }
  if (d.sres) { // resultado da busca: abre a página e a tarefa
    const [pid, tid, iid] = d.sres.split('|'), P = S.pages[pid], x = pid === 'tarefas' && taskById(iid);
    const h = x ? (x.day ? '#dia/' + x.day : '#tarefas') : pageHref(P);
    OPEN_FROM = null;
    if (h) { location.hash = h; setTimeout(() => itemSheet(S.pages[pid], tid, iid), 200); } else itemSheet(P, tid, iid);
    return;
  }
  if (d.calday) { const tid = b.closest('[data-tile]')?.dataset.tile; daySheet(d.calday, tid ? findTile(cur, tid) : null); return; }
  if (d.envopen) { const t = findTile(cur, d.envopen); if (t) openLetter(t); return; }
  if (d.envclose) { LETTER_OPEN.delete(d.envclose); render(); return; }
  if (d.calev) { const [k, i] = d.calev.split('|'); const tid = b.closest('[data-tile]')?.dataset.tile, cals = gcalsOf(tid ? findTile(cur, tid) : null); const ev = (GC.cached(k) || []).filter((e) => cals.includes(e.cal))[+i]; if (ev) eventSheet(k, ev, () => { closeSheet(); render(); }); return; }
  if (d.calnew) { eventSheet(d.calnew, null, () => { closeSheet(); render(); }); return; }
  if (d.dstog2) { const [pid, tid, iid] = d.dstog2.split('|'); const p2 = S.pages[pid], t2 = p2 && findTile(p2, tid), it = t2?.items.find((x) => x.id === iid); if (it && !catOf(it.cat).fix) { it.done = !it.done; it.doneAt = it.done ? today() : ''; commit(p2); NT.queueItem(p2.id, t2.id, it.id); render(); } return; }
  if ('edit' in d) { editing = !editing; render(); return; }
  if ('pendall' in d) { const xs = pendingPast(); bringToToday(xs); toast(`${xs.length} ${xs.length === 1 ? 'trazida' : 'trazidas'} para hoje`); render(); return; }
  if ('pendpick' in d) return pendSheet();
  if ('pendno' in d) { try { localStorage.setItem('ponto:pendok', today()); } catch (e2) {} render(); return; }
  if ('nohint' in d) { sessionStorage.setItem('ponto:nohint', 1); render(); return; }
  if (d.nav) {
    const n = +d.nav;
    if (cur.kind === 'd') go('dia/' + ymd(addDays(parse(cur.key), n)));
    else if (cur.kind === 'w') go('semana/' + ymd(addDays(parse(cur.key), 7 * n)));
    else if (cur.kind === 'm') { const x = parse(cur.key + '-01'); go('mes/' + ymd(new Date(x.getFullYear(), x.getMonth() + n, 1, 12)).slice(0, 7)); }
    else if (cur.kind === 'y') go('ano/' + (+cur.key + n));
    else if (cur.kind === 'r') { const { L, P } = pOf(cur); const xs = pitems(L), i = xs.findIndex((x) => x.id === P?.id), nx = xs[i + n]; if (nx) go(`periodo/${L.id}/${nx.id}`); else toast(n > 0 ? 'Este é o último período da lista.' : 'Este é o primeiro período da lista.'); }
    return;
  }
  if (R.view === 'page') return pageClick(b, d, t, it, L?.p || cur, lt);
  if (R.view === 'tarefas') { await masterClick(b, d); return; }
  if (R.view === 'casa' || R.view === 'caderno') return booksClick(b, d);
  if (R.view === 'ajustes') return settingsClick(b, d);
});

function pageClick(b, d, t, it, dp = cur, lt = t) {
  const p = cur;
  if ('tmenu' in d) return tileSheet(lt.id);
  if ('tgl' in d && lt) { lt.coll = !lt.coll; commit(cur); refreshTile(lt.id); return; }
  if ('tsendb' in d) return sendTile(cur, lt);
  if ('plus' in d && lt) { ADDING = lt.id; refreshTile(lt.id); view.querySelector(`[data-tile="${lt.id}"] .addin`)?.focus(); return; }
  if ('zoom' in d && t) { ZOOM = lt.id; document.body.classList.add('zooming'); refreshTile(lt.id); return; }
  if ('unzoom' in d) { const id = ZOOM; ZOOM = null; document.body.classList.remove('zooming'); refreshTile(id); return; }
  if (d.slash && t) {
    const el = b.closest('.tb').querySelector('.addin');
    el.value = el.value.replace(/(^|\s)\/([^\s/]*)$/, '$1/' + d.slash + ' ');
    slash(el, t, dp); el.focus(); return;
  }
  if ('toggle' in d && it) { if (catOf(it.cat).fix) return itemSheet(dp, t.id, it.id); setDone(dp, t, it, !it.done); if (lt && R.view === 'page') refreshTile(lt.id); else render(); return; }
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
    const [k, tid, iid, pid] = d.wtog.split('|');
    const dp2 = S.pages[pid || 'd-' + k], lt2 = dp2 && findTile(dp2, tid), x = lt2?.items.find((i) => i.id === iid);
    if (x && !catOf(x.cat).fix) { setDone(dp2, lt2, x, !x.done); refreshTile(lt.id); }
    return;
  }
  if (d.wadd) { WADD = WADD === d.wadd ? null : d.wadd; refreshTile(lt.id); view.querySelector(`[data-waddin="${d.wadd}"]`)?.focus(); return; }
  if (d.cnt) {
    const [cid, n] = d.cnt.split('|'), m = ((S.marks.c ||= {})[cid] ||= {});
    let key = incDay(cur);
    if (+n < 0 && !m[key]) {
      const per = lt.cper || t.cper || 'sempre', [a, b] = rangeOf(per, parse(key));
      key = Object.keys(m).filter((k) => k >= a && k <= b && m[k] > 0).sort().pop() || key;
    }
    m[key] = Math.max(0, (m[key] || 0) + +n);
    if (!m[key]) delete m[key];
    saveMarks(); refreshTile(lt.id); return;
  }
  if (d.mood) { const [k, v] = d.mood.split('|'); const m = (S.marks.mood ||= {}); if (m[k] === +v) delete m[k]; else m[k] = +v; saveMarks(); refreshTile(lt.id); return; }
  if (d.moodpick) {
    const k = d.moodpick;
    return pop(b, `<p class="muted" style="margin:4px 8px">${fmtLong(k)}</p>${MOODS.map(([l, c], i) => `<button data-v="${i + 1}"><i class="mdot sm" style="--mc:${c}"></i><span>${l}</span></button>`).join('')}<button data-v="0"><span class="muted">sem humor</span></button>`,
      (v) => { const m = (S.marks.mood ||= {}); if (+v) m[k] = +v; else delete m[k]; saveMarks(); refreshTile(lt.id); });
  }
  if (d.tm) { timerAction(t, d.tm); refreshTile(lt.id); return; }
  if (d.golink) { const s2 = src(lt); if (s2) go(s2.p.kind === 'p' ? 'f/' + s2.p.id : { d: 'dia/', w: 'semana/', m: 'mes/' }[s2.p.kind] + s2.p.key); return; }
  if (d.addt) {
    const mk = (w, h) => tile('texto', { w, h, title: '' });
    const n = { 1: [[6, 0]], '2x2': Array(4).fill([3, 3]), '2x3': Array(6).fill([3, 3]), '3x2': Array(6).fill([2, 3]) }[d.addt];
    const added = n.map(([w, h]) => mk(w, h));
    p.tiles.push(...added); commit(p); render();
    if (added.length === 1) tileSheet(added[0].id);
    return;
  }
  if (d.pfit) { if (p.kind === 'p') { p.fit = d.pfit === '1'; commit(p); } else { S.cfg.fitK = { ...(S.cfg.fitK || {}), [TPLK[p.kind]]: d.pfit === '1' }; saveCfg(); } render(); return; }
  if (d.ptf) { if (p.kind === 'p') { p.tf = d.ptf; commit(p); } else { S.cfg.tf = d.ptf; saveCfg(); } render(); return; }
  if (d.pts) { if (p.kind === 'p') p.ts = d.pts; else { S.cfg.ts = d.pts; saveCfg(); } if (p.kind === 'p') commit(p); render(); return; }
  if ('pshow' in d) { p.showTitle = p.showTitle === false; commit(p); render(); return; }
  if (d.home) { S.cfg.home = d.home; saveCfg(); toast('Agora o app abre nesta página'); render(); return; }
  if ('tplsave' in d) {
    const tpl = clone(p.tiles);
    tpl.forEach((x) => { if (x.items) x.items = []; if ('text' in x) x.text = ''; });
    (S.cfg.tplLay ||= {})[TPLK[p.kind]] = clone(p.lay || {}); // a arrumação do computador e da paisagem vai junto
    setTplFrom(TPLK[p.kind], p.key, tpl); toast('Modelo atualizado daqui para frente'); return;
  }
  if (d.laymode) {
    const m = MODE();
    if (d.laymode === 'custom' && !customLay(p)) { makeCustom(p); toast('Agora você arruma esta página no ' + MODE_PT[m]); }
    else if (d.laymode === 'auto' && customLay(p)) { if (!confirm(`Voltar para a arrumação automática no ${MODE_PT[m]}? A arrumação que você fez para este modo será apagada.`)) return; delete p.lay[m]; p.tiles.forEach((t) => { if (t.lay) delete t.lay[m]; }); }
    commit(p); render(); return;
  }
  if ('tplpick' in d) return tplPickSheet(p);
  if ('pltpl' in d) { const n = setPeriodTpl(p); toast(n.skip ? `Os próximos períodos mudaram (${n.skip} personalizado${n.skip > 1 ? 's ficaram' : ' ficou'} como estava${n.skip > 1 ? 'm' : ''})` : 'Os próximos períodos desta lista agora seguem estas grades'); render(); return; }
  if ('tplnew' in d) return tplNewSheet(p);
  if ('tplapply' in d) {
    if (!confirm('Trocar as grades desta página pelas do modelo? O que está escrito nela será apagado.')) return;
    p.tiles = clone(pickTpl(TPLK[p.kind], p.key));
    const hit = (S.cfg.modelos || []).find((m) => tplMatch(m, TPLK[p.kind], p.key) && !m.junta), lay = hit ? hit.lay : S.cfg.tplLay?.[TPLK[p.kind]];
    if (lay && Object.keys(lay).length) p.lay = clone(lay); else delete p.lay;
    commit(p); render(); return;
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
  const ws = weekStartOf(parse(today())); // a mesma semana do resto do app (começa no dia escolhido em Ajustes)
  return [ws, addDays(ws, 6)];
}
const fmtR = (a, b) => `${a.getDate()}/${pad(a.getMonth() + 1)} a ${b.getDate()}/${pad(b.getMonth() + 1)}`;
/** Trazer do Notion. opts: {conn} (vai para as páginas dos dias) ou {tile, page} (para uma grade). */
// ---------------- trazer do Notion automaticamente (desligado por padrão) ----------------
const AP_RANGES = [['hoje', 'Hoje'], ['semana', 'Esta semana'], ['7dias', 'Próximos 7 dias'], ['mes', 'Este mês']];
const apState = () => { try { return JSON.parse(localStorage.getItem('ponto:autopull')) || {}; } catch (e) { return {}; } };
function apRange(r) {
  const t = today(), d = parse(t);
  if (r === 'hoje') return [t, t];
  if (r === '7dias') return [t, ymd(addDays(d, 6))];
  if (r === 'mes') return [t.slice(0, 8) + '01', ymd(new Date(d.getFullYear(), d.getMonth() + 1, 0))];
  return pullBounds().map(ymd);
}
function autoPullHTML(c) {
  const ap = c.autoPull || {}, st = apState()[c.id];
  const last = st?.at ? `Última vez: ${new Date(st.at).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}${st.err ? ' — erro: ' + esc(st.err) : st.n ? ` · ${st.n} novas/atualizadas` : ' · nada novo'}.` : '';
  return `${tog('apon', ap.on, 'Trazer sozinho', ap.on ? 'Ao abrir o app e a cada 15 minutos.' : 'Só traz quando você tocar em “Trazer…”.')}
    ${ap.on ? `<div class="apbox">${seg('aprange', ap.range || 'semana', AP_RANGES)}
      <p class="muted">${last}${(c.pullConds?.list || []).some((q) => q.prop) ? ' Com as condições do “Trazer…”.' : ''} <button class="lk" data-apnow>trazer agora</button></p></div>` : ''}`;
}
let apBusy = false;
/** Roda o trazer automático dos bancos que pediram (no máximo no intervalo escolhido). */
async function autoPull(force = false, only = '') {
  if (apBusy || !NT.ready() || !navigator.onLine) return;
  const st = apState(), now = Date.now();
  const shouldRun = (c) => {
    if (force) return true;
    const every = 15, at = st[c.id]?.at; // sempre: ao abrir o app e a cada 15 minutos
    if (!AP_OPENED.has(c.id)) return true; // ao abrir o app, atualizar a página ou voltar para ele
    return every > 0 && (!at || now - at >= every * 60000);
  };
  const due = NT.conns().filter((c) => NT.isTasksConn(c) && c.autoPull?.on && (!only || c.id === only) && shouldRun(c));
  if (!due.length) return;
  apBusy = true;
  let changed = 0;
  for (const c of due) {
    AP_OPENED.add(c.id);
    const [x, y] = apRange(c.autoPull.range || 'semana');
    try {
      if (!c.schema) await NT.loadSchema(c, false);
      const r = await NT.pull(c, x, y, { tasks: true }, c.pullConds);
      if (r.added || r.updated) toast(`Do Notion: ${r.added ? `${r.added} ${r.added === 1 ? 'nova' : 'novas'}` : ''}${r.added && r.updated ? ', ' : ''}${r.updated ? `${r.updated} ${r.updated === 1 ? 'atualizada' : 'atualizadas'}` : ''}`);
      const n = (r.added || 0) + (r.updated || 0); changed += n;
      st[c.id] = { at: Date.now(), n, undated: r.undated || 0 };
    } catch (err) { st[c.id] = { at: Date.now(), err: err.message }; }
  }
  try { localStorage.setItem('ponto:autopull', JSON.stringify(st)); } catch (e) {}
  apBusy = false;
  if (changed || R.view === 'ajustes') render();
  if (force && only) toast(changed ? `${changed} tarefas trazidas do Notion` : 'Nada novo no Notion');
}
const AP_OPENED = new Set();
/** Versões antigas às vezes punham tarefas trazidas dentro de grades ligadas (que não mostram os próprios itens): devolve-as para a lista da página. */

// ao abrir: tenta logo e mais algumas vezes, até a conexão com o Notion estar pronta (cada banco roda uma vez por abertura)
[1200, 4000, 10000, 25000].forEach((ms) => setTimeout(() => autoPull(), ms));
on('change', (k) => { if (k === 'cfg' || k === 'all') setTimeout(() => autoPull(), 800); });
setInterval(() => { if (!document.hidden) autoPull(); }, 60000); // confere a cada minuto se já deu 15
let apHiddenAt = 0;
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { apHiddenAt = Date.now(); return; }
  if (apHiddenAt && Date.now() - apHiddenAt > 60000) AP_OPENED.clear(); // voltou para o app depois de um minuto = "abriu" de novo
  setTimeout(() => autoPull(), 1500);
});
function pullSheet(opts = {}) {
  const [a, b] = pullBounds();
  let from = ymd(a), to = ymd(b), busy = false, msg = '';
  let conn = opts.conn || (opts.tile ? NT.connFor(opts.tile) : NT.tasksConn());
  // tarefas: entram na masterlist; lista comum: nos itens da própria lista
  const dest = opts.tile && opts.tile.type === 'lista' ? 'grade' : 'tarefas';
  const PC = () => (conn.pullConds ||= { join: 'e', list: [] });
  const pcondsHTML = () => {
    const pc = PC(), cols = Object.entries(conn.schema).filter(([, ty]) => NT.PULL_TYPES.includes(ty));
    const row = (q, i) => {
      const ty = conn.schema[q.prop], info = conn.info?.[q.prop];
      const ops = ty === 'checkbox' ? [['=', 'é']] : ty === 'number' || ty === 'date' ? [['=', 'é'], ['>', 'depois / maior'], ['<', 'antes / menor'], ['vazio', 'vazia'], ['preenchido', 'preenchida']] : [['=', 'é'], ['!=', 'não é'], ...(['rich_text', 'title', 'formula'].includes(ty) ? [['contem', 'contém']] : []), ['vazio', 'vazia'], ['preenchido', 'preenchida']];
      let val = '';
      if (!['vazio', 'preenchido'].includes(q.op)) {
        if (ty === 'checkbox') val = `<select data-pcv="${i}"><option value="sim"${q.val !== 'não' ? ' selected' : ''}>marcada</option><option value="não"${q.val === 'não' ? ' selected' : ''}>desmarcada</option></select>`;
        else if (['select', 'status', 'multi_select'].includes(ty) && info?.opts?.length) val = `<select data-pcv="${i}"><option value="">escolher…</option>${info.opts.map((o) => `<option${o === q.val ? ' selected' : ''}>${esc(o)}</option>`).join('')}</select>`;
        else if (ty === 'relation') { const pages = NT.relCached(conn, q.prop); val = pages ? `<select data-pcv="${i}"><option value="">escolher página…</option>${pages.map((x) => `<option value="${x.id}"${x.id === q.val ? ' selected' : ''}>${esc(x.title)}</option>`).join('')}</select>` : `<button class="lk" data-pcrel="${i}">ver páginas</button>`; }
        else val = `<input data-pcv="${i}" ${ty === 'date' ? 'type="date"' : ''} value="${esc(q.val || '')}" placeholder="${ty === 'formula' ? 'sim, número ou texto' : 'valor'}">`;
      }
      return `<div class="rl rmore"><select data-pcp="${i}" aria-label="Coluna do Notion"><option value="">coluna…</option>${cols.map(([k, t2]) => `<option value="${esc(k)}"${k === q.prop ? ' selected' : ''}>${esc(k)} · ${esc(TYPE_PT[t2] || t2)}</option>`).join('')}</select>${q.prop ? `<select data-pco="${i}">${ops.map(([v, l]) => `<option value="${v}"${(q.op || '=') === v ? ' selected' : ''}>${l}</option>`).join('')}</select>${val}` : ''}<button class="ib sm" data-pcdel="${i}" aria-label="Tirar">×</button></div>`;
    };
    return `${pc.list.map(row).join('')}
      <div class="row"><button class="lk" data-pcadd>+ condição numa coluna do Notion</button>${pc.list.length > 1 ? seg('pcj', pc.join, [['e', 'Todas valem'], ['ou', 'Basta uma']]) : ''}</div>
      <p class="muted">${pc.list.length ? 'Ficam guardados e valem também para o trazer sozinho.' : 'Ex.: só o que tem a caixinha “Ponto” marcada.'}</p>`;
  };
  // ① o quê  ② filtros  ③ propriedades  ④ para onde — com prévia automática do que vai chegar
  let what = dest === 'grade' ? 'tudo' : 'semana', undated = false, pv = null, pvKey = '', pvBusy = false;
  const RANGES = [['hoje', 'Hoje'], ['semana', 'Esta semana'], ['7dias', 'Próximos 7 dias'], ['mes', 'Este mês'], ['entre', 'Entre datas'], ['tudo', 'Tudo']];
  const span = () => (what === 'tudo' ? [null, null] : what === 'entre' ? [from <= to ? from : to, from <= to ? to : from] : apRange(what));
  const PULLF = NT.MAP_FIELDS().filter(([f]) => !['source', 'day'].includes(f));
  const colRows = () => Object.entries(conn.schema || {}).filter(([k, ty]) => ty !== 'title' && k !== 'ID Ponto' && !['button', 'people', 'files', 'created_by', 'last_edited_by', 'verification'].includes(ty)).map(([k, ty]) => {
    const mp = (conn.map || []).find((m) => m.prop === k && m.dir !== 'out');
    const ok = PULLF.filter(([f]) => NT.compatible(f, ty) || ['formula', 'rollup'].includes(ty));
    return `<div class="pmap"><span class="pcol"><b>${esc(k)}</b><small>${esc(TYPE_PT[ty] || ty)}</small></span><span class="arrow">→</span>
      <select data-pmap="${esc(k)}" aria-label="No Ponto"><option value="">não trazer</option>${ok.map(([f, l]) => `<option value="${esc(f)}"${mp?.f === f ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select></div>`;
  }).join('');
  const mapSum = () => { const ms = (conn.map || []).filter((m) => m.prop && m.dir !== 'out' && conn.schema?.[m.prop]); return ms.length ? ms.map((m) => `${m.prop} → ${(NT.MAP_FIELDS().find(([f]) => f === m.f) || [, m.f])[1].replace(/ \(.*\)/, '')}`).join(' · ') : 'Só o nome da tarefa'; };
  const nCond = () => (conn?.pullConds?.list || []).filter((q) => q.prop).length;
  // "se no Notion a coluna X é Y → no Ponto o símbolo é Z" (regras ao trazer)
  const symRules = () => (conn.rules ||= []).filter((r) => r.dir === 'in' && r.f === 'cat');
  const symCols = () => Object.entries(conn.schema || {}).filter(([, ty]) => ['select', 'status', 'multi_select', 'checkbox', 'rich_text', 'formula', 'relation'].includes(ty)).map(([k]) => k);
  const symRow = (r) => {
    const ty = conn.schema?.[r.prop], opts = conn.info?.[r.prop]?.opts || [];
    const val = !r.prop ? '' : ty === 'checkbox' ? `<select data-srv><option value="sim"${r.val !== 'não' ? ' selected' : ''}>marcada</option><option value="não"${r.val === 'não' ? ' selected' : ''}>desmarcada</option></select>`
      : opts.length ? `<select data-srv><option value="">escolher…</option>${opts.map((o) => `<option${o === r.val ? ' selected' : ''}>${esc(o)}</option>`).join('')}</select>` : `<input data-srv value="${esc(r.val || '')}" placeholder="valor">`;
    const k = catOf(r.av);
    return `<div class="srule" data-sr="${r.id}"><div class="srl"><span class="muted">Se</span><select data-srp aria-label="Coluna do Notion"><option value="">coluna…</option>${symCols().map((c2) => `<option${c2 === r.prop ? ' selected' : ''}>${esc(c2)}</option>`).join('')}</select>${r.prop ? `<span class="muted">for</span>${val}` : ''}</div>
      <div class="srl"><span class="muted">→ símbolo</span><span class="sym">${svg(k.shape, k.color, false, 16)}</span><select data-srs aria-label="Símbolo no Ponto">${S.cfg.cats.map((c2) => `<option value="${c2.id}"${c2.id === r.av ? ' selected' : ''}>${esc(c2.name)}</option>`).join('')}</select><button class="ib sm" data-srdel aria-label="Tirar">×</button></div></div>`;
  };
  const symSum = () => { const rs = symRules().filter((r) => r.prop); return rs.length ? rs.map((r) => `${r.prop} = ${r.val === 'não' ? 'desmarcada' : r.val === 'sim' && conn.schema?.[r.prop] === 'checkbox' ? 'marcada' : r.val} → ${catOf(r.av).name}`).join(' · ') : 'Sem regra: vale a coluna Categoria, se houver, ou o primeiro símbolo'; };
  const dateCols = () => Object.keys(conn?.schema || {}).filter((k) => conn.schema[k] === 'date');
  const target = () => (dest === 'grade' ? { tile: opts.tile, page: opts.page } : { tasks: true });
  const keyNow = () => JSON.stringify([conn?.id, what, span(), undated, conn?.pullConds, conn?.map, conn?.rules, conn?.pullDate, dest]);
  const loadPv = () => {
    const k = keyNow(); if (pvBusy || k === pvKey || !conn?.schema) return;
    pvBusy = true; pvKey = k; const me = SHEET;
    const [x, y] = span();
    NT.pull(conn, x, y, target(), conn.pullConds, { undated: what === 'tudo' || undated, dry: true })
      .then((r) => { pv = r; }).catch((err) => { pv = { err: err.message }; })
      .finally(() => { pvBusy = false; if (SHEET === me) { SHEET.redraw(); if (keyNow() !== pvKey) loadPv(); } });
  };
  const pvHTML = () => {
    if (!conn?.schema) return '';
    if (pvBusy && !pv) return '<div class="pv"><p class="muted">Vendo o que tem no Notion…</p></div>';
    if (!pv) return '';
    if (pv.err) return `<div class="pv err"><p>Notion: ${esc(pv.err)}</p></div>`;
    if (!pv.total) return `<div class="pv"><p><b>Nada para trazer</b> com essas escolhas.${nCond() ? ' Confira os filtros.' : ''}</p></div>`;
    const more = pv.total - pv.preview.length;
    return `<div class="pv${pvBusy ? ' busy' : ''}"><p><b>${pv.total} ${pv.total === 1 ? 'tarefa' : 'tarefas'}</b> · ${pv.added} ${pv.added === 1 ? 'nova' : 'novas'} · ${pv.updated} já no Ponto</p>
      <ul>${pv.preview.slice(0, 8).map((x) => `<li${x.done ? ' class="dn"' : ''}><i class="sym">${svg(catOf(x.cat).shape, catOf(x.cat).color, !!x.done, 14)}</i><span>${esc(x.text)}</span><small>${x.day ? fmtShort(x.day) : 'sem data'}${x.isNew ? '' : ' · já tem'}</small></li>`).join('')}</ul>
      ${pv.total > 8 ? `<p class="muted">e mais ${pv.total - 8}${more > 0 ? '' : ''}.</p>` : ''}</div>`;
  };
  const draw = () => {
    setTimeout(loadPv, 0);
    const dc = dateCols(), cur = NT.dateColOf(conn || {})[0];
    return `<div class="shh"><h3>Trazer do Notion</h3><button class="lk" data-close>fechar</button></div>
    <p class="muted">De: <b>${esc(conn?.name || '—')}</b>${dest === 'tarefas' ? ' · para a masterlist' : ' · para esta lista'}</p>
    ${!conn ? `<p class="muted">${dest === 'tarefas' ? 'Escolha o banco das tarefas em Ajustes › Notion.' : 'Escolha um banco para esta lista no ⋯ dela.'}</p>` : `
    <p class="step"><span>1</span>O quê</p>
    ${dest === 'grade' ? '<p class="muted">Tudo do banco que passar nos filtros abaixo.</p>' : seg('pwhat', what, RANGES)}
    ${what === 'entre' ? `<div class="pit"><div class="dates"><label><small>de</small><input type="date" data-pf value="${from}"></label><label><small>até</small><input type="date" data-pt value="${to}"></label></div></div>` : ''}
    ${what !== 'tudo' ? (dc.length > 1 ? `<label class="srow"><span>Pela data em</span><select data-pdate>${dc.map((k) => `<option${k === cur ? ' selected' : ''}>${esc(k)}</option>`).join('')}</select></label>` : dc.length ? `<p class="muted">Pela coluna de data <b>${esc(cur)}</b>.</p>` : '<p class="muted warn">Este banco não tem coluna de data: escolha “Tudo”.</p>') : ''}
    ${what !== 'tudo' ? tog('pund', undated, 'Também as que não têm data', undated ? 'Entram sem dia: aparecem na masterlist e nas grades que mostram todas.' : '') : ''}
    <p class="step"><span>2</span>Filtros do Notion</p>
    ${fold('pf:' + conn.id, fsum(nCond() ? `${nCond()} ${nCond() === 1 ? 'filtro' : 'filtros'}` : 'Sem filtro', nCond() > 1 ? (PC().join === 'ou' ? 'basta um valer' : 'todos valem') : 'toque para escolher colunas e valores'), conn.schema ? pcondsHTML() : '', false, 'sub')}
    <p class="step"><span>3</span>O que vem de cada tarefa</p>
    ${fold('pm:' + conn.id, fsum('Nome → texto da tarefa', mapSum()), colRows() + '<p class="muted">Vale também para o trazer sozinho.</p>', false, 'sub')}
    ${dest === 'tarefas' ? fold('ps:' + conn.id, fsum('Símbolo', symSum()), symRules().map(symRow).join('') + '<button class="lk" data-sradd>+ regra de símbolo</button><p class="muted">Vale a primeira que bater. Também para o trazer sozinho.</p>', false, 'sub') : ''}
    <p class="muted wherenote">${dest === 'grade' ? 'Os itens entram nesta lista; o que sair do Notion sai dela também. Ela se atualiza sozinha ao abrir.' : `Cada tarefa entra na masterlist com o dia dela (a data do Notion)${undated || what === 'tudo' ? '; as sem data entram sem dia' : ''}. Toda grade de Tarefas que olha para esse dia mostra a tarefa.`}</p>
    ${pvHTML()}
    <button class="btn prim wide" data-pgo${!pv?.total || busy ? ' disabled' : ''}>${busy ? 'Trazendo…' : pv?.total ? `Trazer ${pv.total} ${pv.total === 1 ? 'tarefa' : 'tarefas'}` : 'Trazer'}</button>
    ${msg ? `<p class="msg">${esc(msg)}</p>` : ''}
    ${dest === 'tarefas' ? `<div class="apbox">${tog('papon', conn.autoPull?.on, 'Trazer sozinho', 'Ao abrir o app e a cada 15 minutos, do período abaixo, com os filtros acima.')}${conn.autoPull?.on ? seg('paprange', conn.autoPull.range || 'semana', AP_RANGES) : ''}</div>` : ''}`}`;
  };
  const run = async (redraw) => {
    if (busy || !conn || !pv?.total) return;
    const [x, y] = span();
    if (what === 'tudo' && dest === 'tarefas') {
      if (!confirm(`Importar tudo do banco “${conn.name}”: ${pv.total} tarefas (${pv.added} novas, ${pv.updated} já no Ponto). Continuar?`)) return;
      const w = prompt(`Vão ser importadas ${pv.total} tarefas. Para confirmar, escreva CONFIRMAR`);
      if (String(w || '').trim().toUpperCase() !== 'CONFIRMAR') { msg = 'Nada foi importado.'; redraw(); return; }
    }
    busy = true; msg = ''; redraw();
    try {
      const tg = target();
      const r = await NT.pull(conn, x, y, tg, conn.pullConds, { undated: what === 'tudo' || undated, mirror: dest === 'grade' });
      if (tg.tile) { commit(opts.page); LIST_PULLED[opts.tile.id] = Date.now(); }
      msg = (r.added || r.updated ? `Pronto: ${r.added} ${r.added === 1 ? 'nova' : 'novas'}, ${r.updated} ${r.updated === 1 ? 'atualizada' : 'atualizadas'}.` : `Nada novo: as ${r.total} já estavam iguais.`) + (r.undated && !tg.tile ? ` ${r.undated === 1 ? 'A sem data entrou' : `As ${r.undated} sem data entraram`} sem dia.` : '');
      pvKey = ''; // a prévia muda (as novas agora "já têm")
    } catch (err) { msg = 'Notion: ' + err.message; }
    busy = false; redraw(); render();
  };
  openSheet(draw, {
    click(e, redraw) {
      const d = e.target.closest('button')?.dataset; if (!d) return;
      if (d.pconn) { conn = NT.connById(d.pconn); redraw(); }
      else if (d.papon) { (conn.autoPull ||= {}).on = d.papon === '1'; saveCfg(); redraw(); if (conn.autoPull.on) { toast('Trazer automático ligado'); autoPull(true, conn.id); } }
      else if (d.paprange) { (conn.autoPull ||= {}).range = d.paprange; saveCfg(); redraw(); }
      else if ('pcadd' in d) { PC().list.push({ prop: '', op: '=', val: '' }); saveCfg(); redraw(); }
      else if (d.pcdel != null) { PC().list.splice(+d.pcdel, 1); saveCfg(); redraw(); }
      else if (d.pcj) { PC().join = d.pcj; saveCfg(); redraw(); }
      else if (d.pcrel != null) { const q = PC().list[+d.pcrel]; NT.relPages(conn, q.prop).then(() => SHEET && redraw()).catch((err) => toast('Notion: ' + err.message)); }
      else if (d.pwhat) { what = d.pwhat; msg = ''; redraw(); }
      else if ('sradd' in d) { (conn.rules ||= []).push({ id: uid(), dir: 'in', f: 'cat', prop: '', val: '', av: S.cfg.cats[0]?.id }); FOLD.set('ps:' + conn.id, true); saveCfg(); redraw(); }
      else if ('srdel' in d) { const id = e.target.closest('[data-sr]').dataset.sr; conn.rules = conn.rules.filter((r) => r.id !== id); saveCfg(); redraw(); }
      else if (d.pund) { undated = d.pund === '1'; redraw(); }
      else if ('pgo' in d) run(redraw);

    },
    input(e) {
      const d = e.target.dataset;
      if (d.pcv != null && e.target.tagName === 'INPUT') { PC().list[+d.pcv].val = e.target.value; cfgSoon(); return; }
      if (d.srv != null && e.target.tagName === 'INPUT') { const R = conn.rules.find((r) => r.id === e.target.closest('[data-sr]').dataset.sr); if (R) { R.val = e.target.value; cfgSoon(); } return; }
      if ('pf' in d && isDate(e.target.value)) from = e.target.value;
      else if ('pt' in d && isDate(e.target.value)) to = e.target.value;
    },
    change(e, redraw) {
      const d = e.target.dataset, L = PC().list;
      if (d.pf != null || d.pt != null) { redraw(); return; }
      if (e.target.tagName !== 'SELECT') return;
      if (d.pdate != null) { conn.pullDate = e.target.value; saveCfg(); redraw(); return; }
      const sr = e.target.closest('[data-sr]'), R = sr && conn.rules.find((r) => r.id === sr.dataset.sr);
      if (R) { if (d.srp != null) { R.prop = e.target.value; R.val = conn.schema?.[R.prop] === 'checkbox' ? 'sim' : ''; } else if (d.srv != null) R.val = e.target.value; else if (d.srs != null) R.av = e.target.value; saveCfg(); redraw(); return; }
      if (d.pf != null || d.pt != null) { redraw(); return; }
      if (d.pmap != null) { // coluna do Notion → campo do Ponto (ao trazer)
        const col = d.pmap, f = e.target.value, ms = (conn.map ||= []), mp = ms.find((m) => m.prop === col && m.dir !== 'out');
        if (!f) { if (mp) { if (mp.dir === 'both') mp.dir = 'out'; else ms.splice(ms.indexOf(mp), 1); } }
        else if (mp) mp.f = f;
        else { const same = ms.find((m) => m.f === f && m.dir === 'in'); if (same) same.prop = col; else ms.push({ id: uid(), f, prop: col, dir: 'in' }); }
        saveCfg(); redraw(); return;
      }
      if (d.pcp != null) { const q = L[+d.pcp]; q.prop = e.target.value; q.op = '='; q.val = conn.schema[q.prop] === 'checkbox' ? 'sim' : ''; }
      else if (d.pco != null) L[+d.pco].op = e.target.value;
      else if (d.pcv != null) L[+d.pcv].val = e.target.value;
      else return;
      saveCfg(); redraw();
    },
  });
}

/** Enviar para o Notion quando eu mandar. opts: {conn} (todas as grades ligadas a ele) ou {tile, page} (uma grade, com o filtro dela). */
function sendSheet(opts = {}) {
  const conn = opts.conn || NT.connFor(opts.tile);
  const f = { st: 'afazer', cat: '', due: '', prop: '', val: '', grade: opts.tile ? 'filtro' : 'todas', only: 'novas' };
  const pool = () => {
    const out = [];
    if (opts.tile?.type === 'tarefas') {
      const all = tasksFor(opts.tile, opts.page), items = f.grade === 'filtro' ? visibleItems({ ...viewOf(opts.tile), items: all }, opts.page) : all;
      items.forEach((it) => out.push({ p: TP, t: TT, it }));
    } else if (opts.tile) {
      const items = f.grade === 'filtro' ? visibleItems(opts.tile) : opts.tile.items;
      items.forEach((it) => out.push({ p: opts.page, t: opts.tile, it }));
    } else if (NT.isTasksConn(conn)) {
      S.tasks.forEach((it) => out.push({ p: TP, t: TT, it }));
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
      if (f.due === 'com' && !it.due && !it.day) return false;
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
    <p class="muted">Para: ${esc(conn?.name || '—')}${opts.tile ? ' · desta grade' : NT.isTasksConn(conn) ? ' · todas as tarefas (masterlist)' : ' · todas as listas ligadas a este banco'}</p>
    ${opts.tile ? `<p class="lab">Quais</p>${seg('sgrade', f.grade, [['filtro', 'O que o filtro da grade mostra'], ['todas', 'Tudo da grade']])}` : ''}
    <p class="lab">Estado</p>${seg('sst', f.st, [['afazer', 'Não concluídas'], ['feitas', 'Concluídas'], ['todas', 'Todas']])}
    <p class="lab">Símbolo</p><div class="chips cats"><button data-scat="" aria-pressed="${!f.cat}">Qualquer</button>${S.cfg.cats.map((c) => `<button data-scat="${c.id}" aria-pressed="${f.cat === c.id}">${svg(c.shape, c.color, false, 16)} ${esc(c.name)}</button>`).join('')}</div>
    <p class="lab">Data</p>${seg('sdue', f.due, [['', 'Qualquer'], ['com', 'Com data'], ['semana', 'Nesta semana'], ['atrasadas', 'Atrasadas']])}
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
  if ('bxlsx' in d && book) return exportSheet({ book: book.id });
  if (d.bsort) { S.cfg.bookSort = d.bsort; saveCfg(); render(); return; }
  if (d.bcols) { S.cfg.bookCols = +d.bcols; saveCfg(); render(); return; }
  if ('bfav' in d && book) { book.fav = !book.fav; saveCfg(); render(); toast(book.fav ? 'Favoritado' : 'Saiu dos favoritos'); return; }
  if ('newbook' in d) { const nb = { id: uid(), name: 'Novo caderno', sheets: [], u: Date.now() }; S.cfg.books.push(nb); saveCfg(); editNext = true; go('c/' + nb.id); setTimeout(() => view.querySelector('[data-bname]')?.select(), 50); return; }
  if ('newsheet' in d && book) {
    const p = { id: 'f-' + uid(), kind: 'p', key: '', title: 'Nova folha', showTitle: true, ts: 'm', tiles: [tile('tarefas', { title: '', showTitle: false, scope: 'aqui' })] };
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

function periodosHTML() {
  const ls = PLISTS(), act = ls.filter((L) => !L.arch), arch = ls.filter((L) => L.arch);
  return act.map(plHTML).join('') + (arch.length ? `<details class="help"><summary>Arquivadas (${arch.length})</summary>${arch.map((L) => `<div class="rot arch" data-pl="${L.id}"><div class="er"><b class="grow">${esc(L.name || 'Períodos')}</b><button class="lk" data-plarch>desarquivar</button><button class="ib sm" data-pldel aria-label="Apagar lista">×</button></div><p class="muted">Não aparece na página dos cadernos. Calendários, filtros e atalhos que já usam a lista continuam funcionando.</p></div>`).join('')}</details>` : '');
}
function plHTML(L) {
  const P = pcurrent(L), n = pitems(L).length;
  return `<div class="rot" data-pl="${L.id}">${fold('pl:' + L.id, fsum(esc(L.name || 'Lista sem nome'), `${n} ${n === 1 ? 'período' : 'períodos'}${P ? ' · agora: ' + esc(P.name || '') : ''}`), `
    <div class="er"><input data-plname value="${esc(L.name || '')}" placeholder="Nome (ex.: Semestre, Trimestre)" aria-label="Nome da lista"><button class="ib sm" data-pldel aria-label="Apagar lista">×</button></div>
    <div class="row">${seg('plart', L.art === 'esta' ? 'esta' : 'este', [['este', 'Este'], ['esta', 'Esta']])}<span class="muted grow">Atalho: “${periodLabel(L)}”</span></div>
    ${pitems(L).concat((L.items || []).filter((x) => !(isDate(x.start) && isDate(x.end)))).map((x) => `<div class="pit${pcurrent(L)?.id === x.id ? ' now' : ''}" data-pi="${x.id}"><div class="er"><input data-piname value="${esc(x.name || '')}" placeholder="Nome (ex.: 2027.1)" aria-label="Nome do período">${pcurrent(L)?.id === x.id ? '<span class="tagnow">agora</span>' : ''}<button class="ib sm" data-pidel aria-label="Apagar período">×</button></div><div class="dates"><label><small>começa</small><input type="date" data-pis value="${x.start || ''}"></label><label><small>termina</small><input type="date" data-pie value="${x.end || ''}"></label></div></div>`).join('')}
    <div class="chips"><button data-piadd>+ período</button>${pitems(L).length ? `<a class="btn" href="#periodo/${L.id}">Abrir</a>` : ''}</div>
    <p class="muted">${L.tpl ? 'Os períodos novos nascem com o modelo desta lista.' : 'Para escolher as grades dos períodos, abra um período, toque no lápis e em “Usar como modelo de…”.'}</p>
    <div class="rowend"><button class="lk" data-plarch>arquivar lista</button></div>`)}</div>`;
}
const TMR = new Map();
/** Seções que abrem e fecham nos ajustes (o estado fica guardado enquanto o app está aberto). */
const FOLD = new Map();
document.addEventListener('toggle', (e) => { const k = e.target.dataset?.fold; if (k) FOLD.set(k, e.target.open); }, true); // vale também dentro das folhas
const fold = (key, sum, body, def = false, cls = '') => `<details class="fold ${cls}" data-fold="${key}"${(FOLD.has(key) ? FOLD.get(key) : def) ? ' open' : ''}><summary>${sum}</summary><div class="foldb">${body}</div></details>`;
const fsum = (title, sub) => `<span class="fsum"><b>${title}</b>${sub ? `<small>${sub}</small>` : ''}</span>`;
/** Dias da semana oferecidos nos itens: os da regra "dias da semana", se houver; senão todos. */
const rtWds = (r) => { const w = whenOf(r).flatMap((c) => (c.mode === 'semana' ? c.wd || [] : [])); return w.length ? [...new Set(w)].sort((a, b) => ((a - (S.cfg.weekStart || 0) + 7) % 7) - ((b - (S.cfg.weekStart || 0) + 7) % 7)) : [0, 1, 2, 3, 4, 5, 6].map((i) => (i + (S.cfg.weekStart || 0)) % 7); };
const rotOf = (id) => (S.cfg.rotinas || []).find((x) => x.id === id);
function recHTML() {
  return (S.cfg.recorrentes || []).map((r) => {
    const c = catOf(r.cat), nx = r.next && r.next >= today() ? r.next : nextOccs(r)[0];
    return `<div class="rot" data-rec="${r.id}"><div class="er"><button class="sym" data-reccat aria-label="Trocar símbolo">${svg(c.shape, c.color, false, 18)}</button><input data-rectext value="${esc(r.text || '')}" placeholder="Tarefa (ex.: pagar a luz)" aria-label="Tarefa"><button class="ib sm" data-recdel aria-label="Apagar">×</button></div>
      <button class="whenb" data-recwhen><span>Repete</span><b>${esc(whenSummary(r))}</b><small>${nx ? 'próxima: ' + fmtShort(nx) : 'sem próxima'}</small></button></div>`;
  }).join('');
}
function rotinasHTML() {
  const GRP = { dia: 'cada dia tem a sua lista', semana: 'mesma lista na semana', mes: 'mesma lista no mês' };
  return (S.cfg.rotinas || []).filter((r) => r.v === 2).map((r) => {
    const ls = r.ls || 'check', n = (r.items || []).filter((x) => String(x.text || '').trim()).length;
    const how = `${GRP[r.group || 'dia'] || 'mesma lista no período'} · ${{ nada: 'só as tarefas', dia: 'dia da semana ao lado', data: 'data ao lado' }[r.show || 'nada']}`;
    return `<div class="rot" data-rot="${r.id}">${fold('rot:' + r.id, fsum(esc(r.name || 'Rotina sem nome'), `${esc(whenSummary(r))} · ${n} ${n === 1 ? 'item' : 'itens'}`), `
    <div class="er"><input data-rotname value="${esc(r.name || '')}" placeholder="Nome (ex.: RG)" aria-label="Nome da rotina"><button class="ib sm" data-rotdel aria-label="Apagar rotina">×</button></div>
    <button class="whenb" data-rotwhen><span>Quando acontece</span><b>${esc(whenSummary(r))}</b></button>
    <p class="lab">Itens, na ordem</p><div class="srow"><span class="muted">Marcar com</span>${seg('rotls', ls, [['check', 'Caixinha'], ['simbolos', 'Símbolos'], ['numeros', 'Números'], ['bullets', 'Marcadores']])}</div>
    ${(r.items || []).map((ri, j) => `<div class="er ri" data-ri="${ri.id}">${ls === 'simbolos' ? `<button class="sym" data-ricat aria-label="Trocar símbolo">${svg(catOf(ri.cat).shape, catOf(ri.cat).color, false, 18)}</button>` : `<span class="sym rin" aria-hidden="true">${ls === 'numeros' ? `<span class="num">${j + 1}.</span>` : ls === 'bullets' ? BULLET : CHECK(false)}</span>`}<input data-ritext value="${esc(ri.text || '')}" placeholder="Item" aria-label="Item">${(r.show || 'nada') !== 'nada' ? `<select class="riwd" data-riwd aria-label="Dia em que precisa ser feito"><option value="">${(r.group || 'dia') === 'dia' ? 'o dia' : '—'}</option>${rtWds(r).map((j2) => `<option value="${j2}"${String(ri.wd ?? '') === String(j2) ? ' selected' : ''}>${DIAS3[j2]}</option>`).join('')}</select>` : ''}${j ? '<button class="ib sm" data-riup aria-label="Subir">↑</button>' : ''}<button class="ib sm" data-ridel aria-label="Tirar">×</button></div>`).join('')}
    <button class="lk" data-riadd>+ item</button>
    ${fold('rotx:' + r.id, fsum('Como aparece', how), `<p class="lab">Mesma lista</p>${seg('rotgrp', r.group || 'dia', [['dia', 'Cada dia tem a sua'], ['semana', 'Dias da mesma semana'], ['mes', 'Dias do mesmo mês'], ...PLISTS().map((L) => ['pper:' + L.id, 'Dias do mesmo período (' + esc(L.name || 'Períodos') + ')'])])}
    <p class="lab">Ao lado de cada item</p>${seg('rotshow', r.show || 'nada', [['nada', 'Só as tarefas'], ['dia', 'Dia da semana'], ['data', 'Data']])}
    ${(r.show || 'nada') !== 'nada' ? `<p class="muted">Escolha em cada item o dia da semana em que ele precisa ser feito.${(r.group || 'dia') === 'dia' ? ' Sem escolha, vale o próprio dia.' : ''}</p>` : ''}`, false, 'sub')}`)}</div>`;
  }).join('');
}
function modelosHTML() {
  const ms = S.cfg.modelos || [];
  if (!ms.length) return '<p class="muted">Nenhum ainda.</p>';
  return ms.map((m, i) => `<div class="md" data-md="${m.id}"><div class="mdt"><input class="mdname" data-mdname value="${esc(m.name || '')}" placeholder="Nome do modelo" aria-label="Nome do modelo"><span class="tag">${KN[m.kind] || ''}</span><span class="muted">${esc(tplSummary(m))}</span></div>
    <div class="chips"><a class="btn" href="#modelo/${m.id}">Editar grades</a><button data-mdrules>Quando usar</button>${i ? '<button data-mdup aria-label="Subir">↑</button>' : ''}<button class="danger" data-mddel>Apagar</button></div></div>`).join('');
}
const WHEN_DIA = [['cada', 'A cada X dias, semanas, meses…'], ['semana', 'Dias da semana'], ['diames', 'Dia do mês'], ['nesimo', 'Ex.: 1ª segunda do mês'], ['apos', 'Em relação a outra data…'], ['primeira', 'Primeira semana do mês'], ['ultima', 'Última semana do mês'], ['meses', 'Meses do ano']];
const NTH5 = [[1, '1ª'], [2, '2ª'], [3, '3ª'], [4, '4ª'], [-1, 'Última']];
const wdChips = (attr, i, cur) => `<div class="chips wdc">${WD1.map((l, j) => `<button data-${attr}="${i}|${j}" aria-pressed="${+cur === j}" aria-label="${WDN[j]}">${l}</button>`).join('')}</div>`;
/** Uma condição de "quando" (modelos, recorrentes, rotinas). */
function whenCondUI(w, i, modes) {
  const ref = w.ref || 'nesimo';
  return `<div class="cond" data-ci="${i}">
    ${i ? `<div class="row">${seg('cj', `${i}|${w.join || 'e'}`, [[`${i}|e`, 'e também'], [`${i}|ou`, 'ou então']])}<button class="ib sm" data-cdel2 aria-label="Tirar condição">×</button></div>` : ''}
    ${seg('mdm', `${i}|${w.mode}`, modes.map(([v, l]) => [`${i}|${v}`, l]))}
    ${w.mode === 'semana' ? `<div class="chips wdc">${WD1.map((l, j) => `<button data-mdwd="${i}|${j}" aria-pressed="${(w.wd || []).includes(j)}" aria-label="${WDN[j]}">${l}</button>`).join('')}</div>` : ''}
    ${w.mode === 'diames' ? `<div class="chips doms">${[...Array(31)].map((_, j) => `<button data-mddom="${i}|${j + 1}" aria-pressed="${(w.dom || []).map(Number).includes(j + 1)}">${j + 1}</button>`).join('')}<button data-mddom="${i}|-1" aria-pressed="${(w.dom || []).map(Number).includes(-1)}">último</button></div>` : ''}
    ${w.mode === 'nesimo' ? `${seg('mdn', `${i}|${w.n ?? 1}`, NTH5.map(([v, l]) => [`${i}|${v}`, l]))}${wdChips('mdnwd', i, w.nwd ?? 1)}` : ''}
    ${w.mode === 'apos' ? relUI(w, i, ref) : ''}
    ${w.mode === 'cada' ? cadaUI(w, i) : ''}
    ${w.mode && w.mode !== 'manual' ? `<p class="lab">${w.mode === 'meses' ? 'Meses' : 'Só nestes meses (opcional)'}</p><div class="chips mons">${MES3.map((l, j) => `<button data-mdmo="${i}|${j}" aria-pressed="${(w.months || []).includes(j)}">${l}</button>`).join('')}</div>` : ''}</div>`;
}
/** Editor de "em relação a outra data", em três passos. */
let CADA_REC = false; // a folha aberta é de uma tarefa recorrente (tem "contar da última vez que foi feita")
function cadaUI(w, i) {
  const N = Math.max(1, Math.round(+w.ev || 1)), un = w.un || 'semana', st = isDate(w.st) ? w.st : today(), s0 = parse(st), feita = CADA_REC && w.base === 'feita';
  const P = (v, l) => [`${i}|${v}`, l];
  const pre = [[1, 'dia', 'Todo dia'], [2, 'dia', 'Dia sim, dia não'], [3, 'dia', 'A cada 3 dias'], [15, 'dia', 'A cada 15 dias'], [1, 'semana', 'Toda semana'], [2, 'semana', 'A cada 2 semanas'], [3, 'semana', 'A cada 3 semanas'], [1, 'mes', 'Todo mês'], [2, 'mes', 'A cada 2 meses'], [3, 'mes', 'A cada 3 meses'], [6, 'mes', 'A cada 6 meses'], [1, 'ano', 'Todo ano']];
  const wds = (w.wds?.length ? w.wds : [s0.getDay()]).map(Number), mdom = (w.mdom?.length ? w.mdom : [s0.getDate()]).map(Number);
  const shiftable = un !== 'semana' && !(un === 'dia' && w.cont === 'uteis') && !(un === 'mes' && w.mm === 'util');
  const fdt = (k) => `${+k.slice(8)}/${+k.slice(5, 7)}/${k.slice(0, 4)}`;
  return `<div class="relbox cadabox">
    <p class="step"><span>1</span>A cada</p>
    <div class="row cadarow"><input data-cev="${i}" type="number" min="1" max="999" inputmode="numeric" value="${N}" aria-label="Quantos"> ${seg('cun', `${i}|${un}`, [P('dia', CADA_UN.dia[N === 1 ? 0 : 1]), P('semana', CADA_UN.semana[N === 1 ? 0 : 1]), P('mes', CADA_UN.mes[N === 1 ? 0 : 1]), P('ano', CADA_UN.ano[N === 1 ? 0 : 1])])}</div>
    <div class="chips cadapre">${pre.map(([n, u, l]) => `<button data-cpre="${i}|${n}|${u}" aria-pressed="${N === n && un === u && !(u === 'dia' && w.cont === 'uteis')}">${l}</button>`).join('')}<button data-cpre="${i}|1|util" aria-pressed="${N === 1 && un === 'dia' && w.cont === 'uteis'}">Todo dia útil</button></div>
    ${CADA_REC ? `<p class="lab">Contar a partir</p>${seg('cbase', `${i}|${w.base || 'data'}`, [P('data', 'Da data de início (calendário fixo)'), P('feita', 'Da última vez que foi feita')])}
      <p class="muted">${feita ? `A próxima só aparece depois que a anterior for feita, ${N} ${CADA_UN[un][N === 1 ? 0 : 1]} depois. Se atrasar, ela fica em hoje até você fazer.` : 'As datas seguem o calendário, feita ou não a anterior.'}</p>` : ''}
    <p class="step"><span>2</span>${{ dia: 'Quais dias contam', semana: 'Em quais dias da semana', mes: 'Em que dia do mês', ano: 'Em que dia do ano' }[un]}</p>
    ${un === 'dia' ? seg('ccont', `${i}|${w.cont || 'corridos'}`, [P('corridos', 'Dias corridos'), P('uteis', 'Só dias úteis (seg. a sex.)')]) : ''}
    ${un === 'semana' && !feita ? `<div class="chips wdc">${WD1.map((l, j) => `<button data-cwd="${i}|${j}" aria-pressed="${wds.includes(j)}" aria-label="${WDN[j]}">${l}</button>`).join('')}</div><p class="muted">Dá para escolher vários (ex.: terça e quinta, a cada 2 semanas).</p>` : ''}
    ${un === 'mes' && !feita ? `${seg('cmm', `${i}|${w.mm || 'mesmo'}`, [P('mesmo', `Dia ${s0.getDate()} (o do início)`), P('dia', 'Escolher dias'), P('nesimo', 'nª [dia] da semana'), P('util', 'Dia útil')])}
      ${w.mm === 'dia' ? `<div class="chips doms">${[...Array(31)].map((_, j) => `<button data-cmdom="${i}|${j + 1}" aria-pressed="${mdom.includes(j + 1)}">${j + 1}</button>`).join('')}<button data-cmdom="${i}|-1" aria-pressed="${mdom.includes(-1)}">último</button></div>` : ''}
      ${w.mm === 'nesimo' ? `${seg('cmn', `${i}|${w.mn ?? 1}`, NTH5.map(([v, l]) => P(v, l)))}${wdChips('cmwd', i, w.mwd ?? s0.getDay())}` : ''}
      ${w.mm === 'util' ? seg('cmu', `${i}|${w.mu ?? 1}`, [P(1, '1º'), P(2, '2º'), P(3, '3º'), P(5, '5º'), P(-2, 'Penúltimo'), P(-1, 'Último')]) : ''}
      ${!w.mm || w.mm === 'mesmo' || w.mm === 'dia' ? `<p class="lab">Mês que não tem esse dia (ex.: 31)</p>${seg('cmclamp', `${i}|${w.mclamp || 'ultimo'}`, [P('ultimo', 'Usa o último dia'), P('pula', 'Pula esse mês')])}` : ''}` : ''}
    ${un === 'ano' && !feita ? `${seg('cya', `${i}|${w.ya || 'data'}`, [P('data', `${s0.getDate()} de ${MESES[s0.getMonth()]} (a do início)`), P('nesimo', 'nª [dia] de um mês')])}
      ${w.ya === 'nesimo' ? `<div class="chips mons">${MES3.map((l, j) => `<button data-cym="${i}|${j}" aria-pressed="${+(w.ym ?? s0.getMonth()) === j}">${l}</button>`).join('')}</div>${seg('cyn', `${i}|${w.yn ?? 1}`, NTH5.map(([v, l]) => P(v, l)))}${wdChips('cywd', i, w.ywd ?? s0.getDay())}` : ''}` : ''}
    ${shiftable ? `<p class="lab">Se cair no sábado ou domingo</p>${seg('cfds', `${i}|${w.fds || 'mantem'}`, [P('mantem', 'Fica'), P('seg', 'Passa para segunda'), P('sex', 'Volta para sexta'), P('perto', 'Dia útil mais perto'), ...(feita ? [] : [P('pula', 'Pula')])])}` : ''}
    <p class="step"><span>3</span>${feita ? 'Primeira vez' : 'Começa em'}</p>
    <div class="row cadarow"><input type="date" data-cst="${i}" value="${st}" aria-label="Data de início"><button class="lk" data-csthoje="${i}">hoje</button></div>
    ${feita ? '' : `<p class="step"><span>4</span>Termina</p>
    ${seg('cfim', `${i}|${w.fim || 'nunca'}`, [P('nunca', 'Nunca'), P('ate', 'Numa data'), P('vezes', 'Depois de algumas vezes')])}
    ${w.fim === 'ate' ? `<label class="f">Última data possível<input type="date" data-cate="${i}" value="${esc(w.ate || '')}"></label>` : ''}
    ${w.fim === 'vezes' ? `<div class="row cadarow"><input data-cvezes="${i}" type="number" min="1" inputmode="numeric" value="${Math.max(1, +w.vezes || 1)}" aria-label="Quantas vezes"><span class="muted">${+w.vezes === 1 ? 'vez' : 'vezes'} no total</span></div>` : ''}
    <p class="lab">Exceto nestas datas</p>
    <div class="chips">${(w.exc || []).map((k) => `<button data-cexdel="${i}|${k}" aria-label="Tirar ${fdt(k)}">${fdt(k)} ×</button>`).join('')}</div>
    <div class="row cadarow"><input type="date" data-cexn="${i}" aria-label="Data para pular"><button class="lk" data-cexadd="${i}">+ pular esta data</button></div>`}
    <p class="relsum">${esc(cap(cadaSummary({ ...w, base: feita ? 'feita' : 'data' })))}</p></div>`;
}
function relUI(w, i, ref) {
  const rel = w.rel || 'depois', cnt = w.cnt || 'wd', wds = relWds(w), an = +(w.an ?? 1), offs = w.offs || [];
  const multiWd = (attr) => `<div class="chips wdc">${WD1.map((l, j) => `<button data-${attr}="${i}|${j}" aria-pressed="${wds.includes(j)}" aria-label="${WDN[j]}">${l}</button>`).join('')}</div>`;
  const pls = PLISTS();
  return `<div class="relbox">
    <p class="step"><span>1</span>Em relação a</p>
    ${seg('mref', `${i}|${ref}`, [[`${i}|nesimo`, 'nª [dia] do mês'], [`${i}|diames`, 'Um dia do mês'], [`${i}|data`, 'Uma data'], ...(pls.length ? [[`${i}|pini`, 'Começo de período'], [`${i}|pfim`, 'Fim de período']] : [])])}
    ${ref === 'nesimo' ? `${seg('mrn', `${i}|${w.rn ?? 1}`, NTH5.map(([v, l]) => [`${i}|${v}`, l]))}${wdChips('mrwd', i, w.rwd ?? 1)}` : ''}
    ${ref === 'diames' ? `<div class="chips doms">${[...Array(31)].map((_, j) => `<button data-mrdom="${i}|${j + 1}" aria-pressed="${+(w.rdom ?? 1) === j + 1}">${j + 1}</button>`).join('')}<button data-mrdom="${i}|-1" aria-pressed="${+w.rdom === -1}">último</button></div>` : ''}
    ${ref === 'data' ? `<label class="f">Data<input type="date" data-mrdate="${i}" value="${esc(w.rdate || '')}"></label>` : ''}
    ${(ref === 'pini' || ref === 'pfim') && pls.length > 1 ? seg('mrpl', `${i}|${w.rpl || pls[0].id}`, pls.map((L) => [`${i}|${L.id}`, L.name || 'Períodos'])) : ''}
    <p class="step"><span>2</span>Quando</p>
    ${seg('mrel', `${i}|${rel}`, [[`${i}|depois`, 'Depois'], [`${i}|antes`, 'Antes'], [`${i}|semana`, 'Na mesma semana'], [`${i}|dia`, 'No próprio dia']])}
    ${rel === 'depois' || rel === 'antes' ? `<p class="step"><span>3</span>Contar</p>
      ${seg('mcnt', `${i}|${cnt}`, [[`${i}|wd`, 'Por dia da semana'], [`${i}|dias`, 'Por dias corridos']])}
      ${cnt === 'wd' ? `<p class="lab">Quais dias (dá para escolher vários)</p>${multiWd('mwds')}
        <p class="lab">Qual vez</p>${seg('man', `${i}|${an}`, [...[1, 2, 3, 4].map((v) => [`${i}|${v}`, v + 'ª']), [`${i}|-1`, rel === 'antes' ? 'A primeira do mês' : 'A última do mês'], [`${i}|0`, 'Todas no mês']])}
        <div class="chips"><button data-mincl="${i}" aria-pressed="${!!w.incl}">Contar o próprio dia</button></div>`
      : `<p class="lab">Quantos dias ${rel === 'antes' ? 'antes' : 'depois'} (dá para escolher vários)</p><div class="chips doms">${[1, 2, 3, 4, 5, 6, 7, 10, 14, 15, 21, 28, 30].map((n) => `<button data-moff="${i}|${n}" aria-pressed="${offs.includes(n)}">${n}</button>`).join('')}</div>
        <label class="f">Outros números<input data-moffx="${i}" value="${esc(w.offx || '')}" inputmode="numeric" placeholder="ex.: 45, 60"></label>`}` : ''}
    ${rel === 'semana' ? `<p class="lab">Quais dias da semana (nenhum = todos)</p>${multiWd('mwds')}` : ''}
    <p class="relsum">${esc(cap(aposSummary(w)))}</p></div>`;
}
function whenClick(cs, b, modes) {
  const d = b.dataset, two = (v) => { const [i, x] = String(v).split('|'); return [cs[+i] || {}, x]; };
  const tog = (a, v) => { const i = a.indexOf(v); i >= 0 ? a.splice(i, 1) : a.push(v); a.sort((x, y) => x - y); };
  if (d.mdm) { const [w, x] = two(d.mdm); w.mode = x; if (x === 'cada' && !w.un) Object.assign(w, { ev: 2, un: 'semana', st: today(), wds: [parse(today()).getDay()] }); }
  else if (d.cun) { const [w, x] = two(d.cun); w.un = x; }
  else if (d.cpre) { const [i2, n, u] = d.cpre.split('|'), w = cs[+i2]; if (!w) return false; w.ev = +n; if (u === 'util') { w.un = 'dia'; w.cont = 'uteis'; } else { w.un = u; if (u === 'dia') w.cont = 'corridos'; } }
  else if (d.cbase) { const [w, x] = two(d.cbase); w.base = x; }
  else if (d.ccont) { const [w, x] = two(d.ccont); w.cont = x; }
  else if (d.cwd) { const [w, x] = two(d.cwd); const a = (w.wds = (w.wds?.length ? w.wds : [parse(isDate(w.st) ? w.st : today()).getDay()]).slice()); tog(a, +x); if (!a.length) a.push(+x); }
  else if (d.cmm) { const [w, x] = two(d.cmm); w.mm = x; }
  else if (d.cmdom) { const [w, x] = two(d.cmdom); const a = (w.mdom = (w.mdom?.length ? w.mdom : [parse(isDate(w.st) ? w.st : today()).getDate()]).slice()); tog(a, +x); if (!a.length) a.push(+x); }
  else if (d.cmn) { const [w, x] = two(d.cmn); w.mn = +x; }
  else if (d.cmwd) { const [w, x] = two(d.cmwd); w.mwd = +x; }
  else if (d.cmu) { const [w, x] = two(d.cmu); w.mu = +x; }
  else if (d.cmclamp) { const [w, x] = two(d.cmclamp); w.mclamp = x; }
  else if (d.cya) { const [w, x] = two(d.cya); w.ya = x; }
  else if (d.cym) { const [w, x] = two(d.cym); w.ym = +x; }
  else if (d.cyn) { const [w, x] = two(d.cyn); w.yn = +x; }
  else if (d.cywd) { const [w, x] = two(d.cywd); w.ywd = +x; }
  else if (d.cfds) { const [w, x] = two(d.cfds); w.fds = x; }
  else if (d.cfim) { const [w, x] = two(d.cfim); w.fim = x; if (x === 'vezes' && !w.vezes) w.vezes = 10; if (x === 'ate' && !w.ate) w.ate = ymd(addDays(parse(today()), 90)); }
  else if (d.csthoje != null) { const w = cs[+d.csthoje]; if (w) w.st = today(); }
  else if (d.cexdel) { const [w, x] = two(d.cexdel); w.exc = (w.exc || []).filter((k) => k !== x); }
  else if (d.cexadd != null) { const w = cs[+d.cexadd], v = b.closest('.cadabox')?.querySelector('[data-cexn]')?.value; if (w && isDate(v)) w.exc = [...new Set([...(w.exc || []), v])].sort(); else return false; }
  else if (d.cj) { const [w, x] = two(d.cj); w.join = x; }
  else if (d.mdwd) { const [w, x] = two(d.mdwd); tog((w.wd ||= []), +x); }
  else if (d.mddom) { const [w, x] = two(d.mddom); tog((w.dom ||= []), +x); }
  else if (d.mdn) { const [w, x] = two(d.mdn); w.n = +x; }
  else if (d.mdnwd) { const [w, x] = two(d.mdnwd); w.nwd = +x; }
  else if (d.mdmo) { const [w, x] = two(d.mdmo); tog((w.months ||= []), +x); }
  else if (d.man) { const [w, x] = two(d.man); w.an = +x; }
  else if (d.mawd) { const [w, x] = two(d.mawd); w.awd = +x; }
  else if (d.mref) { const [w, x] = two(d.mref); w.ref = x; }
  else if (d.mrn) { const [w, x] = two(d.mrn); w.rn = +x; }
  else if (d.mrwd) { const [w, x] = two(d.mrwd); w.rwd = +x; }
  else if (d.mrdom) { const [w, x] = two(d.mrdom); w.rdom = +x; }
  else if (d.mrel) { const [w, x] = two(d.mrel); w.rel = x; if (x === 'semana' && !w.wds) w.wds = []; }
  else if (d.mcnt) { const [w, x] = two(d.mcnt); w.cnt = x; }
  else if (d.mrpl) { const [w, x] = two(d.mrpl); w.rpl = x; }
  else if (d.mwds) { const [w, x] = two(d.mwds); const a = (w.wds = relWds(w).slice()); tog(a, +x); if (!a.length && w.rel !== 'semana') a.push(+x); }
  else if (d.moff) { const [w, x] = two(d.moff); tog((w.offs ||= []), +x); }
  else if (d.mincl) { const w = cs[+d.mincl]; if (w) w.incl = !w.incl; }
  else if ('cadd2' in d) cs.push({ join: 'e', mode: modes[0][0] });
  else if ('cdel2' in d) cs.splice(+b.closest('[data-ci]').dataset.ci, 1);
  else return false;
  return true;
}
function whenInput(cs, el) {
  if (el.matches('[data-cev]')) { const w = cs[+el.dataset.cev], n = Math.round(+el.value); if (w && n >= 1) { w.ev = Math.min(999, n); return true; } return false; }
  if (el.matches('[data-cvezes]')) { const w = cs[+el.dataset.cvezes], n = Math.round(+el.value); if (w && n >= 1) { w.vezes = n; return true; } return false; }
  if (el.matches('[data-cst]') && isDate(el.value)) { const w = cs[+el.dataset.cst]; if (w) { w.st = el.value; return true; } }
  if (el.matches('[data-cate]') && (isDate(el.value) || !el.value)) { const w = cs[+el.dataset.cate]; if (w) { w.ate = el.value; return true; } }
  if (el.matches('[data-moffx]')) { const w = cs[+el.dataset.moffx]; if (w) { w.offx = el.value; return true; } }
  if (el.matches('[data-mrdate]') && (isDate(el.value) || !el.value)) { const w = cs[+el.dataset.mrdate]; if (w) { w.rdate = el.value; return true; } }
  return false;
}
/** Folha "quando acontece" de uma tarefa recorrente ou de uma rotina. */
function whenSheet(o, title, after, rec = false) {
  const cs = whenOf(o);
  CADA_REC = rec;
  const draw = () => {
    const nx = nextOccs(o, today(), 5);
    return `<div class="shh"><h3>${esc(title)}</h3><button class="lk" data-close>pronto</button></div>
      ${cs.map((w, i) => whenCondUI(w, i, WHEN_DIA)).join('')}<button class="lk" data-cadd2>+ condição (e / ou)</button>
      <p class="muted">${esc(whenSummary(o))}.</p>
      <p class="lab">Próximas</p><p>${nx.length ? nx.map((k) => { const d = parse(k); return `${DIAS3[d.getDay()]} ${d.getDate()}/${pad(d.getMonth() + 1)}${d.getFullYear() !== new Date().getFullYear() ? '/' + d.getFullYear() : ''}`; }).join(' · ') : '<span class="muted">nenhuma nos próximos dois anos</span>'}</p>`;
  };
  openSheet(draw, {
    click(e, redraw) { const b = e.target.closest('button'); if (b && whenClick(cs, b, WHEN_DIA)) { saveCfg(); redraw(); } },
    input(e) { if (whenInput(cs, e.target)) cfgSoon(); },
    change(e, redraw) { if (whenInput(cs, e.target)) { saveCfg(); redraw(); } },
    close() { CADA_REC = false; saveCfg(); after?.(); },
  });
}
function mdSheet(m) {
  const cs = condsOf(m);
  const MODES = { dia: WHEN_DIA,
    semana: [['cada', 'A cada X semanas…'], ['primeira', 'Primeira semana do mês'], ['ultima', 'Última semana do mês'], ['diames', 'Semana que tem o dia…'], ['nesimo', 'Semana da 1ª segunda…'], ['meses', 'Meses do ano']],
    mes: [['cada', 'A cada X meses…'], ['meses', 'Meses do ano']], ano: [], folha: [] };
  const condUI = (w, i) => whenCondUI(w, i, MODES[m.kind]);
  const auto = cs.length && cs[0].mode !== 'manual';
  const draw = () => `<div class="shh"><h3>Modelo</h3><button class="lk" data-close>pronto</button></div>
    <label class="f">Nome<input data-mdn value="${esc(m.name || '')}" placeholder="ex.: Fim de semana"></label>
    <p class="lab">Para</p>${seg('mdk', m.kind, Object.entries(KN))}
    <p class="lab">Quando usar</p>${seg('mdauto', auto ? 1 : 0, [[0, 'Só quando eu escolher'], ...(MODES[m.kind].length ? [[1, 'Sozinho, por regra']] : [])])}
    ${auto ? cs.map(condUI).join('') + '<button class="lk" data-cadd2>+ condição (e / ou)</button>' : ''}
    ${auto ? `<p class="lab">Se outro modelo também servir</p>${seg('mdj', m.junta ? 1 : 0, [[0, 'Vale a ordem: o de cima ganha'], [1, 'Junta embaixo do outro']])}<p class="muted">A ordem muda com ↑ em Ajustes › Modelos.</p>` : ''}
    <p class="muted">${esc(tplSummary(m))}.</p>`;
  const tog = (a, v) => { const i = a.indexOf(v); i >= 0 ? a.splice(i, 1) : a.push(v); a.sort((x, y) => x - y); };
  openSheet(draw, {
    click(e, redraw) {
      const b = e.target.closest('button'); if (!b) return;
      const d = b.dataset;
      if (d.mdk) { m.kind = d.mdk; cs.splice(0, cs.length, { mode: 'manual' }); }
      else if (d.mdauto) { if (d.mdauto === '1') cs.splice(0, cs.length, { mode: MODES[m.kind][0][0], wd: [] }); else cs.splice(0, cs.length, { mode: 'manual' }); }
      else if (whenClick(cs, b, MODES[m.kind])) {}
      else if (d.mdj) m.junta = d.mdj === '1';
      else return;
      saveCfg(); redraw();
    },
    input(e) { if (e.target.matches('input[data-mdn]')) { m.name = e.target.value; cfgSoon(); } else if (whenInput(cs, e.target)) cfgSoon(); },
    change(e, redraw) { if (whenInput(cs, e.target)) { saveCfg(); redraw(); } },
    close() { saveCfg(); render(); },
  });
}
function tplPickSheet(p) {
  const kn = p.kind === 't' ? p.key : p.kind === 'x' ? (S.cfg.modelos || []).find((x) => x.id === p.key)?.kind : TPLK[p.kind];
  const list = [...['dia', 'semana', 'mes', 'ano'].map((k) => ({ id: 'base:' + k, name: 'Padrão ' + { dia: 'do dia', semana: 'da semana', mes: 'do mês', ano: 'do ano' }[k], kind: k })), ...(S.cfg.modelos || [])];
  list.sort((a, b) => (b.kind === (kn || 'folha')) - (a.kind === (kn || 'folha')));
  const draw = () => `<div class="shh"><h3>Aplicar modelo</h3><button class="lk" data-close>fechar</button></div>
    <p class="muted">Trocar apaga o que está nesta página e põe as grades do modelo. Juntar põe as grades do modelo depois das que já existem.</p>
    ${list.map((m) => `<div class="md"><div class="mdt"><b>${esc(m.name)}</b><span class="tag">${KN[m.kind]}</span></div><div class="chips"><button data-ap="${m.id}|troca">Trocar</button><button data-ap="${m.id}|junta">Juntar no fim</button></div></div>`).join('')}`;
  openSheet(draw, {
    click(e) {
      const b = e.target.closest('[data-ap]'); if (!b) return;
      const [id, how] = b.dataset.ap.split('|');
      const M = id.startsWith('base:') ? null : S.cfg.modelos.find((x) => x.id === id);
      const tiles = M ? M.tiles || [] : tplFor(id.slice(5), nowKey(id.slice(5)));
      if (how === 'troca' && p.tiles.length && !confirm('Trocar as grades desta página pelas do modelo? O que está escrito nela será apagado.')) return;
      // copia com ids novos e guarda a relação (para religar grades ligadas entre si)
      const fresh = freshTiles(tiles), map = tiles.map((x, i) => [x.id, fresh[i].id]);
      const M2 = M && { ...M, ids: (M.ids || []).map(([a, b2]) => [a, (map.find(([x]) => x === b2) || [])[1] || b2]) };
      if (M2 && M.srcPage) for (const t of fresh) if (t.link && t.link.pg === M.srcPage) { const nt = map.find(([o]) => o === (new Map(M.ids || []).get(t.link.tile) || t.link.tile)); if (nt) t.link = { pg: p.id, tile: nt[1] }; }
      if (M2) adaptTiles(fresh, M2, p);
      if (p.virtual && how === 'troca') delete p.virtual;
      // a arrumação personalizada (celular deitado / computador) vem junto
      const srcLay = M ? M.lay : S.cfg.tplLay?.[id.slice(5)];
      const ml = srcLay && remapLay(srcLay, new Map(map));
      if (how === 'troca') { if (ml && Object.keys(ml).length) p.lay = ml; else delete p.lay; }
      else if (ml) for (const [mode, v] of Object.entries(ml)) { if (p.lay?.[mode]) p.lay[mode].order = [...(p.lay[mode].order || []), ...(v.order || [])]; }
      p.tiles = how === 'troca' ? fresh : [...p.tiles, ...fresh];
      commit(p); closeSheet(); toast('Modelo aplicado'); render();
    },
  });
}
function tplNewSheet(p) {
  const m = { id: uid(), name: '', kind: p.kind === 't' ? p.key : TPLK[p.kind] || 'folha', when: { mode: 'manual' } };
  let content = 0;
  const draw = () => `<div class="shh"><h3>Salvar como modelo</h3><button class="lk" data-close>cancelar</button></div>
    <label class="f">Nome<input data-mdn value="${esc(m.name)}" placeholder="ex.: Segunda de aula"></label>
    <p class="lab">Para</p>${seg('mdk', m.kind, Object.entries(KN))}
    <p class="lab">Guardar</p>${seg('mdc', content, [[0, 'Só as grades'], [1, 'Grades e o que está escrito']])}
    <button class="btn prim" data-mdsave>Salvar modelo</button>
    <p class="muted">Depois, em Ajustes › Modelos, você escolhe quando ele vale sozinho.</p>`;
  openSheet(draw, {
    click(e, redraw) {
      const b = e.target.closest('button'); if (!b) return;
      const d = b.dataset;
      if (d.mdk) { m.kind = d.mdk; redraw(); }
      else if (d.mdc) { content = +d.mdc; redraw(); }
      else if ('mdsave' in d) {
        m.name = m.name.trim() || 'Modelo ' + ((S.cfg.modelos || []).length + 1);
        const before = p.tiles.map((x) => x.id);
        m.tiles = freshTiles(p.tiles, !!content);
        m.src = ctxDay(p); m.srcPage = p.id; m.ids = before.map((id, i) => [id, m.tiles[i].id]);
        if (p.lay) m.lay = remapLay(p.lay, new Map(m.ids));
        (S.cfg.modelos ||= []).push(m); saveCfg(); closeSheet(); toast('Modelo salvo'); render();
      }
    },
    input(e) { if ('mdn' in e.target.dataset) m.name = e.target.value; },
  });
}
// ---------------- apagar dados (escolhendo o quê) ----------------
const pageDay = (p) => (p.kind === 'd' || p.kind === 'w' ? p.key : p.kind === 'm' ? p.key + '-01' : p.kind === 'y' ? p.key + '-01-01' : p.kind === 'rt' && /^\d{4}-\d{2}(-\d{2})?$/.test(p.gk || '') ? (p.gk.length === 7 ? p.gk + '-01' : p.gk) : '');
/** Percorre o que seria apagado; com apply=true, apaga. Devolve as contagens. */
function wipeRun(o, apply = false) {
  const td = today(), R = o.when === 'antes' ? { a: '', b: ymd(addDays(parse(td), -1)) } : o.when === 'entre' ? { a: o.a || '', b: o.b || '9999' } : null;
  const inR = (k) => !R || (!!k && k >= R.a && k <= R.b);
  const n = { tasks: 0, texts: 0, habits: 0, mood: 0, counters: 0 }, touched = new Set();
  const walk = (p, ts, fn) => { for (const t of ts || []) { fn(t); if (t.inner) walk(p, [t.inner], fn); } };
  const gone = S.tasks.filter((it) => (it.rot ? o.rot : o.tasks) && (!o.done || it.done) && inR(it.day || it.due || it.created));
  n.tasks += gone.length;
  if (apply && gone.length) { const g = new Set(gone); for (let i = S.tasks.length - 1; i >= 0; i--) if (g.has(S.tasks[i])) S.tasks.splice(i, 1); saveTasks(); }
  for (const p of Object.values(S.pages)) {
    if (!p || p.del) continue;
    const isRot = p.kind === 'rt', pd = pageDay(p);
    walk(p, p.tiles, (t) => {
      if (Array.isArray(t.items) && t.items.length && !isRot && o.tasks) {
        const keep = t.items.filter((it) => !((!o.done || it.done) && inR(p.kind === 'd' ? pd : it.due || pd || it.created)));
        if (keep.length !== t.items.length) { n.tasks += t.items.length - keep.length; if (apply) { t.items = keep; touched.add(p); } }
      }
      if (o.texts && !isRot && inR(pd)) {
        if (t.type === 'texto' && String(t.text || '').trim()) { n.texts++; if (apply) { t.text = ''; touched.add(p); } }
        if (t.type === 'nota' && String(t.note || '').trim()) { n.texts++; if (apply) { t.note = ''; touched.add(p); } }
      }
    });
  }
  const dropKeys = (obj, key) => { let c = 0; for (const k of Object.keys(obj || {})) if (inR(k) && obj[k]) { c++; if (apply) delete obj[k]; } n[key] += c; };
  if (o.habits) for (const h of Object.values(S.marks.m || {})) dropKeys(h, 'habits');
  if (o.mood) dropKeys(S.marks.mood, 'mood');
  if (o.counters) { for (const c of Object.values(S.marks.c || {})) dropKeys(c, 'counters'); dropKeys(S.marks.pomo, 'counters'); }
  if (apply) {
    touched.forEach((p) => { delete p.virtual; savePage(p); });
    if (o.habits || o.mood || o.counters) saveMarks();
    if (o.tasks) { for (const r of S.cfg.recorrentes || []) { r.next = null; r.inst = null; } saveCfg(); recurSoon(500); }
  }
  return n;
}
function wipeSheet() {
  const o = { tasks: true, done: false, rot: true, texts: false, habits: false, mood: false, counters: false, when: 'tudo', a: '', b: today() };
  const draw = () => {
    const n = wipeRun(o), parts = [[n.tasks, 'tarefa', 'tarefas'], [n.texts, 'texto', 'textos'], [n.habits, 'marcação de hábito', 'marcações de hábitos'], [n.mood, 'humor', 'humores'], [n.counters, 'registro de contador', 'registros de contadores']].filter(([x]) => x).map(([x, a, b]) => `${x} ${x === 1 ? a : b}`);
    const any = parts.length;
    return `<div class="shh"><h3>Apagar dados</h3><button class="lk" data-close>cancelar</button></div>
      <p class="lab">O quê</p>
      ${tog('wtasks', o.tasks, 'Tarefas das listas', o.tasks ? '' : 'Das páginas, folhas e cadernos.')}
      ${o.tasks ? `<div class="wsub">${seg('wdone', o.done ? 1 : 0, [[0, 'Todas'], [1, 'Só as concluídas']])}</div>` : ''}
      ${tog('wrot', o.rot, 'Listas das rotinas')}
      ${tog('wtexts', o.texts, 'Textos escritos nas grades', 'Grades de texto e notas.')}
      ${tog('whabits', o.habits, 'Hábitos marcados')}
      ${tog('wmood', o.mood, 'Humor')}
      ${tog('wcounters', o.counters, 'Contadores e pomodoros')}
      <p class="lab">De quando</p>${seg('wwhen', o.when, [['tudo', 'Tudo'], ['antes', 'Antes de hoje'], ['entre', 'Entre datas']])}
      ${o.when === 'entre' ? `<div class="pit"><div class="dates"><label><small>de</small><input type="date" data-wa value="${o.a}"></label><label><small>até</small><input type="date" data-wb value="${o.b}"></label></div></div>` : ''}
      <div class="wsum${any ? '' : ' none'}">${any ? 'Vai apagar: ' + parts.join(', ') + '.' : 'Nada para apagar com essas escolhas.'}</div>
      <button class="btn danger wide" data-wgo${any ? '' : ' disabled'}>Apagar</button>
      <p class="muted">Sempre ficam: modelos, grades, ajustes e conexões. Nada muda no Notion nem no Google Agenda. Para poder voltar, baixe uma cópia antes.</p>`;
  };
  openSheet(draw, {
    click(e, redraw) {
      const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
      const flip = { wtasks: 'tasks', wrot: 'rot', wtexts: 'texts', whabits: 'habits', wmood: 'mood', wcounters: 'counters' };
      for (const [k, f] of Object.entries(flip)) if (d[k] != null) { o[f] = d[k] === '1'; return redraw(); }
      if (d.wdone) { o.done = d.wdone === '1'; return redraw(); }
      if (d.wwhen) { o.when = d.wwhen; return redraw(); }
      if ('wgo' in d) {
        const n = wipeRun(o), tot = Object.values(n).reduce((a, x) => a + x, 0);
        if (!tot) return;
        const w = prompt('Isso não dá para desfazer. Para confirmar, escreva APAGAR');
        if (String(w || '').trim().toUpperCase() !== 'APAGAR') { toast('Nada foi apagado'); return; }
        wipeRun(o, true); closeSheet(); toast('Apagado'); render();
      }
    },
    change(e, redraw) { if (e.target.matches('[data-wa]')) { o.a = e.target.value; redraw(); } else if (e.target.matches('[data-wb]')) { o.b = e.target.value; redraw(); } },
  });
}
async function settingsClick(b, d) {
  const msg = (s) => { const m = $('#msg'); if (m) m.textContent = s; };
  const nmsg = (s) => { const m = $('#nmsg'); if (m) m.textContent = s; };
  const er = b.closest('[data-er]');
  if (er) {
    const [kind, id] = er.dataset.er.split('|');
    const list = listOf(kind), c = list.find((x) => x.id === id);
    if ('ershape' in d) return pickSymbol(c.color, (v) => { c.shape = v; saveCfg(); render(); });
    if ('ercolor' in d) return pop(b, colorPop(), (v) => { c.color = v; saveCfg(); render(); });
    if ('erdel' in d) {
      if (kind === 'cats' && list.length < 2) return toast('Precisa ter pelo menos um símbolo');
      if (!confirm(`Apagar "${c.name}"?`)) return;
      list.splice(list.indexOf(c), 1); saveCfg(); render();
    }
    return;
  }
  const mr = b.closest('[data-moodrow]');
  if ('moodadd' in d) { S.cfg.moods = moodsOf().map((x) => [...x]); S.cfg.moods.push(['Novo', '#b8b2a7']); saveCfg(); render(); return; }
  if (mr && 'mooddel' in d) { if (!confirm('Apagar este humor? Dias marcados com ele ficam sem humor.')) return; const i = +mr.dataset.moodrow; S.cfg.moods = moodsOf().map((x) => [...x]); S.cfg.moods.splice(i, 1); const m = S.marks.mood || {}; for (const k in m) { if (m[k] === i + 1) delete m[k]; else if (m[k] > i + 1) m[k]--; } saveMarks(); saveCfg(); render(); return; }
  if (mr && 'moodup' in d) { const i = +mr.dataset.moodrow; S.cfg.moods = moodsOf().map((x) => [...x]); [S.cfg.moods[i - 1], S.cfg.moods[i]] = [S.cfg.moods[i], S.cfg.moods[i - 1]]; const m = S.marks.mood || {}; for (const k in m) { if (m[k] === i + 1) m[k] = i; else if (m[k] === i) m[k] = i + 1; } saveMarks(); saveCfg(); render(); return; }
  if (mr && 'moodcolor' in d) { const i = +mr.dataset.moodrow; return pop(b, colorPop(), (v) => { S.cfg.moods = moodsOf().map((x) => [...x]); S.cfg.moods[i][1] = v; saveCfg(); render(); }); }
  const br = b.closest('[data-bar]');
  if (br) {
    const list = (S.cfg.bar = barList().map((x) => ({ ...x }))), i = +br.dataset.bar, e = list[i];
    if (d.barv) e.v = d.barv;
    else if ('baricon' in d) return pickSymbol('#1d1c1a', (v) => { e.icon = v; saveCfg(); render(); }, Object.keys(BAR_ICONS).map((k) => ({ v: k, label: k, html: biSvg(k) })));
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
      if ('cxadd' in d) { (r.more ||= []).push({ join: 'e', f: 'done', op: '', av: 'sim' }); saveCfg(); render(); }
      if ('cxdel' in d) { r.more.splice(+b.closest('[data-cx]').dataset.cx, 1); saveCfg(); render(); }
      if ('rdel' in d) { conn.rules = conn.rules.filter((x) => x !== r); saveCfg(); render(); }
      return;
    }
    const mpEl = b.closest('[data-map]');
    if (mpEl) { const mp = conn.map.find((x) => x.id === mpEl.dataset.map); if (d.mdir) mp.dir = d.mdir; else if ('mdel' in d) conn.map = conn.map.filter((x) => x !== mp); else return; saveCfg(); render(); return; }
    if (d.mquick) {
      const f = d.mquick, ok = NT.compatTypes(f), names = Object.keys(conn.schema || {}).filter((k) => ok.includes(conn.schema[k]));
      const want = { done: ['concluída', 'concluido', 'feito', 'feita', 'done', 'check'], due: ['data', 'prazo', 'entrega', 'date'], doneAt: ['concluída em', 'concluido em', 'feito em'], created: ['criada em', 'criado em', 'created'], notes: ['notas', 'obs', 'observações', 'notes'] }[f] || [];
      const nrm = (x) => x.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
      const prop = names.find((k) => want.some((w) => nrm(k) === nrm(w))) || names.find((k) => want.some((w) => nrm(k).includes(nrm(w)))) || (f === 'done' ? names.find((k) => conn.schema[k] === 'checkbox') : names[0]) || '';
      (conn.map ||= []).push({ id: uid(), f, prop, dir: 'both' }); saveCfg(); render();
      toast(prop ? `Ligado a “${prop}”` : 'Nenhuma coluna do mesmo tipo. Use “Criar coluna”.'); return;
    }
    if ('mnew' in d) { (conn.map ||= []).push({ id: uid(), f: 'due', prop: '', dir: 'both' }); saveCfg(); render(); return; }
    if ('mcreate' in d) {
      const mpEl2 = b.closest('[data-map]'), mp = conn.map.find((x) => x.id === mpEl2.dataset.map);
      const label = NT.MAP_FIELDS().find(([v]) => v === mp.f)?.[1] || 'Ponto';
      b.textContent = 'criando…';
      try { await NT.createColumn(conn, label, NT.bestType(mp.f)); mp.prop = label; saveCfg(); toast('Coluna criada no Notion'); } catch (e) { toast('Notion: ' + e.message); }
      render(); return;
    }
    const rl2 = b.closest('[data-rule]');
    if (rl2 && d.rvf != null) { const r = conn.rules.find((x) => x.id === rl2.dataset.rule); r.vf = d.rvf === '1'; saveCfg(); render(); return; }
    if (rl2 && 'rrel' in d) { const r = conn.rules.find((x) => x.id === rl2.dataset.rule); b.textContent = 'carregando…'; try { await NT.relPages(conn, r.prop); } catch (e) { toast('Notion: ' + e.message); } render(); return; }
    if (d.fins != null) { const box = b.closest('.rule'), inp = box.querySelector('[data-rval]'); insertToken(inp, d.fins); inp.dispatchEvent(new Event('input', { bubbles: true })); return; }
    if ('rnew' in d) { (conn.rules ||= []).push({ id: uid(), dir: 'both', f: 'cat', av: S.cfg.cats[0]?.id, prop: '', val: '', tpl: '' }); saveCfg(); render(); return; }
    if ('cdef' in d) { S.cfg.notion.def = conn.id; saveCfg(); render(); return; }
    if (d.apon) { (conn.autoPull ||= {}).on = d.apon === '1'; saveCfg(); render(); if (conn.autoPull.on) { toast('Trazer automático ligado'); autoPull(true); } return; }
    if (d.aprange) { (conn.autoPull ||= {}).range = d.aprange; saveCfg(); render(); return; }
    if ('apnow' in d) { autoPull(true, conn.id); return; }
    if (d.ctasks != null) {
      if (d.ctasks === '1') { connectTasks(conn); toast(`Masterlist ligada a “${conn.name}”`); }
      else if (confirm(`Desligar a masterlist de “${conn.name}”? Nada é apagado; o banco passa para “outros bancos”.`)) NT.setTasksConn('');
      render(); return;
    }
    if (d.rotout) { S.cfg.notion.rotOut = d.rotout === '1'; saveCfg(); render(); return; }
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
  const plEl = b.closest('[data-pl]'), PL = plEl && plist(plEl.dataset.pl);
  if ('plnew' in d) { const t = today(), x = parse(t), lid = uid(); FOLD.set('pl:' + lid, true); PLISTS().push({ id: lid, name: 'Períodos', items: [{ id: uid(), name: 'Período 1', start: t, end: ymd(new Date(x.getFullYear(), x.getMonth() + 3, x.getDate() - 1)) }] }); saveCfg(); render(); return; }
  if (PL) {
    const piEl = b.closest('[data-pi]'), PI = piEl && PL.items.find((x) => x.id === piEl.dataset.pi);
    if ('plarch' in d) { PL.arch = !PL.arch; toast(PL.arch ? 'Lista arquivada' : 'Lista de volta'); }
    else if (d.plart) PL.art = d.plart;
    else if ('pldel' in d) { if (!confirm('Apagar esta lista de períodos? As páginas que já têm conteúdo ficam guardadas, mas sem acesso pela lista.')) return; S.cfg.periodos = PLISTS().filter((x) => x !== PL); }
    else if ('piadd' in d) { const xs = pitems(PL), last = xs.at(-1); const st = last ? ymd(addDays(parse(last.end), 1)) : today(); const len = last ? daysIn(last.start, last.end) : 90; PL.items.push({ id: uid(), name: 'Período ' + (PL.items.length + 1), start: st, end: ymd(addDays(parse(st), len - 1)) }); }
    else if ('pidel' in d && PI) { if (!confirm('Apagar este período?')) return; PL.items = PL.items.filter((x) => x !== PI); }
    else return;
    saveCfg(); render(); return;
  }
  const recEl = b.closest('[data-rec]'), RC = recEl && (S.cfg.recorrentes || []).find((x) => x.id === recEl.dataset.rec);
  if ('recnew' in d) { (S.cfg.recorrentes ||= []).push({ id: uid(), text: '', cat: S.cfg.cats[0]?.id, when: { conds: [{ mode: 'semana', wd: [parse(today()).getDay()] }] } }); saveCfg(); render(); setTimeout(() => view.querySelector('[data-rec]:last-of-type [data-rectext]')?.focus(), 30); return; }
  if (RC) {
    if ('recwhen' in d) return whenSheet(RC, 'Repete', () => recurSoon(50), true);
    if ('recdel' in d) {
      if (!confirm('Apagar esta tarefa recorrente? As que já entraram ficam; a próxima, se ainda não foi feita, sai.')) return;
      const f2 = findItem(RC.inst); if (f2 && !f2.it.done && RC.next >= today()) { f2.t.items.splice(f2.t.items.indexOf(f2.it), 1); savePage(f2.p); if (f2.it.nid) NT.queueArchive(f2.it.nid); }
      S.cfg.recorrentes = S.cfg.recorrentes.filter((x) => x !== RC);
    } else if ('reccat' in d) { const cs = S.cfg.cats, k = cs.findIndex((x) => x.id === RC.cat); RC.cat = cs[(k + 1) % cs.length].id; const f2 = findItem(RC.inst); if (f2 && !f2.it.done) { f2.it.cat = RC.cat; savePage(f2.p); NT.queueItem(f2.p.id, f2.t.id, f2.it.id); } }
    else return;
    saveCfg(); render(); return;
  }
  const rot = b.closest('[data-rot]'), R2 = rot && rotOf(rot.dataset.rot);
  if ('rotnew' in d) { const nid = uid(); FOLD.set('rot:' + nid, true); (S.cfg.rotinas ||= []).push({ id: nid, v: 2, name: '', ls: 'check', group: 'dia', when: { conds: [{ mode: 'semana', wd: [parse(today()).getDay()] }] }, items: [{ id: uid(), text: '', cat: S.cfg.cats[0]?.id }] }); saveCfg(); render(); setTimeout(() => view.querySelector('[data-rot]:last-of-type [data-rotname]')?.focus(), 30); return; }
  if (R2) {
    const ri = b.closest('[data-ri]'), I = ri && R2.items.find((x) => x.id === ri.dataset.ri);
    if ('rotwhen' in d) return whenSheet(R2, 'Quando acontece', () => { syncRoutine(R2); render(); });
    if ('rotdel' in d) { if (!confirm('Apagar esta rotina? As listas que já apareceram nos dias ficam.')) return; S.cfg.rotinas = S.cfg.rotinas.filter((x) => x !== R2); saveCfg(); render(); return; }
    else if (d.rotgrp) R2.group = d.rotgrp;
    else if (d.rotls) R2.ls = d.rotls;
    else if (d.rotshow) R2.show = d.rotshow;
    else if ('riadd' in d) R2.items.push({ id: uid(), text: '', cat: R2.items.at(-1)?.cat || S.cfg.cats[0]?.id });
    else if ('ridel' in d && I) R2.items = R2.items.filter((x) => x !== I);
    else if ('riup' in d && I) { const a = R2.items, i = a.indexOf(I); if (i > 0) [a[i - 1], a[i]] = [a[i], a[i - 1]]; }
    else if ('ricat' in d && I) { const cs = S.cfg.cats, k = cs.findIndex((x) => x.id === I.cat); I.cat = cs[(k + 1) % cs.length].id; }
    else return;
    saveCfg(); syncRoutine(R2); render(); if (d.riadd != null) setTimeout(() => view.querySelector(`[data-rot="${R2.id}"] .ri:last-of-type input`)?.focus(), 30); return;
  }
  const md = b.closest('[data-md]'), M = md && S.cfg.modelos.find((x) => x.id === md.dataset.md);
  if ('mdnew' in d) { const m = { id: uid(), name: 'Novo modelo', kind: 'dia', tiles: freshTiles(tplFor('dia', today()), false), when: { conds: [{ mode: 'semana', wd: [0, 6] }] } }; (S.cfg.modelos ||= []).push(m); saveCfg(); render(); mdSheet(m); return; }
  if (M) {
    if ('mdrules' in d) return mdSheet(M);
    if ('mdup' in d) { const a = S.cfg.modelos, i = a.indexOf(M); if (i > 0) [a[i - 1], a[i]] = [a[i], a[i - 1]]; }
    else if ('mddel' in d) { if (!confirm('Apagar este modelo? As páginas que já foram editadas ficam como estão.')) return; S.cfg.modelos = S.cfg.modelos.filter((x) => x !== M); }
    else return;
    saveCfg(); render(); return;
  }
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
  if ('nretry' in d) { NT.retryFailed(); render(); return; }
  if ('nclear' in d) { NT.clearFailed(); render(); return; }
  if ('noauth' in d) { try { NT.connectAccount(); } catch (e) { nmsg(e.message); } return; }
  if ('nout' in d) { if (confirm('Desconectar a conta do Notion deste app?')) { NT.disconnectAccount(); render(); } return; }
  if ('nlist' in d) return sourcesSheet(d.nrole || 'list');
  if ('ntest' in d) { nmsg('Testando…'); try { await NT.testConnection(); nmsg('Conectado ao Notion ✓'); } catch (e) { nmsg('Não conectou: ' + e.message); } return; }
  if ('ncreate' in d || 'nuse' in d) {
    const link = (b.closest('details')?.querySelector('[data-nparent]')?.value || '').trim();
    if (!link) return nmsg('Cole o link primeiro.');
    nmsg('Conectando…');
    try {
      const before = new Set(NT.conns().map((c) => c.id));
      if ('ncreate' in d) await NT.createDatabase(link); else await NT.addDatabase(link);
      const nc = NT.conns().find((c) => !before.has(c.id));
      if (nc && d.nrole === 'tasks') connectTasks(nc);
      render(); toast(d.nrole === 'tasks' ? 'Masterlist ligada ao banco' : 'Banco conectado');
    } catch (e) { nmsg('Erro: ' + e.message); }
    return;
  }
  if ('xlsx' in d) return exportSheet();
  if ('wipeitems' in d) return wipeSheet();
  if ('gcon' in d) { try { GC.connect(); } catch (err) { toast(err.message); } return; }
  if ('gdiag' in d) { GDIAG = [{ ok: true, txt: 'Verificando…' }]; render(); GC.diagnose().then((r) => { GDIAG = r; render(); }).catch((err) => { GDIAG = [{ ok: false, txt: err.message }]; render(); }); return; }
  if ('greload' in d) { GC.calendars().then(() => render()).catch((err) => toast(err.message)); return; }
  if ('goff' in d) { if (confirm('Desconectar o Google Agenda deste app?')) { GC.disconnect(); render(); } return; }
  if (d.gcal) { const g = S.cfg.gcal; const i = (g.cals ||= []).indexOf(d.gcal); i >= 0 ? g.cals.splice(i, 1) : g.cals.push(d.gcal); saveCfg(); render(); return; }
  if ('avon' in d || 'avsave' in d || 'avtest' in d || 'avoff' in d) return avisosClick(d);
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
  if (e.target.matches('[data-mlq]')) { ML.q = e.target.value; clearTimeout(e.target._t); e.target._t = setTimeout(() => { const pos = e.target.selectionStart; render(true); const i = view.querySelector('[data-mlq]'); if (i) { i.focus(); try { i.setSelectionRange(pos, pos); } catch (er) {} } }, 250); return; }
  if (e.target.matches('[data-mlday]')) { ML.day = e.target.value; return; }
  if (e.target.matches('[data-sq2]')) { SQ = e.target.value; clearTimeout(e.target._t); e.target._t = setTimeout(() => { const box = view.querySelector('#sres'); if (box) box.innerHTML = searchResultsHTML(); }, 120); return; }
  const el = e.target, d = el.dataset;
  if (R.view === 'page') {
    const tEl = el.closest('[data-tile]'), lt = tEl && findTile(cur, tEl.dataset.tile), L = lt && tgt(cur, lt);
    if ('ta' in d && L) { L.t.text = el.value; autosize(el); rowSnapSoon(); commitSoon(L.p); }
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
    if (er && 'ergoalp' in d) { const [, id] = er.dataset.er.split('|'); const c = (S.cfg.counters || []).find((x) => x.id === id); if (!c.goals) c.goals = c.goal ? { dia: c.goal, semana: c.goal, mes: c.goal, ano: c.goal, sempre: c.goal } : {}; c.goals[d.ergoalp] = el.value.replace(/\D/g, ''); cfgSoon(); return; }
    if (er && 'ergoal' in d) { const [, id] = er.dataset.er.split('|'); (S.cfg.counters || []).find((x) => x.id === id).goal = el.value.replace(/\D/g, ''); cfgSoon(); return; }
    if (er && 'ershort' in d) { const [, id] = er.dataset.er.split('|'); const v = el.value.replace(/[^\p{L}\p{N}_-]/gu, '').toLowerCase(); if (v !== el.value) el.value = v; S.cfg.cats.find((x) => x.id === id).short = v; cfgSoon(); return; }
    if (er && 'ername' in d) { const [kind, id] = er.dataset.er.split('|'); listOf(kind).find((x) => x.id === id).name = el.value; cfgSoon(); return; }
    if ('mdname' in d) { const M = (S.cfg.modelos || []).find((x) => x.id === el.closest('[data-md]').dataset.md); if (M) { M.name = el.value; cfgSoon(); } return; }
    const plEl = el.closest('[data-pl]');
    if (plEl) {
      const PL = plist(plEl.dataset.pl), piEl = el.closest('[data-pi]'), PI = piEl && PL.items.find((x) => x.id === piEl.dataset.pi);
      if ('plname' in d) PL.name = el.value;
      else if ('piname' in d) PI.name = el.value;
      else if ('pis' in d && isDate(el.value)) { PI.start = el.value; if (PI.end < PI.start) PI.end = PI.start; }
      else if ('pie' in d && isDate(el.value)) PI.end = el.value;
      cfgSoon(); return;
    }
    const recEl = el.closest('[data-rec]');
    if (recEl && 'rectext' in d) {
      const RC = S.cfg.recorrentes.find((x) => x.id === recEl.dataset.rec); RC.text = el.value;
      const f2 = findItem(RC.inst); if (f2 && !f2.it.done) { f2.it.text = el.value; clearTimeout(TMR.get(RC.id)); TMR.set(RC.id, setTimeout(() => { savePage(f2.p); NT.queueItem(f2.p.id, f2.t.id, f2.it.id); }, 800)); }
      cfgSoon(); recurSoon(1500); return;
    }
    const rot = el.closest('[data-rot]');
    if (rot) {
      const R2 = rotOf(rot.dataset.rot);
      if ('rotname' in d) R2.name = el.value;
      else if ('ritext' in d) { const I = R2.items.find((x) => x.id === el.closest('[data-ri]').dataset.ri); I.text = el.value; }
      cfgSoon(); clearTimeout(TMR.get(R2.id)); TMR.set(R2.id, setTimeout(() => syncRoutine(R2), 800)); return;
    }
    const pr = el.closest('[data-pr]');
    if (pr) {
      const x = S.cfg.props.find((y) => y.id === pr.dataset.pr);
      if ('prname' in d) x.name = el.value; else if ('propts' in d) x.options = el.value;
      cfgSoon(true); return;
    }
    if ('name' in d) { S.cfg.name = el.value; cfgSoon(); return; }
    if ('moodname' in d) { const i = +el.closest('[data-moodrow]').dataset.moodrow; S.cfg.moods = moodsOf().map((x) => [...x]); S.cfg.moods[i][0] = el.value; cfgSoon(); return; }
    if ('barlabel' in d) { const i = +el.closest('[data-bar]').dataset.bar; S.cfg.bar = barList().map((x) => ({ ...x })); S.cfg.bar[i].label = el.value; cfgSoon(); renderBar(); return; }
    if (d.nf) { S.cfg.notion = { ...S.cfg.notion, [d.nf]: el.value.trim() }; cfgSoon(); return; }
    const cn = el.closest('[data-conn]'), conn = cn && NT.connById(cn.dataset.conn);
    if (conn && 'cname' in d) { conn.name = el.value; cfgSoon(); return; }
    const rl = el.closest('[data-rule]');
    if (conn && rl && el.tagName === 'INPUT') { const r = conn.rules.find((x) => x.id === rl.dataset.rule), cx = el.closest('[data-cx]'), q = cx ? r.more[+cx.dataset.cx] : r; if ('rprop' in d) r.prop = el.value; else if ('rval' in d) { r.val = el.value; formulaHelp(el, conn); } else if ('rav' in d) q.av = el.value; cfgSoon(); }
    const mpEl = el.closest('[data-map]');
    if (conn && mpEl && el.tagName === 'INPUT' && 'mprop' in d) { conn.map.find((x) => x.id === mpEl.dataset.map).prop = el.value; cfgSoon(); }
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
  const mpEl = el.closest('[data-map]');
  if (conn && mpEl && el.tagName === 'SELECT') { const mp = conn.map.find((x) => x.id === mpEl.dataset.map); if ('mf' in d) mp.f = el.value; else if ('mprop' in d) mp.prop = el.value; saveCfg(); render(); return; }
  const rl = el.closest('[data-rule]');
  if (conn && rl && el.tagName === 'SELECT') {
    const r = conn.rules.find((x) => x.id === rl.dataset.rule), cx = el.closest('[data-cx]'), q = cx ? r.more[+cx.dataset.cx] : r;
    if ('rf' in d) { q.f = el.value; q.op = ''; q.av = el.value === 'cat' ? S.cfg.cats[0]?.id : el.value === 'done' ? 'sim' : ''; saveCfg(); render(); }
    else if ('cj' in d) { q.join = el.value; saveCfg(); }
    else if ('rop' in d) { q.op = el.value; saveCfg(); render(); }
    else if ('rprop' in d) { r.prop = el.value; r.vf = false; r.val = ''; saveCfg(); render(); }
    else if ('rvsel' in d) { r.val = el.value; saveCfg(); }
    else if ('rav' in d) { q.av = el.value; saveCfg(); }
    else if ('rtpl' in d) { r.tpl = el.value; saveCfg(); }
    return;
  }
  if ('baradd' in d && el.value) { S.cfg.bar = [...barList(), { k: el.value, v: ['casa', 'ajustes'].includes(el.value) ? 'icone' : 'texto' }]; saveCfg(); render(); return; }
  if ('home' in d) { S.cfg.home = el.value; saveCfg(); toast('Página inicial salva'); return; }
  if ('riwd' in d) { const R2 = rotOf(el.closest('[data-rot]').dataset.rot), I = R2?.items.find((x) => x.id === el.closest('[data-ri]').dataset.ri); if (I) { I.wd = el.value === '' ? null : +el.value; saveCfg(); syncRoutine(R2); } return; }
  if ('prconn' in d || 'prcol' in d) {
    const x = S.cfg.props.find((y) => y.id === el.closest('[data-pr]').dataset.pr);
    if ('prconn' in d) { x.rconn = el.value; x.rcol = ''; } else x.rcol = el.value;
    const c = NT.connById(x.rconn);
    if (c && x.rcol) { c.map = (c.map || []).filter((m) => m.f !== 'p:' + x.id); c.map.push({ id: uid(), f: 'p:' + x.id, prop: x.rcol, dir: 'both' }); }
    saveCfg(); render(); return;
  }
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
  if (e.key !== 'Enter' || e.isComposing) {
    if (e.key === 'Escape' && el.dataset.waddin) { WADD = null; render(); }
    if (e.key === 'Escape' && 'addin' in el.dataset && ADDING) { const tid = ADDING; ADDING = null; el.value = ''; refreshTile(tid); }
    return;
  }
  if (el.matches('[data-mlnew]')) { e.preventDefault(); mlAdd(); return; }
  if (el.matches('[data-addin]')) {
    e.preventDefault();
    const text = el.value.trim(); if (!text) return;
    const lt = findTile(cur, el.closest('[data-tile]').dataset.tile);
    if (lt.type === 'tarefas') addTaskIn(lt, cur, text, viewOf(lt).addCat || S.cfg.cats[0]?.id); // entra na masterlist
    else { const L = tgt(cur, lt); addItem(L.p, L.t, text, L.t.addCat || S.cfg.cats[0]?.id, lt.flt); }
    refreshTile(lt.id);
    view.querySelector(`[data-tile="${lt.id}"] .addin`)?.focus();
  } else if (el.matches('[data-waddin]')) {
    e.preventDefault();
    const text = el.value.trim(), k = el.dataset.waddin, tid = el.closest('[data-tile]').dataset.tile;
    if (!text) { WADD = null; refreshTile(tid); return; }
    sendTask(newTask({ text, cat: WCAT || S.cfg.cats[0]?.id, day: k })); saveTasks(); WCAT = null;
    refreshTile(tid);
    view.querySelector(`[data-waddin="${k}"]`)?.focus();
  }
});
view.addEventListener('focusout', (e) => {
  if (e.target.matches?.('[data-addin]') && ADDING) {
    const tid = ADDING, el = e.target;
    setTimeout(() => { if (ADDING === tid && !el.value.trim() && !view.querySelector(`[data-tile="${tid}"]`)?.contains(document.activeElement) && !POP && !SHEET) { ADDING = null; refreshTile(tid); } }, 150);
  }
  setTimeout(() => { if (pendingRender && !SHEET) render(); }, 0);
});

// ---------------- lápis: arrastar a grade (⠿) e as bordas ----------------
let TD = null;
view.addEventListener('pointerdown', (e) => {
  if (!editing || R.view !== 'page') return;
  const grip = e.target.closest('[data-tgrip]'), rz = e.target.closest('[data-rz]');
  if (!grip && !rz) return;
  const el = e.target.closest('.tile'), grid = el.parentElement;
  e.preventDefault();
  const r = el.getBoundingClientRect(), g = grid.getBoundingClientRect();
  const cs = getComputedStyle(grid), gap = parseFloat(cs.columnGap) || 10, row = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--row')) || 44;
  const nc = cs.gridTemplateColumns.split(' ').length || 6;
  TD = { el, grid, nc, mode: grip ? 'move' : rz.dataset.rz, x: e.clientX, y: e.clientY, w0: r.width, h0: r.height, colW: (g.width - (nc - 1) * gap) / nc, gap, row };
  el.classList.add('dragtile'); document.body.classList.add('dragmode');
  try { el.setPointerCapture?.(e.pointerId); } catch (err) {}
});
view.addEventListener('pointermove', (e) => {
  if (!TD) return;
  e.preventDefault();
  const { el, grid } = TD;
  if (TD.mode === 'move') {
    el.style.transform = `translate(${e.clientX - TD.x}px, ${e.clientY - TD.y}px)`;
    el.style.pointerEvents = 'none';
    const under = document.elementFromPoint(e.clientX, e.clientY)?.closest('.tile');
    el.style.pointerEvents = '';
    if (under && under !== el && under.parentElement === grid) {
      const ur = under.getBoundingClientRect(), after = e.clientX > ur.left + ur.width / 2 || e.clientY > ur.bottom - 8;
      const ref = after ? under.nextElementSibling : under;
      if (ref !== el && ref !== el.nextElementSibling || !after) { const before = el.getBoundingClientRect(); grid.insertBefore(el, ref); const a2 = el.getBoundingClientRect(); TD.x += a2.left - before.left; TD.y += a2.top - before.top; el.style.transform = `translate(${e.clientX - TD.x}px, ${e.clientY - TD.y}px)`; }
    }
    if (e.clientY < 70) scrollBy(0, -10); else if (e.clientY > innerHeight - 90) scrollBy(0, 10);
    return;
  }
  if (TD.mode === 'r' || TD.mode === 'c') {
    const w = Math.min(TD.nc || 6, Math.max(1, Math.round((TD.w0 + (e.clientX - TD.x) + TD.gap) / (TD.colW + TD.gap))));
    el.style.setProperty('--w', w); TD.w = w;
  }
  if (TD.mode === 'b' || TD.mode === 'c') {
    const h = Math.min(20, Math.max(1, Math.round((TD.h0 + (e.clientY - TD.y) + TD.gap) / (TD.row + TD.gap))));
    el.style.setProperty('--h', h); el.style.setProperty('--fw', h); el.classList.add('fixh'); if (![...el.classList].some((c) => c.startsWith('ov-'))) el.classList.add('ov-rola'); TD.h = h;
  }
  // guias: grades que terminam na mesma linha ou coluna
  const me = el.getBoundingClientRect();
  grid.querySelectorAll('.tile').forEach((o) => { if (o === el) return; const r2 = o.getBoundingClientRect(); o.classList.toggle('alignb', Math.abs(r2.bottom - me.bottom) < 3); o.classList.toggle('alignr', Math.abs(r2.right - me.right) < 3); });
});
function endTileDrag() {
  if (!TD) return;
  const { el, grid, mode } = TD; const td = TD; TD = null;
  el.classList.remove('dragtile'); el.style.transform = ''; document.body.classList.remove('dragmode');
  grid.querySelectorAll('.alignb,.alignr').forEach((o) => o.classList.remove('alignb', 'alignr'));
  const p = cur;
  const cm = customLay(p);
  if (mode === 'move') {
    const ids = [...grid.querySelectorAll(':scope > .tile')].map((x) => x.dataset.tile);
    if (cm) p.lay[cm].order = ids;
    else p.tiles.sort((a, b) => ids.indexOf(a.id) - ids.indexOf(b.id));
  } else {
    const t = findTile(p, el.dataset.tile);
    if (td.w) setLay(p, t, 'w', td.w);
    if (td.h) { setLay(p, t, 'h', td.h); if (!eff(t, p).ov) setLay(p, t, 'ov', 'rola'); }
  }
  noClick = true; setTimeout(() => { noClick = false; }, 60);
  commit(p); render();
}
addEventListener('pointerup', endTileDrag);
addEventListener('pointercancel', endTileDrag);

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
document.addEventListener('touchmove', (e) => { if (DR?.active || TD) e.preventDefault(); }, { passive: false });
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
addEventListener('hashchange', () => { editing = editNext; editNext = false; ADDING = null; ZOOM = null; document.body.classList.remove('zooming'); WADD = null; closeSheet(); render(true); window.scrollTo(0, 0); });
on('change', () => { if (!SHEET) render(); else pendingRender = true; });
on('status', () => { if (R.view === 'ajustes') render(); });
on('auth', () => render());
on('icons', (c) => registerIcons(c));
on('change', (k) => { if (k === 'cfg' || k === 'all') NT.kick(200); });
NT.onNotion(() => { const m = $('#nmsg'); if (m) m.textContent = (NT.N.pending ? NT.N.pending + ' na fila para o Notion. ' : 'Notion em dia. ') + (NT.N.error || ''); });

// dia virou enquanto o app estava aberto
let lastDay = today();
document.addEventListener('visibilitychange', () => { if (!document.hidden && today() !== lastDay) { lastDay = today(); recurSoon(0); render(); } });
setInterval(() => { if (today() !== lastDay) { lastDay = today(); recurSoon(0); render(); } }, 60000);

// masterlist: com conta, espera a primeira sincronização; sem conta, converte já
let hadOwner = false; try { hadOwner = !!localStorage.getItem('ponto:owner'); } catch (e) {}
if (!S.configured || !hadOwner) startMaster();
render();
document.body.classList.remove('snap');
setTimeout(() => { try { migrateRot(); } catch (e) { console.warn(e); } recurSoon(0); }, 400);
on('change', (k) => { if (k === 'cfg' || k === 'all') recurSoon(2000); });
// Sincronização e o resto só depois que a tela já apareceu.
requestAnimationFrame(() => setTimeout(() => { initSync(); NT.kick(3000); }, 30));
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
