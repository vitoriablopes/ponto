// Service worker: abre instantâneo (cache primeiro) e atualiza em segundo plano.
const CACHE = 'ponto-v38';
const SHELL = ['./', 'index.html', 'css/app.css', 'js/app.js', 'js/store.js', 'js/shapes.js', 'js/notion.js', 'js/config.js', 'js/covers.js', 'js/xlsx.js', 'js/gcal.js', 'fonts/cormorant-garamond-latin-500-normal.woff2', 'fonts/jost-latin-400-normal.woff2', 'fonts/jost-latin-500-normal.woff2', 'fonts/cormorant-garamond-latin-600-normal.woff2',
  'manifest.webmanifest', 'icons/icon.svg', 'icons/icon-192.png'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE && k !== 'ponto-lib').map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  // Bibliotecas do Firebase (versão fixa): guardadas para o app abrir e funcionar sem internet.
  if (url.host === 'www.gstatic.com' && url.pathname.startsWith('/firebasejs/')) {
    e.respondWith(caches.open('ponto-lib').then(async (c) => (await c.match(req)) || fetch(req).then((res) => { if (res.ok) c.put(req, res.clone()); return res; })));
    return;
  }
  if (url.origin !== location.origin) return; // banco de dados e Notion: direto na rede
  // Cache primeiro para abrir rápido; a rede atualiza o cache para a próxima vez.
  e.respondWith(caches.open(CACHE).then(async (c) => {
    const hit = await c.match(req, { ignoreSearch: true }) || (req.mode === 'navigate' ? await c.match('index.html') : null);
    const net = fetch(req).then((res) => { if (res.ok) c.put(req, res.clone()); return res; }).catch(() => null);
    return hit || (await net) || Response.error();
  }));
});

// Avisos (enviados pelo conector nos horários escolhidos)
self.addEventListener('push', (e) => {
  const h = new Date().getHours();
  const body = h < 11 ? 'Bom dia! Que tal olhar o dia no Ponto?' : h < 17 ? 'Como está indo? Marque o que já fez.' : 'Fechando o dia: o que fica para amanhã?';
  let data = {}; try { data = e.data ? e.data.json() : {}; } catch (err) {}
  e.waitUntil(self.registration.showNotification(data.title || 'Ponto', { body: data.body || body, icon: 'icons/icon-192.png', badge: 'icons/icon-192.png', tag: 'ponto-aviso', renotify: true, data: { url: './' } }));
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((cs) => {
    for (const c of cs) if ('focus' in c) return c.focus();
    return self.clients.openWindow('./');
  }));
});
