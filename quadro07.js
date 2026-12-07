/* QUADRO 07 - ES5 puro
   Percorso verso sinistra, sfera sparo a metà strada, triangoli che sparano dai vertici,
   e boss a ingranaggi cyberpunk sull'mcm (5 coppie) con poligoni fermi durante la boss fight. */
var Quadro07 = (function () {
  'use strict';
  var M = Motore;

  var W = 480, H = 270;
  var LUNGHEZZA = 2400;        // percorso non troppo lungo verso sinistra
  var PARTENZA_X = 2280;       // Ugo parte vicino all'estremità destra e va verso sinistra (x -> 0)
  var N_COPPIE_BOSS = 5;

  var COPPIE_PREGIATE = [
    [2, 3],
    [4, 6],
    [4, 8],
    [3, 5],
    [6, 8],
    [5, 6],
    [6, 9],
    [4, 10],
    [3, 8],
    [8, 12]
  ];

  var ugo = {}, vite = 4, punteggio = 0, punteggioIniziale = 0, morti = 0;
  var blocchi = [], cipressi = [], simboli = [], poligoni = [], colpiNemici = [], colpiUgo = [];
  var particelle = [], testiFlut = [];
  var cameraX = 0, minCameraX = 0;
  var stato = 'gioco'; // 'gioco' | 'vinto' | 'gameover'
  var fantasma = null, rinascita = 0, esultanza = 0, flash = 0, perfetto = false;
  var hbX = 0, hbY = 0, hbR = 15, massimoPunti = 0;

  // Sfera luminosa a metà percorso
  var sfera = null, haSparo = false, cooldownSparo = 0;

  // Boss a ingranaggi cyberpunk
  var bossAttivo = false, boss = null;
  var coppiaIdx = 0, coppiaAttuale = [2, 3], mcmCorretto = 6;
  var opzioniVerticali = []; // [{ val, x, y, w, h, hitFlash, isMcm }]
  var timerCoppia = 0, timerLancio = 0, stepLancio = 0;
  var sconfittoTimer = 0, ingranaggioAng = 0;

  function quota(x) {
    if (x < 0) x = 0;
    if (x > LUNGHEZZA) x = LUNGHEZZA;
    var idx = Math.max(0, Math.floor(x / 40));
    var o1 = Math.sin(idx * 0.42) * 16;
    var o2 = Math.cos(idx * 0.19) * 10;
    return Math.round((228 - Math.max(0, o1 + o2)) / 8) * 8;
  }

  function mcd(a, b) {
    var x = Math.abs(a), y = Math.abs(b), t;
    while (y !== 0) {
      t = x % y;
      x = y;
      y = t;
    }
    return x || 1;
  }

  function mcm(a, b) {
    return Math.abs(a * b) / mcd(a, b);
  }

  function mescolaCoppie() {
    var copia = [], i, j, tmp;
    for (i = 0; i < COPPIE_PREGIATE.length; i++) {
      copia.push([COPPIE_PREGIATE[i][0], COPPIE_PREGIATE[i][1]]);
    }
    for (i = copia.length - 1; i > 0; i--) {
      j = Math.floor(Math.random() * (i + 1));
      tmp = copia[i];
      copia[i] = copia[j];
      copia[j] = tmp;
    }
    return copia.slice(0, N_COPPIE_BOSS);
  }

  // Costruisce 3 numeri in verticale evitando pattern fissi (mai sempre al centro o sempre il maggiore)
  function creaOpzioniVerticali(a, b, idx) {
    var target = mcm(a, b);
    var distrattori = [], candidati = [], i, d, posMcm, valori = [], yCentri;

    // Costruisce distrattori plausibili (anche più grandi o più piccoli del target)
    candidati.push(a);
    candidati.push(b);
    candidati.push(a * b);
    candidati.push(target + a);
    candidati.push(Math.max(1, target - b));
    candidati.push(target * 2);

    for (i = 0; i < candidati.length; i++) {
      d = candidati[i];
      if (d > 0 && d !== target && distrattori.indexOf(d) === -1) {
        distrattori.push(d);
      }
    }
    while (distrattori.length < 2) {
      d = target + distrattori.length + 2;
      if (distrattori.indexOf(d) === -1) distrattori.push(d);
    }

    // Mescola distrattori
    for (i = distrattori.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var tmp = distrattori[i];
      distrattori[i] = distrattori[j];
      distrattori[j] = tmp;
    }

    // Posizione dell'mcm: varia ad ogni turno, evitando di restare sempre al centro
    var sceltePos = [0, 2, 0, 2, 1];
    posMcm = sceltePos[idx % sceltePos.length];
    if (Math.random() < 0.35) posMcm = Math.floor(Math.random() * 3);

    var dIdx = 0;
    for (i = 0; i < 3; i++) {
      if (i === posMcm) {
        valori.push({ val: target, isMcm: true });
      } else {
        valori.push({ val: distrattori[dIdx++], isMcm: false });
      }
    }

    var cx = boss.x;
    yCentri = [boss.y - 26, boss.y, boss.y + 26];
    opzioniVerticali = [];
    for (i = 0; i < 3; i++) {
      opzioniVerticali.push({
        val: valori[i].val,
        isMcm: valori[i].isMcm,
        x: cx,
        y: yCentri[i],
        w: 38,
        h: 18,
        hitFlash: 0,
        hitCol: '#f5d742'
      });
    }
  }

  function creaPoligonoQuadro(x, lati, vx, timerSparoInit) {
    var p = M.nuovoPoligono(x, quota(x) - 18, lati, vx || 0, 0, false);
    p.buono = (lati % 2 === 0);
    p.timerSparo = timerSparoInit || 95;
    if (p.buono) massimoPunti += 10;
    return p;
  }

  function costruisciMondo() {
    var specs = [
      // Prima metà (verso sinistra): poligoni pari/dispari, alcuni mobili e triangoli che sparano
      [2120, 4, 0],
      [1980, 3, -0.7, 70],
      [1830, 6, 0],
      [1690, 5, 0.75],
      [1540, 3, 0, 105],
      [1380, 4, -0.8],
      // Metà percorso (~1200): sfera luminosa per sparare
      [1040, 5, 0.85],
      [910, 3, 0, 80],
      [770, 6, -0.8],
      [630, 3, 0.7, 110],
      [490, 4, 0],
      [350, 5, -0.85]
    ];
    var i, s;
    blocchi = M.creaTerreno(LUNGHEZZA, quota);
    cipressi = [];
    simboli = [];
    poligoni = [];
    massimoPunti = 0;

    for (i = 200; i < LUNGHEZZA - 120; i += 260) {
      cipressi.push({ x: i, yTerra: quota(i), scala: 0.85 });
    }
    for (i = 320; i < LUNGHEZZA - 220; i += 620) {
      simboli.push({ x: i, y: 44, scala: 1.05 });
    }

    for (i = 0; i < specs.length; i++) {
      s = specs[i];
      poligoni.push(creaPoligonoQuadro(s[0], s[1], s[2], s[3]));
    }

    var sx = Math.round(LUNGHEZZA * 0.5);
    sfera = {
      x: sx,
      y: quota(sx) - 34,
      r: 11,
      presa: false,
      fase: 0
    };
  }

  function avviaBoss(sys) {
    bossAttivo = true;
    haSparo = true; // assicurato anche se il giocatore ha mancato o preso la sfera
    // Ferma i poligoni e cancella eventuali spari residui per tenere pulito lo schermo
    poligoni = [];
    colpiNemici = [];
    colpiUgo = [];

    boss = {
      x: cameraX + W * 0.5,
      y: 112,
      r: 42,
      trema: 0,
      sconfitto: false,
      coppie: mescolaCoppie()
    };
    coppiaIdx = 0;
    coppiaAttuale = boss.coppie[0];
    mcmCorretto = mcm(coppiaAttuale[0], coppiaAttuale[1]);
    creaOpzioniVerticali(coppiaAttuale[0], coppiaAttuale[1], 0);
    timerCoppia = 0;
    timerLancio = 45;
    stepLancio = 0;
    sconfittoTimer = 0;

    flash = 10;
    sys.suonoZarathustra();
    testiFlut.push({ x: boss.x, y: boss.y - 54, t: 85, s: 'TROVA IL mcm!', col: '#f5d742' });
  }

  function colpisci(xI, yI, sys) {
    if (ugo.invincibile > 0 || fantasma || stato !== 'gioco') return;
    vite = Math.max(0, vite - 1);
    morti++;
    M.creaScintille(particelle, xI, yI, '#ff4757', 18);
    sys.suonoDispari();
    if (vite <= 0) {
      stato = 'gameover';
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
    punteggioIniziale = punteggio;
    morti = 0;
    stato = 'gioco';
    fantasma = null;
    rinascita = 0;
    esultanza = 0;
    flash = 0;
    perfetto = false;
    haSparo = false;
    cooldownSparo = 0;
    bossAttivo = false;
    boss = null;
    opzioniVerticali = [];
    colpiNemici = [];
    colpiUgo = [];
    particelle = [];
    testiFlut = [];
    ingranaggioAng = 0;

    costruisciMondo();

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

  function sparaNumeroBoss(numVal, sys) {
    var targetX = ugo.x + 12;
    var targetY = ugo.y + 15;
    var dx = targetX - boss.x;
    var dy = targetY - boss.y;
    var len = Math.max(1, Math.hypot ? Math.hypot(dx, dy) : Math.sqrt(dx * dx + dy * dy));
    var vel = 2.55;
    colpiNemici.push({
      x: boss.x,
      y: boss.y,
      vx: (dx / len) * vel,
      vy: (dy / len) * vel,
      r: 9,
      testo: String(numVal),
      isNumeroBoss: true
    });
    sys.suono(310, 0.08, 'sawtooth', 160, 0.07);
  }

  function avanzaCoppiaBoss(sys) {
    coppiaIdx++;
    if (coppiaIdx >= N_COPPIE_BOSS) {
      // Sconfitto: trema, guaisce e scompare con musica trionfale e fuochi d'artificio
      boss.sconfitto = true;
      boss.trema = 55;
      sconfittoTimer = 65;
      colpiNemici = [];
      colpiUgo = [];
      flash = 14;
      M.creaScintille(particelle, boss.x, boss.y, '#f5d742', 36, 5.8);
      M.creaScintille(particelle, boss.x, boss.y, '#7bed9f', 28, 5.0);
      sys.suonoViteExtra();
      sys.suono(880, 0.25, 'triangle', 320, 0.14);
      return;
    }
    coppiaAttuale = boss.coppie[coppiaIdx];
    mcmCorretto = mcm(coppiaAttuale[0], coppiaAttuale[1]);
    creaOpzioniVerticali(coppiaAttuale[0], coppiaAttuale[1], coppiaIdx);
    timerCoppia = 0;
    timerLancio = 35;
    stepLancio = 0;
  }

  function aggiornaEffetti() {
    var i, an;
    M.aggiornaParticelle(particelle);
    if (flash > 0) flash--;
    for (i = testiFlut.length - 1; i >= 0; i--) {
      testiFlut[i].y -= 0.6;
      testiFlut[i].t--;
      if (testiFlut[i].t <= 0) testiFlut.splice(i, 1);
    }
    for (i = opzioniVerticali.length - 1; i >= 0; i--) {
      if (opzioniVerticali[i].hitFlash > 0) opzioniVerticali[i].hitFlash--;
    }
  }

  function aggiorna(c, sys) {
    var i, j, p, pr, yt, vAng, vSp;

    if (stato !== 'gioco') {
      esultanza++;
      if (stato === 'vinto') {
        M.festa(ugo, quota, perfetto, esultanza, cameraX, sys.canvas, particelle);
      }
      aggiornaEffetti();
      if (esultanza > 50 && c.azione) {
        if (stato === 'vinto') sys.quadroFinito({ vite: vite, punteggio: punteggio, bonusPerfetto: perfetto });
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
        M.creaScintille(particelle, ugo.x + 12, ugo.y + 15, '#7bed9f', 12, 3.5);
        sys.suonoRinascita();
      }
      return;
    }

    if (rinascita > 0) rinascita--;
    if (ugo.invincibile > 0) ugo.invincibile--;
    if (cooldownSparo > 0) cooldownSparo--;

    // Limiti orizzontali: come nel Quadro 1, non può tornare indietro verso destra
    var maxCam = Math.max(0, LUNGHEZZA - W);
    var minX = cameraX + 6;
    var maxX = (bossAttivo ? (cameraX + W - 28) : Math.min(LUNGHEZZA - 28, cameraX + W - 28));

    M.muoviUgo(ugo, c, sys.suono, quota, false, minX, maxX, particelle);

    if (!bossAttivo) {
      // Camera segue Ugo verso sinistra e blocca il rientro a destra
      var desiderataCam = Math.max(0, Math.min(maxCam, ugo.x - W * 0.62));
      if (desiderataCam < minCameraX) {
        minCameraX = desiderataCam;
      }
      cameraX = minCameraX;

      // Arrivo in fondo a sinistra: ferma la camera e fa comparire il boss
      if (cameraX <= 4 && ugo.x <= W * 0.72) {
        cameraX = 0;
        minCameraX = 0;
        avviaBoss(sys);
      }
    }

    hbX = ugo.x + 12;
    hbY = ugo.abbassato ? ugo.y + 21 : ugo.y + 15;
    hbR = ugo.abbassato ? 11 : 15;

    // Raccolta sfera luminosa a metà percorso
    if (!bossAttivo && sfera && !sfera.presa) {
      sfera.fase += 0.08;
      sfera.y = quota(sfera.x) - 34 + Math.sin(sfera.fase) * 4;
      if (M.dist(hbX, hbY, sfera.x, sfera.y) < hbR + sfera.r + 4) {
        sfera.presa = true;
        haSparo = true;
        punteggio += 10;
        flash = 8;
        M.creaScintille(particelle, sfera.x, sfera.y, '#f5d742', 24, 4.8);
        testiFlut.push({ x: sfera.x, y: sfera.y - 12, t: 65, s: 'SPARO ATTIVO!', col: '#f5d742' });
        sys.suonoViteExtra();
      }
    }

    // Sparo orizzontale di Ugo (Z / corsaEdge)
    if (haSparo && c.corsaEdge && cooldownSparo <= 0) {
      var dirSparo = (ugo.dir >= 0) ? 1 : -1;
      colpiUgo.push({
        x: ugo.x + (dirSparo > 0 ? 24 : 0),
        y: ugo.y + 14,
        vx: dirSparo * 6.5,
        r: 4
      });
      cooldownSparo = 14;
      sys.suono(640, 0.07, 'square', 320, 0.07);
    }

    // Aggiornamento proiettili di Ugo
    for (i = colpiUgo.length - 1; i >= 0; i--) {
      pr = colpiUgo[i];
      pr.x += pr.vx;
      if (pr.x < cameraX - 20 || pr.x > cameraX + W + 20) {
        colpiUgo.splice(i, 1);
        continue;
      }

      if (bossAttivo && boss && !boss.sconfitto) {
        var colpitoOpz = false;
        for (j = 0; j < opzioniVerticali.length; j++) {
          var opz = opzioniVerticali[j];
          if (Math.abs(pr.x - opz.x) <= opz.w * 0.5 + pr.r &&
              Math.abs(pr.y - opz.y) <= opz.h * 0.5 + pr.r) {
            colpiUgo.splice(i, 1);
            colpitoOpz = true;
            if (opz.isMcm) {
              opz.hitFlash = 24;
              opz.hitCol = '#7bed9f';
              punteggio += 20;
              M.creaScintille(particelle, opz.x, opz.y, '#7bed9f', 20, 4.5);
              testiFlut.push({ x: opz.x, y: opz.y - 10, t: 50, s: 'mcm ' + opz.val + '!', col: '#7bed9f' });
              sys.suonoPari();
              avanzaCoppiaBoss(sys);
            } else {
              opz.hitFlash = 24;
              opz.hitCol = '#ff4757';
              M.creaScintille(particelle, opz.x, opz.y, '#ff4757', 12, 3.2);
              testiFlut.push({ x: opz.x, y: opz.y - 10, t: 45, s: 'NON È mcm', col: '#ff4757' });
              sys.suonoDispari();
            }
            break;
          }
        }
        if (colpitoOpz) continue;
      } else if (!bossAttivo) {
        // Colpisce i poligoni cattivi (lati dispari) durante il percorso
        for (j = poligoni.length - 1; j >= 0; j--) {
          p = poligoni[j];
          if (!p.buono && M.dist(pr.x, pr.y, p.x, p.y) < 15) {
            colpiUgo.splice(i, 1);
            punteggio += 10;
            M.creaScintille(particelle, p.x, p.y, '#f5d742', 16, 4.2);
            testiFlut.push({ x: p.x, y: p.y - 8, t: 40, s: '+10', col: '#f5d742' });
            sys.suonoPari();
            poligoni.splice(j, 1);
            break;
          }
        }
      }
    }

    // Durante il percorso: poligoni fermi/mobili e triangoli che sparano dai vertici
    if (!bossAttivo) {
      for (i = poligoni.length - 1; i >= 0; i--) {
        p = poligoni[i];
        if (!p.attivo && p.x > cameraX - 24 && p.x < cameraX + W + 24) p.attivo = true;
        if (p.attivo) {
          p.x += p.vx;
          p.y = quota(p.x) - 18;
          // Piccola oscillazione orizzontale per i poligoni mobili
          if (p.vx !== 0 && (p.x < cameraX + 40 || p.x > cameraX + W - 40)) {
            p.vx = -p.vx;
          }
        }
        p.angolo += 0.015;

        // Triangoli (lati === 3) sparano dai vertici
        if (p.attivo && p.lati === 3 && p.x > cameraX && p.x < cameraX + W) {
          p.timerSparo--;
          if (p.timerSparo <= 0) {
            for (vAng = 0; vAng < 3; vAng++) {
              var angVert = p.angolo + (vAng * Math.PI * 2) / 3;
              vSp = 2.05;
              colpiNemici.push({
                x: p.x + Math.cos(angVert) * 14,
                y: p.y + Math.sin(angVert) * 14,
                vx: Math.cos(angVert) * vSp,
                vy: Math.sin(angVert) * vSp,
                r: 3.5,
                isNumeroBoss: false
              });
            }
            p.timerSparo = 125;
          }
        }

        if (M.dist(hbX, hbY, p.x, p.y) < hbR + 11) {
          if (p.buono) {
            punteggio += 10;
            M.creaScintille(particelle, p.x, p.y, '#7bed9f', 14);
            sys.suonoPari();
            poligoni.splice(i, 1);
          } else if (ugo.invincibile === 0 && !fantasma) {
            var xp = p.x, yp = p.y;
            poligoni.splice(i, 1);
            colpisci(xp, yp, sys);
          }
        }
      }
    } else if (boss) {
      // Aggiornamento boss a ingranaggi cyberpunk
      ingranaggioAng += 0.035;
      if (boss.sconfitto) {
        if (boss.trema > 0) boss.trema--;
        if (boss.trema % 8 === 0) {
          M.creaScintille(
            particelle,
            boss.x + (Math.random() - 0.5) * 60,
            boss.y + (Math.random() - 0.5) * 60,
            '#f5d742',
            10,
            4.5
          );
        }
        sconfittoTimer--;
        if (sconfittoTimer <= 0) {
          boss = null;
          stato = 'vinto';
          esultanza = 0;
          perfetto = (morti === 0);
          sys.suonoVittoria(perfetto);
          sys.musica(false);
        }
      } else {
        // Lancio alternato della coppia di numeri (es. 2 poi 3) verso Ugo
        timerLancio--;
        if (timerLancio <= 0) {
          var numDaLanciare = coppiaAttuale[stepLancio % 2];
          sparaNumeroBoss(numDaLanciare, sys);
          stepLancio++;
          timerLancio = (stepLancio % 2 === 0) ? 105 : 32;
        }
      }
    }

    // Aggiornamento proiettili nemici (spari dei triangoli e numeri del boss)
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

    aggiornaEffetti();
  }

  function disegnaIngranaggio(ctx, cx, cy, rEst, rInt, denti, ang, colRiempi, colBordo) {
    var i, a0, a1, a2, a3, rMid = (rEst + rInt) * 0.5;
    ctx.save();
    ctx.translate(Math.round(cx), Math.round(cy));
    ctx.rotate(ang);
    ctx.beginPath();
    for (i = 0; i < denti; i++) {
      a0 = (i * Math.PI * 2) / denti;
      a1 = a0 + (Math.PI / denti) * 0.25;
      a2 = a0 + (Math.PI / denti) * 0.55;
      a3 = a0 + (Math.PI / denti) * 0.8;
      if (i === 0) ctx.moveTo(Math.cos(a0) * rMid, Math.sin(a0) * rMid);
      ctx.lineTo(Math.cos(a1) * rEst, Math.sin(a1) * rEst);
      ctx.lineTo(Math.cos(a2) * rEst, Math.sin(a2) * rEst);
      ctx.lineTo(Math.cos(a3) * rMid, Math.sin(a3) * rMid);
    }
    ctx.closePath();
    ctx.fillStyle = colRiempi;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = colBordo;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(0, 0, rInt, 0, Math.PI * 2);
    ctx.fillStyle = '#0f172a';
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  function disegnaBossCyberpunk(ctx, b) {
    var sx = b.trema > 0 ? Math.sin(b.trema * 1.9) * 4 : 0;
    var sy = b.trema > 0 ? Math.cos(b.trema * 2.3) * 3 : 0;
    var bx = b.x + sx, by = b.y + sy, i, opz;

    ctx.save();
    // Ingranaggi cyberpunk satelliti
    disegnaIngranaggio(ctx, bx - 34, by - 18, 17, 7, 8, ingranaggioAng, '#1e293b', '#38bdf8');
    disegnaIngranaggio(ctx, bx + 34, by - 18, 17, 7, 8, -ingranaggioAng * 1.2, '#1e293b', '#f43f5e');
    disegnaIngranaggio(ctx, bx - 30, by + 22, 14, 5, 7, -ingranaggioAng * 0.9, '#1e293b', '#a855f7');
    disegnaIngranaggio(ctx, bx + 30, by + 22, 14, 5, 7, ingranaggioAng * 1.1, '#1e293b', '#22c55e');

    // Corpo centrale a ingranaggio
    disegnaIngranaggio(ctx, bx, by, 42, 34, 12, ingranaggioAng * 0.5, '#1e293b', '#f5d742');

    // Tre numeri in verticale al centro per scegliere l'mcm
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = 'bold 12px monospace';
    for (i = 0; i < opzioniVerticali.length; i++) {
      opz = opzioniVerticali[i];
      var ox = Math.round(opz.x + sx);
      var oy = Math.round(opz.y + sy);
      ctx.fillStyle = opz.hitFlash > 0 ? opz.hitCol : '#0f172a';
      ctx.fillRect(ox - opz.w * 0.5, oy - opz.h * 0.5, opz.w, opz.h);
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = opz.hitFlash > 0 ? '#ffffff' : '#38bdf8';
      ctx.strokeRect(ox - opz.w * 0.5, oy - opz.h * 0.5, opz.w, opz.h);

      ctx.fillStyle = opz.hitFlash > 0 ? '#141a16' : '#f5d742';
      ctx.fillText(String(opz.val), ox, oy + 1);
    }
    ctx.restore();
  }

  function disegna(ctx, canvas) {
    var i, p, pr, t;
    W = canvas.width;
    H = canvas.height;

    ctx.fillStyle = bossAttivo ? '#1b263b' : '#9bd1e5';
    ctx.fillRect(0, 0, W, H);

    ctx.save();
    ctx.translate(-Math.round(cameraX), 0);

    M.disegnaScenario(ctx, simboli, cipressi, cameraX, W);
    M.disegnaTerreno(ctx, blocchi, cameraX, W, H);

    // Sfera luminosa a metà percorso
    if (!bossAttivo && sfera && !sfera.presa) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(Math.round(sfera.x), Math.round(sfera.y), sfera.r + 5, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(245, 215, 66, 0.35)';
      ctx.fill();

      ctx.beginPath();
      ctx.arc(Math.round(sfera.x), Math.round(sfera.y), sfera.r, 0, Math.PI * 2);
      ctx.fillStyle = '#f5d742';
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#141a16';
      ctx.stroke();
      ctx.restore();
    }

    // Poligoni del percorso
    for (i = 0; i < poligoni.length; i++) {
      p = poligoni[i];
      if (p.x < cameraX - 40 || p.x > cameraX + W + 40) continue;
      M.disegnaPoligono(ctx, p);
    }

    // Colpi di Ugo
    for (i = 0; i < colpiUgo.length; i++) {
      pr = colpiUgo[i];
      ctx.save();
      ctx.beginPath();
      ctx.arc(Math.round(pr.x), Math.round(pr.y), pr.r, 0, Math.PI * 2);
      ctx.fillStyle = '#f5d742';
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = '#141a16';
      ctx.stroke();
      ctx.restore();
    }

    // Boss a ingranaggi cyberpunk
    if (bossAttivo && boss) {
      disegnaBossCyberpunk(ctx, boss);
    }

    // Colpi nemici (triangoli e numeri lanciati dal boss)
    for (i = 0; i < colpiNemici.length; i++) {
      pr = colpiNemici[i];
      ctx.save();
      ctx.beginPath();
      ctx.arc(Math.round(pr.x), Math.round(pr.y), pr.r, 0, Math.PI * 2);
      ctx.fillStyle = pr.isNumeroBoss ? '#1e293b' : '#ff4757';
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = pr.isNumeroBoss ? '#f43f5e' : '#ffffff';
      ctx.stroke();
      if (pr.isNumeroBoss && pr.testo) {
        ctx.font = 'bold 10px monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#f5d742';
        ctx.fillText(pr.testo, Math.round(pr.x), Math.round(pr.y) + 0.5);
      }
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
      ctx.fillStyle = t.col || '#7bed9f';
      ctx.fillText(t.s, Math.round(t.x), Math.round(t.y));
      ctx.restore();
    }

    ctx.restore();

    if (flash > 0) {
      ctx.fillStyle = 'rgba(255, 250, 210, ' + ((flash / 12) * 0.35) + ')';
      ctx.fillRect(0, 0, W, H);
    }

    M.disegnaVite(ctx, vite);
    M.disegnaPunteggio(ctx, punteggio, W);

    if (bossAttivo && boss && !boss.sconfitto) {
      ctx.save();
      ctx.textAlign = 'center';
      ctx.font = 'bold 11px monospace';
      ctx.fillStyle = '#141a16';
      ctx.fillText('COPPIA ' + (coppiaIdx + 1) + '/' + N_COPPIE_BOSS + ': ' + coppiaAttuale[0] + ' E ' + coppiaAttuale[1], Math.round(W * 0.5) + 1, 21);
      ctx.fillStyle = '#f5d742';
      ctx.fillText('COPPIA ' + (coppiaIdx + 1) + '/' + N_COPPIE_BOSS + ': ' + coppiaAttuale[0] + ' E ' + coppiaAttuale[1], Math.round(W * 0.5), 20);
      ctx.restore();
    }

    if (stato === 'gameover') M.disegnaGameOver(ctx, W, H, punteggio, esultanza > 50);
    else if (stato === 'vinto') M.disegnaVittoria(ctx, W, H, punteggio, perfetto, esultanza > 50);
  }

  return {
    titolo: 'QUADRO 7',
    sottotitolo: 'IL mcm CYBERPUNK',
    musica: 1,
    inizializza: inizializza,
    aggiorna: aggiorna,
    disegna: disegna
  };
})();