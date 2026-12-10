/* MOTORE - scritto in ES5 puro (var, function) per massima compatibilità */
var Motore = (function () {
  'use strict';

  var canvas = document.getElementById('gioco');
  var ctx = canvas.getContext('2d');
  function noSmooth() {
    ctx.imageSmoothingEnabled = false;
    ctx.mozImageSmoothingEnabled = false;
    ctx.webkitImageSmoothingEnabled = false;
    ctx.msImageSmoothingEnabled = false;
  }
  noSmooth();

  var GRAVITA = 0.42;
  var SPINTA_SALTO = -7.6;
  var STEP = 1000 / 60;
  var TITOLO_DUR = 170;
  var VERSIONE = 'motore-7';
  // Levetta virtuale sugli schermi touch: 'sx' = a sinistra (come Brawl Stars, pulsanti a destra), 'dx' = a destra
  var LATO_LEVETTA = 'sx';

  function dist(ax, ay, bx, by) {
    var dx = ax - bx, dy = ay - by;
    return Math.sqrt(dx * dx + dy * dy);
  }

  function raf(f) {
    var r = window.requestAnimationFrame || window.webkitRequestAnimationFrame ||
            window.mozRequestAnimationFrame || window.msRequestAnimationFrame;
    if (r) return r.call(window, f);
    return window.setTimeout(f, 16);
  }

  /* ---------------- INPUT ---------------- */
  var input = { sx: false, dx: false, giu: false, corsa: false, salto: false, pausa: false, su: false, fuoco: false, tap: false, tapX: 0 };
  // la corsa da touch e da pad e' un INTERRUTTORE: un tocco la accende, un altro la spegne. Da tastiera si tiene premuto C.
  var corsaToggle = false, ultimoTouchCorsa = false, padCorsaPrec = false;
  var stick = { id: null, ax: 0, ay: 0, px: 0, py: 0, attivo: false, sx: false, dx: false, giu: false, su: false };
  var raggioStick = 56, idleX = 70, idleY = 200;
  var modoMov = 'levetta';        // 'levetta' | 'tasti': controllo di movimento touch in uso nel quadro corrente
  var mappaTasti = {
    37: 'sx', 39: 'dx', 40: 'giu', 65: 'sx', 68: 'dx', 83: 'giu',
    67: 'corsa', 16: 'corsa', 90: 'fuoco', 88: 'salto', 32: 'salto', 38: 'salto',
    80: 'pausa', 27: 'pausa', 13: 'pausa'
  };
  var tastiGiu = {};

  function ricalcolaTastiera() {
    var k;
    input.sx = input.dx = input.giu = input.corsa = input.salto = false;
    for (k in tastiGiu) {
      if (tastiGiu.hasOwnProperty(k) && tastiGiu[k]) input[mappaTasti[k]] = true;
    }
  }
  var viaTouch = {}, viaMouse = {};
  function unisci() {
    var nomi = ['sx', 'dx', 'giu', 'su', 'corsa', 'salto', 'fuoco', 'pausa'], i, n;
    var kb = { sx: false, dx: false, giu: false, su: false, corsa: false, salto: false, fuoco: false, pausa: false }, k;
    for (k in tastiGiu) { if (tastiGiu.hasOwnProperty(k) && tastiGiu[k]) kb[mappaTasti[k]] = true; }
    for (i = 0; i < nomi.length; i++) {
      n = nomi[i];
      if (n === 'corsa') input[n] = !!kb[n];          // touch/pad: vedi corsaToggle
      else input[n] = !!(kb[n] || viaTouch[n] || viaMouse[n] || stick[n]);
    }
    var bt = document.querySelectorAll('.t-btn');
    for (i = 0; i < bt.length; i++) {
      n = bt[i].getAttribute('data-k');
      bt[i].className = ((n === 'corsa') ? corsaToggle : (viaTouch[n] || viaMouse[n])) ? 't-btn attivo' : 't-btn';
    }
  }

  document.addEventListener('keydown', function (e) {
    var c = e.keyCode || e.which;
    if (c === 70 && !e.repeat) { schermoIntero(); return; }
    if (mappaTasti[c]) {
      tastiGiu[c] = true;
      if (haTouch && !puntatoreGrezzo) impostaTouch(false);
      sbloccaAudio();
      if (e.preventDefault) e.preventDefault();
      unisci();
    }
  }, false);
  document.addEventListener('keyup', function (e) {
    var c = e.keyCode || e.which;
    if (mappaTasti[c]) {
      tastiGiu[c] = false;
      if (e.preventDefault) e.preventDefault();
      unisci();
    }
  }, false);
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) {
      if (stato === 'gioco') inPausa = true;
      fermaStick();
      tastiGiu = {}; viaTouch = {}; viaMouse = {}; ultimoTouchCorsa = false; unisci();
    }
  }, false);
  window.addEventListener('blur', function () {
    if (stato === 'gioco') inPausa = true;
    fermaStick();
    tastiGiu = {}; viaTouch = {}; viaMouse = {}; ultimoTouchCorsa = false; unisci();
  }, false);

  function trovaK(el) {
    var k;
    while (el && el !== document.body) {
      k = el.getAttribute ? el.getAttribute('data-k') : null;
      if (k) return k;
      el = el.parentNode;
    }
    return null;
  }

  /* ----- levetta flottante (stile Brawl Stars) -----
     Compare dove appoggi il dito, nella meta' scelta dello schermo. Se il dito si allontana oltre il raggio,
     la levetta lo segue: la direzione resta valida finche' non alzi il dito o non cambi direzione. */
  function controlliTouchVisibili() { return haTouch && stato === 'gioco' && modoMov === 'levetta'; }   // vale per la levetta
  function inZonaStick(x) {
    var W = window.innerWidth || document.documentElement.clientWidth || 480;
    return LATO_LEVETTA === 'sx' ? x < W * 0.5 : x >= W * 0.5;
  }
  function fermaStick() {
    stick.id = null; stick.attivo = false; stick.px = 0; stick.py = 0;
    stick.sx = stick.dx = stick.giu = stick.su = false;
    disegnaStick();
  }
  function disegnaStick() {
    var el = document.getElementById('stick'), kn = document.getElementById('knob');
    if (!el || !kn) return;
    if (!controlliTouchVisibili()) { el.style.display = 'none'; return; }
    var R = raggioStick, kr = R * 0.42, cx = stick.attivo ? stick.ax : idleX, cy = stick.attivo ? stick.ay : idleY;
    el.style.display = 'block';
    el.style.opacity = stick.attivo ? '0.92' : '0.42';
    el.style.width = Math.round(2 * R) + 'px';
    el.style.height = Math.round(2 * R) + 'px';
    el.style.left = Math.round(cx - R) + 'px';
    el.style.top = Math.round(cy - R) + 'px';
    kn.style.width = Math.round(2 * kr) + 'px';
    kn.style.height = Math.round(2 * kr) + 'px';
    kn.style.left = Math.round(R - kr + stick.px * 0.6) + 'px';
    kn.style.top = Math.round(R - kr + stick.py * 0.6) + 'px';
  }
  function aggiornaStick(e) {
    var i, ts = e.touches || [], cs, ct, k, trovato = null, dx, dy, d, R = raggioStick, dz = R * 0.28, vz = R * 0.45, adx, ady;
    if (stick.id !== null) {
      for (i = 0; i < ts.length; i++) { if (ts[i].identifier === stick.id) trovato = ts[i]; }
      if (!trovato) { fermaStick(); return; }
    }
    if (stick.id === null && e.type === 'touchstart' && controlliTouchVisibili()) {
      cs = e.changedTouches || [];
      for (i = 0; i < cs.length; i++) {
        ct = cs[i];
        k = trovaK(document.elementFromPoint(ct.clientX, ct.clientY));
        if (!k && inZonaStick(ct.clientX)) {
          stick.id = ct.identifier; stick.attivo = true; stick.ax = ct.clientX; stick.ay = ct.clientY; trovato = ct;
          break;
        }
      }
    }
    if (stick.id !== null && trovato) {
      dx = trovato.clientX - stick.ax; dy = trovato.clientY - stick.ay;
      d = Math.sqrt(dx * dx + dy * dy);
      if (d > R) {                                   // la levetta "insegue" il dito
        stick.ax += dx * (d - R) / d; stick.ay += dy * (d - R) / d;
        dx = trovato.clientX - stick.ax; dy = trovato.clientY - stick.ay;
      }
      stick.px = dx; stick.py = dy;
      adx = Math.abs(dx); ady = Math.abs(dy);
      stick.sx = dx < -dz && adx > ady * 0.5;
      stick.dx = dx > dz && adx > ady * 0.5;
      stick.giu = dy > vz && ady > adx * 0.6;
      stick.su = dy < -vz && ady > adx * 0.6;
    }
    disegnaStick();
  }

  // stato dei pulsanti ricalcolato da TUTTI i tocchi attivi (escluso quello della levetta)
  function aggiornaTouch(e) {
    if (e.preventDefault) e.preventDefault();
    sbloccaAudio();
    aggiornaStick(e);
    var att = {}, i, k, ts = e.touches || [];
    for (i = 0; i < ts.length; i++) {
      if (stick.id !== null && ts[i].identifier === stick.id) continue;
      k = trovaK(document.elementFromPoint(ts[i].clientX, ts[i].clientY));
      if (k) att[k] = true;
    }
    viaTouch = att;
    if (att.corsa && !ultimoTouchCorsa) corsaToggle = !corsaToggle;      // nuovo tocco sul pulsante corsa: accende/spegne
    ultimoTouchCorsa = !!att.corsa;
    unisci();
  }
  function fineTouch(e) {
    aggiornaTouch(e);
    // lo schermo intero deve partire da un "touchend" (gesto valido per i browser)
    var ct = e.changedTouches || [], i, k;
    for (i = 0; i < ct.length; i++) {
      k = trovaK(document.elementFromPoint(ct[i].clientX, ct[i].clientY));
      if (k === 'schermo') { schermoIntero(); break; }
      if (k === 'modo') { cambiaModo(); break; }
    }
  }
  function legaBarra() {
    var opz = { passive: false };
    document.addEventListener('touchstart', function (e) { impostaTouch(true); aggiornaTouch(e); }, opz);
    document.addEventListener('touchmove', aggiornaTouch, opz);
    document.addEventListener('touchend', fineTouch, opz);
    document.addEventListener('touchcancel', aggiornaTouch, opz);
    var bt = document.querySelectorAll('.t-btn'), i;
    for (i = 0; i < bt.length; i++) {
      (function (b) {
        var k = b.getAttribute('data-k');
        if (k === 'schermo') {
          b.addEventListener('click', function () { schermoIntero(); }, false);
        } else if (k === 'modo') {
          b.addEventListener('click', function () { cambiaModo(); }, false);
        } else {
          b.addEventListener('mousedown', function (e) {
            e.preventDefault(); sbloccaAudio();
            if (k === 'corsa') corsaToggle = !corsaToggle; else viaMouse[k] = true;
            unisci();
          }, false);
        }
      })(bt[i]);
    }
    document.addEventListener('mouseup', function () { viaMouse = {}; unisci(); }, false);
  }
  legaBarra();

  function tapCanvas(e) {
    sbloccaAudio();
    var pt = (e.touches && e.touches[0]) ? e.touches[0] : e;
    var r = canvas.getBoundingClientRect();
    input.tapX = (pt.clientX - r.left) * canvas.width / (r.width || 1);
    input.tap = true;
    if (e.preventDefault) e.preventDefault();
  }
  canvas.addEventListener('touchstart', tapCanvas, { passive: false });
  canvas.addEventListener('mousedown', tapCanvas, false);

  document.addEventListener('touchmove', function (e) { if (e.preventDefault) e.preventDefault(); }, { passive: false });
  document.addEventListener('gesturestart', function (e) { if (e.preventDefault) e.preventDefault(); }, false);
  document.addEventListener('contextmenu', function (e) { if (e.preventDefault) e.preventDefault(); }, false);

  function leggiGamepad() {
    var pads = [];
    try {
      pads = navigator.getGamepads ? navigator.getGamepads() : (navigator.webkitGetGamepads ? navigator.webkitGetGamepads() : []);
    } catch (e) { pads = []; }
    var pad = null, i;
    for (i = 0; pads && i < pads.length; i++) {
      if (pads[i] && pads[i].connected !== false && (pads[i].mapping === 'standard' || (pads[i].buttons && pads[i].buttons.length >= 16))) { pad = pads[i]; break; }
    }
    if (!pad) return null;
    var ax = (pad.axes && pad.axes[0]) || 0;
    var ay = (pad.axes && pad.axes[1]) || 0;
    var b = pad.buttons || [];
    function pr(n) { return !!(b[n] && (b[n].pressed || b[n] === 1)); }
    return {
      sx: pr(14) || ax < -0.4, dx: pr(15) || ax > 0.4, giu: pr(13) || ay > 0.4,
      salto: pr(0), corsa: pr(2) || pr(1), fuoco: pr(3), pausa: pr(9)
    };
  }

  var prec = { salto: false, corsa: false, fuoco: false, sx: false, dx: false, pausa: false };
  function leggi() {
    var pad = leggiGamepad();
    var sx = input.sx || (pad && pad.sx);
    var dx = input.dx || (pad && pad.dx);
    var giu = input.giu || (pad && pad.giu);
    var su = input.su;
    var fuoco = input.fuoco || (pad && pad.fuoco);
    if (pad && pad.corsa && !padCorsaPrec) { corsaToggle = !corsaToggle; unisci(); }   // pad: corsa a interruttore
    padCorsaPrec = !!(pad && pad.corsa);
    var corsa = input.corsa || corsaToggle;
    var salto = input.salto || (pad && pad.salto);
    var pausa = input.pausa || (pad && pad.pausa);
    var tap = input.tap;
    input.tap = false;
    var c = {
      sx: !!sx, dx: !!dx, giu: !!giu, su: !!su, corsa: !!corsa,
      saltoAppenaPremuto: !!(salto && !prec.salto),
      corsaEdge: !!(corsa && !prec.corsa),
      fuoco: !!fuoco, fuocoEdge: !!(fuoco && !prec.fuoco),
      azione: !!((salto && !prec.salto) || (fuoco && !prec.fuoco) || tap),     // conferma nei menu: salto, azione o tocco
      sxEdge: !!(sx && !prec.sx), dxEdge: !!(dx && !prec.dx),
      tap: tap, tapX: input.tapX, pausaEdge: !!(pausa && !prec.pausa)
    };
    prec.pausa = !!pausa; prec.salto = !!salto; prec.corsa = !!corsa; prec.fuoco = !!fuoco; prec.sx = !!sx; prec.dx = !!dx;
    return c;
  }

  /* ---------------- AUDIO ---------------- */
  var audioCtx = null;
  var audioSbloccato = false, gesto = false;
  function riprendiAudio() {
    try {
      if (audioCtx && audioCtx.state !== 'running' && audioCtx.resume) {
        var pr = audioCtx.resume();
        if (pr && pr['catch']) pr['catch'](function () {});
      }
    } catch (e) {}
  }
  function gestoAudio() { gesto = true; sbloccaAudio(); }
  function sbloccaAudio() {
    try {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      if (!audioCtx) audioCtx = new AC();
      riprendiAudio();
      if (!audioSbloccato) {
        var buf = audioCtx.createBuffer(1, 1, 22050);
        var src = audioCtx.createBufferSource();
        src.buffer = buf; src.connect(audioCtx.destination);
        if (src.start) src.start(0); else if (src.noteOn) src.noteOn(0);
        if (audioCtx.state === 'running') audioSbloccato = true;
      }
    } catch (e) {}
  }
  document.addEventListener('keydown', gestoAudio, false);
  document.addEventListener('touchstart', gestoAudio, false);
  document.addEventListener('touchend', gestoAudio, false);
  document.addEventListener('mousedown', gestoAudio, false);
  document.addEventListener('click', gestoAudio, false);

  function suono(freq, durata, tipo, freqFine, volume) {
    try {
      if (!audioCtx) return;
      if (tipo === undefined || tipo === null) tipo = 'square';
      if (volume === undefined) volume = 0.11;
      var ora = audioCtx.currentTime;
      var osc = audioCtx.createOscillator();
      var gain = audioCtx.createGain ? audioCtx.createGain() : audioCtx.createGainNode();
      osc.type = tipo;
      osc.frequency.setValueAtTime(freq, ora);
      if (freqFine !== undefined && freqFine !== null) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqFine), ora + durata);
      }
      gain.gain.setValueAtTime(volume, ora);
      gain.gain.exponentialRampToValueAtTime(0.001, ora + durata);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      if (osc.start) osc.start(ora); else osc.noteOn(ora);
      if (osc.stop) osc.stop(ora + durata); else osc.noteOff(ora + durata);
    } catch (e) {}
  }
  function seq(note, passo, fn) {
    note.forEach(function (f, i) { setTimeout(function () { fn(f, i); }, i * passo); });
  }
  function suonoPari() {
    suono(523, 0.08, 'triangle', 784);
    setTimeout(function () { suono(784, 0.12, 'triangle', 1046); }, 70);
  }
  function suonoDispari() {
    suono(190, 0.14, 'sawtooth', 95);
    setTimeout(function () { suono(115, 0.18, 'sawtooth', 65); }, 110);
  }
  function suonoRinascita() {
    suono(392, 0.08, 'sine', 523);
    setTimeout(function () { suono(523, 0.1, 'sine', 659); }, 75);
  }
  function suonoViteExtra() {
    seq([523, 659, 784, 1046, 1318], 65, function (f) { suono(f, 0.12, 'triangle', null, 0.13); });
  }
  function suonoZarathustra() {
    suono(130.81, 0.55, 'sawtooth', null, 0.09);
    setTimeout(function () { suono(196.00, 0.55, 'sawtooth', null, 0.1); }, 520);
    setTimeout(function () { suono(261.63, 0.65, 'sawtooth', null, 0.11); }, 1040);
    setTimeout(function () { suono(329.63, 0.22, 'sawtooth', null, 0.12); suono(130.81, 0.9, 'triangle', null, 0.11); }, 1680);
    setTimeout(function () { suono(311.13, 0.95, 'sawtooth', null, 0.12); suono(196.00, 0.95, 'triangle', null, 0.1); }, 1920);
  }
  function suonoArenaLance() {
    seq([220, 261.6, 293.7, 329.6, 293.7, 349.2, 392, 440], 115, function (f, i) {
      suono(f, 0.11, 'square', null, 0.08);
      if (i % 2 === 0) suono(110, 0.12, 'triangle', null, 0.09);
    });
  }
  function suonoLanciaScagliata() { suono(620, 0.14, 'sawtooth', 160, 0.09); }
  function suonoVittoria(perfetta) {
    var note;
    if (!perfetta) {
      note = [523, 659, 784, 1046];
      seq(note, 110, function (f, i) { suono(f, i === note.length - 1 ? 0.35 : 0.12, 'triangle'); });
      return;
    }
    note = [523, 659, 784, 1046, 784, 1046, 1318, 1568];
    seq(note, 105, function (f, i) {
      suono(f, i === note.length - 1 ? 0.45 : 0.11, 'triangle');
      if (i >= 3) suono(f * 0.5, 0.14, 'sine');
    });
  }
  function suonoGameOver() {
    seq([392, 330, 262, 196], 160, function (f, i) { suono(f, i === 3 ? 0.5 : 0.15, 'sawtooth', null, 0.09); });
  }
  function suonoNuovoQuadro() {
    suono(98, 1.4, 'triangle', null, 0.12);
    seq([392, 523, 659, 784, 1046], 150, function (f, i) { suono(f, i === 4 ? 0.6 : 0.16, 'square', null, 0.08); });
  }
  /* ---------------- MUSICA DI SOTTOFONDO ---------------- */
  var musicaVoluta = false, mTraccia = 0, mStep = 0, mNext = 0, inPausa = false;
  var TRACCE = [
    { bpm: 132,
      mel: [72,0,76,0,79,0,76,0, 77,0,81,0,77,0,74,0, 72,0,76,0,79,0,84,0, 83,0,79,0,74,0,67,0],
      bas: [48, 53, 48, 55] },
    { bpm: 148,
      mel: [69,0,72,0,76,0,72,0, 71,0,74,0,77,0,74,0, 69,0,72,0,76,0,81,0, 80,0,76,0,71,0,68,0],
      bas: [45, 41, 45, 40] }
  ];
  function setMusica(on) { musicaVoluta = !!on; }
  function midi(n) { return 440 * Math.pow(2, (n - 69) / 12); }
  function notaMusica(n, t0, dur, tipo, vol) {
    var osc = audioCtx.createOscillator();
    var g = audioCtx.createGain ? audioCtx.createGain() : audioCtx.createGainNode();
    osc.type = tipo;
    osc.frequency.setValueAtTime(midi(n), t0);
    g.gain.setValueAtTime(vol, t0);
    g.gain.exponentialRampToValueAtTime(0.0008, t0 + dur);
    osc.connect(g); g.connect(audioCtx.destination);
    if (osc.start) osc.start(t0); else osc.noteOn(t0);
    if (osc.stop) osc.stop(t0 + dur + 0.02); else osc.noteOff(t0 + dur + 0.02);
  }
  function musicaTick() {
    try {
      if (audioCtx && audioCtx.state !== 'running') riprendiAudio();
      if (!audioCtx || !musicaVoluta || inPausa || stato !== 'gioco' || audioCtx.state !== 'running') { mNext = 0; return; }
      var tr = TRACCE[mTraccia] || TRACCE[0];
      var dur = 30 / tr.bpm, now = audioCtx.currentTime, m, r;
      if (mNext < now) mNext = now + 0.06;
      while (mNext < now + 0.3) {
        m = tr.mel[mStep % tr.mel.length];
        if (m) notaMusica(m, mNext, dur * 1.6, 'square', 0.022);
        if (mStep % 4 === 0) {
          r = tr.bas[Math.floor(mStep / 8) % tr.bas.length] + ((mStep % 8) === 4 ? 7 : 0);
          notaMusica(r, mNext, dur * 3, 'triangle', 0.05);
        }
        mStep++;
        mNext += dur;
      }
    } catch (e) {}
  }
  setInterval(musicaTick, 90);

  function suonoFine() {
    seq([523, 659, 784, 1046, 1318, 1046, 1318, 1568, 2093], 140, function (f, i) {
      suono(f, i === 8 ? 0.8 : 0.14, 'triangle', null, 0.12);
    });
  }

  /* ---------------- FISICA UGO CONDIVISA ---------------- */
  function creaScintille(arr, x, y, colore, n, velocita) {
    var i;
    if (velocita === undefined) velocita = 4;
    for (i = 0; i < n; i++) {
      arr.push({ x: x, y: y, vx: (Math.random() - 0.5) * velocita, vy: (Math.random() - 0.5) * velocita,
                 vita: 24 + Math.floor(Math.random() * 12), colore: colore });
    }
  }
  function aggiornaParticelle(arr) {
    var i, pt;
    for (i = arr.length - 1; i >= 0; i--) {
      pt = arr[i];
      pt.x += pt.vx; pt.y += pt.vy; pt.vita--;
      if (pt.vita <= 0) arr.splice(i, 1);
    }
  }

  // Blocchi solidi opzionali {x,y,w,h}: Ugo ci sbatte la testa da sotto, ci si ferma di lato, ci cammina sopra.
  // Segnali per il quadro: ugo.suBlocco (sta sopra un blocco), ugo.atterratoSu (blocco su cui e' appena atterrato),
  // ugo.testaSbattuta (ha battuto la testa).
  function risolviBlocchi(ugo, blocchi, x0, y0, eraSu, suonoFn) {
    var i, b, L, R, T, Bt, pL = x0 + 4, pR = x0 + 20, pT = y0, pB = y0 + 30;
    for (i = 0; i < blocchi.length; i++) {
      b = blocchi[i];
      L = ugo.x + 4; R = ugo.x + 20; T = ugo.y; Bt = ugo.y + 30;
      if (R > b.x && L < b.x + b.w && Bt > b.y && T < b.y + b.h) {
        if (pB <= b.y + 0.01) {                         // da sopra: ci atterra
          ugo.y = b.y - 30; ugo.vy = 0; ugo.saltiUsati = 0; ugo.suBlocco = true;
          if (!eraSu) ugo.atterratoSu = b;
        } else if (pT >= b.y + b.h - 0.01) {            // da sotto: sbatte la testa e ricade
          ugo.y = b.y + b.h;
          if (ugo.vy < 0) {
            if (ugo.vy < -2) suonoFn(120, 0.09, 'square', 70, 0.12);
            ugo.vy = 0;
            ugo.testaSbattuta = true;
          }
        } else if (pR <= b.x + 0.01) {                  // da sinistra
          ugo.x = b.x - 20; ugo.vx = 0;
        } else if (pL >= b.x + b.w - 0.01) {            // da destra
          ugo.x = b.x + b.w - 4; ugo.vx = 0;
        } else {                                        // caso limite: lo mette sopra
          ugo.y = b.y - 30; ugo.vy = 0; ugo.suBlocco = true;
        }
      }
    }
  }

  function muoviUgo(ugo, c, suonoFn, quota, bloccato, minX, maxX, part, blocchi) {
    var aTerra = ugo.y >= quota(ugo.x + 12) - 30;
    if (bloccato) {
      ugo.vx = 0; ugo.passo = 0; ugo.abbassato = false; ugo.scivolataTimer = 0;
    } else {
      if (aTerra && c.giu && c.corsa && ugo.scivolataTimer === 0 && (c.dx || c.sx || Math.abs(ugo.vx) > 2.3)) {
        var dirS = (c.dx && !c.sx) ? 1 : ((c.sx && !c.dx) ? -1 : ugo.dir);
        ugo.dir = dirS;
        ugo.vx = dirS * 4.5;
        ugo.scivolataTimer = 26;
        ugo.abbassato = true;
        suonoFn(210, 0.09, 'triangle', 130);
      }
      if (ugo.scivolataTimer > 0) {
        ugo.scivolataTimer--;
        ugo.abbassato = true;
        ugo.vx *= 0.93;
        if (ugo.scivolataTimer % 4 === 0) {
          part.push({ x: ugo.x + (ugo.dir > 0 ? 4 : 20), y: ugo.y + 27,
                      vx: -ugo.dir * (0.6 + Math.random()), vy: -0.4 - Math.random() * 0.6,
                      vita: 14, colore: '#d2b48c' });
        }
        if (!aTerra || Math.abs(ugo.vx) < 0.7) ugo.scivolataTimer = 0;
      } else {
        ugo.abbassato = !!(c.giu && aTerra);
        var velMax = c.corsa ? 3.4 : 2.0;
        if (c.dx && !c.sx) {
          ugo.vx = ugo.abbassato ? velMax * 0.45 : velMax; ugo.dir = 1; ugo.passo += c.corsa ? 1.5 : 1;
        } else if (c.sx && !c.dx) {
          ugo.vx = ugo.abbassato ? -velMax * 0.45 : -velMax; ugo.dir = -1; ugo.passo += c.corsa ? 1.5 : 1;
        } else {
          ugo.vx = 0; ugo.passo = 0;
        }
      }
      // ugo.saltiInfiniti = true (quadro 4): si puo' saltare quante volte si vuole
      if (c.saltoAppenaPremuto && (ugo.saltiInfiniti || ugo.saltiUsati < 3)) {
        ugo.abbassato = false;
        ugo.scivolataTimer = 0;
        ugo.vy = SPINTA_SALTO;
        ugo.saltiUsati = Math.min(3, ugo.saltiUsati + 1);
        suonoFn([330, 490, 660][ugo.saltiUsati - 1], 0.12);
      }
    }
    var x0 = ugo.x, y0 = ugo.y, eraSu = !!ugo.suBlocco;
    ugo.suBlocco = false;
    ugo.x += ugo.vx;
    ugo.vy += GRAVITA;
    ugo.y += ugo.vy;
    if (ugo.x < minX) ugo.x = minX;
    if (ugo.x > maxX) ugo.x = maxX;
    if (blocchi && blocchi.length) risolviBlocchi(ugo, blocchi, x0, y0, eraSu, suonoFn);
    var yn = quota(ugo.x + 12);
    if (ugo.y >= yn - 30) { ugo.y = yn - 30; ugo.vy = 0; ugo.saltiUsati = 0; }
  }

  function festa(ugo, quota, perfetta, timer, cameraX, cv, part) {
    ugo.vy += GRAVITA;
    ugo.y += ugo.vy;
    var yt = quota(ugo.x + 12);
    if (ugo.y >= yt - 30) { ugo.y = yt - 30; ugo.vy = perfetta ? -5.6 : -3.8; }
    if (timer % (perfetta ? 14 : 34) === 0) {
      var col = ['#f5d742', '#7bed9f', '#ff6b81', '#70a1ff', '#ffffff'];
      creaScintille(part, cameraX + 60 + Math.random() * (cv.width - 120), 40 + Math.random() * 90,
                    col[Math.floor(Math.random() * col.length)], perfetta ? 18 : 8, perfetta ? 5 : 3);
    }
  }

  /* ---------------- MONDO CONDIVISO ---------------- */
  function creaTerreno(lunghezza, quota) {
    var b = [], x;
    for (x = 0; x < lunghezza; x += 16) b.push({ x: x, y: quota(x), w: 16 });
    return b;
  }

  function creaVertici(lati) {
    var raggio = 14, i;
    if (lati === 4) {
      var varianti = [
        [[-12, -12], [12, -12], [12, 12], [-12, 12]],
        [[-16, -9], [16, -9], [16, 9], [-16, 9]],
        [[0, -15], [12, 0], [0, 15], [-12, 0]],
        [[-10, -10], [16, -10], [10, 10], [-16, 10]],
        [[-8, -10], [8, -10], [16, 10], [-16, 10]],
        [[-14, -8], [10, -14], [15, 11], [-9, 13]]
      ];
      return varianti[Math.floor(Math.random() * varianti.length)];
    }
    var irr = Math.random() < 0.5;
    var rot0 = Math.random() * Math.PI * 2;
    var v = [], ang, r;
    for (i = 0; i < lati; i++) {
      ang = rot0 + (i * 2 * Math.PI) / lati + (irr ? (Math.random() - 0.5) * 0.25 : 0);
      r = raggio * (irr ? 0.75 + Math.random() * 0.45 : 1);
      v.push([Math.cos(ang) * r, Math.sin(ang) * r]);
    }
    return v;
  }

  var COLORI_POLI = ['#e67e22', '#3498db', '#9b59b6', '#f1c40f', '#1abc9c', '#e84393'];
  function nuovoPoligono(x, y, lati, vx, vy, attivo) {
    return { x: x, y: y, vx: vx || 0, vy: vy || 0, lati: lati, pari: lati % 2 === 0,
             vertici: creaVertici(lati), colore: COLORI_POLI[Math.floor(Math.random() * COLORI_POLI.length)],
             preso: false, angolo: 0, attivo: !!attivo };
  }

  function disegnaTerreno(c, blocchi, camX, w, h) {
    var i, b;
    for (i = 0; i < blocchi.length; i++) {
      b = blocchi[i];
      if (b.x + b.w < camX - 16 || b.x > camX + w + 16) continue;
      c.fillStyle = '#6e4726'; c.fillRect(b.x, b.y + 6, b.w, h - b.y);
      c.fillStyle = '#4a934a'; c.fillRect(b.x, b.y, b.w, 6);
      c.fillStyle = '#1b2b1d'; c.fillRect(b.x, b.y, b.w, 1);
    }
  }
  function disegnaPoligono(c, p) {
    c.save();
    c.translate(Math.round(p.x), Math.round(p.y));
    c.rotate(p.angolo);
    c.beginPath();
    var i;
    for (i = 0; i < p.vertici.length; i++) {
      if (i === 0) c.moveTo(p.vertici[i][0], p.vertici[i][1]); else c.lineTo(p.vertici[i][0], p.vertici[i][1]);
    }
    c.closePath();
    c.fillStyle = p.colore; c.fill();
    c.lineWidth = 2; c.strokeStyle = '#141c1f'; c.stroke();
    c.restore();
  }
  function disegnaParticelle(c, arr) {
    var i;
    for (i = 0; i < arr.length; i++) {
      c.fillStyle = arr[i].colore;
      c.fillRect(Math.round(arr[i].x), Math.round(arr[i].y), 3, 3);
    }
  }
  function disegnaUgoStato(c, ugo, fantasma, timerRinascita) {
    if (fantasma) {
      disegnaUgo(c, fantasma.x, fantasma.y, fantasma.dir, 0, false, false, (fantasma.timer / fantasma.durata) * 0.72);
      return;
    }
    if (timerRinascita > 0) {
      c.save();
      c.strokeStyle = 'rgba(255,255,255,' + (timerRinascita / 24) + ')';
      c.lineWidth = 2;
      c.beginPath();
      c.arc(Math.round(ugo.x + 12), Math.round(ugo.y + 15), 26 - timerRinascita * 0.6, 0, Math.PI * 2);
      c.stroke();
      c.restore();
    }
    disegnaUgo(c, ugo.x, ugo.y, ugo.dir, ugo.passo, ugo.abbassato, ugo.invincibile > 0, 1);
  }

  /* ---------------- TRAGUARDO ---------------- */
  function disegnaBandieraScacchi(c, x, yBase, altezza, t) {
    var i, j, off, cell = 6;
    c.fillStyle = '#d8d8d8'; c.fillRect(Math.round(x), Math.round(yBase - altezza), 2, Math.round(altezza));
    c.fillStyle = '#141a16'; c.fillRect(Math.round(x) - 1, Math.round(yBase - altezza) - 2, 4, 3);
    for (i = 0; i < 6; i++) {
      off = Math.sin(t * 0.15 + i * 0.7) * 2;
      for (j = 0; j < 4; j++) {
        c.fillStyle = ((i + j) % 2 === 0) ? '#141a16' : '#ffffff';
        c.fillRect(Math.round(x + 2 + i * cell), Math.round(yBase - altezza + j * cell + off), cell, cell);
      }
    }
  }
  // quadri che scorrono: linea a scacchi sul terreno + palo con bandiera. 'x' e' il punto in cui il quadro finisce.
  function disegnaTraguardoTerra(c, x, yTerra, t, tagliato) {
    var i, j;
    for (i = 0; i < 4; i++) {
      for (j = 0; j < 2; j++) {
        c.fillStyle = ((i + j) % 2 === 0) ? '#141a16' : '#ffffff';
        c.fillRect(Math.round(x - 12 + i * 6), Math.round(yTerra - 1 + j * 3), 6, 3);
      }
    }
    disegnaBandieraScacchi(c, x + 16, yTerra, 76, t);
    disegnaBandieraScacchi(c, x - 18, yTerra, 76, t + 3);
    c.save();
    c.globalAlpha = tagliato ? 0.15 : 0.5;
    c.strokeStyle = '#ffffff'; c.lineWidth = 2;
    if (c.setLineDash) c.setLineDash([5, 4]);
    c.beginPath(); c.moveTo(Math.round(x - 16), Math.round(yTerra - 62)); c.lineTo(Math.round(x + 18), Math.round(yTerra - 62)); c.stroke();
    if (c.setLineDash) c.setLineDash([]);
    c.restore();
  }
  // quadri fermi: il traguardo compare e fluttua nel cielo, Ugo deve toccarlo
  function disegnaTraguardoVolante(c, x, y, t) {
    var pulse = Math.sin(t * 0.12) * 3;
    c.save();
    c.fillStyle = 'rgba(245, 215, 66, 0.28)';
    c.beginPath(); c.arc(Math.round(x), Math.round(y), 26 + pulse, 0, Math.PI * 2); c.fill();
    c.restore();
    disegnaBandieraScacchi(c, x - 7, y + 22, 46, t);
  }

  /* ---------------- DISEGNO ---------------- */
  function disegnaUgo(c, x, y, dir, passo, abbassato, invincibile, alpha) {
    if (alpha === undefined) alpha = 1;
    if (alpha === 1 && invincibile && Math.floor(Date.now() / 80) % 2 === 0) return;
    c.save();
    if (alpha < 1) c.globalAlpha = Math.max(0, alpha);
    c.translate(Math.round(x), Math.round(y));
    if (dir < 0) { c.translate(24, 0); c.scale(-1, 1); }
    if (abbassato) c.translate(0, 8);

    c.fillStyle = '#6e4726'; c.fillRect(1, 11, 20, 2);
    c.fillStyle = '#9aa3ad'; c.fillRect(19, 10, 3, 6);
    c.fillStyle = '#1b2b1d'; c.fillRect(4, -1, 16, 7);
    c.fillStyle = '#3c7a47'; c.fillRect(5, 0, 14, 5); c.fillRect(5, 4, 17, 2);
    c.fillStyle = '#f5d742';
    c.fillRect(8, 2, 1, 2); c.fillRect(9, 3, 1, 1); c.fillRect(10, 1, 1, 3); c.fillRect(10, 1, 6, 1);
    c.fillStyle = '#f2bda0'; c.fillRect(6, 6, 12, 6);
    c.fillStyle = '#1c1c1c'; c.fillRect(9, 7, 2, 2); c.fillRect(14, 7, 2, 2);
    c.fillStyle = '#6b4226'; c.fillRect(5, 10, 14, 4); c.fillRect(6, 14, 12, 4); c.fillRect(8, 18, 8, 3);
    c.fillStyle = '#b82929'; c.fillRect(5, 13, 14, 9);
    c.fillStyle = '#241c1c'; c.fillRect(7, 13, 2, 9); c.fillRect(13, 13, 2, 9); c.fillRect(5, 16, 14, 2);
    c.fillStyle = '#f2bda0'; c.fillRect(3, 18, 3, 3); c.fillRect(18, 18, 3, 3);

    var offsetGamba = abbassato ? 0 : Math.sin(passo * 0.3) * 2;
    c.fillStyle = '#2c4d75';
    c.fillRect(6, 22, 5, abbassato ? 3 : 5);
    c.fillRect(13, 22, 5, abbassato ? 3 : 5);
    c.fillStyle = '#4f321c';
    var yS = abbassato ? 20 : 27;
    c.fillRect(5, yS + (offsetGamba > 0 ? -1 : 0), 6, 3);
    c.fillRect(13, yS + (offsetGamba < 0 ? -1 : 0), 6, 3);
    c.restore();
  }

  function disegnaSimboloSfondo(c, x, y, scala) {
    c.save();
    c.translate(Math.round(x), Math.round(y));
    c.scale(scala, scala);
    c.strokeStyle = 'rgba(37, 82, 51, 0.22)';
    c.fillStyle = 'rgba(37, 82, 51, 0.22)';
    c.lineCap = 'square'; c.lineJoin = 'miter';
    c.lineWidth = 5;
    c.beginPath(); c.moveTo(0, 34); c.lineTo(10, 34); c.lineTo(22, 62); c.lineTo(38, 4); c.lineTo(108, 4); c.stroke();
    c.lineWidth = 6;
    c.beginPath(); c.moveTo(46, 20); c.lineTo(54, 56); c.lineTo(64, 34); c.lineTo(74, 56); c.lineTo(82, 20); c.stroke();
    c.font = 'bold 20px monospace';
    c.fillText('2', 88, 28);
    c.restore();
  }

  function disegnaCipresso(c, x, yTerra, scala) {
    c.save();
    c.translate(Math.round(x), Math.round(yTerra));
    c.scale(scala, scala);
    c.fillStyle = '#5c3a21'; c.fillRect(-3, -14, 6, 14);
    c.fillStyle = '#255233';
    c.fillRect(-10, -34, 20, 20); c.fillRect(-8, -52, 16, 18); c.fillRect(-5, -66, 10, 14); c.fillRect(-2, -76, 4, 10);
    c.fillStyle = '#193822'; c.fillRect(2, -66, 3, 52); c.fillRect(5, -52, 3, 38);
    c.restore();
  }

  function disegnaScenario(c, simboli, cipressi, camX, w) {
    var i, s;
    for (i = 0; i < simboli.length; i++) {
      s = simboli[i];
      if (s.x < camX - 160 || s.x > camX + w + 160) continue;
      disegnaSimboloSfondo(c, s.x, s.y, s.scala);
    }
    for (i = 0; i < cipressi.length; i++) {
      s = cipressi[i];
      if (s.x < camX - 80 || s.x > camX + w + 80) continue;
      disegnaCipresso(c, s.x, s.yTerra, s.scala);
    }
  }

  function disegnaFaccia(c, x, y, scala, attiva) {
    c.save();
    c.translate(Math.round(x), Math.round(y));
    c.scale(scala, scala);
    c.fillStyle = '#1b2b1d'; c.fillRect(0, 0, 10, 10);
    if (!attiva) {
      c.fillStyle = '#4a544c'; c.fillRect(1, 1, 8, 8);
      c.fillStyle = '#2b332d'; c.fillRect(2, 3, 2, 2); c.fillRect(6, 3, 2, 2); c.fillRect(3, 7, 4, 1);
      c.restore();
      return;
    }
    c.fillStyle = '#3c7a47'; c.fillRect(1, 0, 8, 3);
    c.fillStyle = '#f5d742'; c.fillRect(3, 1, 1, 1); c.fillRect(4, 0, 3, 1);
    c.fillStyle = '#f2bda0'; c.fillRect(1, 3, 8, 3);
    c.fillStyle = '#1c1c1c'; c.fillRect(2, 3, 2, 2); c.fillRect(6, 3, 2, 2);
    c.fillStyle = '#6b4226'; c.fillRect(1, 5, 8, 4); c.fillRect(3, 8, 4, 2);
    c.restore();
  }

  function disegnaVite(c, viteTotali) {
    var inUso = viteTotali > 0;
    var scorta = Math.max(0, viteTotali - 1);
    var slot = Math.max(3, scorta), i;
    disegnaFaccia(c, 10, 8, 1.8, inUso);
    c.fillStyle = '#2c3e2e'; c.fillRect(32, 9, 2, 16);
    for (i = 0; i < slot; i++) disegnaFaccia(c, 40 + i * 16, 11, 1.3, i < scorta);
  }

  function disegnaPunteggio(c, punti, w) {
    c.save();
    c.font = 'bold 12px monospace';
    c.textAlign = 'right';
    c.fillStyle = '#1b2b1d'; c.fillText(String(punti), w - 11, 21);
    c.fillStyle = '#f5d742'; c.fillText(String(punti), w - 12, 20);
    c.restore();
  }

  function testo(c, t, x, y, col, ombra) {
    c.fillStyle = ombra || '#141a16'; c.fillText(t, x + 2, y + 2);
    c.fillStyle = col; c.fillText(t, x, y);
  }
  function lampeggia() { return Math.floor(Date.now() / 400) % 2 === 0; }

  function disegnaGameOver(c, w, h, punti, pronto) {
    c.save();
    c.fillStyle = 'rgba(20, 26, 22, 0.72)'; c.fillRect(0, 0, w, h);
    c.textAlign = 'center';
    c.font = 'bold 28px monospace';
    testo(c, 'GAME OVER', w / 2, h / 2 - 8, '#ff4757');
    c.font = 'bold 14px monospace';
    c.fillStyle = '#f5d742'; c.fillText(String(punti), w / 2, h / 2 + 18);
    if (pronto && lampeggia()) {
      c.font = 'bold 11px monospace';
      c.fillStyle = '#ffffff'; c.fillText('SALTA / TOCCA PER RIPROVARE', w / 2, h / 2 + 44);
    }
    c.restore();
  }

  function disegnaVittoria(c, w, h, punti, perfetta, pronto) {
    c.save();
    c.fillStyle = perfetta ? 'rgba(245, 215, 66, 0.24)' : 'rgba(245, 215, 66, 0.14)';
    c.fillRect(0, 0, w, h);
    c.textAlign = 'center';
    if (perfetta) {
      var pulse = Math.sin(Date.now() / 110) * 2;
      c.font = 'bold 22px monospace';
      testo(c, 'PERFETTO!', w / 2, h / 2 - 24 + pulse, '#f5d742', '#1b2b1d');
      c.font = 'bold 12px monospace';
      testo(c, 'TUTTI I PUNTI · 0 MORTI', w / 2, h / 2 - 4, '#ffffff', '#1b2b1d');
    } else {
      c.font = 'bold 20px monospace';
      testo(c, 'QUADRO COMPLETATO!', w / 2, h / 2 - 16, '#f5d742', '#1b2b1d');
    }
    c.font = 'bold 14px monospace';
    testo(c, String(punti), w / 2, h / 2 + 18, '#7bed9f', '#1b2b1d');
    if (pronto && lampeggia()) {
      c.font = 'bold 11px monospace';
      c.fillStyle = '#ffffff'; c.fillText('SALTA / TOCCA PER CONTINUARE', w / 2, h / 2 + 44);
    }
    c.restore();
  }

  /* ---------------- FLUSSO: TITOLI, FINE, MENU ---------------- */
  var quadri = [], indice = 0, q = null;
  var stato = 'titolo', tTitolo = 0, tFine = 0, scelta = 0;
  var datiIngresso = {}, datiFinali = {};

  // Ogni quadro propone il controllo migliore (controlli.movimento: 'levetta' | 'tasti'); il giocatore puo' cambiarlo
  // (a meno che il quadro scriva controlli.sceltaMovimento = false) e la scelta si ricorda, quadro per quadro.
  function chiaveModo(qq) { return 'ugo-mov-' + ((qq && qq.titolo) || ''); }
  function sceltaPossibile(qq) { return !((qq && qq.controlli) && qq.controlli.sceltaMovimento === false); }
  function caricaModo(qq) {
    var m = (qq && qq.controlli && qq.controlli.movimento === 'tasti') ? 'tasti' : 'levetta', v = null;
    if (sceltaPossibile(qq)) {
      try { v = window.localStorage.getItem(chiaveModo(qq)); } catch (e) {}
      if (v === 'tasti' || v === 'levetta') m = v;
    }
    return m;
  }
  function cambiaModo() {
    if (!q || !sceltaPossibile(q)) return;
    modoMov = (modoMov === 'levetta') ? 'tasti' : 'levetta';
    try { window.localStorage.setItem(chiaveModo(q), modoMov); } catch (e) {}
    fermaStick();
    viaTouch = {}; ultimoTouchCorsa = false;
    unisci();
    ridimensiona();
    avviso(modoMov === 'tasti' ? 'Controllo: TASTI DIREZIONALI' : 'Controllo: LEVETTA', 1800);
  }

  function iniziaQuadro(dati) {
    datiIngresso = dati || {};
    q = quadri[indice];
    q.inizializza(canvas, datiIngresso);
    modoMov = caricaModo(q);
    fermaStick();
    stato = 'titolo';
    tTitolo = 0;
    suonoNuovoQuadro();
  }
  function quadroFinito(dati) {
    if (indice < quadri.length - 1) {
      indice++;
      iniziaQuadro(dati);
    } else {
      datiFinali = dati || {};
      stato = 'fine'; tFine = 0; scelta = 0;
      suonoFine();
    }
  }
  function ricominciaQuadro() {
    iniziaQuadro({ vite: 4, punteggio: datiIngresso.punteggio || 0 });
  }

  var sys = {
    suono: suono, suonoPari: suonoPari, suonoDispari: suonoDispari, suonoRinascita: suonoRinascita,
    suonoViteExtra: suonoViteExtra, suonoZarathustra: suonoZarathustra, suonoArenaLance: suonoArenaLance,
    suonoLanciaScagliata: suonoLanciaScagliata, suonoVittoria: suonoVittoria, suonoGameOver: suonoGameOver,
    quadroFinito: quadroFinito, ricominciaQuadro: ricominciaQuadro, musica: setMusica, canvas: canvas
  };

  var ultimoFrame = Date.now(), ultimoPasso = Date.now(), cicloId = 0, ripartenze = 0, tmGuardiano = null;

  function passo() {
    ultimoPasso = Date.now();
    var c = leggi();
    if (c.pausaEdge && stato === 'gioco') { inPausa = !inPausa; suono(inPausa ? 330 : 520, 0.1, 'square', null, 0.08); }
    if (inPausa) { if (c.tap) inPausa = false; return; }
    if (stato === 'avvio') {
      if (gesto || c.azione || c.pausaEdge) {      // primo gesto: tasto, tocco o clic -> l'audio si sblocca
        gesto = false;
        sbloccaAudio();
        stato = 'titolo'; tTitolo = 0;
        suonoNuovoQuadro();
      }
      return;
    }
    if (stato === 'titolo') {
      tTitolo++;
      if (tTitolo >= TITOLO_DUR || (tTitolo > 80 && c.azione)) {
        stato = 'gioco'; inPausa = false; mTraccia = q.musica || 0; mStep = 0; musicaVoluta = true;
      }
    } else if (stato === 'gioco') {
      q.aggiorna(c, sys);
    } else if (stato === 'fine') {
      tFine++;
      if (c.sxEdge) scelta = 0;
      if (c.dxEdge) scelta = 1;
      if (c.tap) scelta = c.tapX < canvas.width / 2 ? 0 : 1;
      if (tFine > 40 && c.azione) {
        if (scelta === 0) { indice = 0; iniziaQuadro({}); }
        else { stato = 'grazie'; tFine = 0; }
      }
    } else if (stato === 'grazie') {
      tFine++;
      if (tFine > 40 && c.azione) { stato = 'fine'; tFine = 0; scelta = 0; }
    }
  }

  function disegnaTitolo() {
    var w = canvas.width, h = canvas.height;
    var a = Math.min(1, tTitolo / 20, (TITOLO_DUR - tTitolo) / 20);
    a = Math.max(0, a);
    ctx.fillStyle = '#0f1710'; ctx.fillRect(0, 0, w, h);
    ctx.save();
    ctx.globalAlpha = a;
    var sw = Math.min(1, tTitolo / 40) * w;
    ctx.fillStyle = '#2c3e2e';
    ctx.fillRect((w - sw) / 2, h / 2 - 52, sw, 3);
    ctx.fillRect((w - sw) / 2, h / 2 + 46, sw, 3);
    ctx.textAlign = 'center';
    ctx.font = 'bold 34px monospace';
    testo(ctx, q.titolo || ('QUADRO ' + (indice + 1)), w / 2, h / 2 - 8, '#f5d742', '#1b2b1d');
    ctx.font = 'bold 14px monospace';
    ctx.fillStyle = '#7bed9f';
    ctx.fillText(q.sottotitolo || '', w / 2, h / 2 + 22);
    if (datiIngresso && typeof datiIngresso.punteggio === 'number' && indice > 0) {
      ctx.font = 'bold 11px monospace';
      ctx.fillStyle = '#ffffff';
      ctx.fillText('PUNTI ' + datiIngresso.punteggio + '   VITE ' + datiIngresso.vite, w / 2, h / 2 + 40);
    }
    ctx.restore();
  }

  var ORDINALI = ['PRIMO', 'SECONDO', 'TERZO', 'QUARTO', 'QUINTO', 'SESTO', 'SETTIMO', 'OTTAVO', 'NONO', 'DECIMO',
                  'UNDICESIMO', 'DODICESIMO', 'TREDICESIMO', 'QUATTORDICESIMO', 'QUINDICESIMO', 'SEDICESIMO',
                  'DICIASSETTESIMO', 'DICIOTTESIMO', 'DICIANNOVESIMO', 'VENTESIMO'];
  // si aggiorna da solo: dopo l'ultimo quadro caricato annuncia quello successivo
  function testoProssimoQuadro() {
    var n = quadri.length;
    var nome = n < ORDINALI.length ? ORDINALI[n] : ((n + 1) + '\u00b0');
    return nome + ' QUADRO IN ARRIVO NEI PROSSIMI GIORNI!!!';
  }

  function disegnaFine() {
    var w = canvas.width, h = canvas.height;
    ctx.save();
    ctx.fillStyle = 'rgba(15, 23, 16, 0.88)'; ctx.fillRect(0, 0, w, h);
    ctx.textAlign = 'center';
    ctx.font = 'bold 30px monospace';
    testo(ctx, 'FINE', w / 2, 56, '#f5d742', '#1b2b1d');
    ctx.font = 'bold 12px monospace';
    ctx.fillStyle = '#ffffff';
    ctx.fillText('HAI COMPLETATO TUTTI I QUADRI!', w / 2, 80);
    ctx.fillStyle = '#7bed9f';
    ctx.fillText('PUNTI ' + (datiFinali.punteggio || 0) + '   VITE ' + (datiFinali.vite || 0), w / 2, 98);
    ctx.font = 'bold 11px monospace';
    ctx.fillStyle = lampeggia() ? '#f5d742' : '#ffffff';
    ctx.fillText(testoProssimoQuadro(), w / 2, 126);
    ctx.font = 'bold 12px monospace';
    ctx.fillStyle = '#ffffff';
    ctx.fillText('RICOMINCIARE?', w / 2, 160);
    var nomi = ['SI', 'NO'], i, bx;
    ctx.font = 'bold 13px monospace';
    for (i = 0; i < 2; i++) {
      bx = w / 4 + i * (w / 2);
      ctx.fillStyle = (i === scelta) ? '#f5d742' : '#2c3e2e';
      ctx.fillRect(bx - 78, 172, 156, 32);
      ctx.fillStyle = (i === scelta) ? '#1b2b1d' : '#9fb5a1';
      ctx.fillText(nomi[i], bx, 193);
    }
    ctx.restore();
  }

  function disegnaGrazie() {
    var w = canvas.width, h = canvas.height;
    ctx.fillStyle = '#0f1710'; ctx.fillRect(0, 0, w, h);
    ctx.save();
    ctx.textAlign = 'center';
    ctx.font = 'bold 22px monospace';
    testo(ctx, 'GRAZIE PER AVER GIOCATO!', w / 2, h / 2 - 6, '#f5d742', '#1b2b1d');
    if (tFine > 40 && lampeggia()) {
      ctx.font = 'bold 11px monospace';
      ctx.fillStyle = '#9fb5a1';
      ctx.fillText('SALTA / TOCCA PER TORNARE AL MENU', w / 2, h / 2 + 30);
    }
    ctx.restore();
  }

  function disegnaPausa() {
    var w = canvas.width, h = canvas.height;
    ctx.save();
    ctx.fillStyle = 'rgba(15, 23, 16, 0.7)'; ctx.fillRect(0, 0, w, h);
    ctx.textAlign = 'center';
    ctx.font = 'bold 30px monospace';
    testo(ctx, 'PAUSA', w / 2, h / 2, '#f5d742', '#1b2b1d');
    ctx.font = 'bold 11px monospace';
    ctx.fillStyle = '#ffffff';
    ctx.fillText('PREMI P / II / TOCCA PER CONTINUARE', w / 2, h / 2 + 28);
    ctx.restore();
  }

  function disegnaAvvio() {
    var w = canvas.width, h = canvas.height;
    ctx.fillStyle = '#0f1710'; ctx.fillRect(0, 0, w, h);
    ctx.save();
    ctx.textAlign = 'center';
    ctx.font = 'bold 44px monospace';
    testo(ctx, 'UGO', w / 2, h / 2 - 20, '#f5d742', '#1b2b1d');
    if (lampeggia()) {
      ctx.font = 'bold 13px monospace';
      ctx.fillStyle = '#ffffff';
      ctx.fillText('PREMI UN TASTO O TOCCA LO SCHERMO', w / 2, h / 2 + 22);
    }
    ctx.font = 'bold 10px monospace';
    ctx.fillStyle = '#9fb5a1';
    ctx.fillText('(serve per attivare la musica)', w / 2, h / 2 + 42);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#4a5a4c';
    ctx.fillText(VERSIONE, w - 6, h - 6);
    ctx.restore();
  }

  function disegna() {
    if (stato === 'avvio') { disegnaAvvio(); return; }
    if (stato === 'titolo') disegnaTitolo();
    else if (stato === 'grazie') disegnaGrazie();
    else {
      q.disegna(ctx, canvas, stato === 'gioco');
      if (stato === 'fine') disegnaFine();
      if (inPausa) disegnaPausa();
    }
  }

  /* ---------------- LAYOUT, SCHERMO INTERO, AVVISI ---------------- */
  var haTouch = false, timerAvviso = null, avvisoRotazione = false;
  var SVG_ENTRA = '<svg viewBox="0 0 24 24"><path d="M3 9V3h6M15 3h6v6M21 15v6h-6M9 21H3v-6" fill="none" stroke="#fff" stroke-width="2.6"/></svg>';
  var SVG_TASTI = '<svg viewBox="0 0 24 24"><path d="M9 3h6v6h6v6h-6v6H9v-6H3V9h6z" fill="none" stroke="#fff" stroke-width="2"/></svg>';
  var SVG_LEVETTA = '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9" fill="none" stroke="#fff" stroke-width="2"/><circle cx="12" cy="12" r="3.5" fill="#fff"/></svg>';
  var SVG_ESCI = '<svg viewBox="0 0 24 24"><path d="M9 3v6H3M21 9h-6V3M15 21v-6h6M3 15h6v6" fill="none" stroke="#fff" stroke-width="2.6"/></svg>';
  var giaFull = !!(window.navigator && window.navigator.standalone) ||
                !!(window.matchMedia && window.matchMedia('(display-mode: standalone)').matches);

  function avviso(t, ms) {
    var el = document.getElementById('avviso');
    if (!el) return;
    el.innerHTML = t;
    el.style.display = 'block';
    if (timerAvviso) clearTimeout(timerAvviso);
    timerAvviso = setTimeout(function () { el.style.display = 'none'; }, ms || 3500);
  }

  function elFull() {
    return document.fullscreenElement || document.webkitFullscreenElement ||
           document.mozFullScreenElement || document.msFullscreenElement || null;
  }
  function noFullscreen() {
    avviso('Schermo intero non disponibile su questo browser.<br>Su iPhone: Condividi &gt; Aggiungi alla schermata Home', 6000);
  }
  function schermoIntero() {
    var de = document.documentElement, rq, ex, pr;
    try {
      if (elFull()) {
        ex = document.exitFullscreen || document.webkitExitFullscreen || document.mozCancelFullScreen || document.msExitFullscreen;
        if (ex) ex.call(document);
      } else {
        rq = de.requestFullscreen || de.webkitRequestFullscreen || de.mozRequestFullScreen || de.msRequestFullscreen;
        if (!rq) { noFullscreen(); return; }
        pr = rq.call(de);
        if (pr && pr.then) {
          pr.then(function () {
            try { if (screen.orientation && screen.orientation.lock) screen.orientation.lock('landscape')['catch'](function () {}); } catch (e2) {}
          }, noFullscreen);
        }
      }
    } catch (e) { noFullscreen(); }
  }
  function aggiornaIconaSchermo() {
    var bt = document.querySelectorAll('.t-btn'), i;
    for (i = 0; i < bt.length; i++) {
      if (bt[i].getAttribute('data-k') === 'schermo') bt[i].innerHTML = elFull() ? SVG_ESCI : SVG_ENTRA;
    }
    setTimeout(ridimensiona, 120);
  }
  var evFull = ['fullscreenchange', 'webkitfullscreenchange', 'mozfullscreenchange', 'MSFullscreenChange'], ef;
  for (ef = 0; ef < evFull.length; ef++) document.addEventListener(evFull[ef], aggiornaIconaSchermo, false);

  function impostaTouch(v) {
    if (haTouch === v) return;
    haTouch = v;
    if (!v) fermaStick();
    ridimensiona();
  }

  function pos(b, x, y, w, h) {
    if (!b) return;
    b.style.display = 'block';
    b.style.left = Math.round(x) + 'px';
    b.style.top = Math.round(y) + 'px';
    b.style.width = Math.round(w) + 'px';
    b.style.height = Math.round(h) + 'px';
    b.style.fontSize = Math.round(Math.min(w, h) * 0.42) + 'px';
    b.style.lineHeight = Math.round(h - 4) + 'px';
    b.style.borderRadius = Math.round(Math.min(w, h) * 0.22) + 'px';
  }
  function nascondi(b) { if (b) b.style.display = 'none'; }

  // Smartphone in orizzontale: gioco a tutta altezza, levetta e pulsanti grandi SOVRAPPOSTI al gioco.
  // Smartphone in verticale: gioco in alto, controlli grandi nello spazio sotto.
  // Computer: gioco grande al centro; i controlli virtuali compaiono solo se si tocca lo schermo.
  // I controlli di gioco si vedono solo mentre si gioca (non nei titoli e nei menu).
  function ridimensiona() {
    var W = window.innerWidth || document.documentElement.clientWidth || 480;
    var H = window.innerHeight || document.documentElement.clientHeight || 360;
    document.body.style.width = W + 'px';
    document.body.style.height = H + 'px';
    var bt = document.querySelectorAll('.t-btn'), mp = {}, i;
    for (i = 0; i < bt.length; i++) mp[bt[i].getAttribute('data-k')] = bt[i];
    var R = 16 / 9, w, h, cx, cy, s, g, m, p, A, y0, big, vis = (stato === 'gioco');
    var uso = (q && q.controlli) || {};      // ogni quadro puo' dichiarare quali pulsanti servono: { corsa, salto, fuoco }
    function lato(d, ww) { return LATO_LEVETTA === 'sx' ? W - d - ww : d; }      // pulsanti sul lato opposto alla levetta
    function latoStick(d) { return LATO_LEVETTA === 'sx' ? d : W - d; }

    var offreScelta = !(uso.sceltaMovimento === false);
    var tasti = uso.tasti || ['sx', 'giu', 'dx'];
    function latoS(d, ww) { return LATO_LEVETTA === 'sx' ? d : W - d - ww; }        // lato della levetta / dei tasti direzionali
    function nascondiDirezioni() { nascondi(mp.sx); nascondi(mp.dx); nascondi(mp.giu); nascondi(mp.su); }
    // tasti direzionali in fila (sx [giu] dx), grandi, sul lato della levetta; "su" sopra il centro se il quadro lo usa
    function direzioni(sz, gp, mm, yBase) {
      var fila = ['sx'], tw, x0, j;
      if (tasti.indexOf('giu') >= 0) fila.push('giu');
      fila.push('dx');
      tw = fila.length * sz + (fila.length - 1) * gp;
      x0 = latoS(mm, tw);
      for (j = 0; j < fila.length; j++) pos(mp[fila[j]], x0 + j * (sz + gp), yBase - sz, sz, sz);
      if (tasti.indexOf('giu') < 0) nascondi(mp.giu);
      if (tasti.indexOf('su') >= 0) pos(mp.su, x0 + (tw - sz) / 2, yBase - 2 * sz - gp, sz, sz); else nascondi(mp.su);
    }
    // pulsanti piccoli al centro: pausa, cambio controllo (se il quadro lo permette), schermo intero
    function piccoli(yTop, pp, gp) {
      var lista = [], k, tw, x0;
      if (vis) lista.push('pausa'); else nascondi(mp.pausa);
      if (vis && haTouch && offreScelta) lista.push('modo'); else nascondi(mp.modo);
      if (!giaFull) lista.push('schermo'); else nascondi(mp.schermo);
      tw = lista.length * pp + (lista.length - 1) * gp;
      x0 = W / 2 - tw / 2;
      for (k = 0; k < lista.length; k++) pos(mp[lista[k]], x0 + k * (pp + gp), yTop, pp, pp);
    }
    if (mp.modo) mp.modo.innerHTML = (modoMov === 'levetta') ? SVG_TASTI : SVG_LEVETTA;   // mostra a cosa si passa

    if (!haTouch) {
      nascondi(mp.corsa); nascondi(mp.salto); nascondi(mp.fuoco); nascondiDirezioni();
      w = Math.min(W - 16, (H - 80) * R);
      if (w < 160) w = Math.min(W, 160);
      h = w / R; cx = (W - w) / 2; cy = Math.max(4, (H - 70 - h) / 2);
      piccoli(cy + h + 10, 48, 12);
    } else if (W >= H) {
      w = Math.min(W, H * R); h = w / R; cx = (W - w) / 2; cy = (H - h) / 2;
      s = Math.max(54, Math.min(H * 0.28, W * 0.1)); g = s * 0.12; m = s * 0.18; big = s * 1.15;
      raggioStick = Math.max(44, Math.min(78, Math.min(W, H) * 0.15));
      idleX = latoStick(Math.max(raggioStick + m, W * 0.15)); idleY = H - m - raggioStick - 6;
      p = Math.max(40, s * 0.55);
      if (vis) {
        // pollice destro: salto in basso a destra, azione alla sua sinistra, corsa (interruttore) sopra il salto
        if (uso.salto !== false) pos(mp.salto, lato(m, big), H - m - big, big, big); else nascondi(mp.salto);
        if (uso.fuoco) pos(mp.fuoco, lato(m + big + g, s), H - m - s, s, s); else nascondi(mp.fuoco);
        if (uso.corsa !== false) pos(mp.corsa, lato(m + (big - s * 0.9) / 2, s * 0.9), H - m - big - g - s * 0.9, s * 0.9, s * 0.9); else nascondi(mp.corsa);
        if (modoMov === 'tasti') direzioni(big, g, m, H - m); else nascondiDirezioni();
      } else { nascondi(mp.salto); nascondi(mp.corsa); nascondi(mp.fuoco); nascondiDirezioni(); }
      piccoli(H - m - p, p, g);
    } else {
      w = W; h = w / R; cx = 0; cy = 0; A = H - h;
      s = Math.min(W * 0.2, A * 0.28); g = s * 0.1; m = W * 0.03; y0 = H - m - s;
      raggioStick = Math.max(44, Math.min(78, W * 0.17));
      idleX = latoStick(m + raggioStick); idleY = H - m - raggioStick - 6;
      p = Math.min(56, A * 0.1);
      if (vis) {
        if (uso.salto !== false) pos(mp.salto, lato(m, s), y0, s, s); else nascondi(mp.salto);
        if (uso.fuoco) pos(mp.fuoco, lato(m + s + g, s), y0, s, s); else nascondi(mp.fuoco);
        if (uso.corsa !== false) pos(mp.corsa, lato(m + s * 0.05, s * 0.9), y0 - g - s * 0.9, s * 0.9, s * 0.9); else nascondi(mp.corsa);
        if (modoMov === 'tasti') direzioni(s * 1.05, g, m, H - m); else nascondiDirezioni();
      } else { nascondi(mp.salto); nascondi(mp.corsa); nascondi(mp.fuoco); nascondiDirezioni(); }
      piccoli(h + 14, p, 8);
      if (!avvisoRotazione) { avvisoRotazione = true; avviso('Ruota il telefono in orizzontale per un gioco pi&ugrave; grande', 4500); }
    }
    if (!giaFull && mp.schermo && mp.schermo.innerHTML === '') mp.schermo.innerHTML = elFull() ? SVG_ESCI : SVG_ENTRA;

    canvas.style.left = Math.round(cx) + 'px';
    canvas.style.top = Math.round(cy) + 'px';
    canvas.style.width = Math.round(w) + 'px';
    canvas.style.height = Math.round(h) + 'px';
    disegnaStick();
  }
  window.addEventListener('resize', ridimensiona, false);
  window.addEventListener('orientationchange', function () { setTimeout(ridimensiona, 150); setTimeout(ridimensiona, 500); }, false);
  window.addEventListener('load', ridimensiona, false);
  // controlli virtuali: solo dispositivi touch "veri" (dito come puntatore principale); altrimenti appaiono al primo tocco
  var puntatoreGrezzo = !!(window.matchMedia && window.matchMedia('(pointer: coarse)').matches);
  var puoHover = !!(window.matchMedia && window.matchMedia('(hover: hover)').matches);
  var capaceTouch = ('ontouchstart' in window) || (navigator.maxTouchPoints > 0) || (navigator.msMaxTouchPoints > 0);
  haTouch = puntatoreGrezzo || (capaceTouch && !puoHover);

  /* ---------------- ERRORI ---------------- */
  var ultimoErrore = null, erroriDiSeguito = 0;
  function segnalaErrore(e) {
    erroriDiSeguito++;
    ultimoErrore = { s: String((e && e.message) || e).substring(0, 90), t: 900 };
    try { if (window.console && console.error) console.error(e); } catch (x) {}
    if (erroriDiSeguito === 30 && q && stato === 'gioco') {     // errore ripetuto: riparte il quadro invece di restare bloccato
      erroriDiSeguito = 0;
      try { ricominciaQuadro(); } catch (y) {}
    }
  }
  function disegnaErrore() {
    if (!ultimoErrore || ultimoErrore.t <= 0) return;
    ultimoErrore.t--;
    ctx.save();
    ctx.fillStyle = 'rgba(0, 0, 0, 0.78)';
    ctx.fillRect(0, canvas.height - 24, canvas.width, 24);
    ctx.textAlign = 'center';
    ctx.font = 'bold 8px monospace';
    ctx.fillStyle = '#ff4757';
    ctx.fillText(ultimoErrore.s, canvas.width / 2, canvas.height - 14);
    ctx.fillStyle = '#ffffff';
    ctx.fillText('mandami questa scritta (screenshot)', canvas.width / 2, canvas.height - 5);
    ctx.restore();
  }

  /* ---------------- AVVIO ---------------- */
  function avvia(lista) {
    quadri = (lista && lista.length !== undefined) ? lista : [lista];
    indice = 0;
    ridimensiona();
    iniziaQuadro({});
    stato = 'avvio';                 // prima schermata: attende il primo gesto per sbloccare l'audio

    avviaCiclo();
    if (!tmGuardiano) tmGuardiano = setInterval(guardiano, 1000);
  }

  // Il ciclo di gioco e' "riavviabile": il guardiano (un timer indipendente, come quello della musica)
  // se vede che il gioco non avanza lo rimette in moto e scrive a schermo cosa e' successo.
  function avviaCiclo() {
    var id = ++cicloId, ultimo = Date.now(), acc = 0, statoVisto = stato;
    function ciclo() {
      if (id !== cicloId) return;                    // un ciclo piu' nuovo ha preso il posto di questo
      if (stato !== statoVisto) { statoVisto = stato; ridimensiona(); }
      var ora = Date.now(), dt = ora - ultimo, n = 0;
      ultimo = ora;
      if (dt > 250) dt = STEP;
      if (dt > 15.5 && dt < 18) dt = STEP; // stabilizza schermi a 60Hz
      acc += dt;
      try {
        while (acc >= STEP - 0.5 && n < 5) { passo(); acc -= STEP; n++; }
        erroriDiSeguito = 0;
      } catch (e) { segnalaErrore(e); acc = 0; }
      if (acc < 0) acc = 0;
      if (n >= 5) acc = 0;
      try { disegna(); } catch (e2) { segnalaErrore(e2); }
      ultimoFrame = Date.now();
      disegnaErrore();
      raf(ciclo);
    }
    raf(ciclo);
  }

  function guardiano() {
    var ora = Date.now(), d = '';
    if (document.hidden) { ultimoFrame = ora; ultimoPasso = ora; return; }
    if (ora - ultimoFrame > 2000) {
      ripartenze++;
      d = 'CICLO FERMO #' + ripartenze + ' ' + stato + (inPausa ? ' pausa' : '');
    } else if (stato === 'gioco' && !inPausa && ora - ultimoPasso > 2000) {
      ripartenze++;
      d = 'LOGICA FERMA #' + ripartenze + ' ' + stato;
    }
    if (d) {
      try { d += ' ' + (q && q.debug ? q.debug() : ''); } catch (e) {}
      ultimoErrore = { s: d.substring(0, 90), t: 900 };
      ultimoFrame = ora; ultimoPasso = ora;
      try { disegnaErrore(); } catch (e2) {}
      avviaCiclo();
    }
  }

  return {
    avvia: avvia, GRAVITA: GRAVITA, dist: dist,
    creaScintille: creaScintille, aggiornaParticelle: aggiornaParticelle,
    muoviUgo: muoviUgo, festa: festa, creaTerreno: creaTerreno, nuovoPoligono: nuovoPoligono,
    disegnaTerreno: disegnaTerreno, disegnaPoligono: disegnaPoligono, disegnaParticelle: disegnaParticelle,
    disegnaUgoStato: disegnaUgoStato, disegnaScenario: disegnaScenario, disegnaVite: disegnaVite,
    disegnaPunteggio: disegnaPunteggio, disegnaGameOver: disegnaGameOver, disegnaVittoria: disegnaVittoria,
    disegnaTraguardoTerra: disegnaTraguardoTerra, disegnaTraguardoVolante: disegnaTraguardoVolante
  };
})();
