// Panini — simulation engine.
// One step is one century. Each century:
//   1. regular sound changes are drawn from the measured change table (src/tablechange.js; an
//      invented family pattern for unmeasured languages), plus a share of hand-written catalog
//      changes, each checked against the profile of real languages, and applied to the whole lexicon;
//   2. some words are replaced (by borrowing, a meaning shift, a compound or a new coinage);
//   3. if a contact language is active, it lends words (borrowing) or reshapes the sound
//      system (language shift / substrate).

const _req = typeof require !== 'undefined';
const Ph = _req ? require('./phonology.js') : window.PaniniPhon;
const { CATALOG } = _req ? require('./changes.js') : window.PaniniChanges;
const TC = _req ? require('./tablechange.js') : window.PaniniTableChange;
const SP = _req ? require('./stateprofile.js') : window.PaniniStateProfileLib;
// ---------- the pull toward what human languages look like (docs/MEASURED.md section 10) ----------
// A proposed sound change is previewed on the core vocabulary and accepted with probability
// min(1, exp(−β/2 · (d²after − d²before))), d the distance from the profile of real languages:
// the ratio of the profile's normal densities, as in a Metropolis step. Changes are not reversible,
// so this is Metropolis-style selection, not a sampler with a guaranteed stationary distribution.
let CORE_SET = null;
function coreEntries(L) { CORE_SET = CORE_SET || new Set(Object.keys(D.BASE_MEANINGS)); const c = []; for (const e of L.entries.values()) if (CORE_SET.has(e.gloss)) c.push(e); return c.length >= 40 ? c : [...L.entries.values()].slice(0, 300); }
function statePass(L, rule, rng, beta) {
  if (!beta || !SP || !SP.data) return true;
  const core = coreEntries(L);
  const before = L._dist != null ? L._dist : (L._dist = SP.dist2(SP.features(core.map(e => e.form))));
  const after = SP.dist2(SP.features(core.map(e => rule.applyWord(e.form))));
  return rng() < Math.min(1, Math.exp(-beta / 2 * (after - before)));
}
// With the measured change table on, the hand-written catalog keeps only what the table can't
// express (docs/MEASURED.md section 5): fusions of two sounds, changes conditioned two sounds
// away, stress, metathesis, chain shifts, insertions, and the PIE-specific laryngeal changes.
// degemination too: the table's contexts are classes (consonant, vowel ...), so it can't see the same sound twice
const LEFTOVER = new Set(['degemination', 'stress-shift', 'metathesis', 'umlaut', 'long-vowel-shift', 'height-harmony', 'prothesis', 'final-vowel', 'final-epenthesis', 'cluster-assimilation', 'nasal-assimilation', 'compensatory-lengthening', 'syllabic-resonants', 'guttural-coloring', 'guttural-vocalization', 'retroflexion', 'prenasalization', 'vowel-nasalization', 'satem']);
// their share of all classified changes in Index Diachronica (558 of 7,758, degemination's 53 included)
const LEFTOVER_SHARE = 0.072;
const D = _req ? require('./data.js') : window.PaniniData;
const ERA = D.ERA; // the paleo list and the later eras (tools/import-eras.js)
const RT = _req ? require('./routedata.js') : window.PaniniRoutes; // ways to make a word from others (CLICS 4)
const { RATES, BOR } = _req ? require('./ratedata.js') : window.PaniniRates; // measured replacement per meaning, and shares borrowed (MEASURED.md section 17)
const ROUTE_AT = new Map(RT.names.map((g, i) => [g, i])), ROUTE_CACHE = new Map();
function routes(g) { // { shift: [[source, p]], part: [[base, p]], compound: [[modifier, head, p]], far: [[source, p]] }
  if (ROUTE_CACHE.has(g)) return ROUTE_CACHE.get(g);
  const r = RT.r[ROUTE_AT.get(g)] || [[], [], [], []], cut = (l, n) => { const o = []; for (let i = 0; i < l.length; i += n) o.push([...l.slice(i, i + n - 1).map(k => RT.names[k]), l[i + n - 1]]); return o; };
  const out = { shift: cut(r[0], 2), part: cut(r[1], 2), compound: cut(r[2], 3), far: cut(r[3] || [], 2) }; ROUTE_CACHE.set(g, out); return out;
}
const FIELD_RATE = {}; { const n = {}; for (const g in RATES) { const f = D.MEANINGS[g] && D.MEANINGS[g][0]; if (!f) continue; FIELD_RATE[f] = (FIELD_RATE[f] || 0) + RATES[g]; n[f] = (n[f] || 0) + 1; } for (const f in n) FIELD_RATE[f] /= n[f]; }
const turnover = e => (RATES[e.gloss] || FIELD_RATE[e.field] || 300) / 1e4; // chance per century that its word is replaced
const borrowedShare = e => BOR[e.gloss] != null ? BOR[e.gloss] / 100 : e.borrow;
const Gr = _req ? require('./grammar.js') : window.PaniniGrammar;
const CD = _req ? (() => { try { return require('./changedata.js').CHANGE_DATA; } catch (_) { return null; } })() : (window.PaniniChangeData || {}).CHANGE_DATA;
// how common each sound is across the world's languages (PHOIBLE), if built; see tools/import-phoible.js
const Typ = _req ? (() => { try { return require('./typology.js'); } catch (_) { return null; } })() : (window.PaniniTypology || null);
const { isV, isC, isNuc, isObs, clone } = Ph;

