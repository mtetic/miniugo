/* QUADRO 02 - descrizione a dati (usa livello.js e moduli.js) */
var Quadro02 = Livello.crea({
  titolo: 'QUADRO 2',
  sottotitolo: 'IL PUNTO',
  musica: 1,
  lunghezza: 5200,
  cielo: '#9ecae1',
  partenza: 70,

  quota: function (x) {
    if ((x >= 720 && x <= 1320) || (x >= 3340 && x <= 3940)) return 224;   // arene piatte
    var idx = Math.max(0, Math.floor(x / 40));
    var o1 = Math.sin(idx * 0.35) * 16, o2 = Math.cos(idx * 0.16) * 12;
    return Math.round((226 - Math.max(0, o1 + o2)) / 8) * 8;
  },

  scenario: { cipressi: [110, 270, 0.8, 0.12], simboli: [200, 640, 38, 16] },

  regola: function (p) { return p.lati % 2 === 0; },

  // qui il "perfetto" e' piu' facile: nessuna morte e almeno un punto preso
  perfetto: function (L) { return L.morti === 0 && L.punteggio > L.punteggioIniziale; },

  // il quadro e' sempre o in scorrimento forzato o fermo su un modulo
  fasi: [
    { tipo: 'scorri', fino: 760, flusso: 200 },
    { tipo: 'modulo', nome: 'punto' },
    { tipo: 'scorri', fino: 3380, flusso: 150 },
    { tipo: 'modulo', nome: 'lance' },
    { tipo: 'scorri', fino: 'fine', flusso: 150 }
  ],

  oggetti: [
    [250, 4, 'terra'], [380, 3, 'terra'], [510, 6, 'salto'], [640, 5, 'mobile_alto', -1.1],
    [1130, 4, 'terra'], [1260, 3, 'mobile_alto', -1.1], [1390, 6, 'salto'],
    [1520, 4, 'terra'], [1690, 5, 'mobile_alto', -1.2], [1870, 6, 'salto'], [2040, 3, 'terra'],
    [2210, 4, 'mobile_prendi', -1.0], [2390, 5, 'mobile_basso', -1.25], [2570, 6, 'triplo'],
    [2760, 3, 'mobile_alto', -1.3], [2940, 4, 'doppio'], [3120, 6, 'mobile_prendi', -1.05],
    [3270, 5, 'terra'],
    [3990, 4, 'terra'], [4070, 5, 'mobile_alto', -1.15],
    [4160, 4, 'terra'], [4360, 3, 'mobile_alto', -1.2], [4560, 6, 'salto'],
    [4780, 4, 'doppio'], [4980, 6, 'terra'],
    // in alto: solo col triplo salto (4 da prendere, 2 esche dispari)
    [1450, 4, 'alto'], [2100, 6, 'alto'], [2650, 5, 'alto'],
    [3050, 4, 'alto'], [4300, 6, 'alto'], [4850, 3, 'alto']
  ]
});
