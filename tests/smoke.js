// Smoke test: run a few seeded simulations and check basic invariants.
// Usage: node tests/smoke.js
const path = require('path');
const E = require(path.join(__dirname, '../src/engine.js'));
const D = require(path.join(__dirname, '../src/data.js'));
const S = require(path.join(__dirname, '../src/synth.js'));
let failures = 0;
const check = (ok, msg) => { if (!ok) { failures++; console.error('FAIL', msg); } };
const cases = [
  ['pie-alone', D.PRESETS.pie, null, 'borrowing'],
  ['latin-alone', D.PRESETS.latin, null, 'borrowing'],
  ['pie+latin', D.PRESETS.pie, D.PRESETS.latin, 'borrowing'],
  ['pie+random-shift', D.PRESETS.pie, { random: true }, 'shift'],
  ['random+random', { random: true }, { random: true }, 'shift'],
];
for (const [name, start, donor, kind] of cases) {
  const r = E.simulate({ seed: name, centuries: 25, rate: 1.5, irregularity: 0.03, lexRate: 0.01, start,
    contact: { enabled: !!donor, donor, evolves: true, windows: [{ from: 6, to: 14, intensity: 0.7, kind }] } });
  check(r.target.snapshots.length === 26, `${name}: snapshot count`);
  check(r.target.problems.length === 0, `${name}: parse problems ${r.target.problems.join('; ')}`);
  for (const e of r.target.entries) {
    const last = e.history[e.history.length - 1].ipa;
    check(last && !last.includes('?'), `${name}: ${e.gloss} rendered as "${last}"`);
  }
  const sounds = r.target.events.filter(e => e.kind === 'sound').length;
  check(sounds > 10, `${name}: only ${sounds} sound changes`);
  if (donor) check(r.target.events.some(e => e.kind === 'loan' || e.contact), `${name}: no contact effects`);
  const words = Object.values(r.target.snapshots.at(-1).words).slice(0, 15);
  for (const w of words) { const s = S.synthesize(require('../src/phonology.js').parse(w.ipa).segs).samples; check(s.every(Number.isFinite), `${name}: audio for ${w.ipa}`); }
  console.log(`${name}: ${sounds} sound changes, final composition ${JSON.stringify(r.target.snapshots.at(-1).comp)}`);
}
console.log(failures ? `${failures} failure(s)` : 'all checks passed');
process.exit(failures ? 1 : 0);
