/*
 * Service Worker der Web-App (iPhone: „Zum Home-Bildschirm“).
 *
 * Hält alle Dateien der App im Speicher, damit sie offline startet. tools/web_build.mjs setzt
 * beim Veröffentlichen VERSION und FILES ein; jede neue Version ändert diese Datei, der Browser
 * lädt dann im Hintergrund alles neu und die nächste Seite (bzw. „Neu laden“) zeigt sie.
 * In der Android-App wird diese Datei nicht benutzt.
 */
var VERSION = "51";
var FILES = ["./","bonus.js","coach.js","entspannung.js","erinnerung.js","ernaehrung.js","essenfoto.js","fitnesstest.js","gesundheit.js","gps.js","icons/apple-touch-icon.png","icons/favicon-32.png","icons/icon-192.png","icons/icon-512.png","icons/icon-maskable-512.png","index.html","judo-uebungen.js","judo.js","manifest.webmanifest","native.js","sicherung.js","sprachen.js","update.js","web.js"];
var CACHE = "dojo-" + VERSION;
var FONTS = "dojo-fonts";

self.addEventListener("install", function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) {
    // cache: "reload" umgeht den HTTP-Cache, sonst käme evtl. noch die alte Datei.
    return Promise.all(FILES.map(function (f) {
      return fetch(new Request(f, { cache: "reload" })).then(function (r) {
        if (!r.ok) throw new Error(f + ": " + r.status);
        return c.put(f, r);
      });
    }));
  }).then(function () { return self.skipWaiting(); }));
});

self.addEventListener("activate", function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k.indexOf("dojo-") === 0 && k !== CACHE && k !== FONTS; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});

self.addEventListener("message", function (e) {
  if (e.data === "version" && e.source) e.source.postMessage({ type: "dojo-version", version: VERSION });
});

self.addEventListener("fetch", function (e) {
  var req = e.request;
  if (req.method !== "GET") return;
  var url = new URL(req.url);

  // Schriften von Google: aus dem Speicher, im Hintergrund auffrischen.
  if (url.hostname === "fonts.googleapis.com" || url.hostname === "fonts.gstatic.com") {
    e.respondWith(caches.open(FONTS).then(function (c) {
      return c.match(req).then(function (hit) {
        var net = fetch(req).then(function (r) { if (r && (r.ok || r.type === "opaque")) c.put(req, r.clone()); return r; });
        if (hit) { net.catch(function () {}); return hit; }
        return net;
      });
    }));
    return;
  }
  if (url.origin !== self.location.origin) return;   // z. B. der KI-Coach: immer direkt ins Netz

  // Ohne Build (lokal entwickeln): erst Netz, Speicher nur offline.
  if (VERSION === "dev") {
    e.respondWith(fetch(req).then(function (r) {
      if (r && r.ok) { var copy = r.clone(); caches.open(CACHE).then(function (c) { c.put(req.mode === "navigate" ? "index.html" : req, copy); }); }
      return r;
    }).catch(function () { return caches.match(req.mode === "navigate" ? "index.html" : req, { cacheName: CACHE, ignoreSearch: true }); }));
    return;
  }

  // Seitenaufruf (auch mit ?…): immer die gespeicherte App-Seite.
  if (req.mode === "navigate") {
    e.respondWith(caches.match("index.html", { cacheName: CACHE }).then(function (hit) {
      return hit || fetch(req);
    }));
    return;
  }
  e.respondWith(caches.match(req, { cacheName: CACHE, ignoreSearch: true }).then(function (hit) {
    return hit || fetch(req);
  }));
});
