// =============================================================
//  Notion. O navegador não pode falar direto com a API do Notion (CORS),
//  então as chamadas passam por um conector seu (Cloudflare Worker,
//  notion-worker.js) que guarda o token do Notion.
//
//  Vários bancos: cada um é uma "conexão" em S.cfg.notion.dbs. Cada grade de
//  lista escolhe o banco dela (ou o padrão, ou nenhum). Tudo que é criado ou
//  alterado entra numa fila e vai para o banco da grade. Do Notion para cá,
//  só quando você pede: tudo, esta semana, ou de uma data a outra.
// =============================================================
import { S, saveCfg, savePage, lsGet, lsSet, uid, tile, clone } from './store.js';

const API_VERSION = '2025-09-03';
const listeners = new Set();
export const onNotion = (fn) => (listeners.add(fn), () => listeners.delete(fn));
const emit = () => listeners.forEach((f) => { try { f(); } catch (e) { console.error(e); } });
const norm = (s) => String(s ?? '').trim().toLowerCase();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

let queue = lsGet('nq', []);
let running = false;
export const N = { error: '', get pending() { return queue.length; } };
const cfg = () => (S.cfg.notion ||= { url: '', key: '', auto: true, dbs: [], def: '' });

/** Migra a configuração antiga (um banco só) para a lista de bancos. */
export function conns() {
  const n = cfg();
  if (!n.dbs) n.dbs = [];
  if (n.db && !n.dbs.length) {
    n.dbs.push({ id: 'n-' + uid(), name: n.dbTitle || 'Ponto', db: n.db, ds: n.ds || '', schema: n.schema || null, templates: n.templates || [], rules: n.rules || [], tplDefault: n.tplDefault || '' });
    n.def = n.dbs[0].id;
  }
  if (n.db) { delete n.db; delete n.ds; delete n.schema; delete n.templates; delete n.rules; delete n.tplDefault; }
  if (n.dbs.length && !n.dbs.some((c) => c.id === n.def)) n.def = n.dbs[0].id;
  return n.dbs;
}
export const connById = (id) => conns().find((c) => c.id === id);
/** Conectado: pela conta (OAuth) ou pela chave do conector. */
export const linked = () => !!(cfg().url && (cfg().token || cfg().key));
export const ready = () => linked() && conns().length > 0;
/** Banco de uma grade. Sem banco escolhido, a grade fica só no app. */
export function connFor(t) {
  if (!t || !t.ndb || t.ndb === 'none' || !linked()) return null;
  return connById(t.ndb) || null;
}

export const base = () => (cfg().url || '').trim().replace(/\/+$/, '');
async function call(method, path, body, retry = true) {
  if (!base()) throw new Error('Falta o endereço do conector.');
  const headers = { 'content-type': 'application/json', 'notion-version': API_VERSION };
  if (cfg().token) headers['x-notion-token'] = cfg().token; else headers['x-ponto-key'] = cfg().key || '';
  const r = await fetch(base() + path, { method, headers, body: body ? JSON.stringify(body) : undefined });
  let j = {};
  try { j = await r.json(); } catch (e) {}
  if (r.status === 401 && retry && cfg().refresh) { await refreshToken(); return call(method, path, body, false); }
  if (!r.ok) throw new Error(j.message || 'Erro ' + r.status);
  return j;
}
async function refreshToken() {
  const r = await fetch(base() + '/oauth/refresh', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ refresh_token: cfg().refresh }) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j.access_token) throw new Error('A conexão com o Notion expirou. Conecte de novo em Ajustes › Notion.');
  S.cfg.notion = { ...cfg(), token: j.access_token, refresh: j.refresh_token || cfg().refresh }; saveCfg();
}

/** Abre o login do Notion. O conector devolve o acesso por mensagem (ou pelo endereço, se a janela não abrir). */
export function connectAccount() {
  if (!base()) throw new Error('Cole primeiro o endereço do conector.');
  const state = Math.random().toString(36).slice(2);
  sessionStorage.setItem('ponto:oauth', state);
  const ret = location.origin + location.pathname;
  const url = `${base()}/oauth/start?state=${state}&ret=${encodeURIComponent(ret)}`;
  const w = window.open(url, 'ponto-notion', 'width=520,height=720');
  if (!w) location.href = url;
}
export function receiveAccount(data) {
  if (!data || !data.access_token) return false;
  const st = sessionStorage.getItem('ponto:oauth');
  if (st && data.state && data.state !== st) return false;
  sessionStorage.removeItem('ponto:oauth');
  S.cfg.notion = { ...cfg(), token: data.access_token, refresh: data.refresh_token || '', workspace: data.workspace_name || '', owner: data.owner_name || '' };
  saveCfg(); emit();
  return true;
}
export function disconnectAccount() { S.cfg.notion = { ...cfg(), token: '', refresh: '', workspace: '', owner: '' }; saveCfg(); emit(); }

