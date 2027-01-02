// Panini — meanings and starting languages.
//
// How easily each field's words are borrowed (`borrow`) is filled in by src/engine.js: the mean of its meanings in the
// World Loanword Database (Haspelmath & Tadmor 2009).

const FIELDS = {
  grammar:   { label: 'Pronouns and function words' },
  number:    { label: 'Numbers' },
  body:      { label: 'Body' },
  kin:       { label: 'People and kin' },
  nature:    { label: 'Nature' },
  animal:    { label: 'Animals' },
  quality:   { label: 'Qualities' },
  action:    { label: 'Actions' },
  material:  { label: 'Farming and household' },
  society:   { label: 'Society and belief' },
  culture:   { label: 'Trade, technology, institutions' },
  // fields added with the NorthEuraLex meanings
  mind:      { label: 'Thought, feeling and speech' },
  abstract:  { label: 'Shapes, places and amounts' },
  time:      { label: 'Time' },
  function:  { label: 'Adverbs, prepositions and conjunctions' },
};

// gloss: [field]
// The hand-made core list. The full list (MEANINGS, below) adds every NorthEuraLex concept.
const BASE_MEANINGS = {
  I: ['grammar'], you: ['grammar'], we: ['grammar'], who: ['grammar'], what: ['grammar'], not: ['grammar'], all: ['grammar'],
  one: ['number'], two: ['number'], three: ['number'], four: ['number'], five: ['number'], six: ['number'], seven: ['number'], eight: ['number'], nine: ['number'], ten: ['number'], hundred: ['number'],
  head: ['body'], ear: ['body'], eye: ['body'], nose: ['body'], mouth: ['body'], tooth: ['body'], tongue: ['body'], foot: ['body'], knee: ['body'], hand: ['body'], heart: ['body'], liver: ['body'], blood: ['body'], bone: ['body'], skin: ['body'], meat: ['body'], horn: ['body'], tear: ['body'],
  father: ['kin'], mother: ['kin'], brother: ['kin'], sister: ['kin'], daughter: ['kin'], son: ['kin'], man: ['kin'], woman: ['kin'], person: ['kin'], child: ['kin'], guest: ['kin'],
  sun: ['nature'], moon: ['nature'], month: ['nature'], star: ['nature'], water: ['nature'], stone: ['nature'], earth: ['nature'], cloud: ['nature'], smoke: ['nature'], fire: ['nature'], night: ['nature'], sky: ['nature'], snow: ['nature'], year: ['nature'], winter: ['nature'], spring: ['nature'], tree: ['nature'], seed: ['nature'], root: ['nature'], path: ['nature'],
  dog: ['animal'], bird: ['animal'], cow: ['animal'], sheep: ['animal'], horse: ['animal'], pig: ['animal'], wolf: ['animal'], bear: ['animal'], mouse: ['animal'], goose: ['animal'], fish: ['animal'], egg: ['animal'],
  big: ['quality'], long: ['quality'], new: ['quality'], full: ['quality'], good: ['quality'], red: ['quality'], white: ['quality'], warm: ['quality'],
  drink: ['action'], eat: ['action'], see: ['action'], hear: ['action'], know: ['action'], sleep: ['action'], die: ['action'], kill: ['action'], swim: ['action'], fly: ['action'], go: ['action'], come: ['action'], lie: ['action'], sit: ['action'], stand: ['action'], give: ['action'], say: ['action'], carry: ['action'], love: ['action'], live: ['action'], blow: ['action'], flow: ['action'],
  honey: ['material'], grain: ['material'], yoke: ['material'], wheel: ['material'], plow: ['material'], field: ['material'], wool: ['material'], salt: ['material'], boat: ['material'], house: ['material'], door: ['material'], village: ['material'], wealth: ['society'],
  word: ['society'], spirit: ['society'], mind: ['society'], king: ['society'], god: ['society'],
  iron: ['culture'], gold: ['culture'], silver: ['culture'], wine: ['culture'], oil: ['culture'], bread: ['culture'], cheese: ['culture'], law: ['culture'], war: ['culture'], city: ['culture'], book: ['culture'], write: ['culture'], money: ['culture'], priest: ['culture'], temple: ['culture'], wall: ['culture'], market: ['culture'], soldier: ['culture'], school: ['culture'], garden: ['culture'],
};

// Compounds the language may coin: target = [part1, part2]
const COMPOUNDS = {
  tear: ['eye', 'water'], king: ['big', 'man'], hundred: ['ten', 'ten'], village: ['house', 'all'],
  smoke: ['fire', 'spirit'], guest: ['new', 'man'], egg: ['bird', 'stone'], moon: ['night', 'sun'],
  star: ['night', 'eye'], boat: ['water', 'house'], spring: ['new', 'year'], child: ['new', 'person'],
  temple: ['god', 'house'], priest: ['god', 'man'], city: ['big', 'village'], wall: ['stone', 'path'],
  school: ['book', 'house'], market: ['money', 'field'], soldier: ['war', 'man'], garden: ['tree', 'field'],
  book: ['word', 'wood'], law: ['king', 'word'], money: ['white', 'stone'], cheese: ['cow', 'stone'],
};

