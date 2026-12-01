// How reliable is each cell of the change table, and how strictly does each family's daughters
// follow the family's pattern?
//
// 1. Bootstrap of the table: B times, resample each family's daughter edges with replacement and,
//    for the pooled "all" level, whole branches with replacement (a branch's families come in or
//    out together); rebuild the table with the same code (tools/build-change-table.js) and record,
//    for every cell, its hazard and its main outcome. Reliability of a cell: the spread of its
//    log hazard (sd), and how often its main outcome is the same as in the full table (stability).
//    A family with one daughter edge can't be resampled inside, so its own cells get no figure.
// 2. Spread (strictness): for sister daughters (same family, same span), how much their outcome
//    shares in a cell vary around the family mean, as the concentration α of a Dirichlet
//    distribution (method of moments, after removing the multinomial sampling variance of each
//    daughter's own count): high α, daughters follow the family closely; low α, they go their own
//    way. The same measured between families (each family's mean as one witness) gives the spread
//    of families around the all-families pattern.
// Usage: node tools/bootstrap-table.js [--b 100]
const fs = require('fs');
const path = require('path');
const { chooseEdges, buildTable } = require('./build-change-table.js');

const args = process.argv.slice(2);
const B = +(args.includes('--b') ? args[args.indexOf('--b') + 1] : 100);
const DIR = path.join(__dirname, '..', 'raw', 'pairs');
const edges = JSON.parse(fs.readFileSync(path.join(DIR, 'correspondences.json'), 'utf8'));
const fams = chooseEdges(edges, null);
const full = buildTable(fams);
let seed = 12345; const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
const draw = arr => arr[Math.floor(rnd() * arr.length)];

// ---------- 1. bootstrap ----------
const branchOf = new Map([...fams].map(([f, es]) => [f, es[0].branch || f]));
const branches = [...new Set(branchOf.values())];
const stats = new Map(); // fam|key -> { logh: [], same: 0, n: 0 }
const rec = (fam, k, c) => {
  const id = fam + '|' + k; if (!stats.has(id)) stats.set(id, { logh: [], same: 0, n: 0 });
  const s = stats.get(id), f = (full.families[fam] || {}).cells || {};
  s.logh.push(Math.log(c.h)); s.n++;
  if (f[k] && c.o[0] && f[k].o[0] && c.o[0][0] === f[k].o[0][0]) s.same++;
};
for (let b = 0; b < B; b++) {
  // branches with replacement for the pooled level; inside each family, its edges with replacement
  const pick = new Map(); let dup = 0;
  for (let i = 0; i < branches.length; i++) {
    const br = draw(branches);
    for (const [f, es] of fams) if (branchOf.get(f) === br) {
      const name = pick.has(f) ? `${f}#${++dup}` : f;
      pick.set(name, es.map(() => draw(es)));
    }
  }
  const T = buildTable(pick);
  for (const [k, c] of Object.entries(T.families.all.cells)) rec('all', k, c);
  // family level: every family, its own edges resampled (independent of the branch draw)
  const own = new Map([...fams].map(([f, es]) => [f, es.map(() => draw(es))]));
  const T2 = buildTable(own);
  for (const [f, F] of Object.entries(T2.families)) if (f !== 'all' && fams.get(f).length > 1) for (const [k, c] of Object.entries(F.cells)) rec(f, k, c);
}
const sd = xs => { const m = xs.reduce((a, b) => a + b, 0) / xs.length; return Math.sqrt(xs.reduce((a, b) => a + (b - m) ** 2, 0) / Math.max(1, xs.length - 1)); };
const out = {};
console.log(`bootstrap, ${B} replicates\nfamily                      daughters  cells  measurable  median sd(log h)  main outcome stable (>=80% of replicates)`);
for (const fam of ['all', ...fams.keys()]) {
  const cells = Object.keys(full.families[fam].cells);
  const nd = fam === 'all' ? branches.length + ' br' : String(fams.get(fam).length);
  const ms = cells.map(k => stats.get(fam + '|' + k)).filter(s => s && s.n >= B * 0.5);
  out[fam] = Object.fromEntries(cells.map(k => { const s = stats.get(fam + '|' + k); return [k, s && s.n >= B * 0.5 ? { sdLogH: +sd(s.logh).toFixed(3), stable: +(s.same / s.n).toFixed(2), present: +(s.n / B).toFixed(2) } : null]; }));
  if (!ms.length) { console.log(`${fam.padEnd(28)}${nd.padStart(9)}  ${String(cells.length).padStart(5)}  one daughter: not measurable`); continue; }
  const sds = ms.map(s => sd(s.logh)).sort((a, b) => a - b);
  const stable = ms.filter(s => s.same / s.n >= 0.8).length;
  console.log(`${fam.padEnd(28)}${nd.padStart(9)}  ${String(cells.length).padStart(5)}  ${String(ms.length).padStart(10)}  ${sds[Math.floor(sds.length / 2)].toFixed(2).padStart(16)}  ${(100 * stable / ms.length).toFixed(0).padStart(4)}%`);
}
fs.writeFileSync(path.join(DIR, 'table-bootstrap.json'), JSON.stringify(out));