/** Bancos que a conta pode ver (para escolher sem colar link). */
export async function listSources() {
  const out = [];
  let cursor;
  do {
    const r = await call('POST', '/v1/search', { filter: { property: 'object', value: 'data_source' }, page_size: 100, ...(cursor ? { start_cursor: cursor } : {}) });
    for (const x of r.results || []) out.push({ ds: x.id, db: x.parent?.database_id || x.database_parent?.database_id || '', name: (x.title || []).map((t) => t.plain_text).join('') || 'Sem título' });
    cursor = r.has_more ? r.next_cursor : null;
  } while (cursor && out.length < 300);
  return out;
}
export async function addSource(x) {
  if (conns().some((c) => c.ds === x.ds)) throw new Error('Esse banco já está conectado.');
  const c = { id: 'n-' + uid(), name: x.name, db: x.db, ds: x.ds, schema: null, templates: [], rules: [], tplDefault: '' };
  await loadSchema(c, true);
  conns().push(c); if (!cfg().def) cfg().def = c.id; saveCfg(); emit();
  return c;
}
/** O banco tem um "data source" (a tabela); a API nova usa o id dele. */
async function ds(c) {
  if (c.ds) return c.ds;
  const db = await call('GET', '/v1/databases/' + c.db);
  const id = db.data_sources?.[0]?.id;
  if (!id) throw new Error('Não achei a tabela desse banco no Notion.');
  c.ds = id; saveCfg();
  return id;
}

// ---------------- Fila ----------------
const saveQ = () => { lsSet('nq', queue); emit(); };
/** force: envia mesmo se o envio automático estiver desligado (no geral ou nesse banco). */
export function queueItem(pageId, tileId, itemId, force = false) {
  if (!ready()) return;
  if (!force) {
    if (cfg().auto === false) return;
    const t = S.pages[pageId]?.tiles?.find((x) => x.id === tileId), c = connFor(t);
    if (!c || c.auto === false) return;
  }
  queue = queue.filter((j) => !(j.k === 'up' && j.item === itemId));
  queue.push({ k: 'up', pg: pageId, tile: tileId, item: itemId });
  saveQ(); kick();
}
export function queueArchive(nid) { if (!nid || !linked()) return; queue.push({ k: 'arch', nid }); saveQ(); kick(); }
export function queueSchema(connId) {
  if (!ready()) return;
  const ids = connId ? [connId] : conns().map((c) => c.id);
  queue = queue.filter((j) => !(j.k === 'schema' && ids.includes(j.conn)));
  queue.unshift(...ids.map((conn) => ({ k: 'schema', conn })));
  saveQ(); kick();
}
let kickT = null;
export function kick(ms = 1200) { clearTimeout(kickT); kickT = setTimeout(run, ms); }
async function run() {
  if (running || !ready() || !navigator.onLine) return;
  running = true;
  while (queue.length) {
    try { await doJob(queue[0]); queue.shift(); N.error = ''; saveQ(); }
    catch (e) { console.warn(e); N.error = e.message; emit(); running = false; setTimeout(run, 30000); return; }
    await sleep(350);
  }
  running = false;
}
addEventListener('online', () => kick(500));

function findItem(pg, tileId, itemId) {
  const p = S.pages[pg];
  if (!p) return null;
  const t = p.tiles.find((x) => x.id === tileId), it = t?.items?.find((x) => x.id === itemId);
  if (it) return { p, t, it };
  for (const t2 of p.tiles) { const i2 = t2.items?.find((x) => x.id === itemId); if (i2) return { p, t: t2, it: i2 }; }
  return null;
}

// ---------------- Montar propriedades ----------------
const rt = (s) => (s ? [{ type: 'text', text: { content: String(s).slice(0, 2000) } }] : []);
const sel = (s) => (s ? { name: String(s).replace(/,/g, ' ').slice(0, 100) } : null);
const dt = (s) => (s ? { start: s } : null);
const truthy = (v) => ['sim', 's', 'true', '1', 'x', '✓', 'marcado', 'marcada', 'yes'].includes(norm(v));

