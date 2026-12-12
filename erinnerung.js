/*
 * Tägliche Erinnerung an die Morgen-Routine (nur Android-App).
 *
 * Brücke zum nativen Plugin „Erinnerung“ (ErinnerungPlugin.java / ErinnerungReceiver.java).
 * Die Uhrzeit und ob sie an ist, speichert Android selbst; die Web-Seite meldet nur, wenn die
 * Routine heute erledigt ist, damit die Erinnerung an dem Tag ausbleibt.
 *
 * window.TPERINNERUNG:
 *   available          true in der Android-App
 *   lesen()            Promise {an, h, m, erlaubt}
 *   setzen(o)          Promise, o = {an, h, m}; fragt beim Einschalten nach der Erlaubnis
 *   erledigt(text)     Routine heute erledigt; text = Hinweis für die nächste Erinnerung
 */
(function () {
  var cap = window.Capacitor;
  var ok = !!(cap && cap.isNativePlatform && cap.isNativePlatform() && cap.nativePromise && (!cap.isPluginAvailable || cap.isPluginAvailable("Erinnerung")));
  function call(m, o) {
    if (!ok) return Promise.reject(new Error("Nur in der Android-App"));
    try { return cap.nativePromise("Erinnerung", m, o || {}); } catch (e) { return Promise.reject(e); }
  }
  var heute = "";
  window.TPERINNERUNG = {
    available: ok,
    lesen: function () { return call("lesen"); },
    setzen: function (o) { return call("setzen", { an: !!o.an, h: o.h | 0, m: o.m | 0 }); },
    erledigt: function (text) {
      if (!ok) return;
      var d = new Date(), k = d.getFullYear() + "-" + d.getMonth() + "-" + d.getDate();
      if (k === heute) return;
      heute = k;
      call("erledigt", text ? { text: String(text).slice(0, 200) } : {}).catch(function () {});
    }
  };
})();
