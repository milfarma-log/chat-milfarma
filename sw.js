/* LOGDIS | service worker: rede primeiro, copia guardada so quando esta sem internet.
   cache: "no-cache" confere com o servidor a cada abertura, entao publicar no
   GitHub ja basta: nao ha numero de versao para trocar em lugar nenhum. */
const CACHE = "logdis-app";

self.addEventListener("install", () => self.skipWaiting());

self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((nomes) => Promise.all(nomes.filter((n) => n !== CACHE).map((n) => caches.delete(n)))).then(() => self.clients.claim()));
});

self.addEventListener("fetch", (e) => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== "GET" || url.origin !== self.location.origin) return;
  const chave = url.origin + url.pathname; /* sem o ?r=: senao cada link guardaria uma copia */
  e.respondWith(
    fetch(req.url, { cache: "no-cache", credentials: "same-origin" })
      .then((res) => {
        if (res.ok) { const copia = res.clone(); caches.open(CACHE).then((c) => c.put(chave, copia)); }
        return res;
      })
      .catch(() => caches.match(chave).then((r) => r || Response.error()))
  );
});

/* toque na notificacao: volta para o chat ja aberto, na sala certa */
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  const sala = (e.notification.data || {}).sala;
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((abas) => {
    const aba = abas[0];
    if (!aba) return self.clients.openWindow("./");
    if (sala) aba.postMessage({ abrirSala: sala });
    return aba.focus();
  }));
});
