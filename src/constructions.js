// Panini — the markers and word classes that a language's grammar features call for (docs/MEASURED.md section 23).
//
// src/grammar.js has the thirteen basic markers (plural, tense, case ...). This file has the rest: passive, causative, classifiers,
// evidentials, copulas and so on. Each says which feature calls for it (`want`), how it attaches (`how`) and which words it can grow
// from (`from`, joined with the recorded paths of MAGRAM under the name in `path`: tools/grammar-markers.js).
// A marker is a lexicon entry ("~X:PASS"), so it goes through every sound change. After every century Cx.sync compares what the features
// call for with what the language has: missing markers grow, markers without a use go.
// Real languages: a marker no source gives is never made up. It is listed in g.nf and named on the page. One whose feature appears
// later, during the run, grows out of the language's own words.
// Chosen here, not measured: the `from` lists (after the World Lexicon of Grammaticalization, as in src/grammar.js), and that a marker the
// features don't place is a word or an ending as given in `how`.

const Cx = {}, _node = typeof require !== 'undefined';
const D0 = () => _node ? require('./data.js') : window.PaniniData;

// F: what a language's features say (Gf.reader): F.on(id), F.off(id), F.get(id)
const affix = () => 'suffix', word = side => () => side;
// case for the main participants that is neither accusative nor ergative: only those who act on purpose are marked
Cx.active = F => F.on('GB888drmcC') && F.off('GB408') && F.off('GB409');
const M = Cx.MARKERS = {
  // nouns and pronouns
  FEM: { label: 'Feminine pronoun', want: F => F.on('GB196C') || F.on('GB197C'), how: affix, from: ['woman'], path: 'FEMALE' },
  WEI: { label: '"We" that includes you', want: F => F.on('GB028'), how: word('pre'), from: ['people', 'all', 'person'] },
  DU: { label: 'Dual (two)', want: F => F.on('GB952drmcC') || F.on('GB031'), how: F => F.on('GB952drmcC') && F.off('GB991drmcC') ? 'post' : 'suffix', from: ['two'], path: 'DUAL' },
  TRI: { label: 'Trial (three)', want: F => F.on('GB953drmcC'), how: F => F.off('GB991drmcC') ? 'post' : 'suffix', from: ['three'] },
  PAU: { label: 'Paucal (a few)', want: F => F.on('GB954drmcC'), how: F => F.off('GB991drmcC') ? 'post' : 'suffix', from: ['few', 'some'] },
  SG: { label: 'Singular', want: F => F.on('GB951drmcC'), how: F => F.off('GB991drmcC') ? 'post' : 'suffix', from: ['one'], path: 'SINGULATIVE (NUMBER)' },
  PL2: { label: 'Second plural ending', want: F => F.on('GB039c'), how: F => F.off('GB991drmcC') ? 'post' : 'suffix', from: ['people', 'all', 'they'] },
  PLA: { label: 'Plural on words that agree', want: (F, g) => F.on('GB561drmc') && (!F.on('GB991drmcC') || !!(g.tab && g.tab.PL)), how: affix, from: ['they', 'all'] },
  PLW: { label: 'Plural word', want: F => F.on('GB990drmcC') && F.on('GB991drmcC'), how: word('post'), from: ['all', 'people', 'they'], path: 'PLURAL' },
  ASSOC: { label: '"And company"', want: F => F.on('GB046C'), how: affix, from: ['they', 'people', 'companion'] },
  CLFH: { label: 'Classifier for people', want: F => F.on('GB552m') || F.on('GB058C') || F.on('GB038c'), how: word('pre'), from: ['person', 'man'], path: 'CLASSIFIER' },
  CLFA: { label: 'Classifier for animals', want: F => F.on('GB552m') || F.on('GB058C') || F.on('GB038c'), how: word('pre'), from: ['body', 'head', 'tail'], path: 'CLASSIFIER' },
  CLFT: { label: 'Classifier for things', want: F => F.on('GB552m') || F.on('GB058C') || F.on('GB038c'), how: word('pre'), from: ['piece', 'thing', 'seed'], path: 'CLASSIFIER' },
  ALN: { label: 'Owned (not inborn)', want: F => F.on('GB059'), how: word('pre'), from: ['thing', 'own', 'hand'] },
  FAR: { label: 'Far-off "that"', want: F => F.on('GB035'), how: word('pre'), from: ['there', 'far'] },
  HIGH: { label: '"That up there"', want: F => F.on('GB036'), how: word('pre'), from: ['above', 'up'] },
  UNSEEN: { label: '"That, out of sight"', want: F => F.on('GB037'), how: word('pre'), from: ['hide', 'there'] },
  EVERY: { label: '"Every"', want: F => F.on('GB204'), how: word('pre'), from: ['one', 'which', 'all'] },
  HOWMANY: { label: '"How many"', want: F => F.on('GB325'), how: word('pre'), from: ['count', 'many', 'number'] },
  POL: { label: 'Polite "you"', want: F => F.on('GB415'), how: word('pre'), from: ['you (plural)', 'they', 'master'], path: 'HONORIFIC' },
  LOG: { label: 'The speaker’s own "he"', want: F => F.on('GB167'), how: word('pre'), from: ['body', 'self', 'person'] },
  AUG: { label: 'Augmentative ("big")', want: F => F.on('GB702drmC') || F.on('GB704drm') && F.off('GB701drm'), how: F => F.off('GB704drm') ? 'post' : 'suffix', from: ['big', 'father', 'man'], path: 'AUGMENTATIVE' },
  DIM: { label: 'Diminutive ("little")', want: F => F.on('GB701drm'), how: F => F.off('GB704drm') ? 'post' : 'suffix', from: ['child', 'little'], path: 'DIMINUTIVE' },
  ATTR: { label: 'Ending of adjectives with a noun', want: F => F.on('GB069'), how: affix, from: ['that', 'be'], path: 'RELATIVIZER' },
  // making nouns
  NMLZ: { label: '"-ing" (the act)', want: F => F.on('GB047'), how: affix, from: ['thing', 'place', 'work'], path: 'NOMINALIZER' },
  DOER: { label: '"-er" (who does it)', want: F => F.on('GB048'), how: affix, from: ['person', 'man'] },
  DONE: { label: 'What it is done to', want: F => F.on('GB049C'), how: affix, from: ['thing', 'remains'] },
  // person and roles
  ERG: { label: 'Doer case (ergative)', want: F => F.on('GB409') || F.on('GB095C') || Cx.active(F), how: F => F.on('GB888drmcC') ? 'suffix' : 'post', from: ['~ABL', '~GEN', '~LOC', 'hand'], path: ['ERGATIVE', 'AGENT (CASE)'] },
  INV: { label: 'Inverse', want: F => F.on('GB149C'), how: affix, from: ['come', 'hither'] },
  ANIM: { label: 'Living subject', want: F => F.on('GB177'), how: affix, from: ['person', 'he'] },
  UNC: { label: 'Not on purpose', want: F => F.on('GB146'), how: affix, from: ['fall', 'happen', 'become'], path: 'LACK of CONTROL' },
  // tense, aspect, mood
  PRS: { label: 'Present tense', want: F => F.on('GB082cC'), how: affix, from: ['be', 'stand', 'now'], path: 'PRESENT' },
  PASTR: { label: 'Distant past', want: F => F.on('GB309c'), how: affix, from: ['yesterday', 'finish', 'old'], path: 'PAST, DISTANT' },
  PROG: { label: 'Going on now', want: F => F.on('GB559drm') && F.on('GB777drm'), how: affix, from: ['be', 'stay', 'sit', 'go'], path: 'PROGRESSIVE' },
  MUST: { label: 'Obligation', want: F => F.on('GB558drm') && F.on('GB777drm'), how: affix, from: ['want', 'owe', 'be'], path: 'D-NECESSITY' },
  AUX: { label: 'Auxiliary verb', want: F => F.on('GB500drm'), how: word('post'), from: ['be', 'stand', 'do', 'sit'], path: 'DURATIVE' },
  PTC: { label: 'Tense and aspect particle', want: F => F.on('GB501drm'), how: word('pre'), from: ['already', 'now', 'finish', 'there'], path: 'PERFECTIVE' },
  THEME: { label: 'Ending of one class of verbs', want: F => F.on('GB111C'), how: affix, from: ['do', 'make', 'be'], path: 'VERBALIZER' },
  AGAIN: { label: 'Again and again', want: F => F.on('GB081'), how: word('infix'), from: ['again', 'come back'], path: ['ITERATIVE', 'PLURACTIONALITY'] },
  // verbs with more or fewer participants
  TRZ: { label: 'Makes a verb transitive', want: F => F.on('GB113'), how: affix, from: ['do', 'make', 'put'], path: 'TRANSITIVIZER' },
  CAUS: { label: 'Causative', want: F => F.on('GB155C'), how: affix, from: ['do', 'make', 'give'], path: 'CAUSATIVE' },
  BEN: { label: 'Doing it for someone', want: F => F.on('GB103'), how: affix, from: ['give', 'help'], path: ['BENEFACTIVE', 'APPLICATIVE'] },
  INS: { label: 'Doing it with something', want: F => F.on('GB104'), how: affix, from: ['take', 'use'], path: ['INSTRUMENTAL', 'APPLICATIVE'] },
  DIR: { label: 'Direction on the verb', want: F => F.on('GB108'), how: affix, from: ['come', 'go', 'hither'], path: ['VENITIVE', 'ANDATIVE'] },
  PASS: { label: 'Passive', want: F => F.on('GB147c'), how: affix, from: ['become', 'be', 'fall', 'eat'], path: 'PASSIVE' },
  PASSW: { label: 'Passive word', want: F => F.on('GB302c'), how: word('pre'), from: ['become', 'be', 'get', 'endure'], path: 'PASSIVE' },
  ANTI: { label: 'Antipassive', want: F => F.on('GB556m'), how: F => F.get('GB556EO') === '2' ? 'pre' : 'suffix', from: ['do', 'thing', 'person'], path: 'ANTIPASSIVE' },
  REFL: { label: '"Self"', want: F => F.on('GB853drm'), how: word('pre'), from: ['body', 'self', 'head'], path: ['REFLEXIVE', 'RECIPROCAL (PRONOUN)'] },
  REFX: { label: '"Self" on the verb', want: F => F.on('GB852drmC'), how: affix, from: ['body', 'self', 'back'], path: 'REFLEXIVE' },
  SHAPE: { label: 'Kind of object, on the verb', want: F => F.on('GB116'), how: affix, from: ['hand', 'piece', 'stick'] },
  // negation and questions
  NEGV: { label: 'Negative verb', want: F => F.on('GB298'), how: word('pre'), from: ['refuse', 'leave', 'cease'], path: 'NEGATION' },
  NEGW: { label: 'Second way to say "not"', want: F => F.on('GB107C') && F.on('GB299'), how: word('pre'), from: ['not', 'nothing', 'no'], path: 'NEGATION' },
  NEGC: { label: '"Is not"', want: F => F.off('GB140'), how: word('pre'), from: ['no', 'nothing', 'empty'], path: 'CARITIVE (CASE)' },
  PROH: { label: '"Don’t"', want: F => F.on('GB139'), how: word('pre'), from: ['stop', 'leave', 'cease'], path: ['PROHIBITIVE', 'PREVENTIVE'] },
  QV: { label: 'Question ending', want: F => F.on('GB947mc'), how: affix, from: ['or', 'what'] },
  DOWHAT: { label: '"Do what?"', want: F => F.on('GB324'), how: word('pre'), from: ['what', 'how'] },
  // being and comparing
  COP: { label: '"Is"', entry: '~COP', want: F => F.on('GB117'), how: word('pre'), from: ['sit', 'stand', 'he', 'this'], path: 'COPULA' },
  EXIST: { label: '"There is"', want: F => F.on('GB126'), how: word('pre'), from: ['live', 'sit', 'be'], path: 'EXIST' },
  THAN: { label: '"Than"', want: F => F.on('GB273'), how: F => F.on('GB074c') ? 'pre' : 'post', from: ['resemble', 'then', 'see'], path: 'COMPARATIVE (CASE)' },
  MORE: { label: '"More"', want: F => F.on('GB800m'), how: F => F.get('GB800EO') === 'bound' ? 'suffix' : 'pre', from: ['more', 'above', 'very'] },
  SCORE: { label: '"Twenty"', want: F => F.on('GB335'), how: word('pre'), from: ['person', 'body', 'man'] }, // all fingers and toes: a whole person
  // joining clauses
  AND: { label: '"And"', want: F => F.on('GB027'), how: word('pre'), from: ['with', 'then', 'again'], path: ['NP-AND'] },
  THAT: { label: '"That" (I know that …)', want: F => F.on('GB510m'), how: F => F.on('GB421c') ? 'pre' : 'post', from: ['say', 'that', 'thing'], path: 'COMPLEMENTIZER' },
  CHAIN: { label: 'Verb that isn’t the last', want: F => F.on('GB150'), how: affix, from: ['and', 'then', 'finish'], path: ['S-AND', 'CONSECUTIVE (CONJUNCTION)'] },
  SAME: { label: 'Same subject next', want: F => F.on('GB151'), how: affix, from: ['same', 'one'], path: 'SAME' },
  DIFF: { label: 'Other subject next', want: F => F.on('GB151'), how: affix, from: ['other', 'different'], path: 'OTHER' },
  WHILE: { label: 'At the same time', want: F => F.on('GB152'), how: affix, from: ['time', 'when'], path: 'SUBORDINATOR' },
  AFTER: { label: 'One after the other', want: F => F.on('GB152'), how: affix, from: ['then', 'afterwards', 'finish'], path: 'AFTER' },
  SEEN: { label: 'Seen by the speaker', want: F => F.on('GB322c'), how: affix, from: ['see', 'be'], path: 'EVIDENTIAL, DIRECT' },
  TOLD: { label: 'Known from others', want: F => F.on('GB323c'), how: affix, from: ['say', 'hear'], path: ['EVIDENTIAL, REPORTED', 'EVIDENTIAL', 'QUOTATIVE'] },
  IDEO: { label: 'Sound-painting word', want: F => F.on('GB296'), how: word('post'), from: [], coin: true },
};
// person markers: on the verb for its object ("O:"), on a possessed noun for its owner ("P:"); like subject endings they come from pronouns
const PRONOUN = Cx.PRONOUN = { '1SG': 'I', '2SG': 'you', '3SG': 'he', '1PL': 'we', '3PL': 'they' };
for (const [p, w] of Object.entries(PRONOUN)) {
  M['O:' + p] = { label: 'Object ending', group: 'O', want: F => F.on('GB622drmc') || F.on('GB096C'), how: affix, from: [w] };
  M['P:' + p] = { label: 'Owner ending on what is owned', group: 'P', want: F => F.on('GB591mC'), how: affix, from: [w] };
}

