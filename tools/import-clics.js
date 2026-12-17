// The table of word links Panini draws from, src/linkdata.js, made from raw/clics/links.json
// (tools/clics-links.js; CLICS 4, CC BY 4.0).
//   same  X|Y  one word has both meanings       → a meaning shift may go either way
//   part  X→Y  Y's word is X's word plus more   → a new word for Y built from X
//   compound   Y's word is X's word + Z's word  → a new compound
// p is the chance that a language with words for both shows the link: the average of the families'
// rates, shrunk toward 0 as if 5 more families showed nothing. A family on the site gets its own p,
// (κ·p_world + Σ branch rates) / (κ + branches), κ = 16 (tools/clics-family-test.js), listed only where
// it differs from the world's by half or more. Links need 2+ families ("same"), or 3+ ("part")
// and 2+ (compounds) and more than chance would give (tools/clics-links.js).
// Compounds are stored as [modifier, head, meaning]: which half is the head is worked out from the order each
// language puts them in (heads() below), so a language can put all its heads on the same side.
// Meanings outside Panini's list are kept (their CLICS name), as sources a language can draw on.
// Usage: node --max-old-space-size=8000 tools/import-clics.js
const fs = require('fs');
const path = require('path');
const { raw, ROOT, concepts } = require('./clics-lib.js');
const J = JSON.parse(fs.readFileSync(raw('clics', 'links.json'), 'utf8'));
for (const [id, c] of concepts()) if (J.concepts[id]) J.concepts[id].gs = c.gs; // the meaning list may have grown since links.json was made
const M = require('./clics-families.json');
const KAPPA = 16, site = new Map(Object.values(M).map(m => [m.family, m.familyName]));
const has = Object.fromEntries(Object.entries(J.concepts).map(([c, x]) => [c, new Set(x.langs)]));
// branches as in clics-family-test.js: split the largest until there are 6
const br = {};
for (const f of site.keys()) {
  const gs = Object.keys(J.languages).filter(g => J.languages[g].fam === f); let bs = { [f]: { d: 0, a: gs } };
  for (let t = 0; t < 40 && Object.keys(bs).length < 6; t++) {
    const top = Object.entries(bs).filter(([, b]) => b.a.length > 1).sort((x, y) => y[1].a.length - x[1].a.length)[0]; if (!top) break;
    const [id, b] = top; delete bs[id];
    for (const g of b.a) { const p = J.languages[g].path, n = p[b.d + 1] || g; (bs[n] = bs[n] || { d: b.d + 1, a: [] }).a.push(g); }
  }
  br[f] = Object.values(bs).map(b => b.a);
}
// meanings: Panini's names first, then CLICS's own for the rest
const names = [], idx = new Map(), of = new Map();
const nameIdx = n => { if (!idx.has(n)) { idx.set(n, names.length); names.push(n); } return idx.get(n); };
for (const [c, x] of Object.entries(J.concepts)) of.set(c, x.gs.length ? x.gs.map(g => nameIdx(g)) : [nameIdx('+' + x.gloss.toLowerCase())]);
const fams = [...site.values()], fidx = new Map([...site.keys()].map((f, i) => [f, i]));
// Languages are head-last or head-first (h), and each compound's second half is its head or not (s): the
// order seen in a language is the product. Solved by alternating, starting from six clear compounds.
function heads(list) {
  const g = c => J.concepts[c].gloss.toLowerCase(), clear = { bark: 'skin', 'tear (of eye)': 'water', eyelid: 'skin', nostril: 'hole', skull: 'bone', lip: 'skin' };
  const s = new Map(); let h = {};
  for (const x of list) { const y = clear[g(x.c[2])]; if (y === g(x.c[1])) s.set(x, 1); else if (y === g(x.c[0])) s.set(x, -1); }
  for (let t = 0; t < 30; t++) {
    const a = {}; for (const [x, q] of s) for (const l in x.o) { const v = a[l] = a[l] || [0, 0]; v[0] += (x.o[l] ? 1 : -1) * q; v[1] += Math.abs(q); }
    h = {}; for (const l in a) h[l] = a[l][0] / (a[l][1] + 0.5);
    for (const x of list) { let z = 0, n = 0; for (const l in x.o) if (h[l] != null) { z += (x.o[l] ? 1 : -1) * h[l]; n += Math.abs(h[l]); } if (n) s.set(x, z / (n + 0.5)); }
  }
  return { s, h };
}
const HEADS = heads(J.compound);
for (const x of J.compound) if ((HEADS.s.get(x) || 0) < 0) x.c = [x.c[1], x.c[0], x.c[2]];
{ // check against WALS 86A, order of genitive and noun
  const W = fs.readFileSync(raw('wals', 'values.csv'), 'utf8').split('\n').filter(l => l.includes(',86A,')).map(l => l.split(',')), gc = new Map(fs.readFileSync(raw('wals', 'languages.csv'), 'utf8').split('\n').map(l => [l.split(',')[0], (l.match(/,([a-z]{4}\d{4}),/) || [])[1]]));
  const n = [0, 0, 0, 0]; for (const a of W) { const h = HEADS.h[gc.get(a[1])], v = +a[3]; if (h == null || Math.abs(h) < 1 / 3 || v > 2) continue; n[(v - 1) * 2 + (h > 0 ? 0 : 1)]++; }
  console.log(`possessor before noun: ${n[0]} head-last, ${n[1]} head-first; after: ${n[2]} head-last, ${n[3]} head-first`);
}
const pack = (list, min) => {
  const out = new Map();
  for (const x of list) {
    const nk = x.fams || Object.keys(x.k).length; if (nk < min || x.p >= 0.001) continue;
    const pw = Object.keys(x.n).reduce((t, f) => t + (x.k[f] || 0) / x.n[f], 0) / (Object.keys(x.n).length + 5), L = new Set(x.langs), lean = [];
    for (const [f, i] of fidx) {
      if (!x.n[f]) continue; let nb = 0, s = 0;
      for (const b of br[f]) { let n = 0, k = 0; for (const g of b) if (x.c.every(c => has[c].has(g))) { n++; if (L.has(g)) k += x.w ? x.w[g] : 1; } if (n) { nb++; s += k / n; } }
      const p = (KAPPA * pw + s) / (KAPPA + nb); if (Math.abs(Math.log(p / pw)) > Math.log(1.5)) lean.push(i, Math.round(p * 1e4));
    }
    const combos = x.c.reduce((a, c) => a.flatMap(p => of.get(c).map(i => [...p, i])), [[]]);
    for (const c of combos) { if (new Set(c).size < c.length) continue; const k = c.join(), r = [...c, Math.round(pw * 1e4), nk, ...(lean.length ? [lean] : [])]; if (r[c.length] < 1) continue; if (!out.has(k) || out.get(k)[c.length] < r[c.length]) out.set(k, r); }
  }
  return [...out.values()];
};
const T = { same: pack(J.same, 2), part: pack(J.part, 3), compound: pack(J.compound, 2) };
const file = path.join(ROOT, 'src', 'linkdata.js');
fs.writeFileSync(file, `// Panini — generated by tools/import-clics.js. Do not edit by hand.
// Word links between meanings, from CLICS 4 (Tjuka, Forkel, Rzymski & List 2026,
// https://doi.org/10.5281/zenodo.16900179), CC BY 4.0; this table is too.
// Rows: [meaning indices …, p × 10⁴ over all families, families showing it, [family index, p × 10⁴, …]].
// A name starting with "+" is a CLICS meaning outside Panini's list.
const LINKS = ${JSON.stringify({ names, families: fams, ...T })};
if (typeof module !== 'undefined') module.exports = { LINKS }; else window.PaniniLinks = { LINKS };
`);
const D = require('../src/data.js'), core = Object.keys(D.BASE_MEANINGS), all = Object.keys(D.MEANINGS);
const cov = (set, f) => set.filter(g => f(idx.get(g))).length;
const S = new Set(T.same.flatMap(r => r.slice(0, 2))), P = new Set(T.part.map(r => r[1])), K = new Set(T.compound.map(r => r[2]));
console.log(`${names.length} meanings; same ${T.same.length}, part ${T.part.length}, compound ${T.compound.length}; ${(fs.statSync(file).size / 1e3).toFixed(0)} kB; with a family lean ${T.same.filter(r => r.length > 4).length}/${T.same.length}`);
for (const [n, set] of [['core', core], ['all', all]]) console.log(n, set.length, 'can be shifted into', cov(set, i => S.has(i)), '| built', cov(set, i => P.has(i) || K.has(i)), '| either', cov(set, i => S.has(i) || P.has(i) || K.has(i)));
console.log('core with no route:', core.filter(g => { const i = idx.get(g); return !S.has(i) && !P.has(i) && !K.has(i); }).join(', '));
const show = (t, g, n) => T[t].filter(r => t === 'same' ? r[0] === idx.get(g) || r[1] === idx.get(g) : r[t === 'part' ? 1 : 2] === idx.get(g)).sort((a, b) => (t === 'compound' ? b[3] - a[3] : b[2] - a[2])).slice(0, n).map(r => { const w = t === 'compound' ? 3 : 2; return r.slice(0, w).filter(i => i !== idx.get(g)).map(i => names[i]).join('+') + ' ' + r[w] / 100 + '%'; }).join(', ');
for (const g of ['water', 'tree', 'dog', 'skin', 'head', 'tear', 'smoke', 'child', 'know', 'king']) console.log(`${g}: shift ${show('same', g, 5)} | built from ${show('part', g, 4)} | compound ${show('compound', g, 3)}`);
