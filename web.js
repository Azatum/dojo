/*
 * Web-App fürs iPhone (und jeden anderen Browser).
 *
 * Auf dem iPhone wird die App in Safari geöffnet und über „Teilen → Zum Home-Bildschirm“
 * installiert. Diese Datei
 *   - meldet den Service Worker an (sw.js): App startet offline und aktualisiert sich selbst,
 *   - stellt window.TPUpdate für Einstellungen → App bereit (Version, „Nach Updates suchen“),
 *   - bittet den Browser, die Daten dauerhaft zu behalten,
 *   - schaltet die Sprachansage auf dem iPhone mit dem ersten Tippen frei,
 *   - zeigt in Safari einmal den Hinweis „Zum Home-Bildschirm“.
 * In der Android-App (Capacitor) tut sie nichts; dort übernehmen native.js und update.js.
 */
(function () {
  var cap = window.Capacitor;
  if (cap && cap.isNativePlatform && cap.isNativePlatform()) return;

  var ua = navigator.userAgent || "";
  var ios = /iPhone|iPad|iPod/.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  var standalone = (window.matchMedia && window.matchMedia("(display-mode: standalone)").matches) || navigator.standalone === true;
  var loadedAt = Date.now();
  window.TPWeb = { ios: ios, standalone: standalone };

  function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function lsSet(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }

  /* ---------- Kleine Leiste unten (Update, Installationshinweis) ---------- */
  var css = document.createElement("style");
  css.textContent =
    ".webbar{position:fixed;left:12px;right:12px;bottom:calc(12px + env(safe-area-inset-bottom,0px));z-index:9999;display:flex;gap:10px;align-items:center;" +
    "padding:12px 14px;border:2px solid var(--ink,#19201c);border-radius:14px;background:var(--surface,#fff);color:var(--fg,#19201c);box-shadow:0 6px 18px rgba(0,0,0,.18);font-size:14px}" +
    ".webbar div{flex:1;line-height:1.35}.webbar button{font:inherit;font-weight:700;border:2px solid var(--ink,#19201c);border-radius:10px;padding:6px 12px;background:var(--brand,#13386a);color:var(--brand-ink,#fff)}" +
    ".webbar button.x{background:transparent;color:inherit;border-color:transparent;padding:6px 8px;font-size:18px;line-height:1}";
  document.head.appendChild(css);
  var bar = null;
  function showBar(html, action, onAction, onClose) {
    if (bar) bar.remove();
    bar = document.createElement("div");
    bar.className = "webbar";
    bar.setAttribute("role", "status");
    bar.innerHTML = "<div>" + html + "</div>" + (action ? '<button type="button" data-w="go">' + action + "</button>" : "") +
      '<button type="button" class="x" data-w="x" aria-label="Schließen">×</button>';
    bar.addEventListener("click", function (e) {
      var b = e.target.closest("[data-w]"); if (!b) return;
      var go = b.getAttribute("data-w") === "go";
      bar.remove(); bar = null;
      if (go && onAction) onAction(); else if (!go && onClose) onClose();
    });
    document.body.appendChild(bar);
  }

  /* ---------- Daten dauerhaft behalten ---------- */
  try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(function () {}); } catch (e) {}

  /* ---------- Sprachansage auf dem iPhone freischalten ----------
   * Safari spricht erst, wenn das erste Sprechen von einem Tippen ausgelöst wurde. Ansagen im
   * Timer kommen aber später von selbst. Darum beim ersten Tippen einmal stumm „sprechen“. */
  if (ios && window.speechSynthesis && window.SpeechSynthesisUtterance) {
    var unlock = function () {
      document.removeEventListener("touchend", unlock, true);
      document.removeEventListener("click", unlock, true);
      try {
        if (window.speechSynthesis.speaking) return;
        var u = new SpeechSynthesisUtterance(" ");
        u.volume = 0;
        window.speechSynthesis.speak(u);
      } catch (e) {}
    };
    document.addEventListener("touchend", unlock, true);
    document.addEventListener("click", unlock, true);
  }

  /* ---------- Hinweis „Zum Home-Bildschirm“ (nur Safari auf dem iPhone, einmal) ---------- */
  if (ios && !standalone && !lsGet("dojo-web-hint")) {
    setTimeout(function () {
      showBar("<b>Als App installieren:</b> unten auf <b>Teilen</b> tippen, dann <b>„Zum Home-Bildschirm“</b>. Danach startet Dojo wie eine App, auch offline.",
        "", null, function () { lsSet("dojo-web-hint", "1"); });
    }, 2500);
  }

  /* ---------- Service Worker: offline und automatische Updates ---------- */
  var swOk = "serviceWorker" in navigator && (location.protocol === "https:" || location.hostname === "localhost" || location.hostname === "127.0.0.1");
  var reg = null, version = null, lastCheck = 0, newWaiting = false;

  function askVersion() {
    return new Promise(function (res) {
      var c = navigator.serviceWorker && navigator.serviceWorker.controller;
      if (!c) { res(null); return; }
      var done = false;
      function on(e) { if (e.data && e.data.type === "dojo-version") { done = true; navigator.serviceWorker.removeEventListener("message", on); version = e.data.version; res(version); } }
      navigator.serviceWorker.addEventListener("message", on);
      c.postMessage("version");
      setTimeout(function () { if (!done) { navigator.serviceWorker.removeEventListener("message", on); res(version); } }, 1500);
    });
  }

  function offerReload() {
    newWaiting = true;
    // Direkt nach dem Start ist noch nichts angefangen: gleich neu laden.
    if (Date.now() - loadedAt < 6000) { location.reload(); return; }
    showBar("<b>Neue Version geladen.</b> Neu laden, um sie zu nutzen (sonst beim nächsten Start).", "Neu laden", function () { location.reload(); });
  }

  function update() {
    lastCheck = Date.now();
    if (!reg) return Promise.resolve(null);
    return reg.update().then(function () { return reg; }, function () { return null; });
  }

  if (swOk) {
    var hadController = !!navigator.serviceWorker.controller;
    navigator.serviceWorker.addEventListener("controllerchange", function () {
      version = null;
      // Beim allerersten Start übernimmt der Service Worker nur die Seite: kein Neuladen nötig.
      if (hadController) offerReload();
      hadController = true;
    });
    window.addEventListener("load", function () {
      navigator.serviceWorker.register("sw.js").then(function (r) { reg = r; askVersion(); }).catch(function () {});
    });
    document.addEventListener("visibilitychange", function () {
      if (!document.hidden && Date.now() - lastCheck > 30 * 6e4) update();
    });
  }

  /* Für Einstellungen → App (gleiche Form wie update.js in der Android-App). */
  window.TPUpdate = {
    web: true,
    version: function () {
      return askVersion().then(function (v) {
        return { version: standalone ? "Web-App" : "Web-Version", build: v && v !== "dev" ? v : "" };
      });
    },
    check: function () {
      if (!swOk) return Promise.resolve({ enabled: false });
      if (newWaiting) return Promise.resolve({ enabled: true, available: true, latest: "" });
      return update().then(function (r) {
        if (!r) return null;
        var w = r.installing || r.waiting;
        if (!w) return { enabled: true, available: false };
        // Neue Version wird geladen; controllerchange zeigt danach „Neu laden“.
        return { enabled: true, available: true, latest: "" };
      });
    }
  };
})();
