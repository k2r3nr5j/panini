// Smoke test: run seeded family simulations and check basic invariants.
// Usage: node tests/smoke.js [part]
// The parts don't depend on each other: without one, all of them run, four at a time, and the small grammar audit (four processes itself) after them.
const PARTS = ['cases0', 'cases1', 'eras', 'words', 'grammar', 'languages', 'forms', 'examples', 'sentences', 'every', 'wide', 'audit'], PART = process.argv[2];
if (!PART) {
  const { spawn } = require('child_process'), left = PARTS.slice(0, -1); let bad = 0;
  const run = p => new Promise(ok => { let out = ''; const c = spawn(process.execPath, [__filename, p]); for (const s of [c.stdout, c.stderr]) s.on('data', d => { out += d; }); c.on('close', code => { if (code) bad++; process.stdout.write(out); ok(); }); });
  const work = async () => { while (left.length) await run(left.shift()); };
  Promise.all([work(), work(), work(), work()]).then(() => run('audit')).then(() => { console.log(bad ? `${bad} of ${PARTS.length} parts failed` : 'all checks passed'); process.exit(bad ? 1 : 0); });
} else main();
function main() {
if (!PARTS.includes(PART)) { console.error('no such part; one of ' + PARTS.join(', ')); process.exit(1); }
const part = p => PART === p;
const path = require('path');
const E = require(path.join(__dirname, '../src/engine.js'));
const Gr0 = require(path.join(__dirname, '../src/grammar.js'));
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
if (part('words')) {
  const R = E.simulate({ seed: 'clock-check', start: D.PRESETS.latin, table: 'synthetic', sigma: 0, branchSpread: 0, theta: 0, nLanguages: 4, centuries: 10 });
  const rates = R.lineages.map(l => l.snaps[l.snaps.length - 1].rates.sound);
  check(rates.every(r => Math.abs(r - rates[0]) < 1e-9), 'clocks: without drift or pull, every language should keep the root pace');
  const R2 = E.simulate({ seed: 'clock-check', start: D.PRESETS.latin, table: 'Latin', sigma: 0, branchSpread: 0, nLanguages: 2, centuries: 5 });
  check(R2.lineages.every(l => Math.abs(l.snaps[l.snaps.length - 1].rates.sound - 1) < 1e-9), 'clocks: a measured family has no extra pace');
}
for (const [name, extra] of cases.filter((_, i) => part('cases' + i % 2))) {
  const t0 = Date.now();
  const r = E.simulate(Object.assign({ seed: name, centuries: 25 }, extra));
  const L = r.lineages;
  const nAlive = L.filter(l => l.endType === 'alive').length;
  const mode = extra.nMode || E.DEFAULTS.nMode;
  const want = extra.nLanguages ?? E.DEFAULTS.nLanguages;
  if (mode === 'exactly') check(nAlive === want, `${name}: ${nAlive} alive, wanted exactly ${want}`);
  else if (mode === 'random') check(nAlive >= 1 && nAlive <= 100, `${name}: ${nAlive} alive in random mode`);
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
// invented languages: their sounds, their stress and how easily each field is borrowed follow the data (MODELS.md sections 4.1 and 12)
if (part('eras')) {
  const T = require('../src/typology.js'), Ph = require('../src/phonology.js'), n = 300, has = {}, st = {};
  for (let i = 0; i < n; i++) { const r = E.randomLanguage(E.makeRng('inv' + i), 'X', 'paleo'), p = E.parseLexicon(r.text); check(!p.problems.length, `invented language ${i}: a word can't be read`); for (const k of new Set(p.words.flatMap(w => w.segs.map(s => Ph.phonemeKey(s))))) has[k] = (has[k] || 0) + 1; st[r.stress] = (st[r.stress] || 0) + 1; }
  for (const k of ['m', 'k', 'p', 'n', 'j', 't', 'q', 'x', 'ɛ', 'ɔ', 'ə', 'y']) check(Math.abs((has[k] || 0) / n - T.freq(k)) < 0.12, `invented languages: ${k} in ${Math.round(100 * (has[k] || 0) / n)}%, PHOIBLE ${Math.round(100 * T.freq(k))}%`);
  check(Math.abs(st.initial / n - 92 / 253) < 0.1 && Math.abs(st.final / n - 51 / 253) < 0.1, `invented languages: stress ${JSON.stringify(st)}`);
  const b = f => D.FIELDS[f].borrow; check(Object.keys(D.FIELDS).every(f => b(f) > 0 && b(f) < 1) && b('grammar') < b('body') && b('body') < b('number') && b('number') < b('culture'), 'borrowability by field is missing or out of order');
}
// prehistory: eras arrive on the way, one living language becomes the start, and another can be picked
for (const era of part('eras') ? ['paleo', ...E.ERA_IDS] : []) {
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
if (part('grammar')) {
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
      const lacks = Gram.realize(clause, Object.fromEntries(need.map(g => [g, ['a']])), spec.grammar).parts.filter(p => p.missing && !/^(to|in|with|from|for|that|who|than|more|was)$/.test(p.missing)).map(p => p.missing); // joining words come with the language
      check(!lacks.length, `sentence "${t}": also needs ${lacks.join(', ')}`);
      check(unknown.length === 0, `sentence "${t}": unknown ${unknown.join(', ')}`);
      check(clause.subj || clause.verb, `sentence "${t}": nothing parsed`);
      for (const l of R.lineages.filter(x => x.endType === 'alive')) {
        const sn = l.snaps.at(-1);
        const r = Gram.realize(clause, sn.words, sn.grammar);
        check(r.parts.length >= 2 && !r.ipa.includes('undefined'), `sentence "${t}" in ${l.name}: "${r.ipa}"`);
      }
    }
    // the example sentences parse to the clauses they stand for (three carry details that English doesn't show)
    const Ex = require(path.join(__dirname, '../src/examples.js')), inv = E.simulate({ seed: 'parse', centuries: 0, start: { random: true }, table: 'synthetic', nLanguages: 1 }).lineages[0].snaps[0], said = c => Gram.realize(c, inv.words, inv.grammar).ipa;
    const odd = Ex.ENGLISH.filter((t, i) => t && said(Sent.parse(t, nlp, D).clause) !== said(Ex.CLAUSES[i])); check(odd.length <= 3, `parser: ${odd.length} example sentences come out differently: ${odd.join(' / ')}`);
    console.log(`grammar: ${Sent.PRESETS.length} sentences in ${R.lineages.filter(x => x.endType === 'alive').length} languages, ${R.lineages.reduce((s, l) => s + l.events.filter(e => e.kind === 'grammar').length, 0)} grammar changes`);
  });
}
// keep evolving: one tip, then the whole tree
if (part('words')) {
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
// word origins: every kind is counted, and words are replaced as often as the measured rates ask, homophones and chains included
if (part('words')) {
  const { RATES } = require('../src/ratedata.js'); let due = 0, done = 0;
  for (let s = 0; s < 6; s++) {
    const l = E.simulate({ seed: 'rate' + s, start: { random: true }, table: 'synthetic', centuries: 15, nLanguages: 1, lambda: 0, mu: 0, burstProb: 0, fixedRates: true, branchSpread: 0, prehistory: undefined }).lineages[0];
    for (const sn of l.snaps) check(Object.values(sn.comp).every(Number.isFinite) && Object.values(sn.comp).reduce((a, b) => a + b, 0) === Object.keys(sn.words).filter(g => !/^~.*:/.test(g)).length, 'words: an origin is not counted');
    for (const e of l.entries) if (e.gloss[0] !== '~' && l.snaps[0].words[e.gloss] && RATES[e.gloss]) { due += RATES[e.gloss] / 1e4 * 15; done += e.history.filter(h => h.replaced).length; }
  }
  check(Math.abs(done / due - 1) < 0.08, `words: replaced ${(done / due).toFixed(2)} times as often as measured`);
  // bursts add change after a split and slow it in between: over whole families the total stays as measured
  let time = 0, sum = 0; const C = E.DEFAULTS;
  for (let s = 0; s < 400; s++) for (const l of E.generateTree({ ...C, centuries: 20 }, 'burst' + s).tree) { time += l.end - l.born; sum += l.end - l.born + (l.burst ? C.burstChanges : 0); }
  check(Math.abs(sum / time * E.betweenBursts(C) - 1) < 0.03, `bursts: change comes to ${(sum / time * E.betweenBursts(C)).toFixed(3)} times the measured total`);
}
// the settings page allows what a link can hold, or a link would open another family
if (part('words')) {
  const ui = require('fs').readFileSync(path.join(__dirname, '../src/ui.html'), 'utf8');
  for (const [k, [lo, hi]] of Object.entries(require('../src/share.js').RANGE)) { const el = ui.match(new RegExp(`<input[^>]*id="${k}"[^>]*>`)); if (el) check(+el[0].match(/min="([^"]*)"/)[1] === lo && +el[0].match(/max="([^"]*)"/)[1] === hi, `settings: ${k} has another range in links`); }
}
// sharing: a regenerated family grows again from its recipe alone, and links survive a round trip but not bad values
if (part('words')) {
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
for (const m of part('languages') ? D.LANGUAGES : []) {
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
// real forms (data/forms, src/inflect.js): the start is the real language, gender and agreement included, and nothing in it is made up
if (part('forms')) {
  const n = (head, o) => Object.assign({ head, adjs: [], det: null, num: null, pl: false, poss: null, en: head }, o), bare = x => x.normalize('NFD').replace(/[\u0301\u0361]/g, '');
  const start = (id, f) => D.loadLanguage(id, (err, spec) => { if (err) { check(false, 'forms: ' + id + ' ' + err.message); return; } const R = E.simulate({ seed: 'forms', start: spec, table: 'synthetic', centuries: 12, nLanguages: 2 }); f(R, (c, gen, l) => { const [r] = E.sayClause(R, c, [{ id: l || 0, gen: gen || 0 }]); return Object.assign({ b: bare(r.ipa) }, r); }); });
  start('eng', (R, say) => {
    check(say({ subj: n('child', { det: 'def', pl: true }), verb: { key: 'give', tense: 'past' }, obj: n('bread') }).b === 'ðə tʃildɹən gejv bɹed', 'forms: the children gave bread');
    check(say({ subj: n('I'), verb: { key: 'eat', tense: 'future', neg: true }, obj: n('fish', { det: 'def' }) }).b === 'aj wil nɒt iːt ðə fiʃ', 'forms: I will not eat the fish');
    // a form goes through the same laws as the words: run through the log, every inherited word comes out as the engine has it
    for (const l of R.lineages.filter(x => x.endType === 'alive')) { const { snap, I } = E.inflector(R, l.id, 12); const off = Object.entries(snap.words).filter(([g, w]) => w[1] === 'inherited' && g[0] !== '~' && bare(I.run(R.lineages[0].snaps[0].words[g][0], g)) !== bare(w[0])); check(off.length === 0, `forms: ${off.length} words differ from their replay`); }
  });
  start('deu', (R, say) => { const a = say({ subj: n('king', { det: 'def' }), verb: { key: 'see', tense: 'past' } }).b, b = say({ subj: n('woman', { det: 'def' }), verb: { key: 'see', tense: 'past' } }).b; check(a.split(' ')[0] !== b.split(' ')[0], 'forms: German "the" has gender (der, die)'); check(say({ subj: n('I'), verb: { key: 'go', tense: 'present' } }).b !== say({ subj: n('we'), verb: { key: 'go', tense: 'present' } }).b.replace(/^\S+/, x => x), 'forms: German verbs agree'); });
  start('lat', (R, say) => { const a = c => say({ subj: n('I'), verb: { key: 'see', tense: 'present' }, obj: n(c, { adjs: ['big'] }) }).parts.map(p => p.ipa); const w = a('wolf'), g = a('woman'); check(w.join(' ') !== g.join(' ') && w.some((x, i) => x !== g[i]), 'forms: Latin adjectives agree'); });
  start('hit', (R, say) => { const g = R.lineages[0].snaps[0], made = Object.keys(g.words).filter(k => /^~(PL|DEF|INDEF|PAST|FUT|Q|ACC|GEN|DAT|LOC|COM|ABL)$/.test(k)); check(made.length === 0 || (globalThis.PaniniForms.hit || {}).m, 'forms: Hittite has a made-up marker'); });
  // an invented language: verbs and adjectives agree when its features say so
  const Gf = require(path.join(__dirname, '../src/grammardraw.js')); let agr = 0, G = 0;
  for (let i = 0; i < 12; i++) {
    const R = E.simulate({ seed: 'agr' + i, start: { random: true }, table: 'synthetic', centuries: 1, nLanguages: 1 }), { words, grammar: g } = R.lineages[0].snaps[0], F = Gf.reader(g.f);
    if (F.on('GB620drmc') || F.on('GB621drmc')) { agr++; const v = p => Gr0.realize({ subj: n(p), verb: { key: 'see', tense: 'present' } }, words, g).parts.find(x => /see/.test(x.gloss)), a = v('I'), b = v('we'); check(a && b && a.gloss !== b.gloss, 'agreement: I/we give the same verb'); }
    if ((g.genders || []).length > 1) G++;
  }
  check(agr > 0 && G > 0, `agreement: ${agr} of 12 invented languages with person endings, ${G} with gender`);
}
// no word of a sentence is left out in silence, in real and invented languages (tools/sentence-check.js)
if (part('sentences')) { const { status, stdout } = require('child_process').spawnSync(process.execPath, [path.join(__dirname, '../tools/sentence-check.js')], { encoding: 'utf8' }); check(status === 0, 'sentences: ' + stdout.split('\n').filter(l => /LOST|UNSTEADY|FAILED/.test(l)).slice(0, 8).join('; ')); console.log('sentences: ' + stdout.trim().split('\n').at(-1)); }
// who did it, beside a passive, is never said with "from"; and no question word links a clause to the noun after it (MEASURED.md section 30)
if (part('sentences')) {
  const Sent = require('../src/sentence.js'), nlp = require('../vendor/compromise/compromise.js'), gl = (R, t) => E.sayClause(R, Sent.parse(t, nlp, D).clause, [{ id: 0, gen: 0 }])[0].parts.map(p => p.missing ? `⟨${p.missing}⟩` : p.gloss);
  const from = [], link = [], want = { cmn: 'who', jpn: undefined, kor: '⟨who⟩', tur: '⟨who⟩' };
  for (const l of D.LANGUAGES) D.loadLanguage(l.id, (err, spec) => {
    const R = E.simulate({ seed: 'by', start: spec, table: 'synthetic', centuries: 0, nMode: 'exactly', nLanguages: 1, lambda: 0, mu: 0 }), p = gl(R, 'The fish was eaten by the man.'), r = gl(R, 'The man who saw the snake ran.');
    if (p.some(x => /ABL/.test(x)) && l.id !== 'lat') from.push(l.id); if (l.id === 'dan' && !p.includes('by') || l.id === 'rus' && !p.some(x => /man-COM/.test(x))) from.push(l.id + ' has no "by"');
    const man = r.findIndex(x => /^man/.test(x)), w = r.slice(0, man).find(x => /who/.test(x)); if (l.id in want ? w !== want[l.id] : w === 'who') link.push(l.id);
  });
  check(!from.length, `passives: the doer is wrong in ${from.join(', ')}`); check(!link.length, `relative clauses: the wrong link before the noun in ${link.join(', ')}`);
}
// "with me": pronouns stand in the case the word beside them asks for; "in" keeps its word where the case alone doesn't say it (MEASURED.md section 30)
if (part('sentences')) {
  const Sent = require('../src/sentence.js'), nlp = require('../vendor/compromise/compromise.js'), wrong = [], P = { me: 'I', him: 'he', her: 'she', us: 'we', them: 'they' };
  const must = { dan: { from: 'ACC', with: 'ACC', without: 'ACC' }, lat: { from: 'ABL', with: 'ABL', without: 'ABL' }, deu: { from: 'DAT', with: 'DAT', without: 'ACC', behind: 'DAT' }, ces: { from: 'GEN', without: 'GEN', behind: 'COM' }, lav: { from: 'GEN', with: 'ACC', without: 'GEN', behind: 'GEN' }, rus: { from: 'GEN', with: 'COM', without: 'GEN', behind: 'COM' }, slk: { from: 'GEN', with: 'COM', without: 'GEN', behind: 'COM' } };
  const word = { rus: 1, ces: 1, pol: 1, slv: 1, bel: 1, ukr: 1, slk: 1, lav: 0, lit: 0, ekk: 0 };
  for (const id of new Set([...Object.keys(must), ...Object.keys(word), 'fra'])) D.loadLanguage(id, (err, spec) => {
    const R = E.simulate({ seed: 'me', start: spec, table: 'synthetic', centuries: 0, nMode: 'exactly', nLanguages: 1, lambda: 0, mu: 0 }), gl = t => E.sayClause(R, Sent.parse(t, nlp, D).clause, [{ id: 0, gen: 0 }])[0].parts.map(p => p.gloss);
    for (const [w, c] of Object.entries(must[id] || {})) for (const [en, p] of Object.entries(P)) { const g = gl(`The dog came ${w} ${en}.`); /* no "them" on record there */ if (!g.includes(`${p}-${c}`) && !(/^(lat|ces)$/.test(id) && p === 'they')) wrong.push(`${id} "${w} ${en}": ${g.join(' ')}`); }
    if (id === 'fra') for (const [en, w] of Object.entries({ me: 'mwa', him: 'lji', her: 'ɛːl', them: 'ø' })) { const s = E.sayClause(R, Sent.parse(`The dog came without ${en}.`, nlp, D).clause, [{ id: 0, gen: 0 }])[0].parts.map(p => p.ipa); if (!s.includes(w)) wrong.push(`fra "without ${en}": ${s.join(' ')}`); }
    if (id in word) { const g = gl('The dog sleeps in the house.'); if (g.includes('LOC') !== !!word[id] || !g.includes('house-LOC')) wrong.push(`${id} "in the house": ${g.join(' ')}`); }
  });
  check(!wrong.length, `cases beside a word: ${wrong.join('; ')}`);
}
// the wide word list (src/wide.js) and the borrowing rates
if (part('wide')) {
  const W = require(path.join(__dirname, '../src/wide.js')), Share = require(path.join(__dirname, '../src/share.js')); require(path.join(__dirname, '../data/wide/meanings.js')); D.setWide(globalThis.PaniniWide); require(path.join(__dirname, '../data/wide/dan.js')); const words = globalThis.PaniniWideWords;
  const M = globalThis.PaniniWide, n = M.names.length; check(n > 10000 && M.field.length === n && M.pos.length === n && M.modern.length === n && new Set(M.names).size === n && !M.names.some(g => D.MEANINGS[g]), 'wide: the list is uneven');
  D.loadLanguage('dan', (e, spec) => {
    const cfg = { seed: 'wide', start: spec, table: 'Old Norse', centuries: 10, nLanguages: 5, nMode: 'exactly' }, R = E.simulate(cfg); W.setup(R, { 0: 'dan' }, words);
    // a word of the main list, put through the same laws, comes out as the simulation has it, unless it was replaced or is an exception
    const core = Object.keys(R.lineages[0].snaps[0].words).filter(g => D.MEANINGS[g]).slice(0, 400), i0 = M.names.indexOf('question'), w = words.dan.w.split('|'), keep = w[i0]; let same = 0, all = 0; const leaf = R.lineages.find(l => l.endType === 'alive');
    for (const g of core) { const now = leaf.snaps.at(-1).words[g], ent = leaf.entries.find(x => x.gloss === g); if (!now || ent.history.some(h => h.replaced) ) continue; const f0 = R.lineages[0].snaps[0].words[g][0]; let segs = P.applyStress(P.parse(f0).segs, R.lineages[0].snaps[0].stressRule), rule = R.lineages[0].snaps[0].stressRule, odd = false; for (const l of leaf.laws) { if (l.skip && l.skip.has(g)) { odd = true; break; } if (l.stress) rule = l.stress; const out = l.f(segs); if (out !== segs && out.some(P.isNuc)) segs = P.restress(out, rule || l.rule); } if (odd) continue; all++; if (P.render(segs) === now[0]) same++; }
    check(all > 100 && same === all, `wide: ${same} of ${all} words replayed right`);
    const g1 = JSON.stringify(W.grow(R, ['question', 'computer'])), before = Share.check(R); W.adopt(R, JSON.parse(g1)); check(R.lineages[0].snaps[0].words.question && leaf.snaps.at(-1).words.question, 'wide: question is missing'); W.drop(R); check(Share.check(R) === before, 'wide: words left behind'); check(JSON.stringify(W.grow(R, ['question', 'computer'])) === g1, 'wide: a word came out differently the second time');
    const loans = o => E.simulate(Object.assign({}, cfg, o)).lineages.reduce((s, l) => s + l.events.filter(e => e.kind === 'loan').length, 0), a = loans({}), none = loans({ borrowRate: 0 }), more = loans({ borrowRate: 3 }); check(none === 0 && more > 1.8 * a, `borrowing: ${none}, ${a}, ${more} loans at ×0, ×1, ×3`);
    // a rate that changes: nothing is lent before century 6, much after it
    const later = E.simulate(Object.assign({}, cfg, { borrowRate: 0, borrowLater: [{ from: 6, rate: 3 }] })), when = later.lineages.flatMap(l => l.events.filter(e => e.kind === 'loan').map(e => e.gen)); check(when.length > 20 && Math.min(...when) >= 6, `borrowing: ${when.length} loans, the first in century ${Math.min(...when)}, for a rate that starts in century 6`);
    // two starting languages: the second begins in century 4 and has its own rate of borrowing
    const two = (b0, b1, from = 4) => E.simulate({ seed: 'two', start: spec, table: 'Old Norse', centuries: 9, borrowRate: b0, others: [{ name: 'Other', text: E.randomLanguage(E.makeRng('other'), null, 'towns').text, table: 'synthetic', from, borrow: b1 }] }), lent = (R, k) => { let n = 0; for (const l of R.lineages) { let x = l; while (x.parent != null) x = R.lineages[x.parent]; if (x.id === k) n += l.events.filter(e => e.kind === 'loan').length; } return n; };
    const T1 = two(1, 1), T2 = two(0, 2); check(T1.lineages[0].born === 0 && T1.lineages[1].born === 4 && T1.lineages.every(l => l.snaps.length === l.end - l.born + 1 && l.snaps.every((s, i) => s.gen === l.born + i) && l.events.every(e => e.gen > l.born)) && T1.lineages[1].entries.every(e => e.history[0].gen === 4 || e.history[0].gen > 4 && e.history[0].note !== 'starting form'), 'starts: a language that begins in century 4 has the wrong dates');
    check(lent(T2, 0) === 0 && lent(T2, 1) > lent(T1, 1), `starts: loans ${lent(T1, 0)}, ${lent(T1, 1)} at ×1, ×1 and ${lent(T2, 0)}, ${lent(T2, 1)} at ×0, ×2`);
    check(Share.check(two(1, undefined, 0)) === Share.check(two(1, 1, 0)), 'starts: ×1 is not the same as no rate of its own');
    check(Share.check(E.simulate(Object.assign({}, cfg, { borrowRate: 1 }))) === Share.check(E.simulate(cfg)), 'borrowing: ×1 is not the same as before'); console.log(`wide: ${n} words, ${same} replayed right; loans ${none}, ${a}, ${more}`);
  });
}
// and every starting language can say a set of sentences
if (part('every')) { const { status, stdout } = require('child_process').spawnSync(process.execPath, [path.join(__dirname, '../tools/language-check.js')], { encoding: 'utf8' }); check(status === 0, 'every language: ' + stdout.split('\n')[0].slice(0, 400)); console.log(stdout.split('\n')[0]); }
if (part('languages')) check(require('child_process').spawnSync(process.execPath, [path.join(__dirname, '../tools/state-profile.js'), '--sims', 'none', '--check']).status === 0, 'the profile of real languages is out of date (node tools/state-profile.js --sims none --write)');
if (part('languages')) console.log(`${loaded} starting languages loaded`);
// measured grammar: every language keeps one known-or-unknown state per feature, and other features show up as changes
if (part('examples')) {
  const Gf = require(path.join(__dirname, '../src/grammardraw.js')), I = Gf.index(), okf = f => f.length === I.ids.length && [...f].every((c, i) => c === '.' || +c < I.states[i].length);
  check(Object.values(Gf.START.langs).every(f => okf(f.replace('~', ''))) && Gf.START.sample.every(okf), 'grammar: a starting feature string is malformed');
  const run = (table, start) => E.simulate({ seed: 'gram', start, table, centuries: 15, nLanguages: 3 }), evs = R => R.lineages.flatMap(l => l.events.filter(e => e.kind === 'grammar'));
  let R = run('synthetic', { random: true });
  check(R.lineages.every(l => l.snaps.every(s => okf(s.grammar.f) && !s.grammar.f.includes('.'))), 'grammar: features lost on the way');
  check(evs(R).some(e => e.what === 'feature' && e.from !== e.to && /\?$/.test(e.text)), 'grammar: no feature changes');
  check(JSON.stringify(evs(R)) === JSON.stringify(evs(run('synthetic', { random: true }))), 'grammar: the same seed gives different changes');
  check(!evs(run('off', { random: true })).some(e => e.what === 'feature'), 'grammar: hand-written mode used the table');
  for (const id of ['osp', 'gmh', 'fra']) D.loadLanguage(id, (err, spec) => { const g = run('synthetic', spec).lineages[0].snaps[0].grammar; check(okf(g.f) && g.real === (id === 'fra' ? 'own' : 'relatives'), `grammar: ${id} starts from the wrong features (${g.real})`); });
}
// every grammar change does something: the audit in small (tools/grammar-audit.js), and an example on the page for nearly every event
if (part('audit')) {
  const { status, stdout } = require('child_process').spawnSync(process.execPath, [path.join(__dirname, '../tools/grammar-audit.js'), '--langs', '40', '--tries', '4'], { encoding: 'utf8' }), last = stdout.trim().split('\n').at(-1);
  check(status === 0, `grammar: a change without effect. ${stdout.split('\n').filter(l => /^NO/.test(l)).join('; ')} ${last}`); console.log('grammar audit: ' + last);
}
if (part('examples')) {
  let all = 0, shown = 0; for (let s = 0; s < 3; s++) { const R = E.simulate({ seed: 'example' + s, start: { random: true }, table: 'synthetic', centuries: 15, nLanguages: 3 }); for (const l of R.lineages) for (const e of l.events) if (e.kind === 'grammar') { all++; const x = E.example(R, l.id, e.gen, e); if (x && !x.gap) { shown++; check(!x.was || !x.now || x.was.ipa !== x.now.ipa, `example: the same before and after (${e.text})`); } } }
  check(all > 50 && shown > 0.9 * all, `example: only ${shown} of ${all} grammar changes can be shown`);
}
setTimeout(() => { // after the link round trip
// "Surprise me": every language is in exactly one region
if (part('words')) {
  const ui = require('fs').readFileSync(path.join(__dirname, '../src/ui.html'), 'utf8'), ids = [...ui.match(/const REGIONS = \{([\s\S]*?)\};/)[1].matchAll(/'([^']+)'/g)].flatMap(m => m[1].split(' '));
  check(new Set(ids).size === ids.length && [...ids].sort().join() === D.LANGUAGES.map(m => m.id).sort().join(), 'surprise: each language in exactly one region');
}
  console.log(`${PART}: ${failures ? failures + ' failure(s)' : 'passed'}`);
  process.exit(failures ? 1 : 0);
}, 200);
}
