// Where do new words come from, family by family? Pairs of sister languages a, b from CLICS 4:
// a meaning Y counts as replaced when no word of a for Y is recognisably one of b's (first two
// consonant classes, Dolgopolsky/Turchin). For each replaced Y, is a's word
//   shifted  recognisably b's word for a linked meaning X (a word that moved over), or
//   built    a's own word for a linked X plus more (derived or compounded)?
// Both are corrected for chance (the same linked meanings against another replaced word), for linked
// meanings missing from the word lists, and "shifted" for sources b itself has lost (divided by the
// share of words the pair still shares). Links come from 3+ other
// families. The remainder is loans, outright inventions, and words whose source isn't in the lists.
// 95% intervals resample languages. Usage: node --max-old-space-size=8000 tools/clics-mechanism.js
const fs = require('fs');
const { raw, glottolog, varieties } = require('./clics-lib.js');
const J = JSON.parse(fs.readFileSync(raw('clics', 'links.json'), 'utf8'));
let seed = 7; const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
const cls = s => { const c = s.normalize('NFD')[0]; return /[pbfvɸβʙ]/.test(c) ? 'P' : /[tdθðʈɖ]/.test(c) ? 'T' : /[szʃʒɕʑʂʐçc]/.test(c) ? 'S' : /[kgɡxɣqɢχʁ]/.test(c) ? 'K' : /[mɱ]/.test(c) ? 'M' : /[nɲŋɳɴ]/.test(c) ? 'N' : /[lrɾɹɭʀɽʎ]/.test(c) ? 'R' : /[wʋɥ]/.test(c) ? 'W' : /[jʝ]/.test(c) ? 'J' : ''; };
const skel = w => { const s = w.map(cls).join(''); return s.length >= 2 ? s.slice(0, 2) : ''; };
const fams = {};
for (const v of varieties(glottolog())) { if (v.words.size < 150) continue; v.sk = new Map([...v.words].map(([c, ws]) => [c, new Set(ws.map(skel).filter(Boolean))])); (fams[v.family] = fams[v.family] || []).push(v); }
const nf = (x, f) => Object.keys(x.k).filter(g => g !== f).length;
const inter = (a, b) => { for (const x of a) if (b.has(x)) return true; return false; };
const contains = (w, p) => { if (p.length < 3 || p.length >= w.length) return false; const a = w.slice(0, p.length).join(' '), b = w.slice(-p.length).join(' '), q = p.join(' '); return a === q || b === q; };
const res = [];
for (const [f, vs0] of Object.entries(fams)) {
  if (vs0.length < 4) continue;
  const same = new Map(), part = new Map(), put = (m, y, x) => (m.get(y) || m.set(y, []).get(y)).push(x);
  const wt = x => { const g = Object.keys(x.n).filter(h => h !== f); return g.reduce((t, h) => t + (x.k[h] || 0) / x.n[h], 0) / (g.length + 5); };
  for (const x of J.same) if (nf(x, f) >= 3) { const w = wt(x); put(same, x.c[0], [x.c[1], w]); put(same, x.c[1], [x.c[0], w]); }
  for (const x of J.part) if (nf(x, f) >= 3) put(part, x.c[1], [x.c[0], wt(x)]);
  const cover = (m, y, ok) => { const l = m.get(y) || []; let t = 0, h = 0; for (const [x, w] of l) { t += w; if (ok(x)) h += w; } return t ? h / t : 0; };
  const ps = []; const vs = vs0;
  for (let t = 0; t < 4000 && ps.length < 150; t++) {
    const a = vs[Math.floor(rnd() * vs.length)], b = vs[Math.floor(rnd() * vs.length)]; if (a === b || a.glottocode === b.glottocode) continue;
    const ys = [...a.words.keys()].filter(c => b.words.has(c) && a.sk.get(c).size && b.sk.get(c).size); if (ys.length < 100) continue;
    const kept = ys.filter(c => inter(a.sk.get(c), b.sk.get(c))).length / ys.length;
    if (kept < 0.25 || kept > 0.92) continue;
    const R = ys.filter(y => !inter(a.sk.get(y), b.sk.get(y))); let n = 0, s = 0, s0 = 0, d = 0, d0 = 0, cs = 0, cd = 0;
    for (const y of R) {
      n++; const X = (same.get(y) || []).map(x => x[0]).filter(x => x !== y && b.sk.has(x)), P = (part.get(y) || []).map(x => x[0]).filter(x => a.words.has(x));
      cs += cover(same, y, x => b.sk.has(x)); cd += cover(part, y, x => a.words.has(x));
      // chance: the same linked meanings, against a's word for some other replaced meaning
      const hit = z => X.some(x => x !== z && inter(a.sk.get(z), b.sk.get(x))), built = z => P.some(x => x !== z && a.words.get(x).some(p => a.words.get(z).some(w => contains(w, p))));
      if (hit(y)) s++; if (built(y)) d++;
      for (let k = 0; k < 10; k++) { const z = R[Math.floor(rnd() * R.length)]; if (hit(z)) s0 += 0.1; if (built(z)) d0 += 0.1; }
    }
    if (n >= 20) ps.push({ a: a.id, n, s, s0, d, d0, cs: cs * kept, cd, kept, N: ys.length });
  }
  if (ps.length < 5 || new Set(ps.map(p => p.a)).size < 4) continue;
  const est = q => { const S = k => q.reduce((t, p) => t + p[k], 0), n = S('n'); return [(S('s') - S('s0')) / (1 - S('s0') / n) / S('cs'), (S('d') - S('d0')) / S('cd'), 1 - n / S('N')]; };
  const ids = [...new Set(ps.map(p => p.a))], boot = [];
  for (let i = 0; i < 400; i++) { const q = []; for (let j = 0; j < ids.length; j++) { const id = ids[Math.floor(rnd() * ids.length)]; q.push(...ps.filter(p => p.a === id)); } boot.push(est(q)); }
  const e = est(ps), ci = k => { const z = boot.map(b => b[k]).sort((x, y) => x - y); return [z[10], z[389]]; }, sd = k => { const z = boot.map(b => b[k]), m = z.reduce((x, y) => x + y) / z.length; return Math.sqrt(z.reduce((x, y) => x + (y - m) ** 2, 0) / z.length); };
  const ratio = boot.map(b => b[0] / (b[0] + Math.max(0, b[1]))).sort((x, y) => x - y);
  res.push({ f: J.families[f], pairs: ps.length, langs: ids.length, kept: e[2], shift: e[0], sCI: ci(0), sSd: sd(0), built: e[1], bCI: ci(1), bSd: sd(1), share: e[0] / (e[0] + Math.max(0, e[1])), rCI: [ratio[10], ratio[389]], rSd: (ratio[389] - ratio[10]) / 3.92 });
}
const pc = x => (100 * x).toFixed(0).padStart(3) + '%', r2 = c => `(${pc(c[0]).trim()}–${pc(c[1]).trim()})`;
res.sort((a, b) => b.shift - a.shift);
console.log('family                     langs  kept  shifted          built            shifts / (shifts+built)');
for (const r of res) console.log(`${r.f.padEnd(26)} ${String(r.langs).padStart(4)}  ${pc(r.kept)}  ${pc(r.shift)} ${r2(r.sCI).padEnd(12)} ${pc(r.built)} ${r2(r.bCI).padEnd(12)} ${pc(r.share)} ${r2(r.rCI)}`);
// spread between families beyond sampling error (DerSimonian–Laird)
for (const [k, s] of [['shift', 'sSd'], ['built', 'bSd'], ['share', 'rSd']]) {
  const w = res.map(r => 1 / (r[s] ** 2 + 1e-6)), W = w.reduce((a, b) => a + b), m = res.reduce((t, r, i) => t + w[i] * r[k], 0) / W, Q = res.reduce((t, r, i) => t + w[i] * (r[k] - m) ** 2, 0);
  const tau2 = Math.max(0, (Q - (res.length - 1)) / (W - w.reduce((a, b) => a + b * b, 0) / W)), ws = res.map(r => 1 / (r[s] ** 2 + tau2)), M = res.reduce((t, r, i) => t + ws[i] * r[k], 0) / ws.reduce((a, b) => a + b);
  console.log(`${k}: mean ${pc(M)}, spread between families sd ${pc(Math.sqrt(tau2))}, Q ${Q.toFixed(0)} on ${res.length - 1} df`);
}
fs.writeFileSync(raw('clics', 'mechanism.json'), JSON.stringify(res, null, 1));
