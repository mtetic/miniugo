/* QUADRO 02 - ES5 */
var Quadro02 = (function () {
  'use strict';
  var M = Motore;

  var LUNGHEZZA_QUADRO = 5200;
  var STOP_PUNTO_CAM_X = 760;
  var STOP_LANCE_CAM_X = 3380;
  var DUR_FERMO_PUNTO = 900;      // 15 secondi
  var DURATA_RACCOLTA = 195;
  var N_RETTE_INTRO = 10;
  var VEL_SCROLL = 1.4;           // velocita' dello scorrimento forzato
  var RAFFICA_DUR = 1200;         // 20 secondi di lance

  var fase = 'auto_inizio', timerFase = 0;
  var ugo = {}, cameraX = 0, vite = 4, punteggio = 0, punteggioIniziale = 0, mortiSubite = 0;
  var blocchiTerreno = [], cipressi = [], simboliSfondo = [], poligoni = [], particelle = [];
  var fantasmaMorte = null, timerRinascita = 0, timerEsultanza = 0;
  var statoQuadro = 'gioco', bonusPerfetto = false;

  var flashSchermo = 0, anelliEspansione = [], timerSpawn = 0;
  var puntoBoss = null, rettePunto = [], proiettiliPunto = [], angoliIntro = [], retteMostrate = 0;
  var coppiePunti = [], lance = [], lanceCadute = [], puntiRaccoglibili = [];
  var velCam = 0, testiFlut = [];
  var timerRaccolta = 0, timerSpawnCoppie = 0, indiceCoppia = 0;

  // intervalli (in frame) tra un poligono "volante" e l'altro, per fase. 0 = nessuno.
  var INTERVALLO_SPAWN = {
    auto_inizio: 200, punto_intro: 0, punto_spara_fermo: 210, punto_spara_scorri: 130,
    tratto_normale: 150, lance_intro: 0, lance_raffica: 150, lance_raccolta: 0, verso_fine: 150
  };

  function quotaTerra(x) {
    if ((x >= 720 && x <= 1320) || (x >= 3340 && x <= 3940)) return 224;
    var idx = Math.max(0, Math.floor(x / 40));
    var o1 = Math.sin(idx * 0.35) * 16, o2 = Math.cos(idx * 0.16) * 12;
    return Math.round((226 - Math.max(0, o1 + o2)) / 8) * 8;
  }

  function generaPoligonoArena(canvas, scala, fermo) {
    var lati = [3, 4, 5, 6][Math.floor(Math.random() * 4)];
    var daSinistra = fermo && Math.random() < 0.2;
    var x = daSinistra ? cameraX - 18 : cameraX + canvas.width + 18;
    var y = quotaTerra(x) - (18 + Math.random() * 90);
    var vx = (daSinistra ? 1 : -1) * (1.15 + Math.random() * 0.6) * scala;
    var vy = (Math.random() - 0.5) * 0.4;
    poligoni.push(M.nuovoPoligono(x, y, lati, vx, vy, true));
  }

  function costruisciMondo() {
    var x, i, t, yt, y;
    poligoni = [];
    blocchiTerreno = M.creaTerreno(LUNGHEZZA_QUADRO, quotaTerra);
    cipressi = []; simboliSfondo = [];
    for (x = 110; x < LUNGHEZZA_QUADRO - 120; x += 270) {
      cipressi.push({ x: x, yTerra: quotaTerra(x), scala: 0.8 + ((x / 270) % 3) * 0.12 });
    }
    for (x = 200; x < LUNGHEZZA_QUADRO - 200; x += 640) {
      simboliSfondo.push({ x: x, y: 38 + ((x / 640) % 2) * 16, scala: 1.15 });
    }
    // [x, lati, azione, vx]
    var tappe = [
      // inizio (schermo che scorre)
      [250, 4, 'terra'], [380, 3, 'terra'], [510, 6, 'salto'], [640, 5, 'mobile_alto', -1.1],
      // dopo il Punto fino alla zona delle lance (riempie il vuoto)
      [1130, 4, 'terra'], [1260, 3, 'mobile_alto', -1.1], [1390, 6, 'salto'],
      [1520, 4, 'terra'], [1690, 5, 'mobile_alto', -1.2], [1870, 6, 'salto'], [2040, 3, 'terra'],
      [2210, 4, 'mobile_prendi', -1.0], [2390, 5, 'mobile_basso', -1.25], [2570, 6, 'triplo'],
      [2760, 3, 'mobile_alto', -1.3], [2940, 4, 'doppio'], [3120, 6, 'mobile_prendi', -1.05],
      [3270, 5, 'terra'],
      // dopo le lance
      [3990, 4, 'terra'], [4070, 5, 'mobile_alto', -1.15],
      [4160, 4, 'terra'], [4360, 3, 'mobile_alto', -1.2], [4560, 6, 'salto'],
      [4780, 4, 'doppio'], [4980, 6, 'terra']
    ];
    for (i = 0; i < tappe.length; i++) {
      t = tappe[i];
      yt = quotaTerra(t[0]);
      y = yt - 16;
      if (t[2] === 'salto') y = yt - 46;
      if (t[2] === 'doppio') y = yt - 76;
      if (t[2] === 'triplo') y = yt - 114;
      if (t[2] === 'mobile_alto') y = yt - 24;
      if (t[2] === 'mobile_basso') y = yt - 14;
      if (t[2] === 'mobile_prendi') y = yt - 36;
      poligoni.push(M.nuovoPoligono(t[0], y, t[1], t[3] || 0, 0, false));
    }
    // poligoni in alto: solo col triplo salto (4 da prendere, 2 esche dispari)
    var alti = [[1450, 4], [2100, 6], [2650, 5], [3050, 4], [4300, 6], [4850, 3]];
    for (i = 0; i < alti.length; i++) {
      poligoni.push(M.nuovoPoligono(alti[i][0], Math.max(26, quotaTerra(alti[i][0]) - 200), alti[i][1], 0, 0, false));
    }
  }

  function inizializza(canvas, dati) {
    dati = dati || {};
    vite = typeof dati.vite === 'number' ? dati.vite : 4;
    punteggio = typeof dati.punteggio === 'number' ? dati.punteggio : 0;
    punteggioIniziale = punteggio;
    mortiSubite = 0;
    fase = 'auto_inizio'; timerFase = 0; cameraX = 0;
    particelle = []; fantasmaMorte = null; timerRinascita = 0; timerEsultanza = 0;
    statoQuadro = 'gioco'; bonusPerfetto = false;
    flashSchermo = 0; anelliEspansione = []; timerSpawn = 150;
    puntoBoss = null; rettePunto = []; proiettiliPunto = []; angoliIntro = []; retteMostrate = 0;
    coppiePunti = []; lance = []; lanceCadute = []; puntiRaccoglibili = [];
    timerRaccolta = 0; timerSpawnCoppie = 0; indiceCoppia = 0;
    velCam = 0; testiFlut = [];
    costruisciMondo();
    ugo = { x: 70, y: quotaTerra(70) - 30, vx: 0, vy: 0, dir: 1, saltiUsati: 0, passo: 0,
            abbassato: false, scivolataTimer: 0, invincibile: 0 };
  }

  function aggiornaEffetti() {
    var i, an;
    M.aggiornaParticelle(particelle);
    for (i = anelliEspansione.length - 1; i >= 0; i--) {
      an = anelliEspansione[i];
      an.raggio += an.velocita; an.vita--;
      if (an.vita <= 0) anelliEspansione.splice(i, 1);
    }
    if (flashSchermo > 0) flashSchermo--;
    for (i = testiFlut.length - 1; i >= 0; i--) {
      testiFlut[i].y -= 0.6; testiFlut[i].t--;
      if (testiFlut[i].t <= 0) testiFlut.splice(i, 1);
    }
  }

  function svuotaSchermo(canvas) {
    var i, p;
    for (i = poligoni.length - 1; i >= 0; i--) {
      p = poligoni[i];
      if (p.x > cameraX - 60 && p.x < cameraX + canvas.width + 60) {
        M.creaScintille(particelle, p.x, p.y, '#ffffff', 6, 3);
        poligoni.splice(i, 1);
      }
    }
  }

  function colpisciUgo(sys, xI, yI) {
    if (ugo.invincibile > 0 || fantasmaMorte || statoQuadro !== 'gioco') return;
    vite = Math.max(0, vite - 1);
    mortiSubite++;
    M.creaScintille(particelle, xI, yI, '#ff4757', 18);
    sys.suonoDispari();
    if (vite <= 0) {
      statoQuadro = 'gameover'; timerEsultanza = 0;
      sys.suonoGameOver(); sys.musica(false);
    } else {
      fantasmaMorte = { x: ugo.x, y: ugo.y, dir: ugo.dir, timer: 42, durata: 42 };
      M.creaScintille(particelle, ugo.x + 12, ugo.y + 12, '#dfe6e9', 14, 3);
    }
  }

  function generaCoppiaPunti(canvas, scenografica, miraUgo) {
    var mx = 55;
    var x1 = cameraX + mx + Math.random() * (canvas.width - mx * 2);
    var y1 = 34 + Math.random() * 76;
    var tx, ty;
    if (miraUgo) { tx = ugo.x + 12 + (Math.random() - 0.5) * 40; ty = ugo.y + 14; }
    else { tx = cameraX + 30 + Math.random() * (canvas.width - 60); ty = 140 + Math.random() * 80; }
    var ang = Math.atan2(ty - y1, tx - x1);
    var x2 = x1 + Math.cos(ang) * 28, y2 = y1 + Math.sin(ang) * 28;
    var dc = scenografica ? 46 : 24;
    coppiePunti.push({ x1: x1, y1: y1, x2: x2, y2: y2, ang: ang, timerCarica: dc, durataCarica: dc,
                       lanciaScoccata: false, scenografica: scenografica, impulso: scenografica ? 28 : 16 });
    var mxp = (x1 + x2) * 0.5, myp = (y1 + y2) * 0.5;
    if (scenografica) {
      flashSchermo = 12;
      anelliEspansione.push({ x: mxp, y: myp, raggio: 8, velocita: 4.5, vita: 28, colore: '#f5d742' },
                            { x: mxp, y: myp, raggio: 4, velocita: 3.2, vita: 24, colore: '#ff6b81' });
      M.creaScintille(particelle, x1, y1, '#f5d742', 32, 6.2);
      M.creaScintille(particelle, x2, y2, '#ff6b81', 32, 6.2);
      M.creaScintille(particelle, mxp, myp, '#ffffff', 20, 5.5);
    } else {
      M.creaScintille(particelle, mxp, myp, '#ffeaa7', 12, 4);
    }
  }

  function mescolaRette() {
    var a = [], i, j, tmp;
    for (i = 0; i < N_RETTE_INTRO; i++) a.push((i * Math.PI) / N_RETTE_INTRO + (Math.random() - 0.5) * 0.2);
    for (i = a.length - 1; i > 0; i--) {
      j = Math.floor(Math.random() * (i + 1));
      tmp = a[i]; a[i] = a[j]; a[j] = tmp;
    }
    return a;
  }

  function aggiorna(c, sys) {
    var canvas = sys.canvas, suono = sys.suono, i, j, p;

    if (statoQuadro !== 'gioco') {
      timerEsultanza++;
      if (statoQuadro === 'vinto') M.festa(ugo, quotaTerra, bonusPerfetto, timerEsultanza, cameraX, canvas, particelle);
      aggiornaEffetti();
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
      aggiornaEffetti();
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
    if (ugo.invincibile > 0) ugo.invincibile--;

    var comandiBloccati = false, schermoBloccato = false, forzato = false;

    /* ---------- MACCHINA A FASI ---------- */
    var scorre = (fase === 'auto_inizio' || fase === 'punto_spara_scorri' || fase === 'tratto_normale' || fase === 'verso_fine');
    if (scorre) velCam = Math.min(VEL_SCROLL, velCam + 0.05); else velCam = 0;   // partenza dolce

    if (fase === 'auto_inizio') {
      forzato = true;
      cameraX += velCam;
      if (cameraX >= STOP_PUNTO_CAM_X) {
        cameraX = STOP_PUNTO_CAM_X;
        fase = 'punto_intro'; timerFase = 0;
        svuotaSchermo(canvas);
        sys.musica(false);
        var px = cameraX + canvas.width * 0.5, py = 86;
        puntoBoss = { x: px, y: py, raggio: 7, catturato: false, timerSparo: 40, angRotazione: 0 };
        rettePunto = []; proiettiliPunto = [];
        angoliIntro = mescolaRette(); retteMostrate = 0;
        flashSchermo = 10;
        anelliEspansione.push({ x: px, y: py, raggio: 6, velocita: 3.8, vita: 32, colore: '#f5d742' },
                              { x: px, y: py, raggio: 2, velocita: 2.4, vita: 28, colore: '#ff4757' });
        M.creaScintille(particelle, px, py, '#f5d742', 26, 5.2);
        sys.suonoZarathustra();
      }
    } else if (fase === 'punto_intro') {
      comandiBloccati = true; schermoBloccato = true;
      timerFase++;
      puntoBoss.raggio = 7 + Math.sin(timerFase * 0.28) * 3.2;
      if (timerFase % 24 === 0 && timerFase < 130) {
        anelliEspansione.push({ x: puntoBoss.x, y: puntoBoss.y, raggio: 8, velocita: 2.6, vita: 24, colore: '#fff380' });
      }
      if (timerFase >= 40 && (timerFase - 40) % 9 === 0 && retteMostrate < N_RETTE_INTRO) {
        rettePunto.push({ ang: angoliIntro[retteMostrate], alpha: 0.95 });
        retteMostrate++;
        suono(340 + retteMostrate * 55, 0.08, 'sine', null, 0.08);
      }
      if (timerFase >= 175) {
        fase = 'punto_spara_fermo'; timerFase = 0;
        puntoBoss.timerSparo = 40;
        timerSpawn = 150;
        sys.musica(true);
      }
    } else if (fase === 'punto_spara_fermo') {
      schermoBloccato = true;
      timerFase++;
      if (timerFase >= DUR_FERMO_PUNTO) { fase = 'punto_spara_scorri'; timerFase = 0; timerSpawn = 90; }
    } else if (fase === 'punto_spara_scorri') {
      forzato = true;
      cameraX += velCam;
      if (puntoBoss.catturato || puntoBoss.x < cameraX - 40) { fase = 'tratto_normale'; timerFase = 0; timerSpawn = 100; }
    } else if (fase === 'tratto_normale') {
      forzato = true;
      cameraX += velCam;
      if (cameraX >= STOP_LANCE_CAM_X) {
        cameraX = STOP_LANCE_CAM_X;
        fase = 'lance_intro'; timerFase = 0;
        svuotaSchermo(canvas);
        sys.musica(false);
        coppiePunti = []; lance = []; lanceCadute = []; puntiRaccoglibili = [];
        indiceCoppia = 0;
        sys.suonoArenaLance();
        generaCoppiaPunti(canvas, true, true);
        indiceCoppia = 1;
      }
    } else if (fase === 'lance_intro') {
      schermoBloccato = true;
      timerFase++;
      if (timerFase % 14 === 0 && timerFase < 85) {
        var cf = ['#f5d742', '#ff6b81', '#70a1ff', '#7bed9f'];
        M.creaScintille(particelle, cameraX + 60 + Math.random() * (canvas.width - 120), 35 + Math.random() * 80,
                        cf[Math.floor(Math.random() * cf.length)], 20, 5);
      }
      if (timerFase >= 85) {
        fase = 'lance_raffica'; timerFase = 0;
        timerSpawnCoppie = 22; timerSpawn = 100;
        sys.musica(true);
      }
    } else if (fase === 'lance_raffica') {
      schermoBloccato = true;
      timerFase++;
      timerSpawnCoppie--;
      // coppie senza pause fino a ~1.8s dalla fine; alternanza: Ugo / a caso
      if (timerSpawnCoppie <= 0 && timerFase < RAFFICA_DUR - 110) {
        generaCoppiaPunti(canvas, false, indiceCoppia % 2 === 0);
        indiceCoppia++;
        timerSpawnCoppie = Math.max(48, 80 - indiceCoppia * 3);
      }
      if (timerFase >= RAFFICA_DUR) {
        fase = 'lance_raccolta';
        for (i = 0; i < coppiePunti.length; i++) {
          var cp0 = coppiePunti[i];
          var base = [{ x: cp0.x1, y: cp0.y1 }, { x: cp0.x2, y: cp0.y2 }];
          for (j = 0; j < 2; j++) {
            puntiRaccoglibili.push({ x: base[j].x, y: base[j].y, vx: (Math.random() - 0.5) * 1.4, vy: 0, rimbalzi: 0, preso: false });
          }
        }
        coppiePunti = []; lance = [];
        timerRaccolta = DURATA_RACCOLTA;
        suono(660, 0.14, 'triangle', 880);
      }
    } else if (fase === 'lance_raccolta') {
      schermoBloccato = true;
      timerRaccolta--;
      var tutti = true;
      for (i = 0; i < puntiRaccoglibili.length; i++) { if (!puntiRaccoglibili[i].preso) { tutti = false; break; } }
      if (tutti || timerRaccolta <= 0) {
        puntiRaccoglibili = [];
        fase = 'verso_fine'; timerSpawn = 120;
      }
    } else if (fase === 'verso_fine') {
      cameraX = Math.min(LUNGHEZZA_QUADRO - canvas.width, cameraX + velCam);
      forzato = cameraX < LUNGHEZZA_QUADRO - canvas.width - 0.01;
    }

    /* ---------- POLIGONI VOLANTI (flusso regolare) ---------- */
    var iv = INTERVALLO_SPAWN[fase] || 0;
    if (iv > 0) {
      timerSpawn--;
      if (timerSpawn <= 0) {
        generaPoligonoArena(canvas, fase === 'lance_raffica' ? 1.15 : 1.0, schermoBloccato);
        timerSpawn = iv;
      }
    }

    /* ---------- MOVIMENTO UGO ---------- */
    var minX = cameraX + 6;
    var maxX = (schermoBloccato || forzato) ? cameraX + canvas.width - 28 : LUNGHEZZA_QUADRO - 28;
    M.muoviUgo(ugo, c, suono, quotaTerra, comandiBloccati, minX, maxX, particelle);

    var hbX = ugo.x + 12;
    var hbY = ugo.abbassato ? ugo.y + 21 : ugo.y + 15;
    var hbR = ugo.abbassato ? 11 : 15;

    /* ---------- PUNTO CHE SPARA ---------- */
    if (puntoBoss && !puntoBoss.catturato) {
      if (fase !== 'punto_intro') {
        for (i = rettePunto.length - 1; i >= 0; i--) {
          rettePunto[i].alpha -= 0.04;
          if (rettePunto[i].alpha <= 0) rettePunto.splice(i, 1);
        }
      }
      if (fase === 'punto_spara_fermo' || fase === 'punto_spara_scorri') {
        puntoBoss.timerSparo--;
        if (puntoBoss.timerSparo <= 0) {
          var ang = 0.15 + Math.random() * (Math.PI - 0.3);   // solo verso il basso
          rettePunto.push({ ang: ang, alpha: 0.95 });
          var vc = 3.6, cs = Math.cos(ang) * vc, sn = Math.sin(ang) * vc;
          proiettiliPunto.push({ x: puntoBoss.x, y: puntoBoss.y, vx: cs, vy: sn, deco: false });
          proiettiliPunto.push({ x: puntoBoss.x, y: puntoBoss.y, vx: -cs, vy: -sn, deco: true }); // scenografico, verso l'alto
          suono(560, 0.075, 'square', 230, 0.085);
          puntoBoss.timerSparo = 17;
        }
      }
      if (fase === 'punto_spara_scorri' && M.dist(hbX, hbY, puntoBoss.x, puntoBoss.y) < hbR + 10) {
        puntoBoss.catturato = true;
        vite += 3;
        testiFlut.push({ x: puntoBoss.x, y: puntoBoss.y, t: 70, s: '+3 VITE!' });
        punteggio += 30;
        flashSchermo = 8;
        M.creaScintille(particelle, puntoBoss.x, puntoBoss.y, '#f5d742', 28, 5.5);
        M.creaScintille(particelle, puntoBoss.x, puntoBoss.y, '#7bed9f', 20, 4.5);
        sys.suonoViteExtra();
      }
    }

    for (i = proiettiliPunto.length - 1; i >= 0; i--) {
      var pr = proiettiliPunto[i];
      pr.x += pr.vx; pr.y += pr.vy;
      var ytPr = quotaTerra(pr.x);
      if (pr.y >= ytPr || pr.y < -30 || pr.x < cameraX - 30 || pr.x > cameraX + canvas.width + 30) {
        M.creaScintille(particelle, pr.x, Math.max(-20, Math.min(pr.y, ytPr)), '#ffeaa7', 5, 2.5);
        proiettiliPunto.splice(i, 1);
        continue;
      }
      if (!pr.deco && M.dist(hbX, hbY, pr.x, pr.y) < hbR + 4) {
        proiettiliPunto.splice(i, 1);
        colpisciUgo(sys, pr.x, pr.y);
      }
    }

    /* ---------- COPPIE DI PUNTI E LANCE ---------- */
    for (i = 0; i < coppiePunti.length; i++) {
      var cp = coppiePunti[i];
      if (cp.impulso > 0) cp.impulso--;
      if (!cp.lanciaScoccata) {
        cp.timerCarica--;
        if (cp.timerCarica <= 0) {
          cp.lanciaScoccata = true;
          var vl = cp.scenografica ? 5.6 : 6.4;
          lance.push({ x: cp.x2, y: cp.y2, vx: Math.cos(cp.ang) * vl, vy: Math.sin(cp.ang) * vl, ang: cp.ang, lunghezza: 66 });
          sys.suonoLanciaScagliata();
        }
      }
    }

    for (i = lance.length - 1; i >= 0; i--) {
      var l = lance[i];
      l.x += l.vx; l.y += l.vy;
      var hl = l.lunghezza * 0.5;
      var puX = l.x + Math.cos(l.ang) * hl, puY = l.y + Math.sin(l.ang) * hl;
      var coX = l.x - Math.cos(l.ang) * hl, coY = l.y - Math.sin(l.ang) * hl;
      var colpisce = M.dist(hbX, hbY, l.x, l.y) < hbR + 6 || M.dist(hbX, hbY, puX, puY) < hbR + 5 ||
                     M.dist(hbX, hbY, coX, coY) < hbR + 5;
      if (colpisce) {
        lanceCadute.push({ x: l.x, y: l.y, vx: (Math.random() - 0.5) * 1.2, vy: 1.5, ang: l.ang, lunghezza: l.lunghezza, vita: 28 });
        lance.splice(i, 1);
        colpisciUgo(sys, l.x, l.y);
        continue;
      }
      if (l.x < cameraX - 100 || l.x > cameraX + canvas.width + 100 || l.y > canvas.height + 60 || l.y < -100) {
        lance.splice(i, 1);
      }
    }

    for (i = lanceCadute.length - 1; i >= 0; i--) {
      var lc = lanceCadute[i];
      lc.vy += 0.35; lc.x += lc.vx; lc.y += lc.vy; lc.ang += 0.12;
      var ytLc = quotaTerra(lc.x);
      if (lc.y >= ytLc - 3) { lc.y = ytLc - 3; lc.vy = 0; lc.vx = 0; }
      lc.vita--;
      if (lc.vita <= 0) lanceCadute.splice(i, 1);
    }

    for (i = 0; i < puntiRaccoglibili.length; i++) {
      var pc = puntiRaccoglibili[i];
      if (pc.preso) continue;
      pc.vy += M.GRAVITA; pc.x += pc.vx; pc.y += pc.vy;
      if (pc.x < cameraX + 12) pc.x = cameraX + 12;
      if (pc.x > cameraX + canvas.width - 12) pc.x = cameraX + canvas.width - 12;
      var ytP = quotaTerra(pc.x);
      if (pc.y >= ytP - 7) {
        pc.y = ytP - 7;
        if (pc.rimbalzi < 2) { pc.rimbalzi++; pc.vy = pc.rimbalzi === 1 ? -4.2 : -2.3; }
        else { pc.vy = 0; pc.vx = 0; }
      }
      if (M.dist(hbX, hbY, pc.x, pc.y) < hbR + 9) {
        pc.preso = true;
        punteggio += 10;
        M.creaScintille(particelle, pc.x, pc.y, '#f5d742', 12);
        sys.suonoPari();
      }
    }

    /* ---------- POLIGONI ---------- */
    for (i = poligoni.length - 1; i >= 0; i--) {
      p = poligoni[i];
      // i poligoni partono solo quando entrano nello schermo (prima venivano cancellati o spariti)
      if (!p.attivo && p.x < cameraX + canvas.width + 24) p.attivo = true;
      if (p.attivo) { p.x += p.vx; p.y += p.vy; }
      p.angolo += 0.015;
      if (p.attivo && ((p.vx < 0 && p.x < cameraX - 60) || (p.vx > 0 && p.x > cameraX + canvas.width + 60))) {
        poligoni.splice(i, 1);
        continue;
      }
      if (M.dist(hbX, hbY, p.x, p.y) < hbR + 11) {
        if (p.pari) {
          punteggio += 10;
          M.creaScintille(particelle, p.x, p.y, '#7bed9f', 14);
          sys.suonoPari();
          poligoni.splice(i, 1);
        } else if (ugo.invincibile === 0 && !fantasmaMorte) {
          var px2 = p.x, py2 = p.y;
          poligoni.splice(i, 1);
          colpisciUgo(sys, px2, py2);
        }
      }
    }

    if (ugo.x >= LUNGHEZZA_QUADRO - 60 && statoQuadro === 'gioco') {
      statoQuadro = 'vinto';
      timerEsultanza = 0;
      bonusPerfetto = mortiSubite === 0 && punteggio > punteggioIniziale;
      sys.suonoVittoria(bonusPerfetto); sys.musica(false);
    }

    aggiornaEffetti();
  }

  function cerchio(ctx, x, y, r, fill, stroke, lw) {
    ctx.beginPath();
    ctx.arc(Math.round(x), Math.round(y), r, 0, Math.PI * 2);
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.lineWidth = lw || 2; ctx.strokeStyle = stroke; ctx.stroke(); }
  }

  function disegna(ctx, canvas) {
    var i, p, r, cp, l, lc, pr, an;
    ctx.fillStyle = '#9ecae1';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.save();
    ctx.translate(-Math.round(cameraX), 0);
    M.disegnaScenario(ctx, simboliSfondo, cipressi, cameraX, canvas.width);
    M.disegnaTerreno(ctx, blocchiTerreno, cameraX, canvas.width, canvas.height);

    for (i = 0; i < anelliEspansione.length; i++) {
      an = anelliEspansione[i];
      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, an.vita / 28));
      cerchio(ctx, an.x, an.y, an.raggio, null, an.colore, 2.5);
      ctx.restore();
    }

    if (puntoBoss && !puntoBoss.catturato) {
      for (i = 0; i < rettePunto.length; i++) {
        r = rettePunto[i];
        ctx.save();
        ctx.strokeStyle = 'rgba(255, 243, 128, ' + Math.max(0, r.alpha) + ')';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(puntoBoss.x - Math.cos(r.ang) * 600, puntoBoss.y - Math.sin(r.ang) * 600);
        ctx.lineTo(puntoBoss.x + Math.cos(r.ang) * 600, puntoBoss.y + Math.sin(r.ang) * 600);
        ctx.stroke();
        ctx.restore();
      }
      cerchio(ctx, puntoBoss.x, puntoBoss.y, puntoBoss.raggio + 7, 'rgba(245, 215, 66, 0.32)');
      cerchio(ctx, puntoBoss.x, puntoBoss.y, puntoBoss.raggio, '#ff4757', '#1b2b1d', 2);
    }

    for (i = 0; i < proiettiliPunto.length; i++) {
      pr = proiettiliPunto[i];
      cerchio(ctx, pr.x, pr.y, 4, '#ff4757', '#ffffff', 1);
    }

    for (i = 0; i < coppiePunti.length; i++) {
      cp = coppiePunti[i];
      ctx.save();
      if (!cp.lanciaScoccata) {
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

    for (i = 0; i < lance.length; i++) {
      l = lance[i];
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

    for (i = 0; i < lanceCadute.length; i++) {
      lc = lanceCadute[i];
      ctx.save();
      ctx.globalAlpha = Math.max(0, lc.vita / 28);
      ctx.translate(Math.round(lc.x), Math.round(lc.y));
      ctx.rotate(lc.ang);
      ctx.strokeStyle = '#ff4757'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(-lc.lunghezza * 0.4, 0); ctx.lineTo(lc.lunghezza * 0.4, 0); ctx.stroke();
      ctx.restore();
    }

    for (i = 0; i < puntiRaccoglibili.length; i++) {
      if (puntiRaccoglibili[i].preso) continue;
      cerchio(ctx, puntiRaccoglibili[i].x, puntiRaccoglibili[i].y, 6, '#f5d742', '#1b2b1d', 2);
    }

    for (i = 0; i < poligoni.length; i++) {
      p = poligoni[i];
      if (p.x < cameraX - 40 || p.x > cameraX + canvas.width + 40) continue;
      M.disegnaPoligono(ctx, p);
    }

    M.disegnaParticelle(ctx, particelle);
    M.disegnaUgoStato(ctx, ugo, fantasmaMorte, timerRinascita);
    for (i = 0; i < testiFlut.length; i++) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, testiFlut[i].t / 25);
      ctx.textAlign = 'center';
      ctx.font = 'bold 14px monospace';
      ctx.fillStyle = '#1b2b1d'; ctx.fillText(testiFlut[i].s, Math.round(testiFlut[i].x) + 1, Math.round(testiFlut[i].y) + 1);
      ctx.fillStyle = '#7bed9f'; ctx.fillText(testiFlut[i].s, Math.round(testiFlut[i].x), Math.round(testiFlut[i].y));
      ctx.restore();
    }
    ctx.restore();

    if (flashSchermo > 0) {
      ctx.fillStyle = 'rgba(255, 250, 210, ' + ((flashSchermo / 12) * 0.35) + ')';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }

    M.disegnaVite(ctx, vite);
    M.disegnaPunteggio(ctx, punteggio, canvas.width);

    if (fase === 'lance_raccolta') {
      var perc = Math.max(0, timerRaccolta / DURATA_RACCOLTA);
      var barW = 140, barX = (canvas.width - barW) / 2;
      ctx.fillStyle = '#1b2b1d'; ctx.fillRect(barX - 2, 10, barW + 4, 10);
      ctx.fillStyle = perc < 0.3 ? '#ff4757' : '#f5d742';
      ctx.fillRect(barX, 12, Math.round(barW * perc), 6);
    }

    if (statoQuadro === 'gameover') M.disegnaGameOver(ctx, canvas.width, canvas.height, punteggio, timerEsultanza > 50);
    else if (statoQuadro === 'vinto') M.disegnaVittoria(ctx, canvas.width, canvas.height, punteggio, bonusPerfetto, timerEsultanza > 50);
  }

  return { titolo: 'QUADRO 2', sottotitolo: 'IL PUNTO', inizializza: inizializza, aggiorna: aggiorna, disegna: disegna };
})();
