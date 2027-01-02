// Word links between meanings, counted from the CLICS 4 word lists, with the family kept.
//   same    one word has both meanings (colexification; undirected): a meaning can take over the other's word
//   part    the word for Y is the word for X plus something more (affix colexification, List 2023;
//           directed X → Y): Y is derived from X, or a compound containing it
//   compound the rest of Y's word is itself the word for Z in that language: Y = X + Z
// A part link is believed only if (1) what's left over is a word of that list (2+ sounds) or an ending it
// uses again and again (affixes() below): German Mund isn't m + und "and"; and (2) more families show the
// link than chance would give, given how long the two words are and how often a word of the one length
// sits inside one of the other in each list. Compounds pass test 2 too, and same links get its p-value. docs/MEASURED.md section 20.
// When X's word also means X2, the credit is shared in proportion to how often each is seen elsewhere (EM):
// tear = eye + water, not eye + beverage. SHUFFLE=1 deals the meanings out again among words of the same
// length, inside each list, and writes nothing: whatever still passes is false by construction.
// The unit is the language (varieties with one Glottocode are pooled), then the family, so a big family
// doesn't outvote the others. Writes raw/clics/links.json, for the tests and the importer.
// Usage: [SHUFFLE=seed] node --max-old-space-size=12000 tools/clics-links.js
const fs = require('fs');
const { raw, glottolog, concepts, varieties } = require('./clics-lib.js');
const MINPART = 3; // segments: shorter words turn up inside others by chance
const ALPHA = 0.001; // chance that this many families would show the link by accident
const G = glottolog(), C = concepts(), V = varieties(G);
if (process.env.SHUFFLE) {
  let s = +process.env.SHUFFLE >>> 0; const rnd = () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  for (const v of V) {
    const by = new Map(), w2 = new Map(); for (const [c, ws] of v.words) for (const w of ws) (by.get(w.length) || by.set(w.length, []).get(w.length)).push([c, w]);
    for (const l of by.values()) { const ws = l.map(x => x[1]); for (let i = ws.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [ws[i], ws[j]] = [ws[j], ws[i]]; } l.forEach(([c], i) => (w2.get(c) || w2.set(c, []).get(c)).push(ws[i])); }
    v.words = w2;
  }
}
const langs = new Map();
for (const v of V) { const l = langs.get(v.glottocode) || langs.set(v.glottocode, { g: v.glottocode, fam: v.family, path: v.path, vs: [] }).get(v.glottocode); l.vs.push(v); }
const has = new Map(), same = new Map();
// Endings and beginnings a list really uses: a leftover that turns a word into another word for at least 3
// different words, and at least twice as often as leftovers of its length do at that end of the word.
function affixes(form) {
  const n = new Map(), k = new Map(), N = {}, K = {}, up = (m, x) => m.set(x, (m.get(x) || 0) + 1);
  for (const f of form.keys()) { const w = f.split(' '); for (let i = 1; i <= w.length - MINPART; i++) for (const side of ['<', '>']) {
    const r = side === '<' ? w.slice(0, i) : w.slice(w.length - i), p = side === '<' ? w.slice(i) : w.slice(0, w.length - i), key = side + r.join(' '), t = side + i;
    up(n, key); N[t] = (N[t] || 0) + 1; if (form.has(p.join(' '))) { up(k, key); K[t] = (K[t] || 0) + 1; }
  } }
  const ok = new Set(); for (const [key, c] of k) { const t = key[0] + key.slice(1).split(' ').length; if (c >= 3 && c >= 2 * n.get(key) * ((K[t] - c) / Math.max(1, N[t] - n.get(key)))) ok.add(key); }
  return ok;
}
const hits = { part: [], compound: [] }, lists = []; // hits: [language, y, [x …], [z …] | null, x comes first]
for (const L of langs.values()) for (const v of L.vs) {
  const form = new Map(), toks = new Map(), nl = {}, M = {}, M3 = {}, MS = {};
  for (const [c, ws] of v.words) { (has.get(c) || has.set(c, new Set()).get(c)).add(L.g); const own = new Set(ws.map(w => w.join(' '))); toks.set(c, [...own].map(k => k.split(' ').length)); for (const k of own) { (form.get(k) || form.set(k, new Set()).get(k)).add(c); const l = k.split(' ').length; nl[l] = (nl[l] || 0) + 1; } }
  const aff = affixes(form);
  for (const [k, cs] of form) {
    if (cs.size > 1) { const l = k.split(' ').length; MS[l] = (MS[l] || 0) + cs.size * (cs.size - 1); }
    if (cs.size > 1) { const a = [...cs].sort(); for (let i = 0; i < a.length; i++) for (let j = i + 1; j < a.length; j++) { const q = a[i] + '|' + a[j]; (same.get(q) || same.set(q, new Set()).get(q)).add(L.g); } }
    const w = k.split(' ');
    for (let i = MINPART; i < w.length; i++) for (const first of [true, false]) {
      const p = first ? w.slice(0, i) : w.slice(w.length - i), r = first ? w.slice(i) : w.slice(0, w.length - i), xs = form.get(p.join(' ')); if (!xs) continue;
      const rk = r.join(' '), zs = r.length >= 2 ? form.get(rk) : null; if (!zs && !aff.has((first ? '>' : '<') + rk)) continue;
      const t = i + ' ' + w.length; M[t] = (M[t] || 0) + xs.size * cs.size;
      if (zs) { const u = [i, r.length].sort((a, b) => a - b).join(' '); if (r.length < MINPART || first) M3[u] = (M3[u] || 0) + xs.size * zs.size * cs.size; }
      const X = [...xs].filter(x => !cs.has(x)), Z = zs && [...zs].filter(z => !cs.has(z));
      for (const y of cs) { if (X.length) hits.part.push([L.g, y, X, null, first]); if (X.length && Z && Z.length && (r.length < MINPART || first)) hits.compound.push([L.g, y, X, Z, first]); }
    }
  }
  lists.push({ g: L.g, toks, nl, M, M3, MS });
}
const famOf = new Map([...langs.values()].map(l => [l.g, l.fam]));
const both = ids => { const n = {}; const sets = ids.map(c => has.get(c)).sort((a, b) => a.size - b.size); for (const g of sets[0]) if (sets.every(x => x.has(g))) { const f = famOf.get(g); n[f] = (n[f] || 0) + 1; } return n; };
// share each hit among the meanings its parts have, then count families
function settle(t) {
  const opts = hits[t].map(([g, y, X, Z, first]) => Z ? X.flatMap(x => Z.filter(z => z !== x).map(z => x < z ? [x + '|' + z + '|' + y, first] : [z + '|' + x + '|' + y, !first])) : X.map(x => [x + '|' + y, first]));
  let r = new Map(); const acc = new Map(); let cred;
  for (let it = 0; it < 8; it++) {
    cred = new Map();
    hits[t].forEach(([g], h) => { const o = opts[h]; if (!o.length) return; const s = o.reduce((a, [k]) => a + (r.get(k) || 1e-9), 0); for (const [k, f] of o) { const w = it ? (r.get(k) || 1e-9) / s : 1 / o.length; const m = cred.get(k) || cred.set(k, new Map()).get(k); const e = m.get(g); if (!e || e[0] < w) m.set(g, [w, f]); } });
    r = new Map(); for (const [k, m] of cred) { const f = {}; for (const [g, [w]] of m) f[famOf.get(g)] = (f[famOf.get(g)] || 0) + w; let s = 0; const n = acc.get(k) || acc.set(k, both(k.split('|'))).get(k); for (const q in f) s += f[q] / n[q]; r.set(k, s); }
  }
  return cred;
}
// Poisson tail: the chance of k or more families when λ are expected
const tail = (k, la) => { let p = Math.exp(-la), s = 0; for (let i = 0; i < k; i++) { s += p; p *= la / (i + 1); } return Math.max(0, 1 - s); };
function pack(t) {
  const out = [];
  for (const [key, m] of settle(t)) {
    const ids = key.split('|'), w = {}, k = {}; let ford = 0, fn = 0; const strong = new Set();
    for (const [g, [c, f]] of m) { if (c < 0.05) continue; w[g] = +c.toFixed(3); const q = famOf.get(g); k[q] = (k[q] || 0) + c; if (c >= 0.5) { strong.add(q); fn++; if (f) ford++; } }
    if (strong.size < 2) continue;
    out.push({ c: ids, k, n: both(ids), w, fams: strong.size, first: fn ? ford / fn : 0.5, o: Object.fromEntries([...m].filter(([, [c]]) => c >= 0.5).map(([g, [, f]]) => [g, f ? 1 : 0])) });
  }
  // expected families by chance, for the links that are left
  const at = new Map(); out.forEach((x, i) => { x.q = {}; const y = x.c[x.c.length - 1]; (at.get(y) || at.set(y, []).get(y)).push(i); });
  for (const l of lists) for (const [y, ly] of l.toks) for (const i of at.get(y) || []) {
    const x = out[i], a = l.toks.get(x.c[0]), b = t === 'part' ? null : l.toks.get(x.c[1]); if (!a || (t !== 'part' && !b)) continue; let e = 0;
    for (const p of a) if (b) { for (const q of b) for (const r of ly) if (p + q === r) e += (l.M3[[p, q].sort((a, b) => a - b).join(' ')] || 0) / (l.nl[p] * l.nl[q] * l.nl[r]); } else for (const r of ly) if (p < r) e += (l.M[p + ' ' + r] || 0) / (l.nl[p] * l.nl[r]);
    const f = famOf.get(l.g); x.q[f] = (x.q[f] || 0) + e;
  }
  for (const x of out) { x.la = Object.values(x.q).reduce((s, e) => s + 1 - Math.exp(-e), 0); x.p = tail(x.fams, x.la); delete x.q; }
  return out;
}
const MIN = { part: 3, compound: 2 }, T = { part: pack('part'), compound: pack('compound') }, good = {};
for (const t of ['part', 'compound']) { good[t] = T[t].filter(x => x.fams >= MIN[t] && x.p < ALPHA); console.log(t, 'seen in', MIN[t] + '+ families', T[t].filter(x => x.fams >= MIN[t]).length, '| and beyond chance', good[t].length); }
const packSame = [...same].map(([k, s]) => { const ids = k.split('|'), k_ = {}; for (const g of s) k_[famOf.get(g)] = (k_[famOf.get(g)] || 0) + 1; return { c: ids, k: k_, n: both(ids), langs: [...s] }; });
{
  const at = new Map(), two = packSame.filter(x => Object.keys(x.k).length >= 2); for (const x of two) { x.q = {}; (at.get(x.c[0]) || at.set(x.c[0], []).get(x.c[0])).push(x); }
  for (const l of lists) { const f = famOf.get(l.g); for (const [a, la] of l.toks) for (const x of at.get(a) || []) { const lb = l.toks.get(x.c[1]); if (!lb) continue; for (const p of la) for (const r of lb) if (p === r) x.q[f] = (x.q[f] || 0) + (l.MS[p] || 0) / (l.nl[p] * l.nl[p]); } }
  for (const x of two) { x.p = +tail(Object.keys(x.k).length, Object.values(x.q).reduce((s, e) => s + 1 - Math.exp(-e), 0)).toExponential(1); delete x.q; }
  for (const m of [2, 3]) { const l = two.filter(x => Object.keys(x.k).length >= m); console.log('same seen in', m + '+ families', l.length, '| and beyond chance', l.filter(x => x.p < ALPHA).length); }
}
if (process.env.SHUFFLE) process.exit();
const slim = l => l.map(({ c, k, n, w, fams, first, o, la, p }) => ({ c, k, n, langs: Object.keys(w), w, fams, la: +la.toFixed(3), p: +p.toExponential(1), ...(c.length > 2 ? { first, o } : {}) }));
const out = { languages: Object.fromEntries([...langs.values()].map(l => [l.g, { fam: l.fam, path: l.path, n: new Set(l.vs.flatMap(v => [...v.words.keys()])).size }])), families: Object.fromEntries([...new Set(famOf.values())].map(f => [f, G.name(f)])),
  concepts: Object.fromEntries([...C.values()].map(c => [c.id, { gloss: c.gloss, gs: c.gs, langs: [...(has.get(c.id) || [])] }])), same: packSame, part: slim(good.part), compound: slim(good.compound) };