export function sourceName(p) {
  if (!p) return '';
  if (p.kind === 'd') { const [y, m, d] = p.key.split('-'); return `Dia ${d}/${m}/${y}`; }
  if (p.kind === 'w') { const [y, m, d] = p.key.split('-'); return `Semana de ${d}/${m}/${y}`; }
  if (p.kind === 'm') { const [y, m] = p.key.split('-'); return `Mês ${m}/${y}`; }
  const book = S.cfg.books.find((b) => b.sheets.includes(p.id));
  return (book ? book.name + ' › ' : '') + (p.title || 'Folha');
}

// Fórmulas: {texto} {simbolo} {feito} {data} {prazo} {criada} {concluida} {notas} {folha} {caderno} {grade} {hoje} {prop:Nome}
// Datas aceitam dias a mais ou a menos: {prazo+2}, {hoje-1}.
const ymdOf = (x) => `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
const addD = (s, n) => { const [y, m, d] = s.slice(0, 10).split('-').map(Number); return ymdOf(new Date(y, m - 1, d + n, 12)); };
export const FIELDS = [
  ['texto', 'Texto da tarefa'], ['simbolo', 'Nome do símbolo'], ['feito', '"sim" ou "não"'], ['data', 'Dia da página (aaaa-mm-dd)'],
  ['prazo', 'Prazo'], ['criada', 'Criada em'], ['concluida', 'Concluída em'], ['notas', 'Notas'], ['folha', 'Folha ou página'],
  ['caderno', 'Caderno'], ['grade', 'Título da grade'], ['hoje', 'Data de hoje'],
];
export const FORMATS = [['maiusculas', 'TUDO MAIÚSCULO'], ['minusculas', 'tudo minúsculo'], ['inicial', 'Primeira maiúscula'], ['dd/mm', 'data 30/11'], ['dd/mm/aaaa', 'data 30/11/2026'], ['semana', 'dia da semana'], ['mes', 'nome do mês']];
const MESES_ = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const DIAS_ = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
function fieldVal(name, arg, it, p, t) {
  const book = p && S.cfg.books.find((b) => b.sheets.includes(p.id));
  const cat = S.cfg.cats.find((c) => c.id === it.cat);
  const k = norm(name);
  if (k === 'prop') { const pr = S.cfg.props.find((x) => norm(x.name) === norm(arg)); let v = pr ? it.props?.[pr.id] ?? '' : ''; if (v === true) v = 'sim'; if (v === false) v = 'não'; return v; }
  if (k === 'notion') return it.np?.[Object.keys(it.np || {}).find((x) => norm(x) === norm(arg))] ?? '';
  return {
    texto: it.text, simbolo: cat?.name || '', feito: it.done ? 'sim' : 'não', data: p?.kind === 'd' ? p.key : '', prazo: it.due || '',
    criada: it.created || '', concluida: it.doneAt || '', notas: it.notes || '', folha: p?.kind === 'p' ? p.title || '' : sourceName(p),
    caderno: book?.name || '', grade: t?.title || '', hoje: ymdOf(new Date()),
  }[k];
}
/** Valor de um pedaço "campo", "campo+2", "prop:Nome", "notion:Coluna" (sem formatação). */
function evalRef(ref, it, p, t) {
  const m = ref.trim().match(/^([a-zà-ú]+)(?::([^+\-|]+?))?\s*(?:([+-])\s*(\d+))?$/i);
  if (!m) return null;
  let v = fieldVal(m[1], m[2], it, p, t);
  if (v === undefined) return null;
  if (m[3] && /^\d{4}-\d{2}-\d{2}/.test(v)) v = addD(v, (m[3] === '-' ? -1 : 1) * +m[4]);
  return String(v ?? '');
}
function fmt(v, f) {
  const d = /^\d{4}-\d{2}-\d{2}/.test(v) ? v.slice(0, 10).split('-').map(Number) : null;
  switch (norm(f).normalize('NFD').replace(/[\u0300-\u036f]/g, '')) {
    case 'maiusculas': return v.toUpperCase();
    case 'minusculas': return v.toLowerCase();
    case 'inicial': return v.charAt(0).toUpperCase() + v.slice(1);
    case 'dd/mm': return d ? `${String(d[2]).padStart(2, '0')}/${String(d[1]).padStart(2, '0')}` : v;
    case 'dd/mm/aaaa': return d ? `${String(d[2]).padStart(2, '0')}/${String(d[1]).padStart(2, '0')}/${d[0]}` : v;
    case 'semana': return d ? DIAS_[new Date(d[0], d[1] - 1, d[2]).getDay()] : v;
    case 'mes': return d ? MESES_[d[1] - 1] : v;
    default: return v;
  }
}
/**
 * Fórmulas: texto com campos entre chaves.
 *   {texto} {prazo-2} {prop:Matéria} {notion:Status}
 *   {prazo|dd/mm} {simbolo|maiusculas}
 *   {feito ? Concluída : Pendente}   {simbolo = Faculdade ? Estudo : Outro}
 */
export function formula(str, it, p, t) {
  if (!str || !String(str).includes('{')) return str;
  return String(str).replace(/\{([^{}]+)\}/g, (whole, body) => {
    const q = body.match(/^(.+?)\?(.*?)(?::(.*))?$/s);
    if (q && !/^\s*(prop|notion)\s*:/i.test(body.split('?')[0])) {
      const [, cond, a = '', b = ''] = q;
      const eq = cond.match(/^(.+?)(!=|=)(.+)$/);
      let ok;
      if (eq) { const v = evalRef(eq[1], it, p, t) ?? ''; ok = norm(v) === norm(eq[3]); if (eq[2] === '!=') ok = !ok; }
      else { const v = evalRef(cond, it, p, t) ?? ''; ok = !!v && !['não', 'nao', 'false', '0'].includes(norm(v)); }
      return (ok ? a : b).trim();
    }
    const [ref, ...fs] = body.split('|');
    let v = evalRef(ref, it, p, t);
    if (v == null) return whole;
    for (const f of fs) v = fmt(v, f);
    return v;
  });
}
/** Campos desconhecidos numa fórmula (para avisar enquanto escreve). */
export function formulaProblems(str) {
  const bad = [];
  String(str || '').replace(/\{([^{}]+)\}/g, (w, body) => {
    const parts = body.split(/[?:|=!]/)[0].trim().match(/^([a-zà-ú]+)/i);
    const name = norm(parts?.[1] || '');
    if (name && !FIELDS.some(([f]) => f === name) && !['prop', 'notion'].includes(name)) bad.push(name);
    return w;
  });
  return bad;
}

const SAME = { data: ['date'], numero: ['number'], check: ['checkbox'], opcao: ['select', 'status'], texto: ['rich_text', 'url', 'email', 'phone_number'] };
function valueFor(type, v) {
  switch (type) {
    case 'select': return { select: sel(v) };
    case 'status': return v ? { status: { name: String(v) } } : null;
    case 'multi_select': return { multi_select: String(v || '').split(',').map((x) => x.trim()).filter(Boolean).map((x) => sel(x)) };
    case 'checkbox': return { checkbox: truthy(v) };
    case 'number': return { number: v === '' || v == null || isNaN(+v) ? null : +v };
    case 'date': return { date: dt(v) };
    case 'url': return { url: v || null };
    case 'email': return { email: v || null };
    case 'phone_number': return { phone_number: v || null };
    case 'title': case 'people': case 'relation': case 'formula': case 'rollup': case 'files': case 'created_time': case 'last_edited_time': case 'unique_id': return null;
    default: return { rich_text: rt(v) };
  }
}
/** Escreve numa coluna só se ela existir no banco (quando já conhecemos as colunas). */
function put(o, c, name, type, value) {
  const have = c.schema?.[name];
  if (c.schema && !have) return;
  const v = valueFor(have || type, value);
  if (v) o[name] = v;
}

function props(it, p, t, c) {
  const cat = S.cfg.cats.find((x) => x.id === it.cat);
  const titleProp = Object.entries(c.schema || {}).find(([, ty]) => ty === 'title')?.[0] || 'Nome';
  const o = { [titleProp]: { title: rt(it.text || '(sem texto)') } };
  put(o, c, 'Feito', 'checkbox', it.done ? 'sim' : 'não');
  put(o, c, 'Categoria', 'select', cat?.name || '');
  put(o, c, 'Data', 'date', p.kind === 'd' ? p.key : '');
  put(o, c, 'Prazo', 'date', it.due || '');
  put(o, c, 'Concluída em', 'date', it.doneAt || '');
  put(o, c, 'Criada em', 'date', it.created || '');
  put(o, c, 'Notas', 'rich_text', it.notes || '');
  put(o, c, 'Folha', 'rich_text', sourceName(p));
  put(o, c, 'ID Ponto', 'rich_text', it.id);
  for (const pr of S.cfg.props) {
    const name = pr.name.trim(), v = it.props?.[pr.id];
    if (!name || o[name]) continue;
    const have = c.schema?.[name];
    if (c.schema && (!have || !SAME[pr.type]?.includes(have))) continue;
    const type = have || { data: 'date', numero: 'number', check: 'checkbox', opcao: 'select' }[pr.type] || 'rich_text';
    const out = valueFor(type, pr.type === 'check' ? (v ? 'sim' : 'não') : v ?? '');
    if (out) o[name] = out;
  }
  // propriedades casadas (Ponto → Notion)
  for (const mp of c.map || []) {
    if (!mp.prop || mp.dir === 'in' || mp.prop === titleProp) continue;
    const type = c.schema?.[mp.prop] || 'rich_text';
    const v = valueFor(type, mapOut(mp.f, it, p, type));
    if (v) o[mp.prop] = v;
  }
  // regras "→ ao enviar"
  for (const r of rules(c)) {
    if (r.dir === 'in' || !r.prop || r.prop === titleProp || !appMatch(it, r, p, t)) continue;
    const type = c.schema?.[r.prop] || 'rich_text';
    const val = formula(r.val, it, p, t);
    if (type === 'multi_select' && o[r.prop]?.multi_select) { o[r.prop].multi_select.push(...valueFor(type, val).multi_select); continue; }
    const v = valueFor(type, val);
    if (v) o[r.prop] = v;
  }
  return o;
}

// ---------------- Propriedades casadas ----------------
export const MAP_FIELDS = () => [['due', 'Prazo'], ['notes', 'Notas'], ['cat', 'Símbolo'], ['done', 'Feito'], ['doneAt', 'Concluída em'], ['created', 'Criada em'], ['source', 'Folha / página'], ['day', 'Dia da página'],
  ...S.cfg.props.map((pr) => ['p:' + pr.id, pr.name || 'Sem nome'])];
function mapOut(f, it, p, type) {
  if (f === 'due') return it.due || '';
  if (f === 'notes') return it.notes || '';
  if (f === 'cat') return S.cfg.cats.find((x) => x.id === it.cat)?.name || '';
  if (f === 'done') return type === 'status' ? (it.done ? 'Concluído' : 'Não iniciado') : it.done ? 'sim' : 'não';
  if (f === 'doneAt') return it.doneAt || '';
  if (f === 'created') return it.created || '';
  if (f === 'source') return sourceName(p);
  if (f === 'day') return p.kind === 'd' ? p.key : '';
  if (f?.startsWith('p:')) { const pr = S.cfg.props.find((x) => x.id === f.slice(2)), v = it.props?.[f.slice(2)]; return pr?.type === 'check' ? (v ? 'sim' : 'não') : v ?? ''; }
  return '';
}
function mapIn(f, v, it) {
  const vals = values(v), first = vals[0] || '';
  if (f === 'due') it.due = first.slice(0, 10);
  else if (f === 'notes') it.notes = first;
  else if (f === 'cat') { const c = S.cfg.cats.find((x) => norm(x.name) === norm(first)); if (c) it.cat = c.id; }
  else if (f === 'done') { it.done = v?.type === 'checkbox' ? !!v.checkbox : /conclu|feit|done|complet/i.test(first); if (!it.done) it.doneAt = ''; }
  else if (f === 'doneAt') it.doneAt = first.slice(0, 10);
  else if (f === 'created') it.created = first.slice(0, 10);
  else if (f?.startsWith('p:')) { const pr = S.cfg.props.find((x) => x.id === f.slice(2)); (it.props ||= {})[f.slice(2)] = pr?.type === 'check' ? (v?.type === 'checkbox' ? !!v.checkbox : truthy(first)) : pr?.type === 'data' ? first.slice(0, 10) : first; }
}

// ---------------- Regras ----------------
/** {id, dir: both|out|in, f: sempre|cat|done|caderno|folha|grade|p:<id>, av, prop, val, tpl} */
export const rules = (c) => (c?.rules || []).map((r) => (r.f ? r : { ...r, f: 'cat', av: r.cat, dir: r.dir || 'both' }));
function appMatch(it, r, p, t) {
  if (r.f === 'sempre') return true;
  if (r.f === 'cat') return it.cat === r.av;
  if (r.f === 'done') return !!it.done === truthy(r.av);
  if (r.f === 'caderno') { const b = p && S.cfg.books.find((x) => x.sheets.includes(p.id)); return norm(b?.name) === norm(r.av); }
  if (r.f === 'folha') return norm(p?.kind === 'p' ? p.title : sourceName(p)) === norm(r.av) || ({ d: 'dia', w: 'semana', m: 'mês' }[p?.kind] === norm(r.av));
  if (r.f === 'grade') return norm(t?.title) === norm(r.av);
  if (r.f?.startsWith('p:')) {
    const pr = S.cfg.props.find((x) => x.id === r.f.slice(2)), v = it.props?.[r.f.slice(2)];
    return pr?.type === 'check' ? !!v === truthy(r.av) : norm(v) === norm(r.av);
  }
  return false;
}
function applyIn(it, r) {
  if (r.f === 'cat') { if (S.cfg.cats.some((c) => c.id === r.av)) it.cat = r.av; }
  else if (r.f === 'done') { it.done = truthy(r.av); if (!it.done) it.doneAt = ''; }
  else if (r.f?.startsWith('p:')) { const pr = S.cfg.props.find((x) => x.id === r.f.slice(2)); (it.props ||= {})[r.f.slice(2)] = pr?.type === 'check' ? truthy(r.av) : r.av; }
}
function templateFor(it, p, t, c) {
  const pick = (v) => (v === 'default' ? { type: 'default' } : v ? { type: 'template_id', template_id: v } : null);
  for (const r of rules(c)) if (r.dir !== 'in' && r.tpl && appMatch(it, r, p, t)) return pick(r.tpl);
  return pick(c.tplDefault || '');
}

// ---------------- Colunas e templates ----------------
function baseSchema() {
  const o = { 'Feito': { checkbox: {} }, 'Categoria': { select: {} }, 'Data': { date: {} }, 'Prazo': { date: {} }, 'Concluída em': { date: {} }, 'Criada em': { date: {} }, 'Notas': { rich_text: {} }, 'Folha': { rich_text: {} }, 'ID Ponto': { rich_text: {} } };
  for (const pr of S.cfg.props) {
    const name = pr.name.trim();
    if (!name || o[name] || name === 'Nome') continue;
    o[name] = { data: { date: {} }, numero: { number: {} }, check: { checkbox: {} }, opcao: { select: {} } }[pr.type] || { rich_text: {} };
  }
  return o;
}
/** Lê as colunas e os templates; cria só as colunas que faltam (nunca muda o tipo das que existem). */
export async function loadSchema(c, addMissing = true) {
  const id = await ds(c);
  const d = await call('GET', '/v1/data_sources/' + id);
  const have = Object.fromEntries(Object.entries(d.properties || {}).map(([k, v]) => [k, v.type]));
  if (addMissing) {
    const missing = Object.fromEntries(Object.entries(baseSchema()).filter(([k]) => !have[k]));
    if (Object.keys(missing).length) {
      const r = await call('PATCH', '/v1/data_sources/' + id, { properties: missing });
      Object.assign(have, Object.fromEntries(Object.entries(r.properties || {}).map(([k, v]) => [k, v.type])));
    }
  }
  c.schema = have;
  if (!c.name || c.name === 'Banco do Notion') c.name = (d.title || []).map((x) => x.plain_text).join('') || c.name;
  try {
    const r = await call('GET', `/v1/data_sources/${id}/templates`);
    c.templates = (r.templates || []).map((x) => ({ id: x.id, name: x.name || 'Sem título', def: !!x.is_default }));
  } catch (e) { console.warn(e); }
  saveCfg(); emit();
  return c;
}

async function doJob(j) {
  if (j.k === 'schema') { const c = connById(j.conn); if (c) await loadSchema(c, true); return; }
  if (j.k === 'arch') { await call('PATCH', '/v1/pages/' + j.nid, { in_trash: true }); return; }
  const f = findItem(j.pg, j.tile, j.item);
  if (!f) return;
  const c = connFor(f.t);
  if (!c) return; // grade sem Notion
  if (!c.schema) await loadSchema(c, true);
  const id = await ds(c);
  let nid = f.it.ndb === c.id || !f.it.ndb ? f.it.nid : '';
  if (!nid && c.schema?.['ID Ponto'] === 'rich_text') {
    const q = await call('POST', `/v1/data_sources/${id}/query`, { filter: { property: 'ID Ponto', rich_text: { equals: f.it.id } }, page_size: 1 });
    nid = q.results?.[0]?.id;
  }
  const body = { properties: props(f.it, f.p, f.t, c) };
  if (nid) await call('PATCH', '/v1/pages/' + nid, body);
  else {
    const tpl = templateFor(f.it, f.p, f.t, c);
    nid = (await call('POST', '/v1/pages', { parent: { type: 'data_source_id', data_source_id: id }, ...body, ...(tpl ? { template: tpl } : {}) })).id;
  }
  const again = findItem(j.pg, j.tile, j.item);
  if (again && (again.it.nid !== nid || again.it.ndb !== c.id)) { again.it.nid = nid; again.it.ndb = c.id; savePage(again.p); }
}

// ---------------- Conectar bancos ----------------
const idFrom = (link) => { const m = String(link).replace(/-/g, '').match(/([0-9a-f]{32})(?![0-9a-f])/i); if (!m) throw new Error('Não achei o código no link.'); return m[1]; };
export async function testConnection() { await call('GET', '/v1/users/me'); }
export async function createDatabase(link, name = 'Ponto') {
  const r = await call('POST', '/v1/databases', {
    parent: { type: 'page_id', page_id: idFrom(link) },
    title: rt(name),
    initial_data_source: { properties: { 'Nome': { title: {} }, ...baseSchema() } },
  });
  const c = { id: 'n-' + uid(), name, db: r.id, ds: r.data_sources?.[0]?.id || '', schema: null, templates: [], rules: [], tplDefault: '' };
  conns().push(c); if (!cfg().def) cfg().def = c.id; saveCfg();
  await loadSchema(c, false);
  return c;
}
export async function addDatabase(link) {
  const c = { id: 'n-' + uid(), name: 'Banco do Notion', db: idFrom(link), ds: '', schema: null, templates: [], rules: [], tplDefault: '' };
  await loadSchema(c, true);
  conns().push(c); if (!cfg().def) cfg().def = c.id; saveCfg(); emit();
  return c;
}
export function removeConn(id) {
  const n = cfg();
  n.dbs = conns().filter((c) => c.id !== id);
  if (n.def === id) n.def = n.dbs[0]?.id || '';
  saveCfg(); emit();
}

/** Envia de novo todos os itens das listas (de um banco, ou de todos). */
export function queueEverything(connId) {
  for (const p of Object.values(S.pages)) {
    if (p.del || !p.tiles) continue;
    for (const t of p.tiles) {
      if (t.type !== 'lista') continue;
      const c = connFor(t);
      if (!c || (connId && c.id !== connId)) continue;
      for (const it of t.items || []) queueItem(p.id, t.id, it.id);
    }
  }
}

// ---------------- Trazer do Notion ----------------
const pt = (v) => (v?.title || v?.rich_text || []).map((x) => x.plain_text || '').join('');
function values(v) {
  if (!v) return [];
  switch (v.type) {
    case 'title': case 'rich_text': return [pt(v)];
    case 'select': return v.select ? [v.select.name] : [];
    case 'status': return v.status ? [v.status.name] : [];
    case 'multi_select': return (v.multi_select || []).map((o) => o.name);
    case 'checkbox': return v.checkbox ? ['sim', 'true', 'marcado', 'marcada', '✓'] : ['não', 'nao', 'false', ''];
    case 'number': return v.number == null ? [] : [String(v.number)];
    case 'date': return v.date ? [v.date.start.slice(0, 10)] : [];
    case 'people': return (v.people || []).map((x) => x.name || '');
    case 'formula': { const f = v.formula || {}; return [String(f.string ?? f.number ?? f.boolean ?? (f.date && f.date.start) ?? '')]; }
    case 'url': case 'email': case 'phone_number': return [v[v.type] || ''];
    default: return [];
  }
}
const titleOf = (P) => pt(Object.values(P).find((v) => v?.type === 'title'));
const firstDate = (P, names) => { for (const n of names) { const v = P[n]; if (v?.type === 'date' && v.date?.start) return v.date.start.slice(0, 10); } return ''; };

/** Aplica numa tarefa o que vem do Notion: Categoria pelo nome, propriedades de mesmo nome e regras "← ao trazer". */
export function fromNotion(P, it, c) {
  const catName = P['Categoria']?.select?.name;
  it.cat = S.cfg.cats.find((x) => norm(x.name) === norm(catName))?.id || it.cat || S.cfg.cats[0]?.id;
  for (const pr of S.cfg.props) {
    const key = Object.keys(P).find((k) => norm(k) === norm(pr.name));
    if (!key) continue;
    const v = P[key];
    (it.props ||= {})[pr.id] = pr.type === 'check' ? !!v.checkbox : pr.type === 'numero' ? (v.number ?? '') : pr.type === 'data' ? (v.date?.start || '').slice(0, 10) : (values(v)[0] || '');
  }
  // propriedades casadas (Notion → Ponto)
  for (const mp of c.map || []) {
    if (!mp.prop || mp.dir === 'out') continue;
    const key = Object.keys(P).find((k) => norm(k) === norm(mp.prop));
    if (key) mapIn(mp.f, P[key], it);
  }
  // valores atuais das colunas, para fórmulas {notion:Coluna}
  it.np = Object.fromEntries(Object.entries(P).filter(([, v]) => v && !['title', 'rich_text', 'relation', 'rollup', 'files', 'people'].includes(v.type)).map(([k, v]) => [k, values(v).join(', ').slice(0, 120)]).slice(0, 25));
  const done = new Set();
  for (const r of rules(c)) {
    if (r.dir === 'out' || !r.prop || done.has(r.f)) continue;
    const key = Object.keys(P).find((k) => norm(k) === norm(r.prop));
    if (key && values(P[key]).some((x) => norm(x) === norm(r.val))) { applyIn(it, r); done.add(r.f); }
  }
  return it;
}

/**
 * Traz tarefas de um banco. start/end em yyyy-mm-dd (ou null para tudo).
 * dest: {tile, page} para pôr tudo numa grade, ou {days: (dia) => página} para pôr cada uma no dia dela.
 */
export async function pull(c, start, end, dest) {
  if (!c.schema) await loadSchema(c, false);
  const id = await ds(c);
  const dateProps = Object.entries(c.schema || {}).filter(([, ty]) => ty === 'date').map(([k]) => k);
  const useDates = ['Data', 'Prazo', ...dateProps.filter((k) => !['Data', 'Prazo', 'Criada em', 'Concluída em'].includes(k))].filter((k) => c.schema?.[k] === 'date');
  let filter;
  if (start && end) {
    if (!useDates.length) throw new Error('Esse banco não tem coluna de data para filtrar.');
    const range = (prop) => ({ and: [{ property: prop, date: { on_or_after: start } }, { property: prop, date: { on_or_before: end } }] });
    filter = useDates.length === 1 ? range(useDates[0]) : { or: useDates.slice(0, 2).map(range) };
  }
  const results = [];
  let cursor;
  do {
    const r = await call('POST', `/v1/data_sources/${id}/query`, { ...(filter ? { filter } : {}), page_size: 100, ...(cursor ? { start_cursor: cursor } : {}) });
    results.push(...(r.results || []));
    cursor = r.has_more && results.length < 2000 ? r.next_cursor : null;
  } while (cursor);

  const known = new Map();
  for (const p of Object.values(S.pages)) for (const t of p.tiles || []) for (const it of t.items || []) {
    if (it.nid) known.set(it.nid.replace(/-/g, ''), { p, it });
    known.set('pid:' + it.id, { p, it });
  }
  let added = 0, updated = 0;
  const touched = new Set();
  for (const r of results) {
    const P = r.properties || {};
    const text = titleOf(P) || 'Sem título';
    const done = P['Feito']?.type === 'checkbox' ? !!P['Feito'].checkbox : P['Status']?.type === 'status' ? /conclu|feit|done|complete/i.test(P['Status'].status?.name || '') : false;
    const day = firstDate(P, useDates);
    const due = P['Prazo']?.type === 'date' ? (P['Prazo'].date?.start || '').slice(0, 10) : '';
    const notes = P['Notas'] ? pt(P['Notas']) : '';
    const ref = known.get(r.id.replace(/-/g, '')) || (P['ID Ponto'] ? known.get('pid:' + pt(P['ID Ponto'])) : null);
    if (ref) {
      const it = ref.it, before = JSON.stringify(it);
      Object.assign(it, { text, done, due, notes, nid: r.id, ndb: c.id });
      if (!done) it.doneAt = '';
      fromNotion(P, it, c);
      if (JSON.stringify(it) !== before) { touched.add(ref.p); updated++; }
      continue;
    }
    const doneAt = (P['Concluída em']?.date?.start || '').slice(0, 10);
    const it = fromNotion(P, { id: uid(), text, cat: '', done, doneAt: done ? doneAt : '', due, notes, created: (r.created_time || '').slice(0, 10), nid: r.id, ndb: c.id, props: {} }, c);
    let p, t;
    if (dest.tile) { p = dest.page; t = dest.tile; }
    else {
      if (!day) continue;
      p = dest.days(day);
      t = p.tiles.find((x) => x.type === 'lista' && connFor(x)?.id === c.id) || p.tiles.find((x) => x.type === 'lista');
      if (!t) { t = tile('lista', { title: 'Tarefas', showTitle: false }); p.tiles.unshift(t); }
    }
    t.items.push(it);
    touched.add(p); added++;
  }
  touched.forEach((p) => savePage(p));
  return { added, updated, total: results.length };
}
export { clone };
