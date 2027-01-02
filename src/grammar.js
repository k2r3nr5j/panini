// Panini — grammar: word order, grammatical markers, and turning a sentence into a language.
//
// A language's grammar is a small set of typological settings (word order, where adjectives and
// possessors go, prepositions or postpositions, how questions are asked) plus a set of
// grammatical MARKERS (plural, articles, tense, negation, cases ...). Each marker is realized as
// a separate word before or after its host, as a prefix or suffix, or not at all. The marker's
// form is a lexicon entry with a gloss like "~PL", so it goes through every sound change the
// rest of the language does.
//
// Over time the settings change rarely, and markers move along the grammaticalization cline:
// a separate word fuses into an affix, an affix eroded to almost nothing is lost, and a lost
// marker can be renewed from an ordinary word (go > future, that > "the", one > "a" ...),
// following pathways in Kuteva et al., World Lexicon of Grammaticalization (2019).
// Starting grammars come from WALS for real languages (src/grammardata.js) and from WALS
// frequencies for invented ones. Changes are drawn from the measured table (src/grammardraw.js, Gr.follow); the hand-set
// rates of Gr.evolve run only with "Hand-written changes only" or if the table didn't load.

const Gr = {}, Gf = typeof require !== 'undefined' ? require('./grammardraw.js') : window.PaniniGrammarDraw, Rz = typeof require !== 'undefined' ? require('./realize.js') : window.PaniniRealize, Cx = typeof require !== 'undefined' ? require('./constructions.js') : window.PaniniConstructions;

Gr.MARKERS = {
  PL: { label: 'Plural', host: 'noun', english: 'more than one' },
  DEF: { label: 'Definite ("the")', host: 'noun', english: 'the' },
  INDEF: { label: 'Indefinite ("a")', host: 'noun', english: 'a' },
  PAST: { label: 'Past tense', host: 'verb', english: 'did' },
  FUT: { label: 'Future tense', host: 'verb', english: 'will' },
  NEG: { label: 'Negation', host: 'verb', english: 'not' },
  Q: { label: 'Yes/no question', host: 'clause', english: '?' },
  ACC: { label: 'Object case', host: 'np', english: '(object)' },
  GEN: { label: 'Possessor ("of")', host: 'np', english: 'of' },
  DAT: { label: 'Recipient, direction ("to")', host: 'np', english: 'to' },
  LOC: { label: 'Place ("in, on, at")', host: 'np', english: 'in' },
  COM: { label: 'Company ("with")', host: 'np', english: 'with' },
  ABL: { label: 'Source ("from")', host: 'np', english: 'from' },
};
// words a lost marker can be renewed from (World Lexicon of Grammaticalization pathways)
Gr.SOURCES = {
  PL: ['all', 'people'], DEF: ['that', 'this'], INDEF: ['one'], PAST: ['finish', 'already'], FUT: ['go', 'want', 'come'],
  NEG: ['not'], Q: ['or', 'what'], ACC: ['take'], GEN: ['thing'], DAT: ['give'], LOC: ['middle', 'place', 'belly'],
  COM: ['companion', 'friend'], ABL: ['leave', 'go away'],
};
Gr.ORDERS = ['SOV', 'SVO', 'VSO', 'VOS', 'OVS', 'OSV'];
// WALS 81A counts (Dryer 2013), languages with a dominant order
const ORDER_FREQ = { SOV: 565, SVO: 488, VSO: 95, VOS: 25, OVS: 11, OSV: 4 };
// where a basic order tends to go when it changes (rough, after Maurits & Griffiths 2014)
const ORDER_NEXT = {
  SOV: { SVO: 7, VSO: 1, OSV: 1, OVS: 1 }, SVO: { SOV: 2, VSO: 5, VOS: 2, OVS: 1 }, VSO: { SVO: 6, VOS: 3, SOV: 1 },
  VOS: { VSO: 5, SVO: 4, SOV: 1 }, OVS: { SOV: 5, SVO: 5 }, OSV: { SOV: 7, SVO: 3 },
};
const isOV = o => o.indexOf('O') < o.indexOf('V');

