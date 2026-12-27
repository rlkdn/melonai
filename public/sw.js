'use strict';
/* ORIENT AI — service worker (PWA instalável).
 *
 * Estratégia segura:
 * - /api/* NUNCA é cacheado nem interceptado (rede direta).
 * - Navegação/HTML: rede primeiro; offline, cai para o shell em cache.
 * - Estáticos (CSS/JS/manifest/ícones/símbolo): cache-first com
 *   atualização em segundo plano (stale-while-revalidate).
 * Ao mudar o código, suba a versão do CACHE para limpar o antigo.
 */
const CACHE = 'orient-shell-v3';
const SHELL = [
  '/',
  '/index.html',
  '/styles.css',
  '/app.js',
  '/manifest.webmanifest',
  '/assets/orient-symbol.png',
  '/assets/orient-symbol-black.png',
  '/assets/favicon.png',
  '/assets/apple-touch-icon.png',
  '/assets/icon-192.png',
  '/assets/icon-512.png',
  '/assets/icon-maskable-192.png',
  '/assets/icon-maskable-512.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE)
      .then((cache) => cache.addAll(SHELL))
      .then(() => self.skipWaiting())
      .catch(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return; // fontes etc.: rede direta
  if (url.pathname.startsWith('/api/')) return; // API: nunca cachear/interceptar

  // Navegação: rede primeiro, shell em cache como reserva offline.
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((res) => {
          const copy = res.clone();
          caches.open(CACHE).then((cache) => cache.put('/index.html', copy)).catch(() => {});
          return res;
        })
        .catch(async () => {
          const cache = await caches.open(CACHE);
          return (await cache.match('/index.html')) || (await cache.match('/')) ||
            new Response('ORIENT AI offline. Conecte-se e tente de novo.', {
              status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' },
            });
        })
    );
    return;
  }

  // Estáticos do shell: cache primeiro, rede atualiza em segundo plano.
  event.respondWith(
    caches.open(CACHE).then(async (cache) => {
      const cached = await cache.match(request, { ignoreSearch: true });
      const network = fetch(request)
        .then((res) => {
          if (res && res.ok) cache.put(request, res.clone()).catch(() => {});
          return res;
        })
        .catch(() => cached);
      return cached || network;
    })
  );
});
