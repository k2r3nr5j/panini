// Panini — reading an English sentence into a clause that src/grammar.js can realize.
//
// English is tagged by compromise (vendor/compromise, MIT): parts of speech, plurals, tense and
// lemmas. This module then groups the words into a subject, a verb, an object and
// prepositional phrases, and maps each word to one of Panini's meanings. It handles simple
// clauses: statements, negation, past/present/future, yes/no and wh-questions, adjectives,
// numbers, possessors and prepositional phrases. Anything else is passed through as English.

const Sent = {};

// Example sentences with the meanings each needs. Only those the language has words for are offered, so a
// forager language is never asked about kings or bread.
Sent.PRESETS = [
  ['The old king saw a big wolf.', ['old', 'king', 'see', 'big', 'wolf']],
  ['I will not eat the fish.', ['I', 'eat', 'fish']],
  ['Where is my mother?', ['where', 'I', 'mother']],
  ['The children gave bread to the old man.', ['child', 'give', 'bread', 'old', 'man']],
  ['Did you hear the thunder?', ['you', 'hear', 'thunder']],
  ['We go to the river with our dogs.', ['we', 'go', 'river', 'dog']],
  ['Two soldiers came from the mountain.', ['two', 'soldier', 'come', 'mountain']],
  ['The woman is very strong.', ['woman', 'strong']],
  ['The old man saw a big snake.', ['old', 'man', 'see', 'big', 'snake']],
  ['The children gave water to the dog.', ['child', 'give', 'water', 'dog']],
  ['Two women came from the mountain.', ['two', 'woman', 'come', 'mountain']],
  ['The bird sleeps in the tree.', ['bird', 'sleep', 'tree']],
];
Sent.presetsFor = has => Sent.PRESETS.filter(([, need]) => need.every(has)).slice(0, 8).map(p => p[0]);

const PRON = { i: 'I', me: 'I', my: 'I', mine: 'I', you: 'you', your: 'you', yours: 'you', he: 'he', him: 'he', his: 'he', she: 'he', her: 'he', hers: 'he', it: 'he', its: 'he', we: 'we', us: 'we', our: 'we', ours: 'we', they: 'they', them: 'they', their: 'they', theirs: 'they', who: 'who', whom: 'who', what: 'what' };
const POSS = new Set(['my', 'your', 'his', 'her', 'its', 'our', 'their']);
const PREP = { in: 'LOC', on: 'LOC', at: 'LOC', inside: 'LOC', into: 'LOC', onto: 'LOC', with: 'COM', to: 'DAT', towards: 'DAT', toward: 'DAT', for: 'DAT', from: 'ABL', of: 'GEN' };
const NUMS = { one: 'one', two: 'two', three: 'three', four: 'four', five: 'five', six: 'six', seven: 'seven', eight: 'eight', nine: 'nine', ten: 'ten', eleven: 'eleven', twelve: 'twelve', twenty: 'twenty', hundred: 'a hundred', thousand: 'a thousand' };
// English words Panini's list has under another name
const SYN = { have: 'own', has: 'own', kid: 'child', warrior: 'soldier', ship: 'boat', big: 'big', large: 'big', small: 'little', tiny: 'little', speak: 'speak', talk: 'speak', look: 'look at', stone: 'stone', rock: 'stone' };
const WH_ADV = { where: 'where', how: 'how', why: 'why', when: 'when' };