// ---------- 2. spread ----------
// α from cells where several witnesses each have enough data: (α + 1) = Σ p̄(1 − p̄) / Σ (observed var − sampling var)
function alpha(witnessSets) {
  let num = 0, den = 0;
  for (const ws of witnessSets) { // ws: [{ p: {outcome: share}, n }]
    const outs = new Set(ws.flatMap(w => Object.keys(w.p)));
    for (const o of outs) {
      const ps = ws.map(w => w.p[o] || 0), m = ps.reduce((a, b) => a + b, 0) / ps.length;
      if (m <= 0 || m >= 1) continue;
      const v = ps.reduce((a, b) => a + (b - m) ** 2, 0) / (ps.length - 1);
      const samp = ws.reduce((a, w) => a + m * (1 - m) / w.n, 0) / ws.length;
      num += m * (1 - m); den += Math.max(0, v - samp);
    }
  }
  return den > 0 ? num / den - 1 : Infinity;
}
const MIN_N = 10;
const cellsOf = e => new Map(e.cells.map(c => [c.a + '|' + c.env, c]));
const shares = c => { const p = {}; for (const [o, n] of Object.entries(c.outs)) p[o] = n / c.opp; return p; };
console.log('\nspread of sister daughters around their family (Dirichlet concentration α; higher = stricter)');
const spreadOut = {};
for (const [fam, es] of fams) {
  const bySpan = new Map(); for (const e of es) { const k = e.from + '|' + e.to; if (!bySpan.has(k)) bySpan.set(k, []); bySpan.get(k).push(e); }
  for (const [span, sis] of bySpan) {
    if (sis.length < 2) continue;
    const maps = sis.map(cellsOf), keys = new Set(maps.flatMap(m => [...m.keys()]));
    const sets = [];
    for (const k of keys) { const ws = maps.map(m => m.get(k)).filter(c => c && c.opp >= MIN_N).map(c => ({ p: shares(c), n: c.opp })); if (ws.length >= 2) sets.push(ws); }
    if (sets.length < 20) continue;
    // bootstrap the cells for an interval
    const reps = []; for (let b = 0; b < 200; b++) reps.push(alpha(sets.map(() => draw(sets))));
    reps.sort((a, b) => a - b);
    const a = alpha(sets);
    spreadOut[`${fam} (${span.replace('|', '–')})`] = { alpha: a, lo: reps[5], hi: reps[194], sisters: sis.length, cells: sets.length };
    console.log(`  ${(fam + ' (' + span.replace('|', '–') + ')').padEnd(34)} ${sis.length} sisters, ${String(sets.length).padStart(4)} cells: α ${a.toFixed(1).padStart(5)}  (95% ${reps[5].toFixed(1)}–${reps[194].toFixed(1)})`);
  }
}
// between families: each family's mean distribution in a cell as one witness (attested families' modern edges and others alike)
{
  const famMaps = [...fams].map(([f, es]) => { const m = new Map(); for (const e of es) for (const c of e.cells) { const k = c.a + '|' + c.env; if (!m.has(k)) m.set(k, { p: {}, n: 0, k: 0 }); const x = m.get(k); x.n += c.opp; x.k++; for (const [o, n] of Object.entries(c.outs)) x.p[o] = (x.p[o] || 0) + n / c.opp; } for (const x of m.values()) for (const o of Object.keys(x.p)) x.p[o] /= x.k; return m; });
  const keys = new Set(famMaps.flatMap(m => [...m.keys()]));
  const sets = []; for (const k of keys) { const ws = famMaps.map(m => m.get(k)).filter(x => x && x.n >= MIN_N); if (ws.length >= 3) sets.push(ws); }
  const reps = []; for (let b = 0; b < 200; b++) reps.push(alpha(sets.map(() => draw(sets)))); reps.sort((a, b) => a - b);
  const a = alpha(sets);
  spreadOut.betweenFamilies = { alpha: a, lo: reps[5], hi: reps[194], cells: sets.length };
  console.log(`  ${'families around all families'.padEnd(34)} ${fams.size} families, ${sets.length} cells: α ${a.toFixed(1).padStart(5)}  (95% ${reps[5].toFixed(1)}–${reps[194].toFixed(1)})`);
}
fs.writeFileSync(path.join(DIR, 'spread.json'), JSON.stringify(spreadOut, null, 1));
