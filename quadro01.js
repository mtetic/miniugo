const Quadro01 = (() => {
  const GRAVITA = 0.42;
  const SPINTA_SALTO = -7.6;
  const LUNGHEZZA_QUADRO = 6200;

  let ugo = {};
  let cameraX = 0;
  let vite = 4;
  let punteggio = 0;
  let punteggioMassimo = 0;
  let mortiSubite = 0;
  let blocchiTerreno = [];
  let cipressi = [];
  let simboliSfondo = [];
  let poligoni = [];
  let particelle = [];
  let fantasmaMorte = null;
  let timerRinascita = 0;
  let timerEsultanza = 0;
  let statoQuadro = 'gioco'; // 'gioco' | 'vinto' | 'gameover'
  let bonusPerfetto = false; // Predisposto per futuro potenziamento

  function quotaTerra(x) {
    const step = 40;
    const idx = Math.max(0, Math.floor(x / step));
    const onda1 = Math.sin(idx * 0.45) * 20;
    const onda2 = Math.cos(idx * 0.18) * 14;
    const grezzo = 226 - Math.max(0, onda1 + onda2);
    return Math.round(grezzo / 8) * 8;
  }

  function creaVertici(lati) {
    const raggio = 14;
    if (lati === 4) {
      const varianti = [
        [[-12, -12], [12, -12], [12, 12], [-12, 12]],
        [[-16, -9], [16, -9], [16, 9], [-16, 9]],
        [[0, -15], [12, 0], [0, 15], [-12, 0]],
        [[-10, -10], [16, -10], [10, 10], [-16, 10]],
        [[-8, -10], [8, -10], [16, 10], [-16, 10]],
        [[-14, -8], [10, -14], [15, 11], [-9, 13]]
      ];
      return varianti[Math.floor(Math.random() * varianti.length)];
    }
    const irregolare = Math.random() < 0.5;
    const rot0 = Math.random() * Math.PI * 2;
    const vertici = [];
    for (let i = 0; i < lati; i++) {
      const ang = rot0 + (i * 2 * Math.PI) / lati + (irregolare ? (Math.random() - 0.5) * 0.25 : 0);
      const r = raggio * (irregolare ? 0.75 + Math.random() * 0.45 : 1);
      vertici.push([Math.cos(ang) * r, Math.sin(ang) * r]);
    }
    return vertici;
  }

  function aggiungiPoligono({ x, y, lati, tipoAzione, vx = 0, quotaAlta = false }) {
    const colori = ['#e67e22', '#3498db', '#9b59b6', '#f1c40f', '#1abc9c', '#e84393'];
    const pari = lati % 2 === 0;
    if (pari) punteggioMassimo += 10;
    poligoni.push({
      x,
      y,
      vx,
      lati,
      pari,
      tipoAzione,
      quotaAlta,
      vertici: creaVertici(lati),
      colore: colori[Math.floor(Math.random() * colori.length)],
      preso: false,
      angolo: 0
    });
  }

  function costruisciMondo() {
    blocchiTerreno = [];
    cipressi = [];
    simboliSfondo = [];
    poligoni = [];
    punteggioMassimo = 0;

    for (let x = 0; x < LUNGHEZZA_QUADRO; x += 16) {
      blocchiTerreno.push({ x, y: quotaTerra(x), w: 16 });
    }

    for (let x = 90; x < LUNGHEZZA_QUADRO - 120; x += 250) {
      const yt = quotaTerra(x);
      cipressi.push({ x, yTerra: yt, scala: 0.75 + ((x / 250) % 3) * 0.15 });
    }

    // Simboli grandi sullo sfondo (radice quadrata di M capovolta alla 2)
    for (let x = 220; x < LUNGHEZZA_QUADRO - 200; x += 680) {
      simboliSfondo.push({ x, y: 42 + ((x / 680) % 2) * 18, scala: 1.15 });
    }

    const tappe = [
      // Primi passi + prima scivolata sotto ostacolo mobile alto
      { x: 260, lati: 4, azione: 'prendi_terra' },
      { x: 390, lati: 3, azione: 'evita_salto' },
      { x: 520, lati: 6, azione: 'prendi_salto' },
      { x: 670, lati: 5, azione: 'mobile_schiva', vx: -1.15, quotaAlta: true },
      { x: 830, lati: 4, azione: 'prendi_doppio' },

      // Primo poligono raggiungibile solo col TRIPLO SALTO (quota -114)
      { x: 1010, lati: 6, azione: 'prendi_triplo' },
      { x: 1170, lati: 3, azione: 'mobile_schiva', vx: -1.2, quotaAlta: false },

      // Primo poligono MOBILE DA PRENDERE (pari, 1 di 3)
      { x: 1360, lati: 4, azione: 'mobile_prendi', vx: -0.95, quotaAlta: false },
      { x: 1520, lati: 5, azione: 'mobile_schiva', vx: -1.25, quotaAlta: true },
      { x: 1690, lati: 6, azione: 'prendi_terra' },
      { x: 1840, lati: 3, azione: 'evita_salto' },
      { x: 1905, lati: 4, azione: 'prendi_doppio' },

      // Secondo poligono da TRIPLO SALTO
      { x: 2110, lati: 4, azione: 'prendi_triplo' },
      { x: 2290, lati: 5, azione: 'mobile_schiva', vx: -1.25, quotaAlta: true },
      { x: 2460, lati: 6, azione: 'prendi_salto' },
      { x: 2630, lati: 3, azione: 'mobile_schiva', vx: -1.3, quotaAlta: false },

      // ESCA IN NEGATIVO in quota da triplo salto (5 lati: da evitare!)
      { x: 2840, lati: 5, azione: 'esca_triplo' },
      { x: 3020, lati: 4, azione: 'prendi_terra' },

      // Secondo poligono MOBILE DA PRENDERE (pari, 2 di 3)
      { x: 3230, lati: 6, azione: 'mobile_prendi', vx: -1.0, quotaAlta: true },
      { x: 3400, lati: 3, azione: 'evita_salto' },
      { x: 3560, lati: 5, azione: 'mobile_schiva', vx: -1.3, quotaAlta: true },
      { x: 3730, lati: 4, azione: 'prendi_doppio' },

      // Terzo poligono da TRIPLO SALTO
      { x: 3940, lati: 6, azione: 'prendi_triplo' },
      { x: 4130, lati: 3, azione: 'mobile_schiva', vx: -1.35, quotaAlta: true },
      { x: 4310, lati: 4, azione: 'prendi_terra' },
      { x: 4470, lati: 5, azione: 'evita_salto' },
      { x: 4535, lati: 6, azione: 'prendi_doppio' },

      // Terzo poligono MOBILE DA PRENDERE (pari, 3 di 3)
      { x: 4760, lati: 4, azione: 'mobile_prendi', vx: -1.05, quotaAlta: false },
      { x: 4950, lati: 3, azione: 'mobile_schiva', vx: -1.35, quotaAlta: true },
      { x: 5140, lati: 6, azione: 'prendi_salto' },
      { x: 5320, lati: 5, azione: 'mobile_schiva', vx: -1.3, quotaAlta: false },
      { x: 5510, lati: 4, azione: 'prendi_doppio' },
      { x: 5690, lati: 3, azione: 'evita_salto' },
      { x: 5860, lati: 6, azione: 'prendi_salto' },
      { x: 6010, lati: 4, azione: 'prendi_terra' }
    ];

    for (const t of tappe) {
      const yt = quotaTerra(t.x);
      let y = yt - 16;
      if (t.azione === 'prendi_salto') y = yt - 46;
      if (t.azione === 'prendi_doppio') y = yt - 76;
      if (t.azione === 'prendi_triplo' || t.azione === 'esca_triplo') y = yt - 114;
      if (t.azione === 'mobile_schiva') y = t.quotaAlta ? yt - 24 : yt - 14;
      if (t.azione === 'mobile_prendi') y = t.quotaAlta ? yt - 38 : yt - 16;

      aggiungiPoligono({
        x: t.x,
        y,
        lati: t.lati,
        tipoAzione: t.azione,
        vx: t.vx || 0,
        quotaAlta: !!t.quotaAlta
      });
    }
  }

  function inizializza(canvas) {
    vite = 4;
    punteggio = 0;
    mortiSubite = 0;
    cameraX = 0;
    particelle = [];
    fantasmaMorte = null;
    timerRinascita = 0;
    timerEsultanza = 0;
    statoQuadro = 'gioco';
    bonusPerfetto = false;
    costruisciMondo();
    const y0 = quotaTerra(60);
    ugo = {
      x: 60,
      y: y0 - 30,
      vx: 0,
      vy: 0,
      dir: 1,
      saltiUsati: 0,
      passo: 0,
      abbassato: false,
      scivolataTimer: 0,
      invincibile: 0
    };
  }

  function creaScintille(x, y, colore, n, velocita = 4) {
    for (let i = 0; i < n; i++) {
      particelle.push({
        x,
        y,
        vx: (Math.random() - 0.5) * velocita,
        vy: (Math.random() - 0.5) * velocita,
        vita: 24 + Math.floor(Math.random() * 12),
        colore
      });
    }
  }

  function aggiornaParticelle() {
    for (let i = particelle.length - 1; i >= 0; i--) {
      const pt = particelle[i];
      pt.x += pt.vx;
      pt.y += pt.vy;
      pt.vita--;
      if (pt.vita <= 0) particelle.splice(i, 1);
    }
  }

  function aggiorna(comandi, sys) {
    const { sx, dx, giu, corsa, saltoAppenaPremuto } = comandi;
    const { suono, suonoPari, suonoDispari, suonoRinascita, suonoVittoria, canvas } = sys;

    // Gestione schermate finali (Vittoria o Game Over)
    if (statoQuadro !== 'gioco') {
      if (statoQuadro === 'vinto') {
        timerEsultanza++;
        // Saltelli di esultanza di Ugo sul posto
        const ytFine = quotaTerra(ugo.x + 12);
        ugo.vy += GRAVITA;
        ugo.y += ugo.vy;
        if (ugo.y >= ytFine - 30) {
          ugo.y = ytFine - 30;
          ugo.vy = bonusPerfetto ? -5.6 : -3.8;
        }
        // Scintille festive periodiche
        const intervallo = bonusPerfetto ? 14 : 34;
        if (timerEsultanza % intervallo === 0) {
          const coloriFesta = ['#f5d742', '#7bed9f', '#ff6b81', '#70a1ff', '#ffffff'];
          const c = coloriFesta[Math.floor(Math.random() * coloriFesta.length)];
          creaScintille(
            cameraX + 60 + Math.random() * (canvas.width - 120),
            40 + Math.random() * 90,
            c,
            bonusPerfetto ? 18 : 8,
            bonusPerfetto ? 5 : 3
          );
        }
      }
      aggiornaParticelle();

      if (saltoAppenaPremuto || corsa) {
        inizializza(canvas);
      }
      return;
    }

    // Animazione "spirito vola via" quando perdi una vita (ma hai ancora scorte)
    if (fantasmaMorte) {
      fantasmaMorte.y -= 1.35;
      fantasmaMorte.x += Math.sin(fantasmaMorte.timer * 0.25) * 0.6;
      fantasmaMorte.timer--;
      aggiornaParticelle();

      if (fantasmaMorte.timer <= 0) {
        fantasmaMorte = null;
        timerRinascita = 24;
        ugo.invincibile = 95;
        ugo.vx = 0;
        ugo.vy = 0;
        ugo.scivolataTimer = 0;
        ugo.abbassato = false;
        creaScintille(ugo.x + 12, ugo.y + 15, '#ffffff', 18, 4.5);
        creaScintille(ugo.x + 12, ugo.y + 15, '#7bed9f', 12, 3.5);
        suonoRinascita();
      }
      return;
    }

    if (timerRinascita > 0) timerRinascita--;

    const ytCorrente = quotaTerra(ugo.x + 12);
    const aTerra = ugo.y >= ytCorrente - 30;

    // Avvio scivolata: se Ugo sta correndo a terra e si preme GIU
    if (aTerra && giu && corsa && ugo.scivolataTimer === 0 && (dx || sx || Math.abs(ugo.vx) > 2.3)) {
      const dirScivolata = dx && !sx ? 1 : sx && !dx ? -1 : ugo.dir;
      ugo.dir = dirScivolata;
      ugo.vx = dirScivolata * 4.5;
      ugo.scivolataTimer = 26;
      ugo.abbassato = true;
      suono(210, 0.09, 'triangle', 130);
    }

    if (ugo.scivolataTimer > 0) {
      ugo.scivolataTimer--;
      ugo.abbassato = true;
      ugo.vx *= 0.93; // Attrito progressivo della scivolata
      if (ugo.scivolataTimer % 4 === 0) {
        particelle.push({
          x: ugo.x + (ugo.dir > 0 ? 4 : 20),
          y: ugo.y + 27,
          vx: -ugo.dir * (0.6 + Math.random()),
          vy: -0.4 - Math.random() * 0.6,
          vita: 14,
          colore: '#d2b48c'
        });
      }
      if (!aTerra || Math.abs(ugo.vx) < 0.7) {
        ugo.scivolataTimer = 0;
      }
    } else {
      ugo.abbassato = !!(giu && aTerra);
      const velMax = corsa ? 3.4 : 2.0;
      if (dx && !sx) {
        ugo.vx = ugo.abbassato ? velMax * 0.45 : velMax;
        ugo.dir = 1;
        ugo.passo += corsa ? 1.5 : 1;
      } else if (sx && !dx) {
        ugo.vx = ugo.abbassato ? -velMax * 0.45 : -velMax;
        ugo.dir = -1;
        ugo.passo += corsa ? 1.5 : 1;
      } else {
        ugo.vx = 0;
        ugo.passo = 0;
      }
    }

    // Triplo salto (interrompe anche un'eventuale scivolata)
    if (saltoAppenaPremuto && ugo.saltiUsati < 3) {
      ugo.abbassato = false;
      ugo.scivolataTimer = 0;
      ugo.vy = SPINTA_SALTO;
      ugo.saltiUsati++;
      const freqSalti = [330, 490, 660];
      suono(freqSalti[ugo.saltiUsati - 1], 0.12);
    }

    ugo.x += ugo.vx;
    ugo.vy += GRAVITA;
    ugo.y += ugo.vy;

    const limiteSx = Math.max(4, cameraX + 4);
    if (ugo.x < limiteSx) ugo.x = limiteSx;
    if (ugo.x > LUNGHEZZA_QUADRO - 28) ugo.x = LUNGHEZZA_QUADRO - 28;

    const ytNuovo = quotaTerra(ugo.x + 12);
    if (ugo.y >= ytNuovo - 30) {
      ugo.y = ytNuovo - 30;
      ugo.vy = 0;
      ugo.saltiUsati = 0;
    }

    const targetCam = Math.max(cameraX, ugo.x - canvas.width * 0.35);
    cameraX = Math.min(LUNGHEZZA_QUADRO - canvas.width, Math.max(0, targetCam));

    if (ugo.invincibile > 0) ugo.invincibile--;

    const hbX = ugo.x + 12;
    const hbY = ugo.abbassato ? ugo.y + 21 : ugo.y + 15;
    const hbRaggio = ugo.abbassato ? 11 : 15;

    for (const p of poligoni) {
      if (p.preso) continue;
      p.x += p.vx;
      p.angolo += 0.015;

      const dist = Math.hypot(hbX - p.x, hbY - p.y);
      if (dist < hbRaggio + 11) {
        if (p.pari) {
          p.preso = true;
          punteggio += 10;
          creaScintille(p.x, p.y, '#7bed9f', 14);
          suonoPari();
        } else if (ugo.invincibile === 0) {
          p.preso = true;
          vite = Math.max(0, vite - 1);
          mortiSubite++;
          creaScintille(p.x, p.y, '#ff4757', 18);
          suonoDispari();

          if (vite <= 0) {
            statoQuadro = 'gameover';
          } else {
            // Attiva lo spirito che diventa trasparente e vola via prima di rinascere
            fantasmaMorte = {
              x: ugo.x,
              y: ugo.y,
              dir: ugo.dir,
              timer: 42,
              durata: 42
            };
            creaScintille(ugo.x + 12, ugo.y + 12, '#dfe6e9', 14, 3);
            break;
          }
        }
      }
    }

    if (ugo.x >= LUNGHEZZA_QUADRO - 60 && statoQuadro === 'gioco') {
      statoQuadro = 'vinto';
      timerEsultanza = 0;
      bonusPerfetto = punteggio >= punteggioMassimo && mortiSubite === 0;
      suonoVittoria(bonusPerfetto);
    }

    aggiornaParticelle();
  }

  function disegna(ctx, tools) {
    const {
      disegnaUgo,
      disegnaCipresso,
      disegnaSimboloSfondo,
      disegnaVite,
      disegnaPunteggio,
      disegnaGameOver,
      disegnaVittoria,
      canvas
    } = tools;

    ctx.fillStyle = '#a8d8ea';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.save();
    ctx.translate(-Math.round(cameraX), 0);

    // Simboli matematici grandi sullo sfondo
    for (const s of simboliSfondo) {
      if (s.x < cameraX - 160 || s.x > cameraX + canvas.width + 160) continue;
      disegnaSimboloSfondo(ctx, s.x, s.y, s.scala);
    }

    for (const c of cipressi) {
      if (c.x < cameraX - 80 || c.x > cameraX + canvas.width + 80) continue;
      disegnaCipresso(ctx, c.x, c.yTerra, c.scala);
    }

    for (const b of blocchiTerreno) {
      if (b.x + b.w < cameraX - 16 || b.x > cameraX + canvas.width + 16) continue;
      ctx.fillStyle = '#6e4726';
      ctx.fillRect(b.x, b.y + 6, b.w, canvas.height - b.y);
      ctx.fillStyle = '#4a934a';
      ctx.fillRect(b.x, b.y, b.w, 6);
      ctx.fillStyle = '#1b2b1d';
      ctx.fillRect(b.x, b.y, b.w, 1);
    }

    for (const p of poligoni) {
      if (p.preso) continue;
      if (p.x < cameraX - 40 || p.x > cameraX + canvas.width + 40) continue;
      ctx.save();
      ctx.translate(Math.round(p.x), Math.round(p.y));
      ctx.rotate(p.angolo);
      ctx.beginPath();
      p.vertici.forEach(([vx, vy], idx) => {
        if (idx === 0) ctx.moveTo(vx, vy);
        else ctx.lineTo(vx, vy);
      });
      ctx.closePath();
      ctx.fillStyle = p.colore;
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#141c1f';
      ctx.stroke();
      ctx.restore();
    }

    for (const pt of particelle) {
      ctx.fillStyle = pt.colore;
      ctx.fillRect(Math.round(pt.x), Math.round(pt.y), 3, 3);
    }

    if (fantasmaMorte) {
      // Spirito di Ugo che diventa sempre più trasparente salendo
      const alpha = (fantasmaMorte.timer / fantasmaMorte.durata) * 0.72;
      disegnaUgo(ctx, fantasmaMorte.x, fantasmaMorte.y, fantasmaMorte.dir, 0, false, false, alpha);
    } else {
      // Aura luminosa al momento della rinascita
      if (timerRinascita > 0) {
        ctx.save();
        ctx.strokeStyle = `rgba(255, 255, 255, ${timerRinascita / 24})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(Math.round(ugo.x + 12), Math.round(ugo.y + 15), 26 - timerRinascita * 0.6, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
      disegnaUgo(ctx, ugo.x, ugo.y, ugo.dir, ugo.passo, ugo.abbassato, ugo.invincibile > 0, 1);
    }

    ctx.restore();

    disegnaVite(ctx, vite);
    disegnaPunteggio(ctx, punteggio, canvas.width);

    if (statoQuadro === 'gameover') {
      disegnaGameOver(ctx, canvas.width, canvas.height, punteggio);
    } else if (statoQuadro === 'vinto') {
      disegnaVittoria(ctx, canvas.width, canvas.height, punteggio, bonusPerfetto);
    }
  }

  return { inizializza, aggiorna, disegna };
})();