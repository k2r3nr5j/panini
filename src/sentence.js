// Panini — reading an English sentence into a clause that src/realize.js can say.
//
// English is tagged by compromise (vendor/compromise, MIT): parts of speech, plurals, tense and lemmas. This module groups the words into a
// subject, a verb, an object and prepositional phrases, and maps each to one of Panini's meanings. The clause is described at the top of
// src/realize.js.
//
// Nothing is left out in silence. Every word read is numbered, and every piece of the clause remembers the numbers it came from. Words that
// ended up nowhere are taken out of the English, what has a plainer equivalent is put that way ("have seen" → "saw"), and the result is read
// again until all of it is used. `said` is that English: the page writes it back into the box, so the box always holds what was translated.
// A word Panini has no meaning for stays, and comes out as ⟨word⟩.

const Sent = {}, Gfr = typeof require !== 'undefined' ? require('./grammardraw.js') : window.PaniniGrammarDraw, VF = (typeof require !== 'undefined' ? require('./verbforms.js') : window.PaniniVerbForms).FORMS;

// Example sentences with the meanings each needs. Only those the language has words for are offered, so a
// forager language is never asked about kings or bread.
Sent.PRESETS = [
  ['The old king saw a big wolf.', ['old', 'king', 'see', 'big', 'wolf']],
  ['I will not eat the fish.', ['I', 'eat', 'fish']],
  ['Where is my mother?', ['where', 'I', 'mother']],
  ['Did you hear the thunder?', ['you', 'hear', 'thunder']],
  ['The man who saw the snake ran.', ['man', 'see', 'snake', 'run']],
  ['The fish was eaten by the dog.', ['fish', 'eat', 'dog']],
  ['The wolf is bigger than the dog.', ['wolf', 'big', 'dog']],
  ['We go to the river with our dogs.', ['we', 'go', 'river', 'dog']],
  ['The children gave bread to the old man.', ['child', 'give', 'bread', 'old', 'man']],
  ['The old man saw a big snake.', ['old', 'man', 'see', 'big', 'snake']],
  ['The children gave water to the dog.', ['child', 'give', 'water', 'dog']],
  ['I know that the woman came.', ['I', 'know', 'woman', 'come']],
  ['There is water in the river.', ['water', 'river']],
  ['Two women came from the mountain.', ['two', 'woman', 'come', 'mountain']],
  ['Two soldiers came from the mountain.', ['two', 'soldier', 'come', 'mountain']],
  ['The woman is very strong.', ['woman', 'strong', 'very']],
  ['The bird sleeps in the tree.', ['bird', 'sleep', 'tree']],
];
Sent.presetsFor = has => Sent.PRESETS.filter(([, need]) => need.every(has)).slice(0, 8).map(p => p[0]);

const PRON = { i: 'I', me: 'I', my: 'I', you: 'you', your: 'you', he: 'he', him: 'he', his: 'he', she: 'he', her: 'he', it: 'he', its: 'he', we: 'we', us: 'we', our: 'we', they: 'they', them: 'they', their: 'they', who: 'who', whom: 'who', what: 'what',
  everyone: '~J:everyone', everybody: '~J:everyone', someone: '~J:someone', somebody: '~J:someone', anyone: '~J:someone', anybody: '~J:someone', nobody: '~J:nobody', something: '~J:something', anything: '~J:something', nothing: 'nothing', everything: 'everything' };
const POSS = new Set(['my', 'your', 'his', 'her', 'its', 'our', 'their']);
const PREP = { in: 'LOC', on: 'LOC', at: 'LOC', inside: 'LOC', into: 'LOC', onto: 'LOC', with: 'COM', to: 'DAT', towards: 'DAT', toward: 'DAT', for: 'BEN', from: 'ABL', of: 'GEN', 'out of': 'ABL', 'away from': 'ABL' };
// prepositions of more than one word
const MULTI = [['out', 'of'], ['away', 'from'], ['in', 'front', 'of'], ['on', 'top', 'of'], ['next', 'to'], ['because', 'of']];
// adverbs that can stand in pairs: "up and down"
const WAYS = new Set(['up', 'down', 'back', 'forth', 'in', 'out', 'here', 'there', 'left', 'right', 'forward', 'forwards', 'backward', 'backwards', 'over', 'away', 'off', 'inside', 'outside', 'now', 'then', 'day', 'night']);
// prepositions that are words of their own: recorded (or, in an invented language, made) as joining words, see src/constructions.js
const ADP = { around: '~J:around', along: '~J:along', since: '~J:since', during: '~J:during', throughout: '~J:during', against: '~J:against', across: '~J:across', through: 'through', 'in front of': 'in front of', 'on top of': '~J:on', 'next to': 'next to', beside: 'next to', near: 'next to', 'because of': 'because of', upon: '~J:on', about: '~J:about', concerning: '~J:about', without: '~J:without', until: '~J:until', till: '~J:until', like: '~J:like', over: '~J:over', above: '~J:over', before: '~J:before', after: '~J:after', than: '~J:than' };
const NUMS = { one: 'one', two: 'two', three: 'three', four: 'four', five: 'five', six: 'six', seven: 'seven', eight: 'eight', nine: 'nine', ten: 'ten', eleven: 'eleven', twelve: 'twelve', twenty: 'twenty', hundred: 'hundred', thousand: 'a thousand' };
// English words Panini's list has under another name
const SYN = { kid: 'child', warrior: 'soldier', ship: 'boat', large: 'big', huge: 'big', tiny: 'little', talk: 'speak', look: 'look at', rock: 'stone', quickly: 'fast', quick: 'fast', rapidly: 'fast', high: 'tall', street: 'road', rabbit: 'hare', alive: 'living', scared: 'be afraid', afraid: 'be afraid', start: 'begin', wicked: 'evil', wonderful: 'beautiful', ill: 'sick', mom: 'mother', mum: 'mother', dad: 'father', hurt: 'injure', sure: 'certain', nice: 'good', enormous: 'big', giant: 'big', immediately: 'at once', forth: 'forward', forwards: 'forward', backwards: 'backward', usually: 'often', forever: 'always', simply: 'only', just: 'only', shut: 'close', cry: 'weep', glad: 'happy', terrible: 'bad', awful: 'bad', job: 'work', lady: 'woman', guy: 'man', reply: 'answer', purchase: 'buy', silent: 'quiet' };
const ADV = { perhaps: '~J:perhaps', maybe: '~J:perhaps', even: '~J:even', really: '~J:really', truly: '~J:really', actually: '~J:really', almost: '~J:almost', nearly: '~J:almost', also: '~J:also', well: '~J:well', out: '~J:out', away: '~J:away', outside: '~J:out' };
const WH_ADV = { where: 'where', how: 'how', why: 'why', when: 'when' };
// words that join a clause to another, and the link they make
const LINK = { if: 'if', when: 'when', whenever: 'when', while: 'while', because: 'because', since: 'because', before: 'before', after: 'after', until: 'until', till: 'until' };
const ALSO = { and: 'and', but: 'but', or: 'or', nor: 'or' };