// ---------- second stems ----------
// "go" but "went", "person" but "people": another word fills in for part of a word's forms. It is taken from a word that shares its
// meaning in other languages (routes, CLICS 4). Which words have it is given by the feature, except where the feature names none: chosen.
Cx.STEMS = {
  GB110cC: [['go', 'PAST'], ['do', 'PAST']], GB109C: [['go', 'PL'], ['sleep', 'PL'], ['die', 'PL']], GB300: [['give', 'PAST']], GB402: [['see', 'PAST']], GB403: [['come', 'PAST']],
  GB041c: [['child', 'PL'], ['man', 'PL'], ['woman', 'PL'], ['dog', 'PL']],
};
// a stem whose vowel depends on who does it (GB099): made from the verb itself
Cx.SHIFTED = ['see', 'go', 'give', 'eat', 'sleep'];
Cx.stemKey = (gloss, part) => `~S:${gloss}:${part}`;

Cx.entry = k => M[k] && M[k].entry || '~X:' + k;

// ---------- nouns by meaning, for gender and classifiers ----------
const list = s => new Set(s.split('|'));
const FEMALE = list('mother|sister|daughter|woman|girl|grandmother|aunt|wife|she|old woman|granddaughter|niece|young woman|widow|stepmother|stepdaughter|mother-in-law|daughter-in-law|queen|prostitute|cow|hen|ewe|sow (pig)|mare');
const MALE = list('father|brother|son|man|boy|grandfather|uncle|husband|he|old man|grandson|young man|widower|nephew|stepfather|stepson|father-in-law|son-in-law|king|priest|bull|cock|ram|boar|stallion|ox|billy goat');
const PLANT = list('tree|root|seed|flower|grass|trunk|bark|limb|twig|leaf|birch|pine|willow|fir|bush|berry|apple|mushroom|onion|corn|fruit|nut|plant|thorn|vine|reed|oak|bamboo|nettle|fig|coconut|gourd|mango|wheat|barley|rice|millet|bean|grape|olive|banana|yam|cotton|cucumber|cabbage|garlic|ginger|melon|peach|grapevine|oat|sorghum|cassava|taro|pumpkin|potato|tomato|peanut|pepper|palm tree|sweet potato|sugar cane|chili pepper|citrus fruit');
const PEOPLE = list('people|king|god|friend|companion|worker|boss|master|stranger|chieftain|shaman|magician|soldier|priest|doctor|teacher|queen|servant|slave|judge|thief|merchant|farmer|fisherman|herdsman|blacksmith|carpenter|tailor|potter|noble|prisoner|citizen|poet|beggar|enemy');
const NOT_ANIMAL = list('egg|feather|fur|wing|claw|paw|tail|nest|lair|fin|nit|beehive|stable|shell|flock|swarm|spider web');
// long or upright, and round: published lists of nouns by shape weren't found, so this one is chosen
const LONG = list('snake|river|road|path|rope|tree|stick|staff|pole|arrow|spear|needle|finger|arm|leg|tail|neck|bone|tongue|sword|branch|bridge|worm|hair|thread|oar');
const LYING = list('river|water|snake|fish|stone|road|path|rope|egg|field|sea|lake'), UPRIGHT = list('tree|house|king|man|woman|mountain|pole|temple|wall|child|tower|soldier');
const MASS = list('water|milk|blood|bread|meat|salt|sand|honey|beer|rain|snow|earth|oil|fire|air|food|soup|smoke');
const kindMemo = new Map();
// { sex: 'F'|'M'|null, kind: 'human'|'animal'|'plant'|'thing', long }
Cx.kind = function kind(gloss) {
  if (kindMemo.has(gloss)) return kindMemo.get(gloss);
  const wide = D0().MEANINGS[gloss] ? null : D0().wideOf(gloss), m = D0().MEANINGS[gloss] || wide, field = m && m[0];
  const human = wide && wide[2] || /^~J:(everyone|someone|nobody)$/.test(gloss) || field === 'kin' && gloss !== 'it' || PEOPLE.has(gloss) || FEMALE.has(gloss) && field !== 'animal' || MALE.has(gloss) && field !== 'animal';
  const r = { sex: FEMALE.has(gloss) ? 'F' : MALE.has(gloss) ? 'M' : null, kind: human ? 'human' : field === 'animal' && !NOT_ANIMAL.has(gloss) ? 'animal' : PLANT.has(gloss) ? 'plant' : 'thing', long: LONG.has(gloss) };
  kindMemo.set(gloss, r); return r;
};
Cx.isMass = g => MASS.has(g);
Cx.posture = g => LYING.has(g) ? 'lie' : UPRIGHT.has(g) ? 'stand' : 'sit';
// possessed by birth: body parts and relatives
Cx.inborn = g => { const m = D0().MEANINGS[g]; return !!m && (m[0] === 'body' || m[0] === 'kin'); };
const hash = Cx.hash = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } h ^= h >>> 15; h = Math.imul(h, 2246822507); h ^= h >>> 13; return (h >>> 0) / 4294967296; };

