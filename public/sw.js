const V = "r4l-v2";
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k !== V) await caches.delete(k);
  await self.clients.claim();
})()));
// Offline and speed: built files (hashed names never change) are kept after first use, and the last page opened is kept for offline.
// Offers always come live from the network. Only real script, style and font responses are stored, never a fallback HTML page.
self.addEventListener("fetch", e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== "GET" || u.origin !== location.origin || u.pathname.startsWith("/api/") || u.pathname === "/sw.js") return;
  if (u.pathname.startsWith("/assets/") || u.pathname === "/dark.css") {
    e.respondWith(caches.open(V).then(async c => {
      const hit = await c.match(r);
      if (hit) return hit;
      const res = await fetch(r);
      if (res.ok && /javascript|css|font|woff/i.test(res.headers.get("content-type") || "")) c.put(r, res.clone());
      return res;
    }));
    return;
  }
  if (r.mode === "navigate") {
    e.respondWith(fetch(r).then(res => {
      if (res.ok) { const copy = res.clone(); caches.open(V).then(c => c.put("/__shell", copy)); }
      return res;
    }).catch(async () => (await caches.match("/__shell")) || Response.error()));
  }
});
self.addEventListener("push", e => {
  let d = { title: "Radar4Life", body: "New offers near you", url: "/", tag: "" };
  try { d = { ...d, ...e.data.json() }; } catch { /* keep default */ }
  e.waitUntil(self.registration.showNotification(d.title, { body: d.body, icon: "/icon-192.png", badge: "/icon-192.png", data: { url: d.url || "/" }, tag: d.tag || "r4l-new" }));
});
self.addEventListener("notificationclick", e => {
  e.notification.close();
  const url = (e.notification.data && e.notification.data.url) || "/";
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(list => {
    for (const c of list) if ("focus" in c) { c.navigate(url); return c.focus(); }
    return self.clients.openWindow(url);
  }));
});
