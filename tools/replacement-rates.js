// How often is each meaning's word replaced, per century? → src/ratedata.js (docs/MEASURED.md section 17)
//   1. IE-CoR (170 meanings, expert cognates): attested ancestors and their descendants, with dates.
//      P(kept) = exp(−s_m·e^(u_p)·T), s_m the meaning's rate, u_p the pair's pace ~ N(0, ω).
//      Branches count equally. Loans count as replacements.
//   2. The other meanings: log s is predicted from the sister-language turnover in CLICS
//      (tools/meaning-turnover.js), the field and WOLD's borrowed share, by ridge regression on the IE-CoR
//      meanings. Each IE-CoR meaning's own rate is shrunk toward its prediction (spread τ).
// Usage: node tools/replacement-rates.js [--write]
const fs = require('fs'), path = require('path');
const { csv, raw } = require('./clics-lib.js');
const D = require('../src/data.js'), K = JSON.parse(fs.readFileSync(path.join(__dirname, 'concept-keys.json'), 'utf8'));
const DATE = Object.fromEntries(csv(raw('iecor', 'languages.csv')).map(l => [l.ID, l.normalMean ? +l.normalMean : l.logNormalMean ? +l.logNormalOffset + +l.logNormalMean : 0])); // years before present
const PAIRS = {
  112: ['Romance', [17, 25, 39, 42, 56, 59, 62, 63, 68, 76, 122, 189, 220, 281, 305, 311]], 204: ['Romance', [68]], 209: ['Romance', [25]], 289: ['Romance', [17]], 110: ['Greek', [32, 195, 201, 210, 211]],
  298: ['Germanic', [22]], 302: ['Germanic', [36, 23, 58, 304, 20, 69, 145]], 157: ['Germanic', [69, 145]], 295: ['Germanic', [27, 120, 263]], 299: ['Germanic', [27, 120, 263]], 300: ['Germanic', [21, 24]], 301: ['Germanic', [26]],
  105: ['Indo-Aryan', [10, 35, 50, 51, 65, 111, 119, 144, 222, 266, 272]], 127: ['Celtic', [38, 115]], 239: ['Celtic', [236]], 150: ['Celtic', [236]], 172: ['Celtic', [229, 234]], 148: ['Celtic', [229, 234]],
  129: ['Armenian', [7, 8]], 238: ['Slavic', [55]], 243: ['Slavic', [18]], 100: ['Slavic', [15, 92]], 178: ['Iranian', [54]] };