// ---------- Starting languages (IPA) ----------
// PIE: simplified reconstructions (stems and citation forms, not full paradigms), after
// standard handbooks (Fortson, Ringe, Beekes). h₁ h₂ h₃ are laryngeals, ḱ ǵ palatovelars,
// acute = accent, ring below = syllabic resonant. Meanings with no secure reconstruction
// (and most cultural vocabulary) are left out on purpose.
const PIE = `I = h₁eǵóh₂
you = túh₂
we = wéj
who = kʷís
what = kʷíd
not = né
all = sólwos
one = ójnos
two = dwóh₁
three = tréjes
four = kʷetwóres
five = pénkʷe
six = swéḱs
seven = septḿ̥
eight = oḱtṓw
nine = h₁néwn̥
ten = déḱm̥
hundred = ḱm̥tóm
head = ḱŕ̥h₂sn̥
ear = h₂ówss
eye = h₃ókʷs
nose = néh₂s
mouth = h₁óh₁s
tooth = h₃dónts
tongue = dn̥ǵʰwéh₂s
foot = pṓds
knee = ǵónu
hand = ǵʰésr̥
heart = ḱḗr
liver = jékʷr̥
blood = h₁ésh₂r̥
bone = h₃ésth₁
meat = mḗms
horn = ḱérh₂s
tear = dáḱru
father = ph₂tḗr
mother = méh₂tēr
brother = bʰréh₂tēr
sister = swésōr
daughter = dʰugh₂tḗr
son = suh₁nús
man = wih₁rós
woman = gʷénh₂
person = dʰǵʰémō
guest = gʰóstis
sun = séh₂wl̥
moon = méh₁n̥s
star = h₂stḗr
water = wódr̥
stone = h₂éḱmō
earth = dʰéǵʰōm
cloud = nébʰos
smoke = dʰuh₂mós
fire = péh₂wr̥
night = nókʷts
sky = djḗws
snow = snójgʷʰs
year = jéh₁r̥
winter = ǵʰéjōm
spring = wésr̥
tree = dóru
seed = séh₁mn̥
root = wréh₂ds
path = pónth₂s
dog = ḱwṓ
bird = h₂éwis
cow = gʷṓws
sheep = h₃ówis
horse = h₁éḱwos
pig = súh₁s
wolf = wĺ̥kʷos
bear = h₂ŕ̥tḱos
mouse = múh₂s
goose = ǵʰh₂éns
fish = písḱs
egg = h₂ōwjóm
big = méǵh₂s
long = dl̥h₁ǵʰós
new = néwos
full = pl̥h₁nós
good = h₁sús
red = h₁rudʰrós
white = h₂r̥ǵrós
warm = gʷʰermós
drink = peh₃
eat = h₁ed
see = wejd
hear = ḱlew
know = ǵneh₃
sleep = swep
die = mer
kill = gʷʰen
swim = sneh₂
fly = peth₂
go = h₁ej
come = gʷem
lie = ḱej
sit = sed
stand = steh₂
give = deh₃
say = wekʷ
carry = bʰer
love = lewbʰ
live = gʷejh₃
blow = h₂weh₁
flow = srew
honey = médʰu
grain = ǵr̥h₂nóm
yoke = jugóm
wheel = kʷékʷlos
plow = h₂érh₃trom
field = h₂éǵros
wool = h₂wĺ̥h₁neh₂
salt = séh₂ls
boat = néh₂us
house = dṓm
door = dʰwṓr
village = wéjḱs
wealth = péḱu
word = wékʷos
spirit = h₂énh₁mos
mind = ménos
king = h₃rḗǵs
god = dejwós
silver = h₂r̥ǵn̥tóm
wine = wójh₁nom`;

