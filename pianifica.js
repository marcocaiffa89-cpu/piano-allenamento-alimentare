// Pianificatore settimana tipo (passo 1). Dal 16/12/2026: A gambe, B petto + bicipiti, C schiena + spalle + tricipiti (C non carica più le gambe).
// Input: giorno calcetto e partita (indice 0=lun..6=dom, o null).
// Prova tutte le 210 sistemazioni di A, B, C, scarta quelle che violano le regole fisse e tiene la penalità minima.
// Le sedute con un giorno fisso (D: spalle e addominali leggera, giovedì) tengono quel giorno. A, B, C ci vanno solo se
// nessun'altra sistemazione rispetta le regole: in quel caso la seduta fissa salta per quella settimana.
function pianifica(cfg, calcetto, partita) {
  const sport = {}; // giorno -> Set di eventi
  const add = (d, e) => { if (d === null || d === undefined) return; (sport[d] = sport[d] || new Set()).add(e); };
  add(4, 'BT'); add(calcetto, 'CA'); add(partita, 'PB');
  const has = (d, e) => !!(sport[(d + 7) % 7] && sport[(d + 7) % 7].has(e));
  const anySport = d => !!(sport[d] && sport[d].size);
  const P = cfg.penalita;
  const fisse = {}; // giorno -> seduta fissa
  for (const [k, v] of Object.entries(cfg.sedute)) if (v.giornoFisso) fisse[cfg.giorni.indexOf(v.giornoFisso)] = k;
  let best = null;
  for (let a = 0; a < 7; a++) for (let b = 0; b < 7; b++) for (let c = 0; c < 7; c++) {
    if (a === b || a === c || b === c) continue;
    const g = { [a]: 'A', [b]: 'B', [c]: 'C' };
    let ok = true, pen = 0;
    for (const [ds, s] of Object.entries(g)) {
      const d = +ds;
      if (has(d, 'PB')) ok = false;
      if (fisse[d]) pen += P.seduta_nel_giorno_fisso; // solo se non c'è altra scelta: la seduta fissa salta
      if (s === 'A' && anySport(d)) ok = false;
      if (s === 'A' && has(d + 1, 'PB')) ok = false;
      if (s === 'C' && anySport(d)) pen += has(d, 'BT') ? P.C_con_beach : P.B_con_sport; // spalle fresche per la schiacciata
      if (s === 'B' && has(d + 1, 'PB')) pen += P.B_giorno_prima_partita;
      if (s === 'C' && has(d + 1, 'PB')) pen += P.C_giorno_prima_partita;
      if (s === 'C' && fisse[(d + 1) % 7]) pen += P.C_giorno_prima_di_D;
      if (s === 'A' && has(d + 1, 'CA')) ok = false;
      if (s === 'B' && anySport(d)) pen += P.B_con_sport;
      if (s === 'A' && (has(d - 1, 'PB') || has(d - 1, 'CA'))) pen += P.A_giorno_dopo_partita_o_calcetto;
      if (s === 'A' && has(d + 1, 'BT')) pen += P.A_giorno_prima_beachAllenamento;
      if (s === 'C' && has(d + 1, 'BT')) pen += P.C_giorno_prima_calcetto_o_beachAllenamento;
      if (g[(d + 1) % 7]) pen += P.palestra_in_giorni_consecutivi;
    }
    const att = [...Array(7).keys()].map(d => !!g[d] || !!fisse[d] || anySport(d));
    if (att.every(x => x)) ok = false;
    if (!ok) continue;
    let run = 0, mx = 0;
    for (let i = 0; i < 14; i++) { run = att[i % 7] ? run + 1 : 0; mx = Math.max(mx, Math.min(run, 7)); }
    pen += Math.max(0, mx - 3) * P.per_giorno_attivo_oltre_3_consecutivi;
    if (!best || pen < best.pen) best = { pen, g };
  }
  if (!best) return null;
  const giorni = [...Array(7).keys()].map(d => {
    const s = best.g[d] || null, ev = [...(sport[d] || [])], extra = fisse[d] && !s && !has(d, 'PB') ? fisse[d] : null;
    const tipo = ev.includes('PB') ? 'partita' : s && ev.length ? 'palestraSport' : s ? 'palestra' : ev.length ? 'sport' : 'riposo';
    // La seduta D è leggera (30 minuti): non cambia il tipo di giornata né le calorie.
    return { giorno: cfg.giorni[d], seduta: s || extra, leggera: !s && !!extra, eventi: ev, tipo, ...cfg.tipiGiornata[tipo] };
  });
  const media = Math.round(giorni.reduce((t, x) => t + x.kcal, 0) / 7);
  return { penalita: best.pen, giorni, mediaKcal: media };
}
if (typeof module !== 'undefined') module.exports = { pianifica };
