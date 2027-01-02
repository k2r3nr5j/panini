// How far do languages move? Real ancestor–descendant pairs (raw/pairs, the words of tools/extract-pairs.js)
// against simulated ones over the same spans, on inherited words: sounds different (edit distance ÷ length)
// and words unchanged. Starts: the same real ancestors, and invented languages. One lineage per run.
// Usage: node tools/pace-check.js [runs]
const fs = require('fs'), path = require('path');
const E = require('../src/engine.js'), D = require('../src/data.js'), Ph = require('../src/phonology.js'), { EDGES } = require('./edges.js');
const N = +process.argv[2] || 12, seg = f => Ph.parse(f).segs.map(Ph.phonemeKey), q = (a, p) => a.slice().sort((x, y) => x - y)[Math.floor((a.length - 1) * p)];
const lev = (a, b) => { const d = Array.from({ length: b.length + 1 }, (_, j) => j); for (let i = 1; i <= a.length; i++) { let p = d[0]; d[0] = i; for (let j = 1; j <= b.length; j++) { const t = d[j]; d[j] = Math.min(d[j] + 1, d[j - 1] + 1, p + (a[i - 1] === b[j - 1] ? 0 : 1)); p = t; } } return d[b.length]; };
const score = ps => { let d = 0, n = 0, u = 0; for (const [a, b] of ps) { const x = seg(a), y = seg(b); if (!x.length || !y.length) continue; const l = lev(x, y); d += l / Math.max(x.length, y.length); if (!l) u++; n++; } return [d / n, u / n]; };
const sim = (start, cfg, T) => { const R = E.simulate(Object.assign({ start, centuries: T, nMode: 'exactly', nLanguages: 1, lambda: 0, mu: 0, burstProb: 0 }, cfg)); const l = R.lineages[0], w0 = l.snaps[0].words, w = l.snaps[l.snaps.length - 1].words; return score(Object.keys(w0).filter(g => g[0] !== '~' && w[g] && w[g][1] === 'inherited').map(g => [w0[g][0], w[g][0]])); };
const ids = { lat: 'Latin', ang: 'English', grc: 'Ancient Greek', non: 'Old Norse', sga: 'Old Irish', vsn: 'Sanskrit' };
const show = (n, r) => console.log(`${n.padEnd(44)} sounds changed ${q(r.map(x => x[0]), .5).toFixed(2)} (${q(r.map(x => x[0]), .1).toFixed(2)}–${q(r.map(x => x[0]), .9).toFixed(2)})   words untouched ${(100 * q(r.map(x => x[1]), .5)).toFixed(0)}% (${(100 * q(r.map(x => x[1]), .1)).toFixed(0)}–${(100 * q(r.map(x => x[1]), .9)).toFixed(0)})`);
if (require.main === module) {
  for (const [id, table] of Object.entries(ids)) { let s; D.loadLanguage(id, (e, x) => { s = x; }); const T = 20; show(`${s.name} + 20 centuries, own table`, Array.from({ length: N }, (_, i) => sim(s, { seed: 'pc' + i, table }, T))); if (id === 'lat' || id === 'non') show(`${s.name} + 20 centuries, invented pattern`, Array.from({ length: N }, (_, i) => sim(s, { seed: 'pc' + i, table: 'synthetic' }, T))); }
  for (const [n, o] of [['invented', {}], ['invented, no family pace or branch spread', { fixedRates: true }], ['invented, no pull toward real languages', { statePull: 0 }], ['invented, Latin table', { table: 'Latin' }], ['invented, averaged table', { table: 'all' }]]) show(`${n}, 20 centuries`, Array.from({ length: N * 2 }, (_, i) => sim({ random: true }, Object.assign({ seed: 'pr' + i, table: 'synthetic' }, o), 20)));
}
module.exports = { score, lev, seg };
