/* QUADRO 05 - Scalata verticale: numeri primi vs composti e sfida finale con l'1 (ES5 puro) */
var Quadro05 = (function () {
  'use strict';
  var M = Motore;

  var W = 480, H = 270;
  var Y_TERRA = 236;
  var N_PIANI = 10;
  var PASSO_PIANO = 64;
  var Y_CIMA = Y_TERRA - N_PIANI * PASSO_PIANO; // quota del pianerottolo finale in cima
  var BAR_W = 84, BAR_H = 14;
  var COLPI_BOSS = 5;

  var PRIMI_50 = [2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31, 37, 41, 43, 47];
  var COMPOSTI_50 = [
    4, 6, 8, 9, 10, 12, 14, 15, 16, 18, 20, 21, 22, 24, 25, 26, 27, 28,
    30, 32, 33, 34, 35, 36, 38, 39, 40, 42, 44, 45, 46, 48, 49, 50
  ];

  var ugo = {}, vite = 4, punteggio = 0, punteggioIniziale = 0, morti = 0;
  var terrenoBase = [], cipressi = [], simboli = [];
  var sbarre = [], frammenti = [], particelle = [], testiFlut = [];
  var cameraY = 0;
  var fase = 'scalata'; // 'scalata' | 'transizione' | 'boss' | 'vinto' | 'gameover'
  var fantasma = null, rinascita = 0, esultanza = 0, flash = 0, perfetto = false;
  var boss = null, colpi = [], trampolini = [], tTrans = 0;

  function quotaBase() { return Y_TERRA; }

  function randInt(a, b) { return a + Math.floor(Math.random() * (b - a + 1)); }
  function scegli(arr) { return arr[Math.floor(Math.random() * arr.length)]; }

  // Restituisce i fattori primi distinti di n (es. 24 -> [2, 3])
  function fattoriPrimi(n) {
    var f = [], d = 2, x = n;
    while (d * d <= x) {
      if (x % d === 0) {
        f.push(d);
        while (x % d === 0) x = Math.floor(x / d);
      }
      d++;
    }
    if (x > 1) f.push(x);
    return f;
  }

  function costruisciTorre() {
    var i, y, primo, comp, sxPrimo, x1, x2;
    sbarre = [];
    for (i = 1; i < N_PIANI; i++) {
      y = Y_TERRA - i * PASSO_PIANO;
      primo = scegli(PRIMI_50);
      comp = scegli(COMPOSTI_50);
      sxPrimo = (i % 2 === 0) ? (Math.random() < 0.7) : (Math.random() < 0.3);
      x1 = randInt(34, 165);
      x2 = randInt(235, W - 34 - BAR_W);
      sbarre.push({
        x: sxPrimo ? x1 : x2, y: y, w: BAR_W, h: BAR_H,
        val: primo, primo: true, premiata: false, rotta: false, timerRespawn: 0, bounce: 0
      });
      sbarre.push({
        x: sxPrimo ? x2 : x1, y: y, w: BAR_W, h: BAR_H,
        val: comp, primo: false, premiata: false, rotta: false, timerRespawn: 0, bounce: 0
      });
    }
  }

  function spezzaSbarra(sb, sys) {
    var fp = fattoriPrimi(sb.val), i, k, nPezzi = Math.max(2, fp.length);
    sb.rotta = true;
    sb.timerRespawn = 130; // si ricompone dopo circa 2 secondi
    sys.suonoDispari();
    M.creaScintille(particelle, sb.x + sb.w * 0.5, sb.y + sb.h * 0.5, '#ff6b81', 16, 4.2);

    // Frammenti di sbarra con dentro i fattori primi del numero composto
    for (i = 0; i < nPezzi; i++) {
      k = i % fp.length;
      frammenti.push({
        x: sb.x + (sb.w / (nPezzi + 1)) * (i + 1),
        y: sb.y + sb.h * 0.5,
        vx: (i - (nPezzi - 1) * 0.5) * 1.6 + (Math.random() - 0.5) * 0.8,
        vy: -2.2 - Math.random() * 1.4,
        ang: (Math.random() - 0.5) * 0.4,
        vang: (Math.random() - 0.5) * 0.12,
        fattore: fp[k],
        vita: 85
      });
    }
  }

  function preparaArenaBoss(sys) {
    var targetCam = Y_CIMA - Y_TERRA;
    cameraY = targetCam;
    trampolini = [
      { x: 56, y: Y_CIMA - 66, w: 92, h: 12 },
      { x: W - 56 - 92, y: Y_CIMA - 66, w: 92, h: 12 }
    ];
    boss = {
      x: W * 0.5,
      y: Y_CIMA - 26,
      r: 20,
      vx: 1.75,
      hp: COLPI_BOSS,
      maxHp: COLPI_BOSS,
      inv: 0,
      timerSparo: 55
    };
    colpi = [];
    flash = 10;
    sys.suonoArenaLance();
    testiFlut.push({ x: W * 0.5, y: Y_CIMA - 95, t: 95, s: 'SALTA SOPRA L\'1 (5 VOLTE)!', col: '#f5d742' });
  }

  function colpisciUgo(xI, yI, sys) {
    if (ugo.invincibile > 0 || fantasma || fase === 'vinto' || fase === 'gameover') return;
    vite = Math.max(0, vite - 1);
    morti++;
    M.creaScintille(particelle, xI, yI, '#ff4757', 18, 4.5);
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
    var k;
    dati = dati || {};
    W = canvas.width;
    H = canvas.height;
    vite = typeof dati.vite === 'number' ? dati.vite : 4;
    punteggio = typeof dati.punteggio === 'number' ? dati.punteggio : 0;
    punteggioIniziale = punteggio;
    morti = 0;
    cameraY = 0;
    fase = 'scalata';
    fantasma = null;
    rinascita = 0;
    esultanza = 0;
    flash = 0;
    perfetto = false;
    tTrans = 0;
    boss = null;
    colpi = [];
    trampolini = [];
    frammenti = [];
    particelle = [];
    testiFlut = [];

    terrenoBase = M.creaTerreno(W + 32, quotaBase);
    cipressi = [
      { x: 46, yTerra: Y_TERRA, scala: 0.85 },
      { x: W - 46, yTerra: Y_TERRA, scala: 0.85 }
    ];
    simboli = [];
    for (k = 0; k < 5; k++) {
      simboli.push({ x: (k % 2 === 0) ? 70 : 270, y: Y_TERRA - 95 - k * 145, scala: 0.9 });
    }

    costruisciTorre();

    ugo = {
      x: Math.round(W * 0.5 - 12),
      y: Y_TERRA - 30,
      vx: 0, vy: 0, dir: 1,
      saltiUsati: 0, passo: 0,
      abbassato: false, scivolataTimer: 0, invincibile: 0
    };
  }

  function aggiornaEffetti() {
    var i, fr;
    M.aggiornaParticelle(particelle);
    if (flash > 0) flash--;
    for (i = testiFlut.length - 1; i >= 0; i--) {
      testiFlut[i].y -= 0.55;
      testiFlut[i].t--;
      if (testiFlut[i].t <= 0) testiFlut.splice(i, 1);
    }
    for (i = frammenti.length - 1; i >= 0; i--) {
      fr = frammenti[i];
      fr.vy += 0.22;
      fr.x += fr.vx;
      fr.y += fr.vy;
      fr.ang += fr.vang;
      fr.vita--;
      if (fr.vita <= 0) frammenti.splice(i, 1);
    }
  }

  function aggiorna(c, sys) {
    var i, sb, tp, pr, prevFootY, newFootY, minFloorY, targetCam, ang, velC, hbX, hbY;

    if (fase === 'vinto' || fase === 'gameover') {
      esultanza++;
      if (fase === 'vinto') {
        M.festa(ugo, function () { return Y_CIMA; }, perfetto, esultanza, 0, sys.canvas, particelle);
      }
      aggiornaEffetti();
      if (esultanza > 50 && c.azione) {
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
        M.creaScintille(particelle, ugo.x + 12, ugo.y + 15, '#7bed9f', 12, 3.5);
        sys.suonoRinascita();
      }
      return;
    }

    if (rinascita > 0) rinascita--;
    if (ugo.invincibile > 0) ugo.invincibile--;

    // Transizione dolce della telecamera quando Ugo arriva in cima
    if (fase === 'transizione') {
      tTrans++;
      targetCam = Y_CIMA - Y_TERRA;
      cameraY += (targetCam - cameraY) * 0.11;
      aggiornaEffetti();
      if (Math.abs(cameraY - targetCam) < 1.2 || tTrans > 65) {
        fase = 'boss';
        preparaArenaBoss(sys);
      }
      return;
    }

    prevFootY = ugo.y + 30;
    minFloorY = (fase === 'boss') ? Y_CIMA : Y_TERRA;

    M.muoviUgo(ugo, c, sys.suono, function () { return minFloorY; }, false, 6, W - 30, particelle);

    newFootY = ugo.y + 30;

    if (fase === 'scalata') {
      // Controllo sbarre one-way (ci si passa attraverso da sotto, si atterra solo venendo da sopra)
      for (i = 0; i < sbarre.length; i++) {
        sb = sbarre[i];
        if (sb.bounce > 0) sb.bounce--;
        if (sb.rotta) {
          sb.timerRespawn--;
          if (sb.timerRespawn <= 0) sb.rotta = false;
          continue;
        }
        if (ugo.vy >= 0 && prevFootY <= sb.y + 4 && newFootY >= sb.y &&
            (ugo.x + 19) > sb.x && (ugo.x + 5) < (sb.x + sb.w)) {
          if (sb.primo) {
            ugo.y = sb.y - 30;
            ugo.vy = 0;
            ugo.saltiUsati = 0;
            sb.bounce = 8;
            if (!sb.premiata) {
              sb.premiata = true;
              punteggio += 10;
              M.creaScintille(particelle, sb.x + sb.w * 0.5, sb.y, '#7bed9f', 12, 3.2);
              sys.suonoPari();
            }
          } else {
            // Numero composto: la sbarra si spezza mostrando i fattori primi e Ugo cade giu'
            spezzaSbarra(sb, sys);
          }
        }
      }

      // Pianerottolo della cima
      if (ugo.vy >= 0 && prevFootY <= Y_CIMA + 6 && newFootY >= Y_CIMA) {
        ugo.y = Y_CIMA - 30;
        ugo.vy = 0;
        ugo.saltiUsati = 0;
        fase = 'transizione';
        tTrans = 0;
        punteggio += 20;
        sys.suonoViteExtra();
        aggiornaEffetti();
        return;
      }

      // La camera verticale segue Ugo sia in salita sia in caduta
      targetCam = Math.min(0, Math.max(Y_CIMA - Y_TERRA + 40, ugo.y - H * 0.55));
      cameraY += (targetCam - cameraY) * 0.14;
    } else if (fase === 'boss') {
      // Sbarre trampolino in alto (one-way)
      for (i = 0; i < trampolini.length; i++) {
        tp = trampolini[i];
        if (ugo.vy >= 0 && prevFootY <= tp.y + 4 && newFootY >= tp.y &&
            (ugo.x + 19) > tp.x && (ugo.x + 5) < (tp.x + tp.w)) {
          ugo.y = tp.y - 30;
          ugo.vy = 0;
          ugo.saltiUsati = 0;
        }
      }

      // Movimento e spari della palla con l'1
      if (boss) {
        if (boss.inv > 0) boss.inv--;
        boss.x += boss.vx;
        if (boss.x <= 32) { boss.x = 32; boss.vx = Math.abs(boss.vx); }
        if (boss.x >= W - 32) { boss.x = W - 32; boss.vx = -Math.abs(boss.vx); }
        boss.y = Y_CIMA - 26 + Math.sin(Date.now() / 190) * 4;

        boss.timerSparo--;
        if (boss.timerSparo <= 0) {
          ang = Math.atan2((ugo.y + 15) - boss.y, (ugo.x + 12) - boss.x);
          velC = 2.7;
          colpi.push({ x: boss.x, y: boss.y, vx: Math.cos(ang) * velC, vy: Math.sin(ang) * velC });
          sys.suono(520, 0.08, 'square', 220, 0.08);
          boss.timerSparo = 82;
        }

        // Collisione tra Ugo e la palla 1
        hbX = ugo.x + 12;
        hbY = ugo.y + 15;
        if (M.dist(hbX, hbY, boss.x, boss.y) < boss.r + 14) {
          // Ugo sta scendendo sopra la palla -> colpo valido al boss
          if (ugo.vy > 0 && (ugo.y + 24) <= boss.y + 4) {
            ugo.vy = -7.2;
            ugo.saltiUsati = 1;
            if (boss.inv === 0) {
              boss.hp--;
              boss.inv = 28;
              punteggio += 20;
              flash = 8;
              M.creaScintille(particelle, boss.x, boss.y, '#f5d742', 22, 4.8);
              sys.suonoPari();
              testiFlut.push({ x: boss.x, y: boss.y - 24, t: 45, s: (COLPI_BOSS - boss.hp) + '/' + COLPI_BOSS, col: '#7bed9f' });

              if (boss.hp <= 0) {
                M.creaScintille(particelle, boss.x, boss.y, '#ff4757', 32, 5.5);
                M.creaScintille(particelle, boss.x, boss.y, '#7bed9f', 26, 5.0);
                boss = null;
                colpi = [];
                fase = 'vinto';
                esultanza = 0;
                perfetto = (morti === 0);
                sys.suonoVittoria(perfetto);
                sys.musica(false);
              }
            }
          } else if (boss.inv === 0) {
            colpisciUgo(boss.x, boss.y, sys);
          }
        }
      }

      // Colpi sparati dall'1
      for (i = colpi.length - 1; i >= 0; i--) {
        pr = colpi[i];
        pr.x += pr.vx;
        pr.y += pr.vy;
        if (pr.y >= Y_CIMA || pr.y < Y_CIMA - H - 20 || pr.x < -20 || pr.x > W + 20) {
          M.creaScintille(particelle, pr.x, Math.min(pr.y, Y_CIMA), '#ffeaa7', 5, 2.5);
          colpi.splice(i, 1);
          continue;
        }
        if (M.dist(ugo.x + 12, ugo.y + 15, pr.x, pr.y) < 13) {
          colpi.splice(i, 1);
          colpisciUgo(pr.x, pr.y, sys);
        }
      }
    }

    aggiornaEffetti();
  }

  function disegnaSbarra(ctx, sb) {
    var offY, x, y;
    if (sb.rotta) return;
    offY = sb.bounce > 0 ? Math.sin((sb.bounce / 8) * Math.PI) * 2 : 0;
    x = Math.round(sb.x);
    y = Math.round(sb.y + offY);

    ctx.save();
    ctx.fillStyle = '#141a16';
    ctx.fillRect(x - 1, y - 1, sb.w + 2, sb.h + 2);
    ctx.fillStyle = '#3b5941';
    ctx.fillRect(x, y, sb.w, sb.h);
    ctx.fillStyle = '#7bed9f';
    ctx.fillRect(x, y, sb.w, 2);

    ctx.font = 'bold 11px monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#141a16';
    ctx.fillText(String(sb.val), Math.round(x + sb.w * 0.5) + 1, y + 12);
    ctx.fillStyle = '#f5d742';
    ctx.fillText(String(sb.val), Math.round(x + sb.w * 0.5), y + 11);
    ctx.restore();
  }

  function disegnaPianerottoloCima(ctx) {
    var y = Y_CIMA;
    ctx.save();
    ctx.fillStyle = '#6e4726';
    ctx.fillRect(0, y + 6, W, 34);
    ctx.fillStyle = '#4a934a';
    ctx.fillRect(0, y, W, 6);
    ctx.fillStyle = '#1b2b1d';
    ctx.fillRect(0, y, W, 1);
    ctx.restore();
  }

  function disegna(ctx, canvas) {
    var i, s, fr, tp, pr, t, lampeggioBoss, percSalita, barW, barX, bW, bX;
    W = canvas.width;
    H = canvas.height;

    ctx.fillStyle = '#9bd1e5';
    ctx.fillRect(0, 0, W, H);

    ctx.save();
    ctx.translate(0, -Math.round(cameraY));

    // Sfondo e terreno in basso
    for (i = 0; i < simboli.length; i++) {
      s = simboli[i];
      if (s.y < cameraY - 120 || s.y > cameraY + H + 120) continue;
      ctx.save();
      ctx.translate(Math.round(s.x), Math.round(s.y));
      ctx.scale(s.scala, s.scala);
      ctx.strokeStyle = 'rgba(37, 82, 51, 0.22)';
      ctx.fillStyle = 'rgba(37, 82, 51, 0.22)';
      ctx.lineWidth = 5;
      ctx.beginPath(); ctx.moveTo(0, 34); ctx.lineTo(10, 34); ctx.lineTo(22, 62); ctx.lineTo(38, 4); ctx.lineTo(108, 4); ctx.stroke();
      ctx.restore();
    }

    M.disegnaScenario(ctx, [], cipressi, 0, W);
    M.disegnaTerreno(ctx, terrenoBase, 0, W, Y_TERRA + 40);

    // Sbarre della scalata
    for (i = 0; i < sbarre.length; i++) {
      if (sbarre[i].y < cameraY - 40 || sbarre[i].y > cameraY + H + 40) continue;
      disegnaSbarra(ctx, sbarre[i]);
    }

    // Frammenti delle sbarre rotte con i fattori primi
    for (i = 0; i < frammenti.length; i++) {
      fr = frammenti[i];
      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, fr.vita / 35));
      ctx.translate(Math.round(fr.x), Math.round(fr.y));
      ctx.rotate(fr.ang);
      ctx.fillStyle = '#141a16';
      ctx.fillRect(-15, -9, 30, 18);
      ctx.fillStyle = '#ff6b81';
      ctx.fillRect(-14, -8, 28, 16);
      ctx.font = 'bold 11px monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffffff';
      ctx.fillText(String(fr.fattore), 0, 4);
      ctx.restore();
    }

    // Pianerottolo della cima
    disegnaPianerottoloCima(ctx);

    // Trampolini e boss finale (palla con l'1)
    for (i = 0; i < trampolini.length; i++) {
      tp = trampolini[i];
      ctx.save();
      ctx.fillStyle = '#141a16';
      ctx.fillRect(tp.x - 1, tp.y - 1, tp.w + 2, tp.h + 2);
      ctx.fillStyle = '#3b5941';
      ctx.fillRect(tp.x, tp.y, tp.w, tp.h);
      ctx.fillStyle = '#f5d742';
      ctx.fillRect(tp.x, tp.y, tp.w, 3);
      ctx.restore();
    }

    if (boss) {
      lampeggioBoss = boss.inv > 0 && Math.floor(boss.inv / 3) % 2 === 0;
      if (!lampeggioBoss) {
        ctx.save();
        ctx.beginPath();
        ctx.arc(Math.round(boss.x), Math.round(boss.y), boss.r + 5, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(245, 215, 66, 0.28)';
        ctx.fill();

        ctx.beginPath();
        ctx.arc(Math.round(boss.x), Math.round(boss.y), boss.r, 0, Math.PI * 2);
        ctx.fillStyle = '#ff4757';
        ctx.fill();
        ctx.lineWidth = 2.5;
        ctx.strokeStyle = '#141a16';
        ctx.stroke();

        ctx.font = 'bold 18px monospace';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#141a16';
        ctx.fillText('1', Math.round(boss.x) + 1, Math.round(boss.y) + 7);
        ctx.fillStyle = '#ffffff';
        ctx.fillText('1', Math.round(boss.x), Math.round(boss.y) + 6);
        ctx.restore();
      }
    }

    for (i = 0; i < colpi.length; i++) {
      pr = colpi[i];
      ctx.save();
      ctx.beginPath();
      ctx.arc(Math.round(pr.x), Math.round(pr.y), 4.5, 0, Math.PI * 2);
      ctx.fillStyle = '#ff4757';
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = '#ffffff';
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
      ctx.fillStyle = t.col || '#7bed9f';
      ctx.fillText(t.s, Math.round(t.x), Math.round(t.y));
      ctx.restore();
    }

    ctx.restore();

    if (flash > 0) {
      ctx.fillStyle = 'rgba(255, 250, 210, ' + ((flash / 12) * 0.35) + ')';
      ctx.fillRect(0, 0, W, H);
    }

    // HUD fisso in alto
    M.disegnaVite(ctx, vite);
    M.disegnaPunteggio(ctx, punteggio, W);

    if (fase === 'scalata') {
      percSalita = Math.max(0, Math.min(1, (Y_TERRA - 30 - ugo.y) / (Y_TERRA - Y_CIMA)));
      barW = 110;
      barX = Math.round((W - barW) * 0.5);
      ctx.save();
      ctx.fillStyle = '#1b2b1d';
      ctx.fillRect(barX - 1, 10, barW + 2, 8);
      ctx.fillStyle = '#7bed9f';
      ctx.fillRect(barX, 11, Math.round(barW * percSalita), 6);
      ctx.font = 'bold 9px monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#1b2b1d';
      ctx.fillText('NUMERI PRIMI <= 50', Math.round(W * 0.5), 29);
      ctx.restore();
    } else if (fase === 'boss' && boss) {
      bW = 120;
      bX = Math.round((W - bW) * 0.5);
      ctx.save();
      ctx.fillStyle = '#1b2b1d';
      ctx.fillRect(bX - 1, 10, bW + 2, 9);
      ctx.fillStyle = '#ff4757';
      ctx.fillRect(bX, 11, Math.round(bW * (boss.hp / boss.maxHp)), 7);
      ctx.font = 'bold 9px monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#1b2b1d';
      ctx.fillText('IL NUMERO 1', Math.round(W * 0.5), 29);
      ctx.restore();
    }

    if (fase === 'gameover') M.disegnaGameOver(ctx, W, H, punteggio, esultanza > 50);
    else if (fase === 'vinto') M.disegnaVittoria(ctx, W, H, punteggio, perfetto, esultanza > 50);
  }

  return {
    titolo: 'QUADRO 5',
    sottotitolo: 'I NUMERI PRIMI',
    musica: 1,
    controlli: { movimento: 'levetta', tasti: ['sx', 'giu', 'dx'] },
    inizializza: inizializza,
    aggiorna: aggiorna,
    disegna: disegna
  };
})();