// English word -> Panini meanings, with a rough part of speech
function buildIndex(D) {
  const idx = new Map();
  const posOf = k => {
    const m = k.match(/\((verb|noun|adjective|adverb|preposition)\)$/);
    if (m) return { verb: 'V', noun: 'N', adjective: 'A', adverb: 'ADV', preposition: 'PRP' }[m[1]];
    if (D.POS[k]) return D.POS[k];
    const f = D.MEANINGS[k][0];
    return f === 'action' ? 'V' : f === 'quality' ? 'A' : f === 'number' ? 'NUM' : f === 'grammar' ? 'PRN' : f === 'function' ? 'ADV' : 'N';
  };
  for (const k of Object.keys(D.MEANINGS)) {
    const pos = posOf(k);
    for (const w of k.replace(/\s*\([^)]*\)$/, '').split(/,\s*/)) {
      const key = w.toLowerCase().replace(/^(a|to) /, '');
      if (!idx.has(key)) idx.set(key, []);
      idx.get(key).push({ key: k, pos });
    }
  }
  return idx;
}
let INDEX = null;
Sent.lookup = function lookup(D, word, want) {
  if (!INDEX) INDEX = buildIndex(D);
  const all = INDEX.get((word || '').toLowerCase());
  if (!all) return null;
  // of the meanings an English word can have, those the languages at hand have a word for (Sent.known, a
  // test), and the long-standing list before the forager list's additions
  let c = Sent.known ? all.filter(x => Sent.known(x.key)) : []; if (!c.length) c = all;
  const old = D.ERA ? c.filter(x => !D.ERA.NEW[x.key]) : c; if (old.length) c = old;
  const hit = c.find(x => x.pos === want) || (want === 'N' && c.find(x => x.pos === 'PRN')) || c[0];
  return hit.key;
};