// Classical Latin, broad IPA with stress marked; verbs as 3rd-person singular present.
const LATIN = `I = égo
you = tuː
we = noːs
who = kʷis
what = kʷid
not = noːn
all = ómnis
one = úːnus
two = dúo
three = treːs
four = kʷáttuor
five = kʷíːnkʷe
six = seks
seven = séptem
eight = óktoː
nine = nówem
ten = dékem
hundred = kéntum
head = káput
ear = áwris
eye = ókulus
nose = náːsus
mouth = oːs
tooth = deːns
tongue = líŋgʷa
foot = peːs
knee = génuː
hand = mánus
heart = kor
liver = jékur
blood = sáŋgʷis
bone = os
skin = kútis
meat = káro
horn = kórnuː
tear = lákrima
father = páter
mother = máːter
brother = fráːter
sister = sóror
daughter = fíːlia
son = fíːlius
man = wir
woman = múlier
person = hómo
child = púer
guest = hóspes
sun = soːl
moon = lúːna
month = méːnsis
star = stélla
water = ákʷa
stone = lápis
earth = térra
cloud = núːbeːs
smoke = fúːmus
fire = íŋnis
night = noks
sky = kájlum
snow = niks
year = ánnus
winter = híems
spring = weːr
tree = árbor
seed = séːmen
root = ráːdiːks
path = wía
dog = kánis
bird = áwis
cow = boːs
sheep = ówis
horse = ékʷus
pig = suːs
wolf = lúpus
bear = úrsus
mouse = muːs
goose = áːnser
fish = pískis
egg = óːwum
big = máŋnus
long = lóŋgus
new = nówus
full = pléːnus
good = bónus
red = rúber
white = álbus
warm = kálidus
drink = bíbit
eat = édit
see = wídet
hear = áwdit
know = skit
sleep = dórmit
die = móritur
kill = nékat
swim = nátat
fly = wólat
go = it
come = wénit
lie = jáket
sit = sédet
stand = stat
give = dat
say = díːkit
carry = pórtat
love = ámat
live = wíːwit
blow = flat
flow = flúit
honey = mel
grain = gráːnum
yoke = júgum
wheel = róta
plow = aráːtrum
field = áger
wool = láːna
salt = saːl
boat = náːwis
house = dómus
door = jáːnua
village = wíːkus
wealth = pékus
word = wérbum
spirit = ánima
mind = meːns
king = reːks
god = déus
iron = férrum
gold = áwrum
silver = argéntum
wine = wíːnum
oil = óleum
bread = páːnis
cheese = káːseus
law = leːks
war = béllum
city = urbs
book = líber
write = skríːbit
money = pekúːnia
priest = sakérdoːs
temple = témplum
wall = múːrus
market = merkáːtus
soldier = míːles
school = skóla
garden = hórtus`;

const PRESETS = {
  pie: { name: 'Proto-Indo-European (simplified)', short: 'PIE', text: PIE, stress: 'free' },
  latin: { name: 'Classical Latin', short: 'Latin', text: LATIN, stress: 'free' },
};

// ---------- the full meaning list and the starting-language catalog ----------
const LEX = (typeof module !== 'undefined') ? (() => { try { return require('./lexdata.js'); } catch (_) { return null; } })() : window.PaniniLexData;
const GRD = (typeof module !== 'undefined') ? (() => { try { return require('./grammardata.js'); } catch (_) { return null; } })() : window.PaniniGrammarData;
const PIEN = (typeof module !== 'undefined') ? (() => { try { return require('./lexdata-pie.js').PIE_WORDS; } catch (_) { return null; } })() : (window.PaniniPie || {}).PIE_WORDS;
const ANC = (typeof module !== 'undefined') ? (() => { try { return require('./lexdata-ancient.js'); } catch (_) { return null; } })() : window.PaniniAncient;
const ERA = (typeof module !== 'undefined') ? (() => { try { return require('./erasdata.js'); } catch (_) { return null; } })() : window.PaniniEras;
const MEANINGS = Object.assign({}, BASE_MEANINGS);
const POS = {}; // part of speech for NorthEuraLex meanings (N, V, A, ADV, PRP, PRN, CNJ, NUM ...)
if (LEX) for (const [k, field, pos] of LEX.NEW_MEANINGS) { MEANINGS[k] = [field]; POS[k] = pos; }
if (ERA) for (const [k, [field, pos]] of Object.entries(ERA.NEW)) if (!MEANINGS[k]) { MEANINGS[k] = [field]; POS[k] = pos; } // forager and later meanings (tools/import-eras.js)