// English word -> Panini meanings, with a rough part of speech
const mean = (D, k) => D.MEANINGS[k] || D.wideOf(k); // [field, …], of the main list or the wide one
function buildIndex(D) {
  const idx = new Map();
  const posOf = k => {
    const m = k.match(/\((verb|noun|adjective|adverb|preposition)\)$/);
    if (m) return { verb: 'V', noun: 'N', adjective: 'A', adverb: 'ADV', preposition: 'PRP' }[m[1]];
    if (D.POS[k]) return D.POS[k];
    const f = mean(D, k)[0];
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
  // the wide list after the main one
  if (D.WIDE) for (const k of D.WIDE.M.names) { const key = k.replace(/ \((noun|verb|adjective|adverb)\)$/, ''); if (!idx.has(key)) idx.set(key, []); idx.get(key).push({ key: k, pos: D.wideOf(k)[1], wide: true }); }
  return idx;
}
let INDEX = null, INDEXED = null;
Sent.lookup = function lookup(D, word, want) {
  if (!INDEX || INDEXED !== D.WIDE) { INDEX = buildIndex(D); INDEXED = D.WIDE; }
  const all = INDEX.get((word || '').toLowerCase());
  if (!all) return null;
  // of the meanings an English word can have, those the languages at hand have a word for (Sent.known, a
  // test), and the long-standing list before the forager list's additions
  let c = Sent.known ? all.filter(x => Sent.known(x.key)) : []; if (!c.length) c = all;
  const old = D.ERA ? c.filter(x => !D.ERA.NEW[x.key] && !x.wide) : c; if (old.length) c = [...old, ...c.filter(x => x.wide)];
  const kin = c.find(x => x.pos === want && !x.wide) || want && c.find(x => x.pos === want); if (!kin && c.some(x => !x.wide)) c = c.filter(x => !x.wide); // "answer" the noun is in the wide list only
  const hit = kin || (want === 'N' && c.find(x => x.pos === 'PRN')) || c[0];
  return hit.key;
};

// verbs that take a whole clause: "I know that …"
const SAYING = new Set(['say', 'know', 'think', 'believe', 'hear', 'see', 'remember', 'forget', 'hope', 'fear', 'ask', 'tell', 'dream', 'understand', 'notice', 'swear', 'promise', 'wish', 'guess', 'learn', 'feel', 'deny', 'admit', 'explain', 'wonder']);
// verbs whose "-ing" is a second verb: "likes eating", "began eating"
const SECOND = new Set(['like', 'love', 'hate', 'begin', 'start', 'try', 'prefer', 'go', 'stop', 'cease', 'finish', 'enjoy']);
const SELVES = /^(myself|yourself|himself|herself|itself|ourselves|yourselves|themselves)$/;
// verbs whose past looks like their present: "the man cut the meat"
const SAME_PAST = new Set(['cut', 'put', 'hit', 'let', 'set', 'shut', 'hurt', 'spread', 'split', 'cast', 'burst', 'shed']);
// verbs with someone doing it that English also uses without: "the bone broke"
const ALONE = new Set(['break', 'open', 'shut', 'tear', 'split', 'cut', 'bend']);
const GIVING = new Set(['give', 'show', 'tell', 'send', 'bring', 'teach', 'sell', 'lend', 'offer', 'hand']);
const SAME_PLURAL = new Set(['fish', 'sheep', 'deer', 'people']);
const TIMES = new Set(['day', 'night', 'morning', 'evening', 'noon', 'week', 'month', 'year', 'summer', 'winter', 'spring', 'autumn', 'time', 'hour']);
const NUMBER = { most: '~J:most', enough: 'enough', many: 'many', some: 'some', any: 'some', several: 'some' };
// phrases read as a whole before the words are tagged: [pattern, what stays, what it says]
const PHRASES = [
  [/\b(that|those)((?:\s+[a-z]+){1,3}?)\s+over there\b/i, '$1$2', { far: 1 }], [/\b(that|those)((?:\s+[a-z]+){1,3}?)\s+up there\b/i, '$1$2', { high: 1 }],
  [/\s*\b(again and again|over and over( again)?|repeatedly)\b/i, '', { again: true }], [/\b(?:keeps|kept|keep) ([a-z]+ing)\b/i, 'was $1', { again: true, plain: true }],
  [/\s*\blong ago\b,?\s*/i, ' ', { remote: true }], [/\s+(each other|one another)\b/i, '', { self: 'each other' }],
  [/\bthe (two|three|four) of (us|you|them)\b/i, (_, n, p) => `${n} ${{ us: 'we', you: 'you', them: 'they' }[p.toLowerCase()]}`, {}],
  [/\bhas to\b|\bhave to\b/i, 'must', {}],
];

// ---------- plainer English ----------
const has = (t, ...tags) => tags.some(x => t && t.tags.has(x));
const isVerb = t => t.tags.has('Verb') && !t.tags.has('Particle'), isMain = t => isVerb(t) && !t.tags.has('Auxiliary') && !t.tags.has('Modal');
const conj = (nlp, w) => nlp('he ' + w).verbs().conjugate()[0] || nlp(w).verbs().conjugate()[0] || {};
const lemmaOf = (nlp, w) => { const l = nlp(w).verbs().toInfinitive().text(); return l || (/ed$/.test(w) ? nlp('they ' + w).verbs().toInfinitive().text().replace(/^they /, '') : '') || w; };
const join = list => list.map(t => t.pre + t.raw + t.post).join('').replace(/\s+/g, ' ').replace(/\s+([,.!?;:])/g, '$1').trim();
// the words of the first sentence; a contraction counts as the two words it stands for
function termsOf(text, nlp) {
  const sent = nlp(text).json()[0]; if (!sent) return [];
  const T = sent.terms.map((t, i) => { const w = (t.implicit || t.normal).replace(/[’']s$/, ''); return { i, w, raw: t.implicit || t.text, pre: t.pre || '', post: t.implicit && !/\s$/.test(t.post || '') ? (t.post || '') + ' ' : t.post || '', tags: new Set(t.tags), poss: t.tags.includes('Possessive') || /[’']s$/.test(t.normal), comma: /,/.test(t.post || '') }; });
  for (let i = 0; i < T.length; i++) { const m = MULTI.find(m => m.every((w, k) => T[i + k] && T[i + k].w === w) && T[i + m.length]); if (m) { const l = T.slice(i, i + m.length); T.splice(i, m.length, Object.assign({}, l[0], { w: m.join(' '), raw: join(l).replace(/^[\s]+/, ''), pre: l[0].pre, post: l[l.length - 1].post, tags: new Set(['Preposition']), comma: false })); } }
  T.forEach((t, i) => { t.i = i; });
  const det = t => t && (t.tags.has('Determiner') && !/^(this|that|these|those|who)$/.test(t.w) || POSS.has(t.w) && t.w !== 'her');
  T.forEach((t, i) => {
    const before = T[i - 1], f = VF[t.w], infinitive = before && (before.w === 'to' || has(before, 'Modal') || /^(do|does|did|not|let|make|made|help)$/.test(before.w));
    // "my garden", "the bank": a noun, whatever it could be elsewhere; "her garden" too where nothing but a noun can follow
    if (t.tags.has('Verb') && !t.tags.has('Gerund') && !f && (det(before) || before && before.w === 'her' && !T.slice(0, i - 1).some(x => /^(see|hear|let|make|help|made|saw|heard|helped|watched)$/.test(x.w)) || before && has(before, 'Adjective') && det(T[i - 2])) && !/ed$/.test(t.w)) { t.tags = new Set(['Noun', 'Singular']); return; }
    if (!f || infinitive && f[0] !== t.w && f[1] !== 'PTCP' && !before.w.startsWith('not')) return;
    if (!t.tags.has('Verb') && !(has(t, 'Adjective', 'Noun') && before && !det(before) && !has(before, 'Adjective', 'Preposition', 'Copula') && (has(before, 'Noun', 'Pronoun') || before.w === 'and') && !(T[i + 1] && has(T[i + 1], 'Noun') && has(t, 'Adjective')))) return;
    t.lemma = f[0]; if (f[0] === t.w && (infinitive || /^(i|you|we|they)$/.test(before && before.w) && !T.some(x => /^(yesterday|ago)$/.test(x.w)))) return; // "I cut": now or then
    const part = f[1] === 'PTCP' || f[1] === 'BOTH' && T.slice(Math.max(0, i - 3), i).some(x => /^(have|has|had|is|are|was|were|been|be|am)$/.test(x.w)); t.tags = new Set(['Verb', 'PastTense', ...(part ? ['Participle'] : []), ...(t.tags.has('PhrasalVerb') ? ['PhrasalVerb'] : []), ...(t.tags.has('Auxiliary') ? ['Auxiliary'] : [])]);
  });
  T.forEach((t, i) => {
    if (/^(where|when|how|why)$/.test(t.w)) { t.tags.delete('Preposition'); t.tags.add('QuestionWord'); }
    if (/^(here|there)$/.test(t.w)) t.tags = new Set(['Adverb']); // "why are you sitting here"
    if (/^(old|long|high|tall|wide|deep)$/.test(t.w) && i > 1 && has(T[i - 1], 'Plural', 'Unit') && T[i - 2].tags.has('Value')) t.tags = new Set(['Adjective']); // "ten years old"
    if (t.w === 'home' && i && !has(T[i - 1], 'Determiner', 'Possessive', 'Adjective', 'Preposition')) t.tags = new Set(['Adverb']);
    if (/^(do|does|did|is|are|was|were|can|could|will|must|has|have)$/.test(t.w)) t.tags.delete('QuestionWord');
    if (t.w === 'like' && i && (T[i - 1].tags.has('Adjective') || T[i - 1].tags.has('Copula') || T[i - 1].w === 'not' && T[i - 2] && T[i - 2].tags.has('Copula'))) t.tags = new Set(['Preposition']);
    if (t.tags.has('Verb') && /s$/.test(t.w) && i > 1 && T[i - 1].w === 'and' && T[i - 2].tags.has('Noun') && !T[i + 1] && T.slice(0, i).some(x => x.tags.has('Verb')) && T.slice(0, i).some(x => x.tags.has('Preposition'))) t.tags = new Set(['Noun', 'Plural']); // "in dignity and rights"
  });
  return T;
}
const PLAIN = [
  [/\b(a lot of|lots of|plenty of)\b/i, 'many'], [/\bat (?:least|most) (?=\w)/i, ''], [/\bmuch (?=\w+er\b)/i, ''], [/\b(go|goes|went|going) to sleep\b/i, (_, v) => ({ go: 'fall', goes: 'falls', went: 'fell', going: 'falling' })[v.toLowerCase()] + ' asleep'], [/\b(get|gets|got|getting|grow|grows|grew|growing|turned) (?=(?:dark|cold|old|hot|warm|big|bigger|tired|hungry|angry|sick|ill|wet|dry|strong|weak|thin|fat|rich|poor|sad|happy|red|black|white|grey|green|late|better|worse)\b)/i, (_, v) => ({ get: 'become', gets: 'becomes', got: 'became', getting: 'becoming', grow: 'become', grows: 'becomes', grew: 'became', growing: 'becoming', turned: 'became' })[v.toLowerCase()] + ' '], [/\bas (\w+) as (?:i|you|he|she|it|we|they) (?:could|can|did|was|were|is|are)\b/i, '$1'], [/\b(?:a )?couple of\b/i, 'two'], [/\bbe able to\b|\b(?:is|are|am) able to\b/i, 'can'], [/\b(?:was|were) able to\b/i, 'could'], [/\bno one\b/i, 'nobody'],
  [/\b(?:is|are|am|’s|'s) going to (?=[a-z]+)(?!the\b|a\b|my\b|his\b|her\b|our\b|their\b)/i, 'will '], [/\b(?:ought to|should|need to|needs to)\b/i, 'must'], [/\b(may|might)\b/i, 'can'], [/\bshall\b/i, 'will'], [/\bwould\b|\b[’']d\b(?= [a-z]+\b(?<!ed))/i, 'will'],
  [/\btoo (?=[a-z]+\b)(?!much\b|many\b)(?=\w+ (?:to|for)\b|\w+[.!?]?$)/i, 'very '], [/\bas ([a-z]+) as\b/i, '$1 like'], [/\bhuman beings\b|\bhumans\b|\bmankind\b/i, 'people'], [/\b(?:a )?human being\b/i, 'a person'], [/^to (?:[^,]+,\s*)+(?=(?:that|this|it|i|you|he|she|we|they|the)\b)/i, ''], [/\bmine\b/i, 'my thing'], [/\byours\b/i, 'your thing'], [/\btheirs\b/i, 'their thing'], [/\bours\b/i, 'our thing'], [/^(?:although|though|even though)\s+([^,]+),\s*/i, '$1, but '], [/,?\s+(?:although|though|yet|however)\s+/i, ', but '], [/,?\s+so (?=(?:i|you|he|she|it|we|they|the|a|my|his|her)\b)/i, ' and '],
  [/\bis there\b(?=[^?]*$)/i, 'there is'], [/^(hello|hi|hey|oh|well|please|yes|no|ah|o)\s*,\s*/i, ''], [/,?\s*\bplease\b/i, ''], [/\b(in order|so as) to\b/i, 'to'],
];
function plainer(text, nlp, D) {
  for (const [re, to] of PLAIN) if (re.test(text)) return text.replace(re, to).trim().replace(/^[a-z]/, c => c.toUpperCase());
  const T = termsOf(text, nlp), at = i => T[i] ? T[i].w : '', put = (i, w) => { T[i].raw = w; }, cut = i => { T[i].raw = ''; T[i].pre = ''; if (T[i - 1] && /[,.!?]/.test(T[i].post)) T[i - 1].post = T[i].post; T[i].post = ''; };
  const out = () => { const s = join(T.filter(t => t.raw)); return s && s[0].toUpperCase() + s.slice(1); };
  for (let i = 0; i < T.length; i++) {
    const t = T[i];
    // "let's go" → "we go"
    if (t.w === 'let' && at(i + 1) === 'us' && T[i + 2] && isVerb(T[i + 2]) && !i) { cut(i); put(i + 1, 'we'); return out(); }
    // "have seen" → "saw", "has not seen" → "did not see", "have been eating" → "were eating"
    if (/^(have|has|had)$/.test(t.w)) {
      let k = i + 1; const asks = i === 0 || has(T[i - 1], 'QuestionWord') && !/^(who|what|which)$/.test(at(i - 1)) || has(T[i - 1], 'QuestionWord') && T[i + 1] && has(T[i + 1], 'Pronoun', 'Determiner');
      if (asks) while (T[k] && !(has(T[k], 'Participle', 'PastTense') || at(k) === 'been')) k++; else while (T[k] && (has(T[k], 'Negative') || has(T[k], 'Adverb') && !isVerb(T[k]))) k++;
      const v = T[k]; if (!v || !(has(v, 'Participle', 'PastTense') || v.w === 'been') || !isVerb(v) && v.w !== 'been') continue;
      if (!asks && /^(a|an|the)$/.test(at(k - 1))) continue;
      const s = T.slice(0, i).reverse().find(x => has(x, 'Noun', 'Pronoun')), many = asks ? T.slice(i + 1, k).some(x => /^(you|we|they)$/.test(x.w) || has(x, 'Plural')) : s && (/^(you|we|they)$/.test(s.w) || has(s, 'Plural')), neg = T.slice(i + 1, k).some(x => x.w === 'not');
      if (v.w === 'been') { put(i, many ? 'were' : 'was'); cut(k); return out(); }
      const c = conj(nlp, v.w); if (!c.Infinitive) continue;
      if (asks || neg) { put(i, 'did'); put(k, c.Infinitive); } else { cut(i); put(k, v.w === 'had' ? 'had' : c.PastTense || v.w); } return out();
    }
    if (t.w === 'used' && at(i + 1) === 'to' && T[i + 2] && !has(T[i + 2], 'Determiner')) { const c = conj(nlp, at(i + 2)); if (c.PastTense) { cut(i); cut(i + 1); put(i + 2, c.PastTense); return out(); } }
    // "likes eating" → "likes to eat"
    if (has(t, 'Gerund') && i && isMain(T[i - 1]) && SECOND.has(lemmaOf(nlp, at(i - 1)))) { put(i, 'to ' + (conj(nlp, t.w).Infinitive || t.w)); return out(); }
  }
  return text;
}

// The sentence's clause. Sent.known(key), if set, says whether the languages at hand have a word; Sent.can[x], whether their grammar has a
// form for the passive and for "is eating"; without one these are put another way.
Sent.can = null;
Sent.abilities = g => { const x = g && g.x || {}, off = id => g.f && Gfr && Gfr.reader(g.f).off(id); return { passive: !!(x.PASS || x.PASSW) || !g.real, going: !!(x.PROG || (x.AUX || x.PTC) && !off('GB559drm')) }; };
Sent.parse = function parse(text, nlp, D) {
  let now = text.trim(), r = null; const seen = new Set();
  for (let n = 0; n < 24 && now && !seen.has(now); n++) {
    seen.add(now); const p = plainer(now, nlp, D); if (p !== now) { now = p; continue; }
    r = once(now, nlp, D); if (r.recast) { now = r.recast; continue; }
    if (!r.dropped.length) break; const left = without(now, r.dropped, nlp); if (left === now || !/\p{L}/u.test(left)) break; now = left;
  }
  if (!r) r = once(now, nlp, D);
  return { clause: clean(r.clause), unknown: r.unknown, said: now };
};
// the text without the words that no part of the clause used
function without(text, dropped, nlp) {
  const T = termsOf(text, nlp), cut = new Set();
  for (const [w, k] of dropped) { let n = 0; for (const t of T) if (t.w === w && n++ === k) cut.add(t.i); }
  if (!cut.size) return text;
  T.forEach((t, i) => { if (cut.has(t.i) && /[.!?]/.test(t.post)) { for (let k = i - 1; k >= 0; k--) if (!cut.has(k)) { T[k].post = t.post; break; } } });
  const s = join(T.filter(t => !cut.has(t.i))).replace(/^[\s,;]+/, '').replace(/,\s*([.!?])/, '$1').replace(/,\s*(and|but|or)\s*([.!?]|$)/, '$2'); return s && s[0].toUpperCase() + s.slice(1);
}
function gather(x, out) { if (!x || typeof x !== 'object') return out; if (Array.isArray(x)) { x.forEach(y => gather(y, out)); return out; } for (const k in x) if (k === 'ts') x.ts.forEach(i => out.add(i)); else gather(x[k], out); return out; }
function clean(x) { if (!x || typeof x !== 'object') return x; if (Array.isArray(x)) return x.map(clean); const o = {}; for (const k in x) if (k !== 'ts') o[k] = clean(x[k]); return o; }

function once(text, nlp, D) {
  const flags = {}; let said = text, whole = [];
  for (const [re, to, f] of PHRASES) if (re.test(said)) { said = said.replace(re, to).trim(); Object.assign(flags, f); }
  const terms = termsOf(said, nlp), unknown = [], empty = { subj: null, verb: null, obj: null, pred: null, obl: [], adv: [], q: null };
  if (!terms.length) return { clause: empty, unknown, dropped: [] };
  retag(terms, D); const all = terms.map(t => [t.i, t.w]);
  const cx = { nlp, D, unknown, flags, asks: /\?\s*$/.test(text.trim()) }, clause = read(terms, cx), used = gather(clause, new Set()), count = {}, dropped = [];
  for (const [i, w] of all) { const k = count[w] = (count[w] == null ? -1 : count[w]) + 1; if (!used.has(i) && w) dropped.push([w, k]); }
  const recast = recaster(clause, cx, terms, text); if (recast && recast !== text) return { clause, unknown, dropped, recast };
  return { clause, unknown: [...new Set(unknown.filter(Boolean))], dropped };
}
// what the languages at hand have no form for, put another way: "the fish was eaten by the dog" → "the dog ate the fish", "is eating" → "eats"
function recaster(clause, cx, terms, text) {
  if (!Sent.can) return null; const tagged = x => { const l = termsOf(x, cx.nlp); retag(l, cx.D); return l; };
  const T = tagged(text), low = s => s && (/^(I|I’.*|I'.*)$/.test(s.split(' ')[0]) ? s : s[0].toLowerCase() + s.slice(1)), cap = s => s && s[0].toUpperCase() + s.slice(1), end = (/[.!?]+\s*$/.exec(text) || [''])[0].trim();
  const isV = t => isVerb(t), i = T.findIndex((t, k) => has(t, 'Copula', 'Auxiliary') && /^(is|are|am|was|were|be|been)$/.test(t.w) && T[k + 1]), v = i < 0 ? -1 : T.findIndex((t, k) => k > i && isV(t) && !has(t, 'Auxiliary') && !T.slice(i + 1, k).some(isV)); if (v < 0) return null;
  const c = conj(cx.nlp, T[v].w), past = /^(was|were)$/.test(T[i].w), neg = T.slice(i + 1, v).filter(t => has(t, 'Negative')), mid = T.slice(i + 1, v).filter(t => !has(t, 'Negative')); if (!c.Infinitive) return null;
  if (!Sent.can.passive && has(T[v], 'Participle', 'PastTense') && passive(clause) && T[v].w !== 'born') {
    let m = i; while (m > 0 && (has(T[m - 1], 'Modal', 'Negative') || /^(will|can|could|must)$/.test(T[m - 1].w))) m--; // "can not be seen"
    // the clause it stands in starts after "and", "because", "that" …, if something comes before
    let st = 0; for (let k = 1; k < m; k++) if ((ALSO[T[k].w] || LINK[T[k].w] || T[k].w === 'that' || T[k - 1].comma) && T.slice(0, k).some(isV) && T.slice(k + 1, m).some(t => has(t, 'Noun', 'Pronoun'))) st = T[k - 1].comma && !(ALSO[T[k].w] || LINK[T[k].w] || T[k].w === 'that') ? k : k + 1;
    if (!st && LINK[T[0].w]) { const c = T.findIndex(t => t.comma) + 1; st = c && c < m ? c : 1; }
    if (m === st || has(T[st], 'QuestionWord') || T.slice(st, m).some(t => /^(who|which|whom)$/.test(t.w)) && !T.slice(st, m).some(isV)) return null;
    const b = T.findIndex((t, k) => k > v && t.w === 'by'); let e = T.length; if (b > 0) { e = b + 1; while (T[e] && (has(T[e], 'Determiner', 'Adjective', 'Noun', 'Pronoun', 'Value') || T[e].w === 'and')) e++; }
    const words = l => join(l).replace(/[.!?,]+$/, ''), OBJ = { i: 'me', he: 'him', she: 'her', we: 'us', they: 'them' }, SUB = { me: 'I', him: 'he', her: 'she', us: 'we', them: 'they' };
    let who = b > 0 ? words(T.slice(b + 1, e)) : 'they', whom = words(T.slice(st, m)); if (SUB[who.toLowerCase()]) who = SUB[who.toLowerCase()]; if (OBJ[whom.toLowerCase()]) whom = OBJ[whom.toLowerCase()]; if (!whom) return null;
    const plural = b < 0 || /^(I|you|we|they)$/.test(who) || has(T[e - 1], 'Plural'), rest = [...T.slice(v + 1, b > 0 ? b : T.length), ...(b > 0 ? T.slice(e) : [])], lead = words(T.slice(0, st)) + (st && T[st - 1].comma ? ',' : ''), helper = T.slice(m, i).map(t => t.w).join(' ');
    const verb = helper ? `${helper} ${c.Infinitive}` : neg.length ? `${past ? 'did' : plural ? 'do' : 'does'} not ${c.Infinitive}` : past ? c.PastTense : plural ? c.Infinitive : c.PresentTense;
    return cap(`${lead ? lead + ' ' : ''}${who} ${verb} ${low(whom)}${rest.length ? ' ' + words(rest) : ''}`.replace(/\s+/g, ' ').trim()) + end;
  }
  if (!Sent.can.going && has(T[v], 'Gerund') && going(clause)) {
    const s = T.slice(0, i).reverse().find(x => has(x, 'Noun', 'Pronoun')) || mid.find(x => has(x, 'Noun', 'Pronoun')), plural = s && (/^(i|you|we|they)$/.test(s.w) || has(s, 'Plural'));
    if (mid.length || i === 0 || neg.length) { T[i].raw = past ? 'did' : plural ? 'do' : 'does'; T[v].raw = c.Infinitive; } else { T[i].raw = ''; T[i].pre = T[i].post = ''; T[v].raw = past ? c.PastTense : plural ? c.Infinitive : c.PresentTense; }
    return cap(join(T.filter(t => t.raw)));
  }
  return null;
}
const some = (x, test) => !!x && typeof x === 'object' && (test(x) || Object.values(x).some(y => some(y, test))), passive = c => some(c, x => x.passive), going = c => some(c, x => x.prog);

// "sing" from "singer", "hunt" from "hunting": the verb a noun is made from, if Panini has it
function verbInside(D, w, ending) {
  if (!w.endsWith(ending) || w.length < ending.length + 2) return null;
  const s = w.slice(0, -ending.length);
  return [s, s + 'e', s.replace(/(.)\1$/, '$1')].map(x => Sent.lookup(D, x, 'V')).find(k => k && mean(D, k)[0] === 'action') || null;
}

// words the tagger takes for something else: "the king who she loves sleeps", "the water is boiling", "my brothers sleep"
function retag(terms, D) {
  const action = w => { const k = Sent.lookup(D, w, 'V'); return k && mean(D, k)[0] === 'action' ? k : null; };
  terms.forEach((t, i) => { // "why are you still sitting", "it is becoming dark"
    if (/^(am|is|are|was|were)$/.test(t.w) && !t.tags.has('Auxiliary')) { const turned = i === 0 || has(terms[i - 1], 'QuestionWord'); let k = i + 1; while (terms[k] && !isVerb(terms[k]) && !/ing$/.test(terms[k].w) && has(terms[k], 'Pronoun', 'Adverb', 'Negative', ...(turned ? ['Noun', 'Determiner', 'Adjective', 'Possessive'] : []))) k++; if (terms[k] && has(terms[k], 'Gerund')) t.tags.add('Auxiliary'); }
    if (i && /^becom|^became$/.test(terms[i - 1].w) && !isVerb(t)) { const k = Sent.lookup(D, t.w, 'A'); if (k && mean(D, k)[0] === 'quality') t.tags = new Set(['Adjective']); }
  });
  terms.forEach((t, i) => { // "had no wool": nothing to help
    if (!/^(have|has|had)$/.test(t.w) || !t.tags.has('Auxiliary')) return; let k = i + 1; while (terms[k] && (/^(not|never)$/.test(terms[k].w) || has(terms[k], 'Adverb') && !isVerb(terms[k]))) k++;
    if (!terms[k] || !isVerb(terms[k])) { t.tags.delete('Auxiliary'); if (t.w === 'had') t.tags.add('PastTense'); }
  });
  terms.forEach((t, i) => {
    const before = terms[i - 1]; if (!before || isVerb(t)) return;
    const ing = before.tags.has('Copula') && /ing$/.test(t.w) && !Sent.lookup(D, t.w, 'A') && verbInside(D, t.w, 'ing');
    if (ing) { t.lemma = ing.replace(/ \(.*\)$/, ''); t.tags = new Set(['Verb', 'Gerund']); before.tags.add('Auxiliary'); return; }
    const base = t.w.replace(/s$/, ''), k = t.tags.has('Plural') && !before.tags.has('Determiner') && !before.tags.has('Adjective') && !before.tags.has('Preposition') && Sent.lookup(D, base, 'V');
    if (k && mean(D, k)[0] === 'action' && (Sent.lookup(D, base, 'N') === k || isVerb(before))) { t.lemma = base; t.tags = new Set(['Verb', 'PresentTense']); } // no meaning as a noun, or right after a verb: "loves sleeps"
    else if (/^(i|he|she|we|they|you|who)$/.test(before.w) && t.tags.has('Noun') && !t.tags.has('Pronoun') && action(t.w) && !before.poss) t.tags = new Set(['Verb', 'PresentTense']); // "the woman I love"
  });
  terms.forEach((t, i) => { // "eats fish"
    const b = terms[i - 1]; if (i && isMain(b) && isMain(t) && !has(t, 'PastTense', 'Gerund', 'Particle') && !/s$/.test(t.w) && !/^(help|let|make|see|hear|watch|go|come)/.test(b.lemma || b.w) && !/^(made|saw|heard|watched|helped)$/.test(b.w) && Sent.lookup(D, t.w, 'N') && mean(D, Sent.lookup(D, t.w, 'N'))[0] !== 'action') t.tags = new Set(['Noun', 'Singular']);
  });
  const last = terms[terms.length - 1]; // "my mother and my father sleep": no other verb
  if (terms.length > 1 && !terms.some(isVerb) && last.tags.has('Noun') && !has(terms[terms.length - 2], 'Determiner', 'Possessive', 'Adjective', 'Preposition')) { const b = action(last.w) ? last.w : action(last.w.replace(/s$/, '')) ? last.w.replace(/s$/, '') : null; if (b) { last.lemma = b; last.tags = new Set(['Verb', 'PresentTense']); } }
}

// ---------- sentences of more than one clause ----------
const hasVerb = l => l.some(isVerb), ofClause = l => { const k = l.findIndex((t, i) => i && ALSO[t.w] && hasVerb(l.slice(0, i)) && !(WAYS.has(l[i - 1].w) && l[i + 1] && WAYS.has(l[i + 1].w))); return k < 0 ? l : l.slice(0, k); };
// where the next clause begins, when no comma says so: before the noun phrase in front of the second verb
function nextStart(l) {
  let first = l.findIndex(isVerb); if (first < 0) return -1; while (l[first + 1] && isVerb(l[first + 1])) first++;
  for (let v = first + 1; v < l.length; v++) { if (!isVerb(l[v]) || l[v - 1].w === 'to') continue; let k = v; while (k - 1 > first && has(l[k - 1], 'Noun', 'Pronoun', 'Determiner', 'Adjective', 'Value', 'Possessive') && !(has(l[k], 'Determiner') || has(l[k], 'Pronoun') && !l[k].poss || l[k].poss && has(l[k], 'Pronoun'))) k--; return k < v ? k : -1; }
  return -1;
}
function read(terms, cx) {
  const { nlp } = cx, inner = Object.assign({}, cx, { asks: false, flags: {}, second: 0 }), linked = (main, link, t, sub) => { let c = main; while (c.next) c = c.next.clause; c.next = { link, ts: [t.i], clause: sub }; return main; };
  if (!terms.length) return simple(terms, cx);
  // "when the sun rises, the birds sing", "if you come I go"
  if (LINK[terms[0].w] && !(cx.asks && terms[0].tags.has('QuestionWord') && terms[1] && isVerb(terms[1]))) {
    let c = terms.findIndex(t => t.comma) + 1; if (!c || !hasVerb(terms.slice(1, c)) || !hasVerb(terms.slice(c))) c = nextStart(terms.slice(1)) + 1;
    if (c > 1 && hasVerb(terms.slice(1, c)) && hasVerb(terms.slice(c))) { const rest = terms.slice(c), then = rest[0].w === 'then'; if (then) terms[0].with = rest[0].i; const r = linked(read(then ? rest.slice(1) : rest, cx), LINK[terms[0].w], terms[0], read(terms.slice(1, c), inner)); if (then) { let x = r; while (x.next && x.next.ts[0] !== terms[0].i) x = x.next.clause; x.next.ts.push(rest[0].i); } return r; }
  }
  // "so tired that they slept"
  const so = terms.findIndex(t => t.w === 'so' || t.w === 'such'), th = so < 0 ? -1 : terms.findIndex((t, i) => i > so + 1 && t.w === 'that');
  if (th > 0 && hasVerb(terms.slice(0, so)) && hasVerb(terms.slice(th + 1))) return linked(simple(terms.slice(0, th), cx), 'that', terms[th], read(terms.slice(th + 1), inner));
  // "I woke up, washed my face and went out": a comma between verbs is an "and"
  const cm = terms.findIndex((t, i) => i > 0 && t.comma && terms[i + 1] && isVerb(terms[i + 1]) && !terms[i + 1].tags.has('Gerund') && hasVerb(terms.slice(0, i + 1)) && terms.slice(i + 1).some(x => ALSO[x.w]) && !terms.slice(0, i + 1).some(x => ALSO[x.w] || /^(who|which|that)$/.test(x.w)));
  if (cm > 0 && !cx.asks) return linked(simple(terms.slice(0, cm + 1), cx), 'and', terms[cm], strip(read(terms.slice(cm + 1), inner)));
  // "the man who saw the wolf", "the dog that the king gave": taken out, and hung on its noun
  terms = relatives(terms, inner);
  // "I know that the wolf came", "she asked if I came"
  const v = terms.findIndex(isMain), said = (v > 0 || v === 0 && cx.second) && !cx.asks && lemmaOf(nlp, terms[v].w);
  if (SAYING.has(said)) {
    let o = v + 1; if (/^(ask|tell)$/.test(said) && terms[o] && has(terms[o], 'Pronoun')) o++; else if (/^(ask|tell)$/.test(said)) { while (terms[o] && !terms[o].tags.has('Conjunction') && !isVerb(terms[o]) && o < v + 5) o++; if (!terms[o] || isVerb(terms[o])) o = v + 1; }
    const q = terms[o], that = q && q.w === 'that' && !(terms[o + 1] && isVerb(terms[o + 1])), if_ = q && /^(if|whether)$/.test(q.w), rest = terms.slice(o + (that || if_ ? 1 : 0)), ln = rest.findIndex((t, k) => k && LINK[t.w] && !(k === 0)), one = ofClause(ln > 0 ? rest.slice(0, ln) : rest), wh = one[0] && has(one[0], 'QuestionWord');
    if (one.length > 1 && hasVerb(one) && !isVerb(one[0]) && (!one[0].tags.has('Conjunction') || wh) && one[0].w !== 'to' && !(one[0].w === 'what' && has(one[2], 'Participle')) && (that || if_ || wh || !/^(see|feel|hear|tell|ask|learn|remember|forget)$/.test(said) || o > v + 1 || has(one[0], 'Pronoun') && /^(i|he|she|we|they)$/.test(one[0].w))) {
      const main = Object.assign(simple(terms.slice(0, o), Object.assign({}, cx, { flags: {} })), { comp: read(rest, Object.assign({}, inner, { flags: cx.flags })) }), who = terms[0].w;
      if (that || if_) { main.link = if_ ? 'if' : 'that'; main.ts = (main.ts || []).concat(q.i); }
      if (v === 1 && !if_ && !wh && main.verb && !main.verb.neg && (who === 'they' && said === 'say' || who === 'i' && said === 'see')) return Object.assign({}, main.comp, { evid: said === 'say' ? 'told' : 'seen', frame: main });
      return main;
    }
  }
  // "the man ran because the wolf came", "the man came and ate the fish"; "the king and the woman came" has no verb before "and"
  const a = terms.findIndex((t, i) => i > 0 && i < terms.length - 1 && (ALSO[t.w] || LINK[t.w]) && hasVerb(terms.slice(0, i)) && hasVerb(ofClause(terms.slice(i + 1))) && !(ALSO[t.w] && WAYS.has(terms[i - 1].w) && WAYS.has(terms[i + 1].w)) && !(ALSO[t.w] && !(isVerb(terms[i + 1]) || has(terms[i + 1], 'Auxiliary') || nextIsClause(terms.slice(i + 1)))));
  if (a > 0) { const t = terms[a], second = read(terms.slice(a + 1), inner); return linked(simple(terms.slice(0, a), cx), ALSO[t.w] || LINK[t.w], t, ALSO[t.w] ? strip(second) : second); }
  return simple(terms, cx);
}
// does this begin a clause of its own ("… and the dog ran") or go on with a list ("… and bread that …")?
const nextIsClause = l => { const v = l.findIndex(isVerb); return v >= 0 && l.slice(0, v).some(t => has(t, 'Noun', 'Pronoun')) || v === 0 || v > 0 && has(l[0], 'Adverb', 'Negative'); };
const strip = c => { if (c.imp) { delete c.imp; c.subj = null; } if (!c.subj) delete c.subj; return c; };

function relatives(terms, cx) {
  for (let i = 1; i < terms.length - 1; i++) {
    const t = terms[i], head = terms[i - 1];
    const bare = /^(i|he|she|we|they)$/.test(t.w) && isVerb(terms[i + 1]) && !has(head, 'Date'); // "the man I saw"
    if (!(/^(who|whom|which|that|whose|where)$/.test(t.w) || bare) || !head.tags.has('Noun') || head.tags.has('Pronoun') || head.comma && t.w === 'that' || head.rel) continue;
    if (t.w === 'where' && cx.asks) continue;
    const rest = terms.slice(bare ? i : i + 1), verbs = []; let open = false; // where each verb with its helpers starts
    rest.forEach((x, k) => { const second = x.w === 'to' || rest[k - 1] && rest[k - 1].w === 'to', helper = isVerb(x) && !isMain(x) || /^(not|never)$/.test(x.w); if (second) { open = false; return; } if (isMain(x)) { if (!open) verbs.push(k); open = false; } else if (helper) { if (!open) verbs.push(k); open = true; } else open = false; });
    if (!verbs.length) continue;
    let from = 0; for (let k = 1; k < i; k++) if ((LINK[terms[k].w] || ALSO[terms[k].w] || terms[k].w === 'that') && terms.slice(0, k).some(isMain) && !terms.slice(k + 1, i).some(isMain) && terms[k].w !== t.w) from = k + 1; // the clause this noun is in: "… because the man who"
    const before = terms.slice(from, i).some((x, k) => isMain(x) && !(k === 0 && /^(do|does|did)$/.test(x.w))) || terms.slice(from, i).some(x => isVerb(x) && !isMain(x)) && !cx.asks && !/^(did|do|does|will|can|must)$/.test(terms[0].w), stop = rest.findIndex((x, k) => k > verbs[0] && (ALSO[x.w] && (isVerb(rest[k + 1] || x) || nextIsClause(rest.slice(k + 1))) && !(!before && verbs.length > 1 && verbs[1] === k + 1 && verbs.length > 2) || LINK[x.w] && hasVerb(rest.slice(k + 1))));
    let end = !before && verbs.length > 1 ? verbs[1] : rest.length; if (stop > 0 && stop < end && (before || verbs.length > 2 || !ALSO[rest[stop].w])) end = stop;
    // "my uncle, who lives by the sea, catches fish": up to the next comma
    const shut = head.comma ? rest.findIndex((x, k) => k > verbs[0] && x.comma) + 1 : 0; if (shut && shut < rest.length) {
      end = shut; const nx = rest[end], ob = rest[end + 1], k = nx && !isVerb(nx) && nx.tags.has('Plural') && Sent.lookup(cx.D, nx.w.replace(/e?s$/, ''), 'V'); if (k && mean(cx.D, k)[0] === 'action') { nx.lemma = k.replace(/ \(.*/, ''); nx.tags = new Set(['Verb', 'PresentTense']); if (ob && isVerb(ob) && Sent.lookup(cx.D, ob.w, 'N')) ob.tags = new Set(['Noun', 'Singular']); } }
    const gap = t.w === 'whose' ? 'poss' : t.w === 'where' ? 'where' : rest.slice(0, verbs[0]).every(x => has(x, 'Adverb', 'Negative')) ? 'subj' : 'obj';
    const clause = simple(rest.slice(0, end), cx);
    if (gap === 'subj') { if (clause.imp) delete clause.imp; delete clause.subj; } else if (gap === 'obj') { const o = clause.obl.find(x => !x.np); if (o) { o.np = 'gap'; clause.stranded = 1; } else clause.obj = 'gap'; }
    else if (gap === 'poss' && clause.subj) clause.subj.poss = { head: 'who', adjs: [], en: 'who' };
    head.rel = { gap, clause, ts: bare ? [] : [t.i] };
    return relatives([...terms.slice(0, i), ...rest.slice(end)], cx);
  }
  return terms;
}

// ---------- one clause ----------
function simple(terms, cx) {
  const { nlp, D, unknown, flags } = cx;
  const clause = { subj: null, verb: null, obj: null, pred: null, obl: [], adv: [], q: null, ts: [] };
  const first = terms.find(t => !t.tags.has('Preposition')); if (cx.asks) clause.q = first && (first.tags.has('QuestionWord') || /^(who|whom|whose|what|which)$/.test(first.w)) ? 'wh' : 'yn';
  // a meaning, or { en } for a word Panini has none for
  const L = (w, pos) => { const s = SYN[w], exact = Sent.lookup(D, w, pos); let k = s && !(exact && D.wideOf(exact) && !D.MEANINGS[exact] && D.wideOf(exact)[1] === pos && (!Sent.known || Sent.known(exact))) && Sent.lookup(D, s, pos) || exact; if (k && pos === 'V' && mean(D, k)[0] !== 'action') k = null; if (!k) unknown.push(w); return k; };
  const key = (w, pos) => L(w, pos) || { en: w };
  const adverb = w => { if (ADV[w]) return { key: ADV[w], en: w }; const s = SYN[w], b = w.replace(/ily$/, 'y').replace(/ly$/, ''), k = s && Sent.lookup(D, s, 'A') || Sent.lookup(D, w, 'ADV') || b !== w && Sent.lookup(D, b, 'A'); if (k) return k; unknown.push(w); return { en: w }; };
  const lemmaN = w => (nlp(w).nouns().toSingular().text() || nlp('the ' + w).nouns().toSingular().text().replace(/^the /, '')) || w, // "houses" alone is read as a verb
     lemmaV = w => lemmaOf(nlp, w);
  const at = i => terms[i] ? terms[i].w : '', isBe = t => t && (t.tags.has('Copula') || /^(am|is|are|was|were|be)$/.test(t.w));
  const use = (...i) => clause.ts.push(...i.map(k => terms[k].i));

  let np = null, prep = null, possessor = null, sawVerb = false, copula = false, tense = 'present', neg = false, never = false, prog = false, must = false, can = false, joins = null, than = false, imp = false, more = null;
  const nps = []; // { np, prep, afterVerb }
  const predAdjs = [], predTs = []; let predAnd = false; // "the woman is strong"
  const startNP = t => { if (!np) np = { adjs: [], det: null, num: null, pl: false, poss: null, head: undefined, en: null, ts: [] }; if (t) np.ts.push(t.i); return np; };
  let ofHead = null; // "the king of the city": the next phrase is the king's possessor
  const closeNP = () => {
    if (!np) return;
    if (possessor && !np.poss) { np.poss = possessor; possessor = null; }
    if (ofHead) { ofHead.np.poss = np; nps.push(ofHead); ofHead = null; np = null; return; }
    if (joins) { joins.and = np; joins = null; np = null; return; } // "the king and the woman"
    // "the girl with the long hair laughed": said of the noun before, not of the verb
    const host = prep && !sawVerb && nps.length && !nps[nps.length - 1].prep && !cx.asks && nps[nps.length - 1].np;
    if (host) { (host.mods = host.mods || []).push(Object.assign({ np }, prep)); np = null; prep = null; return; }
    nps.push({ np, prep, afterVerb: sawVerb }); np = null; prep = null;
  };
  const noun = (t, head, en, more) => { const n = startNP(t); n.head = typeof head === 'string' ? head : null; n.en = en; Object.assign(n, more); return n; };
  const listed = i => terms[i].comma && (() => { for (let k = i + 1; k < terms.length; k++) { if (ALSO[at(k)] === 'and') return true; if (isVerb(terms[k]) || terms[k].tags.has('Preposition')) return false; } return false; })(); // "my mother, my father and my brother"
  const quality = (w, t) => { // "bigger" and "biggest" are "big" and more
    const k = t.tags.has('Comparative') ? 'more' : t.tags.has('Superlative') ? 'most' : null, c = k && nlp(w).adjectives().conjugate()[0], base = c && c.Adjective || w; return [base, k && base !== w ? k : null];
  };
  const graded = (base, k) => { const x = key(base, 'A'); return k ? Object.assign({ en: base }, typeof x === 'string' ? { key: x } : x, { [k]: 1 }) : x; };
  for (let i = 0; i < terms.length; i++) {
    const t = terms[i], w = t.w, laterVerb = () => terms.slice(i + 1).some(isMain);
    if (WAYS.has(w) && at(i + 1) === 'and' && WAYS.has(at(i + 2)) && !isMain(t)) { closeNP(); clause.adv.push(adverb(w), { conj: 1 }, adverb(at(i + 2))); use(i, i + 1, i + 2); i += 2; continue; }
    if (w === 'neither') { startNP(t).quant = { en: 'neither' }; unknown.push(w); continue; }
    if (w === 'both') { startNP(t).quant = { en: 'both' }; unknown.push(w); continue; }
    if (w === 'another') { startNP(t).adjs.push('other'); np.det = 'indef'; continue; }
    if (w === 'of' && np && np.head === undefined && (np.num || np.quant || np.all || np.few)) { np.ts.push(t.i); continue; } // "two of my friends"
    if (w === 'no' && terms[i + 1] && has(terms[i + 1], 'Noun', 'Adjective') && !sawVerb && !clause.exist) { startNP(t).quant = { key: '~J:no', en: 'no' }; continue; }
    if (w === 'never') { never = true; neg = true; use(i); continue; }
    if (t.tags.has('Negative')) { neg = true; use(i); continue; }
    if (w === 'there' && (isBe(terms[i + 1]) || i === 1 && isBe(terms[0]))) { clause.exist = true; use(i); continue; }
    if (w === 'how' && /^(many|much)$/.test(at(i + 1))) { Object.assign(startNP(t), { howmany: true, wh: true }); np.ts.push(terms[i + 1].i); i++; continue; }
    if (w === 'how' && has(terms[i + 1], 'Adjective')) { clause.adv.push('how'); use(i); predTs.push(terms[i + 1].i); predAdjs.push(key(at(i + 1), 'A')); i++; continue; } // "how old are you"
    if (w === 'what' && i && isBe(terms[i + 1]) && terms[i + 2] && terms[i + 2].tags.has('Participle')) { // "what was built"
      const verb = L(lemmaV(at(i + 2)), 'V'); noun(t, verb, at(i + 2), { deriv: { how: 'DONE', verb } }); np.ts.push(terms[i + 1].i, terms[i + 2].i); closeNP(); i += 2; continue;
    }
    if (/^(which|what|whose)$/.test(w) && terms[i + 1] && has(terms[i + 1], 'Noun', 'Adjective') && !has(terms[i + 1], 'Pronoun')) { const n = startNP(t); if (w === 'whose') n.poss = { head: 'who', adjs: [], en: 'who' }; else n.which = true; n.wh = true; continue; }
    if (t.tags.has('QuestionWord') && WH_ADV[w]) { clause.adv.push(L(WH_ADV[w], 'PRN') || WH_ADV[w]); use(i); continue; }
    if (w === 'and' || w === 'or' || w === 'nor') {
      if (POSS.has(at(i + 1)) && at(i + 2) === 'people' && nps.length) { const n = nps[nps.length - 1].np; n.company = true; n.ts.push(t.i, terms[i + 1].i, terms[i + 2].i); i += 2; continue; } // "the king and his people"
      if (np && np.adjs.length && np.head === undefined && has(terms[i + 1], 'Adjective')) { np.adjAnd = true; np.ts.push(t.i); continue; } // "the red and black snake"
      if (predAdjs.length && has(terms[i + 1], 'Adjective')) { predAnd = true; predTs.push(t.i); continue; }
      closeNP(); if (nps.length && terms[i + 1] && !isVerb(terms[i + 1])) { let n = nps[nps.length - 1].np; if (n.mods && !nps[nps.length - 1].prep && !sawVerb) n = n.mods[n.mods.length - 1].np; while (n.and) n = n.and; joins = n; n.ts.push(t.i); if (w !== 'and') n.or = true; } continue;
    }
    if (w === 'all' || w === 'every' || w === 'each') { startNP(t).all = w === 'all' ? 'all' : 'every'; continue; }
    if (w === 'few') { Object.assign(startNP(t), { few: true, pl: true, det: null }); continue; }
    if (NUMBER[w] && terms[i + 1] && has(terms[i + 1], 'Noun', 'Adjective')) { startNP(t).quant = { key: NUMBER[w], en: w }; continue; }
    if (t.tags.has('Determiner') || w === 'a' || w === 'an') {
      const n = startNP(t);
      if (w === 'the') n.det = 'def'; else if (w === 'a' || w === 'an') { if (at(i + 1) !== 'few') n.det = 'indef'; }
      else if (w === 'this' || w === 'these') { n.det = 'this'; if (w === 'these') n.pl = true; }
      else if (w === 'that' || w === 'those') { n.det = flags.far ? 'far' : flags.high ? 'high' : 'that'; if (w === 'those') n.pl = true; }
      else { const k = L(w, 'A'); n.adjs.push(k || { en: w }); }
      if (/^(this|that)$/.test(w) && (!terms[i + 1] || isVerb(terms[i + 1]) || !has(terms[i + 1], 'Noun', 'Adjective', 'Value'))) { n.head = w; n.en = w; n.det = null; closeNP(); } // "that is good"
      continue;
    }
    if (POSS.has(w) && !(w === 'her' && !(terms[i + 1] && has(terms[i + 1], 'Noun', 'Adjective', 'Value')) )) { startNP(t).poss = { head: PRON[w], adjs: [], en: w }; continue; }
    if (NUMS[w] || t.tags.has('Value')) { const n = startNP(t); n.num = NUMS[w] || (D.MEANINGS[w] ? w : null); if (!n.num) { unknown.push(w); n.adjs.push({ en: w }); } if (w !== 'one') n.pl = true; continue; }
    if (SELVES.test(w)) { clause.self = 'self'; clause.selfAt = { ts: [t.i] }; continue; }
    if ((w === 'more' || w === 'most') && has(terms[i + 1], 'Adjective')) { more = t; continue; }
    if (/^(this|that)$/.test(w) && t.tags.has('Pronoun')) { noun(t, w, w); closeNP(); continue; }
    if (w === 'only' && !sawVerb && terms[i + 1] && has(terms[i + 1], 'Determiner', 'Noun', 'Possessive', 'Pronoun')) { startNP(t).only = true; continue; }
    if (t.tags.has('Adjective') && !(PREP[w] || ADP[w])) {
      if (w === 'unseen' && np && np.det === 'that') { np.det = 'unseen'; np.ts.push(t.i); continue; }
      const [base, deg0] = quality(w, t), deg = deg0 || more && more.w, last = nps[nps.length - 1];
      if (/^(old|long|high|tall|wide|deep)$/.test(base) && !np && last && last.np.num && last.np.head && !last.prep && !last.np.measure) { nps.pop(); const q = { adjs: [key(base, 'A')], measure: last.np, ts: [t.i] }; if (copula && !clause.verb) { clause.pred = q; } else { clause.pred = q; } continue; } // "ten years old"
      const feel = copula && !np && !clause.verb && SYN[base] === 'be afraid';
      if (feel) { const of = at(i + 1) === 'of'; clause.verb = { key: L(of ? 'be afraid of' : 'be afraid', 'V'), en: base }; copula = false; use(i); if (of) { use(i + 1); i++; } continue; } // "is afraid of"
      if (copula && !np && !clause.verb && !(terms[i + 1] && has(terms[i + 1], 'Noun') && !has(terms[i + 1], 'Pronoun', 'Date'))) { predAdjs.push(graded(base, deg)); predTs.push(t.i); if (more) predTs.push(more.i); } else if (!np && !copula && sawVerb && clause.verb && !(terms[i + 1] && has(terms[i + 1], 'Noun', 'Adjective'))) { clause.adv.push(key(base, 'A')); use(i); } else { startNP(t).adjs.push(graded(base, deg)); if (more) np.ts.push(more.i); }
      more = null; continue;
    }
    if (w === 'than' && predAdjs.length && terms.slice(i + 1).some(x => !isVerb(x))) { const a = predAdjs[predAdjs.length - 1]; if (a && a.more) predAdjs[predAdjs.length - 1] = a.key || { en: a.en }; closeNP(); than = true; use(i); continue; }
    if (t.tags.has('Adverb') && (w === 'very' || w === 'so' || w === 'too')) { if (copula && !np && !clause.verb && has(terms[i + 1], 'Adjective')) { clause.adv.push('very'); use(i); } else if (np) { np.very = true; np.ts.push(t.i); } else if (has(terms[i + 1], 'Adjective')) { startNP(t).very = true; } else if (w === 'too') { clause.adv.push({ key: '~J:also', en: 'too' }); use(i); } continue; }
    if (/^(also)$/.test(w)) { clause.adv.push({ key: '~J:also', en: w }); use(i); continue; }
    if (w === 'by') { closeNP(); prep = { rel: clause.passive ? 'BY' : 'LOC', ts: [t.i], en: w }; continue; }
    if (at(i + 1) === w && t.tags.has('Noun')) { clause.sound = true; use(i, i + 1); i++; continue; } // "flap flap"
    // "to eat", after another verb or a quality: everything that follows belongs to it
    if (w === 'to' && terms[i + 1] && (isMain(terms[i + 1]) || at(i + 1) === 'be') && (clause.verb || copula)) {
      closeNP(); const inf = read(terms.slice(i + 1).map((x, k) => k ? x : Object.assign({}, x, { tags: new Set(['Verb', ...[...x.tags].filter(y => y !== 'Imperative' && y !== 'PastTense')]) })), Object.assign({}, cx, { asks: false, flags: {}, second: 1 })); if (i && has(terms[i - 1], 'QuestionWord') && clause.adv.length) inf.how = clause.adv.pop(); // "how to hunt"
      delete inf.imp; if (inf.subj && !inf.obj && inf.subj.en === 'you') delete inf.subj; inf.subj = null; inf.ts.push(t.i); inf.q = null; clause.inf = inf; break;
    }
    if ((t.tags.has('Preposition') || PREP[w] || ADP[w]) && !isVerb(t) && !(WAYS.has(w) && !(terms[i + 1] && has(terms[i + 1], 'Noun', 'Pronoun', 'Determiner', 'Adjective', 'Possessive', 'Value'))) && !(t.tags.has('Particle') && !PREP[w])) {
      closeNP(); if (!cx.asks && terms[i + 1] && (has(terms[i + 1], 'QuestionWord') || /^(who|what|which|whom)$/.test(at(i + 1))) && terms.slice(i + 1).some(isVerb) && (ADP[w] || PREP[w])) { // "about what happened"
        clause.obl.push({ adp: ADP[w] || null, rel: ADP[w] ? undefined : PREP[w], adpEn: ADP[w] ? w : undefined, en: w, np: { head: null, adjs: [], en: '', inner: read(terms.slice(i + 1), Object.assign({}, cx, { asks: false, flags: {} })) }, ts: [t.i] }); break;
      }
      if (w === 'of' && nps.length) { ofHead = nps.pop(); ofHead.np.ts.push(t.i); continue; }
      prep = PREP[w] ? { rel: PREP[w], ts: [t.i], en: w } : ADP[w] ? { adp: ADP[w], adpEn: w, ts: [t.i] } : { adp: L(w, 'PRP'), adpEn: w, ts: [t.i] };
      if (w === 'like' && copula) clause.like = true;
      continue;
    }
    if (t.tags.has('Pronoun') || PRON[w]) {
      const n = startNP(t); n.head = PRON[w] || L(w, 'PRN'); n.en = w;
      if (w === 'who' || w === 'whom' || w === 'what') n.wh = true;
      if (['we', 'us', 'they', 'them'].includes(w)) n.pl = false; // the pronoun itself is plural
      closeNP(); continue;
    }
    const gerund = /ing$/.test(w) && !nps.length && !np && !sawVerb && isBe(terms[i + 1]) && verbInside(D, w, 'ing'); // "hunting is good"
    if (gerund) { noun(t, gerund, w, { deriv: { how: 'NMLZ', verb: gerund } }); closeNP(); continue; }
    if (t.tags.has('Noun') && (!t.tags.has('Date') || np || prep || TIMES.has(lemmaN(w)) && !Sent.lookup(D, w, 'ADV'))) {
      const lemma = SAME_PLURAL.has(w) ? w : t.tags.has('Plural') ? lemmaN(w) : w, doer = !Sent.lookup(D, SYN[lemma] || lemma, 'N') && verbInside(D, lemma, 'er');
      const n = doer ? noun(t, doer, lemma, { deriv: { how: 'DOER', verb: doer } }) : noun(t, t.tags.has('ProperNoun') && !Sent.lookup(D, lemma, 'N') ? (unknown.push(t.raw), null) : L(lemma, 'N'), t.tags.has('ProperNoun') ? t.raw : lemma); if (t.tags.has('Plural') && (lemma !== w || SAME_PLURAL.has(w))) n.pl = true; // the tagger calls "the moon are" plural
      if (t.rel) n.rel = t.rel.clause.obj === 'gap' || t.rel.clause.stranded ? Object.assign({}, t.rel, { clause: fill(t.rel.clause, { head: n.head, adjs: [], en: n.en }) }) : t.rel;
      if (t.poss) { possessor = n; np = null; continue; }
      if (TIMES.has(n.head) && !prep && (sawVerb && !copula && (clause.verb || clause.exist) || !sawVerb && terms[i + 1] && !isVerb(terms[i + 1]) && !nps.length) && !(ofHead || joins || possessor)) { clause.obl.push({ time: 1, np: n }); np = null; continue; } // "last winter", "every day"
      const nextN = terms[i + 1]; if (nextN && nextN.tags.has('Noun') && !has(nextN, 'Pronoun', 'ProperNoun', 'Date') && !t.comma && !t.tags.has('ProperNoun') && !t.poss && !t.rel && n.head !== undefined && !POSS.has(nextN.w) && !n.pl) { n.adjs.push(n.head ? { key: n.head, en: n.en, noun: 1 } : { en: n.en, noun: 1 }); n.head = undefined; n.en = null; continue; }
      const more = listed(i); closeNP(); if (more && nps.length) { let n = nps[nps.length - 1].np; while (n.and) n = n.and; joins = n; } continue;
    }
    if (t.tags.has('Date') || t.tags.has('Adverb')) { clause.adv.push(adverb(w)); use(i); continue; }
    if (t.tags.has('Particle') || WAYS.has(w) && !np && !t.tags.has('Noun') && !isVerb(t)) { closeNP(); clause.adv.push(adverb(w)); use(i); continue; }
    if (isVerb(t)) {
      closeNP();
      if (!nps.length && !sawVerb && t.tags.has('Imperative') && !clause.q) imp = true;
      if (t.tags.has('Auxiliary') || t.tags.has('Modal') || (/^(do|does|did)$/.test(w) && laterVerb())) {
        use(i);
        if (w === 'will' || w === "'ll" || w === 'shall') tense = 'future';
        else if (w === 'must') must = true; else if (w === 'can') can = true; else if (w === 'could') { can = true; tense = 'past'; }
        else if (w === 'did' || w === 'was' || w === 'were' || w === 'had') tense = 'past';
        if (isBe(t)) { const next = terms.slice(i + 1).find(isMain); if (next && next.tags.has('Gerund')) prog = !flags.plain; else if (next && (next.tags.has('Participle') || next.tags.has('PastTense')) && !terms.slice(i + 1, terms.indexOf(next)).some(x => has(x, 'Noun') && !has(x, 'Pronoun') && !cx.asks)) { if (next.w === 'born') { clause.born = true; } else clause.passive = true; } else if (!next) { copula = true; sawVerb = true; } }
        if (clause.passive) sawVerb = false;
        continue;
      }
      if (isBe(t)) { use(i); if (!clause.verb) copula = true; if (t.tags.has('PastTense')) tense = 'past'; sawVerb = true; continue; }
      if (!clause.verb) {
        const lemma = t.lemma || lemmaV(w), s = nps.find(x => !x.prep), third = s && !s.np.pl && !s.np.and && !['I', 'you', 'we', 'they'].includes(s.np.head); use(i);
        const helped = terms.slice(0, i).some(x => isVerb(x) && !isMain(x)) || /^(do|does|did)$/.test(at(0));
        if (t.tags.has('PastTense') && !(clause.passive && terms.slice(0, i).some(x => /^(is|are|am)$/.test(x.w))) || SAME_PAST.has(w) && third && !helped) tense = 'past';
        // "pick up", "sit down", "put the knife down": a meaning of its own, if Panini has it
        const part = terms.findIndex((x, k) => k > i && k < i + 5 && /^(up|down|out|off|away|back|in|on|at|for|over|asleep|ill)$/.test(x.w) && Sent.lookup(D, `${lemma} ${x.w}`, 'V') && (k === i + 1 || !terms[k + 1] || !has(terms[k + 1], 'Noun', 'Determiner', 'Possessive', 'Pronoun', 'Adjective')) && !terms.slice(i + 1, k).some(y => isVerb(y) && !y.tags.has('Particle') || y.tags.has('Preposition')));
        const two = part > 0 && Sent.lookup(D, `${lemma} ${at(part)}`, 'V'), known = two && (!Sent.known || Sent.known(two) || !Sent.known(Sent.lookup(D, lemma, 'V') || ''));
        if (clause.born) clause.verb = { key: 'be born', en: 'born' }; else if (known) { clause.verb = { key: two, en: two }; use(part); terms = terms.filter((_, k) => k !== part); } else clause.verb = { key: /^(have|own)$/.test(lemma) ? Sent.lookup(D, 'own', 'V') : lemma === 'do' ? 'do' : lemma === 'help' ? '~J:help' : L(lemma, 'V'), en: lemma };
        copula = false; sawVerb = true;
      } else if (/^(make|let)$/.test(clause.verb.en) && nps.some(x => x.afterVerb)) { // "made the child go"
        const doer = nps.find(x => !x.afterVerb), done = nps.find(x => x.afterVerb), lemma = lemmaV(w);
        if (doer || imp) { if (clause.verb.en === 'let') clause.letting = true; clause.causer = doer ? doer.np : { head: 'you', adjs: [], en: 'you' }; if (doer) nps.splice(nps.indexOf(doer), 1); done.afterVerb = false; imp = false; clause.caused = 1;
          const sub = read(terms.slice(i).map((x, k) => k ? x : Object.assign({}, x, { tags: new Set(['Verb', 'PresentTense']) })), Object.assign({}, cx, { asks: false, flags: {}, second: 1 })); tense = doer && terms.slice(0, i).some(x => x.w === 'made') ? 'past' : !doer ? 'present' : tense;
          for (const k of ['verb', 'obj', 'inf', 'comp', 'link', 'next']) if (sub[k]) clause[k] = sub[k]; clause.obl.push(...sub.obl); clause.adv.push(...sub.adv); clause.ts.push(...(sub.ts || [])); break; }
      } else if (/^(help|see|hear|watch)$/.test(clause.verb.en) && nps.some(x => x.afterVerb)) { const inf = simple(terms.slice(i), Object.assign({}, cx, { asks: false, flags: {} })); delete inf.imp; inf.subj = null; clause.inf = inf; break; } // "help me carry the stone"
      continue;
    }
    if (t.tags.has('Expression') || t.tags.has('Conjunction') || t.tags.has('Punctuation')) continue;
    // anything else: try the lexicon as it is
    const k = Sent.lookup(D, w); if (k) { clause.adv.push(k); use(i); }
  }
  closeNP();
  if (prep && !np && nps.length !== undefined) { clause.obl.push(Object.assign({ np: null }, prep)); if (!cx.hole) { const o = clause.obl[clause.obl.length - 1]; o.open = 1; } prep = null; }
  if (possessor) nps.push({ np: possessor, prep: null, afterVerb: true });
  // "what did the king eat": a question word before the subject is the object
  const pre = nps.filter(x => !x.prep && !x.afterVerb), asked = x => x.np.wh;
  if (pre.length >= 2 && asked(pre[0])) { const open = clause.obl.find(o => o.open); if (open) { open.np = pre[0].np; } else clause.obj = pre[0].np; clause.subj = pre[1].np; nps.splice(nps.indexOf(pre[0]), 1); nps.splice(nps.indexOf(pre[1]), 1); }
  if (!cx.hole) clause.obl = clause.obl.filter(o => o.np || o.open);
  for (const x of nps) {
    if (x.prep && x.prep.rel === 'BY') { clause.by = x.np; x.np.ts.push(...x.prep.ts); continue; }
    if (x.prep) { const o = Object.assign({ np: x.np }, x.prep); if (o.rel === 'COM' && clause.verb && isThing(D, x.np)) o.rel = 'INS'; if (clause.like && o.adp === '~J:like' && !clause.pred && !predAdjs.length) clause.obl.push(o); else clause.obl.push(o); continue; }
    if (than === true && predAdjs.length && x.afterVerb && clause.subj) { than = x.np; continue; }
    if (!x.afterVerb && !clause.subj) clause.subj = x.np;
    else if (x.afterVerb && clause.verb && !clause.obj) clause.obj = x.np;
    else if (x.afterVerb && !clause.verb && !clause.pred && clause.subj) clause.pred = x.np;
    else if (x.afterVerb && clause.verb && clause.obj && GIVING.has(clause.verb.en)) { clause.obl.push({ rel: 'DAT', np: clause.obj }); clause.obj = x.np; } // "gave me bread"
    else if (!clause.subj) clause.subj = x.np;
  }
  // "where is the river": the subject comes after the copula
  if (!clause.subj && clause.pred) { clause.subj = clause.pred; clause.pred = null; }
  // "whose dog is this?": "this" is the subject
  if (clause.pred && clause.subj && clause.subj.wh && clause.pred.head && !clause.pred.wh && clause.subj.head !== 'who' && clause.subj.head !== 'what') { const s = clause.subj; clause.subj = clause.pred; clause.pred = s; }
  if (copula && !clause.verb && !clause.pred && predAdjs.length) clause.pred = Object.assign({ adjs: predAdjs, ts: predTs }, predAnd ? { and: true } : null);
  if (than && than.head !== undefined && clause.pred) clause.pred.than = than;
  if (imp && clause.verb) { if (clause.subj && !clause.obj) clause.obj = clause.subj; else if (clause.subj && GIVING.has(clause.verb.en)) { clause.obl.push({ rel: 'DAT', np: clause.subj }); } clause.subj = { head: 'you', adjs: [], en: 'you' }; clause.imp = true; }
  if (flags.self) clause.self = flags.self;
  if (clause.verb) {
    const v = clause.verb, two = (v.key || '').replace(/ \(something\)$/, ''), done = two + ' (something)'; // "the water boiled", "she boiled the water"
    if (D.MEANINGS[done]) v.key = clause.obj || clause.passive || !D.MEANINGS[two] ? done : two;
    if (!clause.obj && !clause.passive && !clause.inf && clause.subj && !clause.causer && ALONE.has(v.key) && isThing(D, clause.subj)) clause.alone = true;
    Object.assign(clause.verb, { tense, neg }, prog ? { prog } : null, must ? { must } : null, can ? { can } : null, never ? { never } : null, flags.again ? { again: true } : null, flags.remote ? { remote: true } : null);
    if (/^(have|own)$/.test(clause.verb.en) && clause.subj && clause.obj && !clause.obj.wh && !clause.inf && !can && !must) { clause.have = true; clause.copulaTense = { tense, neg }; clause.verb = null; }
    else if (clause.verb.en === 'do' && clause.obj && clause.obj.wh && clause.obj.head === 'what') { clause.dowhat = true; clause.verb.key = 'do'; }
  }
  if (!clause.verb && !clause.have && (neg || tense !== 'present')) clause.copulaTense = { tense, neg };
  // "it" that stands for nothing: "it rains", "it is late", "it is good to eat"
  if (clause.subj && clause.subj.en === 'it' && !clause.subj.and && (clause.verb ? /^(rain|snow|freeze|thunder|become|be cold|thaw|hail|seem)/.test(clause.verb.key || '') && !clause.obj : true)) clause.subj.dummy = 1;
  if (clause.exist) { if (clause.subj) { clause.obj = clause.pred = null; if (clause.verb) { clause.copulaTense = { tense, neg }; clause.verb = null; } } else delete clause.exist; }
  if (clause.self === 'self' && (clause.obj || !clause.verb)) { delete clause.self; delete clause.selfAt; }
  if (clause.pred && clause.pred.than) { clause.inf = undefined; }
  delete clause.like; delete clause.born; if (!cx.keep) clause.obl = clause.obl.filter(o => o.np || o.open); return clause;
}
// the noun that a relative clause leaves out, put where it belongs in it
const fill = (c, n) => c.stranded ? Object.assign({}, c, { obl: c.obl.map(o => o.np === 'gap' ? Object.assign({}, o, { np: n }) : o) }) : Object.assign({}, c, { obj: n });
// "with a knife" is with the help of it, "with my dogs" in their company
const LIVING = new Set(['animal', 'kin', 'people', 'grammar']), PEOPLE = /^(man|woman|child|person|boy|girl|king|friend|soldier|people)$/;
function isThing(D, n) { const m = n && n.head && mean(D, n.head); return !!m && !(m[2] === true) && !LIVING.has(m[0]) && !PEOPLE.test(n.head); }

// ---------- was everything said? ----------
// every meaning a clause names, with the English it stands for
function named(c, out = [], at = '') {
  if (!c || typeof c !== 'object') return out; if (Array.isArray(c)) { c.forEach(x => named(x, out, at)); return out; }
  const add = (k, en) => { if (k || en) out.push([k, en]); };
  if (c.frame) return named(Object.assign({}, c, { frame: null, evid: null }), out); // "they say that" can be an ending
  if ('head' in c && !c.deriv) add(c.head, c.en); if (c.deriv) add(c.deriv.verb, c.en);
  for (const a of c.adjs || []) typeof a === 'string' ? add(a) : add(a.key, a.en);
  for (const a of c.adv || []) typeof a === 'string' ? add(a) : add(a.key, a.en);
  if (c.num) add(c.num); if (c.quant) add(c.quant.key, c.quant.en); if (c.few) add('few'); if (c.which) add('which'); if (c.only) add('only'); if (c.very) add('very'); if (c.det && /^(this|that)$/.test(c.det)) add(c.det);
  if (c.adp || c.adpEn) add(c.adp, c.adpEn);
  if (c.verb && typeof c.verb === 'object') { add(c.verb.key, c.verb.en); if (c.verb.can) add('can'); if (c.verb.must) add('~J:must', 'must'); if (c.verb.never) add('never'); else if (c.verb.neg) add('not'); }
  if (c.copulaTense && c.copulaTense.neg) add('not');
  if (c.rel) { if (/^(subj|obj)$/.test(c.rel.gap)) add('~J:who', 'who'); named(c.gapped || Object.assign({}, c.rel.clause, c.rel.gap === 'obj' ? { obj: null } : null), out); }
  if (c.link) add(c.link === 'if' ? 'if' : '~J:that', c.link); if (c.next && c.next.link !== 'and') add(c.next.link, c.next.link);
  for (const k of ['subj', 'obj', 'pred', 'than', 'obl', 'mods', 'np', 'poss', 'and', 'by', 'causer', 'inf', 'comp']) if (c[k] && typeof c[k] === 'object') named(c.imp && k === 'subj' ? null : c[k], out);
  if (c.next) named(c.next.clause, out); return out;
}
// other words that do the same work
const SAME = { not: ['NEG', 'NOT', 'NEGW', 'PROH', 'is.not'], by: ['next to'], have: ['own', 'be', 'exist'], own: ['have', 'be', 'exist'], he: ['she', 'it', 'SELF'], 'boil (something)': ['boil'], 'burn (something)': ['burn'], who: ['whose'], '~J:who': ['which', 'that'], kill: ['die'], behind: ['back'], under: ['bottom'], 'next to': ['side'], between: ['middle'], 'in front of': ['front'], inside: ['LOC'], twelve: ['ten'], drop: ['fall'], 'no': ['NEG'], '~J:that': ['THAT', 'SAY', 'TOLD', 'SEEN'], that: ['THAT'], '~J:must': ['MUST'], before: ['before'], big: ['AUG'], little: ['DIM'], two: ['DU'], three: ['TRI'], few: ['PAU'], very: [], what: ['do.what'], self: ['SELF', 'REFX'], than: ['THAN'], '~J:eachother': ['REFX', 'SELF', 'self', 'other'], '~J:self': ['self'], while: ['WHILE', 'when'] };
Sent.words = clause => [...new Set(named(clause).map(x => x[0]).filter(Boolean))]; // the meanings a clause needs
// the English of what a clause names and a language's sentence (`parts`, from Gr.realize) neither says nor shows as missing. The page adds these as ⟨word⟩
Sent.lost = function lost(clause, parts) {
  const got = new Set(parts.flatMap(p => [p.key, p.missing, p.tacit, ...p.gloss.split(/[+~]/), p.gloss.replace(/(-[A-Z0-9.]+)+$/, ''), ...p.gloss.split(/[-.]/)].filter(Boolean))), out = [];
  for (const [k, en] of named(clause)) { const plain = k && k.replace(/^~J:/, ''); if (![k, en, plain, ...(SAME[k] || []), ...(SAME[plain] || [])].some(x => x && got.has(x))) out.push(en || plain); }
  return [...new Set(out)];
};

if (typeof module !== 'undefined') module.exports = Sent; else window.PaniniSentence = Sent;
