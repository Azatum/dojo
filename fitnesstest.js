/*
 * Fitnesstest: alle 6 bis 8 Wochen dieselben sechs Übungen, damit man den Fortschritt sieht.
 * Je eine Übung für Kraft (oben, Beine), Rumpf, Beweglichkeit, Koordination und Ausdauer.
 *
 * Gespeichert unter „tp-ftest“: {v:1, list:[{d:"JJJJ-MM-TT", v:{push, squat, plank, reach, balance, cooper}}], snooze:"JJJJ-MM-TT"}
 * Unbekannte Felder bleiben beim Speichern erhalten. Die Oberfläche steht in index.html
 * (Abschnitt „Fitnesstest“), Kurven im Fortschritt.
 *
 * window.TPFIT:
 *   tests                    [{id, n, kurz, art, unit, min, max, how}]
 *   list()                   Tests nach Datum aufsteigend
 *   last()                   letzter Test oder null
 *   save(d, v)               Test für Tag d speichern (gleicher Tag ersetzt) → gespeicherter Eintrag
 *   remove(d)                Test eines Tages löschen
 *   due(heute)               {due, never, days}: fällig, wenn nie oder vor mehr als 6 Wochen
 *   snooze(heute)            Hinweis eine Woche lang ausblenden
 *   steps()                  geführter Ablauf für den Timer (ohne Cooper-Lauf)
 */
