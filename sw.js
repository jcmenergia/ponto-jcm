// Ponto JCM — guarda o app no celular para abrir sem internet.
// Ao publicar uma versão nova do index.html, troque o número abaixo.
const CACHE = 'ponto-jcm-v23';
const CACHE_IA = 'ponto-jcm-ia-1';   // conferência facial (biblioteca + modelos), não muda com as versões
const ARQUIVOS = ['./', './index.html', './admin.html', './manifest.json', './manifest-admin.json', './icon-192.png', './icon-512.png', './logo.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ARQUIVOS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(ks => Promise.all(ks.filter(k => k !== CACHE && k !== CACHE_IA).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

// Só arquivos do próprio app; chamadas ao servidor (Google) passam direto.
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method === 'GET' && url.hostname === 'cdn.jsdelivr.net' && url.pathname.indexOf('/npm/@vladmandic/face-api@') === 0) {
    e.respondWith(caches.open(CACHE_IA).then(c => c.match(e.request).then(r => r || fetch(e.request).then(n => { if (n.ok) c.put(e.request, n.clone()); return n; }))));
    return;
  }
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  if (url.pathname.endsWith('/version.json')) return;   // sempre direto da rede
  // Rede primeiro (pega atualização); sem rede, usa a cópia guardada.
  e.respondWith(
    fetch(e.request.url, { cache: 'no-cache' })
      .then(r => { const copia = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copia)); return r; })
      .catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || caches.match('./index.html')))
  );
});

// Lembretes de ponto: mensagem do Firebase Cloud Messaging (dados: title, body)
self.addEventListener('push', e => {
  let d = {};
  try { const p = e.data ? e.data.json() : {}; d = p.data || p.notification || p; } catch (x) { d = { body: e.data && e.data.text() }; }
  e.waitUntil(self.registration.showNotification(d.title || 'Ponto JCM', {
    body: d.body || 'Hora de bater o ponto.', icon: './icon-192.png', badge: './icon-192.png',
    vibrate: [400, 150, 400, 150, 800], tag: d.url && /admin/.test(d.url) ? 'ponto-jcm-admin' : 'ponto-jcm', renotify: true, requireInteraction: true, data: { url: d.url || './index.html' }
  }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(clients.matchAll({ type: 'window', includeUncontrolled: true }).then(ws => {
    const alvo = (e.notification.data && e.notification.data.url) || './index.html', pag = alvo.replace('./', '');
    const w = ws.find(c => c.url.indexOf(self.registration.scope) === 0 && c.url.indexOf(pag) >= 0);
    return w ? w.focus() : clients.openWindow(alvo);
  }));
});