fs.writeFileSync(raw('clics', `links${process.env.SRC ? '-' + process.env.SRC : ''}.json`), JSON.stringify(out));
console.log(langs.size, 'languages,', new Set(famOf.values()).size, 'families;', ['same', 'part', 'compound'].map(t => `${t}: ${out[t].length} pairs, ${out[t].filter(x => Object.keys(x.k).length >= 2).length} in 2+ families, ${out[t].filter(x => Object.keys(x.k).length >= 3).length} in 3+`).join('; '));
const rate = x => { const fs_ = Object.keys(x.n); return fs_.reduce((s, f) => s + (x.k[f] || 0) / x.n[f], 0) / (fs_.length + 5); };
const nm = id => C.get(id).gloss.toLowerCase();
for (const y of ['water', 'tree', 'skin', 'dog', 'month', 'tears', 'eye', 'child', 'tosee'].map(q => [...C.values()].find(c => c.id === q)).filter(Boolean))
  for (const t of ['same', 'part', 'compound']) console.log(y.gloss, t, '<-', out[t].filter(x => t === 'same' ? x.c.includes(y.id) : x.c[x.c.length - 1] === y.id).map(x => [rate(x), x]).sort((a, b) => b[0] - a[0]).slice(0, 7).map(([r, x]) => `${x.c.filter(c => c !== y.id).map(nm).join(' + ')} ${(100 * r).toFixed(1)}% (${Object.keys(x.k).length}f)`).join(', '));
