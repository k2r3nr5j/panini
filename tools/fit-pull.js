// Fit the strength β of the pull toward real languages' profile (engine `statePull`), jointly with
// the pace (`tableScale`). For each pair on a grid:
//   tests 1 and 2 in sample on every attested group (tools/fit-table.js): total overall error,
//   mean gap in share unchanged, mean outcome overlap;
//   the profile (tools/state-profile.js): share of short runs (10 and 20 centuries) and long runs
//   (140 centuries) beyond the real languages' 99th percentile.
// The choice: the strongest pull whose tests 1 and 2 are no worse than without it (within seed
// noise), preferring the fewest runs outside the human range.
// Usage: node tools/fit-pull.js [--betas 0,2,4,8] [--scales 0.1,0.13] [--seeds 2]
const { execFileSync } = require('child_process');
const path = require('path');
const args = process.argv.slice(2);
const arg = (k, d) => args.includes(k) ? args[args.indexOf(k) + 1] : d;
const BETAS = arg('--betas', '0,2,4,8').split(',').map(Number), SCALES = arg('--scales', '0.1,0.13').split(',').map(Number), SEEDS = arg('--seeds', '2');
const T = p => path.join(__dirname, p);
const TESTS_ONLY = args.includes('--tests-only'); // skip the profile runs (for confirming test 1 and 2 with more seeds)
const PAIRS = args.includes('--pairs') ? arg('--pairs').split(';').map(x => x.split(',').map(Number)) : null; // explicit β,pace pairs
const run = (tool, extra) => execFileSync('node', [T(tool), ...extra], { maxBuffer: 1 << 26 }).toString();
console.log('pull  pace   test 1 total  gap   overlap   outside 99th: 10 c.  20 c.  140 c.');
for (const [beta, scale] of PAIRS || BETAS.flatMap(b => SCALES.map(s => [b, s]))) {
  const cfg = JSON.stringify({ statePull: beta, tableScale: scale });
  const fit = JSON.parse(run('fit-table.js', ['--scales', String(scale), '--seeds', SEEDS, '--json', '--cfg', JSON.stringify({ statePull: beta })]).split('\n').find(l => l.startsWith('JSON')).slice(4));
  const tot = fit.reduce((s, r) => s + r.err, 0), gap = fit.reduce((s, r) => s + r.keepErr, 0) / fit.length, ov = fit.reduce((s, r) => s + r.overlap, 0) / fit.length;
  const prof = TESTS_ONLY ? '' : run('state-profile.js', ['--seeds', SEEDS, '--cfg', cfg]);
  const out = label => { const m = prof.split('\n').find(l => l.startsWith(label)); const x = m && m.match(/beyond the 99th (\d+)%/); return x ? x[1] + '%' : '—'; };
  console.log(`${String(beta).padEnd(4)}  ${String(scale).padEnd(5)}  ${tot.toFixed(2).padStart(12)}  ${gap.toFixed(2)}  ${(100 * ov).toFixed(0).padStart(5)}%   ${out('short: 10').padStart(18)}  ${out('short: 20').padStart(5)}  ${out('long: 140 centuries from Japanese').padStart(6)}`);
}
