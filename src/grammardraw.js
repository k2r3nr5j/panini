// Panini — grammar change drawn from the measured table (src/grammartable.js, docs/MEASURED.md section 23), as sound change is
// from its own (src/tablechange.js, whose random draws are reused here).
//
// A cell is a feature in a state: its hazard h (chance per century of leaving the state) and the states it goes to (o).
// An invented family has h = h_base · e^(σz), one z per cell, and outcomes Dirichlet(α · base shares); its overall pace is the
// lineage's sound clock, which grammar shares (the shared branch rate). A linked feature's state speeds a change up or slows it.
// A language's features are a string, one character per feature: the index of its state, '.' unknown (never changes, never shown).
const _r = typeof require !== 'undefined';
const Tc = _r ? require('./tablechange.js') : window.PaniniTableChange;
const table = () => _r ? require('./grammartable.js').GRAMMAR_TABLE : (window.PaniniGrammarTable || {}).GRAMMAR_TABLE;
const GROUPS = Object.values((_r ? require('./grammargroups.js') : window.PaniniGrammarGroups).GRAMMAR_GROUPS);
const START = _r ? require('./grammarstart.js').GRAMMAR_START : (window.PaniniGrammarStart || {}).GRAMMAR_START;
const parse = (set, fam) => { const m = /^synthetic(?::([^#]+))?(?:#(.*))?$/.exec(fam); return m && { base: m[1] && set.families[m[1]] ? m[1] : set.base, seed: m[2] || '' }; };
function cell(src, fam, feature, state) {
  const set = table()[src], k = feature + '|' + state, m = parse(set, fam), F = set.families[m ? m.base : fam] || set.families[set.base], b = F.cells[k] || set.families[set.base].cells[k];
  if (!m || !b) return b || null;
  const sp = set.synth[m.base] || set.synth[set.base], rng = Tc.rngFrom([m.seed, m.base, k].join('|')), g = b.o.map(([, p]) => Tc.gammaDraw(rng, p * sp.alpha)), t = g.reduce((x, y) => x + y, 0) || 1;
  return { h: b.h * Math.exp(sp.sigma * Tc.gauss(rng)), o: b.o.map(([s], i) => [s, g[i] / t]), synthetic: m.base };
}
const pace = (src, fam) => { const set = table()[src], m = parse(set, fam); return m ? (set.synth[m.base] || set.synth[set.base]).tau * Tc.gauss(Tc.rngFrom(m.seed + '|pace')) : 0; };

// the grammar family that goes with a sound change table
const BRANCH = { Latin: 'Romance', 'Old Spanish': 'Romance', 'Old Galician-Portuguese': 'Romance', 'Old Norse': 'Germanic', English: 'Germanic', 'Middle High German': 'Germanic', 'Proto-Germanic': 'Germanic', 'Proto-West Germanic': 'Germanic',
  Sanskrit: 'Indo-Aryan', Prakrit: 'Indo-Aryan', 'Old Irish': 'Celtic', 'Middle Irish': 'Celtic', 'Middle Welsh': 'Celtic', 'Proto-Celtic': 'Celtic', 'Old East Slavic': 'Balto-Slavic', 'Old Polish': 'Balto-Slavic', 'Old Czech': 'Balto-Slavic', 'Proto-Slavic': 'Balto-Slavic',
  'Proto-Iranian': 'Iranian', 'Ancient Greek': 'Indo-European', 'Old Armenian': 'Indo-European', 'Indo-European': 'Indo-European', 'Proto-Turkic': 'Turkic', 'Old Anatolian Turkish': 'Turkic', 'Proto-Finnic': 'Uralic', 'Proto-Sami': 'Uralic', 'Proto-Samoyedic': 'Uralic', 'Proto-Permic': 'Uralic',
  'Proto-Malayo-Polynesian': 'Austronesian', 'Old Javanese': 'Austronesian', all: 'all' };
const familyFor = (soundTable, seed) => /^synthetic/.test(soundTable || '') ? (/#/.test(soundTable) ? soundTable : `${soundTable}#${seed}`) : BRANCH[soundTable] || `synthetic#${seed}`;

// everything a century needs, compiled once per family pattern
const MODELS = new Map(); let IX = null;
function index() {
  if (IX && IX.t === table()) return IX;
  const t = table(); if (!t) return null;
  const G = t.gbi, ids = Object.keys(G.features), at = new Map(ids.map((id, i) => [id, i])), states = ids.map(() => []);
  for (const k of Object.keys(G.families[G.base].cells)) { const j = k.indexOf('|'); states[at.get(k.slice(0, j))].push(k.slice(j + 1)); }
  const share = ids.map((_, i) => { const v = START.sample.map(r => r[i]).filter(x => x !== '.'); return v.length ? v.filter(x => x !== '0').length / v.length : 0.5; });
  const links = ids.map(() => []); for (const l of G.links) { const a = at.get(l.a), b = at.get(l.b); links[a].push([b, l.d[0], l.d[1]]); links[b].push([a, l.d[2], l.d[3]]); }
  MODELS.clear(); return IX = { t, G, ids, at, states, share, links, when: ids.map(id => (G.when[id] || []).map(x => at.get(x))) };
}
function model(fam) { const I = index(); if (!MODELS.has(fam)) { if (MODELS.size > 40) MODELS.clear(); MODELS.set(fam, I.ids.map((id, i) => I.states[i].map(s => { const c = cell('gbi', fam, id, s); return { h: c.h, o: c.o.map(([t, p]) => [I.states[i].indexOf(t), p]) }; }))); } return MODELS.get(fam); }
// does the feature apply (are there articles at all, for "are there prenominal articles")? Its own condition must apply too
const applies = (f, i) => index().when[i].every(j => f[j] !== '0' && applies(f, j));
// a feature's state as it counts: '-' where it doesn't apply. Verb-final order is coded only where there are postpositions, but counts anyway.
const RAW = 'GB133C';
const state = (f, i) => f[i] === '.' ? '.' : index().ids[i] !== RAW && !applies(f, i) ? '-' : f[i];

// ---------- features that depend on each other ----------
// A combination no real language has (a passive with neither an ending nor a word) gives way to one of the nearest that some do have,
// drawn by how many families have it (src/grammargroups.js). `keep`: features that have just changed, which stay as they are.
const fits = (seen, now) => { for (let k = 0; k < now.length; k++) if (now[k] !== '.' && seen[k] !== now[k]) return false; return true; };
const at = g => g.at || (g.at = g.ids.map(id => index().at.get(id)));
const unseen = f => GROUPS.filter(g => { const now = at(g).map(i => state(f, i)); return !g.seen.some(([c]) => fits(c, now)); });
// the seen combinations closest to `now`, as [new string, share], or null. live: features that must still apply afterwards
function nearest(g, ix, now, f, keep, live) {
  let best = 1e9, near = [];
  for (const [c, p] of g.seen) {
    const out = f.split(''); let d = 0;
    for (let k = 0; k < now.length; k++) {
      if (now[k] === '.' || c[k] === '-' || out[ix[k]] === c[k]) continue;
      if (now[k] !== '-') { if (keep.has(ix[k])) { d = 1e9; break; } d++; } // what doesn't apply yet comes free: the change that makes it apply is counted
      out[ix[k]] = c[k];
    }
    if (d > best || d >= 1e9) continue;
    const to = out.join(''); if (!fits(c, ix.map(i => state(to, i))) || live.some(i => state(to, i) === '-')) continue; // it would say something else after all, because of a feature outside this group
    if (d < best) { best = d; near = []; } near.push([to, p]);
  }
  return near.length ? near : null;
}
function mend(f, keep, rng) {
  for (let pass = 0; pass < 6; pass++) {
    const bad = unseen(f); if (!bad.length) break;
    for (const g of bad) {
      const ix = at(g), now = ix.map(i => state(f, i)), live = [...keep].filter(i => state(f, i) !== '-');
      // the change that has just happened must still mean something afterwards: gaining "that" after its clause can't take "that" away
      const near = nearest(g, ix, now, f, keep, live) || nearest(g, ix, now, f, keep, []);
      if (!near) continue;
      let x = rng() * near.reduce((s, [, p]) => s + p, 0), to = near[near.length - 1][0]; for (const [c, p] of near) { x -= p; if (x <= 0) { to = c; break; } }
      f = to;
    }
  }
  return f;
}

// What follows from features that have just changed (`was` -> `f`): features that start to apply are drawn from how common each state is,
// and combinations no language has are mended. Returns the new string, `changes` [{ id, i, from, to }], and `touched`: every feature whose
// state counts differently now, those that start or stop applying included.
function settle(was, f, rng) {
  const I = index(), keep = new Set(); for (let i = 0; i < I.ids.length; i++) if (was[i] !== f[i]) keep.add(i);
  const fresh = () => { const out = f.split(''); for (let i = 0; i < I.ids.length; i++) if (!drawn.has(i) && was[i] !== '.' && I.when[i].length && !applies(was, i) && applies(f, i)) { drawn.add(i); out[i] = rng() < I.share[i] ? '1' : '0'; } f = out.join(''); }, drawn = new Set();
  fresh(); f = mend(f, keep, rng); fresh(); f = mend(f, keep, rng);
  const changes = [], touched = new Set();
  for (let i = 0; i < I.ids.length; i++) { const a = state(was, i), b = state(f, i); if (a === b) continue; touched.add(I.ids[i]); if (a !== '-' && b !== '-') changes.push({ id: I.ids[i], i, from: +a, to: +b, follows: !keep.has(i) }); }
  return { f, changes, touched };
}
// One century: which features leave their state, and what follows from it.
function step(f, fam, rate, rng) {
  const I = index(), M = model(fam), was = f, out = f.split('');
  for (let i = 0; i < I.ids.length; i++) {
    if (was[i] === '.' || !applies(was, i)) continue;
    const s = +was[i], c = M[i][s]; let m = 0;
    for (const [j, d0, d1] of I.links[i]) if (was[j] !== '.') m += (s === 0 ? d0 : d1) * ((was[j] === '0' ? 0 : 1) - I.share[j]);
    if (rng() >= 1 - Math.exp(-c.h * rate * Math.exp(m))) continue;
    let x = rng(), to = c.o[c.o.length - 1][0]; for (const [t, p] of c.o) { x -= p; if (x <= 0) { to = t; break; } }
    out[i] = String(to);
  }
  return out.join('') === was ? { f: was, changes: [], touched: new Set() } : settle(was, out.join(''), rng);
}
// What a language's features say. get: the state's name, or null where it is unknown or doesn't apply; raw: the state's index as stored.
const READ = new Map();
function reader(f) {
  if (READ.has(f)) return READ.get(f);
  const I = f ? index() : null, get = id => { const i = I ? I.at.get(id) : null; if (i == null) return null; const s = state(f, i); return s === '.' || s === '-' ? null : I.states[i][+s]; };
  const r = { get, on: id => get(id) === '1', off: id => get(id) === '0', raw: id => { const i = I ? I.at.get(id) : null; return i == null ? '.' : f[i]; } };
  if (READ.size > 400) READ.clear(); if (I) READ.set(f, r); return r; // without the table (still loading), nothing is known
}
// the features a starting language has: its own, or for an invented one a real language's from the balanced sample
function start(langId, rng, plain) { // plain: without mending, for tools/grammar-groups.js
  const I = index(); if (!I) return null;
  if (langId) { const s = START.langs[langId]; return s ? s.replace('~', '') : '.'.repeat(I.ids.length); }
  const pick = () => START.sample[Math.floor(rng() * START.sample.length)], r = pick().split('');
  for (let i = 0; i < r.length; i++) for (let t = 0; r[i] === '.' && t < 50; t++) r[i] = pick()[i]; // gaps from other languages of the sample
  return plain ? r.join('') : mend(r.join(''), new Set(), rng); // two halves from different languages may not go together
}
// which word a new marker grows from: { word: chance }. An invented family leans its own way, Dirichlet(α · shares) as for any outcome.
function sources(k, fam) {
  const base = table().markers.sources[k], m = parse(table().gbi, fam || ''); if (!base || !m) return base;
  const a = table().gbi.synth[m.base].alpha, rng = Tc.rngFrom([m.seed, 'source', k].join('|')), g = base.map(([, p]) => Tc.gammaDraw(rng, p * a)), t = g.reduce((x, y) => x + y, 0) || 1; return base.map(([w], i) => [w, g[i] / t]);
}
// the chance that a job no case ending does is done by a word; otherwise nothing marks it. get: a feature's state, if known
function wordChance(k, get) { const w = table().markers.word[k]; if (!w) return 1; const v = w.on && get(w.on); return v === '1' ? w.yes : v === '0' ? w.no : w.any; }
// how the page words a feature and its states
// the published question, without the conditions it applies under (a change is only shown while they hold)
const question = id => index().G.features[id].replace(/ \((?:excluding|conditioned|adnominal|defined|including|i\.e\.|in addition)[^)]*\)/g, '').replace(/,? if [^?]*\?/, '?').replace(/^If [^,]*, (is|are) /, (_, v) => v[0].toUpperCase() + v.slice(1) + ' ').replace(/ at all\?/, '?').replace(/ \((?:1|2)\)/g, '');
const answer = (id, s) => { const I = index(), v = I.states[I.at.get(id)]; return v.join() === '0,1' ? ['no', 'yes'][s] : v.join() === '1,2' ? ({ GB024e: ['number first', 'noun first'], GB065e: ['possessor first', 'possessed first'], GB130e: ['subject first', 'verb first'], GB203e: ['‘all’ first', 'noun first'], GB556EO: ['on the verb', 'a separate word'] }[id] || ['1', '2'])[s] : v[s]; };
const API = { cell, pace, data: table, index, familyFor, step, settle, mend, unseen, GROUPS, state, reader, start, applies, sources, wordChance, question, answer, START };
if (typeof module !== 'undefined') module.exports = API; else window.PaniniGrammarDraw = API;