const ALIAS = {}; for (const p of csv(raw('iecor', 'parameters.csv'))) ALIAS[p.ID] = K[p.Concepticon_ID] || (D.MEANINGS[p.Name] ? p.Name : D.MEANINGS[p.Name.replace(/^to /, '')] ? p.Name.replace(/^to /, '') : null);
const loanSets = new Set(csv(raw('iecor', 'loans.csv')).map(l => l.Cognateset_ID));
const sets = new Map(); for (const c of csv(raw('iecor', 'cognates.csv'))) (sets.get(c.Form_ID) || sets.set(c.Form_ID, new Set()).get(c.Form_ID)).add(c.Cognateset_ID);
const lex = new Map(); for (const f of csv(raw('iecor', 'forms.csv'))) { const k = f.Language_ID + '|' + f.Parameter_ID; if (!lex.has(k)) lex.set(k, { s: new Set(), loan: false }); const x = lex.get(k); for (const s of sets.get(f.ID) || []) { x.s.add(s); if (loanSets.has(s)) x.loan = true; } if (f.Loan === 'true') x.loan = true; }
const rows = [], nb = {}; let loans = 0, repl = 0;
for (const [a, [br, ds]] of Object.entries(PAIRS)) for (const d of ds) { nb[br] = (nb[br] || 0) + 1; for (const [id, g] of Object.entries(ALIAS)) { if (!g) continue; const x = lex.get(a + '|' + id), y = lex.get(d + '|' + id); if (!x || !y || !x.s.size || !y.s.size) continue; const kept = [...x.s].some(s => y.s.has(s)) ? 1 : 0; if (!kept) { repl++; if (y.loan) loans++; } rows.push({ g, p: a + '>' + d, br, T: (DATE[a] - (DATE[d] || 0)) / 100, kept }); } }
for (const r of rows) r.w = 1 / Math.sqrt(nb[r.br]); // a branch's pairs overlap
const ls = {}, up = {}; for (const r of rows) { ls[r.g] = Math.log(0.02); up[r.p] = 0; }
const Ms = Object.keys(ls), Ps = Object.keys(up), byM = Object.fromEntries(Ms.map(m => [m, rows.filter(r => r.g === m)])), byP = Object.fromEntries(Ps.map(p => [p, rows.filter(r => r.p === p)]));
const LL = (r, x) => { const lam = Math.exp(x) * r.T; return r.w * (r.kept ? -lam : Math.log(Math.max(1e-12, 1 - Math.exp(-lam)))); };
const best = (f, lo, hi) => { for (let i = 0; i < 40; i++) { const a = lo + (hi - lo) * 0.382, b = hi - (hi - lo) * 0.382; if (f(a) < f(b)) lo = a; else hi = b; } return (lo + hi) / 2; };
// predictors
const TURN = JSON.parse(fs.readFileSync(raw('clics', 'turnover.json'), 'utf8')), bor = {};
const W = JSON.parse(fs.readFileSync(raw('wold', 'paleo-scores.json'), 'utf8')); for (const o of W) { const g = K[o.c] || (D.ERA && Object.keys(D.ERA.NEW).find(n => D.ERA.NEW[n][2] === o.c)); if (g && bor[g] == null) bor[g] = o.bor; }
const FIELDS = Object.keys(D.FIELDS), fieldOf = g => D.MEANINGS[g] ? D.MEANINGS[g][0] : 'material';
const mT = t => t && t.n >= 20 ? Math.log(t.r) : null;
const X = g => { const t = mT(TURN[g]), b = bor[g]; return [1, t == null ? 0 : t, t == null ? 1 : 0, b == null ? 0 : b - 0.24, ...FIELDS.map(f => f === fieldOf(g) ? 1 : 0)]; };
const PEN = [0, 0.3, 1, 0.3, ...FIELDS.map(() => 3)];
function ridge(gs, y, use) { const n = PEN.length, A = Array.from({ length: n }, (_, i) => Array.from({ length: n + 1 }, (_, j) => i === j ? PEN[i] + 1e-9 + (use && !use(i) ? 1e9 : 0) : 0)); for (const g of gs) { const x = X(g); for (let i = 0; i < n; i++) { for (let j = 0; j < n; j++) A[i][j] += x[i] * x[j]; A[i][n] += x[i] * y[g]; } }
  for (let i = 0; i < n; i++) { const q = A[i][i]; for (let j = i; j <= n; j++) A[i][j] /= q; for (let k = 0; k < n; k++) if (k !== i) { const z = A[k][i]; for (let j = i; j <= n; j++) A[k][j] -= z * A[i][j]; } } const b = A.map(r => r[n]); return g => X(g).reduce((t, v, i) => t + v * b[i], 0); }