function pickW(rng, obj) { const t = Object.values(obj).reduce((a, b) => a + b, 0); let r = rng() * t; for (const [k, w] of Object.entries(obj)) { r -= w; if (r <= 0) return k; } return Object.keys(obj)[0]; }

// Fill a (possibly partial) spec into a complete grammar. Missing settings follow the usual
// correlations with basic order (Greenberg; Dryer 1992): OV languages tend to have
// postpositions, possessor before noun and suffixes; VO languages the reverse.
Gr.make = function make(spec, rng) {
  spec = spec || {};
  const order = spec.order || pickW(rng, ORDER_FREQ);
  const ov = isOV(order);
  const g = {
    order,
    adj: spec.adj || (rng() < (ov ? 0.45 : 0.25) ? 'AN' : 'NA'),
    gen: spec.gen || (rng() < (ov ? 0.85 : 0.3) ? 'GN' : 'NG'),
    num: spec.num || (rng() < 0.5 ? 'NumN' : 'NNum'),
    adp: spec.adp || (rng() < (ov ? 0.9 : 0.15) ? 'post' : 'pre'),
    wh: spec.wh || (rng() < (ov ? 0.3 : 0.6) ? 'front' : 'insitu'),
    m: {},
    src: spec.src || 'random',
  };
  if (spec.order2) g.order2 = spec.order2; // no dominant order (WALS 81B)
  if (spec.cl) g.cl = Object.assign({}, spec.cl); // how its clauses are put together (tools/clause-data.js)
  if (spec.subjOnly) g.subjOnly = 1; // verbs mark their subject only (WALS 102A)
  const word = () => (g.adp === 'post' ? 'post' : 'pre');
  const affix = () => (rng() < (ov ? 0.9 : 0.6) ? 'suffix' : 'prefix');
  const d = {
    PL: () => rng() < 0.7 ? affix() : rng() < 0.6 ? word() : 'none',
    DEF: () => rng() < 0.45 ? 'none' : rng() < 0.75 ? word() : 'suffix',
    INDEF: () => rng() < 0.55 ? 'none' : word(),
    PAST: () => rng() < 0.6 ? affix() : rng() < 0.4 ? (ov ? 'post' : 'pre') : 'none',
    FUT: () => rng() < 0.4 ? affix() : rng() < 0.6 ? (ov ? 'post' : 'pre') : 'none',
    NEG: () => rng() < 0.6 ? (ov && rng() < 0.4 ? 'post' : 'pre') : affix(),
    Q: () => rng() < 0.6 ? (ov ? 'post' : (rng() < 0.5 ? 'pre' : 'post')) : 'none',
    ACC: () => rng() < (ov ? 0.6 : 0.25) ? (rng() < 0.8 ? 'suffix' : word()) : 'none',
    GEN: () => rng() < 0.5 ? 'suffix' : word(),
  };
  for (const k of Object.keys(Gr.MARKERS)) {
    if (spec.m && spec.m[k]) g.m[k] = { type: spec.m[k] === 'word' ? (Gr.MARKERS[k].host === 'verb' ? (ov ? 'post' : 'pre') : word()) : spec.m[k] };
    else g.m[k] = { type: d[k] ? d[k]() : (rng() < (ov ? 0.4 : 0.15) ? 'suffix' : word()) };
  }
  if (g.m.NEG.type === 'none') g.m.NEG.type = 'pre'; // every language can say "not"
  return g;
};
Gr.copy = g => JSON.parse(JSON.stringify(g));

// ---------- forms of markers ----------
// Markers are lexicon entries "~PL", "~DEF" ... A marker that starts life as an ordinary word
// (articles from "that" and "one", negation from "not") copies that word's form.
Gr.markerGloss = k => '~' + k;
// joining words (data/forms of a real language, tools/build-paradigms.js); an invented language gets these. "before", "when" and the like it says with its own words
Gr.JOINING = ['who', 'but', 'must', 'about', 'without', 'until', 'like', 'also', 'over', 'well', 'out', 'away', 'around', 'along', 'since', 'during', 'against', 'across', 'most', 'perhaps', 'even', 'really', 'almost', 'help', 'no', 'everyone', 'someone', 'nobody', 'something'].map(w => 'J:' + w);
Gr.isMarker = gloss => gloss[0] === '~';

