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
// frequencies for invented ones. All rates are heuristic.

const Gr = {};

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
    g.order = next;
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

// ---------- realizing a clause ----------
// clause: { subj: NP, verb: { key, tense, neg } | null, obj: NP, pred: NP|{adjs}, obl: [{ rel, np, adp }],
//           adv: [key], q: 'yn'|'wh'|null }
// NP: { head: key, adjs: [key], num: key, det: 'def'|'indef'|'this'|'that', pl: bool, poss: NP, wh: bool, en: string }
// words: a snapshot's words { gloss: [ipa, origin] }. Returns { ipa, parts: [{ ipa, gloss, missing }] }.
const stripStress = s => s.normalize('NFD').replace(/́/g, '').normalize('NFC');
Gr.realize = function realize(cl, words, g) {
  const has = k => words[k] && words[k][0];
  const W = (key, en) => has(key) ? { ipa: words[key][0], gloss: key } : { ipa: null, gloss: key || en, missing: en || key };
  const mk = k => g.m[k] && g.m[k].type !== 'none' && has(Gr.markerGloss(k)) ? { type: g.m[k].type, ipa: stripStress(words[Gr.markerGloss(k)][0]), k } : null;
  const affix = (w, m) => {
    if (!m || !w) return w;
    if (m.type === 'suffix') return Object.assign({}, w, { ipa: w.ipa == null ? null : w.ipa + m.ipa, gloss: w.gloss + '-' + m.k });
    if (m.type === 'prefix') return Object.assign({}, w, { ipa: w.ipa == null ? null : m.ipa + stripStress(w.ipa), gloss: m.k + '-' + w.gloss });
    return w;
  };
  const wordOf = m => ({ ipa: m.ipa, gloss: m.k });
  // place separate marker words around a list of parts
  const around = (parts, m) => !m || (m.type !== 'pre' && m.type !== 'post') ? parts : m.type === 'pre' ? [wordOf(m), ...parts] : [...parts, wordOf(m)];
  const headWord = (parts, fn) => { const i = parts.findIndex(p => p.head); if (i >= 0) parts[i] = fn(parts[i]); return parts; };

  function np(n, caseK) {
    if (!n) return [];
    let head = Object.assign(W(n.head, n.en), { head: true });
    const pl = n.pl ? mk('PL') : null;
    if (pl) head = affix(head, pl);
    let parts = [head];
    if (pl && (pl.type === 'pre' || pl.type === 'post')) parts = around(parts, pl);
    for (const a of n.adjs || []) { const w = W(a); parts = g.adj === 'AN' ? [w, ...parts] : [...parts, w]; }
    if (n.num) { const w = W(n.num); parts = g.num === 'NumN' ? [w, ...parts] : [...parts, w]; }
    if (n.det === 'this' || n.det === 'that') { const w = W(n.det); parts = g.adj === 'AN' ? [w, ...parts] : [...parts, w]; }
    if (n.det === 'def' || n.det === 'indef') {
      const m = mk(n.det === 'def' ? 'DEF' : 'INDEF');
      if (m && (m.type === 'suffix' || m.type === 'prefix')) parts = headWord(parts, w => affix(w, m));
      else parts = around(parts, m);
    }
    if (n.poss) { const p = np(n.poss, 'GEN'); parts = g.gen === 'GN' ? [...p, ...parts] : [...parts, ...p]; }
    if (caseK) {
      const m = mk(caseK);
      if (m && (m.type === 'suffix' || m.type === 'prefix')) parts = headWord(parts, w => affix(w, m));
      else if (m) parts = g.adp === 'post' ? [...parts, wordOf(m)] : [wordOf(m), ...parts];
    }
    return parts.map(p => Object.assign({}, p, { head: false }));
  }
  function vp(v) {
    if (!v) return [];
    let w = W(v.key, v.en);
    const t = v.tense === 'past' ? mk('PAST') : v.tense === 'future' ? mk('FUT') : null;
    const neg = v.neg ? mk('NEG') : null;
    w = affix(affix(w, t), neg);
    let parts = [w];
    parts = around(parts, t); parts = around(parts, neg);
    return parts;
  }
  const S = np(cl.subj), O = np(cl.obj, 'ACC');
  const V = cl.verb ? vp(cl.verb) : (cl.pred ? (cl.pred.head ? np(cl.pred) : (cl.pred.adjs || []).map(a => W(a))) : []);
  const obl = (cl.obl || []).flatMap(o => {
    if (o.rel) return np(o.np, o.rel);
    const p = W(o.adp, o.adpEn); const n = np(o.np); return g.adp === 'post' ? [...n, p] : [p, ...n];
  });
  const adv = (cl.adv || []).map(a => W(a));
  const ov = isOV(g.order);
  let parts;
  if (cl.verb) {
    const slots = { S, O, V: ov ? [...obl, ...adv, ...V] : [...V, ...adv, ...obl] };
    parts = [...g.order].flatMap(c => slots[c]);
  } else { // "the dog is big": subject and predicate, no copula
    const rest = [...adv, ...obl];
    parts = /^V/.test(g.order) ? [...V, ...S, ...rest] : ov ? [...S, ...rest, ...V] : [...S, ...V, ...rest];
  }
  // question words to the front
  if (cl.q === 'wh' && g.wh === 'front') { const i = parts.findIndex(p => ['who', 'what', 'where', 'how', 'why', 'how much', 'where to'].includes(p.gloss.split('-')[0])); if (i > 0) parts = [parts[i], ...parts.slice(0, i), ...parts.slice(i + 1)]; }
  if (cl.q === 'yn') { const m = mk('Q'); if (m) parts = m.type === 'pre' ? [wordOf(m), ...parts] : [...parts, wordOf(m)]; }
  parts = parts.filter(p => p && (p.ipa || p.missing));
  return { ipa: parts.map(p => p.ipa || `⟨${p.missing}⟩`).join(' '), parts };
};

// one-line description of a grammar, for the explore screen
Gr.describe = function describe(g) {
  const where = t => ({ pre: 'a word before', post: 'a word after', prefix: 'a prefix', suffix: 'a suffix', none: 'not marked' })[t];
  return {
    settings: [
      ['Word order', `${g.order} (${g.order.replace('S', 'subject ').replace('O', 'object ').replace('V', 'verb ').replace(/([SOV])/g, ' $1').trim().split(/\s+/).join(' – ')})`],
      ['Adjectives', g.adj === 'AN' ? 'before the noun' : 'after the noun'],
      ['Possessors', g.gen === 'GN' ? 'before the noun' : 'after the noun'],
      ['Numbers', g.num === 'NumN' ? 'before the noun' : 'after the noun'],
      ['Adpositions', g.adp === 'post' ? 'postpositions (after the noun)' : 'prepositions (before the noun)'],
      ['Question words', g.wh === 'front' ? 'move to the front' : 'stay in place'],
    ],
    markers: Object.entries(g.m).map(([k, m]) => [k, Gr.MARKERS[k].label, where(m.type), m.src || null]),
  };
};

if (typeof module !== 'undefined') module.exports = Gr; else window.PaniniGrammar = Gr;
