/* QUADRO 06 - ES5 puro
   Grafica e meccanica come Quadro 03, con generatore e logica delle potenze da chePOTENZA!!! */
var Quadro06 = (function () {
  'use strict';
  var M = Motore;

  var TOTALE_ESERCIZI = 15;
  var TEMPO_ESERCIZIO = 1200; // 20 secondi a 60 fps
  var BERSAGLI_SIMBOLI = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9', '+', '-', '×', ':'];

  var COMBINAZIONI = [
    { b: 2, e: 0, v: 1 }, { b: 3, e: 0, v: 1 }, { b: 5, e: 0, v: 1 }, { b: 10, e: 0, v: 1 }, { b: 8, e: 0, v: 1 },
    { b: 2, e: 1, v: 2 }, { b: 4, e: 1, v: 4 }, { b: 7, e: 1, v: 7 }, { b: 10, e: 1, v: 10 }, { b: 15, e: 1, v: 15 },
    { b: 0, e: 2, v: 0 }, { b: 0, e: 5, v: 0 }, { b: 0, e: 3, v: 0 },
    { b: 1, e: 4, v: 1 }, { b: 1, e: 9, v: 1 },
    { b: 10, e: 2, v: 100 }, { b: 10, e: 3, v: 1000 }, { b: 10, e: 4, v: 10000 }, { b: 10, e: 5, v: 100000 },
    { b: 2, e: 2, v: 4 }, { b: 2, e: 3, v: 8 }, { b: 2, e: 4, v: 16 }, { b: 2, e: 5, v: 32 }, { b: 2, e: 6, v: 64 },
    { b: 3, e: 2, v: 9 }, { b: 3, e: 3, v: 27 }, { b: 3, e: 4, v: 81 },
    { b: 4, e: 2, v: 16 }, { b: 4, e: 3, v: 64 },
    { b: 5, e: 2, v: 25 }, { b: 5, e: 3, v: 125 },
    { b: 6, e: 2, v: 36 }, { b: 7, e: 2, v: 49 }, { b: 8, e: 2, v: 64 }, { b: 9, e: 2, v: 81 }
  ];

  var fase = 'cattura'; // 'cattura' | 'sfida'
  var ugo = {}, vite = 4, punteggio = 0, punteggioIniziale = 0, erroriCommessi = 0;
  var blocchiTerreno = [], cipressi = [], simboliSfondo = [], particelle = [];
  var statoQuadro = 'gioco', timerEsultanza = 0, bonusPerfetto = false;

  var attrezzo = { x: 400, y: 38, vx: -3.2, raggio: 13, preso: false };

  var angoloFreccia = -Math.PI / 2;
  var proiettile = null;
  var bersagli = [];
  var esercizioCorrente = 0;
  var timerEsercizio = TEMPO_ESERCIZIO;
  var problema = null;
  var ultimoProblema = null;
  var rispostaComposta = '';
  var flashColore = null, flashTimer = 0;
  var testiFlut = [];
  var esito = null, shakeUgo = 0, bordoFlash = null;

  function quotaTerra() {
    return 232;
  }

  function prodottoTesto(b, e) {
    var f = [], i;
    for (i = 0; i < e; i++) f.push(b);
    return f.join(' × ');
  }

  function generaDomandaPotenza() {
    var scelta, b, e, v, tipoIncognita;

    if (Math.random() < 0.12) {
      return {
        modalita: 'JOLLY_UNO',
        baseStr: '1',
        espStr: '?',
        valStr: '1',
        risposta: '',
        mostrata: 'qualsiasi numero',
        spieg: '1 elevato a qualsiasi esponente fa sempre 1.'
      };
    }

    scelta = COMBINAZIONI[Math.floor(Math.random() * COMBINAZIONI.length)];
    b = scelta.b;
    e = scelta.e;
    v = scelta.v;
    tipoIncognita = Math.floor(Math.random() * 3);

    if (tipoIncognita === 0) {
      // ?^e = v (manca la base)
      if (e === 0 && v === 1) {
        return {
          modalita: 'JOLLY_ESP_ZERO',
          baseStr: '?',
          espStr: '0',
          valStr: '1',
          risposta: '',
          mostrata: 'diverso da 0',
          spieg: 'Ogni numero diverso da 0 elevato a 0 fa 1.'
        };
      }
      return {
        modalita: 'STANDARD',
        baseStr: '?',
        espStr: String(e),
        valStr: String(v),
        risposta: String(b),
        mostrata: String(b),
        spieg: e <= 1 ? ('Base = ' + b) : (prodottoTesto(b, e) + ' = ' + v)
      };
    }

    if (tipoIncognita === 1) {
      // b^? = v (manca l'esponente)
      if (b === 0 && v === 0) {
        return {
          modalita: 'JOLLY_BASE_ZERO',
          baseStr: '0',
          espStr: '?',
          valStr: '0',
          risposta: '',
          mostrata: 'maggiore di 0',
          spieg: '0 elevato a un esponente maggiore di 0 fa 0.'
        };
      }
      if (b === 1) {
        return {
          modalita: 'JOLLY_UNO',
          baseStr: '1',
          espStr: '?',
          valStr: '1',
          risposta: '',
          mostrata: 'qualsiasi numero',
          spieg: '1 elevato a qualsiasi esponente fa sempre 1.'
        };
      }
      return {
        modalita: 'STANDARD',
        baseStr: String(b),
        espStr: '?',
        valStr: String(v),
        risposta: String(e),
        mostrata: String(e),
        spieg: 'Esponente = ' + e
      };
    }

    // b^e = ? (manca il risultato)
    return {
      modalita: 'STANDARD',
      baseStr: String(b),
      espStr: String(e),
      valStr: '?',
      risposta: String(v),
      mostrata: String(v),
      spieg: b + '^' + e + ' = ' + v
    };
  }

  function esitoValido(p, numVal) {
    if (!p) return false;
    if (p.modalita === 'JOLLY_UNO') return true;
    if (p.modalita === 'JOLLY_BASE_ZERO') return numVal > 0;
    if (p.modalita === 'JOLLY_ESP_ZERO') return numVal !== 0;
    return String(numVal) === p.risposta;
  }

  function puoDiventareValido(p, s) {
    var d, t, n;
    if (!p || p.modalita !== 'STANDARD' || s.length >= 6) return false;
    for (d = 0; d <= 9; d++) {
      t = s + d;
      n = parseInt(t, 10);
      if (esitoValido(p, n) || puoDiventareValido(p, t)) return true;
    }
    return false;
  }

  function costruisciBersagli(w) {
    var n = BERSAGLI_SIMBOLI.length;
    var margine = 14;
    var spazio = (w - margine * 2) / n;
    var i, val, isOp;
    bersagli = [];
    for (i = 0; i < n; i++) {
      val = BERSAGLI_SIMBOLI[i];
      isOp = i >= 10;
      bersagli.push({
        val: val,
        isOp: isOp,
        x: margine + spazio * i + spazio * 0.5,
        y: 44,
        w: Math.max(24, Math.floor(spazio - 3)),
        h: 24,
        colpitoTimer: 0,
        esito: ''
      });
    }
  }

  function chiaveProblema(p) {
    return p ? (p.baseStr + '|' + p.espStr + '|' + p.valStr + '|' + p.modalita) : '';
  }

  function prossimoEsercizio(sys) {
    var p = null, i;
    esercizioCorrente++;
    if (esercizioCorrente > TOTALE_ESERCIZI) {
      statoQuadro = 'vinto';
      timerEsultanza = 0;
      bonusPerfetto = erroriCommessi === 0 && punteggio > punteggioIniziale;
      sys.suonoVittoria(bonusPerfetto);
      sys.musica(false);
      return;
    }
    for (i = 0; i < 40; i++) {
      p = generaDomandaPotenza();
      if (!ultimoProblema || chiaveProblema(p) !== chiaveProblema(ultimoProblema)) {
        break;
      }
    }
    problema = p;
    ultimoProblema = p;
    rispostaComposta = '';
    timerEsercizio = TEMPO_ESERCIZIO;
    proiettile = null;
  }

  function inizializza(canvas, dati) {
    dati = dati || {};
    vite = typeof dati.vite === 'number' ? dati.vite : 4;
    punteggio = typeof dati.punteggio === 'number' ? dati.punteggio : 0;
    punteggioIniziale = punteggio;
    erroriCommessi = 0;
    fase = 'cattura';
    statoQuadro = 'gioco';
    timerEsultanza = 0;
    bonusPerfetto = false;
    particelle = [];
    testiFlut = [];
    flashColore = null;
    flashTimer = 0;
    problema = null;
    ultimoProblema = null;
    rispostaComposta = '';
    esito = null;
    shakeUgo = 0;
    bordoFlash = null;

    blocchiTerreno = M.creaTerreno(canvas.width + 32, quotaTerra);
    cipressi = [
      { x: 52, yTerra: quotaTerra(), scala: 0.85 },
      { x: canvas.width - 52, yTerra: quotaTerra(), scala: 0.9 }
    ];
    simboliSfondo = [
      { x: canvas.width * 0.5 - 55, y: 78, scala: 1.1 }
    ];

    ugo = {
      x: Math.round(canvas.width * 0.5 - 12),
      y: quotaTerra() - 30,
      vx: 0, vy: 0, dir: 1,
      saltiUsati: 0, passo: 0,
      abbassato: false, scivolataTimer: 0, invincibile: 0
    };

    attrezzo = {
      x: canvas.width - 40,
      y: 38,
      vx: -3.2,
      raggio: 13,
      preso: false
    };

    angoloFreccia = -Math.PI / 2;
    proiettile = null;
    esercizioCorrente = 0;
    costruisciBersagli(canvas.width);
  }

  function formattaPotenza(p, riempi) {
    var buco, b, e, v;
    if (!p) return '';
    buco = (riempi !== undefined) ? riempi : (rispostaComposta !== '' ? (rispostaComposta + '_') : '?');
    b = p.baseStr === '?' ? '[' + buco + ']' : p.baseStr;
    e = p.espStr === '?' ? '[' + buco + ']' : p.espStr;
    v = p.valStr === '?' ? '[' + buco + ']' : p.valStr;
    return { base: b, esp: e, val: v };
  }

  function registraEsito(ok, sys, xFx, yFx, risposta, bannerCustom) {
    var risolta, dettaglio = '';
    if (ok) {
      punteggio += 10;
      flashColore = 'rgba(123, 237, 159, 0.34)';
      flashTimer = 16;
      M.creaScintille(particelle, xFx, yFx, '#7bed9f', 26, 5);
      M.creaScintille(particelle, ugo.x + 12, ugo.y, '#f5d742', 14, 4);
      testiFlut.push({ x: xFx, y: yFx + 16, t: 55, s: '+10', col: '#7bed9f' });
      sys.suonoPari();
      sys.suono(1046, 0.14, 'triangle', 1568, 0.12);
      ugo.vy = -4.6;
      risolta = formattaPotenza(problema, risposta);
    } else {
      erroriCommessi++;
      punteggio = Math.max(0, punteggio - 5);
      flashColore = 'rgba(255, 71, 87, 0.36)';
      flashTimer = 18;
      shakeUgo = 26;
      M.creaScintille(particelle, xFx, yFx, '#ff4757', 24, 5);
      testiFlut.push({ x: xFx, y: yFx + 16, t: 55, s: '-5', col: '#ff4757' });
      sys.suonoDispari();
      sys.suono(110, 0.3, 'sawtooth', 70, 0.12);
      risolta = formattaPotenza(problema, problema.mostrata);
      dettaglio = 'ERA: ' + problema.mostrata;
    }
    bordoFlash = { col: ok ? '#7bed9f' : '#ff4757', t: ok ? 40 : 60 };
    esito = {
      ok: ok, t: ok ? 40 : 62, tmax: ok ? 40 : 62,
      potenza: risolta,
      banner: bannerCustom || (ok ? 'GIUSTO!' : 'SBAGLIATO!'),
      dettaglio: dettaglio
    };
    proiettile = null;
    rispostaComposta = '';
  }

  function coloraBersaglio(b, tipo) {
    b.colpitoTimer = 32;
    b.esito = tipo;
  }

  function gestisciColpo(bersaglio, sys) {
    var val = bersaglio.val, isOp = bersaglio.isOp, candidato, numVal;

    if (isOp) {
      coloraBersaglio(bersaglio, 'no');
      registraEsito(false, sys, bersaglio.x, bersaglio.y, undefined, undefined);
      return;
    }

    candidato = rispostaComposta + val;
    if (rispostaComposta === '0' && candidato.length > 1) {
      coloraBersaglio(bersaglio, 'no');
      registraEsito(false, sys, bersaglio.x, bersaglio.y, undefined, undefined);
      return;
    }

    numVal = parseInt(candidato, 10);
    if (esitoValido(problema, numVal)) {
      coloraBersaglio(bersaglio, 'ok');
      registraEsito(true, sys, bersaglio.x, bersaglio.y, candidato);
    } else if (puoDiventareValido(problema, candidato)) {
      rispostaComposta = candidato;
      coloraBersaglio(bersaglio, 'parz');
      M.creaScintille(particelle, bersaglio.x, bersaglio.y, '#f5d742', 10, 3);
      sys.suono(660, 0.08, 'triangle', 880);
    } else {
      coloraBersaglio(bersaglio, 'no');
      registraEsito(false, sys, bersaglio.x, bersaglio.y, undefined, undefined);
    }
  }

  function aggiorna(c, sys) {
    var canvas = sys.canvas, i, hbX, hbY, velAng, minAng, maxAng, baseX, baseY, velColpo, b, colpito;

    if (statoQuadro !== 'gioco') {
      timerEsultanza++;
      if (statoQuadro === 'vinto') M.festa(ugo, quotaTerra, bonusPerfetto, timerEsultanza, 0, canvas, particelle);
      M.aggiornaParticelle(particelle);
      if (timerEsultanza > 50 && c.azione) {
        if (statoQuadro === 'vinto') sys.quadroFinito({ vite: vite, punteggio: punteggio, bonusPerfetto: bonusPerfetto });
        else sys.ricominciaQuadro();
      }
      return;
    }

    if (flashTimer > 0) flashTimer--;
    if (shakeUgo > 0) shakeUgo--;
    if (bordoFlash) { bordoFlash.t--; if (bordoFlash.t <= 0) bordoFlash = null; }
    for (i = testiFlut.length - 1; i >= 0; i--) {
      testiFlut[i].y -= 0.65;
      testiFlut[i].t--;
      if (testiFlut[i].t <= 0) testiFlut.splice(i, 1);
    }
    for (i = 0; i < bersagli.length; i++) {
      if (bersagli[i].colpitoTimer > 0) bersagli[i].colpitoTimer--;
    }

    if (fase === 'cattura') {
      M.muoviUgo(ugo, c, sys.suono, quotaTerra, false, 6, canvas.width - 30, particelle);

      attrezzo.x += attrezzo.vx;
      if (attrezzo.x <= 24) { attrezzo.x = 24; attrezzo.vx = Math.abs(attrezzo.vx); }
      if (attrezzo.x >= canvas.width - 24) { attrezzo.x = canvas.width - 24; attrezzo.vx = -Math.abs(attrezzo.vx); }

      hbX = ugo.x + 12;
      hbY = ugo.y + 15;
      if (M.dist(hbX, hbY, attrezzo.x, attrezzo.y) < 16 + attrezzo.raggio) {
        attrezzo.preso = true;
        fase = 'sfida';
        ugo.vx = 0;
        ugo.passo = 0;
        ugo.abbassato = false;
        ugo.dir = 1;
        M.creaScintille(particelle, attrezzo.x, attrezzo.y, '#f5d742', 28, 5.2);
        M.creaScintille(particelle, attrezzo.x, attrezzo.y, '#7bed9f', 20, 4.2);
        sys.suonoViteExtra();
        prossimoEsercizio(sys);
      }
      M.aggiornaParticelle(particelle);
      return;
    }

    if (ugo.vy !== 0 || ugo.y < quotaTerra() - 30) {
      ugo.vy += M.GRAVITA;
      ugo.y += ugo.vy;
      if (ugo.y >= quotaTerra() - 30) { ugo.y = quotaTerra() - 30; ugo.vy = 0; ugo.saltiUsati = 0; }
    }

    velAng = 0.022;
    if (c.sx && !c.dx) {
      angoloFreccia -= velAng;
      ugo.dir = -1;
    } else if (c.dx && !c.sx) {
      angoloFreccia += velAng;
      ugo.dir = 1;
    }
    minAng = -Math.PI + 0.22;
    maxAng = -0.22;
    if (angoloFreccia < minAng) angoloFreccia = minAng;
    if (angoloFreccia > maxAng) angoloFreccia = maxAng;

    baseX = ugo.x + 12;
    baseY = ugo.y + 8;

    if ((c.fuocoEdge || c.corsaEdge) && !proiettile && !esito && statoQuadro === 'gioco') {
      velColpo = 7.4;
      proiettile = {
        x: baseX + Math.cos(angoloFreccia) * 20,
        y: baseY + Math.sin(angoloFreccia) * 20,
        vx: Math.cos(angoloFreccia) * velColpo,
        vy: Math.sin(angoloFreccia) * velColpo
      };
      sys.suono(580, 0.09, 'square', 260, 0.09);
    }

    if (proiettile) {
      proiettile.x += proiettile.vx;
      proiettile.y += proiettile.vy;

      if (proiettile.x <= 8) { proiettile.x = 8; proiettile.vx = Math.abs(proiettile.vx); }
      if (proiettile.x >= canvas.width - 8) { proiettile.x = canvas.width - 8; proiettile.vx = -Math.abs(proiettile.vx); }

      colpito = null;
      for (i = 0; i < bersagli.length; i++) {
        b = bersagli[i];
        if (Math.abs(proiettile.x - b.x) <= b.w * 0.5 + 3 && Math.abs(proiettile.y - b.y) <= b.h * 0.5 + 3) {
          colpito = b;
          break;
        }
      }
      if (colpito) {
        proiettile = null;
        gestisciColpo(colpito, sys);
      } else if (proiettile.y < 24) {
        proiettile = null;
      }
    }

    if (esito) {
      esito.t--;
      if (esito.t <= 0) {
        esito = null;
        prossimoEsercizio(sys);
      }
    } else if (statoQuadro === 'gioco') {
      timerEsercizio--;
      if (timerEsercizio <= 0) {
        registraEsito(false, sys, canvas.width * 0.5, 110, undefined, 'TEMPO SCADUTO!');
      }
    }

    M.aggiornaParticelle(particelle);
  }

  function disegnaEspressionePotenza(ctx, pot, cx, cy, col) {
    var wBase, wEsp, midPart, wMid, totW, xCur;
    ctx.save();
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';

    ctx.font = 'bold 15px monospace';
    wBase = ctx.measureText(pot.base).width;

    ctx.font = 'bold 11px monospace';
    wEsp = ctx.measureText(pot.esp).width;

    ctx.font = 'bold 15px monospace';
    midPart = ' = ' + pot.val;
    wMid = ctx.measureText(midPart).width;

    totW = wBase + wEsp + wMid;
    xCur = Math.round(cx - totW * 0.5);

    ctx.fillStyle = col;
    ctx.fillText(pot.base, xCur, cy);
    xCur += wBase;

    ctx.font = 'bold 11px monospace';
    ctx.fillText(pot.esp, xCur, cy - 7);
    xCur += wEsp;

    ctx.font = 'bold 15px monospace';
    ctx.fillText(midPart, xCur, cy);
    ctx.restore();
  }

  function disegnaAttrezzo(ctx, x, y, angolo) {
    ctx.save();
    ctx.translate(Math.round(x), Math.round(y));

    ctx.fillStyle = '#1b2b1d';
    ctx.beginPath();
    ctx.arc(0, 0, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f5d742';
    ctx.beginPath();
    ctx.arc(0, 0, 6, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.rotate(angolo);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
    ctx.lineWidth = 1;
    if (ctx.setLineDash) ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(16, 0);
    ctx.lineTo(143, 0);
    ctx.stroke();
    if (ctx.setLineDash) ctx.setLineDash([]);

    ctx.strokeStyle = '#ff4757';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(22, 0);
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(27, 0);
    ctx.lineTo(18, -5);
    ctx.lineTo(18, 5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    ctx.restore();
  }

  function disegna(ctx, canvas) {
    var i, b, sh, pulse, bx, by, colB, gr, boxX, boxY, boxW, boxH, colBox, perc, tbW, tbX, tbY, potDisegno, kk, cxE, colE;
    sh = shakeUgo > 0 ? Math.round(Math.sin(shakeUgo * 1.6) * 3) : 0;
    ctx.fillStyle = '#9bd1e5';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    M.disegnaScenario(ctx, simboliSfondo, cipressi, 0, canvas.width);
    M.disegnaTerreno(ctx, blocchiTerreno, 0, canvas.width, canvas.height);

    if (fase === 'cattura') {
      pulse = Math.sin(Date.now() / 110) * 2;
      ctx.save();
      ctx.fillStyle = 'rgba(245, 215, 66, 0.32)';
      ctx.beginPath();
      ctx.arc(Math.round(attrezzo.x), Math.round(attrezzo.y), attrezzo.raggio + 6 + pulse, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      disegnaAttrezzo(ctx, attrezzo.x, attrezzo.y, -Math.PI / 2);
    } else {
      ctx.save();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = 'bold 13px monospace';
      for (i = 0; i < bersagli.length; i++) {
        b = bersagli[i];
        bx = Math.round(b.x - b.w * 0.5);
        by = Math.round(b.y - b.h * 0.5);
        colB = b.esito === 'ok' ? '#7bed9f' : (b.esito === 'no' ? '#ff4757' : '#f5d742');
        if (b.colpitoTimer > 0) {
          gr = (32 - b.colpitoTimer) * 0.7;
          ctx.save();
          ctx.globalAlpha = b.colpitoTimer / 32;
          ctx.strokeStyle = colB;
          ctx.lineWidth = 3;
          ctx.strokeRect(bx - gr, by - gr, b.w + gr * 2, b.h + gr * 2);
          ctx.restore();
        }
        ctx.fillStyle = '#1b2b1d';
        ctx.fillRect(bx - 1, by - 1, b.w + 2, b.h + 2);
        ctx.fillStyle = b.colpitoTimer > 0 ? colB : (b.isOp ? '#1e3a8a' : '#2c3e2e');
        ctx.fillRect(bx, by, b.w, b.h);
        ctx.fillStyle = b.colpitoTimer > 0 ? '#141a16' : (b.isOp ? '#93c5fd' : '#f5d742');
        ctx.fillText(b.val === '-' ? '−' : b.val, Math.round(b.x), Math.round(b.y) + 1);
      }
      ctx.restore();

      if (problema && statoQuadro === 'gioco') {
        boxX = 12; boxY = 92; boxW = 204; boxH = 54;
        colBox = esito ? (esito.ok ? '#7bed9f' : '#ff4757') : '#f5d742';
        ctx.save();
        ctx.fillStyle = esito ? (esito.ok ? 'rgba(20, 70, 40, 0.92)' : 'rgba(90, 20, 28, 0.92)') : 'rgba(20, 28, 22, 0.86)';
        ctx.fillRect(boxX, boxY, boxW, boxH);
        ctx.strokeStyle = colBox;
        ctx.lineWidth = esito ? 4 : 2;
        ctx.strokeRect(boxX, boxY, boxW, boxH);

        ctx.font = 'bold 10px monospace';
        ctx.textAlign = 'left';
        ctx.fillStyle = '#7bed9f';
        ctx.fillText(esercizioCorrente + '/' + TOTALE_ESERCIZI, boxX + 8, boxY + 14);

        perc = Math.max(0, timerEsercizio / TEMPO_ESERCIZIO);
        tbW = 90; tbX = boxX + boxW - tbW - 8; tbY = boxY + 7;
        ctx.fillStyle = '#2c3e2e';
        ctx.fillRect(tbX, tbY, tbW, 7);
        ctx.fillStyle = perc < 0.25 ? '#ff4757' : '#f5d742';
        ctx.fillRect(tbX, tbY, Math.round(tbW * (esito ? 0 : perc)), 7);

        potDisegno = esito ? esito.potenza : formattaPotenza(problema);
        disegnaEspressionePotenza(ctx, potDisegno, boxX + boxW * 0.5, boxY + 40, esito ? colBox : '#ffffff');
        ctx.restore();
      }

      ugo.x += sh;
      disegnaAttrezzo(ctx, ugo.x + 12, ugo.y + 8, angoloFreccia);
      ugo.x -= sh;

      if (proiettile) {
        ctx.save();
        ctx.fillStyle = '#ff4757';
        ctx.beginPath();
        ctx.arc(Math.round(proiettile.x), Math.round(proiettile.y), 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.5;
        ctx.stroke();
        ctx.restore();
      }
    }

    M.disegnaParticelle(ctx, particelle);
    ugo.x += sh;
    M.disegnaUgoStato(ctx, ugo, null, 0);
    ugo.x -= sh;

    for (i = 0; i < testiFlut.length; i++) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, testiFlut[i].t / 25);
      ctx.textAlign = 'center';
      ctx.font = 'bold 14px monospace';
      ctx.fillStyle = '#1b2b1d';
      ctx.fillText(testiFlut[i].s, Math.round(testiFlut[i].x) + 1, Math.round(testiFlut[i].y) + 1);
      ctx.fillStyle = testiFlut[i].col;
      ctx.fillText(testiFlut[i].s, Math.round(testiFlut[i].x), Math.round(testiFlut[i].y));
      ctx.restore();
    }

    if (flashTimer > 0 && flashColore) {
      ctx.fillStyle = flashColore;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }

    if (bordoFlash) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, bordoFlash.t / 20);
      ctx.strokeStyle = bordoFlash.col;
      ctx.lineWidth = 8;
      ctx.strokeRect(4, 4, canvas.width - 8, canvas.height - 8);
      ctx.restore();
    }
    if (esito) {
      kk = Math.min(1, (esito.tmax - esito.t) / 8);
      cxE = Math.round(canvas.width * 0.68);
      colE = esito.ok ? '#7bed9f' : '#ff4757';
      ctx.save();
      ctx.globalAlpha = Math.min(1, esito.t / 10);
      ctx.fillStyle = '#141a16';
      ctx.beginPath(); ctx.arc(cxE + 2, 108, 20 * (0.6 + 0.4 * kk), 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = colE;
      ctx.beginPath(); ctx.arc(cxE, 106, 20 * (0.6 + 0.4 * kk), 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 5; ctx.lineCap = 'round';
      ctx.beginPath();
      if (esito.ok) { ctx.moveTo(cxE - 9, 106); ctx.lineTo(cxE - 2, 114); ctx.lineTo(cxE + 10, 97); }
      else { ctx.moveTo(cxE - 8, 98); ctx.lineTo(cxE + 8, 114); ctx.moveTo(cxE + 8, 98); ctx.lineTo(cxE - 8, 114); }
      ctx.stroke();
      ctx.textAlign = 'center';
      ctx.font = 'bold ' + Math.round(24 * (0.7 + 0.3 * kk)) + 'px monospace';
      ctx.fillStyle = '#141a16'; ctx.fillText(esito.banner, cxE + 2, 154);
      ctx.fillStyle = colE; ctx.fillText(esito.banner, cxE, 152);
      if (esito.dettaglio) {
        ctx.font = 'bold 12px monospace';
        ctx.fillStyle = '#141a16'; ctx.fillText(esito.dettaglio, cxE + 1, 173);
        ctx.fillStyle = '#ffffff'; ctx.fillText(esito.dettaglio, cxE, 172);
      }
      ctx.restore();
    }

    M.disegnaVite(ctx, vite);
    M.disegnaPunteggio(ctx, punteggio, canvas.width);

    if (statoQuadro === 'gameover') M.disegnaGameOver(ctx, canvas.width, canvas.height, punteggio, timerEsultanza > 50);
    else if (statoQuadro === 'vinto') M.disegnaVittoria(ctx, canvas.width, canvas.height, punteggio, bonusPerfetto, timerEsultanza > 50);
  }

  return {
    titolo: 'QUADRO 6',
    sottotitolo: 'LE POTENZE',
    musica: 0,
    controlli: { movimento: 'tasti', tasti: ['sx', 'dx'], fuoco: true },
    inizializza: inizializza,
    aggiorna: aggiorna,
    disegna: disegna
  };
})();