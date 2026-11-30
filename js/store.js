// =============================================================
//  Dados. Tudo fica primeiro no aparelho (localStorage), então o app
//  abre na hora. Com a conta conectada, sincroniza em segundo plano:
//    usuarios/{uid}/ponto/config      símbolos, hábitos, modelos, ajustes
//    usuarios/{uid}/ponto/habitos     marcações dos hábitos
//    usuarios/{uid}/ponto_paginas/*   uma página por documento
//  Só as páginas alteradas desde a última sincronização são baixadas.
// =============================================================
import { CONFIG } from './config.js';

const FB = '10.12.2';
const LS = 'ponto:';
export const clone = (o) => JSON.parse(JSON.stringify(o));
const lsGet = (k, d) => { try { const v = localStorage.getItem(LS + k); return v ? JSON.parse(v) : d; } catch (e) { return d; } };
const lsSet = (k, v) => { try { localStorage.setItem(LS + k, JSON.stringify(v)); } catch (e) { console.warn('Armazenamento cheio?', e); } };
const lsDel = (k) => { try { localStorage.removeItem(LS + k); } catch (e) {} };
export const uid = () => Date.now().toString(36).slice(-4) + Math.random().toString(36).slice(2, 8);

// ---------------- Padrões ----------------
export function tile(type, o = {}) {
  // w: largura em sextos (2, 3, 4, 6) · h: altura em linhas (0 = automática)
  // tsz: tamanho do título (p, m, g) · tb/ti/tc: negrito, itálico e cor do título · xb/xi/xc: idem para o texto
  const base = { id: uid(), type, w: 6, h: 0, title: '', showTitle: true, tsz: 'm', tb: false, ti: false, tc: '', xb: false, xi: false, xc: '' };
  const extra = { lista: { items: [] }, texto: { text: '' }, mes: {}, semana: {}, habitos: { period: 'mes', habits: [] } }[type] || {};
  return { ...base, ...clone(extra), ...o };
}
export function defaultCfg() {
  const H = ['h-agua', 'h-ler', 'h-mov'];
  return {
    u: 0,
    cats: [
      { id: 'faculdade', name: 'Faculdade', shape: 'circulo', color: '#1d1c1a', strike: true, short: 'fac' },
      { id: 'trabalho', name: 'Trabalho', shape: 'quadrado', color: '#2f55a4', strike: true, short: 'trab' },
      { id: 'pessoal', name: 'Pessoal', shape: 'triangulo', color: '#3d7a52', strike: false, short: 'pes' },
      { id: 'evento', name: 'Compromisso', shape: 'losango', color: '#b53b2c', strike: false, short: 'comp' },
    ],
    habits: [
      { id: 'h-agua', name: 'Água', shape: 'gota', color: '#2f6f78' },
      { id: 'h-ler', name: 'Leitura', shape: 'marcador', color: '#7a5638' },
      { id: 'h-mov', name: 'Movimento', shape: 'estrela', color: '#c49518' },
    ],
    name: 'Vivi',
    weekStart: 0, // 0 domingo, 1 segunda
    home: 'dia',  // dia | semana | mes | f:<id da folha>
    ts: 'm',      // tamanho do título das páginas de data
    books: [{ id: 'caderno', name: 'Caderno', sheets: [] }], // cadernos → folhas
    props: [],    // propriedades extras das tarefas: {id, name, type: data|texto|numero|opcao|check, options}
    notion: { url: '', key: '', auto: true, dbs: [], def: '' },
    tpl: {
      dia: [
        tile('lista', { title: 'Tarefas', showTitle: false }),
        tile('texto', { title: 'Uma coisa boa de hoje', w: 3 }),
        tile('texto', { title: 'Prioridade de amanhã', w: 3 }),
        tile('habitos', { title: 'Hábitos', period: 'semana', habits: H }),
      ],
      semana: [
        tile('semana', { title: 'Semana', showTitle: false }),
        tile('texto', { title: 'Foco da semana', w: 3 }),
        tile('texto', { title: 'Notas', w: 3 }),
        tile('habitos', { title: 'Hábitos', period: 'semana', habits: H }),
      ],
      ano: [
        tile('texto', { title: 'Palavra do ano', w: 2, h: 3 }),
        tile('texto', { title: 'Metas do ano', w: 4, h: 3 }),
        tile('lista', { title: 'Grandes momentos', ls: 'bullets' }),
        tile('habitos', { title: 'Hábitos', period: 'mes', habits: H }),
      ],
      mes: [
        tile('mes', { title: 'Calendário', showTitle: false }),
        tile('habitos', { title: 'Hábitos', period: 'mes', habits: H }),
        tile('texto', { title: 'Metas do mês', w: 3 }),
        tile('texto', { title: 'Revisão do mês', w: 3 }),
      ],
    },
  };
}

// ---------------- Estado ----------------
export const S = {
  cfg: null,
  pages: {},          // id → página
  marks: { u: 0, m: {} }, // m[habitId][yyyy-mm-dd] = 1
  user: null,
  status: CONFIG.firebase ? 'conectando' : 'local',
  ready: false,       // Firebase carregado
  configured: !!CONFIG.firebase,
};
const dirty = new Set(lsGet('dirty', []));
const ver = {};

