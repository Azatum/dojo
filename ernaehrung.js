/*
 * Ernährung: Profil mit Allergien und Vorlieben, Kalorien- und Makroziele nach Ziel,
 * Rezeptvorschläge, Wochenplan zum Abhaken, Küche (Kochgeräte, Vorrat), Einkaufszettel nach Bedarf,
 * Mahlzeiten- und Wasser-Tagebuch (auch per Foto: Teller oder Verpackung, ausgewertet vom KI-Coach über essenfoto.js),
 * Gewichtsverlauf.
 *
 * Allergien, Unverträglichkeiten, Ernährungsform und „Mag ich nicht“ schließen Rezepte
 * STRIKT aus: Ein Rezept wird nur gezeigt, wenn keine Zutat (Name oder Kennzeichnung)
 * dazu passt. Die Prüfung läuft über Schlüsselwörter (verboten()), auch für Rezepte und
 * Einkaufsartikel vom KI-Coach. Im Zweifel wird ausgeschlossen.
 *
 * Gespeichert unter „tp-ern“ (mit Zeitstempel t, daher in der Datensicherung).
 * Die App (index.html) ruft TPERN.view() für den Reiter „Essen“ auf, der KI-Coach nutzt
 * TPERN.summary(), TPERN.coachCheck() und TPERN.coachApply() (Änderungen erst nach Bestätigung).
 */
