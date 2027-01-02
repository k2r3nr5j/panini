// How much do sister languages differ in their rate of sound change, and does that spread grow
// with time depth (Brownian drift of the rate) or level off (a pull back to the average)?
// (docs/MEASURED.md section 13; the engine's clock settings sigma, splitSpread, theta.)
//
// For each daughter of a set of sisters (same ancestor, same span T), its rate multiplier k against
// its sisters' template (tools/templates.js, the daughter itself left out): the k that maximizes the
// likelihood of its unchanged counts, P(unchanged) = exp(−k·h·T), over cells with MIN opportunities
// or more. log k is the daughter's mean log-rate relative to its sisters, the quantity the engine's
// clock x_sound sets. Its sampling noise comes from a bootstrap over the daughter's cells and is
// subtracted from the spread among sisters.
// Under the engine's model (a fresh draw with sd s at the split, then Brownian drift σ per century),
// a daughter's mean log-rate over T centuries has variance s² + σ²·T/3; with a pull θ > 0 it levels
// off. Fitted: var = a + b·T, weighted by sisters − 1, with 95% intervals by a bootstrap over
// families. Caveat: sisters share history after their ancestor (Spanish and Portuguese through
// Ibero-Romance), which makes them more alike than independent lineages, more so for deep sets.
// Usage: node tools/clock-spread.js
const fs = require('fs');
const path = require('path');
const { chooseEdges } = require('./build-change-table.js');
const { MIN, template } = require('./templates.js');

const edges = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'raw', 'pairs', 'correspondences.json'), 'utf8'));
const fams = chooseEdges(edges, null);
let seed = 11; const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };

// log-likelihood of unchanged counts at multiplier k
const ll = (cells, k) => cells.reduce((s, c) => { const lp = -k * c.h * c.t; return s + c.keep * lp + (c.opp - c.keep) * Math.log(Math.max(1e-12, -Math.expm1(lp))); }, 0);
function fitK(cells) {
  let best = 0, bl = -Infinity;
  for (let x = -4; x <= 4; x += 0.05) { const l = ll(cells, Math.exp(x)); if (l > bl) { bl = l; best = x; } }
  for (let x = best - 0.05; x <= best + 0.05; x += 0.002) { const l = ll(cells, Math.exp(x)); if (l > bl) { bl = l; best = x; } }
  return best; // log k
}
const mean = xs => xs.reduce((a, b) => a + b, 0) / xs.length;
const variance = xs => { const m = mean(xs); return xs.reduce((a, b) => a + (b - m) ** 2, 0) / (xs.length - 1); };

const sets = [];
for (const [fam, es] of fams) {
  const bySpan = new Map(); for (const e of es) { const s = e.from + '|' + e.to; if (!bySpan.has(s)) bySpan.set(s, []); bySpan.get(s).push(e); }
  for (const sis of bySpan.values()) {
    if (sis.length < 3) continue;
    const T = (sis[0].to - sis[0].from) / 100;
    const ds = [];
    for (const d of sis) {
      const tpl = template(sis.filter(e => e !== d));
      const cells = d.cells.filter(c => c.opp >= MIN && tpl.get(c.a + '|' + c.env) && tpl.get(c.a + '|' + c.env).h > 0)
        .map(c => ({ h: tpl.get(c.a + '|' + c.env).h, t: T, keep: c.outs[c.a] || 0, opp: c.opp }));
      if (cells.length < 30) continue;
      const lk = fitK(cells);
      const boots = []; for (let b = 0; b < 100; b++) boots.push(fitK(cells.map(() => cells[Math.floor(rnd() * cells.length)])));
      ds.push({ name: d.edge.replace(/.* > /, ''), lk, noise: variance(boots) });
    }
    if (ds.length < 3) continue;
    const v = variance(ds.map(d => d.lk)) - mean(ds.map(d => d.noise));
    sets.push({ fam, T, n: ds.length, v, raw: variance(ds.map(d => d.lk)), noise: mean(ds.map(d => d.noise)), ds });
  }
}
sets.sort((a, b) => a.T - b.T);
console.log('sister sets: spread of log rate among sisters (sd, after removing sampling noise)');
for (const s of sets) console.log(`  ${s.fam.padEnd(24)} ${String(s.T).padStart(4)} centuries  ${String(s.n).padStart(2)} sisters  sd ${Math.sqrt(Math.max(0, s.v)).toFixed(2)}  (raw ${Math.sqrt(s.raw).toFixed(2)}, noise ${Math.sqrt(s.noise).toFixed(2)})   ${s.ds.map(d => `${d.name} ×${Math.exp(d.lk).toFixed(2)}`).join(', ')}`);

// var = a + b·T, weighted least squares (weights n − 1)
function fit(ss) {
  const w = ss.map(s => s.n - 1), W = w.reduce((x, y) => x + y, 0);
  const mT = ss.reduce((x, s, i) => x + w[i] * s.T, 0) / W, mV = ss.reduce((x, s, i) => x + w[i] * s.v, 0) / W;
  const sxx = ss.reduce((x, s, i) => x + w[i] * (s.T - mT) ** 2, 0), sxy = ss.reduce((x, s, i) => x + w[i] * (s.T - mT) * (s.v - mV), 0);
  const b = sxy / sxx; return { a: mV - b * mT, b, mV };
}
const f = fit(sets), reps = [];
for (let i = 0; i < 2000; i++) { const pick = sets.map(() => sets[Math.floor(rnd() * sets.length)]); if (new Set(pick.map(s => s.T)).size > 1) reps.push(fit(pick)); }
const q = (xs, p) => { const s = xs.slice().sort((x, y) => x - y); return s[Math.floor(p * (s.length - 1))]; };
console.log(`\nweighted mean variance ${f.mV.toFixed(3)} (sd ${Math.sqrt(f.mV).toFixed(2)}, 95% ${Math.sqrt(Math.max(0, q(reps.map(r => r.mV), 0.025))).toFixed(2)}–${Math.sqrt(q(reps.map(r => r.mV), 0.975)).toFixed(2)})`);
console.log(`var = a + b·T: a ${f.a.toFixed(3)} (95% ${q(reps.map(r => r.a), 0.025).toFixed(3)} to ${q(reps.map(r => r.a), 0.975).toFixed(3)}), b ${f.b.toFixed(4)} per century (95% ${q(reps.map(r => r.b), 0.025).toFixed(4)} to ${q(reps.map(r => r.b), 0.975).toFixed(4)})`);
console.log(`  as the engine's clock: split spread s = √a ≈ ${Math.sqrt(Math.max(0, f.a)).toFixed(2)}, drift σ = √(3b) ≈ ${Math.sqrt(Math.max(0, 3 * f.b)).toFixed(3)} per century`);
console.log(`engine defaults (s 0.5, σ 0.1): predicted sd at 10 / 25 / 45 centuries: ${[10, 25, 45].map(T => Math.sqrt(0.25 + 0.01 * T / 3).toFixed(2)).join(' / ')}`);
fs.writeFileSync(path.join(__dirname, '..', 'raw', 'pairs', 'clock-spread.json'), JSON.stringify({ sets: sets.map(({ ds, ...s }) => ({ ...s, daughters: ds })), fit: f }, null, 1));
