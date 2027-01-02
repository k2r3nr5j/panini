// The uncorrelated clock: every branch draws its own pace, log k ~ N(family pace, s). Which s gives sister
// languages the spread they really show? Their pace since the common ancestor is an average over the
// branches on the way, so s is larger than the spread among sisters. Along a branch the pace also drifts
// (σ 0.094 per century, the engine's). Trees come from Panini's own
// birth-death process (λ 0.17, μ 0.03), conditioned on reaching the sister count.
// Data: tools/clock-spread.js (docs/MEASURED.md section 13, table 1): [span, sisters, sd of log pace].
// Usage: node tools/clock-uncorrelated.js
const SETS = [[8, 4, .49], [9, 3, 0], [10, 9, .28], [14, 9, .43], [16, 5, .20], [17, 8, 0], [19, 6, .27], [20, 8, .15], [25, 6, .44], [25, 10, .18], [25, 9, .12], [25, 6, .14], [25, 8, .11], [28, 3, .16]];
let z = 3; const rnd = () => (z = (z * 16807) % 2147483647) / 2147483647, g = () => Math.sqrt(-2 * Math.log(rnd())) * Math.cos(2 * Math.PI * rnd());
// expected variance among n sisters after T centuries, per unit s² (a fresh draw per branch)
const SIG = 0.094;
function unit(T, n, s0, sig) {
  let sum = 0, runs = 0;
  for (let t = 0; t < 20000 && runs < 1500; t++) {
    let L = [{ a: 0, k: s0 * g() }]; // two or more daughters of the ancestor, each branch with its own draw
    for (let c = 0; c < T; c++) { const N = []; for (const l of L) { l.k += sig * g(); l.a += l.k / T; const u = rnd(); if (c < T - 1 && u < 0.03) continue; if (u > 0.83 || c === 0) { N.push({ a: l.a, k: s0 * g() }, { a: l.a, k: s0 * g() }); } else N.push(l); } L = N; if (!L.length || L.length > 60) break; }
    if (L.length < n || L.length > 60) continue;
    const q = L.sort(() => rnd() - .5).slice(0, n).map(l => l.a), m = q.reduce((a, b) => a + b) / n; sum += q.reduce((a, b) => a + (b - m) ** 2, 0) / (n - 1); runs++;
  }
  return sum / runs;
}
const U = SETS.map(([T, n]) => unit(T, n, 1, 0)), V0 = SETS.map(([T, n]) => unit(T, n, 0, SIG));
// each set's measured variance has a chi-square spread (n − 1 df) plus a measuring error of 0.08, as in clock-episodes.js
const ll = (s, S, e = 0.08) => S.reduce((t, i) => { const [, n, sd] = SETS[i], v = s * s * U[i] + V0[i] + e * e, d = n - 1, x = sd * sd + e * e; return t - d / 2 * (Math.log(v) + x / v); }, 0);
const fit = S => { let b = [-1e9, 0]; for (let s = 0; s <= 1.5; s += 0.01) { const l = ll(s, S); if (l > b[0]) b = [l, s]; } return b[1]; };
const all = SETS.map((_, i) => i), bs = []; for (let i = 0; i < 1000; i++) bs.push(fit(all.map(() => Math.floor(rnd() * all.length)))); bs.sort((a, b) => a - b);
console.log(`s = ${fit(all).toFixed(2)} (95% ${bs[25].toFixed(2)}–${bs[974].toFixed(2)}); variance from drift alone: ${V0.map(u => u.toFixed(2)).join(' ')}; share of s² left among sisters: ${U.map(u => u.toFixed(2)).join(' ')}`);