(function () {
  "use strict";
  var KEY = "tp-ftest", EVERY = 42;

  var TESTS = [
    { id: "push", n: "Liegestütze am Stück", kurz: "Liegestütze", art: "Kraft Oberkörper", unit: "Wdh.", min: 0, max: 300,
      how: "Saubere Liegestütze ohne Pause, bis es nicht mehr sauber geht. Körper bleibt gerade, Brust fast bis zum Boden." },
    { id: "squat", n: "Kniebeugen in 1 Minute", kurz: "Kniebeugen", art: "Kraftausdauer Beine", unit: "Wdh.", min: 0, max: 200,
      how: "So viele Kniebeugen wie möglich in 60 Sekunden. Oberschenkel bis waagerecht, ganz aufrichten." },
    { id: "plank", n: "Unterarmstütz halten", kurz: "Unterarmstütz", art: "Rumpf", unit: "Sek.", min: 0, max: 1800,
      how: "Unterarmstütz mit geradem Körper, so lange es sauber geht. Hängt die Hüfte durch, ist Schluss." },
    { id: "reach", n: "Rumpfbeuge im Sitzen", kurz: "Rumpfbeuge", art: "Beweglichkeit", unit: "cm", min: -50, max: 50,
      how: "Langsitz, Beine gestreckt, Füße an einer Wand oder Stufe. Mit beiden Händen langsam nach vorn schieben, 2 s halten. Gemessen ab Fußsohle: davor minus, darüber plus." },
    { id: "balance", n: "Einbeinstand, Augen zu", kurz: "Einbeinstand", art: "Koordination", unit: "Sek.", min: 0, max: 120,
      how: "Auf dem stärkeren Bein stehen, Hände in die Hüfte, Augen zu. Die Zeit endet, wenn der Fuß wackelt und den Boden verlässt, höchstens 60 Sekunden." },
    { id: "cooper", n: "12-Minuten-Lauf (Cooper)", kurz: "Cooper-Lauf", art: "Ausdauer", unit: "m", min: 0, max: 6000,
      how: "Zwölf Minuten so weit wie möglich laufen, am besten auf der Bahn oder mit GPS-Training. Nicht am selben Tag wie die anderen Tests nötig." }
  ];
  var IDS = {}; TESTS.forEach(function (t) { IDS[t.id] = t; });

  function iso(d) { return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); }
  function parse(s) { var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s || ""); return m ? new Date(+m[1], +m[2] - 1, +m[3]) : null; }
  function cleanV(v) {
    var o = {}, any = false;
    TESTS.forEach(function (t) {
      var x = v && v[t.id];
      if (x === "" || x == null) return;
      x = Number(String(x).replace(",", "."));
      if (!isFinite(x) || x < t.min || x > t.max) return;
      o[t.id] = Math.round(x * 10) / 10; any = true;
    });
    return any ? o : null;
  }
  function load() {
    var o = {};
    try { o = JSON.parse(localStorage.getItem(KEY) || "{}") || {}; } catch (e) { o = {}; }
    if (typeof o !== "object" || Array.isArray(o)) o = {};
    var list = (Array.isArray(o.list) ? o.list : []).map(function (x) {
      if (!x || !parse(x.d)) return null;
      var v = cleanV(x.v); if (!v) return null;
      return Object.assign({}, x, { d: x.d, v: v });
    }).filter(Boolean).sort(function (a, b) { return a.d < b.d ? -1 : a.d > b.d ? 1 : 0; });
    o.v = 1; o.list = list;
    return o;
  }
  function store(o) {
    o.t = Date.now();
    try { localStorage.setItem(KEY, JSON.stringify(o)); } catch (e) {}
  }

  function steps() {
    var st = [], T = IDS;
    function s(kind, dur, label, phase, o) { var x = { kind: kind, dur: dur, label: label, phase: phase }; Object.keys(o || {}).forEach(function (k) { x[k] = o[k]; }); st.push(x); }
    s("prep", 15, "Fitnesstest", "Bereit machen", { noLog: true, cue: "Fünf Tests mit kurzen Pausen. Die Werte trägst du am Ende ein.", say: "Fitnesstest. Fünf Tests mit kurzen Pausen. Erst die Liegestütze." , fig: "pushup" });
    s("work", 0, T.push.n, "So viele wie möglich", { open: true, set: "Test 1 von 5", cue: T.push.how, totTxt: "Tippe „Fertig“, wenn nichts mehr geht", fig: "pushup", say: "Liegestütze, so viele wie möglich. Zähl mit." });
    s("rest", 90, "Pause", "Durchatmen", { cue: "Gleich: Kniebeugen, eine Minute.", say: "Pause. Merk dir die Zahl. Gleich Kniebeugen." });
    s("work", 60, T.squat.n, "Los", { set: "Test 2 von 5", cue: T.squat.how, half: true, say: "Kniebeugen. Eine Minute, so viele wie möglich. Zähl mit." });
    s("rest", 90, "Pause", "Durchatmen", { cue: "Gleich: Unterarmstütz halten.", say: "Pause. Merk dir die Zahl. Gleich Unterarmstütz." });
    s("hold", 0, T.plank.n, "Halten", { open: true, set: "Test 3 von 5", cue: T.plank.how, totTxt: "Tippe „Fertig“, wenn du absetzt", ft: "plank", fig: "plank", say: "Unterarmstütz. Halten, so lange es sauber geht. Tippe auf Fertig, wenn du absetzt." });
    s("rest", 60, "Pause", "Durchatmen", { cue: "Gleich: Rumpfbeuge im Sitzen. Maßband oder Lineal bereitlegen.", say: "Pause. Leg ein Maßband bereit." });
    s("hold", 30, T.reach.n, "Nach vorn schieben", { set: "Test 4 von 5", cue: T.reach.how, say: "Rumpfbeuge. Zweimal langsam nach vorn, beim dritten Mal messen." });
    s("rest", 20, "Pause", "Aufstehen", { cue: "Gleich: Einbeinstand mit geschlossenen Augen.", say: "Aufstehen. Gleich Einbeinstand." });
    s("hold", 0, T.balance.n, "Augen zu", { open: true, set: "Test 5 von 5", cue: T.balance.how, totTxt: "Tippe „Fertig“, wenn der Fuß aufsetzt", ft: "balance", say: "Einbeinstand. Augen zu. Tippe auf Fertig, sobald der Fuß aufsetzt." });
    return st;
  }

  window.TPFIT = {
    tests: TESTS,
    list: function () { return load().list; },
    last: function () { var l = load().list; return l.length ? l[l.length - 1] : null; },
    save: function (d, v) {
      if (!parse(d)) return null;
      var c = cleanV(v); if (!c) return null;
      var o = load(), i = -1;
      o.list.forEach(function (x, k) { if (x.d === d) i = k; });
      var e = i >= 0 ? Object.assign({}, o.list[i], { v: c }) : { d: d, v: c };
      if (i >= 0) o.list[i] = e; else o.list.push(e);
      o.list.sort(function (a, b) { return a.d < b.d ? -1 : 1; });
      delete o.snooze; store(o);
      return e;
    },
    remove: function (d) { var o = load(); o.list = o.list.filter(function (x) { return x.d !== d; }); store(o); },
    due: function (heute) {
      var o = load(), t = parse(heute) || new Date(), l = o.list[o.list.length - 1];
      if (o.snooze && o.snooze > iso(t)) return { due: false, never: !l, days: 0 };
      if (!l) return { due: true, never: true, days: 0 };
      var days = Math.round((t - parse(l.d)) / 864e5);
      return { due: days >= EVERY, never: false, days: days };
    },
    snooze: function (heute) { var o = load(), t = parse(heute) || new Date(); t.setDate(t.getDate() + 7); o.snooze = iso(t); store(o); },
    steps: steps
  };
})();
