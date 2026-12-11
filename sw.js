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
  const network = fetch(req, req.mode === "navigate" ? { cache: "no-cache" } : undefined)
    .then(res => {
      if (res.ok) { const copy = res.clone(); return caches.open(CACHE).then(c => c.put(key, copy)).catch(() => {}).then(() => res); }
      return res;
    });
  e.waitUntil(network.catch(() => {}));
  e.respondWith((async () => {
    // إذا تأخرت الشبكة أكثر من 4 ثوانٍ نعرض النسخة المحفوظة إن وجدت
    const slow = new Promise(done => setTimeout(done, 4000)).then(() => caches.match(key)).then(hit => hit || network);
    try { return await Promise.race([network, slow]); }
    catch (_) { return (await caches.match(key)) || Response.error(); }
  })());
});

/* ===== الإشعارات ===== */
self.addEventListener("push", e => {
  let d = {};
  try { d = e.data.json(); } catch (_) {}
  e.waitUntil(self.registration.showNotification(d.title || "جبل", {
    body: d.body || "لديك طلب جديد",
    icon: "icon-192.png",
    badge: "icon-192.png",
    tag: d.tag || "jabal",
    renotify: true,
    vibrate: [200, 100, 200, 100, 200],
    dir: "rtl",
    lang: "ar"
  }));
});
self.addEventListener("notificationclick", e => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(list => {
    const w = list.find(c => c.url.startsWith(self.registration.scope));
    if (w) { w.postMessage("jabal-open-orders"); return w.focus(); }
    return self.clients.openWindow("./?orders=1");
  }));
});
