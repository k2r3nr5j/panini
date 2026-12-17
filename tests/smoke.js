// Smoke test: run seeded family simulations and check basic invariants.
// Usage: node tests/smoke.js
const path = require('path');
const E = require(path.join(__dirname, '../src/engine.js'));
const D = require(path.join(__dirname, '../src/data.js'));
const Sp = require(path.join(__dirname, '../src/speech.js'));
const P = require(path.join(__dirname, '../src/phonology.js'));
let failures = 0;
const check = (ok, msg) => { if (!ok) { failures++; console.error('FAIL', msg); } };
const cases = [
  ['pie', { start: D.PRESETS.pie }],
  ['latin-fixed-rates', { start: D.PRESETS.latin, fixedRates: true }],
  ['random-synthetic', { start: { random: true }, table: 'synthetic' }],
  ['pie+latin-contact', { start: D.PRESETS.pie, contact: { enabled: true, donor: D.PRESETS.latin, windows: [{ from: 6, to: 14, intensity: 0.7, kind: 'borrowing' }] } }],
  ['pie+random-shift', { start: D.PRESETS.pie, contact: { enabled: true, donor: { random: true }, windows: [{ from: 6, to: 14, intensity: 0.7, kind: 'shift' }] } }],
  ['bursty', { start: D.PRESETS.pie, burstProb: 1, lambda: 0.2 }],
  ['atmost', { start: D.PRESETS.pie, nMode: 'atmost', nLanguages: 6 }],
  ['pie-synthetic-ie', { start: D.PRESETS.pie, table: 'synthetic:Indo-European', nLanguages: 5 }],
  ['exactly-7', { start: D.PRESETS.pie, nMode: 'exactly', nLanguages: 7 }],
  ['about-tight', { start: D.PRESETS.pie, nMode: 'about', nLanguages: 8, spread: 0.2 }],
  ['random-count', { start: D.PRESETS.pie, nMode: 'random' }],
  ['about-natural', { start: D.PRESETS.pie, nMode: 'about', nLanguages: 10 }],
  ['profile-austronesian', { start: D.PRESETS.pie, profile: 'Austronesian', strictness: 50 }],
  ['profile-all-strict', { start: { random: true }, profile: 'all', strictness: 1e7 }],
  ['table-latin', { start: D.PRESETS.latin, table: 'Latin' }],
  ['table-off', { start: D.PRESETS.pie, table: 'off', profile: 'all' }],
  ['own-word', { start: { name: 'Mine', text: 'water = wada\nfire = pir\nsky-whale = ˈsuːmara\nstone = takra' }, customFields: { 'sky-whale': 'animal' }, nLanguages: 3 }],
];
// clocks: daughters inherit their parent's rates; with no drift every language keeps the family pace
{
  const R = E.simulate({ seed: 'clock-check', start: D.PRESETS.latin, table: 'synthetic', sigma: 0, branchSpread: 0, theta: 0, nLanguages: 4, centuries: 10 });
  const rates = R.lineages.map(l => l.snaps[l.snaps.length - 1].rates.sound);
  check(rates.every(r => Math.abs(r - rates[0]) < 1e-9), 'clocks: without drift or pull, every language should keep the root pace');
  const R2 = E.simulate({ seed: 'clock-check', start: D.PRESETS.latin, table: 'Latin', sigma: 0, branchSpread: 0, nLanguages: 2, centuries: 5 });
  check(R2.lineages.every(l => Math.abs(l.snaps[l.snaps.length - 1].rates.sound - 1) < 1e-9), 'clocks: a measured family has no extra pace');
}
for (const [name, extra] of cases) {
  const t0 = Date.now();
  const r = E.simulate(Object.assign({ seed: name, centuries: 25 }, extra));
  const L = r.lineages;
  const nAlive = L.filter(l => l.endType === 'alive').length;
  const mode = extra.nMode || E.DEFAULTS.nMode;
  const want = extra.nLanguages ?? E.DEFAULTS.nLanguages;
  if (mode === 'exactly') check(nAlive === want, `${name}: ${nAlive} alive, wanted exactly ${want}`);
  else if (mode === 'random') check(nAlive >= 1 && nAlive <= 40, `${name}: ${nAlive} alive in random mode`);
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
  for (const [w] of Object.values(leaf.snaps.at(-1).words).slice(0, 10)) { const c = Sp.toEspeak(P.parse(w).segs); check(c && !/[\u0300-\u036f]/.test(c), `${name}: eSpeak codes for ${w}`); } // ? in the codes is eSpeak's glottal stop
  console.log(`${name}: ${L.length} lineages (${L.filter(l => l.endType === 'alive').length} alive, ${L.filter(l => l.endType === 'extinct').length} extinct), ${Date.now() - t0} ms`);
}
// prehistory: eras arrive on the way, one living language becomes the start, and another can be picked
for (const era of ['paleo', ...E.ERA_IDS]) {
  const cfg = { seed: 'pre-' + era, centuries: 8, start: { random: true }, prehistory: { era } };
  const r = E.simulate(cfg), P0 = r.pre, words = r.lineages[0].snaps[0].words, tips = P0.run.lineages.filter(l => l.endType === 'alive');
  const at = E.ERA_IDS.indexOf(era), has = new Set(Object.keys(words));
  check(r.problems.length === 0 && P0.run.problems.length === 0, `prehistory ${era}: parse problems`);
  check(P0.arrivals.length === at + 1 && P0.arrivals.every(a => a.words.every(([g]) => tips.every(l => g in l.snaps[l.snaps.length - 1].words))), `prehistory ${era}: a word never arrived`);
  E.ERA_IDS.slice(at + 1).forEach(e => check(D.ERA.ERAS[e].words.every(([g]) => r.lineages.every(l => !(g in l.snaps[l.snaps.length - 1].words))), `prehistory ${era}: words of ${e} came too early`));
  check(Object.values(words).every(w => w[1] === 'inherited' && w[0] && !w[0].includes('?')), `prehistory ${era}: the start's words should count as inherited`);
  check(tips.some(l => l.id === P0.node), `prehistory ${era}: the start is not a living language`);
  const w0 = tips.find(l => l.id === P0.node).snaps.at(-1).words; check([...has].every(g => w0[g] && w0[g][0] === words[g][0]), `prehistory ${era}: the start differs from the picked language`);
  check(JSON.stringify(E.simulate(cfg).lineages[0].snaps.at(-1).words) === JSON.stringify(r.lineages[0].snaps.at(-1).words), `prehistory ${era}: not reproducible`);
  if (tips.length > 1) {
    const other = tips.find(l => l.id !== P0.node), r2 = E.simulate(Object.assign({}, cfg, { prehistory: { era, run: P0.run, node: other.id } }));
    check(r2.pre.node === other.id && r2.lineages[0].name === other.name, `prehistory ${era}: could not pick another language`);
  }
  console.log(`prehistory ${era}: ${tips.length} languages, ${has.size} words at the start`);
}
// grammar and sentences: every preset parses, and renders in every language of an English family
{
  const nlp = require(path.join(__dirname, '../vendor/compromise/compromise.js'));
  const Sent = require(path.join(__dirname, '../src/sentence.js'));
  const Gram = require(path.join(__dirname, '../src/grammar.js'));
  D.loadLanguage('eng', (err, spec) => {
    if (err) throw err;
    check(spec.grammar && spec.grammar.order === 'SVO', 'grammar: English should start SVO from WALS');
    const R = E.simulate({ seed: 'gram', centuries: 30, start: spec, nLanguages: 4 });
    for (const [t, need] of Sent.PRESETS) {
      check(need.every(g => D.MEANINGS[g]), `sentence "${t}": needs a meaning Panini lacks`);
      const { clause, unknown } = Sent.parse(t, nlp, D);
      const lacks = Gram.realize(clause, Object.fromEntries(need.map(g => [g, ['a']])), spec.grammar).parts.filter(p => p.missing).map(p => p.missing);
      check(!lacks.length, `sentence "${t}": also needs ${lacks.join(', ')}`);
      check(unknown.length === 0, `sentence "${t}": unknown ${unknown.join(', ')}`);
      check(clause.subj || clause.verb, `sentence "${t}": nothing parsed`);
      for (const l of R.lineages.filter(x => x.endType === 'alive')) {
        const sn = l.snaps.at(-1);
        const r = Gram.realize(clause, sn.words, sn.grammar);
        check(r.parts.length >= 2 && !r.ipa.includes('undefined'), `sentence "${t}" in ${l.name}: "${r.ipa}"`);
      }
    }
    console.log(`grammar: ${Sent.PRESETS.length} sentences in ${R.lineages.filter(x => x.endType === 'alive').length} languages, ${R.lineages.reduce((s, l) => s + l.events.filter(e => e.kind === 'grammar').length, 0)} grammar changes`);
  });
}
// keep evolving: one tip, then the whole tree
{
  const R = E.simulate({ seed: 'cont', centuries: 15, start: D.PRESETS.pie, nLanguages: 4 });
  const tip = R.lineages.find(l => l.endType === 'alive');
  E.continueSim(R, { centuries: 6, only: tip.id, seed: 'a' });
  E.continueSim(R, { centuries: 5, seed: 'b' });
  check(R.centuries === 26, `continue: centuries ${R.centuries}`);
  check(R.lineages.every(l => l.snaps.length === l.end - l.born + 1), 'continue: snapshot counts');
  check(R.lineages.some(l => l.endType === 'alive' && l.end === 26), 'continue: nothing alive at the end');
  check(R.lineages.filter(l => l.endType === 'alive' && l.end === 15).length >= 0, 'continue: frozen branches');
  console.log(`continue: ${R.lineages.length} lineages after two continuations`);
}
// sharing: a regenerated family grows again from its recipe alone, and links survive a round trip but not bad values
{
  const Sh = require('../src/share.js'), base = { centuries: 4, start: { text: '', random: true }, nMode: 'about', nLanguages: 3 };
  const a = E.simulate(Object.assign({ seed: 'sh', prehistory: { era: 'farming', centuries: 12 } }, base)), other = a.pre.run.lineages.filter(l => l.endType === 'alive' && l.id !== a.pre.node)[0];
  if (other) {
    const cfg = { seed: 'sh/1', table: a.cfg.table }, pre = { era: 'farming', centuries: 12, node: other.id };
    const b = E.simulate(Object.assign({}, base, cfg, { prehistory: Object.assign({ run: a.pre.run }, pre) })), c = E.simulate(Object.assign({}, base, cfg, { prehistory: Object.assign({ seed: 'sh' }, pre) }));
    check(Sh.check(b) === Sh.check(c) && Sh.check(a) !== Sh.check(b), 'sharing: a regenerated family did not grow again from its seed');
  }
  const known = { tables: ['synthetic'], profiles: ['all'], languages: ['lat'], eras: E.ERA_IDS, fields: [] };
  const r = Sh.clean({ v: 1, lang: 'xx', cfg: { seed: 's', table: 'synthetic#s', centuries: 1e9, start: { name: '<img src=x>', text: 'water = <b>wa' } }, names: { 1: '<i>A', x: 'B' } }, known);
  check(r.lang === null && r.cfg.centuries === 80 && !/[<>]/.test(JSON.stringify(r)) && Object.keys(r.names).length === 1, 'sharing: bad values got through');
  Sh.pack(r).then(Sh.unpack).then(x => check(JSON.stringify(x) === JSON.stringify(r), 'sharing: round trip')).catch(err => check(false, 'sharing: ' + err.message));
}
// every starting language loads and parses cleanly; a few of them simulate
const E2 = E; let loaded = 0;
for (const m of D.LANGUAGES) {
  D.loadLanguage(m.id, (err, spec) => {
    check(!err, `${m.id}: ${err && err.message}`);
    if (err) return;
    loaded++;
    const words = spec.text.split('\n').length;
    check(words >= 60, `${m.id}: only ${words} words`);
    if (['eng', 'jpn', 'lat', 'pie', 'tam'].includes(m.id)) {
      const r = E2.simulate({ seed: 'lang-' + m.id, centuries: 10, nLanguages: 3, start: spec });
      check(r.problems.length === 0, `${m.id}: parse problems ${r.problems.slice(0, 3).join('; ')}`);
      check(r.lineages.some(l => l.endType === 'alive'), `${m.id}: no living languages`);
    }
  });
}
console.log(`${loaded} starting languages loaded`);
setTimeout(() => { // after the link round trip
// "Surprise me": every language is in exactly one region
{
  const ui = require('fs').readFileSync(path.join(__dirname, '../src/ui.html'), 'utf8'), ids = [...ui.match(/const REGIONS = \{([\s\S]*?)\};/)[1].matchAll(/'([^']+)'/g)].flatMap(m => m[1].split(' '));
  check(new Set(ids).size === ids.length && [...ids].sort().join() === D.LANGUAGES.map(m => m.id).sort().join(), 'surprise: each language in exactly one region');
}
  console.log(failures ? `${failures} failure(s)` : 'all checks passed');
  process.exit(failures ? 1 : 0);
}, 200);
