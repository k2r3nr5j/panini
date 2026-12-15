// Do languages speed up and slow down over a few centuries, on top of the slow drift of their pace?
// Sister languages' paces (the table in docs/MEASURED.md section 13, from tools/clock-spread.js) are
// averages over a span T. Slow drift makes the spread of those averages grow with T (σ²T/3); short
// episodes, an OU process with spread s and memory m centuries, average out, so their share shrinks:
//   2 s² m/T · (1 − m/T · (1 − e^(−T/m))).
// Fits both by maximum likelihood (chi-square for each set's variance, plus η², noise of the variance
// estimate left in the sampling correction). Only s²·m is well determined, so m is tried at several values.
// Usage: node tools/clock-episodes.js
const SETS = [['Old Norse', 8, 4, .49], ['Old East Slavic', 9, 3, 0], ['Proto-Ryukyuan', 10, 9, .28], ['Proto-Slavic', 14, 9, .43], ['Proto-West Germanic', 16, 5, .20], ['Prakrit', 17, 8, 0], ['Latin', 19, 6, .27],
  ['Proto-Sami', 20, 8, .15], ['Proto-Turkic', 25, 6, .44], ['Sanskrit', 25, 10, .18], ['Proto-Germanic', 25, 9, .12], ['Proto-Samoyedic', 25, 6, .14], ['Proto-Japonic', 25, 8, .11], ['Proto-Celtic', 28, 3, .16]];
const FLOOR = 0.08 ** 2; // error of the sampling-noise subtraction: keeps a set with sd 0 from deciding alone
const slow = (g, T) => g * g * T / 3, fast = (s, m, T) => 2 * s * s * m / T * (1 - m / T * (1 - Math.exp(-T / m)));
const ll = (sets, g, s, m) => sets.reduce((t, [, T, n, sd]) => { const v = slow(g, T) + fast(s, m, T) + FLOOR, o = sd * sd + FLOOR; return t - (n - 1) / 2 * (Math.log(v) + o / v); }, 0);
function fit(sets, m, sMax = 1.5) { let b = { l: -1e9 }; for (let g = 0; g <= 0.15001; g += 0.005) for (let s = 0; s <= sMax + 1e-9; s += 0.02) { const l = ll(sets, g, s, m); if (l > b.l) b = { l, g, s }; } return b; }
const base = fit(SETS, 2, 0); console.log(`drift only: σ ${base.g.toFixed(3)}, log-likelihood ${base.l.toFixed(2)}`);
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
for (const m of [1, 2, 3, 5]) {
  const f = fit(SETS, m), at = fit(SETS, m), bs = [];
  for (let i = 0; i < 200; i++) bs.push(fit(SETS.map(() => SETS[Math.floor(rnd() * SETS.length)]), m).s); bs.sort((a, b) => a - b);
  let keep = { l: -1e9 }; for (let s = 0; s <= 1.5; s += 0.02) { const l = ll(SETS, 0.094, s, m); if (l > keep.l) keep = { l, s }; }
  console.log(`memory ${m}: s ${f.s.toFixed(2)} (95% ${bs[5].toFixed(2)}–${bs[194].toFixed(2)}), σ ${f.g.toFixed(3)}, gain ${(2 * (f.l - base.l)).toFixed(1)} | with σ kept at 0.094: s ${keep.s.toFixed(2)}, 2Δl against s = 0 ${(2 * (keep.l - ll(SETS, 0.094, 0, m))).toFixed(1)} | typical swing ×${Math.exp(0.6745 * f.s * Math.SQRT2).toFixed(2)}`);
}
