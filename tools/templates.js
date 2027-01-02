// Templates and likelihood scoring shared by tools/consistency.js and tools/synthetic.js
// (docs/MEASURED.md sections 11 and 12).
//
// A template is a map cell -> { h, o }: h the mean hazard per century, o the outcome shares among
// changes. Templates are raw (unshrunk) means: each family one witness.
// A daughter edge is scored by the log-likelihood the template gives to its counts, cell by cell
// (cells with MIN opportunities or more), staying unchanged included, for the daughter's own span t:
// P(unchanged) = exp(−h·t), P(b) = (1 − exp(−h·t))·o_b, each mixed (1 − MIX)/MIX with a uniform
// over the outcomes in play, so one never-seen outcome doesn't cost infinitely.
const { rawFamily, MACRO } = require('./build-change-table.js');

const MIN = 10, MIX = 0.02;
const branchOf = e => e.branch || e.family;
const macroOf = br => MACRO[br] || br;

function template(es) {
  if (!es.length) return new Map();
  const by = new Map(); for (const e of es) { if (!by.has(e.family)) by.set(e.family, []); by.get(e.family).push(e); }
  const acc = new Map();
  for (const fes of by.values()) for (const [k, x] of rawFamily(fes)) {
    if (!acc.has(k)) acc.set(k, { hs: [], outs: new Map(), nf: 0 });
    const y = acc.get(k); y.hs.push(x.h); y.nf++;
    for (const [o, v] of x.outs) y.outs.set(o, (y.outs.get(o) || 0) + v);
  }
  const T = new Map();
  for (const [k, y] of acc) { const tot = [...y.outs.values()].reduce((a, b) => a + b, 0); T.set(k, { h: y.hs.reduce((a, b) => a + b, 0) / y.hs.length, o: new Map([...y.outs].map(([o, v]) => [o, tot ? v / tot : 0])) }); }
  return T;
}
// log-likelihood of one cell's counts `outs` (a, its own sound) over span t under template cell x
function cellLL(a, outs, x, t) {
  const support = new Set(Object.keys(outs)); support.add(a); for (const o of x.o.keys()) support.add(o);
  const keep = Math.exp(-x.h * t);
  let ll = 0;
  for (const [o, n] of Object.entries(outs)) {
    if (!n) continue;
    const p = o === a ? keep : (1 - keep) * (x.o.get(o) || 0);
    ll += n * Math.log((1 - MIX) * p + MIX / support.size);
  }
  return ll;
}
// per-cell log-likelihoods of edge d's counts under template T (fallback F)
function cellScores(d, T, F) {
  const t = (d.to - d.from) / 100, out = [];
  for (const c of d.cells) {
    if (c.opp < MIN) continue;
    const k = c.a + '|' + c.env, x = T.get(k) || F.get(k);
    if (!x) continue;
    out.push({ k, ll: cellLL(c.a, c.outs, x, t), opp: c.opp });
  }
  return out;
}
module.exports = { MIN, MIX, MACRO, branchOf, macroOf, template, cellLL, cellScores };