// ---------- change over time ----------
// Returns events like the engine's. `api` gives access to the engine's helpers:
// { formOf(gloss) -> segs|null, setMarker(k, segs, note), dropMarker(k), inventForm(kind) -> segs }
Gr.evolve = function evolve(g, gen, rng, api) {
  const ev = [];
  const push = (text, extra) => ev.push(Object.assign({ gen, kind: 'grammar', text }, extra || {}));
  // basic word order: rare; faster when a language has no object marking and puts O before S
  let pOrder = 0.004;
  const noCase = g.m.ACC.type === 'none';
  if (noCase && /O.*S/.test(g.order)) pOrder *= 6;
  if (rng() < pOrder) {
    const next = noCase && /O.*S/.test(g.order) ? (rng() < 0.5 ? 'SOV' : 'SVO') : pickW(rng, ORDER_NEXT[g.order]);
    const was = g.order; const wasOV = isOV(was);
    g.order = next; delete g.cl; delete g.order2;
    push(`Basic word order changed from ${was} to ${next}`, { what: 'order', from: was, to: next });
    if (isOV(next) !== wasOV && rng() < 0.35) { const a = g.adp; g.adp = isOV(next) ? 'post' : 'pre'; if (a !== g.adp) push(`Adpositions followed: now ${g.adp === 'post' ? 'postpositions' : 'prepositions'}`, { what: 'adp' }); }
  }
  if (rng() < 0.003) { g.adj = g.adj === 'AN' ? 'NA' : 'AN'; push(`Adjectives now come ${g.adj === 'AN' ? 'before' : 'after'} the noun`, { what: 'adj' }); }
  if (rng() < 0.003) { g.gen = g.gen === 'GN' ? 'NG' : 'GN'; push(`Possessors now come ${g.gen === 'GN' ? 'before' : 'after'} the noun`, { what: 'gen' }); }
  if (rng() < 0.002) { g.num = g.num === 'NumN' ? 'NNum' : 'NumN'; push(`Numbers now come ${g.num === 'NumN' ? 'before' : 'after'} the noun`, { what: 'num' }); }
  if (rng() < 0.0015) { g.wh = g.wh === 'front' ? 'insitu' : 'front'; push(g.wh === 'front' ? 'Question words now move to the front' : 'Question words now stay in place', { what: 'wh' }); }
  // markers along the cline
  for (const [k, m] of Object.entries(g.m)) {
    const segs = api.formOf(Gr.markerGloss(k));
    const len = segs ? segs.length : 0;
    if ((m.type === 'pre' || m.type === 'post') && rng() < 0.006 && k !== 'Q') {
      const was = m.type; m.type = m.type === 'pre' ? 'prefix' : 'suffix';
      push(`${Gr.MARKERS[k].label}: the separate word fused into a ${m.type}`, { what: 'fuse', marker: k, from: was, to: m.type });
    } else if ((m.type === 'prefix' || m.type === 'suffix') && rng() < (len <= 1 ? 0.008 : 0.001) && k !== 'NEG') {
      m.type = 'none'; api.dropMarker(k);
      push(`${Gr.MARKERS[k].label}: the ${len <= 1 ? 'worn-down ' : ''}marker was lost`, { what: 'loss', marker: k });
    } else if (m.type === 'none' && rng() < 0.004) {
      const srcs = Gr.SOURCES[k].filter(s => api.formOf(s));
      if (!srcs.length) continue;
      const s = srcs[Math.floor(rng() * srcs.length)];
      m.type = k === 'Q' ? 'post' : (Gr.MARKERS[k].host === 'verb' ? (isOV(g.order) ? 'post' : 'pre') : (g.adp === 'post' ? 'post' : 'pre'));
      if (k === 'DEF' || k === 'INDEF') m.type = g.adj === 'AN' ? 'pre' : 'post';
      api.setMarker(k, api.formOf(s), `a new ${Gr.MARKERS[k].label.toLowerCase()} marker grew out of ‘${s}’`);
      m.src = s;
      push(`${Gr.MARKERS[k].label}: a new marker grew out of ‘${s}’`, { what: 'renew', marker: k, source: s });
    }
  }
  return ev;
};