Sent.parse = function parse(text, nlp, D) {
  const sent = nlp(text).json()[0];
  const clause = { subj: null, verb: null, obj: null, pred: null, obl: [], adv: [], q: null };
  const unknown = [];
  if (!sent) return { clause, unknown };
  const terms = sent.terms.map(t => ({ w: t.normal.replace(/'s$/, ''), raw: t.text, tags: new Set(t.tags), poss: t.tags.includes('Possessive') || /'s$/.test(t.normal) }));
  const trimmed = text.trim();
  if (/\?$/.test(trimmed)) clause.q = terms[0] && terms[0].tags.has('QuestionWord') ? 'wh' : 'yn';
  const L = (w, pos) => { w = SYN[w] || w; const k = Sent.lookup(D, w, pos); if (!k) unknown.push(w); return k; };
  const lemmaN = w => nlp(w).nouns().toSingular().text() || w;
  const lemmaV = w => nlp(w).verbs().toInfinitive().text() || w;

  let np = null, prep = null, possessor = null, sawVerb = false, copula = false, tense = 'present', neg = false;
  const nps = []; // { np, prep, afterVerb }
  const predAdjs = []; // "the woman is strong"
  const startNP = () => { if (!np) np = { adjs: [], det: null, num: null, pl: false, poss: null, head: undefined, en: null }; return np; };
  let ofHead = null; // "the king of the city": the next phrase is the king's possessor
  const closeNP = () => {
    if (!np) return;
    if (possessor && !np.poss) { np.poss = possessor; possessor = null; }
    if (ofHead) { ofHead.np.poss = np; nps.push(ofHead); ofHead = null; np = null; return; }
    nps.push({ np, prep, afterVerb: sawVerb }); np = null; prep = null;
  };
  for (let i = 0; i < terms.length; i++) {
    const t = terms[i], w = t.w;
    if (t.tags.has('Negative') || w === 'never') { neg = true; continue; }
    if (t.tags.has('QuestionWord') && WH_ADV[w]) { clause.adv.push(L(WH_ADV[w], 'PRN') || WH_ADV[w]); continue; }
    if (t.tags.has('Determiner')) {
      const n = startNP();
      if (w === 'the') n.det = 'def'; else if (w === 'a' || w === 'an') n.det = 'indef';
      else if (w === 'this' || w === 'these') { n.det = 'this'; if (w === 'these') n.pl = true; }
      else if (w === 'that' || w === 'those') { n.det = 'that'; if (w === 'those') n.pl = true; }
      continue;
    }
    if (POSS.has(w)) { startNP().poss = { head: PRON[w], adjs: [], en: w }; continue; }
    if (NUMS[w] || t.tags.has('Value')) { startNP().num = NUMS[w] || null; if (w !== 'one') np.pl = true; continue; }
    if (t.tags.has('Adjective')) { if (copula && !np && !clause.verb) predAdjs.push(L(w, 'A')); else startNP().adjs.push(L(w, 'A')); continue; }
    if (t.tags.has('Adverb') && (w === 'very' || w === 'so')) continue;
    if (t.tags.has('Preposition') || PREP[w]) {
      closeNP();
      if (w === 'of' && nps.length) { ofHead = nps.pop(); continue; }
      prep = PREP[w] ? { rel: PREP[w] } : { adp: L(w, 'PRP'), adpEn: w };
      continue;
    }
    if (t.tags.has('Pronoun') || PRON[w]) {
      const n = startNP(); n.head = PRON[w] || L(w, 'PRN'); n.en = w;
      if (w === 'who' || w === 'what') n.wh = true;
      if (['we', 'us', 'they', 'them'].includes(w)) n.pl = false; // the pronoun itself is plural
      closeNP(); continue;
    }
    if (t.tags.has('Noun') && !t.tags.has('Date')) {
      const n = startNP();
      const lemma = t.tags.has('Plural') ? lemmaN(w) : w;
      n.head = L(lemma, 'N'); n.en = lemma; if (t.tags.has('Plural')) n.pl = true;
      if (t.poss) { possessor = n; np = null; continue; }
      closeNP(); continue;
    }
    if (t.tags.has('Date') || t.tags.has('Adverb')) { const k = L(w, 'ADV'); if (k) clause.adv.push(k); continue; }
    if (t.tags.has('Verb')) {
      closeNP();
      const laterVerb = terms.slice(i + 1).some(x => x.tags.has('Verb') && !x.tags.has('Auxiliary') && !x.tags.has('Copula'));
      if (t.tags.has('Auxiliary') || t.tags.has('Modal') || (/^(do|does|did)$/.test(w) && laterVerb)) {
        if (w === 'will' || w === "'ll" || w === 'shall') tense = 'future';
        else if (w === 'did' || w === 'was' || w === 'were' || w === 'had') tense = 'past';
        continue;
      }
      if (t.tags.has('Copula')) { if (!clause.verb) copula = true; if (t.tags.has('PastTense')) tense = 'past'; sawVerb = true; continue; }
      if (!clause.verb) {
        const lemma = lemmaV(w);
        if (t.tags.has('PastTense')) tense = 'past';
        clause.verb = { key: L(lemma, 'V'), en: lemma }; copula = false; sawVerb = true;
      }
      continue;
    }
    // anything else: try the lexicon as it is
    const k = L(w); if (k) clause.adv.push(k);
  }
  closeNP();
  if (possessor) nps.push({ np: possessor, prep: null, afterVerb: true });
  // "what did the king eat": a question word before the subject is the object
  const pre = nps.filter(x => !x.prep && !x.afterVerb);
  if (pre.length >= 2 && pre[0].np.wh) { clause.obj = pre[0].np; clause.subj = pre[1].np; nps.splice(nps.indexOf(pre[0]), 1); nps.splice(nps.indexOf(pre[1]), 1); }
  for (const x of nps) {
    if (x.prep) { clause.obl.push(Object.assign({ np: x.np }, x.prep)); continue; }
    if (!x.afterVerb && !clause.subj) clause.subj = x.np;
    else if (x.afterVerb && clause.verb && !clause.obj) clause.obj = x.np;
    else if (x.afterVerb && !clause.verb && !clause.pred && clause.subj) clause.pred = x.np;
    else if (!clause.subj) clause.subj = x.np;
    else clause.obl.push({ rel: 'LOC', np: x.np });
  }
  // "where is the river": the subject comes after the copula
  if (!clause.subj && clause.pred) { clause.subj = clause.pred; clause.pred = null; }
  if (copula && !clause.verb && !clause.pred && predAdjs.length) clause.pred = { adjs: predAdjs };
  if (clause.verb) Object.assign(clause.verb, { tense, neg });
  else if (neg || tense !== 'present') clause.copulaTense = { tense, neg };
  return { clause, unknown: [...new Set(unknown.filter(Boolean))] };
};

if (typeof module !== 'undefined') module.exports = Sent; else window.PaniniSentence = Sent;
