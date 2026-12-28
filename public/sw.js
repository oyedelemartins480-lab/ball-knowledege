// Shows a proper page when there is no network, and delivers reminders. It never stores game data.
const cacheName = "bk-1";
self.addEventListener("install", (e) => { e.waitUntil(caches.open(cacheName).then((c) => c.add(new Request("/offline", { cache: "reload" })))); self.skipWaiting(); });
self.addEventListener("activate", (e) => e.waitUntil(caches.keys().then((all) => Promise.all(all.filter((k) => k !== cacheName).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener("fetch", (e) => { if (e.request.mode === "navigate") e.respondWith(fetch(e.request).catch(() => caches.match("/offline"))); });
self.addEventListener("push", (e) => { const d = e.data ? e.data.json() : {}; e.waitUntil(self.registration.showNotification(d.title || "Ball Knowledge", { body: d.body, icon: "/icons/192.png", badge: "/icons/192.png", tag: "daily", data: { url: d.url || "/home" } })); });
self.addEventListener("notificationclick", (e) => { e.notification.close(); const url = new URL(e.notification.data.url, self.location.origin); if (url.origin !== self.location.origin) return; e.waitUntil(self.clients.matchAll({ type: "window" }).then((open) => (open[0] ? open[0].navigate(url.href).then((w) => w && w.focus()) : self.clients.openWindow(url.href)))); });
