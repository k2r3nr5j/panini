// Smoke test: run seeded family simulations and check basic invariants.
// Usage: node tests/smoke.js
const path = require('path');
const E = require(path.join(__dirname, '../src/engine.js'));
const D = require(path.join(__dirname, '../src/data.js'));
const S = require(path.join(__dirname, '../src/synth.js'));
const P = require(path.join(__dirname, '../src/phonology.js'));
let failures = 0;
const check = (ok, msg) => { if (!ok) { failures++; console.error('FAIL', msg); } };
const cases = [
  ['pie', { start: D.PRESETS.pie }],
  ['latin-fixed-rates', { start: D.PRESETS.latin, fixedRates: true }],
  ['random-bm', { start: { random: true }, theta: 0 }],
  ['pie+latin-contact', { start: D.PRESETS.pie, contact: { enabled: true, donor: D.PRESETS.latin, windows: [{ from: 6, to: 14, intensity: 0.7, kind: 'borrowing' }] } }],
  ['pie+random-shift', { start: D.PRESETS.pie, contact: { enabled: true, donor: { random: true }, windows: [{ from: 6, to: 14, intensity: 0.7, kind: 'shift' }] } }],
  ['bursty', { start: D.PRESETS.pie, burstProb: 1, lambda: 0.2 }],
  ['atmost', { start: D.PRESETS.pie, nMode: 'atmost', nLanguages: 6 }],
  ['autocorrelated', { start: D.PRESETS.pie, rho: 1, nLanguages: 5 }],
  ['exactly-7', { start: D.PRESETS.pie, nMode: 'exactly', nLanguages: 7 }],
  ['about-tight', { start: D.PRESETS.pie, nMode: 'about', nLanguages: 8, spread: 0.2 }],
  ['own-word', { start: { name: 'Mine', text: 'water = wada\nfire = pir\nsky-whale = ˈsuːmara\nstone = takra' }, customFields: { 'sky-whale': 'animal' }, nLanguages: 3 }],
];
for (const [name, extra] of cases) {
  const t0 = Date.now();
  const r = E.simulate(Object.assign({ seed: name, centuries: 25 }, extra));
  const L = r.lineages;
  const nAlive = L.filter(l => l.endType === 'alive').length;
  const mode = extra.nMode || E.DEFAULTS.nMode;
  if (mode === 'exactly') check(nAlive === extra.nLanguages, `${name}: ${nAlive} alive, wanted exactly ${extra.nLanguages}`);
  else if (mode === 'atmost') check(nAlive <= extra.nLanguages, `${name}: ${nAlive} alive, cap ${extra.nLanguages}`);
  else check(nAlive >= 1 && r.tree.lambdaUsed > 0, `${name}: about-mode tree missing`);
  if (name === 'own-word') check(L.every(l => l.entries.some(e => e.gloss === 'sky-whale') || l.endType !== 'alive'), `${name}: custom word lost`);
  check(r.problems.length === 0, `${name}: parse problems ${r.problems.join('; ')}`);
  check(L.some(l => l.endType === 'alive'), `${name}: no living languages`);
  for (const l of L) {
    check(l.snaps.length === l.end - l.born + 1, `${name}: ${l.name} has ${l.snaps.length} snapshots for ${l.born}..${l.end}`);
    if (l.parent != null) check(L[l.parent].end === l.born, `${name}: ${l.name} born ${l.born} but parent ended ${L[l.parent].end}`);
    for (const [g, w] of Object.entries(l.snaps[l.snaps.length - 1].words)) check(w[0] && !w[0].includes('?'), `${name}: ${l.name} '${g}' rendered as "${w[0]}"`);
  }
  if (extra.fixedRates) check(L.every(l => l.snaps.every(s => Math.abs(s.rates.sound - Math.exp(0)) < 1e-9 || s.rates.sound === L[0].snaps[0].rates.sound)), `${name}: fixed rates drifted`);
  if (extra.contact) check(L.some(l => l.events.some(e => e.kind === 'loan' || e.contact)), `${name}: no contact effects`);
  if (extra.burstProb === 1 && L.length > 1) check(L.filter(l => l.parent != null).every(l => l.burst), `${name}: bursts missing`);
  const leaf = L.find(l => l.endType === 'alive');
  for (const [w] of Object.values(leaf.snaps.at(-1).words).slice(0, 10)) check(S.synthesize(P.parse(w).segs).samples.every(Number.isFinite), `${name}: audio for ${w}`);
  console.log(`${name}: ${L.length} lineages (${L.filter(l => l.endType === 'alive').length} alive, ${L.filter(l => l.endType === 'extinct').length} extinct), ${Date.now() - t0} ms`);
}
console.log(failures ? `${failures} failure(s)` : 'all checks passed');
process.exit(failures ? 1 : 0);
