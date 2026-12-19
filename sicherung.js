/*
 * Automatische Datensicherung.
 *
 * Läuft als erstes Skript, noch bevor die App ihre Daten liest. Es merkt sich sofort den
 * unveränderten Stand aller Einträge (alle localStorage-Schlüssel mit „tp-“, genau wie
 * „Sicherung kopieren“). In der Android-App geht dieser Stand an das native Plugin
 * „Sicherung“, das ihn im App-Speicher (letzte 10) und als Datei Download/Dojo/dojo-sicherung.json
 * ablegt. So bleibt der Stand vor jedem neuen Build erhalten, selbst wenn eine neue Version
 * Daten falsch lesen sollte oder die App deinstalliert werden müsste.
 *
 * window.TPBackup:
 *   text()           aktuelle Sicherung als Text
 *   native           true in der Android-App
 *   now(reason)      sofort sichern (z. B. "update"), Promise
 *   list(), read(n), pick()   automatische Sicherungen ansehen und einlesen (nur Android)
 *   last             Ergebnis der Start-Sicherung (oder null)
 *   fileSave()       Sicherung als Datei teilen/speichern (iPhone: „In Dateien sichern“), Promise
 *   fileOpen()       Sicherungsdatei auswählen und ihren Text liefern, Promise
 *   fileLast()       Zeitpunkt der letzten Datei-Sicherung (ISO-Text) oder ""
 *   csvSave(csv, n)  CSV-Export speichern (Android: Download/Dojo, sonst Teilen/Download), Promise
 */
(function () {
  function keys() {
    var a = [];
    try { for (var i = 0; i < localStorage.length; i++) { var k = localStorage.key(i); if (k && k.indexOf("tp-") === 0) a.push(k); } } catch (e) {}
    return a.sort();
  }
  function text() {
    var o = { app: "trainingsapp", v: 1, at: new Date().toISOString(), ls: {} };
    keys().forEach(function (k) { try { o.ls[k] = localStorage.getItem(k); } catch (e) {} });
    return JSON.stringify(o);
  }
  // Nur sichern, wenn es echte Einträge gibt. Eine frisch installierte, leere App soll keine
  // gute Sicherung überschreiben.
  var DATA = ["tp-kraft-v1", "tp-lib", "tp-lang", "tp-judo", "tp-ern"];
  function hasData(t) {
    try { var o = JSON.parse(t); return DATA.some(function (k) { return o.ls[k] && o.ls[k].length > 20; }); } catch (e) { return false; }
  }

  /* ---------- Sicherung als Datei (vor allem für die Web-App auf dem iPhone) ----------
   * Muss direkt aus einem Tippen heraus aufgerufen werden, sonst lässt Safari das Teilen nicht zu. */
  var LAST_FILE = "dojo-web-file";   // bewusst ohne „tp-“: gehört nicht in die Sicherung selbst
  /* Text als Datei weitergeben: zuerst über „Teilen“ (iPhone: „In Dateien sichern“), sonst als Download. */
  function shareFile(t, name, type, title) {
    var file = null;
    try { file = new File([t], name, { type: type }); } catch (e) {}
    if (file && navigator.canShare && navigator.share) {
      var ok = false;
      try { ok = navigator.canShare({ files: [file] }); } catch (e) {}
      if (ok) {
        return navigator.share({ files: [file], title: title }).then(function () { return "share"; }, function (e) {
          if (e && e.name === "AbortError") { var x = new Error("Abgebrochen"); x.code = "CANCELLED"; throw x; }
          throw e;
        });
      }
    }
    try {
      var url = URL.createObjectURL(new Blob([t], { type: type }));
      var a = document.createElement("a");
      a.href = url; a.download = name; a.style.display = "none";
      document.body.appendChild(a); a.click();
      setTimeout(function () { URL.revokeObjectURL(url); a.remove(); }, 4000);
      return Promise.resolve("download");
    } catch (e) { return Promise.reject(e); }
  }
  function stamp() {
    var d = new Date();
    return d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2);
  }
  function fileSave() {
    var name = "dojo-sicherung-" + stamp() + ".json";
    return shareFile(text(), name, "application/json", "Dojo-Sicherung").then(function (how) {
      try { localStorage.setItem(LAST_FILE, new Date().toISOString()); } catch (e) {}
      return { saved: true, how: how, name: name };
    });
  }
  /* CSV-Export: Android legt die Datei unter Download/Dojo ab, sonst Teilen bzw. Download. */
  function csvSave(csv, base) {
    var name = (base || "dojo") + "-" + stamp() + ".csv";
    if (isNative) return call("export", { name: name, text: csv }).then(function (r) { return { how: "native", name: (r && r.path) || name }; });
    return shareFile(csv, name, "text/csv", "Dojo-Export").then(function (how) { return { how: how, name: name }; });
  }
  function fileOpen() {
    return new Promise(function (res, rej) {
      var inp = document.createElement("input");
      inp.type = "file";
      inp.accept = ".json,application/json,text/plain";
      inp.style.display = "none";
      inp.addEventListener("change", function () {
        var f = inp.files && inp.files[0];
        inp.remove();
        if (!f) { var x = new Error("Abgebrochen"); x.code = "CANCELLED"; rej(x); return; }
        var r = new FileReader();
        r.onload = function () { res(String(r.result || "")); };
        r.onerror = function () { rej(r.error || new Error("Datei nicht lesbar")); };
        r.readAsText(f);
      });
      document.body.appendChild(inp);
      inp.click();
    });
  }

  var startText = text();
  var cap = window.Capacitor;
  var isNative = !!(cap && cap.isNativePlatform && cap.isNativePlatform() && (!cap.isPluginAvailable || cap.isPluginAvailable("Sicherung")));
  function call(m, o) {
    if (!isNative) return Promise.reject(new Error("Nur in der Android-App"));
    try { return cap.nativePromise("Sicherung", m, o || {}); } catch (e) { return Promise.reject(e); }
  }

  var api = {
    native: isNative,
    last: null,
    text: text,
    hasData: hasData,
    now: function (reason) {
      var t = text();
      if (!hasData(t)) return Promise.resolve({ saved: false, empty: true });
      return call("save", { text: t, force: true, reason: reason || "hand" });
    },
    list: function () { return call("list"); },
    read: function (name) { return call("read", { name: name }).then(function (r) { return r.text; }); },
    pick: function () { return call("pick").then(function (r) { return r.text; }); },
    fileSave: fileSave,
    csvSave: csvSave,
    fileOpen: fileOpen,
    fileLast: function () { try { return localStorage.getItem(LAST_FILE) || ""; } catch (e) { return ""; } }
  };
  window.TPBackup = api;

  if (isNative && hasData(startText)) {
    // Start-Sicherung mit dem Stand von vor dem Laden der App. Das Plugin entscheidet, ob sie
    // fällig ist (älter als 20 Stunden oder neue Version installiert).
    setTimeout(function () {
      call("save", { text: startText, reason: "start" }).then(function (r) { api.last = r; startText = null; }, function () { startText = null; });
    }, 2500);
  } else {
    startText = null;
  }
})();