// ---------- change from the measured table ----------
// The table (src/grammardraw.js) decides which of a language's 195 features change. The settings and markers above are what a
// sentence needs, so each is tied to the feature that says the same thing, in both directions. What the table can't say is
// read off languages without case (a lost ending gives way to a word, or to nothing) and off recorded paths (which word a new
// marker grows from): tools/grammar-markers.js. Chosen here: a new article is a word.
const aff = t => t === 'prefix' || t === 'suffix', wd = t => t === 'pre' || t === 'post', OBL = ['DAT', 'LOC', 'COM', 'ABL'], kindOf = o => /V$/.test(o) ? 'GB133C' : /^V/.test(o) ? 'GB131' : 'GB132';
Gr.toFeatures = g => { const y = b => b ? '1' : '0', t = k => g.m[k].type, art = ['DEF', 'INDEF'].map(t).filter(x => x !== 'none'), obl = OBL.some(k => aff(t(k))), any = obl || aff(t('ACC'));
  const f = { [kindOf(g.order)]: '1', GB065e: g.gen === 'GN' ? '1' : '2', GB024e: g.num === 'NumN' ? '1' : '2', GB563m: '1', [g.adp === 'pre' ? 'GB074c' : 'GB075c']: '1', GB326: y(g.wh !== 'front'), GB550m: y(art.length),
    GB955drmc: y(t('PL') !== 'none'), GB945m: y(t('PL') !== 'none'), GB991drmcC: y(aff(t('PL'))), GB083c: y(aff(t('PAST'))), GB084c: y(aff(t('FUT'))), GB107C: y(aff(t('NEG'))), GB950m: y(t('Q') !== 'none'), GB480m: y(any), GB887drmc: y(obl), GB888drmcC: y(aff(t('ACC'))), GB408: y(t('ACC') !== 'none'), GB432c: y(t('GEN') === 'suffix'), GB430c: y(t('GEN') === 'prefix') };
  if (wd(t('PL'))) f.GB990drmcC = '1'; if (wd(t('NEG'))) f.GB299 = '1'; if (art.length) { f.GB020c = y(t('DEF') !== 'none'); f.GB021c = y(t('INDEF') !== 'none'); if (art.includes('pre')) f.GB022c = '1'; if (art.includes('post')) f.GB023c = '1'; }
  if (t('Q') !== 'none') f[t('Q') === 'pre' ? 'GB262c' : 'GB263c'] = '1'; if (aff(t('PAST')) || aff(t('FUT'))) f.GB777drm = '1'; if (aff(t('GEN'))) f.GB590mC = '1';
  return f; };
