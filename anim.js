// Omini animati "giusto / sbagliato" per gli esercizi principali: SVG mosso da requestAnimationFrame.
// Ogni schema ha le articolazioni (x, y in un riquadro 120 x 150, terra a y = 140), due pose per il gesto giusto e due per quello sbagliato.
const OMINI = (() => {
  const P = (base, cambi) => Object.assign({}, base, cambi);
  // Vista frontale: due gambe, due braccia.
  const fronte = [['hL', 'hR'], ['p', 'm', 'n'], ['sL', 'sR'], ['hL', 'kL', 'aL', 'tL'], ['hR', 'kR', 'aR', 'tR'], ['sL', 'eL', 'wL'], ['sR', 'eR', 'wR']];
  const F0 = { h: [60, 22], n: [60, 34], m: [60, 56], p: [60, 78], sL: [48, 38], sR: [72, 38], eL: [50, 54], wL: [57, 46], eR: [70, 54], wR: [63, 46],
    hL: [53, 80], hR: [67, 80], kL: [50, 110], kR: [70, 110], aL: [46, 136], aR: [74, 136], tL: [40, 139], tR: [80, 139] };
  const giu = (o, dy) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, /^(a|t)[LR]$/.test(k) ? v : [v[0], v[1] + dy]]));
  const F1 = P(giu(F0, 28), { kL: [38, 112], kR: [82, 112] });
  const F1no = P(giu(F0, 28), { kL: [56, 116], kR: [64, 116] });
  // Alzate laterali, vista frontale.
  const L0 = P(F0, { eL: [44, 58], wL: [42, 76], eR: [76, 58], wR: [78, 76] });
  const L1 = P(L0, { eL: [30, 42], wL: [14, 44], eR: [90, 42], wR: [106, 44] });
  const L1no = P(L0, { sL: [48, 31], sR: [72, 31], n: [60, 30], eL: [32, 26], wL: [20, 14], eR: [88, 26], wR: [100, 14] });
  // Vista laterale, rivolto a destra: una gamba e un braccio.
  const lato = [['p', 'm', 'n'], ['p', 'k', 'a', 't'], ['n', 'e', 'w']];
  const S0 = { h: [60, 26], n: [58, 38], m: [58, 58], p: [58, 78], k: [58, 108], a: [58, 136], t: [68, 139], e: [58, 58], w: [58, 78] };
  const H1 = P(S0, { h: [90, 56], n: [78, 62], m: [58, 73], p: [38, 84], k: [63, 110], e: [78, 82], w: [78, 102] });
  const H1no = P(S0, { h: [90, 80], n: [80, 74], m: [62, 58], p: [44, 86], k: [64, 110], e: [80, 94], w: [80, 112] });
  const A0 = P(S0, { h: [60, 12], n: [58, 24], m: [58, 44], p: [58, 64], k: [60, 94], a: [58, 122], t: [64, 128], e: [64, 10], w: [66, 0] });
  const A1 = P(S0, { h: [70, 56], n: [62, 66], m: [52, 84], p: [42, 100], k: [70, 112], e: [52, 82], w: [42, 92] });
  const A1no = P(S0, { h: [58, 30], n: [58, 42], m: [58, 62], p: [58, 82], k: [59, 111], e: [70, 34], w: [80, 26] });
  const pl = [['t', 'a', 'k', 'p', 'm', 'n'], ['n', 'e', 'w']];
  const K0 = { h: [106, 98], t: [16, 138], a: [22, 132], k: [42, 124], p: [62, 116], m: [80, 110], n: [96, 104], e: [96, 120], w: [96, 138] };
  const K1 = P(K0, { h: [107, 116], k: [42, 128], p: [62, 126], m: [80, 124], n: [96, 122], e: [86, 130], w: [96, 138] });
  const K0no = P(K0, { p: [62, 128], m: [80, 118], k: [42, 126] });
  const K1no = P(K0, { h: [107, 112], p: [62, 136], m: [80, 126], n: [96, 118], k: [42, 132], e: [86, 128], w: [96, 138] });
  const af = [['p', 'm', 'n'], ['p', 'k', 'a', 't'], ['p', 'k2', 'a2', 't2'], ['n', 'e', 'w']];
  const U0 = { h: [58, 28], n: [56, 40], m: [56, 60], p: [56, 80], k: [68, 108], a: [78, 136], t: [88, 139], k2: [46, 108], a2: [34, 132], t2: [28, 137], e: [56, 60], w: [56, 80] };
  const U1 = P(U0, { h: [58, 54], n: [56, 66], m: [56, 86], p: [56, 104], k: [80, 112], k2: [46, 132], a2: [30, 134], t2: [24, 138], e: [56, 86], w: [56, 104] });
  const U1no = P(U0, { h: [88, 62], n: [80, 72], m: [70, 88], p: [62, 106], k: [98, 112], k2: [50, 130], a2: [32, 134], t2: [26, 138], e: [84, 92], w: [86, 110] });
  const S = {
    squat: { seg: fronte, si: [F0, F1], no: [F0, F1no], err: 'kL', tsi: 'Ginocchia in linea con le punte', tno: "Ginocchia che crollano verso l'interno" },
    alzate: { seg: fronte, si: [L0, L1], no: [L0, L1no], err: 'n', tsi: 'Spalle basse, braccia fino alle spalle', tno: 'Spalle alle orecchie e braccia troppo alte' },
    anca: { seg: lato, si: [S0, H1], no: [S0, H1no], err: 'm', tsi: 'Anche indietro, schiena piatta', tno: 'Schiena curva' },
    atterraggio: { seg: lato, si: [A0, A1], no: [A0, A1no], err: 'k', tsi: 'Atterri morbido: anche indietro, ginocchia piegate', tno: 'Atterri rigido a gambe tese' },
    plank: { seg: pl, si: [K0, K1], no: [K0no, K1no], err: 'p', tsi: 'Corpo in linea dalla testa ai talloni', tno: 'Bacino che cede verso terra' },
    affondo: { seg: af, si: [U0, U1], no: [U0, U1no], err: 'k', tsi: 'Busto dritto, scendi in verticale', tno: 'Busto che crolla e ginocchio troppo avanti' }
  };
  const pts = (f, s) => s.map(k => f[k].join(',')).join(' ');
  // Animazione con requestAnimationFrame: funziona uguale su tutti i browser (anche iPhone) e si ferma quando non si vede.
  function svg(nome, giusto) {
    const s = S[nome]; if (!s) return '';
    const [a, b] = giusto ? s.si : s.no, col = giusto ? '#1a3fd6' : '#e0452b';
    const linee = s.seg.map(seg => `<polyline class="om" points="${pts(a, seg)}" data-a="${pts(a, seg)}" data-b="${pts(b, seg)}" fill="none" stroke="${col}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>`).join('');
    const cerchio = (k, attr) => `class="om" cx="${a[k][0]}" cy="${a[k][1]}" data-a="${a[k].join(',')}" data-b="${b[k].join(',')}" ${attr}`;
    const testa = `<circle r="9" fill="${col}" ${cerchio('h', '')}/>`;
    const segno = giusto ? '' : `<circle r="11" fill="none" stroke="#e0452b" stroke-width="2" stroke-dasharray="3 3" ${cerchio(s.err, '')}/>`;
    return `<svg class="omino" viewBox="0 0 120 150" role="img" aria-label="${giusto ? 'Giusto' : 'Sbagliato'}: ${giusto ? s.tsi : s.tno}"><line x1="4" y1="140" x2="116" y2="140" stroke="#c9d1e6" stroke-width="2"/>${linee}${testa}${segno}</svg>`;
  }
  const num = t => t.split(/[ ,]/).map(Number);
  const ease = x => x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2;
  const fase = ms => { const t = (ms % 2600) / 2600; return t < 0.4 ? ease(t / 0.4) : t < 0.6 ? 1 : 1 - ease((t - 0.6) / 0.4); };
  const fermo = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  function passo(ms) {
    const k = fermo ? 1 : fase(ms);
    document.querySelectorAll('details.tec[open] .om').forEach(el => {
      if (!el._a) { el._a = num(el.dataset.a); el._b = num(el.dataset.b); }
      const v = el._a.map((x, i) => (x + (el._b[i] - x) * k).toFixed(1));
      if (el.tagName === 'circle') { el.setAttribute('cx', v[0]); el.setAttribute('cy', v[1]); }
      else { const q = []; for (let i = 0; i < v.length; i += 2) q.push(v[i] + ',' + v[i + 1]); el.setAttribute('points', q.join(' ')); }
    });
    if (!fermo) requestAnimationFrame(passo);
  }
  if (typeof requestAnimationFrame !== 'undefined') requestAnimationFrame(passo);
  if (fermo && typeof document !== 'undefined') document.addEventListener('toggle', () => passo(0), true);
  return { svg, testo: nome => S[nome] ? { si: S[nome].tsi, no: S[nome].tno } : null };
})();
