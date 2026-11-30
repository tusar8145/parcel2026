/*
 * The rider web app was removed in 1.63.0: riders work only in the Delivery Fast Rider app.
 * This replaces its service worker on phones that installed it: it deletes the cached rider pages,
 * unregisters itself and sends open tabs to the app download page.
 */
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", event => {
  event.waitUntil(
    (async () => {
      for (const key of await caches.keys()) if (key.startsWith("df-rider-")) await caches.delete(key);
      await self.registration.unregister();
      for (const client of await self.clients.matchAll({ type: "window" })) client.navigate("/apps");
    })(),
  );
});
