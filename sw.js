// الشبكة أولاً حتى تصل التحديثات فوراً، والنسخة المحفوظة للانقطاع فقط
const CACHE = "jabal-v1";
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", e => e.waitUntil(self.clients.claim()));
self.addEventListener("fetch", e => {
  const req = e.request, url = new URL(req.url);
  // لا نحفظ طلبات Supabase ولا أي بيانات خاصة
  const ours = url.origin === self.location.origin || url.hostname === "cdn.jsdelivr.net";
  if (req.method !== "GET" || !ours) return;
  const key = req.mode === "navigate" ? url.origin + url.pathname : req;
  e.respondWith(
    fetch(req, req.mode === "navigate" ? { cache: "no-cache" } : undefined)
      .then(res => {
        if (res.ok) { const copy = res.clone(); e.waitUntil(caches.open(CACHE).then(c => c.put(key, copy))); }
        return res;
      })
      .catch(async () => (await caches.match(key)) || Response.error())
  );
});
