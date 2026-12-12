/*
 * Update-Hinweis für die Android-App.
 *
 * Beim Start (und wenn die App nach ein paar Stunden wieder nach vorn kommt) fragt das
 * native Plugin "AppUpdate" das neueste GitHub-Release ab. Ist es neuer als die
 * installierte Build-Nummer, erscheint unten ein Fenster: ein Tipp lädt die APK und
 * öffnet die Android-Installation. Im Browser tut diese Datei nichts.
 */
(function () {
  var cap = window.Capacitor;
  if (!cap || !cap.isNativePlatform || !cap.isNativePlatform()) return;
  if (cap.isPluginAvailable && !cap.isPluginAvailable("AppUpdate")) return;

  function call(method, opts) { return cap.nativePromise("AppUpdate", method, opts || {}); }

  var CHECK_EVERY = 6 * 36e5;   // höchstens alle 6 Stunden nachsehen
  var lastCheck = 0, info = null, busy = false, later = 0;

  var css = document.createElement("style");
  css.textContent =
    ".upbar{height:16px;border:2px solid var(--ink);border-radius:8px;background:var(--bg);overflow:hidden;margin:14px 0 6px}" +
    ".upbar i{display:block;height:100%;width:0;background:var(--brand);transition:width .2s}" +
    ".upmeta{font-size:13px;color:var(--muted);font-variant-numeric:tabular-nums}" +
    ".upnotes{white-space:pre-line;font-size:14px;margin:10px 0 0;padding:10px 12px;border:1.5px solid var(--line);border-radius:12px;background:var(--bg);max-height:30vh;overflow:auto}" +
    ".upmsg{font-size:14px;margin-top:10px}.upmsg.err{color:var(--race)}" +
    ".upbadge{display:inline-block;font-weight:700;font-size:13px;padding:2px 10px;border:2px solid var(--ink);border-radius:999px;background:var(--brand-soft);color:var(--soft-ink);margin-bottom:6px}";
  document.head.appendChild(css);

  var panel = document.createElement("div");
  panel.className = "cpanel";
  panel.hidden = true;
  panel.innerHTML = '<div class="cbox" role="dialog" aria-modal="true" aria-labelledby="uptitle"><div id="upbody"></div></div>';
  document.body.appendChild(panel);
  var body = panel.querySelector("#upbody");

  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function mb(n) { return n ? (n / 1048576).toFixed(1).replace(".", ",") + " MB" : ""; }
  function notes(t) {
    t = String(t || "").replace(/APK auf dem Handy herunterladen und installieren\.?/g, "").replace(/Automatisch gebaut aus [0-9a-f]{7,40}\.?/g, "").trim();
    return t ? '<div class="upnotes">' + esc(t) + "</div>" : "";
  }

  function show(state, msg) {
    var head = '<div class="chead"><div><span class="upbadge">Update</span><h2 id="uptitle">Neue Version da</h2></div>' +
      (busy ? "" : '<button class="cclose" type="button" data-up="later" aria-label="Später">×</button>') + "</div>";
    var sub = '<div class="csub">Build ' + esc(info.latest) + " ist fertig. Installiert ist Build " + esc(info.build) + "." +
      (info.size ? " Download " + mb(info.size) + "." : "") + " Deine Einträge bleiben erhalten und werden vorher automatisch gesichert.</div>";
    var html = head + sub;
    if (state === "offer") {
      html += notes(info.notes) +
        '<div class="cbtns"><button class="startbtn" type="button" data-up="go">Jetzt aktualisieren</button><button class="link" type="button" data-up="later">Später</button></div>';
    } else if (state === "load") {
      html += '<div class="upbar" role="progressbar" aria-label="Download" aria-valuemin="0" aria-valuemax="100"><i id="upfill"></i></div><div class="upmeta" id="upmeta">Lade herunter …</div>';
    } else if (state === "perm") {
      html += '<div class="upmsg">Android fragt einmalig, ob die Trainingsapp Updates installieren darf. Schalte dort <b>„Aus dieser Quelle zulassen“</b> ein, komm zurück und tipp nochmal.</div>' +
        '<div class="cbtns"><button class="startbtn" type="button" data-up="install">Installieren</button><button class="link" type="button" data-up="later">Später</button></div>';
    } else if (state === "ready") {
      html += '<div class="upmsg">Download fertig. Bestätige jetzt die Installation von Android. Falls nichts erscheint, tipp nochmal.</div>' +
        '<div class="cbtns"><button class="startbtn" type="button" data-up="install">Installieren</button><button class="link" type="button" data-up="later">Später</button></div>';
    } else if (state === "error") {
      html += '<div class="upmsg err">' + esc(msg || "Das hat nicht geklappt.") + '</div>' +
        '<div class="cbtns"><button class="startbtn" type="button" data-up="go">Nochmal versuchen</button><button class="link" type="button" data-up="later">Später</button></div>';
    }
    body.innerHTML = html;
    panel.hidden = false;
    var f = body.querySelector(".startbtn"); if (f) f.focus();
  }

  function close() { panel.hidden = true; body.innerHTML = ""; }

  function progress(ev) {
    var fill = document.getElementById("upfill"), meta = document.getElementById("upmeta");
    if (!fill || !ev) return;
    var p = ev.total > 0 ? Math.min(100, Math.round(ev.done * 100 / ev.total)) : 0;
    fill.style.width = p + "%";
    fill.parentNode.setAttribute("aria-valuenow", p);
    meta.textContent = mb(ev.done) + (ev.total > 0 ? " von " + mb(ev.total) + " · " + p + " %" : "");
  }

  function install() {
    return call("install").then(function () { show("ready"); }, function (e) {
      if (e && (e.code === "NO_PERMISSION" || /nicht erlaubt/.test(e.message || ""))) show("perm");
      else show("error", (e && e.message) || "Installation ließ sich nicht starten.");
    });
  }

  function go() {
    if (busy) return;
    // Ein Update beendet die App. Die GPS-Aufzeichnung ginge nicht verloren, wäre aber unterbrochen.
    if (window.TPGPS && window.TPGPS.laeuft()) { show("error", "Gerade läuft ein GPS-Training. Beende es zuerst, dann klappt das Update."); return; }
    busy = true;
    show("load");
    // Vor jedem Update alles sichern (siehe sicherung.js). Klappt das nicht, geht es trotzdem weiter:
    // die Daten bleiben bei einem normalen Update ohnehin erhalten.
    var B = window.TPBackup;
    (B && B.native ? B.now("update").catch(function () {}) : Promise.resolve()).then(function () {
      return call("download");
    }).then(function () {
      busy = false;
      return install();
    }, function (e) {
      busy = false;
      if (e && e.code === "SIGNATURE") show("error", e.message);
      else show("error", "Download fehlgeschlagen: " + ((e && e.message) || "unbekannter Fehler") + ".");
    });
  }

  function check(force) {
    var now = Date.now();
    if (busy || !panel.hidden) return Promise.resolve(null);
    if (!force && now - lastCheck < CHECK_EVERY) return Promise.resolve(null);
    lastCheck = now;
    return call("check").then(function (r) {
      if (!r || !r.available) return r || null;
      if (!force && later && now - later < 24 * 36e5 && info && info.latest === r.latest) return r;
      info = r;
      show("offer");
      return r;
    }).catch(function () { return null; /* offline oder Token abgelaufen: still bleiben */ });
  }

  try { cap.addListener("AppUpdate", "progress", progress); } catch (e) {}

  panel.addEventListener("click", function (e) {
    if (e.target === panel && !busy) { later = Date.now(); close(); return; }
    var b = e.target.closest("[data-up]"); if (!b) return;
    var a = b.getAttribute("data-up");
    if (a === "go") go();
    else if (a === "install") install();
    else if (a === "later" && !busy) { later = Date.now(); close(); }
  });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape" && !panel.hidden && !busy) { later = Date.now(); close(); } });
  document.addEventListener("visibilitychange", function () { if (!document.hidden) check(false); });

  /* Für den Bereich „Einstellungen“: Version anzeigen und von Hand nach Updates suchen.
     check() liefert das Ergebnis des Plugins (available, enabled, latest) oder null bei Fehler. */
  window.TPUpdate = {
    check: function () { return check(true); },
    version: function () { return call("info").catch(function () { return null; }); }
  };
  setTimeout(function () { check(true); }, 1500);
})();