// a sentence grammar for an invented language that starts from these features; what they don't say is left to Gr.make
Gr.fromFeatures = (get, rng, wordChance = () => 1, raw = get) => {
  const on = id => get(id) === '1', off = id => get(id) === '0', job = k => rng() < wordChance(k, get) ? 'word' : 'none';
  const kinds = ['GB133C', 'GB132', 'GB131'].filter(id => raw(id) === '1'), s = { m: {}, src: 'grambank' }, freq = ok => Object.fromEntries(Object.entries(ORDER_FREQ).filter(([o]) => ok(kindOf(o))));
  const kind = kinds.length ? kindOf(pickW(rng, freq(k => kinds.includes(k)))) : null;
  s.adp = on('GB075c') && !(on('GB074c') && rng() < 0.5) ? 'post' : 'pre';
  if (kind) s.order = pickW(rng, freq(k => k === kind));
  s.gen = get('GB065e') === '2' ? 'NG' : 'GN'; s.num = get('GB024e') === '2' ? 'NNum' : 'NumN'; s.wh = on('GB326') ? 'insitu' : 'front';
  const want = Gr.wanted(get), side = s.adp, m = s.m;
  m.DEF = want.DEF ? want.article : 'none'; m.INDEF = want.INDEF ? want.article : 'none'; m.PL = want.PL;
  for (const k of ['PAST', 'FUT']) m[k] = want[k];
  m.NEG = want.NEG === 'affix' ? (rng() < 0.5 ? 'prefix' : 'suffix') : 'word'; m.Q = want.Q;
  m.ACC = want.ACC;
  for (const k of OBL) m[k] = want.OBL === 'suffix' ? 'suffix' : off('GB563m') ? 'none' : job(k) === 'word' ? side : 'none';
  m.GEN = want.GEN || (off('GB563m') ? 'none' : job('GEN') === 'word' ? side : 'none');
  return s;
};
// What the features ask of the basic markers. 'word': a word, on whichever side the language puts it. get: a feature's state, null where unknown.
Gr.wanted = get => {
  const on = id => get(id) === '1', off = id => get(id) === '0', tense = !off('GB557drm'), words = on('GB500drm') || on('GB501drm') || get('GB500drm') == null && get('GB501drm') == null, art = on('GB550m');
  const cased = on('GB480m') && on('GB888drmcC'), object = !off('GB408');
  return {
    DEF: art && on('GB020c'), INDEF: art && on('GB021c'), article: on('GB023c') && !on('GB022c') ? 'post' : on('GB022c') || get('GB022c') == null ? 'pre' : 'suffix', // neither before nor after the noun: on it
    PL: !on('GB945m') || !on('GB955drmc') ? 'none' : on('GB991drmcC') ? 'suffix' : on('GB990drmcC') ? 'post' : 'none',
    PAST: !tense ? 'none' : on('GB083c') ? 'suffix' : words ? 'word' : 'none', FUT: !tense ? 'none' : on('GB084c') ? 'suffix' : words ? 'word' : 'none',
    NEG: on('GB107C') ? 'affix' : 'word', Q: !on('GB950m') ? 'none' : on('GB262c') && !on('GB263c') ? 'pre' : on('GB264c') && !on('GB263c') ? 'mid' : 'post',
    ACC: !object || get('GB408') == null && !cased ? 'none' : cased ? 'suffix' : 'word', // GB408 counts adpositions as well as endings
    OBL: on('GB480m') && on('GB887drmc') ? 'suffix' : 'word', GEN: on('GB432c') ? 'suffix' : on('GB430c') ? 'prefix' : null,
  };
};
// which basic markers each feature can change below
const ARTICLES = ['DEF', 'INDEF'], CASES = ['DAT', 'LOC', 'COM', 'ABL', 'ACC'], TENSES = ['PAST', 'FUT'];
Gr.BEHIND = Object.fromEntries([
  [ARTICLES, 'GB550m GB020c GB021c GB022c GB023c'], [['PL'], 'GB945m GB955drmc GB990drmcC GB991drmcC'], [TENSES, 'GB083c GB084c GB557drm GB500drm GB501drm'],
  [[...TENSES, 'NEG'], 'GB777drm'], [['NEG'], 'GB107C'], [['Q'], 'GB950m GB262c GB263c GB264c'], [[...CASES, 'GEN'], 'GB480m GB563m'], [CASES, 'GB887drmc GB888drmcC'],
  [['ACC'], 'GB408'], [['GEN'], 'GB430c GB432c GB590mC'], [['DAT'], 'GB105'],
].flatMap(([ks, ids]) => ids.split(' ').map(id => [id, ks])));
// Bring the settings and basic markers in line after a century's feature changes. changed: every feature that counts differently now, what
// followed from a change included; get: a feature's state now, if it is known and applies.
Gr.follow = function follow(g, changed, get, gen, rng, api) {
  const ev = [], push = (text, extra) => ev.push(Object.assign({ gen, kind: 'grammar', text }, extra)), hit = (...ids) => ids.some(i => changed.has(i)), on = id => get(id) === '1', off = id => get(id) === '0';
  const lab = k => Gr.MARKERS[k].label, side = () => g.adp === 'post' ? 'post' : 'pre', verbSide = () => isOV(g.order) ? 'post' : 'pre', want = Gr.wanted(get);

  // word order and the sides words stand on
  if (hit('GB131', 'GB132', 'GB133C')) {
    const opts = ['GB133C', 'GB132', 'GB131'].filter(on); // an order that is newly allowed joins the usual one; the usual one changes when it goes
    if (opts.length && !on(kindOf(g.order))) { const was = g.order, k = opts[Math.floor(rng() * opts.length)]; delete g.cl; delete g.order2; g.order = { GB133C: 'SOV', GB132: 'SVO', GB131: 'VSO' }[k]; push(`Basic word order changed from ${was} to ${g.order}`, { what: 'order', from: was, to: g.order }); }
  }
  if (hit('GB065e') && get('GB065e')) { g.gen = get('GB065e') === '1' ? 'GN' : 'NG'; push(`Possessors now come ${g.gen === 'GN' ? 'before' : 'after'} the noun`, { what: 'gen' }); }
  if (hit('GB024e') && get('GB024e')) { g.num = get('GB024e') === '1' ? 'NumN' : 'NNum'; push(`Numbers now come ${g.num === 'NumN' ? 'before' : 'after'} the noun`, { what: 'num' }); }
  if (hit('GB074c', 'GB075c')) {
    const a = on('GB074c'), b = on('GB075c'), to = a && !b ? 'pre' : b && !a ? 'post' : g.adp;
    if (to !== g.adp) { g.adp = to; for (const k of [...OBL, 'GEN', 'ACC']) if (wd(g.m[k].type)) g.m[k].type = to; push(`Now ${to === 'post' ? 'postpositions, after the noun' : 'prepositions, before the noun'}`, { what: 'adp' }); }
  }
  if (hit('GB326')) { const to = on('GB326') ? 'insitu' : 'front'; if (to !== g.wh) { g.wh = to; push(to === 'front' ? 'Question words now move to the front' : 'Question words now stay in place', { what: 'wh' }); } }

  // a real language's own recorded forms for a category (g.tab) stop being used once its marker goes or is replaced
  const forget = k => { if (g.tab && g.tab[k]) delete g.tab[k]; };
  // a marker becomes: an ending (the word fuses, or a new one grows from a word), a word, or nothing
  const renew = (k, type, how) => {
    const all = (api.sources && api.sources(k) || Gr.SOURCES[k].map(s => [s, 1])).map(([s, p]) => { const o = s[0] === '~' && s.slice(1); return o ? [Gr.markerGloss(o), p, o] : [s, p]; }).filter(([s, p, o]) => p > 0 && api.formOf(s) && (!o || g.m[o] && wd(g.m[o].type) && g.m[o].src !== Gr.MARKERS[k].label));
    if (!all.length) return false;
    const s = pickW(rng, Object.fromEntries(all)), from = (all.find(x => x[0] === s) || [])[2], said = from ? Gr.MARKERS[from].english : s;
    forget(k); g.m[k] = { type, src: said }; api.setMarker(k, api.formOf(s), `a new ${lab(k).toLowerCase()} marker grew out of ‘${said}’`); push(`${lab(k)}: ${how} ‘${said}’`, { what: 'renew', marker: k, source: said }); return true;
  };
  const drop = k => { if (g.m[k].type === 'none') return; forget(k); g.m[k].type = 'none'; api.dropMarker(k); push(`${lab(k)}: the marker was lost`, { what: 'loss', marker: k }); };
  const bind = k => { const m = g.m[k]; if (aff(m.type)) return; if (g.tab && g.tab[k]) { m.type = 'suffix'; return; } if (m.type === 'none') { renew(k, 'suffix', 'a new ending grew out of'); return; } const was = m.type; m.type = was === 'pre' && k !== 'PL' && Gr.MARKERS[k].host === 'verb' ? 'prefix' : was === 'pre' && g.adp === 'pre' && Gr.MARKERS[k].host === 'np' ? 'prefix' : 'suffix'; push(`${lab(k)}: the separate word fused into a ${m.type}`, { what: 'fuse', marker: k, from: was, to: m.type }); };
  const free = (k, type) => { if (aff(g.m[k].type) && !renew(k, type, 'the ending gave way to a word, from')) g.m[k].type = type; };
  const word = (k, type) => { if (g.m[k].type === 'none') renew(k, type, 'a new word grew out of'); else free(k, type); };
  // a lost case ending: a word takes over, or nothing does, as often as in languages without case
  const uncase = k => { if (!aff(g.m[k].type)) return; if (!off('GB563m') && rng() < api.wordChance(k, get)) free(k, side()); else drop(k); };

  if (hit('GB550m', 'GB020c', 'GB021c', 'GB022c', 'GB023c')) for (const k of ['DEF', 'INDEF']) {
    if (off('GB550m') || off(k === 'DEF' ? 'GB020c' : 'GB021c')) drop(k); else if (want[k] && g.m[k].type === 'none') renew(k, want.article, 'a new word grew out of');
    else if (want[k] && hit('GB022c', 'GB023c') && !(g.tab && g.tab[k]) && !(on('GB022c') && on('GB023c')) && g.m[k].type !== want.article) { g.m[k].type = want.article; push(`${lab(k)}: now ${{ pre: 'before', post: 'after', suffix: 'part of' }[want.article]} the noun`, { what: 'move', marker: k }); }
  }
  if (hit('GB945m', 'GB955drmc', 'GB990drmcC', 'GB991drmcC')) { if (off('GB945m') || off('GB955drmc')) drop('PL'); else if (on('GB991drmcC')) bind('PL'); else if (off('GB991drmcC')) { if (on('GB990drmcC')) word('PL', 'post'); else drop('PL'); } }
  for (const [k, id] of [['PAST', 'GB083c'], ['FUT', 'GB084c']]) if (hit(id, 'GB777drm', 'GB557drm', 'GB500drm', 'GB501drm')) {
    if (off('GB557drm')) drop(k); else if (on(id)) bind(k);
    else if (off('GB777drm') || off(id)) { if (want[k] === 'word') word(k, verbSide()); else drop(k); }
  }
  if (hit('GB107C') && g.cl) for (const k of ['np', 'ns', 'nh', 'od', 'nv']) delete g.cl[k];
  if (hit('GB107C', 'GB777drm')) { if (on('GB107C')) bind('NEG'); else free('NEG', verbSide()); }
  if (hit('GB950m', 'GB262c', 'GB263c', 'GB264c')) {
    if (off('GB950m')) drop('Q');
    else if (on('GB950m')) { const now = g.m.Q.type, still = { pre: 'GB262c', post: 'GB263c', mid: 'GB264c' }[now]; if (now === 'none') renew('Q', want.Q, 'a new word grew out of'); else if (!on(still)) { g.m.Q.type = want.Q; push(`${lab('Q')}: the question word now stands ${{ pre: 'first', post: 'last', mid: 'after the first word' }[want.Q]}`, { what: 'move', marker: 'Q' }); } }
  }
  if (hit('GB480m', 'GB887drmc', 'GB888drmcC', 'GB408')) {
    if (off('GB480m') || off('GB887drmc')) OBL.forEach(uncase); else if (on('GB887drmc')) OBL.forEach(bind);
    if (off('GB408')) drop('ACC'); else if (want.ACC === 'suffix') bind('ACC'); else if (on('GB408') && !off('GB563m')) word('ACC', side()); else uncase('ACC');
  }
  if (hit('GB430c', 'GB432c', 'GB590mC', 'GB480m')) { if (want.GEN) { if (!aff(g.m.GEN.type)) bind('GEN'); if (!(on('GB430c') && on('GB432c')) && aff(g.m.GEN.type) && !(g.tab && g.tab.GEN)) g.m.GEN.type = want.GEN; } else if (off('GB590mC') || off('GB432c') || off('GB480m')) uncase('GEN'); }
  if (hit('GB563m')) { // adpositions altogether
    if (off('GB563m')) { for (const k of [...OBL, 'GEN', 'ACC']) if (wd(g.m[k].type)) drop(k); } else if (on('GB563m')) for (const k of OBL) if (g.m[k].type === 'none') renew(k, side(), 'a new word grew out of');
  }
  if (hit('GB105') && !aff(g.m.DAT.type) && !off('GB563m')) { const w = rng() < api.wordChance('DAT', get); if (!w) drop('DAT'); else if (g.m.DAT.type === 'none') renew('DAT', side(), 'a new word grew out of'); }
  return ev;
};
// the features the settings above already show, so the page doesn't list them twice
Gr.SHOWN = new Set(['GB131', 'GB132', 'GB133C', 'GB065e', 'GB024e', 'GB074c', 'GB075c', 'GB326', 'GB550m', 'GB020c', 'GB021c', 'GB945m', 'GB955drmc', 'GB990drmcC', 'GB991drmcC', 'GB083c', 'GB084c', 'GB107C', 'GB950m', 'GB262c', 'GB263c', 'GB480m', 'GB887drmc', 'GB888drmcC', 'GB430c', 'GB432c', 'GB590mC']);

