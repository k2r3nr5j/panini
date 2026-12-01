// Are rates of sound change inherited? If closer relatives have more similar rates, the clock is
// autocorrelated (the engine's ρ > 0); if sisters differ as much as unrelated languages, it isn't.
//
// Every daughter edge gets a rate multiplier k on one common scale: the k that maximizes the
// likelihood of its unchanged counts, P(unchanged) = exp(−k·h·t), under a base template built from
// every family outside its branch (tools/templates.js), over cells with MIN opportunities or more.
// Sampling noise of log k comes from a bootstrap over the daughter's cells.
// Then pairs of daughters are compared by how they're related:
//   sisters      same ancestor, same span
//   same branch  different ancestors in one branch (Latin > French vs Old Spanish > Spanish)
//   cousins      different branches of Indo-European (Romance vs Germanic)
//   unrelated    different macro-families
// For each level, the spread of log k per language: sd = √((mean (x_i − x_j)² − noise_i − noise_j) / 2).
// Pairs sharing a daughter language (Latin > Spanish, Old Spanish > Spanish) are left out.
// 95% intervals by a bootstrap over branches. Caveat: the base template carries its own flavour,
// so a family whose changes fall in cells the base rates as slow looks fast: part of the
// between-family spread is flavour, not pace.
// Usage: node tools/clock-relatedness.js
const fs = require('fs');
const path = require('path');
const { chooseEdges } = require('./build-change-table.js');
const { MIN, template, branchOf, macroOf } = require('./templates.js');

const edges = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'raw', 'pairs', 'correspondences.json'), 'utf8'));
const fams = chooseEdges(edges, null);
const all = [...fams.values()].flat();
let seed = 5; const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
const mean = xs => xs.reduce((a, b) => a + b, 0) / xs.length;
const variance = xs => { const m = mean(xs); return xs.reduce((a, b) => a + (b - m) ** 2, 0) / (xs.length - 1); };

const ll = (cells, k) => cells.reduce((s, c) => { const lp = -k * c.h * c.t; return s + c.keep * lp + (c.opp - c.keep) * Math.log(Math.max(1e-12, -Math.expm1(lp))); }, 0);
function fitK(cells) {
  let best = 0, bl = -Infinity;
  for (let x = -5; x <= 5; x += 0.05) { const l = ll(cells, Math.exp(x)); if (l > bl) { bl = l; best = x; } }
  for (let x = best - 0.05; x <= best + 0.05; x += 0.002) { const l = ll(cells, Math.exp(x)); if (l > bl) { bl = l; best = x; } }
  return best;
}
const bases = new Map();
const baseFor = br => { if (!bases.has(br)) bases.set(br, template(all.filter(e => branchOf(e) !== br))); return bases.get(br); };

const D = [];
for (const [fam, es] of fams) for (const d of es) {
  const br = branchOf(d), B = baseFor(br), t = (d.to - d.from) / 100;
  const cells = d.cells.filter(c => c.opp >= MIN && B.get(c.a + '|' + c.env) && B.get(c.a + '|' + c.env).h > 0)
    .map(c => ({ h: B.get(c.a + '|' + c.env).h, t, keep: c.outs[c.a] || 0, opp: c.opp }));
  if (cells.length < 30) continue;
  const lk = fitK(cells);
  const boots = []; for (let b = 0; b < 100; b++) boots.push(fitK(cells.map(() => cells[Math.floor(rnd() * cells.length)])));
  D.push({ fam, br, macro: macroOf(br), span: d.from + '|' + d.to, lang: d.edge.replace(/.* > /, ''), edge: d.edge, lk, noise: variance(boots) });
}
const level = (a, b) => a.fam === b.fam && a.span === b.span ? 'sisters' : a.br === b.br ? 'same branch' : a.macro === b.macro ? 'cousins' : 'unrelated';
const LEVELS = ['sisters', 'same branch', 'cousins', 'unrelated'];
function spreads(ds) {
  const acc = Object.fromEntries(LEVELS.map(l => [l, { s: 0, n: 0 }]));
  for (let i = 0; i < ds.length; i++) for (let j = i + 1; j < ds.length; j++) {
    const a = ds[i], b = ds[j]; if (a.lang === b.lang) continue;
    const x = acc[level(a, b)]; x.s += (a.lk - b.lk) ** 2 - a.noise - b.noise; x.n++;
  }
  return Object.fromEntries(LEVELS.map(l => [l, acc[l].n ? { sd: Math.sqrt(Math.max(0, acc[l].s / acc[l].n / 2)), pairs: acc[l].n } : null]));
}
const S = spreads(D);
const brs = [...new Set(D.map(d => d.br))], reps = [];
for (let i = 0; i < 1000; i++) {
  const ds = []; brs.forEach((_, k) => { const br = brs[Math.floor(rnd() * brs.length)]; for (const d of D) if (d.br === br) ds.push(Object.assign({}, d, { br: br + '#' + k, fam: d.fam + '#' + k, macro: d.macro === 'Indo-European' ? d.macro : d.macro + '#' + k })); });
  reps.push(spreads(ds));
}
const q = (xs, p) => { const s = xs.filter(x => x != null).sort((x, y) => x - y); return s[Math.floor(p * (s.length - 1))]; };
console.log(`${D.length} daughters, rate on a common scale (log k against all families outside the branch)`);
console.log('spread of log rate per language, by how two languages are related (95% by branch bootstrap):');
for (const l of LEVELS) if (S[l]) console.log(`  ${l.padEnd(12)} sd ${S[l].sd.toFixed(2)}  (95% ${q(reps.map(r => r[l] && r[l].sd), 0.025).toFixed(2)}–${q(reps.map(r => r[l] && r[l].sd), 0.975).toFixed(2)})  ${S[l].pairs} pairs`);
// the ratio sisters / unrelated, paired within each replicate
const ratio = reps.filter(r => r.sisters && r.unrelated && r.unrelated.sd > 0).map(r => r.sisters.sd / r.unrelated.sd);
console.log(`  sisters ÷ unrelated: ${(S.sisters.sd / S.unrelated.sd).toFixed(2)} (95% ${q(ratio, 0.025).toFixed(2)}–${q(ratio, 0.975).toFixed(2)})`);
console.log('\nbranch means of the rate (×):');
for (const br of brs) { const ds = D.filter(d => d.br === br); console.log(`  ${br.padEnd(18)} ×${Math.exp(mean(ds.map(d => d.lk))).toFixed(2)}  (${ds.length} daughters)`); }
fs.writeFileSync(path.join(__dirname, '..', 'raw', 'pairs', 'clock-relatedness.json'), JSON.stringify({ daughters: D, spreads: S }, null, 1));
