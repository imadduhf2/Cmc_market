// الشبكة أولا، والكاش غير إلا تقطعت
self.addEventListener("fetch", e => {
  const r = e.request;
  if (r.method !== "GET" || new URL(r.url).origin !== location.origin) return;
  e.respondWith(fetch(r).then(res => {
    if (res.ok) { const copy = res.clone(); e.waitUntil(caches.open("cmc").then(c => c.put(r, copy))); }
    return res;
  }).catch(async () => (await caches.match(r)) || Response.error()));
});
