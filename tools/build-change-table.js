// Build src/changetable.js, the measured change table the engine draws sound changes from,
// from the correspondence counts of tools/measure-changes.js (raw/pairs/correspondences.json).
//
// For each family (the ancestor of an edge set: Latin, Old Norse, English, Proto-Finnic,
// Proto-Turkic, Proto-Malayo-Polynesian) and each cell (a sound in a context, see
// src/tablechange.js):
//  - hazard h, the chance per century that the sound changes there: each daughter gives
//    -ln(share unchanged) / centuries (a constant hazard), and the family's is their mean;
//  - outcomes o: what the sound becomes when it changes, the daughters' shares weighted by the
//    square root of how many words changed;
//  - both shrunk toward the all-families value with weight 10 opportunities, so a sparse cell
//    leans on the pooled data. "all" is the mean of the families, shrunk toward the mean hazard
//    of its kind of sound (consonant or vowel).
// Cells with fewer than 5 opportunities are dropped, outcomes under 5% of a cell's changes, and all but a
// cell's 6 likeliest outcomes (to keep the file small enough for the page and drop alignment noise). Where both are measured, the pairs with
// both sides read by eSpeak are used (one transcription system).
// The data comes from English Wiktionary (CC BY-SA 4.0), so the table is CC BY-SA 4.0.
// --without leaves out a family or a whole branch (Latin, or Romance: Latin and Old Spanish).
// Usage: node tools/build-change-table.js [--without Latin|Romance] [--out file]
const fs = require('fs');
const path = require('path');
const Ph = require('../src/phonology.js');

const ROOT = path.join(__dirname, '..');
const args = process.argv.slice(2);
const without = args.includes('--without') ? args[args.indexOf('--without') + 1] : null;
const outFile = args.includes('--out') ? args[args.indexOf('--out') + 1] : path.join(ROOT, 'src', 'changetable.js');
const K = 10, MIN_OPP = 5, MIN_P = 0.05, FLOOR = 0.03, MAX_OUT = 6;
// macro-families: branches grouped above the family level. A macro-family with several branches gets
// a table of its own (the mean of its families), the base its unmeasured members' synthetic
// templates are drawn around (src/tablechange.js, docs/MEASURED.md section 12)
const MACRO = { Romance: 'Indo-European', Germanic: 'Indo-European', 'Indo-Aryan': 'Indo-European', Iranian: 'Indo-European', Celtic: 'Indo-European', Slavic: 'Indo-European', Greek: 'Indo-European', Armenian: 'Indo-European' };

// the edges the table is built from: one variant per daughter (eSpeak-both-sides where it exists),
// leaving out a family or branch if asked
function chooseEdges(edges, without) {
  const chosen = new Map();
  for (const e of edges) { if (without && (e.family === without || e.branch === without)) continue; const d = e.edge.replace(' (eSpeak)', ''); if (!chosen.has(d) || e.variant === 'espeak') chosen.set(d, e); }
  const fams = new Map();
  for (const e of chosen.values()) { if (!fams.has(e.family)) fams.set(e.family, []); fams.get(e.family).push(e); }
  return fams;
}

