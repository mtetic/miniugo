const Motore = (() => {
  const canvas = document.getElementById('gioco');
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;

  const input = {
    sx: false,
    dx: false,
    giu: false,
    corsa: false,
    saltoPremuto: false
  };

  let saltoPrecedente = false;

  window.addEventListener('keydown', (e) => {
    const k = e.key.toLowerCase();
    if (e.key === 'ArrowLeft') input.sx = true;
    if (e.key === 'ArrowRight') input.dx = true;
    if (e.key === 'ArrowDown') input.giu = true;
    if (k === 'z') input.corsa = true;
    if (k === 'x') input.saltoPremuto = true;
  });

  window.addEventListener('keyup', (e) => {
    const k = e.key.toLowerCase();
    if (e.key === 'ArrowLeft') input.sx = false;
    if (e.key === 'ArrowRight') input.dx = false;
    if (e.key === 'ArrowDown') input.giu = false;
    if (k === 'z') input.corsa = false;
    if (k === 'x') input.saltoPremuto = false;
  });

  function legaTouch(id, campo) {
    const el = document.getElementById(id);
    if (!el) return;
    const giu = (e) => { e.preventDefault(); input[campo] = true; };
    const su = (e) => { e.preventDefault(); input[campo] = false; };
    el.addEventListener('touchstart', giu, { passive: false });
    el.addEventListener('touchend', su, { passive: false });
    el.addEventListener('mousedown', giu);
    el.addEventListener('mouseup', su);
    el.addEventListener('mouseleave', su);
  }
  legaTouch('btn-sx', 'sx');
  legaTouch('btn-dx', 'dx');
  legaTouch('btn-giu', 'giu');
  legaTouch('btn-corsa', 'corsa');
  legaTouch('btn-salto', 'saltoPremuto');

  function leggiGamepad() {
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    const pad = pads[0];
    if (!pad) return null;
    const asseX = pad.axes[0] || 0;
    const asseY = pad.axes[1] || 0;
    return {
      sx: (pad.buttons[14] && pad.buttons[14].pressed) || asseX < -0.4,
      dx: (pad.buttons[15] && pad.buttons[15].pressed) || asseX > 0.4,
      giu: (pad.buttons[13] && pad.buttons[13].pressed) || asseY > 0.4,
      salto: !!(pad.buttons[0] && pad.buttons[0].pressed),
      corsa: !!(pad.buttons[2] && pad.buttons[2].pressed)
    };
  }

  let audioCtx = null;
  function sbloccaAudio() {
    if (!audioCtx) {
      audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    }
    if (audioCtx.state === 'suspended') {
      audioCtx.resume();
    }
  }

  function suono(freq, durata, tipo = 'square', freqFine = null) {
    try {
      sbloccaAudio();
      const ora = audioCtx.currentTime;
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = tipo;
      osc.frequency.setValueAtTime(freq, ora);
      if (freqFine !== null) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqFine), ora + durata);
      }
      gain.gain.setValueAtTime(0.11, ora);
      gain.gain.exponentialRampToValueAtTime(0.001, ora + durata);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(ora);
      osc.stop(ora + durata);
    } catch (_) {}
  }

  function suonoPari() {
    suono(523, 0.08, 'triangle', 784);
    setTimeout(() => suono(784, 0.12, 'triangle', 1046), 70);
  }

  function suonoDispari() {
    suono(190, 0.14, 'sawtooth', 95);
    setTimeout(() => suono(115, 0.18, 'sawtooth', 65), 110);
  }

  function suonoRinascita() {
    suono(392, 0.08, 'sine', 523);
    setTimeout(() => suono(523, 0.1, 'sine', 659), 75);
  }

  function suonoVittoria(perfetta = false) {
    if (!perfetta) {
      const note = [523, 659, 784, 1046];
      note.forEach((f, i) => {
        setTimeout(() => suono(f, i === note.length - 1 ? 0.35 : 0.12, 'triangle'), i * 110);
      });
      return;
    }
    // Fanfara estesa per punteggio pieno senza morti
    const note = [523, 659, 784, 1046, 784, 1046, 1318, 1568];
    note.forEach((f, i) => {
      setTimeout(() => {
        suono(f, i === note.length - 1 ? 0.45 : 0.11, 'triangle');
        if (i >= 3) suono(f * 0.5, 0.14, 'sine');
      }, i * 105);
    });
  }

  function disegnaUgo(ctx, x, y, dir, passo, abbassato, invincibile, alpha = 1) {
    if (alpha === 1 && invincibile && Math.floor(Date.now() / 80) % 2 === 0) return;

    ctx.save();
    if (alpha < 1) ctx.globalAlpha = Math.max(0, alpha);
    ctx.translate(Math.round(x), Math.round(y));
    if (dir < 0) {
      ctx.translate(24, 0);
      ctx.scale(-1, 1);
    }
    if (abbassato) {
      ctx.translate(0, 8);
    }

    ctx.fillStyle = '#6e4726';
    ctx.fillRect(1, 11, 20, 2);
    ctx.fillStyle = '#9aa3ad';
    ctx.fillRect(19, 10, 3, 6);

    ctx.fillStyle = '#1b2b1d';
    ctx.fillRect(4, -1, 16, 7);
    ctx.fillStyle = '#3c7a47';
    ctx.fillRect(5, 0, 14, 5);
    ctx.fillRect(5, 4, 17, 2);

    // Sola radice quadrata sul cappello
    ctx.fillStyle = '#f5d742';
    ctx.fillRect(8, 2, 1, 2);
    ctx.fillRect(9, 3, 1, 1);
    ctx.fillRect(10, 1, 1, 3);
    ctx.fillRect(10, 1, 6, 1);

    ctx.fillStyle = '#f2bda0';
    ctx.fillRect(6, 6, 12, 6);
    ctx.fillStyle = '#1c1c1c';
    ctx.fillRect(9, 7, 2, 2);
    ctx.fillRect(14, 7, 2, 2);

    ctx.fillStyle = '#6b4226';
    ctx.fillRect(5, 10, 14, 4);
    ctx.fillRect(6, 14, 12, 4);
    ctx.fillRect(8, 18, 8, 3);

    ctx.fillStyle = '#b82929';
    ctx.fillRect(5, 13, 14, 9);
    ctx.fillStyle = '#241c1c';
    ctx.fillRect(7, 13, 2, 9);
    ctx.fillRect(13, 13, 2, 9);
    ctx.fillRect(5, 16, 14, 2);

    ctx.fillStyle = '#f2bda0';
    ctx.fillRect(3, 18, 3, 3);
    ctx.fillRect(18, 18, 3, 3);

    const offsetGamba = abbassato ? 0 : Math.sin(passo * 0.3) * 2;
    ctx.fillStyle = '#2c4d75';
    ctx.fillRect(6, 22, 5, abbassato ? 3 : 5);
    ctx.fillRect(13, 22, 5, abbassato ? 3 : 5);

    ctx.fillStyle = '#4f321c';
    const yScarpone = abbassato ? 20 : 27;
    ctx.fillRect(5, yScarpone + (offsetGamba > 0 ? -1 : 0), 6, 3);
    ctx.fillRect(13, yScarpone + (offsetGamba < 0 ? -1 : 0), 6, 3);

    ctx.restore();
  }

  // Simbolo grande sullo sfondo: radice quadrata con M capovolta elevata alla 2
  function disegnaSimboloSfondo(ctx, x, y, scala = 1) {
    ctx.save();
    ctx.translate(Math.round(x), Math.round(y));
    ctx.scale(scala, scala);

    ctx.strokeStyle = 'rgba(37, 82, 51, 0.22)';
    ctx.fillStyle = 'rgba(37, 82, 51, 0.22)';
    ctx.lineCap = 'square';
    ctx.lineJoin = 'miter';

    // Segno di radice quadrata grande
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(0, 34);
    ctx.lineTo(10, 34);
    ctx.lineTo(22, 62);
    ctx.lineTo(38, 4);
    ctx.lineTo(108, 4);
    ctx.stroke();

    // M capovolta sotto la radice
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(46, 20);
    ctx.lineTo(54, 56);
    ctx.lineTo(64, 34);
    ctx.lineTo(74, 56);
    ctx.lineTo(82, 20);
    ctx.stroke();

    // Esponente "2" in alto a destra della M capovolta
    ctx.font = 'bold 20px monospace';
    ctx.fillText('2', 88, 28);

    ctx.restore();
  }

  function disegnaCipresso(ctx, x, yTerra, scala = 1) {
    ctx.save();
    ctx.translate(Math.round(x), Math.round(yTerra));
    ctx.scale(scala, scala);
    ctx.fillStyle = '#5c3a21';
    ctx.fillRect(-3, -14, 6, 14);
    ctx.fillStyle = '#255233';
    ctx.fillRect(-10, -34, 20, 20);
    ctx.fillRect(-8, -52, 16, 18);
    ctx.fillRect(-5, -66, 10, 14);
    ctx.fillRect(-2, -76, 4, 10);
    ctx.fillStyle = '#193822';
    ctx.fillRect(2, -66, 3, 52);
    ctx.fillRect(5, -52, 3, 38);
    ctx.restore();
  }

  function disegnaFaccia(ctx, x, y, scala, attiva) {
    ctx.save();
    ctx.translate(Math.round(x), Math.round(y));
    ctx.scale(scala, scala);

    ctx.fillStyle = '#1b2b1d';
    ctx.fillRect(0, 0, 10, 10);

    if (!attiva) {
      ctx.fillStyle = '#4a544c';
      ctx.fillRect(1, 1, 8, 8);
      ctx.fillStyle = '#2b332d';
      ctx.fillRect(2, 3, 2, 2);
      ctx.fillRect(6, 3, 2, 2);
      ctx.fillRect(3, 7, 4, 1);
      ctx.restore();
      return;
    }

    ctx.fillStyle = '#3c7a47';
    ctx.fillRect(1, 0, 8, 3);
    ctx.fillStyle = '#f5d742';
    ctx.fillRect(3, 1, 1, 1);
    ctx.fillRect(4, 0, 3, 1);

    ctx.fillStyle = '#f2bda0';
    ctx.fillRect(1, 3, 8, 3);

    ctx.fillStyle = '#1c1c1c';
    ctx.fillRect(2, 3, 2, 2);
    ctx.fillRect(6, 3, 2, 2);

    ctx.fillStyle = '#6b4226';
    ctx.fillRect(1, 5, 8, 4);
    ctx.fillRect(3, 8, 4, 2);

    ctx.restore();
  }

  function disegnaVite(ctx, viteTotali) {
    const inUso = viteTotali > 0;
    const scorta = Math.max(0, viteTotali - 1);

    disegnaFaccia(ctx, 10, 8, 1.8, inUso);

    ctx.fillStyle = '#2c3e2e';
    ctx.fillRect(32, 9, 2, 16);

    for (let i = 0; i < 3; i++) {
      disegnaFaccia(ctx, 40 + i * 17, 11, 1.3, i < scorta);
    }
  }

  function disegnaPunteggio(ctx, punti, larghezzaCanvas) {
    ctx.save();
    ctx.font = 'bold 12px monospace';
    ctx.textAlign = 'right';
    ctx.fillStyle = '#1b2b1d';
    ctx.fillText(String(punti), larghezzaCanvas - 11, 21);
    ctx.fillStyle = '#f5d742';
    ctx.fillText(String(punti), larghezzaCanvas - 12, 20);
    ctx.restore();
  }

  function disegnaGameOver(ctx, larghezzaCanvas, altezzaCanvas, punti) {
    ctx.save();
    ctx.fillStyle = 'rgba(20, 26, 22, 0.72)';
    ctx.fillRect(0, 0, larghezzaCanvas, altezzaCanvas);

    ctx.textAlign = 'center';
    ctx.font = 'bold 28px monospace';
    ctx.fillStyle = '#141a16';
    ctx.fillText('GAME OVER', larghezzaCanvas / 2 + 2, altezzaCanvas / 2 - 6);
    ctx.fillStyle = '#ff4757';
    ctx.fillText('GAME OVER', larghezzaCanvas / 2, altezzaCanvas / 2 - 8);

    ctx.font = 'bold 14px monospace';
    ctx.fillStyle = '#f5d742';
    ctx.fillText(String(punti), larghezzaCanvas / 2, altezzaCanvas / 2 + 18);
    ctx.restore();
  }

  function disegnaVittoria(ctx, larghezzaCanvas, altezzaCanvas, punti, perfetta) {
    ctx.save();
    ctx.fillStyle = perfetta ? 'rgba(245, 215, 66, 0.24)' : 'rgba(245, 215, 66, 0.14)';
    ctx.fillRect(0, 0, larghezzaCanvas, altezzaCanvas);

    ctx.textAlign = 'center';
    if (perfetta) {
      const pulse = Math.sin(Date.now() / 110) * 2;
      ctx.font = 'bold 22px monospace';
      ctx.fillStyle = '#1b2b1d';
      ctx.fillText('PERFETTO!', larghezzaCanvas / 2 + 2, altezzaCanvas / 2 - 22 + pulse);
      ctx.fillStyle = '#f5d742';
      ctx.fillText('PERFETTO!', larghezzaCanvas / 2, altezzaCanvas / 2 - 24 + pulse);

      ctx.font = 'bold 12px monospace';
      ctx.fillStyle = '#1b2b1d';
      ctx.fillText('TUTTI I PUNTI · 0 MORTI', larghezzaCanvas / 2 + 1, altezzaCanvas / 2 - 3);
      ctx.fillStyle = '#ffffff';
      ctx.fillText('TUTTI I PUNTI · 0 MORTI', larghezzaCanvas / 2, altezzaCanvas / 2 - 4);
    } else {
      ctx.font = 'bold 20px monospace';
      ctx.fillStyle = '#1b2b1d';
      ctx.fillText('QUADRO COMPLETATO!', larghezzaCanvas / 2 + 2, altezzaCanvas / 2 - 14);
      ctx.fillStyle = '#f5d742';
      ctx.fillText('QUADRO COMPLETATO!', larghezzaCanvas / 2, altezzaCanvas / 2 - 16);
    }

    ctx.font = 'bold 14px monospace';
    ctx.fillStyle = '#1b2b1d';
    ctx.fillText(String(punti), larghezzaCanvas / 2 + 1, altezzaCanvas / 2 + 19);
    ctx.fillStyle = '#7bed9f';
    ctx.fillText(String(punti), larghezzaCanvas / 2, altezzaCanvas / 2 + 18);
    ctx.restore();
  }

  function avvia(quadro) {
    quadro.inizializza(canvas);

    function ciclo() {
      const pad = leggiGamepad();
      const sx = input.sx || (pad && pad.sx);
      const dx = input.dx || (pad && pad.dx);
      const giu = input.giu || (pad && pad.giu);
      const corsa = input.corsa || (pad && pad.corsa);
      const saltoAttuale = input.saltoPremuto || (pad && pad.salto);

      const saltoAppenaPremuto = saltoAttuale && !saltoPrecedente;
      saltoPrecedente = saltoAttuale;

      quadro.aggiorna(
        { sx, dx, giu, corsa, saltoAppenaPremuto },
        { suono, suonoPari, suonoDispari, suonoRinascita, suonoVittoria, canvas }
      );
      quadro.disegna(
        ctx,
        {
          disegnaUgo,
          disegnaCipresso,
          disegnaSimboloSfondo,
          disegnaVite,
          disegnaPunteggio,
          disegnaGameOver,
          disegnaVittoria,
          canvas
        }
      );

      requestAnimationFrame(ciclo);
    }
    requestAnimationFrame(ciclo);
  }

  return { avvia };
})();