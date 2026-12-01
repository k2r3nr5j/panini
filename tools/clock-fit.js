// Fit the engine's rate clock to the measured paces of real languages (docs/MEASURED.md section 13):
// an Ornstein–Uhlenbeck process on the log rate, inherited at splits, so the correlation between two
// lineages decays as e^(−θ · time since they split) along each side, and the spread levels off at a
// long-run variance v (σ = √(2θv) per century in the engine).
//
// Data: every daughter's log pace on a common scale (tools/clock-relatedness.js,
// raw/pairs/clock-relatedness.json), one edge per daughter language (the one from the oldest
// ancestor). A daughter's pace is its lineage's mean log rate over its span [a, b] (dates in centuries).
// Model: y ~ Normal(μ, Σ). For two lineages that split at date s (≤ both starts),
//   cov = v · F_i · F_j,  F_i = (e^(−θ(a_i − s)) − e^(−θ(b_i − s))) / (θ · L_i),  L_i = b_i − a_i;
// unrelated families: cov 0. Variance of one daughter: v · 2(θL − 1 + e^(−θL)) / (θL)², plus its
// sampling noise and a residual η² (flavour leaking into pace on a common base, data problems).
// Split dates: sisters, their ancestor's date; the same branch, the branch's proto-language (BRANCH_ROOT,
// rough scholarly midpoints); Indo-European cousins, IE_ROOT. μ by generalized least squares; θ, v, η
// by grid search on the likelihood. Profile-likelihood 95% interval for θ (drop of 1.92), and a
// likelihood-ratio test against no inheritance (all covariances 0).
// Usage: node tools/clock-fit.js
const fs = require('fs');
const path = require('path');

