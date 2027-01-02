// Panini — turning a clause into a language.
//
// realize(clause, words, g, I) gives the sentence, and in `also` the other ways the language allows to say it ("can the subject be left
// out?" adds a second version; it doesn't replace the first). Every place where the grammar leaves a choice asks pick(); the clause is
// built once with every first choice, then once more for each other choice.
//
// clause: { subj: NP, verb: { key, tense, neg, prog, must, again, remote }, obj: NP, pred: NP|{ adjs, than: NP }, obl: [{ rel, np, adp }], adv: [key],
//   q: 'yn'|'wh'|null, imp (command), passive (subj is the undergoer, `by` the doer), causer: NP, self: 'self'|'each other', exist ("there is"),
//   have, alone (a transitive verb with only its undergoer: "the bone broke"), dowhat, comp: clause ("I know that ..."), next: { link: 'and'|'while', clause },
//   evid: 'seen'|'told' (`frame`: the same with "they say that", for a language without such an ending), sound (a sound-painting word), copulaTense: { tense, neg } }
// NP: { head: key, adjs: [key], num: key, det: 'def'|'indef'|'this'|'that'|'far'|'high'|'unseen', pl, poss: NP, wh, en, all: 'all'|'every', howmany, few, company,
//   and: NP, rel: { clause, gap: 'subj'|'obj' }, deriv: { how: 'DOER'|'NMLZ'|'DONE', verb }, small, big, polite, fem, incl, coref }
//   beside these: wh (asked about), which, quant: { key, en } ("many", "no"), adjAnd, very, mods: [{ rel|adp, np }] ("the girl with the long hair")
// a clause can also have: inf: clause ("I want to eat"), link: 'that'|'if' for comp, verb.can, verb.never, next.link 'but', 'or', 'if', 'because', 'when' …,
//   obl { time, np } ("last winter"). A word Panini has no meaning for stands as { en } where a key would
// words: a snapshot's words { gloss: [ipa, origin] }. I: the language's inflector (src/inflect.js), for one that has real forms. Each word
// then takes the form its place calls for: case and number, the gender and case of its noun, the person of its subject.
// Nothing is left out in silence: an English word that the language has no recorded or grown form for comes out as a part with `missing`.
// Returns { ipa, parts: [{ ipa, gloss, missing, key }], gaps, also: [{ ipa, parts, how }] }. gaps: what the sentence needs and no source has a form for.
//
// What a feature means for a sentence is written here once per feature, by its Grambank number. For a real language the plain sentence
// follows its recorded forms, and a feature changes it only once it has changed during the run (`rule`).

