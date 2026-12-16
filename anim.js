// Omini animati "giusto / sbagliato" per ogni esercizio.
// Un piccolo motore a ossa: lunghezze fisse (tronco, coscia, gamba, braccio, avambraccio), pose descritte da angoli
// o da punti da raggiungere (mani sulla sbarra, piedi a terra), animate con requestAnimationFrame.
// Angoli in gradi: 0 = su, 90 = destra, 180 = giù, 270 = sinistra. Riquadro 120 x 150, pavimento a y = 140.
const OMINI = (() => {
  const L = { tr: 36, co: 30, ga: 30, pi: 9, br: 20, av: 19, ne: 11 };
  const rad = a => a * Math.PI / 180;
  const dir = (a, l) => [Math.sin(rad(a)) * l, -Math.cos(rad(a)) * l];
  const add = (p, v) => [p[0] + v[0], p[1] + v[1]];
  const ang = (a, b) => (Math.atan2(b[0] - a[0], -(b[1] - a[1])) * 180 / Math.PI + 360) % 360;
  // Due ossa verso un bersaglio: restituisce il gomito/ginocchio, piegato verso la direzione "hint" (angolo).
  // amt < 1 schiaccia la piega (ginocchia che cedono senza incrociarsi).
  function ik(o, t, l1, l2, hint, amt) {
    const v = dir(hint, 1), dx = t[0] - o[0], dy = t[1] - o[1], d = Math.hypot(dx, dy) || 1e-6;
    const s = (-dy / d) * v[0] + (dx / d) * v[1] >= 0 ? 1 : -1;
    return ik0(o, t, l1, l2, s, amt === undefined ? 1 : amt);
  }
  function ik0(o, t, l1, l2, s, amt) {
    const dx = t[0] - o[0], dy = t[1] - o[1], d = Math.hypot(dx, dy) || 1e-6;
    if (d >= l1 + l2 - 1e-6) return add(o, [dx / d * l1, dy / d * l1]);
    const a = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - a * a));
    const m = [o[0] + dx / d * a, o[1] + dy / d * a];
    return [m[0] - s * dy / d * h * amt, m[1] + s * dx / d * h * amt];
  }
  const DEF_LATO = { t: 0, cv: 0, hd: 0, se: 0, tl: 1, la: 1, ll: 1, gL: { th: 180, sh: 180 }, bL: { ua: 180, fa: 180 }, fL: 90 };
  const DEF_FRONTE = { t: 0, cv: 0, hd: 0, se: 0, tl: 1, la: 1, ll: 1, gL: { th: 184, sh: 180 }, bL: { ua: 188, fa: 182 }, fL: 250 };
  // Calcola tutte le articolazioni di una posa.
  function corpo(P, ex) {
    const fr = ex.v === 'f', sc = ex.sc || 1;
    const D = fr ? DEF_FRONTE : DEF_LATO;
    const q = Object.assign({}, D, P);
    let px = 0;
    const mir = k => {
      // lato destro: in vista frontale specchio del sinistro, di lato uguale al sinistro (gamba e braccio dietro)
      if (q[k] !== undefined) return q[k];
      const s = q[k.slice(0, -1) + 'L'];
      if (!fr || s === undefined) return s;
      if (Array.isArray(s)) return [2 * px - s[0], s[1]];
      if (s && s.r) return { r: s.r.replace('L', 'R'), d: [-s.d[0], s.d[1]] };
      if (typeof s === 'number') return 360 - s;
      const o = {}; for (const kk in s) o[kk] = (kk === 'th' || kk === 'sh' || kk === 'ua' || kk === 'fa') ? 360 - s[kk] : s[kk]; return o;
    };
    const j = {};
    j.p = q.p ? q.p.slice() : [0, 0]; px = j.p[0];
    j.n = add(j.p, dir(q.t, L.tr * sc * q.tl));
    const perp = dir(q.t - 90, 1), mid = [(j.p[0] + j.n[0]) / 2, (j.p[1] + j.n[1]) / 2];
    j.m = [mid[0] + perp[0] * q.cv, mid[1] + perp[1] * q.cv];
    j.h = add(j.n, dir(q.t + q.hd, L.ne * sc));
    const sw = fr ? 11 * sc : 0, hw = fr ? 6.5 * sc : 0;
    const sv = dir(q.t + 90, 1);
    j.sL = [j.n[0] - sv[0] * sw, j.n[1] - sv[1] * sw + 3 * sc + q.se];
    j.sR = [j.n[0] + sv[0] * sw, j.n[1] + sv[1] * sw + 3 * sc + (q.seR !== undefined ? q.seR : q.se)];
    if (!fr) { j.sL = [j.n[0], j.n[1] + 2 * sc + q.se]; j.sR = j.sL.slice(); }
    j.hL = [j.p[0] - sv[0] * hw, j.p[1] - sv[1] * hw]; j.hR = [j.p[0] + sv[0] * hw, j.p[1] + sv[1] * hw];
    const tgt = v => Array.isArray(v) ? v : (v && v.r ? add(j[v.r], v.d) : null);
    for (const s of ['L', 'R']) {
      const g = mir('g' + s) || D.gL, b = mir('b' + s) || D.bL;
      const co = L.co * sc * q.ll, ga = L.ga * sc * q.ll, br = L.br * sc * q.la, av = L.av * sc * q.la;
      const tg = tgt(g);
      if (tg) {
        const kin = fr && q.kin, kh = q['kh' + s] !== undefined ? q['kh' + s] : (fr ? ((s === 'L') !== !!kin ? 270 : 90) : (q.khL !== undefined ? q.khL : 90));
        j['k' + s] = ik(j['h' + s], tg, co, ga, kh, kin ? q.kin : 1);
        j['a' + s] = add(j['k' + s], dir(ang(j['k' + s], tg), ga));
      } else {
        j['k' + s] = add(j['h' + s], dir(g.th, co));
        j['a' + s] = add(j['k' + s], dir(g.sh, ga));
      }
      const f = mir('f' + s);
      j['t' + s] = add(j['a' + s], dir(f === undefined ? 90 : f, L.pi * sc * (fr ? 0.6 : 1)));
    }
    for (const s of ['L', 'R']) {
      const b = mir('b' + s) || D.bL, br = L.br * sc * q.la, av = L.av * sc * q.la;
      const tb = tgt(b);
      if (tb) {
        let eh = q['eh' + s];
        if (eh === undefined && s === 'R' && q.ehL !== undefined) eh = fr ? 360 - q.ehL : q.ehL;
        if (eh === undefined) eh = fr ? (s === 'L' ? 250 : 110) : 200;
        j['e' + s] = ik(j['s' + s], tb, br, av, eh);
        j['w' + s] = add(j['e' + s], dir(ang(j['e' + s], tb), av));
      } else {
        j['e' + s] = add(j['s' + s], dir(b.ua, br));
        j['w' + s] = add(j['e' + s], dir(b.fa, av));
      }
    }
    if (q.an) { // ancora: sposta tutto il corpo perché il punto indicato stia lì
      const [k, x, y] = q.an, dx = x - j[k][0], dy = y - j[k][1];
      for (const k2 in j) j[k2] = [j[k2][0] + dx, j[k2][1] + dy];
    }
    return j;
  }
  const C = { si: '#1a3fd6', siL: '#8fa3ee', no: '#e0452b', noL: '#f2a493', at: '#5b6478', atL: '#c9d1e6' };
  // Attrezzi: elementi fissi e oggetti che seguono le mani.
  function attrezzi(ex, j, fase) {
    let o = '';
    for (const a of ex.at || []) {
      if (fase !== (a.dopo ? 1 : 0)) continue;
      const P = a.j ? (a.j2 ? [(j[a.j][0] + j[a.j2][0]) / 2, (j[a.j][1] + j[a.j2][1]) / 2] : j[a.j]) : null;
      const at = P ? add(P, a.d || [0, 0]) : null;
      const f = v => v.toFixed(1);
      switch (a.k) {
        case 'box': o += `<rect x="${a.x}" y="${a.y}" width="${a.w}" height="${a.h}" rx="2" fill="${C.atL}"/>`; break;
        case 'panca': o += `<rect x="${a.x}" y="${a.y}" width="${a.w}" height="5" rx="2" fill="${C.at}"/><rect x="${a.x + 4}" y="${a.y + 5}" width="3" height="${135 - a.y}" fill="${C.atL}"/><rect x="${a.x + a.w - 7}" y="${a.y + 5}" width="3" height="${135 - a.y}" fill="${C.atL}"/>`; break;
        case 'sbarra': o += `<line x1="${a.x1}" y1="${a.y}" x2="${a.x2}" y2="${a.y}" stroke="${C.at}" stroke-width="3" stroke-linecap="round"/>`; break;
        case 'muro': o += `<rect x="${a.x}" y="4" width="5" height="136" fill="${C.atL}"/>`; break;
        case 'linea': o += `<line x1="${a.x}" y1="134" x2="${a.x}" y2="146" stroke="${C.no}" stroke-width="2"/>`; break;
        case 'gradino': o += `<rect x="${a.x}" y="${a.y}" width="${a.w}" height="${140 - a.y}" rx="2" fill="${C.atL}"/>`; break;
        case 'cyclette': o += `<line x1="46" y1="92" x2="62" y2="122" stroke="${C.atL}" stroke-width="4"/><line x1="62" y1="122" x2="80" y2="80" stroke="${C.atL}" stroke-width="4"/><line x1="38" y1="90" x2="52" y2="90" stroke="${C.at}" stroke-width="4" stroke-linecap="round"/><line x1="78" y1="79" x2="86" y2="76" stroke="${C.at}" stroke-width="4" stroke-linecap="round"/><line x1="34" y1="140" x2="94" y2="140" stroke="${C.at}" stroke-width="4"/><circle cx="62" cy="122" r="3" fill="${C.at}"/>`; break;
        case 'cavo': o += `<line x1="${a.da[0]}" y1="${a.da[1]}" x2="${f(at[0])}" y2="${f(at[1])}" stroke="${C.at}" stroke-width="1.5"/><rect x="${a.da[0] - 3}" y="${a.da[1] - 3}" width="6" height="6" fill="${C.at}"/>`; break;
        case 'landmine': o += `<line x1="${a.da[0]}" y1="${a.da[1]}" x2="${f(at[0])}" y2="${f(at[1])}" stroke="${C.at}" stroke-width="3" stroke-linecap="round"/>`; break;
        case 'bil': o += ex.v === 'f' ? `<line x1="${f(j.wL[0] - 18)}" y1="${f(j.wL[1])}" x2="${f(j.wR[0] + 18)}" y2="${f(j.wR[1])}" stroke="${C.at}" stroke-width="3" stroke-linecap="round"/><rect x="${f(j.wL[0] - 18)}" y="${f(j.wL[1] - 9)}" width="6" height="18" rx="2" fill="${C.at}"/><rect x="${f(j.wR[0] + 12)}" y="${f(j.wR[1] - 9)}" width="6" height="18" rx="2" fill="${C.at}"/>`
          : `<circle cx="${f(at[0])}" cy="${f(at[1])}" r="10" fill="none" stroke="${C.at}" stroke-width="4"/><circle cx="${f(at[0])}" cy="${f(at[1])}" r="2" fill="${C.at}"/>`; break;
        case 'man': o += `<rect x="${f(at[0] - 6)}" y="${f(at[1] - 3)}" width="12" height="6" rx="2" fill="${C.at}"/>`; break;
        case 'kb': o += `<circle cx="${f(at[0])}" cy="${f(at[1] + 7)}" r="6" fill="${C.at}"/><path d="M${f(at[0] - 4)} ${f(at[1] + 3)} q4 -7 8 0" fill="none" stroke="${C.at}" stroke-width="2"/>`; break;
        case 'palla': o += `<circle cx="${f(at[0])}" cy="${f(at[1])}" r="${a.r || 7}" fill="${C.atL}" stroke="${C.at}" stroke-width="2"/>`; break;
        case 'ruota': o += `<circle cx="${f(at[0])}" cy="${f(at[1] + 2)}" r="6" fill="none" stroke="${C.at}" stroke-width="3"/>`; break;
        case 'cuscino': o += `<circle cx="${f(at[0])}" cy="${f(at[1])}" r="4" fill="${C.at}"/>`; break;
        case 'elastico': { const b = add(j[a.j2], a.d || [0, 0]); o += `<line x1="${f(j[a.j][0])}" y1="${f(j[a.j][1])}" x2="${f(b[0])}" y2="${f(b[1])}" stroke="${C.no}" stroke-width="2"/>`; break; }
      }
    }
    return o;
  }
  function disegno(ex, j, giusto) {
    const c = giusto ? C.si : C.no, cl = giusto ? C.siL : C.noL, sc = ex.sc || 1;
    const lw = (6.5 * sc).toFixed(1), tw = (11 * sc).toFixed(1);
    const pl = (ks, col, w) => `<polyline points="${ks.map(k => j[k].map(v => v.toFixed(1)).join(',')).join(' ')}" fill="none" stroke="${col}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
    const fr = ex.v === 'f';
    const dietro = fr ? '' : pl(['sR', 'eR', 'wR'], cl, lw) + pl(['hR', 'kR', 'aR', 'tR'], cl, lw);
    const gambe = fr ? pl(['hL', 'kL', 'aL', 'tL'], c, lw) + pl(['hR', 'kR', 'aR', 'tR'], c, lw) : pl(['hL', 'kL', 'aL', 'tL'], c, lw);
    const cx = 2 * j.m[0] - (j.p[0] + j.n[0]) / 2, cy = 2 * j.m[1] - (j.p[1] + j.n[1]) / 2;
    const tronco = `<path d="M${j.p[0].toFixed(1)} ${j.p[1].toFixed(1)} Q${cx.toFixed(1)} ${cy.toFixed(1)} ${j.n[0].toFixed(1)} ${j.n[1].toFixed(1)}" fill="none" stroke="${c}" stroke-width="${tw}" stroke-linecap="round"/>`;
    const spalle = fr ? pl(['sL', 'sR'], c, lw) + pl(['hL', 'hR'], c, lw) : '';
    const braccia = fr ? pl(['sL', 'eL', 'wL'], c, lw) + pl(['sR', 'eR', 'wR'], c, lw) : pl(['sL', 'eL', 'wL'], c, lw);
    const testa = `<circle cx="${j.h[0].toFixed(1)}" cy="${j.h[1].toFixed(1)}" r="${(8 * sc).toFixed(1)}" fill="${c}"/>`;
    const segno = giusto || !ex.err ? '' : `<circle cx="${j[ex.err][0].toFixed(1)}" cy="${j[ex.err][1].toFixed(1)}" r="10" fill="none" stroke="${C.no}" stroke-width="2" stroke-dasharray="3 3"/>`;
    return attrezzi(ex, j, 0) + dietro + gambe + tronco + spalle + testa + braccia + attrezzi(ex, j, 1) + segno;
  }
  // Interpola due pose (numeri, punti e oggetti annidati); gli angoli prendono la strada più corta.
  const mixA = (a, b, k) => { let d = ((b - a) % 360 + 540) % 360 - 180; return a + d * k; };
  const ANG = new Set(['t', 'th', 'sh', 'ua', 'fa', 'fL', 'fR', 'hd']);
  const mix = (a, b, k, key) => {
    if (typeof a === 'number' && typeof b === 'number') return ANG.has(key) ? mixA(a, b, k) : a + (b - a) * k;
    if (Array.isArray(a) && Array.isArray(b)) return a.map((v, i) => typeof v === 'number' ? v + (b[i] - v) * k : (k < 0.5 ? v : b[i]));
    if (a && b && typeof a === 'object' && typeof b === 'object' && !Array.isArray(a) && !Array.isArray(b)) {
      if (a.r || b.r) { if (a.r === b.r) return { r: a.r, d: mix(a.d, b.d, k) }; return k < 0.5 ? a : b; }
      const o = {}; for (const x in a) o[x] = x in b ? mix(a[x], b[x], k, x) : a[x]; for (const x in b) if (!(x in o)) o[x] = b[x]; return o;
    }
    return k < 0.5 ? a : b;
  };
  // Ogni posa eredita dalla precedente quello che non dice.
  const piena = fr => { const out = []; let prev = {}; for (const f of fr) { const g = Object.assign({}, prev, f); out.push(g); prev = g; } return out; };
  const mixPose = (a, b, k) => { const o = {}; const ks = new Set([...Object.keys(a), ...Object.keys(b)]); for (const x of ks) o[x] = (x in a && x in b) ? mix(a[x], b[x], k, x) : (x in a ? a[x] : b[x]); return o; };

  // ---------- Esercizi ----------
  // v: 'l' di lato (rivolto a destra), 'f' di fronte. si / no: pose del gesto giusto e di quello sbagliato.
  // err: articolazione da cerchiare nel gesto sbagliato. at: attrezzi. sc: scala del corpo (sdraiati).
  const ST = { p: [58, 76], t: 0 };
  const FR = { p: [60, 75], t: 0, gL: [50, 136] };
  const brSq = { bL: { r: 'n', d: [-27, 0] }, ehL: 180 };
  const E = {};
  E.a1 = { v: 'l', sc: 0.88, at: [{ k: 'box', x: 76, y: 114, w: 36, h: 26 }], err: 'kL', tsi: 'Atterri morbido sul box: anche indietro, ginocchia piegate', tno: 'Atterri rigido a gambe tese',
    si: [{ p: [44, 100], t: 42, gL: [52, 136], bL: { ua: 235, fa: 230 } }, { p: [66, 70], t: 8, gL: { th: 182, sh: 186 }, fL: 150, bL: { ua: 25, fa: 15 } }, { p: [80, 92], t: 36, gL: [90, 112], fL: 90, bL: { ua: 110, fa: 90 } }],
    no: [{ p: [44, 100], t: 42, gL: [52, 136], bL: { ua: 235, fa: 230 } }, { p: [66, 70], t: 8, gL: { th: 182, sh: 186 }, fL: 150, bL: { ua: 25, fa: 15 } }, { p: [89, 60], t: 2, gL: [90, 112], fL: 90, bL: { ua: 40, fa: 40 } }] };
  E.a2 = { v: 'l', err: 'n', tsi: 'Atterri a piedi uniti, anche indietro, e resti fermo', tno: 'Atterri sbilanciato e cadi in avanti',
    si: [{ p: [26, 100], t: 42, gL: [34, 136], bL: { ua: 235, fa: 230 } }, { p: [58, 72], t: 35, gL: { th: 205, sh: 200 }, fL: 160, bL: { ua: 60, fa: 50 } }, { p: [84, 100], t: 36, gL: [94, 136], fL: 90, bL: { ua: 110, fa: 95 } }],
    no: [{ p: [26, 100], t: 42, gL: [34, 136], bL: { ua: 235, fa: 230 } }, { p: [58, 72], t: 35, gL: { th: 205, sh: 200 }, fL: 160, bL: { ua: 60, fa: 50 } }, { p: [74, 106], t: 82, gL: [84, 136], fL: 90, bL: { ua: 160, fa: 165 } }] };
  E.a3 = { v: 'l', err: 'kL', tsi: 'Gambe quasi tese, rimbalzi sugli avampiedi', tno: 'Ginocchia molto piegate e talloni a terra',
    si: [{ p: [58, 75], gL: { th: 180, sh: 180 }, fL: 125, bL: { ua: 200, fa: 110 } }, { p: [58, 62], fL: 160 }],
    no: [{ p: [50, 100], t: 22, gL: [60, 136], fL: 90, bL: { ua: 200, fa: 110 } }, { p: [58, 62], t: 0, gL: { th: 180, sh: 180 }, fL: 160 }] };
  E.a4 = { v: 'f', at: [{ k: 'bil', dopo: 1 }], err: 'kL', tsi: 'Ginocchia nella direzione delle punte', tno: "Ginocchia che crollano verso l'interno",
    si: [Object.assign({}, FR, brSq), { p: [60, 104], tl: 0.82 }], no: [Object.assign({}, FR, brSq), { p: [60, 104], tl: 0.82, kin: 0.32 }] };
  E.a5 = { v: 'l', at: [{ k: 'bil', j: 'wL', d: [0, 2], dopo: 1 }], err: 'm', tsi: 'Anche indietro, schiena piatta, bilanciere vicino alle gambe', tno: 'Schiena curva per scendere di più',
    si: [Object.assign({}, ST, { gL: [58, 136] }), { p: [40, 82], t: 74 }], no: [Object.assign({}, ST, { gL: [58, 136] }), { p: [44, 86], t: 72, cv: 9, hd: 55 }] };
  E.a6 = { v: 'l', at: [{ k: 'panca', x: 6, y: 106, w: 30 }, { k: 'man', j: 'wL', dopo: 1 }], err: 'kL', tsi: 'Busto quasi dritto, scendi in verticale', tno: 'Busto che crolla e ginocchio troppo avanti',
    si: [{ p: [56, 78], t: 4, gL: [78, 136], gR: [28, 104], khR: 180, fR: 300 }, { p: [54, 102], t: 12 }], no: [{ p: [56, 78], t: 4, gL: [78, 136], gR: [28, 104], khR: 180, fR: 300 }, { p: [66, 98], t: 44 }] };
  E.a7 = { v: 'l', at: [{ k: 'panca', x: 26, y: 106, w: 82 }, { k: 'cuscino', j: 'aL', d: [0, -4], dopo: 1 }], err: 'p', tsi: 'Bacino schiacciato sulla panca', tno: 'Bacino che si alza per tirare il peso',
    si: [{ p: [64, 101], t: 90, gL: { th: 270, sh: 270 }, fL: 180, bL: { ua: 150, fa: 180 } }, { gL: { th: 270, sh: 15 } }],
    no: [{ p: [64, 101], t: 90, gL: { th: 270, sh: 270 }, fL: 180, bL: { ua: 150, fa: 180 } }, { p: [62, 88], t: 112, gL: { th: 248, sh: 15 } }] };
  E.a8 = { v: 'l', err: 'kL', tsi: 'Sali in alto sulle punte con le gambe tese', tno: 'Ginocchia piegate per aiutarti',
    si: [{ an: ['aL', 58, 134], gL: { th: 180, sh: 180 }, fL: 90 }, { an: ['tL', 66, 137], fL: 150 }], no: [{ an: ['aL', 58, 134], gL: { th: 180, sh: 180 }, fL: 90 }, { an: ['tL', 66, 137], fL: 150, gL: { th: 160, sh: 205 }, t: 10 }] };
  E.a9 = { v: 'f', at: [{ k: 'cavo', da: [4, 58], j: 'wL', j2: 'wR' }], err: 'n', tsi: 'Busto fermo: il cavo non ti fa ruotare', tno: 'Busto tirato verso il cavo',
    si: [Object.assign({}, FR, { gL: [47, 136], bL: [58, 62] }), { bL: [59, 60], la: 0.55 }], no: [Object.assign({}, FR, { gL: [47, 136], bL: [58, 62] }), { bL: [42, 64], bR: [46, 64], la: 0.6, t: -14 }] };
  const sp = { p: [60, 126], t: 78, gL: { th: 258, sh: 258 }, fL: 270, bL: { ua: 180, fa: 90 } };
  E.a10 = { v: 'l', sc: 0.82, err: 'p', tsi: 'Corpo in linea, bacino alto, gamba sopra che sale', tno: 'Bacino che cade verso terra',
    si: [sp, { gR: { th: 225, sh: 225 } }], no: [sp, { p: [60, 133], t: 70, cv: -6, gR: { th: 240, sh: 240 } }] };
  E.a11 = { v: 'f', at: [{ k: 'palla', j: 'wL', j2: 'wR', dopo: 1 }], err: 'kL', tsi: 'Carichi sulle gambe e lanci ruotando dai piedi', tno: 'Gambe ferme: lanci solo con le braccia',
    si: [{ p: [60, 96], t: -22, tl: 0.9, gL: [47, 136], gR: [73, 136], bL: [34, 108], bR: [44, 110] }, { p: [62, 76], t: 14, tl: 1, bL: [84, 32], bR: [94, 34] }],
    no: [{ p: [60, 78], t: -8, gL: [49, 136], gR: [71, 136], bL: [36, 90], bR: [46, 92] }, { t: 10, bL: [84, 36], bR: [94, 38] }] };
  E.b1 = { v: 'l', sc: 0.88, at: [{ k: 'palla', j: 'wL', dopo: 1 }], err: 'eL', tsi: 'Ti allunghi sulle punte e schiacci con tutto il corpo', tno: 'Gambe e busto fermi: piegate solo le braccia',
    si: [{ p: [58, 80], t: -6, gL: { th: 180, sh: 180 }, fL: 140, bL: { ua: 5, fa: 0 } }, { p: [46, 104], t: 55, gL: [58, 136], fL: 90, bL: { ua: 150, fa: 160 } }],
    no: [{ p: [58, 84], t: 0, gL: { th: 180, sh: 180 }, fL: 90, bL: { ua: 5, fa: 0 } }, { t: 12, bL: { ua: 100, fa: 190 } }] };
  const panca = { k: 'panca', x: 18, y: 104, w: 70 };
  E.b2 = { v: 'l', at: [panca, { k: 'man', j: 'wL', dopo: 1 }], err: 'p', tsi: 'Schiena e glutei appoggiati, spingi dritto in alto', tno: 'Glutei che si staccano dalla panca',
    si: [{ p: [40, 100], t: 90, gL: [20, 136], khL: 0, ehL: 225, fL: 90, bL: [72, 86] }, { bL: [76, 62] }], no: [{ p: [40, 100], t: 90, gL: [20, 136], khL: 0, ehL: 225, fL: 90, bL: [72, 86] }, { p: [42, 88], t: 103, bL: [76, 60] }] };
  E.b3 = { v: 'f', sc: 0.85, at: [{ k: 'sbarra', x1: 18, x2: 102, y: 20 }], err: 'kL', tsi: 'Da braccia tese fino al mento sopra la sbarra', tno: 'Mezze ripetizioni con slancio delle gambe',
    si: [{ p: [60, 84], gL: { th: 182, sh: 182 }, fL: 200, bL: [42, 21] }, { p: [60, 54] }],
    no: [{ p: [60, 72], gL: { th: 182, sh: 182 }, fL: 200, bL: [42, 21] }, { p: [60, 62], gL: { th: 150, sh: 160 }, gR: { th: 225, sh: 215 } }] };
  E.b4 = { v: 'l', at: [{ k: 'panca', x: 46, y: 110, w: 54 }, { k: 'man', j: 'wL', dopo: 1 }], err: 'n', tsi: "Busto fermo e piatto, tiri il gomito verso l'anca", tno: 'Busto che ruota per alzare il peso',
    si: [{ p: [46, 84], t: 88, gL: [30, 136], gR: { th: 150, sh: 270 }, fL: 90, bR: [92, 110], bL: { ua: 180, fa: 180 } }, { bL: [66, 90], ehL: 0 }],
    no: [{ p: [46, 84], t: 88, gL: [30, 136], gR: { th: 150, sh: 270 }, fL: 90, bR: [92, 110], bL: { ua: 180, fa: 180 } }, { t: 62, bL: [62, 72], ehL: 0 }] };
  const gin = { gL: [78, 136], gR: { th: 180, sh: 270 }, fR: 270 };
  E.b5 = { v: 'l', at: [{ k: 'man', j: 'wL', dopo: 1 }], err: 'm', tsi: 'Glutei contratti, busto dritto, spingi in alto', tno: 'Schiena inarcata',
    si: [Object.assign({ p: [54, 104], t: 0, bL: [62, 66], ehL: 160 }, gin), { bL: [60, 22] }], no: [Object.assign({ p: [54, 104], t: 0, bL: [62, 66], ehL: 160 }, gin), { t: -16, cv: -7, bL: [52, 26] }] };
  E.b6 = { v: 'l', at: [{ k: 'cavo', da: [116, 40], j: 'wL' }], err: 'eL', tsi: 'Tiri verso il viso con i gomiti alti', tno: 'Gomiti bassi: diventa un rematore',
    si: [{ p: [46, 78], t: -4, gL: [54, 136], gR: [36, 136], bL: [96, 44] }, { bL: [70, 36], ehL: 0 }], no: [{ p: [46, 78], t: -4, gL: [54, 136], gR: [36, 136], bL: [96, 44] }, { t: -16, bL: [68, 60], ehL: 180 }] };
  E.b7 = { v: 'l', at: [{ k: 'man', j: 'wL', dopo: 1 }], err: 'n', tsi: 'Gomiti fermi ai fianchi, busto fermo', tno: 'Dondoli con il busto per alzare il peso',
    si: [Object.assign({}, ST, { gL: [60, 136] }), { bL: { ua: 178, fa: 25 } }], no: [Object.assign({}, ST, { gL: [60, 136] }), { t: -16, p: [62, 78], bL: { ua: 140, fa: 20 } }] };
  E.b8 = { v: 'f', at: [{ k: 'kb', j: 'wL', dopo: 1 }, { k: 'kb', j: 'wR', dopo: 1 }], err: 'sL', tsi: 'Spalle basse, busto dritto, passi corti', tno: 'Spalle alle orecchie e busto che si piega',
    si: [{ p: [60, 75], gL: [50, 136], gR: [70, 128], bL: { ua: 184, fa: 180 } }, { gL: [50, 128], gR: [70, 136] }],
    no: [{ p: [60, 75], t: -10, se: -6, gL: [50, 136], gR: [70, 128], bL: { ua: 184, fa: 180 } }, { t: 10, gL: [50, 128], gR: [70, 136] }] };
  E.b9 = { v: 'l', sc: 0.9, err: 'm', tsi: 'Zona lombare schiacciata a terra', tno: 'Schiena che si stacca da terra',
    si: [{ p: [44, 131], t: 90, gL: { th: 0, sh: 270 }, fL: 0, bL: { ua: 0, fa: 0 } }, { gL: { th: 275, sh: 272 }, bR: { ua: 80, fa: 82 } }],
    no: [{ p: [44, 131], t: 90, gL: { th: 0, sh: 270 }, fL: 0, bL: { ua: 0, fa: 0 } }, { p: [44, 129], cv: -7, gL: { th: 280, sh: 278 }, bR: { ua: 80, fa: 82 } }] };
  E.b10 = { v: 'l', at: [{ k: 'muro', x: 112 }, { k: 'palla', j: 'wL', dopo: 1 }], err: 'm', tsi: 'Spinta da gambe e busto, schiena neutra', tno: 'Schiena molto inarcata',
    si: [{ p: [58, 78], t: -8, gL: [64, 136], gR: [48, 136], bL: [52, 22], ehL: 0 }, { t: 16, bL: [98, 40] }], no: [{ p: [62, 78], t: -28, cv: -8, gL: [64, 136], gR: [48, 136], bL: [44, 30], ehL: 0 }, { t: 10, cv: -4, bL: [98, 44] }] };
  E.b11 = { v: 'l', at: [{ k: 'ruota', j: 'wL', dopo: 1 }], err: 'p', tsi: 'Addominali duri: vai avanti solo con la schiena piatta', tno: 'Bacino che cade e schiena che si inarca',
    si: [{ p: [40, 106], t: 55, gL: { th: 180, sh: 270 }, fL: 270, bL: [72, 131] }, { p: [50, 116], t: 80, gL: { th: 209, sh: 270 }, bL: [110, 128] }],
    no: [{ p: [40, 106], t: 55, gL: { th: 180, sh: 270 }, fL: 270, bL: [72, 131] }, { p: [52, 126], t: 74, cv: -7, gL: { th: 230, sh: 270 }, bL: [108, 128] }] };
  E.c1 = { v: 'f', at: [{ k: 'linea', x: 60 }], err: 'kL', tsi: 'Saltelli bassi e veloci, ginocchia in linea', tno: "Ginocchia che cedono verso l'interno",
    si: [{ p: [44, 84], gL: [38, 136], bL: { ua: 195, fa: 150 } }, { p: [60, 72], gL: [54, 128] }, { p: [76, 84], gL: [70, 136] }],
    no: [{ p: [44, 90], gL: [38, 136], kin: 0.32, bL: { ua: 195, fa: 150 } }, { p: [60, 72], gL: [54, 128], kin: 0 }, { p: [76, 90], gL: [70, 136], kin: 0.32 }] };
  E.c2 = { v: 'l', at: [{ k: 'kb', j: 'wL', dopo: 1 }], err: 'kL', tsi: 'Movimento di anca: sedere indietro, poi scatto in avanti', tno: 'Diventa uno squat e alzi il peso con le braccia',
    si: [{ p: [40, 86], t: 68, gL: [58, 136], bL: { ua: 200, fa: 205 } }, { p: [58, 76], t: -3, bL: { ua: 92, fa: 90 } }],
    no: [{ p: [48, 104], t: 28, gL: [58, 136], bL: { ua: 178, fa: 180 } }, { p: [58, 76], t: 0, bL: { ua: 75, fa: 70 } }] };
  E.c3a = { v: 'f', at: [{ k: 'kb', j: 'wL', j2: 'wR', d: [0, -6], dopo: 1 }], err: 'kL', tsi: 'Ginocchia nella direzione delle punte, busto dritto', tno: "Ginocchia che crollano verso l'interno",
    si: [Object.assign({}, FR, { bL: { r: 'n', d: [-3, 14] }, ehL: 180 }), { p: [60, 104], tl: 0.85 }], no: [Object.assign({}, FR, { bL: { r: 'n', d: [-3, 14] }, ehL: 180 }), { p: [60, 104], tl: 0.85, kin: 0.32 }] };
  const pu = { p: [64, 116], t: 67, gL: [20, 134], fL: 160, bL: [92, 137], ehL: 270 };
  E.c3b = { v: 'l', sc: 0.82, err: 'p', tsi: 'Corpo in linea dalla testa ai talloni', tno: 'Bacino che cede verso terra',
    si: [pu, { p: [62, 125], t: 78 }], no: [Object.assign({}, pu, { p: [62, 124], t: 60, cv: -3 }), { p: [60, 132], t: 72 }] };
  E.c3c = { v: 'l', sc: 0.85, at: [{ k: 'sbarra', x1: 70, x2: 112, y: 66 }], err: 'p', tsi: 'Corpo rigido come una tavola, petto alla sbarra', tno: 'Bacino che cade',
    si: [{ p: [54, 116], t: 68, gL: [12, 136], fL: 20, bL: [92, 67], ehL: 180 }, { p: [58, 104], t: 60 }], no: [{ p: [54, 124], t: 58, cv: -4, gL: [12, 136], fL: 20, bL: [92, 67], ehL: 180 }, { p: [56, 118], t: 48 }] };
  E.c4a = { v: 'l', err: 'kL', tsi: 'Busto dritto, ginocchio dietro che sfiora terra', tno: 'Busto che crolla e ginocchio troppo avanti',
    si: [{ p: [56, 80], t: 2, gL: [76, 136], gR: [34, 136], khR: 180, fR: 60 }, { p: [54, 104], t: 6 }], no: [{ p: [56, 80], t: 2, gL: [76, 136], gR: [34, 136], khR: 180, fR: 60 }, { p: [66, 100], t: 40 }] };
  const alz = { p: [60, 75], gL: [50, 136], bL: { ua: 192, fa: 186 } };
  E.c4b = { v: 'f', at: [{ k: 'man', j: 'wL', dopo: 1 }, { k: 'man', j: 'wR', dopo: 1 }], err: 'sL', tsi: "Spalle basse, braccia fino all'altezza delle spalle", tno: 'Spalle alle orecchie e braccia troppo alte',
    si: [alz, { bL: { ua: 262, fa: 256 } }], no: [alz, { se: -6, bL: { ua: 305, fa: 312 } }] };
  E.c4c = { v: 'l', sc: 0.82, at: [{ k: 'panca', x: 2, y: 112, w: 26 }], err: 'p', tsi: 'Gamba sopra sulla panca, corpo in linea', tno: 'Bacino che cade',
    si: [{ p: [50, 122], t: 76, gR: [12, 110], gL: { th: 230, sh: 160 }, fR: 270, bL: { ua: 180, fa: 90 } }, { p: [50, 120] }],
    no: [{ p: [50, 122], t: 76, gR: [12, 110], gL: { th: 230, sh: 160 }, fR: 270, bL: { ua: 180, fa: 90 } }, { p: [52, 132], t: 66, cv: -5 }] };
  E.c5 = { v: 'l', at: [{ k: 'kb', j: 'wL', dopo: 1 }], err: 'm', tsi: 'Kettlebell al petto con le anche, poi spingi dritto in alto', tno: 'Schiena inarcata nella spinta',
    si: [{ p: [46, 92], t: 50, gL: [58, 136], bL: { ua: 185, fa: 185 } }, { p: [58, 76], t: 0, bL: [64, 52], ehL: 180 }, { bL: { ua: 2, fa: 0 } }],
    no: [{ p: [46, 92], t: 50, gL: [58, 136], bL: { ua: 185, fa: 185 } }, { p: [58, 76], t: 0, bL: [64, 52], ehL: 180 }, { p: [62, 77], t: -18, cv: -7, bL: { ua: 352, fa: 350 } }] };
  E.c6 = { v: 'f', at: [{ k: 'cavo', da: [114, 8], j: 'wL', j2: 'wR' }], err: 'p', tsi: 'Ruoti partendo da anche e piedi, braccia quasi tese', tno: 'Anche e gambe ferme: tiri solo con le braccia',
    si: [{ p: [62, 78], t: 12, gL: [51, 136], gR: [75, 136], bL: [90, 26], bR: [94, 24] }, { p: [56, 92], t: -18, bL: [30, 108], bR: [34, 106] }],
    no: [{ p: [60, 78], t: 4, gL: [49, 136], gR: [71, 136], bL: [90, 28], bR: [94, 26] }, { t: -4, bL: [36, 92], bR: [40, 90] }] };
  E.c7 = { v: 'f', at: [{ k: 'kb', j: 'wL', dopo: 1 }], err: 'n', tsi: 'Busto dritto anche con il peso da un lato', tno: 'Busto che si piega verso il peso',
    si: [{ p: [60, 75], gL: [50, 136], gR: [70, 128], bL: { ua: 184, fa: 180 }, bR: { ua: 170, fa: 178 } }, { gL: [50, 128], gR: [70, 136] }],
    no: [{ p: [60, 75], t: -12, se: 4, seR: -2, gL: [50, 136], gR: [70, 128], bL: { ua: 184, fa: 180 }, bR: { ua: 150, fa: 160 } }, { gL: [50, 128], gR: [70, 136] }] };
  E.c8 = { v: 'l', sc: 0.82, err: 'p', tsi: 'Tocchi la spalla senza muovere il bacino', tno: 'Bacino che sale e oscilla',
    si: [pu, { bL: { r: 'n', d: [-4, 6] }, ehL: 0 }], no: [pu, { p: [64, 104], t: 80, bL: { r: 'n', d: [-4, 6] }, ehL: 0 }] };
  E.d1 = Object.assign({}, E.c4b);
  E.d2 = { v: 'f', at: [{ k: 'man', j: 'wL', dopo: 1 }, { k: 'man', j: 'wR', dopo: 1 }], err: 'eL', tsi: 'Petto sulla panca, braccia larghe e quasi tese', tno: 'Gomiti piegati: tiri come un rematore',
    si: [{ p: [60, 80], tl: 0.7, gL: [50, 136], bL: { ua: 184, fa: 182 } }, { bL: { ua: 262, fa: 258 } }], no: [{ p: [60, 80], tl: 0.7, gL: [50, 136], bL: { ua: 184, fa: 182 } }, { bL: { ua: 228, fa: 150 } }] };
  const fia = { p: [48, 118], t: 90, gL: { th: 250, sh: 285 }, fL: 200, bL: { ua: 270, fa: 180 }, bR: { ua: 55, fa: 300 } };
  E.d3 = { v: 'l', sc: 0.85, at: [{ k: 'man', j: 'wL', dopo: 1 }], err: 'eL', tsi: "Gomito attaccato al fianco, ruoti solo l'avambraccio", tno: 'Gomito che si stacca dal corpo',
    si: [fia, { bL: { ua: 270, fa: 0 } }], no: [fia, { bL: { ua: 225, fa: 340 } }] };
  E.d4 = { v: 'l', at: [{ k: 'landmine', da: [118, 139], j: 'wL' }], err: 'm', tsi: 'Glutei contratti, spingi in alto e in avanti', tno: 'Schiena inarcata',
    si: [Object.assign({ p: [54, 104], t: 4, bL: [62, 64], ehL: 180 }, gin), { bL: [86, 36] }], no: [Object.assign({ p: [54, 104], t: 4, bL: [62, 64], ehL: 180 }, gin), { t: -14, cv: -7, bL: [80, 34] }] };
  const gi2 = { p: [50, 106], gL: { th: 180, sh: 270 }, fL: 270 };
  E.d5 = { v: 'l', at: [{ k: 'cavo', da: [96, 6], j: 'wL' }], err: 'p', tsi: 'Arrotoli il busto, le anche restano ferme', tno: 'Ti siedi sui talloni muovendo le anche',
    si: [Object.assign({ t: 14, bL: { r: 'h', d: [5, 2] }, ehL: 90 }, gi2), { t: 105, cv: 6 }], no: [Object.assign({ t: 14, bL: { r: 'h', d: [5, 2] }, ehL: 90 }, gi2), { p: [38, 122], t: 80, gL: { th: 230, sh: 270 } }] };
  E.d6 = { v: 'l', sc: 0.85, at: [{ k: 'sbarra', x1: 40, x2: 84, y: 14 }], err: 'p', tsi: 'Ginocchia su arrotolando il bacino, senza dondolare', tno: 'Dondoli per prendere slancio',
    si: [{ p: [60, 80], t: 0, gL: { th: 180, sh: 182 }, fL: 160, bL: [60, 15] }, { p: [62, 78], t: -8, gL: { th: 75, sh: 175 } }],
    no: [{ p: [60, 80], t: 0, gL: { th: 180, sh: 182 }, fL: 160, bL: [60, 15] }, { p: [46, 76], t: -24, gL: { th: 105, sh: 160 } }] };
  E.d7 = { v: 'l', sc: 0.82, err: 'p', tsi: 'Bacino alto, corpo in linea', tno: 'Bacino che cade',
    si: [Object.assign({}, sp, { p: [60, 134], t: 70, cv: -4 }), sp], no: [Object.assign({}, sp, { p: [60, 134], t: 70, cv: -4 }), { p: [60, 132], t: 72, cv: -5 }] };
  E.d8 = { v: 'l', sc: 0.85, err: 'm', tsi: 'Zona lombare a terra, spalle e gambe staccate', tno: 'Schiena inarcata, staccata da terra',
    si: [{ p: [54, 132], t: 90, gL: { th: 270, sh: 270 }, fL: 270, bL: { ua: 90, fa: 90 } }, { t: 76, cv: 2, gL: { th: 256, sh: 256 }, bL: { ua: 70, fa: 70 } }],
    no: [{ p: [54, 132], t: 90, gL: { th: 270, sh: 270 }, fL: 270, bL: { ua: 90, fa: 90 } }, { p: [54, 130], t: 78, cv: -7, gL: { th: 262, sh: 262 }, bL: { ua: 70, fa: 70 } }] };
  const bk = { p: [46, 88], t: 30, bL: [80, 79], ehL: 180 };
  E.r1 = { v: 'l', at: [{ k: 'cyclette' }], err: 'kL', tsi: "Sellino all'altezza giusta: gamba quasi tesa in basso", tno: 'Sellino basso: ginocchia che salgono troppo', giro: 1,
    si: [Object.assign({}, bk, { gL: [72, 122], gR: [52, 122] }), { gL: [62, 132], gR: [62, 112] }, { gL: [52, 122], gR: [72, 122] }, { gL: [62, 112], gR: [62, 132] }],
    no: [Object.assign({}, bk, { p: [46, 100], t: 40, gL: [72, 122], gR: [52, 122] }), { gL: [62, 132], gR: [62, 112] }, { gL: [52, 122], gR: [72, 122] }, { gL: [62, 112], gR: [62, 132] }] };
  E.r2 = { v: 'l', at: [{ k: 'muro', x: 112 }], err: 'aL', tsi: 'Ginocchio verso il muro con il tallone a terra', tno: 'Tallone che si alza',
    si: [{ p: [66, 106], t: 10, gL: [94, 136], gR: { th: 185, sh: 270 }, fR: 270, bL: [108, 70], ehL: 180 }, { p: [76, 106] }],
    no: [{ p: [66, 106], t: 10, gL: [94, 136], gR: { th: 185, sh: 270 }, fR: 270, bL: [108, 70], ehL: 180 }, { p: [80, 104], gL: [96, 128], fL: 140 }] };
  E.r3 = { v: 'l', err: 'kR', tsi: 'Affondo lungo, gamba dietro tesa, poi ruoti il braccio in alto', tno: 'Ginocchio dietro appoggiato e bacino che cade',
    si: [{ p: [54, 112], t: 62, gL: [80, 136], gR: { th: 250, sh: 262 }, fR: 200, bL: [76, 134], bR: [80, 136] }, { bL: { ua: 352, fa: 350 } }],
    no: [{ p: [52, 122], t: 62, gL: [80, 136], gR: { th: 210, sh: 270 }, fR: 270, bL: [76, 134], bR: [80, 136] }, { bL: { ua: 352, fa: 350 } }] };
  const brg = { p: [54, 132], t: 92, gL: [34, 136], khL: 0, fL: 90, gR: { th: 300, sh: 300 }, fR: 300, bL: { ua: 265, fa: 265 } };
  E.r4 = { v: 'l', sc: 0.85, err: 'm', tsi: 'Spingi con il tallone e sali con il bacino', tno: 'Sali inarcando la schiena',
    si: [brg, { p: [56, 112], t: 106, gR: { th: 288, sh: 288 } }], no: [brg, { p: [58, 106], t: 112, cv: -7, gR: { th: 300, sh: 300 } }] };
  E.r5 = { v: 'f', at: [{ k: 'elastico', j: 'kL', j2: 'kR' }], err: 'kL', tsi: "Mezzo squat, ginocchia che spingono contro l'elastico", tno: "Ginocchia che cedono verso l'interno",
    si: [{ p: [50, 90], tl: 0.95, gL: [38, 136], gR: [60, 136], bL: { ua: 190, fa: 150 } }, { p: [64, 90], gL: [48, 136], gR: [80, 136] }],
    no: [{ p: [50, 90], tl: 0.95, gL: [38, 136], gR: [60, 136], kin: 0.32, bL: { ua: 190, fa: 150 } }, { p: [64, 90], gL: [48, 136], gR: [80, 136] }] };
  E.r6 = { v: 'f', at: [{ k: 'cavo', da: [116, 66], j: 'wL' }], err: 'eL', tsi: "Gomito attaccato al fianco, ruoti verso l'esterno", tno: 'Gomito che si stacca dal corpo',
    si: [Object.assign({}, FR, { bL: { ua: 182, fa: 90 }, bR: { ua: 176, fa: 180 } }), { bL: { ua: 182, fa: 250 } }], no: [Object.assign({}, FR, { bL: { ua: 182, fa: 90 }, bR: { ua: 176, fa: 180 } }), { bL: { ua: 225, fa: 280 } }] };
  E.r7 = { v: 'f', err: 'sL', tsi: 'Spalle basse, braccia lunghe: Y, T e W', tno: 'Spalle che salgono verso le orecchie', giro: 1,
    si: [{ p: [60, 80], tl: 0.7, gL: [50, 136], bL: { ua: 184, fa: 182 } }, { bL: { ua: 320, fa: 322 } }, { bL: { ua: 268, fa: 268 } }, { bL: { ua: 238, fa: 320 } }],
    no: [{ p: [60, 80], tl: 0.7, gL: [50, 136], bL: { ua: 184, fa: 182 }, se: -6 }, { bL: { ua: 320, fa: 322 } }, { bL: { ua: 268, fa: 268 } }, { bL: { ua: 238, fa: 320 } }] };
  E.r8 = { v: 'l', err: 'kL', tsi: 'Saltelli bassi sugli avampiedi', tno: 'Atterri sui talloni a ginocchia piegate',
    si: [{ p: [58, 75], gL: { th: 180, sh: 180 }, fL: 125, bL: { ua: 190, fa: 150 } }, { p: [58, 68], fL: 155 }],
    no: [{ p: [52, 96], t: 15, gL: [60, 136], fL: 90, bL: { ua: 190, fa: 150 } }, { p: [58, 68], t: 0, gL: { th: 180, sh: 180 }, fL: 155 }] };
  E.p1 = { v: 'l', at: [{ k: 'gradino', x: 46, y: 124, w: 24 }], err: 'kL', tsi: 'Scendi lento con il tallone sotto il gradino', tno: 'Ginocchio piegato e discesa di colpo',
    si: [{ an: ['tL', 66, 122], gL: { th: 180, sh: 180 }, fL: 150 }, { an: ['tL', 66, 122], fL: 60 }], no: [{ an: ['tL', 66, 122], gL: { th: 180, sh: 180 }, fL: 150 }, { an: ['tL', 66, 122], fL: 70, gL: { th: 158, sh: 205 }, t: 12 }] };
  E.p2 = { v: 'l', at: [{ k: 'muro', x: 30 }], err: 'kL', tsi: 'Schiena al muro, ginocchia a 90 gradi sopra le caviglie', tno: 'Piedi troppo vicini al muro: ginocchia oltre le punte',
    si: [{ p: [42, 76], t: 0, gL: [44, 136] }, { p: [42, 106], gL: [72, 136] }], no: [{ p: [42, 76], t: 0, gL: [44, 136] }, { p: [42, 106], gL: [58, 136] }] };
  E.p3 = { v: 'l', err: 'p', tsi: 'Bacino fermo e busto dritto, piccole correzioni dalla caviglia', tno: 'Bacino che cade e braccia che sbandano',
    si: [{ p: [58, 76], t: -3, gL: [58, 136], gR: { th: 95, sh: 180 }, bL: { ua: 160, fa: 150 } }, { t: 3 }],
    no: [{ p: [58, 78], t: -12, gL: [56, 136], gR: { th: 120, sh: 190 }, bL: { ua: 100, fa: 80 } }, { t: 14, bL: { ua: 60, fa: 30 } }] };
  const sl = { p: [40, 122], t: 90, gL: { th: 250, sh: 285 }, fL: 200, bL: { ua: 180, fa: 0 }, bR: { r: 'wL', d: [2, -2] }, ehR: 0 };
  E.p4 = { v: 'l', sc: 0.85, err: 'sL', tsi: "Spalla sotto il corpo, spingi piano l'avambraccio verso terra", tno: "Spingi forte e ruoti il busto all'indietro",
    si: [sl, { bL: { ua: 180, fa: 75 } }], no: [sl, { t: 70, bL: { ua: 180, fa: 95 } }] };

  // ---------- Seduta B petto + bicipiti, seduta C schiena + spalle + tricipiti (dicembre 2026) ----------
  E.pb1 = { v: 'l', at: [{ k: 'palla', j: 'wL', dopo: 1 }], err: 'kL', tsi: 'Carichi le gambe e lanci con tutto il corpo', tno: 'Gambe ferme: lanci solo con le braccia',
    si: [{ p: [54, 84], t: 8, gL: [62, 136], gR: [44, 136], bL: [70, 54], ehL: 200 }, { p: [60, 74], t: 10, fL: 140, bL: [100, 46] }],
    no: [{ p: [56, 76], t: 0, gL: [62, 136], gR: [46, 136], bL: [70, 54], ehL: 200 }, { t: -6, bL: [96, 50] }] };
  E.pb2 = { v: 'l', at: [panca, { k: 'bil', j: 'wL', d: [0, 2], dopo: 1 }], err: 'p', tsi: 'Scapole strette, il bilanciere tocca il petto basso e risale', tno: 'Glutei che si staccano e rimbalzo sul petto',
    si: [{ p: [40, 100], t: 90, gL: [20, 136], khL: 0, ehL: 225, fL: 90, bL: [70, 88] }, { bL: [72, 62] }], no: [{ p: [40, 100], t: 90, gL: [20, 136], khL: 0, ehL: 225, fL: 90, bL: [70, 88] }, { p: [42, 88], t: 103, bL: [74, 60] }] };
  E.pb3 = { v: 'l', at: [{ k: 'panca', x: 18, y: 104, w: 40 }, { k: 'man', j: 'wL', dopo: 1 }], err: 'n', tsi: 'Schienale a 30 gradi, spingi dal petto alto', tno: 'Schienale troppo dritto: lavorano le spalle',
    si: [{ p: [40, 100], t: 62, gL: [20, 136], khL: 0, ehL: 220, fL: 90, bL: [74, 78] }, { bL: [76, 46] }], no: [{ p: [40, 100], t: 25, gL: [20, 136], khL: 0, ehL: 220, fL: 90, bL: [64, 66] }, { bL: [62, 30] }] };
  E.pb4 = { v: 'l', at: [{ k: 'sbarra', x1: 56, x2: 82, y: 68 }], err: 'sL', tsi: 'Busto in avanti, scendi finché le spalle arrivano ai gomiti', tno: 'Scendi troppo in basso e la spalla va in avanti',
    si: [{ p: [56, 64], t: 20, gL: { th: 195, sh: 250 }, fL: 160, bL: [68, 68], ehL: 270 }, { p: [52, 78], t: 30 }],
    no: [{ p: [56, 64], t: 20, gL: { th: 195, sh: 250 }, fL: 160, bL: [68, 68], ehL: 270 }, { p: [50, 90], t: 34, se: -5 }] };
  E.pb5 = { v: 'f', at: [{ k: 'cavo', da: [6, 132], j: 'wL' }, { k: 'cavo', da: [114, 132], j: 'wR' }], err: 'sL', tsi: 'Gomiti fermi e un po\' piegati, le mani salgono fino al mento', tno: 'Spalle alle orecchie e slancio del busto',
    si: [Object.assign({}, FR, { bL: [30, 98] }), { bL: [55, 52] }], no: [Object.assign({}, FR, { bL: [30, 98] }), { se: -7, t: -6, bL: [52, 40] }] };
  E.pb6 = { v: 'l', at: [{ k: 'panca', x: 40, y: 104, w: 34 }, { k: 'man', j: 'wL', dopo: 1 }], err: 'eL', tsi: 'Braccia dietro il busto, gomiti fermi', tno: 'Gomiti che vanno in avanti',
    si: [{ p: [58, 100], t: -38, gL: [88, 136], khL: 0, fL: 90, bL: { ua: 186, fa: 184 } }, { bL: { ua: 186, fa: 40 } }], no: [{ p: [58, 100], t: -38, gL: [88, 136], khL: 0, fL: 90, bL: { ua: 186, fa: 184 } }, { bL: { ua: 120, fa: 20 } }] };
  E.pb7 = Object.assign({}, E.b7, { tsi: 'Palmi che si guardano, gomiti ai fianchi', tno: 'Dondoli con il busto per alzare il peso' });
  E.pb8 = Object.assign({}, E.r1, { tsi: '30 secondi forte, 60 piano: recupero vero', tno: 'Sellino basso e ginocchia che salgono troppo' });
  E.sc1 = { v: 'l', at: [{ k: 'man', j: 'wL', dopo: 1 }], err: 'kL', tsi: 'Piccolo piegamento, poi le gambe lanciano il manubrio in alto', tno: 'Piegamento troppo profondo: diventa uno squat',
    si: [Object.assign({}, ST, { gL: [58, 136], bL: [64, 44], ehL: 170 }), { p: [57, 84] }, { p: [58, 72], fL: 140, bL: [60, 4] }],
    no: [Object.assign({}, ST, { gL: [58, 136], bL: [64, 44], ehL: 170 }), { p: [50, 102], t: 22 }, { p: [58, 74], t: -12, cv: -6, bL: [54, 6] }] };
  E.sc2 = { v: 'l', at: [{ k: 'panca', x: 30, y: 104, w: 30 }, { k: 'man', j: 'wL', dopo: 1 }], err: 'n', tsi: 'Petto sulla panca, tiri i gomiti verso le anche', tno: 'Petto che si stacca per dare slancio',
    si: [{ p: [40, 96], t: 52, gL: [24, 136], fL: 90, bL: { ua: 180, fa: 180 } }, { bL: [62, 86], ehL: 0 }],
    no: [{ p: [40, 96], t: 52, gL: [24, 136], fL: 90, bL: { ua: 180, fa: 180 } }, { t: 22, bL: [52, 70], ehL: 0 }] };
  E.sc3 = { v: 'l', at: [{ k: 'cavo', da: [114, 10], j: 'wL' }], err: 'eL', tsi: 'Braccia quasi tese, porti la barra alle cosce', tno: 'Gomiti piegati: diventa un push-down',
    si: [{ p: [52, 78], t: 18, gL: [60, 136], gR: [44, 136], bL: [94, 26] }, { bL: [68, 84] }],
    no: [{ p: [52, 78], t: 18, gL: [60, 136], gR: [44, 136], bL: [94, 26] }, { bL: [72, 70], ehL: 250 }] };
  E.sc4 = Object.assign({}, E.c4b, { at: [{ k: 'cavo', da: [110, 136], j: 'wL' }, { k: 'man', j: 'wR', dopo: 1 }], tsi: 'Sali fino alla spalla, spalle basse', tno: 'Spalle alle orecchie e slancio' });
  E.sc5 = { v: 'l', at: [{ k: 'cavo', da: [10, 60], j: 'wL' }], err: 'eL', tsi: 'Gomiti vicini alla testa e fermi, stendi del tutto', tno: 'Gomiti che si aprono e scendono',
    si: [{ p: [56, 80], t: 18, gL: [66, 136], gR: [44, 136], bL: [56, 30], ehL: 20 }, { bL: [92, 4] }],
    no: [{ p: [56, 80], t: 18, gL: [66, 136], gR: [44, 136], bL: [56, 30], ehL: 20 }, { t: 4, cv: -5, bL: [96, 22] }] };
  E.sc6 = { v: 'l', at: [{ k: 'cavo', da: [100, 6], j: 'wL' }], err: 'eL', tsi: 'Gomiti attaccati ai fianchi, stendi del tutto', tno: 'Gomiti che vanno avanti e indietro',
    si: [Object.assign({}, ST, { t: 6, gL: [62, 136], gR: [50, 136], bL: [74, 58], ehL: 190 }), { bL: [64, 92] }],
    no: [Object.assign({}, ST, { t: 6, gL: [62, 136], gR: [50, 136], bL: [82, 40], ehL: 120 }), { t: 16, bL: [66, 92] }] };
  E.sc7 = Object.assign({}, E.c2, { tsi: 'Ritmo che tieni fino alla fine, swing di anca', tno: 'Swing che diventano squat quando arriva la fatica' });

  // ---------- Disegno e animazione ----------
  const cache = {};
  function frame(ex, id, giusto, k) {
    const key = id + giusto;
    const fr = cache[key] || (cache[key] = piena(giusto ? ex.si : ex.no)), n = fr.length;
    if (ex.giro) { const pos = k * n, i = Math.floor(pos) % n, f = pos - Math.floor(pos); return corpo(mixPose(fr[i], fr[(i + 1) % n], f), ex); }
    const pos = k * (n - 1), i = Math.min(n - 2, Math.floor(pos)), f = pos - i;
    return corpo(mixPose(fr[i], fr[i + 1], f), ex);
  }
  const ease = x => x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2;
  const fase = (ms, giro) => { const t = (ms % 3200) / 3200; if (giro) return t; return t < 0.42 ? ease(t / 0.42) : t < 0.55 ? 1 : t < 0.95 ? 1 - ease((t - 0.55) / 0.4) : 0; };
  function svg(id, giusto) {
    const ex = E[id]; if (!ex) return '';
    return `<svg class="omino" viewBox="0 0 120 150" data-om="${id}" data-g="${giusto ? 1 : 0}" role="img" aria-label="${giusto ? 'Giusto' : 'Sbagliato'}: ${giusto ? ex.tsi : ex.tno}"><line x1="2" y1="141" x2="118" y2="141" stroke="#c9d1e6" stroke-width="2"/><g>${disegno(ex, frame(ex, id, giusto, ex.giro ? 0.25 : 1), giusto)}</g></svg>`;
  }
  const fermo = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  let ultimo = 0;
  function passo(ms) {
    if (ms - ultimo < 33 && !fermo) { requestAnimationFrame(passo); return; } // circa 30 immagini al secondo bastano
    ultimo = ms;
    const alto = innerHeight;
    document.querySelectorAll('details.tec[open] svg.omino').forEach(s => {
      const r = s.getBoundingClientRect(); if (r.bottom < 0 || r.top > alto || !r.width) return; // solo quelli visibili
      const id = s.dataset.om, ex = E[id], g = s.dataset.g === '1';
      s.lastChild.innerHTML = disegno(ex, frame(ex, id, g, fermo ? (ex.giro ? 0.25 : 1) : fase(ms, ex.giro)), g);
    });
    if (!fermo) requestAnimationFrame(passo);
  }
  if (typeof requestAnimationFrame !== 'undefined') requestAnimationFrame(passo);
  if (fermo && typeof document !== 'undefined') document.addEventListener('toggle', () => passo(0), true);
  return { svg, testo: id => E[id] ? { si: E[id].tsi, no: E[id].tno } : null, ha: id => !!E[id], frameSvg: (id, g, k) => E[id] ? disegno(E[id], frame(E[id], id, g, k), g) : '' };
})();
