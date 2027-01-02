// How easily is the word for each meaning replaced, relative to other meanings, in the world's languages?
// Pairs of sister languages from CLICS 4: a meaning is kept when the two have a recognisably similar word
// (first two consonant classes). P(similar) = c + (1 − c)·exp(−r_m·d_p): r_m the meaning's own rate, d_p
// the pair's distance, c the chance that unrelated words look alike. Families count equally.
// Writes raw/clics/turnover.json: meaning → { r, n (pairs), fams }. The absolute scale comes from dated
// languages (tools/replacement-rates.js). Usage: node --max-old-space-size=8000 tools/meaning-turnover.js
const fs = require('fs');
const { raw, glottolog, varieties, concepts } = require('./clics-lib.js');
let seed = 7; const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
const cls = s => { const c = s.normalize('NFD')[0]; return /[pbfvɸβʙ]/.test(c) ? 'P' : /[tdθðʈɖ]/.test(c) ? 'T' : /[szʃʒɕʑʂʐçc]/.test(c) ? 'S' : /[kgɡxɣqɢχʁ]/.test(c) ? 'K' : /[mɱ]/.test(c) ? 'M' : /[nɲŋɳɴ]/.test(c) ? 'N' : /[lrɾɹɭʀɽʎ]/.test(c) ? 'R' : /[wʋɥ]/.test(c) ? 'W' : /[jʝ]/.test(c) ? 'J' : ''; };
const skel = w => w.map(cls).join('').slice(0, 2); // one-consonant words count too, as one class
const inter = (a, b) => { for (const x of a) if (b.has(x)) return true; return false; };
const C = concepts(), fams = {};
for (const v of varieties(glottolog())) {
  v.sk = new Map();
  for (const [c, ws] of v.words) for (const g of (C.get(c) || { gs: [] }).gs) { const s = ws.map(skel).filter(Boolean); if (s.length) { if (!v.sk.has(g)) v.sk.set(g, new Set()); s.forEach(x => v.sk.get(g).add(x)); } }
  if (v.sk.size >= 120) (fams[v.family] = fams[v.family] || []).push(v);
}
const ids = new Map(), M = [], rows = [], D = []; let hit = 0, tries = 0;
for (const [f, vs] of Object.entries(fams)) {
  if (vs.length < 3) continue; let got = 0;
  for (let t = 0; t < 3000 && got < Math.min(120, vs.length * 4); t++) {
    const a = vs[Math.floor(rnd() * vs.length)], b = vs[Math.floor(rnd() * vs.length)]; if (a.glottocode === b.glottocode) continue;
    const ys = [...a.sk.keys()].filter(c => b.sk.has(c)); if (ys.length < 80) continue;
    const kept = ys.filter(c => inter(a.sk.get(c), b.sk.get(c))).length / ys.length; if (kept < 0.25 || kept > 0.92) continue;
    for (let k = 0; k < 40; k++) { const x = ys[Math.floor(rnd() * ys.length)], y = ys[Math.floor(rnd() * ys.length)]; if (x !== y) { tries++; if (inter(a.sk.get(x), b.sk.get(y))) hit++; } }
    const p = D.length; D.push(1 - kept); got++;
    for (const g of ys) { if (!ids.has(g)) { ids.set(g, M.length); M.push({ g, fams: new Set() }); } M[ids.get(g)].fams.add(f); rows.push([ids.get(g), p, inter(a.sk.get(g), b.sk.get(g)) ? 1 : 0, f]); }
  }
  for (let i = rows.length - 1; i >= 0 && rows[i][3] === f; i--) rows[i][4] = 1 / Math.sqrt(got); // a family's pairs overlap: its weight grows with the square root of their number
}
const c = hit / tries, byM = M.map(() => []), byP = D.map(() => []); for (const r of rows) { byM[r[0]].push(r); byP[r[1]].push(r); }
const ls = new Float64Array(M.length), ld = Float64Array.from(D.map(d => Math.log(-Math.log(1 - d))));
const L = (r, x) => { const p = c + (1 - c) * Math.exp(-Math.exp(x)); return (r[4] || 1) * Math.log(r[2] ? p : 1 - p); };
const best = (f, at) => { let lo = at - 2.5, hi = at + 2.5; for (let i = 0; i < 24; i++) { const a = lo + (hi - lo) * 0.38, b = hi - (hi - lo) * 0.38; if (f(a) < f(b)) lo = a; else hi = b; } return (lo + hi) / 2; };
let tau = 0.7;
for (let it = 0; it < 8; it++) {
  for (let m = 0; m < M.length; m++) ls[m] = best(x => byM[m].reduce((t, r) => t + L(r, x + ld[r[1]]), 0) - x * x / (2 * tau * tau), ls[m]);
  const mean = ls.reduce((a, b) => a + b, 0) / ls.length; for (let m = 0; m < M.length; m++) ls[m] -= mean;
  for (let p = 0; p < D.length; p++) ld[p] = best(x => byP[p].reduce((t, r) => t + L(r, x + ls[r[0]]), 0), ld[p]);
  tau = Math.sqrt(ls.reduce((a, b) => a + b * b, 0) / ls.length) + 0.1;
}
const out = {}; M.forEach((m, i) => { out[m.g] = { r: +Math.exp(ls[i]).toFixed(3), n: byM[i].length, fams: m.fams.size }; });
fs.writeFileSync(raw('clics', 'turnover.json'), JSON.stringify(out));
console.log(`${Object.keys(fams).length} families, ${D.length} pairs, ${M.length} meanings, chance likeness ${c.toFixed(3)}, spread of log rate ${tau.toFixed(2)}`);
const s = Object.entries(out).filter(x => x[1].fams >= 10).sort((a, b) => a[1].r - b[1].r); console.log('slowest', s.slice(0, 30).map(x => x[0] + ' ' + x[1].r).join(', ')); console.log('fastest', s.slice(-30).map(x => x[0] + ' ' + x[1].r).join(', '));