// ---------- genders ----------
// Which genders there are follows from what the features say they go by: sex gives masculine and feminine, animacy sets things apart,
// plants and long things can be genders of their own. Losing a basis merges genders: without sex, one common gender.
Cx.genders = function genders(F) {
  if (!F.on('GB551mC')) return [];
  const sex = F.on('GB051c'), out = sex ? ['M', 'F'] : ['M'];
  if (F.on('GB053c')) out.push('N');
  if (F.on('GB054c')) out.push('P');
  if (F.on('GB052c')) out.push('L');
  if (out.length < 2 && (F.on('GB192c') || F.on('GB321c'))) out.push('F'); // by sound, or by custom, alone
  return out;
};
// ends: does the word end in a vowel now? (for gender by sound)
Cx.gender = function gender(gloss, F, ends) {
  const G = Cx.genders(F); if (G.length < 2) return '';
  if (gloss === 'she') return G.includes('F') && F.on('GB051c') ? 'F' : 'M';
  if (gloss === 'he') return 'M'; if (gloss === 'it') return G.includes('N') ? 'N' : 'M';
  const k = Cx.kind(gloss), living = k.kind === 'human' || k.kind === 'animal';
  if (F.on('GB051c') && k.sex) return k.sex;
  if (F.on('GB054c') && k.kind === 'plant') return 'P';
  if (F.on('GB052c') && k.long && !living) return 'L';
  if (F.on('GB192c') && !living) return ends ? G[1] : G[0];
  if (F.on('GB321c') && k.kind !== 'human' && hash('gender ' + gloss) < 0.5) return G[Math.floor(hash('which ' + gloss) * G.length)]; // half of the rest by custom
  if (F.on('GB053c') && !living) return 'N';
  return 'M';
};
// a real language's own genders once a basis is lost or a new one comes in; F0: its features at the start
Cx.regender = function regender(own, gloss, F, F0) {
  if (!own) return own;
  if (F.off('GB051c') && F0.on('GB051c') && own === 'F') return 'M';
  if (F.off('GB053c') && F0.on('GB053c') && own === 'N') return 'M';
  const k = Cx.kind(gloss);
  if (F.on('GB054c') && F0.off('GB054c') && k.kind === 'plant') return 'P';
  if (F.on('GB052c') && F0.off('GB052c') && k.long) return 'L';
  if (F.on('GB051c') && F0.off('GB051c') && k.sex) return k.sex;
  if (F.on('GB053c') && F0.off('GB053c') && k.kind !== 'human' && k.kind !== 'animal') return 'N';
  return own;
};
Cx.GENDER_FROM = { M: ['he', 'man'], F: ['she', 'woman'], N: ['thing', 'that'], P: ['tree', 'leaf'], L: ['stick', 'long'] };

