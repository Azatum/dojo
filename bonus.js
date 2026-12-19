/*
 * Bonus-Checkliste für das TK-Bonusprogramm: abhaken, was im Teilnahmejahr schon erledigt ist.
 * Dojo meldet nichts an die TK; die Nachweise reichst du wie gewohnt in der TK-App ein.
 * Stand der Maßnahmen: tk.de „Diese Aktivitäten bringen Ihnen Punkte“ (September 2026),
 * je Maßnahme 1.000 Punkte pro Teilnahmejahr.
 *
 * Gespeichert unter „tp-bonus“: {v:1, y:{"2026":{<id>:"JJJJ-MM-TT", …}}}. Unbekanntes bleibt erhalten.
 * Oberfläche: index.html, Abschnitt „Bonus-Checkliste“ (Karte im Fortschritt).
 *
 * window.TPBONUS:
 *   groups                 [{n, items:[{id, n, sub}]}]
 *   done(jahr)             {id: datum}
 *   toggle(jahr, id, heute) abhaken oder Haken entfernen → neuer Stand (true = abgehakt)
 *   PUNKTE                 Punkte je Maßnahme
 */
(function () {
  "use strict";
  var KEY = "tp-bonus";
  var GROUPS = [
    { n: "Aktiv sein", items: [
      { id: "verein", n: "Sportverein oder Fitnessstudio", sub: "Eine aktive Mitgliedschaft pro Jahr, Bescheinigung vom Verein." },
      { id: "sportabzeichen", n: "Deutsches Sportabzeichen", sub: "Urkunde oder Nachweis hochladen." },
      { id: "veranstaltung", n: "Sportveranstaltung", sub: "Unter qualifizierter Leitung, kein Leistungssport (Marathon zählt nicht)." }
    ] },
    { n: "Gesundheitsangebote", items: [
      { id: "challenge1", n: "Challenge in der TK-App (1)", sub: "Schritte oder Rad: in 10 von 12 Wochen das Wochenziel." },
      { id: "challenge2", n: "Challenge in der TK-App (2)", sub: "Höchstens zwei Challenges pro Jahr." },
      { id: "coach", n: "TK-Coach", sub: "Gilt als Ersatz für einen Gesundheitskurs." },
      { id: "kurs", n: "Gesundheitskurs", sub: "Bewegung, Ernährung, Entspannung oder Suchtmittel, mit Teilnahmebescheinigung." }
    ] },
    { n: "Vorsorge", items: [
      { id: "zahn", n: "Zahnvorsorge", sub: "Einmal im Jahr, Stempel oder Bestätigung der Praxis." },
      { id: "checkup", n: "Gesundheits-Check-up", sub: "18 bis 34 einmal, ab 35 alle drei Jahre." },
      { id: "haut", n: "Hautkrebs-Screening", sub: "Alle zwei Jahre, je nach Alter." },
      { id: "impfung", n: "Schutzimpfung", sub: "Mehrere Spritzen für denselben Schutz zählen als eine." },
      { id: "krebs", n: "Krebsfrüherkennung", sub: "Frauen ab 20, Männer ab 45." }
    ] }
  ];
  var IDS = {}; GROUPS.forEach(function (g) { g.items.forEach(function (x) { IDS[x.id] = 1; }); });

  function load() {
    var o = {};
    try { o = JSON.parse(localStorage.getItem(KEY) || "{}") || {}; } catch (e) { o = {}; }
    if (typeof o !== "object" || Array.isArray(o)) o = {};
    if (!o.y || typeof o.y !== "object" || Array.isArray(o.y)) o.y = {};
    o.v = 1;
    return o;
  }
  function done(jahr) {
    var y = load().y[String(jahr)], out = {};
    if (y && typeof y === "object") Object.keys(y).forEach(function (k) { if (IDS[k] && /^\d{4}-\d{2}-\d{2}$/.test(y[k])) out[k] = y[k]; });
    return out;
  }

  window.TPBONUS = {
    groups: GROUPS,
    PUNKTE: 1000,
    done: done,
    toggle: function (jahr, id, heute) {
      if (!IDS[id]) return false;
      var o = load(), k = String(jahr), y = o.y[k] && typeof o.y[k] === "object" ? o.y[k] : (o.y[k] = {}), an;
      if (y[id]) { delete y[id]; an = false; } else { y[id] = heute; an = true; }
      o.t = Date.now();
      try { localStorage.setItem(KEY, JSON.stringify(o)); } catch (e) {}
      return an;
    }
  };
})();
