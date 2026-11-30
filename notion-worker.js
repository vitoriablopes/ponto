// Conector do Ponto com o Notion (Cloudflare Worker).
// O navegador não pode chamar a API do Notion direto; este Worker repassa as chamadas.
//
// Dois jeitos de usar (pode ter os dois):
// 1) "Conectar com o Notion" (recomendado): login do Notion numa janela, você escolhe as páginas.
//    Variáveis: NOTION_CLIENT_ID e NOTION_CLIENT_SECRET (Secret), da integração pública do Notion.
//    Na integração, a URL de redirecionamento é:  https://SEU-WORKER.workers.dev/oauth/callback
// 2) Token próprio: NOTION_TOKEN (Secret) + PONTO_KEY (Secret, uma senha que você inventa).
//
// Também faz (opcional, veja AGENDA-E-AVISOS.md):
// - Login do Google Agenda: GOOGLE_CLIENT_ID e GOOGLE_CLIENT_SECRET (Secret).
//   No Google Cloud, a URL de redirecionamento é:  https://SEU-WORKER.workers.dev/google/callback
// - Notificações 3x ao dia: VAPID_PUBLIC e VAPID_PRIVATE (abra /push/genkeys uma vez para gerar),
//   um KV ligado com o nome PONTO_KV e um gatilho Cron "*/15 * * * *".
const NOTION_VERSION = '2025-09-03'; // o app manda a versão que usa; esta é a reserva
const ALLOWED_ORIGINS = ['https://vitoriablopes.github.io', 'http://localhost:8765'];

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    const origin = req.headers.get('origin') || '';
    const cors = {
      'Access-Control-Allow-Origin': ALLOWED_ORIGINS.includes(origin) ? origin : ALLOWED_ORIGINS[0],
      'Access-Control-Allow-Headers': 'content-type, x-ponto-key, x-notion-token, notion-version',
      'Access-Control-Allow-Methods': 'GET, POST, PATCH, DELETE, OPTIONS',
      'Vary': 'Origin',
    };
    if (req.method === 'OPTIONS') return new Response(null, { headers: cors });
    const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { ...cors, 'content-type': 'application/json' } });
    const basic = () => 'Basic ' + btoa(env.NOTION_CLIENT_ID + ':' + env.NOTION_CLIENT_SECRET);
    const callback = url.origin + '/oauth/callback';

    // ---------- login com a conta do Notion ----------
    if (url.pathname === '/oauth/start') {
      if (!env.NOTION_CLIENT_ID) return new Response('Falta NOTION_CLIENT_ID no conector.', { status: 500 });
      const ret = url.searchParams.get('ret') || '';
      if (!ALLOWED_ORIGINS.some((o) => ret.startsWith(o))) return new Response('Endereço de volta não permitido.', { status: 400 });
      const state = (url.searchParams.get('state') || '') + '|' + ret;
      const to = `https://api.notion.com/v1/oauth/authorize?client_id=${encodeURIComponent(env.NOTION_CLIENT_ID)}&response_type=code&owner=user&redirect_uri=${encodeURIComponent(callback)}&state=${encodeURIComponent(state)}`;
      return Response.redirect(to, 302);
    }
    if (url.pathname === '/oauth/callback') {
      const [state, ret = ''] = (url.searchParams.get('state') || '').split('|');
      const okRet = ALLOWED_ORIGINS.some((o) => ret.startsWith(o)) ? ret : ALLOWED_ORIGINS[0];
      const code = url.searchParams.get('code');
      let data = { error: url.searchParams.get('error') || 'sem código' };
      if (code) {
        const r = await fetch('https://api.notion.com/v1/oauth/token', {
          method: 'POST',
          headers: { 'Authorization': basic(), 'Content-Type': 'application/json', 'Notion-Version': NOTION_VERSION },
          body: JSON.stringify({ grant_type: 'authorization_code', code, redirect_uri: callback }),
        });
        data = await r.json();
      }
      const payload = JSON.stringify({ type: 'ponto-notion', state, access_token: data.access_token || '', refresh_token: data.refresh_token || '', workspace_name: data.workspace_name || '', owner_name: data.owner?.user?.name || '', error: data.error || '' }).replace(/</g, '\\u003c');
      const target = new URL(okRet).origin;
      const html = `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><body style="font:16px system-ui;padding:2rem;background:#f5f3ee;color:#1d1c1a">
        <p>${data.access_token ? 'Notion conectado. Pode fechar esta janela.' : 'Não deu certo: ' + String(data.error || '').replace(/[<>&]/g, '')}</p>
        <script>var d=${payload};if(window.opener){window.opener.postMessage(d,${JSON.stringify(target)});setTimeout(function(){window.close()},400)}else{location.replace(${JSON.stringify(okRet)}+'#notion='+encodeURIComponent(JSON.stringify(d)))}</script>`;
      return new Response(html, { headers: { 'content-type': 'text/html; charset=utf-8' } });
    }
    if (url.pathname === '/oauth/refresh' && req.method === 'POST') {
      const { refresh_token } = await req.json().catch(() => ({}));
      if (!refresh_token) return json({ message: 'Sem refresh_token.' }, 400);
      const r = await fetch('https://api.notion.com/v1/oauth/token', {
        method: 'POST',
        headers: { 'Authorization': basic(), 'Content-Type': 'application/json', 'Notion-Version': NOTION_VERSION },
        body: JSON.stringify({ grant_type: 'refresh_token', refresh_token }),
      });
      return json(await r.json(), r.status);
    }

    // ---------- login do Google Agenda ----------
    // O app chama a API do Google Agenda direto; aqui só fica o segredo do login.
    const gcb = url.origin + '/google/callback';
    if (url.pathname === '/google/check') {
      return json({ ok: true, versao: 2, clientId: !!env.GOOGLE_CLIENT_ID, clientSecret: !!env.GOOGLE_CLIENT_SECRET, redirect: gcb, origensPermitidas: ALLOWED_ORIGINS, avisos: { vapid: !!(env.VAPID_PUBLIC && env.VAPID_PRIVATE), kv: !!env.PONTO_KV } });
    }
    if (url.pathname === '/google/start') {
      if (!env.GOOGLE_CLIENT_ID) return new Response('Falta GOOGLE_CLIENT_ID no conector.', { status: 500 });
      const ret = url.searchParams.get('ret') || '';
      if (!ALLOWED_ORIGINS.some((o) => ret.startsWith(o))) return new Response('Endereço de volta não permitido.', { status: 400 });
      const q = new URLSearchParams({ client_id: env.GOOGLE_CLIENT_ID, redirect_uri: gcb, response_type: 'code', access_type: 'offline', prompt: 'consent', include_granted_scopes: 'true', scope: 'https://www.googleapis.com/auth/calendar', state: ret });
      return Response.redirect('https://accounts.google.com/o/oauth2/v2/auth?' + q, 302);
    }
    if (url.pathname === '/google/callback') {
      const ret = url.searchParams.get('state') || '';
      const okRet = ALLOWED_ORIGINS.some((o) => ret.startsWith(o)) ? ret : ALLOWED_ORIGINS[0];
      const code = url.searchParams.get('code');
      let data = { error: url.searchParams.get('error') || 'sem código' };
      if (code) {
        const r = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ code, client_id: env.GOOGLE_CLIENT_ID, client_secret: env.GOOGLE_CLIENT_SECRET, redirect_uri: gcb, grant_type: 'authorization_code' }) });
        data = await r.json();
      }
      const payload = JSON.stringify({ type: 'ponto-google', access_token: data.access_token || '', refresh_token: data.refresh_token || '', expires_in: data.expires_in || 3600, error: data.error_description || data.error || '' }).replace(/</g, '\\u003c');
      const target = new URL(okRet).origin;
      const html = `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><body style="font:16px system-ui;padding:2rem;background:#f5f3ee;color:#1d1c1a">
        <p>${data.access_token ? 'Google Agenda conectado. Pode fechar esta janela.' : 'Não deu certo: ' + String(data.error_description || data.error || '').replace(/[<>&]/g, '')}</p>
        <script>var d=${payload};if(window.opener){window.opener.postMessage(d,${JSON.stringify(target)});setTimeout(function(){window.close()},400)}else{location.replace(${JSON.stringify(okRet)}+'#google='+encodeURIComponent(JSON.stringify(d)))}</script>`;
      return new Response(html, { headers: { 'content-type': 'text/html; charset=utf-8' } });
    }
    if (url.pathname === '/google/refresh' && req.method === 'POST') {
      const { refresh_token } = await req.json().catch(() => ({}));
      if (!refresh_token) return json({ message: 'Sem refresh_token.' }, 400);
      const r = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ refresh_token, client_id: env.GOOGLE_CLIENT_ID, client_secret: env.GOOGLE_CLIENT_SECRET, grant_type: 'refresh_token' }) });
      return json(await r.json(), r.status);
    }

    // ---------- notificações ----------
    if (url.pathname === '/push/genkeys') {
      const k = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
      const pub = b64u(new Uint8Array(await crypto.subtle.exportKey('raw', k.publicKey)));
      const priv = JSON.stringify(await crypto.subtle.exportKey('jwk', k.privateKey));
      return new Response(`Copie para as variáveis do Worker (Settings › Variables, como Secret):\n\nVAPID_PUBLIC\n${pub}\n\nVAPID_PRIVATE\n${priv}\n`, { headers: { 'content-type': 'text/plain; charset=utf-8' } });
    }
    if (url.pathname === '/push/key') return json({ key: env.VAPID_PUBLIC || '' });
    if (url.pathname === '/push/subscribe' && req.method === 'POST') {
      if (!env.PONTO_KV || !env.VAPID_PUBLIC) return json({ message: 'O conector ainda não tem notificações configuradas.' }, 500);
      const b = await req.json().catch(() => ({}));
      if (!b.sub?.endpoint) return json({ message: 'Inscrição inválida.' }, 400);
      const id = await sha(b.sub.endpoint);
      const old = JSON.parse((await env.PONTO_KV.get('sub:' + id)) || '{}');
      const times = (b.times || []).filter((t) => /^\d{2}:\d{2}$/.test(t)).slice(0, 6);
      await env.PONTO_KV.put('sub:' + id, JSON.stringify({ sub: b.sub, times, tz: b.tz || 'America/Sao_Paulo', sent: old.sent || {} }));
      return json({ ok: true, id });
    }
    if (url.pathname === '/push/unsubscribe' && req.method === 'POST') {
      const b = await req.json().catch(() => ({}));
      if (env.PONTO_KV && b.endpoint) await env.PONTO_KV.delete('sub:' + (await sha(b.endpoint)));
      return json({ ok: true });
    }
    if (url.pathname === '/push/test' && req.method === 'POST') {
      const b = await req.json().catch(() => ({}));
      if (!b.sub?.endpoint) return json({ message: 'Inscrição inválida.' }, 400);
      const st = await sendPush(env, b.sub);
      return json({ ok: st < 300, status: st }, st < 300 ? 200 : 502);
    }

    // ---------- repasse para a API do Notion ----------
    const userToken = req.headers.get('x-notion-token');
    if (!userToken && (!env.PONTO_KEY || req.headers.get('x-ponto-key') !== env.PONTO_KEY)) return json({ message: 'Conector sem acesso: conecte sua conta do Notion de novo.' }, 401);
    if (!url.pathname.startsWith('/v1/')) return json({ ok: true });
    if (!['GET', 'POST', 'PATCH'].includes(req.method)) return json({ message: 'Método não permitido.' }, 405);
    const r = await fetch('https://api.notion.com' + url.pathname + url.search, {
      method: req.method,
      headers: { 'Authorization': 'Bearer ' + (userToken || env.NOTION_TOKEN), 'Notion-Version': req.headers.get('notion-version') || NOTION_VERSION, 'Content-Type': 'application/json' },
      body: req.method === 'GET' ? undefined : await req.text(),
    });
    return new Response(r.body, { status: r.status, headers: { ...cors, 'content-type': 'application/json' } });
  },
  // Gatilho Cron (a cada 15 minutos): manda os avisos na hora escolhida, no fuso de cada aparelho.
  async scheduled(event, env, ctx) {
    if (!env.PONTO_KV || !env.VAPID_PRIVATE) return;
    let cursor;
    do {
      const list = await env.PONTO_KV.list({ prefix: 'sub:', cursor });
      for (const k of list.keys) {
        const v = JSON.parse((await env.PONTO_KV.get(k.name)) || 'null');
        if (!v) continue;
        const parts = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: v.tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date()).map((x) => [x.type, x.value]));
        const day = `${parts.year}-${parts.month}-${parts.day}`, now = +parts.hour * 60 + +parts.minute;
        let changed = false;
        for (const t of v.times || []) {
          const [h, m] = t.split(':').map(Number), at = h * 60 + m;
          if (now >= at && now < at + 20 && v.sent[t] !== day) {
            const st = await sendPush(env, v.sub);
            if (st === 404 || st === 410) { await env.PONTO_KV.delete(k.name); changed = false; break; }
            v.sent[t] = day; changed = true;
          }
        }
        if (changed) await env.PONTO_KV.put(k.name, JSON.stringify(v));
      }
      cursor = list.list_complete ? null : list.cursor;
    } while (cursor);
  },
};

function b64u(bytes) { let s = ''; for (const b of bytes) s += String.fromCharCode(b); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
async function sha(s) { return b64u(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))).slice(0, 32); }
/** Web Push sem conteúdo (o app mostra o texto do aviso), assinado com VAPID. */
async function sendPush(env, sub) {
  const aud = new URL(sub.endpoint).origin;
  const enc = (o) => b64u(new TextEncoder().encode(JSON.stringify(o)));
  const unsigned = enc({ typ: 'JWT', alg: 'ES256' }) + '.' + enc({ aud, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: 'mailto:ponto@exemplo.com' });
  const key = await crypto.subtle.importKey('jwk', JSON.parse(env.VAPID_PRIVATE), { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  const sig = new Uint8Array(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, new TextEncoder().encode(unsigned)));
  const r = await fetch(sub.endpoint, { method: 'POST', headers: { TTL: '3600', Urgency: 'normal', Authorization: `vapid t=${unsigned}.${b64u(sig)}, k=${env.VAPID_PUBLIC}`, 'Content-Length': '0' } });
  return r.status;
}
