/* QUADRO 01 - ES5 */
var Quadro01 = (function () {
  'use strict';
  var M = Motore;
  var LUNGHEZZA_QUADRO = 6200;

  var ugo = {}, cameraX = 0, vite = 4, punteggio = 0, punteggioMassimo = 0, mortiSubite = 0;
  var blocchiTerreno = [], cipressi = [], simboliSfondo = [], poligoni = [], particelle = [];
  var fantasmaMorte = null, timerRinascita = 0, timerEsultanza = 0;
  var statoQuadro = 'gioco'; // 'gioco' | 'vinto' | 'gameover'
  var bonusPerfetto = false;

  function quotaTerra(x) {
    var idx = Math.max(0, Math.floor(x / 40));
    var o1 = Math.sin(idx * 0.45) * 20, o2 = Math.cos(idx * 0.18) * 14;
    return Math.round((226 - Math.max(0, o1 + o2)) / 8) * 8;
  }

  function aggiungiPoligono(x, y, lati, vx) {
    if (lati % 2 === 0) punteggioMassimo += 10;
    poligoni.push(M.nuovoPoligono(x, y, lati, vx, 0, false));
  }

  function costruisciMondo() {
    var x, i, yt;
    blocchiTerreno = []; cipressi = []; simboliSfondo = []; poligoni = []; punteggioMassimo = 0;
    blocchiTerreno = M.creaTerreno(LUNGHEZZA_QUADRO, quotaTerra);
    for (x = 90; x < LUNGHEZZA_QUADRO - 120; x += 250) {
      cipressi.push({ x: x, yTerra: quotaTerra(x), scala: 0.75 + ((x / 250) % 3) * 0.15 });
    }
    for (x = 220; x < LUNGHEZZA_QUADRO - 200; x += 680) {
      simboliSfondo.push({ x: x, y: 42 + ((x / 680) % 2) * 18, scala: 1.15 });
    }
    var tappe = [
      [260, 4, 'prendi_terra'], [390, 3, 'evita_salto'], [520, 6, 'prendi_salto'],
      [670, 5, 'mobile_schiva', -1.15, 1], [830, 4, 'prendi_doppio'], [1010, 6, 'prendi_triplo'],
      [1170, 3, 'mobile_schiva', -1.2, 0], [1360, 4, 'mobile_prendi', -0.95, 0],
      [1520, 5, 'mobile_schiva', -1.25, 1], [1690, 6, 'prendi_terra'], [1840, 3, 'evita_salto'],
      [1905, 4, 'prendi_doppio'], [2110, 4, 'prendi_triplo'], [2290, 5, 'mobile_schiva', -1.25, 1],
      [2460, 6, 'prendi_salto'], [2630, 3, 'mobile_schiva', -1.3, 0], [2840, 5, 'esca_triplo'],
      [3020, 4, 'prendi_terra'], [3230, 6, 'mobile_prendi', -1.0, 1], [3400, 3, 'evita_salto'],
      [3560, 5, 'mobile_schiva', -1.3, 1], [3730, 4, 'prendi_doppio'], [3940, 6, 'prendi_triplo'],
      [4130, 3, 'mobile_schiva', -1.35, 1], [4310, 4, 'prendi_terra'], [4470, 5, 'evita_salto'],
      [4535, 6, 'prendi_doppio'], [4760, 4, 'mobile_prendi', -1.05, 0],
      [4950, 3, 'mobile_schiva', -1.35, 1], [5140, 6, 'prendi_salto'],
      [5320, 5, 'mobile_schiva', -1.3, 0], [5510, 4, 'prendi_doppio'], [5690, 3, 'evita_salto'],
      [5860, 6, 'prendi_salto'], [6010, 4, 'prendi_terra']
    ];
    for (i = 0; i < tappe.length; i++) {
      var t = tappe[i], az = t[2], alta = !!t[4];
      yt = quotaTerra(t[0]);
      var y = yt - 16;
      if (az === 'prendi_salto') y = yt - 46;
      if (az === 'prendi_doppio') y = yt - 76;
      if (az === 'prendi_triplo' || az === 'esca_triplo') y = yt - 114;
      if (az === 'mobile_schiva') y = alta ? yt - 24 : yt - 14;
      if (az === 'mobile_prendi') y = alta ? yt - 38 : yt - 16;
      aggiungiPoligono(t[0], y, t[1], t[3] || 0);
    }
    // poligoni in alto: raggiungibili solo col triplo salto (5 da prendere, 3 esche dispari)
    var alti = [[620, 4], [1100, 3], [1600, 6], [2200, 4], [2740, 5], [3300, 6], [4000, 4], [4650, 3]];
    for (i = 0; i < alti.length; i++) {
      aggiungiPoligono(alti[i][0], Math.max(26, quotaTerra(alti[i][0]) - 200), alti[i][1], 0);
    }
  }

  function inizializza(canvas) {
    vite = 4; punteggio = 0; mortiSubite = 0; cameraX = 0;
    particelle = []; fantasmaMorte = null; timerRinascita = 0; timerEsultanza = 0;
    statoQuadro = 'gioco'; bonusPerfetto = false;
    costruisciMondo();
    ugo = { x: 60, y: quotaTerra(60) - 30, vx: 0, vy: 0, dir: 1, saltiUsati: 0, passo: 0,
            abbassato: false, scivolataTimer: 0, invincibile: 0 };
  }

  function aggiorna(c, sys) {
    var canvas = sys.canvas, i, p;

    if (statoQuadro !== 'gioco') {
      timerEsultanza++;
      if (statoQuadro === 'vinto') M.festa(ugo, quotaTerra, bonusPerfetto, timerEsultanza, cameraX, canvas, particelle);
      M.aggiornaParticelle(particelle);
      if (timerEsultanza > 50 && c.azione) {
        if (statoQuadro === 'vinto') sys.quadroFinito({ vite: vite, punteggio: punteggio, bonusPerfetto: bonusPerfetto });
        else sys.ricominciaQuadro();
      }
      return;
    }

    if (fantasmaMorte) {
      fantasmaMorte.y -= 1.35;
      fantasmaMorte.x += Math.sin(fantasmaMorte.timer * 0.25) * 0.6;
      fantasmaMorte.timer--;
      M.aggiornaParticelle(particelle);
      if (fantasmaMorte.timer <= 0) {
        fantasmaMorte = null;
        timerRinascita = 24;
        ugo.invincibile = 95; ugo.vx = 0; ugo.vy = 0; ugo.scivolataTimer = 0; ugo.abbassato = false;
        M.creaScintille(particelle, ugo.x + 12, ugo.y + 15, '#ffffff', 18, 4.5);
        M.creaScintille(particelle, ugo.x + 12, ugo.y + 15, '#7bed9f', 12, 3.5);
        sys.suonoRinascita();
      }
      return;
    }

    if (timerRinascita > 0) timerRinascita--;

    M.muoviUgo(ugo, c, sys.suono, quotaTerra, false, Math.max(4, cameraX + 4), LUNGHEZZA_QUADRO - 28, particelle);

    var targetCam = Math.max(cameraX, ugo.x - canvas.width * 0.35);
    cameraX = Math.min(LUNGHEZZA_QUADRO - canvas.width, Math.max(0, targetCam));
    if (ugo.invincibile > 0) ugo.invincibile--;

    var hbX = ugo.x + 12;
    var hbY = ugo.abbassato ? ugo.y + 21 : ugo.y + 15;
    var hbR = ugo.abbassato ? 11 : 15;

    for (i = 0; i < poligoni.length; i++) {
      p = poligoni[i];
      if (p.preso) continue;
      // i poligoni mobili iniziano a muoversi solo quando entrano nello schermo
      if (!p.attivo && p.x < cameraX + canvas.width + 24) p.attivo = true;
      if (p.attivo) p.x += p.vx;
      p.angolo += 0.015;

      if (M.dist(hbX, hbY, p.x, p.y) < hbR + 11) {
        if (p.pari) {
          p.preso = true;
          punteggio += 10;
          M.creaScintille(particelle, p.x, p.y, '#7bed9f', 14);
          sys.suonoPari();
        } else if (ugo.invincibile === 0) {
          p.preso = true;
          vite = Math.max(0, vite - 1);
          mortiSubite++;
          M.creaScintille(particelle, p.x, p.y, '#ff4757', 18);
          sys.suonoDispari();
          if (vite <= 0) {
            statoQuadro = 'gameover'; timerEsultanza = 0;
            sys.suonoGameOver(); sys.musica(false);
          } else {
            fantasmaMorte = { x: ugo.x, y: ugo.y, dir: ugo.dir, timer: 42, durata: 42 };
            M.creaScintille(particelle, ugo.x + 12, ugo.y + 12, '#dfe6e9', 14, 3);
          }
          break;
        }
      }
    }

    if (ugo.x >= LUNGHEZZA_QUADRO - 60 && statoQuadro === 'gioco') {
      statoQuadro = 'vinto';
      timerEsultanza = 0;
      bonusPerfetto = punteggio >= punteggioMassimo && mortiSubite === 0;
      sys.suonoVittoria(bonusPerfetto); sys.musica(false);
    }
    M.aggiornaParticelle(particelle);
  }

  function disegna(ctx, canvas) {
    var i, p;
    ctx.fillStyle = '#a8d8ea';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.save();
    ctx.translate(-Math.round(cameraX), 0);
    M.disegnaScenario(ctx, simboliSfondo, cipressi, cameraX, canvas.width);
    M.disegnaTerreno(ctx, blocchiTerreno, cameraX, canvas.width, canvas.height);
    for (i = 0; i < poligoni.length; i++) {
      p = poligoni[i];
      if (p.preso || p.x < cameraX - 40 || p.x > cameraX + canvas.width + 40) continue;
      M.disegnaPoligono(ctx, p);
    }
    M.disegnaParticelle(ctx, particelle);
    M.disegnaUgoStato(ctx, ugo, fantasmaMorte, timerRinascita);
    ctx.restore();

    M.disegnaVite(ctx, vite);
    M.disegnaPunteggio(ctx, punteggio, canvas.width);
    if (statoQuadro === 'gameover') M.disegnaGameOver(ctx, canvas.width, canvas.height, punteggio, timerEsultanza > 50);
    else if (statoQuadro === 'vinto') M.disegnaVittoria(ctx, canvas.width, canvas.height, punteggio, bonusPerfetto, timerEsultanza > 50);
  }

  return { titolo: 'QUADRO 1', sottotitolo: 'I POLIGONI', inizializza: inizializza, aggiorna: aggiorna, disegna: disegna };
})();
