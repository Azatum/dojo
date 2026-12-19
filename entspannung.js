/*
 * Atmen und Entspannen: geführte Atemübungen und Progressive Muskelentspannung (PMR).
 *
 * Diese Datei kennt nur die Abläufe. Sie liefert schlichte Timer-Schritte; abgespielt werden sie
 * vom Timer im Haupt-Skript (index.html, Abschnitt „Atmen und Entspannen“), mit Sprachansage und
 * in der Android-App auch bei gesperrtem Bildschirm. Fertige Einheiten landen im Tagebuch
 * (Sportart „Entspannung“).
 *
 * Schritt-Arten: breathin (einatmen), breathhold (Luft anhalten), breathout (ausatmen),
 * pnfc (anspannen), hold (lösen, nachspüren). Alle Schritte sind leise (quiet): sanfte Töne,
 * ruhige Stimme, kein 3-2-1. night = Nachtmodus einschalten (nur vor dem Schlafen).
 *
 * window.TPRELAX:
 *   list               [{id, n, sub, min, night}]
 *   steps(id)          Schritte für den Timer oder null
 */
(function () {
  "use strict";

  function atem(label, takte, runden, cue) {
    // takte: [[art, sek, phase, hinweis], ...] je Atemzug
    var out = [];
    for (var r = 1; r <= runden; r++) {
      takte.forEach(function (t) {
        out.push({ kind: t[0], dur: t[1], label: label, set: "Atemzug " + r + " von " + runden, phase: t[2], cue: t[3] || cue || "" });
      });
    }
    return out;
  }

  /* Muskelgruppen für die PMR nach Jacobson, Kurzform mit sieben Gruppen */
  var PMR = [
    ["Hände und Arme", "Fäuste ballen, Unterarme und Oberarme fest anspannen."],
    ["Gesicht", "Stirn runzeln, Augen zukneifen, Zähne aufeinanderbeißen."],
    ["Schultern und Nacken", "Schultern hoch zu den Ohren ziehen und halten."],
    ["Rücken", "Schulterblätter zusammenziehen, Brust leicht nach vorn."],
    ["Bauch", "Bauchdecke fest machen, als käme gleich ein Stoß."],
    ["Gesäß und Oberschenkel", "Gesäß zusammenkneifen, Oberschenkel fest anspannen."],
    ["Unterschenkel und Füße", "Zehen zu dir ziehen, Waden anspannen."]
  ];
  function pmr(label, runden) {
    var out = [{ kind: "hold", dur: 20, label: label, phase: "Ankommen", cue: "Bequem sitzen oder liegen, Augen schließen, ruhig atmen.",
      say: label + ". Setz oder leg dich bequem hin, schließ die Augen und atme ruhig." }];
    PMR.forEach(function (g) {
      for (var r = 1; r <= runden; r++) {
        var set = runden > 1 ? "Durchgang " + r + " von " + runden : "";
        out.push({ kind: "pnfc", dur: 7, label: g[0], set: set, phase: "Anspannen", cue: g[1],
          say: r === 1 ? g[0] + ". " + g[1] + " Halten." : "Noch einmal anspannen." });
        out.push({ kind: "hold", dur: 30, label: g[0], set: set, phase: "Lösen und nachspüren", cue: "Ganz loslassen. Spür den Unterschied zwischen Spannung und Entspannung.",
          say: "Und lösen. Ganz locker lassen und nachspüren." });
      }
    });
    out.push({ kind: "hold", dur: 60, label: label, phase: "Ausklang", cue: "Liegen bleiben, ruhig atmen. Danach erst die Hände bewegen, dann strecken.",
      say: "Bleib noch einen Moment ruhig liegen und genieße die Entspannung." });
    return out;
  }

  var R = [
    { id: "ruhig", n: "Ruhig atmen 4-6", sub: "4 Sekunden ein, 6 aus. Beruhigt nach dem Training oder zwischendurch.", night: false,
      steps: function () { return atem("Ruhig atmen", [["breathin", 4, "Einatmen", "Langsam durch die Nase einatmen."], ["breathout", 6, "Ausatmen", "Lang und locker ausatmen."]], 30); } },
    { id: "box", n: "Box-Atmung 4-4-4-4", sub: "Vor Wettkampf, Prüfung oder Randori: klarer Kopf, ruhiger Puls.", night: false,
      steps: function () { return atem("Box-Atmung", [["breathin", 4, "Einatmen"], ["breathhold", 4, "Halten"], ["breathout", 4, "Ausatmen"], ["breathhold", 4, "Halten"]], 15, "Gleichmäßig zählen, Schultern locker."); } },
    { id: "478", n: "4-7-8 zum Einschlafen", sub: "4 ein, 7 halten, 8 aus. Acht Atemzüge im Bett, mit Nachtmodus.", night: true,
      steps: function () { return atem("4-7-8-Atmung", [["breathin", 4, "Einatmen", "Leise durch die Nase einatmen."], ["breathhold", 7, "Halten", "Luft sanft anhalten."], ["breathout", 8, "Ausatmen", "Hörbar durch den Mund ausatmen."]], 8); } },
    { id: "pmr", n: "Muskelentspannung kurz", sub: "Progressive Muskelentspannung: sieben Muskelgruppen anspannen und lösen.", night: false,
      steps: function () { return pmr("Muskelentspannung", 1); } },
    { id: "pmr2", n: "Muskelentspannung lang", sub: "Wie die kurze, jede Muskelgruppe zweimal. Gut am Abend.", night: true,
      steps: function () { return pmr("Muskelentspannung", 2); } }
  ];

  function dauer(st) { return st.reduce(function (a, s) { return a + (s.dur || 0); }, 0); }

  window.TPRELAX = {
    list: R.map(function (r) { return { id: r.id, n: r.n, sub: r.sub, night: r.night, min: Math.max(1, Math.round(dauer(r.steps()) / 60)) }; }),
    steps: function (id) {
      var r = R.filter(function (x) { return x.id === id; })[0];
      if (!r) return null;
      return r.steps().map(function (s) { s.quiet = true; s.night = r.night; s.relax = r.id; return s; });
    },
    name: function (id) { var r = R.filter(function (x) { return x.id === id; })[0]; return r ? r.n : ""; }
  };
})();
