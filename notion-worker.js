// Conector do Ponto com o Notion (Cloudflare Worker).
// O navegador não pode chamar a API do Notion direto; este Worker repassa as
// chamadas, guardando o token do Notion em segredo.
//
// Variáveis (Settings › Variables and Secrets, tipo "Secret"):
//   NOTION_TOKEN  → token da integração do Notion (começa com "ntn_" ou "secret_")
//   PONTO_KEY     → uma senha que você inventa; a mesma vai em Ponto › Ajustes › Notion
const NOTION_VERSION = '2025-09-03'; // o app manda a versão que usa; esta é a reserva
const ALLOWED_ORIGINS = ['https://vitoriablopes.github.io', 'http://localhost:8765'];

export default {
  async fetch(req, env) {
    const origin = req.headers.get('origin') || '';
    const cors = {
      'Access-Control-Allow-Origin': ALLOWED_ORIGINS.includes(origin) ? origin : ALLOWED_ORIGINS[0],
      'Access-Control-Allow-Headers': 'content-type, x-ponto-key, notion-version',
      'Access-Control-Allow-Methods': 'GET, POST, PATCH, OPTIONS',
      'Vary': 'Origin',
    };
    if (req.method === 'OPTIONS') return new Response(null, { headers: cors });
    const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { ...cors, 'content-type': 'application/json' } });

    if (!env.PONTO_KEY || req.headers.get('x-ponto-key') !== env.PONTO_KEY) return json({ message: 'Chave do conector inválida.' }, 401);
    const url = new URL(req.url);
    if (!url.pathname.startsWith('/v1/')) return json({ ok: true });
    if (!['GET', 'POST', 'PATCH'].includes(req.method)) return json({ message: 'Método não permitido.' }, 405);

    const r = await fetch('https://api.notion.com' + url.pathname + url.search, {
      method: req.method,
      headers: { 'Authorization': 'Bearer ' + env.NOTION_TOKEN, 'Notion-Version': req.headers.get('notion-version') || NOTION_VERSION, 'Content-Type': 'application/json' },
      body: req.method === 'GET' ? undefined : await req.text(),
    });
    return new Response(r.body, { status: r.status, headers: { ...cors, 'content-type': 'application/json' } });
  },
};
