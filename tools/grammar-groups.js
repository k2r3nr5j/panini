// Which states of features that depend on each other occur together in real languages -> src/grammargroups.js.
// When one of them changes (a passive loses its ending), the rest must still make sense (it has a passive word, or no passive).
// Nothing here says which: a combination no real language shows gives way to the nearest ones that do, as often as families have them.
// Source: the curated Grambank features of Graff et al. 2025 (CC BY 4.0), as published. Every family counts once.
// Chosen here: which features are looked at together (GROUPS). The combinations and their shares are counted.
// Usage: node tools/grammar-groups.js          writes the table
//        node tools/grammar-groups.js --check  how often invented languages start with, or drift into, an unseen combination
const fs = require('fs'), path = require('path'), at = (...p) => path.join(__dirname, '..', ...p);
// About 4% of the table's values are miscoded (the noise fitted with it, docs/MEASURED.md section 23), so a combination one value away from a
// common one turns up without any language having it: "none of the three word orders" does in 3 of 2,301. A combination counts as real only
// if more families have it than that noise would give.
const NOISE = 0.04;
const real = share => { const all = Object.entries(share); return all.filter(([c, p]) => p > NOISE * all.reduce((s, [d, q]) => { let n = 0; for (let k = 0; k < c.length; k++) { if (c[k] === d[k]) continue; if (c[k] === '-' || d[k] === '-') return s; n++; } return n === 1 ? s + q : s; }, 0)); };
const GROUPS = {
  gender: ['GB551mC', 'GB051c', 'GB052c', 'GB053c', 'GB054c', 'GB192c', 'GB321c'],
  agreement: ['GB551mC', 'GB560drmcC', 'GB561drmc', 'GB567drm', 'GB568drm', 'GB569drmcC', 'GB198c'],
  order: ['GB131', 'GB132', 'GB133'],
  adpositions: ['GB563m', 'GB074c', 'GB075c'],
  particle: ['GB950m', 'GB262c', 'GB263c', 'GB264c'],
  questionVerb: ['GB949m', 'GB947mc', 'GB291c', 'GB286c', 'GB285cc', 'GB950m'],
  passive: ['GB555m', 'GB147c', 'GB302c'],
  evidence: ['GB595m', 'GB322c', 'GB323c'],
  number: ['GB945m', 'GB955drmc', 'GB951drmcC', 'GB952drmcC', 'GB953drmcC', 'GB954drmcC', 'GB990drmcC', 'GB991drmcC'],
  tense: ['GB557drm', 'GB558drm', 'GB559drm', 'GB777drm', 'GB083c', 'GB084c', 'GB500drm', 'GB501drm'],
  negation: ['GB107C', 'GB298', 'GB299'],
  person: ['GB625mC', 'GB620drmc', 'GB621drmc', 'GB622drmc', 'GB623drmc', 'GB624drmc'],
  possessor: ['GB590mC', 'GB430c', 'GB432c'],
  possessed: ['GB591mC', 'GB431c', 'GB433c'],
  relative: ['GB606m', 'GB329c', 'GB330c', 'GB327'],
  complement: ['GB510m', 'GB421c', 'GB422c'],
  classifier: ['GB552m', 'GB057c', 'GB038c', 'GB058C', 'GB059'],
  reflexive: ['GB850drm', 'GB852drmC', 'GB853drm'],
  article: ['GB550m', 'GB020c', 'GB021c', 'GB022c', 'GB023c'],
  size: ['GB701drm', 'GB702drmC', 'GB704drm'],
  case: ['GB480m', 'GB549drmc', 'GB553drmcC', 'GB887drmc', 'GB888drmcC', 'GB408', 'GB409', 'GB410'],
  owning: ['GB250', 'GB251m', 'GB252c', 'GB253c', 'GB254c', 'GB256'],
};
function build() {
  const { csv, RAW } = require('./grammar-features.js'), I = require('../src/grammardraw.js').index();
  const read = which => { const [h, ...z] = csv(RAW('gbi', 'repo', 'curated_data', 'GBI', which, which + '.csv')); return { h, rows: new Map(z.map(r => [r[h.indexOf('glottocode')], r])) }; };
  const S = read('statisticalGBI'), L = read('logicalGBI'), [lh, ...langs] = csv(RAW('gbi', 'repo', 'curated_data', 'GBI', 'statisticalGBI', 'cldf', 'languages.csv'));
  const fam = new Map(langs.map(l => [l[lh.indexOf('glottocode')], l[lh.indexOf('level1')] || l[lh.indexOf('glottocode')]]));
  const out = {};
  for (const [name, ids] of Object.entries(GROUPS)) {
    // GB133C is coded only where there are postpositions; the uncut GB133 of the same source says more
    const own = ids.map(id => I.at.has(id) ? id : I.ids.find(x => x.startsWith(id))), cols = ids.map((id, k) => [I.at.has(id) ? S : L, id, I.states[I.at.get(own[k])]]);
    const by = new Map(); let n = 0;
    for (const g of S.rows.keys()) {
      const v = cols.map(([T, id, states]) => { const r = T.rows.get(g), x = r ? r[T.h.indexOf(id)] : '?'; if (T.h.indexOf(id) < 0) throw new Error('no column ' + id); return x === 'NA' ? '-' : states.includes(x) ? String(states.indexOf(x)) : '?'; }).join('');
      if (v.includes('?')) continue; n++; const f = fam.get(g); if (!by.has(f)) by.set(f, []); by.get(f).push(v);
    }
    const share = {}; for (const v of by.values()) for (const x of v) share[x] = (share[x] || 0) + 1 / v.length / by.size;
    const kept = real(share); out[name] = { ids: own, seen: kept.sort((a, b) => b[1] - a[1]).map(([c, p]) => [c, +p.toPrecision(2)]) };
    console.log(name.padEnd(13), String(n).padStart(4), 'languages', String(by.size).padStart(3), 'families', String(out[name].seen.length).padStart(3), 'of', String(Object.keys(share).length).padStart(2), 'combinations kept, holding', Math.round(100 * kept.reduce((s, [, p]) => s + p, 0)) + '%:', out[name].seen.slice(0, 5).map(([c, p]) => `${c} ${Math.round(100 * p)}%`).join(', '));
  }
  fs.writeFileSync(at('src', 'grammargroups.js'), `// Panini — generated by tools/grammar-groups.js from the curated Grambank features of Graff et al. 2025 (CC BY 4.0). Do not edit by hand.
// Features that depend on each other, and the combinations of their states real languages show, with the share of families that have each.
// One character per feature: the index of its state; '-' where it doesn't apply.
const GRAMMAR_GROUPS = ${JSON.stringify(out)};\nif (typeof module !== 'undefined') module.exports = { GRAMMAR_GROUPS }; else window.PaniniGrammarGroups = { GRAMMAR_GROUPS };\n`);
  console.log(fs.statSync(at('src', 'grammargroups.js')).size, 'bytes');
}
function check() {
  const Gf = require('../src/grammardraw.js'), E = require('../src/engine.js'), rng = E.makeRng ? E.makeRng('groups') : Math.random, N = 300, C = 20; let raw = 0, mended = 0, late = 0, n = 0; const which = {}, count = f => { const u = Gf.unseen(f); for (const g of u) { const k = Object.keys(GROUPS)[Gf.GROUPS.indexOf(g)]; which[k] = (which[k] || 0) + 1; } return u.length > 0; };
  for (let i = 0; i < N; i++) { const seed = 'g' + i, plain = Gf.start(null, E.makeRng(seed), true); raw += Gf.unseen(plain).length > 0; let f = Gf.start(null, E.makeRng(seed)); mended += Gf.unseen(f).length > 0; for (let c = 0; c < C; c++) { f = Gf.step(f, 'synthetic#' + i, 1, rng).f; late += count(f); n++; } }
  console.log(`languages with an unseen combination: ${raw} of ${N} as drawn, ${mended} once mended; ${late} of ${n} centuries afterwards`, JSON.stringify(which));
}
if (require.main === module) (process.argv.includes('--check') ? check : build)();
module.exports = { GROUPS };