(function () {
  "use strict";

  var KEY = "tp-ern";

  /* ---------- Zutaten ----------
     id: [Name, Einkaufs-Kategorie, Eiweiß, Kohlenhydrate, Fett (je 100 g/ml), Stückgewicht, Stückname, Allergene, Herkunft]
     Herkunft: f = Fleisch, fi = Fisch/Meeresfrüchte, e = Ei, m = Milch, h = Honig */
  var Z = {
    haferflocken: ["Haferflocken", "bg", 13, 59, 7],
    vollkornbrot: ["Vollkornbrot", "bg", 7, 40, 1.5, 50, "Scheibe", "gluten"],
    reis: ["Basmatireis", "bg", 7, 78, 1],
    nudeln: ["Vollkornnudeln", "bg", 13, 64, 2.5, 0, "", "gluten"],
    reisnudeln: ["Reisnudeln", "bg", 6, 80, 1],
    quinoa: ["Quinoa", "bg", 14, 64, 6],
    couscous: ["Couscous", "bg", 12, 67, 2, 0, "", "gluten"],
    wrap: ["Vollkorn-Wraps", "bg", 9, 48, 7, 60, "Stück", "gluten"],
    reiswaffeln: ["Reiswaffeln", "bg", 8, 78, 3, 8, "Stück"],
    kartoffeln: ["Kartoffeln", "og", 2, 15, 0.1],
    suesskartoffel: ["Süßkartoffeln", "og", 1.6, 20, 0.1],
    linsen: ["Rote Linsen", "vo", 24, 50, 1.5],
    kichererbsen: ["Kichererbsen (Dose)", "vo", 7, 17, 2.6],
    kidney: ["Kidneybohnen (Dose)", "vo", 8, 13, 0.5],
    mais: ["Mais (Dose)", "vo", 3, 15, 1.2],
    tomatendose: ["Gehackte Tomaten (Dose)", "vo", 1.2, 4, 0.2],
    kokosmilch: ["Kokosmilch", "vo", 2, 3, 18],
    erdnussbutter: ["Erdnussbutter", "vo", 25, 13, 50, 0, "", "erdnuesse"],
    mandeln: ["Mandeln", "vo", 21, 6, 53, 0, "", "schalen"],
    walnuesse: ["Walnüsse", "vo", 15, 7, 65, 0, "", "schalen"],
    kuerbiskerne: ["Kürbiskerne", "vo", 30, 5, 49],
    chia: ["Chiasamen", "vo", 17, 8, 31],
    honig: ["Honig", "vo", 0.4, 80, 0, 0, "", "", "h"],
    proteinmolke: ["Proteinpulver (Molke)", "vo", 75, 8, 6, 0, "", "milch", "m"],
    proteinvegan: ["Erbsenprotein-Pulver", "vo", 80, 2, 6],
    sojasosse: ["Sojasoße", "go", 8, 5, 0, 0, "", "soja,gluten"],
    bruehe: ["Gemüsebrühe", "go", 1, 1, 0.5, 0, "", "sellerie"],
    olivenoel: ["Olivenöl", "go", 0, 0, 100],
    gewuerze: ["Kurkuma und Kreuzkümmel", "go", 0, 0, 0],
    zimt: ["Zimt", "go", 0, 0, 0],
    salz: ["Salz und Pfeffer", "go", 0, 0, 0],
    ei: ["Eier", "kr", 13, 1, 11, 60, "Stück", "eier", "e"],
    skyr: ["Skyr", "kr", 11, 4, 0.2, 0, "", "milch", "m"],
    magerquark: ["Magerquark", "kr", 12, 4, 0.3, 0, "", "milch", "m"],
    joghurt: ["Naturjoghurt", "kr", 4, 5, 3.5, 0, "", "milch", "m"],
    grjoghurt: ["Griechischer Joghurt (2 %)", "kr", 10, 4, 2, 0, "", "milch", "m"],
    milch: ["Milch (1,5 %)", "kr", 3.4, 4.8, 1.5, 0, "", "milch", "m"],
    huettenkaese: ["Hüttenkäse", "kr", 12, 3, 4, 0, "", "milch", "m"],
    feta: ["Feta", "kr", 17, 1, 21, 0, "", "milch", "m"],
    parmesan: ["Parmesan", "kr", 33, 0, 28, 0, "", "milch", "m"],
    butter: ["Butter", "kr", 1, 1, 82, 0, "", "milch", "m"],
    tofu: ["Tofu natur", "kr", 15, 2, 8, 0, "", "soja"],
    haferdrink: ["Haferdrink", "kr", 1, 7, 1.5, 0, "", "gluten"],
    hummus: ["Hummus", "kr", 8, 14, 17, 0, "", "sesam"],
    haehnchen: ["Hähnchenbrust", "ff", 23, 0, 1.5, 0, "", "", "f"],
    pute: ["Putenbrust", "ff", 24, 0, 1, 0, "", "", "f"],
    hack: ["Rinderhack (mager)", "ff", 21, 0, 10, 0, "", "", "f"],
    lachs: ["Lachsfilet", "ff", 20, 0, 13, 0, "", "fisch", "fi"],
    thunfisch: ["Thunfisch (Dose, im Saft)", "vo", 26, 0, 1, 0, "", "fisch", "fi"],
    kabeljau: ["Kabeljaufilet", "tk", 18, 0, 0.7, 0, "", "fisch", "fi"],
    garnelen: ["Garnelen", "tk", 20, 0, 1, 0, "", "krebstiere", "fi"],
    beeren: ["Beeren (TK)", "tk", 1, 8, 0.4],
    erbsen: ["Erbsen (TK)", "tk", 5, 8, 0.4],
    banane: ["Bananen", "og", 1.2, 21, 0.2, 120, "Stück"],
    apfel: ["Äpfel", "og", 0.3, 12, 0.2, 150, "Stück"],
    zitrone: ["Zitronen", "og", 0.7, 3, 0.3, 80, "Stück"],
    spinat: ["Babyspinat", "og", 2.5, 1, 0.4],
    brokkoli: ["Brokkoli", "og", 3.5, 3, 0.3],
    paprika: ["Paprika", "og", 1, 5, 0.3, 150, "Stück"],
    tomate: ["Tomaten", "og", 1, 3, 0.2, 100, "Stück"],
    gurke: ["Gurke", "og", 0.6, 2, 0.1, 400, "Stück"],
    zucchini: ["Zucchini", "og", 1.6, 2, 0.4, 250, "Stück"],
    zwiebel: ["Zwiebeln", "og", 1.2, 5, 0.2, 80, "Stück"],
    knoblauch: ["Knoblauch", "og", 6, 28, 0.1, 4, "Zehe"],
    moehre: ["Möhren", "og", 1, 7, 0.2, 80, "Stück"],
    avocado: ["Avocado", "og", 2, 2, 15, 160, "Stück"],
    salat: ["Blattsalat", "og", 1.3, 1.5, 0.2],
    champignons: ["Champignons", "og", 3, 0.5, 0.3],
    ingwer: ["Ingwer", "og", 1.8, 15, 0.8],
    fruehlingszwiebel: ["Frühlingszwiebeln", "og", 1.8, 5, 0.2, 15, "Stück"],
    kraeuter: ["Frische Kräuter", "og", 3, 5, 0.6],
    passiert: ["Passierte Tomaten", "vo", 1.4, 4.5, 0.2],
    tkgemuese: ["TK-Gemüsemischung", "tk", 2.5, 6, 0.3],
    frischkaese: ["Frischkäse (leicht)", "kr", 10, 4, 5, 0, "", "milch", "m"],
    schenkel: ["Hähnchenschenkel (mit Knochen)", "ff", 13, 0, 9, 0, "", "", "f"],
    gewuerzmix: ["Gewürze (Paprika, Curry, Kräuter)", "go", 0, 0, 0]
  };
  var ML = { milch: 1, haferdrink: 1, kokosmilch: 1, sojasosse: 1 };
  var KAT = { og: "Obst und Gemüse", kr: "Kühlregal", ff: "Fleisch und Fisch", bg: "Brot, Getreide, Beilagen", vo: "Vorrat und Dosen", tk: "Tiefkühl", go: "Gewürze und Öle", so: "Sonstiges" };
  var KAT_ORDER = ["og", "kr", "ff", "bg", "vo", "tk", "go", "so"];

  /* ---------- Küche: Kochgeräte und Vorrat ---------- */
  var GERAETE = [["herd", "Herd"], ["ofen", "Backofen"], ["mikrowelle", "Mikrowelle"], ["airfryer", "Air Fryer"], ["mixer", "Mixer oder Pürierstab"], ["wasserkocher", "Wasserkocher"], ["toaster", "Toaster"], ["reiskocher", "Reiskocher"], ["eierkocher", "Eierkocher"], ["kontaktgrill", "Kontaktgrill"], ["schnellkochtopf", "Schnellkochtopf"]];
  /* Welche Geräte ein Rezept braucht: Leerzeichen = und, | = oder */
  var GE = { ruehrei: "herd", pancakes: "mixer herd", tofuruehrei: "herd", porridge: "herd|mikrowelle", smoothie: "mixer", chickenbowl: "herd", lachssk: "ofen|airfryer herd",
    bolo: "herd", linsencurry: "herd", chili: "herd", putenpfanne: "herd", quinoasalat: "herd", garnelennudeln: "herd", ofenkartoffel: "ofen|airfryer", kabeljau: "herd",
    hackpfanne: "herd", tofupfanne: "herd", buddha: "ofen|airfryer herd", couscoushuhn: "herd", omelett: "herd", suppe: "herd", kartoffelcurry: "herd", poke: "herd",
    dpfrueh: "mikrowelle|herd", dpthunnudeln: "herd", dphaehnchenpfanne: "herd|mikrowelle|reiskocher airfryer|ofen|herd", dpbrotei: "herd|eierkocher", dplinsenreis: "herd",
    dpreishuhn: "herd|mikrowelle|reiskocher airfryer|ofen|herd", dpthungemuese: "herd", dpkartoffelquark: "mikrowelle|airfryer|ofen herd|eierkocher", dpschenkel: "airfryer|ofen herd|mikrowelle|reiskocher" };
  var ORTE = [["kuehl", "Kühlschrank"], ["vorrat", "Vorratsschrank"], ["tk", "Tiefkühler"]];
  /* Inhalt einer Packung, Dose oder eines Glases (g bzw. ml), für Eingaben wie „2 Dosen Thunfisch“ */
  var PACK = { haferflocken: 500, reis: 500, nudeln: 500, reisnudeln: 250, quinoa: 500, couscous: 500, linsen: 500, tofu: 200, skyr: 450, magerquark: 500, joghurt: 500, grjoghurt: 500,
    huettenkaese: 200, feta: 200, frischkaese: 175, parmesan: 100, beeren: 300, erbsen: 450, tkgemuese: 750, garnelen: 250, kabeljau: 400, passiert: 500, wrap: 370, reiswaffeln: 100,
    spinat: 125, salat: 200, champignons: 250, vollkornbrot: 500, milch: 1000, haferdrink: 1000, butter: 250, hummus: 200, kichererbsen: 240, kidney: 240, mais: 140,
    tomatendose: 400, kokosmilch: 400, thunfisch: 130, proteinmolke: 1000, proteinvegan: 500, chia: 200, mandeln: 200, walnuesse: 200, kuerbiskerne: 200, erdnussbutter: 350,
    haehnchen: 400, pute: 400, hack: 500, lachs: 250, schenkel: 1000, honig: 500, olivenoel: 500, sojasosse: 250, kraeuter: 25 };
  /* Kurznamen für die Eingabe im Vorrat */
  var ALIAS = { reis: "reis", brot: "vollkornbrot", nudeln: "nudeln", pasta: "nudeln", spaghetti: "nudeln", ei: "ei", eier: "ei", quark: "magerquark", hähnchen: "haehnchen",
    hühnchen: "haehnchen", hackfleisch: "hack", hack: "hack", lachs: "lachs", kartoffel: "kartoffeln", süßkartoffel: "suesskartoffel", zwiebel: "zwiebel", zwiebeln: "zwiebel", tomaten: "tomate",
    tomate: "tomate", apfel: "apfel", äpfel: "apfel", banane: "banane", paprika: "paprika", möhre: "moehre", karotten: "moehre", karotte: "moehre", milch: "milch",
    joghurt: "joghurt", öl: "olivenoel", olivenöl: "olivenoel", "salz": "salz", pfeffer: "salz", wraps: "wrap", tortillas: "wrap", linsen: "linsen", kichererbsen: "kichererbsen",
    gewürze: "gewuerzmix", brühe: "bruehe", thunfisch: "thunfisch", "tk-gemüse": "tkgemuese", tiefkühlgemüse: "tkgemuese", beeren: "beeren", proteinpulver: "proteinmolke", whey: "proteinmolke" };
  var GRUND = ["salz", "olivenoel", "gewuerzmix", "gewuerze", "zimt", "bruehe", "sojasosse", "honig"];

  /* ---------- Rezepte (Mengen für eine Portion) ----------
     m: Mahlzeiten (f Frühstück, m Mittag, a Abend, s Snack), t: Minuten, k: Küche, g: passt besonders zu (kraft, ausdauer, beweglich, prep)
     fix: feste Nährwerte statt Zutaten (z. B. Kantine), nr: nicht in Rezeptliste und Zufallsplan */
  var R = [
    { id: "oats", n: "Overnight Oats mit Beeren", m: "f", t: 5, k: "klassisch", g: "kraft ausdauer prep", z: [["haferflocken", 60], ["milch", 150], ["skyr", 100], ["beeren", 100], ["chia", 10], ["zimt", 1]],
      s: ["Haferflocken, Milch, Skyr, Chiasamen und Zimt in einem Glas verrühren.", "Über Nacht in den Kühlschrank stellen.", "Morgens die Beeren darauf geben."] },
    { id: "ruehrei", n: "Rührei mit Vollkornbrot und Tomate", m: "f a", t: 10, k: "klassisch", g: "kraft", z: [["ei", 180], ["vollkornbrot", 100], ["tomate", 100], ["butter", 5], ["salz", 1]],
      s: ["Eier verquirlen, salzen und pfeffern.", "In der Butter bei mittlerer Hitze langsam stocken lassen.", "Mit Brot und geschnittener Tomate essen."] },
    { id: "pancakes", n: "Protein-Pancakes mit Banane", m: "f", t: 15, k: "klassisch", g: "kraft", z: [["haferflocken", 50], ["ei", 120], ["banane", 120], ["magerquark", 100], ["olivenoel", 5], ["beeren", 80]],
      s: ["Haferflocken, Eier, halbe Banane und Quark fein pürieren.", "Im Öl kleine Pancakes von beiden Seiten je 2 Minuten backen.", "Mit restlicher Banane und Beeren servieren."] },
    { id: "skyrbowl", n: "Skyr-Bowl mit Walnüssen", m: "f s", t: 5, k: "klassisch", g: "kraft", z: [["skyr", 250], ["beeren", 100], ["haferflocken", 30], ["walnuesse", 15], ["honig", 10]],
      s: ["Skyr in eine Schale geben.", "Beeren, Haferflocken und gehackte Walnüsse darauf.", "Mit Honig beträufeln."] },
    { id: "tofuruehrei", n: "Tofu-Rührei mit Spinat", m: "f a", t: 15, k: "klassisch", g: "kraft beweglich", z: [["tofu", 200], ["spinat", 50], ["tomate", 100], ["zwiebel", 40], ["olivenoel", 10], ["gewuerze", 2], ["vollkornbrot", 50]],
      s: ["Zwiebel würfeln und im Öl glasig braten.", "Tofu mit der Gabel zerdrücken, mit Kurkuma dazugeben und 5 Minuten braten.", "Spinat und Tomate kurz mitbraten, salzen. Mit Brot essen."] },
    { id: "porridge", n: "Bananen-Erdnuss-Porridge", m: "f", t: 10, k: "klassisch", g: "ausdauer", z: [["haferflocken", 70], ["haferdrink", 250], ["banane", 120], ["erdnussbutter", 15], ["zimt", 1]],
      s: ["Haferflocken mit Haferdrink aufkochen und 3 Minuten quellen lassen.", "Banane in Scheiben schneiden.", "Mit Erdnussbutter und Zimt servieren."] },
    { id: "reiswaffelhk", n: "Reiswaffeln mit Hüttenkäse und Gemüse", m: "f s", t: 5, k: "klassisch", g: "kraft", z: [["reiswaffeln", 32], ["huettenkaese", 200], ["gurke", 100], ["tomate", 100], ["salz", 1]],
      s: ["Hüttenkäse auf die Reiswaffeln streichen.", "Gurke und Tomate in Scheiben darauf legen.", "Salzen und pfeffern."] },
    { id: "smoothie", n: "Grüner Protein-Smoothie (vegan)", m: "f s", t: 5, k: "klassisch", g: "ausdauer beweglich", z: [["banane", 120], ["spinat", 40], ["beeren", 100], ["chia", 15], ["proteinvegan", 25]],
      s: ["Alles mit 250 ml Wasser in den Mixer geben.", "Fein pürieren und gleich trinken."] },
    { id: "chickenbowl", n: "Hähnchen-Reis-Bowl mit Brokkoli", m: "m a", t: 25, k: "asiatisch", g: "kraft prep", z: [["haehnchen", 150], ["reis", 80], ["brokkoli", 200], ["sojasosse", 15], ["olivenoel", 10], ["knoblauch", 4], ["ingwer", 5]],
      s: ["Reis nach Packung kochen.", "Hähnchen in Streifen im Öl 6 bis 8 Minuten braten.", "Brokkoli, Knoblauch und Ingwer dazu, 4 Minuten mitbraten.", "Mit Sojasoße ablöschen und auf dem Reis anrichten."] },
    { id: "lachssk", n: "Lachs mit Süßkartoffel und Spinat", m: "m a", t: 30, k: "mediterran", g: "kraft beweglich", z: [["lachs", 130], ["suesskartoffel", 250], ["spinat", 100], ["olivenoel", 5], ["zitrone", 20], ["salz", 1]],
      s: ["Süßkartoffel würfeln und bei 200 °C 20 Minuten im Ofen backen.", "Lachs die letzten 12 Minuten mit aufs Blech legen.", "Spinat kurz im Öl zusammenfallen lassen.", "Mit Zitrone beträufeln."] },
    { id: "bolo", n: "Vollkornnudeln Bolognese", m: "m a", t: 30, k: "italienisch", g: "kraft ausdauer prep", z: [["nudeln", 100], ["hack", 125], ["tomatendose", 200], ["zwiebel", 50], ["moehre", 60], ["knoblauch", 4], ["olivenoel", 5], ["parmesan", 10]],
      s: ["Zwiebel, Möhre und Knoblauch fein würfeln und im Öl anbraten.", "Hack dazu und krümelig braten.", "Tomaten dazu, salzen und 15 Minuten köcheln lassen.", "Nudeln kochen, mit Soße und Parmesan servieren."] },
    { id: "linsencurry", n: "Rote-Linsen-Curry mit Reis (vegan)", m: "m a", t: 30, k: "indisch", g: "ausdauer beweglich prep", z: [["linsen", 70], ["kokosmilch", 80], ["tomatendose", 150], ["zwiebel", 50], ["ingwer", 10], ["knoblauch", 4], ["gewuerze", 3], ["spinat", 60], ["reis", 60]],
      s: ["Zwiebel, Ingwer und Knoblauch in etwas Wasser andünsten.", "Gewürze, Linsen, Tomaten, Kokosmilch und 150 ml Wasser dazu.", "15 Minuten köcheln, bis die Linsen weich sind. Spinat unterrühren.", "Mit gekochtem Reis servieren."] },
    { id: "chili", n: "Chili sin Carne mit Quinoa", m: "m a", t: 30, k: "mexikanisch", g: "ausdauer prep", z: [["kidney", 150], ["mais", 80], ["tomatendose", 200], ["paprika", 150], ["zwiebel", 50], ["quinoa", 50], ["olivenoel", 5], ["gewuerze", 2]],
      s: ["Zwiebel und Paprika würfeln und im Öl anbraten.", "Quinoa, Tomaten, Bohnen, Mais, Gewürze und 150 ml Wasser dazu.", "20 Minuten köcheln lassen, abschmecken."] },
    { id: "putenpfanne", n: "Putenpfanne mit Gemüse und Kartoffeln", m: "m a", t: 30, k: "hausmannskost", g: "kraft", z: [["pute", 150], ["kartoffeln", 300], ["paprika", 100], ["zucchini", 150], ["zwiebel", 50], ["olivenoel", 10], ["salz", 1]],
      s: ["Kartoffeln würfeln und in Salzwasser 12 Minuten vorkochen.", "Pute in Streifen im Öl scharf anbraten, herausnehmen.", "Gemüse und Kartoffeln 8 Minuten braten, Pute wieder dazu, würzen."] },
    { id: "thunwrap", n: "Thunfisch-Wrap", m: "m a", t: 10, k: "klassisch", g: "kraft", z: [["wrap", 120], ["thunfisch", 130], ["grjoghurt", 50], ["salat", 40], ["tomate", 80], ["mais", 50]],
      s: ["Thunfisch abtropfen und mit Joghurt, Salz und Pfeffer verrühren.", "Wraps mit Salat, Tomate, Mais und Thunfisch belegen.", "Einrollen und halbieren."] },
    { id: "quinoasalat", n: "Quinoa-Salat mit Feta und Kichererbsen", m: "m a", t: 20, k: "mediterran", g: "beweglich prep", z: [["quinoa", 70], ["kichererbsen", 120], ["gurke", 100], ["tomate", 100], ["feta", 50], ["olivenoel", 10], ["zitrone", 20], ["kraeuter", 10]],
      s: ["Quinoa nach Packung kochen und abkühlen lassen.", "Gurke, Tomate und Feta würfeln, Kichererbsen abspülen.", "Alles mit Öl, Zitrone, Kräutern, Salz und Pfeffer mischen."] },
    { id: "garnelennudeln", n: "Asia-Reisnudeln mit Garnelen", m: "m a", t: 20, k: "asiatisch", g: "ausdauer", z: [["reisnudeln", 80], ["garnelen", 150], ["paprika", 100], ["fruehlingszwiebel", 30], ["sojasosse", 15], ["ingwer", 10], ["olivenoel", 10]],
      s: ["Reisnudeln mit heißem Wasser übergießen und ziehen lassen.", "Garnelen im Öl 3 Minuten braten.", "Paprika, Ingwer und Frühlingszwiebeln 3 Minuten mitbraten.", "Nudeln und Sojasoße unterschwenken."] },
    { id: "ofenkartoffel", n: "Ofenkartoffeln mit Kräuterquark", m: "m a", t: 40, k: "hausmannskost", g: "kraft", z: [["kartoffeln", 400], ["magerquark", 200], ["kraeuter", 10], ["olivenoel", 10], ["gurke", 100], ["salz", 1]],
      s: ["Kartoffeln halbieren, mit Öl und Salz bei 200 °C 35 Minuten backen.", "Quark mit Kräutern, etwas Wasser, Salz und Pfeffer glatt rühren.", "Mit Gurkenscheiben servieren."] },
    { id: "kabeljau", n: "Kabeljau mit Kartoffeln und Erbsen", m: "m a", t: 25, k: "hausmannskost", g: "kraft beweglich", z: [["kabeljau", 180], ["kartoffeln", 300], ["erbsen", 120], ["butter", 10], ["zitrone", 20], ["salz", 1]],
      s: ["Kartoffeln in Salzwasser 20 Minuten kochen.", "Fisch salzen und in der Hälfte der Butter je Seite 3 bis 4 Minuten braten.", "Erbsen in der restlichen Butter erwärmen. Mit Zitrone servieren."] },
    { id: "hackpfanne", n: "Süßkartoffel-Hack-Pfanne", m: "m a", t: 25, k: "hausmannskost", g: "kraft prep", z: [["hack", 130], ["suesskartoffel", 250], ["zucchini", 150], ["zwiebel", 50], ["paprika", 100], ["olivenoel", 5], ["salz", 1]],
      s: ["Süßkartoffel klein würfeln und im Öl 10 Minuten braten.", "Hack dazu und krümelig braten.", "Zwiebel, Paprika und Zucchini 6 Minuten mitbraten, würzen."] },
    { id: "tofupfanne", n: "Tofu-Gemüse-Pfanne mit Reis", m: "m a", t: 25, k: "asiatisch", g: "beweglich prep", z: [["tofu", 200], ["reis", 70], ["brokkoli", 150], ["paprika", 100], ["sojasosse", 15], ["ingwer", 10], ["olivenoel", 10]],
      s: ["Reis kochen.", "Tofu würfeln und im Öl rundum knusprig braten.", "Gemüse und Ingwer 5 Minuten mitbraten, mit Sojasoße ablöschen."] },
    { id: "buddha", n: "Buddha-Bowl mit Süßkartoffel (vegan)", m: "m a", t: 30, k: "mediterran", g: "beweglich ausdauer", z: [["quinoa", 60], ["kichererbsen", 120], ["suesskartoffel", 150], ["spinat", 50], ["avocado", 80], ["hummus", 40], ["zitrone", 20]],
      s: ["Süßkartoffel und Kichererbsen mit Gewürzen bei 200 °C 20 Minuten rösten.", "Quinoa kochen.", "Alles mit Spinat und Avocado anrichten, Hummus und Zitrone darüber."] },
    { id: "couscoushuhn", n: "Couscous mit Hähnchen und Gemüse", m: "m a", t: 20, k: "orientalisch", g: "kraft ausdauer", z: [["couscous", 70], ["haehnchen", 130], ["zucchini", 150], ["paprika", 100], ["olivenoel", 10], ["gewuerze", 2], ["kraeuter", 5]],
      s: ["Couscous mit kochendem Wasser übergießen und 5 Minuten quellen lassen.", "Hähnchen und Gemüse mit Gewürzen im Öl braten.", "Mit Couscous und Kräutern mischen."] },
    { id: "omelett", n: "Gemüse-Omelett mit Feta", m: "f a", t: 15, k: "mediterran", g: "kraft", z: [["ei", 180], ["paprika", 80], ["spinat", 50], ["champignons", 80], ["feta", 40], ["olivenoel", 5], ["vollkornbrot", 50]],
      s: ["Gemüse klein schneiden und im Öl 4 Minuten braten.", "Verquirlte Eier darüber gießen, Feta darüber bröseln.", "Bei kleiner Hitze mit Deckel stocken lassen. Mit Brot essen."] },
    { id: "suppe", n: "Hähnchen-Gemüse-Suppe", m: "m a", t: 35, k: "hausmannskost", g: "beweglich prep", z: [["haehnchen", 120], ["kartoffeln", 150], ["moehre", 100], ["zucchini", 100], ["zwiebel", 50], ["bruehe", 5], ["kraeuter", 5]],
      s: ["Gemüse und Kartoffeln würfeln.", "Mit Brühe und 500 ml Wasser aufkochen.", "Hähnchen in Stücken dazugeben, 20 Minuten leise köcheln lassen.", "Mit Kräutern abschmecken."] },
    { id: "kartoffelcurry", n: "Kartoffel-Kichererbsen-Curry (vegan)", m: "m a", t: 30, k: "indisch", g: "ausdauer beweglich prep", z: [["kartoffeln", 250], ["kichererbsen", 120], ["spinat", 100], ["tomatendose", 150], ["kokosmilch", 60], ["zwiebel", 50], ["gewuerze", 3], ["ingwer", 5]],
      s: ["Zwiebel und Ingwer in etwas Wasser andünsten, Gewürze kurz mitrösten.", "Kartoffelwürfel, Tomaten, Kokosmilch und 100 ml Wasser dazu.", "20 Minuten köcheln, Kichererbsen und Spinat unterrühren."] },
    { id: "poke", n: "Lachs-Bowl nach Poke-Art", m: "m a", t: 20, k: "asiatisch", g: "beweglich kraft", z: [["lachs", 120], ["reis", 80], ["gurke", 100], ["avocado", 60], ["sojasosse", 10], ["fruehlingszwiebel", 20]],
      s: ["Reis kochen und etwas abkühlen lassen.", "Lachs braten oder sehr frisch roh in Würfel schneiden.", "Mit Gurke, Avocado und Frühlingszwiebeln auf dem Reis anrichten, Sojasoße darüber."] },
    { id: "quarkbeeren", n: "Magerquark mit Beeren", m: "s", t: 3, k: "klassisch", g: "kraft", z: [["magerquark", 250], ["beeren", 100]],
      s: ["Quark mit etwas Wasser cremig rühren.", "Beeren dazugeben."] },
    { id: "apfelerdnuss", n: "Apfel mit Erdnussbutter", m: "s", t: 2, k: "klassisch", g: "ausdauer", z: [["apfel", 150], ["erdnussbutter", 20]],
      s: ["Apfel in Spalten schneiden und in Erdnussbutter dippen."] },
    { id: "nussapfel", n: "Apfel und Mandeln", m: "s", t: 1, k: "klassisch", g: "beweglich", z: [["apfel", 150], ["mandeln", 25]],
      s: ["Einfach so, gut für unterwegs."] },
    { id: "shake", n: "Protein-Shake mit Banane", m: "s", t: 3, k: "klassisch", g: "kraft", z: [["milch", 300], ["proteinmolke", 30], ["banane", 120]],
      s: ["Alles im Mixer oder Shaker mischen.", "Am besten nach dem Krafttraining."] },
    { id: "hummuswaffel", n: "Reiswaffeln mit Hummus und Gurke", m: "s", t: 3, k: "orientalisch", g: "beweglich", z: [["reiswaffeln", 24], ["hummus", 50], ["gurke", 100]],
      s: ["Hummus auf die Reiswaffeln streichen.", "Mit Gurkenscheiben belegen."] },
    { id: "sticks", n: "Gemüsesticks mit Kürbiskernen", m: "s", t: 5, k: "klassisch", g: "beweglich", z: [["moehre", 150], ["paprika", 100], ["kuerbiskerne", 20]],
      s: ["Möhre und Paprika in Sticks schneiden.", "Mit Kürbiskernen knabbern."] },
    { id: "hkTomate", n: "Hüttenkäse mit Tomate und Kräutern", m: "s a", t: 3, k: "klassisch", g: "kraft", z: [["huettenkaese", 200], ["tomate", 150], ["kraeuter", 5], ["salz", 1]],
      s: ["Tomate würfeln, mit Hüttenkäse und Kräutern mischen.", "Salzen und pfeffern."] },
    { id: "prerun", n: "Banane und Reiswaffeln vor dem Training", m: "s", t: 1, k: "klassisch", g: "ausdauer", z: [["banane", 120], ["reiswaffeln", 16], ["honig", 10]],
      s: ["30 bis 60 Minuten vor dem Laufen oder Judo essen.", "Leicht verdaulich und schnelle Energie."] },
    /* Rezepte des fertigen Plans (VORLAGEN), günstig, höchstens etwa 15 Minuten Arbeit */
    { id: "dpfrueh", n: "Haferflocken mit Milch, Banane, Erdnussbutter und 2 Eiern", m: "f", t: 10, k: "klassisch", g: "kraft ausdauer", z: [["haferflocken", 100], ["milch", 300], ["banane", 120], ["erdnussbutter", 15], ["ei", 120]],
      s: ["Haferflocken mit der Milch 2 Minuten in der Mikrowelle oder im Topf erhitzen.", "Banane hineinschneiden, 1 EL Erdnussbutter darauf.", "Eier kochen (8 Minuten) oder als Rührei braten. Tipp: 6 Eier auf einmal kochen, sie halten im Kühlschrank 5 Tage."] },
    { id: "dpsnack", n: "Quark mit Obst und Brot, Skyr nach dem Training", m: "s", t: 5, k: "klassisch", g: "kraft", z: [["magerquark", 250], ["apfel", 150], ["vollkornbrot", 100], ["skyr", 150]],
      s: ["Nachmittags: 250 g Magerquark mit etwas Wasser cremig rühren, Apfel klein schneiden und unterrühren.", "Dazu 2 Scheiben Vollkornbrot.", "Nach dem Training: 150 g Skyr. Statt Skyr geht auch ein Whey-Shake (30 g Pulver in Wasser)."] },
    { id: "dpsnackruhe", n: "Quark mit Beeren und Brot", m: "s", t: 5, k: "klassisch", g: "kraft beweglich", z: [["magerquark", 250], ["beeren", 150], ["vollkornbrot", 100]],
      s: ["Beeren in der Mikrowelle 1 Minute antauen.", "Mit 250 g Magerquark verrühren.", "Dazu 2 Scheiben Vollkornbrot."] },
    { id: "dpthunnudeln", n: "Nudeln mit Thunfisch-Tomatensoße", m: "m a", t: 15, k: "italienisch", g: "kraft ausdauer", z: [["nudeln", 125], ["thunfisch", 110], ["passiert", 250], ["zwiebel", 50], ["olivenoel", 10], ["gewuerzmix", 2]],
      s: ["Nudeln nach Packung kochen.", "Zwiebel würfeln und im Öl 2 Minuten anbraten.", "Passierte Tomaten dazu, mit Salz, Pfeffer und Kräutern 5 Minuten köcheln.", "Abgetropften Thunfisch unterrühren, kurz erhitzen, mit den Nudeln mischen."] },
    { id: "dphaehnchenpfanne", n: "Hähnchen-Gemüse-Pfanne mit Reis (Air Fryer)", m: "m a", t: 15, k: "klassisch", g: "kraft prep", z: [["haehnchen", 110], ["reis", 100], ["tkgemuese", 250], ["olivenoel", 10], ["gewuerzmix", 2]],
      s: ["Reis kochen oder vorgekochten Reis in der Mikrowelle erwärmen.", "Hähnchen in Stücke schneiden, mit 1 TL Öl und Paprika würzen, im Air Fryer bei 200 °C 12 Minuten garen, nach der Hälfte schütteln.", "Gleichzeitig das TK-Gemüse mit dem restlichen Öl in der Pfanne 8 Minuten braten.", "Alles mischen und salzen."] },
    { id: "dpkantine", n: "Kantine", m: "m", t: 0, k: "klassisch", g: "", nr: 1, z: [], fix: { kcal: 800, p: 35, k: 90, f: 30 },
      s: ["Am besten: eine Portion Fleisch, Fisch oder Ei, eine große Beilage (Reis, Kartoffeln, Nudeln) und Gemüse oder Salat.", "Frittiertes und Sahnesoßen eher selten, dafür gern einen Nachschlag Beilage.", "Die Nährwerte sind ein Schätzwert für ein normales Kantinenessen."] },
    { id: "dpbrotei", n: "Vollkornbrot mit Frischkäse, 3 Eiern und Salat", m: "a f", t: 10, k: "klassisch", g: "kraft", z: [["vollkornbrot", 100], ["frischkaese", 50], ["ei", 180], ["salat", 100], ["tomate", 100], ["olivenoel", 5]],
      s: ["Eier kochen (8 Minuten) oder als Rührei braten.", "Salat und Tomate schneiden, mit Öl, Salz und Pfeffer anmachen.", "Brot mit Frischkäse bestreichen."] },
    { id: "dplinsenreis", n: "Linsen-Reis-Pfanne mit Ei", m: "m a", t: 15, k: "klassisch", g: "ausdauer prep", z: [["linsen", 60], ["reis", 70], ["tkgemuese", 200], ["ei", 60], ["olivenoel", 10], ["gewuerzmix", 2]],
      s: ["Rote Linsen in Salzwasser 10 Minuten kochen und abgießen.", "Inzwischen TK-Gemüse im Öl 6 Minuten braten, vorgekochten Reis dazu.", "Linsen unterheben, mit Curry, Salz und Pfeffer würzen.", "Ein Spiegelei dazu braten."] },
    { id: "dpreishuhn", n: "Reis mit Hähnchen und TK-Gemüse", m: "m a", t: 15, k: "klassisch", g: "kraft prep", z: [["reis", 100], ["haehnchen", 110], ["tkgemuese", 250], ["olivenoel", 10], ["gewuerzmix", 2]],
      s: ["Reis kochen oder vorgekochten Reis erwärmen.", "Hähnchen würzen und im Air Fryer bei 200 °C 12 Minuten garen.", "TK-Gemüse in der Mikrowelle 6 bis 8 Minuten garen oder in der Pfanne braten.", "Mit Öl, Salz und Gewürzen anrichten. Gut zum Mitnehmen."] },
    { id: "dpthungemuese", n: "Nudeln mit Thunfisch und Gemüse", m: "m a", t: 15, k: "italienisch", g: "kraft ausdauer", z: [["nudeln", 125], ["thunfisch", 110], ["tkgemuese", 200], ["passiert", 200], ["olivenoel", 10], ["gewuerzmix", 2]],
      s: ["Nudeln kochen, TK-Gemüse die letzten 4 Minuten mit ins Wasser geben.", "Passierte Tomaten mit Öl, Salz und Kräutern erhitzen, Thunfisch unterrühren.", "Nudeln und Gemüse abgießen und mit der Soße mischen."] },
    { id: "dpkartoffelquark", n: "Kartoffeln mit Kräuterquark und Eiern", m: "m a", t: 15, k: "hausmannskost", g: "kraft", z: [["kartoffeln", 400], ["magerquark", 150], ["ei", 120], ["olivenoel", 10], ["gewuerzmix", 2]],
      s: ["Kartoffeln halbieren und in der Mikrowelle mit etwas Wasser abgedeckt 8 bis 10 Minuten garen, oder 15 Minuten im Air Fryer bei 200 °C.", "Eier 8 Minuten kochen.", "Quark mit Kräutern, Öl, Salz und etwas Wasser glatt rühren."] },
    { id: "dpschenkel", n: "Hähnchenschenkel aus dem Air Fryer mit Reis und Salat", m: "a m", t: 15, k: "hausmannskost", g: "kraft", z: [["schenkel", 300], ["reis", 90], ["salat", 100], ["tomate", 100], ["olivenoel", 5], ["gewuerzmix", 2]],
      s: ["Schenkel mit Paprika, Salz und Pfeffer einreiben.", "Im Air Fryer bei 190 °C 25 Minuten garen (Hautseite nach oben), ohne dass du etwas tun musst.", "Inzwischen Reis kochen und Salat mit Öl anmachen."] }
  ];

  /* ---------- Fertige Pläne ----------
     Feste Pläne für bestimmte Tage. tage: je Tag Rezept-Id pro Mahlzeit (Portion 1). */
  var VORLAGEN = [
    { id: "dez26a", n: "Muskelaufbau: Di 15.12. bis Sa 19.12.", start: "2026-12-15", kcal: 2800, protein: 170,
      text: "Für Gewicht halten (73–74 kg) und Muskelaufbau, mit genug Kohlenhydraten für Judo, Kraft und Laufen. Mittwoch und Donnerstag isst du mittags in der Kantine.",
      tipp: "Vorkochen spart Zeit: Reis für 2 bis 3 Tage auf einmal kochen (hält im Kühlschrank 3 Tage) und 6 Eier hart kochen. Einkauf für die 5 Tage geschätzt 45–55 €.",
      tage: [
        { f: "dpfrueh", m: "dpthunnudeln", s: "dpsnack", a: "dphaehnchenpfanne" },
        { f: "dpfrueh", m: "dpkantine", s: "dpsnack", a: "dpbrotei" },
        { f: "dpfrueh", m: "dpkantine", s: "dpsnack", a: "dplinsenreis" },
        { f: "dpfrueh", m: "dpreishuhn", s: "dpsnack", a: "dpthungemuese" },
        { f: "dpfrueh", m: "dpkartoffelquark", s: "dpsnackruhe", a: "dpschenkel" }
      ] }
  ];
  function vorlageEnde(v) { return addTage(v.start, v.tage.length - 1); }
  function vorlageOffen() {
    var d = heute();
    return VORLAGEN.filter(function (v) { return d <= vorlageEnde(v) && !(D.wp && D.wp.vl === v.id); })[0] || null;
  }
  function vorlageAktiv() {
    if (!D.wp || !D.wp.vl) return null;
    return VORLAGEN.filter(function (v) { return v.id === D.wp.vl; })[0] || null;
  }
  function vorlageSchnitt(v) {
    var s = { kcal: 0, p: 0, k: 0, f: 0 };
    v.tage.forEach(function (t) { Object.keys(t).forEach(function (m) { var r = rezept(t[m]); if (!r) return; var n = naehr(r, 1); s.kcal += n.kcal; s.p += n.p; s.k += n.k; s.f += n.f; }); });
    Object.keys(s).forEach(function (k) { s[k] = Math.round(s[k] / v.tage.length); });
    return s;
  }
  function vorlageUebernehmen(v) {
    D.wp = { start: v.start, seed: 0, ek: false, dyn: true, wk: {}, vl: v.id, tage: v.tage.map(function (t) { var d = {}; Object.keys(t).forEach(function (m) { d[m] = { r: t[m], x: 1 }; }); return d; }) };
    if (!D.p.kcal) D.p.kcal = v.kcal;
    if (!D.p.protein) D.p.protein = v.protein;
  }

  /* ---------- Allergien, Unverträglichkeiten, Ernährungsform ----------
     w: Schlüsselwörter (Regex-Teile, kleingeschrieben), x: Ausnahmen, die vorher aus dem Text entfernt werden */
  var NB = "(^|[^a-zäöüß])";
  var MILCH_W = ["milch", "käse", "kaese", "quark", "joghurt", "jogurt", "sahne", "butter", "rahm", "mozzarella", "parmesan", "feta", "skyr", "kefir", "molke", "whey", "ghee", "schmand", "mascarpone", "ricotta", "pesto", "laktose", "lactose", "kasein"];
  var MILCH_X = ["kokosmilch", "mandelmilch", "hafermilch", "sojamilch", "reismilch", "erdnussbutter", "mandelbutter", "nussbutter", "kakaobutter", "sojajoghurt", "kokosjoghurt", "haferjoghurt", "erdnusskäse"];
  var FISCH_W = ["fisch", "lachs", "thunfisch", "kabeljau", "forelle", "hering", "makrele", "sardine", "sardelle", "anchovi", "seelachs", "dorsch", "scholle", "zander", "barsch", "tilapia", "pangasius", "worcester", "kaviar", "surimi", "currypaste", "bonito", "dashi"];
  var KREBS_W = ["garnele", "shrimp", "krabbe", "hummer", "languste", "krebs", "scampi", "gambas", "currypaste", "krill", "crevette"];
  var WEICH_W = ["muschel", "tintenfisch", "calamar", "oktopus", "krake", "schnecke", "auster", "sepia"];
  var EI_W = [NB + "eier?($|[^a-zäöüß])", "eigelb", "eiweiß", "eiklar", "rührei", "spiegelei", "omelett", "mayo", "eiernudel", "spätzle", "baiser", "hühnerei", "frühstücksei"];
  var ALLERG = [
    { id: "gluten", n: "Gluten", d: "Weizen, Dinkel, Roggen, Gerste, Hafer", w: ["weizen", "dinkel", "roggen", "gerste", "hafer", "grünkern", "emmer", "kamut", "einkorn", "couscous", "bulgur", "seitan", "mehl", "nudel", "pasta", "spaghetti", "penne", "lasagne", "brot", "brötchen", "toast", "tortilla", "wrap", "pizza", "grieß", "panko", "paniert", "semmel", "knödel", "spätzle", "croissant", "müsli", "granola", "keks", "kuchen", "sojasoße", "sojasauce", "bier", "malz", "gnocchi", "teig"],
      frei: ["glutenfrei"], x: ["reismehl", "maismehl", "mandelmehl", "kichererbsenmehl", "kokosmehl", "buchweizen", "reisnudel", "glasnudel", "maistortilla", "maiswrap"] },
    { id: "krebstiere", n: "Krebstiere", d: "Garnelen, Krabben, Hummer", w: KREBS_W },
    { id: "eier", n: "Eier", d: "auch Mayonnaise, Eiernudeln", w: EI_W },
    { id: "fisch", n: "Fisch", d: "auch Fischsoße, Worcestersoße", w: FISCH_W },
    { id: "erdnuesse", n: "Erdnüsse", d: "auch Erdnussbutter", w: ["erdnuss", "erdnüss", "peanut"] },
    { id: "soja", n: "Soja", d: "Tofu, Sojasoße, Edamame, Miso", w: ["soja", "tofu", "tempeh", "edamame", "miso", "tamari"] },
    { id: "milch", n: "Milch", d: "Milcheiweiß, Käse, Quark, Joghurt", w: MILCH_W, x: MILCH_X },
    { id: "schalen", n: "Schalenfrüchte", d: "Mandeln, Haselnüsse, Walnüsse, Cashews …", w: ["mandel", "haselnuss", "haselnüss", "walnuss", "walnüss", "cashew", "pistazie", "pekan", "macadamia", "paranuss", "paranüss", "marzipan", "nougat", "krokant", "pesto", "nuss", "nüss"],
      x: ["muskatnuss", "kokosnuss", "kokosnüss", "erdnuss", "erdnüss"] },
    { id: "sellerie", n: "Sellerie", d: "auch Brühe und Suppengrün", w: ["sellerie", "brühe", "bruehe", "bouillon", "suppengrün", "fond"] },
    { id: "senf", n: "Senf", d: "", w: ["senf", "dijon"] },
    { id: "sesam", n: "Sesam", d: "auch Tahin und Hummus", w: ["sesam", "tahin", "hummus", "gomasio"] },
    { id: "sulfite", n: "Sulfite", d: "Wein, Essig, Trockenobst", w: ["wein", "balsamico", "essig", "sekt", "rosine", "trockenobst", "getrocknete", "dörr"] },
    { id: "lupinen", n: "Lupinen", d: "", w: ["lupine"] },
    { id: "weichtiere", n: "Weichtiere", d: "Muscheln, Tintenfisch", w: WEICH_W }
  ];
  var UNVER = [
    { id: "laktose", n: "Laktose", d: "Milchzucker, laktosefreie Produkte sind erlaubt", w: MILCH_W, x: MILCH_X, frei: ["laktosefrei", "lactosefrei"] },
    { id: "fruktose", n: "Fruktose", d: "Honig, Äpfel, Birnen, Trockenobst", w: ["honig", "apfel", "äpfel", "birne", "mango", "traube", "agave", "dattel", "rosine", "trockenobst", "wassermelone", "fruchtsaft", "sirup"] },
    { id: "histamin", n: "Histamin", d: "Tomaten, Spinat, Avocado, gereifter Käse, Fischkonserven", w: ["tomate", "spinat", "avocado", "sauerkraut", "salami", "parmesan", "gouda", "emmentaler", "bergkäse", "gereift", "thunfisch", "makrele", "sardine", "hering", "sardelle", "rohschinken", "essig", "wein", "sojasoße", "sojasauce", "miso", "aubergine", "erdbeer", "walnuss", "walnüss", "cashew", "schokolade", "kakao", "hefeextrakt", "geräuchert", "räucher"] }
  ];
  var FLEISCH_W = ["hähnchen", "haehnchen", "huhn", "hühner", "pute", "rind", "schwein", "hack", "speck", "schinken", "salami", "wurst", "lamm", "ente", "fleisch", "chorizo", "bacon", "steak", "gyros", "döner", "kassler", "leber", "gelatine", "würstchen", "frikadelle", "hähnchenbrust", "chicken", "beef"];
  var FORMEN = [["alles", "Ich esse alles"], ["pescetarisch", "Pescetarisch (Fisch, kein Fleisch)"], ["vegetarisch", "Vegetarisch"], ["vegan", "Vegan"]];
  function rx(list, x, frei) { return { re: new RegExp(list.join("|")), x: x || [], frei: frei || [] }; }
  var RX = {};
  ALLERG.concat(UNVER).forEach(function (a) { RX[a.id] = rx(a.w, a.x, a.frei); });
  var RX_FLEISCH = rx(FLEISCH_W, ["hühnerei", "hühnereier", "entenei"]);
  var RX_FISCH = rx(FISCH_W.concat(KREBS_W, WEICH_W));
  var RX_TIER = rx(MILCH_W.concat(EI_W, ["honig", "gelatine"]), MILCH_X);
  function trifft(r, text) {
    var t = " " + String(text || "").toLowerCase() + " ";
    /* „glutenfrei“ / „laktosefrei“ gibt den ganzen Artikel frei */
    if (r.frei.some(function (f) { return t.indexOf(f) >= 0; })) return false;
    r.x.forEach(function (x) { t = t.split(x).join(" "); });
    return r.re.test(t);
  }

  /* ---------- Hilfen ---------- */
  function esc(s) { return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;"); }
  function pad(n) { return (n < 10 ? "0" : "") + n; }
  function isoOf(d) { return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()); }
  function heute() { return isoOf(new Date()); }
  function addTage(iso, n) { var p = iso.split("-"); return isoOf(new Date(+p[0], +p[1] - 1, +p[2] + n)); }
  function tageZwischen(a, b) { var pa = a.split("-"), pb = b.split("-"); return Math.round((Date.UTC(+pb[0], +pb[1] - 1, +pb[2]) - Date.UTC(+pa[0], +pa[1] - 1, +pa[2])) / 864e5); }
  var WT = ["So", "Mo", "Di", "Mi", "Do", "Fr", "Sa"];
  function datLang(iso) { var p = iso.split("-"), d = new Date(+p[0], +p[1] - 1, +p[2]); return WT[d.getDay()] + ", " + d.getDate() + "." + (d.getMonth() + 1) + "."; }
  function datKurz(iso) { var p = iso.split("-"); return (+p[2]) + "." + (+p[1]) + "."; }
  function isIso(s) { return typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s); }
  function str(v, n) { return String(v == null ? "" : v).replace(/[<>]/g, "").replace(/\s+/g, " ").trim().slice(0, n); }
  function num(v, a, b) { var x = parseFloat(String(v == null ? "" : v).replace(",", ".")); return isFinite(x) && x >= a && x <= b ? x : null; }
  function zahl(x, d) { return (Math.round(x * Math.pow(10, d || 0)) / Math.pow(10, d || 0)).toLocaleString("de-DE"); }
  function uid(p) { return p + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
  function say(t) { var el = document.getElementById("sync"); if (el) { el.textContent = t; clearTimeout(say.t); say.t = setTimeout(function () { if (el.textContent === t) el.textContent = ""; }, 4000); } }
  function buzz(p) { try { if (navigator.vibrate) navigator.vibrate(p); } catch (e) {} }
  function rnd(seed) { return function () { seed |= 0; seed = seed + 0x6D2B79F5 | 0; var t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

  var MAHL = [["f", "Frühstück", 0.25], ["m", "Mittagessen", 0.35], ["a", "Abendessen", 0.3], ["s", "Snack", 0.1]];
  var MAHL_N = { f: "Frühstück", m: "Mittagessen", a: "Abendessen", s: "Snack" };
  var MAHL_COACH = { fruehstueck: "f", "frühstück": "f", mittag: "m", mittagessen: "m", abend: "a", abendessen: "a", snack: "s" };
  var AKT = [["wenig", 1.4, "Wenig Bewegung", "Bürojob, 1–2 Einheiten pro Woche"], ["mittel", 1.6, "Mittel", "3–4 Einheiten pro Woche"], ["viel", 1.8, "Viel", "5–6 Einheiten oder körperliche Arbeit"], ["sehr", 2.0, "Sehr viel", "täglich hart oder zweimal am Tag"]];
  var ZIELE = [["abnehmen", "Abnehmen"], ["halten", "Gewicht halten"], ["zunehmen", "Zunehmen (Muskeln)"]];
  var FOKUS = [["kraft", "Kraft und Muskelaufbau"], ["ausdauer", "Ausdauer (Laufen)"], ["kampf", "Kampfsport (Judo)"], ["beweglich", "Beweglichkeit und Erholung"], ["allgemein", "Allgemein fit und gesund"]];
  var KUECHE = [["klassisch", "Schnell und einfach"], ["hausmannskost", "Hausmannskost"], ["mediterran", "Mediterran"], ["italienisch", "Italienisch"], ["asiatisch", "Asiatisch"], ["indisch", "Indisch"], ["mexikanisch", "Mexikanisch"], ["orientalisch", "Orientalisch"]];
  var EIWEISS = { kraft: 2.0, kampf: 1.8, ausdauer: 1.5, beweglich: 1.4, allgemein: 1.4 };
  var TIPPS = {
    kraft: ["Verteile dein Eiweiß auf 3–5 Mahlzeiten mit je 25–40 g. Das nutzt dein Körper besser als eine große Portion.", "Nach dem Krafttraining: Eiweiß und Kohlenhydrate innerhalb von zwei Stunden, z. B. Quark mit Obst oder ein Shake mit Banane.", "Kreatin ist das am besten untersuchte Mittel für mehr Kraft. 3–5 g am Tag reichen, frag bei Vorerkrankungen vorher deine Ärztin."],
    ausdauer: ["Vor langen Läufen 2–3 Stunden vorher eine kohlenhydratreiche Mahlzeit, kurz vorher eher eine Banane.", "Bei Läufen über 75 Minuten: unterwegs 30–60 g Kohlenhydrate pro Stunde, z. B. Gel oder Banane.", "Nach dem Laufen Speicher auffüllen: Reis, Kartoffeln oder Nudeln plus eine Portion Eiweiß."],
    kampf: ["Vor dem Judo leicht essen: 1–2 Stunden vorher etwas Kleines mit Kohlenhydraten, nichts Schweres.", "Trinke vor dem Training 300–500 ml. Im Gi schwitzt du mehr, als du denkst.", "Gewicht für einen Wettkampf machen? Langsam über Wochen, nicht in den letzten Tagen durch Hungern und Entwässern."],
    beweglich: ["Omega-3 aus Lachs, Walnüssen oder Leinöl unterstützt die Erholung.", "Viel buntes Gemüse liefert Stoffe gegen Entzündungen. Ziel: fünf Hände voll Obst und Gemüse am Tag.", "Gut erholt dehnt sich besser: Ausreichend Wasser und Schlaf machen Muskeln geschmeidiger."],
    allgemein: ["Ein halber Teller Gemüse, ein Viertel Eiweiß, ein Viertel Beilage: so einfach geht ein ausgewogenes Essen.", "Wasser vor jeder Mahlzeit hilft, genug zu trinken, und macht satter.", "Plane einmal pro Woche: Wochenplan erstellen, alles auf den Einkaufszettel, einmal einkaufen."]
  };

  /* ---------- Daten ---------- */
  var D = null, raw = null;
  function fresh() {
    return { v: 1, t: 0, p: { sex: "", alter: null, cm: null, akt: "mittel", ziel: "halten", tempo: 0.5, fokus: "kraft", zielkg: null, form: "alles", allerg: [], unver: [], nicht: "", gern: "", kueche: [], schnell: false, mahl: ["f", "m", "a", "s"], kcal: null, protein: null, geraete: [] },
      gew: [], log: [], wa: {}, ek: [], fav: [], eig: [], wp: null, vr: [] };
  }
  function arr(a) { return Array.isArray(a) ? a : []; }
  function ids(a, ok) { var s = {}; return arr(a).filter(function (x) { return typeof x === "string" && ok(x) && !s[x] && (s[x] = 1); }); }
  function clean(o) {
    if (!o || typeof o !== "object") return null;
    var f = fresh(), p = o.p && typeof o.p === "object" ? o.p : {};
    var known = {}; ALLERG.forEach(function (a) { known[a.id] = 1; }); var known2 = {}; UNVER.forEach(function (a) { known2[a.id] = 1; });
    /* Unbekannte Felder bleiben erhalten */
    Object.keys(p).forEach(function (k) { f.p[k] = p[k]; });
    f.p.sex = p.sex === "m" || p.sex === "w" ? p.sex : "";
    f.p.alter = num(p.alter, 10, 110); f.p.cm = num(p.cm, 100, 250); f.p.zielkg = num(p.zielkg, 30, 300);
    f.p.akt = AKT.some(function (a) { return a[0] === p.akt; }) ? p.akt : "mittel";
    f.p.ziel = ZIELE.some(function (a) { return a[0] === p.ziel; }) ? p.ziel : "halten";
    f.p.tempo = [0.25, 0.5, 0.75].indexOf(p.tempo) >= 0 ? p.tempo : 0.5;
    f.p.fokus = FOKUS.some(function (a) { return a[0] === p.fokus; }) ? p.fokus : "kraft";
    f.p.form = FORMEN.some(function (a) { return a[0] === p.form; }) ? p.form : "alles";
    f.p.allerg = ids(p.allerg, function (x) { return known[x]; });
    f.p.unver = ids(p.unver, function (x) { return known2[x]; });
    f.p.kueche = ids(p.kueche, function (x) { return KUECHE.some(function (k) { return k[0] === x; }); });
    f.p.mahl = Array.isArray(p.mahl) ? ids(p.mahl, function (x) { return !!MAHL_N[x]; }) : ["f", "m", "a", "s"];
    f.p.geraete = ids(p.geraete, function (x) { return GERAETE.some(function (g) { return g[0] === x; }); });
    f.p.nicht = str(p.nicht, 300); f.p.gern = str(p.gern, 300); f.p.schnell = !!p.schnell;
    f.p.kcal = num(p.kcal, 1000, 6000); f.p.protein = num(p.protein, 30, 400);
    Object.keys(o).forEach(function (k) { if (!(k in f)) f[k] = o[k]; });
    f.t = typeof o.t === "number" ? o.t : 0;
    var seen = {};
    f.gew = arr(o.gew).filter(function (g) { return g && isIso(g.d) && num(g.kg, 20, 400) != null && !seen[g.d] && (seen[g.d] = 1); }).map(function (g) { return { d: g.d, kg: Math.round(g.kg * 10) / 10 }; }).sort(function (a, b) { return a.d < b.d ? -1 : 1; }).slice(-1500);
    f.log = arr(o.log).filter(function (e) { return e && isIso(e.d) && MAHL_N[e.m]; }).map(function (e) {
      var c = { id: typeof e.id === "string" ? e.id.slice(0, 30) : uid("l"), d: e.d, m: e.m, n: str(e.n, 80) || "Mahlzeit", kcal: Math.round(num(e.kcal, 0, 10000) || 0), p: num(e.p, 0, 1000) || 0, k: num(e.k, 0, 2000) || 0, f: num(e.f, 0, 1000) || 0 };
      if (typeof e.r === "string") { c.r = e.r.slice(0, 30); c.x = num(e.x, 0.25, 10) || 1; }
      /* q: Herkunft „foto“ (Essen fotografiert) oder „packung“ (Verpackung fotografiert), Werte sind geschätzt bzw. abgelesen */
      if (e.q === "foto" || e.q === "packung") c.q = e.q;
      /* vb: was beim Abhaken aus dem Vorrat genommen wurde [Schlüssel, Menge, Name, Einheit, Ort] */
      if (Array.isArray(e.vb)) c.vb = e.vb.slice(0, 60).filter(function (v) { return Array.isArray(v) && typeof v[0] === "string" && num(v[1], 0, 100000) != null; }).map(function (v) { return [v[0].slice(0, 90), +v[1], str(v[2], 80), v[3] === "ml" ? "ml" : "g", ORTE.some(function (o) { return o[0] === v[4]; }) ? v[4] : "vorrat"]; });
      return c;
    }).slice(-3000);
    f.wa = {}; if (o.wa && typeof o.wa === "object") Object.keys(o.wa).forEach(function (k) { var v = num(o.wa[k], 0, 20000); if (isIso(k) && v != null) f.wa[k] = Math.round(v); });
    f.ek = arr(o.ek).filter(function (e) { return e && typeof e.n === "string" && e.n.trim(); }).slice(0, 300).map(function (e) {
      return { id: typeof e.id === "string" ? e.id.slice(0, 30) : uid("e"), n: str(e.n, 80), z: typeof e.z === "string" && Z[e.z] ? e.z : "", g: num(e.g, 0, 100000), u: e.u === "ml" || e.u === "g" ? e.u : "", mt: str(e.mt, 30), k: KAT[e.k] ? e.k : "so", ok: !!e.ok };
    });
    f.fav = ids(o.fav, function () { return true; }).slice(0, 200);
    f.eig = arr(o.eig).map(cleanEig).filter(Boolean).slice(0, 80);
    f.vr = arr(o.vr).filter(function (e) { return e && typeof e.n === "string" && e.n.trim(); }).slice(0, 400).map(function (e) {
      return { id: typeof e.id === "string" ? e.id.slice(0, 30) : uid("v"), n: str(e.n, 80), z: typeof e.z === "string" && Z[e.z] ? e.z : "", g: num(e.g, 0, 100000), u: e.u === "ml" ? "ml" : "g", mt: str(e.mt, 30), ort: ORTE.some(function (x) { return x[0] === e.ort; }) ? e.ort : "vorrat", ab: isIso(e.ab) ? e.ab : "", nw: nw100(e.nw) };
    });
    var wk = {}; if (o.wp && o.wp.wk && typeof o.wp.wk === "object") Object.keys(o.wp.wk).slice(0, 300).forEach(function (k) { if (o.wp.wk[k]) wk[k.slice(0, 90)] = 1; });
    f.wp = o.wp && isIso(o.wp.start) && Array.isArray(o.wp.tage) ? { start: o.wp.start, seed: o.wp.seed | 0, ek: !!o.wp.ek, dyn: !!o.wp.dyn, wk: wk, vl: typeof o.wp.vl === "string" ? o.wp.vl.slice(0, 30) : "", tage: o.wp.tage.slice(0, 7).map(function (t) {
      var d = {}; MAHL.forEach(function (m) { var e = t && t[m[0]]; if (e && typeof e.r === "string") d[m[0]] = { r: e.r, x: num(e.x, 0.25, 4) || 1 }; }); return d;
    }) } : null;
    return f;
  }
  /* Nährwerte je 100 g/ml (z. B. von einer fotografierten Verpackung), sonst undefined */
  function nw100(o) {
    if (!o || typeof o !== "object") return undefined;
    var kc = num(o.kcal, 0, 950); if (!kc) return undefined;
    return { kcal: Math.round(kc), p: num(o.p, 0, 100) || 0, k: num(o.k, 0, 100) || 0, f: num(o.f, 0, 100) || 0 };
  }
  function cleanEig(r) {
    if (!r || typeof r !== "object") return null;
    var n = str(r.n, 60); if (!n) return null;
    var nw = r.nw || {};
    var m = String(r.m || "").split(" ").filter(function (x) { return MAHL_N[x]; }).join(" ") || "m a";
    var ge = String(r.ge || "").split(" ").map(function (grp) { return grp.split("|").filter(function (x) { return GERAETE.some(function (g) { return g[0] === x; }); }).join("|"); }).filter(Boolean).join(" ");
    return { id: typeof r.id === "string" && /^c[0-9a-z]{2,30}$/.test(r.id) ? r.id : uid("c"), n: n, m: m, t: Math.round(num(r.t, 1, 600) || 20), k: "coach", g: str(r.g, 60), ge: ge,
      eig: true, al: ids(r.al, function (x) { return ALLERG.some(function (a) { return a.id === x; }); }),
      nw: { kcal: Math.round(num(nw.kcal, 0, 5000) || 0), p: num(nw.p, 0, 500) || 0, k: num(nw.k, 0, 800) || 0, f: num(nw.f, 0, 400) || 0 },
      zf: arr(r.zf).slice(0, 40).map(function (z) { return z && { n: str(z.n, 60), g: num(z.g, 0, 100000), u: str(z.u, 15) }; }).filter(function (z) { return z && z.n; }),
      s: arr(r.s).slice(0, 20).map(function (x) { return str(x, 400); }).filter(Boolean) };
  }
  function load() {
    var r = null; try { r = localStorage.getItem(KEY); } catch (e) {}
    if (D && r === raw) return D;
    var o = null; try { o = clean(JSON.parse(r || "null")); } catch (e) {}
    D = o || fresh(); raw = r;
    if (migrieren()) save();
    return D;
  }
  function save() {
    D.t = Date.now();
    var keep = addTage(heute(), -400);
    Object.keys(D.wa).forEach(function (k) { if (k < keep) delete D.wa[k]; });
    var s = JSON.stringify(D);
    try { localStorage.setItem(KEY, s); raw = s; } catch (e) { say("Speichern fehlgeschlagen (Speicher voll?)."); }
  }

  /* ---------- Rezepte: Zutaten, Nährwerte, Verbote ---------- */
  function rezept(id) {
    for (var i = 0; i < R.length; i++) if (R[i].id === id) return R[i];
    for (var j = 0; j < D.eig.length; j++) if (D.eig[j].id === id) return D.eig[j];
    return null;
  }
  function alleRezepte() { return R.concat(D.eig); }
  function zutaten(r, x) {
    x = x || 1;
    if (r.eig) return r.zf.map(function (z) { return { n: z.n, g: z.g != null ? z.g * x : null, u: z.u, k: kategorie(z.n), z: "" }; });
    return r.z.map(function (p) { var e = Z[p[0]]; return { n: e[0], g: p[1] * x, u: ML[p[0]] ? "ml" : "g", k: e[1], z: p[0], st: e[5] || 0, stn: e[6] || "", al: e[7] ? e[7].split(",") : [], d: e[8] || "" }; });
  }
  function naehr(r, x) {
    x = x || 1;
    if (r.eig) return { kcal: Math.round(r.nw.kcal * x), p: r.nw.p * x, k: r.nw.k * x, f: r.nw.f * x };
    if (r.fix) return { kcal: Math.round(r.fix.kcal * x), p: r.fix.p * x, k: r.fix.k * x, f: r.fix.f * x };
    var p = 0, k = 0, f = 0;
    r.z.forEach(function (q) { var e = Z[q[0]]; p += e[2] * q[1] / 100; k += e[3] * q[1] / 100; f += e[4] * q[1] / 100; });
    p *= x; k *= x; f *= x;
    return { kcal: Math.round(p * 4 + k * 4 + f * 9), p: p, k: k, f: f };
  }
  function nichtListe() { return String(D.p.nicht || "").toLowerCase().split(/[,;\n]+/).map(function (s) { return s.trim(); }).filter(function (s) { return s.length >= 3; }); }
  /* Prüft eine Liste von Texten (Zutaten, Name) und Kennzeichnungen gegen das Profil. Liefert die Gründe. */
  function konflikte(texte, al, herkunft) {
    var P = D.p, why = [], seen = {};
    function add(t) { if (!seen[t]) { seen[t] = 1; why.push(t); } }
    texte.forEach(function (t) {
      P.allerg.forEach(function (a) { if (trifft(RX[a], t)) add("Allergie " + nameVon(a) + ": " + t); });
      P.unver.forEach(function (a) { if (trifft(RX[a], t)) add("Unverträglichkeit " + nameVon(a) + ": " + t); });
      var lt = String(t).toLowerCase();
      nichtListe().forEach(function (w) { if (lt.indexOf(w) >= 0) add("Magst du nicht: " + t); });
      if (P.form !== "alles" && trifft(RX_FLEISCH, t)) add(formName() + ": " + t);
      if ((P.form === "vegetarisch" || P.form === "vegan") && trifft(RX_FISCH, t)) add(formName() + ": " + t);
      if (P.form === "vegan" && trifft(RX_TIER, t)) add("Vegan: " + t);
    });
    (al || []).forEach(function (a) { if (P.allerg.indexOf(a) >= 0) add("Allergie " + nameVon(a)); if (a === "milch" && P.unver.indexOf("laktose") >= 0) add("Unverträglichkeit Laktose"); if (a === "gluten" && P.unver.indexOf("gluten") >= 0) add("Gluten"); });
    (herkunft || []).forEach(function (h) {
      if (h === "f" && P.form !== "alles") add(formName());
      if (h === "fi" && (P.form === "vegetarisch" || P.form === "vegan")) add(formName());
      if ((h === "e" || h === "m" || h === "h") && P.form === "vegan") add("Vegan");
    });
    return why;
  }
  function nameVon(id) { var a = ALLERG.concat(UNVER).filter(function (x) { return x.id === id; })[0]; return a ? a.n : id; }
  function formName() { return (FORMEN.filter(function (f) { return f[0] === D.p.form; })[0] || ["", ""])[1].split(" (")[0]; }
  var cacheV = null, cacheK = "";
  function verboten(r) {
    var k = JSON.stringify([D.p.allerg, D.p.unver, D.p.form, D.p.nicht, D.eig.length]);
    if (k !== cacheK) { cacheK = k; cacheV = {}; }
    if (cacheV[r.id]) return cacheV[r.id];
    var zs = zutaten(r), al = [], hk = [];
    zs.forEach(function (z) { (z.al || []).forEach(function (a) { al.push(a); }); if (z.d) hk.push(z.d); });
    if (r.eig) (r.al || []).forEach(function (a) { al.push(a); });
    return (cacheV[r.id] = konflikte([r.n].concat(zs.map(function (z) { return z.n; })), al, hk));
  }
  function erlaubt(m) { return alleRezepte().filter(function (r) { return !r.nr && (!m || r.m.split(" ").indexOf(m) >= 0) && !verboten(r).length && !geraeteFehlen(r).length; }); }
  /* Welche Kochgeräte für ein Rezept fehlen. Ohne Angabe im Profil fehlt nichts. */
  function geraetName(id) { return (GERAETE.filter(function (g) { return g[0] === id; })[0] || ["", id])[1]; }
  function geraeteFehlen(r) {
    var hat = D.p.geraete; if (!hat.length) return [];
    var spec = r.eig ? r.ge : GE[r.id], out = [];
    String(spec || "").split(" ").filter(Boolean).forEach(function (grp) {
      var alt = grp.split("|"); if (!alt.some(function (x) { return hat.indexOf(x) >= 0; })) out.push(alt.map(geraetName).join(" oder "));
    });
    return out;
  }

  /* ---------- Ziele ---------- */
  function gewicht() { return D.gew.length ? D.gew[D.gew.length - 1].kg : null; }
  function ziele() {
    var P = D.p, kg = gewicht();
    var wasser = kg ? Math.max(1500, Math.round(kg * 35 / 250) * 250) : 2000;
    if (!kg || !P.alter || !P.cm) {
      if (!P.kcal) return { fehlt: [!kg ? "Gewicht" : "", !P.alter ? "Alter" : "", !P.cm ? "Größe" : ""].filter(Boolean), wasser: wasser };
    }
    var bmr = kg && P.alter && P.cm ? 10 * kg + 6.25 * P.cm - 5 * P.alter + (P.sex === "m" ? 5 : P.sex === "w" ? -161 : -78) : null;
    var pal = (AKT.filter(function (a) { return a[0] === P.akt; })[0] || AKT[1])[1];
    var tdee = bmr ? bmr * pal : null, diff = 0;
    if (P.ziel === "abnehmen") diff = -Math.min(P.tempo * 1100, tdee ? tdee * 0.25 : 800);
    if (P.ziel === "zunehmen") diff = Math.min(P.tempo * 1100, 500);
    var kcal = P.kcal || Math.round((tdee + diff) / 10) * 10, boden = false;
    if (!P.kcal && bmr && kcal < bmr) { kcal = Math.round(bmr / 10) * 10; boden = true; }
    var gpk = Math.min(2.2, EIWEISS[P.fokus] + (P.ziel === "abnehmen" ? 0.2 : 0));
    var p = P.protein || (kg ? Math.round(kg * gpk / 5) * 5 : Math.round(kcal * 0.25 / 4));
    var f = Math.round(kcal * (P.fokus === "ausdauer" ? 0.25 : 0.3) / 9);
    var k = Math.max(0, Math.round((kcal - p * 4 - f * 9) / 4));
    return { kcal: kcal, p: p, k: k, f: f, wasser: wasser, bmr: bmr ? Math.round(bmr) : null, tdee: tdee ? Math.round(tdee) : null, diff: Math.round(diff), gpk: gpk, boden: boden, manuell: !!P.kcal };
  }

  /* ---------- Vorschläge und Wochenplan ---------- */
  function wertung(r, slotKcal) {
    var P = D.p, n = naehr(r, 1), s = 0, g = " " + (r.g || "") + " ";
    var pr = n.kcal ? n.p * 4 / n.kcal : 0, cr = n.kcal ? n.k * 4 / n.kcal : 0;
    if (P.fokus === "kraft") s += pr * 10; else if (P.fokus === "ausdauer") s += cr * 7; else if (P.fokus === "kampf") s += pr * 6 + cr * 4; else s += pr * 3;
    if (g.indexOf(" " + (P.fokus === "kampf" ? "kraft" : P.fokus === "allgemein" ? "beweglich" : P.fokus) + " ") >= 0) s += 2;
    if (P.kueche.indexOf(r.k) >= 0) s += 2;
    if (P.schnell && r.t <= 20) s += 1.5;
    var gern = String(P.gern || "").toLowerCase().split(/[,;\n]+/).map(function (x) { return x.trim(); }).filter(function (x) { return x.length >= 3; });
    if (gern.length) { var txt = (r.n + " " + zutaten(r).map(function (z) { return z.n; }).join(" ")).toLowerCase(), hit = 0; gern.forEach(function (w) { if (txt.indexOf(w) >= 0) hit++; }); s += Math.min(4, hit * 2); }
    if (D.fav.indexOf(r.id) >= 0) s += 3;
    if (r.eig) s += 1;
    if (slotKcal && n.kcal) { var q = slotKcal / n.kcal; if (q < 0.6 || q > 1.8) s -= 2; }
    return s;
  }
  function faktor(r, slotKcal) {
    var n = naehr(r, 1); if (!slotKcal || !n.kcal) return 1;
    return Math.min(2, Math.max(0.75, Math.round(slotKcal / n.kcal * 4) / 4));
  }
  function slotKcal(m) { var z = ziele(); var k = z.kcal || 2200; return k * (MAHL.filter(function (x) { return x[0] === m; })[0][2]); }
  function waehle(m, benutzt, heuteSchon, zufall, ohne, B) {
    var sk = slotKcal(m), best = null, bs = -1e9;
    erlaubt(m).forEach(function (r) {
      if (r.id === ohne) return;
      var s = wertung(r, sk) + zufall() * 3 - (benutzt[r.id] || 0) * 4 - (heuteSchon[r.id] ? 6 : 0) + (B ? vorratWert(r, faktor(r, sk), B) : 0);
      if (s > bs) { bs = s; best = r; }
    });
    return best ? { r: best.id, x: faktor(best, sk) } : null;
  }
  function planErstellen() {
    var seed = (Date.now() & 0xffffff), zf = rnd(seed), benutzt = {}, tage = [], B = bestand();
    for (var i = 0; i < 7; i++) {
      var t = {}, hs = {};
      MAHL.forEach(function (m) {
        if (D.p.mahl.indexOf(m[0]) < 0) return;
        var w = waehle(m[0], benutzt, hs, zf, "", B);
        if (w) { t[m[0]] = w; benutzt[w.r] = (benutzt[w.r] || 0) + 1; hs[w.r] = 1; abziehen(B, rezept(w.r), w.x); }
      });
      tage.push(t);
    }
    D.wp = { start: heute(), seed: seed, ek: false, dyn: true, wk: {}, tage: tage };
  }
  function planAktiv() { return !!(D.wp && D.wp.tage.length && tageZwischen(D.wp.start, heute()) < D.wp.tage.length); }
  function planTag(iso) {
    if (!D.wp) return null;
    var i = tageZwischen(D.wp.start, iso);
    return i >= 0 && i < 7 ? D.wp.tage[i] : null;
  }

  /* ---------- Einkaufszettel ---------- */
  function kategorie(name) {
    var t = String(name || "").toLowerCase();
    for (var id in Z) { var zn = Z[id][0].toLowerCase().split(" (")[0]; if (t.indexOf(zn) >= 0 || zn.indexOf(t) >= 0 && t.length >= 4) return Z[id][1]; }
    if (/apfel|äpfel|birne|salat|gemüse|obst|kraut|kohl|beere|traube|zitrone|limette|orange|kiwi|pilz|lauch|rucola|petersilie|basilikum|koriander/.test(t)) return "og";
    if (/käse|quark|joghurt|milch|sahne|butter|tofu|skyr|ei\b|eier/.test(t)) return "kr";
    if (/fleisch|huhn|hähnchen|pute|rind|schwein|lachs|fisch|garnele|hack|wurst|schinken/.test(t)) return "ff";
    if (/brot|reis|nudel|pasta|mehl|hafer|kartoffel|couscous|bulgur|quinoa|wrap|tortilla/.test(t)) return "bg";
    if (/tk|tiefkühl|gefroren/.test(t)) return "tk";
    if (/öl|salz|pfeffer|gewürz|essig|soße|sauce|senf|zimt|paprikapulver|curry/.test(t)) return "go";
    if (/dose|glas|bohne|linse|kichererbse|nuss|nüsse|mandel|kerne|samen|honig|mus/.test(t)) return "vo";
    return "so";
  }
  function ekAdd(n, g, u, z, k, mt) {
    var key = z || String(n).toLowerCase();
    var e = D.ek.filter(function (x) { return !x.ok && (x.z ? x.z === z : x.n.toLowerCase() === key) && (x.u || "") === (u || ""); })[0];
    if (e) { if (g != null && e.g != null) e.g += g; else if (g != null && !e.mt) e.g = g; if (mt && !e.mt) e.mt = mt; return false; }
    if (D.ek.length >= 300) return false;
    D.ek.push({ id: uid("e"), n: str(n, 80), z: z || "", g: g != null ? g : null, u: u || "", mt: str(mt, 30), k: k || kategorie(n), ok: false });
    return true;
  }
  function ekRezept(r, x, nurFehlend) {
    var B = nurFehlend ? bestand() : null;
    zutaten(r, x).forEach(function (z) {
      if (B) { var q = zk(z), h = B.g[q.key] || 0; if (h === Infinity || (h && (q.g == null || z.k === "go"))) return; if (q.g != null && h) { z = Object.assign({}, z, { g: q.g - h }); if (z.g < 1) return; } }
      ekAdd(z.n, z.g, z.u === "ml" || z.u === "g" ? z.u : "", z.z, z.k, z.u && z.u !== "ml" && z.u !== "g" && z.g != null ? zahl(z.g, 1) + " " + z.u : "");
    });
  }
  function menge(e) {
    if (e.k === "go" && e.z) return "";
    if (e.mt && e.g == null) return e.mt;
    if (e.g == null || e.g <= 0) return e.mt || "";
    var st = e.z && Z[e.z] && Z[e.z][5];
    if (st) { var n = Math.ceil(e.g / st * 2) / 2; return (n === 0.5 ? "½" : String(n).replace(".5", "½").replace(".", ",")) + " " + Z[e.z][6] + (n > 1 && Z[e.z][6] === "Scheibe" ? "n" : n > 1 && Z[e.z][6] === "Zehe" ? "n" : ""); }
    if (e.u === "g" || e.u === "ml") { var g = Math.ceil(e.g / 10) * 10; return g >= 1000 ? zahl(g / 1000, 1) + (e.u === "g" ? " kg" : " l") : g + " " + e.u; }
    return e.mt || zahl(e.g, 1);
  }
  function zutatMenge(z) {
    if (z.k === "go" && z.g != null && z.g <= 5) return "etwas";
    if (z.g == null) return "";
    var g = z.g;
    if (z.st && z.st >= 10) { var n = Math.round(g / z.st * 2) / 2; if (n >= 0.5) return (n === 0.5 ? "½" : String(n).replace(".5", "½")) + " " + z.stn + " (" + Math.round(g) + " " + (z.u || "g") + ")"; }
    if (z.u === "g" || z.u === "ml") return Math.round(g) + " " + z.u;
    return zahl(g, 1) + (z.u ? " " + z.u : "");
  }

  /* ---------- Vorrat und Bedarf ----------
     Vorrat D.vr: { id, n, z (Zutat-Id oder ""), g (Menge in g/ml, null = „da, Menge egal“), u, mt, ort, ab (haltbar bis) }.
     Schlüssel einer Zutat: Zutat-Id, sonst "n:" + Name. Darüber werden Rezept, Vorrat und Einkauf verglichen. */
  function istZ(id) { return !!id && Object.prototype.hasOwnProperty.call(Z, id); }
  function zname(id) { return Z[id][0].toLowerCase().split(" (")[0]; }
  function zutatId(name) {
    var t = String(name || "").toLowerCase().replace(/\s+/g, " ").trim(), i;
    if (!t) return "";
    if (Object.prototype.hasOwnProperty.call(ALIAS, t)) return ALIAS[t];
    var all = Object.keys(Z);
    for (i = 0; i < all.length; i++) if (Z[all[i]][0].toLowerCase() === t || zname(all[i]) === t) return all[i];
    var by = all.slice().sort(function (a, b) { return zname(b).length - zname(a).length; });
    for (i = 0; i < by.length; i++) if (zname(by[i]).length >= 4 && t.indexOf(zname(by[i])) >= 0) return by[i];
    if (t.length >= 5) for (i = 0; i < by.length; i++) if (zname(by[i]).indexOf(t) >= 0) return by[i];
    var w = t.split(/[ ,]+/);
    for (i = 0; i < w.length; i++) if (Object.prototype.hasOwnProperty.call(ALIAS, w[i])) return ALIAS[w[i]];
    return "";
  }
  function vrKey(e) { return e.z || "n:" + String(e.n).toLowerCase(); }
  /* Zutat eines Rezepts mit Schlüssel; g nur bei g/ml, sonst null (z. B. „2 EL“) */
  function zk(z) {
    var gm = z.u === "g" || z.u === "ml", id = z.z || (gm ? zutatId(z.n) : "");
    return { key: id || "n:" + String(z.n).toLowerCase(), z: id, n: z.n, g: gm && z.g != null ? z.g : null, u: z.u === "ml" ? "ml" : "g", k: z.k };
  }
  function zutatenK(r, x) { return r.fix ? [] : zutaten(r, x).map(zk); }
  var EINH = "kg|gramm|g|ml|liter|l|stück|stk|x|packungen|packung|pck|päckchen|dosen|dose|gläser|glas|becher|beutel|flaschen|flasche|bund|scheiben|scheibe|zehen|zehe";
  var RE_VORN = new RegExp("^(\\d+(?:[.,]\\d+)?|½|eine?n?)\\s*(" + EINH + ")?\\.?\\s+(.+)$", "i");
  var RE_HINTEN = new RegExp("^(.+?)[\\s,:]+(\\d+(?:[.,]\\d+)?|½)\\s*(" + EINH + ")?\\.?$", "i");
  /* „500 g Haferflocken“, „6 Eier“, „Milch 1,5 l“, „2 Dosen Thunfisch“ → Name, Zutat, Menge */
  function parseMenge(txt) {
    txt = str(txt, 80);
    var m = RE_VORN.exec(txt), n, e, name;
    if (m) { n = m[1]; e = m[2]; name = m[3]; } else if ((m = RE_HINTEN.exec(txt))) { name = m[1]; n = m[2]; e = m[3]; } else name = txt;
    name = name.charAt(0).toUpperCase() + name.slice(1);
    var z = zutatId(name), o = { n: name, z: istZ(z) ? z : "", g: null, u: z && ML[z] ? "ml" : "g", mt: "" };
    if (!m) return o;
    var x = n === "½" ? 0.5 : /^ein/i.test(n) ? 1 : parseFloat(n.replace(",", ".")), eh = String(e || "").toLowerCase(), st = o.z ? Z[o.z][5] : 0;
    if (eh === "kg" || eh === "liter" || eh === "l") o.g = x * 1000;
    else if (eh === "g" || eh === "gramm" || eh === "ml") o.g = x;
    else if (/^(pa|pck|pä|dos|gl|bec|beu|fla)/.test(eh) && o.z && PACK[o.z]) o.g = x * PACK[o.z];
    else if ((!eh || /^(stück|stk|x|scheibe|zehe)/.test(eh)) && st) o.g = x * st;
    else if (!eh && o.z && x >= 20) o.g = x;
    else o.mt = (n + (e ? " " + e : "")).slice(0, 30);
    if (o.g != null) o.g = Math.round(o.g);
    return o;
  }
  function vrMenge(e) {
    if (e.g == null) return e.mt || "";
    var st = e.z && Z[e.z][5];
    if (st && e.g >= st / 2) { var n = Math.round(e.g / st * 2) / 2, sn = Z[e.z][6]; return (n === 0.5 ? "½" : String(n).replace(".5", "½")) + " " + sn + (n > 1 && (sn === "Scheibe" || sn === "Zehe") ? "n" : ""); }
    return e.g >= 1000 ? zahl(e.g / 1000, 2) + (e.u === "ml" ? " l" : " kg") : Math.round(e.g) + " " + e.u;
  }
  function ortVon(z, k) {
    if (k === "tk") return "tk";
    if (k === "kr" || k === "ff") return "kuehl";
    if (k === "og") return /^(kartoffeln|suesskartoffel|zwiebel|knoblauch|banane|apfel|avocado|zitrone|tomate|ingwer)$/.test(z) ? "vorrat" : "kuehl";
    return "vorrat";
  }
  function ortName(o) { return (ORTE.filter(function (x) { return x[0] === o; })[0] || ["", "Vorrat"])[1]; }
  /* Fügt dem Vorrat hinzu; gleiche Zutat am gleichen Ort wird zusammengezählt */
  function vrAdd(o) {
    var it = { id: uid("v"), n: str(o.n, 80), z: istZ(o.z) ? o.z : "", g: o.g != null ? Math.round(o.g) : null, u: o.u === "ml" ? "ml" : "g", mt: str(o.mt, 30), ort: o.ort || ortVon(o.z, o.z ? Z[o.z][1] : kategorie(o.n)), ab: isIso(o.ab) ? o.ab : "" };
    if (nw100(o.nw)) it.nw = nw100(o.nw);
    if (!it.n) return null;
    var k = vrKey(it), e = D.vr.filter(function (x) { return vrKey(x) === k && x.ort === it.ort; })[0];
    if (e) {
      if (e.g != null && it.g != null) e.g += it.g; else if (it.g == null && e.g != null && !it.mt) { /* „da“ ohne Menge: alte Menge behalten */ } else { e.g = it.g; e.mt = it.mt; }
      if (it.ab && (!e.ab || it.ab < e.ab)) e.ab = it.ab;
      if (it.nw) e.nw = it.nw;
      return e;
    }
    if (D.vr.length >= 400) return null;
    D.vr.push(it); return it;
  }
  /* Bestand je Schlüssel (Infinity = da, Menge egal) und was in 3 Tagen abläuft */
  function bestand() {
    var g = {}, bald = {}, d3 = addTage(heute(), 3);
    D.vr.forEach(function (e) { var k = vrKey(e); g[k] = e.g == null ? Infinity : (g[k] || 0) + e.g; if (e.ab && e.ab <= d3) bald[k] = 1; });
    return { g: g, bald: bald };
  }
  /* Anteil der Zutaten (ohne Gewürze und Öl), die im Bestand sind, 0 bis 1 */
  function deckung(r, x, B) {
    var zs = zutatenK(r, x).filter(function (z) { return z.k !== "go"; }), c = 0;
    if (!zs.length) return 0;
    zs.forEach(function (z) { var h = B.g[z.key] || 0; if (h) c += z.g ? Math.min(1, h / z.g) : 1; });
    return c / zs.length;
  }
  /* Bonus für die Planung: Vorhandenes zuerst, was bald abläuft, noch lieber */
  function vorratWert(r, x, B) {
    var d = deckung(r, x, B); if (!d) return 0;
    var bald = zutatenK(r, x).some(function (z) { return B.bald[z.key] && B.g[z.key]; });
    return d * 8 + (bald ? 3 : 0);
  }
  function abziehen(B, r, x) { if (r) zutatenK(r, x).forEach(function (z) { if (B.g[z.key] && z.g) B.g[z.key] = Math.max(0, B.g[z.key] - z.g); }); }
  /* Beim Abhaken: Zutaten aus dem Vorrat nehmen (was zuerst abläuft, zuerst). Liefert, was genommen wurde. */
  function verbrauchen(r, x) {
    var vb = [];
    zutatenK(r, x).forEach(function (z) {
      if (!z.g) return;
      var rest = z.g;
      D.vr.filter(function (e) { return vrKey(e) === z.key && e.g != null; }).sort(function (a, b) { return (a.ab || "9") < (b.ab || "9") ? -1 : 1; }).forEach(function (e) {
        if (rest <= 0) return;
        var t = Math.min(e.g, rest); e.g -= t; rest -= t; vb.push([z.key, Math.round(t * 10) / 10, e.n, e.u, e.ort]);
        if (e.g < 1) D.vr = D.vr.filter(function (v) { return v !== e; });
      });
    });
    return vb;
  }
  function zurueckLegen(vb) {
    (vb || []).forEach(function (v) {
      var e = D.vr.filter(function (x) { return vrKey(x) === v[0] && x.g != null && x.ort === v[4]; })[0] || D.vr.filter(function (x) { return vrKey(x) === v[0] && x.g != null; })[0];
      if (e) e.g += v[1];
      else if (!D.vr.some(function (x) { return vrKey(x) === v[0]; }) && D.vr.length < 400) D.vr.push({ id: uid("v"), n: v[2], z: istZ(v[0]) ? v[0] : "", g: v[1], u: v[3] === "ml" ? "ml" : "g", mt: "", ort: v[4] || "vorrat", ab: "" });
    });
  }
  function gegessenIm(d, m, rid) { return D.log.some(function (l) { return l.d === d && l.m === m && l.r === rid; }); }
  /* Noch nicht gegessene Mahlzeiten des Plans ab heute */
  function offene() {
    if (!planAktiv()) return [];
    var d0 = heute(), out = [];
    D.wp.tage.forEach(function (t, i) {
      var d = addTage(D.wp.start, i); if (d < d0) return;
      MAHL.forEach(function (m) { var e = t[m[0]]; if (!e) return; var r = rezept(e.r); if (!r || verboten(r).length || gegessenIm(d, m[0], r.id)) return; out.push({ i: i, d: d, m: m[0], r: r, x: e.x }); });
    });
    return out;
  }
  /* Was für die offenen Mahlzeiten fehlt: Bedarf minus Vorrat. Ändert sich mit Plan, Abhaken und Vorrat. */
  function planBedarf() {
    var B = bestand(), need = {}, order = [];
    offene().forEach(function (o) {
      zutatenK(o.r, o.x).forEach(function (z) {
        var b = need[z.key];
        if (!b) { b = need[z.key] = { key: z.key, n: z.n, z: z.z, g: 0, u: z.u, k: z.k || "so", unk: false }; order.push(b); }
        if (z.g != null) b.g += z.g; else b.unk = true;
      });
    });
    return order.map(function (b) {
      var h = B.g[b.key] || 0;
      if (h === Infinity || (h && (b.k === "go" || !b.g))) return null;
      var f = b.g - h;
      if (b.g && f < 1) return null;
      return { key: b.key, n: b.n, z: b.z, k: b.k, u: b.u, g: b.g ? f : null, hat: h, mt: "" };
    }).filter(Boolean);
  }
  /* Einkaufsmenge, auf ganze Stück bzw. 10 g aufgerundet */
  function kaufMenge(b) {
    if (b.g == null) return null;
    var st = b.z && Z[b.z][5];
    if (st) return Math.ceil(b.g / st * 2) / 2 * st;
    return Math.ceil(b.g / 10) * 10;
  }
  function wkOffen() { return planAktiv() ? planBedarf().filter(function (b) { return !D.wp.wk[b.key]; }).length : 0; }
  /* Einmalige Umstellung alter Pläne: Was schon über „Alles auf den Einkaufszettel“ drauf war, rechnet jetzt
     der Plan selbst aus. Abgehaktes (gekauft) kommt in den Vorrat, Offenes wird nicht doppelt geführt. */
  function migrieren() {
    if (!D.wp || D.wp.dyn) return false;
    D.wp.dyn = true; D.wp.wk = D.wp.wk || {};
    if (!D.wp.ek) return true;
    var keys = {};
    D.wp.tage.forEach(function (t) { Object.keys(t).forEach(function (m) { var r = rezept(t[m].r); if (r) zutatenK(r, 1).forEach(function (z) { keys[z.key] = 1; }); }); });
    D.ek = D.ek.filter(function (e) {
      if (!e.z || !keys[e.z]) return true;
      if (e.ok) vrAdd({ n: Z[e.z][0], z: e.z, g: e.g, u: e.u, mt: e.g == null ? e.mt : "" });
      return false;
    });
    var ende = addTage(D.wp.start, D.wp.tage.length - 1);
    D.log.forEach(function (l) { if (l.r && !l.vb && l.d >= D.wp.start && l.d <= ende) { var r = rezept(l.r); if (r) l.vb = verbrauchen(r, l.x || 1); } });
    return true;
  }
  /* Gekauftes in den Vorrat: abgehakte Plan-Artikel und abgehakte eigene Artikel */
  function einkaufFertig() {
    var n = 0;
    if (planAktiv()) planBedarf().forEach(function (b) { if (!D.wp.wk[b.key]) return; vrAdd({ n: b.z ? Z[b.z][0] : b.n, z: b.z, g: kaufMenge(b), u: b.u }); n++; });
    if (D.wp) D.wp.wk = {};
    D.ek = D.ek.filter(function (e) {
      if (!e.ok) return true;
      if (e.z && e.g != null) vrAdd({ n: Z[e.z][0], z: e.z, g: kaufMenge({ z: e.z, g: e.g }), u: e.u });
      else { var p = parseMenge((e.mt ? e.mt + " " : "") + e.n); if (!p.z && e.z) p.z = e.z; vrAdd(p); }
      n++; return false;
    });
    return n;
  }

  /* ---------- Tagebuch ---------- */
  function tagLog(d) { return D.log.filter(function (e) { return e.d === d; }); }
  function summe(list) { var s = { kcal: 0, p: 0, k: 0, f: 0 }; list.forEach(function (e) { s.kcal += e.kcal; s.p += e.p; s.k += e.k; s.f += e.f; }); return s; }
  function logRezept(r, x, m, d) {
    var n = naehr(r, x);
    var e = { id: uid("l"), d: d || heute(), m: m, n: r.n + (x !== 1 ? " (" + zahl(x, 2) + " Port.)" : ""), kcal: n.kcal, p: Math.round(n.p), k: Math.round(n.k), f: Math.round(n.f), r: r.id, x: x };
    var vb = verbrauchen(r, x); if (vb.length) e.vb = vb;
    D.log.push(e); return e;
  }

  /* ---------- Gewicht ---------- */
  function gewSetzen(d, kg) {
    D.gew = D.gew.filter(function (g) { return g.d !== d; });
    D.gew.push({ d: d, kg: Math.round(kg * 10) / 10 });
    D.gew.sort(function (a, b) { return a.d < b.d ? -1 : 1; });
  }
  /* Trend: lineare Regression über die letzten 28 Tage, in kg pro Woche */
  function trend() {
    var g = D.gew; if (g.length < 3) return null;
    var last = g[g.length - 1].d, pts = g.filter(function (x) { return tageZwischen(x.d, last) <= 28; });
    if (pts.length < 3 || tageZwischen(pts[0].d, last) < 7) return null;
    var n = pts.length, sx = 0, sy = 0, sxx = 0, sxy = 0;
    pts.forEach(function (p) { var x = tageZwischen(pts[0].d, p.d); sx += x; sy += p.kg; sxx += x * x; sxy += x * p.kg; });
    var den = n * sxx - sx * sx; if (!den) return null;
    return (n * sxy - sx * sy) / den * 7;
  }
  function gewChart() {
    var g = D.gew; if (g.length < 2) return "";
    var last = g[g.length - 1].d, von = addTage(last, -89), pts = g.filter(function (x) { return x.d >= von; });
    if (pts.length < 2) pts = g.slice(-2);
    var W = 340, H = 170, L = 40, Rr = 12, T = 14, B = 26, x0 = pts[0].d, span = Math.max(1, tageZwischen(x0, last));
    var vals = pts.map(function (p) { return p.kg; }); if (D.p.zielkg) vals.push(D.p.zielkg);
    var lo = Math.floor(Math.min.apply(null, vals) - 0.5), hi = Math.ceil(Math.max.apply(null, vals) + 0.5); if (hi - lo < 2) hi = lo + 2;
    function X(d) { return L + tageZwischen(x0, d) / span * (W - L - Rr); }
    function Y(v) { return T + (1 - (v - lo) / (hi - lo)) * (H - T - B); }
    var s = '<svg class="er-chart" viewBox="0 0 ' + W + " " + H + '" role="img" aria-label="Gewichtsverlauf">';
    var st = Math.max(1, Math.round((hi - lo) / 4));
    for (var v = lo; v <= hi; v += st) s += '<line class="grid" x1="' + L + '" x2="' + (W - Rr) + '" y1="' + Y(v).toFixed(1) + '" y2="' + Y(v).toFixed(1) + '"/><text x="' + (L - 6) + '" y="' + (Y(v) + 4).toFixed(1) + '" text-anchor="end">' + v + "</text>";
    s += '<text x="' + L + '" y="' + (H - 6) + '">' + datKurz(x0) + '</text><text x="' + (W - Rr) + '" y="' + (H - 6) + '" text-anchor="end">' + datKurz(last) + "</text>";
    if (D.p.zielkg) s += '<line class="er-ziel" x1="' + L + '" x2="' + (W - Rr) + '" y1="' + Y(D.p.zielkg).toFixed(1) + '" y2="' + Y(D.p.zielkg).toFixed(1) + '"/>';
    /* gleitender 7-Tage-Schnitt */
    var avg = pts.map(function (p) { var w = pts.filter(function (q) { var dd = tageZwischen(q.d, p.d); return dd >= 0 && dd < 7; }); return { d: p.d, kg: w.reduce(function (a, q) { return a + q.kg; }, 0) / w.length }; });
    s += '<polyline class="er-avg" points="' + avg.map(function (p) { return X(p.d).toFixed(1) + "," + Y(p.kg).toFixed(1); }).join(" ") + '"/>';
    pts.forEach(function (p, i) { s += '<circle class="er-pt" cx="' + X(p.d).toFixed(1) + '" cy="' + Y(p.kg).toFixed(1) + '" r="' + (i === pts.length - 1 ? 4.5 : 2.5) + '"/>'; });
    return s + "</svg>";
  }

  /* ---------- Darstellung ---------- */
  var ui = { page: "heute", rid: "", por: 1, mf: "", q: "", fav: false, arm: "", logOpen: false, ret: "", vrEdit: "", foto: null };
  var PAGES = [["heute", "Heute"], ["rezepte", "Rezepte"], ["plan", "Wochenplan"], ["einkauf", "Einkauf"], ["kueche", "Küche"], ["gewicht", "Gewicht"], ["profil", "Profil"]];
  function bar(v, ziel, cls) { var p = ziel ? Math.min(100, Math.round(v / ziel * 100)) : 0; return '<div class="er-bar ' + (cls || "") + (ziel && v > ziel * 1.1 ? " over" : "") + '"><i style="width:' + p + '%"></i></div>'; }
  function profilLeer() { var P = D.p; return !P.alter && !P.cm && !D.gew.length && !P.allerg.length && !P.unver.length; }
  function chips(k, list, sel, cls) {
    return '<div class="er-chips">' + list.map(function (x) {
      var on = Array.isArray(sel) ? sel.indexOf(x[0]) >= 0 : sel === x[0];
      return '<button type="button" class="pill ' + (cls || "") + '" data-ea="' + (Array.isArray(sel) ? "tog" : "set") + '" data-k="' + k + '" data-v="' + esc(x[0]) + '" aria-pressed="' + on + '">' + esc(x[1]) + (x[3] ? '<span class="er-ps">' + esc(x[3]) + "</span>" : "") + "</button>";
    }).join("") + "</div>";
  }
  function nav() {
    var n = D.ek.filter(function (e) { return !e.ok; }).length + wkOffen();
    return '<div class="chips er-nav" aria-label="Ernährung">' + PAGES.map(function (p) {
      return '<button type="button" class="pill" data-ea="page" data-v="' + p[0] + '" aria-pressed="' + (ui.page === p[0] && !ui.rid) + '">' + p[1] + (p[0] === "einkauf" && n ? ' <span class="er-n">' + n + "</span>" : "") + "</button>";
    }).join("") + "</div>";
  }
  function allergieHinweis() {
    var a = D.p.allerg.map(nameVon).concat(D.p.unver.map(nameVon));
    if (!a.length && D.p.form === "alles" && !nichtListe().length) return "";
    return '<div class="er-safe">Ohne ' + esc(a.concat(D.p.form !== "alles" ? [] : []).join(", ") || "") + (a.length && D.p.form !== "alles" ? " · " : "") + (D.p.form !== "alles" ? esc(formName()) : "") + (nichtListe().length ? (a.length || D.p.form !== "alles" ? " · " : "") + "ohne „" + esc(nichtListe().join("“, „")) + "“" : "") + "</div>";
  }

  function vorlageCard(v, kurz) {
    var sn = vorlageSchnitt(v), aktiv = D.wp && tageZwischen(D.wp.start, heute()) <= 6 && D.wp.tage.length;
    var h = '<div class="card er-intro"><h3>Fertiger Plan: ' + esc(v.n) + "</h3>";
    if (kurz) return h + '<p class="sub">Frühstück, Mittag, Snack und Abendessen für ' + v.tage.length + ' Tage, im Schnitt ' + zahl(sn.kcal) + " kcal und " + sn.p + ' g Eiweiß am Tag.</p><button class="startbtn er-go" data-ea="page" data-v="plan">Plan ansehen</button></div>';
    h += '<p class="sub">' + esc(v.text) + "</p>";
    h += '<div class="stats er-nw"><div class="stat"><b>' + zahl(sn.kcal) + '</b><span>kcal am Tag</span></div><div class="stat"><b>' + sn.p + ' g</b><span>Eiweiß</span></div><div class="stat"><b>' + sn.k + " g / " + sn.f + ' g</b><span>Kohlenh. / Fett</span></div></div>';
    h += '<div class="er-btns"><button class="startbtn er-go" data-ea="vorlage" data-v="' + esc(v.id) + '">' + (ui.arm === "vorlage" ? "Aktuellen Plan ersetzen?" : "Plan übernehmen") + "</button></div>";
    if (aktiv) h += '<p class="sub er-small">Ersetzt deinen aktuellen Wochenplan.</p>';
    if (!D.p.kcal) h += '<p class="sub er-small">Dein Tagesziel wird dabei auf ' + zahl(v.kcal) + " kcal und " + v.protein + " g Eiweiß gesetzt. Ändern kannst du es im Profil.</p>";
    return h + "</div>";
  }
  /* ---------- Essen per Foto (Auswertung in essenfoto.js, hier Prüfen und Eintragen) ----------
     ui.foto: { art: "essen"|"packung", ziel: Seite, st: "wahl"|"key"|"laden"|"ok"|"fehler", bild, r (KI-Ergebnis), e (bearbeitete Werte), ok (erledigt) }
     Das Foto selbst wird nicht gespeichert. Eingetragen wird erst nach Tipp auf einen Knopf. */
  var fotoNr = 0;
  function fotoKnopf(art, text) { return window.TPFOTO ? '<button class="sbtn er-fbtn" data-ea="foto" data-v="' + art + '">' + text + "</button>" : ""; }
  /* Geplante, noch nicht gegessene Mahlzeiten von heute */
  function fotoPlanOffen() {
    var d = heute(), pt = planTag(d) || {}, out = [];
    MAHL.forEach(function (m) { var e = pt[m[0]]; if (!e) return; var r = rezept(e.r); if (!r || verboten(r).length || gegessenIm(d, m[0], r.id)) return; out.push({ m: m[0], r: r, x: e.x }); });
    return out;
  }
  function fotoPlanFuer(m) { return fotoPlanOffen().filter(function (o) { return o.m === m; })[0] || null; }
  function fotoStart(art, ziel, file) {
    var nr = ++fotoNr;
    ui.foto = { art: art, ziel: ziel, st: "laden", nr: nr, ok: {} };
    draw(); fotoZeigen();
    window.TPFOTO.verkleinern(file).then(function (b) {
      if (nr !== fotoNr) return null;
      ui.foto.bild = b.vorschau; draw(); load();
      var ctx = art === "essen" ? { mahlzeit: MAHL_N[jetztMahl()], plan: fotoPlanOffen().map(function (o) { return o.r.n; }) } : { allergene: ALLERG.map(function (a) { return a.id; }) };
      return window.TPFOTO[art](b, ctx);
    }).then(function (r) {
      if (nr !== fotoNr || !r) return;
      load(); ui.foto.st = "ok"; ui.foto.r = r; ui.foto.e = fotoStartwerte(art, r); draw();
    }, function (err) {
      if (nr !== fotoNr) return;
      ui.foto.st = "fehler"; ui.foto.msg = (err && err.message) || "Das hat nicht geklappt."; draw();
    });
  }
  function fotoZeigen() { var c = document.getElementById("erFoto"); if (c && c.scrollIntoView) try { c.scrollIntoView({ block: "start", behavior: "smooth" }); } catch (e) { c.scrollIntoView(); } }
  function fotoStartwerte(art, r) {
    if (art === "essen") {
      var pl = r.plan ? fotoPlanOffen().filter(function (o) { return o.r.n === r.plan; })[0] : null;
      return { m: pl ? pl.m : jetztMahl(), n: r.n, kcal: r.kcal, p: r.p, k: r.k, f: r.f, planAn: !!pl };
    }
    return { n: r.n, menge: r.g ? r.g + " " + r.u : "", ort: "", ab: r.ab, nw: { kcal: r.nw.kcal || "", p: r.nw.p || "", k: r.nw.k || "", f: r.nw.f || "" }, gg: r.portion || "", m: jetztMahl() };
  }
  /* Eingaben aus dem Formular übernehmen, bevor neu gezeichnet wird */
  function fotoSync() {
    var F = ui.foto; if (!F || F.st !== "ok" || !F.e) return;
    function v(id) { var el = document.getElementById(id); return el ? el.value : null; }
    var e = F.e, x;
    if ((x = v("erFn")) != null) e.n = x;
    if ((x = v("erFm")) != null && MAHL_N[x]) e.m = x;
    if (F.art === "essen") {
      [["erFk", "kcal"], ["erFp", "p"], ["erFc", "k"], ["erFf", "f"]].forEach(function (q) { var y = v(q[0]); if (y != null) e[q[1]] = y; });
      var cb = document.getElementById("erFplan"); if (cb) e.planAn = cb.checked;
    } else {
      [["erF1k", "kcal"], ["erF1p", "p"], ["erF1c", "k"], ["erF1f", "f"]].forEach(function (q) { var y = v(q[0]); if (y != null) e.nw[q[1]] = y; });
      if ((x = v("erFmenge")) != null) e.menge = x;
      if ((x = v("erFort")) != null) e.ort = x;
      if ((x = v("erFab")) != null) e.ab = x;
      if ((x = v("erFg")) != null) e.gg = x;
    }
  }
  function fotoZahl(id, lab, val, max) { return '<label>' + lab + '<input id="' + id + '" type="number" inputmode="decimal" min="0" max="' + max + '" value="' + esc(val == null ? "" : val) + '"></label>'; }
  function fotoMahlSelect(sel) { return '<label>Mahlzeit<select id="erFm">' + MAHL.map(function (m) { return '<option value="' + m[0] + '"' + (m[0] === sel ? " selected" : "") + ">" + m[1] + "</option>"; }).join("") + "</select></label>"; }
  function fotoCard() {
    var F = ui.foto, ti = F.art === "essen" ? "Essen vom Foto" : "Verpackung vom Foto", h = '<div class="card er-foto" id="erFoto">';
    h += '<div class="er-fhead">' + (F.bild ? '<img src="' + esc(F.bild) + '" alt="Dein Foto">' : '<span class="er-fph" aria-hidden="true">📷</span>') + '<div><h3>' + ti + "</h3>";
    if (F.st === "wahl") return h + '<p class="sub">Neues Foto machen oder eins aus der Galerie nehmen?</p></div></div><div class="er-btns"><button class="startbtn er-go" data-ea="fotowahl" data-k="kamera">Kamera</button><button class="sbtn" data-ea="fotowahl" data-k="galerie">Aus der Galerie</button><button class="link" data-ea="fotoweg">Abbrechen</button></div></div>';
    if (F.st === "key") return h + '<p class="sub">Die Fotos wertet der KI-Coach aus. Dafür braucht die App deinen API-Schlüssel.</p></div></div><div class="er-btns"><button class="startbtn er-go" data-tab="einstellungen">Schlüssel eintragen</button><button class="link" data-ea="fotoweg">Abbrechen</button></div></div>';
    if (F.st === "laden") return h + '<p class="sub er-wait" role="status">' + (F.art === "essen" ? "Claude schaut sich dein Essen an …" : "Claude liest die Verpackung …") + '</p></div></div><div class="er-btns"><button class="link" data-ea="fotoweg">Abbrechen</button></div></div>';
    if (F.st === "fehler") return h + '<p class="er-warn" role="alert">' + esc(F.msg) + '</p></div></div><div class="er-btns"><button class="sbtn er-fbtn" data-ea="foto" data-v="' + F.art + '">Nochmal versuchen</button><button class="link" data-ea="fotoweg">Schließen</button></div></div>';
    var r = F.r, e = F.e;
    var sich = { hoch: "ziemlich sicher", mittel: "grob geschätzt", niedrig: "sehr unsicher" }[r.sicher];
    if (!r.istEssen) return h + '<p class="er-warn">' + (F.art === "essen" ? "Auf dem Foto ist kein Essen zu erkennen." : "Auf dem Foto ist keine Verpackung und keine Nährwerttabelle zu erkennen.") + '</p></div></div><div class="er-btns"><button class="sbtn er-fbtn" data-ea="foto" data-v="' + F.art + '">Anderes Foto</button><button class="link" data-ea="fotoweg">Schließen</button></div></div>';
    if (F.art === "essen") {
      h += '<span class="er-est">Schätzung der KI · ' + sich + "</span></div></div>";
      if (r.teile) h += '<p class="sub er-small">Erkannt: ' + esc(r.teile) + (r.portion ? " · " + esc(r.portion) : "") + "</p>";
      if (r.hinweis) h += '<p class="sub er-small">' + esc(r.hinweis) + "</p>";
      var why = konflikte([e.n, r.teile]);
      if (why.length) h += '<div class="er-warn">Achtung, könnte enthalten: ' + esc(why.join(" · ")) + "</div>";
      h += '<div class="er-form"><div class="sh-row">' + fotoMahlSelect(e.m) + '<label>Was?<input id="erFn" type="text" maxlength="80" value="' + esc(e.n) + '" autocomplete="off"></label></div>' +
        '<div class="sh-row er-4">' + fotoZahl("erFk", "kcal", e.kcal, 5000) + fotoZahl("erFp", "Eiweiß g", e.p, 500) + fotoZahl("erFc", "Kohlenh. g", e.k, 800) + fotoZahl("erFf", "Fett g", e.f, 400) + "</div>" +
        '<div class="er-chips er-fx"><span class="sub">Doch mehr oder weniger gegessen?</span><button type="button" class="pill" data-ea="fotox" data-v="0.5">× ½</button><button type="button" class="pill" data-ea="fotox" data-v="0.75">× ¾</button><button type="button" class="pill" data-ea="fotox" data-v="1.25">× 1¼</button><button type="button" class="pill" data-ea="fotox" data-v="1.5">× 1½</button></div>';
      var pl = fotoPlanFuer(e.m);
      if (pl) h += '<label class="er-tg er-fplan"><input id="erFplan" type="checkbox"' + (e.planAn ? " checked" : "") + '><span>Das war mein geplantes Essen <b>' + esc(pl.r.n) + "</b>: im Plan abhaken" + (D.vr.length ? " und die Zutaten aus der Küche nehmen" : "") + "</span></label>";
      h += '<div class="sh-msg" id="erFmsg" role="status"></div><div class="sh-btns"><button class="startbtn er-go" data-ea="fotolog">Eintragen</button><button class="sbtn er-fbtn" data-ea="foto" data-v="essen">Neues Foto</button><button class="link" data-ea="fotoweg">Verwerfen</button></div>' +
        '<p class="sub er-small">Werte vom Foto sind Schätzungen und können deutlich danebenliegen. Prüf sie kurz und korrigier, was du besser weißt.</p></div></div>';
      return h;
    }
    /* Verpackung */
    var quelle = r.gelesen ? "Nährwerte abgelesen" : r.geschaetzt ? "Nährwerte geschätzt (Tabelle nicht lesbar)" : "keine Nährwerte gefunden";
    h += '<span class="er-est' + (r.gelesen ? " ok" : "") + '">' + quelle + " · " + sich + "</span>" + (r.marke ? '<span class="sub er-small">' + esc(r.marke) + "</span>" : "") + "</div></div>";
    if (r.hinweis) h += '<p class="sub er-small">' + esc(r.hinweis) + "</p>";
    var why2 = konflikte([e.n, r.zutaten], r.al);
    if (why2.length) h += '<div class="er-warn"><b>Passt nicht zu deinem Profil:</b> ' + esc(why2.join(" · ")) + "</div>";
    h += '<div class="er-form"><div class="sh-row er-1"><label>Produkt<input id="erFn" type="text" maxlength="60" value="' + esc(e.n) + '" autocomplete="off"></label></div>' +
      '<h4 class="er-h4">Je 100 ' + (r.u === "ml" ? "ml" : "g") + '</h4><div class="sh-row er-4">' + fotoZahl("erF1k", "kcal", e.nw.kcal, 950) + fotoZahl("erF1p", "Eiweiß g", e.nw.p, 100) + fotoZahl("erF1c", "Kohlenh. g", e.nw.k, 100) + fotoZahl("erF1f", "Fett g", e.nw.f, 100) + "</div>";
    if (r.zutaten) h += '<details class="er-past"><summary>Zutaten' + (r.al.length ? " · Allergene: " + esc(r.al.map(nameVon).join(", ")) : "") + "</summary><p class=\"sub er-small\">" + esc(r.zutaten) + "</p></details>";
    else if (r.al.length) h += '<p class="sub er-small">Allergene: ' + esc(r.al.map(nameVon).join(", ")) + "</p>";
    h += '<h4 class="er-h4">In die Küche legen</h4>';
    if (F.ok.vr) h += '<p class="er-done-t">✓ ' + esc(F.ok.vr) + "</p>";
    else h += '<div class="sh-row er-vrrow"><label>Menge<input id="erFmenge" type="text" maxlength="30" value="' + esc(e.menge) + '" placeholder="z. B. 500 g" autocomplete="off"></label><label>Wo?<select id="erFort"><option value="">automatisch</option>' +
      ORTE.map(function (o) { return '<option value="' + o[0] + '"' + (o[0] === e.ort ? " selected" : "") + ">" + o[1] + "</option>"; }).join("") + '</select></label></div><div class="sh-row er-vrrow"><label>Haltbar bis<input id="erFab" type="date" value="' + esc(e.ab) + '"></label></div>' +
      '<div class="sh-btns"><button class="sbtn" data-ea="fotovr">In die Küche</button></div>';
    h += '<h4 class="er-h4">Davon gegessen</h4>';
    if (F.ok.log) h += '<p class="er-done-t">✓ ' + esc(F.ok.log) + "</p>";
    else h += '<div class="sh-row">' + fotoMahlSelect(e.m) + '<label>Menge in ' + (r.u === "ml" ? "ml" : "g") + '<input id="erFg" type="number" inputmode="decimal" min="1" max="5000" value="' + esc(e.gg) + '" placeholder="' + (r.portion ? "Portion " + r.portion : "z. B. 150") + '"></label></div>' +
      '<div class="sh-btns"><button class="sbtn" data-ea="fotoplog">Gegessen eintragen</button></div>';
    h += '<div class="sh-msg" id="erFmsg" role="status"></div><div class="sh-btns"><button class="startbtn er-go" data-ea="fotoweg">' + (F.ok.vr || F.ok.log ? "Fertig" : "Verwerfen") + '</button><button class="sbtn er-fbtn" data-ea="foto" data-v="packung">Neues Foto</button></div>' +
      '<p class="sub er-small">Prüf die abgelesenen Werte kurz mit der Packung. Nichts wird gespeichert, bevor du „In die Küche“ oder „Gegessen eintragen“ tippst.</p></div></div>';
    return h;
  }
  function heuteView() {
    var d = heute(), z = ziele(), L = tagLog(d), s = summe(L), w = D.wa[d] || 0;
    var h = "";
    if (profilLeer()) h += '<div class="card er-intro"><h3>Willkommen in deiner Küche</h3><p class="sub">Trag kurz ein, was du nicht verträgst, was du gern isst und was dein Ziel ist. Dann bekommst du Kalorienziele, passende Rezepte, einen Wochenplan und den Einkaufszettel dazu.</p><button class="startbtn er-go" data-ea="page" data-v="profil">Profil einrichten</button></div>';
    if (ui.foto && ui.foto.ziel === "heute") h += fotoCard();
    h += '<div class="card"><div class="er-th"><h3>' + esc(datLang(d)) + '</h3>' + (z.kcal ? '<span class="er-rest">' + (z.kcal - s.kcal >= 0 ? "noch " + zahl(z.kcal - s.kcal) + " kcal" : zahl(s.kcal - z.kcal) + " kcal drüber") + "</span>" : "") + "</div>";
    if (z.kcal) {
      h += '<div class="er-mrow"><span>Kalorien</span><b>' + zahl(s.kcal) + " / " + zahl(z.kcal) + " kcal</b></div>" + bar(s.kcal, z.kcal, "kc");
      h += '<div class="er-macros"><div><div class="er-mrow"><span>Eiweiß</span><b>' + Math.round(s.p) + "/" + z.p + " g</b></div>" + bar(s.p, z.p, "pr") + "</div>" +
        '<div><div class="er-mrow"><span>Kohlenhydr.</span><b>' + Math.round(s.k) + "/" + z.k + " g</b></div>" + bar(s.k, z.k, "kh") + "</div>" +
        '<div><div class="er-mrow"><span>Fett</span><b>' + Math.round(s.f) + "/" + z.f + " g</b></div>" + bar(s.f, z.f, "ft") + "</div></div>";
    } else h += '<p class="sub">Für dein Kalorienziel fehlt noch: ' + esc(z.fehlt.join(", ")) + '.</p><button class="link" data-ea="page" data-v="profil">Im Profil ergänzen</button>';
    h += "</div>";
    /* Wasser */
    var glas = Math.round(w / 250), zg = Math.round(z.wasser / 250);
    h += '<div class="card"><div class="er-th"><h3>Wasser</h3><span class="er-rest">' + zahl(w / 1000, 2) + " / " + zahl(z.wasser / 1000, 1) + " l</span></div>" + bar(w, z.wasser, "wa") +
      '<div class="er-glas" aria-hidden="true">' + Array.apply(null, Array(Math.min(16, Math.max(zg, glas)))).map(function (_, i) { return '<i class="' + (i < glas ? "on" : "") + '"></i>'; }).join("") + "</div>" +
      '<div class="er-btns"><button class="sbtn" data-ea="wasser" data-v="250">+ Glas (250 ml)</button><button class="sbtn" data-ea="wasser" data-v="500">+ Flasche (500 ml)</button>' + (w ? '<button class="sbtn" data-ea="wasser" data-v="-250" aria-label="250 ml zurücknehmen">−</button>' : "") + "</div>" +
      '<p class="sub er-small">An Trainingstagen etwa 0,5 l mehr.</p></div>';
    /* Heute im Plan */
    var pt = planTag(d);
    if (pt && Object.keys(pt).length) {
      h += '<div class="card"><h3>Heute im Plan</h3>';
      MAHL.forEach(function (m) {
        var e = pt[m[0]]; if (!e) return; var r = rezept(e.r); if (!r) return;
        var n = naehr(r, e.x), gem = L.some(function (l) { return l.r === r.id && l.m === m[0]; });
        h += '<div class="er-row"><button class="er-rn" data-ea="rezept" data-v="' + esc(r.id) + '" data-x="' + e.x + '"><span class="al">' + m[1] + '</span><b>' + esc(r.n) + '</b><span class="as">' + (e.x !== 1 ? zahl(e.x, 2) + " Portionen · " : "") + n.kcal + " kcal · " + Math.round(n.p) + ' g Eiweiß</span></button>' +
          '<button class="er-chk" data-ea="gegessen" data-v="' + esc(r.id) + '" data-m="' + m[0] + '" data-x="' + e.x + '" data-d="' + d + '" aria-pressed="' + gem + '" aria-label="' + (gem ? "Eingetragen" : "Gegessen eintragen") + '">' + (gem ? "✓" : "") + "</button></div>";
      });
      h += "</div>";
    } else if (vorlageOffen()) h += vorlageCard(vorlageOffen(), true);
    /* Gegessen */
    h += '<div class="card"><div class="er-th"><h3>Gegessen</h3></div>';
    if (!L.length) h += '<p class="sub">Noch nichts eingetragen.</p>';
    MAHL.forEach(function (m) {
      var li = L.filter(function (e) { return e.m === m[0]; }); if (!li.length) return;
      h += '<div class="er-lm">' + m[1] + "</div>";
      li.forEach(function (e) { h += '<div class="er-lrow"><span><b>' + esc(e.n) + '</b><span class="as">' + e.kcal + " kcal · " + Math.round(e.p) + " g Eiweiß" + (e.q === "foto" ? " · geschätzt vom Foto" : e.q === "packung" ? " · von der Packung" : "") + '</span></span><button class="link er-x" data-ea="logdel" data-v="' + esc(e.id) + '" aria-label="' + esc(e.n) + ' löschen">' + (ui.arm === "logdel" + e.id ? "Löschen?" : "×") + "</button></div>"; });
    });
    if (ui.logOpen) {
      h += '<div class="er-form"><div class="sh-row"><label>Mahlzeit<select id="erLm">' + MAHL.map(function (m) { return '<option value="' + m[0] + '"' + (m[0] === jetztMahl() ? " selected" : "") + ">" + m[1] + "</option>"; }).join("") + '</select></label><label>Was?<input id="erLn" type="text" maxlength="80" placeholder="z. B. Döner" autocomplete="off"></label></div>' +
        '<div class="sh-row er-3"><label>kcal<input id="erLk" type="number" inputmode="numeric" min="0" max="5000"></label><label>Eiweiß g<input id="erLp" type="number" inputmode="decimal" min="0" max="500"></label><label>Kohlenh. g<input id="erLc" type="number" inputmode="decimal" min="0" max="800"></label></div>' +
        '<div class="sh-msg" id="erLmsg" role="status"></div><div class="sh-btns"><button class="startbtn er-go" data-ea="logsave">Eintragen</button><button class="link" data-ea="logform">Abbrechen</button></div>' +
        '<p class="sub er-small">Keine Ahnung, wie viel das hat? Frag den Coach, er schätzt und trägt es nach deinem Okay ein.</p></div>';
    } else h += (window.TPFOTO ? '<div class="er-btns">' + fotoKnopf("essen", "📷 Essen fotografieren") + fotoKnopf("packung", "📷 Verpackung") + "</div>" : "") +
      '<div class="er-btns er-top"><button class="sbtn" data-ea="logform">+ Eigenes Essen</button><button class="sbtn" data-ea="page" data-v="rezepte">+ Aus Rezepten</button>' + (window.TPCOACH ? '<button class="sbtn" data-aiask="Ich habe heute gegessen: … Schätze Kalorien und Eiweiß und trag es ein.">Coach schätzen lassen</button>' : "") + "</div>";
    h += "</div>";
    /* Woche */
    var wk = []; for (var i = 6; i >= 0; i--) { var dd = addTage(d, -i); wk.push({ d: dd, s: summe(tagLog(dd)) }); }
    var mx = Math.max(z.kcal || 0, Math.max.apply(null, wk.map(function (x) { return x.s.kcal; }))) || 1;
    if (wk.some(function (x) { return x.s.kcal; })) {
      h += '<div class="card"><h3>Letzte 7 Tage</h3><div class="er-wk">' + wk.map(function (x) {
        return '<div class="er-wb' + (x.d === d ? " now" : "") + '"><span>' + (x.s.kcal ? zahl(x.s.kcal / 1000, 1) + "k" : "") + '</span><span class="er-wbb">' + (z.kcal ? '<em style="bottom:' + Math.round(z.kcal / mx * 100) + '%"></em>' : "") + '<i style="height:' + Math.round(x.s.kcal / mx * 100) + '%"></i></span><span>' + WT[new Date(x.d + "T12:00").getDay()] + "</span></div>";
      }).join("") + "</div>" + (z.kcal ? '<p class="sub er-small">Linie = dein Tagesziel von ' + zahl(z.kcal) + " kcal.</p>" : "") + "</div>";
    }
    var tp = TIPPS[D.p.fokus] || TIPPS.allgemein, dn = Math.floor(Date.now() / 864e5);
    h += '<div class="card er-tip"><b>Tipp</b><p>' + esc(tp[dn % tp.length]) + "</p></div>";
    return h;
  }
  function jetztMahl() { var hr = new Date().getHours(); return hr < 10 ? "f" : hr < 15 ? "m" : hr < 17 ? "s" : "a"; }

  function rezeptZeile(r, sk) {
    var n = naehr(r, 1), fav = D.fav.indexOf(r.id) >= 0;
    return '<button class="act er-rz" data-ea="rezept" data-v="' + esc(r.id) + '"><span class="er-ico">' + (fav ? "★" : r.eig ? "✦" : "") + '</span><span class="at"><b>' + esc(r.n) + '</b><span class="as">' + n.kcal + " kcal · " + Math.round(n.p) + " g Eiweiß · " + r.t + " Min." + (r.eig ? " · vom Coach" : "") + '</span></span><span class="er-arr" aria-hidden="true">›</span></button>';
  }
  function rezepteView() {
    var mf = ui.mf, q = ui.q.toLowerCase().trim();
    var all = alleRezepte().filter(function (r) { return !r.nr && (!mf || r.m.split(" ").indexOf(mf) >= 0); });
    var ok = all.filter(function (r) { return !verboten(r).length; }), weg = all.length - ok.length;
    var ohneGeraet = ok.filter(function (r) { return geraeteFehlen(r).length; }).length;
    if (ui.fav) ok = ok.filter(function (r) { return D.fav.indexOf(r.id) >= 0; });
    if (q) ok = ok.filter(function (r) { return (r.n + " " + zutaten(r).map(function (z) { return z.n; }).join(" ")).toLowerCase().indexOf(q) >= 0; });
    var sk = mf ? slotKcal(mf) : 0;
    ok.sort(function (a, b) { return wertung(b, sk) - wertung(a, sk); });
    var h = '<div class="chips er-sub" aria-label="Mahlzeit">' + [["", "Alle"]].concat(MAHL.map(function (m) { return [m[0], m[1]]; })).map(function (m) { return '<button type="button" class="pill" data-ea="mf" data-v="' + m[0] + '" aria-pressed="' + (mf === m[0]) + '">' + m[1] + "</button>"; }).join("") +
      '<button type="button" class="pill" data-ea="favonly" aria-pressed="' + ui.fav + '">★ Favoriten</button></div>';
    h += '<input id="erQ" class="dinput er-q" type="search" placeholder="Suchen, z. B. Lachs oder Quark" value="' + esc(ui.q) + '" autocomplete="off">';
    h += allergieHinweis();
    h += '<div class="card er-list" id="erList">' + (ok.length ? ok.map(function (r) { return rezeptZeile(r, sk); }).join("") : '<p class="sub">Keine passenden Rezepte.' + (ui.fav ? " Markiere Rezepte mit dem Stern als Favorit." : "") + "</p>") + "</div>";
    if (weg) h += '<p class="sub er-small">' + weg + (weg === 1 ? " Rezept ist" : " Rezepte sind") + " ausgeblendet, weil sie zu deinen Allergien, Unverträglichkeiten, deiner Ernährungsform oder „Mag ich nicht“ nicht passen.</p>";
    if (ohneGeraet) h += '<p class="sub er-small">' + ohneGeraet + (ohneGeraet === 1 ? " Rezept braucht" : " Rezepte brauchen") + " ein Kochgerät, das du unter Küche nicht angegeben hast. Sie bleiben in der Liste, kommen aber nicht in den Wochenplan.</p>";
    if (window.TPCOACH) h += '<div class="er-btns"><button class="sbtn" data-aiask="Schlag mir ein neues Rezept vor, das zu meinem Ernährungsprofil und meinem Ziel passt, und speichere es.">Neues Rezept vom Coach</button></div>';
    return h;
  }
  function rezeptView() {
    var r = rezept(ui.rid); if (!r) { ui.rid = ""; return rezepteView(); }
    var x = ui.por, n = naehr(r, x), fav = D.fav.indexOf(r.id) >= 0, why = verboten(r);
    var h = '<div class="er-back"><button class="link" data-ea="zurueck">← Zurück</button></div>';
    h += '<div class="card"><div class="er-th"><h3>' + esc(r.n) + '</h3><button class="er-fav" data-ea="fav" data-v="' + esc(r.id) + '" aria-pressed="' + fav + '" aria-label="Favorit">' + (fav ? "★" : "☆") + "</button></div>";
    h += '<div class="sub">' + r.t + " Min. · " + r.m.split(" ").map(function (m) { return MAHL_N[m]; }).join(", ") + (r.eig ? " · vom Coach" : "") + "</div>";
    if (why.length) h += '<div class="er-warn" role="alert"><b>Passt nicht zu deinem Profil.</b> ' + esc(why.join(" · ")) + "</div>";
    var gf = geraeteFehlen(r); if (gf.length) h += '<div class="er-warn er-gf">Dafür fehlt dir laut Küche: ' + esc(gf.join(", ")) + ".</div>";
    if (D.vr.length && !r.fix) { var dk = deckung(r, x, bestand()); if (dk > 0) h += '<p class="sub er-small">' + (dk >= 0.99 ? "Alle Zutaten sind in deiner Küche." : Math.round(dk * 100) + " % der Zutaten sind in deiner Küche.") + "</p>"; }
    h += '<div class="er-port"><span>Portionen</span><button class="sbtn" data-ea="por" data-v="-1" aria-label="Weniger">−</button><b>' + zahl(x, 2) + '</b><button class="sbtn" data-ea="por" data-v="1" aria-label="Mehr">+</button></div>';
    h += '<div class="stats er-nw"><div class="stat"><b>' + n.kcal + '</b><span>kcal</span></div><div class="stat"><b>' + Math.round(n.p) + ' g</b><span>Eiweiß</span></div><div class="stat"><b>' + Math.round(n.k) + " g / " + Math.round(n.f) + ' g</b><span>Kohlenh. / Fett</span></div></div>';
    h += '<h4 class="er-h4">Zutaten</h4><ul class="er-zl">' + zutaten(r, x).map(function (z) { return "<li><span>" + esc(z.n) + "</span><span>" + esc(zutatMenge(z)) + "</span></li>"; }).join("") + "</ul>";
    h += '<h4 class="er-h4">So geht\'s</h4><ol class="er-steps">' + r.s.map(function (s) { return "<li>" + esc(s) + "</li>"; }).join("") + "</ol>";
    h += '<div class="er-btns">' + (why.length ? "" : '<button class="startbtn er-go" data-ea="ekrezept" data-v="' + esc(r.id) + '">' + (D.vr.length ? "Was fehlt, auf den Einkaufszettel" : "Auf den Einkaufszettel") + "</button>") +
      '<select id="erRm" class="er-sel" aria-label="Mahlzeit">' + MAHL.map(function (m) { return '<option value="' + m[0] + '"' + (m[0] === (r.m.split(" ").indexOf(jetztMahl()) >= 0 ? jetztMahl() : r.m.split(" ")[0]) ? " selected" : "") + ">" + m[1] + "</option>"; }).join("") + '</select><button class="sbtn" data-ea="essen" data-v="' + esc(r.id) + '">Heute gegessen</button></div>';
    if (window.TPCOACH) h += '<div class="er-btns"><button class="link" data-aiask="' + esc("Passe das Rezept „" + r.n + "“ an mich an (z. B. mehr Eiweiß oder andere Zutat) und speichere die neue Version.") + '">Mit dem Coach anpassen</button>' + (r.eig ? '<button class="link danger" data-ea="eigdel" data-v="' + esc(r.id) + '">' + (ui.arm === "eigdel" ? "Wirklich löschen?" : "Rezept löschen") + "</button>" : "") + "</div>";
    h += '<p class="sub er-small">Nährwerte sind Schätzungen aus Durchschnittswerten. Prüfe bei Allergien immer die Zutatenliste auf der Packung.</p></div>';
    return h;
  }
  function planZeile(t, i, m, d, d0) {
    var e = t[m[0]]; if (!e) return { h: "", kcal: 0, p: 0, gem: false, da: false };
    var r = rezept(e.r); if (!r) return { h: "", kcal: 0, p: 0, gem: false, da: false };
    var n = naehr(r, e.x), bad = verboten(r).length, fehlt = geraeteFehlen(r), gem = gegessenIm(d, m[0], r.id), kann = d <= d0;
    var info = (bad ? "Passt nicht mehr zu deinem Profil · " : "") + (fehlt.length ? "Fehlt: " + fehlt.join(", ") + " · " : "") + (e.x !== 1 ? zahl(e.x, 2) + " Port. · " : "") + n.kcal + " kcal";
    var h = '<div class="er-row' + (kann ? " er-row3" : "") + (bad ? " er-bad" : "") + (gem ? " er-done" : "") + '">' +
      (kann ? '<button class="er-chk" data-ea="gegessen" data-v="' + esc(r.id) + '" data-m="' + m[0] + '" data-x="' + e.x + '" data-d="' + d + '" aria-pressed="' + gem + '" aria-label="' + esc(m[1] + (gem ? ": gegessen, Haken entfernen" : ": als gegessen abhaken")) + '">' + (gem ? "✓" : "") + "</button>" : "") +
      '<button class="er-rn" data-ea="rezept" data-v="' + esc(r.id) + '" data-x="' + e.x + '"><span class="al">' + m[1] + (gem ? " · gegessen" : "") + "</span><b>" + esc(r.n) + '</b><span class="as">' + esc(info) + "</span></button>" +
      (gem ? "<span></span>" : '<button class="er-swap" data-ea="swap" data-v="' + i + '" data-m="' + m[0] + '" aria-label="' + m[1] + ' tauschen">⇄</button>') + "</div>";
    return { h: h, kcal: n.kcal, p: n.p, gem: gem, da: true };
  }
  function planTagCard(t, i, d0) {
    var d = addTage(D.wp.start, i), sum = { kcal: 0, p: 0 }, rows = "", anz = 0, gem = 0;
    MAHL.forEach(function (m) { var z = planZeile(t, i, m, d, d0); if (!z.da) return; rows += z.h; sum.kcal += z.kcal; sum.p += z.p; anz++; if (z.gem) gem++; });
    var titel = d === d0 ? "Heute" : d === addTage(d0, -1) ? "Gestern, " + datKurz(d) : datLang(d);
    return '<div class="card er-day"><div class="er-th"><h3>' + esc(titel) + '</h3><span class="er-rest">' + (d <= d0 && anz ? gem + " von " + anz + " gegessen" : zahl(sum.kcal) + " kcal · " + Math.round(sum.p) + " g Eiweiß") + "</span></div>" + (rows || '<p class="sub">Keine Mahlzeiten geplant.</p>') + "</div>";
  }
  function planView() {
    var h = "", z = ziele(), vo = vorlageOffen(), va = vorlageAktiv();
    if (vo) h += vorlageCard(vo);
    if (!planAktiv()) {
      h += '<div class="card"><h3>Wochenplan</h3><p class="sub">Ich stelle dir 7 Tage aus Rezepten zusammen, die zu deinem Profil passen' + (z.kcal ? ", mit Portionen passend zu deinen " + zahl(z.kcal) + " kcal" : "") + ". " +
        (D.vr.length ? "Was in deiner Küche vorrätig ist, kommt zuerst dran, was bald abläuft, noch früher. " : "") + (D.p.geraete.length ? "Nur Rezepte, für die du die Kochgeräte hast. " : "") +
        'Einzelne Mahlzeiten kannst du tauschen, der Einkaufszettel zeigt dann nur, was dir noch fehlt.</p>' + allergieHinweis() +
        '<button class="startbtn er-go" data-ea="plan">Woche planen</button>' + (D.wp ? '<p class="sub er-small">Dein letzter Plan ist abgelaufen.</p>' : "") + "</div>";
      if (!D.vr.length) h += '<p class="sub er-small">Tipp: Trag unter Küche ein, was du da hast und welche Kochgeräte du besitzt. Dann plant die App damit.</p>';
      return h;
    }
    var d0 = heute(), fehlt = wkOffen();
    if (va) h += '<div class="card er-tip"><b>' + esc(va.n) + "</b><p>" + esc(va.tipp) + "</p></div>";
    h += '<div class="er-btns er-top"><button class="startbtn er-go" data-ea="page" data-v="einkauf">' + (fehlt ? "Einkaufszettel · " + fehlt + " fehlen" : "Einkaufszettel") + '</button><button class="sbtn" data-ea="plan">' + (ui.arm === "plan" ? "Wirklich neu?" : "Neu planen") + "</button></div>";
    h += '<p class="sub er-small">Hak ab, was du gegessen hast: Es zählt in „Heute“, die Zutaten gehen aus deinem Vorrat, und der Einkaufszettel rechnet neu.</p>';
    var vorbei = [];
    D.wp.tage.forEach(function (t, i) { var d = addTage(D.wp.start, i); if (d < d0) vorbei.push(planTagCard(t, i, d0)); else h += planTagCard(t, i, d0); });
    if (vorbei.length) h += '<details class="er-past"><summary>Vergangene Tage (' + vorbei.length + ")</summary>" + vorbei.reverse().join("") + "</details>";
    if (D.p.mahl.length < 4) h += '<p class="sub er-small">Nicht geplant: ' + MAHL.filter(function (m) { return D.p.mahl.indexOf(m[0]) < 0; }).map(function (m) { return m[1]; }).join(", ") + ". Die Kalorien dafür bleiben frei. Ändern im Profil.</p>";
    if (window.TPCOACH) h += '<div class="er-btns"><button class="sbtn" data-aiask="Sieh dir meinen Wochenplan beim Essen an. Passt er zu meinem Training diese Woche? Was würdest du ändern?">Plan mit dem Coach besprechen</button></div>';
    return h;
  }
  function ekKnopf(id, act, ok, name, mg, extra) {
    return '<button type="button" class="er-eki" data-ea="' + act + '" data-v="' + esc(id) + '" aria-pressed="' + ok + '"><span class="er-box" aria-hidden="true">' + (ok ? "✓" : "") + '</span><span class="er-ekn">' + esc(name) + (extra ? '<span class="as">' + esc(extra) + "</span>" : "") + "</span>" + (mg ? '<span class="er-ekm">' + esc(mg) + "</span>" : "") + "</button>";
  }
  function einkaufView() {
    var h = '<div class="card er-ekadd"><label class="nlabel" for="erEk">Etwas hinzufügen</label><div class="er-inrow"><input id="erEk" class="dinput" type="text" maxlength="80" placeholder="z. B. 2 Liter Milch" autocomplete="off"><button class="startbtn er-go" data-ea="ekadd">+</button></div><div class="sh-msg" id="erEkMsg" role="status"></div></div>';
    var pb = planAktiv() ? planBedarf() : [], wk = D.wp ? D.wp.wk : {}, wkAn = pb.filter(function (b) { return wk[b.key]; }).length;
    if (planAktiv() && offene().length) {
      var ende = addTage(D.wp.start, D.wp.tage.length - 1);
      if (pb.length) {
        h += '<div class="er-th er-ekh"><h3>Für deinen Essensplan</h3><span class="sub">' + (pb.length - wkAn) + " offen</span></div>" +
          '<p class="sub er-small">Nur was dir für die offenen Mahlzeiten bis ' + esc(datLang(ende)) + " fehlt. Dein Vorrat ist schon abgezogen. Die Liste rechnet neu, wenn du tauschst, abhakst oder einkaufst.</p>";
        KAT_ORDER.forEach(function (k) {
          var li = pb.filter(function (b) { return b.k === k; }); if (!li.length) return;
          li.sort(function (a, b) { return (!!wk[a.key] - !!wk[b.key]) || a.n.localeCompare(b.n, "de"); });
          h += '<h4 class="er-h4">' + KAT[k] + (k === "go" ? ' <span class="sub">(hast du das noch?)</span>' : "") + '</h4><div class="card er-ek">' + li.map(function (b) {
            var nm = b.z ? Z[b.z][0] : b.n, mg = b.g != null ? menge({ g: kaufMenge(b), u: b.u, z: b.z, k: b.k, mt: "" }) : "";
            return ekKnopf(b.key, "wktog", !!wk[b.key], nm, mg, b.hat && b.hat !== Infinity && b.g != null ? vrMenge({ g: b.hat, u: b.u, z: b.z }) + " schon da" : "");
          }).join("") + "</div>";
        });
      } else h += '<div class="card er-tip"><b>Alles da</b><p>Für die offenen Mahlzeiten in deinem Essensplan hast du alles in der Küche.</p></div>';
    }
    var offen = D.ek.filter(function (e) { return !e.ok; }).length, erl = D.ek.length - offen;
    if (D.ek.length) {
      h += '<div class="er-th er-ekh"><h3>' + (pb.length ? "Weitere Artikel" : "Einkaufszettel") + '</h3><span class="sub">' + offen + " offen · " + erl + " erledigt</span></div>";
      KAT_ORDER.forEach(function (k) {
        var li = D.ek.filter(function (e) { return e.k === k; }); if (!li.length) return;
        li.sort(function (a, b) { return (a.ok - b.ok) || a.n.localeCompare(b.n, "de"); });
        h += '<h4 class="er-h4">' + KAT[k] + (k === "go" ? ' <span class="sub">(Vorrat prüfen)</span>' : "") + '</h4><div class="card er-ek">' + li.map(function (e) { return ekKnopf(e.id, "ektog", e.ok, e.n, menge(e)); }).join("") + "</div>";
      });
    } else if (!pb.length) h += '<p class="sub">Dein Einkaufszettel ist leer. Plan deine Woche, dann steht hier, was dir fehlt. Oder leg Rezepte einzeln drauf.</p><div class="er-btns"><button class="sbtn" data-ea="page" data-v="plan">Zum Wochenplan</button><button class="sbtn" data-ea="page" data-v="rezepte">Zu den Rezepten</button></div>';
    if (wkAn || erl) h += '<div class="er-btns"><button class="startbtn er-go" data-ea="ekfertig">Einkauf fertig: ' + (wkAn + erl) + " in die Küche</button></div>" + '<p class="sub er-small">Alles Abgehakte kommt mit Menge in deinen Vorrat. Prüf danach unter Küche kurz die Mengen.</p>';
    if (pb.length || D.ek.length) h += '<div class="er-btns"><button class="sbtn" data-ea="ekteilen">Teilen oder kopieren</button>' + (erl ? '<button class="sbtn" data-ea="ekclean">Erledigte nur entfernen</button>' : "") + (D.ek.length ? '<button class="link danger" data-ea="ekleer">' + (ui.arm === "ekleer" ? "Wirklich alle eigenen Artikel löschen?" : "Eigene Artikel löschen") + "</button>" : "") + "</div>";
    return h;
  }
  function ekText() {
    var t = "Einkaufszettel\n", pb = planAktiv() ? planBedarf().filter(function (b) { return !D.wp.wk[b.key]; }) : [];
    KAT_ORDER.forEach(function (k) {
      var a = pb.filter(function (b) { return b.k === k; }).map(function (b) { var m = b.g != null ? menge({ g: kaufMenge(b), u: b.u, z: b.z, k: b.k, mt: "" }) : ""; return "☐ " + (b.z ? Z[b.z][0] : b.n) + (m ? " – " + m : ""); });
      var c = D.ek.filter(function (e) { return e.k === k && !e.ok; }).map(function (e) { var m = menge(e); return "☐ " + e.n + (m ? " – " + m : ""); });
      if (a.length || c.length) t += "\n" + KAT[k] + "\n" + a.concat(c).join("\n") + "\n";
    });
    return t;
  }
  function vrZeile(e, d3) {
    var d0 = heute();
    if (ui.vrEdit === e.id) {
      return '<div class="er-vre"><b>' + esc(e.n) + "</b>" + (e.nw ? '<span class="sub er-small"> · je 100 ' + e.u + ": " + e.nw.kcal + " kcal, " + zahl(e.nw.p, 1) + " g Eiweiß</span>" : "") + '<div class="sh-row"><label>Menge<input id="erVeM" type="text" maxlength="30" value="' + esc(vrMenge(e)) + '" placeholder="leer = genug da" autocomplete="off"></label><label>Wo?<select id="erVeO">' +
        ORTE.map(function (o) { return '<option value="' + o[0] + '"' + (o[0] === e.ort ? " selected" : "") + ">" + o[1] + "</option>"; }).join("") + '</select></label></div><div class="sh-row"><label>Haltbar bis<input id="erVeA" type="date" value="' + esc(e.ab) + '"></label></div>' +
        '<div class="sh-btns"><button class="startbtn er-go" data-ea="vrsave" data-v="' + esc(e.id) + '">Speichern</button><button class="sbtn" data-ea="vrdel" data-v="' + esc(e.id) + '">' + (ui.arm === "vrdel" + e.id ? "Wirklich weg?" : "Aufgebraucht") + '</button><button class="link" data-ea="vredit" data-v="">Abbrechen</button></div></div>';
    }
    var ab = e.ab ? (e.ab < d0 ? "abgelaufen" : e.ab === d0 ? "heute weg" : "bis " + datKurz(e.ab)) : "";
    return '<button type="button" class="er-eki er-vri" data-ea="vredit" data-v="' + esc(e.id) + '"><span class="er-ekn">' + esc(e.n) + "</span>" + (ab ? '<span class="er-ab' + (e.ab <= d3 ? " bald" : "") + '">' + esc(ab) + "</span>" : "<span></span>") + '<span class="er-ekm">' + esc(vrMenge(e) || "da") + "</span></button>";
  }
  function kuecheView() {
    var h = "", d0 = heute(), d3 = addTage(d0, 3);
    if (ui.foto && ui.foto.ziel === "kueche") h += fotoCard();
    h += '<div class="card"><h3>Was hast du da?</h3><p class="sub">Trag ein, was in Kühlschrank, Vorratsschrank und Tiefkühler ist. Der Wochenplan nimmt zuerst, was da ist (was bald abläuft, zuerst), und der Einkaufszettel zeigt nur, was fehlt.</p>' +
      '<div class="er-inrow"><input id="erVr" class="dinput" type="text" maxlength="80" placeholder="z. B. 500 g Haferflocken oder 6 Eier" autocomplete="off"><button class="startbtn er-go" data-ea="vradd" aria-label="Hinzufügen">+</button></div>' +
      '<div class="sh-row er-vrrow"><label>Wo?<select id="erVrOrt"><option value="">automatisch</option>' + ORTE.map(function (o) { return '<option value="' + o[0] + '">' + o[1] + "</option>"; }).join("") + '</select></label><label>Haltbar bis (optional)<input id="erVrAb" type="date" min="' + d0 + '"></label></div>' +
      '<div class="sh-msg" id="erVrMsg" role="status"></div>' +
      (window.TPFOTO ? '<div class="er-btns">' + fotoKnopf("packung", "📷 Verpackung fotografieren") + '<span class="sub er-small">liest Menge, Nährwerte und Haltbarkeit ab</span></div>' : "");
    var grund = GRUND.filter(function (id) { return istZ(id) && !D.vr.some(function (e) { return vrKey(e) === id; }); });
    if (grund.length) h += '<h4 class="er-h4">Grundvorrat mit einem Tipp</h4><div class="er-chips">' + grund.map(function (id) { return '<button type="button" class="pill" data-ea="vrquick" data-v="' + id + '">+ ' + esc(Z[id][0]) + "</button>"; }).join("") + "</div>";
    h += "</div>";
    if (D.vr.length) {
      var B = bestand(), kochen = erlaubt("").map(function (r) { return { r: r, c: deckung(r, 1, B) }; }).filter(function (o) { return o.c >= 0.6; }).sort(function (a, b) { return b.c - a.c; }).slice(0, 5);
      if (kochen.length) h += '<h4 class="er-h4">Damit kannst du jetzt kochen</h4><div class="card er-list">' + kochen.map(function (o) {
        var n = naehr(o.r, 1);
        return '<button class="act er-rz" data-ea="rezept" data-v="' + esc(o.r.id) + '"><span class="er-ico">' + (o.c >= 0.99 ? "✓" : "") + '</span><span class="at"><b>' + esc(o.r.n) + '</b><span class="as">' + (o.c >= 0.99 ? "alles da" : Math.round(o.c * 100) + " % da") + " · " + n.kcal + " kcal · " + o.r.t + ' Min.</span></span><span class="er-arr" aria-hidden="true">›</span></button>';
      }).join("") + "</div>";
      ORTE.forEach(function (o) {
        var li = D.vr.filter(function (e) { return e.ort === o[0]; }); if (!li.length) return;
        li.sort(function (a, b) { return ((a.ab || "9") < (b.ab || "9") ? -1 : (a.ab || "9") > (b.ab || "9") ? 1 : 0) || a.n.localeCompare(b.n, "de"); });
        h += '<h4 class="er-h4">' + o[1] + ' <span class="sub">(' + li.length + ')</span></h4><div class="card er-ek">' + li.map(function (e) { return vrZeile(e, d3); }).join("") + "</div>";
      });
      h += '<p class="sub er-small">Tipp auf einen Eintrag ändert Menge, Ort oder Haltbarkeit. Hakst du im Essensplan eine Mahlzeit ab, zieht die App die Zutaten hier ab. Ohne Menge heißt: genug da.</p>';
      h += '<div class="er-btns"><button class="link danger" data-ea="vrleer">' + (ui.arm === "vrleer" ? "Wirklich alles löschen?" : "Vorrat leeren") + "</button></div>";
    } else h += '<p class="sub">Noch nichts eingetragen. Tipp: Nach dem Einkauf auf dem Einkaufszettel „Einkauf fertig“ tippen, dann landet alles Abgehakte hier.</p>';
    h += '<div class="card"><h3>Deine Kochgeräte</h3><p class="sub">Rezepte, für die dir ein Gerät fehlt, kommen nicht in den Wochenplan.' + (D.p.geraete.length ? "" : " Solange nichts gewählt ist, gelten alle Rezepte.") + "</p>" + chips("geraete", GERAETE, D.p.geraete) + "</div>";
    if (window.TPCOACH) h += '<div class="er-btns"><button class="sbtn" data-aiask="Was kann ich heute mit dem kochen, was in meiner Küche ist? Berücksichtige meine Kochgeräte und was bald abläuft.">Coach fragen: Was koche ich damit?</button></div>';
    return h;
  }
  function gewichtView() {
    var g = D.gew, kg = gewicht(), tr = trend(), P = D.p, d = heute();
    var heuteG = g.filter(function (x) { return x.d === d; })[0];
    var h = '<div class="card"><h3>Gewicht eintragen</h3><div class="er-inrow"><input id="erKg" class="dinput" type="number" inputmode="decimal" step="0.1" min="20" max="400" placeholder="kg" value="' + (heuteG ? heuteG.kg : "") + '" aria-label="Gewicht in kg"><input id="erKgD" class="dinput er-date" type="date" value="' + d + '" max="' + d + '" aria-label="Datum"><button class="startbtn er-go" data-ea="kgsave">Speichern</button></div><div class="sh-msg" id="erKgMsg" role="status"></div><p class="sub er-small">Am besten morgens nach dem Aufstehen, vor dem Frühstück. Schwankungen von 1–2 kg von Tag zu Tag sind normal (Wasser, Salz, Training).</p></div>';
    if (!g.length) return h;
    var w7 = g.filter(function (x) { return tageZwischen(x.d, d) >= 7; }).slice(-1)[0], w30 = g.filter(function (x) { return tageZwischen(x.d, d) >= 30; }).slice(-1)[0];
    function df(a) { if (!a) return "–"; var v = kg - a.kg; return (v > 0 ? "+" : v < 0 ? "−" : "±") + zahl(Math.abs(v), 1) + " kg"; }
    h += '<div class="stats"><div class="stat"><b>' + zahl(kg, 1) + ' kg</b><span>aktuell</span></div><div class="stat"><b>' + df(w7) + '</b><span>7 Tage</span></div><div class="stat"><b>' + df(w30) + "</b><span>30 Tage</span></div></div>";
    h += '<div class="card">' + gewChart() + '<div class="er-leg"><span><i class="er-l1"></i>Messung</span><span><i class="er-l2"></i>7-Tage-Schnitt</span>' + (P.zielkg ? '<span><i class="er-l3"></i>Ziel ' + zahl(P.zielkg, 1) + " kg</span>" : "") + "</div>";
    if (tr != null) {
      var txt = "Trend der letzten 4 Wochen: " + (Math.abs(tr) < 0.05 ? "stabil" : (tr > 0 ? "+" : "−") + zahl(Math.abs(tr), 2) + " kg pro Woche") + ".";
      if (P.zielkg && Math.abs(kg - P.zielkg) >= 0.3) {
        var rest = P.zielkg - kg;
        if (tr && rest / tr > 0) { var wo = Math.ceil(rest / tr); txt += " So erreichst du " + zahl(P.zielkg, 1) + " kg in etwa " + wo + (wo === 1 ? " Woche." : " Wochen."); }
        else txt += " Zum Ziel fehlen noch " + zahl(Math.abs(rest), 1) + " kg.";
      }
      if (P.ziel === "abnehmen" && tr < -1) txt += " Das ist recht schnell. Mehr als 1 kg pro Woche kostet oft Muskeln, iss eher etwas mehr.";
      if (P.ziel === "zunehmen" && tr > 0.6) txt += " Das ist recht schnell. Für Muskelaufbau reichen 0,25–0,5 kg pro Woche.";
      if (P.ziel === "abnehmen" && tr > 0.1) txt += " Dein Gewicht steigt, obwohl du abnehmen willst. Prüfe dein Essen im Tagebuch oder frag den Coach.";
      h += '<p class="er-trend">' + esc(txt) + "</p>";
    }
    if (P.cm) { var bmi = kg / Math.pow(P.cm / 100, 2); h += '<p class="sub er-small">BMI ' + zahl(bmi, 1) + ". Bei viel Muskelmasse sagt der BMI wenig aus; der Verlauf ist wichtiger.</p>"; }
    h += "</div>";
    h += '<h4 class="er-h4">Messungen</h4><div class="card er-list">' + g.slice(-12).reverse().map(function (x) {
      return '<div class="er-lrow"><span><b>' + zahl(x.kg, 1) + ' kg</b><span class="as">' + esc(datLang(x.d)) + '</span></span><button class="link er-x" data-ea="kgdel" data-v="' + x.d + '" aria-label="Messung löschen">' + (ui.arm === "kgdel" + x.d ? "Löschen?" : "×") + "</button></div>";
    }).join("") + "</div>";
    if (window.TPCOACH) h += '<div class="er-btns"><button class="sbtn" data-aiask="Wie entwickelt sich mein Gewicht im Verhältnis zu meinem Ziel? Muss ich bei Kalorien oder Training etwas ändern?">Verlauf mit dem Coach besprechen</button></div>';
    return h;
  }
  function inp(id, k, v, ph, extra) { return '<input id="' + id + '" data-ep="' + k + '" ' + (extra || 'type="number" inputmode="decimal"') + ' value="' + esc(v == null ? "" : v) + '" placeholder="' + esc(ph || "") + '" autocomplete="off">'; }
  function profilView() {
    var P = D.p, z = ziele(), kg = gewicht();
    var h = '<div class="card"><h3>Allergien</h3><p class="sub">Was du hier wählst, wird bei allen Rezepten, im Wochenplan und beim Coach strikt ausgeschlossen.</p>' +
      '<div class="er-chips">' + ALLERG.map(function (a) { var on = P.allerg.indexOf(a.id) >= 0; return '<button type="button" class="pill er-al" data-ea="tog" data-k="allerg" data-v="' + a.id + '" aria-pressed="' + on + '">' + (on ? "✕ " : "") + esc(a.n) + (a.d ? '<span class="er-ps">' + esc(a.d) + "</span>" : "") + "</button>"; }).join("") + "</div>" +
      '<h4 class="er-h4">Unverträglichkeiten</h4><div class="er-chips">' + UNVER.map(function (a) { var on = P.unver.indexOf(a.id) >= 0; return '<button type="button" class="pill er-al" data-ea="tog" data-k="unver" data-v="' + a.id + '" aria-pressed="' + on + '">' + (on ? "✕ " : "") + esc(a.n) + '<span class="er-ps">' + esc(a.d) + "</span></button>"; }).join("") + "</div>" +
      '<label class="nlabel er-lab" for="erNicht">Mag ich nicht oder vertrage ich nicht</label><input id="erNicht" class="dinput" data-ep="nicht" type="text" maxlength="300" value="' + esc(P.nicht) + '" placeholder="z. B. Pilze, Koriander, Rosenkohl" autocomplete="off"><p class="sub er-small">Mit Komma trennen. Diese Zutaten fliegen auch raus.</p>' +
      '<p class="sub er-small">Die App erkennt Zutaten über ihre Namen. Prüfe bei echten Allergien immer zusätzlich die Packung.</p></div>';
    h += '<div class="card"><h3>Was isst du gern?</h3><h4 class="er-h4">Ernährungsform</h4>' + chips("form", FORMEN, P.form) +
      '<h4 class="er-h4">Lieblingsküchen</h4>' + chips("kueche", KUECHE, P.kueche) +
      '<label class="nlabel er-lab" for="erGern">Lieblingszutaten</label><input id="erGern" class="dinput" data-ep="gern" type="text" maxlength="300" value="' + esc(P.gern) + '" placeholder="z. B. Lachs, Süßkartoffel, Quark" autocomplete="off">' +
      '<label class="ctog er-tg"><input type="checkbox" data-ep="schnell"' + (P.schnell ? " checked" : "") + "> Am liebsten schnell (bis 20 Minuten)</label>" +
      '<h4 class="er-h4">Diese Mahlzeiten planen</h4>' + chips("mahl", MAHL.map(function (m) { return [m[0], m[1]]; }), P.mahl) + "</div>";
    h += '<div class="card"><h3>Dein Ziel</h3>' + chips("ziel", ZIELE, P.ziel);
    if (P.ziel !== "halten") h += '<h4 class="er-h4">Tempo</h4>' + chips("tempo", (P.ziel === "abnehmen" ? [[0.25, "sanft · 0,25 kg/Woche"], [0.5, "normal · 0,5 kg/Woche"], [0.75, "zügig · 0,75 kg/Woche"]] : [[0.25, "langsam · 0,25 kg/Woche"], [0.5, "zügig · 0,5 kg/Woche"]]).map(function (x) { return [String(x[0]), x[1]]; }), String(P.tempo));
    h += '<h4 class="er-h4">Trainingsfokus</h4>' + chips("fokus", FOKUS, P.fokus) + "</div>";
    h += '<div class="card"><h3>Über dich</h3><div class="sh-row"><label>Geschlecht<select data-ep="sex"><option value="">keine Angabe</option><option value="m"' + (P.sex === "m" ? " selected" : "") + '>männlich</option><option value="w"' + (P.sex === "w" ? " selected" : "") + ">weiblich</option></select></label><label>Alter" + inp("erAlter", "alter", P.alter, "Jahre", 'type="number" inputmode="numeric" min="10" max="110"') + "</label></div>" +
      '<div class="sh-row"><label>Größe (cm)' + inp("erCm", "cm", P.cm, "cm", 'type="number" inputmode="numeric" min="100" max="250"') + "</label><label>Gewicht heute (kg)" + inp("erKgP", "kgheute", kg, "kg", 'type="number" inputmode="decimal" step="0.1" min="20" max="400"') + "</label></div>" +
      '<div class="sh-row"><label>Zielgewicht (kg, optional)' + inp("erZk", "zielkg", P.zielkg, "kg", 'type="number" inputmode="decimal" step="0.1" min="30" max="300"') + "</label></div>" +
      '<h4 class="er-h4">Wie aktiv bist du insgesamt?</h4>' + chips("akt", AKT.map(function (a) { return [a[0], a[2], "", a[3]]; }), P.akt) + "</div>";
    h += '<div class="card"><h3>Deine Tagesziele</h3>';
    if (z.kcal) {
      h += '<div class="stats er-nw"><div class="stat"><b>' + zahl(z.kcal) + '</b><span>kcal</span></div><div class="stat"><b>' + z.p + ' g</b><span>Eiweiß</span></div><div class="stat"><b>' + z.k + " / " + z.f + ' g</b><span>Kohlenh. / Fett</span></div></div>';
      h += '<p class="sub er-small">' + (z.bmr ? "Grundumsatz ca. " + zahl(z.bmr) + " kcal, mit Alltag und Training ca. " + zahl(z.tdee) + " kcal. " : "") + (z.diff ? (z.diff < 0 ? "Minus " : "Plus ") + zahl(Math.abs(z.diff)) + " kcal für dein Ziel. " : "") + (z.boden ? "Weniger als dein Grundumsatz plant die App nicht. " : "") + (z.manuell ? "Kalorien von dir festgelegt. " : "") + "Eiweiß " + (P.protein ? "von dir festgelegt" : zahl(z.gpk, 1) + " g pro kg Körpergewicht") + ". Wasser " + zahl(z.wasser / 1000, 1) + " l.</p>";
    } else h += '<p class="sub">Trag Alter, Größe und Gewicht ein, dann rechne ich deine Ziele aus. Fehlt: ' + esc(z.fehlt.join(", ")) + ".</p>";
    h += '<div class="sh-row"><label>Eigenes Kalorienziel' + inp("erKcal", "kcal", P.kcal, "automatisch", 'type="number" inputmode="numeric" min="1000" max="6000"') + "</label><label>Eigenes Eiweißziel (g)" + inp("erProt", "protein", P.protein, "automatisch", 'type="number" inputmode="numeric" min="30" max="400"') + "</label></div>" +
      '<p class="sub er-small">Leer lassen = automatisch. Die Werte sind Richtwerte für gesunde Erwachsene. Bei Krankheit, Schwangerschaft oder Essstörung bitte mit Ärztin oder Ernährungsberatung absprechen.</p></div>';
    if (window.TPCOACH) h += '<div class="er-btns"><button class="sbtn" data-aiask="Sieh dir mein Ernährungsprofil und meine Ziele an. Passen Kalorien und Eiweiß zu meinem Training? Was empfiehlst du?">Ziele mit dem Coach prüfen</button></div>';
    return h;
  }

  function inner() {
    load();
    var h = nav();
    if (ui.rid) return h + rezeptView();
    if (ui.page === "rezepte") return h + rezepteView();
    if (ui.page === "plan") return h + planView();
    if (ui.page === "einkauf") return h + einkaufView();
    if (ui.page === "kueche") return h + kuecheView();
    if (ui.page === "gewicht") return h + gewichtView();
    if (ui.page === "profil") return h + profilView();
    return h + heuteView();
  }
  function draw() {
    var root = document.getElementById("erView"); if (!root) return;
    var nv = root.querySelector(".er-nav"), sx = nv ? nv.scrollLeft : 0;
    root.innerHTML = inner();
    nv = root.querySelector(".er-nav"); if (nv) nv.scrollLeft = sx;
  }
  function go(p) { ui.page = p; ui.rid = ""; ui.arm = ""; ui.vrEdit = ""; draw(); window.scrollTo(0, 0); }

  /* ---------- Ereignisse ---------- */
  function act(a, t) {
    var v = t.getAttribute("data-v"), arm = ui.arm; ui.arm = "";
    if (a === "page") { ui.logOpen = false; fotoSync(); go(v); return; }
    if (a === "set" || a === "tog") {
      var k = t.getAttribute("data-k");
      if (a === "set") D.p[k] = k === "tempo" ? parseFloat(v) : v;
      else { var l = D.p[k], i = l.indexOf(v); if (i >= 0) l.splice(i, 1); else l.push(v); }
      save(); draw(); return;
    }
    if (a === "wasser") { var d = heute(); D.wa[d] = Math.max(0, (D.wa[d] || 0) + parseInt(v, 10)); save(); buzz(15); draw(); return; }
    if (a === "gegessen") {
      var r = rezept(v), m = t.getAttribute("data-m"), x = parseFloat(t.getAttribute("data-x")) || 1, dd = t.getAttribute("data-d");
      if (!isIso(dd) || dd > heute()) dd = heute();
      var ex = D.log.filter(function (e) { return e.d === dd && e.r === v && e.m === m; })[0];
      if (ex) { zurueckLegen(ex.vb); D.log = D.log.filter(function (e) { return e !== ex; }); if (ex.vb && ex.vb.length) say("Zutaten zurück in den Vorrat gelegt."); }
      else if (r) { var le = logRezept(r, x, m, dd); buzz(20); if (le.vb) say("Abgehakt. " + le.vb.length + (le.vb.length === 1 ? " Zutat" : " Zutaten") + " aus dem Vorrat genommen."); }
      save(); var gy = window.scrollY; draw(); window.scrollTo(0, gy); return;
    }
    if (a === "foto") {
      if (!window.TPFOTO) return;
      fotoSync(); var fz = ui.foto && ui.foto.ziel ? ui.foto.ziel : (ui.page === "kueche" ? "kueche" : "heute");
      if (!window.TPFOTO.hatSchluessel()) { fotoNr++; ui.foto = { art: v, ziel: fz, st: "key", ok: {} }; draw(); fotoZeigen(); return; }
      if (window.TPFOTO.nativ()) { fotoNr++; ui.foto = { art: v, ziel: fz, st: "wahl", ok: {} }; draw(); fotoZeigen(); return; }
      window.TPFOTO.waehlen(false, function (file) { load(); fotoStart(v, fz, file); }); return;
    }
    if (a === "fotowahl") { if (!ui.foto) return; var fa = ui.foto.art, fz2 = ui.foto.ziel; window.TPFOTO.waehlen(t.getAttribute("data-k") === "kamera", function (file) { load(); fotoStart(fa, fz2, file); }); return; }
    if (a === "fotoweg") { fotoNr++; ui.foto = null; draw(); return; }
    if (a === "fotox") {
      fotoSync(); var fe = ui.foto && ui.foto.e, fx = parseFloat(v); if (!fe || !fx) return;
      ["kcal", "p", "k", "f"].forEach(function (q) { var n0 = num(fe[q], 0, 10000); if (n0 != null) fe[q] = q === "kcal" ? Math.round(n0 * fx) : Math.round(n0 * fx * 10) / 10; });
      draw(); return;
    }
    if (a === "fotolog") {
      fotoSync(); var F = ui.foto; if (!F || !F.e) return;
      var fmsg = document.getElementById("erFmsg"), fn = str(F.e.n, 80), fk = num(F.e.kcal, 0, 5000);
      if (!fn) { fmsg.textContent = "Wie heißt das Essen?"; return; }
      if (fk == null) { fmsg.textContent = "Trag die Kalorien ein (geschätzt reicht)."; return; }
      var fl = { id: uid("l"), d: heute(), m: F.e.m, n: fn, kcal: Math.round(fk), p: num(F.e.p, 0, 500) || 0, k: num(F.e.k, 0, 800) || 0, f: num(F.e.f, 0, 400) || 0, q: "foto" };
      var fpl = F.e.planAn ? fotoPlanFuer(F.e.m) : null;
      if (fpl) { fl.r = fpl.r.id; fl.x = fpl.x; var fvb = verbrauchen(fpl.r, fpl.x); if (fvb.length) fl.vb = fvb; }
      D.log.push(fl); fotoNr++; ui.foto = null; save(); buzz(20);
      say("„" + fn + "“ eingetragen" + (fpl ? ", im Plan abgehakt" + (fl.vb ? " und " + fl.vb.length + (fl.vb.length === 1 ? " Zutat" : " Zutaten") + " aus der Küche genommen" : "") : "") + ".");
      draw(); return;
    }
    if (a === "fotovr") {
      fotoSync(); var P2 = ui.foto; if (!P2 || !P2.e || P2.ok.vr) return;
      var pmsg = document.getElementById("erFmsg"), pn = str(P2.e.n, 60);
      if (!pn) { pmsg.textContent = "Wie heißt das Produkt?"; return; }
      var pp = parseMenge((str(P2.e.menge, 30) ? str(P2.e.menge, 30) + " " : "") + pn);
      if (pp.g == null && P2.e.menge && !pp.mt) pp.mt = str(P2.e.menge, 30);
      pp.n = pn; pp.ort = ORTE.some(function (o) { return o[0] === P2.e.ort; }) ? P2.e.ort : ""; pp.ab = isIso(P2.e.ab) ? P2.e.ab : "";
      pp.nw = { kcal: P2.e.nw.kcal, p: P2.e.nw.p, k: P2.e.nw.k, f: P2.e.nw.f };
      var pit = vrAdd(pp); if (!pit) { pmsg.textContent = "Der Vorrat ist voll (400 Einträge)."; return; }
      P2.vrId = pit.id; P2.ok.vr = pit.n + (vrMenge(pit) ? " (" + vrMenge(pit) + ")" : "") + " im " + ortName(pit.ort) + ".";
      save(); buzz(15); draw(); return;
    }
    if (a === "fotoplog") {
      fotoSync(); var P3 = ui.foto; if (!P3 || !P3.e || P3.ok.log) return;
      var qmsg = document.getElementById("erFmsg"), qn = str(P3.e.n, 60), qg = num(P3.e.gg, 1, 5000), qk = num(P3.e.nw.kcal, 0, 950), qu = P3.r.u === "ml" ? "ml" : "g";
      if (qg == null) { qmsg.textContent = "Wie viel hast du gegessen? Menge in " + qu + "."; return; }
      if (!qk) { qmsg.textContent = "Trag die kcal je 100 " + qu + " ein."; return; }
      var qf = qg / 100, ql = { id: uid("l"), d: heute(), m: P3.e.m, n: (qn || "Produkt") + " (" + Math.round(qg) + " " + qu + ")", kcal: Math.round(qk * qf), p: Math.round((num(P3.e.nw.p, 0, 100) || 0) * qf * 10) / 10, k: Math.round((num(P3.e.nw.k, 0, 100) || 0) * qf * 10) / 10, f: Math.round((num(P3.e.nw.f, 0, 100) || 0) * qf * 10) / 10, q: "packung" };
      /* Lag die Packung gerade in die Küche, dort abziehen (beim Löschen des Eintrags kommt es zurück) */
      var qv = P3.vrId && D.vr.filter(function (x) { return x.id === P3.vrId; })[0];
      if (qv && qv.g != null) { var qt = Math.min(qv.g, qg); qv.g -= qt; ql.vb = [[vrKey(qv), qt, qv.n, qv.u, qv.ort]]; if (qv.g < 1) D.vr = D.vr.filter(function (x) { return x !== qv; }); }
      D.log.push(ql); P3.ok.log = ql.n + " · " + ql.kcal + " kcal, " + Math.round(ql.p) + " g Eiweiß als " + MAHL_N[ql.m] + " eingetragen" + (ql.vb ? ", aus der Küche abgezogen" : "") + ".";
      save(); buzz(20); draw(); return;
    }
    if (a === "logform") { ui.logOpen = !ui.logOpen; draw(); var f = document.getElementById("erLn"); if (f) f.focus(); return; }
    if (a === "logsave") {
      var n = str((document.getElementById("erLn") || {}).value, 80), kc = num((document.getElementById("erLk") || {}).value, 0, 5000), msg = document.getElementById("erLmsg");
      if (!n) { msg.textContent = "Was hast du gegessen?"; return; }
      if (kc == null) { msg.textContent = "Trag die Kalorien ein (geschätzt reicht)."; return; }
      D.log.push({ id: uid("l"), d: heute(), m: (document.getElementById("erLm") || {}).value || jetztMahl(), n: n, kcal: Math.round(kc), p: num((document.getElementById("erLp") || {}).value, 0, 500) || 0, k: num((document.getElementById("erLc") || {}).value, 0, 800) || 0, f: 0 });
      ui.logOpen = false; save(); say("Eingetragen."); draw(); return;
    }
    if (a === "logdel") { if (arm !== "logdel" + v) { ui.arm = "logdel" + v; draw(); return; } D.log = D.log.filter(function (e) { if (e.id !== v) return true; zurueckLegen(e.vb); return false; }); save(); draw(); return; }
    if (a === "mf") { ui.mf = v; draw(); return; }
    if (a === "favonly") { ui.fav = !ui.fav; draw(); return; }
    if (a === "rezept") { ui.ret = ui.page; ui.rid = v; ui.por = parseFloat(t.getAttribute("data-x")) || 1; draw(); window.scrollTo(0, 0); return; }
    if (a === "zurueck") { ui.rid = ""; draw(); window.scrollTo(0, 0); return; }
    if (a === "fav") { var fi = D.fav.indexOf(v); if (fi >= 0) D.fav.splice(fi, 1); else D.fav.push(v); save(); draw(); return; }
    if (a === "por") { ui.por = Math.min(8, Math.max(0.5, ui.por + parseInt(v, 10) * (ui.por < 1 || (ui.por === 1 && +v < 0) ? 0.25 : 0.5))); draw(); return; }
    if (a === "ekrezept") { var rr = rezept(v); if (rr && !verboten(rr).length) { var vorher = D.ek.length; ekRezept(rr, ui.por, true); save(); say(D.vr.length && D.ek.length === vorher ? "Alles schon da oder schon auf dem Zettel." : "Zutaten für " + zahl(ui.por, 2) + (ui.por === 1 ? " Portion" : " Portionen") + " auf dem Einkaufszettel" + (D.vr.length ? ", ohne was du schon hast." : ".")); draw(); } return; }
    if (a === "essen") { var re = rezept(v); if (re) { logRezept(re, ui.por, (document.getElementById("erRm") || {}).value || jetztMahl()); save(); say("„" + re.n + "“ eingetragen."); draw(); } return; }
    if (a === "eigdel") { if (arm !== "eigdel") { ui.arm = "eigdel"; draw(); return; } D.eig = D.eig.filter(function (r) { return r.id !== v; }); save(); ui.rid = ""; say("Rezept gelöscht."); draw(); return; }
    if (a === "plan") {
      if (D.wp && tageZwischen(D.wp.start, heute()) <= 6 && arm !== "plan") { ui.arm = "plan"; draw(); return; }
      if (!erlaubt("").length) { say("Keine Rezepte passen zu deinem Profil."); return; }
      planErstellen(); save(); say("Deine Woche ist geplant."); draw(); return;
    }
    if (a === "vorlage") {
      var vl = VORLAGEN.filter(function (x) { return x.id === v; })[0]; if (!vl) return;
      if (D.wp && tageZwischen(D.wp.start, heute()) <= 6 && D.wp.tage.length && arm !== "vorlage") { ui.arm = "vorlage"; draw(); return; }
      vorlageUebernehmen(vl); save(); say("Plan übernommen. Mit „Alles auf den Einkaufszettel“ kommt der Einkauf dazu."); go("plan"); return;
    }
    if (a === "swap") {
      var di = parseInt(v, 10), sm = t.getAttribute("data-m"), tag = D.wp && D.wp.tage[di]; if (!tag) return;
      var ben = {}; D.wp.tage.forEach(function (tt) { Object.keys(tt).forEach(function (mm) { ben[tt[mm].r] = (ben[tt[mm].r] || 0) + 1; }); });
      var hs = {}; Object.keys(tag).forEach(function (mm) { if (mm !== sm) hs[tag[mm].r] = 1; });
      var B = bestand(); offene().forEach(function (o) { if (!(o.i === di && o.m === sm)) abziehen(B, o.r, o.x); });
      var w = waehle(sm, ben, hs, rnd(Date.now() & 0xffffff), tag[sm] && tag[sm].r, B);
      if (w) { tag[sm] = w; save(); draw(); } else say("Kein anderes passendes Rezept gefunden.");
      return;
    }
    if (a === "ekadd") {
      var el = document.getElementById("erEk"), txt = str(el && el.value, 80), mm2 = document.getElementById("erEkMsg");
      if (!txt) return;
      var why = konflikte([txt]);
      if (why.length && arm !== "ekadd") { ui.arm = "ekadd"; mm2.textContent = "Achtung: " + why.join(" · ") + ". Nochmal tippen, um es trotzdem hinzuzufügen."; return; }
      var mt = /^(\d+[\d,.]*\s*(g|kg|ml|l|liter|stück|stk\.?|packung|pck\.?|dose|dosen|bund|glas|becher|x)?)\s+(.+)$/i.exec(txt);
      if (mt) ekAdd(mt[3], null, "", "", kategorie(mt[3]), mt[1]); else ekAdd(txt, null, "", "", kategorie(txt), "");
      save(); draw(); var e2 = document.getElementById("erEk"); if (e2) e2.focus(); return;
    }
    if (a === "ektog") { var it = D.ek.filter(function (e) { return e.id === v; })[0]; if (it) { it.ok = !it.ok; buzz(10); save(); var y = window.scrollY; draw(); window.scrollTo(0, y); } return; }
    if (a === "ekclean") { D.ek = D.ek.filter(function (e) { return !e.ok; }); save(); draw(); return; }
    if (a === "ekleer") { if (arm !== "ekleer") { ui.arm = "ekleer"; draw(); return; } D.ek = []; if (D.wp) D.wp.ek = false; save(); draw(); return; }
    if (a === "wktog") { if (!D.wp) return; if (D.wp.wk[v]) delete D.wp.wk[v]; else D.wp.wk[v] = 1; buzz(10); save(); var wy = window.scrollY; draw(); window.scrollTo(0, wy); return; }
    if (a === "ekfertig") { var nf = einkaufFertig(); save(); say(nf + (nf === 1 ? " Artikel" : " Artikel") + " in deiner Küche. Prüf kurz die Mengen."); draw(); return; }
    if (a === "vradd" || a === "vrquick") {
      var vm = document.getElementById("erVrMsg"), po;
      if (a === "vrquick") { if (!istZ(v)) return; po = { n: Z[v][0], z: v, g: null }; }
      else {
        var vt = str((document.getElementById("erVr") || {}).value, 80); if (!vt) { if (vm) vm.textContent = "Was hast du da? Zum Beispiel „500 g Haferflocken“."; return; }
        po = parseMenge(vt); po.ort = (document.getElementById("erVrOrt") || {}).value || ""; po.ab = (document.getElementById("erVrAb") || {}).value || "";
      }
      var it = vrAdd(po); if (!it) { if (vm) vm.textContent = "Der Vorrat ist voll (400 Einträge)."; return; }
      save(); say("„" + it.n + "“ " + (vrMenge(it) ? "(" + vrMenge(it) + ") " : "") + "im " + ortName(it.ort) + "."); draw();
      var vi = document.getElementById("erVr"); if (vi && a === "vradd") vi.focus(); return;
    }
    if (a === "vredit") { ui.vrEdit = v || ""; draw(); return; }
    if (a === "vrsave") {
      var ve = D.vr.filter(function (e) { return e.id === v; })[0]; if (!ve) return;
      var mtx = str((document.getElementById("erVeM") || {}).value, 30);
      if (!mtx || /^(da|genug|vorhanden)$/i.test(mtx)) { ve.g = null; ve.mt = ""; }
      else { var pm = /^(\d|½)/.test(mtx) ? parseMenge(mtx + " " + ve.n) : { g: null, mt: mtx }; ve.g = pm.g; ve.mt = pm.g == null ? (pm.mt || mtx) : ""; }
      var vo2 = (document.getElementById("erVeO") || {}).value; if (ORTE.some(function (o) { return o[0] === vo2; })) ve.ort = vo2;
      var va2 = (document.getElementById("erVeA") || {}).value || ""; ve.ab = isIso(va2) ? va2 : "";
      ui.vrEdit = ""; save(); say("Gespeichert."); draw(); return;
    }
    if (a === "vrdel") { if (arm !== "vrdel" + v) { ui.arm = "vrdel" + v; draw(); return; } D.vr = D.vr.filter(function (e) { return e.id !== v; }); ui.vrEdit = ""; save(); draw(); return; }
    if (a === "vrleer") { if (arm !== "vrleer") { ui.arm = "vrleer"; draw(); return; } D.vr = []; ui.vrEdit = ""; save(); draw(); return; }
    if (a === "ekteilen") {
      var tx = ekText();
      if (navigator.share) { navigator.share({ title: "Einkaufszettel", text: tx }).catch(function () {}); return; }
      if (navigator.clipboard) navigator.clipboard.writeText(tx).then(function () { say("Einkaufszettel kopiert."); }, function () { say("Kopieren ging nicht."); });
      return;
    }
    if (a === "kgsave") {
      var kg = num((document.getElementById("erKg") || {}).value, 20, 400), dt = (document.getElementById("erKgD") || {}).value || heute(), km = document.getElementById("erKgMsg");
      if (kg == null) { km.textContent = "Trag dein Gewicht in kg ein, z. B. 78,4."; return; }
      if (!isIso(dt) || dt > heute()) dt = heute();
      gewSetzen(dt, kg); save(); say("Gewicht gespeichert."); draw(); return;
    }
    if (a === "kgdel") { if (arm !== "kgdel" + v) { ui.arm = "kgdel" + v; draw(); return; } D.gew = D.gew.filter(function (g) { return g.d !== v; }); save(); draw(); return; }
  }
  function inView(t) { var v = document.getElementById("erView"); return v && v.contains(t); }
  document.addEventListener("click", function (e) {
    var t = e.target.closest && e.target.closest("[data-ea]");
    if (!t || !inView(t)) return;
    load(); act(t.getAttribute("data-ea"), t);
  });
  document.addEventListener("change", function (e) {
    var t = e.target; if (!t || !t.getAttribute || !inView(t)) return;
    if (t.id === "erFm" && ui.foto && ui.foto.art === "essen") { load(); fotoSync(); var pl = fotoPlanFuer(ui.foto.e.m); ui.foto.e.planAn = !!(pl && ui.foto.r && ui.foto.r.plan === pl.r.n); draw(); return; }
    var k = t.getAttribute("data-ep"); if (!k) return;
    load(); var P = D.p, v = t.value;
    if (k === "nicht" || k === "gern") P[k] = str(v, 300);
    else if (k === "schnell") P.schnell = t.checked;
    else if (k === "sex") P.sex = v === "m" || v === "w" ? v : "";
    else if (k === "alter") P.alter = num(v, 10, 110);
    else if (k === "cm") P.cm = num(v, 100, 250);
    else if (k === "zielkg") P.zielkg = num(v, 30, 300);
    else if (k === "kcal") P.kcal = num(v, 1000, 6000);
    else if (k === "protein") P.protein = num(v, 30, 400);
    else if (k === "kgheute") { var kg = num(v, 20, 400); if (kg != null) gewSetzen(heute(), kg); }
    save(); var y = window.scrollY; draw(); window.scrollTo(0, y);
  });
  document.addEventListener("input", function (e) {
    var t = e.target; if (!t || t.id !== "erQ" || !inView(t)) return;
    ui.q = t.value; var tmp = document.createElement("div"); tmp.innerHTML = rezepteView();
    var nl = tmp.querySelector("#erList"), ol = document.getElementById("erList"); if (nl && ol) ol.innerHTML = nl.innerHTML;
  });
  document.addEventListener("keydown", function (e) {
    if (e.key !== "Enter" || !e.target || !inView(e.target)) return;
    if (e.target.id === "erEk") { e.preventDefault(); load(); act("ekadd", e.target); }
    if (e.target.id === "erKg") { e.preventDefault(); load(); act("kgsave", e.target); }
    if (e.target.id === "erVr") { e.preventDefault(); load(); act("vradd", e.target); }
    if (/^erVe/.test(e.target.id) && ui.vrEdit) { e.preventDefault(); load(); var sb = document.querySelector('[data-ea="vrsave"]'); if (sb) act("vrsave", sb); }
  });
  /* Zurück-Taste (Android): zuerst aus dem Rezept zurück */
  window.addEventListener("tp-back", function (e) {
    if (e.defaultPrevented || !document.getElementById("erView")) return;
    var cp = document.getElementById("cpanel"), sh = document.getElementById("sheet"), ai = document.querySelector(".ai-open");
    if ((cp && !cp.hidden) || (sh && !sh.hidden) || ai) return;
    if (ui.foto && ui.foto.ziel === ui.page && !ui.rid) { e.preventDefault(); e.stopImmediatePropagation(); fotoNr++; ui.foto = null; draw(); }
    else if (ui.rid) { e.preventDefault(); e.stopImmediatePropagation(); ui.rid = ""; draw(); }
    else if (ui.page !== "heute") { e.preventDefault(); e.stopImmediatePropagation(); go("heute"); }
  }, true);

  /* ---------- Coach: Prüfen und erst nach Bestätigung übernehmen ---------- */
  function coachRezept(i) {
    var nw = i.portion_naehrwerte || {};
    var m = (Array.isArray(i.mahlzeiten) ? i.mahlzeiten : []).map(function (x) { return MAHL_COACH[String(x).toLowerCase()]; }).filter(Boolean);
    var ge = (Array.isArray(i.geraete) ? i.geraete : []).map(function (x) { return String(x); }).join(" ");
    return cleanEig({ id: uid("c"), n: i.name, m: m.join(" "), t: i.minuten, g: "", ge: ge, al: Array.isArray(i.allergene) ? i.allergene : [],
      nw: { kcal: nw.kcal, p: nw.eiweiss, k: nw.kohlenhydrate, f: nw.fett },
      zf: (Array.isArray(i.zutaten) ? i.zutaten : []).map(function (z) { return z && { n: z.name, g: z.menge, u: z.einheit || "g" }; }),
      s: i.schritte });
  }
  var COACH = {
    rezept_speichern: function (i) {
      var r = coachRezept(i || {});
      if (!r || !r.zf.length || !r.s.length) return { error: "Name, Zutaten und Schritte sind Pflicht." };
      if (!r.nw.kcal) return { error: "portion_naehrwerte.kcal fehlt." };
      var al = r.al.slice(), why = konflikte([r.n].concat(r.zf.map(function (z) { return z.n; })), al);
      if (why.length) return { error: "Abgelehnt, passt nicht zum Profil der Person: " + why.join(" · ") + ". Schlage ein Rezept ganz ohne diese Zutaten vor." };
      var gf = geraeteFehlen(r); if (gf.length) return { error: "Abgelehnt, dafür fehlt der Person ein Kochgerät: " + gf.join(", ") + ". Vorhanden: " + D.p.geraete.map(geraetName).join(", ") + "." };
      var por = Math.min(12, Math.max(0, parseInt(i.auf_einkaufszettel_portionen, 10) || 0));
      var txt = [r.n + " · " + r.nw.kcal + " kcal, " + Math.round(r.nw.p) + " g Eiweiß pro Portion · " + r.t + " Min.", "Zutaten: " + r.zf.map(function (z) { return z.n; }).join(", ")];
      if (por) txt.push("Zutaten für " + por + (por === 1 ? " Portion" : " Portionen") + " auf den Einkaufszettel");
      return { titel: "Rezept speichern?", txt: txt, norm: { r: r, por: por } };
    },
    einkaufszettel_ergaenzen: function (i) {
      var a = (Array.isArray(i.artikel) ? i.artikel : []).slice(0, 60).map(function (x) { return x && { n: str(x.name, 80), mt: str(x.menge, 30) }; }).filter(function (x) { return x && x.n; });
      if (!a.length) return { error: "Keine Artikel." };
      var why = konflikte(a.map(function (x) { return x.n; }));
      if (why.length) return { error: "Abgelehnt, passt nicht zum Profil der Person: " + why.join(" · ") };
      return { titel: "Auf den Einkaufszettel?", txt: a.map(function (x) { return x.n + (x.mt ? " – " + x.mt : ""); }), norm: { a: a } };
    },
    ernaehrungsziel_aendern: function (i) {
      var ch = {}, txt = [];
      if (i.ziel && ZIELE.some(function (z) { return z[0] === i.ziel; })) { ch.ziel = i.ziel; txt.push("Ziel: " + ZIELE.filter(function (z) { return z[0] === i.ziel; })[0][1]); }
      if (i.fokus && FOKUS.some(function (z) { return z[0] === i.fokus; })) { ch.fokus = i.fokus; txt.push("Fokus: " + FOKUS.filter(function (z) { return z[0] === i.fokus; })[0][1]); }
      if (i.tempo_kg_pro_woche != null && [0.25, 0.5, 0.75].indexOf(+i.tempo_kg_pro_woche) >= 0) { ch.tempo = +i.tempo_kg_pro_woche; txt.push("Tempo: " + zahl(ch.tempo, 2) + " kg pro Woche"); }
      if (i.kcal != null) { ch.kcal = i.kcal === 0 ? null : num(i.kcal, 1200, 6000); if (i.kcal !== 0 && ch.kcal == null) return { error: "kcal muss zwischen 1200 und 6000 liegen (0 = automatisch)." }; txt.push("Kalorienziel: " + (ch.kcal ? zahl(ch.kcal) + " kcal" : "automatisch")); }
      if (i.eiweiss_g != null) { ch.protein = i.eiweiss_g === 0 ? null : num(i.eiweiss_g, 30, 400); if (i.eiweiss_g !== 0 && ch.protein == null) return { error: "Eiweiß muss zwischen 30 und 400 g liegen (0 = automatisch)." }; txt.push("Eiweißziel: " + (ch.protein ? ch.protein + " g" : "automatisch")); }
      if (i.zielgewicht != null) { ch.zielkg = i.zielgewicht === 0 ? null : num(i.zielgewicht, 30, 300); txt.push("Zielgewicht: " + (ch.zielkg ? zahl(ch.zielkg, 1) + " kg" : "keins")); }
      if (!txt.length) return { error: "Keine gültige Änderung." };
      return { titel: "Ernährungsziel ändern?", txt: txt, norm: { ch: ch } };
    },
    vorrat_aendern: function (i) {
      var ortMap = { kuehlschrank: "kuehl", vorratsschrank: "vorrat", tiefkuehler: "tk" };
      var add = (Array.isArray(i.hinzufuegen) ? i.hinzufuegen : []).slice(0, 60).map(function (x) {
        if (!x || !str(x.name, 80)) return null;
        var p = parseMenge((x.menge ? str(x.menge, 30) + " " : "") + str(x.name, 80));
        if (p.g == null && x.menge && !p.mt) p.mt = str(x.menge, 30);
        p.ort = ortMap[x.ort] || ""; p.ab = isIso(x.haltbar_bis) ? x.haltbar_bis : ""; return p;
      }).filter(Boolean);
      var weg = [], txt = [];
      (Array.isArray(i.entfernen) ? i.entfernen : []).slice(0, 60).forEach(function (n) {
        var t = String(n || "").toLowerCase().trim(); if (!t) return;
        D.vr.forEach(function (e) { var en = e.n.toLowerCase(); if ((en === t || en.indexOf(t) >= 0 || (t.length >= 4 && t.indexOf(en) >= 0)) && weg.indexOf(e.id) < 0) { weg.push(e.id); txt.push("Weg: " + e.n); } });
      });
      add.forEach(function (p) { var m = p.g != null ? vrMenge({ g: p.g, u: p.u, z: p.z }) : p.mt; txt.push("Dazu: " + p.n + (m ? " – " + m : "") + (p.ort ? " (" + ortName(p.ort) + ")" : "") + (p.ab ? ", bis " + datKurz(p.ab) : "")); });
      if (!txt.length) return { error: "Nichts zu ändern. Zum Entfernen den Namen so schreiben, wie er im Vorrat steht." };
      return { titel: "Vorrat in der Küche ändern?", txt: txt, norm: { add: add, weg: weg } };
    },
    gewicht_eintragen: function (i) {
      var kg = num(i.kg, 20, 400), d = isIso(i.datum) && i.datum <= heute() ? i.datum : heute();
      if (kg == null) return { error: "kg fehlt oder ist ungültig." };
      return { titel: "Gewicht eintragen?", txt: [zahl(kg, 1) + " kg am " + datLang(d)], norm: { kg: kg, d: d } };
    },
    mahlzeit_eintragen: function (i) {
      var m = MAHL_COACH[String(i.mahlzeit || "").toLowerCase()] || jetztMahl(), n = str(i.name, 80), kc = num(i.kcal, 0, 5000);
      if (!n || kc == null) return { error: "name und kcal sind Pflicht." };
      var e = { d: isIso(i.datum) && i.datum <= heute() ? i.datum : heute(), m: m, n: n, kcal: Math.round(kc), p: num(i.eiweiss, 0, 500) || 0, k: num(i.kohlenhydrate, 0, 800) || 0, f: num(i.fett, 0, 400) || 0 };
      return { titel: "Ins Ernährungstagebuch?", txt: [MAHL_N[m] + " " + datLang(e.d) + ": " + n + " · " + e.kcal + " kcal, " + Math.round(e.p) + " g Eiweiß"], norm: { e: e } };
    }
  };
  function coachApply(name, norm) {
    load();
    if (name === "rezept_speichern") {
      var r = cleanEig(norm.r); if (!r) return { error: "Rezept ungültig." };
      if (verboten(Object.assign({}, r, { id: "_neu" })).length) return { error: "Das Rezept passt inzwischen nicht mehr zu deinem Profil." };
      if (D.eig.length >= 80) return { error: "Es gibt schon 80 eigene Rezepte. Lösch erst eins." };
      D.eig.push(r); if (norm.por) ekRezept(r, norm.por); save(); draw(); return { ok: true, id: r.id };
    }
    if (name === "einkaufszettel_ergaenzen") { norm.a.forEach(function (x) { ekAdd(x.n, null, "", "", kategorie(x.n), x.mt); }); save(); draw(); return { ok: true }; }
    if (name === "ernaehrungsziel_aendern") { Object.keys(norm.ch).forEach(function (k) { D.p[k] = norm.ch[k]; }); save(); draw(); return { ok: true }; }
    if (name === "gewicht_eintragen") { gewSetzen(norm.d, norm.kg); save(); draw(); return { ok: true }; }
    if (name === "vorrat_aendern") { D.vr = D.vr.filter(function (e) { return norm.weg.indexOf(e.id) < 0; }); norm.add.forEach(function (p) { vrAdd(p); }); save(); draw(); return { ok: true }; }
    if (name === "mahlzeit_eintragen") { var e = norm.e; e.id = uid("l"); D.log.push(e); save(); draw(); return { ok: true }; }
    return { error: "Unbekannt." };
  }

  /* ---------- Stil ---------- */
  var css = document.createElement("style");
  css.textContent =
    ".er-nav{margin:0 0 12px}.er-sub{margin-bottom:8px}.er-n{display:inline-grid;place-items:center;min-width:20px;height:20px;padding:0 5px;border-radius:10px;background:var(--lauf);color:var(--surface);font-size:12px;font-weight:700;margin-left:4px}" +
    ".er-th{display:flex;justify-content:space-between;align-items:baseline;gap:10px;margin-bottom:6px}.er-th h3{margin:0}.er-rest{font-size:14px;font-weight:600;color:var(--lauf);white-space:nowrap}" +
    ".er-mrow{display:flex;justify-content:space-between;gap:8px;font-size:13px;color:var(--muted)}.er-mrow b{color:var(--fg);font-variant-numeric:tabular-nums}" +
    ".er-bar{height:10px;border-radius:5px;background:color-mix(in srgb,var(--fg) 8%,transparent);overflow:hidden;margin:4px 0 10px}.er-bar i{display:block;height:100%;border-radius:5px;background:var(--lauf)}" +
    ".er-bar.pr i{background:var(--kraft)}.er-bar.kh i{background:var(--judo)}.er-bar.ft i{background:var(--dehn)}.er-bar.wa i{background:var(--lang)}.er-bar.over i{background:var(--race)}" +
    ".er-macros{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px}.er-macros .er-bar{height:8px}" +
    ".er-glas{display:flex;flex-wrap:wrap;gap:4px;margin:0 0 10px}.er-glas i{width:16px;height:22px;border:2px solid var(--lang);border-top:0;border-radius:0 0 5px 5px;opacity:.45}.er-glas i.on{background:var(--lang);opacity:1}" +
    ".er-btns{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:10px 0}.er-btns .sbtn{min-height:44px}.er-top{margin-top:0}" +
    ".er-go{background:var(--lauf);color:var(--surface)}.er-small{font-size:13px;margin-top:6px}" +
    ".er-row{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:10px;align-items:center;padding:8px 0;border-top:1px solid var(--line)}.er-row:first-of-type{border-top:0}" +
    ".er-rn{display:grid;gap:1px;text-align:left;background:none;border:0;padding:0;color:inherit;font:inherit;min-width:0}.er-rn .al{font-size:12px;font-weight:600;text-transform:uppercase;letter-spacing:.05em;color:var(--muted)}.er-rn .as{font-size:13px;color:var(--muted)}" +
    ".er-bad .er-rn b{text-decoration:line-through;opacity:.6}" +
    ".er-chk{width:44px;height:44px;border-radius:50%;border:2px solid var(--lauf);background:transparent;color:var(--surface);font-weight:700;font-size:18px;padding:0}.er-chk[aria-pressed=\"true\"]{background:var(--lauf)}" +
    ".er-swap{width:44px;height:44px;border-radius:12px;border:1.5px solid var(--line);background:var(--surface);color:var(--fg);font-size:18px;padding:0}" +
    ".er-lm{font-size:12px;font-weight:600;text-transform:uppercase;letter-spacing:.05em;color:var(--muted);margin-top:8px}" +
    ".er-lrow{display:flex;justify-content:space-between;align-items:center;gap:10px;padding:6px 0;border-top:1px solid var(--line)}.er-lrow>span{display:grid;min-width:0}.er-lrow .as{font-size:13px;color:var(--muted)}.er-lm+.er-lrow{border-top:0}" +
    ".er-x{min-height:36px;min-width:44px;padding:4px 10px}" +
    ".er-form{margin-top:10px}.er-form select{width:100%;height:44px;padding:0 8px;font-size:16px;background:var(--bg);border:1px solid var(--line);border-radius:8px;color:var(--fg)}.er-3{grid-template-columns:repeat(3,minmax(0,1fr))}" +
    ".er-wk{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:6px;height:120px}.er-wb{display:grid;grid-template-rows:16px minmax(0,1fr) 16px;text-align:center;font-size:11px;color:var(--muted);font-variant-numeric:tabular-nums}" +
    ".er-wbb{position:relative;background:color-mix(in srgb,var(--fg) 6%,transparent);border-radius:6px;overflow:hidden}.er-wbb i{position:absolute;left:0;right:0;bottom:0;background:var(--lauf);border-radius:6px 6px 0 0}" +
    ".er-wbb em{position:absolute;left:0;right:0;border-top:2px dashed var(--fg);opacity:.5;z-index:1}.er-wb.now span:first-child,.er-wb.now span:last-child{color:var(--fg);font-weight:600}" +
    ".er-tip p{margin:4px 0 0;font-size:15px}.er-tip b{color:var(--lauf)}" +
    ".er-intro{border:2px solid var(--lauf)}" +
    ".er-q{margin-bottom:10px}.er-list{padding-top:2px;padding-bottom:2px}.er-list .act:first-child{border-top:0}" +
    ".er-rz{grid-template-columns:18px minmax(0,1fr) auto}.er-rz .as{font-size:13px;color:var(--muted)}.er-ico{color:var(--kraft);font-size:15px}.er-arr{font-size:22px;color:var(--muted)}" +
    ".er-safe{display:inline-block;font-size:13px;font-weight:600;color:var(--race);background:var(--race-t);border-radius:8px;padding:4px 10px;margin:0 0 10px}" +
    ".er-warn{background:var(--race-t);color:var(--race);border-radius:10px;padding:8px 12px;margin:8px 0;font-size:14px}" +
    ".er-back{margin:0 0 10px}.er-fav{width:44px;height:44px;border:0;background:none;font-size:26px;color:var(--kraft);padding:0}" +
    ".er-port{display:flex;align-items:center;gap:10px;margin:12px 0}.er-port span{flex:1;font-weight:600}.er-port .sbtn{min-width:44px;min-height:44px;font-size:20px;padding:0}.er-port b{min-width:36px;text-align:center;font-size:18px}" +
    ".er-nw .stat b{display:block;font-size:18px}.er-nw .stat span{font-size:12px;color:var(--muted)}" +
    ".er-h4{font-size:16px;margin:14px 0 6px}.er-zl{list-style:none;margin:0;padding:0}.er-zl li{display:flex;justify-content:space-between;gap:10px;padding:6px 0;border-top:1px solid var(--line)}.er-zl li:first-child{border-top:0}.er-zl li span:last-child{color:var(--muted);text-align:right}" +
    ".er-steps{margin:0;padding-left:22px}.er-steps li{margin:4px 0}" +
    ".er-sel{height:44px;padding:0 8px;font-size:15px;background:var(--bg);border:1px solid var(--line);border-radius:8px;color:var(--fg)}" +
    ".er-day .er-th{margin-bottom:2px}" +
    ".er-inrow{display:flex;flex-wrap:wrap;gap:8px;align-items:center}.er-inrow .dinput{margin:0;flex:1 1 90px;min-width:0}.er-inrow .er-date{flex:1 1 140px}.er-inrow .startbtn{flex:none;min-width:52px}" +
    ".er-ek{padding:2px 6px}.er-eki{display:grid;grid-template-columns:28px minmax(0,1fr) auto;gap:10px;align-items:center;width:100%;min-height:48px;padding:6px 6px;background:none;border:0;border-top:1px solid var(--line);color:inherit;font:inherit;text-align:left}.er-eki:first-child{border-top:0}" +
    ".er-box{width:26px;height:26px;border-radius:7px;border:2px solid var(--lauf);display:grid;place-items:center;color:var(--surface);font-weight:700}.er-eki[aria-pressed=\"true\"] .er-box{background:var(--lauf)}" +
    ".er-eki[aria-pressed=\"true\"] .er-ekn,.er-eki[aria-pressed=\"true\"] .er-ekm{text-decoration:line-through;opacity:.5}.er-ekm{font-size:14px;color:var(--muted);white-space:nowrap}" +
    ".er-chart{width:100%;height:auto;display:block}.er-chart .grid{stroke:var(--line)}.er-chart text{font-size:11px;fill:var(--muted)}.er-chart .er-avg{fill:none;stroke:var(--lauf);stroke-width:2.5;stroke-linejoin:round}.er-chart .er-pt{fill:var(--surface);stroke:var(--fg);stroke-width:1.5}.er-chart .er-ziel{stroke:var(--kraft);stroke-width:1.5;stroke-dasharray:5 4}" +
    ".er-leg{display:flex;flex-wrap:wrap;gap:12px;font-size:12px;color:var(--muted);margin-top:4px}.er-leg i{display:inline-block;width:14px;height:3px;margin-right:5px;vertical-align:middle}.er-l1{background:var(--fg);height:8px!important;width:8px!important;border-radius:50%}.er-l2{background:var(--lauf)}.er-l3{background:var(--kraft)}" +
    ".er-trend{font-size:15px;margin:10px 0 0}" +
    ".er-chips{display:flex;flex-wrap:wrap;gap:6px}.er-chips .pill{display:inline-grid;text-align:left;min-height:40px;padding:4px 12px}.er-ps{display:block;font-size:11px;font-weight:400;opacity:.8}" +
    ".pill.er-al[aria-pressed=\"true\"]{background:var(--race);border-color:var(--race);color:#fff}" +
    ".er-lab{margin-top:14px}.er-tg{display:flex;gap:8px;align-items:center;margin-top:12px;min-height:44px}.er-tg input{width:22px;height:22px}" +
    ".card select[data-ep]{width:100%;height:44px;padding:0 8px;font-size:16px;background:var(--bg);border:1px solid var(--line);border-radius:8px;color:var(--fg)}" +
    ".er-row3{grid-template-columns:auto minmax(0,1fr) auto}.er-done .er-rn b{opacity:.6}.er-done .er-rn .al{color:var(--lauf)}" +
    ".er-past{margin:6px 0 12px}.er-past summary{cursor:pointer;min-height:44px;display:flex;align-items:center;font-weight:600;color:var(--muted)}" +
    ".er-ekh{margin:14px 0 2px}.er-ekh h3{font-size:18px}.er-ekn .as{display:block;font-size:12px;color:var(--muted)}" +
    ".er-vri{grid-template-columns:minmax(0,1fr) auto auto}.er-ab{font-size:12px;font-weight:600;color:var(--muted);border:1px solid var(--line);border-radius:8px;padding:2px 6px;white-space:nowrap}.er-ab.bald{color:var(--race);border-color:var(--race);background:var(--race-t)}" +
    ".er-vre{padding:10px 4px;border-top:1px solid var(--line)}.er-vre:first-child{border-top:0}.er-vre select,.er-vrrow select{width:100%;height:44px;padding:0 8px;font-size:16px;background:var(--bg);border:1px solid var(--line);border-radius:8px;color:var(--fg)}.er-vrrow{margin-top:8px}" +
    ".er-gf{background:color-mix(in srgb,var(--fg) 6%,transparent);color:var(--fg)}" +
    ".er-foto{border:2px solid var(--lauf)}.er-fhead{display:flex;gap:12px;align-items:center;margin-bottom:6px}.er-fhead img{width:76px;height:76px;object-fit:cover;border-radius:12px;flex:none;background:var(--line)}" +
    ".er-fhead h3{margin:0 0 2px}.er-fhead>div{display:grid;gap:2px;min-width:0}.er-fph{width:56px;height:56px;border-radius:12px;display:grid;place-items:center;font-size:28px;background:color-mix(in srgb,var(--fg) 6%,transparent);flex:none}" +
    ".er-est{justify-self:start;font-size:12px;font-weight:600;color:var(--race);background:var(--race-t);border-radius:8px;padding:2px 8px}.er-est.ok{color:var(--kraft);background:color-mix(in srgb,var(--kraft) 14%,transparent)}" +
    ".er-1{grid-template-columns:minmax(0,1fr)}.er-4{grid-template-columns:repeat(4,minmax(0,1fr))}@media(max-width:380px){.er-4{grid-template-columns:repeat(2,minmax(0,1fr))}}" +
    ".er-fx{align-items:center;margin:8px 0}.er-fx .sub{font-size:13px;margin-right:4px}.er-fx .pill{min-height:36px}.er-fplan{align-items:flex-start}.er-fplan span{font-size:15px}" +
    ".er-wait{animation:erPuls 1.4s ease-in-out infinite}@keyframes erPuls{50%{opacity:.45}}.er-done-t{margin:4px 0;font-weight:600;color:var(--kraft)}.er-fbtn{white-space:nowrap}" +
    "html.pop .er-swap,html.pop .er-chk{border-width:2px}";
  document.head.appendChild(css);

  /* ---------- Schnittstelle ---------- */
  window.TPERN = {
    view: function () { load(); return '<div id="erView">' + inner() + "</div>"; },
    /* Kurzinfo für die Startseite */
    kurz: function () { load(); var z = ziele(), s = summe(tagLog(heute())); return { kcal: s.kcal, ziel: z.kcal || null, wasser: D.wa[heute()] || 0, wasserZiel: z.wasser, offen: D.ek.filter(function (e) { return !e.ok; }).length + wkOffen(), leer: profilLeer() }; },
    /* Für den KI-Coach (nur lesen) */
    summary: function () {
      load(); var P = D.p, z = ziele(), d = heute(), L = tagLog(d), s = summe(L), tr = trend();
      if (profilLeer() && !D.log.length) return null;
      var o = {
        ALLERGIEN_STRIKT_AUSSCHLIESSEN: P.allerg.map(function (a) { var x = ALLERG.filter(function (y) { return y.id === a; })[0]; return x.n + (x.d ? " (" + x.d + ")" : ""); }),
        UNVERTRAEGLICHKEITEN_AUSSCHLIESSEN: P.unver.map(nameVon),
        magNicht: nichtListe(), ernaehrungsform: P.form, isstGern: P.gern || undefined, lieblingskuechen: P.kueche.map(function (k) { return KUECHE.filter(function (x) { return x[0] === k; })[0][1]; }),
        ziel: (ZIELE.filter(function (x) { return x[0] === P.ziel; })[0] || [])[1] + (P.ziel !== "halten" ? " (" + zahl(P.tempo, 2) + " kg/Woche)" : ""), fokus: (FOKUS.filter(function (x) { return x[0] === P.fokus; })[0] || [])[1],
        person: { geschlecht: P.sex || "keine Angabe", alter: P.alter, groesseCm: P.cm, aktivitaet: P.akt },
        tagesziele: z.kcal ? { kcal: z.kcal, eiweissG: z.p, kohlenhydrateG: z.k, fettG: z.f, wasserMl: z.wasser, grundumsatz: z.bmr, gesamtumsatz: z.tdee } : "fehlt: " + (z.fehlt || []).join(", "),
        heute: { kcal: s.kcal, eiweissG: Math.round(s.p), wasserMl: D.wa[d] || 0, gegessen: L.map(function (e) { return MAHL_N[e.m] + ": " + e.n + " (" + e.kcal + " kcal)"; }) }
      };
      if (D.gew.length) o.gewicht = { aktuellKg: gewicht(), am: D.gew[D.gew.length - 1].d, trendKgProWoche: tr != null ? Math.round(tr * 100) / 100 : null, zielKg: P.zielkg, verlauf: D.gew.slice(-10).map(function (g) { return g.d + ": " + g.kg; }) };
      var t7 = []; for (var i = 1; i <= 7; i++) { var dd = addTage(d, -i), ss = summe(tagLog(dd)); if (ss.kcal) t7.push(dd + ": " + ss.kcal + " kcal, " + Math.round(ss.p) + " g Eiweiß"); }
      if (t7.length) o.letzteTage = t7;
      var pt = planTag(d); if (pt) o.essensplanHeute = Object.keys(pt).map(function (m) { var r = rezept(pt[m].r); return MAHL_N[m] + ": " + (r ? r.n : "?") + (r && gegessenIm(d, m, r.id) ? " (gegessen)" : ""); });
      o.kochgeraete = P.geraete.length ? P.geraete.map(geraetName) : "nicht angegeben";
      if (D.vr.length) o.vorratInDerKueche = D.vr.slice(0, 80).map(function (e) { var m = vrMenge(e); return e.n + (m ? " " + m : "") + " (" + ortName(e.ort) + (e.ab ? ", haltbar bis " + e.ab : "") + (e.nw ? ", je 100 " + e.u + " " + e.nw.kcal + " kcal/" + e.nw.p + " g Eiweiß" : "") + ")"; });
      if (planAktiv()) { var pb = planBedarf().filter(function (b) { return !D.wp.wk[b.key]; }); if (pb.length) o.fehltFuerEssensplan = pb.slice(0, 40).map(function (b) { var m = b.g != null ? menge({ g: kaufMenge(b), u: b.u, z: b.z, k: b.k, mt: "" }) : ""; return (b.z ? Z[b.z][0] : b.n) + (m ? " " + m : ""); }); }
      if (D.eig.length) o.eigeneRezepte = D.eig.map(function (r) { return r.n; });
      if (D.fav.length) o.lieblingsrezepte = D.fav.map(function (id) { var r = rezept(id); return r && r.n; }).filter(Boolean);
      var off = D.ek.filter(function (e) { return !e.ok; }); if (off.length) o.einkaufszettelOffen = off.slice(0, 40).map(function (e) { return e.n; });
      return o;
    },
    coachCheck: function (name, input) { load(); var f = COACH[name]; return f ? f(input || {}) : { error: "Unbekanntes Werkzeug." }; },
    coachApply: coachApply,
    tools: Object.keys(COACH),
    /* Für Tests: Konflikte eines Textes mit dem Profil */
    pruefe: function (texte) { load(); return konflikte(Array.isArray(texte) ? texte : [texte]); },
    open: function (page) { if (page) { ui.page = page; ui.rid = ""; } }
  };
})();