// raw family cells: per daughter hazard and changed-outcome shares
function rawFamily(es) {
  const cells = new Map();
  for (const e of es) {
    const t = (e.to - e.from) / 100;
    for (const c of e.cells) {
      const k = c.a + '|' + c.env;
      if (!cells.has(k)) cells.set(k, { a: c.a, n: 0, hs: [], outs: new Map() });
      const x = cells.get(k); x.n += c.opp;
      const keep = (c.outs[c.a] || 0) / c.opp;
      x.hs.push(-Math.log(Math.max(FLOOR, keep)) / t);
      const changed = c.opp - (c.outs[c.a] || 0);
      if (changed > 0) { const w = Math.sqrt(changed); for (const [o, m] of Object.entries(c.outs)) if (o !== c.a) x.outs.set(o, (x.outs.get(o) || 0) + w * m / changed); x.wsum = (x.wsum || 0) + w; x.changed = (x.changed || 0) + changed; }
    }
  }
  for (const x of cells.values()) { x.h = x.hs.reduce((a, b) => a + b, 0) / x.hs.length; for (const [o, v] of x.outs) x.outs.set(o, v / (x.wsum || 1)); }
  return cells;
}
// the table from a map family -> edges (also used by tools/bootstrap-table.js on resampled edges)
function buildTable(fams) {
  const raw = new Map([...fams].map(([f, es]) => [f, rawFamily(es)]));
  // all families: the mean over families that have the cell
  const allCells = new Map();
  for (const cells of raw.values()) for (const [k, x] of cells) {
    if (!allCells.has(k)) allCells.set(k, { a: x.a, n: 0, hs: [], outs: new Map(), nf: 0, changed: 0 });
    const y = allCells.get(k); y.n += x.n; y.hs.push(x.h); y.nf++; y.changed += x.changed || 0;
    for (const [o, v] of x.outs) y.outs.set(o, (y.outs.get(o) || 0) + v);
  }
  for (const y of allCells.values()) { y.h = y.hs.reduce((a, b) => a + b, 0) / y.hs.length; for (const [o, v] of y.outs) y.outs.set(o, v / y.nf); }
  const isVowel = a => (Ph.parse(a).segs[0] || {}).t === 'V';
  const meanH = t => { let s = 0, n = 0; for (const y of allCells.values()) if (isVowel(y.a) === t) { s += y.h * y.n; n += y.n; } return s / n; };
  const MEAN = { true: meanH(true), false: meanH(false) };

  const shrink = (x, prior) => {
    const h = (x.n * x.h + K * prior.h) / (x.n + K);
    const m = x.changed || 0, o = new Map();
    for (const [b, v] of x.outs) o.set(b, (o.get(b) || 0) + m * v);
    for (const [b, v] of prior.outs || []) o.set(b, (o.get(b) || 0) + K * v);
    const tot = [...o.values()].reduce((a, b) => a + b, 0) || 1;
    const list = [...o].map(([b, v]) => [b, v / tot]).filter(([b, p]) => p >= MIN_P && b !== x.a).sort((a, b) => b[1] - a[1]).slice(0, MAX_OUT);
    const z = list.reduce((s, [, p]) => s + p, 0);
    return { h: +h.toPrecision(3), o: list.map(([b, p]) => [b, +(p / z).toFixed(3)]) };
  };
  const out = { families: {}, multi: {} };
  const ALL = {};
  for (const [k, y] of allCells) { if (y.n < MIN_OPP) continue; const c = shrink(y, { h: MEAN[isVowel(y.a)], outs: [] }); if (c.o.length) ALL[k] = c; }
  out.families.all = { cells: ALL };
  // macro-families: the plain mean over their families, shrunk toward all families like a family
  const macros = new Map();
  for (const [f, cells] of raw) { const es = fams.get(f), m = MACRO[(es && es[0] && es[0].branch) || f]; if (!m) continue; if (!macros.has(m)) macros.set(m, []); macros.get(m).push(cells); }
  for (const [m, list] of macros) {
    const acc = new Map();
    for (const cells of list) for (const [k, x] of cells) {
      if (!acc.has(k)) acc.set(k, { a: x.a, n: 0, hs: [], outs: new Map(), nf: 0, changed: 0 });
      const y = acc.get(k); y.n += x.n; y.hs.push(x.h); y.nf++; y.changed += x.changed || 0;
      for (const [o, v] of x.outs) y.outs.set(o, (y.outs.get(o) || 0) + v);
    }
    const C = {};
    for (const [k, y] of acc) { y.h = y.hs.reduce((a, b) => a + b, 0) / y.hs.length; for (const [o, v] of y.outs) y.outs.set(o, v / y.nf); if (y.n < MIN_OPP) continue; const c = shrink(y, { h: allCells.get(k).h, outs: allCells.get(k).outs }); if (c.o.length) C[k] = c; }
    out.families[m] = { cells: C, macro: true, families: list.length };
  }
  for (const [f, cells] of raw) {
    const C = {};
    for (const [k, x] of cells) { if (x.n < MIN_OPP) continue; const prior = allCells.get(k); const c = shrink(x, { h: prior.h, outs: prior.outs }); if (c.o.length) C[k] = c; }
    out.families[f] = { cells: C, daughters: fams.get(f).map(e => e.edge.replace(/.* > /, '')) };
  }
  for (const fam of Object.values(out.families)) for (const k of Object.keys(fam.cells)) { const a = k.split('|')[0]; if (Ph.parse(a).segs.length > 1) out.multi[a] = 1; }
  return out;
}
module.exports = { chooseEdges, buildTable, rawFamily, MACRO };
if (require.main === module) main();
function main() {
const edges = JSON.parse(fs.readFileSync(path.join(ROOT, 'raw', 'pairs', 'correspondences.json'), 'utf8'));
const fams = chooseEdges(edges, without);
const out = buildTable(fams);
out.source = 'Measured from ancestor-descendant word pairs in English Wiktionary (kaikki.org), CC BY-SA 4.0; tools/build-change-table.js' + (without ? ` (without ${without})` : '');
fs.writeFileSync(outFile, `// Panini — generated by tools/build-change-table.js. Do not edit by hand.
// The measured change table: for each family and each sound in each context, the chance per
// century that it changes (h) and what it becomes (o). Derived from English Wiktionary
// (via kaikki.org), licensed CC BY-SA 4.0; this table is shared under the same license.
const CHANGE_TABLE = ${JSON.stringify(out)};
if (typeof module !== 'undefined') module.exports = { CHANGE_TABLE }; else window.PaniniChangeTable = { CHANGE_TABLE };
`);
const size = fs.statSync(outFile).size;
console.log(`wrote ${path.relative(ROOT, outFile)} (${(size / 1024).toFixed(0)} KB)${without ? ', without ' + without : ''}`);
for (const [f, F] of Object.entries(out.families)) console.log(`  ${f.padEnd(26)} ${String(Object.keys(F.cells).length).padStart(5)} cells, mean hazard ${(Object.values(F.cells).reduce((s, c) => s + c.h, 0) / Object.keys(F.cells).length).toFixed(3)} per century`);

}
