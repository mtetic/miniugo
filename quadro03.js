/* QUADRO 03 - ES5 */
var Quadro03 = (function () {
  'use strict';
  var M = Motore;

  var TOTALE_ESERCIZI = 15;
  var TEMPO_ESERCIZIO = 1200; // 20 secondi a 60 fps
  var OPS = ['+', '-', '×', ':'];
  var BERSAGLI_SIMBOLI = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9', '+', '-', '×', ':'];

  var fase = 'cattura'; // 'cattura' | 'sfida'
  var ugo = {}, vite = 4, punteggio = 0, punteggioIniziale = 0, erroriCommessi = 0;
  var blocchiTerreno = [], cipressi = [], simboliSfondo = [], particelle = [];
  var statoQuadro = 'gioco', timerEsultanza = 0, bonusPerfetto = false;

  // Attrezzo mobile in alto (fase cattura)
  var attrezzo = { x: 400, y: 38, vx: -3.2, raggio: 13, preso: false };

  // Fase sfida: freccia, proiettile, bersagli e operazioni
  var angoloFreccia = -Math.PI / 2; // dritta verso l'alto
  var proiettile = null;
  var bersagli = [];
  var esercizioCorrente = 0; // da 1 a 15
  var timerEsercizio = TEMPO_ESERCIZIO;
  var problema = null;
  var ultimoProblema = null;
  var rispostaComposta = '';
  var flashColore = null, flashTimer = 0;
  var testiFlut = [];

  function quotaTerra() {
    return 232;
  }

  function rnd(a, b) {
    return Math.floor(Math.random() * (b - a + 1)) + a;
  }

  /* Generatore modalità avanzata da Operiamo! (numeri fino a 40, tabelline fino a 10) */
  function generaOperazione() {
    var op = OPS[rnd(0, 3)];
    var a, b, res;
    if (op === '+') {
      res = rnd(0, 40);
      a = rnd(0, res);
      b = res - a;
    } else if (op === '-') {
      var somma = rnd(0, 40);
      var x = rnd(0, somma);
      a = somma;
      b = x;
      res = somma - x;
    } else if (op === '×') {
      a = rnd(0, 10);
      b = rnd(0, 10);
      res = a * b;
    } else {
      b = rnd(1, 10);
      var m = rnd(0, 10);
      a = b * m;
      res = m;
    }
    return { a: a, op: op, b: b, res: res, holeType: rnd(0, 3) };
  }

  function valoreAtteso(p) {
    if (p.holeType === 0) return String(p.a);
    if (p.holeType === 2) return String(p.b);
    if (p.holeType === 3) return String(p.res);
    return p.op;
  }

  function operatoriValidi(p) {
    var valide = [];
    if (p.a + p.b === p.res) valide.push('+');
    if (p.a - p.b === p.res) valide.push('-');
    if (p.a * p.b === p.res) valide.push('×');
    if (p.b !== 0 && p.a / p.b === p.res) valide.push(':');
    return valide;
  }

  function costruisciBersagli(w) {
    var n = BERSAGLI_SIMBOLI.length;
    var margine = 14;
    var spazio = (w - margine * 2) / n;
    var i;
    bersagli = [];
    for (i = 0; i < n; i++) {
      var val = BERSAGLI_SIMBOLI[i];
      var isOp = i >= 10;
      bersagli.push({
        val: val,
        isOp: isOp,
        x: margine + spazio * i + spazio * 0.5,
        y: 44,
        w: Math.max(24, Math.floor(spazio - 3)),
        h: 24,
        colpitoTimer: 0
      });
    }
  }

  function prossimoEsercizio(sys) {
    esercizioCorrente++;
    if (esercizioCorrente > TOTALE_ESERCIZI) {
      statoQuadro = 'vinto';
      timerEsultanza = 0;
      bonusPerfetto = erroriCommessi === 0 && punteggio > punteggioIniziale;
      sys.suonoVittoria(bonusPerfetto);
      sys.musica(false);
      return;
    }
    var p = null, i;
    for (i = 0; i < 40; i++) {
      p = generaOperazione();
      if (!ultimoProblema || p.a !== ultimoProblema.a || p.b !== ultimoProblema.b ||
          p.op !== ultimoProblema.op || p.holeType !== ultimoProblema.holeType) {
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

  function registraEsito(ok, sys, xFx, yFx) {
    if (ok) {
      punteggio += 10;
      flashColore = 'rgba(123, 237, 159, 0.25)';
      flashTimer = 10;
      M.creaScintille(particelle, xFx, yFx, '#7bed9f', 18, 4.5);
      testiFlut.push({ x: xFx, y: yFx + 16, t: 45, s: '+10', col: '#7bed9f' });
      sys.suonoPari();
    } else {
      erroriCommessi++;
      punteggio = Math.max(0, punteggio - 5);
      flashColore = 'rgba(255, 71, 87, 0.28)';
      flashTimer = 12;
      M.creaScintille(particelle, xFx, yFx, '#ff4757', 18, 4.5);
      testiFlut.push({ x: xFx, y: yFx + 16, t: 45, s: '-5', col: '#ff4757' });
      sys.suonoDispari();
    }
    prossimoEsercizio(sys);
  }

  function gestisciColpo(bersaglio, sys) {
    bersaglio.colpitoTimer = 14;
    var val = bersaglio.val;
    var isOp = bersaglio.isOp;

    if (problema.holeType === 1) {
      if (!isOp) {
        registraEsito(false, sys, bersaglio.x, bersaglio.y);
        return;
      }
      var valide = operatoriValidi(problema);
      registraEsito(valide.indexOf(val) !== -1, sys, bersaglio.x, bersaglio.y);
      return;
    }

    if (isOp) {
      registraEsito(false, sys, bersaglio.x, bersaglio.y);
      return;
    }

    var atteso = valoreAtteso(problema);
    var candidato = rispostaComposta + val;

    if (atteso.length === 1) {
      registraEsito(candidato === atteso, sys, bersaglio.x, bersaglio.y);
      return;
    }

    if (rispostaComposta === '') {
      if (val !== atteso.charAt(0)) {
        registraEsito(false, sys, bersaglio.x, bersaglio.y);
      } else {
        rispostaComposta = val;
        M.creaScintille(particelle, bersaglio.x, bersaglio.y, '#f5d742', 10, 3);
        sys.suono(660, 0.08, 'triangle', 880);
      }
    } else {
      registraEsito(candidato === atteso, sys, bersaglio.x, bersaglio.y);
    }
  }

  function aggiorna(c, sys) {
    var canvas = sys.canvas, i;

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

      var hbX = ugo.x + 12, hbY = ugo.y + 15;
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

    if (ugo.y < quotaTerra() - 30) {
      ugo.vy += M.GRAVITA;
      ugo.y += ugo.vy;
      if (ugo.y >= quotaTerra() - 30) { ugo.y = quotaTerra() - 30; ugo.vy = 0; ugo.saltiUsati = 0; }
    }

    var velAng = 0.036;
    if (c.sx && !c.dx) {
      angoloFreccia -= velAng;
      ugo.dir = -1;
    } else if (c.dx && !c.sx) {
      angoloFreccia += velAng;
      ugo.dir = 1;
    }
    var minAng = -Math.PI + 0.22;
    var maxAng = -0.22;
    if (angoloFreccia < minAng) angoloFreccia = minAng;
    if (angoloFreccia > maxAng) angoloFreccia = maxAng;

    var baseX = ugo.x + 12;
    var baseY = ugo.y + 8;

    if (c.corsaEdge && !proiettile && statoQuadro === 'gioco') {
      var velColpo = 7.4;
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

      var b, colpito = null;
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

    if (statoQuadro === 'gioco') {
      timerEsercizio--;
      if (timerEsercizio <= 0) {
        erroriCommessi++;
        flashColore = 'rgba(255, 71, 87, 0.22)';
        flashTimer = 10;
        sys.suonoDispari();
        prossimoEsercizio(sys);
      }
    }

    M.aggiornaParticelle(particelle);
  }

  function formattaOperazione(p) {
    if (!p) return '';
    var buco = rispostaComposta !== '' ? (rispostaComposta + '_') : '?';
    var opStr = p.op === '-' ? '−' : p.op;
    var parti = [
      p.holeType === 0 ? '[' + buco + ']' : String(p.a),
      p.holeType === 1 ? '[' + buco + ']' : opStr,
      p.holeType === 2 ? '[' + buco + ']' : String(p.b),
      '=',
      p.holeType === 3 ? '[' + buco + ']' : String(p.res)
    ];
    return parti.join(' ');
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
    ctx.lineTo(175, 0);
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
    var i, b;
    ctx.fillStyle = '#9bd1e5';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    M.disegnaScenario(ctx, simboliSfondo, cipressi, 0, canvas.width);
    M.disegnaTerreno(ctx, blocchiTerreno, 0, canvas.width, canvas.height);

    if (fase === 'cattura') {
      var pulse = Math.sin(Date.now() / 110) * 2;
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
        var bx = Math.round(b.x - b.w * 0.5);
        var by = Math.round(b.y - b.h * 0.5);
        ctx.fillStyle = '#1b2b1d';
        ctx.fillRect(bx - 1, by - 1, b.w + 2, b.h + 2);
        if (b.colpitoTimer > 0) {
          ctx.fillStyle = '#ffffff';
        } else {
          ctx.fillStyle = b.isOp ? '#1e3a8a' : '#2c3e2e';
        }
        ctx.fillRect(bx, by, b.w, b.h);
        ctx.fillStyle = b.colpitoTimer > 0 ? '#1b2b1d' : (b.isOp ? '#93c5fd' : '#f5d742');
        ctx.fillText(b.val === '-' ? '−' : b.val, Math.round(b.x), Math.round(b.y) + 1);
      }
      ctx.restore();

      if (problema && statoQuadro === 'gioco') {
        var boxX = 12, boxY = 92, boxW = 176, boxH = 54;
        ctx.save();
        ctx.fillStyle = 'rgba(20, 28, 22, 0.86)';
        ctx.fillRect(boxX, boxY, boxW, boxH);
        ctx.strokeStyle = '#f5d742';
        ctx.lineWidth = 2;
        ctx.strokeRect(boxX, boxY, boxW, boxH);

        ctx.font = 'bold 10px monospace';
        ctx.textAlign = 'left';
        ctx.fillStyle = '#7bed9f';
        ctx.fillText(esercizioCorrente + '/' + TOTALE_ESERCIZI, boxX + 8, boxY + 14);

        var perc = Math.max(0, timerEsercizio / TEMPO_ESERCIZIO);
        var tbW = 90, tbX = boxX + boxW - tbW - 8, tbY = boxY + 7;
        ctx.fillStyle = '#2c3e2e';
        ctx.fillRect(tbX, tbY, tbW, 7);
        ctx.fillStyle = perc < 0.25 ? '#ff4757' : '#f5d742';
        ctx.fillRect(tbX, tbY, Math.round(tbW * perc), 7);

        ctx.font = 'bold 16px monospace';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#ffffff';
        ctx.fillText(formattaOperazione(problema), boxX + boxW * 0.5, boxY + 38);
        ctx.restore();
      }

      disegnaAttrezzo(ctx, ugo.x + 12, ugo.y + 8, angoloFreccia);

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
    M.disegnaUgoStato(ctx, ugo, null, 0);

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

    M.disegnaVite(ctx, vite);
    M.disegnaPunteggio(ctx, punteggio, canvas.width);

    if (statoQuadro === 'gameover') M.disegnaGameOver(ctx, canvas.width, canvas.height, punteggio, timerEsultanza > 50);
    else if (statoQuadro === 'vinto') M.disegnaVittoria(ctx, canvas.width, canvas.height, punteggio, bonusPerfetto, timerEsultanza > 50);
  }

  return {
    titolo: 'QUADRO 3',
    sottotitolo: 'LE QUATTRO OPERAZIONI',
    inizializza: inizializza,
    aggiorna: aggiorna,
    disegna: disegna
  };
})();