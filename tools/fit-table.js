// Fit the pace of the measured change table (the engine's `tableScale`) to real ancestor–descendant
// pairs. For each family with an attested ancestor (Latin, Old Norse, Sanskrit …; proto-languages are excluded
// because they were reconstructed from their daughters), simulate from the ancestor's own words for
// the real span and measure the simulated descendants exactly as the real ones are measured
// (tools/measure-changes.js): distance per ancestor consonant, per ancestor vowel, and the share of
// sounds left unchanged. The score is the sum of squared (absolute) errors against the mean of the
// real daughters, summed over all groups with equal weight; the scale is searched on a grid.
//
// Simulation settings for the fit: one lineage, no splits, no word replacement (lexRate 0: the real
// pairs contain only inherited words), no contact; everything else at the engine's defaults.
// Held-out test: build a table without a family (tools/build-change-table.js --without Latin --out f),
// then run with PANINI_CHANGE_TABLE=f --table all --family Latin.
// Usage: node tools/fit-table.js [--table <family>|all|off] [--family Latin] [--scales 0.05,0.1,...] [--seeds 3] [--profile all]
const fs = require('fs');
const path = require('path');
const Ph = require('../src/phonology.js');
const M = require('./measure-changes.js');

const args = process.argv.slice(2);
const arg = (k, d) => args.includes(k) ? args[args.indexOf(k) + 1] : d;
const SCALES = arg('--scales', '0.05,0.1,0.15,0.2,0.3,0.45').split(',').map(Number);
const SEEDS = +arg('--seeds', 3);
const TABLE = arg('--table', null); // which family table the simulation draws from (default: the family's own)
const WORDS = 1500;
const CELL_MIN = 20; // real opportunities per daughter for a cell to count in the cell-level comparison
const ONLY = arg('--family', null); // fit or test one family only
const PROFILE = arg('--profile', 'all');
if (args.includes('--mu')) require('../src/tablechange.js').SYNTH[(TABLE || '').includes('Indo') ? 'Indo-European' : 'all'].mu = +arg('--mu'); // with --table synthetic: try another average pace for invented patterns
const CFG = args.includes('--cfg') ? JSON.parse(arg('--cfg')) : {}; // extra simulation settings, e.g. {"statePull": 1} // the hand-written catalog's weights (for --table off)

const quiet = f => { const log = console.log; console.log = () => {}; try { return f(); } finally { console.log = log; } };
const keepOf = r => { let k = 0, n = 0; for (const c of r.corr) { k += c.outs[c.a] || 0; n += c.opp; } return k / n; };