let spread = 0, pace = []; const tau = 0.8, om = 0.8; let pred = () => Math.log(0.02);
for (let it = 0; it < 30; it++) {
  for (const m of Ms) { const q = pred(m); ls[m] = best(x => byM[m].reduce((t, r) => t + LL(r, x + up[r.p]), 0) - (x - q) ** 2 / (2 * tau * tau), -9, 0); }
  for (const p of Ps) up[p] = best(u => byP[p].reduce((t, r) => t + LL(r, ls[r.g] + u), 0) - u * u / (2 * om * om), -2, 2);
  pred = ridge(Ms, ls);
  // branches count equally in the average pace, which is set to 1 (log 0). The prior on a pair's pace is
  // kept wide (0.8): re-estimating it from the shrunken paces collapses it to nothing
  const brs = [...new Set(Ps.map(p => byP[p][0].br))], bm = brs.map(b => { const q = Ps.filter(p => byP[p][0].br === b); return q.reduce((t, p) => t + up[p], 0) / q.length; });
  const c = bm.reduce((a, b) => a + b, 0) / bm.length; for (const p of Ps) up[p] -= c; for (const m of Ms) ls[m] += c;
  spread = Math.sqrt(bm.reduce((t, b) => t + (b - c) ** 2, 0) / (bm.length - 1)); if (it === 29) pace = brs.map((b, i) => b + ' ' + Math.exp(bm[i] - c).toFixed(2));
}
// leave-one-tenth-out check of the prediction, on rates fitted with a flat prior
const flat = {}; for (const m of Ms) flat[m] = best(x => byM[m].reduce((t, r) => t + LL(r, x + up[r.p]), 0) - (x - Math.log(0.02)) ** 2 / 4, -9, 0);
const cor = (a, b) => { const n = a.length, ma = a.reduce((x, y) => x + y) / n, mb = b.reduce((x, y) => x + y) / n; let s = 0, u = 0, v = 0; a.forEach((x, i) => { s += (x - ma) * (b[i] - mb); u += (x - ma) ** 2; v += (b[i] - mb) ** 2; }); return s / Math.sqrt(u * v); };
const cv = use => { const o = {}; for (let k = 0; k < 10; k++) { const f = ridge(Ms.filter((_, i) => i % 10 !== k), flat, use); Ms.forEach((m, i) => { if (i % 10 === k) o[m] = f(m); }); } const rs = Ms.map(m => flat[m] - o[m]); return [cor(Ms.map(m => o[m]), Ms.map(m => flat[m])), Math.sqrt(rs.reduce((t, x) => t + x * x, 0) / rs.length)]; };
const old = g => { const m = D.MEANINGS[g]; return Math.log(0.01 * (1.7 - 1.6 * (m[1] ?? D.FIELDS[m[0]].stab))); };
console.log(`${rows.length} rows, ${Ms.length} meanings, ${Ps.length} pairs; replaced ${(100 * repl / rows.length).toFixed(0)}%, of those borrowed ${(100 * loans / repl).toFixed(0)}%; pace spread between branches ${spread.toFixed(2)} (log)\n  pace: ${pace.join(', ')}`);
for (const [n, u] of [['turnover in CLICS only', i => i < 3], ['borrowed share only', i => i === 0 || i === 3], ['field only', i => i === 0 || i > 3], ['all', null]]) { const [r, e] = cv(u); console.log(`  held-out: ${n.padEnd(24)} r ${r.toFixed(2)}, error ${e.toFixed(2)} (log units)`); }
console.log(`  the old formula r ${cor(Ms.map(old), Ms.map(m => flat[m])).toFixed(2)}`);
const all = Object.keys(D.MEANINGS), out = {}; for (const g of all) out[g] = Math.exp(ls[g] != null ? ls[g] : Math.min(-1.5, Math.max(-6, pred(g))));
const q = (a, p) => a.slice().sort((x, y) => x - y)[Math.floor(a.length * p)], vals = Object.values(out), ov = all.map(g => Math.exp(old(g)));
console.log(`per century: IE-CoR meanings median ${q(Ms.map(m => out[m]), .5).toFixed(4)} (10–90% ${q(Ms.map(m => out[m]), .1).toFixed(4)}–${q(Ms.map(m => out[m]), .9).toFixed(4)}); all median ${q(vals, .5).toFixed(4)} (${q(vals, .1).toFixed(4)}–${q(vals, .9).toFixed(4)}); old formula median ${q(ov, .5).toFixed(4)}`);
for (const T of [10, 20, 50]) console.log(`kept after ${T} centuries: basic ${(100 * Ms.reduce((t, m) => t + Math.exp(-out[m] * T), 0) / Ms.length).toFixed(0)}% (old ${(100 * Ms.reduce((t, m) => t + Math.exp(-Math.exp(old(m)) * T), 0) / Ms.length).toFixed(0)}%), all ${(100 * vals.reduce((t, v) => t + Math.exp(-v * T), 0) / vals.length).toFixed(0)}%`);
const so = Object.entries(out).sort((a, b) => a[1] - b[1]); console.log('slowest', so.slice(0, 25).map(x => x[0]).join(', ')); console.log('fastest', so.slice(-25).map(x => x[0] + ' ' + x[1].toFixed(3)).join(', ')); console.log(['neck', 'head', 'hair', 'throat', 'chin', 'king', 'horse', 'book', 'two', 'water'].map(g => g + ' ' + out[g].toFixed(4)).join(', '));
if (process.argv.includes('--write')) {
  fs.writeFileSync(path.join(__dirname, '..', 'src', 'ratedata.js'), `// Panini — generated by tools/replacement-rates.js. Do not edit by hand.
// How often each meaning's word is replaced: chance per century × 10⁴, at an average pace. Fitted to IE-CoR
// (Heggarty et al. 2023, CC BY 4.0); for meanings outside its list, predicted from CLICS 4 sister languages
// (CC BY 4.0), the field and the World Loanword Database's borrowed share. BOR: that share, in percent.
const RATES = ${JSON.stringify(Object.fromEntries(all.map(g => [g, Math.round(out[g] * 1e4)])))};
const BOR = ${JSON.stringify(Object.fromEntries(all.filter(g => bor[g] != null).map(g => [g, Math.round(bor[g] * 100)])))};
if (typeof module !== 'undefined') module.exports = { RATES, BOR }; else window.PaniniRates = { RATES, BOR };
`); console.log('wrote src/ratedata.js', (fs.statSync(path.join(__dirname, '..', 'src', 'ratedata.js')).size / 1e3).toFixed(0) + ' kB');
}
