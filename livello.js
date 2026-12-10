/* LIVELLO - costruisce un quadro completo a partire da una descrizione a dati (ES5).

   Livello.crea({
     titolo, sottotitolo, musica (0|1), lunghezza, cielo, partenza,
     quota(x)                 profilo del terreno
     scenario: { cipressi:[inizio,passo,scala,incremento], simboli:[inizio,passo,y,dy] }
     regola(p)                true = poligono da PRENDERE, false = uccide  (p.lati, p.valore, p.pari)
     generaVolante(L)         (opz.) restituisce {lati, valore} dei poligoni volanti
     perfetto(L)              (opz.) true se il quadro e' "perfetto"
     oggetti: [ [x, lati, tipo, vx, valore], ... ]
     fasi:    [ {tipo:'libero'} | {tipo:'scorri', fino:x|'fine', flusso:frame}
                | {tipo:'modulo', nome:'punto'|'lance', opz:{...}} ]
   })
*/
var Livello = (function () {
  'use strict';
  var M = Motore;
  var VEL_SCROLL = 1.4;

  // altezza dal terreno (px) del centro del poligono, in base al tipo
  var ALTEZZE = {
    terra: 16, salto: 46, doppio: 76, triplo: 114,
    mobile_alto: 24, mobile_basso: 14, mobile_prendi: 36,
    mobile_prendi_alto: 38, mobile_prendi_basso: 16
  };

  function crea(def) {
    var L = null;
    var quota = def.quota;

    function yOggetto(x, tipo) {
      var yt = quota(x);
      if (tipo === 'alto') return Math.max(26, yt - 200);   // solo col triplo salto
      return yt - (ALTEZZE[tipo] || 16);
    }

    function nuovo(x, y, lati, vx, vy, attivo, valore) {
      var p = M.nuovoPoligono(x, y, lati, vx, vy, attivo);
      p.valore = valore;
      p.buono = def.regola ? !!def.regola(p) : p.pari;
      return p;
    }

    function costruisci() {
      var i, x, o, p, sc;
      L.blocchi = M.creaTerreno(def.lunghezza, quota);
      L.cipressi = []; L.simboli = []; L.poligoni = []; L.massimo = 0;
      sc = def.scenario || {};
      if (sc.cipressi) {
        for (x = sc.cipressi[0]; x < def.lunghezza - 120; x += sc.cipressi[1]) {
          L.cipressi.push({ x: x, yTerra: quota(x), scala: sc.cipressi[2] + ((x / sc.cipressi[1]) % 3) * sc.cipressi[3] });
        }
      }
      if (sc.simboli) {
        for (x = sc.simboli[0]; x < def.lunghezza - 200; x += sc.simboli[1]) {
          L.simboli.push({ x: x, y: sc.simboli[2] + ((x / sc.simboli[1]) % 2) * sc.simboli[3], scala: 1.15 });
        }
      }
      for (i = 0; i < (def.oggetti || []).length; i++) {
        o = def.oggetti[i];
        p = nuovo(o[0], yOggetto(o[0], o[2]), o[1], o[3] || 0, 0, false, o[4]);
        if (p.buono) L.massimo += 10;
        L.poligoni.push(p);
      }
    }

    function faseCorrente() { return def.fasi[L.faseIdx] || { tipo: 'libero' }; }

    function avviaFase() {
      var f = faseCorrente();
      L.istanza = null;
      if (f.tipo === 'modulo') {
        L.istanza = Moduli[f.nome](f.opz);
        L.istanza.inizio(L);
      }
    }
    function avanza() {
      L.faseIdx++;
      L.timerSpawn = 90;
      avviaFase();
    }

    function colpisci(xI, yI) {
      if (L.ugo.invincibile > 0 || L.fantasma || L.stato !== 'gioco') return;
      var sys = L.sys;
      L.vite = Math.max(0, L.vite - 1);
      L.morti++;
      M.creaScintille(L.particelle, xI, yI, '#ff4757', 18);
      sys.suonoDispari();
      if (L.vite <= 0) {
        L.stato = 'gameover'; L.esultanza = 0;
        sys.suonoGameOver(); sys.musica(false);
      } else {
        L.fantasma = { x: L.ugo.x, y: L.ugo.y, dir: L.ugo.dir, timer: 42, durata: 42 };
        M.creaScintille(L.particelle, L.ugo.x + 12, L.ugo.y + 12, '#dfe6e9', 14, 3);
      }
    }

    function generaVolante(scala, fermo) {
      var cv = L.canvas, v = def.generaVolante ? def.generaVolante(L) : { lati: [3, 4, 5, 6][Math.floor(Math.random() * 4)] };
      var daSx = fermo && Math.random() < 0.2;
      var x = daSx ? L.cameraX - 18 : L.cameraX + cv.width + 18;
      var y = quota(x) - (18 + Math.random() * 90);
      var vx = (daSx ? 1 : -1) * (1.15 + Math.random() * 0.6) * scala;
      var vy = (Math.random() - 0.5) * 0.4;
      L.poligoni.push(nuovo(x, y, v.lati, vx, vy, true, v.valore));
    }

    function aggiornaEffetti() {
      var i, an;
      M.aggiornaParticelle(L.particelle);
      for (i = L.anelli.length - 1; i >= 0; i--) {
        an = L.anelli[i];
        an.raggio += an.velocita; an.vita--;
        if (an.vita <= 0) L.anelli.splice(i, 1);
      }
      if (L.flash > 0) L.flash--;
      for (i = L.testi.length - 1; i >= 0; i--) {
        L.testi[i].y -= 0.6; L.testi[i].t--;
        if (L.testi[i].t <= 0) L.testi.splice(i, 1);
      }
    }

    function inizializza(canvas, dati) {
      dati = dati || {};
      var vite = typeof dati.vite === 'number' ? dati.vite : 4;
      var punti = typeof dati.punteggio === 'number' ? dati.punteggio : 0;
      var px = def.partenza || 60;
      L = {
        def: def, quota: quota, canvas: canvas, sys: null,
        vite: vite, punteggio: punti, punteggioIniziale: punti, morti: 0,
        cameraX: 0, velCam: 0, particelle: [], anelli: [], testi: [], flash: 0,
        fantasma: null, rinascita: 0, esultanza: 0, stato: 'gioco', perfetto: false,
        faseIdx: 0, istanza: null, timerSpawn: 150, hbX: 0, hbY: 0, hbR: 15,
        poligoni: [], blocchi: [], cipressi: [], simboli: [], massimo: 0,
        colpisci: colpisci
      };
      costruisci();
      L.ugo = { x: px, y: quota(px) - 30, vx: 0, vy: 0, dir: 1, saltiUsati: 0, passo: 0,
                abbassato: false, scivolataTimer: 0, invincibile: 0 };
      avviaFase();
    }

    function aggiorna(c, sys) {
      var cv = sys.canvas, ugo = L.ugo, i, p;
      L.sys = sys;

      if (L.stato !== 'gioco') {
        L.esultanza++;
        if (L.stato === 'vinto') M.festa(ugo, quota, L.perfetto, L.esultanza, L.cameraX, cv, L.particelle);
        aggiornaEffetti();
        if (L.esultanza > 50 && c.azione) {
          if (L.stato === 'vinto') sys.quadroFinito({ vite: L.vite, punteggio: L.punteggio, bonusPerfetto: L.perfetto });
          else sys.ricominciaQuadro();
        }
        return;
      }

      if (L.fantasma) {
        L.fantasma.y -= 1.35;
        L.fantasma.x += Math.sin(L.fantasma.timer * 0.25) * 0.6;
        L.fantasma.timer--;
        aggiornaEffetti();
        if (L.fantasma.timer <= 0) {
          L.fantasma = null;
          L.rinascita = 24;
          ugo.invincibile = 95; ugo.vx = 0; ugo.vy = 0; ugo.scivolataTimer = 0; ugo.abbassato = false;
          M.creaScintille(L.particelle, ugo.x + 12, ugo.y + 15, '#ffffff', 18, 4.5);
          M.creaScintille(L.particelle, ugo.x + 12, ugo.y + 15, '#7bed9f', 12, 3.5);
          sys.suonoRinascita();
        }
        return;
      }

      if (L.rinascita > 0) L.rinascita--;
      if (ugo.invincibile > 0) ugo.invincibile--;

      /* ---- fase corrente ---- */
      var f = faseCorrente();
      var ctl = { bloccaComandi: false, bloccaSchermo: false, scorri: false, flusso: 0, scala: 1, finito: false };
      var fineLivello = def.lunghezza - cv.width;
      var forzato = false;

      if (f.tipo === 'modulo' && L.istanza) {
        ctl = L.istanza.aggiorna(L);
      } else if (f.tipo === 'scorri') {
        ctl.scorri = true; ctl.flusso = f.flusso || 0;
      } else {
        ctl.flusso = f.flusso || 0;
      }

      if (ctl.scorri) L.velCam = Math.min(VEL_SCROLL, L.velCam + 0.05); else L.velCam = 0;   // partenza dolce

      if (ctl.scorri) {
        forzato = true;
        L.cameraX = Math.min(fineLivello, L.cameraX + L.velCam);
        if (f.tipo === 'scorri') {
          if (f.fino === 'fine') {
            forzato = L.cameraX < fineLivello - 0.01;
          } else if (L.cameraX >= f.fino) {
            L.cameraX = f.fino;
            avanza();
          }
        }
      }
      if (ctl.finito) avanza();

      // appena il traguardo compare sullo schermo non arrivano piu' poligoni volanti: niente punti "gratis" in coda
      if (L.cameraX + cv.width >= def.lunghezza - 80) ctl.flusso = 0;

      /* ---- poligoni volanti a flusso regolare ---- */
      if (ctl.flusso > 0) {
        L.timerSpawn--;
        if (L.timerSpawn <= 0) { generaVolante(ctl.scala || 1, ctl.bloccaSchermo); L.timerSpawn = ctl.flusso; }
      }

      /* ---- Ugo ---- */
      var minX = f.tipo === 'libero' ? Math.max(4, L.cameraX + 4) : L.cameraX + 6;
      var maxX = (ctl.bloccaSchermo || forzato) ? L.cameraX + cv.width - 28 : def.lunghezza - 28;
      M.muoviUgo(ugo, c, sys.suono, quota, ctl.bloccaComandi, minX, maxX, L.particelle);

      if (f.tipo === 'libero') {
        var tc = Math.max(L.cameraX, ugo.x - cv.width * 0.35);
        L.cameraX = Math.min(fineLivello, Math.max(0, tc));
      }

      L.hbX = ugo.x + 12;
      L.hbY = ugo.abbassato ? ugo.y + 21 : ugo.y + 15;
      L.hbR = ugo.abbassato ? 11 : 15;

      if (L.istanza) L.istanza.dopo(L);

      /* ---- poligoni ---- */
      for (i = L.poligoni.length - 1; i >= 0; i--) {
        p = L.poligoni[i];
        // i poligoni partono solo quando entrano nello schermo
        if (!p.attivo && p.x < L.cameraX + cv.width + 24) p.attivo = true;
        if (p.attivo) { p.x += p.vx; p.y += p.vy; }
        p.angolo += 0.015;
        if (p.attivo && ((p.vx < 0 && p.x < L.cameraX - 60) || (p.vx > 0 && p.x > L.cameraX + cv.width + 60))) {
          L.poligoni.splice(i, 1);
          continue;
        }
        if (M.dist(L.hbX, L.hbY, p.x, p.y) < L.hbR + 11) {
          if (p.buono) {
            L.punteggio += 10;
            M.creaScintille(L.particelle, p.x, p.y, '#7bed9f', 14);
            sys.suonoPari();
            L.poligoni.splice(i, 1);
          } else if (ugo.invincibile === 0 && !L.fantasma) {
            var xp = p.x, yp = p.y;
            L.poligoni.splice(i, 1);
            colpisci(xp, yp);
          }
        }
      }

      /* ---- vittoria ---- */
      if (ugo.x >= def.lunghezza - 60 && L.stato === 'gioco') {
        L.stato = 'vinto';
        L.esultanza = 0;
        L.perfetto = def.perfetto ? !!def.perfetto(L)
                   : (L.morti === 0 && L.massimo > 0 && (L.punteggio - L.punteggioIniziale) >= L.massimo);
        sys.suonoVittoria(L.perfetto); sys.musica(false);
      }

      aggiornaEffetti();
    }

    function disegna(ctx, canvas) {
      var i, p, an, t;
      ctx.fillStyle = def.cielo || '#a8d8ea';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      ctx.save();
      ctx.translate(-Math.round(L.cameraX), 0);
      M.disegnaScenario(ctx, L.simboli, L.cipressi, L.cameraX, canvas.width);
      M.disegnaTerreno(ctx, L.blocchi, L.cameraX, canvas.width, canvas.height);
      // traguardo: linea a scacchi con due pali; tagliarla (x >= lunghezza - 60) fa finire il quadro
      M.disegnaTraguardoTerra(ctx, def.lunghezza - 48, quota(def.lunghezza - 48), Date.now() / 16, L.stato === 'vinto');

      for (i = 0; i < L.anelli.length; i++) {
        an = L.anelli[i];
        ctx.save();
        ctx.globalAlpha = Math.max(0, Math.min(1, an.vita / 28));
        ctx.strokeStyle = an.colore; ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.arc(Math.round(an.x), Math.round(an.y), an.raggio, 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
      }

      if (L.istanza) L.istanza.disegna(ctx, L);

      for (i = 0; i < L.poligoni.length; i++) {
        p = L.poligoni[i];
        if (p.x < L.cameraX - 40 || p.x > L.cameraX + canvas.width + 40) continue;
        M.disegnaPoligono(ctx, p);
        if (p.valore !== undefined) {
          ctx.save();
          ctx.textAlign = 'center';
          ctx.font = 'bold 10px monospace';
          ctx.fillStyle = '#141c1f';
          ctx.fillText(String(p.valore), Math.round(p.x), Math.round(p.y) + 4);
          ctx.restore();
        }
      }

      M.disegnaParticelle(ctx, L.particelle);
      M.disegnaUgoStato(ctx, L.ugo, L.fantasma, L.rinascita);

      for (i = 0; i < L.testi.length; i++) {
        t = L.testi[i];
        ctx.save();
        ctx.globalAlpha = Math.min(1, t.t / 25);
        ctx.textAlign = 'center';
        ctx.font = 'bold 14px monospace';
        ctx.fillStyle = '#1b2b1d'; ctx.fillText(t.s, Math.round(t.x) + 1, Math.round(t.y) + 1);
        ctx.fillStyle = '#7bed9f'; ctx.fillText(t.s, Math.round(t.x), Math.round(t.y));
        ctx.restore();
      }
      ctx.restore();

      if (L.flash > 0) {
        ctx.fillStyle = 'rgba(255, 250, 210, ' + ((L.flash / 12) * 0.35) + ')';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
      }

      M.disegnaVite(ctx, L.vite);
      M.disegnaPunteggio(ctx, L.punteggio, canvas.width);
      if (L.istanza) L.istanza.hud(ctx, L);

      if (L.stato === 'gameover') M.disegnaGameOver(ctx, canvas.width, canvas.height, L.punteggio, L.esultanza > 50);
      else if (L.stato === 'vinto') M.disegnaVittoria(ctx, canvas.width, canvas.height, L.punteggio, L.perfetto, L.esultanza > 50);
    }

    function debug() {
      if (!L) return '';
      return 'fase' + L.faseIdx + ' ' + L.stato + ' x' + Math.round(L.ugo.x) + ' cam' + Math.round(L.cameraX) +
             ' vite' + L.vite + (L.fantasma ? ' fantasma' : '') + (L.istanza ? ' modulo' : '');
    }

    return { titolo: def.titolo, sottotitolo: def.sottotitolo, musica: def.musica || 0, controlli: def.controlli, debug: debug,
             inizializza: inizializza, aggiorna: aggiorna, disegna: disegna };
  }

  return { crea: crea };
})();