// ---------- keeping markers in step with the features ----------
// L: the language; g: its grammar; F: its features now. api: { formOf, put(entry, form, origin, note), drop(entry), invent(type), shift(form), coin(), stemSource(gloss), sources(k), rng }.
// start: 'invented' (markers are made in the language's sounds), 'real' (nothing is made up), or null during a run.
// Returns what happened, as [{ text, marker, ... }].
Cx.sync = function sync(g, F, api, start) {
  const ev = [], x = g.x || (g.x = {}), nf = g.nf || (g.nf = {}), rng = api.rng, say = (text, marker, what) => { if (!start) ev.push({ text, marker, what }); };
  const pickFrom = (list, ok) => { const l = list.filter(([s]) => ok(s)); let r = rng() * l.reduce((a, [, p]) => a + p, 0); for (const e of l) { r -= e[1]; if (r <= 0) return e[0]; } return l.length ? l[l.length - 1][0] : null; };
  for (const [k, m] of Object.entries(M)) {
    const want = !!m.want(F, g), have = !!x[k], e = Cx.entry(k), type = want ? m.how(F) : null;
    const lab = m.group ? m.label : m.label.replace(/^[“"]/, c => c);
    if (!want) { delete nf[k]; if (have) { delete x[k]; api.drop(e); if (!m.group || k.endsWith('1SG')) say(`${lab}: the marker was lost`, k, 'loss'); } continue; }
    if (have) { if (x[k].type !== type) { x[k] = { type, src: x[k].src }; say(`${lab}: now ${type === 'suffix' ? 'an ending' : 'a separate word'}`, k, 'fuse'); } continue; }
    if (start === 'real') { if (api.formOf(e)) x[k] = { type }; else nf[k] = 1; continue; }
    if (nf[k]) continue; // the language has had it all along, but no source gives its form
    if (start) { api.put(e, m.coin ? api.coin() : api.invent(type === 'pre' || type === 'post' ? 'word' : 'suffix'), 'inherited', 'starting form'); x[k] = { type }; continue; }
    if (m.coin) { api.put(e, api.coin(), 'coined', 'a sound-painting word'); x[k] = { type }; say(`${lab}: a new word that paints a sound or a sight`, k, 'renew'); continue; }
    const src = pickFrom(api.sources(k) || m.from.map(s => [s, 1]), s => api.formOf(s)); if (!src) { nf[k] = 1; continue; }
    const said = Cx.sourceName(src), what = type === 'pre' || type === 'post' ? 'a new word' : 'a new ending';
    api.put(e, api.formOf(src), 'derived', `${what} for ${lab.toLowerCase()} grew out of ‘${said}’`); x[k] = { type, src: said };
    if (!m.group) say(`${lab}: ${what} grew out of ‘${said}’`, k, 'renew'); else if (k.endsWith('1SG')) say(`${lab}s: grew out of the pronouns`, k, 'renew');
  }
  // second stems
  for (const [id, list] of Object.entries(Cx.STEMS)) for (const [gloss, part] of list) {
    const e = Cx.stemKey(gloss, part), want = F.on(id), have = !!api.formOf(e);
    if (!want) { delete nf[id]; if (have) { api.drop(e); if (list[0][0] === gloss) say(`‘${list.map(l => l[0]).join('’, ‘')}’: one stem again in all forms`, id, 'stem'); } continue; }
    if (have || nf[id]) continue; if (start === 'real') { nf[id] = 1; continue; }
    if (!api.formOf(gloss)) continue; const src = api.stemSource(gloss); if (!src) continue;
    api.put(e, api.formOf(src), 'derived', `the word for ‘${src}’ filled in for ‘${gloss}’`); say(`‘${gloss}’ in the ${part === 'PL' ? 'plural' : 'past'}: ‘${src}’ filled in for it`, id, 'stem');
  }
  for (const gloss of Cx.SHIFTED) { const e = Cx.stemKey(gloss, 'SAP'), have = !!api.formOf(e); if (!F.on('GB099')) { delete nf.GB099; if (have) api.drop(e); continue; } if (have || nf.GB099) continue; if (start === 'real') { nf.GB099 = 1; continue; } if (api.formOf(gloss)) api.put(e, api.shift(api.formOf(gloss)), 'derived', `the vowel of ‘${gloss}’ after ‘I’ and ‘you’`); }
  // gender endings
  // a real language keeps the genders its nouns are recorded with; a feature that changes takes one away or adds one
  const old = g.genders || [], said = Cx.genders(F), before = g.said || []; let G = said;
  if (api.genders) G = start ? api.genders : !F.on('GB551mC') ? [] : old.length < 2 ? said : old.filter(c => said.includes(c) || !before.includes(c)).concat(said.filter(c => !before.includes(c) && !old.includes(c)));
  g.genders = G; if (api.genders) g.said = said;
  if (!start || start === 'invented') for (const c of ['M', 'F', 'N', 'P', 'L']) {
    const e = '~AGR:' + c, have = !!api.formOf(e), own = g.tab && g.tab.ADJ && 'MFN'.includes(c); // its own tables say it already
    if (!G.includes(c)) { if (have) api.drop(e); continue; } if (have || own) continue;
    if (start) { api.put(e, api.invent('suffix'), 'inherited', 'starting form'); continue; }
    const src = Cx.GENDER_FROM[c].find(s => api.formOf(s)); if (src) api.put(e, api.formOf(src), 'derived', `grew out of ‘${src}’`);
  }
  if (!start && old.join() !== G.join() && (old.length > 1 || G.length > 1)) say(G.length < 2 ? 'Nouns no longer have gender' : old.length < 2 ? `Nouns now fall into ${G.length} genders: ${Cx.genderNames(G)}` : `Genders are now ${Cx.genderNames(G)}`, 'GENDER', 'gender');
  return ev;
};
Cx.genderNames = G => G.map(c => c === 'M' ? (G.includes('F') ? 'masculine' : 'common') : { F: 'feminine', N: G.includes('F') || G.length > 1 ? 'neuter' : 'things', P: 'plants', L: 'long things' }[c]).join(', ');
Cx.sourceName = s => s[0] !== '~' ? s : ({ '~DAT': 'to', '~LOC': 'in', '~COM': 'with', '~ABL': 'from', '~GEN': 'of', '~PL': 'the plural' }[s] || (M[s.slice(3)] ? M[s.slice(3)].label.toLowerCase().replace(/"/g, '') : s.slice(1)));

if (typeof module !== 'undefined') module.exports = Cx; else window.PaniniConstructions = Cx;
