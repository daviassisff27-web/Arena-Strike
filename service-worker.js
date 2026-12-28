// A cada atualização do jogo, aumente o número da versão.
const VERSION = 'arena-strike-v11';
const THREE_URL = 'https://cdn.jsdelivr.net/npm/three@0.128.0/build/three.min.js';
const FILES = ['./', './index.html', './manifest.json', './net.js', './icon-192.png', './icon-512.png',
  './maskable-192.png', './maskable-512.png', THREE_URL];
const ALLOWED = new Set(FILES.map(f => new URL(f, self.location).href));

self.addEventListener('install', e => e.waitUntil(
  caches.open(VERSION)
    .then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' }))))
    .then(() => self.skipWaiting())
));

self.addEventListener('activate', e => e.waitUntil(
  caches.keys()
    .then(keys => Promise.all(keys.filter(k => k.startsWith('arena-strike-') && k !== VERSION).map(k => caches.delete(k))))
    .then(() => self.clients.claim())
));

// Só os arquivos do jogo passam pelo cache; o resto (online) vai direto para a rede.
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  const url = e.request.url.split('?')[0];
  if (e.request.mode === 'navigate' && url.startsWith(self.registration.scope)) {
    // página: rede primeiro (pega versão nova), cache se estiver sem internet
    e.respondWith((async () => {
      const cache = await caches.open(VERSION);
      try {
        const res = await fetch(e.request.url, { cache: 'no-cache', signal: AbortSignal.timeout(5000) });
        if (!res.ok) throw new Error(res.status);
        await cache.put('./index.html', res.clone());
        return res;
      } catch (err) {
        return (await cache.match('./index.html')) || Response.error();
      }
    })());
  } else if (url.endsWith('/net.js')) {
    // net.js: rede primeiro, para não ficar versão velha junto com o index.html novo
    e.respondWith(fetch(e.request.url, { cache: 'no-cache' }).then(r => { if (!r.ok) throw new Error(r.status); return r; })
      .catch(() => caches.open(VERSION).then(c => c.match(url))));
  } else if (ALLOWED.has(url)) {
    e.respondWith(caches.open(VERSION).then(c => c.match(url)).then(hit => hit || fetch(e.request)));
  }
});