const _rz = typeof require !== 'undefined';
const Cx = _rz ? require('./constructions.js') : window.PaniniConstructions, Gf = _rz ? require('./grammardraw.js') : window.PaniniGrammarDraw;
const strip = s => s.normalize('NFD').replace(/\u0301/g, '').normalize('NFC');
const isAffix = t => t === 'suffix' || t === 'prefix' || t === 'infix', isWord = t => t === 'pre' || t === 'post' || t === 'mid';
const isOV = o => o.indexOf('O') < o.indexOf('V'), VOWEL = /[aeiouyɑɐæɒəɛɜɞɪɨʉɯɔøœɶɤʊʌʏɘɵ]/;
const PERSON = { I: '1SG', you: '2SG', 'you (plural)': '2SG', he: '3SG', she: '3SG', it: '3SG', we: '1PL', they: '3PL' };
// joining words that another word stands in for
const NEAR = { '~J:by': 'next to', '~J:before': 'before', '~J:after': 'after', '~J:before+': ['~J:before', 'before'], '~J:after+': ['~J:after', 'after'], '~J:when': 'when', '~J:while': ['~J:when', 'when'], '~J:every': 'all', '~J:over': 'above', '~J:during': 'in' };
const AT = { on: '~J:on', onto: '~J:on', by: '~J:by', for: '~J:for', at: '~J:at', into: '~J:into', inside: 'inside' }; // places that a real language has its own words for
const LINKS = { and: null, that: '~J:that', but: '~J:but', or: 'or', if: 'if', because: 'because', when: '~J:when', while: '~J:while', before: '~J:before+', after: '~J:after+', until: '~J:until' };
const TO = { GEN: 'of', DAT: 'to', LOC: 'in', COM: 'with', ABL: 'from' };
const WH = ['who', 'what', 'where', 'how', 'why', 'how much', 'where to', 'when', 'HOWMANY'];
const KIND_ORDER = { GB131: 'VSO', GB132: 'SVO', GB133C: 'SOV' }, kindOf = o => /V$/.test(o) ? 'GB133C' : /^V/.test(o) ? 'GB131' : 'GB132';
// verbs of perceiving and feeling, verbs for what happens to one, and the verbs a language with few verb roots still has: chosen
const FEELING = new Set(['see', 'hear', 'know', 'love', 'want', 'be afraid of', 'forget', 'remember']);
const HAPPENS = new Set(['fall', 'die', 'forget', 'sneeze', 'be afraid', 'fall ill', 'fall asleep', 'lose', 'cough']);
const BASIC = new Set(['be', 'do', 'go', 'come', 'see', 'eat', 'drink', 'give', 'take', 'say', 'sit', 'stand', 'lie', 'die', 'sleep', 'fall', 'make', 'put', 'hit', 'cut', 'have', 'stay', 'break', 'know']);
const MOTION = /^(go|come|walk|run|return|travel|move|send|bring|carry)/;
// verbs that Panini lists twice, with and without someone doing it
const PLAIN = { 'boil (something)': 'boil', 'burn (something)': 'burn', shatter: 'break', drop: 'fall', kill: 'die' };
const OPPOSITE = { big: 'little', strong: 'weak', long: 'short', good: 'bad', old: 'young', hot: 'cold', heavy: 'light (weight)', tall: 'short', small: 'big', little: 'big', young: 'old', weak: 'strong' };
const ONES = ['one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'], teens = ['eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'], tens = ['twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
const table = (keys, f) => Object.fromEntries(keys.map((k, i) => [k, f(i)]).filter(([, v]) => v));
const TENS = Object.assign(table(teens, i => ['ten', ONES[i]]), table(tens, i => [ONES[i + 1], 'ten']));
const FIVES = table(ONES.slice(5), i => ['five', ONES[i]]), SCORES = table(tens, i => { const n = (i + 2) * 10, s = Math.floor(n / 20); return [...(s > 1 ? [ONES[s - 1]] : []), 'SCORE', ...(n % 20 ? ['ten'] : [])]; });
const SIXES = table([...teens, 'twenty'], i => { const n = i + 11, s = Math.floor(n / 6); return [...(s > 1 ? [ONES[s - 1]] : []), 'six', ...(n % 6 ? [ONES[n % 6 - 1]] : [])]; });
const BODY_COUNT = { six: 'wrist', seven: 'forearm', eight: 'elbow', nine: 'upper arm', ten: 'shoulder', eleven: 'neck', twelve: 'ear', thirteen: 'eye', fourteen: 'nose' }; // counting up the arm and over the head, as in New Guinea
// without adpositions, "behind the house" is "at the house's back"
const PLACE = { behind: 'back', under: 'bottom', below: 'bottom', above: 'top', 'in front of': 'front', beside: 'side', 'next to': 'side', inside: 'inside', between: 'middle' };

// forms that a recorded word already has in it: the singular of a noun, the present of a verb, the ending of a verb's class
const WITHIN = new Set(['SG', 'PRS', 'THEME']);

function build(cl0, words, g, I, pick, gaps) {
  const has = k => words[k] && words[k][0], tab = g.tab || {}, agr = g.agr || {}, F = Gf.reader(g.f), F0 = Gf.reader(g.f0 || g.f), real = !!g.real;
  const { on, off } = F, known = id => F.get(id) != null;
  // does this feature decide? Always in an invented language; in a real one, its recorded forms do until the feature changes
  const rule = id => known(id) && (!real || !!(g.moved && g.moved[id]) || F0.get(id) !== F.get(id)), yes = id => rule(id) && on(id), no = id => rule(id) && off(id);
  const G = g.genders || [];

  // ---------- words and markers ----------
  const ownCase = c => !!tab[c] || isWord(type(c)) && !!g.gov && g.gov[c] === c; // also one that else needs a word beside it: Russian "s" and the instrumental
  const miss = en => ({ ipa: null, gloss: en, missing: en }), nameOf = k => k.replace(/^~J:/, '').replace(/\+$/, '');
  const W = (key, en) => { if (key && key.conj) return conjunction() || miss('and'); if (key && typeof key === 'object') return W(key.key, key.en); if (key && key[0] === '~') return J(key, en); return has(key) ? { ipa: words[key][0], gloss: key, key } : miss(en || key); };
  // a joining word ("who", "but", "about"), or the nearest word that does its work, or the gap shown
  function J(k, en, want) {
    for (const x of [k, ...[].concat(NEAR[k] || [])]) if (has(x)) { const f = x[0] === '~' && I && want && I.word(x.slice(1), want); return { ipa: f || strip(words[x][0]), gloss: en || nameOf(k), key: x }; }
    return miss(en || nameOf(k));
  }
  const type = k => g.m[k] ? g.m[k].type : 'none';
  const CL = g.cl || {}; // how real sentences of this language are put together (tools/clause-data.js)
  const mk = (k, want) => {
    if (type(k) === 'none' || tab[k]) return null;
    if (!has('~' + k)) { if (real) gaps.add(k); return null; }
    return { type: type(k), ipa: I && want && I.word(k, want) || strip(words['~' + k][0]), k, key: '~' + k };
  };
  // a marker of src/constructions.js, or null where the language has none
  const X = (k, quiet) => {
    const m = g.x && g.x[k], e = words[Cx.entry(k)]; if (m && e) return { type: m.type, ipa: strip(e[0]), k: k.replace(/^O:(.*)/, '$1.OBJ').replace(/^P:/, ''), key: Cx.entry(k) };
    if (g.nf && g.nf[k] && !quiet && !WITHIN.has(k)) gaps.add(k); return null;
  };
  // the same for a second way to say something: the sentence is whole without it, so a missing form is not a gap
  const opt = k => X(k, true);
  const AGR = k => has('~AGR:' + k) ? { type: 'suffix', ipa: strip(words['~AGR:' + k][0]), k } : null;
  const affix = (w, m) => {
    if (!m || !w) return w;
    if (m.type === 'suffix') return Object.assign({}, w, { ipa: w.ipa == null ? null : w.ipa + m.ipa, gloss: w.gloss + '-' + m.k });
    if (m.type === 'prefix') return Object.assign({}, w, { ipa: w.ipa == null ? null : m.ipa + strip(w.ipa), gloss: m.k + '-' + w.gloss });
    if (m.type === 'infix') { const i = w.ipa == null ? -1 : w.ipa.normalize('NFD').search(VOWEL), s = (w.ipa || '').normalize('NFD'); return Object.assign({}, w, { ipa: w.ipa == null ? null : (s.slice(0, Math.max(0, i)) + m.ipa + s.slice(Math.max(0, i))).normalize('NFC'), gloss: w.gloss + '-' + m.k }); }
    return w;
  };
  const wordOf = m => ({ ipa: m.ipa, gloss: m.k, key: m.key });
  const around = (parts, m) => !m || !isWord(m.type) ? parts : m.type === 'pre' ? [wordOf(m), ...parts] : [...parts, wordOf(m)];
  const headWord = (parts, fn) => { const i = parts.findIndex(p => p.head); if (i >= 0) parts[i] = fn(parts[i]); return parts; };
  const put = (parts, m) => !m ? parts : isAffix(m.type) ? headWord(parts, w => Object.assign(affix(w, m), { head: true })) : around(parts, m); // on the head word, or beside the phrase
  // two words said as one
  const fuse = (a, b) => a.ipa == null || b.ipa == null ? a : Object.assign({}, b, { ipa: strip(a.ipa) + b.ipa, gloss: a.gloss + '+' + b.gloss });
  const doubled = w => w.ipa == null ? w : Object.assign({}, w, { ipa: strip(w.ipa) + w.ipa, gloss: w.gloss + '~' + w.gloss });
  const stem = (gloss, part) => { const e = words[Cx.stemKey(gloss, part)]; return e ? { ipa: e[0], gloss, key: gloss } : null; };

  // ---------- pronouns and agreement ----------
  const who = n => {
    if (n.head !== 'he') return n.head;
    if (/^(she|hers?)$/.test(n.en) && has('she') && !no('GB030')) return 'she';
    return /^its?$/.test(n.en) && has('it') ? 'it' : 'he';
  };
  const endsInVowel = p => { const w = has(p); return !!w && VOWEL.test(w.normalize('NFD').replace(/[\u0300-\u036fː]/g, '').slice(-1)); };
  const genderOf = p => {
    if (I && !(rule('GB551mC') && on('GB551mC'))) {
      if (g.gender === 0 || no('GB551mC')) return '';
      return Cx.regender(p === 'she' ? 'F' : p === 'he' ? 'M' : p === 'it' ? 'N' : I.gender(p), p, F, F0);
    }
    return Cx.gender(p, F, endsInVowel(p));
  };
  // a word in the form asked for, with what the gloss line says about it; without a table, the word as it is
  const form = (key, en, want, need, says) => { const w = W(key, en); if (w.ipa == null) return w; const f = I && I.form(key, want, need); return f ? { ipa: f.ipa, gloss: key + (says ? '-' + says : ''), key, got: true } : w; };
  // an invented language's words agree by their features: gender GB560, number GB561, each kind of word by its own (`id`). `had`: the table already says it
  const match = (w, mod, id, had) => {
    if (w.ipa == null || !(real ? yes(id) : on(id))) return w;
    if (mod.g && !off('GB560drmcC') && !(had && 'MFN'.includes(mod.g))) w = affix(w, AGR(mod.g));
    if (mod.n === 'PL' && !had && on('GB561drmc') && (!real || rule('GB561drmc'))) { const own = X('PLA'); w = affix(w, own ? Object.assign(own, { k: 'PL' }) : isAffix(type('PL')) && has('~PL') ? mk('PL') : null); }
    return w;
  };
  // a real language's own tables, once the feature behind an agreement has gone during the run: the basic form
  const recorded = mod => no('GB560drmcC') || no('GB561drmc') ? Object.assign({}, mod, no('GB560drmcC') && mod.g ? { g: 'M' } : null, no('GB561drmc') ? { n: 'SG' } : null) : mod;
  // a quality with its "more" or "most": the recorded form ("bigger"), or a word beside it
  const qualities = (a, mod, attributive) => {
    const k = a && a.more ? 'more' : a && a.most ? 'most' : null; if (!k) return [a && a.noun ? W(a) : adjective(a, mod, attributive)];
    const own = a.key && I && I[k](a.key); if (own) return [{ ipa: own, gloss: a.key + (k === 'more' ? '-er' : '-est'), key: a.key }];
    const m = k === 'more' && opt('MORE'), w = adjective(a.key || a, mod, attributive); if (m) return isAffix(m.type) ? [affix(w, m)] : around([w], m);
    return [k === 'more' ? W('more') : J('~J:most', 'most'), w];
  };
  const adjective = (a, mod, attributive) => {
    let w = W(a); if (w.ipa == null) return w; if (typeof a === 'object') a = a.key;
    const linked = x => attributive && (real ? yes('GB069') : on('GB069')) ? affix(x, X('ATTR')) : x;
    // without genders the plain singular is the dictionary form, whatever a table's half-labelled cells say (Karelian "NOM": a plural)
    const plain = G.length < 2 && mod.n !== 'PL' && (mod.c || 'NOM') === 'NOM';
    if (tab.ADJ && I && !plain) { const f = I.form(a, recorded(mod)); if (f) return affix(linked({ ipa: f.ipa, gloss: a, key: a }), 'PL'.includes(mod.g || '-') ? AGR(mod.g) : null); }
    w = linked(w);
    if (agr.PL && real) return mod.n !== 'PL' ? w : affix(w, isAffix(type('PL')) && has('~PL') && !tab.PL ? mk('PL') : opt('PLA') && Object.assign(opt('PLA'), { k: 'PL' }));
    return match(w, mod, 'GB567drm');
  };

  // ---------- noun phrases ----------
  // a pronoun beside a word that asks for no case of its own: the form the dictionary gives for that (French "sans moi"), else "me" from "he saw me" ("behind him")
  const spoken = w => w && (VOWEL.test(strip(w.ipa)) || /[jw]/.test(w.ipa)) ? w : null; // Old Irish "m" lives inside a verb
  const besidePron = p => spoken(besideForm(p)), besideForm = p => { const k = '~PREP:' + p; if (has(k)) return { ipa: strip(words[k][0]), gloss: p + '-ACC', key: p }; if (Object.keys(PERSON).some(q => has('~PREP:' + q)) || g.adp === 'post' && type('ACC') !== 'none') return null; const f = I && I.form(p, pronWant(p, 'ACC'), ['c']); return f ? { ipa: f.ipa, gloss: p + '-ACC', key: p } : has('~ACC:' + p) ? { ipa: strip(words['~ACC:' + p][0]), gloss: p + '-ACC', key: p } : null; };
  const objective = (n, parts) => { const p = n && !n.and && who(n), w = p && PERSON[p] && parts.length === 1 && besidePron(p); return w ? [w] : parts; };
  // pronouns have cases of their own: what to ask for (Finnish "me" has its plural table, Turkish "biz" a singular one), and whether any of them shows this case (then "me" from "he saw me" can't stand in for it)
  const pronWant = (p, c) => { const many = /^(we|they|you \(plural\))$/.test(p), n = I.numberOf(p, many), w = n === 'PL' || !n && many ? { c, n: 'PL' } : many && n === '-' && I.form(p, { c, n }, ['c']) ? { c, n } : { c }, sex = { he: 'M', they: 'M', she: 'F', it: 'N' }[p], f = sex && I.form(p, w, ['c']), of = f && f.g; return of && !of.includes(sex) ? Object.assign(w, { g: sex }) : w; };
  const apart = c => !!I && (!!tab[c] || Object.keys(PERSON).some(q => has(q) && I.form(q, pronWant(q, c), ['c'])));
  function pronoun(n, p) { // the pronoun itself, before case
    if (p === 'we' && n.incl !== false && on('GB028') && (!real || opt('WEI'))) {
      const incl = (n.incl ? X : opt)('WEI'); if (incl && (n.incl ? true : pick('we', [['without you', false], ['with you too', true]]))) return { ipa: incl.ipa, gloss: 'we.INCL' };
    }
    if (p === 'you' && on('GB415') && !n.of) { const m = (n.polite ? X : opt)('POL'); if (m && (n.polite || pick('you', [['to a friend', false], ['polite', true]]))) return { ipa: m.ipa, gloss: 'you.POLITE' }; }
    if (n.dummy && has('~J:the') && I) return { ipa: I.word('J:the', { n: 'SG', g: 'N' }), gloss: 'it', key: '~J:the' }; // Danish "det regner"
    if (p === 'he' && n.coref && on('GB167')) { const m = X('LOG'); if (m) return { ipa: m.ipa, gloss: 'he.SELF' }; }
    let w = W(p, n.en);
    const fem = p === 'you' ? 'GB196C' : p === 'I' ? 'GB197C' : null;
    if (fem && on(fem) && !n.of) { const m = (n.fem ? X : opt)('FEM'); if (m && (n.fem || pick(p + ' f', [['a man', false], [p === 'I' ? 'a woman speaking' : 'to a woman', true]]))) w = affix(w, m); }
    if (n.num === 'two' && on('GB031')) w = affix(w, X('DU') && Object.assign(X('DU'), { type: 'suffix' }));
    return w;
  }
  // "the king and I" is a "we", "the king and you" a "you" of more than one
  const personOf = n => {
    if (!n) return null; if (!n.and) return PERSON[who(n)] || (n.pl || n.company ? '3PL' : '3SG');
    const both = [personOf(n.and), PERSON[who(n)] || ''].map(p => p[0]); return both.includes('1') ? '1PL' : both.includes('2') ? '2PL' : '3PL';
  };
  function classifier(p) { const k = Cx.kind(p).kind; return X(k === 'human' ? 'CLFH' : k === 'animal' ? 'CLFA' : 'CLFT'); }

  function np(n, caseK, plainCase) {
    if (!n) return []; if (n.inner) return flagged(fronted(sentence(n.inner, { sub: true })), { adjs: [], by: n.by }, caseK, {}, false, false, null);
    if (n.poss && n.poss.head && !n.det && !PERSON[who(n.poss)] && !n.poss.wh && n.poss.head !== 'who' && real && type('GEN') === 'pre' && type('DEF') === 'pre' && g.gen !== 'GN') n = Object.assign({}, n, { det: 'def' });
    if (n.and) return coordinate(n, caseK);
    if (n.deriv) return derived(n, caseK);
    const p = who(n), person = PERSON[p], isPron = !!person, num = (n.pl || n.few) && !(n.num && g.numSg) ? 'PL' : 'SG', m = caseK ? type(caseK) : 'none', wordy = isWord(m);
    // the case the noun itself takes: its own, or the one the adposition asks for
    const gov = g.gov && g.gov[caseK], cs = plainCase || (!caseK ? 'NOM' : wordy ? gov || (caseK === 'ACC' ? 'ACC' : I && tab.ADPCASE) || 'NOM' : tab[caseK] || isPron ? caseK : 'NOM');
    const live = c => c === 'NOM' || tab[c] || isPron || c === gov || c === plainCase && ownCase(c), c = live(cs) ? cs : 'NOM';
    const gender = isPron ? '' : genderOf(p), want = isPron && I ? pronWant(p, c) : { c, n: isPron ? undefined : num, g: gender || undefined }, def = n.det === 'def' || /^(this|that|far|high|unseen)$/.test(n.det);
    if (caseK === 'GEN' && isPron) { const own = possessive(n, p); if (own) return own; }
    if (type('DEF') !== 'none' && tab.DEF) want.d = n.det === 'def' ? 'D' : 'I';
    const beside = n.det === 'def' && !isPron && (n.adjs || []).length && g.adj === 'AN' && has('~J:the') && tab.DEF && !rule('GB022c'); if (beside && !I.F.bothDef) want.d = 'I'; // "den gamle mand"
    const need = []; if (c !== 'NOM' && !wordy) need.push('c'); if (num === 'PL' && !isPron && p !== 'people') need.push('n'); if (want.d === 'D') need.push('d');
    const says = [num === 'PL' && !isPron && p !== 'people' && type('PL') !== 'none' && (tab.PL || !I) ? 'PL' : '', want.d === 'D' ? 'DEF' : '', c !== 'NOM' ? c : ''].filter(Boolean).join('-');
    if (isPron && wordy && c === 'NOM' && /^(DAT|LOC|COM|ABL)$/.test(caseK)) { const w = besidePron(p), a = w && mk(caseK, { c, n: 'SG' }); if (a) return a.type === 'post' ? [w, wordOf(a)] : [wordOf(a), w]; } // "med mig"
    if (isPron && c !== 'NOM' && c !== 'GEN' && has('~ACC:' + p) && !(I && I.form(p, want, ['c'])) && (c === 'ACC' || !real || !apart(c))) {
      const w = { ipa: strip(words['~ACC:' + p][0]), gloss: p + '-ACC' }, a = wordy ? mk(caseK, { c, n: 'SG' }) : null;
      return a ? a.type === 'post' ? [w, wordOf(a)] : [wordOf(a), w] : [w];
    }

    let head = null, asked = I && (need.length || (I.form(p, want) && c !== 'NOM')) ? form(p, n.en, want, need, says) : null;
    if (asked && !asked.got && need.length > 1) for (const drop of [['d'], ['n'], ['c']]) { const f = form(p, n.en, want, need.filter(x => !drop.includes(x)), says); if (f.got) { asked = f; break; } }
    if (asked && asked.got) head = asked;
    else {
      head = isPron ? pronoun(n, p) : num === 'PL' && on('GB041c') && stem(p, 'PL') || W(p, n.en);
      if ((need.length || isPron) && head.ipa != null && real) { if (need.includes('c') && tab[c] || isPron && c !== 'NOM' && (wordy || plainCase) && apart(c)) gaps.add(c); if (need.includes('n') && tab.PL) gaps.add('PL'); if (need.includes('d')) gaps.add('DEF'); }
    }
    if (!isPron && num === 'PL' && on('GB041c') && g.nf && g.nf.GB041c && !tab.PL) gaps.add('GB041c');
    head = Object.assign({}, head, { head: true });
    const unsaid = real && caseK && !wordy && tab[caseK] && c === 'NOM'; if (unsaid) gaps.add(caseK);
    let parts = [head]; if (!isPron) parts = numbered(parts, n, p, num);

    const mod = { c, n: num, g: gender || undefined, d: def && (type('DEF') !== 'none' || n.det !== 'def') ? 'D' : 'I' };
    let adjs = n.adjs || [];
    if (!isPron) {
      const size = adjs.find(a => /^(little|small|big)$/.test(a)); let mark = n.small ? 'DIM' : n.big ? 'AUG' : null; // "a doggy": the size said on the noun
      if (!mark && size && adjs.length === 1) { const k = size === 'big' ? 'AUG' : 'DIM', m = opt(k); if (m && pick('size ' + p, [['with a word for the size', false], ['with the size marked on the noun', true]])) { mark = k; adjs = []; } }
      if (mark) { const m = X(mark); if (m) parts = put(parts, m); else parts = place(parts, [W(mark === 'AUG' ? 'big' : 'little')], g.adj === 'AN'); }
      // GB703: a smaller one put into another gender
      if (size && size !== 'big' && on('GB703drmc') && G.length > 1) { const other = G.find(x => x !== gender), a = other && AGR(other); if (a && pick('shift ' + p, [['in its own gender', false], ['small, by another gender', true]])) { adjs = adjs.filter(a => a !== size); parts = put(parts, a); mod.g = other; } }
    }
    if (n.apart) adjs = adjs.filter(a => a !== n.apart); // said elsewhere in the clause (GB026)
    const first = g.adjBoth && adjs.length ? pick('adjective side', [['', g.adj === 'AN'], [`with the adjective ${g.adj === 'AN' ? 'after' : 'before'} the noun`, g.adj !== 'AN']]) : g.adj === 'AN';
    if (n.adjAnd && adjs.length > 1) parts = place(parts, adjs.flatMap((a, i) => [...(i === adjs.length - 1 ? [conjunction() || miss('and')] : []), ...qualities(a, mod, true)]), first);
    else for (const a of adjs.slice().reverse()) { const [w, ...rest] = qualities(a, mod, true), v = n.very && a === adjs[0] && W('very'); parts = place(parts, v ? (g.degree == null ? g.adj === 'AN' : g.degree) ? [v, w, ...rest] : [w, ...rest, v] : [w, ...rest], first); }
    if (n.which) parts = place(parts, [form('which', 'which', mod, [])], g.adj === 'AN' || g.wh === 'front');
    if (n.quant) parts = place(parts, [W(n.quant)], g.num === 'NumN' || n.quant.key === '~J:no');
    parts = counted(parts, n, p, mod);
    if (/^(this|that|far|high|unseen)$/.test(n.det)) parts = pointed(parts, n, p, mod);
    if (n.all) parts = place(parts, [quantifier(n.all, mod)], F.get('GB203e') !== '2');
    if (beside) parts = [{ ipa: I.word('J:the', { n: num, g: gender || undefined }), gloss: 'DEF', key: '~J:the' }, ...parts];
    else if (n.det === 'def' || n.det === 'indef') parts = article(parts, n, mod, num);
    if (n.only) parts = [W('only'), ...parts];
    if (n.poss) parts = owned(parts, n, p, mod);
    for (const o of n.mods || []) parts = place(parts, oblique(o, { verb: null }), !isOV(g.order) ? false : g.adp === 'post');
    if (n.company) { const m = X('ASSOC'); parts = m ? put(parts, m) : [...parts, conjunction(), W('people')].filter(Boolean); }
    parts = flagged(parts, n, caseK, mod, isPron && head.got && !wordy, isPron, p, unsaid);
    if (n.rel) parts = relative(parts, n, mod);
    return parts.map(x => Object.assign({}, x, { head: x.keep ? x.head : false }, n.wh ? { wh: 1 } : null));
  }
  const place = (parts, add, before) => before ? [...add, ...parts] : [...parts, ...add];

  // number on the noun: dual, trial, paucal, plural, singular
  function numbered(parts, n, p, num) {
    const special = n.num === 'two' ? on('GB952drmcC') && X('DU') : n.num === 'three' ? on('GB953drmcC') && X('TRI') : n.few ? on('GB954drmcC') && X('PAU') : null;
    if (special) return put(parts, special);
    if (p === 'people') return parts; // many already
    if (num !== 'PL') return n.num || n.howmany || n.all || Cx.isMass(p) ? parts : put(parts, X('SG'));
    let pl = mk('PL'); if (!pl) return on('GB159') && !n.num && !n.poss && pick('plural', [['', 0], ['with the noun doubled', 1]]) ? headWord(parts, w => Object.assign(doubled(w), { head: true })) : parts;
    if (on('GB039c') && Cx.hash('plural ' + p) < 0.5) { const second = X('PL2'); if (second) pl = Object.assign({}, second, { k: 'PL' }); }
    const free = isAffix(pl.type) && X('PLW'), many = on('GB159') && !n.num && !n.poss;
    const how = free || many ? pick('plural', [['', 'ending'], free && ['with a plural word', 'word'], many && ['with the noun doubled', 'doubled']]) : 'ending';
    if (how === 'doubled') return headWord(parts, w => Object.assign(doubled(w), { head: true }));
    return put(parts, how === 'word' ? Object.assign({}, free, { k: 'PL' }) : pl);
  }
  // "two dogs", "how many dogs", "few dogs"
  function counted(parts, n, p, mod) {
    if (!n.num && !n.howmany && !n.few) return parts;
    let w;
    if (n.howmany) { const m = has('~J:howmany') ? null : opt('HOWMANY'); w = has('~J:howmany') && !Cx.isMass(p) ? [J('~J:howmany', 'how many', mod)] : m && !Cx.isMass(p) ? [{ ipa: m.ipa, gloss: 'HOWMANY' }] : real && !Cx.isMass(p) ? [J('~J:howmany', 'how many')] : [W('how much')]; }
    else if (n.few) w = [W('few')];
    else {
      const f = I && I.form(n.num, { c: mod.c, g: mod.g }); w = f ? [form(n.num, n.num, { c: mod.c, g: mod.g, n: mod.n })] : numeral(n.num).map(x => match(x, { g: mod.g }, 'GB198c'));
      // a pronoun with its own dual doesn't need "two" as well
      if (n.num === 'two' && PERSON[p] && on('GB031') && X('DU')) return parts;
    }
    if (on('GB057c') && !PERSON[p]) { const c = classifier(p); if (c) w = [...w, wordOf(c)]; }
    return place(parts, w, g.num === 'NumN');
  }
  // how numbers are built (GB332, GB334, GB335). A real language's own numerals stay until the feature changes; an invented one has words up
  // to ten and builds the rest
  function numeral(k) {
    const say = a => a.map(x => x === 'SCORE' ? (m => m ? { ipa: m.ipa, gloss: 'SCORE' } : W('twenty'))(X('SCORE')) : W(x)), way = F.get('GB332EON');
    if (rule('GB332EON') && way === 'body-part tallying system' && has(BODY_COUNT[k])) return [W(BODY_COUNT[k])];
    if (rule('GB332EON') && way === 'neither' && SIXES[k]) return say(SIXES[k]);
    if (yes('GB334') && FIVES[k]) return say(FIVES[k]);
    if (yes('GB335') && SCORES[k]) return say(SCORES[k]);
    return has(k) || real || !TENS[k] ? [W(k)] : say(TENS[k]);
  }
  function quantifier(which, mod) { const m = which === 'every' && opt('EVERY'); return m ? { ipa: m.ipa, gloss: 'every', key: m.key } : which === 'every' ? J('~J:every', 'every', mod) : form('all', 'all', mod, []); }
  // "this", "that", "that over there", "that up there", "that one we can't see"
  function pointed(parts, n, p, mod) {
    const m = { far: 'FAR', high: 'HIGH', unseen: 'UNSEEN' }[n.det], own = m && X(m), key = n.det === 'this' ? 'this' : 'that';
    let w = own ? { ipa: own.ipa, gloss: 'that.' + m } : form(key, key, mod, []);
    w = match(w, mod, 'GB568drm', w.got);
    const c = on('GB038c') && classifier(p), more = !own && m && (n.det === 'far' ? W('there', 'over there') : n.det === 'high' ? W('up', 'up there') : miss('unseen'));
    const out = place(parts, c ? [w, wordOf(c)] : [w], g.adj === 'AN'); return more ? [...out, more] : out;
  }
  function article(parts, n, mod, num) {
    const k = n.det === 'def' ? 'DEF' : 'INDEF'; if (k === 'INDEF' && num === 'PL') return parts;
    let a = mk(k, mod); if (!a) return parts; if (isAffix(a.type)) return put(parts, a);
    if (rule('GB569drmcC') || !real) { const w = match({ ipa: a.ipa, gloss: k }, mod, 'GB569drmcC'); a = Object.assign({}, a, { ipa: w.ipa, k: w.gloss }); }
    if (on('GB022c') && on('GB023c')) { const other = a.type === 'pre' ? 'post' : 'pre'; a = pick('article', [['', a], [`with the article ${other === 'pre' ? 'before' : 'after'} the noun`, Object.assign({}, a, { type: other })]]); }
    return around(parts, a);
  }
  // "my", "our": the possessor's own word, matching what is possessed
  function possessive(n, p) {
    const w = { I: 'my', we: 'our' }[p], key = has('~GEN:' + p) ? 'GEN:' + p : null, mod = n.of || {}; if (rule('GB313') && !on('GB313')) return null;
    if (key) return [{ ipa: I && I.word(key, mod) || strip(words['~' + key][0]), gloss: p + '-GEN', key: '~' + key }];
    if (w && has(w)) return [{ key: w, ipa: (I && tab.ADJ && I.form(w, mod) || { ipa: words[w][0] }).ipa, gloss: p + '-GEN' }];
    return null;
  }
  // "the king's dog", "my mother": case or word on the owner, a person ending on what is owned, or nothing where it is owned by birth (GB059)
  function owned(parts, n, p, mod) {
    if (n.poss.head === 'who' && has('~J:whose')) return [{ ipa: I && I.word('J:whose', mod) || strip(words['~J:whose'][0]), gloss: 'whose', key: '~J:whose' }, ...parts];
    const inborn = on('GB059') && Cx.inborn(p) && (!real || rule('GB059')), split = on('GB059') && !Cx.inborn(p);
    let poss = np(Object.assign({}, n.poss, { of: mod }), inborn && !PERSON[who(n.poss)] ? null : 'GEN');
    if (inborn && PERSON[who(n.poss)]) poss = [pronoun(Object.assign({}, n.poss, { of: mod }), who(n.poss))];
    const det = poss.length === 1 && /^(I|we|you|he|she|it|they)-GEN$/.test(poss[0].gloss);
    if (on('GB591mC')) {
      const e = X('P:' + (personOf(n.poss) || '3SG')); // before, after or either (GB431, GB433)
      if (e) { const pre = on('GB431c'), suf = on('GB433c'), t = pre && suf ? pick('owner', [['', 'suffix'], ['with the owner marked in front', 'prefix']]) : pre ? 'prefix' : 'suffix'; parts = put(parts, Object.assign({}, e, { type: t })); }
    }
    if (split && (!real || rule('GB059'))) { const a = X('ALN'); if (a) poss = [...poss, wordOf(a)]; }
    if (on('GB058C') && !inborn) { const c = classifier(p); if (c) poss = [...poss, wordOf(c)]; }
    return place(parts, poss, det && CL.pp ? CL.pp === 'pre' : det ? g.gen === 'GN' || type('DEF') === 'pre' : g.gen === 'GN');
  }
  // the case ending or adposition of the whole phrase
  function flagged(parts, n, caseK, mod, done, isPron, p, unsaid) {
    if (!caseK || done) return parts; const lack = () => TO[caseK] && caseK !== 'GEN' ? place(parts, [miss(n.by || TO[caseK])], g.adp !== 'post') : parts; // no form for "in" here: shown, not dropped
    if (caseK === 'ERG') { const e = X('ERG'); return !e || unflagged(isPron, p) ? parts : isAffix(e.type) ? put(parts, e) : around(parts, e); }
    if (unsaid) return lack();
    if (tab[caseK] && !(rule('GB408') && caseK === 'ACC')) return parts;
    if (caseK === 'ACC' && unflagged(isPron, p)) return parts;
    let a = mk(caseK, mod); if (!a) return lack();
    if (isAffix(a.type)) {
      if (caseK !== 'GEN' && (isPron ? no('GB549drmc') : no('GB553drmcC'))) return lack();
      if (caseK === 'GEN' && on('GB430c') && on('GB432c')) a = pick('genitive', [['', a], [`with ${a.type === 'suffix' ? 'a prefix' : 'a suffix'} on the owner`, Object.assign({}, a, { type: a.type === 'suffix' ? 'prefix' : 'suffix' })]]);
      return headWord(parts, w => affix(w, a));
    }
    if (caseK !== 'ACC' && on('GB074c') && on('GB075c')) { const other = a.type === 'pre' ? 'post' : 'pre'; a = pick('adposition', [['', a], [`with ‘${{ GEN: 'of', DAT: 'to', LOC: 'in', COM: 'with', ABL: 'from' }[caseK]}’ ${other === 'pre' ? 'before' : 'after'} the noun`, Object.assign({}, a, { type: other })]]); }
    return a.type === 'post' ? [...parts, wordOf(a)] : [wordOf(a), ...parts];
  }
  // subjects and objects that go without case: pronouns (GB549), nouns (GB553), or things as against living beings (GB410)
  const unflagged = (isPron, p) => isPron ? no('GB549drmc') : no('GB553drmcC') || yes('GB410') && Cx.kind(p).kind === 'thing';

  const conjunction = () => { if (has('and')) return W('and'); const m = X('AND'); return m && { ipa: m.ipa, gloss: 'and', key: m.key }; };
  // "the king and the wolf" (GB027), "the king and I" as "we, the king" (GB301)
  function coordinate(n, caseK) {
    const first = Object.assign({}, n, { and: null, or: false }), me = who(n.and) === 'I' || who(first) === 'I', other = who(first) === 'I' ? n.and : first;
    if (me && on('GB301') && pick('company', [['', false], ['as ‘we, with …’', true]])) return [...np({ head: 'we', adjs: [], en: 'we' }, caseK), ...np(other)];
    const and = n.or ? W('or') : conjunction() || real && miss('and'); if (!n.or && off('GB027') || !and) return [...np(first, caseK), ...np(n.and, 'COM')];
    return [...np(first, caseK), and, ...np(n.and, caseK)];
  }
  // "the singer", "hunting", "what was eaten"
  function derived(n, caseK) {
    const { how, verb } = n.deriv, m = X(how), base = W(verb); let parts;
    if (m) parts = [Object.assign(affix(base, m), { head: true })];
    else if (how === 'NMLZ') parts = [Object.assign({}, base, { head: true })];
    else { const noun = Object.assign(W(how === 'DOER' ? 'person' : 'thing'), { head: true }); parts = on('GB327') !== false && off('GB327') ? [base, noun] : [noun, base]; }
    const mod = { n: 'SG', d: 'D' }; for (const a of (n.adjs || []).slice().reverse()) parts = place(parts, qualities(a, mod, true), g.adj === 'AN'); if (n.quant) parts = place(parts, [W(n.quant)], true);
    if (n.det === 'def' || n.det === 'indef') parts = article(parts, n, mod, 'SG'); if (n.poss) parts = owned(parts, n, 'person', mod);
    return flagged(parts, n, caseK, mod, false, false, 'person').map(x => Object.assign({}, x, { head: false }));
  }
  // "the man who saw the wolf": after the noun (GB327), inside the clause (GB329), "which man saw the wolf, that man" (GB330), or before the noun
  const later = []; // a relative clause said at the end of the sentence (GB331)
  function relative(parts, n, mod) {
    const { clause, gap } = n.rel, bare = Object.assign({}, n, { rel: null, det: null, adjs: [], mods: null, quant: null });
    if (gap === 'poss' || gap === 'where') { const inner = [...(gap === 'where' ? [W('where')] : []), ...sentence(clause, { sub: true })]; return (CL.rel && !rule('GB327') ? CL.rel === 'pre' : known('GB327') && off('GB327')) ? [...inner, ...parts] : [...parts, ...inner]; } // "the man whose dog died"
    // the word that links the two clauses: recorded in a real language, its own in an invented one. In front of the clause, or between it and the noun
    const link = linkWord(mod, gap);
    const post = CL.rel && !rule('GB327') ? CL.rel === 'post' : known('GB327') ? on('GB327') : !isOV(g.order), inside = Object.assign({}, clause, { [gap]: Object.assign({}, bare, { adjs: n.adjs, quant: n.quant, mods: n.mods }) });
    const way = pick('relative', [
      post && ['', 'post'], !post && (CL.rel === 'pre' || !on('GB606m')) && ['', 'pre'],
      on('GB329c') && ['with the noun inside the relative clause', 'in'], on('GB330c') && ['as ‘which …, that one …’', 'which'], !post && on('GB606m') && !on('GB329c') && !on('GB330c') && ['', 'pre'],
      post && on('GB331C') && ['with the relative clause at the end', 'last']]);
    if (way === 'in') return [...sentence(inside, { sub: true }), form('that', 'that', {}, [])];
    if (way === 'which') { front.push(W('which'), ...sentence(inside, { sub: true })); return [W('that'), ...np(bare)]; }
    const own = sentence(clause, { sub: true, gap }), inner = way === 'pre' ? between(own, link) : [link, ...own];
    if (way === 'last') { later.push(...inner); return parts; }
    return way === 'post' ? [...parts, ...inner] : [...inner, ...parts];
  }
  const front = [];
  // a clause before its noun has no word like "who": in a real language only a link that real text has there (Mandarin "de"), nothing where the
  // plain verb does (Japanese), else the special form of the verb is named as missing (tools/doer-and-link.py)
  // `tacit`: what a piece says without a word, for Sent.lost
  const between = (own, link) => !real || rule('GB327') || I && I.F.rel === 'link' ? [...own, link] : I && I.F.rel === 'plain' && own.length ? [...own.slice(0, -1), Object.assign({}, own[own.length - 1], { tacit: '~J:who' })] : [...own, miss('who')];
  // the relative word, in the gender and number of its noun and the case of its own clause; German's is its article
  function linkWord(mod, gap) {
    const want = { g: mod && mod.g, n: mod && mod.n, c: gap === 'obj' && tab.ACC ? 'ACC' : 'NOM', d: 'D' }, k = has('~J:who') && has('~DEF') && I && I.F.m['J:who'] && I.F.m.DEF && I.F.m['J:who'][0] === I.F.m.DEF[0] && I.F.m.DEF[2] != null ? 'DEF' : null;
    return k ? { ipa: I.word(k, want), gloss: 'who', key: '~J:who' } : J('~J:who', 'who', want);
  }

  // ---------- verbs ----------
  // c: the clause around it: who the subject and the object are, and what the verb has to say beside its own meaning (`add`)
  // the recorded person endings of a real language, where they have gone during the run: for this kind of clause, for "he" and "they", or altogether
  const unmarked = c => no(c.O ? 'GB621drmc' : 'GB620drmc') || no('GB624drmc') || yes('GB098C') && c.S[0] === '3' || yes('GB095C') && !!c.O && c.past;
  function vp(v, c) {
    if (!v) return [];
    // "she can sing", "you must go": the helping word takes the tense, the person and the "not"; the verb stays as the dictionary has it
    const modal = v.can ? 'can' : v.must && (off('GB558drm') || !opt('MUST')) ? '~J:must' : null;
    if (modal) {
      const both = v.can && v.must, h = helping(modal, v, c), main = v.again ? repeated(W(v.key, v.en), v) : W(v.key, v.en), more = both ? [J('~J:must', 'must')] : [];
      return isOV(g.order) ? [main, ...more, ...h] : [Object.assign({}, h.find(x => !x.neg), { aux: 1 }), ...more, ...h.filter(x => x.neg), ...h.filter(x => !x.neg).slice(1), main];
    }
    // "I do not eat", "did you hear": English needs "do" where there is no other helping verb
    if (CL.do && !v.modal && (v.neg && !v.never || v.q) && !v.bare && v.tense !== 'future' && !v.must && !v.prog && v.key !== 'do' && has('do') && (!v.neg || negation(v, c) === 'main')) {
      const n = v.neg && mk('NEG'), [d] = vp({ key: 'do', tense: v.tense }, c);
      return [Object.assign({}, d, { aux: 1 }), ...(n && isWord(n.type) ? [Object.assign(wordOf(n), { neg: 1 })] : []), v.again ? repeated(W(v.key), v) : W(v.key, v.en)];
    }
    const K = v.tense === 'past' ? 'PAST' : v.tense === 'future' ? 'FUT' : null, code = { PAST: 'PST', FUT: 'FUT' }[K] || 'PRS', agrees = tab.PERS && I && !unmarked(c);
    const verbWant = t => ({ t, p: agrees ? c.S[0] : '3', n: agrees ? c.S.slice(1) : 'SG', g: c.gender || undefined });
    const notWord = () => Object.assign({ type: isOV(g.order) ? 'post' : 'pre', k: 'NEG' }, has('not') ? { ipa: strip(words.not[0]), key: 'not' } : { lack: 'not' });
    if (v.neg) v = Object.assign({}, v, { how: negation(v, c) });
    const N = v.how, neg0 = v.neg && tab.NEG && I && (!N || N === 'main') ? 1 : undefined;
    let neg = v.neg && !neg0 && N === 'main' ? mk('NEG') : null, t = null, w = null;
    // the verb's own form after a "not" that bends
    const now = K && !tab[K] && type(K) === 'none' ? 'PRS' : code, bent = neg && CL.nv && !v.bare && I && (now === 'PRS' || tab[K]) && I.word('NEG', verbWant(now), true), beside = bent && I.form(v.key, Object.assign({ neg: 1 }, verbWant(now)), ['t', 'neg']);
    if (v.neg && !neg0 && N === 'main' && !neg) neg = has('not') || real ? Object.assign({ type: CL.np || 'pre', k: 'NEG' }, has('not') ? { ipa: strip(words.not[0]), key: 'not' } : { lack: 'not' }) : null;
    if (v.never && (neg0 || N !== 'main' || !neg || !isWord(neg.type))) adverbs.push(W('never'));
    else if (v.never) { const w = W('never'); neg = { type: neg.type, ipa: w.ipa, k: 'never', key: 'never', lack: w.ipa == null ? 'never' : undefined }; } // "never" stands where "not" does
    if (neg && CL.nv && !beside) gaps.add('NEG');
    const real1 = tense => {
      if (v.key && v.key[0] === '~') { const x = I && has(v.key) && I.word(v.key.slice(1), verbWant(tense), true); return x ? { ipa: x, gloss: nameOf(v.key) + (tense === 'PST' ? '-PAST' : ''), key: v.key } : null; }
      const f = I && I.form(v.key, Object.assign({ neg: neg0 }, verbWant(tense)), neg0 ? ['t', 'neg'] : ['t']); if (!f) return f;
      // the person is named only where the verb shows it: English "saw" doesn't
      const shows = agrees && ['1SG', '2SG', '3SG', '1PL', '2PL', '3PL'].some(p => { const o = I.form(v.key, { neg: neg0, t: tense, p: p[0], n: p.slice(1), g: c.gender || undefined }, neg0 ? ['t', 'neg'] : ['t']); return o && o.ipa !== f.ipa; }) && !(strip(f.ipa) === strip(words[v.key][0]) && ['1SG', '2SG', '1PL', '3PL'].filter(p => { const o = I.form(v.key, { neg: neg0, t: tense, p: p[0], n: p.slice(1) }, neg0 ? ['t', 'neg'] : ['t']); return o && o.ipa === f.ipa; }).length > 2);
      return { ipa: f.ipa, key: v.key, gloss: v.key + (tense === 'PRS' ? '' : tense === 'PST' ? '-PAST' : '-FUT') + (neg0 ? '-NEG' : '') + (shows ? '-' + c.S : '') };
    };
    const plain = v.bare || N === 'verb'; // the endings go on another word
    // a second stem that a real language gained during the run takes the place of its recorded form
    const later = real && !plain && K !== 'FUT' && (K === 'PAST' ? yes({ give: 'GB300', see: 'GB402', come: 'GB403' }[v.key] || 'GB110cC') && stem(v.key, 'PAST') : yes('GB109C') && c.S.endsWith('PL') && stem(v.key, 'PL') || yes('GB099') && c.S[0] !== '3' && stem(v.key, 'SAP'));
    if (plain) w = W(v.key, v.en);
    else if (beside) { w = { ipa: beside.ipa, key: v.key, gloss: v.key + (K === 'PAST' ? '-PAST' : '') }; neg = Object.assign({}, neg, { ipa: bent, k: agrees ? 'NEG-' + c.S : 'NEG' }); }
    else if (later && (!K || tab[K])) w = { ipa: later.ipa, key: v.key, gloss: v.key + (K ? '-PAST' : '') };
    else if (K && tab[K]) {
      w = real1(code);
      if (!w && has('~' + K)) t = { type: 'pre', ipa: I && I.word(K, verbWant('PRS')) || strip(words['~' + K][0]), k: K }; else if (!w) gaps.add(K);
    } else if (K) { t = mk(K, verbWant('PRS')); if (!t && type(K) === 'none' && K === 'FUT') w = real1('PRS'); }
    else { w = real1('PRS'); if (!w && agrees && I.form(v.key, { t: 'PRS' }, []) === null && has(v.key) && c.S !== '3SG') gaps.add('PERS'); }
    const noWill = K === 'FUT' && !w && !t && real && type('FUT') !== 'none'; // no form for it: shown, not just named below
    if (!w) { w = stemOf(v, c, K); if (neg0) { gaps.add('NEG'); neg = notWord(); } }
    if (plain && neg0) neg = notWord(); // "don't go": the verb stands bare, so its own "not" form can't say it

    // what goes on the word: kind of object, voice, class of verb, tense, then person, evidence, question
    const ends = []; let helper = null; const last = [];
    if (v.again) w = repeated(w, v);
    if (v.noun) w = fuse(v.noun, w); // GB124
    const object = c.obj && !c.passive ? who(c.obj) : null;
    if (on('GB116') && object && !PERSON[object] && Cx.kind(object).kind === 'thing') ends.push(X('SHAPE'));
    for (const k of c.add || []) ends.push(X(k));
    if (HAPPENS.has(v.key)) ends.push(X('UNC'));
    if (!plain) {
      const tam = tense(v, K, t, c); helper = tam.helper;
      if (on('GB111C') && Cx.hash('verb ' + v.key) < 0.5 && !(real && !rule('GB111C'))) ends.push(X('THEME'));
      ends.push(...tam.ends); t = tam.t; if (t && isAffix(t.type)) { ends.push(t); t = null; }
      const who1 = helper ? null : persons(c); if (who1) { ends.push(...who1.ends); last.push(...who1.front); }
    }
    // few verb roots (GB129): other verbs lean on a basic one, which takes the endings
    if (yes('GB129') && !BASIC.has(v.key) && !plain) { const base = MOTION.test(v.key) ? 'go' : 'do'; if (has(base)) { let b = W(base); for (const e of ends) b = affix(b, e); for (const e of last) b = affix(b, e); return around(around(neg && !isWord(neg.type) ? [w, affix(b, neg)] : [w, b], t), neg && isWord(neg.type) ? neg : null); } }
    for (const e of ends) w = affix(w, e); for (const e of last) w = affix(w, e);
    if (neg && isAffix(neg.type)) { w = affix(w, neg); neg = null; }
    if (c.evid) w = affix(w, X(c.evid === 'seen' ? 'SEEN' : 'TOLD'));
    if (c.ask) w = c.ask === 'tone' ? Object.assign({}, w, { ipa: w.ipa && w.ipa + '˥', gloss: w.gloss + '-Q' }) : affix(w, Object.assign({}, X('QV'), { k: 'Q' }));
    let out = noWill ? isOV(g.order) ? [w, miss('will')] : [miss('will'), w] : [w];
    if (helper) out = isOV(g.order) && helper.verb ? [w, helper.w] : helper.verb ? [Object.assign({}, helper.w, { aux: 1 }), w] : around([w], helper.m);
    if (N === 'verb') { const nv = negativeVerb(v, c, K); out = isOV(g.order) ? [...out, nv] : [nv, ...out]; }
    if (N === 'word') neg = opt('NEGW');
    if (N === 'first' || N === 'last') neg = null; // said at the edge of the clause: see sentence()
    const not = neg ? [Object.assign(neg.lack ? miss(neg.lack) : wordOf(neg), { neg: 1 })] : [], before = neg && (c.sub && CL.ns || neg.type) === 'pre', first = t && t.type === 'pre';
    if (first && c.sub && CL.h) return [...not, ...out, wordOf(t)]; // German "nicht essen wird"
    if (first && !(c.sub && CL.ns === 'pre') && neg && g.negAfter) return [Object.assign(wordOf(t), { aux: 1 }), ...not, ...out];
    out = around(out, t); if (first) out[0].aux = 1;
    return before ? [...not, ...out] : [...out, ...not];
  }
  // "can" or "must" with everything a verb of its own would carry
  function helping(k, v, c) {
    const o = { tense: v.tense, neg: v.neg, never: v.never, q: v.q };
    if (k === 'can') return vp(Object.assign({ key: 'can', en: 'can', modal: 1 }, o), c).map(x => Object.assign({}, x, { aux: undefined }));
    const own = I && has(k) && I.word('J:must', { t: v.tense === 'past' ? 'PST' : 'PRS', p: tab.PERS ? c.S[0] : '3', n: tab.PERS ? c.S.slice(1) : 'SG' }), w = own ? { ipa: own, gloss: 'must', key: k } : J(k, 'must');
    const n = v.neg && (v.never ? W('never') : mk('NEG') && isWord(type('NEG')) ? wordOf(mk('NEG')) : W('not')); return n ? CL.np === 'post' || CL.nh || g.negAfter ? [w, Object.assign({}, n, { neg: 1 })] : [Object.assign({}, n, { neg: 1 }), w] : [w];
  }
  // the verb's stem: another word for the past or the plural (GB110, GB300, GB402, GB403, GB109), another vowel after "I" and "you" (GB099)
  function stemOf(v, c, K) {
    const own = { give: 'GB300', see: 'GB402', come: 'GB403' }[v.key] || 'GB110cC', many = c.S && c.S.endsWith('PL');
    if (g.nf) { if (K === 'PAST' && !tab.PAST && on(own) && g.nf[own] && Cx.STEMS[own].some(([k]) => k === v.key)) gaps.add(own); }
    const s = K === 'PAST' && on(own) && stem(v.key, 'PAST') || many && on('GB109C') && stem(v.key, 'PL') || on('GB099') && c.S && c.S[0] !== '3' && stem(v.key, 'SAP');
    const alt = PLAIN[v.key]; // "she boiled the water" from "the water boiled" (GB113)
    if (!s && alt && yes('GB113') && has(alt) && X('TRZ')) return Object.assign(affix(W(alt), X('TRZ')), { ownEnds: 1 });
    if (!s && !real && alt && !has(v.key) && has(alt)) return W(alt); // an invented language without the word: one verb for both
    return s || W(v.key, v.en);
  }
  const adverbs = []; // said beside the verb, for want of a form on it
  function repeated(w, v) { // "kept calling": an infix (GB081), the verb doubled (GB158), or just "again"
    const inf = on('GB081') && X('AGAIN'), dbl = on('GB158');
    const how = pick('again', [inf && ['', 'infix'], dbl && [inf ? 'with the verb doubled' : '', 'double'], !inf && !dbl && ['', 'plain']]);
    if (how === 'plain') adverbs.push(W('again')); // no form of its own: the word for "again"
    return how === 'infix' ? affix(w, inf) : how === 'double' ? doubled(w) : w;
  }
  // tense, aspect and mood: endings, a helping verb (GB500) or a particle (GB501)
  function tense(v, K, t, c) {
    const ends = []; let helper = null;
    if (!K && !v.imp) ends.push(real && !rule('GB082cC') ? null : X('PRS'));
    if (K === 'PAST' && v.remote) { const r = on('GB309c') && (real ? opt : X)('PASTR'); if (r) t = r; else adverbs.push(has('once') ? Object.assign(W('once'), { gloss: 'long ago' }) : miss('long ago')); }
    for (const [asked, k, id] of [[v.prog, 'PROG', 'GB559drm'], [v.must, 'MUST', 'GB558drm']]) {
      if (!asked || off(id)) continue; const aux = opt('AUX'), ptc = opt('PTC'), end = aux || ptc ? opt(k) : X(k);
      const how = pick(k, [end && ['', 'end'], aux && [end ? 'with a helping verb' : '', 'aux'], ptc && [end || aux ? 'with a particle' : '', 'ptc']]);
      if (how === 'end') ends.push(end);
      else if (how === 'ptc') helper = { m: Object.assign({}, ptc, { type: isOV(g.order) ? 'post' : 'pre' }) };
      else if (how === 'aux') { let a = { ipa: aux.ipa, gloss: 'AUX' }; if (t && isAffix(t.type)) { a = affix(a, t); t = null; } const p = persons(c); if (p) for (const e of [...p.ends, ...p.front]) a = affix(a, e); helper = { verb: true, w: a }; }
    }
    // a tense said with a word can be a helping verb that shows the person (GB500), or a particle (GB501)
    if (!real && t && isWord(t.type) && on('GB500drm') && on('GB625mC') && !off('GB624drmc')) { const e = AGR(c.S); if (e) t = Object.assign({}, t, { ipa: t.ipa + e.ipa, k: t.k + '-' + c.S }); }
    return { ends: ends.filter(Boolean), t, helper };
  }
  // person on the verb: whose (GB620 S, GB621 A, GB622 P), where (GB623 before, GB624 after), and when not (GB095, GB096, GB098)
  // Grambank counts French "le" as marking the object on the verb; WALS 102A says the verb itself marks only its subject. So beside a noun
  // nothing is missing there
  const object = c => (g.subjOnly && c.obj && !PERSON[who(c.obj)] ? opt : X)('O:' + c.O);
  function persons(c) {
    if (tab.PERS && I && !['GB622drmc', 'GB149C', 'GB177', 'GB623drmc', 'GB551mC'].some(rule)) return c.O && on('GB622drmc') ? (object(c), null) : null;
    const front = [], ends = [], two = on('GB623drmc') && on('GB624drmc'), before = on('GB623drmc') && !on('GB624drmc'), trans = !!c.O;
    const add = (m, first) => { if (m) (first ? front : ends).push(Object.assign({}, m, { type: first ? 'prefix' : 'suffix' })); };
    if ((agr.PERS || real && has('~AGR:1SG') || !real && on('GB625mC')) && !off(trans ? 'GB621drmc' : 'GB620drmc') && !(on('GB098C') && c.S[0] === '3') && !(on('GB095C') && trans && c.past)) {
      add(on('GB096C') && c.feeling && X('O:' + c.S) || AGR(c.S), before || two);
    }
    if (trans && on('GB622drmc')) add(object(c), before);
    if (trans && on('GB149C') && c.S[0] === '3' && c.O[0] !== '3') add(X('INV'), false);
    if (on('GB177') && c.living) add(X('ANIM'), false);
    if ((!real || yes('GB551mC')) && G.length > 1 && !on('GB560drmcC') && c.gender && c.S === '3SG') add(AGR(c.gender), before); // genders that nothing beside the noun shows are seen on the verb
    return { ends, front };
  }
  // the ways a clause is denied: g's own marker, a word beside an ending (GB107 with GB299), a negative verb (GB298), "not" at an edge (GB137, GB138)
  function negation(v, c) {
    if (v.imp && on('GB139') && (real ? opt : X)('PROH')) return 'prohibit';
    const main = tab.NEG || type('NEG') !== 'none', verb = on('GB298') && (main ? opt : X)('NEGV');
    const word = on('GB107C') && on('GB299') && opt('NEGW');
    return pick('not', [main && !(verb && !real && off('GB107C') && off('GB299')) && ['', 'main'], word && ['with a word for ‘not’', 'word'], verb && ['with a negative verb', 'verb'],
      on('GB138') && has('not') && ['with ‘not’ at the start', 'first'], on('GB137') && has('not') && ['with ‘not’ at the end', 'last']]) || 'main';
  }
  function negativeVerb(v, c, K) { // it takes the endings, and the main verb goes without
    let w = { ipa: X('NEGV').ipa, gloss: 'NOT' }; const t = K && !tab[K] ? mk(K) : null; if (t) w = affix(w, isAffix(t.type) ? t : Object.assign({}, t, { type: 'suffix' }));
    const p = persons(c); if (p) for (const e of [...p.ends, ...p.front]) w = affix(w, e); return w;
  }

  // ---------- clauses ----------
  // how: { sub: inside another clause, gap: 'subj'|'obj' left out, drop: the subject is known }
  function sentence(cl, how = {}) {
    if (cl.frame && !opt(cl.evid === 'seen' ? 'SEEN' : 'TOLD')) return sentence(cl.frame, how); // no ending for it: "they say that …"
    if (cl.next) return joined(cl, how);
    if (cl.exist) return exists(cl);
    if (cl.have) return owns(cl, how);
    if (cl.pred && cl.pred.than) return compares(cl);
    if (cl.passive) return passive(cl, how);
    if (cl.causer) return causes(cl, how);
    if (cl.self) return reflexive(cl, how);
    if (cl.verb && cl.alone) return alone(cl, how);
    if (cl.dowhat) { const m = X('DOWHAT'); if (m) return simple(Object.assign({}, cl, { dowhat: 0, obj: null, given: { ipa: m.ipa, gloss: 'do.what' } }), how); return simple(Object.assign({}, cl, { dowhat: 0, verb: Object.assign({}, cl.verb, { key: 'do' }), obj: { head: 'what', adjs: [], wh: true, en: 'what' } }), how); }
    return simple(cl, how);
  }
  const isS = (cl, how) => how.gap !== 'subj' && !how.drop;

  function simple(cl, how) {
    let v = cl.verb; if (v && v.key === 'own' && v.en === 'have' && has('have')) v = Object.assign({}, v, { key: 'have' });
    let obj = how.gap === 'obj' ? null : cl.obj, obl = (cl.obl || []).slice(), add = (cl.add || []).slice();
    const s0 = cl.subj && who(cl.subj), trans = !!cl.obj || !!cl.comp, past = v && v.tense === 'past', order = orderOf(cl, how, trans);
    const c = { S: personOf(cl.subj) || how.S || '3SG', O: cl.obj && !cl.obj.wh ? personOf(cl.obj) : null, obj: cl.obj, past, gender: s0 ? genderOf(s0) : '', feeling: v && FEELING.has(v.key), living: s0 && /human|animal/.test(PERSON[s0] ? 'human' : Cx.kind(s0).kind), evid: cl.evid, add, ask: cl.ask, sub: how.sub };
    if (v && cl.ask === 'order') { v = Object.assign({}, v, { q: 1 }); c.ask = null; }
    // someone it is done for, something it is done with, a direction: marked on the verb instead of on the noun
    const own = []; // what the verb now takes as another object
    obl = obl.filter(o => {
      const k = o.rel === 'BEN' ? 'BEN' : o.rel === 'INS' ? 'INS' : null, m = k && opt(k); if (!m) return true;
      if (!pick(k, [['', false], [k === 'BEN' ? 'with ‘for someone’ marked on the verb' : 'with ‘with something’ marked on the verb', true]])) return true;
      add.push(k); own.push(...np(o.np, 'ACC')); return false;
    });
    if (v && on('GB108') && MOTION.test(v.key) && obl.some(o => o.rel === 'DAT' || o.rel === 'ABL')) add.push('DIR');
    // a noun taken into the verb (GB124); a verb said with "do" (GB123)
    let O = null, wide = false;
    if (v && obj && on('GB124') && !obj.det && !obj.poss && !obj.num && !PERSON[who(obj)] && !obj.wh && !obj.and && !obj.deriv && pick('incorporate', [['', false], ['with the noun taken into the verb', true]])) { v = Object.assign({}, v, { noun: W(who(obj)) }); obj = null; }
    if (v && !v.imp && on('GB123') && v.key !== 'do' && has('do') && !cl.light) wide = pick('light', [['', false], ['with ‘do’ as a helping verb', true]]);
    // an object left aside (GB556): the verb says so, and the object goes like "at"
    if (v && obj && !obj.wh && on('GB556m') && !how.sub && opt('ANTI') && pick('antipassive', [['', false], ['with the object in the background', true]])) { c.O = null; const a = X('ANTI'); if (isAffix(a.type)) add.push('ANTI'); else c.before = wordOf(a); obl.push({ rel: 'LOC', np: obj }); obj = null; }
    if (v && cl.imp) v = Object.assign({}, v, { imp: 1, bare: 1 });

    // case of subject and object
    const split = on('GB095C') && (!real || rule('GB095C')), erg = v && (trans && (split && past || (!real || rule('GB409')) && on('GB409')) || Cx.active(F) && !HAPPENS.has(v.key) && (!real || rule('GB408') || rule('GB409') || rule('GB888drmcC'))) && X('ERG');
    const apart = !real && on('GB026') || yes('GB026') || real && on('GB026') ? [cl.subj, obj].find(n => n && n.adjs && n.adjs.length && !n.rel) : null; let loose = null;
    if (apart && !how.sub && pick('apart', [['', false], ['with the adjective apart from its noun', true]])) loose = apart.adjs[0];
    const loosen = n => loose && n === apart ? Object.assign({}, n, { apart: loose }) : n;
    let S = isS(cl, how) && !cl.imp ? np(loosen(cl.subj), erg ? 'ERG' : null) : [];
    if (S.length && !cl.subj.wh && v && !how.sub && on('GB522C') && !cl.subj.and && !cl.subj.rel && pick('drop', [['', false], ['with the subject left out', true]])) S = [];
    O = np(loosen(obj), split && past ? null : 'ACC');

    let V;
    if (cl.given) { const p = persons(c), t = past ? mk('PAST') : null; let w = cl.given; if (t && isAffix(t.type)) w = affix(w, t); if (p) for (const e of [...p.ends, ...p.front]) w = affix(w, e); V = around([w], t && isWord(t.type) ? t : null); }
    else if (v && wide) { const d = vp(Object.assign({}, v, { key: 'do', again: 0 }), c); V = isOV(g.order) || /^S/.test(g.order) && isOV(g.order) ? [W(v.key), ...d] : [...d, W(v.key)]; }
    else V = v ? vp(v, c) : predicate(cl, c);
    if (c.before) V = [c.before, ...V];
    if (cl.linked) V = cl.linked(V); // what joins this clause to the next goes on the verb
    if (cl.imp && v.neg && CL.do && has('do')) V = [W('do'), ...V];
    else if (cl.imp && v.neg) { const m = (real ? opt : X)('PROH'); if (on('GB139') && m) V = [wordOf(m), ...V]; }
    if (cl.inf) O = second(cl, O);
    if (cl.comp) { const inner = complement(cl.comp, cl.subj, cl.link); if (inner.last) later.unshift(...inner.parts); else if (inner.first) front.push(...inner.parts); else O = [...O, ...inner.parts]; }

    const OBL = obl.flatMap(o => oblique(o, cl)); O = [...O, ...own];
    const adv = [...(cl.adv || []).map(a => W(a)), ...adverbs.splice(0)], ov = isOV(order);
    if (cl.sound) { const m = X('IDEO'); if (m) adv.push(wordOf(m)); }
    let parts;
    if (v || cl.given) {
      const slots = { S, O, V: ov ? [...OBL, ...adv, ...V] : V };
      const no = V.filter(x => x.neg), two = V.length > 1 && V[0].aux, said = V.filter(x => !x.neg), settled = CL.od && no.length && isSettled(obj), main = !how.sub && order === 'SVO';
      const S2 = cl.ask === 'order' ? [said[0], ...S] : [...S, said[0]], late = CL.h && two && main; let whole = false;
      if (late) { parts = [...S2, ...(settled ? [...O, ...no] : [...no, ...O]), ...adv, ...OBL, ...said.slice(1)]; whole = true; } // German "wird den Fisch nicht essen"
      else if (settled && main) parts = [...S2, ...said.slice(1), ...O, ...no]; // "esse den Fisch nicht"
      else if (cl.ask === 'order') parts = /^V/.test(order) ? [...S, ...slots.V, ...O] : V[0].neg ? [...slots.V, ...S, ...O] : [V[0], ...S, ...V.slice(1), ...O];
      else parts = [...order].flatMap(x => slots[x]);
      if (!ov && !whole) parts.push(...adv, ...OBL); // verb, object, the rest: 210 of 213 verb-object languages (WALS 84A)
    } else parts = copular(cl, S, V, OBL, adv, order, c);
    if (loose) parts = isOV(order) ? [...parts, adjective(loose, {}, true)] : [adjective(loose, {}, true), ...parts];
    if (v && v.neg && !cl.imp) { const h = pickNow('not'); if (h === 'first') parts = [W('not'), ...parts]; if (h === 'last') parts = [...parts, W('not')]; }
    if (cl.ask === 'v-not-v' && V.length) { const i = parts.indexOf(V[0]); parts = [...parts.slice(0, i + 1), Object.assign(W('not')), V[0], ...parts.slice(i + 1)]; }
    return parts;
  }
  const pickNow = k => pick(k);
  // "I want to eat the fish": the second verb as the dictionary has it, with its own object, after the first verb or before it. English "to" and its
  // like stand before it where real sentences have them (tools/infinitive.py)
  function second(cl, O) {
    const i = cl.inf, inner = sentence(Object.assign({}, i, { subj: null }, i.verb ? { verb: Object.assign({}, i.verb, { bare: 1, tense: 'present' }) } : { infin: 1 }), { sub: true, drop: 1, S: personOf(cl.subj) || undefined });
    const bare = !has('~J:to') || I && I.F.bareInf && cl.verb && I.F.bareInf.includes(cl.verb.key) || cl.verb && (cl.verb.can || cl.verb.must) && false, to = [...(i.how ? [W(i.how)] : []), ...(bare ? [] : [J('~J:to', 'to')])];
    return isOV(g.order) ? [...O, ...inner, ...to] : [...O, ...to, ...inner];
  }
  const isSettled = n => !!n && (n.det === 'def' || n.det === 'the' || !!n.poss || !!PERSON[who(n)]); // the fish, my fish, him
  // the order of subject, object and verb: the usual one, others that are allowed (GB131-133), another inside a clause (GB134), free order (GB136), "came the king" (GB130)
  // inside another clause: the second order WALS 81B gives (Dutch: SOV or SVO), else another that Grambank allows. A real language with
  // neither keeps its usual order: which one it has there isn't recorded
  function inside() {
    if (CL.s) return CL.s; // counted, or DiACL's
    if (g.cl && real) return g.order;
    const own = kindOf(g.order), two = (g.order2 || []).find(o => kindOf(o) !== own); if (two) return two;
    const k = Object.keys(KIND_ORDER).find(k => k !== own && F.raw(k) === '1'); if (k) return KIND_ORDER[k];
    return real && !rule('GB134') ? g.order : isOV(g.order) ? 'SVO' : 'SOV';
  }
  function orderOf(cl, how, trans) {
    if (cl.ask === 'order') return g.order;
    if (how.sub) return CL.s || (off('GB134') ? inside() : g.order);
    if (!cl.verb) return g.order;
    if (!trans) { const o = rule('GB130e') ? (F.get('GB130e') === '2' ? 'VSO' : /^V/.test(g.order) ? 'SVO' : null) : null; return o ? (isOV(g.order) && o !== 'VSO' ? 'SOV' : o) : g.order; }
    const own = kindOf(g.order), more = Object.keys(KIND_ORDER).filter(k => k !== own && F.raw(k) === '1' && KIND_ORDER[k] !== CL.s); // an order that is used inside clauses isn't one of the main clause
    return pick('order', [['', g.order], ...more.map(k => [`with the verb ${{ GB131: 'first', GB132: 'in the middle', GB133C: 'last' }[k]}`, KIND_ORDER[k]]), off('GB136') && [g.order.startsWith('O') ? 'with the object last' : 'with the object first', g.order.startsWith('O') ? g.order.slice(1) + 'O' : 'O' + g.order.replace('O', '')]]);
  }
  function oblique(o, cl) {
    if (o.time) return np(o.np); if (!o.np) { const k = AT[o.en], m = k && has(k) ? W(k, o.en) : o.rel && mk(o.rel === 'BEN' ? 'DAT' : o.rel), f = m && m.type ? isWord(m.type) ? wordOf(m) : null : m; if (f) return [f]; } if (!o.np) return [o.adp ? W(o.adp, o.adpEn) : miss(o.adpEn || o.en || TO[o.rel] || o.rel)];
    if (o.en && o.rel && real && (has(AT[o.en]) || /^(on|onto|by)$/.test(o.en) && o.rel === 'LOC') && !(o.np.head && /^(day|night|morning|evening|noon|week|month|year|summer|winter|spring|autumn|time|hour)$/.test(o.np.head)) && !(o.rel === 'DAT')) o = { adp: AT[o.en], adpEn: o.en, np: o.np };
    if (o.en && o.rel) o = Object.assign({}, o, { np: Object.assign({}, o.np, { by: o.en }) });
    // "to the river" isn't "to the man" everywhere: a direction takes its own word or case where the language has one
    if (o.rel === 'DAT' && cl.verb && MOTION.test(cl.verb.key) && I && has('~ALL') && !tab.ALL && real) {
      const side = g.adp === 'post' ? 'post' : 'pre', m = { c: g.gov && g.gov.ALL || 'NOM', n: o.np && o.np.pl ? 'PL' : 'SG', g: o.np && genderOf(who(o.np)) || undefined, d: 'D' }, a = { ipa: I.word('ALL', m), gloss: 'to' };
      const n = np(o.np, null, g.gov && g.gov.ALL && tab[g.gov.ALL] ? g.gov.ALL : null); return side === 'post' ? [...n, a] : [a, ...n];
    }
    if (o.rel === 'DAT' && (!real || rule('GB105')) && on('GB105') && cl.verb && !MOTION.test(cl.verb.key) && pick('recipient', [['', false], ['with the recipient like an object', true]])) return np(o.np, 'ACC');
    // who did it: the language's own word or case for that, never its "from" (an invented language has no other)
    if (o.rel === 'BY' && real) { const c = I && I.F.doer; if (c && ownCase(c)) return np(o.np, null, c); if (!has('~J:agent')) return g.adp === 'post' ? [...np(o.np), miss('by')] : [miss('by'), ...np(o.np)]; o = { adp: '~J:agent', adpEn: 'by', np: o.np }; }
    if (o.rel) return np(o.np, { BEN: 'DAT', INS: 'COM', BY: !real && X('ERG') ? 'ERG' : 'ABL' }[o.rel] || o.rel);
    if (off('GB563m') && (!real || rule('GB563m')) && has(PLACE[o.adp])) return np({ head: PLACE[o.adp], adjs: [], poss: o.np, en: o.adpEn }, 'LOC');
    const gov = g.gov && o.adp && (g.gov[o.adp] || g.gov[o.adp.slice(1)]), p = W(o.adp, o.adpEn), n = objective(gov || g.adp === 'post' && (o.adp === '~J:agent' || type('ACC') !== 'none') ? null : o.np, np(o.np, null, gov && (ownCase(gov) || PERSON[who(o.np)]) ? gov : null)), both = on('GB074c') && on('GB075c'), after = g.adp === 'post';
    return (both ? pick('adposition', [['', after], [`with ‘${o.adpEn}’ ${after ? 'before' : 'after'} the noun`, !after]]) : after) ? [...n, p] : [p, ...n];
  }

  // "the woman is strong", "he is a king", "the dog is in the house"
  function predicate(cl, c) {
    if (!cl.pred) return [];
    if ('head' in cl.pred) return np(cl.pred);
    const S0 = cl.subj, pmod = { c: 'NOM', n: S0 && (S0.pl || /PL/.test(c.S)) ? 'PL' : 'SG', g: c.gender || undefined, d: 'I', pred: 1 };
    let out = (cl.pred.adjs || []).flatMap(a => qualities(a, pmod)); if (cl.pred.measure) out = [...np(cl.pred.measure), ...out]; if (cl.pred.and && out.length > 1) out.splice(out.length - 1, 0, conjunction() || miss('and'));
    if (verbal(cl)) { // GB068: the quality is said like a verb
      const T = cl.copulaTense || {}, K = T.tense === 'past' ? 'PAST' : T.tense === 'future' ? 'FUT' : null, t = K && !tab[K] ? mk(K) : null;
      out = out.map(w => { if (t && isAffix(t.type)) w = affix(w, t); else if (!K) w = affix(w, X('PRS')); const p = persons(c); if (p) for (const e of [...p.ends, ...p.front]) w = affix(w, e); return w; }); if (t && isWord(t.type)) out = around(out, t);
    }
    return out;
  }
  const verbal = cl => cl.pred && !('head' in cl.pred) && (real ? yes('GB068') : on('GB068'));
  function copular(cl, S, V, obl, adv, order, c) {
    const ov = isOV(order), T = cl.copulaTense || {}, deg = cl.pred && cl.pred.adjs && !('head' in cl.pred) ? adv.filter(a => a.gloss === 'very' || a.gloss === 'how').map(a => a.gloss === 'how' ? Object.assign({}, a, { wh: 1 }) : a) : [], before = g.degree == null ? g.adj === 'AN' : g.degree; // "very strong"
    if (deg.length) V = before || deg[0].wh ? [...deg, ...V.map(x => deg[0].wh ? Object.assign({}, x, { wh: 1 }) : x)] : [...V, ...deg];
    if (cl.inf) obl = second(cl, obl); const rest = [...adv.filter(a => !(a.gloss === 'very' || a.gloss === 'how') || !deg.length), ...obl], where = !cl.pred && cl.obl && cl.obl.length && !(cl.adv || []).length, past0 = T.tense === 'past' && real, fut0 = T.tense === 'future' && tab.FUT, verb = { t: past0 ? 'PST' : fut0 ? 'FUT' : 'PRS', p: tab.PERS && I ? c.S[0] : '3', n: tab.PERS && I ? c.S.slice(1) : 'SG', g: c.gender || undefined };
    let cop = [];
    if (where && on('GB127') && cl.subj && has(Cx.posture(who(cl.subj)))) cop = vp({ key: Cx.posture(who(cl.subj)), tense: T.tense || 'present' }, c); // "the tree stands by the river"
    else if (!verbal(cl)) {
      const isW = has('~COP') && !(rule('GB117') && off('GB117')) && (I ? (past0 && I.F.m && I.F.m.COP && I.F.m.COP[2] == null ? null : I.word('COP', verb, true)) || (past0 || fut0) && (gaps.add(past0 ? 'PAST' : 'FUT'), I.word('COP', Object.assign({}, verb, { t: 'PRS' }), true)) : strip(words['~COP'][0])); if (isW) cop = [{ ipa: isW, gloss: past0 && I && I.word('COP', verb, true) ? 'be-PAST' : 'be', key: '~COP' }];
      else if (g.nf && g.nf.COP) gaps.add('COP');
      const K = T.tense === 'past' ? 'PAST' : T.tense === 'future' ? 'FUT' : null, t = K && !tab[K] && !real ? mk(K) : null; if (t) cop = cop.length && isAffix(t.type) ? [affix(cop[0], t)] : [...cop, wordOf(t)];
    }
    if (cl.infin) cop = [W('be')]; // "to be strong"
    if (T.neg) cop = denied(cop);
    return /^V/.test(order) ? [...cop, ...V, ...S, ...rest] : ov ? [...S, ...rest, ...V, ...cop] : [...S, ...cop, ...V, ...rest];
  }
  // "to be" as this subject has it
  function is(n, tense) { const p = personOf(n) || '3SG', t = tense === 'past' && tab.PAST ? 'PST' : 'PRS'; return { ipa: I && I.word('COP', { t, p: tab.PERS ? p[0] : '3', n: tab.PERS ? p.slice(1) : 'SG' }, true) || strip(words['~COP'][0]), gloss: t === 'PST' && I && I.word('COP', { t, p: tab.PERS ? p[0] : '3', n: tab.PERS ? p.slice(1) : 'SG' }, true) ? 'be-PAST' : 'be', key: '~COP' }; }
  // "is not": the verb's "not", or a word of its own (GB140)
  function denied(cop) { const m = X('NEGC'), n = m ? { ipa: m.ipa, gloss: 'is.not' } : has('~NEG') ? { ipa: strip(words['~NEG'][0]), gloss: 'NEG' } : W('not'); return m ? [n] : g.negAfter || CL.np === 'post' ? [...cop, n] : [n, ...cop]; }

  // "there is water in the river"
  function exists(cl) {
    const S = np(cl.subj), obl = (cl.obl || []).flatMap(o => oblique(o, cl)), adv = (cl.adv || []).map(a => W(a)), T = cl.copulaTense || {}, cop = has('~COP') && !(rule('GB117') && off('GB117')), there = real && cop && has('~J:there'), own = real && !there && has('~J:exist');
    const m = there || own ? null : cop && real ? opt('EXIST') : X('EXIST');
    let be = own ? [{ ipa: strip(words['~J:exist'][0]), gloss: 'exist', key: '~J:exist' }] : m ? [{ ipa: m.ipa, gloss: 'exist', key: m.key }] : cop ? [is(cl.subj, T.tense)] : []; if ((own || m) && T.tense === 'past' && real) gaps.add('PAST');
    if (!real && cl.obl && cl.obl.length && on('GB127') && has(Cx.posture(who(cl.subj)))) be = [W(Cx.posture(who(cl.subj)))];
    if (T.neg) be = denied(be);
    if (there) be = [{ ipa: strip(words['~J:there'][0]), gloss: 'there', key: '~J:there' }, ...be]; // Danish "der er"
    if (!be.length && real) be = [miss('there is')];
    const last = cl.inf ? second(cl, []) : [];
    return isOV(g.order) ? [...obl, ...adv, ...S, ...last, ...be] : [...be, ...S, ...adv, ...obl, ...last];
  }
  // "the woman has a dog": GB250 to GB256
  function owns(cl, how = {}) {
    if (how.sub || how.gap || how.drop) { const T = cl.copulaTense || {}; return simple(Object.assign({}, cl, { have: 0, copulaTense: null, verb: { key: has('have') ? 'have' : 'own', en: 'have', tense: T.tense || 'present', neg: !!T.neg }, light: 1 }), how); }
    const past = cl.copulaTense && cl.copulaTense.tense || 'present', neg = !!(cl.copulaTense && cl.copulaTense.neg), verb = has('have') ? 'have' : has('own') ? 'own' : null;
    const way = pick('have', [on('GB250') && verb && ['', 'verb'], on('GB252c') && ['as ‘at her is …’', 'LOC'], on('GB253c') && ['as ‘to her is …’', 'DAT'], on('GB254c') && ['as ‘her … exists’', 'GEN'], on('GB256') && ['as ‘she is with …’', 'COM'],
      !['GB250', 'GB252c', 'GB253c', 'GB254c', 'GB256'].some(on) && [on('GB251m') ? 'as ‘at her is …’' : '', known('GB250') ? on('GB251m') ? 'LOC' : 'bare' : 'verb']]);
    const it = np(cl.obj), m = way === 'verb' ? null : has('~COP') && real ? opt('EXIST') : X('EXIST'), be = m ? [{ ipa: m.ipa, gloss: 'exist', key: m.key }] : has('~COP') ? [is(cl.obj, past)] : [], said = neg ? denied(be) : be;
    if (way === 'verb') return simple(Object.assign({}, cl, { have: 0, copulaTense: null, verb: { key: verb || 'have', en: 'have', tense: past, neg }, light: 1 }), {});
    it.push(...(cl.obl || []).flatMap(o => oblique(o, cl)), ...(cl.adv || []).map(a => W(a)));
    if (way === 'GEN') { const both = np(Object.assign({}, cl.obj, { det: null, poss: cl.subj })); return isOV(g.order) ? [...both, ...said] : [...said, ...both]; }
    if (way === 'COM') return isOV(g.order) ? [...np(cl.subj), ...np(cl.obj, 'COM'), ...said] : [...np(cl.subj), ...said, ...np(cl.obj, 'COM')];
    const s = np(cl.subj, way === 'bare' ? null : way); return isOV(g.order) ? [...s, ...it, ...said] : [...s, ...said, ...it];
  }
  // "the wolf is bigger than the dog": GB265 (surpass), GB273 (its own "than"), GB900 ("from", or two clauses), GB800 ("more")
  function compares(cl) { const more = [...(cl.adv || []).filter(a => a !== 'very').map(a => W(a)), ...(cl.obl || []).flatMap(o => oblique(o, cl))], out = comparing(cl); return more.length ? isOV(g.order) ? [...more, ...out] : [...out, ...more] : out; }
  function comparing(cl) {
    const a = cl.pred.adjs[0], S0 = cl.subj, more = opt('MORE'), eo = F.get('GB900EO') || '', mod = { c: 'NOM', n: S0.pl ? 'PL' : 'SG', g: genderOf(who(S0)) || undefined, pred: 1, d: 'I' };
    const way = pick('than', [on('GB273') && opt('THAN') && ['', 'than'], /locational/.test(eo) && ['as ‘big from the dog’', 'from'], /conjoined/.test(eo) && ['as ‘the wolf is big, the dog is not’', 'two'], on('GB265') && has('surpass') && !(real && on('GB273')) && ['as ‘big, surpassing the dog’', 'pass'], ['', 'plain']].filter((x, i, l) => x && (x[1] !== 'plain' || !l.slice(0, i).some(Boolean))));
    const own = I && I.more(typeof a === 'string' ? a : ''); let adj = [own ? { ipa: own, gloss: a + '-er', key: a } : adjective(a, mod)]; if (own) ; else if (more) adj = isAffix(more.type) ? [affix(adj[0], more)] : around(adj, more); else if (real) adj = [W('more'), ...adj];
    const S = np(S0), T = cl.pred.than, isW = has('~COP') && !verbal(cl) ? [is(S0)] : [], ov = isOV(g.order), join = (x, y) => ov ? [...S, ...x, ...y, ...isW] : [...S, ...isW, ...y, ...x];
    if (way === 'two') return [...S, ...adj, ...np(T), ...(has(OPPOSITE[a]) ? [adjective(OPPOSITE[a], Object.assign({}, mod, { g: genderOf(who(T)) || undefined }))] : [W('not'), ...adj])];
    if (way === 'pass') return ov ? [...S, ...np(T, 'ACC'), W('surpass'), ...adj] : [...S, ...adj, W('surpass'), ...np(T, 'ACC')];
    if (way === 'from') return join(np(T, 'ABL'), adj);
    const m = way === 'than' ? X('THAN') : { type: g.adp === 'post' ? 'post' : 'pre', part: J('~J:than', 'than') }, t = objective(T, np(T)), wordOf = m => m.part || { ipa: m.ipa, gloss: m.k, key: m.key }; return join(m ? m.type === 'post' ? [...t, wordOf(m)] : [wordOf(m), ...t] : t, adj);
  }

  // ---------- who does what to whom ----------
  function passive(cl, how) {
    const w = opt('PASSW'), end = w ? opt('PASS') : X('PASS');
    if (cl.by && off('GB304c') && !real) return simple(Object.assign({}, cl, { passive: 0, by: null, subj: cl.by, obj: cl.subj }), how); // the doer can't be named beside a passive, so it is the subject
    const way = pick('passive', [end && ['', 'end'], w && [end ? 'with a passive word' : '', 'word'], !end && !w && ['', on('GB555m') || real && !known('GB555m') ? 'bare' : 'active']]);
    if (real && !end && !w) gaps.add('PASS'); // never "the fish ate" without saying so
    if (way === 'active') return simple({ obl: cl.obl, adv: cl.adv, inf: cl.inf, subj: cl.by || { head: has('they') ? 'they' : 'person', adjs: [], en: 'they' }, verb: cl.verb, obj: cl.subj, evid: cl.evid }, how); // no passive: someone did it
    if (real && !end && !w) return simple(Object.assign({}, cl, { passive: 0, by: null, obl: (cl.obl || []).concat(cl.by ? [{ rel: 'BY', np: cl.by }] : []), linked: V => [miss('was'), ...V] }), how); // "was" is shown as missing
    const obl = (cl.obl || []).concat(cl.by && on('GB304c') ? [{ rel: 'BY', np: cl.by }] : []), out = simple(Object.assign({}, cl, { passive: 0, by: null, obl, add: way === 'end' ? ['PASS'] : [], linked: way === 'word' ? V => [wordOf(w), ...V] : cl.linked }), how);
    return out;
  }
  // (GB555 with neither GB147 nor GB302: 5% of families have a passive that only its missing doer shows)
  // "the bone broke": nothing on the verb (GB401), or a marker that says no one is named
  function alone(cl, how) {
    if (real ? on('GB401') || !known('GB401') : on('GB401')) return simple(cl, how);
    const k = opt('REFX') ? 'REFX' : opt('PASS') ? 'PASS' : null; if (real && !k) X('REFX'); if (k) return simple(Object.assign({}, cl, { alone: 0, add: [k] }), how);
    if (real) return simple(cl, how); // nothing recorded
    return simple(Object.assign({}, cl, { alone: 0, linked: V => isOV(g.order) ? [...V, W('become')] : [W('become'), ...V] }), how);
  }
  // "the king made the child go": GB155 (ending), GB156 ("say"), or "make"
  function causes(cl, how) {
    const end = on('GB113') && !cl.letting && opt('CAUS'), go = Object.assign({}, cl.verb), t = go.tense;
    const way = pick('cause', [end && ['', 'end'], !end && ['', 'make'], on('GB156') && has('say') && ['with ‘say’', 'say']]);
    if (way === 'end') return simple({ subj: cl.causer, verb: go, obj: cl.subj, obl: cl.obl, add: ['CAUS'] }, how);
    const inner = simple({ subj: cl.subj, verb: Object.assign(go, { bare: 1, tense: 'present', neg: false }), obl: cl.obl, obj: cl.obj }, { sub: false, plain: 1 }), S = np(cl.causer), V = vp({ key: way === 'say' ? 'say' : cl.letting ? 'let' : 'make', tense: t, neg: cl.verb.neg }, { S: personOf(cl.causer), O: null, past: t === 'past', gender: '' });
    return isOV(g.order) ? [...S, ...inner, ...V] : /^V/.test(g.order) ? [...V, ...S, ...inner] : [...S, ...V, ...inner];
  }
  // "she saw herself", "they saw each other": a word (GB853), an ending (GB852), or none of its own (GB850)
  function reflexive(cl, how) {
    const mutual = cl.self !== 'self', w = opt('REFL'), e = opt('REFX'), any = mutual || on('GB850drm') || !known('GB850drm');
    const way = any ? pick('self', [w && ['', 'word'], e && [w ? 'marked on the verb' : '', 'end'], !w && !e && ['', 'none']]) : 'none';
    if (way === 'end') return simple(Object.assign({}, cl, { self: 0, obj: null, add: ['REFX'] }), how);
    if (way === 'word') { const V = simple(Object.assign({}, cl, { self: 0, obj: { head: 'SELF', adjs: [], en: 'self', given: 1 } }), how); return V.map(p => p.missing === 'self' ? { ipa: w.ipa, gloss: 'self' } : p.gloss && /^SELF/.test(p.gloss) ? Object.assign({}, p, { ipa: w.ipa, gloss: 'self', missing: undefined }) : p); }
    if (real) return simple(Object.assign({}, cl, { self: 0, obj: { head: mutual || has('~J:self') || !has('self') ? mutual ? '~J:eachother' : '~J:self' : 'self', adjs: [], en: mutual ? 'each other' : 'self' } }), how); if (any && !mutual) return simple(Object.assign({}, cl, { self: 0, obj: { head: has('self') ? 'self' : 'body', adjs: [], en: 'self' } }), how);
    return simple(Object.assign({}, cl, { self: 0, obj: { head: mutual ? 'other' : 'he', adjs: [], en: mutual ? 'other' : 'her' } }), how);
  }

  // ---------- several clauses ----------
  // "I know that the wolf came": GB510 and where "that" stands (GB421, GB422), and where the clause stands (GB135)
  // "what happened", "where he lives": the question word first inside the clause too, where the language has it first
  const fronted = parts => { if (g.wh !== 'front') return parts; const q = parts.filter(p => p.wh || WH.includes(p.gloss.split('-')[0]) && p.gloss !== 'when'); return q.length ? [...q, ...parts.filter(p => !q.includes(p))] : parts; };
  function complement(cl, subj, link) {
    const m = link === 'if' ? null : opt('THAT'), pre = on('GB421c'), post = on('GB422c'); let parts = sentence(Object.assign({}, cl, { subj: cl.subj && cl.subj.head === 'he' && subj ? Object.assign({}, cl.subj, { coref: 1 }) : cl.subj }), { sub: true }); if (!link) parts = fronted(parts);
    if (m) { const t = pre && post ? pick('that', [['', 'pre'], ['with ‘that’ at the end', 'post']]) : post ? 'post' : 'pre'; parts = t === 'pre' ? [wordOf(m), ...parts] : [...parts, wordOf(m)]; }
    else if (link) { const w = link === 'if' ? W('if') : J('~J:that', 'that'); parts = post && !pre ? [...parts, w] : [w, ...parts]; }
    const away = off('GB135'), ov = isOV(g.order); return { parts, last: away && ov, first: away && !ov };
  }
  // "the man came and ate the fish", "the dog slept while the man ate"
  function joined(cl, how = {}) {
    const { link, clause: b } = cl.next, same = !b.subj && !b.exist && !b.imp, a = Object.assign({}, cl, { next: null }), S = personOf(cl.subj), marks = [], level = /^(and|but|or)$/.test(link), now = link === 'and' || link === 'while';
    if (now && on('GB151') && X('SAME')) marks.push(X(same ? 'SAME' : 'DIFF'));
    if (now && on('GB152') && X('WHILE')) marks.push(X(link === 'while' ? 'WHILE' : 'AFTER'));
    const mark = more => V => { const i = V.length - 1; return V.map((w, k) => k === i ? [...more, ...marks].filter(Boolean).reduce(affix, w) : w); };
    const word = link === 'and' ? conjunction() || has('then') && W('then') || (real ? miss('and') : null) : link === 'while' && on('GB152') ? null : W(LINKS[link], link);
    const subj = same ? Object.assign({}, b, { subj: a.subj }) : b, plain = !a.exist && !a.have && !a.passive && !a.causer && !a.self && !(a.pred && a.pred.than) && !b.next;
    // "if", "because", "when": a clause inside the other. The word stands first in it, or last (WALS 94A); where it is last, the clause comes before the main one
    if (!level && word) {
      const last = CL.sb ? CL.sb === 'post' : !real && isOV(g.order) && g.adp === 'post', inner = sentence(subj, { sub: true }), main = sentence(a, how);
      const sub = last ? [...inner, word] : [word, ...inner]; return last ? [...sub, ...main] : [...main, ...sub];
    }
    const chain = now && plain && on('GB150') && opt('CHAIN'), serial = same && link === 'and' && on('GB118'), glued = plain && same && link === 'and' && on('GB122') && !a.obj && a.verb && b.verb;
    const way = pick('join', [['', 'and'], chain && ['with the first verb marked as not the last', 'chain'], serial && ['with one verb after the other', 'serial'], glued && ['with the two verbs as one word', 'glued']]);
    if (way === 'glued') { const one = W(a.verb.key); return simple(Object.assign({}, b, { subj: a.subj, obl: (a.obl || []).concat(b.obl || []), verb: Object.assign({}, b.verb, { noun: one }) }), {}); }
    const first = sentence(Object.assign({}, a, { linked: mark(way === 'chain' ? [chain] : []) }), how), then = sentence(subj, { drop: same, S: same ? S : undefined });
    return way === 'and' && word ? [...first, word, ...then] : [...first, ...then];
  }

  // ---------- the whole sentence ----------
  let cl = cl0, asked = null;
  if (cl.q === 'yn') { asked = asking(cl); if (asked.ask) cl = Object.assign({}, cl, { ask: asked.ask }); }
  if (cl.q === 'wh' && CL.q && cl.verb && g.wh === 'front' && cl.subj && !cl.subj.wh) cl = Object.assign({}, cl, { ask: 'order' }); // "what did the man see"
  let parts = [...sentence(cl)]; parts = [...front, ...parts, ...later];
  // question words to the front
  if (cl.q === 'wh' && g.wh === 'front') {
    const hit = p => WH.includes(p.gloss.split('-')[0]), ov = isOV(g.order), group = parts.some(p => p.wh) ? parts.filter(p => p.wh) : parts.filter(hit).slice(0, 1), i = parts.indexOf(group[0]);
    if (i >= 0) parts = [...group, ...parts.filter(p => !group.includes(p))];
    if (!cl.verb && i >= 0 && !ov) { const n = group.length, c = parts.findIndex(p => /^be(-|$)/.test(p.gloss)); if (c > n) parts = [...parts.slice(0, n), parts[c], ...parts.slice(n, c), ...parts.slice(c + 1)]; }
  }
  if (cl.q === 'yn' && CL.q && !cl.verb && !cl.have && !isOV(g.order)) { const i = parts.findIndex(p => /^be(-|$)|^exist$/.test(p.gloss)); if (i > 0) parts = [parts[i], ...parts.slice(0, i), ...parts.slice(i + 1)]; } // "is the water cold"
  if (asked && asked.q) { const m = asked.q; if (m.type === 'mid') { parts = [parts[0], wordOf(m), ...parts.slice(1)]; } else parts = m.type === 'pre' ? [wordOf(m), ...parts] : [...parts, wordOf(m)]; }
  if (asked && asked.rise) parts = [...parts, { ipa: '↗', gloss: 'rise' }];
  return parts.filter(p => p && (p.ipa || p.missing));

  // yes/no questions: a particle first, last or second (GB262-264), an ending (GB286, GB285, GB291), the voice alone (GB257), order (GB260), "see not see" (GB297)
  function asking(cl) {
    const m = mk('Q'), own = m ? m.type : null, at = (t, says) => m && own !== t && [says, { q: Object.assign({}, m, { type: t }) }], qv = m ? opt('QV') : X('QV');
    const main = [m && ['', { q: m }]], v = !!cl.verb || !!cl.have;
    const o = [...main, on('GB262c') && at('pre', 'with the question word first'), on('GB263c') && at('post', 'with the question word last'), on('GB264c') && at('mid', 'with the question word after the first word'),
      v && qv && on('GB286c') && ['with a question ending on the verb', { ask: 'end' }], v && qv && m && on('GB285cc') && ['with a question word and an ending', { ask: 'end', q: m }], v && on('GB291c') && ['by tone', { ask: 'tone' }],
      on('GB257') && ['by the voice alone', { rise: 1 }], v && on('GB260') && ['with the words in another order', { ask: 'order' }], v && on('GB297') && has('not') && ['as ‘hear not hear’', { ask: 'v-not-v' }]].filter(Boolean);
    if (CL.q && v) o.unshift(['', { ask: 'order' }]); // Danish "hørte du"
    else if (real && !m) o.unshift(['', {}]);
    return o.length ? pick('ask', o) : {};
  }
}

// Every way to say it: the first choice everywhere, then each other choice on its own.
function realize(cl, words, g, I, only) { // only: just the usual way to say it
  const gaps = new Set(), run = plan => {
    const first = !Object.keys(plan).length, seen = new Map(), pick = (key, options) => { if (!options) return (seen.get(key) || {}).now; const o = options.filter(Boolean), i = Math.min(plan[key] || 0, o.length - 1); if (!seen.has(key)) seen.set(key, { n: o.length, how: o.map(x => x[0]), now: o.length ? o[i][1] : undefined }); return o.length ? o[i][1] : undefined; };
    const parts = build(cl, words, g, I, pick, first ? gaps : new Set()); return { ipa: parts.map(p => p.ipa || `⟨${p.missing}⟩`).join(' '), parts, seen };
  };
  const main = run({}), also = [], said = new Set([main.ipa]); if (only) return { ipa: main.ipa, parts: main.parts, gaps: [...gaps], also };
  for (const [key, { n, how }] of main.seen) for (let i = 1; i < n; i++) { const r = run({ [key]: i }); if (said.has(r.ipa)) continue; said.add(r.ipa); also.push({ ipa: r.ipa, parts: r.parts, how: how[i] }); }
  return { ipa: main.ipa, parts: main.parts, gaps: [...gaps], also };
}

const Rz = { realize };
if (typeof module !== 'undefined') module.exports = Rz; else window.PaniniRealize = Rz;
