// Google Agenda: login pelo conector (Worker), chamadas direto na API do Google.
import { S, saveCfg, emit } from './store.js';

const API = 'https://www.googleapis.com/calendar/v3';
const G = () => (S.cfg.gcal ||= { on: false, cals: [] });
const worker = () => (S.cfg.notion?.url || '').replace(/\/+$/, '');
export const linked = () => !!(G().on && G().refresh);
export const workerOk = () => !!worker();

export function connect() {
  if (!worker()) throw new Error('Configure o endereço do conector em Ajustes › Notion primeiro (o mesmo Worker serve para os dois).');
  const ret = location.origin + location.pathname;
  const w = open(`${worker()}/google/start?ret=${encodeURIComponent(ret)}`, 'ponto-google', 'width=480,height=720');
  if (!w) location.href = `${worker()}/google/start?ret=${encodeURIComponent(ret)}`;
}
export function receive(d) {
  if (!d || d.type !== 'ponto-google') return false;
  if (!d.access_token) throw new Error(d.error || 'Login cancelado.');
  const g = G();
  g.on = true; g.access = d.access_token; g.refresh = d.refresh_token || g.refresh; g.exp = Date.now() + (+d.expires_in || 3600) * 1000;
  saveCfg();
  return true;
}
export function disconnect() { S.cfg.gcal = { on: false, cals: [] }; CACHE.clear(); saveCfg(); }

async function token() {
  const g = G();
  if (g.access && g.exp > Date.now() + 60000) return g.access;
  if (!g.refresh) throw new Error('Conecte o Google Agenda de novo.');
  const r = await fetch(worker() + '/google/refresh', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ refresh_token: g.refresh }) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j.access_token) { if (j.error === 'invalid_grant') { g.on = false; saveCfg(); } throw new Error(j.error === 'invalid_grant' ? 'O acesso ao Google Agenda expirou: conecte de novo.' : j.error_description || 'Não consegui renovar o acesso ao Google.'); }
  g.access = j.access_token; g.exp = Date.now() + (+j.expires_in || 3600) * 1000;
  saveCfg();
  return g.access;
}
async function api(method, path, body) {
  const tk = await token();
  const r = await fetch(API + path, { method, headers: { Authorization: 'Bearer ' + tk, ...(body ? { 'content-type': 'application/json' } : {}) }, body: body ? JSON.stringify(body) : undefined });
  if (r.status === 204) return {};
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error?.message || 'Google Agenda: erro ' + r.status);
  return j;
}

export async function calendars() {
  const j = await api('GET', '/users/me/calendarList?minAccessRole=reader');
  const g = G();
  g.list = (j.items || []).map((c) => ({ id: c.id, name: c.summaryOverride || c.summary, color: c.backgroundColor, primary: !!c.primary, write: ['owner', 'writer'].includes(c.accessRole) }));
  if (!g.cals?.length) g.cals = g.list.filter((c) => c.primary).map((c) => c.id);
  saveCfg();
  return g.list;
}
export const calOf = (id) => (G().list || []).find((c) => c.id === id);

// eventos por dia, guardados também no aparelho (aparecem sem internet)
const CACHE = new Map();
const lsKey = (k) => 'ponto:gev:' + k;
export function cached(day) {
  if (CACHE.has(day)) return CACHE.get(day);
  try { const v = JSON.parse(localStorage.getItem(lsKey(day))); if (v) { CACHE.set(day, v); return v; } } catch (e) {}
  return null;
}
const iso = (day, end) => { const [y, m, d] = day.split('-').map(Number); return new Date(y, m - 1, d + (end ? 1 : 0)).toISOString(); };
export async function eventsOf(day) {
  const out = [];
  for (const cal of G().cals || []) {
    const j = await api('GET', `/calendars/${encodeURIComponent(cal)}/events?singleEvents=true&orderBy=startTime&maxResults=100&timeMin=${encodeURIComponent(iso(day))}&timeMax=${encodeURIComponent(iso(day, true))}`);
    for (const e of j.items || []) if (e.status !== 'cancelled') out.push(slim(e, cal));
  }
  out.sort((a, b) => (a.allDay === b.allDay ? (a.start < b.start ? -1 : 1) : a.allDay ? -1 : 1));
  CACHE.set(day, out);
  try { localStorage.setItem(lsKey(day), JSON.stringify(out)); } catch (e) {}
  return out;
}
function slim(e, cal) {
  const allDay = !!e.start?.date;
  return { id: e.id, cal, title: e.summary || '(sem título)', allDay, start: e.start?.dateTime || e.start?.date || '', end: e.end?.dateTime || e.end?.date || '', location: e.location || '', desc: e.description || '', colorId: e.colorId || '', recurring: !!e.recurringEventId, recurrence: e.recurrence || [], reminder: e.reminders?.useDefault === false ? e.reminders?.overrides?.[0]?.minutes ?? '' : 'padrao', link: e.htmlLink || '' };
}
/** ev: {cal, title, allDay, date, from, to, location, desc, colorId, repeat, reminder} */
function body(ev) {
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const b = { summary: ev.title || '(sem título)', location: ev.location || '', description: ev.desc || '' };
  if (ev.allDay) { const [y, m, d] = (ev.dateEnd || ev.date).split('-').map(Number); b.start = { date: ev.date }; b.end = { date: new Date(Date.UTC(y, m - 1, d + 1)).toISOString().slice(0, 10) }; }
  else { b.start = { dateTime: `${ev.date}T${ev.from || '09:00'}:00`, timeZone: tz }; b.end = { dateTime: `${ev.dateEnd || ev.date}T${ev.to || ev.from || '10:00'}:00`, timeZone: tz }; }
  b.colorId = ev.colorId || null;
  if (ev.repeat !== undefined) b.recurrence = ev.repeat ? [`RRULE:FREQ=${ev.repeat}`] : [];
  if (ev.reminder === 'padrao' || ev.reminder === undefined) b.reminders = { useDefault: true };
  else b.reminders = { useDefault: false, overrides: ev.reminder === '' ? [] : [{ method: 'popup', minutes: +ev.reminder }] };
  return b;
}
export async function create(ev) { const e = await api('POST', `/calendars/${encodeURIComponent(ev.cal)}/events`, body(ev)); emit('gcal'); return e; }
export async function update(ev, oldCal) {
  let e = await api('PATCH', `/calendars/${encodeURIComponent(oldCal || ev.cal)}/events/${encodeURIComponent(ev.id)}`, body(ev));
  if (oldCal && oldCal !== ev.cal) e = await api('POST', `/calendars/${encodeURIComponent(oldCal)}/events/${encodeURIComponent(ev.id)}/move?destination=${encodeURIComponent(ev.cal)}`);
  emit('gcal'); return e;
}
export async function remove(ev) { await api('DELETE', `/calendars/${encodeURIComponent(ev.cal)}/events/${encodeURIComponent(ev.id)}`); emit('gcal'); }
export const COLORS = { 1: '#7986cb', 2: '#33b679', 3: '#8e24aa', 4: '#e67c73', 5: '#f6bf26', 6: '#f4511e', 7: '#039be5', 8: '#616161', 9: '#3f51b5', 10: '#0b8043', 11: '#d50000' };
export async function getEvent(cal, id) { const e = await api('GET', `/calendars/${encodeURIComponent(cal)}/events/${encodeURIComponent(id)}`); if (e.status === 'cancelled') throw new Error('O evento foi apagado na agenda.'); return slim(e, cal); }
