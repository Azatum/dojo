/*
 * GPS-Training: Strecke, Distanz, Zeit und Tempo für Laufen, Radfahren und Wandern.
 *
 * - Android-App: das native Plugin „Gps“ (GpsService.java) zeichnet als Vordergrund-Dienst auf.
 *   Es läuft weiter, wenn der Bildschirm gesperrt ist, zeigt die Benachrichtigung „Training läuft“
 *   und sagt jeden Kilometer an. Diese Seite fragt nur den Stand ab und zeichnet die Anzeige.
 * - iPhone/Browser: navigator.geolocation, nur solange die App offen und der Bildschirm an ist.
 *
 * Gespeichert wird zweimal:
 *   1. als Tagebuch-Eintrag (tp-lib, Feld g = GPS-ID) bzw. als Plan-Lauf des Tages, damit das
 *      Training in Verlauf, Wochenbilanz und Plan zählt (über window.TP.gpsSave in index.html);
 *   2. unter localStorage „tp-gps“: Kurzfassung, Kilometerzeiten und vereinfachte Route
 *      (in der Datensicherung enthalten). Die vollständige Route liegt in der Android-App
 *      zusätzlich dauerhaft unter files/gps/<id>.json (auch für Health Connect).
 * Nicht abgeholte Aufzeichnungen (z. B. App während des Speicherns beendet) übernimmt die Seite
 * beim nächsten Start aus files/gps. Eine durch ein Update oder Absturz unterbrochene Aufzeichnung
 * lässt sich fortsetzen oder beenden.
 *
 * window.TPGPS: open(), detail(id), laeuft(), forget(id), get(id), ziel(), zielSetzen(sek) (KI-Coach)
 */