function loadLocal() {
  const c = lsGet('cfg', null);
  S.cfg = c ? { ...defaultCfg(), ...c } : defaultCfg();
  if (!S.cfg.tpl.ano) S.cfg.tpl.ano = defaultCfg().tpl.ano;
  S.marks = lsGet('marks', { u: 0, m: {} });
  S.pages = pagesProxy();
}
/** Páginas carregadas sob demanda: abrir o app só lê a página que vai aparecer; as outras são lidas quando alguém precisa delas. */
function pagesProxy() {
  const keys = new Set(), cache = new Map();
  try {
    for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k && k.startsWith(LS + 'pg:')) keys.add(k.slice(LS.length + 3)); }
  } catch (e) { console.warn(e); }
  const load = (id) => {
    if (cache.has(id)) return cache.get(id);
    let p;
    try { p = JSON.parse(localStorage.getItem(LS + 'pg:' + id)); } catch (e) { p = null; }
    if (!p || !p.id) { keys.delete(id); return undefined; }
    cache.set(id, p); return p;
  };
  return new Proxy({}, {
    get(_, id) { return typeof id === 'string' && keys.has(id) ? load(id) : undefined; },
    set(_, id, v) { keys.add(id); cache.set(id, v); return true; },
    has(_, id) { return keys.has(id); },
    deleteProperty(_, id) { keys.delete(id); cache.delete(id); return true; },
    ownKeys() { return [...keys].filter((id) => load(id)); },
    getOwnPropertyDescriptor(_, id) { const v = keys.has(id) ? load(id) : undefined; return v ? { value: v, enumerable: true, configurable: true, writable: true } : undefined; },
  });
}
loadLocal();

const listeners = {};
export const on = (ev, fn) => ((listeners[ev] ||= new Set()).add(fn), () => listeners[ev].delete(fn));
const emit = (ev, d) => listeners[ev]?.forEach((f) => { try { f(d); } catch (e) { console.error(e); } });

function markDirty(key) {
  ver[key] = (ver[key] || 0) + 1;
  dirty.add(key); lsSet('dirty', [...dirty]);
  schedulePush(key);
}

// ---------------- Salvar ----------------
export function savePage(p) {
  p.u = Date.now();
  S.pages[p.id] = p;
  lsSet('pg:' + p.id, p);
  markDirty('pg:' + p.id);
}
export function saveCfg() { S.cfg.u = Date.now(); lsSet('cfg', S.cfg); markDirty('cfg'); }
export function saveMarks() { S.marks.u = Date.now(); lsSet('marks', S.marks); markDirty('marks'); }

// ---------------- Firebase ----------------
let fb = null;
let unsubs = [];
const timers = {}, busy = {}, again = {};

function setStatus(s) { if (S.status !== s) { S.status = s; emit('status', s); } }

function refOf(key) {
  const { doc } = fb.fs, u = S.user.uid;
  if (key === 'cfg') return doc(fb.db, 'usuarios', u, 'ponto', 'config');
  if (key === 'marks') return doc(fb.db, 'usuarios', u, 'ponto', 'habitos');
  return doc(fb.db, 'usuarios', u, 'ponto_paginas', key.slice(3));
}
function localOf(key) {
  if (key === 'cfg') return S.cfg;
  if (key === 'marks') return S.marks;
  return S.pages[key.slice(3)];
}

function schedulePush(key, ms = 700) {
  if (!fb || !S.user) return;
  setStatus(navigator.onLine ? 'salvando' : 'offline');
  clearTimeout(timers[key]);
  timers[key] = setTimeout(() => push(key), ms);
}
async function push(key) {
  timers[key] = null;
  if (!fb || !S.user) return;
  if (busy[key]) { again[key] = true; return; }
  const data = localOf(key);
  if (!data) { dirty.delete(key); return; }
  busy[key] = true;
  const v = ver[key] || 0;
  try {
    const body = clone(data);
    body.t = fb.fs.serverTimestamp();
    await fb.fs.setDoc(refOf(key), body);
    if ((ver[key] || 0) === v) { dirty.delete(key); lsSet('dirty', [...dirty]); }
  } catch (e) {
    console.error(e); setStatus('erro'); S.error = e.message;
  } finally {
    busy[key] = false;
    if (again[key]) { again[key] = false; push(key); }
    else if (!Object.values(timers).some(Boolean) && !Object.values(busy).some(Boolean)) setStatus(navigator.onLine ? 'ok' : 'offline');
  }
}
function pushAllDirty() { for (const k of dirty) schedulePush(k, 50); if (!dirty.size) setStatus('ok'); }