// ---------- randomness ----------
function hashStr(s) { let h = 1779033703 ^ s.length; for (let i = 0; i < s.length; i++) { h = Math.imul(h ^ s.charCodeAt(i), 3432918353); h = (h << 13) | (h >>> 19); } return () => { h = Math.imul(h ^ (h >>> 16), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); return (h ^= h >>> 16) >>> 0; }; }
function makeRng(seed) {
  let a = hashStr(String(seed))();
  return function () { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
function poisson(rng, lambda) { const L = Math.exp(-lambda); let k = 0, p = 1; do { k++; p *= rng(); } while (p > L); return k - 1; }
function weighted(rng, items) { const tot = items.reduce((s, x) => s + x.w, 0); if (tot <= 0) return null; let r = rng() * tot; for (const x of items) { r -= x.w; if (r <= 0) return x; } return items[items.length - 1]; }
const pick = (rng, arr) => arr[Math.floor(rng() * arr.length)];
function shuffle(rng, arr) { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

// ---------- lexicon parsing ----------
let CUSTOM_FIELDS = {}; // meanings the user invented, with the field they chose
function meaningInfo(gloss) {
  if (Gr.isMarker(gloss)) return { field: 'grammar', stab: 0.95, borrow: 0 };
  const m = D.MEANINGS[gloss];
  const field = m ? m[0] : (D.FIELDS[CUSTOM_FIELDS[gloss]] ? CUSTOM_FIELDS[gloss] : 'material');
  const F = D.FIELDS[field];
  return { field, stab: m && m[1] != null ? m[1] : F.stab, borrow: F.borrow };
}

function parseLexicon(text) {
  const words = []; const problems = [];
  const seen = new Set();
  (text || '').split(/\r?\n/).forEach((raw, n) => {
    const line = raw.replace(/#.*$/, '').trim();
    if (!line) return;
    const m = line.match(/^(.+?)\s*(?:=|:|\t)\s*(.+)$/);
    if (!m) { problems.push(`Line ${n + 1}: write it as "meaning = form"`); return; }
    const gloss = m[1].trim(); const form = m[2].trim().split(/[,;~]/)[0].trim();
    if (seen.has(gloss)) { problems.push(`Line ${n + 1}: "${gloss}" appears twice; the first one is used`); return; }
    const { segs, unknown } = Ph.parse(form);
    if (unknown.length) problems.push(`Line ${n + 1}: skipped unknown symbol${unknown.length > 1 ? 's' : ''} ${[...new Set(unknown)].join(' ')}`);
    if (!segs.length) { problems.push(`Line ${n + 1}: no sounds found in "${form}"`); return; }
    seen.add(gloss);
    words.push({ gloss, input: form, segs });
  });
  return { words, problems };
}

// ---------- language objects ----------
function ipa(segs) { return Ph.render(segs); }
// Word forms are replaced, never edited in place, once they are in the lexicon, so a form's key and IPA can be cached.
const IPAS = new WeakMap();
function ipaOf(form) { let k = IPAS.get(form); if (k === undefined) { k = Ph.render(form); IPAS.set(form, k); } return k; }
const KEYS = new WeakMap();
function key(segs) { let k = KEYS.get(segs); if (k === undefined) { k = Ph.render(segs, { noStress: true }); KEYS.set(segs, k); } return k; }

function makeLanguage({ name, short, text, stress }, rng) {
  const { words, problems } = parseLexicon(text);
  const marked = words.some(w => w.segs.some(s => s.stress));
  const stressRule = stress || (marked ? 'free' : pick(rng, ['initial', 'penult', 'penult', 'final']));
  const L = { name, short: short || name, stressRule, entries: new Map(), problems };
  for (const w of words) {
    const form = Ph.applyStress(w.segs, stressRule);
    L.entries.set(w.gloss, newEntry(w.gloss, form, { type: 'inherited', gen: 0 }, 0, 'starting form'));
  }
  if (L.entries.size) initGrammar(L, arguments[0].grammar, rng);
  return L;
}

// ---------- change profiles (templates) ----------
// A profile gives each change type a share of all sound changes. "hand" is the catalog's own
// weights. The others come from counts of attested changes in Index Diachronica: "all" across
// every family, or one family's histories. Counts are smoothed toward a prior (pseudo-counts),
// so a type a family's histories never show keeps a small chance. Each run then draws its own
// shares from a Dirichlet distribution around the profile; `strictness` is its concentration:
// high keeps every run close to the profile, low lets runs differ a lot.
// structural changes (clean-ups the language's own state calls for) stay outside the profiles
const CAT_IDS = [...new Set(CATALOG.filter(c => !c.structural).map(c => c.id))];
const HAND = (() => { const w = {}; for (const c of CATALOG.filter(c => !c.structural)) w[c.id] = Math.max(w[c.id] || 0, c.weight); return w; })();
const HAND_TOTAL = Object.values(HAND).reduce((a, b) => a + b, 0);
const PROFILES = ['hand', ...(CD ? ['all', ...Object.keys(CD.FAMILIES).filter(f => CD.FAMILIES[f].n >= 50)] : [])];
function shareOf(counts, prior, k) {
  const tot = CAT_IDS.reduce((s, id) => s + (counts[id] || 0), 0);
  const out = {}; let z = 0;
  for (const id of CAT_IDS) { out[id] = (counts[id] || 0) + k * prior[id]; z += out[id]; }
  for (const id of CAT_IDS) out[id] /= z;
  return { shares: out, n: tot };
}
function profileShares(name) {
  const handShare = Object.fromEntries(CAT_IDS.map(id => [id, HAND[id] / HAND_TOTAL]));
  if (!CD || !name || name === 'hand') return handShare;
  const all = shareOf(CD.BASE, handShare, 30).shares;
  if (name === 'all') return all;
  if (name.startsWith('lang:')) { // one starting language: its own or its branch's histories, smoothed toward its family
    const lp = CD.LANGS && CD.LANGS[name.slice(5)];
    if (!lp) return all;
    const famShare = CD.FAMILIES[lp.family] ? shareOf(CD.FAMILIES[lp.family], all, 40).shares : all;
    return shareOf(lp, famShare, 25).shares;
  }
  const fam = CD.FAMILIES[name];
  return fam ? shareOf(fam, all, 40).shares : handShare;
}
function drawProfile(name, strictness, rng) {
  const sh = profileShares(name);
  if (!strictness || strictness >= 1e6) return Object.fromEntries(CAT_IDS.map(id => [id, sh[id] * HAND_TOTAL]));
  const g = {}; let z = 0;
  for (const id of CAT_IDS) { g[id] = gammaSample(rng, Math.max(1e-3, strictness * sh[id]), 1); z += g[id]; }
  return Object.fromEntries(CAT_IDS.map(id => [id, g[id] / z * HAND_TOTAL]));
}
// lift(a, b) = P(b within 3 rules after a) / P(b), from the same data; square-rooted and capped
const LIFT = CD ? (() => {
  const base = CD.BASE, tot = Object.values(base).reduce((a, b) => a + b, 0), L = {};
  for (const [a, nexts] of Object.entries(CD.NEXT)) {
    const n = Object.values(nexts).reduce((x, y) => x + y, 0); if (n < 20) continue;
    for (const [b, c] of Object.entries(nexts)) {
      if (!base[b] || c < 3) continue;
      const lift = (c / n) / (base[b] / tot);
      (L[a] = L[a] || {})[b] = Math.max(0.6, Math.min(2, Math.sqrt(lift)));
    }
  }
  return L;
})() : null;

// ---------- grammar ----------
// The starting grammar (from WALS, or drawn from WALS frequencies) and its markers' forms.
// Markers that are ordinary words in many languages copy them: "not" for negation, "that"
// for a definite article, "one" for an indefinite one. The rest are invented from the
// language's own common sounds, like the diminutive suffix.
function markerForm(L, rng, type) {
  const S = summary(L);
  const cons = S.inv.filter(x => isC(x) && !x.syl), vows = S.inv.filter(x => isV(x) && !x.long && !x.nas);
  const C = () => { const c = cons.length ? clone(weighted(rng, cons.map(x => ({ x, w: x._n }))).x) : { t: 'C', place: 'alv', manner: 'nasal', voice: true }; delete c._n; c.stress = false; return c; };
  const V = () => { const v = vows.length ? clone(weighted(rng, vows.map(x => ({ x, w: x._n }))).x) : clone(S.commonVowel); delete v._n; v.stress = false; return v; };
  if (type === 'suffix') return S.finalCRatio > 0.4 ? [V(), C()] : [C(), V()];
  if (type === 'prefix') return rng() < 0.6 ? [C(), V()] : [V(), C()];
  return rng() < 0.6 ? [C(), V()] : [C(), V(), C(), V()];
}
function initGrammar(L, spec, rng) {
  L.grammar = Gr.make(spec, rng);
  const copyOf = g => L.entries.has(g) ? L.entries.get(g).form.map(clone) : null;
  const used = new Set();
  for (const [k, m] of Object.entries(L.grammar.m)) {
    if (m.type === 'none') continue;
    const isWord = m.type === 'pre' || m.type === 'post';
    let form = null, note = 'starting form (invented: the real form is not in the data)';
    if (k === 'NEG' && isWord) { form = copyOf('not'); note = 'starting form, the word for ‘not’'; }
    if (k === 'INDEF' && isWord && (spec && spec.indefOne || rng() < 0.5)) { form = copyOf('one'); note = 'starting form, the word for ‘one’'; }
    if (k === 'DEF' && isWord && (spec && spec.defDem || rng() < 0.3)) { form = copyOf('that'); note = 'starting form, the word for ‘that’'; }
    // invented markers: at least two sounds, and no two markers alike
    for (let t = 0; !form && t < 12; t++) { const f = markerForm(L, rng, m.type); if (t === 11 || !used.has(Ph.render(f, { noStress: true }))) form = f; }
    used.add(Ph.render(form, { noStress: true }));
    Ph.applyStress(form, L.stressRule === 'free' ? 'free' : L.stressRule);
    L.entries.set(Gr.markerGloss(k), newEntry(Gr.markerGloss(k), form, { type: 'inherited', gen: 0 }, 0, note));
  }
}
// The diminutive suffix lives in the lexicon as "~DIM": it is invented the first time a
// diminutive is needed, goes through every sound change, and is now and then replaced by a
// new one (diminutives are renewed often: Latin -ulus gave way to -ittus, -ellus …).
function diminutive(L, rng, gen) {
  if (!L.entries.has('~DIM')) { const sf = makeSuffix(L, rng); L.entries.set('~DIM', newEntry('~DIM', sf.segs, { type: 'inherited', gen }, gen, 'a diminutive suffix comes into use')); touch(L); }
  return L.entries.get('~DIM');
}
// Word-making suffixes other than the diminutive, two or three for nouns, two for verbs, two for
// qualities ("~N1" …), kept in the lexicon the same way. Each is made the first time it is drawn; the
// first of a kind is the commonest. The numbers are chosen, not measured.
const AFFIXES = { N: ['~N1', '~N2', '~N3'], V: ['~V1', '~V2'], A: ['~A1', '~A2'] }, AFFIX_W = [5, 3, 2];
const affixKind = g => { const p = D.POS[g], f = (D.MEANINGS[g] || [])[0]; return p === 'V' || !p && f === 'action' ? 'V' : p === 'A' || !p && f === 'quality' ? 'A' : 'N'; };
function affix(L, g, rng, gen) {
  const id = weighted(rng, AFFIXES[affixKind(g)].map((a, i) => ({ a, w: AFFIX_W[i] }))).a;
  if (!L.entries.has(id)) {
    const taken = new Set([...L.entries.values()].filter(e => e.gloss[0] === '~').map(e => key(e.form)));
    let sf = makeSuffix(L, rng); for (let t = 0; t < 12 && taken.has(key(sf.segs)); t++) sf = makeSuffix(L, rng);
    L.entries.set(id, newEntry(id, sf.segs, { type: 'inherited', gen }, gen, 'a word-making suffix comes into use')); touch(L);
  }
  return L.entries.get(id);
}
function withSuffix(L, base, suffix) {
  const f = [...base, ...suffix].map(clone).map(s => Object.assign(s, { stress: false }));
  if (L.stressRule === 'free') { const st = base.findIndex(s => s.stress); if (st >= 0) f[st].stress = true; }
  return Ph.applyStress(f, L.stressRule);
}
function joined(L, a, b) {
  const f = [...a, ...b].map(clone).map(s => Object.assign(s, { stress: false }));
  if (L.stressRule === 'free') { const st = a.findIndex(s => s.stress); if (st >= 0) f[st].stress = true; }
  return Ph.applyStress(f, L.stressRule === 'free' && f.some(s => s.stress) ? 'free' : L.stressRule);
}
// Both halves of a compound, [modifier, head], in the language's own order: the head sits where the possessed
// noun does ("tree skin" or "skin tree"). In CLICS's lists the two orders agree in 80% of languages (MEASURED.md section 20).
const ordered = (L, parts) => L.grammar && L.grammar.gen === 'NG' ? [parts[1], parts[0]] : parts.slice(0, 2);
// words already covering two meanings by stretching: not stretched to a third
function stretchedWords(L) {
  const out = new Set();
  for (const e of L.entries.values()) { const o = e.origin, src = o.type === 'shift' && L.entries.get(o.from); if (src && key(src.form) === key(e.form)) { out.add(e.gloss); out.add(o.from); } }
  return out;
}

function grammarStep(L, gen, rng) {
  if (!L.grammar) return [];
  const ev = [];
  if (L.entries.has('~DIM') && rng() < 0.003) {
    const old = key(L.entries.get('~DIM').form);
    const sf = makeSuffix(L, rng);
    if (key(sf.segs) !== old) {
      L.entries.set('~DIM', newEntry('~DIM', sf.segs, { type: 'coined', gen }, gen, `a new diminutive suffix replaced -${old}`)); touch(L);
      ev.push({ gen, kind: 'grammar', text: `A new diminutive suffix -${key(sf.segs)} replaced -${old}`, what: 'dim' });
    }
  }
  return ev.concat(grammarStep2(L, gen, rng));
}
function grammarStep2(L, gen, rng) {
  return Gr.evolve(L.grammar, gen, rng, {
    formOf: g => L.entries.has(g) ? L.entries.get(g).form : null,
    dropMarker: k => { L.entries.delete(Gr.markerGloss(k)); touch(L); },
    setMarker: (k, segs, note) => {
      const form = segs.map(clone); Ph.applyStress(form, L.stressRule === 'free' ? 'free' : L.stressRule);
      L.entries.set(Gr.markerGloss(k), newEntry(Gr.markerGloss(k), form, { type: 'derived', gen }, gen, note)); touch(L);
    },
  });
}

function newEntry(gloss, form, origin, gen, note) {
  const mi = meaningInfo(gloss);
  return { gloss, ...mi, form, origin, history: [{ gen, ipa: ipa(form), note, origin }] };
}

// ---------- random language generator ----------
const RC = ['p', 't', 'k', 'm', 'n', 's', 'l', 'j', 'w', 'b', 'd', 'g', 'r', 'h', 'ŋ', 'f', 'ʃ', 't͡ʃ', 'z', 'x', 'ʔ', 'ɲ', 't͡s', 'v', 'q', 'kʷ', 'ɾ', 'd͡ʒ', 'pʰ', 'tʰ', 'kʰ', 'ɬ', 'χ', 'β', 'ð', 'θ'];
const RC_W = [10, 10, 10, 10, 10, 9, 8, 8, 8, 7, 7, 7, 6, 6, 5, 5, 5, 4, 3, 3, 3, 3, 3, 3, 2, 2, 2, 2, 2, 2, 2, 1, 1, 1, 1, 1];
// `era`: the latest era whose words it has ('paleo' = the forager list only; default: all of them)
const ERA_IDS = ERA ? Object.keys(ERA.ERAS) : [];
function eraMeanings(era) { // the words of a language at an era, less about half of the things tied to one region
  const n = era === 'paleo' ? 0 : era ? ERA_IDS.indexOf(era) + 1 : ERA_IDS.length;
  return [...ERA.CORE, ...ERA.WIDE, ...ERA_IDS.slice(0, n).flatMap(e => ERA.ERAS[e].words.map(w => w[0]))];
}
const REGIONAL = ERA ? new Set(ERA_IDS.flatMap(e => ERA.ERAS[e].words.filter(w => w[2] < 1).map(w => w[0])).concat(ERA.REGIONAL || [])) : new Set();
// shares of words with 1, 2, 3, 4 and 5+ syllables in 21 real languages, every fifth of 107 ordered by
// their one-syllable share (Panini's word lists, forager meanings): an invented language copies one
const WORD_LENGTHS = [[0, 38, 29, 19, 14], [3, 38, 37, 17, 4], [4, 70, 24, 2, 0], [5, 44, 39, 10, 2], [7, 41, 31, 16, 4], [9, 40, 23, 18, 10], [12, 60, 22, 5, 0], [17, 59, 20, 3, 1], [19, 58, 21, 2, 0], [19, 65, 13, 2, 1], [21, 58, 19, 2, 1], [23, 51, 21, 4, 1], [25, 54, 15, 6, 1], [27, 58, 14, 2, 0], [29, 56, 9, 4, 1], [31, 38, 22, 7, 2], [33, 49, 16, 2, 0], [34, 42, 17, 7, 0], [39, 50, 9, 3, 0], [43, 47, 9, 1, 0], [50, 39, 8, 2, 0]];
function randomLanguage(rng, name, era) {
  const nC = 10 + Math.floor(rng() * 11);
  const pool = RC.map((s, i) => ({ s, w: RC_W[i] }));
  const cons = [];
  while (cons.length < nC && pool.length) { const x = weighted(rng, pool); cons.push(x.s); pool.splice(pool.indexOf(x), 1); }
  let vowels = ['a', 'i', 'u'];
  if (rng() < 0.75) vowels.push('e', 'o');
  if (rng() < 0.2) vowels.push('ɛ', 'ɔ');
  if (rng() < 0.2) vowels.push('ə');
  if (rng() < 0.12) vowels.push('y');
  if (rng() < 0.25) vowels = vowels.concat(vowels.slice(0, 3).map(v => v + 'ː'));
  const liquids = cons.filter(c => ['r', 'l', 'w', 'j', 'ɾ'].includes(c));
  const clusterP = liquids.length ? rng() * 0.35 : 0;
  const codaP = rng() < 0.3 ? 0 : 0.15 + rng() * 0.4;
  const codas = cons.filter(c => ['m', 'n', 'ŋ', 's', 'r', 'l', 'k', 't', 'p', 'ɾ', 'x', 'ʃ', 'h'].includes(c));
  const syl = () => {
    let s = '';
    if (rng() < 0.85) { s += pick(rng, cons); if (rng() < clusterP) s += pick(rng, liquids); }
    s += pick(rng, vowels);
    if (codas.length && rng() < codaP) s += pick(rng, codas);
    return s;
  };
  const lengths = pick(rng, WORD_LENGTHS).map((w, i) => ({ n: i + 1, w }));
  const word = () => { const n = weighted(rng, lengths).n; let w = ''; for (let i = 0; i < n; i++) w += syl(); return w; };
  const used = new Set();
  const lines = [];
  for (const g of ERA ? eraMeanings(era) : Object.keys(D.MEANINGS)) {
    if (ERA ? REGIONAL.has(g) && rng() < 0.5 : D.MEANINGS[g][0] === 'culture' && rng() < 0.6) continue;
    let w = word(), tries = 0; while (used.has(w) && tries++ < 5) w = word();
    used.add(w); lines.push(`${g} = ${w}`);
  }
  const nm = name || ('Random ' + romanize(word()).replace(/^./, c => c.toUpperCase()) + 'ic');
  return { name: nm, short: nm.replace(/^Random /, ''), text: lines.join('\n'), stress: pick(rng, ['initial', 'penult', 'penult', 'final']) };
}
function romanize(s) { return s.normalize('NFD').replace(/t͡ʃ/g, 'ch').replace(/d͡ʒ/g, 'j').replace(/t͡s/g, 'ts').replace(/[ːʰʷʲ̀-ͯ]/g, '').replace(/ŋ/g, 'ng').replace(/ʃ/g, 'sh').replace(/[ɲ]/g, 'ny').replace(/[ʔ]/g, '').replace(/[θ]/g, 'th').replace(/[ðɾ]/g, 'r').replace(/[χx]/g, 'kh').replace(/[ɛə]/g, 'e').replace(/ɔ/g, 'o').replace(/[^a-z]/g, ''); }

// ---------- state summary used by the catalog ----------
// Cached per language; touch(L) clears it whenever a word changes or is added.
// a sound under this share of all segments is marginal: a leftover that tends to merge away.
// Real lexicons have few (Spanish: 5 of 32 sounds under 0.5%).
const MARGINAL = 0.005;
function summary(L) { return L._S || (L._S = summarize(L)); }
function touch(L) { if (!L._held) L._S = null; L._opp = null; L._dist = null; L._keys = null; } // everything cached about the lexicon as it stands
// while many words are replaced one by one, the summary of the century's start is good enough (recounting is slow)
function hold(L, f) { summary(L); L._held = true; try { return f(); } finally { L._held = false; touch(L); } }
// what one finished word adds to the summary, worked out once
const FACTS = new WeakMap();
function factsOf(w) {
  let f = FACTS.get(w); if (f) return f;
  const ks = Ph.keysOf(w), nuc = w.filter(isNuc).length, n = w.length;
  f = { ks, gem: false, nasStop: false, stopStop: false, maxCl: 0, initCl: false, initSC: false, finCl: false, diph: false, unstFull: false, finV: false, longW: nuc >= 3, back: false, vnc: false, hiatus: false };
  for (let i = 0; i < n; i++) {
    const s = w[i], x = w[i + 1];
    if (isV(s)) {
      if (!s.stress && !(s.h === 1 && s.b === 'c') && nuc > 1) f.unstFull = true;
      if (s.b === 'b') f.back = true;
      if (Ph.isGlide(x) && !isV(w[i + 2])) f.diph = true;
      if (isV(x)) f.hiatus = true;
      if (isC(x) && x.manner === 'nasal' && !x.syl && (i + 2 >= n || (isC(w[i + 2]) && !w[i + 2].syl))) f.vnc = true;
    }
    if (isC(s) && isC(x)) {
      if (ks[i] === ks[i + 1]) f.gem = true;
      if (s.manner === 'nasal' && !s.syl && isObs(x) && x.place !== s.place) f.nasStop = true;
      if (s.manner === 'stop' && (x.manner === 'stop' || x.manner === 'affr') && ks[i] !== ks[i + 1]) f.stopStop = true;
    }
  }
  let run = 0; for (const s of w) { if (isC(s) && !s.syl) { run++; f.maxCl = Math.max(f.maxCl, run); } else run = 0; }
  if (isObs(w[0]) && isObs(w[1]) && n > 2) f.initCl = true;
  if (isC(w[0]) && w[0].place === 'alv' && w[0].manner === 'fric' && isC(w[1]) && !w[1].syl) f.initSC = true;
  if (n > 2 && isC(w[n - 1]) && isC(w[n - 2]) && !w[n - 1].syl && !w[n - 2].syl) f.finCl = true;
  if (isV(w[n - 1]) && !w[n - 1].stress && !w[n - 1].long && nuc > 1) f.finV = true;
  FACTS.set(w, f); return f;
}
function summarize(L) {
  const invMap = new Map();
  const finals = []; let gem = false, nasStop = false, stopStop = false, maxCl = 0, initCl = false, initSC = false, finCl = false;
  let diph = false, unstFull = false, finV = false, longW = false, back = false, vnc = false, hiatus = false;
  for (const e of L.entries.values()) {
    const w = e.form, f = factsOf(w), ks = f.ks;
    for (let i = 0; i < ks.length; i++) { const x = invMap.get(ks[i]); if (x) x.n++; else invMap.set(ks[i], { seg: w[i], n: 1 }); }
    gem = gem || f.gem; nasStop = nasStop || f.nasStop; stopStop = stopStop || f.stopStop; maxCl = Math.max(maxCl, f.maxCl); initCl = initCl || f.initCl; initSC = initSC || f.initSC; finCl = finCl || f.finCl;
    diph = diph || f.diph; unstFull = unstFull || f.unstFull; finV = finV || f.finV; longW = longW || f.longW; back = back || f.back; vnc = vnc || f.vnc; hiatus = hiatus || f.hiatus;
    finals.push(w[w.length - 1]);
  }
  const vowelCount = new Map(); for (const [k, x] of invMap) if (isV(x.seg)) vowelCount.set(k, x.n);
  let common = null, cm = -1;
  for (const [k, n] of vowelCount) { const s = invMap.get(k).seg; if (!s.long && !s.nas && n > cm) { cm = n; common = s; } }
  common = common ? Object.assign(clone(common), { stress: false }) : { t: 'V', h: 3, b: 'c', r: false };
  const inv = [...invMap.values()].map(x => Object.assign(clone(x.seg), { stress: false, _n: x.n }));
  const segTotal = inv.reduce((a, x) => a + x._n, 0);
  return {
    inv, marginal: inv.filter(x => x._n < MARGINAL * segTotal && !x.syl), typ: Typ ? Typ.freq : null,
    invMap, finals, hasGeminates: gem, clusterNasalStop: nasStop, clusterStopStop: stopStop, maxCluster: maxCl,
    initialClusters: initCl, initialSC: initSC, finalClusters: finCl, commonVowel: common, diphthongs: diph,
    unstressedFull: unstFull, finalVowels: finV, longWords: longW, hasBackVowels: back, vowelNasalCoda: vnc, hiatus,
    stressRule: L.stressRule,
    finalCRatio: finals.filter(s => isC(s)).length / Math.max(1, finals.length),
  };
}

function ruleNotation(rule, S) {
  if (rule.notation) return rule.notation;
  const src = [], dst = [];
  for (const s of S.inv) {
    if (!rule.target(s)) continue;
    const r = rule.change(clone(s), [s], 0);
    src.push(Ph.phonemeKey(s));
    dst.push(r === null ? '∅' : Array.isArray(r) ? r.map(Ph.phonemeKey).join('') : Ph.phonemeKey(r));
  }
  return `${src.join(' ')} > ${dst.join(' ')}${rule.envText ? ' / ' + rule.envText : ''}`;
}

// ---------- applying one regular sound change ----------
// how far below TYP_REF (the share of the world's languages that have a sound) a sound is, in log
// units; 0 for sounds at least that common. Adding a common sound costs nothing, adding a rare one
// costs its rarity, and losing a rare one gains it. Set against real pairs and long runs (MODELS.md 3.6).
const TYP_REF = 0.03;
const rarity = k => Math.min(0, Math.log(Typ.freq(k) / TYP_REF));
function previewRule(L, rule) {
  let affected = 0;
  // how many words have each form now (kept until a word changes), and what the rule would add and take away
  const before = L._keys || (L._keys = (() => { const m = new Map(); for (const e of L.entries.values()) { const k = key(e.form); m.set(k, (m.get(k) || 0) + 1); } return m; })());
  const delta = new Map(), add = (k, d) => delta.set(k, (delta.get(k) || 0) + d);
  const segDelta = Typ ? new Map() : null; // change in each sound's count, over the changed words
  const bump = (segs, d) => { for (const s of segs) { const k = Ph.phonemeKey(s); segDelta.set(k, (segDelta.get(k) || 0) + d); } };
  for (const e of L.entries.values()) {
    const out = rule.applyWord(e.form); if (out === e.form) continue;
    const k0 = key(e.form), k1 = key(out);
    if (k1 !== k0) { affected++; if (segDelta) { bump(e.form, -1); bump(out, 1); } add(k0, -1); add(k1, 1); }
  }
  let moreForms = 0; // words sharing a form = words − different forms
  for (const [k, d] of delta) { const n0 = before.get(k) || 0; if (!n0 && d > 0) moreForms++; else if (n0 && n0 + d <= 0) moreForms--; }
  // how much more (or less) typical the inventory becomes: PHOIBLE log-odds of each sound
  // the change brings in, minus those of each sound it removes completely
  let typDelta = 0;
  if (segDelta) {
    const S = summary(L);
    for (const [k, d] of segDelta) {
      if (!d) continue;
      const n0 = S.invMap.has(k) ? S.invMap.get(k).n : 0;
      if (n0 === 0 && d > 0) typDelta += rarity(k);
      else if (n0 > 0 && n0 + d <= 0) typDelta -= rarity(k);
    }
  }
  return { affected, newHomophones: Math.max(0, -moreForms), typDelta };
}

function applyRule(L, rule, gen, rng, irregularity, only) {
  const examples = [], exceptions = [];
  let affected = 0;
  for (const e of (only || L.entries.values())) {
    let out = rule.applyWord(e.form);
    if (out === e.form) continue;
    if (!out.some(isNuc)) continue; // never leave a word with no vowel
    out = Ph.restress(out, rule.newStressRule || L.stressRule);
    const before = ipaOf(e.form), after = ipaOf(out);
    if (before === after) { e.form = out; touch(L); continue; }
    if (irregularity > 0 && rng() < irregularity) { exceptions.push(e.gloss); continue; }
    e.form = out; affected++; touch(L);
    e.history.push({ gen, ipa: after, note: rule.name, origin: e.origin, sound: true });
    if (examples.length < 4) examples.push({ gloss: e.gloss, from: before, to: after });
  }
  if (rule.newStressRule) L.stressRule = rule.newStressRule;
  return { affected, examples, exceptions };
}

// One century of sound change. With the measured table on, its fired rules come first, then the
// hand-written leftovers (their number keeps their share). Catalog candidates are drawn from prior weights (catalog weight x the
// lineage's inherited tendency for that family x length pressure x recency), then accepted or
// rejected after one preview pass: changes that hit almost nothing, or that would merge many
// words into homophones, are usually rejected. This needs a few previews per change instead of
// one per catalog entry, which is what makes trees of many lineages affordable.
const REDRAWS = 8;
function soundChangeStep(L, gen, rng, opts, recent, tend, n) {
  const events = [];
  const useTable = opts.table && opts.table !== 'off' && TC && TC.data();
  if (useTable) {
    // the measured table: every cell the language has may fire (src/tablechange.js)
    const rules = TC.drawRules(L, opts.table, rng, opts.tableScale * (opts.clock || 1) * (1 + (opts.extra || 0)));
    // which words contain each sound, kept current as rules change words, so a rule only visits
    // the words it can change
    let index = null;
    const keysOf = e => new Set(Ph.keysOf(e.form));
    const reindex = () => { index = new Map(); for (const e of L.entries.values()) for (const k of keysOf(e)) { if (!index.has(k)) index.set(k, new Set()); index.get(k).add(e); } };
    if (rules.length) reindex();
    for (const first of rules) {
      // The pull decides which change happens, not whether one does: the measured rates count changes that
      // happened. A change it turns away is redrawn, up to REDRAWS times.
      let rule = first;
      for (let t = 0; rule && !statePass(L, rule, rng, opts.statePull); t++) rule = t < REDRAWS ? TC.drawRules(L, opts.table, rng, opts.tableScale, true)[0] : null;
      if (!rule) continue;
      const notation = rule.notation;
      const only = new Set(); for (const k of rule.inputs) for (const e of index.get(k) || []) only.add(e);
      const before = new Map([...only].map(e => [e, e.form]));
      const res = applyRule(L, rule, gen, rng, opts.irregularity, only);
      for (const [e, f0] of before) if (e.form !== f0) { for (const k of new Set(Ph.keysOf(f0))) index.get(k) && index.get(k).delete(e); for (const k of keysOf(e)) { if (!index.has(k)) index.set(k, new Set()); index.get(k).add(e); } }
      if (res.affected) events.push({ gen, lin: L.id, kind: 'sound', id: rule.id, family: rule.family, name: rule.name, desc: rule.desc, notation, ...res });
    }
    // the hand-written leftovers keep their measured share of all changes
    n = poisson(rng, rules.expected * LEFTOVER_SHARE / (1 - LEFTOVER_SHARE));
  }
  if (n == null) n = poisson(rng, opts.rate);
  for (let k = 0; k < n; k++) {
    const S = summary(L);
    const N = L.entries.size || 1;
    let segTotal = 0; for (const e of L.entries.values()) segTotal += e.form.length;
    const avgLen = segTotal / N;
    // words that are already short resist further loss; long words invite it
    const erosionF = Math.max(0.04, Math.min(1.6, (avgLen - 2.6) / 2.4));
    const epenF = Math.max(0.3, Math.min(3, 4.5 / avgLen));
    let pool = [];
    for (const c of CATALOG) {
      if (c.id === 'stress-shift' && L.stressRule === 'free' && rng() < 0.5) continue;
      let w = (opts.weights && !c.structural ? opts.weights[c.id] : c.weight) * Math.exp((tend && tend[c.family]) || 0);
      if (c.structural) continue; // see regularize()
      if (useTable && !LEFTOVER.has(c.id)) continue;
      // changes that tend to follow one that just happened (counted in Index Diachronica)
      if (opts.weights && LIFT) for (const [a, ago] of recent) if (ago < 3 && LIFT[a] && LIFT[a][c.id]) w *= LIFT[a][c.id];
      if (c.family === 'erosion') w *= erosionF;
      if (c.family === 'epenthesis') w *= epenF;
      const ago = recent.get(c.id);
      if (ago != null && !c.structural) w *= ago < 1 ? 0.1 : ago < 5 ? 0.35 : 1; // the same change rarely recurs soon
      pool.push({ w, c });
    }
    let chosen = null;
    for (let tries = 0; tries < 25 && pool.length && !chosen; tries++) {
      const cand = weighted(rng, pool);
      if (!cand) break; // every remaining weight is zero
      pool = pool.filter(x => x !== cand);
      const rule = cand.c.build(S, rng);
      if (!rule) continue;
      const pv = previewRule(L, rule);
      if (!pv.affected) continue;
      // a change that leaves a less typical inventory is less likely to take hold (see MODELS.md 3.6)
      const typF = Math.min(1, Math.exp((opts.typicality ?? DEFAULTS.typicality) * pv.typDelta));
      const accept = Math.exp(-8 * pv.newHomophones / N) * Math.min(1, 0.25 + pv.affected / (N * 0.15)) * typF;
      if (rng() > accept) continue;
      if (useTable && !statePass(L, rule, rng, opts.statePull)) continue;
      chosen = { rule, family: cand.c.family };
    }
    if (!chosen) break;
    const notation = ruleNotation(chosen.rule, S);
    const res = applyRule(L, chosen.rule, gen, rng, opts.irregularity);
    if (!res.affected) continue;
    recent.set(chosen.rule.id, 0);
    events.push({ gen, lin: L.id, kind: 'sound', id: chosen.rule.id, family: chosen.family, name: chosen.rule.name, desc: chosen.rule.desc, notation, ...res });
  }
  for (const [k, v] of recent) recent.set(k, v + 1);
  events.push(...regularize(L, gen, rng, opts.regularize ?? DEFAULTS.regularize));
  return events;
}

// Leftovers are regularized away. Irregular exceptions, conditioned changes and loans leave
// sounds that survive in a handful of words; real lexicons have few of them, because speakers
// replace a sound that has become marginal with its nearest common neighbour. Each century,
// each marginal sound merges away with probability `rate`. This runs outside the budget of
// regular changes, and without exceptions.
const MERGER = CATALOG.find(c => c.id === 'marginal-merger');
function regularize(L, gen, rng, rate) {
  const events = [];
  if (!rate || !MERGER) return events;
  const keys = summary(L).marginal.map(Ph.phonemeKey);
  for (const k of keys) {
    if (rng() >= rate) continue;
    const S = summary(L);
    const a = S.marginal.find(x => Ph.phonemeKey(x) === k);
    if (!a) continue;
    const rule = MERGER.build(S, rng, a);
    if (!rule) continue;
    const notation = ruleNotation(rule, S);
    const res = applyRule(L, rule, gen, rng, 0);
    if (res.affected) events.push({ gen, lin: L.id, kind: 'sound', id: rule.id, family: MERGER.family, name: rule.name, desc: rule.desc, notation, ...res });
  }
  return events;
}

// ---------- coining and borrowing words ----------
let lastCoinModel = null; // the word a coinage copied its shape from
function coinWord(L, rng) {
  const S = summary(L);
  const entries = [...L.entries.values()];
  const model = pick(rng, entries); lastCoinModel = model.gloss;
  const tmpl = model.form;
  const C = S.inv.filter(s => isC(s) && !s.syl), Vw = S.inv.filter(isV);
  const wC = C.map(s => ({ s, w: s._n })), wV = Vw.map(s => ({ s, w: s._n }));
  const out = tmpl.map(s => {
    const src = isV(s) ? wV : wC;
    if (!src.length) return clone(s);
    const x = clone(weighted(rng, src).s); delete x._n; x.stress = false; return x;
  });
  return Ph.applyStress(out, L.stressRule === 'free' ? 'free' : L.stressRule);
}

function makeSuffix(L, rng) {
  const S = summary(L);
  const pref = ['k', 'l', 'n', 't', 't͡s', 'r', 's', 'ɾ'];
  const cs = S.inv.filter(x => isC(x) && !x.syl && pref.includes(Ph.phonemeKey(x)));
  const c = cs.length ? clone(pick(rng, cs)) : clone(S.inv.find(x => isC(x) && !x.syl) || { t: 'C', place: 'alv', manner: 'lat', voice: true });
  delete c._n; c.stress = false;
  const v = clone(S.commonVowel);
  const vs = S.inv.filter(x => isV(x) && !x.long && !x.nas);
  const v2 = vs.length ? Object.assign(clone(pick(rng, vs)), { stress: false }) : clone(v); delete v2._n;
  const segs = S.finalCRatio > 0.4 ? [v2, c] : [v2, c, v];
  return { segs, ipa: Ph.render(segs, { noStress: true }) };
}

function adaptLoan(donorForm, L, rng, keepForeign) {
  const S = summary(L);
  const tgt = S.inv;
  let out = [];
  const foreign = [];
  for (const s of donorForm) {
    const k = Ph.phonemeKey(s);
    if (S.invMap.has(k)) { out.push(clone(s)); continue; }
    if (rng() < keepForeign) { out.push(clone(s)); foreign.push(k); continue; }
    let best = null, bd = 1e9;
    for (const t of tgt) { const d = Ph.distance(s, t); if (d < bd) { bd = d; best = t; } }
    if (best && bd < 50) { const b = clone(best); delete b._n; b.stress = s.stress; out.push(b); }
    else if (isNuc(s)) out.push(clone(S.commonVowel));
  }
  // phonotactic repair
  const v = () => clone(S.commonVowel);
  if (S.finalCRatio < 0.05 && isC(out[out.length - 1])) out.push(v());
  if (S.maxCluster <= 1) {
    const o = []; for (let i = 0; i < out.length; i++) { o.push(out[i]); if (isC(out[i]) && !out[i].syl && isC(out[i + 1]) && !out[i + 1].syl) o.push(v()); } out = o;
  }
  if (!out.some(isNuc)) out.push(v());
  if (L.stressRule === 'free' && !out.some(s => s.stress)) Ph.applyStress(out, 'penult');
  Ph.applyStress(out, L.stressRule);
  return { form: out, foreign };
}

// A word that sounds exactly like another is replaced this many times as fast: measured on 23 attested
// ancestors in IE-CoR and their descendants, 1.75 (95% 0.48–5.63; tools/homophone-replacement.js,
// docs/MEASURED.md section 14). Few homophones, so a wide interval.
const HOMOPHONE_FACTOR = 1.75;
// The measured rates are averages over real words, about 10% of which share their form with another
// (median of 103 languages), so the ordinary word's rate is a little below the average.
const HOMOPHONE_BASE = 1 / (1 + 0.1 * (HOMOPHONE_FACTOR - 1));
// Where home-made replacements come from (MEASURED.md sections 17 and 20): IE-CoR's etymologies and the
// sister languages of CLICS. 'related': an existing word outside Panini's list took over; it is made as a
// word built on a related one, which is what most such words are. A way with no source in the language
// falls back on the others and then on related words; only 'new' is an invented word.
const HOME = [{ way: 'shift', w: 33 }, { way: 'derived', w: 28 }, { way: 'compound', w: 4 }, { way: 'related', w: 32 }, { way: 'new', w: 2 }, { way: 'diminutive', w: 1 }];
// A family leans toward stretching words or building them: its share of stretching (shiftShare, SHIFT_SHARE
// below; spread measured across 48 families) moves the first three's total between them, by the odds.
function homeWays(share) {
  if (share == null) return HOME;
  const odds = share / (1 - share) / (SHIFT_SHARE.mean / (1 - SHIFT_SHARE.mean)), S = 33 * odds, T = 65 / (S + 32);
  return HOME.map(h => h.way === 'shift' ? { way: 'shift', w: S * T } : h.way === 'derived' || h.way === 'compound' ? { way: h.way, w: h.w * T } : h);
}
const drawShare = rng => Math.min(SHIFT_SHARE.max, Math.max(SHIFT_SHARE.min, SHIFT_SHARE.mean + SHIFT_SHARE.sd * gauss(rng)));
// When a word takes over another meaning, its old meaning often gets a new word at once: set so that the
// old meaning still has the same word in about 43% of shifts, as between sister languages (tools/shift-sources.js).
const SOURCE_RENAMED = 0.4;
// different enough to count as another word: borrowing a cousin's near-identical word changes nothing
function unlike(a, b) { const x = new Set(a.filter(isC).map(Ph.phonemeKey)), y = b.filter(isC).map(Ph.phonemeKey); const n = y.filter(k => x.has(k)).length; return n / Math.max(1, x.size, y.length) < 0.5; }
function lexicalStep(L, gen, rng, opts, contact) { return hold(L, () => lexicalStep1(L, gen, rng, opts, contact)); }
function lexicalStep1(L, gen, rng, opts, contact) {
  const events = [];
  const homo = new Map();
  for (const e of L.entries.values()) { if (Gr.isMarker(e.gloss)) continue; const k = key(e.form); if (!homo.has(k)) homo.set(k, []); homo.get(k).push(e.gloss); }
  const I = contact ? contact.intensity : 0;
  const donor = contact ? contact.donor : null;
  const loanScale = contact && contact.kind === 'shift' ? 0.35 : 1;

  const near = opts.near || [], stretched = stretchedWords(L);
  // Where the new word comes from. A loan first: from the contact language by its intensity, or from a
  // language spoken alongside with the meaning's borrowed share in WOLD. Otherwise one of HOME.
  const replace = (e, homophoneWith) => {
    const old = ipa(e.form), here = key(e.form);
    const why = homophoneWith ? ` (its old word ${old} had become identical to the word for ‘${homophoneWith}’)` : '';
    let note, origin, form, vacated = null;
    const take = (d, from, keepForeign) => {
      const a = adaptLoan(from, L, rng, keepForeign), name = d.short || d.name;
      form = a.form; origin = { type: 'loan', gen, source: name, sourceForm: ipa(from) }; note = `borrowed from ${name} ${ipa(from)}`;
      events.push({ gen, kind: 'loan', gloss: e.gloss, from: old, to: ipa(form), source: name, sourceForm: ipa(from), foreign: a.foreign, replaced: true, why });
    };
    const de = donor && donor.entries.get(e.gloss), wD = de ? I * e.borrow * 8 * loanScale : 0;
    if (wD && rng() < wD / (wD + 2) && !(e.origin.type === 'loan' && e.origin.source === donor.short && gen - e.origin.gen < 6)) take(donor, de.form, contact.keepForeign);
    else {
      const lenders = near.filter(d => d.entries.has(e.gloss) && unlike(d.entries.get(e.gloss).form, e.form));
      if (lenders.length && rng() < borrowedShare(e)) { const d = pick(rng, lenders); take(d, d.entries.get(e.gloss).form, 0.1); }
    }
    if (!form) {
      const A = routes(e.gloss), has = g => L.entries.has(g) && key(L.entries.get(g).form) !== here;
      const way = weighted(rng, homeWays(opts.shiftShare)).way, choose = l => weighted(rng, l.map(r => ({ w: r[r.length - 1], r })));
      const shift = l => {
        const r = choose(l.filter(r => has(r[0]) && !stretched.has(r[0]))); if (!r) return;
        const src = r.r[0]; form = L.entries.get(src).form.map(clone); origin = { type: 'shift', gen, from: src }; note = `the word for ‘${src}’ took over this meaning`;
        stretched.add(src); stretched.add(e.gloss); if (rng() < (opts.renamed ?? SOURCE_RENAMED)) vacated = src;
        events.push({ gen, kind: 'shift', gloss: e.gloss, from: old, to: ipa(form), src, why });
      };
      const derive = l => {
        const r = choose(l.filter(r => has(r[0]))); if (!r) return;
        const src = r.r[0], sf = affix(L, e.gloss, rng, gen), si = key(sf.form); form = withSuffix(L, L.entries.get(src).form, sf.form); origin = { type: 'derived', gen, from: src, suffix: si };
        note = `a word built on ‘${src}’ with -${si} took over`; events.push({ gen, kind: 'derived', gloss: e.gloss, from: old, to: ipa(form), src, suffix: si, why });
      };
      const compound = () => {
        const r = choose((D.COMPOUNDS[e.gloss] ? [[...D.COMPOUNDS[e.gloss], 100]] : []).concat(A.compound).filter(r => has(r[0]) && has(r[1]))); if (!r) return;
        const parts = ordered(L, r.r); form = joined(L, L.entries.get(parts[0]).form, L.entries.get(parts[1]).form); origin = { type: 'compound', gen, parts };
        note = `new compound of ‘${parts[0]}’ + ‘${parts[1]}’`; events.push({ gen, kind: 'compound', gloss: e.gloss, from: old, to: ipa(form), parts, why });
      };
      const longer = (sf, what) => { const si = key(sf.form); form = withSuffix(L, e.form, sf.form); origin = { type: 'derived', gen, base: old, suffix: si }; note = `${what} ${old} + -${si} replaced the plain word`; events.push({ gen, kind: 'derived', gloss: e.gloss, from: old, to: ipa(form), suffix: si, why }); };
      const tries = { shift: () => shift(A.shift), derived: () => derive(A.part), compound };
      if (way === 'diminutive' && ['body', 'animal', 'nature', 'kin', 'material'].includes(e.field)) longer(diminutive(L, rng, gen), 'the diminutive');
      else if (way !== 'new') {
        if (tries[way]) tries[way]();
        if (!form) derive(A.part.concat(A.shift));
        if (!form) derive(A.far);
        if (!form) compound();
        if (!form) shift(A.shift);
        if (!form && !(e.origin.type === 'derived' && e.origin.base)) longer(affix(L, e.gloss, rng, gen), 'a longer form');
      }
      if (!form) { form = coinWord(L, rng); origin = { type: 'coined', gen }; note = 'a newly invented word'; events.push({ gen, kind: 'coined', gloss: e.gloss, from: old, to: ipa(form), why }); }
    }
    if (key(form) === here) return;
    e.form = form; e.origin = origin; touch(L);
    e.history.push({ gen, ipa: ipa(form), note, origin, replaced: old });
    if (vacated) replace(L.entries.get(vacated), e.gloss);
  };

  for (const e of shuffle(rng, [...L.entries.values()])) {
    if (Gr.isMarker(e.gloss)) continue; // markers and suffixes change through grammarStep, not by replacement
    let r = opts.lexRate * turnover(e) * HOMOPHONE_BASE;
    const k = key(e.form);
    const others = (homo.get(k) || []).filter(g => g !== e.gloss);
    if (others.length) r *= HOMOPHONE_FACTOR;
    if (donor && donor.entries.has(e.gloss)) r += I * e.borrow * 0.22 * loanScale;
    const last = e.history[e.history.length - 1];
    if (last.replaced && gen - last.gen < 3) continue; // a fresh word is not replaced again right away
    if (rng() < r) replace(e, others[0]);
  }

  // new concepts arriving with contact (or, rarely, invented at home)
  const allGlosses = new Set([...(donor ? donor.entries.keys() : []), ...Object.keys(D.MEANINGS)]);
  for (const g of allGlosses) {
    if (L.entries.has(g)) continue;
    if (opts.unknown && opts.unknown.has(g)) continue; // a thing of a later era
    const mi = meaningInfo(g);
    const de = donor && donor.entries.get(g);
    if (de && rng() < I * mi.borrow * 0.6 * (contact.kind === 'shift' ? 0.6 : 1)) {
      const a = adaptLoan(de.form, L, rng, contact.keepForeign);
      touch(L);
      L.entries.set(g, newEntry(g, a.form, { type: 'loan', gen, source: donor.short, sourceForm: ipa(de.form), newConcept: true }, gen, `borrowed from ${donor.short} ${ipa(de.form)} along with the thing itself`));
      events.push({ gen, kind: 'loan', gloss: g, to: ipa(a.form), source: donor.short, sourceForm: ipa(de.form), foreign: a.foreign, newConcept: true });
    } else if (D.MEANINGS[g] && rng() < 0.006) {
      const comp = D.COMPOUNDS[g] && ordered(L, D.COMPOUNDS[g]);
      if (comp && comp.every(p => L.entries.has(p))) {
        const form = [...L.entries.get(comp[0]).form, ...L.entries.get(comp[1]).form].map(clone).map(s => Object.assign(s, { stress: false }));
        Ph.applyStress(form, L.stressRule === 'free' ? 'free' : L.stressRule);
        touch(L);
      L.entries.set(g, newEntry(g, form, { type: 'compound', gen, parts: comp, newConcept: true }, gen, `new word for a new thing: ‘${comp[0]}’ + ‘${comp[1]}’`));
        events.push({ gen, kind: 'compound', gloss: g, to: ipa(form), parts: comp, newConcept: true });
      }
    }
  }
  return events;
}

// ---------- things of a new era, and their words ----------
// When an era begins (cfg.arrivals), each of its things reaches each language at a century of its own,
// evenly spread over ARRIVAL_SPAN centuries. If another language alive (or the contact language) has a
// word for it, the word is borrowed with the share WOLD found borrowed; otherwise it is made at home from
// the CLICS routes: an old word stretched (a shift) or a longer word built, in the run's own proportion,
// each route weighted by how often the world's languages show it. No route: the other method, then a
// new word. docs/MEASURED.md section 16.
const ARRIVAL_SPAN = 3;
// share of new meanings named by stretching a word rather than building one: mean and spread over the 12
// families with enough data (tools/clics-mechanism.js: Austronesian .90 … Tai-Kadai .40)
const SHIFT_SHARE = { mean: 0.73, sd: 0.12, min: 0.4, max: 0.9 };
function nameNewThing(L, g, borrowed, sources, gen, rng, shiftShare, keepForeign) {
  const has = x => L.entries.has(x), form = x => L.entries.get(x).form.map(clone);
  const enter = (f, origin, note, ev) => {
    touch(L);
    L.entries.set(g, newEntry(g, f, Object.assign({ gen, newConcept: true }, origin), gen, note));
    return Object.assign({ gen, gloss: g, to: ipa(f), newConcept: true }, ev);
  };
  if (sources.length && rng() < borrowed) {
    const d = pick(rng, sources), from = d.entries.get(g).form, a = adaptLoan(from, L, rng, keepForeign), name = d.short || d.name;
    return enter(a.form, { type: 'loan', source: name, sourceForm: ipa(from) }, `borrowed from ${name} ${ipa(from)} along with the thing itself`, { kind: 'loan', source: name, sourceForm: ipa(from), foreign: a.foreign });
  }
  const A = routes(g), taken = stretchedWords(L);
  const shifts = A.shift.filter(r => has(r[0]) && !taken.has(r[0])).map(r => ({ w: r[1], r, type: 'shift' }));
  const builds = [...A.part.filter(r => has(r[0])).map(r => ({ w: r[1], r, type: 'part' })), ...A.compound.filter(r => has(r[0]) && has(r[1])).map(r => ({ w: r[2], r, type: 'compound' }))];
  const first = rng() < shiftShare ? shifts : builds, far = A.far.filter(r => has(r[0])).map(r => ({ w: r[1], r, type: 'part' }));
  const ch = weighted(rng, first.length ? first : first === shifts && builds.length ? builds : shifts.length ? shifts : far);
  if (!ch) return enter(coinWord(L, rng), { type: 'coined' }, 'a new word for a new thing', { kind: 'coined' });
  if (ch.type === 'shift') return enter(form(ch.r[0]), { type: 'shift', from: ch.r[0] }, `the word for ‘${ch.r[0]}’ was stretched to the new thing`, { kind: 'shift', src: ch.r[0] });
  const base = L.entries.get(ch.r[0]).form;
  if (ch.type === 'compound') { const parts = ordered(L, ch.r); return enter(joined(L, L.entries.get(parts[0]).form, L.entries.get(parts[1]).form), { type: 'compound', parts }, `new word for a new thing: ‘${parts[0]}’ + ‘${parts[1]}’`, { kind: 'compound', parts }); }
  const sf = affix(L, g, rng, gen), si = key(sf.form);
  return enter(withSuffix(L, base, sf.form), { type: 'derived', base: ipa(base), from: ch.r[0], suffix: si }, `new word for a new thing, built on ‘${ch.r[0]}’ with -${si}`, { kind: 'derived', src: ch.r[0], suffix: si });
}
// One century of arrivals over all the languages alive. ctx.cfg.arrivals: [{ era, at, words: [[meaning, share borrowed]] }]
function arrivalStep(ctx, gen, alive, donor) {
  const rng = ctx.arng;
  for (const a of ctx.cfg.arrivals) {
    if (gen < a.at || gen >= a.at + ARRIVAL_SPAN) continue;
    const p = 1 / (a.at + ARRIVAL_SPAN - gen); // even over the span, and certain in its last century
    for (const [g, borrowed] of shuffle(rng, a.words)) {
      ctx.unknown.delete(g);
      for (const lin of shuffle(rng, alive)) {
        if (lin.L.entries.has(g) || rng() >= p) continue;
        const near = alive.filter(l => l !== lin && l.L.entries.has(g)).map(l => ({ name: l.name, entries: l.L.entries }));
        if (donor && donor.entries.has(g)) near.push(donor);
        if (!lin.L._held) { summary(lin.L); lin.L._held = true; }
        const ev = nameNewThing(lin.L, g, borrowed, near, gen, rng, lin.shiftShare ?? SHIFT_SHARE.mean, 0.1);
        ev.lin = lin.id; lin.events.push(ev);
      }
    }
  }
  for (const lin of alive) if (lin.L._held) { lin.L._held = false; touch(lin.L); }
}

// ---------- substrate / language-shift effects on sound ----------
function substrateStep(L, gen, rng, contact) {
  const events = [];
  if (rng() > contact.intensity * 0.55) return events;
  const S = summary(L), DS = summary(contact.donor);
  const opts = [];
  if (contact.donor.stressRule !== 'free' && contact.donor.stressRule !== L.stressRule) opts.push({ w: 1, type: 'stress' });
  const missing = S.inv.filter(s => !DS.invMap.has(Ph.phonemeKey(s)) && s._n >= 2);
  if (missing.length) opts.push({ w: 3, type: 'merge' });
  if (S.inv.some(s => isV(s) && s.long) && !DS.inv.some(s => isV(s) && s.long)) opts.push({ w: 1, type: 'length' });
  const ch = weighted(rng, opts);
  if (!ch) return events;
  let rule;
  if (ch.type === 'stress') {
    const r = contact.donor.stressRule;
    rule = { id: 'contact-stress', name: `Stress pattern copied from ${contact.donor.short}`, desc: `Speakers shifting from ${contact.donor.short} carry over its stress on the ${{ initial: 'first', penult: 'second-to-last', final: 'last' }[r]} syllable.`, notation: `stress > ${r}`, newStressRule: r, applyWord: w => Ph.applyStress(w.map(clone), r) };
  } else if (ch.type === 'length') {
    rule = { id: 'contact-length', name: `Vowel length lost under ${contact.donor.short} influence`, desc: `${contact.donor.short} has no long vowels, and the shifting speakers do not keep the distinction.`, notation: 'Vː > V', applyWord: w => w.some(s => isV(s) && s.long) ? w.map(s => isV(s) && s.long ? Object.assign(clone(s), { long: false }) : s) : w };
  } else {
    const m = pick(rng, missing);
    const mk = Ph.phonemeKey(m);
    let best = null, bd = 1e9; for (const t of DS.inv) { const d = Ph.distance(m, t); if (d < bd) { bd = d; best = t; } }
    if (!best || bd > 6) return events;
    const bk = Ph.phonemeKey(best);
    rule = { id: 'contact-merger', name: `${mk} replaced by ${bk}`, desc: `${contact.donor.short} has no ${mk}. Shifting speakers substitute their own ${bk}, and the substitution spreads to the whole community.`, notation: `${mk} > ${bk}`, applyWord: w => w.some(s => Ph.phonemeKey(s) === mk) ? w.map(s => Ph.phonemeKey(s) === mk ? Object.assign(clone(best), { stress: s.stress, _n: undefined }) : s) : w };
  }
  const res = applyRule(L, rule, gen, rng, 0);
  if (res.affected) events.push({ gen, kind: 'sound', contact: true, id: rule.id, family: 'contact', name: rule.name, desc: rule.desc, notation: rule.notation, ...res });
  return events;
}

// ---------- snapshots ----------
// a few words saying where a word came from, for the word tables
function originLabel(o) {
  switch (o.type) {
    case 'loan': return `from ${o.source}`;
    case 'shift': return `from ‘${o.from}’`;
    case 'compound': return o.parts ? `‘${o.parts[0]}’ + ‘${o.parts[1]}’` : 'compound';
    case 'derived': return o.from ? `‘${o.from}’ + -${o.suffix}` : o.suffix ? `diminutive -${o.suffix}` : 'derived';
    case 'coined': return 'new';
    default: return '';
  }
}
function snapshot(L, gen, rates) {
  const words = {};
  const comp = { inherited: 0, derived: 0, shift: 0, compound: 0, loan: 0, coined: 0 };
  for (const e of L.entries.values()) {
    // an unchanged word keeps the same record from one century to the next, which keeps long runs small
    if (!e._rec || e._recForm !== e.form || e._recOrigin !== e.origin) { e._rec = [ipaOf(e.form), e.origin.type, originLabel(e.origin)]; e._recForm = e.form; e._recOrigin = e.origin; }
    words[e.gloss] = e._rec; comp[e.origin.type]++;
  }
  return { gen, words, comp, stressRule: L.stressRule, rates, grammar: L.grammar ? Gr.copy(L.grammar) : null };
}

// Sound inventory of a snapshot (computed on demand by the page)
function inventoryOf(words) {
  const inv = new Map();
  for (const [form] of Object.values(words)) {
    for (const s of Ph.parse(form).segs) { const k = Ph.phonemeKey(s); if (!inv.has(k)) inv.set(k, { key: k, seg: Object.assign(s, { stress: false }), n: 0 }); inv.get(k).n++; }
  }
  return [...inv.values()];
}

// ---------- relaxed clocks ----------
// One rate per branch drives both sound change (e^x) and word replacement (e^(lexTie·(x − family pace))), so a
// conservative language is conservative in both. Irregularity and borrowing have clocks of their own.
// Uncorrelated: every branch draws its own log-rate multipliers, x ~ N(family pace, branchSpread), whatever
// its parent's were, and they drift a little along the branch (sigma per century, pulled back by theta).
// branchSpread is fitted to sister languages (tools/clock-uncorrelated.js, docs/MEASURED.md section 13).
// The family pace is 0, except that an invented family pattern draws one for the sound clock (tau,
// src/tablechange.js SYNTH); a measured family's table carries its own. Each change family also has an
// inherited "tendency" process, so related languages lean the same way in the hand-written catalog
// (Sapir's drift).
const FAMILIES = [...new Set(CATALOG.map(c => c.family))];
const CLOCKS = ['sound', 'irr', 'borrow'];
const tieWords = (c, cfg) => { c.lex = cfg.fixedRates ? 0 : cfg.lexTie * (c.sound - (c.pace || 0)); return c; };
const DEFAULTS = {
  centuries: 10,
  lambda: 0.17, mu: 0.03,                           // birth-death: splits (fitted, tools/split-rate.js) and extinctions per lineage per century
  nLanguages: 10, nMode: 'random',                  // languages alive at the end: 'exactly' N (conditioned), 'about' N (expected value), 'atmost' N (cap) or 'random' (any)
  spread: 1,                                        // 'about' mode: 1 = the natural birth-death spread; smaller = tighter around N
  soundRate: 1.5, lexRate: 1, irregularity: 0.03, // rates for a lineage whose clock sits at the mean (lexRate: 1 = the measured replacement rates; soundRate: hand-written changes per century, used only with the table off)
  typicality: 0.5,                                  // pull away from sounds rare in the world's languages (PHOIBLE; 0 = off, see previewRule)
  statePull: 4,                                     // strength β of the pull toward real languages' profile (0 = off; fitted, MEASURED.md section 10)
  table: 'synthetic', tableScale: 0.14,               // measured change table: a family, 'synthetic[:base]' (an invented family pattern, MEASURED.md section 12) or 'off' (the hand-written catalog only); fitted pace (docs/MEASURED.md)
  regularize: 0.1,                                  // chance per century that each marginal sound merges away (see regularize)
  profile: 'hand', strictness: 300,                // change profile (see drawProfile) and how closely a run follows it
  sigma: 0.094, theta: 0.0055,                      // clock drift and pull back to the average, per century (fitted, MEASURED.md section 13)
  lexTie: 0.6,                                      // how strongly the branch's rate moves word replacement, against sound change (1 = equally; tools/clock-words.js, MEASURED.md section 22)
  branchSpread: 0.55,                                // spread of a new branch's log rate around its family's pace (fitted, MEASURED.md section 13)
  tendSigma: 0.15,                                   // diffusion of per-family tendencies
  burstProb: 0.03, burstChanges: 3, burstLex: 4,    // rare bursts of change right after a split
  fixedRates: false,
};
function gauss(rng) { let u = 0, v = 0; while (!u) u = rng(); while (!v) v = rng(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); }
const drift = (x, rng, sigma, theta = 0) => x - theta * x + sigma * gauss(rng);

function copyLanguage(L) {
  const C = { name: L.name, short: L.short, stressRule: L.stressRule, grammar: L.grammar ? Gr.copy(L.grammar) : null, entries: new Map(), problems: [] };
  for (const [g, e] of L.entries) C.entries.set(g, Object.assign({}, e, { history: e.history.slice() }));
  return C;
}

const NAME_ENDS = ['ic', 'ish', 'an', 'ese', 'ian', 'i', 'ar', 'ene'];
function nameFrom(L, rng, taken) {
  const es = [...L.entries.values()];
  for (let t = 0; t < 30; t++) {
    let r = romanize(ipa(pick(rng, es).form));
    if (r.length < 2) continue;
    r = r.slice(0, 3 + Math.floor(rng() * 3)).replace(/[aeiou]+$/, '');
    if (r.length < 2) continue;
    const nm = r[0].toUpperCase() + r.slice(1) + pick(rng, NAME_ENDS);
    if (!taken.has(nm)) { taken.add(nm); return nm; }
  }
  const nm = 'Lineage ' + (taken.size + 1); taken.add(nm); return nm;
}

// ---------- the tree ----------
// The tree is generated first, without any language, because that makes conditioning cheap.
// Every mode conditions on survival: a family that dies out entirely is redrawn.
//   'about'   N: lambda is calibrated so the expected number of surviving languages is N. With
//              spread = 1 the count then varies as a birth-death process naturally does (roughly
//              geometric). With spread < 1 a target count is drawn from a tighter distribution
//              with mean N and the tree is conditioned on that target.
//   'exactly' N: redrawn until exactly N languages are alive at the end.
//   'atmost'  N: splits that would push the number alive above N are suppressed
//              (a diversity-dependent birth-death process).
//   'random'  : plain birth-death with the given lambda and mu; the first family that survives is
//              used, whatever its size (redrawn only if it would exceed MAX_ALIVE, for speed).
function growOnce(rng, cfg, lambda, cap, abortAbove) {
  const pDie = 1 - Math.exp(-cfg.mu);
  const T = Array.from({ length: cfg.starters || 1 }, (_, id) => ({ id, parent: null, born: 0, end: null, endType: null, children: [] }));
  let living = T.length;
  for (let gen = 1; gen < cfg.centuries && living > 0; gen++) {
    for (const lin of T.filter(l => l.end == null)) {
      if (rng() < pDie) { lin.end = gen; lin.endType = 'extinct'; living--; continue; }
      let k = poisson(rng, lambda);
      if (cap != null) k = Math.min(k, cap - living);
      if (k > 0) {
        lin.end = gen; lin.endType = 'split'; living += k;
        for (let j = 0; j <= k; j++) {
          const c = { id: T.length, parent: lin.id, born: gen, end: null, endType: null, children: [], burst: rng() < cfg.burstProb };
          T.push(c); lin.children.push(c.id);
        }
      }
    }
    if (abortAbove != null && living > abortAbove) return { T, alive: living, aborted: true };
  }
  for (const l of T) if (l.end == null) { l.end = cfg.centuries; l.endType = 'alive'; }
  return { T, alive: T.filter(l => l.endType === 'alive').length, aborted: false };
}

// Expected number of surviving languages for a splitting rate, estimated by simulating many
// trees with fixed seeds (the closed-form birth-death mean does not match whole-century steps).
const CAL_CACHE = new Map();
function meanSurvivors(lambda, cfg, M) {
  let sum = 0, n = 0;
  for (let i = 0; i < M; i++) {
    const r = growOnce(makeRng('calibrate|' + i), Object.assign({}, cfg, { burstProb: 0 }), lambda, null, 400);
    if (r.alive === 0) continue;
    sum += r.aborted ? 400 : r.alive; n++;
  }
  return n ? sum / n : 0;
}
function calibrateLambda(E, cfg) {
  const key = [E, cfg.mu, cfg.centuries, cfg.starters || 1].join('|');
  if (CAL_CACHE.has(key)) return CAL_CACHE.get(key);
  let lo = 0.001, hi = 1.2;
  for (let it = 0; it < 22; it++) {
    const mid = (lo + hi) / 2;
    if (meanSurvivors(mid, cfg, 1000) < E) lo = mid; else hi = mid;
  }
  const lam = (lo + hi) / 2;
  CAL_CACHE.set(key, lam);
  return lam;
}
function gammaSample(rng, k, theta) { // Marsaglia & Tsang; for k < 1, boost and rescale
  if (k < 1) return gammaSample(rng, k + 1, theta) * Math.pow(rng(), 1 / k);
  const d = k - 1 / 3, c = 1 / Math.sqrt(9 * d);
  for (;;) {
    let x, v; do { x = gauss(rng); v = 1 + c * x; } while (v <= 0);
    v = v * v * v; const u = rng();
    if (u < 1 - 0.0331 * x ** 4 || Math.log(u) < 0.5 * x * x + d * (1 - v + Math.log(v))) return d * v * theta;
  }
}

const MAX_ALIVE = 40;
function generateTree(cfg, seed) {
  const N = Math.max(1, cfg.nLanguages | 0);
  let lambda = cfg.lambda, target = N, mode = cfg.nMode;
  const info = { target: N, mode, lambdaUsed: lambda };
  if (mode === 'about') {
    lambda = N === 1 ? Math.min(cfg.lambda, cfg.mu) : calibrateLambda(N, cfg);
    info.lambdaUsed = lambda;
    if ((cfg.spread ?? 1) >= 0.999 || N === 1) {
      for (let attempt = 1; attempt <= 5000; attempt++) {
        const r = growOnce(makeRng(seed + '|tree|' + attempt), cfg, lambda, null, 400);
        if (r.aborted || r.alive === 0) continue;
        return Object.assign(info, { tree: r.T, attempts: attempt, alive: r.alive, hit: true });
      }
    } else {
      // tighter than natural: target count = 1 + negative binomial with mean N - 1 (a gamma-Poisson
      // mixture with shape k = 1 / spread^2; k = 1 would be the natural geometric spread)
      const trng = makeRng(seed + '|target');
      const k = 1 / (cfg.spread * cfg.spread);
      target = 1 + poisson(trng, gammaSample(trng, k, (N - 1) / k));
      info.target = target; info.drawnTarget = true;
      mode = 'exactly';
    }
  }
  if (mode === 'random') {
    for (let attempt = 1; attempt <= 5000; attempt++) {
      const r = growOnce(makeRng(seed + '|tree|' + attempt), cfg, lambda, null, MAX_ALIVE);
      if (r.aborted || r.alive === 0) continue;
      return Object.assign(info, { tree: r.T, attempts: attempt, alive: r.alive, target: r.alive, hit: true });
    }
  }
  const exact = mode === 'exactly';
  let best = null;
  const maxAttempts = exact ? 20000 : 2000;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    const r = growOnce(makeRng(seed + '|tree|' + attempt), cfg, lambda, exact ? null : N, exact ? 4 * target + 8 : null);
    if (r.aborted || r.alive === 0) continue;
    if (!exact || r.alive === target) return Object.assign(info, { tree: r.T, attempts: attempt, alive: r.alive, hit: true });
    if (!best || Math.abs(r.alive - target) < Math.abs(best.alive - target)) best = { tree: r.T, alive: r.alive };
  }
  if (best) return Object.assign(info, { tree: best.tree, attempts: maxAttempts, alive: best.alive, hit: false });
  return Object.assign(info, { tree: [{ id: 0, parent: null, born: 0, end: cfg.centuries, endType: 'alive', children: [] }], attempts: maxAttempts, alive: 1, hit: false, neverSurvived: true });
}

// ---------- main entry ----------
// A generator so the page can run it a century at a time without freezing.
function* simulateSteps(userCfg) {
  const cfg = Object.assign({}, DEFAULTS, userCfg);
  const seed = cfg.seed || 'panini';
  // a synthetic family pattern is fixed by the run's seed (src/tablechange.js); a continued run keeps it
  if (typeof cfg.table === 'string' && cfg.table.startsWith('synthetic') && !cfg.table.includes('#')) cfg.table += '#' + seed;
  CUSTOM_FIELDS = cfg.customFields || {};
  const pre = cfg.prehistory ? yield* prehistorySteps(cfg, seed) : null;
  const node = pre && pre.run.lineages[pre.node];
  const startSpec = node ? { name: cfg.start.name || node.name, stress: node.L.stressRule } : cfg.start.random ? randomLanguage(makeRng(seed + '|gen-root'), cfg.start.name, cfg.era) : cfg.start;
  const treeInfo = generateTree(cfg, seed);
  const T = treeInfo.tree;
  const clockRng = makeRng(seed + '|clocks');
  const L0 = node ? settledLanguage(node, startSpec.name, pre) : makeLanguage(startSpec, makeRng(seed + '|L0'));
  const taken = new Set();
  // an invented family's pace: one draw per run, for the sound clock of the root (inherited by all)
  const synthBase = typeof cfg.table === 'string' && cfg.table.startsWith('synthetic') && TC ? (/^synthetic:([^#]+)/.exec(cfg.table) || [])[1] || 'all' : null;
  const tau = synthBase ? ((TC.SYNTH[synthBase] || TC.SYNTH.all).tau || 0) : 0;
  const pace = tau * gauss(clockRng);
  const lineages = T.map(t => Object.assign({}, t, { name: null, snaps: [], events: [], recent: new Map(), rng: makeRng(seed + '|L' + t.id), burstPending: !!t.burst }));
  const root = lineages[0];
  root.L = L0; L0.id = 0; root.name = startSpec.name; taken.add(root.name);
  // a branch's rates: fresh around its family's pace
  const freshClocks = p => tieWords(Object.assign(Object.fromEntries(CLOCKS.map(k => [k, (k === 'sound' ? p : 0) + (cfg.fixedRates ? 0 : cfg.branchSpread * gauss(clockRng))])), { pace: p }), cfg);
  root.clocks = freshClocks(pace);
  root.tend = Object.fromEntries(FAMILIES.map(f => [f, 0]));
  if (node) { root.clocks = Object.assign({}, node.clocks); root.tend = Object.assign({}, node.tend); }
  const rate = (lin, k) => Math.exp(lin.clocks[k]);
  const ratesOf = lin => ({ sound: rate(lin, 'sound'), lex: rate(lin, 'lex'), irr: rate(lin, 'irr'), borrow: rate(lin, 'borrow') });
  root.table = node ? node.table : cfg.table;
  const shareRng = makeRng(seed + '|ways'); // a family's lean, inherited by all its languages
  root.shiftShare = node && node.shiftShare || cfg.shiftShare || drawShare(shareRng);
  root.snaps.push(snapshot(L0, 0, ratesOf(root)));
  // unrelated languages next door, each with its own words, grammar, family pattern and pace
  for (const o of lineages.slice(1).filter(l => l.parent == null)) {
    const spec = randomLanguage(makeRng(`${seed}|starter${o.id}`), null, cfg.era);
    const named = nameFromWords(Object.fromEntries(parseLexicon(spec.text).words.map(w => [w.gloss, [w.input]])), makeRng(`${seed}|starter-name${o.id}`), taken);
    o.name = 'Proto-' + (named || spec.short); spec.name = spec.short = o.name;
    o.L = makeLanguage(spec, makeRng(`${seed}|L0|${o.id}`)); o.L.id = o.id;
    o.shiftShare = drawShare(shareRng); o.table = synthBase ? `${cfg.table}~${o.id}` : cfg.table;
    o.clocks = freshClocks(tau * gauss(clockRng)); o.tend = Object.assign({}, root.tend);
    o.snaps.push(snapshot(o.L, 0, ratesOf(o)));
  }

  let Dn = null; const donorOut = { events: [], snaps: [] };
  const drng = makeRng(seed + '|donor');
  if (cfg.contact && cfg.contact.enabled) {
    const ds = cfg.contact.donor.random ? randomLanguage(makeRng(seed + '|gen-donor'), cfg.contact.donor.name, cfg.era) : cfg.contact.donor;
    Dn = makeLanguage(ds, drng); Dn.id = 'donor';
    donorOut.name = Dn.name; donorOut.short = Dn.short; donorOut.problems = Dn.problems;
    donorOut.snaps.push(snapshot(Dn, 0, null));
  }
  const drecent = new Map();
  // everything needed to run more centuries later (continueSteps) stays in ctx
  const weights = cfg.profile && cfg.profile !== 'hand' ? drawProfile(cfg.profile, cfg.strictness, makeRng(seed + '|profile')) : null;
  // meanings no one has a word for yet: those of eras after cfg.era, and those still to arrive
  const unknown = new Set();
  if (ERA && cfg.era) for (const e of ERA_IDS.slice(ERA_IDS.indexOf(cfg.era) + 1)) for (const [g] of ERA.ERAS[e].words) unknown.add(g);
  for (const a of cfg.arrivals || []) for (const [g] of a.words) unknown.add(g);
  const ctx = { cfg, lineages, taken, ratesOf, freshClocks, Dn, drng, drecent, donorOut, weights, unknown, arng: makeRng(seed + '|arrivals') };
  for (let gen = 1; gen <= cfg.centuries; gen++) {
    const alive = lineages.filter(l => l.born < gen && l.end >= gen || (l.id === 0 && l.end >= gen));
    centuryStep(ctx, gen, alive, true);
    yield { gen, total: cfg.centuries, living: alive.filter(l => !(l.end === gen && l.endType !== 'alive')).length + alive.filter(l => l.end === gen && l.endType === 'split').reduce((s, l) => s + l.children.length, 0) };
  }
  finishLineages(ctx);
  const R = { cfg, centuries: cfg.centuries, lineages, tree: { attempts: treeInfo.attempts, alive: treeInfo.alive, target: treeInfo.target, hit: treeInfo.hit, neverSurvived: !!treeInfo.neverSurvived, mode: treeInfo.mode, lambdaUsed: treeInfo.lambdaUsed, drawnTarget: !!treeInfo.drawnTarget },
    donor: Dn ? donorOut : null, windows: Dn ? cfg.contact.windows : [], problems: L0.problems, startText: startSpec.text, pre };
  Object.defineProperty(R, '_ctx', { value: ctx, enumerable: false });
  return R;
}

// ---------- prehistory ----------
// An invented language doesn't begin with words for iron and markets: a forager language (the paleo
// list) is grown into a family first, the later eras arriving on the way, and one language alive at the
// chosen era becomes the start of the run. cfg.prehistory: { era: 'paleo' | 'farming' | 'towns' |
// 'modern', centuries (25), starters (4 unrelated languages), languages (10, on average), node (a lineage id; random if left out), seed (the
// prehistory's own seed, if it isn't the run's: the same seed and node give the same language again), run (an
// earlier result's pre.run, to pick another language from it) }.
const PRE = { centuries: 25, languages: 10, starters: 4 };
function eraPlan(era, centuries, rng) { // the eras up to `era`, evenly spaced
  const eras = era === 'paleo' ? [] : ERA_IDS.slice(0, ERA_IDS.indexOf(era) + 1);
  return eras.map((e, i) => ({ era: e, label: ERA.ERAS[e].label, at: Math.max(1, Math.round(centuries * (i + 1) / (eras.length + 1))), words: ERA.ERAS[e].words.filter(w => rng() < w[2]).map(w => [w[0], w[1]]) }));
}
function* prehistorySteps(cfg, seed) {
  const P = Object.assign({}, PRE, cfg.prehistory), era = P.era || 'farming';
  const runSeed = seed; if (P.seed != null) seed = P.seed;
  const rng = makeRng(seed + '|pre');
  cfg.era = era;
  let run = P.run;
  if (!run) {
    const centuries = Math.max(era === 'paleo' ? 1 : ERA_IDS.length * (ARRIVAL_SPAN + 1), P.centuries | 0);
    const { prehistory, contact, ...rest } = cfg, start = cfg.start.text ? cfg.start : randomLanguage(makeRng(seed + '|pre-root'), null, 'paleo');
    const named = nameFromWords(Object.fromEntries(parseLexicon(start.text).words.map(w => [w.gloss, [w.input]])), makeRng(seed + '|pre-name'), new Set());
    const it = simulateSteps(Object.assign(rest, { seed: seed + '|pre', start: Object.assign({}, start, { name: P.name || 'Proto-' + (named || 'language') }), era: 'paleo', starters: P.starters, centuries, nMode: 'about', nLanguages: P.languages, spread: 0.3, arrivals: eraPlan(era, centuries, rng) }));
    let r = it.next();
    while (!r.done) { yield Object.assign({ prehistory: true }, r.value); r = it.next(); }
    run = r.value;
  }
  const living = run.lineages.filter(l => l.endType === 'alive');
  const node = living.some(l => l.id === P.node) ? P.node : pick(makeRng(runSeed + '|node'), living).id;
  return { run, node, era, centuries: run.centuries, arrivals: run.cfg.arrivals };
}
// the picked language as the start of a new run: its words count as inherited from here on, and their
// earlier history is kept with negative centuries and the name of the language it happened in
function settledLanguage(node, name, pre) {
  const L = copyLanguage(node.L); L.name = L.short = name;
  for (const e of L.entries.values()) {
    const before = e.origin;
    e.history = e.history.map(h => Object.assign({}, h, { gen: h.gen - pre.centuries, lin: 0, pre: pre.run.lineages[h.lin || 0].name }));
    e.origin = { type: 'inherited', gen: 0 };
    if (before.type !== 'inherited') e.before = { type: before.type, label: originLabel(before) };
  }
  return L;
}

// One century for the given living lineages: rate drift, sound change, word replacement, contact,
// then the splits the tree records for this century (daughters start as copies of the parent).
function centuryStep(ctx, gen, alive, withDonor) {
  const { cfg, lineages, ratesOf, Dn } = ctx;
  let window = null;
  if (Dn) {
    const active = cfg.contact.windows.filter(w => gen >= w.from && gen <= w.to);
    if (active.length) window = active.reduce((a, b) => (b.intensity > a.intensity ? b : a));
  }
  if (cfg.arrivals) arrivalStep(ctx, gen, alive, window ? Dn : null);
  for (const lin of alive) {
    const rng = lin.rng;
    if (!cfg.fixedRates) { for (const k of CLOCKS) { const m = k === 'sound' ? lin.clocks.pace || 0 : 0; lin.clocks[k] = m + drift(lin.clocks[k] - m, rng, cfg.sigma, cfg.theta); } tieWords(lin.clocks, cfg); }
    for (const f of FAMILIES) lin.tend[f] = drift(lin.tend[f] || 0, rng, cfg.tendSigma);
    const r = ratesOf(lin);
    const opts = { rate: cfg.soundRate * r.sound, lexRate: cfg.lexRate * r.lex, irregularity: Math.min(0.3, cfg.irregularity * r.irr), weights: ctx.weights, regularize: cfg.regularize, typicality: cfg.typicality, shiftShare: lin.shiftShare, table: lin.table || cfg.table, tableScale: cfg.tableScale, statePull: cfg.statePull, clock: r.sound, unknown: ctx.unknown };
    let extra = 0;
    if (lin.burstPending) { extra = poisson(rng, cfg.burstChanges); opts.lexRate *= cfg.burstLex; lin.burstPending = false; }
    let contact = null;
    if (window) {
      const I = Math.min(1, window.intensity * r.borrow);
      contact = { donor: Dn, intensity: I, kind: window.kind, keepForeign: window.kind === 'borrowing' ? I * I * 0.6 : 0.05 };
    }
    opts.extra = extra;
    const ev = soundChangeStep(lin.L, gen, rng, opts, lin.recent, lin.tend, poisson(rng, opts.rate) + extra);
    if (extra) ev.forEach(e => { e.burst = true; });
    opts.near = alive.filter(l => l !== lin).map(l => ({ name: l.name, entries: l.L.entries }));
    ev.push(...lexicalStep(lin.L, gen, rng, opts, contact));
    if (contact && contact.kind === 'shift') ev.push(...substrateStep(lin.L, gen, rng, contact));
    ev.push(...grammarStep(lin.L, gen, rng));
    ev.forEach(e => { e.lin = lin.id; });
    for (const e of lin.L.entries.values()) for (let h = e.history.length - 1; h >= 0 && e.history[h].lin == null; h--) e.history[h].lin = lin.id;
    lin.events.push(...ev);
    lin.snaps.push(snapshot(lin.L, gen, r));
  }
  if (Dn && withDonor) {
    const dev = soundChangeStep(Dn, gen, ctx.drng, { rate: cfg.soundRate, irregularity: cfg.irregularity, lexRate: cfg.lexRate }, ctx.drecent, null);
    dev.push(...lexicalStep(Dn, gen, ctx.drng, { lexRate: cfg.lexRate, unknown: ctx.unknown }, null));
    ctx.donorOut.events.push(...dev);
    ctx.donorOut.snaps.push(snapshot(Dn, gen, null));
  }
  for (const lin of alive) {
    if (lin.end !== gen || lin.endType !== 'split') continue;
    for (const cid of lin.children) {
      const child = lineages[cid];
      child.L = copyLanguage(lin.L); child.L.id = cid;
      child.clocks = ctx.freshClocks(lin.clocks.pace || 0); // an uncorrelated clock
      child.tend = Object.assign({}, lin.tend); child.table = lin.table; child.shiftShare = lin.shiftShare;
      child.name = nameFrom(child.L, child.rng, ctx.taken); child.L.name = child.name;
      child.snaps.push(Object.assign({}, lin.snaps[lin.snaps.length - 1], { rates: ratesOf(child) }));
    }
  }
}

// Public word lists for every lineage; working state is kept only for the living ones.
function finishLineages(ctx) {
  for (const lin of ctx.lineages) {
    if (lin.L) lin.entries = [...lin.L.entries.values()].map(e => ({ gloss: e.gloss, field: e.field, origin: e.origin, history: e.history }));
    if (lin.endType !== 'alive') { delete lin.L; delete lin.rng; delete lin.recent; delete lin.clocks; delete lin.tend; }
    for (const k of ['L', 'rng', 'recent', 'clocks', 'tend']) if (k in lin) Object.defineProperty(lin, k, { value: lin[k], enumerable: false, writable: true, configurable: true });
  }
  if (ctx.Dn) ctx.donorOut.entries = [...ctx.Dn.entries.values()].map(e => ({ gloss: e.gloss, field: e.field, origin: e.origin, history: e.history }));
}

// ---------- keep evolving a finished run ----------
// Runs `centuries` more centuries on the result of simulate(), in place. With `only` set to a
// living lineage's id, just that branch evolves (the others stay as they were); otherwise every
// living language does. The extension tree is a plain birth-death process with the run's lambda
// and mu, redrawn until at least one evolving lineage survives (and at most 40 are alive).
function* continueSteps(R, { centuries = 10, only = null, seed = 'more' } = {}) {
  const ctx = R._ctx;
  if (!ctx) throw new Error('This run cannot be continued');
  const { cfg, lineages } = ctx;
  const C0 = R.centuries, C1 = C0 + Math.max(1, centuries | 0);
  // `only`: one lineage id or a list of them (the living languages of one branch); null = all
  const onlySet = only == null ? null : new Set([].concat(only));
  const roots = lineages.filter(l => l.endType === 'alive' && l.end === C0 && (!onlySet || onlySet.has(l.id)));
  if (!roots.length) throw new Error('Pick a language that is still spoken');
  const lambda = R.tree.lambdaUsed || cfg.lambda, pDie = 1 - Math.exp(-cfg.mu);
  let plan = null;
  for (let attempt = 1; attempt <= 2000 && !plan; attempt++) {
    const rng = makeRng(`${cfg.seed}|${seed}|${C0}|${attempt}`);
    const T = roots.map(l => ({ ref: l.id, children: [], end: null, endType: null }));
    const others = lineages.filter(l => l.endType === 'alive' && !roots.includes(l)).length;
    let living = T.length;
    for (let gen = C0 + 1; gen < C1 && living > 0; gen++) {
      for (const n of T.filter(n => n.end == null)) {
        if (rng() < pDie) { n.end = gen; n.endType = 'extinct'; living--; continue; }
        const k = poisson(rng, lambda);
        if (k > 0) { n.end = gen; n.endType = 'split'; living += k; for (let j = 0; j <= k; j++) { const c = { parentNode: n, born: gen, children: [], end: null, endType: null, burst: rng() < cfg.burstProb }; T.push(c); n.children.push(c); } }
      }
      if (living + others > MAX_ALIVE) { living = -1; break; }
    }
    if (living > 0) plan = T;
  }
  if (!plan) throw new Error('Every continuation died out; try again with fewer centuries');
  // apply the plan: existing tips get a new end, new nodes become lineages
  const idOf = new Map();
  for (const n of plan) {
    if (n.ref != null) { idOf.set(n, n.ref); continue; }
    const parent = idOf.get(n.parentNode);
    const lin = { id: lineages.length, parent, born: n.born, end: null, endType: null, children: [], name: null, snaps: [], events: [], burstPending: !!n.burst };
    for (const k of ['recent', 'rng']) Object.defineProperty(lin, k, { value: k === 'recent' ? new Map() : makeRng(`${cfg.seed}|${seed}|L${lin.id}`), enumerable: false, writable: true, configurable: true });
    lineages.push(lin); idOf.set(n, lin.id); lineages[parent].children.push(lin.id);
  }
  for (const n of plan) { const lin = lineages[idOf.get(n)]; lin.end = n.end == null ? C1 : n.end; lin.endType = n.endType || 'alive'; }
  const evolving = new Set(plan.map(n => idOf.get(n)));
  for (let gen = C0 + 1; gen <= C1; gen++) {
    const alive = lineages.filter(l => evolving.has(l.id) && l.born < gen && l.end >= gen);
    centuryStep(ctx, gen, alive, only == null);
    yield { gen, total: C1 };
  }
  finishLineages(ctx);
  R.centuries = C1; R.cfg.centuries = C1;
  R.tree.alive = lineages.filter(l => l.endType === 'alive').length;
  return R;
}
function continueSim(R, opts) { const it = continueSteps(R, opts); let r = it.next(); while (!r.done) r = it.next(); return r.value; }

function simulate(cfg) {
  const it = simulateSteps(cfg);
  let r = it.next();
  while (!r.done) r = it.next();
  return r.value;
}

function nameFromWords(words, rng, taken) {
  const forms = Object.values(words).map(w => w[0]);
  for (let t = 0; t < 40; t++) {
    let r = romanize(pick(rng, forms));
    if (r.length < 2) continue;
    r = r.slice(0, 3 + Math.floor(rng() * 3)).replace(/[aeiou]+$/, '');
    if (r.length < 2) continue;
    const nm = r[0].toUpperCase() + r.slice(1) + pick(rng, NAME_ENDS);
    if (!taken.has(nm)) { taken.add(nm); return nm; }
  }
  return null;
}

const LANG_PROFILES = CD && CD.LANGS ? Object.fromEntries(Object.entries(CD.LANGS).map(([k, v]) => [k, v.label])) : {};
const API = { get TABLE_FAMILIES() { return TC && TC.data() ? TC.FAMILY_NAMES() : []; }, PROFILES, LANG_PROFILES, profileShares, simulate, simulateSteps, continueSteps, continueSim, generateTree, nameFromWords, DEFAULTS, parseLexicon, randomLanguage, makeRng, summarize, makeLanguage, inventoryOf, ERA_IDS, PRE };
if (typeof module !== 'undefined') module.exports = API; else window.Panini = API;
