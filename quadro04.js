/* QUADRO 04 - Scaletta di 3 punti, salti infiniti, ordine delle operazioni (ES5 puro)
   Quadro scritto a mano.
   L'espressione e' una SBARRA SOLIDA a mezz'aria: da sotto Ugo ci sbatte la testa e ricade; per superarla
   deve salire di lato (saltando piu' in alto) e poi ATTERRARE sul tasto giallo sopra il segno giusto.
   L'ordine corretto delle operazioni e' calcolato dalla struttura dell'espressione. */
var Quadro04 = (function () {
  'use strict';
  var M = Motore;

  var W = 480, H = 270;
  var LUNGHEZZA = 640;
  var TEMPO_ESP = 20 * 60;            // 20 secondi a 60 passi/s
  var T_ENTRA = 36, T_RISOLVI = 48, T_APPLICA = 22, T_COMPLETO = 100, T_SCADUTO = 90, T_SBLOCCO = 90;
  // sbarra: fascia dei tasti in alto (18 px) + riga del testo sotto. Larghezza fissa, cosi' resta solida sempre uguale.
  var BAR = { x: 80, y: 116, w: 320, h: 46 };
  var Y_TESTO = 157, Y_MSG = 76;
  var VERDE = '#7bed9f', ROSSO = '#ff4757', GIALLO = '#f5d742';

  var dati = {}, ugo = {}, terreno = [], simboli = [], cipressi = [], particelle = [], testiFlut = [];
  var oggettiScala = [];
  var fase = 'scala';      // 'scala' | 'sblocco' | 'tut0' | 'gioco' | 'finito'
  var stadio = 'entra';    // dentro tut0/gioco: 'entra' | 'attesa' | 'risolvi' | 'completo' | 'scaduto'
  var tStadio = 0, tickAnim = 0;
  var livelloEsp = 0;
  var expr = null, testo = '', fs = 20, charW = 12, ox = 0;
  var ops = [], opsUscita = [], validi = {}, idSuggerito = -1;
  var nodoRis = null, ultimaFoglia = null;
  var evidenze = [];       // evidenziazioni colorate dentro l'espressione
  var msg = null;          // messaggio { s, col, t, tmax, size }
  var timerEsp = 0;
  var flashCol = null, flashTimer = 0;
  var timerFine = 0, perfetta = true;
  var nid = 1;

  function quota(x) {
    if (x < 0) x = 0;
    if (x > LUNGHEZZA) x = LUNGHEZZA;
    return 234 - Math.round(Math.sin(x * 0.008) * 6);
  }

  function randInt(a, b) { return a + Math.floor(Math.random() * (b - a + 1)); }
  function scegli(lista) { return lista[Math.floor(Math.random() * lista.length)]; }

  /* ---------------- ESPRESSIONI (alberi) ---------------- */
  function F(n) { return { foglia: true, val: n, id: nid++ }; }
  function calcola(op, a, b) {
    if (op === '+') return a + b;
    if (op === '-') return a - b;
    if (op === '*') return a * b;
    return a / b;
  }
  function B(op, s, d, par) { return { foglia: false, op: op, sin: s, des: d, par: !!par, val: calcola(op, s.val, d.val), id: nid++ }; }
  function opSimbolo(op) { return op === '*' ? '\u00d7' : (op === '/' ? ':' : op); }
  function mul(a1, a2, b1, b2) { return B('*', F(randInt(a1, a2)), F(randInt(b1, b2))); }
  function div(q1, q2, d1, d2) { var q = randInt(q1, q2), d = randInt(d1, d2); return B('/', F(q * d), F(d)); }
  // c x d : e  (intero), da sinistra a destra
  function mulDiv() {
    var c = randInt(2, 6), d = randInt(2, 5), e = randInt(0, 1) ? c : d;
    return B('/', B('*', F(c), F(d)), F(e));
  }

  /* x e : stanno SEMPRE dopo le altre operazioni scritte (quando possibile): fissa l'idea che si fanno per prime */
  function generaEspressione(liv) {
    var a, b, c, d, m, m1, pa, pb, X, k;
    if (liv === 1) {                       // a + b x c   a - b : c   ...
      m = randInt(0, 1) === 0 ? mul(2, 8, 2, 7) : div(2, 8, 2, 9);
      if (randInt(0, 1) === 0) return B('+', F(randInt(3, 18)), m);
      return B('-', F(m.val + randInt(2, 15)), m);
    }
    if (liv === 2) {
      k = randInt(0, 2);
      if (k === 0) {                       // a + b - c x d
        m = mul(2, 6, 2, 5); b = randInt(2, 9); a = m.val + randInt(2, 10);
        return B('-', B('+', F(a), F(b)), m);
      }
      if (k === 1) {                       // a - b + c : d
        m = div(2, 6, 2, 6); a = randInt(8, 25); b = randInt(2, a - 2);
        return B('+', B('-', F(a), F(b)), m);
      }
      m = mul(2, 6, 2, 5); a = randInt(7, 22);  // a - b + c x d
      b = randInt(2, a - 2);
      return B('+', B('-', F(a), F(b)), m);
    }
    if (liv === 3) {
      if (randInt(0, 1) === 0) {           // a - b + c x d : e
        m = mulDiv(); a = randInt(6, 20); b = randInt(2, a - 2);
        return B('+', B('-', F(a), F(b)), m);
      }
      m = mul(2, 6, 2, 5);                 // a + b - c + d x e
      a = randInt(2, 9); b = randInt(2, 9); c = randInt(1, a + b - 1);
      return B('+', B('-', B('+', F(a), F(b)), F(c)), m);
    }
    if (liv === 4) {                       // una parentesi, 4 operazioni
      k = randInt(0, 2);
      if (k === 0) {                       // a - (b + c) + d x e
        m = mul(2, 6, 2, 5); b = randInt(2, 7); c = randInt(2, 7); a = b + c + randInt(2, 12);
        return B('+', B('-', F(a), B('+', F(b), F(c), true)), m);
      }
      if (k === 1) {                       // a + (b - c) + d : e
        m = div(2, 6, 2, 6); b = randInt(4, 12); c = randInt(1, b - 1); a = randInt(2, 9);
        return B('+', B('+', F(a), B('-', F(b), F(c), true)), m);
      }
      pa = B('+', F(randInt(2, 8)), F(randInt(2, 8)), true);   // (a + b) - c + d x e
      c = randInt(1, pa.val - 1); m = mul(2, 6, 2, 5);
      return B('+', B('-', pa, F(c)), m);
    }
    k = randInt(0, 2);                     // livello 5: una parentesi, 5 operazioni
    if (k === 0) {                         // a + (b - c) + d x e : f
      m = mulDiv(); b = randInt(4, 12); c = randInt(1, b - 1); a = randInt(2, 9);
      pb = B('-', F(b), F(c), true);
      return B('+', B('+', F(a), pb), m);
    }
    if (k === 1) {                         // (a + b x c) - d + e : f
      m1 = mul(2, 5, 2, 5);
      pa = B('+', F(randInt(2, 8)), m1, true);
      d = randInt(2, Math.max(2, pa.val - 2));
      return B('+', B('-', pa, F(d)), div(2, 5, 2, 5));
    }
    // a - (b + c) + d - e x f
    b = randInt(2, 6); c = randInt(2, 6); a = b + c + randInt(4, 10); d = randInt(2, 9);
    X = a - (b + c) + d;
    m = mul(2, 5, 2, 4);
    for (k = 0; k < 40 && m.val >= X; k++) m = mul(2, 5, 2, 4);
    if (m.val >= X) m = mul(2, 2, 2, 2);
    return B('-', B('+', B('-', F(a), B('+', F(b), F(c), true)), F(d)), m);
  }

  // espressione guidata del tutorial: 9 - 4 + 2
  function creaEspressione0() { return B('+', B('-', F(9), F(4)), F(2)); }

  // scrive l'espressione in "out.s" e ricorda dove sta ogni pezzo: _a/_b = inizio/fine, _o = posizione del segno
  function rendi(n, out) {
    var a = out.s.length;
    if (n.par) out.s += '(';
    if (n.foglia) {
      out.s += String(n.val);
    } else {
      rendi(n.sin, out);
      out.s += ' ';
      n._o = out.s.length;
      out.s += opSimbolo(n.op);
      out.s += ' ';
      rendi(n.des, out);
    }
    if (n.par) out.s += ')';
    n._a = a; n._b = out.s.length;
  }

  function listaOps(n, arr) {
    if (n.foglia) return;
    listaOps(n.sin, arr); arr.push(n); listaOps(n.des, arr);
  }

  /* Ordine delle operazioni, calcolato dalla struttura:
     rango 0 = x : dentro parentesi, 1 = + - dentro parentesi, 2 = x : fuori, 3 = + - fuori.
     Si puo' fare solo un'operazione con entrambi i numeri pronti e di rango minimo. */
  function raccogli(n, inPar, lista) {
    if (n.foglia) return;
    var ip = inPar || n.par;
    n._ip = ip;
    raccogli(n.sin, ip, lista);
    raccogli(n.des, ip, lista);
    if (n.sin.foglia && n.des.foglia) {
      var md = (n.op === '*' || n.op === '/');
      lista.push({ nodo: n, rango: (ip ? 0 : 2) + (md ? 0 : 1) });
    }
  }

  function applica(n, bersaglio) {
    if (n.foglia) return n;
    if (n === bersaglio) {
      ultimaFoglia = F(calcola(n.op, n.sin.val, n.des.val));
      return ultimaFoglia;
    }
    var s = applica(n.sin, bersaglio), d = applica(n.des, bersaglio);
    if (s === n.sin && d === n.des) return n;
    return { foglia: false, op: n.op, sin: s, des: d, par: n.par, val: n.val, id: n.id };
  }

  /* ---------------- ESPRESSIONE E TASTI ---------------- */
  function ricalcola(inizio) {
    var out = { s: '' }, i, o, n, nodi = [], mappa = {}, nuovi = [], cand = [], minR = 99, tx, lasciati, bestO = 9999;
    rendi(expr, out);
    testo = out.s;
    fs = testo.length > 26 ? 15 : (testo.length > 20 ? 17 : 20);
    charW = fs * 0.6;
    ox = (W - testo.length * charW) / 2;

    raccogli(expr, false, cand);
    for (i = 0; i < cand.length; i++) { if (cand[i].rango < minR) minR = cand[i].rango; }
    validi = {}; idSuggerito = -1;
    for (i = 0; i < cand.length; i++) {
      if (cand[i].rango === minR) {
        validi[cand[i].nodo.id] = true;
        if (cand[i].nodo._o < bestO) { bestO = cand[i].nodo._o; idSuggerito = cand[i].nodo.id; }
      }
    }

    listaOps(expr, nodi);
    for (i = 0; i < ops.length; i++) mappa[ops[i].id] = ops[i];
    for (i = 0; i < nodi.length; i++) {
      n = nodi[i];
      tx = ox + (n._o + 0.5) * charW;
      o = mappa[n.id];
      if (!o) o = { id: n.id, x: tx, tx: tx, alpha: inizio ? 0 : 1, flash: 0, tipo: '', shake: 0 };
      else delete mappa[n.id];
      o.nodo = n; o.tx = tx;
      nuovi.push(o);
    }
    for (lasciati in mappa) {
      if (mappa.hasOwnProperty(lasciati) && !inizio) {
        opsUscita.push({ x: mappa[lasciati].x, t: 0, sym: opSimbolo(mappa[lasciati].nodo.op) });
      }
    }
    ops = nuovi;
  }

  function caricaEspressione(liv, tut) {
    expr = tut ? creaEspressione0() : generaEspressione(liv);
    ops = []; opsUscita = []; evidenze = [];
    ricalcola(true);
    stadio = 'entra'; tStadio = 0;
    timerEsp = TEMPO_ESP;
    msg = null;
  }

  function mostra(s, col, t, size) { msg = { s: s, col: col, t: t, tmax: t, size: size || 12 }; }

  function penalita(x, y) {
    perfetta = false;
    dati.punteggio = Math.max(0, (dati.punteggio || 0) - 10);
    testiFlut.push({ x: x, y: y, t: 55, s: '-10', col: ROSSO });
    flashCol = 'rgba(255, 71, 87, 0.22)';
    flashTimer = 14;
  }

  function resetScala() {
    var qBase = quota(110);
    oggettiScala = [
      { x: 115, y: qBase - 46, baseY: qBase - 46, r: 9, preso: false, fase: 0 },
      { x: 185, y: qBase - 92, baseY: qBase - 92, r: 9, preso: false, fase: 1.4 },
      { x: 255, y: qBase - 138, baseY: qBase - 138, r: 9, preso: false, fase: 2.8 }
    ];
  }

  function inizializza(canvas, ingressi) {
    W = canvas.width; H = canvas.height;
    dati = {
      vite: (ingressi && typeof ingressi.vite === 'number') ? ingressi.vite : 4,
      punteggio: (ingressi && typeof ingressi.punteggio === 'number') ? ingressi.punteggio : 0
    };
    terreno = M.creaTerreno(LUNGHEZZA, quota);
    simboli = [{ x: 90, y: 36, scala: 0.75 }, { x: 310, y: 48, scala: 0.65 }, { x: 500, y: 32, scala: 0.8 }];
    cipressi = [{ x: 60, yTerra: quota(60), scala: 0.8 }, { x: 430, yTerra: quota(430), scala: 0.9 }];
    particelle = []; testiFlut = [];
    ugo = { x: 40, y: quota(40) - 30, vx: 0, vy: 0, dir: 1, passo: 0, abbassato: false, scivolataTimer: 0,
            saltiUsati: 0, saltiInfiniti: false, invincibile: 0, suBlocco: false, atterratoSu: null, testaSbattuta: false };
    resetScala();
    fase = 'scala'; stadio = 'entra'; tStadio = 0; livelloEsp = 0;
    expr = null; ops = []; opsUscita = []; validi = {}; evidenze = []; msg = null;
    timerEsp = 0; flashCol = null; flashTimer = 0;
    timerFine = 0; perfetta = true; tickAnim = 0;
    mostra('PRENDI I 3 PUNTI SENZA TOCCARE TERRA', '#ffffff', 300, 12);
  }

  // quando compare la sbarra, Ugo non deve trovarsi dentro: lo rimetto a terra di lato
  function sgombra() {
    var L = ugo.x + 4, R = ugo.x + 20;
    if (R > BAR.x && L < BAR.x + BAR.w && ugo.y + 30 > BAR.y && ugo.y < BAR.y + BAR.h) {
      ugo.x = (ugo.x + 12 < W / 2) ? 36 : W - 60;
      ugo.y = quota(ugo.x + 12) - 30; ugo.vx = 0; ugo.vy = 0;
      M.creaScintille(particelle, ugo.x + 12, ugo.y + 15, '#ffffff', 12, 3);
    }
  }

  /* ---------------- AGGIORNAMENTO ---------------- */
  function giusta(sys, o) {
    var n = o.nodo, sub = testo.substring(n._a, n._b);
    if (n.par) sub = sub.substring(1, sub.length - 1);
    nodoRis = n;
    stadio = 'risolvi'; tStadio = 0;
    o.flash = 40; o.tipo = 'ok';
    evidenze = [{ a: n._a, b: n._b, col: VERDE, t: T_APPLICA + 6, tmax: T_APPLICA + 6 }];
    mostra(sub + ' = ' + n.val, VERDE, 60, 14);
    sys.suonoPari();
    M.creaScintille(particelle, o.x, BAR.y + 8, GIALLO, 14, 3.5);
    testiFlut.push({ x: o.x, y: BAR.y - 6, t: 50, s: '= ' + n.val, col: VERDE });
  }

  function sbagliata(sys, o) {
    var n = o.nodo;
    o.flash = 40; o.tipo = 'no'; o.shake = 26;
    evidenze = [{ a: n._a, b: n._b, col: ROSSO, t: 40, tmax: 40 }];
    mostra('SBAGLIATO!', ROSSO, 60, 14);
    sys.suonoDispari();
    M.creaScintille(particelle, o.x, BAR.y + 8, ROSSO, 12, 3.5);
    if (fase === 'gioco') penalita(o.x, BAR.y - 6);
  }

  function aggiornaOps() {
    var i, o;
    for (i = 0; i < ops.length; i++) {
      o = ops[i];
      o.x += (o.tx - o.x) * 0.2;
      if (o.alpha < 1) o.alpha = Math.min(1, o.alpha + 0.05);
      if (o.flash > 0) o.flash--;
      if (o.shake > 0) o.shake--;
    }
    for (i = opsUscita.length - 1; i >= 0; i--) {
      opsUscita[i].t++;
      if (opsUscita[i].t > 26) opsUscita.splice(i, 1);
    }
    for (i = evidenze.length - 1; i >= 0; i--) {
      evidenze[i].t--;
      if (evidenze[i].t <= 0) evidenze.splice(i, 1);
    }
  }

  function aggiorna(c, sys) {
    var i, obj, o, presiTutti, avevaQualcosa, feetX, trovato, atterrato;
    var conSbarra = (fase === 'tut0' || fase === 'gioco');

    tickAnim++;
    if (flashTimer > 0) flashTimer--;
    M.aggiornaParticelle(particelle);
    for (i = testiFlut.length - 1; i >= 0; i--) {
      testiFlut[i].y -= 0.6; testiFlut[i].t--;
      if (testiFlut[i].t <= 0) testiFlut.splice(i, 1);
    }
    if (msg) { msg.t--; if (msg.t <= 0) msg = null; }

    if (fase === 'finito') {
      timerFine++;
      M.festa(ugo, quota, perfetta, timerFine, 0, sys.canvas, particelle);
      if (timerFine === 1) sys.musica(false);
      if (timerFine === 12) sys.suonoVittoria(perfetta);
      if (timerFine > 70 && c.azione) sys.quadroFinito({ vite: dati.vite, punteggio: dati.punteggio, bonusPerfetto: perfetta });
      return;
    }

    ugo.atterratoSu = null; ugo.testaSbattuta = false;
    M.muoviUgo(ugo, c, sys.suono, quota, false, 8, W - 32, particelle, conSbarra ? [BAR] : null);
    atterrato = ugo.atterratoSu;
    if (ugo.testaSbattuta) M.creaScintille(particelle, ugo.x + 12, ugo.y, '#ffffff', 6, 2.5);

    /* ----- scaletta ----- */
    if (fase === 'scala') {
      presiTutti = true; avevaQualcosa = false;
      for (i = 0; i < oggettiScala.length; i++) {
        obj = oggettiScala[i];
        obj.fase += 0.06;
        obj.y = obj.baseY + Math.sin(obj.fase) * 4;
        if (!obj.preso && M.dist(ugo.x + 12, ugo.y + 15, obj.x, obj.y) < 22) {
          obj.preso = true;
          sys.suono(580 + i * 110, 0.1, 'triangle', null, 0.11);
          M.creaScintille(particelle, obj.x, obj.y, VERDE, 12, 3.5);
          testiFlut.push({ x: obj.x, y: obj.y - 8, t: 40, s: (i + 1) + '/3', col: VERDE });
        }
        if (obj.preso) avevaQualcosa = true; else presiTutti = false;
      }
      if (presiTutti) {
        ugo.saltiInfiniti = true;
        sys.suonoViteExtra();
        M.creaScintille(particelle, ugo.x + 12, ugo.y + 15, GIALLO, 24, 4.8);
        flashCol = 'rgba(245, 215, 66, 0.25)'; flashTimer = 14;
        fase = 'sblocco'; tStadio = 0;
        mostra('SALTI INFINITI!', GIALLO, T_SBLOCCO, 22);
        return;
      }
      if (avevaQualcosa && ugo.y >= quota(ugo.x + 12) - 30) {
        for (i = 0; i < oggettiScala.length; i++) oggettiScala[i].preso = false;
        sys.suono(200, 0.1, 'sawtooth', 120, 0.07);
        flashCol = 'rgba(255, 71, 87, 0.2)'; flashTimer = 12;
        mostra('HAI TOCCATO TERRA! RIPROVA', ROSSO, 110, 12);
      }
      return;
    }

    if (fase === 'sblocco') {
      tStadio++;
      if (tStadio % 10 === 0) M.creaScintille(particelle, ugo.x + 12, ugo.y + 10, GIALLO, 6, 3);
      if (tStadio >= T_SBLOCCO) {
        fase = 'tut0';
        sgombra();
        caricaEspressione(0, true);
        mostra('SALI DI LATO E ATTERRA SUL TASTO GIUSTO: SEGUI LA FRECCIA', '#ffffff', 260, 11);
      }
      return;
    }

    /* ----- espressioni (tutorial e gioco) ----- */
    if (!expr) return;
    aggiornaOps();
    tStadio++;

    if (stadio === 'entra') {
      if (tStadio >= T_ENTRA) { stadio = 'attesa'; tStadio = 0; }
      return;
    }

    if (stadio === 'attesa') {
      if (atterrato === BAR) {                         // e' atterrato SOPRA la sbarra: vale solo se e' su un tasto
        feetX = ugo.x + 12;
        trovato = null;
        for (i = 0; i < ops.length; i++) {
          if (Math.abs(feetX - ops[i].x) <= 14) { trovato = ops[i]; break; }
        }
        if (trovato) {
          if (validi[trovato.nodo.id]) giusta(sys, trovato); else sbagliata(sys, trovato);
        }
      }
      if (stadio === 'attesa' && fase === 'gioco') {
        timerEsp--;
        if (timerEsp <= 0) {
          penalita(W / 2, BAR.y - 6);
          sys.suonoDispari();
          stadio = 'scaduto'; tStadio = 0;
          mostra('TEMPO SCADUTO!', ROSSO, T_SCADUTO, 14);
        }
      }
      return;
    }

    if (stadio === 'risolvi') {
      if (tStadio === T_APPLICA) {
        expr = applica(expr, nodoRis);
        opsUscita = [];
        ricalcola(false);
        evidenze = [{ a: ultimaFoglia._a, b: ultimaFoglia._b, col: VERDE, t: T_RISOLVI - T_APPLICA, tmax: T_RISOLVI - T_APPLICA }];
        M.creaScintille(particelle, ox + (ultimaFoglia._a + 0.5) * charW, Y_TESTO, VERDE, 14, 3);
      }
      if (tStadio >= T_RISOLVI) {
        if (expr.foglia) {
          stadio = 'completo'; tStadio = 0;
          if (fase === 'gioco') {
            dati.punteggio = (dati.punteggio || 0) + 50;
            testiFlut.push({ x: W / 2 + 70, y: BAR.y - 14, t: 70, s: '+50', col: GIALLO });
            flashCol = 'rgba(123, 237, 159, 0.2)'; flashTimer = 14;
            mostra('ESATTO!', VERDE, T_COMPLETO, 20);
          } else {
            mostra('BRAVO! ORA TOCCA A TE', VERDE, T_COMPLETO, 16);
          }
          sys.suonoViteExtra();
        } else {
          stadio = 'attesa'; tStadio = 0;
        }
      }
      return;
    }

    if (stadio === 'completo') {
      if (tStadio >= T_COMPLETO) {
        if (fase === 'tut0') {
          fase = 'gioco'; livelloEsp = 1; caricaEspressione(1, false);
        } else if (livelloEsp < 5) {
          livelloEsp++; caricaEspressione(livelloEsp, false);
        } else {
          fase = 'finito'; timerFine = 0;
          ugo.y = quota(ugo.x + 12) - 30; ugo.vy = 0; ugo.suBlocco = false;   // la sbarra sparisce: Ugo torna a terra
        }
      }
      return;
    }

    if (stadio === 'scaduto') {
      if (tStadio >= T_SCADUTO) caricaEspressione(livelloEsp, false);
    }
  }

  /* ---------------- DISEGNO ---------------- */
  function testoOmbra(c, s, x, y, col, size, allinea) {
    c.font = 'bold ' + size + 'px monospace';
    c.textAlign = allinea || 'center';
    c.fillStyle = '#141a16'; c.fillText(s, Math.round(x) + 1, Math.round(y) + 1);
    c.fillStyle = col; c.fillText(s, Math.round(x), Math.round(y));
  }

  function disegnaFrecciaGialla(c, x, y) {
    var ax = Math.round(x), ay = Math.round(y + Math.sin(tickAnim * 0.18) * 3);
    c.save();
    c.fillStyle = '#141a16';
    c.fillRect(ax - 3, ay - 11, 6, 8);
    c.beginPath(); c.moveTo(ax - 7, ay - 3); c.lineTo(ax + 7, ay - 3); c.lineTo(ax, ay + 4); c.closePath(); c.fill();
    c.fillStyle = GIALLO;
    c.fillRect(ax - 2, ay - 10, 4, 7);
    c.beginPath(); c.moveTo(ax - 5, ay - 3); c.lineTo(ax + 5, ay - 3); c.lineTo(ax, ay + 2); c.closePath(); c.fill();
    c.restore();
  }

  function disegnaSbarra(c, alpha) {
    c.save();
    c.globalAlpha = alpha;
    c.fillStyle = '#141a16'; c.fillRect(BAR.x - 2, BAR.y - 2, BAR.w + 4, BAR.h + 4);
    c.fillStyle = '#2c3e2e'; c.fillRect(BAR.x, BAR.y, BAR.w, BAR.h);
    c.fillStyle = '#1f2d22'; c.fillRect(BAR.x, BAR.y, BAR.w, 18);          // fascia dei tasti
    c.fillStyle = '#6f9a73'; c.fillRect(BAR.x, BAR.y, BAR.w, 2);           // bordo superiore: ci si cammina sopra
    c.restore();
  }

  function disegnaTasto(c, o, suggerito) {
    var sx = o.shake > 0 ? Math.sin(o.shake * 1.3) * 3 : 0;
    var x = Math.round(o.x + sx), y = BAR.y + 1;
    var riempi = GIALLO, testoCol = '#141a16', sc = 1;
    if (o.flash > 0) {
      if (o.tipo === 'ok') { riempi = VERDE; sc = 1 + Math.sin((40 - o.flash) / 40 * Math.PI) * 0.18; }
      else if (o.tipo === 'no') { riempi = ROSSO; testoCol = '#ffffff'; }
    }
    c.save();
    c.globalAlpha = o.alpha;
    c.translate(x, y + 8);
    c.scale(sc, sc);
    c.fillStyle = '#141a16'; c.fillRect(-13, -9, 26, 18);
    c.fillStyle = riempi; c.fillRect(-12, -8, 24, 16);
    if (o.flash > 0 && o.tipo === 'ok') {
      c.strokeStyle = '#ffffff'; c.lineWidth = 3;
      c.beginPath(); c.moveTo(-6, 0); c.lineTo(-2, 4); c.lineTo(6, -4); c.stroke();
    } else if (o.flash > 0 && o.tipo === 'no') {
      c.strokeStyle = '#ffffff'; c.lineWidth = 3;
      c.beginPath(); c.moveTo(-5, -4); c.lineTo(5, 4); c.moveTo(5, -4); c.lineTo(-5, 4); c.stroke();
    } else {
      c.font = 'bold 14px monospace'; c.textAlign = 'center';
      c.fillStyle = testoCol; c.fillText(opSimbolo(o.nodo.op), 0, 5);
    }
    c.restore();
    if (suggerito) disegnaFrecciaGialla(c, x, BAR.y - 14);
  }

  function disegnaEspressione(c) {
    var i, e, k, ch, x, alpha = 1, opPos = {}, pop, size;
    if (stadio === 'entra') alpha = Math.min(1, tStadio / 24);
    for (i = 0; i < ops.length; i++) opPos[ops[i].nodo._o] = true;

    c.save();
    for (i = 0; i < evidenze.length; i++) {
      e = evidenze[i];
      c.globalAlpha = alpha * Math.min(1, e.t / 12) * 0.6;
      c.fillStyle = e.col;
      c.fillRect(Math.round(ox + e.a * charW - 2), Y_TESTO - fs + 3, Math.round((e.b - e.a) * charW + 4), fs + 2);
    }
    c.globalAlpha = alpha;
    if (stadio === 'completo') {
      pop = Math.min(1, tStadio / 14);
      size = Math.round(20 + 8 * (1 - (1 - pop) * (1 - pop)));
      testoOmbra(c, String(expr.val), W / 2, Y_TESTO + 1, VERDE, size);
    } else {
      c.font = 'bold ' + fs + 'px monospace';
      c.textAlign = 'center';
      for (k = 0; k < testo.length; k++) {
        ch = testo.charAt(k);
        if (ch === ' ') continue;
        x = Math.round(ox + (k + 0.5) * charW);
        c.fillStyle = '#141a16'; c.fillText(ch, x + 1, Y_TESTO + 1);
        c.fillStyle = opPos[k] ? GIALLO : ((ch === '(' || ch === ')') ? '#93c5fd' : '#ffffff');
        c.fillText(ch, x, Y_TESTO);
      }
    }
    c.restore();
  }

  function disegna(c, canvas) {
    var i, obj, u, sec, perc, bw, sug;

    c.fillStyle = '#87c47c';
    c.fillRect(0, 0, W, H);
    M.disegnaScenario(c, simboli, cipressi, 0, W);
    M.disegnaTerreno(c, terreno, 0, W, H);

    if (fase === 'scala') {
      var presi = 0;
      for (i = 0; i < oggettiScala.length; i++) {
        obj = oggettiScala[i];
        c.save();
        if (obj.preso) {
          presi++;
          c.fillStyle = 'rgba(123, 237, 159, 0.35)';
          c.beginPath(); c.arc(Math.round(obj.x), Math.round(obj.y), obj.r + 3, 0, Math.PI * 2); c.fill();
        } else {
          c.fillStyle = GIALLO;
          c.beginPath(); c.arc(Math.round(obj.x), Math.round(obj.y), obj.r, 0, Math.PI * 2); c.fill();
          c.strokeStyle = '#1b2b1d'; c.lineWidth = 2; c.stroke();
        }
        c.restore();
      }
      testoOmbra(c, presi + '/3', W / 2, 44, presi === 3 ? VERDE : '#ffffff', 14);
    }

    if (expr && (fase === 'tut0' || fase === 'gioco')) {
      disegnaSbarra(c, stadio === 'entra' ? Math.min(1, 0.4 + tStadio / 24) : 1);
      disegnaEspressione(c);

      sug = (fase === 'tut0');       // la freccia guida esiste solo nel livello 0
      for (i = 0; i < ops.length; i++) {
        disegnaTasto(c, ops[i], sug && stadio === 'attesa' && ops[i].id === idSuggerito);
      }
      for (i = 0; i < opsUscita.length; i++) {
        u = opsUscita[i];
        c.save();
        c.globalAlpha = Math.max(0, 1 - u.t / 26);
        c.fillStyle = VERDE;
        c.fillRect(Math.round(u.x - 12), Math.round(BAR.y + 1 - u.t * 0.5), 24, 16);
        c.fillStyle = '#ffffff'; c.font = 'bold 14px monospace'; c.textAlign = 'center';
        c.fillText(u.sym, Math.round(u.x), Math.round(BAR.y + 14 - u.t * 0.5));
        c.restore();
      }

      c.save();
      if (fase === 'gioco') {
        testoOmbra(c, 'LIVELLO ' + livelloEsp + '/5', W / 2, 20, '#ffffff', 11);
        sec = Math.max(0, Math.ceil(timerEsp / 60));
        perc = Math.max(0, timerEsp / TEMPO_ESP);
        bw = 120;
        c.fillStyle = '#1b2b1d'; c.fillRect(W / 2 - bw / 2 - 1, 26, bw + 2, 8);
        c.fillStyle = perc < 0.25 ? ROSSO : GIALLO;
        c.fillRect(W / 2 - bw / 2, 27, Math.round(bw * perc), 6);
        testoOmbra(c, sec + 's', W / 2 + bw / 2 + 18, 34, sec <= 4 ? ROSSO : '#ffffff', 11);
      } else {
        testoOmbra(c, 'PROVA GUIDATA', W / 2, 20, '#ffffff', 11);
        testoOmbra(c, 'ORDINE:  ( )   POI  \u00d7 E :   POI  + E -', W / 2, 258, '#ffffff', 10);
      }
      c.restore();
    }

    M.disegnaUgoStato(c, ugo, null, 0);
    M.disegnaParticelle(c, particelle);

    for (i = 0; i < testiFlut.length; i++) {
      c.save();
      c.globalAlpha = Math.min(1, testiFlut[i].t / 25);
      testoOmbra(c, testiFlut[i].s, testiFlut[i].x, testiFlut[i].y, testiFlut[i].col, 14);
      c.restore();
    }

    if (msg && fase !== 'finito') {
      c.save();
      c.globalAlpha = Math.min(1, msg.t / 18);
      testoOmbra(c, msg.s, W / 2, (fase === 'sblocco' || fase === 'scala') ? 90 : Y_MSG, msg.col, msg.size);
      c.restore();
    }

    if (flashTimer > 0 && flashCol) {
      c.fillStyle = flashCol;
      c.fillRect(0, 0, W, H);
    }

    M.disegnaVite(c, dati.vite);
    M.disegnaPunteggio(c, dati.punteggio || 0, W);

    if (fase === 'finito') M.disegnaVittoria(c, W, H, dati.punteggio || 0, perfetta, timerFine > 70);
  }

  return {
    titolo: 'QUADRO 4',
    sottotitolo: 'SALTI INFINITI E PRECEDENZE',
    musica: 0,
    inizializza: inizializza,
    aggiorna: aggiorna,
    disegna: disegna
  };
})();
