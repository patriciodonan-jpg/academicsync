// Keeps the app's own pages on the phone so it opens quickly. School data always comes live from the server.
const SHELL = "academicsync-10";
const LIBRARY = "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/dist/umd/supabase.js";
const PAGES = ["/", "/app.html", "/themes.css", "/site.css", "/site.js", "/theme.js", "/reports.js", "/office.js", "/rows.js", "/backup.js", "/pwa.js", "/favicon.svg", "/manifest.webmanifest", "/icon-192.png"];

self.addEventListener("install", e => e.waitUntil(caches.open(SHELL)
  .then(async c => { await c.addAll(PAGES); await c.add(new Request(LIBRARY, { mode: "cors" })).catch(() => {}); }).then(() => self.skipWaiting())));
self.addEventListener("activate", e => e.waitUntil(caches.keys()
  .then(all => Promise.all(all.filter(k => k !== SHELL).map(k => caches.delete(k)))).then(() => self.clients.claim())));

self.addEventListener("fetch", e => {
  const url = new URL(e.request.url), library = e.request.url === LIBRARY;
  // Anything else from another address (sign-in, records, files, payments) is left alone and never saved.
  if (e.request.method !== "GET" || (url.origin !== location.origin && !library)) return;
  const key = library ? LIBRARY : url.pathname === "/index.html" ? "/" : url.pathname;
  if (!library && !PAGES.includes(key)) return;
  const fresh = () => fetch(e.request).then(r => {
    if (r.ok) { const copy = r.clone(); e.waitUntil(caches.open(SHELL).then(c => c.put(key, copy))); }
    return r;
  });
  // The library never changes at this address. Our pages are asked for first, so updates show at once.
  e.respondWith(library ? caches.match(key).then(hit => hit || fresh()) : fresh().catch(() => caches.match(key).then(hit => hit || Response.error())));
});