// ---------- realizing a clause ----------
// src/realize.js: { ipa, parts, gaps, also }
Gr.realize = (clause, words, g, I) => Rz.realize(clause, words, g, I);

// what a gap in a real language is called on the page
const STEM_LABELS = { GB110cC: 'past of ‘go’', GB109C: 'plural of verbs', GB300: 'past of ‘give’', GB402: 'past of ‘see’', GB403: 'past of ‘come’', GB041c: 'plural of ‘child’', GB099: 'verb stem by person' };
Gr.gapLabel = k => ((Gr.MARKERS[k] || Cx.MARKERS[k] || {}).label || STEM_LABELS[k] || { REL: '“who, which”' }[k] || 'person endings').toLowerCase().replace(/"([^"]*)"/g, '“$1”');

// one-line description of a grammar, for the explore screen
Gr.describe = function describe(g) {
  const F = g.f ? Gf.reader(g.f) : null, own = id => !!F && F.on(id) && (!g.real || !!(g.moved && g.moved[id])); // a real language's records come first
  const genders = g.genders || [], many = genders.length > 1, adj = own('GB567drm') && (many || own('GB561drmc'));
  const where = t => ({ pre: 'a word before', post: 'a word after', mid: 'a word after the first', prefix: 'a prefix', suffix: 'a suffix', none: 'not marked' })[t];
  return {
    settings: [
      ['Word order', `${g.order} (${g.order.replace('S', 'subject ').replace('O', 'object ').replace('V', 'verb ').replace(/([SOV])/g, ' $1').trim().split(/\s+/).join(' – ')})`],
      ['Adjectives', g.adj === 'AN' ? 'before the noun' : 'after the noun'],
      ['Possessors', g.gen === 'GN' ? 'before the noun' : 'after the noun'],
      ['Numbers', g.num === 'NumN' ? 'before the noun' : 'after the noun'],
      ['Adpositions', g.adp === 'post' ? 'postpositions (after the noun)' : 'prepositions (before the noun)'],
      ['Question words', g.wh === 'front' ? 'move to the front' : 'stay in place'],
      ['Adjectives agree', g.tab && g.tab.ADJ || g.agr && g.agr.ADJ || adj && many ? 'with their noun' : g.agr && g.agr.PL || adj ? 'with their noun, in number' : 'no'],
      ['Verbs agree', g.tab && g.tab.PERS || g.agr && g.agr.PERS || own('GB620drmc') || own('GB621drmc') ? 'with their subject' : 'no'],
      ...(many ? [['Genders', Cx.genderNames(genders)]] : []),
    ],
    extra: Object.entries(g.x || {}).filter(([k]) => Cx.MARKERS[k] && !Cx.MARKERS[k].group).map(([k, m]) => [Cx.entry(k), Cx.MARKERS[k].label, m.type === 'pre' || m.type === 'post' ? 'a word' : where(m.type) || 'inside the word', m.src || null, m.type]),
    markers: Object.entries(g.m).map(([k, m]) => [k, Gr.MARKERS[k].label, g.tab && g.tab[k] ? 'the word’s own form' : where(m.type), m.type !== 'none' && m.src || null]),
  };
};

if (typeof module !== 'undefined') module.exports = Gr; else window.PaniniGrammar = Gr;