(function () {
  "use strict";
  var cap = window.Capacitor;
  var NATIVE = !!(cap && cap.isNativePlatform && cap.isNativePlatform() && (!cap.isPluginAvailable || cap.isPluginAvailable("Gps")));
  var GEO = !!(navigator.geolocation && navigator.geolocation.watchPosition);
  var API = { open: function () {}, detail: function () {}, laeuft: function () { return false; }, forget: function () {}, get: function () { return null; }, available: NATIVE || GEO, native: NATIVE };
  window.TPGPS = API;
  if (!NATIVE && !GEO) return;

  var SPORT = { lauf: "Laufen", rad: "Radfahren", wandern: "Wandern" };
  var LSK = "tp-gps", WEBK = "dojo-gps-aktiv", MAXT = 1500;

  /* ---------- Hilfen ---------- */
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function pad(n) { return (n < 10 ? "0" : "") + n; }
  function clock(sec) { sec = Math.max(0, Math.round(sec || 0)); var h = Math.floor(sec / 3600), m = Math.floor(sec % 3600 / 60), s = sec % 60; return h ? h + ":" + pad(m) + ":" + pad(s) : m + ":" + pad(s); }
  function km(m, d) { return ((m || 0) / 1000).toFixed(d == null ? 2 : d).replace(".", ","); }
  function pace(sec, m) { return m > 30 && sec > 0 ? clock(sec / (m / 1000)) : "–"; }
  function speed(sec, m) { return m > 30 && sec > 0 ? (m / sec * 3.6).toFixed(1).replace(".", ",") : "–"; }
  function ymd(d) { return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()); }
  function dateTxt(ms) { var d = new Date(ms); return d.getDate() + "." + (d.getMonth() + 1) + "." + d.getFullYear() + ", " + pad(d.getHours()) + ":" + pad(d.getMinutes()) + " Uhr"; }
  function hav(a1, o1, a2, o2) {
    var r = 6371008.8, p1 = a1 * Math.PI / 180, p2 = a2 * Math.PI / 180, dp = p2 - p1, dl = (o2 - o1) * Math.PI / 180;
    var a = Math.sin(dp / 2) * Math.sin(dp / 2) + Math.cos(p1) * Math.cos(p2) * Math.sin(dl / 2) * Math.sin(dl / 2);
    return 2 * r * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  }
  function call(m, o) { try { return cap.nativePromise("Gps", m, o || {}); } catch (e) { return Promise.reject(e); } }
  function spoken(sec) {
    sec = Math.round(sec); var h = Math.floor(sec / 3600), m = Math.floor(sec % 3600 / 60), s = sec % 60, t = [];
    if (h) t.push(h + (h === 1 ? " Stunde" : " Stunden"));
    if (m || h) t.push(m + (m === 1 ? " Minute" : " Minuten"));
    if (!h && s) t.push(s + (s === 1 ? " Sekunde" : " Sekunden"));
    return t.join(" ");
  }
  /* Lauf-Coaching: Abweichung der letzten Kilometerzeit vom Zieltempo (Sekunden pro km). Gleiche
     Formulierung wie im Android-Dienst (GpsService.coach). */
  function coach(split, avg, ziel) {
    if (!(ziel > 0) || !(split > 0)) return "";
    var d = Math.round(split - ziel), t;
    if (Math.abs(d) <= 5) t = " Genau im Zieltempo.";
    else if (d < 0) t = " " + (-d) + " Sekunden schneller als dein Ziel." + (d < -20 ? " Nimm etwas raus." : "");
    else t = " " + d + " Sekunden langsamer als dein Ziel." + (d > 20 ? " Zieh ein wenig an, wenn es geht." : "");
    return t + " Schnitt " + spoken(avg) + " pro Kilometer.";
  }
  function parsePace(v) { var m = /^\s*(\d{1,2})[:.,](\d{2})\s*$/.exec(v || ""); if (!m) return 0; var s = +m[1] * 60 + +m[2]; return s >= 150 && s <= 1200 ? s : 0; }
  function speak(text) {
    try { if (!window.speechSynthesis || !window.SpeechSynthesisUtterance) return; var u = new SpeechSynthesisUtterance(text); u.lang = "de-DE"; window.speechSynthesis.speak(u); } catch (e) {}
  }

  /* Polyline-Kodierung (Google-Format, 5 Nachkommastellen): kompakt für die Datensicherung */
  function encode(pts) {
    var out = "", pl = 0, po = 0;
    function enc(v) { v = v < 0 ? ~(v << 1) : v << 1; var s = ""; while (v >= 0x20) { s += String.fromCharCode((0x20 | (v & 0x1f)) + 63); v >>= 5; } return s + String.fromCharCode(v + 63); }
    pts.forEach(function (p) { var la = Math.round(p[0] * 1e5), lo = Math.round(p[1] * 1e5); out += enc(la - pl) + enc(lo - po); pl = la; po = lo; });
    return out;
  }
  function decode(s) {
    var i = 0, la = 0, lo = 0, out = [];
    function dec() { var r = 0, sh = 0, b; do { b = s.charCodeAt(i++) - 63; r |= (b & 0x1f) << sh; sh += 5; } while (b >= 0x20 && i < s.length); return r & 1 ? ~(r >> 1) : r >> 1; }
    while (i < s.length) { la += dec(); lo += dec(); out.push([la / 1e5, lo / 1e5]); }
    return out;
  }
  /* Douglas-Peucker in Metern: Route auf das Wesentliche kürzen (Toleranz tol Meter) */
  function simplify(pts, tol) {
    if (pts.length < 3) return pts.slice();
    var c = Math.cos(pts[0][0] * Math.PI / 180), k = 111320;
    var xy = pts.map(function (p) { return [p[1] * k * c, p[0] * k]; });
    var keep = new Uint8Array(pts.length); keep[0] = keep[pts.length - 1] = 1;
    var st = [[0, pts.length - 1]];
    while (st.length) {
      var r = st.pop(), a = r[0], b = r[1], mx = 0, mi = -1;
      var ax = xy[a][0], ay = xy[a][1], dx = xy[b][0] - ax, dy = xy[b][1] - ay, L = dx * dx + dy * dy;
      for (var i = a + 1; i < b; i++) {
        var px = xy[i][0] - ax, py = xy[i][1] - ay, d;
        if (L === 0) d = Math.sqrt(px * px + py * py);
        else { var t = Math.max(0, Math.min(1, (px * dx + py * dy) / L)); var ex = px - t * dx, ey = py - t * dy; d = Math.sqrt(ex * ex + ey * ey); }
        if (d > mx) { mx = d; mi = i; }
      }
      if (mx > tol && mi > 0) { keep[mi] = 1; st.push([a, mi], [mi, b]); }
    }
    return pts.filter(function (p, i) { return keep[i]; });
  }

  /* ---------- Gespeicherte GPS-Trainings (tp-gps) ---------- */
  function cleanRec(r) {
    if (!r || typeof r !== "object" || !/^g[0-9a-z]{1,20}$/.test(r.id)) return null;
    var o = { id: r.id, sp: SPORT[r.sp] ? r.sp : "lauf", s: Number(r.s) || 0, e: Number(r.e) || 0, z: parseInt(r.z, 10) || 0,
      sec: Math.max(0, Math.round(Number(r.sec) || 0)), m: Math.max(0, Math.round(Number(r.m) || 0)),
      r: (Array.isArray(r.r) ? r.r : []).filter(function (x) { return typeof x === "string"; }).slice(0, 50),
      k: (Array.isArray(r.k) ? r.k : []).map(function (x) { return Math.max(0, Math.round(Number(x) || 0)); }).slice(0, 500) };
    if (r.log) o.log = String(r.log).slice(0, 24);
    if (r.plan && /^\d{1,3}-[0-6]$/.test(r.plan)) o.plan = r.plan;
    // Unbekannte Felder späterer Versionen behalten (Daten nie wegwerfen).
    Object.keys(r).forEach(function (k) { if (!(k in o) && ["log", "plan"].indexOf(k) < 0) o[k] = r[k]; });
    return o;
  }
  function load() {
    var d = { v: 1, t: [], weg: [] };
    try {
      var o = JSON.parse(localStorage.getItem(LSK) || "null");
      if (o && typeof o === "object") {
        Object.keys(o).forEach(function (k) { if (k !== "t" && k !== "weg") d[k] = o[k]; });
        d.t = (Array.isArray(o.t) ? o.t : []).map(cleanRec).filter(Boolean);
        d.weg = (Array.isArray(o.weg) ? o.weg : []).filter(function (x) { return typeof x === "string"; }).slice(-3000);
      }
    } catch (e) {}
    return d;
  }
  var D = load();
  function persist() { try { localStorage.setItem(LSK, JSON.stringify(D)); return true; } catch (e) { toast("Speicher voll: GPS-Training nur in der App-Ablage gesichert."); return false; } }
  function rec(id) { for (var i = 0; i < D.t.length; i++) if (D.t[i].id === id) return D.t[i]; return null; }

  /* Fertige Aufzeichnung (Format wie GpsTrack.json) → Kurzfassung mit Kilometerzeiten und Route */
  function summarize(tr) {
    var pts = Array.isArray(tr.pts) ? tr.pts : [], segs = [], cur = null, seg = null, dist = 0, act = 0, k = [], next = 1000, lastSplit = 0, prev = null;
    pts.forEach(function (p) {
      if (p[5] !== seg || !prev) { seg = p[5]; cur = []; segs.push(cur); prev = null; }
      if (prev) {
        var d = hav(prev[1], prev[2], p[1], p[2]), dt = (p[0] - prev[0]) / 1000;
        if (dt > 0) {
          while (dist + d >= next && d > 0) { var f = (next - dist) / d, tt = act + dt * f; k.push(Math.round(tt - lastSplit)); lastSplit = tt; next += 1000; }
          dist += d; act += dt;
        }
      }
      cur.push([p[1], p[2]]); prev = p;
    });
    var m = Number(tr.dist) > 0 ? Number(tr.dist) : dist;
    return { id: tr.id, sp: SPORT[tr.sport] ? tr.sport : "lauf", s: Number(tr.start) || 0, e: Number(tr.end) || 0, z: parseInt(tr.zone, 10) || 0,
      sec: Math.round(Number(tr.sec) || act), m: Math.round(m), k: k,
      r: segs.filter(function (s) { return s.length; }).map(function (s) { return encode(simplify(s, 4)); }) };
  }

  /** Speichert eine fertige Aufzeichnung: tp-gps und Tagebuch/Plan. Doppelt speichern geht nicht. */
  function store(tr) {
    var r = summarize(tr), old = rec(r.id);
    if (old) return old;
    if (D.weg.indexOf(r.id) >= 0) return null;
    if (window.TP && window.TP.gpsSave && (r.m >= 10 || r.sec >= 60)) {
      try {
        var ref = window.TP.gpsSave({ id: r.id, sp: r.sp, d: ymd(new Date(r.s || Date.now())), sec: r.sec, km: Math.round(r.m / 10) / 100 });
        if (ref && ref.log) r.log = ref.log;
        if (ref && ref.plan) r.plan = ref.plan;
      } catch (e) {}
    }
    D.t.push(r);
    D.t.sort(function (a, b) { return a.s - b.s; });
    if (D.t.length > MAXT) D.t.splice(0, D.t.length - MAXT);
    persist();
    return r;
  }

  /* ---------- Aufzeichnung im Browser (iPhone): nur im Vordergrund ---------- */
  var W = null, watchId = null, wl = null;
  function webLoad() { try { var o = JSON.parse(localStorage.getItem(WEBK) || "null"); return o && o.id && Array.isArray(o.pts) ? o : null; } catch (e) { return null; } }
  var webDirty = 0;
  function webSave(force) { if (!W) return; if (!force && Date.now() - webDirty < 8000) return; webDirty = Date.now(); try { localStorage.setItem(WEBK, JSON.stringify(W)); } catch (e) {} }
  function webActive(now) { var u = W.end || now; return Math.max(0, u - W.start - W.pausedMs - (W.pauseAt ? u - W.pauseAt : 0)); }
  function webAdd(t, lat, lon, alt, acc) {
    W.lastFixT = Date.now(); W.lastFixAcc = acc;
    if (W.pauseAt || W.end || !(acc <= 35)) return;
    var add = 0, last = W.pts[W.pts.length - 1];
    if (!W.newSeg && last) {
      var dt = t - last[0]; if (dt <= 0) return;
      var d = hav(last[1], last[2], lat, lon);
      if (d < Math.max(5, acc * 0.6)) return;
      if (d / (dt / 1000) > (W.sport === "rad" ? 30 : 12)) { if (++W.tooFast < 5) return; d = 0; }
      add = d;
    }
    W.tooFast = 0; W.newSeg = false; W.dist += add;
    W.pts.push([t, Math.round(lat * 1e6) / 1e6, Math.round(lon * 1e6) / 1e6, alt == null ? null : Math.round(alt * 10) / 10, Math.round(acc * 10) / 10, W.seg, Math.round(W.dist * 10) / 10]);
    var kmN = Math.floor(W.dist / 1000);
    if (kmN > (W.kmDone || 0)) {
      var ms = webActive(Date.now()), split = (ms - (W.kmMark || 0)) / 1000; W.kmDone = kmN; W.kmMark = ms;
      if (W.ansage) speak(kmN + " Kilometer. Zeit " + spoken(ms / 1000) + ". Letzter Kilometer " + spoken(split) + "." + coach(split, ms / 1000 / kmN, W.ziel));
    }
    webSave(false);
  }
  function webWatch() {
    if (watchId != null) return;
    watchId = navigator.geolocation.watchPosition(function (p) {
      if (!W) return;
      W.err = null;
      var c = p.coords; webAdd(p.timestamp || Date.now(), c.latitude, c.longitude, c.altitude, c.accuracy == null ? 99 : c.accuracy);
    }, function (e) { if (W) { W.err = e && e.code === 1 ? "erlaubnis" : "gps"; } }, { enableHighAccuracy: true, maximumAge: 0, timeout: 30000 });
    try { if (navigator.wakeLock && !wl) navigator.wakeLock.request("screen").then(function (l) { wl = l; }, function () {}); } catch (e) {}
  }
  function webUnwatch() { if (watchId != null) { try { navigator.geolocation.clearWatch(watchId); } catch (e) {} } watchId = null; try { if (wl) wl.release(); } catch (e) {} wl = null; }
  function webPace(now) {
    var p = W.pts, last = p[p.length - 1]; if (!last || W.pauseAt || now - last[0] > 20000) return 0;
    for (var i = p.length - 2; i >= 0; i--) { if (p[i][5] !== last[5]) break; var dd = last[6] - p[i][6], dt = (last[0] - p[i][0]) / 1000; if ((dt >= 30 || i === 0) && dd > 20) return dt / (dd / 1000); if (dt >= 30) break; }
    return 0;
  }
  function webTrack() {
    return { format: "dojo-gps", v: 1, id: W.id, sport: W.sport, start: W.start, end: W.end, zone: W.zone, sec: Math.round(webActive(W.end) / 1000), dist: Math.round(W.dist * 10) / 10,
      pts: W.pts.map(function (p) { return [p[0], p[1], p[2], p[3], p[4], p[5]]; }) };
  }

  /* ---------- Einheitliche Schnittstelle: Android-Dienst oder Browser ---------- */
  var E = NATIVE ? {
    status: function (ab) { return call("status", { ab: ab || 0 }); },
    start: function (sp, an, ziel) { return call("start", { sport: sp, ansage: an, ziel: ziel || 0 }); },
    pause: function () { return call("pause"); },
    weiter: function () { return call("weiter"); },
    fortsetzen: function () { return call("fortsetzen"); },
    stopp: function () { return call("stopp").then(function (r) { return JSON.parse(r.text); }); }
  } : {
    status: function (ab) {
      var now = Date.now(), r = { erlaubt: true, gpsAn: true, akkuFrei: true, laeuft: !!(W && !W.end) };
      if (r.laeuft) {
        ab = Math.min(ab || 0, W.pts.length);
        r.aktiv = { id: W.id, sport: W.sport, start: W.start, sec: Math.round(webActive(now) / 1000), dist: W.dist, n: W.pts.length, pausiert: !!W.pauseAt, tempo: webPace(now),
          acc: W.lastFixAcc == null ? -1 : Math.round(W.lastFixAcc), fixAlter: W.lastFixT ? now - W.lastFixT : -1, ab: ab,
          pts: W.pts.slice(ab).map(function (p) { return [p[0], p[1], p[2], p[4], p[5]]; }) };
        if (W.err === "erlaubnis") r.fehler = "Safari darf den Standort nicht verwenden. Erlaube ihn unter Einstellungen → Datenschutz → Ortungsdienste → Safari-Websites.";
      } else {
        var o = webLoad();
        if (o && !o.end) {
          var lt = Math.max(o.pts.length ? o.pts[o.pts.length - 1][0] : o.start, o.pauseAt || 0);
          r.offen = { id: o.id, sport: o.sport, start: o.start, sec: Math.round(Math.max(0, lt - o.start - o.pausedMs) / 1000), dist: o.dist, n: o.pts.length };
        }
      }
      return Promise.resolve(r);
    },
    start: function (sp, an, ziel) {
      var now = Date.now();
      W = { id: "g" + now.toString(36), sport: SPORT[sp] ? sp : "lauf", start: now, end: 0, zone: -new Date(now).getTimezoneOffset(), pausedMs: 0, pauseAt: 0, seg: 0, newSeg: true,
        dist: 0, tooFast: 0, pts: [], ansage: !!an, kmDone: 0, kmMark: 0, ziel: ziel > 0 ? ziel : 0 };
      webSave(true); webWatch(); return Promise.resolve({ ok: true });
    },
    pause: function () { if (W && !W.pauseAt) { W.pauseAt = Date.now(); webSave(true); } return Promise.resolve(); },
    weiter: function () { if (W && W.pauseAt) { W.pausedMs += Date.now() - W.pauseAt; W.pauseAt = 0; W.seg++; W.newSeg = true; webSave(true); } return Promise.resolve(); },
    fortsetzen: function () {
      W = webLoad(); if (!W) return Promise.reject(new Error("Keine Aufzeichnung gefunden."));
      // Die Zeit, in der die Seite zu war, zählt als Pause.
      var last = W.pts.length ? W.pts[W.pts.length - 1][0] : W.start;
      if (!W.pauseAt) W.pauseAt = Math.max(last, W.lastFixT || 0);
      W.pausedMs += Date.now() - W.pauseAt; W.pauseAt = 0; W.seg++; W.newSeg = true;
      webSave(true); webWatch(); return Promise.resolve({ ok: true });
    },
    stopp: function () {
      if (!W) { W = webLoad(); if (!W) return Promise.reject(new Error("Keine Aufzeichnung aktiv.")); var l = W.pts.length ? W.pts[W.pts.length - 1][0] : W.start; W.end = Math.max(l, W.pauseAt || 0); if (W.pauseAt) { W.pausedMs += W.end - W.pauseAt; W.pauseAt = 0; } }
      else { var n = Date.now(); if (W.pauseAt) { W.pausedMs += n - W.pauseAt; W.pauseAt = 0; } W.end = n; }
      webUnwatch(); var t = webTrack(); webSave(true); return Promise.resolve(t);
    }
  };
  function webDone(id) { try { var o = webLoad(); if (o && o.id === id) localStorage.removeItem(WEBK); } catch (e) {} if (W && W.id === id) W = null; }

  /* ---------- Oberfläche ---------- */
  var css = "" +
    "body.gp-open{overflow:hidden}" +
    ".gp-p{position:fixed;inset:0;z-index:32;background:var(--bg);color:var(--fg);display:flex;flex-direction:column;padding-top:env(safe-area-inset-top,0px);padding-bottom:env(safe-area-inset-bottom,0px)}" +
    ".gp-p[hidden]{display:none}" +
    ".gp-h{display:flex;align-items:center;gap:8px;padding:10px 14px;border-bottom:2px solid var(--line);background:var(--surface)}" +
    ".gp-h h2{flex:1;font-family:var(--display);font-size:24px;margin:0}" +
    ".gp-h button{border:1.5px solid var(--line);background:var(--surface);color:inherit;border-radius:10px;min-height:40px;padding:0 12px;font-size:22px;line-height:1}" +
    ".gp-b{flex:1;overflow-y:auto;-webkit-overflow-scrolling:touch;padding:14px}" +
    ".gp-in{max-width:620px;margin:0 auto;padding-bottom:40px}" +
    ".gp-sp{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin:8px 0 12px}" +
    ".gp-sp button{min-height:52px;border:2px solid var(--line);border-radius:12px;background:var(--surface);color:inherit;font-weight:600;font-size:15px}" +
    ".gp-sp button[aria-pressed=true]{border-color:var(--lauf);background:var(--lauf-t);color:var(--lauf)}" +
    ".gp-big{width:100%;min-height:56px;font-size:19px;background:var(--lauf)!important;color:var(--surface)!important}" +
    ".gp-st{font-size:14px;font-weight:600;color:var(--muted);margin:2px 0 8px;display:flex;align-items:center;gap:6px}" +
    ".gp-st i{width:10px;height:10px;border-radius:50%;background:var(--rest);display:inline-block}.gp-st i.ok{background:var(--lauf)}.gp-st i.mid{background:#d89a12}.gp-st i.bad{background:var(--race)}" +
    ".gp-time{font-family:var(--display);font-size:64px;line-height:1;font-weight:700;text-align:center;font-variant-numeric:tabular-nums;margin:6px 0 10px}" +
    ".gp-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin-bottom:10px}" +
    ".gp-grid div{background:var(--surface);border:1px solid var(--line);border-radius:12px;padding:8px 10px;text-align:center}" +
    ".gp-grid b{display:block;font-family:var(--display);font-size:30px;line-height:1.1;font-variant-numeric:tabular-nums}.gp-grid span{font-size:12px;color:var(--muted);font-weight:600}" +
    ".gp-map{background:var(--surface);border:1px solid var(--line);border-radius:12px;margin-bottom:10px;overflow:hidden}" +
    ".gp-map svg{display:block;width:100%;height:auto}.gp-map .rt{fill:none;stroke:var(--lauf);stroke-width:4;stroke-linecap:round;stroke-linejoin:round}" +
    ".gp-map .s{fill:var(--lauf)}.gp-map .e{fill:var(--race)}.gp-map .now{fill:var(--brand-text);stroke:var(--surface);stroke-width:3}.gp-map text{fill:var(--muted);font-size:13px}" +
    ".gp-btns{display:grid;grid-template-columns:1fr 1fr;gap:8px}.gp-btns .startbtn,.gp-btns .sbtn{min-height:56px;font-size:17px;font-weight:700}" +
    ".gp-stop{background:var(--race)!important;color:#fff!important}" +
    ".gp-msg{background:var(--surface);border:1px solid var(--line);border-left:6px solid var(--race);border-radius:10px;padding:10px 12px;margin:10px 0;font-size:14px}" +
    ".gp-msg.info{border-left-color:var(--lauf)}.gp-msg .link{display:flex;width:fit-content;margin-top:8px}" +
    ".gp-row{display:flex;align-items:center;gap:10px;width:100%;text-align:left;background:var(--surface);border:1px solid var(--line);border-radius:10px;padding:10px 12px;margin-bottom:6px;color:inherit}" +
    ".gp-row span{flex:1;display:grid;gap:2px}.gp-row small{color:var(--muted)}" +
    ".gp-k{width:100%;border-collapse:collapse;font-variant-numeric:tabular-nums;font-size:14px}.gp-k td{padding:5px 4px;border-top:1px solid var(--line)}.gp-k td:last-child{text-align:right}" +
    ".gp-k i{display:inline-block;height:8px;border-radius:4px;background:var(--lauf);vertical-align:middle}" +
    ".gp-fab{position:fixed;left:50%;transform:translateX(-50%);bottom:calc(76px + env(safe-area-inset-bottom,0px));z-index:29;border:0;border-radius:24px;padding:10px 18px;background:var(--lauf);color:var(--surface);font-weight:700;box-shadow:0 4px 14px rgba(0,0,0,.25);font-variant-numeric:tabular-nums}" +
    ".gp-fab[hidden]{display:none}.gp-fab:before{content:'';display:inline-block;width:9px;height:9px;border-radius:50%;background:#fff;margin-right:8px;animation:gpb 1.2s infinite}" +
    "@keyframes gpb{50%{opacity:.25}}" +
    ".gp-toast{position:fixed;left:50%;transform:translateX(-50%);bottom:calc(20px + env(safe-area-inset-bottom,0px));z-index:33;background:var(--fg);color:var(--bg);border-radius:10px;padding:10px 16px;max-width:90%;font-weight:600}" +
    ".gp-chk{display:flex;gap:8px;align-items:center;margin:8px 0;font-size:15px}" +
    ".gp-ziel input{width:90px;height:40px;padding:0 10px;border:1.5px solid var(--line);border-radius:10px;background:var(--surface);color:var(--fg);font-size:16px}" +
    ".gp-btns+.sub,.gp-big+.sub{margin-top:12px}.gp-big:disabled{opacity:.45}";

  var panel, body, fab, toastEl, toastT;
  var S = { view: "start", sp: "lauf", ansage: true, ziel: 0, live: null, pts: [], id: null, err: null, confirm: false, busy: false, detail: null, status: null };
  try { var pref = JSON.parse(localStorage.getItem("tp-gps-wahl") || "null"); if (pref) { if (SPORT[pref.sp]) S.sp = pref.sp; S.ansage = pref.an !== false; if (pref.z >= 150 && pref.z <= 1200) S.ziel = pref.z; } } catch (e) {}
  /* Für den KI-Coach: Zieltempo fürs nächste GPS-Laufen lesen und setzen (Sekunden pro km, 0 = ohne) */
  API.ziel = function () { return S.ziel || 0; };
  API.zielSetzen = function (sec) {
    sec = Math.round(Number(sec) || 0);
    if (sec && !(sec >= 150 && sec <= 1200)) return false;
    S.ziel = sec;
    var o = {}; try { o = JSON.parse(localStorage.getItem("tp-gps-wahl") || "null") || {}; } catch (e) {}
    o.z = sec; if (!o.sp) o.sp = S.sp; if (o.an == null) o.an = S.ansage;
    try { localStorage.setItem("tp-gps-wahl", JSON.stringify(o)); } catch (e) { return false; }
    var zf = document.querySelector('[data-g="ziel"]'); if (zf) zf.value = sec ? clock(sec) : "";
    return true;
  };
  var poll = null;

  function toast(t) {
    if (!toastEl) return;
    toastEl.textContent = t; toastEl.hidden = false; clearTimeout(toastT); toastT = setTimeout(function () { toastEl.hidden = true; }, 3500);
  }

  function build() {
    var st = document.createElement("style"); st.textContent = css; document.head.appendChild(st);
    panel = document.createElement("div");
    panel.className = "gp-p"; panel.hidden = true;
    panel.setAttribute("role", "dialog"); panel.setAttribute("aria-modal", "true"); panel.setAttribute("aria-labelledby", "gp-title");
    panel.innerHTML = '<div class="gp-h"><h2 id="gp-title">GPS-Training</h2><button type="button" id="gp-close" aria-label="Schließen">×</button></div><div class="gp-b" id="gp-body"><div class="gp-in" id="gp-in"></div></div>';
    document.body.appendChild(panel);
    body = panel.querySelector("#gp-in");
    fab = document.createElement("button"); fab.type = "button"; fab.className = "gp-fab"; fab.hidden = true; fab.setAttribute("data-gps", "1");
    document.body.appendChild(fab);
    toastEl = document.createElement("div"); toastEl.className = "gp-toast"; toastEl.hidden = true; toastEl.setAttribute("role", "status");
    document.body.appendChild(toastEl);
    panel.querySelector("#gp-close").addEventListener("click", back);
    panel.addEventListener("click", onClick);
    document.addEventListener("click", function (e) {
      var t = e.target.closest && e.target.closest("[data-gps],[data-gpsdetail]");
      if (!t || panel.contains(t)) return;
      e.preventDefault(); e.stopPropagation();
      if (t.hasAttribute("data-gpsdetail")) detail(t.getAttribute("data-gpsdetail")); else open();
    }, true);
    document.addEventListener("keydown", function (e) { if (e.key === "Escape" && !panel.hidden) { e.stopImmediatePropagation(); back(); } }, true);
    window.addEventListener("tp-back", function (e) { if (!panel.hidden) { back(); e.preventDefault(); e.stopImmediatePropagation(); } }, true);
    document.addEventListener("visibilitychange", function () {
      if (document.hidden) { if (!NATIVE) webSave(true); return; }
      refresh(true);
    });
    window.addEventListener("pagehide", function () { if (!NATIVE) webSave(true); });
    // Beim Start: laufende oder unterbrochene Aufzeichnung finden, nicht abgeholte übernehmen.
    setTimeout(function () { refresh(true).then(function () { if (S.live || S.status && S.status.offen) open(); }); if (NATIVE) setTimeout(syncNative, 2500); }, 600);
  }

  function open() {
    panel.hidden = false; document.body.classList.add("gp-open");
    if (S.view === "detail" || S.view === "done") S.view = "start";
    if (S.live) S.view = "live";
    draw(); refresh(false); startPoll();
    var c = panel.querySelector("#gp-close"); if (c) c.focus();
  }
  function close() {
    panel.hidden = true; document.body.classList.remove("gp-open"); S.confirm = false;
    if (!S.live) stopPoll();
    drawFab();
    if (window.TP && window.TP.refresh) window.TP.refresh();
  }
  function back() {
    if (S.view === "detail" && S.detailFrom === "start") { S.view = "start"; draw(); return; }
    if (S.confirm) { S.confirm = false; draw(); return; }
    close();
  }
  function detail(id) {
    var r = rec(id); if (!r) { toast("GPS-Training nicht gefunden."); return; }
    S.detail = id; S.view = "detail"; S.detailFrom = panel.hidden ? "app" : "start";
    panel.hidden = false; document.body.classList.add("gp-open"); draw();
  }

  function startPoll() { if (!poll) poll = setInterval(function () { if (!document.hidden) refresh(false); }, 1000); }
  function stopPoll() { if (poll) { clearInterval(poll); poll = null; } }

  /* Stand holen; neue Punkte anhängen */
  function refresh(full) {
    var ab = full ? 0 : S.pts.length;
    return E.status(ab).then(function (r) {
      S.status = r;
      var a = r.aktiv;
      if (a) {
        if (S.id !== a.id || full) { S.id = a.id; S.pts = []; if (a.ab) return refresh(true); }
        if (a.ab === S.pts.length) S.pts = S.pts.concat(a.pts || []);
        else if (a.ab < S.pts.length) S.pts = S.pts.slice(0, a.ab).concat(a.pts || []);
        S.live = a;
        if (S.view !== "detail" && S.view !== "done") S.view = "live";
        startPoll();
      } else {
        if (S.live && !S.busy) { S.live = null; S.view = "start"; }
        if (panel.hidden) stopPoll();
      }
      if (!panel.hidden) { if (S.view === "live") drawLive(); else if (S.view === "start" && full) draw(); }
      drawFab();
      return r;
    }, function () { return null; });
  }

  function drawFab() {
    if (!fab) return;
    var a = S.live;
    fab.hidden = !a || !panel.hidden;
    if (a) fab.textContent = (a.pausiert ? "Pausiert" : "GPS-Training läuft") + " · " + km(a.dist) + " km · " + clock(a.sec);
  }

  /* ---------- Route zeichnen ---------- */
  function routeSvg(segs, opt) {
    opt = opt || {};
    var all = []; segs.forEach(function (s) { all = all.concat(s); });
    var Wd = 600, H = opt.h || 300, P = 18;
    if (!all.length) return '<svg viewBox="0 0 ' + Wd + ' ' + H + '" role="img" aria-label="Noch keine Route"><text x="' + Wd / 2 + '" y="' + H / 2 + '" text-anchor="middle">' + esc(opt.empty || "Noch keine Strecke") + '</text></svg>';
    var c = Math.cos(all[0][0] * Math.PI / 180), x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    all.forEach(function (p) { var x = p[1] * c, y = p[0]; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; });
    var sx = x1 - x0, sy = y1 - y0, minS = 0.0009; // mindestens ~100 m Ausschnitt
    if (sx < minS) { x0 -= (minS - sx) / 2; sx = minS; } if (sy < minS) { y0 -= (minS - sy) / 2; sy = minS; }
    var k = Math.min((Wd - 2 * P) / sx, (H - 2 * P) / sy), ox = (Wd - sx * k) / 2, oy = (H - sy * k) / 2;
    function X(p) { return (ox + (p[1] * c - x0) * k).toFixed(1); }
    function Y(p) { return (H - oy - (p[0] - y0) * k).toFixed(1); }
    var h = '<svg viewBox="0 0 ' + Wd + ' ' + H + '" role="img" aria-label="Gelaufene Strecke">';
    segs.forEach(function (s) { if (s.length > 1) h += '<polyline class="rt" points="' + s.map(function (p) { return X(p) + "," + Y(p); }).join(" ") + '"/>'; });
    var f = all[0], l = all[all.length - 1];
    h += '<circle class="s" cx="' + X(f) + '" cy="' + Y(f) + '" r="7"/>';
    h += opt.live ? '<circle class="now" cx="' + X(l) + '" cy="' + Y(l) + '" r="9"/>' : '<circle class="e" cx="' + X(l) + '" cy="' + Y(l) + '" r="7"/>';
    // Maßstab
    var mPerPx = 1 / k * 111320, bar = [50, 100, 200, 500, 1000, 2000, 5000].filter(function (m) { return m / mPerPx < 160; }).pop() || 50;
    h += '<line x1="' + P + '" y1="' + (H - 10) + '" x2="' + (P + bar / mPerPx).toFixed(1) + '" y2="' + (H - 10) + '" stroke="currentColor" stroke-width="2" opacity=".5"/><text x="' + P + '" y="' + (H - 16) + '">' + (bar >= 1000 ? bar / 1000 + " km" : bar + " m") + '</text>';
    return h + "</svg>";
  }
  function livePts() {
    var segs = [], seg = null, cur = null;
    S.pts.forEach(function (p) { if (p[4] !== seg) { seg = p[4]; cur = []; segs.push(cur); } cur.push([p[1], p[2]]); });
    return segs.map(function (s) { return s.length > 400 ? simplify(s, 3) : s; });
  }

  /* ---------- Ansichten ---------- */
  function gpsState(a, r) {
    if (a.pausiert) return '<i></i>Pausiert';
    if (a.fixAlter < 0 || a.fixAlter > 15000) return '<i class="bad"></i>GPS sucht …';
    if (a.acc > 35) return '<i class="mid"></i>GPS ungenau (±' + a.acc + ' m), warte auf besseren Empfang';
    if (!a.n) return '<i class="mid"></i>GPS gefunden, los geht’s';
    return '<i class="ok"></i>GPS gut (±' + a.acc + ' m)';
  }
  function drawLive() {
    var a = S.live; if (!a) return;
    var el = function (id) { return body.querySelector("#" + id); };
    if (!el("gp-time")) { draw(); return; }
    var rad = a.sport === "rad";
    el("gp-time").textContent = clock(a.sec);
    el("gp-dist").textContent = km(a.dist);
    el("gp-avg").textContent = rad ? speed(a.sec, a.dist) : pace(a.sec, a.dist);
    el("gp-cur").textContent = a.tempo > 0 ? (rad ? (3600 / a.tempo).toFixed(1).replace(".", ",") : clock(a.tempo)) : "–";
    el("gp-state").innerHTML = gpsState(a, S.status);
    el("gp-map").innerHTML = routeSvg(livePts(), { live: true, empty: "Warte auf GPS …" });
    var pb = el("gp-pause"); if (pb) pb.textContent = a.pausiert ? "Weiter" : "Pause";
    var msg = el("gp-err"); if (msg) msg.innerHTML = S.status && S.status.fehler ? '<div class="gp-msg">' + esc(S.status.fehler) + '</div>' : "";
  }
  function liveView() {
    var a = S.live, rad = a.sport === "rad";
    var h = '<div class="gp-st" id="gp-state"></div><div class="gp-time" id="gp-time">0:00</div>' +
      '<div class="gp-grid"><div><b id="gp-dist">0,00</b><span>km</span></div><div><b id="gp-avg">–</b><span>' + (rad ? "Ø km/h" : "Ø Tempo /km") + '</span></div><div><b id="gp-cur">–</b><span>' + (rad ? "km/h jetzt" : "Tempo jetzt") + '</span></div></div>' +
      '<div class="gp-map" id="gp-map"></div><div id="gp-err"></div>';
    if (S.confirm) {
      h += '<div class="gp-msg info"><b>Training beenden und speichern?</b></div><div class="gp-btns"><button type="button" class="startbtn gp-stop" data-g="stop2">Ja, beenden</button><button type="button" class="sbtn" data-g="nostop">Weiter trainieren</button></div>';
    } else {
      h += '<div class="gp-btns"><button type="button" class="sbtn" id="gp-pause" data-g="pause">' + (a.pausiert ? "Weiter" : "Pause") + '</button><button type="button" class="startbtn gp-stop" data-g="stop">Beenden</button></div>';
    }
    h += '<p class="sub">' + (NATIVE ? "Du kannst den Bildschirm sperren oder die App verlassen: Die Aufzeichnung läuft weiter, siehe Benachrichtigung „Training läuft“." + (S.ansage ? " Jeden Kilometer gibt es eine Ansage." : "")
      : "Lass die App offen und den Bildschirm an. Auf dem iPhone stoppt die Aufzeichnung, sobald der Bildschirm aus ist oder du die App wechselst.") + '</p>';
    if (NATIVE && S.status && !S.status.akkuFrei) h += '<div class="gp-msg info">Manche Handys beenden Apps im Hintergrund trotzdem. <button type="button" class="link" data-g="akku">Akku-Optimierung für Dojo ausschalten</button></div>';
    return h;
  }
  function listRows(limit) {
    var t = D.t.slice().reverse().slice(0, limit);
    if (!t.length) return '<div class="sub">Noch keine GPS-Trainings.</div>';
    return t.map(function (r) {
      return '<button type="button" class="gp-row" data-g="detail" data-id="' + esc(r.id) + '"><span><b>' + esc(SPORT[r.sp]) + ' · ' + km(r.m) + ' km</b><small>' + esc(dateTxt(r.s)) + ' · ' + clock(r.sec) + ' · ' + (r.sp === "rad" ? speed(r.sec, r.m) + ' km/h' : pace(r.sec, r.m) + ' /km') + '</small></span><span aria-hidden="true" style="flex:none">›</span></button>';
    }).join("");
  }
  function startView() {
    var st = S.status || {}, h = "";
    if (st.offen) {
      var o = st.offen;
      h += '<div class="gp-msg info"><b>Aufzeichnung unterbrochen</b><br>' + esc(SPORT[o.sport] || "Training") + ' vom ' + esc(dateTxt(o.start)) + ': ' + km(o.dist) + ' km' + (o.sec ? ', ' + clock(o.sec) : '') +
        '. Das passiert z. B. bei einem Update oder wenn das Handy die App beendet hat. Nichts ist verloren.' +
        '<div class="gp-btns" style="margin-top:10px"><button type="button" class="startbtn" data-g="resume">Weiter aufzeichnen</button><button type="button" class="sbtn" data-g="finish">Beenden und speichern</button></div></div>';
    }
    h += '<p class="sub">Zeichnet Strecke, Zeit und Tempo mit GPS auf und speichert das Training im Tagebuch.</p>' +
      '<div class="gp-sp" role="group" aria-label="Sportart">' + Object.keys(SPORT).map(function (k) { return '<button type="button" data-g="sp" data-sp="' + k + '" aria-pressed="' + (S.sp === k) + '">' + SPORT[k] + '</button>'; }).join("") + '</div>' +
      '<label class="gp-chk"><input type="checkbox" data-g="ansage"' + (S.ansage ? " checked" : "") + '> Jeden Kilometer ansagen (Zeit und Kilometerzeit)</label>' +
      (S.sp === "lauf" ? '<label class="gp-chk gp-ziel">Zieltempo pro km <input type="text" inputmode="numeric" autocomplete="off" data-g="ziel" value="' + (S.ziel ? clock(S.ziel) : "") + '" placeholder="z. B. 6:00" aria-label="Zieltempo pro Kilometer, Minuten und Sekunden"></label>' +
        '<p class="sub">Mit Zieltempo sagt die Ansage nach jedem Kilometer, ob du schneller oder langsamer bist, und nennt deinen Schnitt. Leer lassen für ohne.</p>' : '');
    if (S.err) h += '<div class="gp-msg">' + S.err + '</div>';
    h += '<button type="button" class="startbtn gp-big" data-g="start"' + (st.offen || S.busy ? " disabled" : "") + '>' + (S.busy ? "Startet …" : "Start") + '</button>';
    h += '<p class="sub">' + (NATIVE ? "Läuft auch bei gesperrtem Bildschirm weiter. Beim ersten Mal fragt Android nach dem Standort („Bei Nutzung der App“ reicht) und nach Benachrichtigungen."
      : "Auf dem iPhone zeichnet die Web-App nur auf, solange sie offen ist und der Bildschirm an bleibt (die App hält ihn an). Für Aufzeichnung bei gesperrtem Bildschirm braucht es die Android-App.") + '</p>';
    if (NATIVE && st.akkuFrei === false) h += '<div class="gp-msg info">Tipp: Damit Android lange Trainings nicht abbricht, <button type="button" class="link" data-g="akku">Akku-Optimierung für Dojo ausschalten</button></div>';
    h += '<h3 class="sec2">Letzte GPS-Trainings</h3>' + listRows(S.all ? 1500 : 8);
    if (D.t.length > 8) h += '<button type="button" class="link" data-g="all">' + (S.all ? "Weniger anzeigen" : "Alle " + D.t.length + " anzeigen") + '</button>';
    return h;
  }
  function splitsHtml(r) {
    if (!r.k.length) return "";
    var mn = Math.min.apply(null, r.k), rad = r.sp === "rad";
    var rest = r.m - r.k.length * 1000, restSec = r.sec - r.k.reduce(function (a, b) { return a + b; }, 0);
    var rows = r.k.map(function (s, i) {
      return '<tr><td>km ' + (i + 1) + '</td><td><i style="width:' + Math.round(100 * mn / s) + 'px"></i></td><td>' + (rad ? (3600 / s).toFixed(1).replace(".", ",") + ' km/h' : clock(s)) + (s === mn && r.k.length > 1 ? ' ★' : '') + '</td></tr>';
    }).join("");
    if (rest >= 50 && restSec > 0) rows += '<tr><td>+' + Math.round(rest) + ' m</td><td></td><td>' + (rad ? speed(restSec, rest) + ' km/h' : pace(restSec, rest) + ' /km') + '</td></tr>';
    return '<h3 class="sec2">Kilometer</h3><table class="gp-k">' + rows + '</table>';
  }
  function detailView() {
    var r = rec(S.detail); if (!r) return '<div class="sub">Nicht gefunden.</div>';
    var rad = r.sp === "rad", segs = r.r.map(decode);
    var h = '<p class="sub">' + esc(SPORT[r.sp]) + ' · ' + esc(dateTxt(r.s)) + '</p>' +
      '<div class="gp-grid"><div><b>' + km(r.m) + '</b><span>km</span></div><div><b>' + clock(r.sec) + '</b><span>Zeit</span></div><div><b>' + (rad ? speed(r.sec, r.m) : pace(r.sec, r.m)) + '</b><span>' + (rad ? "Ø km/h" : "Ø Tempo /km") + '</span></div></div>' +
      '<div class="gp-map">' + routeSvg(segs, { h: 340 }) + '</div>';
    if (S.view === "done") h = '<div class="gp-msg info"><b>Gespeichert.</b> ' + (r.plan ? "Als Lauf im Plan eingetragen." : r.log ? "Im Tagebuch eingetragen." : "") + '</div>' + h;
    var linked = window.TP && window.TP.gpsHas ? window.TP.gpsHas(r) : !!(r.log || r.plan);
    h += '<div class="gp-btns">' + (linked ? '<button type="button" class="startbtn" data-g="edit">' + (S.view === "done" ? "Notiz ergänzen" : "Bearbeiten") + '</button>' : '<button type="button" class="startbtn" data-g="relink">Ins Tagebuch eintragen</button>') +
      '<button type="button" class="sbtn" data-g="' + (S.view === "done" ? "close" : "back") + '">' + (S.view === "done" ? "Fertig" : "Zurück") + '</button></div>';
    h += splitsHtml(r);
    if (r.e && r.s) h += '<p class="sub">Gestartet ' + esc(dateTxt(r.s)) + ', beendet ' + esc(dateTxt(r.e)) + (r.e - r.s > r.sec * 1000 + 60000 ? ' (mit ' + clock((r.e - r.s) / 1000 - r.sec) + ' Pause)' : '') + '.</p>';
    h += '<button type="button" class="link danger" data-g="del">GPS-Training löschen</button>';
    if (S.delAsk) h += '<div class="gp-msg"><b>Wirklich löschen?</b> Route und Tagebuch-Eintrag werden entfernt.<div class="gp-btns" style="margin-top:8px"><button type="button" class="startbtn gp-stop" data-g="del2">Löschen</button><button type="button" class="sbtn" data-g="nodel">Behalten</button></div></div>';
    return h;
  }
  function draw() {
    var title = panel.querySelector("#gp-title");
    if (S.view === "live" && S.live) { title.textContent = (SPORT[S.live.sport] || "GPS") + " · läuft"; body.innerHTML = liveView(); drawLive(); }
    else if (S.view === "detail" || S.view === "done") { title.textContent = S.view === "done" ? "Training gespeichert" : "GPS-Training"; body.innerHTML = detailView(); }
    else { title.textContent = "GPS-Training"; body.innerHTML = startView(); }
    drawFab();
  }

  /* ---------- Aktionen ---------- */
  function errText(e) {
    var c = e && e.code, m = (e && e.message) || "";
    if (c === "GPS_AUS") return 'Der Standort ist ausgeschaltet. <button type="button" class="link" data-g="gpsset">Standort einschalten</button>';
    if (c === "KEINE_ERLAUBNIS") return 'Ohne Standort-Erlaubnis geht es nicht. Erlaube „Genauer Standort“ bei Nutzung der App. <button type="button" class="link" data-g="appset">App-Einstellungen öffnen</button>';
    return esc(m || "Start fehlgeschlagen.");
  }
  function start() {
    if (S.busy) return;
    S.busy = true; S.err = null; draw();
    var zf = document.querySelector('[data-g="ziel"]'); if (zf) S.ziel = parsePace(zf.value);
    var ziel = S.sp === "lauf" && S.ansage ? S.ziel : 0;
    try { localStorage.setItem("tp-gps-wahl", JSON.stringify({ sp: S.sp, an: S.ansage, z: S.ziel })); } catch (e) {}
    try { if (window.speechSynthesis && !NATIVE && S.ansage) speak("GPS-Training gestartet."); } catch (e) {}
    E.start(S.sp, S.ansage, ziel).then(function () {
      S.busy = false; S.pts = []; S.id = null; S.view = "live";
      S.live = { id: "", sport: S.sp, sec: 0, dist: 0, n: 0, pausiert: false, tempo: 0, acc: -1, fixAlter: -1 };
      draw(); startPoll(); setTimeout(function () { refresh(true); }, 400);
    }, function (e) { S.busy = false; S.err = errText(e); draw(); });
  }
  function finish(fromOffen) {
    if (S.busy) return;
    S.busy = true; S.confirm = false;
    body.innerHTML = '<p class="sub">Speichere …</p>';
    E.stopp().then(function (tr) {
      S.busy = false; S.live = null; S.pts = []; S.id = null; stopPoll();
      var r = store(tr);
      if (!NATIVE) webDone(tr.id);
      if (window.TP && window.TP.refresh) window.TP.refresh();
      if (!r) { S.view = "start"; draw(); return; }
      if (r.m < 10 && r.sec < 60) { toast("Sehr kurze Aufzeichnung: nicht ins Tagebuch übernommen."); }
      S.detail = r.id; S.view = "done"; S.detailFrom = "start"; draw();
      if (!NATIVE && S.ansage) speak("Training beendet. " + km(r.m) + " Kilometer in " + spoken(r.sec) + ".");
    }, function (e) {
      S.busy = false; S.err = esc((e && e.message) || "Beenden fehlgeschlagen.");
      S.view = fromOffen ? "start" : S.view; draw(); toast((e && e.message) || "Beenden fehlgeschlagen.");
      refresh(true);
    });
  }
  function onClick(e) {
    var t = e.target.closest("[data-g]"); if (!t) return;
    var g = t.getAttribute("data-g");
    if (g === "sp") { var zf = document.querySelector('[data-g="ziel"]'); if (zf) S.ziel = parsePace(zf.value); S.sp = t.getAttribute("data-sp"); draw(); return; }
    if (g === "ziel") return;
    if (g === "ansage") { S.ansage = !!t.checked; return; }
    if (g === "start") { start(); return; }
    if (g === "pause") {
      var p = S.live && S.live.pausiert; if (S.live) S.live.pausiert = !p; drawLive();
      (p ? E.weiter() : E.pause()).then(function () { refresh(false); }, function (er) { toast((er && er.message) || "Ging nicht."); refresh(true); });
      return;
    }
    if (g === "stop") { S.confirm = true; draw(); return; }
    if (g === "nostop") { S.confirm = false; draw(); return; }
    if (g === "stop2") { finish(false); return; }
    if (g === "finish") { finish(true); return; }
    if (g === "resume") {
      S.busy = true; draw();
      E.fortsetzen().then(function () { S.busy = false; S.view = "live"; S.pts = []; S.id = null; refresh(true); startPoll(); }, function (er) { S.busy = false; S.err = errText(er); draw(); });
      return;
    }
    if (g === "akku") { call("akku").catch(function () {}); return; }
    if (g === "gpsset") { call("einstellungen").catch(function () {}); return; }
    if (g === "appset") { call("appEinstellungen").catch(function () {}); return; }
    if (g === "all") { S.all = !S.all; draw(); return; }
    if (g === "detail") { S.detail = t.getAttribute("data-id"); S.view = "detail"; S.detailFrom = "start"; S.delAsk = false; draw(); panel.querySelector("#gp-body").scrollTop = 0; return; }
    if (g === "back") { back(); return; }
    if (g === "close") { S.view = "start"; close(); return; }
    if (g === "edit") { var r = rec(S.detail); S.view = "start"; close(); if (r && window.TP && window.TP.gpsEdit) window.TP.gpsEdit(r); return; }
    if (g === "relink") {
      var r2 = rec(S.detail); if (!r2 || !window.TP || !window.TP.gpsSave) return;
      var ref = window.TP.gpsSave({ id: r2.id, sp: r2.sp, d: ymd(new Date(r2.s)), sec: r2.sec, km: Math.round(r2.m / 10) / 100, nurTagebuch: true });
      delete r2.plan; delete r2.log; if (ref && ref.log) r2.log = ref.log; persist(); draw(); toast("Im Tagebuch eingetragen."); return;
    }
    if (g === "del") { S.delAsk = true; draw(); return; }
    if (g === "nodel") { S.delAsk = false; draw(); return; }
    if (g === "del2") {
      var r3 = rec(S.detail); S.delAsk = false;
      if (r3) { if (window.TP && window.TP.gpsRemove) window.TP.gpsRemove(r3); forget(r3.id); }
      S.view = "start"; draw(); toast("GPS-Training gelöscht."); if (window.TP && window.TP.refresh) window.TP.refresh();
      return;
    }
  }

  /** Entfernt ein GPS-Training aus tp-gps (z. B. wenn sein Tagebuch-Eintrag gelöscht wurde). */
  function forget(id) {
    var i = -1; D.t.forEach(function (r, k) { if (r.id === id) i = k; });
    if (i >= 0) D.t.splice(i, 1);
    if (D.weg.indexOf(id) < 0) D.weg.push(id);
    persist();
  }

  /* Aufzeichnungen aus files/gps übernehmen, die die Seite noch nicht kennt */
  var syncing = false;
  function syncNative() {
    if (syncing || !NATIVE) return;
    syncing = true;
    call("liste").then(function (r) {
      var todo = ((r && r.items) || []).filter(function (x) { return x && x.id && !rec(x.id) && D.weg.indexOf(x.id) < 0 && (!S.live || S.live.id !== x.id); });
      var n = 0;
      return todo.reduce(function (p, x) {
        return p.then(function () { return call("route", { id: x.id }); }).then(function (rr) { if (store(JSON.parse(rr.text))) n++; }, function () {});
      }, Promise.resolve()).then(function () { if (n) { toast(n === 1 ? "1 GPS-Training übernommen." : n + " GPS-Trainings übernommen."); if (window.TP && window.TP.refresh) window.TP.refresh(); } });
    }).catch(function () {}).then(function () { syncing = false; });
  }

  API.open = function () { if (panel) open(); };
  API.detail = function (id) { if (panel) detail(id); };
  API.laeuft = function () { return !!S.live; };
  API.forget = forget;
  API.get = function (id) { var r = rec(id); return r ? JSON.parse(JSON.stringify(r)) : null; };
  API.list = function () { return JSON.parse(JSON.stringify(D.t)); };
  /** Vollständige Route (Android: aus files/gps; sonst die vereinfachte) für spätere Exporte, z. B. Health Connect. */
  API.route = function (id) {
    if (NATIVE) return call("route", { id: id }).then(function (r) { return JSON.parse(r.text); });
    var r = rec(id); return r ? Promise.resolve({ id: r.id, sport: r.sp, start: r.s, end: r.e, zone: r.z, sec: r.sec, dist: r.m, pts: [], route: r.r.map(decode) }) : Promise.reject(new Error("Nicht gefunden"));
  };
  API._test = { encode: encode, decode: decode, simplify: simplify, summarize: summarize, store: store };

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", build); else build();
})();
