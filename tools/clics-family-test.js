// Do language families differ in which meanings share a word, enough to need their own tables?
// Each branch (the family's first splits) is predicted from the family's other branches, shrunk
// toward all other families with weight κ: p = (κ·p_world + Σ branch rates) / (κ + branches).
// κ = ∞ is the global table. Branches count equally. Two controls, since sisters also share links
// they simply inherited: "new" counts a link only where the word isn't recognisably the same as any
// other branch's word for that link. Usage: node --max-old-space-size=8000 tools/clics-family-test.js
const fs = require('fs');
const { raw, glottolog, varieties } = require('./clics-lib.js');
const J = JSON.parse(fs.readFileSync(raw('clics', `links${process.env.SRC ? '-' + process.env.SRC : ''}.json`), 'utf8'));
const G = glottolog(), words = new Map();
for (const v of varieties(G)) for (const [c, ws] of v.words) { const k = v.glottocode + '|' + c; words.set(k, [...(words.get(k) || []), ...ws]); }
const KAPPA = [1, 2, 4, 8, 16, 32, 64, 1e9];
// branches: split the family at its first node, then keep splitting the largest until there are 6
const fam = {}; for (const [g, l] of Object.entries(J.languages)) (fam[l.fam] = fam[l.fam] || []).push(g);
for (const f in fam) {
  let bs = { [f]: { d: 0, a: fam[f] } };
  for (let t = 0; t < 40 && Object.keys(bs).length < 6; t++) {
    const top = Object.entries(bs).filter(([, b]) => b.a.length > 1).sort((x, y) => y[1].a.length - x[1].a.length)[0]; if (!top) break;
    const [id, b] = top; delete bs[id];
    for (const g of b.a) { const p = J.languages[g].path, n = p[b.d + 1] || g; (bs[n] = bs[n] || { d: b.d + 1, a: [] }).a.push(g); }
  }
  fam[f] = Object.fromEntries(Object.entries(bs).map(([k, b]) => [k, b.a]));
}
// consonant classes (Dolgopolsky-like) for "recognisably the same word"
const cls = s => { const c = s.normalize('NFD')[0]; return /[pbfvɸβʙ]/.test(c) ? 'P' : /[tdθðʈɖ]/.test(c) ? 'T' : /[szʃʒɕʑʂʐçc]/.test(c) ? 'S' : /[kgɡxɣqɢχʁ]/.test(c) ? 'K' : /[mɱ]/.test(c) ? 'M' : /[nɲŋɳɴ]/.test(c) ? 'N' : /[lrɾɹɭʀɽʎ]/.test(c) ? 'R' : /[wʋɥ]/.test(c) ? 'W' : /[jʝ]/.test(c) ? 'J' : /[hɦʔʕħ]/.test(c) ? 'H' : ''; };
const skel = w => w.map(cls).join('').replace(/H/g, '').slice(0, 2);
const skels = (g, c) => new Set((words.get(g + '|' + c) || []).map(skel).filter(Boolean));
const MIN = 100, has = Object.fromEntries(Object.entries(J.concepts).map(([c, x]) => [c, new Set(x.langs)]));
const big = Object.entries(fam).filter(([f, bs]) => Object.values(bs).filter(a => a.some(g => J.languages[g].n >= MIN)).length >= 3 && Object.values(bs).flat().length >= 12);
const pairs = J.same, p0 = 2e-4;
const tot = { all: KAPPA.map(() => 0), new: KAPPA.map(() => 0) }, rows = [];
for (const [f, bs] of big) {
  const B = Object.entries(bs), r = { all: KAPPA.map(() => 0), new: KAPPA.map(() => 0) }; let hits = 0, hitsNew = 0;
  for (const x of pairs) {
    let w = 0, nf = 0; for (const [g, n] of Object.entries(x.n)) if (g !== f) { w += (x.k[g] || 0) / n; nf++; }
    if (!x.n[f]) continue;
    const pw = (w + 5 * p0) / (nf + 5);
    if (!x.k[f]) { // no link anywhere in the family: every branch misses, from branches that all miss
      const nb = B.filter(([, a]) => a.some(g => has[x.c[0]].has(g) && has[x.c[1]].has(g))).length; if (nb < 2) continue;
      KAPPA.forEach((k, i) => { const l = nb * Math.log(1 - k * pw / (k + nb - 1)); r.all[i] += l; r.new[i] += l; }); continue;
    }
    const L = new Set(x.langs), rs = [];
    for (const [b, a] of B) { const e = a.filter(g => has[x.c[0]].has(g) && has[x.c[1]].has(g)); if (e.length) rs.push({ b, k: e.filter(g => L.has(g)), n: e.length }); }
    if (rs.length < 2) continue;
    for (const me of rs) {
      const ot = rs.filter(o => o !== me), sum = ot.reduce((s, o) => s + o.k.length / o.n, 0);
      const theirs = new Set(ot.flatMap(o => o.k.flatMap(g => [...skels(g, x.c[0])])));
      const fresh = me.k.filter(g => { const s = skels(g, x.c[0]); return s.size && ![...s].some(q => theirs.has(q)); }).length;
      const yA = me.k.length / me.n, inherited = (me.k.length - fresh) / me.n;
      hits += yA; hitsNew += fresh / me.n;
      KAPPA.forEach((k, i) => { const p = Math.min(0.98, (k * pw + sum) / (k + ot.length)); r.all[i] += yA * Math.log(p) + (1 - yA) * Math.log(1 - p); r.new[i] += (fresh / me.n) * Math.log(p) + (1 - yA) * Math.log(1 - p); void inherited; });
    }
  }
  for (const t of ['all', 'new']) KAPPA.forEach((_, i) => tot[t][i] += r[t][i]);
  const best = t => { const i = r[t].indexOf(Math.max(...r[t])); return `κ ${KAPPA[i] > 1e8 ? '∞' : KAPPA[i]}, ×${Math.exp((r[t][i] - r[t][KAPPA.length - 1]) / (t === 'all' ? hits : hitsNew)).toFixed(2)}`; };
  rows.push(`${J.families[f].padEnd(24)} branches ${String(B.length).padStart(3)}  links ${hits.toFixed(0).padStart(5)} (new ${hitsNew.toFixed(0)})  best all: ${best('all')}  new only: ${best('new')}`);
}
console.log('Gain is per observed link, over the global table (×1 = no better).'); console.log(rows.join('\n'));
for (const t of ['all', 'new']) console.log(t, KAPPA.map((k, i) => `κ${k > 1e8 ? '∞' : k} ${(tot[t][i] - tot[t][KAPPA.length - 1]).toFixed(0)}`).join('  '));
