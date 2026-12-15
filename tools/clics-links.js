// Word links between meanings, counted from the CLICS 4 word lists, with the family kept.
//   same    one word has both meanings (colexification; undirected): a meaning can take over the other's word
//   part    the word for Y is the word for X plus something more (affix colexification, List 2023;
//           directed X → Y): Y is derived from X, or a compound containing it
//   compound the rest of Y's word is itself the word for Z in that language: Y = X + Z
// The unit is the language (varieties with one Glottocode are pooled), then the family, so a big family
// doesn't outvote the others. Writes raw/clics/links.json, for the tests and the importer.
// Usage: node --max-old-space-size=8000 tools/clics-links.js
const fs = require('fs');
const { raw, glottolog, concepts, varieties } = require('./clics-lib.js');
const MINPART = 3; // segments: shorter words turn up inside others by chance
const G = glottolog(), C = concepts(), V = varieties(G);
const langs = new Map();
for (const v of V) { const l = langs.get(v.glottocode) || langs.set(v.glottocode, { g: v.glottocode, fam: v.family, path: v.path, vs: [] }).get(v.glottocode); l.vs.push(v); }
const has = new Map(), links = { same: new Map(), part: new Map(), compound: new Map() };
const add = (t, k, g) => { const m = links[t]; (m.get(k) || m.set(k, new Set()).get(k)).add(g); };
for (const L of langs.values()) for (const v of L.vs) {
  const form = new Map();
  for (const [c, ws] of v.words) { (has.get(c) || has.set(c, new Set()).get(c)).add(L.g); for (const w of ws) { const k = w.join(' '); (form.get(k) || form.set(k, new Set()).get(k)).add(c); } }
  for (const [k, cs] of form) {
    if (cs.size > 1) { const a = [...cs].sort(); for (let i = 0; i < a.length; i++) for (let j = i + 1; j < a.length; j++) add('same', a[i] + '|' + a[j], L.g); }
    const w = k.split(' ');
    for (let i = MINPART; i < w.length; i++) for (const [p, r] of [[w.slice(0, i), w.slice(i)], [w.slice(w.length - i), w.slice(0, w.length - i)]]) {
      const xs = form.get(p.join(' ')); if (!xs) continue;
      const zs = r.length >= 2 ? form.get(r.join(' ')) : null;
      for (const y of cs) for (const x of xs) { if (x === y || cs.has(x)) continue; add('part', x + '|' + y, L.g); if (zs) for (const z of zs) if (z !== y && z !== x && !cs.has(z)) add('compound', [x, z].sort().join('|') + '|' + y, L.g); }
    }
  }
}
const famOf = new Map([...langs.values()].map(l => [l.g, l.fam]));
const pack = (t, parts) => [...links[t]].map(([k, s]) => {
  const ids = k.split('|').slice(0, parts), k_ = {}, n_ = {};
  for (const g of s) k_[famOf.get(g)] = (k_[famOf.get(g)] || 0) + 1;
  const sets = ids.map(c => has.get(c)).sort((a, b) => a.size - b.size);
  if (t === 'same' || Object.keys(k_).length >= 2) for (const g of sets[0]) if (sets.every(x => x.has(g))) { const f = famOf.get(g); n_[f] = (n_[f] || 0) + 1; }
  return { c: ids, k: k_, n: n_, langs: [...s] };
}).filter(x => t !== 'compound' || Object.keys(x.k).length >= 2);
const out = { languages: Object.fromEntries([...langs.values()].map(l => [l.g, { fam: l.fam, path: l.path, n: new Set(l.vs.flatMap(v => [...v.words.keys()])).size }])), families: Object.fromEntries([...new Set(famOf.values())].map(f => [f, G.name(f)])),
  concepts: Object.fromEntries([...C.values()].map(c => [c.id, { gloss: c.gloss, gs: c.gs, langs: [...(has.get(c.id) || [])] }])), same: pack('same', 2), part: pack('part', 2), compound: pack('compound', 3) };
fs.writeFileSync(raw('clics', `links${process.env.SRC ? '-' + process.env.SRC : ''}.json`), JSON.stringify(out));
console.log(langs.size, 'languages,', new Set(famOf.values()).size, 'families;', ['same', 'part', 'compound'].map(t => `${t}: ${links[t].size} pairs, ${out[t].filter(x => Object.keys(x.k).length >= 2).length} in 2+ families, ${out[t].filter(x => Object.keys(x.k).length >= 3).length} in 3+`).join('; '));
const rate = x => { const fs_ = Object.keys(x.n); return fs_.reduce((s, f) => s + (x.k[f] || 0) / x.n[f], 0) / (fs_.length + 5); };
const nm = id => C.get(id).gloss.toLowerCase();
for (const y of ['water', 'tree', 'skin', 'dog', 'month', 'tears', 'eye', 'child', 'tosee'].map(q => [...C.values()].find(c => c.id === q)).filter(Boolean))
  for (const t of ['same', 'part', 'compound']) console.log(y.gloss, t, '<-', out[t].filter(x => t === 'same' ? x.c.includes(y.id) : x.c[x.c.length - 1] === y.id).map(x => [rate(x), x]).sort((a, b) => b[0] - a[0]).slice(0, 7).map(([r, x]) => `${x.c.filter(c => c !== y.id).map(nm).join(' + ')} ${(100 * r).toFixed(1)}% (${Object.keys(x.k).length}f)`).join(', '));