const D0 = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'raw', 'pairs', 'clock-relatedness.json'), 'utf8')).daughters;
const BRANCH_ROOT = { Romance: 1, Germanic: -5, 'Indo-Aryan': -5, Celtic: -8, Slavic: 6, Uralic: -25, Turkic: -5, Japonic: -5, 'Malayo-Polynesian': -25 }; // centuries (CE = +)
const IE_ROOT = -35;
// one edge per daughter language: the one from the oldest ancestor
const byLang = new Map();
for (const d of D0) { const [a] = d.span.split('|').map(Number); if (!byLang.has(d.lang) || a < byLang.get(d.lang).a) byLang.set(d.lang, Object.assign({}, d, { a: a / 100, b: +d.span.split('|')[1] / 100 })); }
const D = [...byLang.values()];
const n = D.length;
const splitOf = (i, j) => {
  const x = D[i], y = D[j];
  if (x.fam === y.fam) return x.a;               // sisters (same ancestor)
  if (x.br === y.br) return BRANCH_ROOT[x.br] ?? Math.min(x.a, y.a);
  if (x.macro === 'Indo-European' && y.macro === 'Indo-European') return IE_ROOT;
  return null;                                    // unrelated
};
const S = []; for (let i = 0; i < n; i++) { S.push([]); for (let j = 0; j < n; j++) S[i].push(i === j ? null : splitOf(i, j)); }
function cholesky(A) { const m = A.length, L = A.map(r => r.map(() => 0)); for (let i = 0; i < m; i++) for (let j = 0; j <= i; j++) { let s = A[i][j]; for (let k = 0; k < j; k++) s -= L[i][k] * L[j][k]; if (i === j) { if (s <= 0) return null; L[i][i] = Math.sqrt(s); } else L[i][j] = s / L[j][j]; } return L; }
const solve = (L, b) => { const m = L.length, y = b.slice(); for (let i = 0; i < m; i++) { for (let k = 0; k < i; k++) y[i] -= L[i][k] * y[k]; y[i] /= L[i][i]; } for (let i = m - 1; i >= 0; i--) { for (let k = i + 1; k < m; k++) y[i] -= L[k][i] * y[k]; y[i] /= L[i][i]; } return y; };
function logLik(theta, v, eta, related = true) {
  const A = [];
  for (let i = 0; i < n; i++) {
    A.push([]);
    const Li = D[i].b - D[i].a, tl = theta * Li;
    for (let j = 0; j < n; j++) {
      if (i === j) { A[i].push(v * 2 * (tl - 1 + Math.exp(-tl)) / (tl * tl) + D[i].noise + eta * eta); continue; }
      const s = related ? S[i][j] : null;
      if (s == null) { A[i].push(0); continue; }
      const F = k => { const L = D[k].b - D[k].a; return (Math.exp(-theta * (D[k].a - s)) - Math.exp(-theta * (D[k].b - s))) / (theta * L); };
      A[i].push(v * F(i) * F(j));
    }
  }
  const L = cholesky(A); if (!L) return -Infinity;
  const y = D.map(d => d.lk), one = D.map(() => 1);
  const ai = solve(L, one), ay = solve(L, y);
  const mu = ay.reduce((s, x) => s + x, 0) / ai.reduce((s, x) => s + x, 0);
  const r = solve(L, y.map(x => x - mu));
  const quad = y.reduce((s, x, i) => s + (x - mu) * r[i], 0);
  const logdet = 2 * L.reduce((s, row, i) => s + Math.log(row[i]), 0);
  return -0.5 * (quad + logdet + n * Math.log(2 * Math.PI));
}
const THETAS = [0.001, 0.002, 0.003, 0.005, 0.007, 0.01, 0.014, 0.02, 0.03, 0.05, 0.07, 0.1, 0.2];
const VS = [0.05, 0.1, 0.15, 0.2, 0.25, 0.3, 0.4, 0.5, 0.65, 0.8, 1.0];
const ETAS = [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6];
let best = { L: -Infinity }; const prof = new Map();
for (const th of THETAS) { let pb = -Infinity; for (const v of VS) for (const e of ETAS) { const L = logLik(th, v, e); if (L > pb) pb = L; if (L > best.L) best = { L, th, v, e }; } prof.set(th, pb); }
// refine around the best
for (const th of [0.8, 0.9, 1.1, 1.25].map(f => best.th * f)) for (const v of [0.85, 1, 1.15].map(f => best.v * f)) for (const e of [best.e - 0.05, best.e, best.e + 0.05].filter(x => x >= 0)) { const L = logLik(th, v, e); if (L > best.L) best = { L, th, v, e }; }
let none = { L: -Infinity }; for (const v of VS) for (const e of ETAS) { const L = logLik(0.01, v, e, false); if (L > none.L) none = { L, v, e }; }
const inside = THETAS.filter(th => prof.get(th) >= best.L - 1.92);
console.log(`${n} daughters (one edge per language)`);
console.log(`best: θ = ${best.th.toFixed(4)} per century (correlation half-life ${(Math.LN2 / best.th).toFixed(0)} centuries), long-run sd √v = ${Math.sqrt(best.v).toFixed(2)}, residual η = ${best.e.toFixed(2)}; drift σ = √(2θv) = ${Math.sqrt(2 * best.th * best.v).toFixed(3)} per century`);
console.log(`profile 95% for θ: about ${inside[0]}–${inside[inside.length - 1]} (grid ${THETAS.join(', ')})`);
console.log('profile log-likelihood by θ:', THETAS.map(th => `${th}: ${(prof.get(th) - best.L).toFixed(1)}`).join('  '));
const lr = 2 * (best.L - none.L);
console.log(`against no inheritance (all lineages independent): log-likelihood ${none.L.toFixed(1)} vs ${best.L.toFixed(1)}, LR ${lr.toFixed(1)} (χ² with 1 df: 3.84 is p = 0.05, 10.8 is p = 0.001)`);
fs.writeFileSync(path.join(__dirname, '..', 'raw', 'pairs', 'clock-fit.json'), JSON.stringify({ n, best, none, profile: Object.fromEntries(prof) }, null, 1));
