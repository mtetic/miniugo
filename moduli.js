/* MODULI - pezzi riusabili da inserire in qualsiasi quadro (ES5).
   Ogni modulo e' una funzione che crea un'istanza con:
     inizio(L)      all'ingresso
     aggiorna(L)    prima del movimento di Ugo: restituisce i controlli della fase
                    { bloccaComandi, bloccaSchermo, scorri, flusso, scala, finito }
     dopo(L)        dopo il movimento di Ugo: collisioni e proiettili
     disegna(ctx,L) nel mondo
     hud(ctx,L)     sopra lo schermo
   L = stato del quadro (vedi livello.js). */
var Moduli = (function () {
  'use strict';
  var M = Motore;

  function cerchio(ctx, x, y, r, fill, stroke, lw) {
    ctx.beginPath();
    ctx.arc(Math.round(x), Math.round(y), r, 0, Math.PI * 2);
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.lineWidth = lw || 2; ctx.strokeStyle = stroke; ctx.stroke(); }
  }

  // toglie i poligoni sullo schermo (con una nuvoletta) quando il gioco si ferma per una scena
  function svuota(L) {
    var i, p;
    for (i = L.poligoni.length - 1; i >= 0; i--) {
      p = L.poligoni[i];
      if (p.x > L.cameraX - 60 && p.x < L.canvas.width + L.cameraX + 60) {
        M.creaScintille(L.particelle, p.x, p.y, '#ffffff', 6, 3);
        L.poligoni.splice(i, 1);
      }
    }
  }

  /* =============== IL PUNTO CHE SPARA =============== */
  function punto(opz) {
    opz = opz || {};
    var DUR_FERMO = opz.durataFermo || 900;          // 15 s
    var CADENZA = opz.cadenza || 17;                 // frame tra uno sparo e l'altro
    var VEL_COLPO = opz.velocitaColpo || 3.6;
    var VITE_BONUS = (opz.viteBonus === undefined) ? 3 : opz.viteBonus;
    var N_RETTE = 10;
    var sub = 'intro', t = 0, boss = null, rette = [], colpi = [], angoli = [], mostrate = 0;

    function mescola() {
      var a = [], i, j, tmp;
      for (i = 0; i < N_RETTE; i++) a.push((i * Math.PI) / N_RETTE + (Math.random() - 0.5) * 0.2);
      for (i = a.length - 1; i > 0; i--) { j = Math.floor(Math.random() * (i + 1)); tmp = a[i]; a[i] = a[j]; a[j] = tmp; }
      return a;
    }

    return {
      inizio: function (L) {
        svuota(L);
        L.sys.musica(false);
        var px = L.cameraX + L.canvas.width * 0.5, py = 86;
        boss = { x: px, y: py, raggio: 7, catturato: false, timerSparo: 40 };
        angoli = mescola(); mostrate = 0; rette = []; colpi = []; sub = 'intro'; t = 0;
        L.flash = 10;
        L.anelli.push({ x: px, y: py, raggio: 6, velocita: 3.8, vita: 32, colore: '#f5d742' },
                      { x: px, y: py, raggio: 2, velocita: 2.4, vita: 28, colore: '#ff4757' });
        M.creaScintille(L.particelle, px, py, '#f5d742', 26, 5.2);
        L.sys.suonoZarathustra();
      },

      aggiorna: function (L) {
        var ctl = { bloccaComandi: false, bloccaSchermo: false, scorri: false, flusso: 0, scala: 1, finito: false };
        if (sub === 'intro') {
          ctl.bloccaComandi = true; ctl.bloccaSchermo = true;
          t++;
          boss.raggio = 7 + Math.sin(t * 0.28) * 3.2;
          if (t % 24 === 0 && t < 130) {
            L.anelli.push({ x: boss.x, y: boss.y, raggio: 8, velocita: 2.6, vita: 24, colore: '#fff380' });
          }
          if (t >= 40 && (t - 40) % 9 === 0 && mostrate < N_RETTE) {
            rette.push({ ang: angoli[mostrate], alpha: 0.95 });
            mostrate++;
            L.sys.suono(340 + mostrate * 55, 0.08, 'sine', null, 0.08);
          }
          if (t >= 175) {
            sub = 'fermo'; t = 0; boss.timerSparo = 40; L.timerSpawn = 150;
            L.sys.musica(true);
          }
        } else if (sub === 'fermo') {
          ctl.bloccaSchermo = true; ctl.flusso = 210;
          t++;
          if (t >= DUR_FERMO) { sub = 'scorri'; t = 0; L.timerSpawn = 90; }
        } else {
          ctl.scorri = true; ctl.flusso = 130;
          if (boss.catturato || boss.x < L.cameraX - 40) ctl.finito = true;
        }
        return ctl;
      },

      dopo: function (L) {
        var i, pr, yt;
        if (!boss.catturato) {
          if (sub !== 'intro') {
            for (i = rette.length - 1; i >= 0; i--) {
              rette[i].alpha -= 0.04;
              if (rette[i].alpha <= 0) rette.splice(i, 1);
            }
          }
          if (sub !== 'intro') {
            boss.timerSparo--;
            if (boss.timerSparo <= 0) {
              var ang = 0.15 + Math.random() * (Math.PI - 0.3);      // solo verso il basso
              rette.push({ ang: ang, alpha: 0.95 });
              var cs = Math.cos(ang) * VEL_COLPO, sn = Math.sin(ang) * VEL_COLPO;
              colpi.push({ x: boss.x, y: boss.y, vx: cs, vy: sn, deco: false });
              colpi.push({ x: boss.x, y: boss.y, vx: -cs, vy: -sn, deco: true });   // scenografico, verso l'alto
              L.sys.suono(560, 0.075, 'square', 230, 0.085);
              boss.timerSparo = CADENZA;
            }
          }
          if (sub === 'scorri' && M.dist(L.hbX, L.hbY, boss.x, boss.y) < L.hbR + 10) {
            boss.catturato = true;
            if (VITE_BONUS) {
              L.vite += VITE_BONUS;
              L.testi.push({ x: boss.x, y: boss.y, t: 70, s: '+' + VITE_BONUS + ' VITE!' });
            }
            L.punteggio += 30;
            L.flash = 8;
            M.creaScintille(L.particelle, boss.x, boss.y, '#f5d742', 28, 5.5);
            M.creaScintille(L.particelle, boss.x, boss.y, '#7bed9f', 20, 4.5);
            L.sys.suonoViteExtra();
          }
        }
        for (i = colpi.length - 1; i >= 0; i--) {
          pr = colpi[i];
          pr.x += pr.vx; pr.y += pr.vy;
          yt = L.quota(pr.x);
          if (pr.y >= yt || pr.y < -30 || pr.x < L.cameraX - 30 || pr.x > L.cameraX + L.canvas.width + 30) {
            M.creaScintille(L.particelle, pr.x, Math.max(-20, Math.min(pr.y, yt)), '#ffeaa7', 5, 2.5);
            colpi.splice(i, 1);
            continue;
          }
          if (!pr.deco && M.dist(L.hbX, L.hbY, pr.x, pr.y) < L.hbR + 4) {
            colpi.splice(i, 1);
            L.colpisci(pr.x, pr.y);
          }
        }
      },

      disegna: function (ctx, L) {
        var i, r;
        if (!boss.catturato) {
          for (i = 0; i < rette.length; i++) {
            r = rette[i];
            ctx.save();
            ctx.strokeStyle = 'rgba(255, 243, 128, ' + Math.max(0, r.alpha) + ')';
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.moveTo(boss.x - Math.cos(r.ang) * 600, boss.y - Math.sin(r.ang) * 600);
            ctx.lineTo(boss.x + Math.cos(r.ang) * 600, boss.y + Math.sin(r.ang) * 600);
            ctx.stroke();
            ctx.restore();
          }
          cerchio(ctx, boss.x, boss.y, boss.raggio + 7, 'rgba(245, 215, 66, 0.32)');
          cerchio(ctx, boss.x, boss.y, boss.raggio, '#ff4757', '#1b2b1d', 2);
        }
        for (i = 0; i < colpi.length; i++) cerchio(ctx, colpi[i].x, colpi[i].y, 4, '#ff4757', '#ffffff', 1);
      },
      hud: function () {}
    };
  }

  /* =============== COPPIE DI PUNTI E LANCE =============== */
  function lance(opz) {
    opz = opz || {};
    var DUR = opz.durata || 1200;                   // 20 s di lance
    var DUR_RACCOLTA = opz.durataRaccolta || 195;
    var sub = 'intro', t = 0, coppie = [], lan = [], cadute = [], punti = [];
    var timerCoppia = 0, indice = 0, timerRaccolta = 0;

    function generaCoppia(L, scen, miraUgo) {
      var cv = L.canvas, mx = 55, ugo = L.ugo;
      var x1 = L.cameraX + mx + Math.random() * (cv.width - mx * 2);
      var y1 = 34 + Math.random() * 76;
      var tx, ty;
      if (miraUgo) { tx = ugo.x + 12 + (Math.random() - 0.5) * 40; ty = ugo.y + 14; }
      else { tx = L.cameraX + 30 + Math.random() * (cv.width - 60); ty = 140 + Math.random() * 80; }
      var ang = Math.atan2(ty - y1, tx - x1);
      var x2 = x1 + Math.cos(ang) * 28, y2 = y1 + Math.sin(ang) * 28;
      var dc = scen ? 46 : 24;
      coppie.push({ x1: x1, y1: y1, x2: x2, y2: y2, ang: ang, timerCarica: dc, durataCarica: dc,
                    scoccata: false, scen: scen, impulso: scen ? 28 : 16 });
      var mxp = (x1 + x2) * 0.5, myp = (y1 + y2) * 0.5;
      if (scen) {
        L.flash = 12;
        L.anelli.push({ x: mxp, y: myp, raggio: 8, velocita: 4.5, vita: 28, colore: '#f5d742' },
                      { x: mxp, y: myp, raggio: 4, velocita: 3.2, vita: 24, colore: '#ff6b81' });
        M.creaScintille(L.particelle, x1, y1, '#f5d742', 32, 6.2);
        M.creaScintille(L.particelle, x2, y2, '#ff6b81', 32, 6.2);
        M.creaScintille(L.particelle, mxp, myp, '#ffffff', 20, 5.5);
      } else {
        M.creaScintille(L.particelle, mxp, myp, '#ffeaa7', 12, 4);
      }
    }

    return {
      inizio: function (L) {
        svuota(L);
        L.sys.musica(false);
        coppie = []; lan = []; cadute = []; punti = [];
        sub = 'intro'; t = 0;
        L.sys.suonoArenaLance();
        generaCoppia(L, true, true);     // la prima mira a Ugo
        indice = 1;
      },

      aggiorna: function (L) {
        var ctl = { bloccaComandi: false, bloccaSchermo: true, scorri: false, flusso: 0, scala: 1, finito: false };
        var i, j;
        if (sub === 'intro') {
          t++;
          if (t % 14 === 0 && t < 85) {
            var cf = ['#f5d742', '#ff6b81', '#70a1ff', '#7bed9f'];
            M.creaScintille(L.particelle, L.cameraX + 60 + Math.random() * (L.canvas.width - 120), 35 + Math.random() * 80,
                            cf[Math.floor(Math.random() * cf.length)], 20, 5);
          }
          if (t >= 85) { sub = 'raffica'; t = 0; timerCoppia = 22; L.timerSpawn = 100; L.sys.musica(true); }
        } else if (sub === 'raffica') {
          ctl.flusso = 150; ctl.scala = 1.15;
          t++;
          timerCoppia--;
          // coppie continue fino a ~1.8 s dalla fine; si alternano mira su Ugo / a caso
          if (timerCoppia <= 0 && t < DUR - 110) {
            generaCoppia(L, false, indice % 2 === 0);
            indice++;
            timerCoppia = Math.max(48, 80 - indice * 3);
          }
          if (t >= DUR) {
            sub = 'raccolta';
            for (i = 0; i < coppie.length; i++) {
              var b = [{ x: coppie[i].x1, y: coppie[i].y1 }, { x: coppie[i].x2, y: coppie[i].y2 }];
              for (j = 0; j < 2; j++) punti.push({ x: b[j].x, y: b[j].y, vx: (Math.random() - 0.5) * 1.4, vy: 0, rimbalzi: 0, preso: false });
            }
            coppie = []; lan = [];
            timerRaccolta = DUR_RACCOLTA;
            L.sys.suono(660, 0.14, 'triangle', 880);
          }
        } else {
          timerRaccolta--;
          var tutti = true;
          for (i = 0; i < punti.length; i++) { if (!punti[i].preso) { tutti = false; break; } }
          if (tutti || timerRaccolta <= 0) { punti = []; ctl.finito = true; L.timerSpawn = 120; }
        }
        return ctl;
      },

      dopo: function (L) {
        var i, cp, l, lc, pc, yt;
        for (i = 0; i < coppie.length; i++) {
          cp = coppie[i];
          if (cp.impulso > 0) cp.impulso--;
          if (!cp.scoccata) {
            cp.timerCarica--;
            if (cp.timerCarica <= 0) {
              cp.scoccata = true;
              var vl = cp.scen ? 5.6 : 6.4;
              lan.push({ x: cp.x2, y: cp.y2, vx: Math.cos(cp.ang) * vl, vy: Math.sin(cp.ang) * vl, ang: cp.ang, lunghezza: 66 });
              L.sys.suonoLanciaScagliata();
            }
          }
        }
        for (i = lan.length - 1; i >= 0; i--) {
          l = lan[i];
          l.x += l.vx; l.y += l.vy;
          var h = l.lunghezza * 0.5;
          var puX = l.x + Math.cos(l.ang) * h, puY = l.y + Math.sin(l.ang) * h;
          var coX = l.x - Math.cos(l.ang) * h, coY = l.y - Math.sin(l.ang) * h;
          if (M.dist(L.hbX, L.hbY, l.x, l.y) < L.hbR + 6 || M.dist(L.hbX, L.hbY, puX, puY) < L.hbR + 5 ||
              M.dist(L.hbX, L.hbY, coX, coY) < L.hbR + 5) {
            cadute.push({ x: l.x, y: l.y, vx: (Math.random() - 0.5) * 1.2, vy: 1.5, ang: l.ang, lunghezza: l.lunghezza, vita: 28 });
            lan.splice(i, 1);
            L.colpisci(l.x, l.y);
            continue;
          }
          if (l.x < L.cameraX - 100 || l.x > L.cameraX + L.canvas.width + 100 || l.y > L.canvas.height + 60 || l.y < -100) {
            lan.splice(i, 1);
          }
        }
        for (i = cadute.length - 1; i >= 0; i--) {
          lc = cadute[i];
          lc.vy += 0.35; lc.x += lc.vx; lc.y += lc.vy; lc.ang += 0.12;
          yt = L.quota(lc.x);
          if (lc.y >= yt - 3) { lc.y = yt - 3; lc.vy = 0; lc.vx = 0; }
          lc.vita--;
          if (lc.vita <= 0) cadute.splice(i, 1);
        }
        for (i = 0; i < punti.length; i++) {
          pc = punti[i];
          if (pc.preso) continue;
          pc.vy += M.GRAVITA; pc.x += pc.vx; pc.y += pc.vy;
          if (pc.x < L.cameraX + 12) pc.x = L.cameraX + 12;
          if (pc.x > L.cameraX + L.canvas.width - 12) pc.x = L.cameraX + L.canvas.width - 12;
          yt = L.quota(pc.x);
          if (pc.y >= yt - 7) {
            pc.y = yt - 7;
            if (pc.rimbalzi < 2) { pc.rimbalzi++; pc.vy = pc.rimbalzi === 1 ? -4.2 : -2.3; }
            else { pc.vy = 0; pc.vx = 0; }
          }
          if (M.dist(L.hbX, L.hbY, pc.x, pc.y) < L.hbR + 9) {
            pc.preso = true;
            L.punteggio += 10;
            M.creaScintille(L.particelle, pc.x, pc.y, '#f5d742', 12);
            L.sys.suonoPari();
          }
        }
      },

      disegna: function (ctx, L) {
        var i, cp, l, lc;
        for (i = 0; i < coppie.length; i++) {
          cp = coppie[i];
          ctx.save();
          if (!cp.scoccata) {
            var prog = 1 - cp.timerCarica / cp.durataCarica;
            var rinc = Math.sin(prog * Math.PI) * 24;
            var cx = (cp.x1 + cp.x2) * 0.5 - Math.cos(cp.ang) * rinc;
            var cy = (cp.y1 + cp.y2) * 0.5 - Math.sin(cp.ang) * rinc;
            ctx.strokeStyle = 'rgba(255, 71, 87, 0.38)';
            ctx.lineWidth = 1;
            if (ctx.setLineDash) ctx.setLineDash([4, 4]);
            ctx.beginPath();
            ctx.moveTo(cp.x1, cp.y1);
            ctx.lineTo(cp.x1 + Math.cos(cp.ang) * 420, cp.y1 + Math.sin(cp.ang) * 420);
            ctx.stroke();
            if (ctx.setLineDash) ctx.setLineDash([]);
            ctx.strokeStyle = '#f5d742';
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.moveTo(cx - Math.cos(cp.ang) * 30, cy - Math.sin(cp.ang) * 30);
            ctx.lineTo(cx + Math.cos(cp.ang) * 30, cy + Math.sin(cp.ang) * 30);
            ctx.stroke();
          }
          cerchio(ctx, cp.x1, cp.y1, 5 + cp.impulso * 0.25, '#f5d742', '#1b2b1d', 2);
          cerchio(ctx, cp.x2, cp.y2, 5 + cp.impulso * 0.25, '#f5d742', '#1b2b1d', 2);
          ctx.restore();
        }
        for (i = 0; i < lan.length; i++) {
          l = lan[i];
          ctx.save();
          ctx.translate(Math.round(l.x), Math.round(l.y));
          ctx.rotate(l.ang);
          var half = l.lunghezza * 0.5;
          ctx.strokeStyle = '#1b2b1d'; ctx.lineWidth = 5;
          ctx.beginPath(); ctx.moveTo(-half, 0); ctx.lineTo(half, 0); ctx.stroke();
          ctx.strokeStyle = '#ff4757'; ctx.lineWidth = 3;
          ctx.beginPath(); ctx.moveTo(-half + 1, 0); ctx.lineTo(half - 1, 0); ctx.stroke();
          ctx.fillStyle = '#ffffff';
          ctx.beginPath(); ctx.moveTo(half + 4, 0); ctx.lineTo(half - 5, -4); ctx.lineTo(half - 5, 4); ctx.closePath(); ctx.fill();
          ctx.restore();
        }
        for (i = 0; i < cadute.length; i++) {
          lc = cadute[i];
          ctx.save();
          ctx.globalAlpha = Math.max(0, lc.vita / 28);
          ctx.translate(Math.round(lc.x), Math.round(lc.y));
          ctx.rotate(lc.ang);
          ctx.strokeStyle = '#ff4757'; ctx.lineWidth = 3;
          ctx.beginPath(); ctx.moveTo(-lc.lunghezza * 0.4, 0); ctx.lineTo(lc.lunghezza * 0.4, 0); ctx.stroke();
          ctx.restore();
        }
        for (i = 0; i < punti.length; i++) {
          if (!punti[i].preso) cerchio(ctx, punti[i].x, punti[i].y, 6, '#f5d742', '#1b2b1d', 2);
        }
      },

      hud: function (ctx, L) {
        if (sub !== 'raccolta') return;
        var perc = Math.max(0, timerRaccolta / DUR_RACCOLTA);
        var barW = 140, barX = (L.canvas.width - barW) / 2;
        ctx.fillStyle = '#1b2b1d'; ctx.fillRect(barX - 2, 10, barW + 4, 10);
        ctx.fillStyle = perc < 0.3 ? '#ff4757' : '#f5d742';
        ctx.fillRect(barX, 12, Math.round(barW * perc), 6);
      }
    };
  }

  return { punto: punto, lance: lance };
})();