/** Versão remota chegou: vence a mais recente (u). */
function receive(key, data) {
  if (!data) return;
  delete data.t;
  const local = localOf(key);
  if (dirty.has(key) && local && (local.u || 0) > (data.u || 0)) { schedulePush(key, 50); return; }
  if (local && (local.u || 0) === (data.u || 0) && !dirty.has(key)) return;
  if (key === 'cfg') { S.cfg = { ...defaultCfg(), ...data }; emit('icons', S.cfg.iconCache); if (!S.cfg.tpl.ano) S.cfg.tpl.ano = defaultCfg().tpl.ano; lsSet('cfg', S.cfg); }
  else if (key === 'marks') { S.marks = { u: 0, m: {}, ...data }; lsSet('marks', S.marks); }
  else { S.pages[data.id] = data; lsSet('pg:' + data.id, data); }
  dirty.delete(key); lsSet('dirty', [...dirty]);
  emit('change', key);
}

function wipeLocal() {
  const ks = [];
  for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k && k.startsWith(LS)) ks.push(k); }
  ks.forEach((k) => localStorage.removeItem(k));
  dirty.clear();
  loadLocal();
  emit('change', 'all');
}

function subscribe() {
  unsubs.forEach((u) => u()); unsubs = [];
  if (!S.user) return;
  const { onSnapshot, collection, query, where, Timestamp } = fb.fs;
  setStatus('sincronizando');
  let pending = 3;
  const firstDone = () => { if (--pending === 0) pushAllDirty(); };
  for (const key of ['cfg', 'marks']) {
    let first = true;
    unsubs.push(onSnapshot(refOf(key), (snap) => {
      if (!snap.metadata.hasPendingWrites && snap.exists()) receive(key, snap.data());
      if (first) { first = false; firstDone(); }
    }, (e) => { console.error(e); setStatus('erro'); S.error = e.message; }));
  }
  const since = lsGet('since', 0);
  const q = query(collection(fb.db, 'usuarios', S.user.uid, 'ponto_paginas'), where('t', '>', Timestamp.fromMillis(since)));
  let first = true;
  unsubs.push(onSnapshot(q, (snap) => {
    let max = lsGet('since', 0);
    for (const ch of snap.docChanges()) {
      if (ch.type === 'removed') continue;
      const d = ch.doc;
      if (d.metadata.hasPendingWrites) continue;
      const data = d.data();
      const t = data.t && data.t.toMillis ? data.t.toMillis() : 0;
      if (t > max) max = t;
      receive('pg:' + d.id, data);
    }
    lsSet('since', max);
    if (first) { first = false; firstDone(); }
  }, (e) => { console.error(e); setStatus('erro'); S.error = e.message; }));
}

export async function initSync() {
  if (!CONFIG.firebase) { setStatus('local'); return; }
  try {
    const base = `https://www.gstatic.com/firebasejs/${FB}/`;
    const [app, auth, fs] = await Promise.all([import(base + 'firebase-app.js'), import(base + 'firebase-auth.js'), import(base + 'firebase-firestore.js')]);
    const a = app.initializeApp(CONFIG.firebase, 'ponto');
    fb = { app: a, auth, fs, db: fs.getFirestore(a), authI: auth.getAuth(a) };
    S.ready = true;
    auth.onAuthStateChanged(fb.authI, (u) => {
      if (!u) { S.user = null; unsubs.forEach((f) => f()); unsubs = []; setStatus('local'); emit('auth'); return; }
      const owner = lsGet('owner', null);
      if (owner && owner !== u.uid) wipeLocal();
      lsSet('owner', u.uid);
      S.user = { uid: u.uid, email: u.email || '', name: u.displayName || '' };
      emit('auth');
      subscribe();
    });
    addEventListener('online', () => { if (S.user) pushAllDirty(); });
    addEventListener('offline', () => setStatus('offline'));
  } catch (e) {
    console.warn('Firebase indisponível — usando só o aparelho.', e);
    setStatus(navigator.onLine ? 'local' : 'offline');
  }
}

// ---------------- Conta ----------------
export async function signInGoogle() {
  const { GoogleAuthProvider, signInWithPopup, signInWithRedirect } = fb.auth;
  const p = new GoogleAuthProvider();
  p.setCustomParameters({ prompt: 'select_account' });
  try { await signInWithPopup(fb.authI, p); }
  catch (e) { if (/popup-blocked|operation-not-supported/.test(e.code || '')) await signInWithRedirect(fb.authI, p); else throw e; }
}
export async function signInEmail(email, senha, criar) {
  const A = fb.auth;
  if (criar) await A.createUserWithEmailAndPassword(fb.authI, email, senha);
  else await A.signInWithEmailAndPassword(fb.authI, email, senha);
}
export const resetPassword = (email) => fb.auth.sendPasswordResetEmail(fb.authI, email);
export const signOut = () => fb.auth.signOut(fb.authI);

// ---------------- Backup ----------------
export function exportData() { return { app: 'ponto', v: 1, cfg: S.cfg, marks: S.marks, pages: Object.values(S.pages) }; }
export function importData(d) {
  if (!d || d.app !== 'ponto') throw new Error('Arquivo não é um backup do Ponto.');
  S.cfg = { ...defaultCfg(), ...d.cfg }; saveCfg();
  S.marks = d.marks || { u: 0, m: {} }; saveMarks();
  for (const p of d.pages || []) savePage(p);
  emit('change', 'all');
}
export { lsGet, lsSet, lsDel, emit };