// groups: the attested edges of one family over one span (Old English > Middle English and Middle
// English > English are two groups of the English family); the eSpeak variant where it exists
const espeakFams = new Set(M.EDGES.filter(e => e.variant === 'espeak').map(e => e.family));
const groups = {};
for (const e of M.EDGES) {
  if (!e.attested || (espeakFams.has(e.family) && e.variant !== 'espeak')) continue;
  const g = `${e.family} (${e.from}–${e.to})`;
  (groups[g] = groups[g] || Object.assign([], { family: e.family, branch: e.branch })).push(e);
}
const rowsOf = e => e.rows || JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'raw', 'pairs', e.file), 'utf8'));
const E = require('../src/engine.js');
const summary = [];
for (const [gname, edges] of Object.entries(groups)) {
  const fam = edges.family;
  if (ONLY && fam !== ONLY) continue;
  const real = edges.map(e => quiet(() => M.measure(e, false)));
  const target = { C: mean(real.map(r => r.distC)), V: mean(real.map(r => r.distV)), keep: mean(real.map(keepOf)) };
  // cell by cell: the real daughters' mean share unchanged and outcome shares, for cells with enough data
  const realCells = new Map();
  for (const r of real) for (const c of r.corr) {
    const k = c.a + '|' + c.env;
    if (!realCells.has(k)) realCells.set(k, { a: c.a, opp: 0, keep: [], outs: new Map(), nd: 0 });
    const x = realCells.get(k); x.opp += c.opp; x.keep.push((c.outs[c.a] || 0) / c.opp); x.nd++;
    const ch = c.opp - (c.outs[c.a] || 0);
    if (ch > 0) for (const [o, n] of Object.entries(c.outs)) if (o !== c.a) x.outs.set(o, (x.outs.get(o) || 0) + n / ch);
  }
  for (const x of realCells.values()) { x.keep = mean(x.keep); const z = [...x.outs.values()].reduce((a, b) => a + b, 0); for (const [o, v] of x.outs) x.outs.set(o, v / z); }
  const centuries = Math.round((edges[0].to - edges[0].from) / 100);
  const a = edges[0].a;
  // the ancestor's words: every word that has a daughter, once
  const anc = [...new Map(edges.flatMap(rowsOf).filter(r => r[a] && !Ph.parse(r[a]).unknown.length).map(r => [r.anc, r[a]])).values()].slice(0, WORDS);
  const text = anc.map((f, i) => `w${i} = ${f}`).join('\n');
  // the ceiling: each real daughter against the mean of the others (needs 3 or more daughters)
  const ceiling = ceilingOf(real);
  console.log(`\n${gname}: ${centuries} centuries, ${anc.length} ancestor words; real (mean of ${edges.length} daughters): consonants ${target.C.toFixed(2)}, vowels ${target.V.toFixed(2)}, unchanged ${(100 * target.keep).toFixed(0)}%`);
  console.log('  scale   consonants  vowels  unchanged  table rules/century  error');
  let best = null;
  for (const scale of SCALES) {
    const runs = [];
    for (let s = 0; s < SEEDS; s++) {
      const R = E.simulate(Object.assign({ seed: `fit-${fam}-${s}`, centuries, start: { name: 'A', text, stress: 'free' }, nMode: 'exactly', nLanguages: 1, lambda: 0, mu: 0, burstProb: 0, lexRate: 0, table: TABLE || fam, tableScale: scale, profile: PROFILE }, CFG));
      const l = R.lineages.find(x => x.endType === 'alive');
      const end = l.snaps.at(-1).words;
      const rows = anc.map((f, i) => end['w' + i] && { anc: 'w' + i, ancIpa: f, descIpa: end['w' + i][0] }).filter(Boolean);
      const m = quiet(() => M.measure({ name: 'sim', a: 'ancIpa', b: 'descIpa', from: 0, to: centuries * 100 }, false, rows));
      // cell-level agreement with the real daughters (cells with at least CELL_MIN real opportunities):
      // keepErr, the mean gap in share unchanged; overlap, how much of the simulated changes go where
      // the real ones went (sum of min over outcomes)
      let ke = 0, kw = 0, ov = 0, ow = 0;
      const simCells = new Map(m.corr.map(c => [c.a + '|' + c.env, c]));
      for (const [k, x] of realCells) {
        if (x.opp < CELL_MIN * edges.length) continue;
        const c = simCells.get(k); if (!c || c.opp < 5) continue;
        const sk = (c.outs[c.a] || 0) / c.opp;
        ke += Math.abs(sk - x.keep) * x.opp; kw += x.opp;
        const ch = c.opp - (c.outs[c.a] || 0);
        if (ch >= 3 && x.keep < 0.9) { let o = 0; for (const [b, n] of Object.entries(c.outs)) if (b !== c.a) o += Math.min(n / ch, x.outs.get(b) || 0); ov += o * x.opp; ow += x.opp; }
      }
      runs.push({ C: m.distC, V: m.distV, keep: keepOf(m), rules: l.events.filter(e => e.id === 'table').length / centuries, keepErr: ke / kw, overlap: ow ? ov / ow : 0 });
    }
    const r = { C: mean(runs.map(x => x.C)), V: mean(runs.map(x => x.V)), keep: mean(runs.map(x => x.keep)), rules: mean(runs.map(x => x.rules)), keepErr: mean(runs.map(x => x.keepErr)), overlap: mean(runs.map(x => x.overlap)) };
    // squared absolute errors: relative ones blow up for families whose real change is tiny
    // (Old Spanish vowels 0.10) and let a few such groups decide the fit
    const err = ['C', 'V', 'keep'].reduce((s, k) => s + (r[k] - target[k]) ** 2, 0);
    if (!best || err < best.err) best = { scale, err };
    summary.push({ group: gname, family: fam, branch: edges.branch, scale, err, keepErr: r.keepErr, overlap: r.overlap, ceiling });
    console.log(`  ${String(scale).padEnd(6)}  ${r.C.toFixed(2).padStart(10)}  ${r.V.toFixed(2).padStart(6)}  ${(100 * r.keep).toFixed(0).padStart(8)}%  ${r.rules.toFixed(1).padStart(19)}  ${err.toFixed(3)}   cells: unchanged-share gap ${r.keepErr.toFixed(2)}, outcome overlap ${(100 * r.overlap).toFixed(0)}%`);
  }
  console.log(`  best scale ${best.scale}`);
}
if (SCALES.length > 1) {
  const by = new Map(); for (const r of summary) by.set(r.scale, (by.get(r.scale) || 0) + r.err);
  console.log('\ntotal error over all groups: ' + [...by].map(([sc, e]) => `${sc}: ${e.toFixed(3)}`).join(', '));
}
if (args.includes('--json')) console.log('JSON' + JSON.stringify(summary));
function ceilingOf(real) {
  if (real.length < 3) return null;
  let G = 0, O = 0, n = 0;
  for (let i = 0; i < real.length; i++) {
    const me = new Map(real[i].corr.map(c => [c.a + '|' + c.env, c]));
    const others = real.filter((_, j) => j !== i).map(r => new Map(r.corr.map(c => [c.a + '|' + c.env, c])));
    let ke = 0, kw = 0, ov = 0, ow = 0;
    for (const [k, c] of me) {
      if (c.opp < CELL_MIN) continue;
      const os = others.map(m => m.get(k)).filter(Boolean); if (os.length < 2) continue;
      const keepO = mean(os.map(x => (x.outs[x.a] || 0) / x.opp)), opp = os.reduce((s, x) => s + x.opp, 0);
      ke += Math.abs((c.outs[c.a] || 0) / c.opp - keepO) * opp; kw += opp;
      const q = new Map(); for (const x of os) { const ch = x.opp - (x.outs[x.a] || 0); if (ch > 0) for (const [b, m] of Object.entries(x.outs)) if (b !== x.a) q.set(b, (q.get(b) || 0) + m / ch / os.length); }
      const z = [...q.values()].reduce((a, b) => a + b, 0), ch = c.opp - (c.outs[c.a] || 0);
      if (ch >= 3 && keepO < 0.9 && z > 0) { let o = 0; for (const [b, m] of Object.entries(c.outs)) if (b !== c.a) o += Math.min(m / ch, (q.get(b) || 0) / z); ov += o * opp; ow += opp; }
    }
    if (kw && ow) { G += ke / kw; O += ov / ow; n++; }
  }
  return n ? { keepErr: G / n, overlap: O / n } : null;
}
function mean(xs) { return xs.reduce((a, b) => a + b, 0) / xs.length; }
