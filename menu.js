// Passo 3: generatore del menu settimanale e della lista spesa.
// Input: dati = pasti.json; giorni = output di pianifica() del passo 1 (giorno, tipo, eventi, seduta).
// scelte (opzionale) = { lun: { colazione: "C2", cena: "D7" }, ... } per forzare un'opzione.
const SLOT = ['colazione', 'preSport', 'pranzo', 'spuntino', 'cena'];
const CON_SPORT = ['sport', 'partita', 'palestraSport'];

function macro(cibo, g) {
  const k = g / 100;
  return { kcal: cibo.kcal * k, p: cibo.p * k, c: cibo.c * k, f: cibo.f * k };
}
function somma(a, b) { return { kcal: a.kcal + b.kcal, p: a.p + b.p, c: a.c + b.c, f: a.f + b.f }; }
const ZERO = { kcal: 0, p: 0, c: 0, f: 0 };
const tonda = m => ({ kcal: Math.round(m.kcal), p: Math.round(m.p), c: Math.round(m.c), f: Math.round(m.f) });

function calcolaPasto(dati, opz, tipo, slot) {
  const budget = (dati.budgetCarboPasto[tipo] || {})[slot] || 0;
  let fissi = ZERO; const righe = [];
  for (const ing of opz.ingredienti) if (!ing.scala) {
    const c = dati.cibi[ing.cibo]; fissi = somma(fissi, macro(c, ing.g)); righe.push({ cibo: ing.cibo, g: ing.g });
  }
  let tot = fissi;
  const sc = opz.ingredienti.find(i => i.scala);
  if (sc) {
    const c = dati.cibi[sc.cibo];
    let g = Math.max(0, budget - fissi.c) / (c.c / 100);
    g = Math.min(sc.max, Math.max(sc.min, Math.round(g / sc.arrot) * sc.arrot));
    if (g > 0) { righe.push({ cibo: sc.cibo, g, scala: true }); tot = somma(tot, macro(c, g)); }
  }
  return {
    id: opz.id, nome: opz.nome, prep: opz.prep, fuori: !!opz.fuori,
    righe: righe.map(r => {
      const c = dati.cibi[r.cibo];
      return { ...r, nome: c.nome, pezzi: c.unitaG ? Math.round(r.g / c.unitaG * 2) / 2 : null };
    }),
    macro: tonda(tot)
  };
}

function generaMenu(dati, giorni, scelte = {}) {
  return giorni.map((gg, i) => {
    const pasti = {};
    for (const slot of SLOT) {
      if (slot === 'preSport' && !CON_SPORT.includes(gg.tipo)) continue;
      const lista = dati.pasti[slot].filter(o => !o.fuori);
      const voluto = (scelte[gg.giorno] || {})[slot];
      const opz = dati.pasti[slot].find(o => o.id === voluto) || lista[i % lista.length];
      pasti[slot] = calcolaPasto(dati, opz, gg.tipo, slot);
    }
    if (gg.tipo === 'riposo' && dati.extraGrassiRiposo) {
      const g = dati.extraGrassiRiposo.noci;
      pasti.colazione.righe.push({ cibo: 'noci', g, nome: dati.cibi.noci.nome, extraRiposo: true });
      pasti.colazione.macro = tonda(somma(pasti.colazione.macro, macro(dati.cibi.noci, g)));
    }
    const totale = tonda(Object.values(pasti).reduce((t, p) => somma(t, p.macro), ZERO));
    const obiettivo = gg.kcal ? { kcal: gg.kcal, p: gg.proteine, c: gg.carboidrati, f: gg.grassi } : null;
    return { giorno: gg.giorno, tipo: gg.tipo, eventi: gg.eventi, seduta: gg.seduta, pasti, totale, obiettivo };
  });
}

function listaSpesa(dati, menu) {
  const tot = {};
  for (const g of menu) for (const p of Object.values(g.pasti)) for (const r of p.righe) tot[r.cibo] = (tot[r.cibo] || 0) + r.g;
  const perReparto = {};
  for (const [id, g] of Object.entries(tot)) {
    const c = dati.cibi[id];
    if (!c.reparto) continue; // pasti fuori casa
    const voce = {
      id, nome: c.nome, g: Math.round(g),
      pezzi: c.unitaG ? Math.ceil(g / c.unitaG) : null,
      confezioni: c.conf ? Math.max(1, Math.ceil(g / c.conf - 0.15)) : null,
      confNome: c.confNome, scorta: !!c.scorta
    };
    (perReparto[c.reparto] = perReparto[c.reparto] || []).push(voce);
  }
  return dati.reparti.filter(r => perReparto[r]).map(r => ({ reparto: r, voci: perReparto[r].sort((a, b) => b.g - a.g) }));
}

if (typeof module !== 'undefined') module.exports = { calcolaPasto, generaMenu, listaSpesa };
