/* QUADRO 08 - ES5 puro
   Percorso verso sinistra con poligoni e triangoli che sparano fino alla sfera luminosa,
   poi quadro fisso sui segmenti (5 livelli, 1 quesito ciascuno).
   Ugo compone il risultato saltando sui 3 puff (+1, +2, +3) e conferma sparando orizzontalmente a tutti e 3. */
var Quadro08 = (function () {
  'use strict';
  var M = Motore;

  var W = 480, H = 270;
  var LUNGHEZZA = 1560;
  var PARTENZA_X = 1440;
  var SFERA_X = 620;
  var TOTALE_LIVELLI = 5;

  var VERDE = '#7bed9f', ROSSO = '#ff4757', GIALLO = '#f5d742', AZZURRO = '#38bdf8';

  var ugo = {}, vite = 4, punteggio = 0, morti = 0;
  var blocchi = [], cipressi = [], simboli = [], particelle = [], testiFlut = [];
  var poligoni = [], colpiNemici = [], colpiUgo = [];
  var cameraX = 0, minCameraX = 0;
  var fase = 'cammino'; // 'cammino' | 'sfida' | 'esito' | 'vinto' | 'gameover'
  var fantasma = null, rinascita = 0, esultanza = 0, flash = 0, perfetto = true;
  var sfera = null, haSparo = false, cooldownSparo = 0;

  var livello = 1;
  var problema = null;
  var totaleComposto = 0;
  var puff = [];
  var esitoInfo = null; // { ok, testo, timer }

  function quota(x) {
    var idx;
    if (x < 0) x = 0;
    if (x > LUNGHEZZA) x = LUNGHEZZA;
    if (x <= W + 20) return 234; // terreno piano nell'arena finale
    idx = Math.max(0, Math.floor(x / 40));
    return 234 - Math.round(Math.max(0, Math.sin(idx * 0.38) * 10));
  }

  function rnd(a, b) {
    return a + Math.floor(Math.random() * (b - a + 1));
  }

  function creaPoligonoQuadro(x, lati, vx, timerSparoInit) {
    var p = M.nuovoPoligono(x, quota(x) - 18, lati, vx || 0, 0, false);
    p.buono = (lati % 2 === 0);
    p.timerSparo = timerSparoInit || 95;
    return p;
  }

  function costruisciPoligoniPercorso() {
    var specs = [
      [1300, 4, 0],
      [1180, 3, -0.65, 75],
      [1050, 6, 0],
      [920, 5, 0.7],
      [800, 3, 0, 95],
      [690, 4, -0.75]
    ];
    var i, s;
    poligoni = [];
    for (i = 0; i < specs.length; i++) {
      s = specs[i];
      poligoni.push(creaPoligonoQuadro(s[0], s[1], s[2], s[3]));
    }
  }

  /* ---------------- GENERATORE DEI 5 LIVELLI SUI SEGMENTI ---------------- */
  function generaProblema(liv) {
    var a, b, s, d, u, m1, m2, ask, t1, k, m, lungo, val1, val2, usaSomma, mRes, vRes, v1, v2, datoPrimo, mDiff;

    if (liv === 1) {
      a = rnd(4, 12);
      b = rnd(3, 11);
      if (b === a) b = a + 2;
      if (a < b) { t1 = a; a = b; b = t1; }
      s = a + b;
      ask = rnd(0, 2);
      return {
        livello: 1,
        titolo: 'TROVA IL SEGMENTO ?',
        ask: ask,
        a: a,
        b: b,
        s: s,
        risposta: ask === 0 ? s : (ask === 1 ? a : b)
      };
    }

    if (liv === 2) {
      a = rnd(9, 18);
      b = rnd(3, a - 3);
      d = a - b;
      ask = rnd(0, 2);
      return {
        livello: 2,
        titolo: 'TROVA IL SEGMENTO ?',
        ask: ask,
        a: a,
        b: b,
        d: d,
        risposta: ask === 0 ? d : (ask === 1 ? a : b)
      };
    }

    if (liv === 3) {
      u = rnd(3, 6);
      k = rnd(2, 4);
      m = u * k;
      d = rnd(1, u - 1);
      lungo = m + d;
      ask = rnd(0, 1);
      return {
        livello: 3,
        titolo: ask === 0 ? 'TROVA LA DIFFERENZA ?' : 'TROVA IL SEGMENTO ?',
        ask: ask,
        u: u,
        k: k,
        m: m,
        lungo: lungo,
        d: d,
        risposta: ask === 0 ? d : lungo
      };
    }

    if (liv === 4) {
      u = rnd(2, 5);
      m1 = rnd(3, 6);
      m2 = rnd(2, m1 - 1);
      val1 = u * m1;
      val2 = u * m2;
      ask = rnd(0, 1);
      return {
        livello: 4,
        titolo: 'TROVA IL SEGMENTO ?',
        ask: ask,
        u: u,
        m1: m1,
        m2: m2,
        val1: val1,
        val2: val2,
        risposta: ask === 0 ? val2 : val1
      };
    }

    u = rnd(2, 4);
    usaSomma = rnd(0, 1) === 0;
    if (usaSomma) {
      m1 = rnd(2, 4);
      m2 = rnd(2, 4);
      mRes = m1 + m2;
    } else {
      mDiff = rnd(2, 4);
      m2 = rnd(2, 4);
      m1 = m2 + mDiff;
      mRes = mDiff;
    }
    v1 = u * m1;
    v2 = u * m2;
    vRes = u * mRes;
    datoPrimo = rnd(0, 1) === 0;
    return {
      livello: 5,
      titolo: usaSomma ? 'TROVA LA SOMMA ?' : 'TROVA LA DIFFERENZA ?',
      usaSomma: usaSomma,
      datoPrimo: datoPrimo,
      u: u,
      m1: m1,
      m2: m2,
      mRes: mRes,
      v1: v1,
      v2: v2,
      vRes: vRes,
      risposta: vRes
    };
  }

  function preparaPuff() {
    var yPuff = 204;
    puff = [
      { id: 0, val: 1, label: '+1', x: 105, y: yPuff, r: 16, colpito: false, inattivo: false, bounce: 0, col: GIALLO },
      { id: 1, val: 2, label: '+2', x: 240, y: yPuff, r: 16, colpito: false, inattivo: false, bounce: 0, col: AZZURRO },
      { id: 2, val: 3, label: '+3', x: 375, y: yPuff, r: 16, colpito: false, inattivo: false, bounce: 0, col: VERDE }
    ];
  }

  function caricaLivello(nLiv) {
    livello = nLiv;
    problema = generaProblema(livello);
    totaleComposto = 0;
    colpiUgo = [];
    esitoInfo = null;
    preparaPuff();
  }

  function fermaESvuotaPoligoni() {
    poligoni = [];
    colpiNemici = [];
  }

  function colpisci(xI, yI, sys) {
    if (ugo.invincibile > 0 || fantasma || fase !== 'cammino') return;
    vite = Math.max(0, vite - 1);
    morti++;
    perfetto = false;
    M.creaScintille(particelle, xI, yI, ROSSO, 18);
    sys.suonoDispari();
    if (vite <= 0) {
      fase = 'gameover';
      esultanza = 0;
      sys.suonoGameOver();
      sys.musica(false);
    } else {
      fantasma = { x: ugo.x, y: ugo.y, dir: ugo.dir, timer: 42, durata: 42 };
      M.creaScintille(particelle, ugo.x + 12, ugo.y + 12, '#dfe6e9', 14, 3);
    }
  }

  function inizializza(canvas, dati) {
    dati = dati || {};
    W = canvas.width;
    H = canvas.height;
    vite = typeof dati.vite === 'number' ? dati.vite : 4;
    punteggio = typeof dati.punteggio === 'number' ? dati.punteggio : 0;
    morti = 0;
    fase = 'cammino';
    fantasma = null;
    rinascita = 0;
    esultanza = 0;
    flash = 0;
    perfetto = true;
    haSparo = false;
    cooldownSparo = 0;
    colpiNemici = [];
    colpiUgo = [];
    particelle = [];
    testiFlut = [];
    puff = [];
    problema = null;
    esitoInfo = null;

    blocchi = M.creaTerreno(LUNGHEZZA, quota);
    cipressi = [
      { x: 36, yTerra: 234, scala: 0.72 },
      { x: 444, yTerra: 234, scala: 0.72 },
      { x: 760, yTerra: quota(760), scala: 0.85 },
      { x: 1060, yTerra: quota(1060), scala: 0.85 },
      { x: 1360, yTerra: quota(1360), scala: 0.85 }
    ];
    simboli = [
      { x: 640, y: 46, scala: 0.9 },
      { x: 960, y: 46, scala: 0.9 },
      { x: 1260, y: 46, scala: 0.9 }
    ];

    costruisciPoligoniPercorso();

    sfera = {
      x: SFERA_X,
      y: quota(SFERA_X) - 34,
      r: 12,
      presa: false,
      fase: 0
    };

    ugo = {
      x: PARTENZA_X,
      y: quota(PARTENZA_X) - 30,
      vx: 0, vy: 0, dir: -1,
      saltiUsati: 0, passo: 0,
      abbassato: false, scivolataTimer: 0, invincibile: 0
    };
    cameraX = Math.max(0, LUNGHEZZA - W);
    minCameraX = cameraX;
  }

  function verificaRisposta(sys) {
    var ok = (totaleComposto === problema.risposta);
    if (ok) {
      punteggio += 100;
      flash = 12;
      M.creaScintille(particelle, W * 0.5, 120, VERDE, 28, 5);
      testiFlut.push({ x: W * 0.5, y: 112, t: 60, s: 'ESATTO! +100', col: VERDE });
      sys.suonoPari();
      sys.suono(1046, 0.16, 'triangle', 1568, 0.12);
      esitoInfo = { ok: true, testo: 'RISPOSTA ESATTA: ' + problema.risposta, timer: 68 };
      fase = 'esito';
    } else {
      morti++;
      perfetto = false;
      vite = Math.max(0, vite - 1);
      punteggio = Math.max(0, punteggio - 50);
      flash = 14;
      M.creaScintille(particelle, ugo.x + 12, ugo.y + 15, ROSSO, 24, 4.8);
      testiFlut.push({ x: ugo.x + 12, y: ugo.y - 6, t: 60, s: '-1 VITA  -50', col: ROSSO });
      sys.suonoDispari();
      if (vite <= 0) {
        fase = 'gameover';
        esultanza = 0;
        sys.suonoGameOver();
        sys.musica(false);
      } else {
        esitoInfo = {
          ok: false,
          testo: 'HAI COMPOSTO ' + totaleComposto + ' (ERA ' + problema.risposta + ')',
          timer: 82
        };
        fase = 'esito';
      }
    }
  }

  function aggiornaEffetti() {
    var i;
    M.aggiornaParticelle(particelle);
    if (flash > 0) flash--;
    for (i = testiFlut.length - 1; i >= 0; i--) {
      testiFlut[i].y -= 0.55;
      testiFlut[i].t--;
      if (testiFlut[i].t <= 0) testiFlut.splice(i, 1);
    }
    for (i = 0; i < puff.length; i++) {
      if (puff[i].bounce > 0) puff[i].bounce--;
    }
  }

  function aggiorna(c, sys) {
    var i, j, p, pf, pr, prevFootY, newFootY, vAng, vSp, yt, hbX, hbY, hbR, maxCam, minX, maxX, desiderataCam, angVert, vSp2, xp, yp, dirSparo;

    if (fase === 'vinto' || fase === 'gameover') {
      esultanza++;
      if (fase === 'vinto') {
        M.festa(ugo, quota, perfetto, esultanza, cameraX, sys.canvas, particelle);
      }
      aggiornaEffetti();
      if (esultanza > 55 && c.azione) {
        if (fase === 'vinto') sys.quadroFinito({ vite: vite, punteggio: punteggio, bonusPerfetto: perfetto });
        else sys.ricominciaQuadro();
      }
      return;
    }

    if (fantasma) {
      fantasma.y -= 1.35;
      fantasma.x += Math.sin(fantasma.timer * 0.25) * 0.6;
      fantasma.timer--;
      aggiornaEffetti();
      if (fantasma.timer <= 0) {
        fantasma = null;
        rinascita = 24;
        ugo.invincibile = 95;
        ugo.vx = 0;
        ugo.vy = 0;
        ugo.scivolataTimer = 0;
        ugo.abbassato = false;
        M.creaScintille(particelle, ugo.x + 12, ugo.y + 15, '#ffffff', 18, 4.5);
        M.creaScintille(particelle, ugo.x + 12, ugo.y + 15, VERDE, 12, 3.5);
        sys.suonoRinascita();
      }
      return;
    }

    if (rinascita > 0) rinascita--;
    if (ugo.invincibile > 0) ugo.invincibile--;
    if (cooldownSparo > 0) cooldownSparo--;

    if (fase === 'esito' && esitoInfo) {
      aggiornaEffetti();
      esitoInfo.timer--;
      if (esitoInfo.timer <= 0) {
        if (livello < TOTALE_LIVELLI) {
          fase = 'sfida';
          caricaLivello(livello + 1);
        } else {
          vite += 3;
          fase = 'vinto';
          esultanza = 0;
          M.creaScintille(particelle, ugo.x + 12, ugo.y, GIALLO, 34, 5.5);
          testiFlut.push({ x: W * 0.5, y: 118, t: 80, s: '+3 VITE EXTRA!', col: GIALLO });
          sys.suonoViteExtra();
          sys.suonoVittoria(perfetto);
          sys.musica(false);
        }
      }
      return;
    }

    prevFootY = ugo.y + 30;
    maxCam = Math.max(0, LUNGHEZZA - W);
    minX = cameraX + 6;
    maxX = (fase === 'sfida') ? (cameraX + W - 28) : Math.min(LUNGHEZZA - 28, cameraX + W - 28);

    M.muoviUgo(ugo, c, sys.suono, quota, false, minX, maxX, particelle);
    newFootY = ugo.y + 30;

    hbX = ugo.x + 12;
    hbY = ugo.abbassato ? ugo.y + 21 : ugo.y + 15;
    hbR = ugo.abbassato ? 11 : 15;

    if (fase === 'cammino') {
      desiderataCam = Math.max(0, Math.min(maxCam, ugo.x - W * 0.62));
      if (desiderataCam < minCameraX) minCameraX = desiderataCam;
      cameraX = minCameraX;

      for (i = poligoni.length - 1; i >= 0; i--) {
        p = poligoni[i];
        if (!p.attivo && p.x > cameraX - 24 && p.x < cameraX + W + 24) p.attivo = true;
        if (p.attivo) {
          p.x += p.vx;
          p.y = quota(p.x) - 18;
          if (p.vx !== 0 && (p.x < cameraX + 40 || p.x > cameraX + W - 40)) {
            p.vx = -p.vx;
          }
        }
        p.angolo += 0.015;

        if (p.attivo && p.lati === 3 && p.x > cameraX && p.x < cameraX + W) {
          p.timerSparo--;
          if (p.timerSparo <= 0) {
            for (vAng = 0; vAng < 3; vAng++) {
              angVert = p.angolo + (vAng * Math.PI * 2) / 3;
              vSp = 2.0;
              vSp2 = vSp;
              colpiNemici.push({
                x: p.x + Math.cos(angVert) * 14,
                y: p.y + Math.sin(angVert) * 14,
                vx: Math.cos(angVert) * vSp2,
                vy: Math.sin(angVert) * vSp2,
                r: 3.5
              });
            }
            p.timerSparo = 125;
          }
        }

        if (M.dist(hbX, hbY, p.x, p.y) < hbR + 11) {
          if (p.buono) {
            punteggio += 10;
            M.creaScintille(particelle, p.x, p.y, VERDE, 14);
            sys.suonoPari();
            poligoni.splice(i, 1);
          } else if (ugo.invincibile === 0 && !fantasma) {
            xp = p.x;
            yp = p.y;
            poligoni.splice(i, 1);
            colpisci(xp, yp, sys);
          }
        }
      }

      for (i = colpiNemici.length - 1; i >= 0; i--) {
        pr = colpiNemici[i];
        pr.x += pr.vx;
        pr.y += pr.vy;
        yt = quota(pr.x);
        if (pr.y >= yt || pr.y < -30 || pr.x < cameraX - 40 || pr.x > cameraX + W + 40) {
          M.creaScintille(particelle, pr.x, Math.max(-20, Math.min(pr.y, yt)), '#ffeaa7', 5, 2.5);
          colpiNemici.splice(i, 1);
          continue;
        }
        if (M.dist(hbX, hbY, pr.x, pr.y) < hbR + pr.r) {
          colpiNemici.splice(i, 1);
          colpisci(pr.x, pr.y, sys);
        }
      }

      if (sfera && !sfera.presa) {
        sfera.fase += 0.08;
        sfera.y = quota(sfera.x) - 34 + Math.sin(sfera.fase) * 4;
        if (M.dist(hbX, hbY, sfera.x, sfera.y) < hbR + sfera.r + 4) {
          sfera.presa = true;
          haSparo = true;
          fermaESvuotaPoligoni();
          cameraX = 0;
          minCameraX = 0;
          ugo.x = Math.min(ugo.x, W - 40);
          fase = 'sfida';
          flash = 10;
          M.creaScintille(particelle, sfera.x, sfera.y, GIALLO, 26, 4.8);
          testiFlut.push({ x: W * 0.5, y: 120, t: 65, s: 'SPARO SBLOCCATO!', col: GIALLO });
          sys.suonoViteExtra();
          caricaLivello(1);
        }
      }
      aggiornaEffetti();
      return;
    }

    cameraX = 0;
    if (poligoni.length > 0 || colpiNemici.length > 0) {
      fermaESvuotaPoligoni();
    }

    for (i = 0; i < puff.length; i++) {
      pf = puff[i];
      if (pf.inattivo) continue;
      if (ugo.vy > 0 && prevFootY <= pf.y - pf.r + 8 && newFootY >= pf.y - pf.r - 2 &&
          Math.abs((ugo.x + 12) - pf.x) <= pf.r + 10) {
        ugo.y = pf.y - pf.r - 30;
        ugo.vy = -7.6;
        ugo.saltiUsati = 1;
        pf.bounce = 12;
        totaleComposto += pf.val;
        M.creaScintille(particelle, pf.x, pf.y - pf.r, pf.col, 14, 3.6);
        testiFlut.push({ x: pf.x, y: pf.y - pf.r - 8, t: 40, s: '+' + pf.val + ' (' + totaleComposto + ')', col: pf.col });
        sys.suono(440 + pf.id * 110, 0.09, 'triangle', 660 + pf.id * 110, 0.08);
      }
    }

    if (haSparo && (c.fuocoEdge || c.corsaEdge) && cooldownSparo <= 0) {
      dirSparo = (ugo.dir >= 0) ? 1 : -1;
      colpiUgo.push({
        x: ugo.x + (dirSparo > 0 ? 24 : 0),
        y: ugo.y + 15,
        vx: dirSparo * 6.8,
        r: 4
      });
      cooldownSparo = 14;
      sys.suono(640, 0.07, 'square', 320, 0.07);
    }

    for (i = colpiUgo.length - 1; i >= 0; i--) {
      pr = colpiUgo[i];
      pr.x += pr.vx;
      if (pr.x < -10 || pr.x > W + 10) {
        colpiUgo.splice(i, 1);
        continue;
      }
      for (j = 0; j < puff.length; j++) {
        pf = puff[j];
        if (pf.inattivo) continue;
        if (M.dist(pr.x, pr.y, pf.x, pf.y) <= pf.r + pr.r) {
          colpiUgo.splice(i, 1);
          pf.colpito = true;
          pf.inattivo = true;
          pf.bounce = 10;
          M.creaScintille(particelle, pf.x, pf.y, '#ffffff', 16, 4);
          sys.suono(780, 0.08, 'triangle', 980, 0.08);
          break;
        }
      }
    }

    if (puff.length === 3 && puff[0].inattivo && puff[1].inattivo && puff[2].inattivo) {
      verificaRisposta(sys);
    }

    aggiornaEffetti();
  }

  /* ---------------- DISEGNO SEGMENTI CON STANGHETTE ---------------- */
  function disegnaSegmento(ctx, x, y, len, col, label, tacche) {
    var ix = Math.round(x), iy = Math.round(y), ilen = Math.round(len), k, tx;
    ctx.save();
    ctx.strokeStyle = '#141a16';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(ix, iy);
    ctx.lineTo(ix + ilen, iy);
    ctx.stroke();

    ctx.strokeStyle = col;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(ix, iy);
    ctx.lineTo(ix + ilen, iy);
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(ix - 2, iy - 4, 4, 8);
    ctx.fillRect(ix + ilen - 2, iy - 4, 4, 8);

    if (tacche && tacche > 1) {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      for (k = 1; k < tacche; k++) {
        tx = Math.round(ix + (ilen * k) / tacche);
        ctx.beginPath();
        ctx.moveTo(tx, iy - 5);
        ctx.lineTo(tx, iy + 5);
        ctx.stroke();
      }
    }

    if (label !== undefined && label !== null) {
      ctx.font = 'bold 11px monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#141a16';
      ctx.fillText(String(label), Math.round(ix + ilen * 0.5) + 1, iy - 7);
      ctx.fillStyle = label === '?' ? GIALLO : '#ffffff';
      ctx.fillText(String(label), Math.round(ix + ilen * 0.5), iy - 8);
    }
    ctx.restore();
  }

  function disegnaLavagnaSegmenti(ctx, p) {
    var bx, by, bw, bh, l1, l2, x0, la, lb, xL, unitPx, mPx, dPx, xS, stepPx, xM, stPx, x5;
    if (!p) return;
    bx = 26; by = 32; bw = W - 52; bh = 112;
    ctx.save();
    ctx.fillStyle = 'rgba(20, 28, 22, 0.88)';
    ctx.fillRect(bx, by, bw, bh);
    ctx.strokeStyle = GIALLO;
    ctx.lineWidth = 2;
    ctx.strokeRect(bx, by, bw, bh);

    ctx.font = 'bold 10px monospace';
    ctx.textAlign = 'left';
    ctx.fillStyle = VERDE;
    ctx.fillText('LIVELLO ' + p.livello + '/' + TOTALE_LIVELLI + ' - ' + p.titolo, bx + 10, by + 14);

    ctx.textAlign = 'right';
    ctx.fillStyle = GIALLO;
    ctx.fillText('COMPOSTO: ' + totaleComposto, bx + bw - 10, by + 14);

    if (p.livello === 1) {
      l1 = 135; l2 = 95; x0 = 125;
      disegnaSegmento(ctx, x0, by + 48, l1, AZZURRO, p.ask === 1 ? '?' : p.a, 0);
      disegnaSegmento(ctx, x0 + l1, by + 48, l2, VERDE, p.ask === 2 ? '?' : p.b, 0);
      disegnaSegmento(ctx, x0, by + 84, l1 + l2, GIALLO, p.ask === 0 ? '?' : p.s, 0);
    } else if (p.livello === 2) {
      la = 220; lb = 135; xL = 110;
      disegnaSegmento(ctx, xL, by + 44, la, AZZURRO, p.ask === 1 ? '?' : p.a, 0);
      disegnaSegmento(ctx, xL, by + 72, lb, VERDE, p.ask === 2 ? '?' : p.b, 0);
      disegnaSegmento(ctx, xL + lb, by + 96, la - lb, GIALLO, p.ask === 0 ? '?' : p.d, 0);
    } else if (p.livello === 3) {
      unitPx = 46;
      mPx = unitPx * p.k;
      dPx = Math.max(18, Math.round(unitPx * (p.d / p.u)));
      xS = 95;
      disegnaSegmento(ctx, xS, by + 36, unitPx, AZZURRO, p.u, 0);
      disegnaSegmento(ctx, xS, by + 58, mPx, VERDE, null, p.k);
      disegnaSegmento(ctx, xS, by + 80, mPx + dPx, '#ffffff', p.ask === 1 ? '?' : p.lungo, 0);
      disegnaSegmento(ctx, xS + mPx, by + 100, dPx, GIALLO, p.ask === 0 ? '?' : p.d, 0);
    } else if (p.livello === 4) {
      stepPx = 42;
      xM = 110;
      disegnaSegmento(ctx, xM, by + 52, stepPx * p.m1, AZZURRO, p.ask === 0 ? p.val1 : '?', p.m1);
      disegnaSegmento(ctx, xM, by + 88, stepPx * p.m2, VERDE, p.ask === 1 ? p.val2 : '?', p.m2);
    } else {
      stPx = 30;
      x5 = 95;
      disegnaSegmento(ctx, x5, by + 42, stPx * p.m1, AZZURRO, p.datoPrimo ? p.v1 : '', p.m1);
      disegnaSegmento(ctx, x5, by + 68, stPx * p.m2, VERDE, p.datoPrimo ? '' : p.v2, p.m2);
      disegnaSegmento(ctx, x5, by + 95, stPx * p.mRes, GIALLO, '?', p.mRes);
    }

    ctx.restore();
  }

  function disegnaPuff(ctx, pf) {
    var sc = pf.bounce > 0 ? 1 + Math.sin((pf.bounce / 12) * Math.PI) * 0.22 : 1;
    ctx.save();
    ctx.translate(Math.round(pf.x), Math.round(pf.y));
    ctx.scale(sc, sc);
    if (pf.inattivo) ctx.globalAlpha = 0.45;

    ctx.beginPath();
    ctx.arc(0, 0, pf.r + 4, 0, Math.PI * 2);
    ctx.fillStyle = pf.inattivo ? 'rgba(148, 163, 184, 0.2)' : 'rgba(255, 255, 255, 0.22)';
    ctx.fill();

    ctx.beginPath();
    ctx.arc(0, 0, pf.r, 0, Math.PI * 2);
    ctx.fillStyle = '#1e293b';
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = pf.inattivo ? '#64748b' : pf.col;
    ctx.stroke();

    ctx.font = 'bold 11px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = pf.inattivo ? '#94a3b8' : '#ffffff';
    ctx.fillText(pf.inattivo ? 'OFF' : pf.label, 0, 1);
    ctx.restore();
  }

  function disegna(ctx, canvas) {
    var i, p, pr, t;
    W = canvas.width;
    H = canvas.height;

    ctx.fillStyle = '#9bd1e5';
    ctx.fillRect(0, 0, W, H);

    ctx.save();
    ctx.translate(-Math.round(cameraX), 0);

    M.disegnaScenario(ctx, simboli, cipressi, cameraX, W);
    M.disegnaTerreno(ctx, blocchi, cameraX, W, H);

    if (fase === 'cammino') {
      for (i = 0; i < poligoni.length; i++) {
        p = poligoni[i];
        if (p.x < cameraX - 40 || p.x > cameraX + W + 40) continue;
        M.disegnaPoligono(ctx, p);
      }

      if (sfera && !sfera.presa) {
        ctx.save();
        ctx.beginPath();
        ctx.arc(Math.round(sfera.x), Math.round(sfera.y), sfera.r + 5, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(245, 215, 66, 0.35)';
        ctx.fill();
        ctx.beginPath();
        ctx.arc(Math.round(sfera.x), Math.round(sfera.y), sfera.r, 0, Math.PI * 2);
        ctx.fillStyle = GIALLO;
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = '#141a16';
        ctx.stroke();
        ctx.restore();
      }
    }

    if (fase === 'sfida' || fase === 'esito') {
      disegnaLavagnaSegmenti(ctx, problema);
      for (i = 0; i < puff.length; i++) {
        disegnaPuff(ctx, puff[i]);
      }
    }

    for (i = 0; i < colpiNemici.length; i++) {
      pr = colpiNemici[i];
      ctx.save();
      ctx.beginPath();
      ctx.arc(Math.round(pr.x), Math.round(pr.y), pr.r, 0, Math.PI * 2);
      ctx.fillStyle = ROSSO;
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#ffffff';
      ctx.stroke();
      ctx.restore();
    }

    for (i = 0; i < colpiUgo.length; i++) {
      pr = colpiUgo[i];
      ctx.save();
      ctx.beginPath();
      ctx.arc(Math.round(pr.x), Math.round(pr.y), pr.r, 0, Math.PI * 2);
      ctx.fillStyle = GIALLO;
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = '#141a16';
      ctx.stroke();
      ctx.restore();
    }

    M.disegnaParticelle(ctx, particelle);
    M.disegnaUgoStato(ctx, ugo, fantasma, rinascita);

    for (i = 0; i < testiFlut.length; i++) {
      t = testiFlut[i];
      ctx.save();
      ctx.globalAlpha = Math.min(1, t.t / 25);
      ctx.textAlign = 'center';
      ctx.font = 'bold 13px monospace';
      ctx.fillStyle = '#1b2b1d';
      ctx.fillText(t.s, Math.round(t.x) + 1, Math.round(t.y) + 1);
      ctx.fillStyle = t.col || VERDE;
      ctx.fillText(t.s, Math.round(t.x), Math.round(t.y));
      ctx.restore();
    }

    ctx.restore();

    if (fase === 'esito' && esitoInfo) {
      ctx.save();
      ctx.fillStyle = 'rgba(20, 28, 22, 0.9)';
      ctx.fillRect(54, 152, W - 108, 30);
      ctx.strokeStyle = esitoInfo.ok ? VERDE : ROSSO;
      ctx.lineWidth = 2;
      ctx.strokeRect(54, 152, W - 108, 30);
      ctx.font = 'bold 12px monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = esitoInfo.ok ? VERDE : ROSSO;
      ctx.fillText(esitoInfo.testo, Math.round(W * 0.5), 171);
      ctx.restore();
    }

    if (flash > 0) {
      ctx.fillStyle = 'rgba(255, 250, 210, ' + ((flash / 14) * 0.35) + ')';
      ctx.fillRect(0, 0, W, H);
    }

    M.disegnaVite(ctx, vite);
    M.disegnaPunteggio(ctx, punteggio, W);

    if (fase === 'gameover') M.disegnaGameOver(ctx, W, H, punteggio, esultanza > 55);
    else if (fase === 'vinto') M.disegnaVittoria(ctx, W, H, punteggio, perfetto, esultanza > 55);
  }

  return {
    titolo: 'QUADRO 8',
    sottotitolo: 'I SEGMENTI',
    musica: 0,
    controlli: { movimento: 'levetta', tasti: ['sx', 'giu', 'dx'], fuoco: true },
    inizializza: inizializza,
    aggiorna: aggiorna,
    disegna: disegna
  };
})();