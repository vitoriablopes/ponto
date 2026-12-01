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
/** O banco das tarefas: UM só, ligado à masterlist inteira. */
export const tasksConn = () => { const n = cfg(); conns(); const c = n.tasks && connById(n.tasks); return linked() && c ? c : null; };
export const isTasksConn = (c) => !!c && c.id === cfg().tasks;
export function setTasksConn(id) { cfg().tasks = id || ''; saveCfg(); emit(); }
/** Esta tarefa vai sozinha para o Notion? (rotinas: dá para desligar) */
export const sendsTask = (it) => { const c = tasksConn(); return !!c && cfg().auto !== false && c.auto !== false && !(it?.rot && cfg().rotOut === false); };
/** Banco de uma grade: Tarefas usam o banco das tarefas; uma lista comum pode usar qualquer OUTRO banco. */
export function connFor(t) {
  if (t?.type === 'tarefas') return tasksConn();
  if (!t || !t.ndb || t.ndb === 'none' || !linked() || t.ndb === cfg().tasks) return null;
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
  if (!r.ok) throw Object.assign(new Error(j.message || 'Erro ' + r.status), { status: r.status, retryAfter: +(r.headers.get('retry-after') || 0) });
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
// Envia até 3 tarefas ao mesmo tempo. Uma tarefa que dá erro vai para o fim da fila e tenta de novo
// (até 5 vezes) sem travar as outras. Itens criados antes da conta carregar ficam na fila e saem
// assim que a conexão estiver pronta.
const saveQ = () => { lsSet('nq', queue); emit(); };
N.failed = lsGet('nqfail', []);
/** force: envia mesmo se o envio automático estiver desligado (no geral ou nesse banco). */
export function queueItem(pageId, tileId, itemId, force = false) {
  if (pageId === 'tarefas') { // masterlist
    if (!tasksConn()) return;
    if (!force && !sendsTask(S.tasks.find((x) => x.id === itemId))) return;
    queue = queue.filter((j) => !(j.k === 'up' && j.item === itemId));
    queue.push({ k: 'up', pg: 'tarefas', tile: 'all', item: itemId });
    saveQ(); kick(); return;
  }
  const t = S.pages[pageId]?.tiles?.find((x) => x.id === tileId);
  if (!force) {
    if (!t?.ndb || t.ndb === 'none') return; // grade só no app
    if (cfg().auto === false) return;
    const c = connById(t.ndb);
    if (c && c.auto === false) return;
  }
  queue = queue.filter((j) => !(j.k === 'up' && j.item === itemId));
  queue.push({ k: 'up', pg: pageId, tile: tileId, item: itemId });
  saveQ(); kick();
}
export function queueArchive(nid) { if (!nid) return; queue.push({ k: 'arch', nid }); saveQ(); kick(); }
export function queueSchema(connId) {
  if (!ready()) return;
  const ids = connId ? [connId] : conns().map((c) => c.id);
  queue = queue.filter((j) => !(j.k === 'schema' && ids.includes(j.conn)));
  queue.unshift(...ids.map((conn) => ({ k: 'schema', conn })));
  saveQ(); kick();
}
let kickT = null;
export function kick(ms = 150) { clearTimeout(kickT); kickT = setTimeout(run, ms); }
let pauseUntil = 0;
const busyIds = new Set();
const jobKey = (j) => (j.k === 'up' ? 'up:' + j.item : j.k === 'arch' ? 'arch:' + j.nid : 'schema:' + j.conn);
async function worker() {
  while (true) {
    if (Date.now() < pauseUntil) { await sleep(pauseUntil - Date.now()); continue; }
    // colunas primeiro; depois a próxima tarefa livre
    const j = queue.find((x) => x.k === 'schema' && !busyIds.has(jobKey(x))) || queue.find((x) => !busyIds.has(jobKey(x)) && !(x.k !== 'schema' && queue.some((y) => y.k === 'schema')));
    if (!j) return;
    const key = jobKey(j);
    busyIds.add(key);
    try {
      await doJob(j);
      queue = queue.filter((x) => x !== j); N.error = '';
    } catch (e) {
      console.warn(e);
      j.tries = (j.tries || 0) + 1;
      if (e.status === 429 || e.status >= 500 || e.message === 'Failed to fetch') pauseUntil = Date.now() + (e.retryAfter ? e.retryAfter * 1000 : 4000 * j.tries);
      queue = queue.filter((x) => x !== j);
      if (j.tries >= 5 || (e.status >= 400 && e.status < 500 && e.status !== 429 && e.status !== 401 && j.tries >= 2)) {
        const f = j.k === 'up' ? findItem(j.pg, j.tile, j.item) : null;
        N.failed = [{ at: Date.now(), msg: e.message, text: f?.it.text || '', job: j }, ...N.failed].slice(0, 20);
        lsSet('nqfail', N.failed);
      } else queue.push(j); // tenta de novo depois das outras
      N.error = e.message;
    } finally { busyIds.delete(key); saveQ(); }
  }
}
let running = 0;
async function run() {
  if (running || !ready() || !navigator.onLine || !queue.length) return;
  running = 1;
  try { await Promise.all([worker(), worker(), worker()]); } finally { running = 0; }
  if (queue.length) kick(Math.max(500, pauseUntil - Date.now()));
}
export function retryFailed() { for (const f of N.failed) queue.push({ ...f.job, tries: 0 }); N.failed = []; lsSet('nqfail', []); saveQ(); kick(); }
export function clearFailed() { N.failed = []; lsSet('nqfail', []); emit(); }
addEventListener('online', () => kick(300));
document.addEventListener('visibilitychange', () => { if (!document.hidden) kick(100); });

/** Página e grade onde a tarefa nasceu (para {folha}, {caderno}, {grade} e as regras). */
function homeOf(it) {
  const [pid, tid] = String(it?.home || '').split('|'), p = pid && S.pages[pid];
  return p && p.tiles ? { p, t: p.tiles.find((x) => x.id === tid) || null } : { p: null, t: null };
}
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
  ['prazo', 'Data da tarefa'], ['criada', 'Criada em'], ['concluida', 'Concluída em'], ['notas', 'Notas'], ['folha', 'Folha ou página'],
  ['caderno', 'Caderno'], ['grade', 'Título da grade'], ['hoje', 'Data de hoje'], ['arquivo', '"sim" se arquivada'],
];
/** Propriedades do Ponto pelo nome (para {prop:Prazo}, como no Notion). */
export const PROPS_PONTO = [['Texto', 'texto', 'texto'], ['Símbolo', 'simbolo', 'texto'], ['Concluída', 'feito', 'sim/não'], ['Data', 'prazo', 'data'], ['Concluída em', 'concluida', 'data'], ['Criada em', 'criada', 'data'], ['Dia', 'data', 'data'], ['Notas', 'notas', 'texto'], ['Folha', 'folha', 'texto'], ['Caderno', 'caderno', 'texto'], ['Grade', 'grade', 'texto'], ['Hoje', 'hoje', 'data']];
const BUILTIN = { prazo: 'prazo', feito: 'feito', ...Object.fromEntries(PROPS_PONTO.map(([l, f]) => [l.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''), f])) };
export const FORMATS = [['maiusculas', 'TUDO MAIÚSCULO'], ['minusculas', 'tudo minúsculo'], ['inicial', 'Primeira maiúscula'], ['dd/mm', 'data 30/11'], ['dd/mm/aaaa', 'data 30/11/2026'], ['semana', 'dia da semana'], ['mes', 'nome do mês']];
const MESES_ = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const DIAS_ = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
function fieldVal(name, arg, it, p, t) {
  const book = p && S.cfg.books.find((b) => b.sheets.includes(p.id));
  const cat = S.cfg.cats.find((c) => c.id === it.cat);
  const k = norm(name);
  if (k === 'prop') {
    const pr = S.cfg.props.find((x) => norm(x.name) === norm(arg));
    if (!pr) { const b = BUILTIN[strip(arg)]; if (b) return fieldVal(b, '', it, p, t); }
    let v = pr ? it.props?.[pr.id] ?? '' : ''; if (v === true) v = 'sim'; if (v === false) v = 'não'; return v;
  }
  if (k === 'notion') return it.np?.[Object.keys(it.np || {}).find((x) => norm(x) === norm(arg))] ?? '';
  return {
    texto: it.text, simbolo: cat?.name || '', feito: it.done ? 'sim' : 'não', arquivo: it.arq ? 'sim' : 'não', data: it.day || (p?.kind === 'd' ? p.key : ''), prazo: it.due || '',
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
const strip = (x) => norm(x).normalize('NFD').replace(/[\u0300-\u036f]/g, '');
/** Opção existente que combina com o valor (sem acento/maiúscula). */
const optOf = (info, v) => (info?.opts || []).find((o) => strip(o) === strip(v));
function valueFor(type, v, info) {
  switch (type) {
    case 'select': return { select: sel(optOf(info, v) || v) };
    case 'status': { const o = optOf(info, v); return o ? { status: { name: o } } : null; } // status só aceita opções que já existem
    case 'relation': return { __rel: v };
    case 'multi_select': return { multi_select: String(v || '').split(',').map((x) => x.trim()).filter(Boolean).map((x) => sel(optOf(info, x) || x)) };
    case 'checkbox': return { checkbox: truthy(v) };
    case 'number': return { number: v === '' || v == null || isNaN(+v) ? null : +v };
    case 'date': { const m = String(v || '').match(/^(\d{4}-\d{2}-\d{2})(T[\d:.]+(Z|[+-]\d{2}:?\d{2})?)?/); return { date: m ? { start: m[0] } : null }; }
    case 'url': return { url: v || null };
    case 'email': return { email: v || null };
    case 'phone_number': return { phone_number: v || null };
    case 'title': case 'people': case 'formula': case 'rollup': case 'files': case 'created_time': case 'last_edited_time': case 'unique_id': return null;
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
  if (c.schema?.Arquivo === 'checkbox') put(o, c, 'Arquivo', 'checkbox', it.arq ? 'sim' : 'não'); // o Arquivo da tarefa ↔ coluna Arquivo
  put(o, c, 'Categoria', 'select', cat?.name || '');
  put(o, c, 'Data', 'date', it.day || (p?.kind === 'd' ? p.key : ''));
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
    const type = c.schema?.[mp.prop] || 'rich_text', info = c.info?.[mp.prop];
    if (c.schema && !compatible(mp.f, type)) continue; // tipos que não combinam: não envia (evita erro)
    const v = valueFor(type, mapOut(mp.f, it, p, type, info), info);
    if (v) o[mp.prop] = v;
  }
  // regras "→ ao enviar"
  for (const r of rules(c)) {
    if (r.dir === 'in' || !r.prop || r.prop === titleProp || !appMatch(it, r, p, t)) continue;
    const type = c.schema?.[r.prop] || 'rich_text', info = c.info?.[r.prop];
    const val = formula(r.val, it, p, t);
    if (type === 'multi_select' && o[r.prop]?.multi_select) { o[r.prop].multi_select.push(...valueFor(type, val, info).multi_select); continue; }
    if (type === 'relation' && o[r.prop]?.__rel) { o[r.prop].__rel += ',' + val; continue; }
    const v = valueFor(type, val, info);
    if (v) o[r.prop] = v;
  }
  return o;
}

// ---------------- Propriedades casadas ----------------
export const MAP_FIELDS = () => [['done', 'Concluída (símbolo marcado)'], ['arq', 'Arquivo'], ['due', 'Prazo (ou o dia, se não tiver prazo)'], ['notes', 'Notas'], ['cat', 'Símbolo'], ['doneAt', 'Concluída em'], ['created', 'Criada em'], ['source', 'Folha / página onde nasceu'], ['day', 'Dia (no diário)'],
  ...S.cfg.props.map((pr) => ['p:' + pr.id, pr.name || 'Sem nome'])];
/** Tipos de coluna do Notion que combinam com cada campo do Ponto. */
export function compatTypes(f) {
  if (['due', 'doneAt', 'created', 'day'].includes(f)) return ['date'];
  if (f === 'notes' || f === 'source') return ['rich_text', 'url'];
  if (f === 'cat') return ['select', 'status', 'multi_select', 'rich_text', 'relation'];
  if (f === 'done') return ['checkbox', 'status', 'select'];
  if (f === 'arq') return ['checkbox', 'status', 'select'];
  if (f?.startsWith('p:')) {
    const pr = S.cfg.props.find((x) => x.id === f.slice(2));
    return { data: ['date'], numero: ['number'], check: ['checkbox'], relacao: ['relation'], opcao: ['select', 'status', 'multi_select', 'rich_text', 'relation'] }[pr?.type] || ['rich_text', 'url', 'email', 'phone_number', 'select', 'multi_select', 'relation'];
  }
  return [];
}
export const compatible = (f, type) => compatTypes(f).includes(type);
/** Tipo que a coluna criada pelo Ponto deve ter. */
export const bestType = (f) => compatTypes(f)[0] || 'rich_text';
function mapOut(f, it, p, type, info) {
  if (f === 'done' && (type === 'status' || type === 'select')) {
    const opts = info?.opts || [];
    const yes = opts.find((o) => /conclu|feit|done|complet|pronto/i.test(o)), no = opts.find((o) => /n[aã]o|to ?do|a fazer|pendente|not started|iniciar/i.test(o));
    return it.done ? yes || 'Concluído' : no || opts[0] || 'Não iniciado';
  }
  if (f === 'due') return it.due || it.day || (p?.kind === 'd' ? p.key : ''); // sem prazo: vale o dia dela
  if (f === 'notes') return it.notes || '';
  if (f === 'arq') return type === 'checkbox' ? (it.arq ? 'sim' : 'não') : it.arq ? 'Arquivada' : '';
  if (f === 'cat') return S.cfg.cats.find((x) => x.id === it.cat)?.name || '';
  if (f === 'done') return it.done ? 'sim' : 'não';
  if (f === 'doneAt') return it.doneAt || '';
  if (f === 'created') return it.created || '';
  if (f === 'source') return sourceName(p);
  if (f === 'day') return it.day || (p?.kind === 'd' ? p.key : '');
  if (f?.startsWith('p:')) {
    const pid = f.slice(2), pr = S.cfg.props.find((x) => x.id === pid), v = it.props?.[pid];
    if (type === 'relation' && it.relIds?.[pid]?.length) return it.relIds[pid].join(',');
    return pr?.type === 'check' ? (v ? 'sim' : 'não') : v ?? '';
  }
  return '';
}
function mapIn(f, v, it) {
  const vals = values(v), first = vals[0] || '';
  if (f === 'due') it.due = first.slice(0, 10);
  else if (f === 'day') it.day = first.slice(0, 10);
  else if (f === 'arq') it.arq = v?.type === 'checkbox' ? !!v.checkbox : /arquiv/i.test(first);
  else if (f === 'notes') it.notes = first;
  else if (f === 'cat') { const c = S.cfg.cats.find((x) => norm(x.name) === norm(first)); if (c) it.cat = c.id; }
  else if (f === 'done') { it.done = v?.type === 'checkbox' ? !!v.checkbox : /conclu|feit|done|complet/i.test(first); if (!it.done) it.doneAt = ''; }
  else if (f === 'doneAt') it.doneAt = first.slice(0, 10);
  else if (f === 'created') it.created = first.slice(0, 10);
  else if (f?.startsWith('p:')) {
    const pid = f.slice(2), pr = S.cfg.props.find((x) => x.id === pid);
    if (v?.type === 'relation') { const ids = (v.relation || []).map((x) => x.id); (it.relIds ||= {})[pid] = ids; (it.props ||= {})[pid] = vals.join(', '); return; }
    (it.props ||= {})[pid] = pr?.type === 'check' ? (v?.type === 'checkbox' ? !!v.checkbox : truthy(first)) : pr?.type === 'data' ? first.slice(0, 10) : first;
  }
}

// ---------------- Regras ----------------
/** {id, dir: both|out|in, f: sempre|cat|done|caderno|folha|grade|p:<id>, av, prop, val, tpl} */
export const rules = (c) => (c?.rules || []).map((r) => (r.f ? r : { ...r, f: 'cat', av: r.cat, dir: r.dir || 'both' }));
/** Valor de um campo do Ponto para as condições. */
export function condValue(it, f, p, t) {
  if (f === 'cat') return it.cat;
  if (f === 'done') return it.done ? 'sim' : 'não';
  if (f === 'arq') return it.arq ? 'sim' : 'não';
  if (f === 'due') return it.due || '';
  if (f === 'day') return it.day || '';
  if (f === 'doneAt') return it.doneAt || '';
  if (f === 'text') return it.text || '';
  if (f === 'notes') return it.notes || '';
  if (f === 'caderno') { const b = p && S.cfg.books.find((x) => x.sheets.includes(p.id)); return b?.name || ''; }
  if (f === 'folha') return p?.kind === 'p' ? p.title || '' : { d: 'dia', w: 'semana', m: 'mês', y: 'ano' }[p?.kind] || '';
  if (f === 'grade') return t?.title || '';
  if (f?.startsWith('p:')) { const v = it.props?.[f.slice(2)]; return v === true ? 'sim' : v === false ? 'não' : v ?? ''; }
  return '';
}
export const condType = (f) => {
  if (['due', 'doneAt', 'day'].includes(f)) return 'data';
  if (f === 'done' || f === 'arq') return 'check';
  if (f === 'cat') return 'cat';
  if (f?.startsWith('p:')) return S.cfg.props.find((x) => x.id === f.slice(2))?.type || 'texto';
  return 'texto';
};
const todayStr = () => ymdOf(new Date());
/** Regra com várias condições: a primeira e depois as outras com "e" / "ou", em ordem. */
function appMatch(it, r, p, t) {
  let ok = appMatch1(it, r, p, t);
  if (r.f === 'sempre') return ok;
  for (const q of r.more || []) { const m = appMatch1(it, q, p, t); ok = q.join === 'ou' ? ok || m : ok && m; }
  return ok;
}
function appMatch1(it, r, p, t) {
  if (r.f === 'sempre') return true;
  if (r.op && r.op !== '=') {
    const v = String(condValue(it, r.f, p, t) ?? ''), a = String(r.av ?? '');
    const num = (x) => (x === '' || isNaN(+x) ? null : +x);
    switch (r.op) {
      case '!=': return r.f === 'cat' ? v !== a : strip(v) !== strip(a);
      case 'contem': return strip(v).includes(strip(a));
      case 'vazio': return !v.trim() || (condType(r.f) === 'check' && v === 'não');
      case 'preenchido': return !!v.trim() && !(condType(r.f) === 'check' && v === 'não');
      case '<': return num(v) != null && num(a) != null ? num(v) < num(a) : !!v && v < formula(a, it, p, t);
      case '>': return num(v) != null && num(a) != null ? num(v) > num(a) : !!v && v > formula(a, it, p, t);
      case 'hoje': return v.slice(0, 10) === todayStr();
      case 'atrasado': return !!v && v.slice(0, 10) < todayStr() && !it.done;
      case 'semana': { const d = new Date(); const ws = ymdOf(new Date(d.getFullYear(), d.getMonth(), d.getDate() - ((d.getDay() + 6) % 7))); const we = addD(ws, 6); return !!v && v >= ws && v <= we; }
    }
  }
  if (r.f === 'cat') return it.cat === r.av;
  if (r.f === 'done') return !!it.done === truthy(r.av);
  if (r.f === 'arq') return !!it.arq === truthy(r.av);
  if (r.f === 'caderno') { const b = p && S.cfg.books.find((x) => x.sheets.includes(p.id)); return norm(b?.name) === norm(r.av); }
  if (r.f === 'folha') return norm(p?.kind === 'p' ? p.title : sourceName(p)) === norm(r.av) || ({ d: 'dia', w: 'semana', m: 'mês' }[p?.kind] === norm(r.av));
  if (r.f === 'grade') return norm(t?.title) === norm(r.av);
  if (r.f?.startsWith('p:')) {
    const pr = S.cfg.props.find((x) => x.id === r.f.slice(2)), v = it.props?.[r.f.slice(2)];
    return pr?.type === 'check' ? !!v === truthy(r.av) : norm(v) === norm(r.av);
  }
  return strip(String(condValue(it, r.f, p, t) ?? '')) === strip(r.av);
}
function applyIn(it, r) {
  if (r.f === 'cat') { if (S.cfg.cats.some((c) => c.id === r.av)) it.cat = r.av; }
  else if (r.f === 'done') { it.done = truthy(r.av); if (!it.done) it.doneAt = ''; }
  else if (r.f === 'arq') it.arq = truthy(r.av);
  else if (r.f?.startsWith('p:')) { const pr = S.cfg.props.find((x) => x.id === r.f.slice(2)); (it.props ||= {})[r.f.slice(2)] = pr?.type === 'check' ? truthy(r.av) : r.av; }
}
function templateFor(it, p, t, c) {
  const pick = (v) => (v === 'default' ? { type: 'default' } : v ? { type: 'template_id', template_id: v } : null);
  for (const r of rules(c)) if (r.dir !== 'in' && r.tpl && appMatch(it, r, p, t)) return pick(r.tpl);
  return pick(c.tplDefault || '');
}

// ---------------- Relações ----------------
const RELC = {}; // data source relacionado → [{id, title}]
export const relCached = (c, prop) => RELC[c.info?.[prop]?.rel] || null;
const REL_TITLE = {}; // id da página → título
export const relTitle = (id) => REL_TITLE[String(id).replace(/-/g, '')] || '';
/** Páginas do banco ligado a uma coluna de relação (para escolher na lista e para casar por título). */
export async function relPages(c, prop, force = false) {
  const rel = c.info?.[prop]?.rel;
  if (!rel) return [];
  if (RELC[rel] && !force) return RELC[rel];
  let dsid = rel;
  const out = [];
  let cursor;
  try {
    do {
      const r = await call('POST', `/v1/data_sources/${dsid}/query`, { page_size: 100, ...(cursor ? { start_cursor: cursor } : {}) });
      for (const x of r.results || []) { const title = titleOf(x.properties || {}) || 'Sem título'; out.push({ id: x.id, title }); REL_TITLE[x.id.replace(/-/g, '')] = title; }
      cursor = r.has_more && out.length < 1000 ? r.next_cursor : null;
    } while (cursor);
  } catch (e) {
    if (c.info[prop].relDb && dsid === rel) { const db = await call('GET', '/v1/databases/' + c.info[prop].relDb); dsid = db.data_sources?.[0]?.id; if (dsid) { c.info[prop].rel = dsid; return relPages(c, prop, true); } }
    throw e;
  }
  RELC[rel] = out;
  return out;
}
const isId = (x) => /^[0-9a-f]{32}$/i.test(String(x).replace(/-/g, '').trim());
async function resolveRelations(o, c) {
  for (const [k, v] of Object.entries(o)) {
    if (!v || v.__rel === undefined) continue;
    const parts = String(v.__rel || '').split(',').map((x) => x.trim()).filter(Boolean);
    const ids = [];
    for (const x of parts) {
      if (isId(x)) { ids.push(x); continue; }
      const pages = await relPages(c, k);
      const hit = pages.find((pg) => strip(pg.title) === strip(x));
      if (hit) ids.push(hit.id);
    }
    o[k] = { relation: [...new Set(ids)].map((id) => ({ id })) };
  }
  return o;
}

// ---------------- Colunas e templates ----------------
/** Num banco que já existe, o Ponto só cria a coluna "ID Ponto" (para reconhecer as tarefas). O resto você liga em "Propriedades casadas". */
const ONLY_ID = () => ({ 'ID Ponto': { rich_text: {} } });
/** Banco novo, criado pelo próprio Ponto: já nasce com as colunas básicas. */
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
  if (addMissing && isTasksConn(c)) {
    const missing = Object.fromEntries(Object.entries(ONLY_ID()).filter(([k]) => !have[k]));
    if (Object.keys(missing).length) {
      const r = await call('PATCH', '/v1/data_sources/' + id, { properties: missing });
      Object.assign(have, Object.fromEntries(Object.entries(r.properties || {}).map(([k, v]) => [k, v.type])));
    }
  }
  c.schema = have;
  c.info = Object.fromEntries(Object.entries(d.properties || {}).map(([k, v]) => [k, {
    type: v.type,
    opts: (v[v.type]?.options || []).map((o) => o.name),
    rel: v.relation?.data_source_id || '', relDb: v.relation?.database_id || '',
  }]));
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
  if (!nid && j.tries && c.schema?.['ID Ponto'] === 'rich_text') {
    const q = await call('POST', `/v1/data_sources/${id}/query`, { filter: { property: 'ID Ponto', rich_text: { equals: f.it.id } }, page_size: 1 });
    nid = q.results?.[0]?.id;
  }
  const H = f.p.kind === 'tk' ? homeOf(f.it) : f;
  const body = { properties: await resolveRelations(props(f.it, H.p, H.t, c), c) };
  if (nid) await call('PATCH', '/v1/pages/' + nid, body);
  else {
    const tpl = templateFor(f.it, H.p, H.t, c);
    nid = (await call('POST', '/v1/pages', { parent: { type: 'data_source_id', data_source_id: id }, ...body, ...(tpl ? { template: tpl } : {}) })).id;
  }
  const again = findItem(j.pg, j.tile, j.item);
  if (again && (again.it.nid !== nid || again.it.ndb !== c.id)) { again.it.nid = nid; again.it.ndb = c.id; again.it.nd = again.it.day || ''; savePage(again.p); }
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
export async function createColumn(c, name, type) {
  const id = await ds(c);
  await call('PATCH', '/v1/data_sources/' + id, { properties: { [name]: { [type]: {} } } });
  await loadSchema(c, false);
}
export async function addDatabase(link) {
  const c = { id: 'n-' + uid(), name: 'Banco do Notion', db: idFrom(link), ds: '', schema: null, templates: [], rules: [], tplDefault: '' };
  await loadSchema(c, true);
  conns().push(c); if (!cfg().def) cfg().def = c.id; saveCfg(); emit();
  return c;
}
export function removeConn(id) {
  const n = cfg();
  if (n.tasks === id) n.tasks = '';
  n.dbs = conns().filter((c) => c.id !== id);
  if (n.def === id) n.def = n.dbs[0]?.id || '';
  saveCfg(); emit();
}

/** Envia de novo todos os itens das listas (de um banco, ou de todos). */
/** Envia de novo todas as tarefas (banco das tarefas) ou os itens das listas ligadas a um banco. */
export function queueEverything(connId) {
  const tc = tasksConn();
  if (tc && (!connId || connId === tc.id)) for (const it of S.tasks) if (sendsTask(it)) queueItem('tarefas', 'all', it.id);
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
    case 'relation': return (v.relation || []).map((x) => REL_TITLE[x.id.replace(/-/g, '')] || x.id);
    case 'status_': return [];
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
  it.np = Object.fromEntries(Object.entries(P).filter(([, v]) => v && !['title', 'rollup', 'files'].includes(v.type)).map(([k, v]) => [k, values(v).join(', ').slice(0, 120)]).slice(0, 25));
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
/** Condição sobre uma coluna do Notion → filtro da API. */
function notionCond(c, q) {
  const ty = c.schema?.[q.prop], v = q.val ?? '', op = q.op || '=';
  if (!ty) return null;
  const empty = op === 'vazio' ? { is_empty: true } : op === 'preenchido' ? { is_not_empty: true } : null;
  const bool = /^(sim|true|marcad[ao]|1|✓)$/i.test(String(v).trim());
  const P = { property: q.prop };
  switch (ty) {
    case 'checkbox': return { ...P, checkbox: { [op === '!=' ? 'does_not_equal' : 'equals']: bool } };
    case 'select': case 'status': return { ...P, [ty]: empty || { [op === '!=' ? 'does_not_equal' : 'equals']: v } };
    case 'multi_select': return { ...P, multi_select: empty || { [op === '!=' ? 'does_not_contain' : 'contains']: v } };
    case 'title': case 'rich_text': case 'url': case 'email': case 'phone_number': return { ...P, [ty]: empty || { [op === '!=' ? 'does_not_equal' : op === 'contem' ? 'contains' : 'equals']: v } };
    case 'number': return { ...P, number: empty || { [op === '>' ? 'greater_than' : op === '<' ? 'less_than' : op === '!=' ? 'does_not_equal' : 'equals']: +v } };
    case 'date': return { ...P, date: empty || { [op === '>' ? 'after' : op === '<' ? 'before' : 'equals']: v } };
    case 'relation': return { ...P, relation: empty || { [op === '!=' ? 'does_not_contain' : 'contains']: v } };
    case 'formula': {
      if (/^(sim|não|nao|true|false|marcad[ao]|desmarcad[ao])$/i.test(String(v).trim())) return { ...P, formula: { checkbox: { [op === '!=' ? 'does_not_equal' : 'equals']: bool } } };
      if (v !== '' && !isNaN(+v)) return { ...P, formula: { number: { [op === '>' ? 'greater_than' : op === '<' ? 'less_than' : 'equals']: +v } } };
      return { ...P, formula: { string: empty || { [op === 'contem' ? 'contains' : op === '!=' ? 'does_not_equal' : 'equals']: v } } };
    }
  }
  return null;
}
export const PULL_TYPES = ['checkbox', 'select', 'status', 'multi_select', 'title', 'rich_text', 'url', 'email', 'phone_number', 'number', 'date', 'relation', 'formula'];
/** Coluna de data que filtra o período ao trazer (uma só, para não vir nada inesperado). */
export function dateColOf(c) {
  const ok = (k) => k && c.schema?.[k] === 'date';
  if (ok(c.pullDate)) return [c.pullDate];
  const m = (c.map || []).find((x) => ['due', 'day'].includes(x.f) && x.dir !== 'out' && ok(x.prop));
  if (m) return [m.prop];
  for (const k of ['Data', 'Prazo']) if (ok(k)) return [k];
  const any = Object.keys(c.schema || {}).find((k) => c.schema[k] === 'date' && !['Criada em', 'Concluída em'].includes(k));
  return any ? [any] : [];
}
export async function pull(c, start, end, dest, conds, opt = {}) {
  if (!c.schema) await loadSchema(c, false);
  const id = await ds(c);
  const dateProps = Object.entries(c.schema || {}).filter(([, ty]) => ty === 'date').map(([k]) => k);
  // coluna de data: primeiro a que você ligou à Data (ou ao Dia da página); depois Data/Prazo; depois qualquer outra
  const mapped = (fs) => (c.map || []).filter((m) => m.prop && m.dir !== 'out' && fs.includes(m.f) && c.schema?.[m.prop] === 'date').map((m) => m.prop);
  const skipD = new Set([...mapped(['doneAt', 'created']), 'Criada em', 'Concluída em']);
  // UMA coluna de data decide o período: a escolhida no Trazer…, senão a ligada à Data, senão Data/Prazo, senão a primeira
  const useDates = dateColOf(c).filter((k) => c.schema?.[k] === 'date');
  const dueMapped = mapped(['due']).length > 0;
  // O Notion só aceita filtros com até dois níveis (ou → e → coluna). Por isso tudo vira
  // "uma das alternativas", e cada alternativa é uma lista de condições que valem juntas.
  let dateAlts = [[]];
  if (start && end) {
    if (!useDates.length) throw new Error('Esse banco não tem coluna de data para filtrar por período. Em “O quê”, escolha trazer tudo, ou ligue uma coluna de data à “Data” em Propriedades casadas.');
    const cols = useDates.slice(0, 2);
    dateAlts = cols.map((prop) => [{ property: prop, date: { on_or_after: start } }, { property: prop, date: { on_or_before: end } }]);
    if (opt.undated) dateAlts.push(cols.map((prop) => ({ property: prop, date: { is_empty: true } }))); // também as sem data nenhuma
  }
  const cf = (conds?.list || []).filter((q) => q.prop).map((q) => notionCond(c, q)).filter(Boolean);
  const condAlts = !cf.length ? [[]] : conds?.join === 'ou' ? cf.map((x) => [x]) : [cf];
  const alts = [];
  for (const d of dateAlts) for (const k of condAlts) { const all = [...d, ...k]; if (all.length) alts.push(all); }
  const one = (all) => (all.length === 1 ? all[0] : { and: all });
  const filter = !alts.length ? null : alts.length === 1 ? one(alts[0]) : { or: alts.map(one) };
  const results = [];
  let cursor;
  do {
    const r = await call('POST', `/v1/data_sources/${id}/query`, { ...(filter ? { filter } : {}), page_size: 100, ...(cursor ? { start_cursor: cursor } : {}) });
    results.push(...(r.results || []));
    cursor = r.has_more && results.length < 2000 ? r.next_cursor : null;
  } while (cursor);

  // títulos das páginas relacionadas, para trazer o nome em vez do código
  const relProps = new Set([...(c.map || []).filter((m) => m.dir !== 'out').map((m) => m.prop), ...rules(c).filter((r) => r.dir !== 'out').map((r) => r.prop)].filter((k) => c.info?.[k]?.type === 'relation'));
  if (!opt.dry) for (const k of relProps) { try { await relPages(c, k); } catch (e) { console.warn(e); } }
  const known = new Map(), TPg = S.pages.tarefas;
  const know = (p, it) => { if (it.nid) known.set(it.nid.replace(/-/g, ''), { p, it }); known.set('pid:' + it.id, { p, it }); };
  if (dest.tasks) for (const it of S.tasks) know(TPg, it); // banco das tarefas: casa com a masterlist
  else if (dest.tile) for (const it of dest.tile.items || []) know(dest.page, it); // lista comum: só com os itens dela
  let added = 0, updated = 0, undated = 0, removed = 0;
  const seenN = new Set();
  const dayPages = new Map(), preview = [];
  const touched = new Set();
  for (const r of results) {
    const P = r.properties || {};
    const text = titleOf(P) || 'Sem título';
    // só lê das colunas que existem: o que não tem coluna no banco fica como está no Ponto
    const fixed = {};
    if (P['Feito']?.type === 'checkbox') fixed.done = !!P['Feito'].checkbox;
    else if (P['Status']?.type === 'status') fixed.done = /conclu|feit|done|complete/i.test(P['Status'].status?.name || '');
    if (!dueMapped && P['Prazo']?.type === 'date') fixed.due = (P['Prazo'].date?.start || '').slice(0, 10);
    if (P['Notas'] && ['rich_text', 'title'].includes(P['Notas'].type)) fixed.notes = pt(P['Notas']);
    if (P['Arquivo']?.type === 'checkbox' && dest.tasks) fixed.arq = !!P['Arquivo'].checkbox;
    const day = firstDate(P, useDates);
    const done = !!fixed.done, due = fixed.due || '', notes = fixed.notes || '';
    const ref = known.get(r.id.replace(/-/g, '')) || (P['ID Ponto'] ? known.get('pid:' + pt(P['ID Ponto'])) : null);
    if (opt.dry) { if (ref) updated++; else { added++; if (!day) undated++; } if (preview.length < 60) preview.push({ text, day, isNew: !ref, done, cat: fromNotion(P, { cat: '', props: {} }, c).cat }); continue; } // só contar, sem mudar nada
    seenN.add(r.id.replace(/-/g, ''));
    if (ref) {
      const it = ref.it, before = JSON.stringify(it);
      Object.assign(it, { text, ...fixed, nid: r.id, ndb: c.id });
      if (dest.tasks && day !== (it.nd ?? it.day ?? '')) { if (day || it.nd) { if (it.due && it.due === it.day) it.due = day; it.day = day; } it.nd = day; } // a data mudou no Notion: a tarefa muda de dia
      if ('done' in fixed && !fixed.done) it.doneAt = '';
      fromNotion(P, it, c);
      if (JSON.stringify(it) !== before) { touched.add(ref.p); updated++; }
      continue;
    }
    const doneAt = (P['Concluída em']?.date?.start || '').slice(0, 10);
    const it = fromNotion(P, { id: uid(), text, cat: '', arq: !!fixed.arq, done, doneAt: done ? doneAt : '', due, notes, created: (r.created_time || '').slice(0, 10), nid: r.id, ndb: c.id, props: {} }, c);
    if (!it.due && dueMapped) it.due = day; // ainda sem data ligada: usa a do dia
    let p, t;
    if (dest.tasks) { // masterlist: entra com o dia dela (ou sem dia)
      if (!day && !opt.undated) { undated++; continue; }
      if (!day) undated++;
      it.day = it.day || day; it.nd = day; it.b = it.created || ymdOf(new Date()); it.b = it.b.slice(0, 7); it.o = Date.now() + added;
      S.tasks.push(it); touched.add(TPg); added++; continue;
    }
    if (dest.tile) { p = dest.page; t = dest.tile; }
    else {
      if (!day && !opt.undated) { undated++; continue; }
      if (!day) undated++;
      const k = day || opt.undated;
      p = dayPages.get(k) || dest.days(k); dayPages.set(k, p); // a mesma página para todas as tarefas do mesmo dia
      t = dest.pick?.(p) || p.tiles.find((x) => x.type === 'lista' && !x.link && !x.from && connFor(x)?.id === c.id) || p.tiles.find((x) => x.type === 'lista' && !x.link && !x.rtid && !x.from);
      if (!t) { t = tile('lista', { title: 'Tarefas', showTitle: false }); p.tiles.unshift(t); }
    }
    t.items.push(it);
    touched.add(p); added++;
  }
  if (opt.mirror && dest.tile && !opt.dry) { // lista espelhada: o que saiu do Notion sai da lista
    const before = dest.tile.items.length;
    dest.tile.items = dest.tile.items.filter((it) => !(it.ndb === c.id && it.nid && !seenN.has(it.nid.replace(/-/g, ''))));
    removed = before - dest.tile.items.length; if (removed) touched.add(dest.page);
  }
  touched.forEach((p) => { delete p.virtual; savePage(p); });
  if (opt.dry) return { added, updated, total: results.length, undated, dry: true, preview, dateCol: useDates[0] || '' };
  return { added, updated, removed, total: results.length, undated, dateCols: useDates };
}
export { clone };
