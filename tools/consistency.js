// The consistency test: does a family have its own "flavour" of sound change, and does a
// macro-family (Indo-European) have one across its branches?
//
// Each daughter (an edge with sisters) is scored by the log-likelihood that a template gives to
// what it actually did: for each of its cells (a sound in a context, MIN opportunities or more) the
// observed counts of every outcome, staying unchanged included, under the template's probabilities
// for the daughter's own span: P(unchanged) = exp(−h·t), P(b) = (1 − exp(−h·t))·o_b, with h the
// template's mean hazard per century and o its outcome shares among changes. Each probability is
// mixed 98/2 with a uniform over the outcomes seen in that cell (anywhere), so one never-seen
// outcome doesn't cost infinitely. Templates are raw (unshrunk) means of their edges, so pooling
// can't blur the flavours being compared; a cell a template lacks falls back to the "everything"
// template. Four templates, none containing the scored daughter:
//   own        the other daughters of the same ancestor (and its other ancestors in the same branch
//              are left out, so a Romance daughter is scored only against Romance sisters)
//   relatives  other branches of the same macro-family (Romance against Germanic, Slavic ...)
//   unrelated  families outside the macro-family
//   everything every family except the daughter's own branch
// Reported: mean log-likelihood per opportunity (higher = the template predicts better) and the
// differences own − everything (a family flavour) and relatives − unrelated (a macro-family
// flavour), with 95% intervals from a bootstrap over cells.
// Usage: node tools/consistency.js
const fs = require('fs');
const path = require('path');
const { chooseEdges, rawFamily } = require('./build-change-table.js');

const MIN = 10, MIX = 0.02, B = 500;
const MACRO = { Romance: 'Indo-European', Germanic: 'Indo-European', 'Indo-Aryan': 'Indo-European', Iranian: 'Indo-European', Celtic: 'Indo-European', Slavic: 'Indo-European', Greek: 'Indo-European', Armenian: 'Indo-European' };
const macroOf = br => MACRO[br] || br;
const edges = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'raw', 'pairs', 'correspondences.json'), 'utf8'));
const fams = chooseEdges(edges, null);
const all = [...fams.values()].flat();

function template(es) { // cell -> { h, o: Map }
  if (!es.length) return new Map();
  const by = new Map(); for (const e of es) { if (!by.has(e.family)) by.set(e.family, []); by.get(e.family).push(e); }
  // each family's raw cells, then a plain mean over families (each family one witness)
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
// per-cell log-likelihood of edge d's counts under template T (fallback F), per opportunity
function cellScores(d, T, F) {
  const t = (d.to - d.from) / 100, out = [];
  for (const c of d.cells) {
    if (c.opp < MIN) continue;
    const k = c.a + '|' + c.env, x = T.get(k) || F.get(k);
    if (!x) continue;
    const support = new Set(Object.keys(c.outs)); support.add(c.a); for (const o of x.o.keys()) support.add(o);
    const keep = Math.exp(-x.h * t);
    let ll = 0;
    for (const [o, n] of Object.entries(c.outs)) {
      const p = o === c.a ? keep : (1 - keep) * (x.o.get(o) || 0);
      ll += n * Math.log((1 - MIX) * p + MIX / support.size);
    }
    out.push({ k, ll, opp: c.opp });
  }
  return out;
}
let seed = 3; const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
const rows = [];
for (const [fam, es] of fams) {
  const br = es[0].branch || fam, macro = macroOf(br);
  const bySpan = new Map(); for (const e of es) { const s = e.from + '|' + e.to; if (!bySpan.has(s)) bySpan.set(s, []); bySpan.get(s).push(e); }
  for (const sis of bySpan.values()) {
    if (sis.length < 2) continue;
    for (const d of sis) {
      const everything = template(all.filter(e => (e.branch || e.family) !== br));
      const T = {
        own: template(sis.filter(e => e !== d)),
        relatives: template(all.filter(e => (e.branch || e.family) !== br && macroOf(e.branch || e.family) === macro)),
        unrelated: template(all.filter(e => macroOf(e.branch || e.family) !== macro)),
        everything,
      };
      // score only cells every template can score (own, relatives and unrelated each fall back to everything)
      const sc = Object.fromEntries(Object.entries(T).map(([n, t]) => [n, new Map(cellScores(d, t, everything).map(x => [x.k, x]))]));
      const keys = [...sc.everything.keys()].filter(k => Object.values(sc).every(m => m.has(k)));
      if (keys.length < 20) continue;
      rows.push({ fam, macro, edge: d.edge, keys, sc, hasRel: T.relatives.size > 0 });
    }
  }
}
const per = (r, n, ks) => ks.reduce((s, k) => s + r.sc[n].get(k).ll, 0) / ks.reduce((s, k) => s + r.sc[n].get(k).opp, 0);
function summary(label, rs, a, b) {
  const v = rs.map(r => per(r, a, r.keys) - per(r, b, r.keys));
  const reps = []; for (let i = 0; i < B; i++) { let s = 0; for (const r of rs) { const ks = r.keys.map(() => r.keys[Math.floor(rnd() * r.keys.length)]); s += per(r, a, ks) - per(r, b, ks); } reps.push(s / rs.length); }
  reps.sort((x, y) => x - y);
  const m = v.reduce((x, y) => x + y, 0) / v.length;
  console.log(`  ${label.padEnd(44)} ${m >= 0 ? '+' : ''}${m.toFixed(3)}  (95% ${reps[Math.floor(B * 0.025)].toFixed(3)} to ${reps[Math.floor(B * 0.975)].toFixed(3)})  over ${rs.length} daughters`);
}
console.log('mean log-likelihood per opportunity, by family (higher = predicts better):');
const byFam = new Map(); for (const r of rows) { if (!byFam.has(r.fam)) byFam.set(r.fam, []); byFam.get(r.fam).push(r); }
for (const [fam, rs] of byFam) {
  const m = n => rs.reduce((s, r) => s + per(r, n, r.keys), 0) / rs.length;
  console.log(`  ${fam.padEnd(26)} own ${m('own').toFixed(3)}  relatives ${rs[0].hasRel ? m('relatives').toFixed(3) : '   —  '}  unrelated ${m('unrelated').toFixed(3)}  everything ${m('everything').toFixed(3)}   (${rs.length} daughters)`);
}
console.log('\ndifferences (95% intervals by bootstrap over cells):');
summary('family flavour: own − everything, all families', rows, 'own', 'everything');
summary('own − unrelated', rows, 'own', 'unrelated');
const ie = rows.filter(r => r.macro === 'Indo-European' && r.hasRel);
summary('Indo-European flavour: relatives − unrelated', ie, 'relatives', 'unrelated');
summary('Indo-European: own − relatives', ie, 'own', 'relatives');
// the same on families with a recorded ancestor only: a reconstruction is made from its daughters,
// which makes sisters predict each other better than they would otherwise
const { EDGES } = require('./edges.js');
const attested = new Set(['English', ...EDGES.filter(e => e.attested).map(e => e.name)]);
const att = rows.filter(r => attested.has(r.fam));
console.log('\nrecorded ancestors only (' + [...new Set(att.map(r => r.fam))].join(', ') + '):');
summary('family flavour: own − everything', att, 'own', 'everything');
summary('Indo-European flavour: relatives − unrelated', att.filter(r => r.macro === 'Indo-European' && r.hasRel), 'relatives', 'unrelated');
