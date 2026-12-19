/*
 * Brücke für die Android-App (Capacitor).
 *
 * Die Trainings-App ist eine reine Web-Seite. In der Android-WebView fehlen zwei
 * Dinge, die sie nutzt: die Sprachausgabe (speechSynthesis) und die Bildschirmsperre
 * per Wake Lock. Diese Datei ersetzt beide durch native Plugins und reicht die
 * Android-Zurück-Taste als Ereignis "tp-back" an die Seite weiter. Im Browser
 * (oder als Artefakt) tut sie nichts.
 */
(function () {
  var cap = window.Capacitor;
  if (!cap || !cap.isNativePlatform || !cap.isNativePlatform()) return;

  function call(plugin, method, opts) {
    try {
      if (cap.isPluginAvailable && !cap.isPluginAvailable(plugin)) return Promise.reject(new Error(plugin + " fehlt"));
      return cap.nativePromise(plugin, method, opts || {});
    } catch (e) {
      return Promise.reject(e);
    }
  }

  /* ---------- Sprachausgabe ---------- */
  if (!window.speechSynthesis || !window.SpeechSynthesisUtterance) {
    var voices = [];
    var listeners = [];
    var synth = {
      onvoiceschanged: null,
      speaking: false,
      pending: false,
      paused: false,
      getVoices: function () { return voices.slice(); },
      speak: function (u) {
        if (!u || !u.text) return;
        var o = { text: String(u.text), lang: u.lang || "de-DE", rate: u.rate || 1, pitch: u.pitch || 1, volume: u.volume == null ? 1 : u.volume, queueStrategy: 1 };
        if (u.voice && typeof u.voice._idx === "number") o.voice = u.voice._idx;
        synth.speaking = true;
        call("TextToSpeech", "speak", o).then(function () {
          synth.speaking = false;
          if (typeof u.onend === "function") u.onend({ utterance: u });
        }, function (e) {
          synth.speaking = false;
          if (typeof u.onerror === "function") u.onerror({ utterance: u, error: String(e) });
        });
      },
      cancel: function () { synth.speaking = false; call("TextToSpeech", "stop").catch(function () {}); },
      pause: function () {},
      resume: function () {},
      addEventListener: function (t, f) { if (t === "voiceschanged" && typeof f === "function") listeners.push(f); },
      removeEventListener: function (t, f) { listeners = listeners.filter(function (x) { return x !== f; }); }
    };
    window.SpeechSynthesisUtterance = function (text) {
      this.text = text || "";
      this.lang = "";
      this.voice = null;
      this.rate = 1;
      this.pitch = 1;
      this.volume = 1;
      this.onend = null;
      this.onerror = null;
    };
    window.speechSynthesis = synth;

    call("TextToSpeech", "getSupportedVoices").then(function (r) {
      voices = ((r && r.voices) || []).map(function (v, i) {
        return { name: v.name, lang: String(v.lang || "").replace("_", "-"), voiceURI: v.voiceURI || v.name, localService: v.localService !== false, default: !!v.default, _idx: i };
      });
      var ev = { type: "voiceschanged" };
      if (typeof synth.onvoiceschanged === "function") synth.onvoiceschanged(ev);
      listeners.forEach(function (f) { try { f(ev); } catch (e) {} });
    }).catch(function () {});
  }

  /* ---------- Zurück-Taste ----------
   * Android schickt die Zurück-Taste an die App. Die Seite bekommt das Ereignis
   * "tp-back" und ruft preventDefault(), wenn sie selbst etwas schließt oder
   * zurückspringt. Sonst geht die App in den Hintergrund (ein laufender Timer läuft weiter).
   */
  try {
    if (!cap.isPluginAvailable || cap.isPluginAvailable("App")) {
      if (typeof cap.addListener === "function") {
        cap.addListener("App", "backButton", function () {
          var ev;
          try { ev = new CustomEvent("tp-back", { cancelable: true }); } catch (e) { ev = document.createEvent("CustomEvent"); ev.initCustomEvent("tp-back", false, true, null); }
          var handled = !window.dispatchEvent(ev);
          if (!handled) call("App", "minimizeApp").catch(function () { call("App", "exitApp").catch(function () {}); });
        });
      }
    }
  } catch (e) {}

  /* ---------- Bildschirm anlassen ---------- */
  if (!navigator.wakeLock) {
    var held = 0;
    var wakeLock = {
      request: function () {
        held++;
        return call("KeepAwake", "keepAwake").then(function () {
          var released = false, handlers = [];
          return {
            type: "screen",
            get released() { return released; },
            addEventListener: function (t, f) { if (t === "release") handlers.push(f); },
            release: function () {
              if (released) return Promise.resolve();
              released = true;
              handlers.forEach(function (f) { try { f(); } catch (e) {} });
              held = Math.max(0, held - 1);
              return held ? Promise.resolve() : call("KeepAwake", "allowSleep");
            }
          };
        }, function (e) { held = Math.max(0, held - 1); throw e; });
      }
    };
    try { Object.defineProperty(navigator, "wakeLock", { value: wakeLock, configurable: true }); } catch (e) {}
  }
})();
