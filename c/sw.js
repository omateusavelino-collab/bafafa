// c/sw.js — guarda a página do cartão para abrir sem internet depois da primeira vez.
const V = 'bafafa-cartao-2';
self.addEventListener('install', (e) => {
  e.waitUntil(
    caches
      .open(V)
      .then((c) => c.addAll(['./', './index.html']))
      .then(() => self.skipWaiting()),
  );
});
self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((ks) => Promise.all(ks.filter((k) => k != V).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});
// abre na hora pelo que está guardado e atualiza em segundo plano
self.addEventListener('fetch', (e) => {
  if (e.request.method != 'GET') return;
  e.respondWith(
    caches.match(e.request, { ignoreSearch: true }).then((guardado) => {
      const rede = fetch(e.request)
        .then((r) => {
          if (r.ok) caches.open(V).then((c) => c.put(e.request, r.clone()));
          return r;
        })
        .catch(() => guardado);
      return guardado || rede;
    }),
  );
});
