// When a word moves to a new meaning (X → Y), does X keep it too? Sister languages a, b from CLICS 4, as in
// tools/clics-mechanism.js: Y was replaced in a, and a's word for Y is recognisably b's word for a linked X.
// Of those (less the chance matches), in how many does a still have the very same word for X?
// Families count equally; 95% interval resamples families.
// Usage: node --max-old-space-size=8000 tools/shift-sources.js
const fs = require('fs');
const { raw, glottolog, varieties } = require('./clics-lib.js');
const J = JSON.parse(fs.readFileSync(raw('clics', 'links.json'), 'utf8'));
let seed = 7; const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
const cls = s => { const c = s.normalize('NFD')[0]; return /[pbfvɸβʙ]/.test(c) ? 'P' : /[tdθðʈɖ]/.test(c) ? 'T' : /[szʃʒɕʑʂʐçc]/.test(c) ? 'S' : /[kgɡxɣqɢχʁ]/.test(c) ? 'K' : /[mɱ]/.test(c) ? 'M' : /[nɲŋɳɴ]/.test(c) ? 'N' : /[lrɾɹɭʀɽʎ]/.test(c) ? 'R' : /[wʋɥ]/.test(c) ? 'W' : /[jʝ]/.test(c) ? 'J' : ''; };
const skel = w => { const s = w.map(cls).join(''); return s.length >= 2 ? s.slice(0, 2) : ''; };
const inter = (a, b) => { for (const x of a) if (b.has(x)) return true; return false; };
const nf = (x, f) => Object.keys(x.k).filter(g => g !== f).length, fams = {};
for (const v of varieties(glottolog())) { if (v.words.size < 150) continue; v.sk = new Map(); v.st = new Map(); for (const [c, ws] of v.words) { v.sk.set(c, new Set(ws.map(skel).filter(Boolean))); v.st.set(c, new Set(ws.map(w => w.join(' ')))); } (fams[v.family] = fams[v.family] || []).push(v); }
const res = [];
for (const [f, vs] of Object.entries(fams)) {
  if (vs.length < 4) continue;
  const same = new Map(), put = (y, x) => (same.get(y) || same.set(y, []).get(y)).push(x);
  for (const x of J.same) if (nf(x, f) >= 3) { put(x.c[0], x.c[1]); put(x.c[1], x.c[0]); }
  let s = 0, s0 = 0, k = 0, k0 = 0, n = 0, ps = 0;
  for (let t = 0; t < 4000 && ps < 150; t++) {
    const a = vs[Math.floor(rnd() * vs.length)], b = vs[Math.floor(rnd() * vs.length)]; if (a.glottocode === b.glottocode) continue;
    const ys = [...a.words.keys()].filter(c => b.words.has(c) && a.sk.get(c).size && b.sk.get(c).size); if (ys.length < 100) continue;
    const kept = ys.filter(c => inter(a.sk.get(c), b.sk.get(c))).length / ys.length; if (kept < 0.25 || kept > 0.92) continue;
    const R = ys.filter(y => !inter(a.sk.get(y), b.sk.get(y))); if (R.length < 20) continue; ps++;
    for (const y of R) {
      n++; const X = (same.get(y) || []).filter(x => x !== y && b.sk.has(x) && a.sk.has(x)); // both lists need X
      const look = z => { const h = X.filter(x => x !== z && inter(a.sk.get(z), b.sk.get(x))); return h.length ? [1, h.some(x => inter(a.st.get(z), a.st.get(x))) ? 1 : 0] : [0, 0]; };
      const r = look(y); s += r[0]; k += r[1];
      for (let i = 0; i < 10; i++) { const q = look(R[Math.floor(rnd() * R.length)]); s0 += q[0] / 10; k0 += q[1] / 10; }
    }
  }
  if (ps >= 5 && s - s0 >= 5) res.push({ f: J.families[f], d: (s - s0) / ps, k: (k - k0) / ps, share: (k - k0) / (s - s0) });
}
const est = q => q.reduce((t, r) => t + r.k, 0) / q.reduce((t, r) => t + r.d, 0), bs = [];
for (let i = 0; i < 1000; i++) bs.push(est(res.map(() => res[Math.floor(rnd() * res.length)]))); bs.sort((a, b) => a - b);
const m = res.map(r => r.share).sort((a, b) => a - b);
console.log(`${res.length} families: the old meaning still has the same word in ${(100 * est(res)).toFixed(0)}% of shifts (95% ${(100 * bs[25]).toFixed(0)}–${(100 * bs[974]).toFixed(0)}); median family ${(100 * m[m.length >> 1]).toFixed(0)}%`);
