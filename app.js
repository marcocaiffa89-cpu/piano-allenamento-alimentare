// Passo 4: dashboard. Usa SETTIMANA, SCHEDA, PASTI (data.js), pianifica() (passo 1), generaMenu() e listaSpesa() (passo 3).
// Nessun server: i dati restano nel browser (localStorage). Nella pagina su claude.ai si sincronizzano anche tra dispositivi.
{
'use strict';
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pad = n => String(n).padStart(2, '0');
const ymd = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parse = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const addD = (d, n) => { const x = new Date(d.getFullYear(), d.getMonth(), d.getDate()); x.setDate(x.getDate() + n); return x; };
const lunedi = d => addD(d, -((d.getDay() + 6) % 7));
const giorniTra = (a, b) => Math.round((b - a) / 864e5);
const toMin = h => { const [a, b] = String(h || '0:0').split(':').map(Number); return a * 60 + (b || 0); };
const hh2 = m => hhmm(m).padStart(5, '0');
const hhmm = m => { m = Math.round(m / 15) * 15; return `${Math.floor(m / 60)}:${pad(m % 60)}`; };
const MESI = ['gen', 'feb', 'mar', 'apr', 'mag', 'giu', 'lug', 'ago', 'set', 'ott', 'nov', 'dic'];
const MESIL = ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre'];
const NOMIG = ['Lunedì', 'Martedì', 'Mercoledì', 'Giovedì', 'Venerdì', 'Sabato', 'Domenica'];
const fmtD = d => `${d.getDate()} ${MESI[d.getMonth()]}`;
const num = n => String(n).replace('.', ',');
const clone = o => JSON.parse(JSON.stringify(o));

const TIPI = { riposo: 'Riposo', palestra: 'Palestra', sport: 'Sport', partita: 'Partita', palestraSport: 'Palestra + sport' };
const EV = { BT: 'Allenamento beach', CA: 'Calcetto', PB: 'Partita beach' };
const SLOTS = ['colazione', 'preSport', 'pranzo', 'spuntino', 'cena'];
const SLOTN = { colazione: 'Colazione', preSport: 'Pre-sport', pranzo: 'Pranzo', spuntino: 'Spuntino', cena: 'Cena' };
const yt = q => 'https://www.youtube.com/results?search_query=' + encodeURIComponent(q);
const SEDN = { A: 'Seduta A', B: 'Seduta B', C: 'Seduta C', D: 'Seduta D', P: 'Prehab' };
const PRINCIPALI = ['a4', 'pb2', 'b3', 'a5', 'pb3', 'sc2', 'a1'];

// ---------- Stato ----------
const KEY = 'piano-marco-v1';
// Sicurezza: ripulisce i dati letti dal browser, da un backup incollato o dalla sincronizzazione.
// Toglie i caratteri che potrebbero iniettare HTML e le chiavi che alterano i prototipi degli oggetti.
const VIETATE = new Set(['__proto__', 'constructor', 'prototype']);
const pulisci = (x, p = 0) => {
  if (p > 10) return null;
  if (typeof x === 'string') return x.replace(/[<>"`]/g, '').slice(0, 500);
  if (typeof x === 'number') return Number.isFinite(x) ? x : 0;
  if (typeof x === 'boolean' || x === null) return x;
  if (Array.isArray(x)) return x.slice(0, 5000).map(v => pulisci(v, p + 1));
  if (typeof x === 'object') { const o = {}; for (const k of Object.keys(x)) { const kk = pulisci(k); if (!VIETATE.has(k) && !VIETATE.has(kk)) o[kk] = pulisci(x[k], p + 1); } return o; }
  return null;
};
const vuoto = () => ({ v: 1, settimane: {}, log: {}, ultima: { calcetto: null, partita: null }, test: [], tAltro: 0, orari: { palestra: '18:30', calcetto: '21:00' }, varianti: {}, stagione: 'auto' });
let S = (() => { try { const s = pulisci(JSON.parse(localStorage.getItem(KEY))); if (s && s.v === 1) { const x = Object.assign(vuoto(), s); x.orari = Object.assign(vuoto().orari, s.orari); return x; } } catch (e) {} return vuoto(); })();
const saveLocal = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} };
const sett = wk => S.settimane[wk] || (S.settimane[wk] = { calcetto: S.ultima.calcetto, partita: S.ultima.partita, scelte: {}, spesa: {}, drink: [], t: 0 });

const oggi = new Date(), oggiK = ymd(oggi);
const ui = { wk: ymd(lunedi(oggi)), g: (oggi.getDay() + 6) % 7, tab: 'giorno', sed: null, nascondi: false, conferma: null };
let ultimiEs = {};

// ---------- Sincronizzazione (solo dove la pagina offre il database di claude.ai) ----------
const sync = { db: null, uid: null, dirty: new Set(), busy: false, timer: null };
const col = () => sync.db.collection('data/users/' + sync.uid);
function setSync(st) {
  const el = $('#sync'); el.className = 'sync' + (st === 'ok' ? ' ok' : '');
  el.textContent = { locale: 'Salvato su questo dispositivo', link: 'Collegamento…', ok: 'Sincronizzato su tutti i tuoi dispositivi', err: 'Non sincronizzato, riprovo alla prossima modifica' }[st];
}
function touchWeek(wk) { sett(wk).t = Date.now(); sync.dirty.add('impostazioni'); }
function touchAltro() { S.tAltro = Date.now(); sync.dirty.add('impostazioni'); }
function touchLog(dk) { S.log[dk].t = Date.now(); sync.dirty.add('log-' + dk.slice(0, 7)); }
function save() { saveLocal(); clearTimeout(sync.timer); sync.timer = setTimeout(flush, 1200); }
function corpo(k) {
  if (k === 'impostazioni') return { v: 1, settimane: S.settimane, ultima: S.ultima, test: S.test, orari: S.orari, varianti: S.varianti, stagione: S.stagione, tAltro: S.tAltro };
  const m = k.slice(4);
  return { v: 1, giorni: Object.fromEntries(Object.entries(S.log).filter(([d]) => d.startsWith(m))) };
}
async function flush() {
  if (!sync.db || sync.busy) return;
  sync.busy = true;
  try {
    while (sync.dirty.size) { const k = [...sync.dirty][0]; sync.dirty.delete(k); await col().doc(k).set(clone(corpo(k))); }
    setSync('ok');
  } catch (e) { setSync('err'); }
  sync.busy = false;
  if (sync.dirty.size) { clearTimeout(sync.timer); sync.timer = setTimeout(flush, 3000); }
}
function unisci(docs) {
  const rem = {};
  for (const d of docs) { const x = pulisci(d.data()); if (x && !VIETATE.has(d.id)) rem[d.id] = x; }
  const ri = rem.impostazioni || {};
  for (const [wk, r] of Object.entries(ri.settimane || {})) { const l = S.settimane[wk]; if (!l || (r.t || 0) > (l.t || 0)) S.settimane[wk] = clone(r); }
  if ((ri.tAltro || 0) > (S.tAltro || 0)) { S.ultima = clone(ri.ultima || S.ultima); S.test = clone(ri.test || []); S.orari = Object.assign(vuoto().orari, clone(ri.orari || {})); S.varianti = clone(ri.varianti || {}); S.stagione = ri.stagione || 'auto'; S.tAltro = ri.tAltro; }
  for (const [k, x] of Object.entries(rem)) if (k.startsWith('log-'))
    for (const [dk, r] of Object.entries(x.giorni || {})) { const l = S.log[dk]; if (!l || (r.t || 0) > (l.t || 0)) S.log[dk] = clone(r); }
  const rs = ri.settimane || {};
  if (Object.entries(S.settimane).some(([wk, l]) => l.t && (!rs[wk] || l.t > (rs[wk].t || 0))) || (S.tAltro || 0) > (ri.tAltro || 0)) sync.dirty.add('impostazioni');
  for (const [dk, l] of Object.entries(S.log)) { const m = 'log-' + dk.slice(0, 7); const r = ((rem[m] || {}).giorni || {})[dk]; if (!r || (l.t || 0) > (r.t || 0)) sync.dirty.add(m); }
}
async function scarica() {
  const snap = await col().get();
  unisci(snap.docs); saveLocal();
  const a = document.activeElement;
  if (!a || !/INPUT|SELECT|TEXTAREA/.test(a.tagName)) render();
  flush();
}
async function avviaSync() {
  if (!(window.claude && typeof window.claude.use === 'function')) return;
  try {
    const [db, user] = await Promise.all([window.claude.use('db'), window.claude.use('user')]);
    if (!db || !user) return;
    const uid = await user.id();
    if (!uid) return;
    setSync('link');
    sync.db = db; sync.uid = uid;
    await scarica();
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') scarica().catch(() => setSync('err')); });
  } catch (e) { sync.db = null; setSync('locale'); }
}

// ---------- Calcoli ----------
function calc() {
  const s = sett(ui.wk);
  const p = pianifica(SETTIMANA, s.calcetto, s.partita);
  const menu = generaMenu(PASTI, p.giorni, s.scelte);
  return { s, p, menu };
}
function bloccoDi(d) {
  for (const b of SCHEDA.blocchi) {
    const i = parse(b.inizio), f = parse(b.fine);
    if (d < i || d > f) continue;
    const k = Math.floor(giorniTra(i, d) / 7) + 1;
    // Mesocicli: ogni settimana ha la sua prescrizione. Blocchi normali: onda 3+1 (settimana 4 = scarico).
    if (b.settimane) {
      const w = b.settimane[Math.min(k, b.settimane.length) - 1];
      return Object.assign({}, b, { sett: w.n, k, tot: b.settimane.length, w, onda: w.onda, scarico: !!w.scarico });
    }
    const sett = Math.min(4, k);
    return Object.assign({}, b, { sett, onda: ({ 1: 1, 2: 0, 3: -0.5, 4: 2 })[sett], scarico: sett === 4 });
  }
  return null;
}
// Stagione: automatica dal mese (Costruzione ottobre-febbraio, Definizione marzo-settembre) o scelta a mano.
function stagioneDi(d) {
  const k = S.stagione === 'costruzione' || S.stagione === 'definizione' ? S.stagione : SCHEDA.stagioni.definizione.mesi.includes(d.getMonth() + 1) ? 'definizione' : 'costruzione';
  return Object.assign({ k, auto: !(S.stagione === 'costruzione' || S.stagione === 'definizione') }, SCHEDA.stagioni[k]);
}
function parseMod(v) {
  let rec = null; v = String(v).replace(/\s+rec\s+(\d+)\s*s?$/, (_, x) => { rec = +x; return ''; });
  const m = String(v).match(/^(.*?)\s*(\d+)\s*x\s*(.+)$/); if (!m) return null;
  const p = m[3].match(/^(.*?)\s*@\s*(\d+(?:[.,]\d+)?)%\s*(.*)$/);
  return { nome: m[1].trim(), serie: +m[2], rip: (p ? `${p[1]}${p[3] ? ' ' + p[3] : ''}` : m[3]).trim(), pct: p ? parseFloat(p[2].replace(',', '.')) : null, rec };
}
// Applica una modifica ("4 x 5", "Step-up alto 3 x 8", "4 x 2+2 @78%") a un esercizio.
function applica(e, v, etichetta) {
  let extra = {}; if (v && typeof v === 'object') { const { testo, ...x } = v; extra = x; Object.assign(e, x); v = testo; }
  const m = parseMod(v); e.mod = String(v).replace(/\s+rec\s+\d+\s*s?$/, ''); e.modDa = etichetta;
  if (!m) { if (e.progr === 'tempo') { e.serie = 1; e.ripetizioni = v; } return; }
  e.serie = m.serie; e.ripetizioni = m.rip; e.pct = m.pct; if (m.rec) e.recuperoSec = m.rec;
  if (m.nome && m.nome !== e.nome) { e.nome = /^[a-zàèéìòù]/.test(m.nome) ? `${e.nome} ${m.nome}` : m.nome; if (/^[A-Z]/.test(m.nome) && e.progr === 'esplosivo' && !('kgInizio' in extra)) e.kgInizio = null;
    if (/^[A-Z]/.test(m.nome) && !('oid' in extra)) { e.oid = '-'; e.foto = null; e.nomeEN = ''; } if ('oid' in extra && extra.oid === '-') e.tecnica = null; e.alternative = extra.alternative || (/^[A-Z]/.test(m.nome) ? null : e.alternative); }
}
function esercizi(sid, b, st) {
  if (sid === 'P') return { es: SCHEDA.prehabCasa.esercizi.map(e => Object.assign({ ripBase: e.ripetizioni }, e)), note: [`${SCHEDA.prehabCasa.frequenzaSettimana} volte a settimana, a casa, nei giorni leggeri o di riposo.`] };
  const es = SCHEDA.sedute[sid].esercizi.map(e => Object.assign({ ripBase: e.ripetizioni }, e)), note = [];
  const nuovo = (id, v, da) => { const m = parseMod(v) || {}; es.push({ id, nome: m.nome || v, nomeEN: '', serie: m.serie || 3, ripetizioni: m.rip || '', recuperoSec: 90, intensita: '', alternativa: '', contatti: 0, note: '', nuovo: da, tipo: 'esplosivo', progr: 'esplosivo' }); };
  if (b) {
    for (const [k, v] of Object.entries(b.modifiche || {})) {
      if (k === '+' + sid) nuovo(sid.toLowerCase() + 'x' + b.n, v, `Nuovo nel blocco ${b.n}`);
      else if (k === sid) note.push(`In questo blocco: ${v}.`);
      else if (k === 'accessori') note.push(`Esercizi accessori: ${v}.`);
      else { const e = es.find(x => x.id === k); if (e) { e.base = e.nome; applica(e, v, b.settimane ? b.nome.split(' · ')[0] : `Blocco ${b.n}`); e.cambiato = e.nome !== e.base; } }
    }
    if (b.w) for (const [k, v] of Object.entries(b.w.prescr || {})) {
      // "+A", "+A2"...: esercizio in più in questa settimana (oggetto completo). Altrimenti modifica di un esercizio della scheda.
      if (k.startsWith('+' + sid)) { if (v && typeof v === 'object') { const x = Object.assign({ id: (sid + k.slice(2) + 'w').toLowerCase() + b.n, nomeEN: '', serie: 1, recuperoSec: 60, intensita: '', alternativa: '', contatti: 0, note: '', tipo: 'condizionamento', progr: 'tempo', nuovo: `Mesociclo · settimana ${b.sett}` }, v); x.ripBase = x.ripetizioni; if (x.prima) { const i = es.findIndex(e => e.id === x.prima); es.splice(i < 0 ? es.length : i, 0, x); } else { const i = es.findIndex(e => e.gruppo === 'core'); es.splice(x.inFondo || i < 0 ? es.length : i, 0, x); } x.wPres = true; } continue; }
      const e = es.find(x => x.id === k); if (e) { if (!e.base) e.base = e.nome; applica(e, v, `Settimana ${b.sett}`); e.wPres = true; e.cambiato = e.nome !== e.base; }
    }
    // Scarico: nei mesocicli le serie degli esercizi prescritti sono già quelle giuste, si dimezzano solo gli altri.
    if (b.scarico) es.forEach(e => { if (!e.wPres) e.serie = Math.max(1, Math.ceil(e.serie / 2)); });
  }
  // Stagione Definizione: una serie in meno sugli accessori delle gambe, finisher in più, superserie sugli accessori.
  if (st && st.k === 'definizione') {
    es.forEach(e => { if ((st.menoUnaSerie || []).includes(e.id) && e.serie > 2) e.serie -= 1; });
    const ag = (st.aggiunte || {})[sid]; if (ag) es.push(Object.assign({ ripBase: ag.ripetizioni, stag: true }, ag));
    for (const [x, y] of (st.superserie || {})[sid] || []) {
      const i = es.findIndex(e => e.id === x), j = es.findIndex(e => e.id === y);
      if (i < 0 || j < 0) continue;
      const [e2] = es.splice(j, 1), ii = es.findIndex(e => e.id === x);
      es.splice(ii + 1, 0, e2);
      es[ii].super = { con: e2.nome, primo: true }; e2.super = { con: es[ii].nome, primo: false };
      es[ii].recuperoSec = 0; e2.recuperoSec = st.recuperoSuperserie;
      e2.serie = es[ii].serie = Math.max(es[ii].serie, e2.serie);
    }
  }
  return { es, note };
}
function qty(r) {
  const c = PASTI.cibi[r.cibo] || {};
  const uno = { uova: 'uovo', gallette: 'galletta', banane: 'banana', frutti: 'frutto' };
  return r.pezzi && c.unitaNome ? `${r.g} g (${num(r.pezzi)} ${r.pezzi <= 1 ? uno[c.unitaNome] || c.unitaNome : c.unitaNome})` : `${r.g} g`;
}
function ultimo(id, prima, nome) {
  for (const d of Object.keys(S.log).sort().reverse()) {
    if (d >= prima) continue;
    const e = (S.log[d].es || {})[id];
    if (e && e.s && e.s.some(x => x.kg || x.rip) && (!nome || !e.nome || e.nome === nome)) return { d, e };
  }
  return null;
}
// ---------- Peso e ripetizioni consigliati ----------
// Stima con la formula di Epley corretta per il RIR: 1RM = kg x (1 + (ripetizioni + RIR) / 30).
const STEP = u => /kettlebell/.test(u) ? 4 : /manubri/.test(u) ? 2 : 2.5;
const arrot = (kg, u) => { const st = STEP(u); return Math.max(st, Math.round(kg / st) * st); };
const kgN = x => parseFloat(String(x ?? '').replace(',', '.')) || 0;
const e1 = (kg, r, rir) => kg * (1 + (r + rir) / 30);
const ripRange = t => { const m = String(t || '').match(/(\d+)(?:\s*-\s*(\d+))?/); return m ? [+m[1], +(m[2] || m[1])] : null; };
function rirTarget(e, b) {
  const m = String(e.intensita || '').match(/RIR\s*(\d)(?:\s*-\s*(\d))?/);
  const base = m ? (m[2] ? (+m[1] + +m[2]) / 2 : +m[1]) : /RPE\s*7/.test(e.intensita || '') ? 3 : 2;
  if (!b) return base;
  return Math.max(0, Math.min(5, base + (b.onda || 0)));
}
function consiglio(e, dk, b) {
  const rr = ripRange(e.ripetizioni), T = rirTarget(e, b), u = e.unita || '', st = STEP(u);
  const rirTxt = `RIR ${num(T)}`, scarico = b && b.scarico;
  if (e.progr === 'esplosivo') return { kg: null, testo: `${e.kgInizio ? `Palla da ${e.kgInizio} kg · ` : ''}massima velocità`, perche: 'Ogni ripetizione deve essere veloce come la prima: quando rallenti, la serie è finita. Non si aumenta il peso: alza il box di 5 cm o allunga il salto quando atterri morbido in tutte le ripetizioni.' };
  if (e.tipo === 'condizionamento' && e.progr === 'tempo') return { kg: null, testo: `${esc(e.ripetizioni)}`, perche: 'Ritmo che tieni fino alla fine, tecnica pulita anche nell\'ultimo giro. Scrivi nella nota quanti giri hai chiuso o com\'è andata: serve per il confronto ai test.' };
  if (e.progr === 'tempo' || !rr) return { kg: null, testo: `${esc(e.ripetizioni)} · fermo e preciso`, perche: 'Quando è facile in tutte le serie, aggiungi 5-10 secondi o passa alla versione più difficile.' };
  const pv = ultimo(e.id, dk, e.nome);
  if (e.pct && e.progr === 'carico') return percentuale(e, dk, T, u);
  if (/\d+\s*(s|min|m)\b/.test(e.ripetizioni) && e.progr === 'carico') {
    const fatti = pv ? pv.e.s.filter(x => kgN(x.kg) > 0) : [];
    const kg = fatti.length ? Math.max(...fatti.map(x => kgN(x.kg))) : e.kgInizio;
    return { kg, testo: `${num(kg)} kg · ${esc(e.ripetizioni)}`, perche: 'A tempo: usa un peso con cui tieni il ritmo fino alla fine di ogni giro. Quando è facile in tutti i giri, passa allo scatto successivo.' };
  }
  const sets = pv ? pv.e.s.filter(x => +x.rip > 0) : [];
  const conKg = sets.filter(x => kgN(x.kg) > 0);
  if (e.progr === 'reps' && !conKg.length) {
    if (!sets.length) return { kg: null, rip: rr[0], testo: `${rr[0]}${rr[1] > rr[0] ? '-' + rr[1] : ''} ripetizioni · ${rirTxt}`, perche: 'Corpo libero: fai ripetizioni pulite e controllate. Quando chiudi tutte le serie con il RIR richiesto, la volta dopo aggiungi 1-2 ripetizioni.' };
    const mn = Math.min(...sets.map(x => +x.rip));
    if (mn >= rr[1]) return { kg: null, rip: rr[1], testo: e.id === 'b3' ? `aggiungi 2,5 kg di zavorra · ${rr[0]} ripetizioni` : `versione più difficile · ${rr[0]} ripetizioni`, perche: `L'ultima volta hai fatto almeno ${rr[1]} ripetizioni in tutte le serie: è ora di rendere l'esercizio più duro.` };
    const obj = Math.min(rr[1] + 2, Math.max(rr[0], mn + 1));
    return { kg: null, rip: obj, testo: `${obj} ripetizioni per serie · ${rirTxt}`, perche: `L'ultima volta la serie peggiore è stata da ${mn}: prova ad aggiungerne una.` };
  }
  if (e.progr === 'distanza') {
    const last = conKg.length ? Math.max(...conKg.map(x => kgN(x.kg))) : null;
    const kg = last == null ? e.kgInizio : sets.length >= Math.min(e.serie, 3) ? last + st : last;
    return { kg, testo: `${num(kg)} kg ${esc(u)} · ${esc(e.ripetizioni)}`, perche: last == null ? 'Peso di partenza stimato. Cammina dritto, spalle basse, senza appoggiare.' : 'Se hai completato tutte le serie senza appoggiare, si sale di 4 kg.' };
  }
  if (!conKg.length) {
    if (e.kgInizio == null || e.var) return { kg: null, rip: rr[0], testo: `${rr[0]} ripetizioni · ${rirTxt}`, perche: `Prima volta con questo esercizio: con una serie di prova leggera trova il peso con cui faresti ${rr[0]} ripetizioni lasciandone ${num(T)} in canna.` };
    const r0 = (ripRange(e.ripBase) || rr)[0];
    const kg = arrot(e1(e.kgInizio, r0, 2) / (1 + (rr[0] + T) / 30), u);
    return { kg, rip: rr[0], testo: `${num(kg)} kg × ${rr[0]} · ${rirTxt}`, perche: `Peso di partenza stimato per te (82 kg, livello intermedio), ${esc(u)}. Prima serie di prova: se ti restano più di 4 ripetizioni sali di ${num(st)} kg, se meno di 1 scendi.` };
  }
  const last = Math.max(...conKg.map(x => kgN(x.kg)));
  const best = Math.max(...conKg.map(x => e1(kgN(x.kg), +x.rip, x.rir !== '' && x.rir != null ? +x.rir : T)));
  const pulito = conKg.every(x => +x.rip >= rr[0] && (x.rir === '' || x.rir == null || +x.rir >= Math.min(T, 1)));
  const mancate = conKg.some(x => +x.rip < rr[0]);
  let kg = best / (1 + (rr[0] + T) / 30), perche;
  if (scarico) { kg = Math.min(kg, last * 0.9); perche = 'Settimana di scarico: circa il 10% in meno, serie dimezzate, tanta tecnica.'; }
  else if (pulito) { kg = Math.max(kg, last + st); perche = `L'ultima volta (${fmtD(parse(pv.d))}) hai chiuso tutte le ripetizioni con ${num(last)} kg: sali di uno scatto.`; }
  else if (mancate) { kg = Math.min(kg, last); perche = `L'ultima volta (${fmtD(parse(pv.d))}) non hai chiuso tutte le ripetizioni: resta su ${num(last)} kg e prova a chiuderle.`; }
  else perche = `Calcolato dalle serie dell'ultima volta (${fmtD(parse(pv.d))}).`;
  kg = arrot(Math.min(Math.max(kg, last * (scarico ? 0.8 : 0.85)), last + 2 * st), u);
  return { kg, rip: rr[0], testo: `${num(kg)} kg × ${rr[0]} · ${rirTxt}`, perche };
}
// Mesocicli: chili = percentuale del massimo stimato (e1RM) dalle ultime 3 sedute registrate di quell'esercizio.
function massimoStimato(e, dk) {
  let best = 0, n = 0, prima = dk;
  while (n < 3) {
    const pv = ultimo(e.id, prima, e.orig || e.nome); if (!pv) break;
    for (const x of pv.e.s) if (kgN(x.kg) > 0 && +x.rip > 0) best = Math.max(best, e1(kgN(x.kg), +x.rip, x.rir !== '' && x.rir != null ? +x.rir : 2));
    prima = pv.d; n++;
  }
  if (best) return { kg: best, da: 'serie' };
  if (e.kgInizio) { const r0 = (ripRange(e.ripBase) || [5])[0]; return { kg: e1(e.kgInizio, r0, 2), da: 'stima' }; }
  return null;
}
function percentuale(e, dk, T, u) {
  const m = massimoStimato(e, dk), rr = ripRange(e.ripetizioni) || [3];
  if (!m) return { kg: null, rip: rr[0], testo: `${e.pct}% del massimo · ${esc(e.ripetizioni)}`, perche: 'Prima volta: trova un peso che ti lascia 3 ripetizioni in canna, la prossima volta l\'app calcola il resto.' };
  const kg = arrot(m.kg * e.pct / 100, u);
  const grappolo = /\+/.test(e.ripetizioni) ? ' Serie a grappolo: fai le ripetizioni prima del +, appoggia 20 secondi, poi le altre. Scrivi il totale nelle ripetizioni.' : '';
  return { kg, rip: rr[0], testo: `${num(kg)} kg · ${esc(e.ripetizioni)} · ${num(e.pct)}% del massimo`, perche: `Massimo stimato ${num(Math.round(m.kg))} kg ${m.da === 'serie' ? 'dalle serie che hai registrato' : 'dal peso di partenza della scheda'}. Deve restare veloce e pulito: se la ripetizione rallenta molto (grind), scendi di 2,5-5 kg.${grappolo}` };
}
const serieTxt = s => s.filter(x => x.kg || x.rip).map(x => `${x.kg ? num(x.kg) : '–'}×${x.rip || '–'}`).join(' · ');
const pieno = L => L && L.es && Object.values(L.es).some(e => (e.s || []).some(x => x.kg || x.rip));

// Orari del giorno: pasti spostati attorno a palestra, beach, calcetto e partita (regole del passo 3).
const DUR = { BT: 90, CA: 60, PB: 120, G: 75 };
function oraEv(e, s) {
  if (e === 'BT') return toMin(PASTI.orari.venerdiBeach.beach.split('-')[0]);
  if (e === 'CA') return toMin(s.oraCalcetto || S.orari.calcetto);
  return toMin(s.oraPartita || (s.partita === 6 ? '10:00' : '19:00'));
}
function orariGiorno(g, s, conPre) {
  const t = { colazione: 450, pranzo: 780, spuntino: 990, cena: 1230 }, ev = [];
  if (g.seduta) {
    let a = toMin(S.orari.palestra), nota = '';
    const sera = g.eventi.some(e => oraEv(e, s) >= 960);
    if (sera && a >= 840 && !g.leggera) { a = 420; nota = ' (al mattino: almeno 6 ore prima dello sport)'; }
    const b = a + (g.leggera ? SCHEDA.sedute[g.seduta].durataMin + 10 : DUR.G);
    ev.push({ n: `Palestra · seduta ${g.seduta}${nota}`, a, b });
    if (a >= 960) { t.spuntino = a - 90; t.cena = Math.max(t.cena, b + 45); }
    else if (a >= 660) { t.spuntino = a - 75; t.pranzo = b + 30; t.spuntino = Math.min(t.spuntino, t.pranzo - 120); }
    else { t.colazione = b + 15; t.pranzo = Math.max(t.pranzo, t.colazione + 240); }
  }
  for (const e of g.eventi) {
    const a = oraEv(e, s), b = a + DUR[e];
    ev.push({ n: EV[e], a, b });
    if (a >= 1020) { t.spuntino = a - 180; t.preSport = a - 75; t.cena = b + 30; }
    else if (a >= 660) {
      if (a - 180 >= 690) { t.pranzo = a - 180; t.preSport = a - 75; t.spuntino = b + 30; }
      else { t.preSport = a - 90; t.pranzo = b + 30; t.spuntino = Math.max(t.spuntino, t.pranzo + 180); }
    } else { t.colazione = Math.max(390, a - 150); t.preSport = Math.max(t.colazione + 45, a - 60); t.pranzo = Math.max(780, b + 45); }
  }
  if (!conPre) delete t.preSport;
  else if (t.preSport == null) t.preSport = t.spuntino;
  return { t, ev };
}
function agenda(g, m, s) {
  const { t, ev } = orariGiorno(g, s, !!m.pasti.preSport);
  return [...SLOTS.filter(k => m.pasti[k]).map(k => ({ a: t[k], slot: k })), ...ev.map(e => ({ a: e.a, ev: e }))].sort((x, y) => x.a - y.a || (x.ev ? 1 : -1));
}

// ---------- Viste ----------
function chips(c) {
  const mon = parse(ui.wk);
  return `<div class="chips">${c.p.giorni.map((g, i) => { const d = addD(mon, i); return `<button class="chip t-${g.tipo}" data-act="giorno" data-i="${i}" aria-pressed="${i === ui.g}" aria-label="${NOMIG[i]} ${d.getDate()}, ${TIPI[g.tipo]}"><b>${g.giorno}</b><span>${d.getDate()}</span>${ymd(d) === oggiK ? '<i>oggi</i>' : ''}</button>`; }).join('')}</div>`;
}
function barre(tot, ob) {
  const r = [['kcal', 'Calorie', 'kcal'], ['p', 'Proteine', 'g'], ['c', 'Carboidrati', 'g'], ['f', 'Grassi', 'g']];
  return `<div class="barre">${r.map(([k, n, u]) => { const v = tot[k], o = ob[k], pc = Math.round(v / o * 100); return `<div class="bar"><span>${n}</span><span class="bt"><i class="${pc > 110 ? 'over' : ''}" style="width:${Math.min(100, pc)}%"></i></span><span class="bv">${v} / ${o} ${u}</span></div>`; }).join('')}</div>`;
}
function orarioEv(e) {
  const o = PASTI.orari;
  if (e === 'BT') return `${EV[e]} ${o.venerdiBeach.beach}`;
  if (e === 'CA') return `${EV[e]} (sera)`;
  return EV[e];
}
function bloccoTxt(b) {
  if (!b) return null;
  if (b.w) return `${esc(b.nome)} · settimana ${b.sett} (${b.k} di ${b.tot}) · ${esc(b.w.titolo)}`;
  return `Blocco ${b.n} · ${esc(b.nome)} · settimana ${b.sett} di 4 · ${esc(SCHEDA.ondaSettimanale[b.sett])}`;
}
// Anello del giorno: proteine, carboidrati e grassi in proporzione alle calorie, totale al centro.
function anello(g) {
  const k = [g.proteine * 4, g.carboidrati * 4, g.grassi * 9], tot = k.reduce((a, b) => a + b, 0) || 1, C = 2 * Math.PI * 50, gap = 4;
  const col = ['#fff', '#ff8a70', '#9fb2ff']; let off = 0;
  const arc = k.map((v, i) => { const l = Math.max(0, v / tot * C - gap); const a = `<circle cx="60" cy="60" r="50" fill="none" stroke="${col[i]}" stroke-width="12" stroke-linecap="round" stroke-dasharray="${l.toFixed(1)} ${C.toFixed(1)}" stroke-dashoffset="${(-off).toFixed(1)}"/>`; off += v / tot * C; return a; }).join('');
  return `<div class="ring" role="img" aria-label="${g.kcal} kcal"><svg viewBox="0 0 120 120"><circle cx="60" cy="60" r="50" fill="none" stroke="rgba(255,255,255,.15)" stroke-width="12"/>${arc}</svg><div><b>${g.kcal}</b><span>kcal</span></div></div>`;
}
const V = {};
V.giorno = c => {
  const g = c.p.giorni[ui.g], m = c.menu[ui.g], d = addD(parse(ui.wk), ui.g), b = bloccoDi(d);
  const sed = g.seduta ? SCHEDA.sedute[g.seduta] : null;
  const acqua = num(SETTIMANA.costanti.acquaBaseL + (g.eventi.length ? 0.75 : 0) + (g.seduta ? 0.5 : 0));
  return `${chips(c)}
  <div class="two"><div>
  <section class="hero t-${g.tipo}">
    <div class="row" style="justify-content:space-between"><h2>${NOMIG[ui.g]} ${d.getDate()} ${MESIL[d.getMonth()]}</h2><span class="tipo">${TIPI[g.tipo]}</span></div>
    <div class="anello">${anello(g)}
    <div class="macro"><div><i style="background:#fff"></i><span>Proteine</span><b class="num">${g.proteine} g</b></div><div><i style="background:#ff8a70"></i><span>Carboidrati</span><b class="num">${g.carboidrati} g</b></div><div><i style="background:#9fb2ff"></i><span>Grassi</span><b class="num">${g.grassi} g</b></div><div><i style="background:#7fd6ff;border-radius:2px"></i><span>Acqua</span><b class="num">${acqua} L</b></div></div></div>
    ${g.eventi.length ? `<div class="ev">${g.eventi.map(e => `<span>${esc(orarioEv(e))}</span>`).join('')}</div>` : ''}
  </section>
  <section class="card">
    ${sed ? `<h3>Seduta ${g.seduta} · ${esc(sed.nome)}</h3><p class="mut">${sed.durataMin} minuti più ${SCHEDA.riscaldamento.durataMin} di riscaldamento${b ? `<br>${bloccoTxt(b)}` : ''}</p><button class="btn" data-act="apri-seduta" data-s="${g.seduta}">Apri la seduta</button>`
      : `<h3>Niente palestra oggi</h3><p class="mut">${g.eventi.includes('PB') ? 'Giorno di partita: pasto principale 3 ore prima, pre-sport 60-90 minuti prima.' : g.eventi.length ? 'Lo sport del giorno basta. Pre-sport 60-90 minuti prima.' : 'Recupero. Se ti va, fai la prehab a casa (15 minuti).'}</p><button class="btn sec" data-act="apri-seduta" data-s="P">Prehab a casa</button>`}
  </section></div><div>
  <section class="card"><h3>La giornata, ora per ora</h3>
    <ul class="lista agenda">${agenda(g, m, c.s).map(x => { if (x.ev) return `<li class="ag ev"><span class="ora">${hhmm(x.a)}</span><span><b>${esc(x.ev.n)}</b><br><span class="sm mut">fino alle ${hhmm(x.ev.b)}</span></span></li>`; const p = m.pasti[x.slot]; return `<li class="ag"><span class="ora">${hhmm(x.a)}</span><span><b>${SLOTN[x.slot]}</b> · ${esc(p.nome)}<br><span class="sm mut">${p.righe.map(r => `${esc(r.nome)} ${qty(r)}`).join(', ')}</span></span></li>`; }).join('')}</ul>
    <p class="sm mut">Gli orari si adattano a palestra e partite. Puoi cambiare l'ora della palestra e delle partite nella sezione Settimana.</p>
    <div style="margin-top:12px">${barre(m.totale, m.obiettivo)}</div>
    <p><button class="btn sec" data-act="tab" data-t="pasti">Cambia i pasti</button></p>
  </section></div></div>`;
};
V.settimana = c => {
  const s = c.s, mon = parse(ui.wk), b = bloccoDi(mon);
  const seg = (nome, k, opz) => `<div class="seg" role="group" aria-label="${nome}"><span>${nome}</span>${opz.map(([v, l]) => `<button data-act="imp" data-k="${k}" data-v="${v}" aria-pressed="${String(s[k]) === String(v)}">${l}</button>`).join('')}</div>`;
  return `<h2>La tua settimana</h2>
  <p class="mut">${b ? bloccoTxt(b) : 'Fuori dai blocchi della scheda: ' + esc(SCHEDA.dopoAprile)}</p>
  <div class="two"><section class="card"><h3>Partite di questa settimana</h3>
    ${seg('Calcetto', 'calcetto', [['null', 'Nessuno'], [0, 'Lun'], [1, 'Mar'], [2, 'Mer'], [3, 'Gio']])}
    ${seg('Partita di beach', 'partita', [['null', 'Nessuna'], [1, 'Mar'], [6, 'Dom']])}
    <div class="orari">
      <label>Palestra di solito alle<input type="time" step="900" data-ora="palestra" value="${esc(S.orari.palestra)}"></label>
      ${s.calcetto != null ? `<label>Calcetto alle<input type="time" step="900" data-ora="calcetto" value="${esc(s.oraCalcetto || S.orari.calcetto)}"></label>` : ''}
      ${s.partita != null ? `<label>Partita alle<input type="time" step="900" data-ora="partita" value="${hh2(oraEv('PB', s))}"></label>` : ''}
    </div>
    <p class="sm mut">L'allenamento di beach del venerdì è sempre incluso. Le sedute A, B e C si spostano da sole secondo le regole del passo 1; la seduta D (spalle e addominali leggera) resta sempre il giovedì. Le gambe pesanti (A) restano lontane dalle partite; B (petto e bicipiti) e C (schiena, spalle e tricipiti) possono stare anche nei giorni di sport. La scelta resta anche per le settimane successive finché non la cambi.</p>
  </section>
  <section class="card"><ul class="lista">${c.p.giorni.map((g, i) => { const d = addD(mon, i); return `<li><button class="giornata t-${g.tipo}${ymd(d) === oggiK ? ' oggi' : ''}" data-act="vai-giorno" data-i="${i}"><span class="st"></span><span class="gd">${g.giorno}<small>${fmtD(d)}</small></span><span><b>${TIPI[g.tipo]}</b><br><span class="sm mut">${[g.seduta ? 'Seduta ' + g.seduta : '', ...g.eventi.map(e => EV[e])].filter(Boolean).join(' · ') || 'Recupero'}</span></span><span class="k">${g.kcal}</span></button></li>`; }).join('')}</ul>
  ${c.p.giorni[3].seduta && c.p.giorni[3].seduta !== 'D' ? `<p class="nota">Questa settimana giovedì serve per la seduta ${c.p.giorni[3].seduta}: con queste partite non c'è altro posto. La seduta D salta, riprende la settimana prossima.</p>` : ''}
  <p class="sm mut" style="margin-bottom:0">Media della settimana: <b>${c.p.mediaKcal} kcal</b> al giorno.</p></section></div>`;
};
// Panoramica del programma: blocchi, mesocicli settimana per settimana, blocco e settimana attuali evidenziati.
function panoramica(d) {
  const nomi = {}; for (const [k, s] of Object.entries(SCHEDA.sedute)) s.esercizi.forEach(e => { nomi[e.id] = { n: e.nome, s: k }; });
  const att = bloccoDi(d), f = x => fmtD(parse(x));
  const cur = b => att && att.n === b.n;
  const sett = b => b.settimane.map(w => {
    const ini = addD(parse(b.inizio), 7 * (w.n - (b.settimanaIniziale || 1))), qui = cur(b) && att.sett === w.n;
    const txt = v => String(v && typeof v === 'object' ? v.testo : v).replace(/\s+rec\s+(\d+)\s*s?$/, ' · recupero $1 s');
    const righe = Object.entries(w.prescr).map(([k, v]) => {
      if (k.startsWith('+')) return `<li><b>${esc(v.nome)}</b> <span class="mut">(seduta ${esc(k[1])}, in più)</span>: ${v.serie > 1 ? v.serie + ' x ' : ''}${esc(v.ripetizioni)}</li>`;
      const n = nomi[k] || { n: k, s: '' };
      return `<li><b>${esc(n.n)}</b> <span class="mut">(seduta ${esc(n.s)})</span>: ${esc(txt(v))}</li>`;
    }).join('');
    return `<details class="msett${qui ? ' ora' : ''}"${qui ? ' open' : ''}><summary>Settimana ${w.n} · ${fmtD(ini)} · ${esc(w.titolo)}${w.scarico ? ' · scarico' : ''}${w.test ? ' · test' : ''}${qui ? ' · <b>questa settimana</b>' : ''}</summary><ul class="ing sm">${righe}</ul>${w.test ? `<p class="sm">${esc(w.test)}</p>` : ''}<p><button class="mini" data-act="apri-sett" data-d="${ymd(ini)}">Apri le sedute di questa settimana</button></p></details>`;
  }).join('');
  const blocchi = SCHEDA.blocchi.filter((b, i, a) => !(i > 0 && a[i - 1].nome === b.nome && !b.settimane));
  const fine = n => { const xs = SCHEDA.blocchi.filter(x => x.nome === n); return xs[xs.length - 1].fine; };
  const item = b => {
    const rip = !b.settimane && SCHEDA.blocchi.filter(x => x.nome === b.nome).length > 1;
    const qui = att && (att.n === b.n || (rip && att.nome === b.nome));
    return `<li class="mblocco${qui ? ' ora' : ''}"><div class="row" style="justify-content:space-between"><b>${esc(b.nome)}</b><span class="sm mut">${f(b.inizio)} – ${f(rip ? fine(b.nome) : b.fine)}${b.settimane ? ` · ${b.settimane.length} settimane` : ''}</span></div>
      ${qui ? '<span class="tag">Sei qui</span>' : ''}${b.obiettivo ? `<p class="sm" style="margin:4px 0">${esc(b.obiettivo)}</p>` : ''}${b.cambiBase ? `<details><summary class="sm">Esercizi diversi dalla Base per tutto il mesociclo</summary><ul class="ing sm">${Object.entries(b.modifiche).map(([k, v]) => { const n = nomi[k] || { n: k, s: '' }, t = String(v && typeof v === 'object' ? v.testo : v); return /^\d/.test(t) ? `<li>Seduta ${esc(n.s)}: ${esc(n.n)}, <b>${esc(t)}</b> (meno volume)</li>` : `<li>Seduta ${esc(n.s)}: ${esc(n.n)} → <b>${esc(t)}</b></li>`; }).join('')}</ul></details>` : ''}${rip ? '<p class="sm mut" style="margin:4px 0">Blocchi di 4 settimane (3 di lavoro + 1 di scarico) fino a fine settembre.</p>' : ''}${b.settimane ? sett(b) : ''}</li>`;
  };
  const inMeso = att && att.settimane;
  return `<details class="card programma"${inMeso ? '' : ' open'}><summary><b>Programma: mesocicli e blocchi</b>${att ? `&nbsp;· ora: ${esc(att.nome)}` : ''}</summary>
    <p class="sm mut">Le prescrizioni di ogni settimana compaiono da sole dentro le sedute (squat e panca con la % del massimo, i chili li calcola l'app). Fonte: ${esc(SCHEDA.mesocicli.fonte)}.</p>
    <ol class="mlista">${blocchi.map(item).join('')}</ol>
    <details><summary>Principi dei mesocicli</summary><ul class="ing sm">${SCHEDA.mesocicli.principi.map(x => `<li>${esc(x)}</li>`).join('')}</ul><p class="sm mut">${esc(SCHEDA.mesocicli.nonUsati)}</p></details></details>`;
}
// Riquadro della stagione con la scelta automatica o manuale.
function stagioneBox(st) {
  const b = (v, l) => `<button data-act="stagione" data-v="${v}" aria-pressed="${(S.stagione || 'auto') === v}">${l}</button>`;
  return `<div class="nota stag st-${st.k}"><b>Stagione: ${esc(st.nome)}</b>${st.auto ? ' (automatica)' : ' (scelta da te)'}. ${esc(st.testo)}
    ${st.regole ? `<details><summary>Cosa cambia</summary><ul class="ing">${st.regole.map(x => `<li>${esc(x)}</li>`).join('')}</ul></details>` : ''}
    <div class="seg" role="group" aria-label="Stagione"><span>Modalità</span>${b('auto', 'Automatica')}${b('costruzione', 'Costruzione')}${b('definizione', 'Definizione')}</div></div>`;
}
// Come si fa: foto animata (due pose che si alternano), omini giusto/sbagliato e punti da ricordare.
// Se hai scelto una variante, foto e omini non valgono più e non si mostrano.
function tecnica(e, aperto = true) {
  if (e.var) return '';
  const foto = e.foto ? `<div class="foto" aria-label="Animazione: ${esc(e.orig || e.nome)}" role="img"><img src="anim/${esc(e.foto)}-0.webp" alt="" loading="lazy" width="240" height="160"><img class="f2" src="anim/${esc(e.foto)}-1.webp" alt="" loading="lazy" width="240" height="160"></div>` : '';
  const oid = e.oid || e.id, om = typeof OMINI !== 'undefined' ? OMINI.testo(oid) : null;
  const omini = om ? `<div class="omini"><figure class="si">${OMINI.svg(oid, true)}<figcaption><b>Giusto</b> ${esc(om.si)}</figcaption></figure><figure class="no">${OMINI.svg(oid, false)}<figcaption><b>Sbagliato</b> ${esc(om.no)}</figcaption></figure></div>` : '';
  const t = e.tecnica;
  const liste = t ? `<div class="tec2"><div><b class="ok">Fai così</b><ul>${t.si.map(x => `<li>${esc(x)}</li>`).join('')}</ul></div><div><b class="ko">Evita</b><ul>${t.no.map(x => `<li>${esc(x)}</li>`).join('')}</ul></div></div>` : '';
  if (!foto && !omini && !liste) return '';
  return `${aperto ? foto : ''}<details class="tec"${aperto ? ' open' : ''}><summary>${aperto ? 'Giusto e sbagliato' : 'Come si fa'}</summary>${aperto ? '' : foto}${omini}${liste}${foto ? `<p class="sm mut">${esc(SCHEDA.fotoFonte)}</p>` : ''}</details>`;
}
V.palestra = c => {
  const g = c.p.giorni[ui.g], d = addD(parse(ui.wk), ui.g), dk = ymd(d), b = bloccoDi(d);
  const sid = ui.sed || g.seduta || 'A';
  const st = stagioneDi(d), { es, note } = esercizi(sid, sid === 'P' ? null : b, sid === 'P' ? null : st);
  es.forEach(e => { e.orig = e.nome; const vi = S.varianti[e.id]; if (vi && e.alternative && e.alternative[vi - 1]) { e.nome = e.alternative[vi - 1]; e.nomeEN = ''; e.var = vi; } });
  ultimiEs = Object.fromEntries(es.map(e => [e.id, e]));
  const L = S.log[dk] || { es: {} };
  const risc = SCHEDA.riscaldamento.esercizi.filter(e => !(sid !== 'P' && SCHEDA.sedute[sid].saltaPogoRiscaldamento && e.id === 'r8'));
  const contatti = b && sid === 'A' ? Math.round(((b.w && b.w.contattiA) || b.contattiA) * (b.scarico && !(b.w && b.w.contattiA) ? 0.5 : 1)) : null;
  const rir = '<option value=""></option>' + [0, 1, 2, 3, 4].map(n => `<option>${n}</option>`).join('');
  const card = e => {
    const E = (L.es || {})[e.id] || { s: [], note: '' }, pv = ultimo(e.id, dk), cs = consiglio(e, dk, sid === 'P' ? null : b), tr = SCHEDA.tipiRipetizioni[e.tipo];
    let righe = '';
    for (let i = 0; i < e.serie; i++) {
      const v = E.s[i] || {}, p = pv ? (pv.e.s[i] || pv.e.s[pv.e.s.length - 1] || {}) : {};
      const at = `data-es="${esc(e.id)}" data-sed="${sid}" data-d="${dk}" data-i="${i}"`;
      righe += `<div class="set"><span>Serie ${i + 1}</span>
        <label><input inputmode="decimal" data-log="kg" ${at} value="${esc(v.kg || '')}" placeholder="${esc(cs.kg != null ? num(cs.kg) : p.kg || '')}" aria-label="Chili serie ${i + 1}"><small>kg</small></label>
        <label><input inputmode="numeric" data-log="rip" ${at} value="${esc(v.rip || '')}" placeholder="${esc(cs.rip || p.rip || '')}" aria-label="Ripetizioni serie ${i + 1}"><small>rip</small></label>
        <label><select data-log="rir" ${at} aria-label="RIR serie ${i + 1}">${rir.replace(`<option>${v.rir}</option>`, `<option selected>${v.rir}</option>`)}</select><small title="Ripetizioni in riserva: quante ne avresti ancora a fine serie">RIR</small></label></div>`;
    }
    return `<article class="card es${e.nuovo ? ' nuovo' : ''}${e.super ? ' ss' + (e.super.primo ? ' ss1' : ' ss2') : ''}">
      <div class="row" style="justify-content:space-between;align-items:baseline"><h3>${esc(e.nome)}</h3><span class="pres">${e.serie} × ${esc(e.ripetizioni)}</span></div>
      <div class="cons">${tr ? `<span class="tipor tr-${e.tipo}">${esc(tr.nome)}</span>` : ''}<b>Oggi: ${cs.testo}</b><span class="sm mut">${cs.perche}</span></div>
      ${e.nomeEN ? `<div class="en">${esc(e.nomeEN)}</div>` : ''}
      ${tecnica(e)}
      <p class="sm" style="margin:6px 0">${[/RIR|RPE/.test(e.intensita || '') ? '' : e.intensita, e.recuperoSec ? `recupero ${e.recuperoSec} s` : '', e.contatti ? `${e.contatti} contatti` : '', e.note].filter(Boolean).map(esc).join(' · ')}</p>
      <div class="row vid"><a class="lnk" href="${yt(e.nome + ' esecuzione corretta')}" target="_blank" rel="noopener noreferrer">Video: come si fa</a>${e.nomeEN ? `<a class="lnk" href="${yt(e.nomeEN + ' proper form')}" target="_blank" rel="noopener noreferrer">Video in inglese</a>` : ''}</div>
      ${e.alternative ? `<label class="var"><span class="sm mut">Esercizio da fare</span><select data-variante="${esc(e.id)}" aria-label="Variante di ${esc(e.orig)}"><option value="0">${esc(e.orig)} (scheda)</option>${e.alternative.map((a, i) => `<option value="${i + 1}"${e.var === i + 1 ? ' selected' : ''}>${esc(a)}</option>`).join('')}</select></label>` : ''}
      ${e.fascio ? `<span class="tag fascio">${esc(e.fascio)}</span> ` : ''}${e.funzione ? `<span class="tag core">${e.funzione === 'condizionamento' ? 'Finisher' : 'Core · ' + esc(e.funzione)}</span> ` : ''}${e.cambiato ? `<span class="tag">Al posto di: ${esc(e.base)}</span> ` : ''}${e.mod && !e.cambiato ? `<span class="tag">${esc(e.modDa)}: ${esc(e.mod)}</span> ` : ''}${e.nuovo ? `<span class="tag">${esc(e.nuovo)}</span> ` : ''}${e.stag ? '<span class="tag">Solo in Definizione</span>' : ''}
      ${e.super ? `<p class="super">${e.super.primo ? `<b>Superserie</b> con ${esc(e.super.con)}: finita la serie passa subito all'altro esercizio.` : `<b>Superserie</b> con ${esc(e.super.con)}: dopo questa serie recupera ${e.recuperoSec} secondi e ricomincia.`}</p>` : ''}
      ${pv ? `<p class="prev">Ultima volta (${fmtD(parse(pv.d))}${pv.e.nome && pv.e.nome !== e.nome ? ', ' + esc(pv.e.nome) : ''}): ${esc(serieTxt(pv.e.s))}</p>` : ''}
      ${righe}
      <div class="row" style="margin-top:8px">${e.recuperoSec ? `<button class="mini" data-act="timer" data-s="${e.recuperoSec}">Avvia recupero ${e.recuperoSec} s</button>` : ''}
      <input data-nota="${esc(e.id)}" data-sed="${sid}" data-d="${dk}" value="${esc(E.note || '')}" placeholder="Nota (sensazioni, attrezzo…)" aria-label="Nota esercizio" style="flex:1 1 200px"></div>
    </article>`;
  };
  return `${chips(c)}
  <div class="seg" role="group" aria-label="Seduta">${['A', 'B', 'C', 'D', 'P'].map(x => `<button data-act="seduta" data-s="${x}" aria-pressed="${x === sid}">${SEDN[x]}${x === g.seduta ? ' ·  oggi' : ''}</button>`).join('')}</div>
  <h2>${sid === 'P' ? 'Prehab a casa' : `${SEDN[sid]} · ${esc(SCHEDA.sedute[sid].nome)}`}</h2>
  <p class="mut">${NOMIG[ui.g]} ${fmtD(d)}${sid !== 'P' ? ` · circa ${SCHEDA.sedute[sid].durataMin + SCHEDA.riscaldamento.durataMin} minuti` : ''}${b && sid !== 'P' ? `<br>${bloccoTxt(b)}` : ''}${contatti ? ` · salti: circa ${contatti} contatti in totale` : ''}</p>
  ${sid !== 'P' ? '<div class="nota"><b>Cos\'è il RIR?</b> Vuol dire "ripetizioni in riserva": quante ripetizioni potresti ancora fare a fine serie, con buona tecnica. RIR 2 = ti fermi quando ne avresti ancora 2. RIR 0 = non ne faresti neanche una in più. Dopo ogni serie segna il tuo RIR: serve alla dashboard per consigliarti il peso.</div>' : ''}
  ${!b && sid !== 'P' ? `<div class="nota">Questa data è fuori dai blocchi della scheda (7 dicembre 2026 - ${esc(SCHEDA.fineBlocchi)}): ${esc(SCHEDA.dopoAprile)}.</div>` : ''}
  ${panoramica(d)}
  ${sid !== 'P' ? stagioneBox(st) : ''}
  ${b && b.w && sid !== 'P' && b.obiettivo ? `<details class="meso"><summary>${esc(b.nome)}: come funziona</summary><p>${esc(b.obiettivo)}</p><ul class="ing">${SCHEDA.mesocicli.principi.map(x => `<li>${esc(x)}</li>`).join('')}</ul><p class="sm mut">${esc(SCHEDA.mesocicli.rpe)} ${esc(SCHEDA.mesocicli.nonUsati)}</p><p class="sm mut">Fonte: ${esc(SCHEDA.mesocicli.fonte)}.</p></details>` : ''}
  ${b && b.scarico && sid !== 'P' ? `<div class="nota">Settimana di scarico: serie già dimezzate, carichi più bassi, salti ridotti.${b.w ? '' : ' A fine settimana fai il test del salto e segnalo nel Diario.'}</div>` : ''}
  ${b && b.w && b.w.test && sid !== 'P' ? `<div class="nota"><b>Settimana di test.</b> ${esc(b.w.test)}</div>` : ''}
  ${sid !== 'P' && SCHEDA.sedute[sid].perche ? (SCHEDA.sedute[sid].leggera ? `<div class="nota"><b>Perché è leggera.</b> ${esc(SCHEDA.sedute[sid].perche)}<ul class="ing">${(SCHEDA.sedute[sid].regole || []).map(x => `<li>${esc(x)}</li>`).join('')}</ul></div>` : `<details><summary>Perché è fatta così</summary><p>${esc(SCHEDA.sedute[sid].perche)}</p></details>`) : ''}
  ${note.map(n => `<div class="nota">${esc(n)}</div>`).join('')}
  ${g.tipo === 'partita' && sid !== 'P' ? '<div class="nota">Oggi c\'è la partita: niente palestra.</div>' : ''}
  <details><summary>Come scegliere peso e ripetizioni</summary>${Object.values(SCHEDA.tipiRipetizioni).map(t => `<p><b>${esc(t.nome)}.</b> ${esc(t.testo)}</p>`).join('')}<ul class="ing">${SCHEDA.progressione.map(r => `<li>${esc(r)}</li>`).join('')}</ul><p><b>Core.</b> ${esc(SCHEDA.core.perche)}</p><ul class="ing">${Object.entries(SCHEDA.core.funzioni).map(([k, v]) => `<li><b>${esc(k)}</b>: ${esc(v)}</li>`).join('')}</ul><p class="sm mut">Il peso consigliato si aggiorna da solo con quello che scrivi nel diario. Se la tecnica peggiora, scendi di peso anche se il consiglio dice di salire.</p></details>
  ${sid !== 'P' ? `<details><summary>Riscaldamento · ${SCHEDA.riscaldamento.durataMin} minuti</summary><ul class="ing">${risc.map(e => `<li class="rsc"><a class="lnk-in" href="${yt((e.nomeEN || e.nome) + ' exercise')}" target="_blank" rel="noopener noreferrer">${esc(e.nome)}</a> · ${e.serie > 1 ? e.serie + ' × ' : ''}${esc(e.ripetizioni)}${e.intensita ? ' · ' + esc(e.intensita) : ''}${tecnica(e, false)}</li>`).join('')}</ul></details>` : ''}
  ${(() => {
    // Nei mesocicli: prima la scheda del mesociclo (esercizi prescritti dal Word per questa settimana), poi i complementari, poi core e defaticamento.
    if (!(b && b.w && sid !== 'P')) return es.map((e, i) => (e.gruppo === 'core' && (!es[i - 1] || es[i - 1].gruppo !== 'core') ? `<h3 class="sez">Core</h3><p class="sm mut" style="margin-top:2px">${esc(SCHEDA.core.perche)}</p>` : '') + card(e)).join('');
    const meso = es.filter(e => e.wPres && e.gruppo !== 'core'), comp = es.filter(e => !e.wPres && e.gruppo !== 'core'), core = es.filter(e => e.gruppo === 'core');
    const tab = meso.map(e => `<tr><td>${esc(e.nome)}</td><td class="num">${e.serie} × ${esc(e.ripetizioni)}</td><td>${e.pct ? num(e.pct) + '%' : ''}</td><td>${e.recuperoSec ? e.recuperoSec + ' s' : ''}</td></tr>`).join('');
    return `<section class="card mscheda"><h3>Scheda ${esc(b.nome.split(' · ')[0])} · settimana ${b.sett}</h3><p class="sm mut">${esc(b.w.titolo)}. Questi sono gli esercizi del protocollo per questa settimana: serie, ripetizioni, % del massimo e recuperi già impostati. I chili per squat, stacco e panca li calcola l'app dalla percentuale.</p>${(() => { const ch = es.filter(e => e.cambiato || (e.nuovo && e.wPres)); return ch.length ? `<p class="sm"><b>Diverso dalla Base:</b> ${ch.map(e => e.base && e.cambiato ? `${esc(e.base)} → ${esc(e.nome)}` : `${esc(e.nome)} (in più)`).join(' · ')}</p>` : ''; })()}<table class="mtab"><thead><tr><th>Esercizio</th><th>Serie × rip.</th><th>%</th><th>Rec.</th></tr></thead><tbody>${tab}</tbody></table></section>
      <h3 class="sez">Protocollo del mesociclo</h3>${meso.map(card).join('')}
      ${comp.length ? `<h3 class="sez">Complementari</h3><p class="sm mut" style="margin-top:2px">Esercizi dello split (${esc(SCHEDA.sedute[sid].nome.toLowerCase())}) che completano la seduta. Se sei di corsa, sono i primi da accorciare.</p>${comp.map(card).join('')}` : ''}
      ${core.length ? `<h3 class="sez">Core e defaticamento</h3>${core.map(card).join('')}` : ''}`;
  })()}
  <details><summary>Quando adattare la seduta</summary><ul class="ing">${SCHEDA.autoregolazione.map(r => `<li>${esc(r)}</li>`).join('')}</ul></details>
  <p class="sm mut">Le serie si salvano mentre scrivi. Il numero grigio è quello dell'ultima volta.</p>`;
};
V.pasti = c => {
  const g = c.p.giorni[ui.g], m = c.menu[ui.g], s = c.s, d = addD(parse(ui.wk), ui.g);
  const dr = s.drink || [], drTot = dr.reduce((t, x) => t + x.kcal, 0), bud = PASTI.alcol.budgetSettimanaKcal;
  return `${chips(c)}
  <h2>Pasti di ${NOMIG[ui.g].toLowerCase()} ${d.getDate()}</h2>
  <p><span class="tipo t-${g.tipo}">${TIPI[g.tipo]}</span></p>
  <div class="two"><div>
  ${(() => { const or = orariGiorno(g, s, !!m.pasti.preSport); return `<div class="ev" style="margin:4px 0 2px">${or.ev.map(e => `<span>${esc(e.n)} ${hhmm(e.a)}-${hhmm(e.b)}</span>`).join('')}</div>`; })()}
  ${SLOTS.filter(k => m.pasti[k]).map(k => { const p = m.pasti[k], ora = orariGiorno(g, s, !!m.pasti.preSport).t[k]; return `<section class="card pasto"><h3><span><span class="ora">${hhmm(ora)}</span> ${SLOTN[k]}</span> <small>${p.macro.kcal} kcal · ${p.macro.p} g prot.</small></h3>
    <select data-scelta="${k}" aria-label="Opzione per ${SLOTN[k]}">${PASTI.pasti[k].map(o => `<option value="${esc(o.id)}"${o.id === p.id ? ' selected' : ''}>${esc(o.id)} · ${esc(o.nome)}${o.fuori ? ' (fuori casa)' : ''}</option>`).join('')}</select>
    <ul class="ing">${p.righe.map(r => `<li>${esc(r.nome)} <span class="q">${qty(r)}</span>${r.extraRiposo ? ' <span class="mut sm">(extra giorno di riposo)</span>' : ''}</li>`).join('')}</ul>
    <p class="sm mut" style="margin:0">${esc(p.prep)}</p>
    ${(() => { const o = PASTI.pasti[k].find(x => x.id === p.id) || {}, r = o.ricetta; return r ? `<details class="ric"><summary>Ricetta e procedimento</summary><p class="sm mut">Tempo: ${esc(r.tempo)} · dosi per una persona, già calcolate per oggi</p><ul class="ing">${p.righe.map(x => `<li>${esc(x.nome)} <span class="q">${qty(x)}</span></li>`).join('')}</ul><ol class="passi">${r.passi.map(x => `<li>${esc(x)}</li>`).join('')}</ol>${o.video ? `<a class="lnk" href="${yt(o.video)}" target="_blank" rel="noopener noreferrer">Video della ricetta su YouTube</a>` : ''}</details>` : ''; })()}</section>`; }).join('')}
  </div><div>
  <section class="card"><h3>Totale del giorno</h3><div style="margin-top:10px">${barre(m.totale, m.obiettivo)}</div>
  <p class="sm mut">Le porzioni di pasta, riso, pane, patate e avena si ricalcolano da sole quando cambi opzione o tipo di giornata.</p>
  ${Object.keys(s.scelte[g.giorno] || {}).length ? '<button class="btn sec" data-act="reset-scelte">Torna alle proposte del piano</button>' : ''}</section>
  <section class="card"><h3>Drink della settimana</h3>
    <div class="bar" style="margin:10px 0"><span>Budget</span><span class="bt"><i class="${drTot > bud ? 'over' : ''}" style="width:${Math.min(100, Math.round(drTot / bud * 100))}%"></i></span><span class="bv">${drTot} / ${bud} kcal</span></div>
    <div class="row"><select id="drink-sel" aria-label="Drink" style="flex:1 1 180px">${PASTI.alcol.drink.map((x, i) => `<option value="${i}">${esc(x.nome)} · ${x.kcal} kcal</option>`).join('')}</select><button class="btn" data-act="drink-add">Aggiungi a ${g.giorno}</button></div>
    ${dr.length ? `<ul class="ing">${dr.map((x, i) => `<li>${esc(x.giorno)} · ${esc(x.nome)} <span class="q">${x.kcal} kcal</span> <button class="mini" data-act="drink-del" data-i="${i}" aria-label="Togli">Togli</button></li>`).join('')}</ul>` : '<p class="sm mut">Nessun drink segnato questa settimana.</p>'}
    <ul class="ing sm">${PASTI.alcol.regole.map(r => `<li>${esc(r)}</li>`).join('')}</ul></section>
  <details><summary>Regole sugli orari</summary>${Object.entries({ calcettoSera: 'Calcetto la sera', partita: 'Giorno di partita' }).map(([k, n]) => `<p><b>${n}</b><br>${Object.entries(PASTI.orari[k]).map(([a, b]) => `${esc(SLOTN[a] || a.replace(/([A-Z])/g, ' $1').toLowerCase())}: ${esc(b)}`).join('<br>')}</p>`).join('')}</details>
  <details><summary>Sostituzioni</summary><ul class="ing">${PASTI.sostituzioni.map(x => `<li><b>${esc(x.da)}</b> → ${esc(x.a)}</li>`).join('')}</ul></details>
  </div></div>`;
};
function quantita(v) {
  const peso = v.g >= 1000 ? `${num((v.g / 1000).toFixed(1))} kg` : `${v.g} g`;
  if (v.confezioni && v.confNome) return `${v.confezioni} × ${v.confNome}`;
  if (v.pezzi) return `${v.pezzi} pz · ${peso}`;
  return peso;
}
V.spesa = c => {
  const L = listaSpesa(PASTI, c.menu), chk = c.s.spesa || {};
  const tutte = L.flatMap(r => r.voci), prese = tutte.filter(v => chk[v.id]).length, mon = parse(ui.wk);
  return `<h2>Lista della spesa</h2>
  <p class="mut">Per tutta la settimana ${fmtD(mon)} – ${fmtD(addD(mon, 6))}, calcolata dai pasti scelti. Presi ${prese} di ${tutte.length}.</p>
  <div class="row"><button class="btn sec" data-act="nascondi" aria-pressed="${ui.nascondi}">${ui.nascondi ? 'Mostra anche i presi' : 'Nascondi i presi'}</button><button class="btn sec" data-act="copia-spesa">Copia la lista</button>${prese ? `<button class="btn sec" data-act="azzera-spesa">${ui.conferma === 'spesa' ? 'Tocca ancora per confermare' : 'Togli tutte le spunte'}</button>` : ''}</div>
  <p id="msg" class="sm mut" role="status"></p>
  ${L.map(r => { const voci = r.voci.filter(v => !(ui.nascondi && chk[v.id])); return voci.length ? `<section class="reparto"><h3>${esc(r.reparto)}</h3>${voci.map(v => `<label class="voce${chk[v.id] ? ' presa' : ''}"><input type="checkbox" data-spesa="${esc(v.id)}"${chk[v.id] ? ' checked' : ''}><span class="nm">${esc(v.nome)}${v.scorta ? ' <span class="sm mut">· controlla la dispensa</span>' : ''}</span><span class="q">${esc(quantita(v))}</span></label>`).join('')}</section>` : ''; }).join('')}
  ${ui.nascondi && prese === tutte.length ? '<p class="nota">Hai preso tutto. Buon allenamento!</p>' : ''}`;
};
V.diario = c => {
  const nomi = {};
  for (const s of Object.values(SCHEDA.sedute)) s.esercizi.forEach(e => { nomi[e.id] = e.nome; });
  SCHEDA.prehabCasa.esercizi.forEach(e => { nomi[e.id] = e.nome; });
  const giorni = Object.keys(S.log).filter(d => pieno(S.log[d])).sort().reverse();
  const prog = PRINCIPALI.map(id => {
    const pts = giorni.filter(d => S.log[d].es[id]).map(d => [d, Math.max(0, ...S.log[d].es[id].s.map(x => parseFloat(String(x.kg).replace(',', '.')) || 0))]).filter(x => x[1] > 0).slice(0, 6).reverse();
    if (!pts.length) return '';
    const mx = Math.max(...pts.map(x => x[1]));
    return `<h3 style="font-size:19px;margin-top:14px">${esc(nomi[id])}</h3>${pts.map(([d, kg]) => `<div class="prog"><span class="mut">${fmtD(parse(d))}</span><span class="bt"><i style="width:${Math.round(kg / mx * 100)}%"></i></span><span class="bv">${num(kg)} kg</span></div>`).join('')}`;
  }).join('');
  const test = (S.test || []).slice().sort((a, b) => a.d < b.d ? 1 : -1);
  const dk = ymd(addD(parse(ui.wk), ui.g));
  return `<h2>Diario</h2>
  <div class="two"><div>
  <section class="card"><h3>Allenamenti registrati</h3>
  ${giorni.length ? giorni.map(d => { const L = S.log[d]; return `<div style="padding:10px 0;border-bottom:1px solid var(--line)"><div class="row" style="justify-content:space-between"><b>${NOMIG[(parse(d).getDay() + 6) % 7]} ${fmtD(parse(d))}</b><span class="row"><button class="mini" data-act="vai-data" data-d="${d}">Apri</button><button class="mini" data-act="del-giorno" data-d="${d}">${ui.conferma === 'del-' + d ? 'Conferma' : 'Elimina'}</button></span></div>
    <ul class="ing sm">${Object.entries(L.es).filter(([, e]) => (e.s || []).some(x => x.kg || x.rip)).map(([id, e]) => `<li>${esc(e.nome || nomi[id] || id)}: ${esc(serieTxt(e.s))}${e.s.some(x => x.rir !== '' && x.rir != null) ? ` <span class="mut">(RIR ${e.s.map(x => x.rir).filter(x => x !== '' && x != null).join('/')})</span>` : ''}${e.note ? ` <span class="mut">· ${esc(e.note)}</span>` : ''}</li>`).join('')}</ul></div>`; }).join('') : '<p class="mut">Ancora nessun allenamento. Apri la sezione Palestra e scrivi chili e ripetizioni: si salvano da soli.</p>'}
  </section>
  ${prog ? `<section class="card"><h3>Progressi: carico massimo</h3>${prog}</section>` : ''}
  </div><div>
  <section class="card"><h3>Test del salto</h3><p class="sm mut">Jump and reach alla fine di ogni settimana di scarico: altezza raggiunta meno altezza in piedi a braccio teso.</p>
    <div class="row"><input type="date" id="test-d" value="${dk}" aria-label="Data del test" style="flex:1 1 150px"><input id="test-cm" inputmode="decimal" placeholder="cm" aria-label="Centimetri" style="flex:0 1 100px"><button class="btn" data-act="test-add">Salva</button></div>
    ${test.length ? `<ul class="ing">${test.map((t, i) => `<li>${fmtD(parse(t.d))} ${parse(t.d).getFullYear()}: <span class="q">${num(t.cm)} cm</span>${i < test.length - 1 ? ` <span class="mut sm">(${t.cm - test[i + 1].cm >= 0 ? '+' : ''}${num(Math.round((t.cm - test[i + 1].cm) * 10) / 10)})</span>` : ''}</li>`).join('')}</ul>` : ''}
  </section>
  <section class="card"><h3>Versione dell'app</h3><p class="sm mut">Se non vedi le ultime novità (per esempio le sedute B Petto + bicipiti e C Schiena + spalle + tricipiti), forza l'aggiornamento: l'app scarica di nuovo tutti i file. Diario, settimane e pasti restano.</p><button class="btn sec" data-act="forza-agg">Forza aggiornamento</button></section>
  <section class="card"><h3>Esporta e backup</h3>
    <p class="sm mut">Il CSV ha i campi della scheda (data, seduta, esercizio, serie, ripetizioni, kg, RIR, note). Il backup contiene tutto: settimane, scelte dei pasti, spesa e diario.</p>
    <div class="row"><button class="btn sec" data-act="csv-copia">Copia CSV</button><button class="btn sec" data-act="csv-scarica">Scarica CSV</button><button class="btn sec" data-act="bk-copia">Copia backup</button><button class="btn sec" data-act="bk-scarica">Scarica backup</button></div>
    <p id="msg" class="sm mut" role="status"></p>
    <details><summary>Ripristina da un backup</summary><textarea id="bk-txt" rows="4" placeholder="Incolla qui il testo del backup" aria-label="Backup da ripristinare"></textarea><p><button class="btn" data-act="bk-import">${ui.conferma === 'import' ? 'Tocca ancora: sostituisce i dati attuali' : 'Ripristina'}</button></p></details>
  </section></div></div>`;
};

// ---------- Render e azioni ----------
function render() {
  const c = calc(), mon = parse(ui.wk);
  $('#sett-lbl').textContent = `${fmtD(mon)} – ${fmtD(addD(mon, 6))}`;
  $('#oggi-btn').hidden = ui.wk === ymd(lunedi(oggi)) && ui.g === (oggi.getDay() + 6) % 7;
  document.querySelectorAll('[data-tab]').forEach(b => b.setAttribute('aria-current', b.dataset.tab === ui.tab ? 'page' : 'false'));
  $('#vista').innerHTML = V[ui.tab](c);
}
function vai(tab) { ui.tab = tab; ui.conferma = null; if (location.hash !== '#' + tab) history.replaceState(null, '', '#' + tab); render(); window.scrollTo(0, 0); }
function msg(t) { const el = $('#msg'); if (el) el.textContent = t; }
async function copia(t, ok) { try { await navigator.clipboard.writeText(t); msg(ok); } catch (e) { msg('Copia non riuscita su questo browser.'); } }
function file(nome, testo, tipo) {
  try { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([testo], { type: tipo })); a.download = nome; document.body.appendChild(a); a.click(); a.remove(); msg('Download avviato. Se non parte (succede nella pagina su claude.ai), usa Copia.'); } catch (e) { msg('Download non disponibile qui: usa Copia.'); }
}
function csv() {
  const q = v => /[",;\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : String(v ?? '');
  const r = [['data', 'seduta', 'esercizioId', 'esercizio', 'serie', 'ripetizioni', 'kg', 'rirPercepito', 'note']];
  for (const d of Object.keys(S.log).sort()) for (const [id, e] of Object.entries(S.log[d].es || {})) (e.s || []).forEach((x, i) => { if (x.kg || x.rip) r.push([d, e.sed, id, e.nome || '', i + 1, x.rip, x.kg, x.rir, i === 0 ? e.note || '' : '']); });
  return r.map(x => x.map(q).join(',')).join('\n');
}
function testoSpesa() {
  const c = calc(), chk = c.s.spesa || {};
  return listaSpesa(PASTI, c.menu).map(r => { const v = r.voci.filter(x => !chk[x.id]); return v.length ? `${r.reparto}\n${v.map(x => `- ${x.nome}: ${quantita(x)}`).join('\n')}` : ''; }).filter(Boolean).join('\n\n');
}
function setWk(d) { ui.wk = ymd(d); }

document.addEventListener('click', ev => {
  const t = ev.target.closest('[data-act],[data-tab]'); if (!t) return;
  if (t.dataset.tab) return vai(t.dataset.tab);
  const a = t.dataset.act, c = () => sett(ui.wk);
  const conferma = k => { if (ui.conferma === k) { ui.conferma = null; return true; } ui.conferma = k; render(); return false; };
  switch (a) {
    case 'wk': setWk(addD(parse(ui.wk), 7 * +t.dataset.d)); ui.sed = null; break;
    case 'oggi': setWk(lunedi(oggi)); ui.g = (oggi.getDay() + 6) % 7; ui.sed = null; break;
    case 'giorno': ui.g = +t.dataset.i; ui.sed = null; break;
    case 'vai-giorno': ui.g = +t.dataset.i; ui.sed = null; return vai('giorno');
    case 'tab': return vai(t.dataset.t);
    case 'apri-seduta': ui.sed = t.dataset.s; return vai('palestra');
    case 'seduta': ui.sed = t.dataset.s; break;
    case 'apri-sett': { setWk(parse(t.dataset.d)); ui.g = 0; ui.sed = ui.sed || 'A'; render(); window.scrollTo(0, 0); return; }
    case 'stagione': S.stagione = t.dataset.v; touchAltro(); save(); break;
    case 'vai-data': { const d = parse(t.dataset.d); setWk(lunedi(d)); ui.g = (d.getDay() + 6) % 7; const e = Object.values(S.log[t.dataset.d].es)[0]; ui.sed = e && e.sed || null; return vai('palestra'); }
    case 'imp': { const k = t.dataset.k, v = t.dataset.v === 'null' ? null : +t.dataset.v; c()[k] = v; S.ultima[k] = v; touchWeek(ui.wk); touchAltro(); save(); break; }
    case 'reset-scelte': { const g = calc().p.giorni[ui.g].giorno; delete c().scelte[g]; touchWeek(ui.wk); save(); break; }
    case 'drink-add': { const x = PASTI.alcol.drink[+$('#drink-sel').value]; (c().drink = c().drink || []).push({ giorno: SETTIMANA.giorni[ui.g], nome: x.nome, kcal: x.kcal }); touchWeek(ui.wk); save(); break; }
    case 'drink-del': c().drink.splice(+t.dataset.i, 1); touchWeek(ui.wk); save(); break;
    case 'nascondi': ui.nascondi = !ui.nascondi; break;
    case 'copia-spesa': return copia(testoSpesa() || 'Hai già preso tutto.', 'Lista copiata: incollala in Note o WhatsApp.');
    case 'azzera-spesa': if (!conferma('spesa')) return; c().spesa = {}; touchWeek(ui.wk); save(); break;
    case 'timer': return avviaTimer(+t.dataset.s);
    case 'timer-stop': return stopTimer();
    case 'forza-agg': if (typeof window.forzaAggiornamento === 'function') window.forzaAggiornamento(); else location.reload(); return;
    case 'del-giorno': { const d = t.dataset.d; if (!conferma('del-' + d)) return; S.log[d] = { es: {}, t: 0 }; touchLog(d); save(); break; }
    case 'test-add': { const d = $('#test-d').value, cm = parseFloat($('#test-cm').value.replace(',', '.')); if (!d || !(cm > 0)) { msg('Scrivi data e centimetri.'); return; } S.test = (S.test || []).filter(x => x.d !== d).concat([{ d, cm }]); touchAltro(); save(); break; }
    case 'csv-copia': return copia(csv(), 'CSV copiato.');
    case 'csv-scarica': return file(`diario-allenamenti-${oggiK}.csv`, csv(), 'text/csv');
    case 'bk-copia': return copia(JSON.stringify(S), 'Backup copiato: salvalo in una nota o mandalo a te stesso via email.');
    case 'bk-scarica': return file(`backup-piano-${oggiK}.json`, JSON.stringify(S), 'application/json');
    case 'bk-import': {
      let x; try { x = pulisci(JSON.parse($('#bk-txt').value)); } catch (e) { x = null; }
      if (!x || x.v !== 1 || typeof x.log !== 'object') { msg('Il testo incollato non è un backup valido.'); return; }
      const txt = $('#bk-txt').value;
      if (!conferma('import')) { $('#bk-txt').value = txt; $('#bk-txt').closest('details').open = true; return; }
      const now = Date.now(); S = Object.assign(vuoto(), x); S.tAltro = now;
      Object.values(S.settimane).forEach(s => { s.t = now; }); Object.values(S.log).forEach(l => { l.t = now; });
      sync.dirty.add('impostazioni'); Object.keys(S.log).forEach(d => sync.dirty.add('log-' + d.slice(0, 7))); save(); break;
    }
    default: return;
  }
  if (!a.startsWith('del') && a !== 'azzera-spesa' && a !== 'bk-import') ui.conferma = null;
  render();
});
let tLog = null;
document.addEventListener('input', ev => {
  const t = ev.target, ds = t.dataset;
  if (ds.log || ds.nota !== undefined) {
    const dk = ds.d, id = ds.es || ds.nota;
    const L = S.log[dk] || (S.log[dk] = { es: {}, t: 0 });
    const e = ultimiEs[id] || {};
    const E = L.es[id] || (L.es[id] = { sed: ds.sed, nome: e.nome || id, s: [], note: '' });
    E.nome = e.nome || E.nome;
    if (ds.log) { const i = +ds.i; while (E.s.length <= i) E.s.push({ kg: '', rip: '', rir: '' }); E.s[i][ds.log] = t.value.trim(); }
    else E.note = t.value;
    touchLog(dk); clearTimeout(tLog); tLog = setTimeout(save, 400);
  }
});
document.addEventListener('change', ev => {
  const t = ev.target, ds = t.dataset;
  if (ds.ora) {
    if (!/^\d{1,2}:\d{2}$/.test(t.value)) return;
    const s = sett(ui.wk);
    if (ds.ora === 'palestra') { S.orari.palestra = t.value; touchAltro(); }
    else if (ds.ora === 'calcetto') { s.oraCalcetto = t.value; S.orari.calcetto = t.value; touchWeek(ui.wk); touchAltro(); }
    else { s.oraPartita = t.value; touchWeek(ui.wk); }
    save(); render(); return;
  }
  if (ds.variante) { const v = +t.value; if (v) S.varianti[ds.variante] = v; else delete S.varianti[ds.variante]; touchAltro(); save(); render(); return; }
  if (ds.scelta) { const g = calc().p.giorni[ui.g].giorno, s = sett(ui.wk); (s.scelte[g] = s.scelte[g] || {})[ds.scelta] = t.value; touchWeek(ui.wk); save(); render(); }
  else if (ds.spesa) { const s = sett(ui.wk); if (t.checked) s.spesa[ds.spesa] = true; else delete s.spesa[ds.spesa]; touchWeek(ui.wk); save(); render(); }
});

// ---------- Timer di recupero ----------
let tmr = null, actx = null;
function beep() {
  if (!actx) return;
  try { [0, 0.35].forEach(dt => { const o = actx.createOscillator(), g = actx.createGain(); o.frequency.value = 880; g.gain.value = 0.2; o.connect(g); g.connect(actx.destination); o.start(actx.currentTime + dt); o.stop(actx.currentTime + dt + 0.2); }); } catch (e) {}
}
function stopTimer() { clearInterval(tmr); tmr = null; $('#timer').hidden = true; }
function avviaTimer(sec) {
  clearInterval(tmr);
  try { actx = actx || new (window.AudioContext || window.webkitAudioContext)(); if (actx.state === 'suspended') actx.resume(); } catch (e) { actx = null; }
  const fine = Date.now() + sec * 1000, bar = $('#timer');
  bar.hidden = false; bar.classList.remove('fine');
  const tick = () => { const r = Math.max(0, Math.ceil((fine - Date.now()) / 1000)); $('#timer-t').textContent = r ? `${Math.floor(r / 60)}:${pad(r % 60)}` : 'Vai!'; if (!r) { clearInterval(tmr); tmr = null; bar.classList.add('fine'); beep(); setTimeout(() => { if (!tmr) bar.hidden = true; }, 8000); } };
  tick(); tmr = setInterval(tick, 250);
}

// ---------- Avvio ----------
const daHash = () => { const h = location.hash.slice(1); if (V[h]) { ui.tab = h; return true; } return false; };
window.addEventListener('hashchange', () => { if (daHash()) render(); });
daHash();
render();
avviaSync();
}