// Every starting language. Modern ones come from NorthEuraLex (word lists in data/langs/);
// PIE is hand-made; Latin is the hand-made list with NorthEuraLex filling the meanings it lacks.
const LANGUAGES = [
  { id: 'pie', name: 'Proto-Indo-European', family: 'Indo-European', sub: 'reconstructed, about 4500 BCE', emblem: 'pie', extinct: true, n: PIEN || PIE.split('\n').length },
  ...((LEX && LEX.LANGUAGES) || []).map(l => l.id === 'lat' ? Object.assign({}, l, { name: 'Latin (Classical)', sub: 'Italic, 1st century BCE', emblem: 'latin', extinct: true }) : l),
  ...((ANC && ANC.ANCIENT) || []),
];
if (!LANGUAGES.some(l => l.id === 'lat')) LANGUAGES.push({ id: 'lat', name: 'Latin (Classical)', family: 'Indo-European', sub: 'Italic', emblem: 'latin', extinct: true, n: LATIN.split('\n').length });
// words added later from dictionaries and CLICS (tools/import-more.js): each list's full length
const MORE = (typeof module !== 'undefined') ? (() => { try { return require('./lexdata-more.js'); } catch (_) { return null; } })() : window.PaniniMore;
if (MORE) for (const l of LANGUAGES) if (MORE.COUNTS[l.id]) l.n = MORE.COUNTS[l.id];
const MANY = typeof module !== 'undefined' && typeof require !== 'undefined' ? (() => { try { return require('./widecounts.js').WIDE; } catch (_) { return {}; } })() : (window.PaniniWideCounts || {}).WIDE || {}; for (const l of LANGUAGES) if (MANY[l.id]) l.n = (l.n || 0) + MANY[l.id]; // with the wide word list

const linesToMap = text => new Map(text.split('\n').map(l => l.split(' = ')).filter(x => x.length === 2).map(([g, f]) => [g.trim(), f.trim()]));
// Returns { name, short, text, stress } for a catalog id, loading its word list if needed.
const triedForms = new Set();
function loadLanguage(id, cb) {
  const meta = LANGUAGES.find(l => l.id === id);
  if (!meta) { cb(new Error('Unknown language ' + id)); return; }
  const finish = nel => {
    let text = nel || '', stress = meta.stress;
    if (id === 'pie') { const m = linesToMap(text); for (const [g, f] of linesToMap(PIE)) m.set(g, f); text = [...m].map(([g, f]) => `${g} = ${f}`).join('\n'); stress = 'free'; } // hand-made list + Wiktionary
    if (id === 'lat') { const m = linesToMap(text); for (const [g, f] of linesToMap(LATIN)) m.set(g, f); text = [...m].map(([g, f]) => `${g} = ${f}`).join('\n'); stress = 'free'; }
    const F = ((typeof window !== 'undefined' ? window : globalThis).PaniniForms || {})[id]; // real inflected forms (tools/build-paradigms.js)
    if (F && F.lex) { const m = linesToMap(text); for (const [g, f] of Object.entries(F.lex)) m.set(g, f); text = [...m].map(([g, f]) => `${g} = ${f}`).join('\n'); } // pronouns the list lacks
    cb(null, { name: meta.name, forms: F, short: meta.name.replace(/ \(.*\)$/, ''), text, stress, grammar: Object.assign({ id }, GRD && GRD.GRAMMARS[id]) });
  };
  if (typeof document === 'undefined') { try { require('../data/forms/' + id + '.js'); } catch (_) {} }
  else if (!((window.PaniniForms = window.PaniniForms || {})[id]) && !triedForms.has(id)) { triedForms.add(id); const s = document.createElement('script'); s.src = 'data/forms/' + id + '.js'; s.onload = s.onerror = () => loadLanguage(id, cb); document.head.appendChild(s); return; }
  const store = (typeof window !== 'undefined' ? window : globalThis).PaniniLangData || {};
  if (store[id] != null) { finish(store[id]); return; }
  if (typeof module !== 'undefined' && typeof require !== 'undefined') {
    try { require('../data/langs/' + id + '.js'); finish(globalThis.PaniniLangData[id]); }
    catch (err) { if (id === 'lat' || id === 'pie') finish(''); else cb(err); }
    return;
  }
  const s = document.createElement('script');
  s.src = 'data/langs/' + id + '.js';
  s.onload = () => finish((window.PaniniLangData || {})[id] || '');
  s.onerror = () => id === 'lat' || id === 'pie' ? finish('') : cb(new Error('Could not load the word list for ' + meta.name));
  document.head.appendChild(s);
}

// ---------- the wide word list (src/wide.js), once it has been loaded ----------
// wideOf(word): [field, part of speech], as in MEANINGS and POS, which the simulation reads and which therefore stay as they are
let WIDE = null;
function setWide(M) { const F = Object.keys(FIELDS), person = new Set(M.person); WIDE = EXPORTS.WIDE = { M, at: new Map(M.names.map((g, i) => [g, i])), person }; EXPORTS.wideOf = g => { const i = WIDE.at.get(g); return i == null ? null : [F[M.field.charCodeAt(i) - 97], M.pos[i] === 'D' ? 'ADV' : M.pos[i], person.has(i)]; }; }
const EXPORTS = { WIDE: null, wideOf: () => null, setWide, FIELDS, BASE_MEANINGS, MEANINGS, POS, COMPOUNDS, PRESETS, LANGUAGES, loadLanguage, ERA };
if (typeof module !== 'undefined') module.exports = EXPORTS; else window.PaniniData = EXPORTS;
