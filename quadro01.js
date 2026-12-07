/* QUADRO 01 - descrizione a dati (usa livello.js) */
var Quadro01 = Livello.crea({
  titolo: 'QUADRO 1',
  sottotitolo: 'I POLIGONI',
  musica: 0,
  lunghezza: 6200,
  cielo: '#a8d8ea',
  partenza: 60,

  quota: function (x) {
    var idx = Math.max(0, Math.floor(x / 40));
    var o1 = Math.sin(idx * 0.45) * 20, o2 = Math.cos(idx * 0.18) * 14;
    return Math.round((226 - Math.max(0, o1 + o2)) / 8) * 8;
  },

  scenario: { cipressi: [90, 250, 0.75, 0.15], simboli: [220, 680, 42, 18] },

  // lati pari = da prendere, lati dispari = uccidono
  regola: function (p) { return p.lati % 2 === 0; },

  fasi: [{ tipo: 'libero' }],

  // [x, lati, tipo, velocita']
  oggetti: [
    [260, 4, 'terra'], [390, 3, 'terra'], [520, 6, 'salto'],
    [670, 5, 'mobile_alto', -1.15], [830, 4, 'doppio'], [1010, 6, 'triplo'],
    [1170, 3, 'mobile_basso', -1.2], [1360, 4, 'mobile_prendi_basso', -0.95],
    [1520, 5, 'mobile_alto', -1.25], [1690, 6, 'terra'], [1840, 3, 'terra'],
    [1905, 4, 'doppio'], [2110, 4, 'triplo'], [2290, 5, 'mobile_alto', -1.25],
    [2460, 6, 'salto'], [2630, 3, 'mobile_basso', -1.3], [2840, 5, 'triplo'],
    [3020, 4, 'terra'], [3230, 6, 'mobile_prendi_alto', -1.0], [3400, 3, 'terra'],
    [3560, 5, 'mobile_alto', -1.3], [3730, 4, 'doppio'], [3940, 6, 'triplo'],
    [4130, 3, 'mobile_alto', -1.35], [4310, 4, 'terra'], [4470, 5, 'terra'],
    [4535, 6, 'doppio'], [4760, 4, 'mobile_prendi_basso', -1.05],
    [4950, 3, 'mobile_alto', -1.35], [5140, 6, 'salto'],
    [5320, 5, 'mobile_basso', -1.3], [5510, 4, 'doppio'], [5690, 3, 'terra'],
    [5860, 6, 'salto'], [6010, 4, 'terra'],
    // in alto: solo col triplo salto (5 da prendere, 3 esche dispari)
    [620, 4, 'alto'], [1100, 3, 'alto'], [1600, 6, 'alto'], [2200, 4, 'alto'],
    [2740, 5, 'alto'], [3300, 6, 'alto'], [4000, 4, 'alto'], [4650, 3, 'alto']
  ]
});
