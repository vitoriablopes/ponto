// Conector do Ponto com o Notion (Cloudflare Worker).
// O navegador não pode chamar a API do Notion direto; este Worker repassa as chamadas.
//
// Dois jeitos de usar (pode ter os dois):
// 1) "Conectar com o Notion" (recomendado): login do Notion numa janela, você escolhe as páginas.
//    Variáveis: NOTION_CLIENT_ID e NOTION_CLIENT_SECRET (Secret), da integração pública do Notion.
//    Na integração, a URL de redirecionamento é:  https://SEU-WORKER.workers.dev/oauth/callback
// 2) Token próprio: NOTION_TOKEN (Secret) + PONTO_KEY (Secret, uma senha que você inventa).
const NOTION_VERSION = '2025-09-03'; // o app manda a versão que usa; esta é a reserva
const ALLOWED_ORIGINS = ['https://vitoriablopes.github.io', 'http://localhost:8765'];

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    const origin = req.headers.get('origin') || '';
    const cors = {
      'Access-Control-Allow-Origin': ALLOWED_ORIGINS.includes(origin) ? origin : ALLOWED_ORIGINS[0],
      'Access-Control-Allow-Headers': 'content-type, x-ponto-key, x-notion-token, notion-version',
      'Access-Control-Allow-Methods': 'GET, POST, PATCH, OPTIONS',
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
};
