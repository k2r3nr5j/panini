// Error bars on tests 1 and 2 (tools/heldout.js's per-group results, raw/pairs/heldout.json) by a
// branch bootstrap: draw whole branches with replacement (all the groups of a drawn branch come in
// together, so the three Slavic or Celtic groups don't count as independent witnesses), average
// over the groups, repeat. Differences between models are paired, group by group.
// Reports the mean and its 95% interval for each model and each difference; a difference whose
// interval excludes 0 is a real one at that level.
// Usage: node tools/bootstrap-tests.js [--b 5000]
const fs = require('fs');
const path = require('path');
const args = process.argv.slice(2);
const B = +(args.includes('--b') ? args[args.indexOf('--b') + 1] : 5000);
const H = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'raw', 'pairs', 'heldout.json'), 'utf8'));
const G = H.groups;
const branches = [...new Set(G.map(g => g.branch))];
let seed = 7; const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
const q = (xs, p) => { const s = xs.slice().sort((a, b) => a - b); return s[Math.floor(p * (s.length - 1))]; };
function boot(f) { // f(group) -> number or null; returns [mean, lo, hi]
  const val = gs => { const v = gs.map(f).filter(x => x != null && isFinite(x)); return v.reduce((a, b) => a + b, 0) / v.length; };
  const reps = [];
  for (let b = 0; b < B; b++) { const gs = []; for (let i = 0; i < branches.length; i++) { const br = branches[Math.floor(rnd() * branches.length)]; gs.push(...G.filter(g => g.branch === br)); } const v = val(gs); if (isFinite(v)) reps.push(v); } // a draw with no group that has the measure is skipped
  return [val(G), q(reps, 0.025), q(reps, 0.975)];
}
const fmt = ([m, lo, hi], d = 2) => `${m.toFixed(d)} (${lo.toFixed(d)} to ${hi.toFixed(d)})`;
console.log(`branch bootstrap over ${G.length} groups in ${branches.length} branches, ${B} replicates; scale ${H.scale}, ${H.seeds} seeds per group\n`);
for (const [k, label, d] of [['err', 'overall error (test 1 score)', 3], ['keepErr', 'gap in share unchanged', 2], ['overlap', 'outcome overlap', 2]]) {
  console.log(label);
  for (const m of ['own', 'held', 'synthetic', 'catalog'].filter(m => G[0][m])) console.log(`  ${({ own: 'in sample', held: 'held out', synthetic: 'synthetic', catalog: 'catalog' })[m].padEnd(10)} ${fmt(boot(g => g[m][k]), d)}`);
  if (k !== 'err') console.log(`  ${'ceiling'.padEnd(10)} ${fmt(boot(g => g.ceiling ? g.ceiling[k] : null), d)}  (${G.filter(g => g.ceiling).length} groups)`);
  console.log(`  held out − catalog    ${fmt(boot(g => g.held[k] - g.catalog[k]), d)}`);
  console.log(`  in sample − held out  ${fmt(boot(g => g.own[k] - g.held[k]), d)}`);
  if (G[0].synthetic) { console.log(`  synthetic − held out  ${fmt(boot(g => g.synthetic[k] - g.held[k]), d)}`); console.log(`  synthetic − catalog   ${fmt(boot(g => g.synthetic[k] - g.catalog[k]), d)}`); }
  if (k !== 'err') console.log(`  in sample − ceiling   ${fmt(boot(g => g.ceiling ? g.own[k] - g.ceiling[k] : null), d)}`);
}
