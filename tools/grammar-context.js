// Grammar links: does the state of one feature change how fast another changes? The counterpart of a sound's context.
// (run by tools/grammar-table.js context, on the published columns: GRAMMAR_TRY='{"src":"gbi","tag":"gbi"}' or diacl)
// Each pair of two-state features is one chain with four states (Pagel's test). "Apart" gives each feature its own two rates;
// "together" lets each rate differ with the other feature's state (log ratio ~ N(0, 1)). Judged on families left out.
// Which pairs: for gbi, those Graff et al. 2025 tested and logged as linked in the world's languages (modifications.csv);
// for diacl, every pair.
const { TRY, FEATURES, csv, RAW } = require('./grammar-features.js');
function pairs() {
  const at = new Map(FEATURES.map((f, i) => [f.id, i])), two = i => i != null && FEATURES[i].states.length === 2, out = new Map(), add = (a, b) => { if (two(a) && two(b) && a !== b) out.set([a, b].sort((x, y) => x - y).join(), [Math.min(a, b), Math.max(a, b)]); };
  if (TRY.src === 'gbi') { const [h, ...z] = csv(RAW('gbi', 'repo', 'curated_data', 'GBI', 'statisticalGBI', 'cldf', 'modifications.csv')), g = k => h.indexOf(k); for (const r of z) if (r[g('logging.in.known.remaining.dependencies')] === 'yes') add(at.get(r[g('feature.1.for.test')]), at.get(r[g('feature.2.for.test')])); }
  else FEATURES.forEach((_, a) => FEATURES.forEach((_, b) => { if (a < b) add(a, b); }));
  return [...out.values()];
}
function run({ pair: [a, b], fold, folds, paces }, T) {
  const U = T.units(), P0 = Math.log(0.01), bin = (d, i) => { const v = d && d[FEATURES[i].id]; return v ? v.map(s => FEATURES[i].states.indexOf(s)) : [0, 1]; };
  const Ns = U.map(u => T.flat(u.tree, n => { const x = bin(u.data[n], a), y = bin(u.data[n], b); return x.length + y.length === 4 ? null : x.flatMap(i => y.map(j => 2 * i + j)); }, 4, T.EPS));
  // x: a gain, a loss, b gain, b loss; then how each differs (log) when the other feature is on rather than off
  const Q = (x, p) => { const q = new Array(16).fill(0), r = (i, on) => Math.exp(x[i] + (x[4 + i] || 0) * (on ? 0.5 : -0.5) + p); for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) { const s = 2 * i + j; q[s * 4 + 2 * (1 - i) + j] = r(i ? 1 : 0, j); q[s * 4 + 2 * i + 1 - j] = r(j ? 3 : 2, i); q[s * 5] = -(q[s * 4 + 2 * (1 - i) + j] + q[s * 4 + 2 * i + 1 - j]); } return q; };
  const L = (x, on) => { const pi = T.station(Q(x, 0), 4); let l = 0; U.forEach((u, i) => { if (on(i) && Ns[i].length) l += T.logL(Ns[i], Q(x, paces[i]), 4, pi); }); return l; }, prior = x => x.reduce((s, v, i) => s + (i < 4 ? (v - P0) ** 2 / 4.5 : v * v / 2), 0);
  const inn = i => fold < 0 || i % folds !== fold, f = x => prior(x) - L(x, inn), one = T.nelder(f, [P0, P0, P0, P0], 0.6, 160).x, two = T.nelder(f, [...one, 0, 0, 0, 0], 0.6, 360).x;
  return { d: two.slice(4), train: L(two, inn) - L(one, inn), gain: fold < 0 ? null : L(two, i => !inn(i)) - L(one, i => !inn(i)) };
}
async function main(pool, c) {
  const all = pairs(), K = TRY.src === 'gbi' ? 8 : c.ids.length, first = await pool(all.map(pair => ['context', { pair, fold: -1, folds: K, paces: c.paces }])), left = all.map((p, i) => [p, first[i]]).filter(x => x[1].train > 4);
  console.log(`${all.length} candidate pairs; ${left.length} gain over 4 in-sample (${Math.round(process.uptime())} s)`);
  const r = await pool(left.flatMap(([pair]) => Array.from({ length: K }, (_, fold) => ['context', { pair, fold, folds: K, paces: c.paces }])));
  const out = left.map(([[a, b], full], p) => { const f = r.slice(p * K, (p + 1) * K), gain = f.reduce((s, x) => s + x.gain, 0), up = f.filter(x => x.gain > 0).length; return { a: FEATURES[a].id, b: FEATURES[b].id, d: full.d.map(x => +x.toFixed(2)), gain: +gain.toFixed(1), up, kept: gain > 2 && up >= 0.75 * K, folds: f.map(x => ({ d: x.d.map(v => +v.toFixed(2)), train: +x.train.toFixed(1) })) }; }).sort((x, y) => y.gain - x.gain);
  const k = out.filter(x => x.kept); console.log(`${k.length} hold in families left out (gain over 2, and in three quarters of the folds); total gain ${k.reduce((s, x) => s + x.gain, 0).toFixed(0)}`); return out;
}
module.exports = { run, main, pairs };
