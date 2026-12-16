/*
 * Tägliche Erinnerungen (nur Android-App): Morgen-Routine (dehnen), Training des Tages
 * (training) und Vokabeln (sprache).
 *
 * Brücke zum nativen Plugin „Erinnerung“ (ErinnerungPlugin.java / ErinnerungReceiver.java).
 * Die Uhrzeit und ob eine Erinnerung an ist, speichert Android selbst; die Web-Seite meldet nur,
 * wenn etwas heute erledigt ist, und schickt fürs Training die Texte der nächsten Tage.
 *
 * window.TPERINNERUNG:
 *   available          true in der Android-App
 *   lesen(art)         Promise {an, h, m, erlaubt}; art fehlt = dehnen
 *   setzen(o, art)     Promise, o = {an, h, m}; fragt beim Einschalten nach der Erlaubnis
 *   erledigt(text, art) heute erledigt; text = Hinweis für die nächste Erinnerung
 *   tage(map)          Training: {"JJJJ-MM-TT": "Text"}, leerer Text = an dem Tag keine Erinnerung
 */
(function () {
  var cap = window.Capacitor;
  var ok = !!(cap && cap.isNativePlatform && cap.isNativePlatform() && cap.nativePromise && (!cap.isPluginAvailable || cap.isPluginAvailable("Erinnerung")));
  function call(m, o) {
    if (!ok) return Promise.reject(new Error("Nur in der Android-App"));
    try { return cap.nativePromise("Erinnerung", m, o || {}); } catch (e) { return Promise.reject(e); }
  }
  var heute = {}, tageJson = "";
  function art(a) { return a === "training" || a === "sprache" ? a : "dehnen"; }
  window.TPERINNERUNG = {
    available: ok,
    lesen: function (a) { return call("lesen", { art: art(a) }); },
    setzen: function (o, a) { return call("setzen", { art: art(a), an: !!o.an, h: o.h | 0, m: o.m | 0 }); },
    erledigt: function (text, a) {
      if (!ok) return;
      a = art(a);
      var d = new Date(), k = d.getFullYear() + "-" + d.getMonth() + "-" + d.getDate();
      if (heute[a] === k) return;
      heute[a] = k;
      var o = { art: a }; if (text) o.text = String(text).slice(0, 200);
      call("erledigt", o).catch(function () {});
    },
    tage: function (map) {
      if (!ok) return;
      var j = JSON.stringify(map || {});
      if (j === tageJson) return;
      tageJson = j;
      call("tage", { tage: map || {} }).catch(function () { tageJson = ""; });
    }
  };
})();
