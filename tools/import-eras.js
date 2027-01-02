// The words an invented language starts with, and the ones that arrive later: src/erasdata.js.
//
// PALEO, "what any forager society would have a word for" (docs/MEASURED.md section 16):
//   wide  a native (unborrowed) word in at least 4 of WOLD's 6 languages of foraging peoples (Ket, Oroqen,
//         Ceq Wong, Gurindji, Hup, Wichí), borrowed in no more than 45% of WOLD's 41 languages, less the
//         later things on the hand list LATE (native words can be recent: "iron", "read")
//   core  of those, on a Swadesh or Leipzig-Jakarta list, or in 120+ of the 175 languages of the
//         Hunter-Gatherer Language Database lists in CLICS; plus the hand list ADD
// ERAS: later meanings by the era they arrive in. Which meaning belongs to which era is chosen by
// hand; the share borrowed is WOLD's (mean Borrowed score over its languages).
// Needs raw/wold/paleo-scores.json (python3 tools/paleo-scores.py). Usage: node tools/import-eras.js
const fs = require('fs');
const path = require('path');
const ROOT = path.join(__dirname, '..');
const S = JSON.parse(fs.readFileSync(path.join(ROOT, 'raw', 'wold', 'paleo-scores.json'), 'utf8'));
const K = JSON.parse(fs.readFileSync(path.join(__dirname, 'concept-keys.json'), 'utf8'));
const LEX = require('../src/lexdata.js'), D = require('../src/data.js');
const OURS = new Set([...Object.keys(D.BASE_MEANINGS), ...LEX.NEW_MEANINGS.map(x => x[0])]);

const ALIAS = { 'WE (INCLUSIVE)': 'we', 'HAIR (HEAD)': 'hair', 'STONE OR ROCK': 'stone', 'MOUNTAIN OR HILL': 'mountain', 'STRIKE OR BEAT': 'hit', 'ROAST OR FRY': 'roast', 'CRAWL OR CREEP': 'crawl', 'GO UP (ASCEND)': 'go up', 'GO DOWN (DESCEND)': 'go down, descend',
  'BRANCH OR TWIG': 'branch', 'LET GO OR SET FREE': 'let go', 'MUROID (MOUSE OR RAT)': 'rat', 'NASAL MUCUS (SNOT)': 'snot', 'BE THIRSTY': 'thirsty', 'SPRING OR WELL': 'spring (of water)', 'ABOVE': 'above', 'PLOUGH': 'plow', 'WALL (OF HOUSE)': 'wall', 'DEITY': 'god', 'FOWL': 'fowl', 'ROOSTER': 'cock',
  'SICKLE OR SCYTHE': 'sickle', 'HARVEST OR HARVEST SEASON': 'harvest', 'SPRINGTIME': 'spring', 'TIN OR TINPLATE': 'tin', 'LEAD (CHEMICAL ELEMENT)': 'lead (metal)', 'TRADE OR BARTER': 'trade', 'OIL (ORGANIC SUBSTANCE)': 'oil', 'STORE': 'shop', 'CULTIVATE': 'cultivate', 'MAIZE': 'corn', 'WRITE': 'write', 'LAW': 'law', 'WHEEL': 'wheel', 'YOKE': 'yoke', 'FIELD': 'field', 'GARDEN': 'garden', 'PRIEST': 'priest', 'TEMPLE': 'temple', 'MARKET': 'market', 'SOLDIER': 'soldier', 'SCHOOL': 'school', 'CHEESE': 'cheese', 'WINE': 'wine', 'THREE': 'three', 'SHORE': 'shore', 'LAND': 'land', 'HOW MUCH': 'how much', 'BRAID (VERB) OR WEAVE (BASKET)': 'plait', 'HEADBAND OR HEADDRESS': 'headband' };
// duplicates of another row, or too fine
const DROP = new Set(['HE OR SHE OR IT', 'WE (EXCLUSIVE)', 'CHILD (DESCENDANT)', 'FLESH', 'THINK (BELIEVE)', 'BURNING', 'HEAD LOUSE', 'BODY LOUSE', 'OLDER BROTHER', 'YOUNGER BROTHER', 'OLDER SISTER', 'YOUNGER SISTER', 'YOUNG MAN', 'YOUNG WOMAN', "MATERNAL UNCLE (MOTHER'S BROTHER)", "PATERNAL UNCLE (FATHER'S BROTHER)", "MATERNAL AUNT (MOTHER'S SISTER)", "PATERNAL AUNT (FATHER'S SISTER)",
  'FATHER-IN-LAW (OF MAN)', 'MOTHER-IN-LAW (OF MAN)', 'MOTHER-IN-LAW (OF WOMAN)', 'SON-IN-LAW (OF MAN)', 'SON-IN-LAW (OF WOMAN)', 'DAUGHTER-IN-LAW (OF MAN)', 'DAUGHTER-IN-LAW (OF WOMAN)', 'STEPFATHER', 'STEPMOTHER', 'HAIR (BODY)', 'KNIFE (FOR EATING)', 'TRAP (CATCH)', 'HOW MANY PIECES', 'DAY (24 HOURS)', 'STAB TO DEATH', 'BROKEN (NOT WORKING)', 'PULL OFF (SKIN)', 'FORKED BRANCH', 'RETURN HOME', 'REQUEST', 'DEAD', 'LAND (DESCEND)', 'FAN (ACTION)', 'REMAINS', 'TWICE', 'THREE TIMES', 'DRAW (WATER)', 'SHOULDERBLADE', 'COLLARBONE', 'BLOOD VESSEL', 'COMMON COLD (DISEASE)', 'SMOKE (INHALE)', 'SANDFLY', 'GILL', 'SCALE', 'WHIRLPOOL', 'DRIBBLE', 'YOLK', 'BEVERAGE', 'CARRY ON SHOULDER', 'CARRY ON HEAD', 'CARRY UNDER ARM', 'CARRY IN HAND', 'APPROACH', 'BATTLE', 'PERMIT', 'CALF OF LEG', 'MOLAR TOOTH', 'PUT']);
const LATE = new Set(['FIELD', 'RAFTER', 'RIDE', 'BEGGAR', 'SAW', 'PUPIL (STUDENT)', 'HAY', 'mirror', 'ring', 'ladder', 'milk (verb)', 'nail (metal)', 'iron', 'write (verb)', 'read', 'pay', 'price', 'expensive', 'nation', 'hay', 'pig', 'BOAR (MALE PIG)', 'KNEAD', 'bake', 'MORTAR', 'PESTLE', 'village', 'CLAN', 'door', 'pillow', 'WALKING STICK', 'milk', 'SPIN', 'WEAVE', 'teach', 'UDDER', 'LEND', 'pot', 'boil', 'paint (verb)']);
const ADD = { core: ['we', 'brother', 'sister', 'three', 'four', 'five', 'all', 'live', 'love', 'guest', 'lie', 'year', 'leg', 'sew', 'snow', 'sea', 'honey', 'hair', 'hit', 'louse', 'son', 'daughter', 'friend', 'dance', 'spirit', 'basket', 'skin'], wide: ['canoe', 'sinew', 'blunt', 'count', 'hill', 'river', 'shore', 'song', 'drum', 'summer', 'shoe', 'clothes', 'bag', 'stick', 'pole', 'berry', 'gift', 'family', 'uncle', 'aunt', 'duck', 'hare', 'wolf', 'weather', 'always', 'never', 'air'] };

const FIELD = { 'The physical world': 'nature', Kinship: 'kin', Animals: 'animal', 'The body': 'body', 'Food and drink': 'material', 'Clothing and grooming': 'material', 'The house': 'material', 'Agriculture and vegetation': 'material', 'Basic actions and technology': 'material', Motion: 'abstract', Possession: 'society', 'Spatial relations': 'abstract', Quantity: 'abstract', Time: 'time', 'Sense perception': 'quality', 'Emotions and values': 'mind', Cognition: 'mind', 'Speech and language': 'mind', 'Social and political relations': 'society', 'Warfare and hunting': 'material', Law: 'society', 'Religion and belief': 'society', 'Miscellaneous function words': 'function' };
const POS = { Noun: 'N', Verb: 'V', Adjective: 'A', Adverb: 'ADV', 'Function word': 'ADV' };
const NEW = new Map(); // meanings Panini lacked: name → [field, pos, Concepticon ID]
const nameOf = (o, field) => {
  if (ALIAS[o.name]) { const n = ALIAS[o.name]; if (!OURS.has(n)) add(n, o, field); return n; }
  if (K[o.c]) return K[o.c];
  const bare = o.name.toLowerCase().replace(/ \(.*/, ''), verb = o.cat === 'Verb';
  const n = OURS.has(bare) || NEW.has(bare) && NEW.get(bare)[2] !== o.c ? (bare === o.name.toLowerCase() ? `${bare} (${verb ? 'verb' : 'noun'})` : o.name.toLowerCase()) : bare;
  add(n, o, field); return n;
};
function add(n, o, field) {
  if (NEW.has(n)) return;
  const pos = POS[o.cat] || 'N';
  NEW.set(n, [field || FIELD_FIX[n] || (pos === 'V' ? 'action' : pos === 'A' ? 'quality' : FIELD[o.field] || 'material'), pos, o.c]);
}
const FIELD_FIX = { canoe: 'material', drum: 'material', raft: 'material' };
const row = new Map(); for (const o of S) { if (o.c && !row.has(o.name)) row.set(o.name, o); }
const byName = new Map(); for (const o of S) { const n = ALIAS[o.name] || K[o.c]; if (n && !byName.has(n)) byName.set(n, o); }

const rows = S.filter(o => o.c && o.nat >= 4 && o.bor <= 0.45 && !DROP.has(o.name) && !LATE.has(o.name) && !LATE.has(K[o.c]));
const rank = o => (o.basic ? 1e4 : 0) + o.al;
const coreRows = rows.filter(o => o.basic || o.hg >= 120).sort((a, b) => rank(b) - rank(a));
const core = [], wide = [];
const put = (l, n) => { if (!core.includes(n) && !wide.includes(n)) l.push(n); };
for (const o of coreRows) put(core, nameOf(o));
ADD.core.forEach((n, i) => { if (!OURS.has(n) && !NEW.has(n)) { const o = row.get(n.toUpperCase()); if (!o) throw new Error('no meaning ' + n); nameOf(o); } if (!core.includes(n)) core.splice(Math.min(core.length, 14 + i * 7), 0, n); });
for (const o of rows) put(wide, nameOf(o));
for (const n of ADD.wide) { if (!OURS.has(n) && !NEW.has(n)) { const o = row.get(n.toUpperCase()); if (!o) throw new Error('no meaning ' + n); nameOf(o); } put(wide, n); }

// later meanings. A trailing * marks things tied to a region: a run has each with probability 0.5.
const ERAS = {
  farming: { label: 'Farming and herding', list: `village field garden fence door well cow bull calf sheep lamb goat horse* pig donkey* duck goose* chicken cock cat livestock herdsman farmer stable pasture flock milk butter cheese wool grain flour bread dough oven mill wheat* barley* rice* millet* corn* bean onion* apple* grape* olive* banana* yam* taro* wine beer oil
    cultivate sow_seeds harvest thresh plow yoke hoe sickle shovel weave spin loom cloth thread cotton* pot jug bowl cup spoon lid bucket knead bake boil mortar ladder bed ride load wealth rich poor six seven eight nine ten priest market` },
  towns: { label: 'Metal and towns', list: `iron copper gold silver tin blacksmith forge hammer sword shield wheel cart bridge city wall gate tower street king queen servant slave soldier army war enemy law judge prison thief country border master worker work god temple altar holy pray
    money price pay merchant trade debt tax buy sell weigh ship port sail anchor boat book write read letter school teach doctor medicine brick window glass candle lamp table chair box chain key lock mirror button silk* salt_(x) hundred thousand week carpenter tailor potter state power` },
  modern: { label: 'Modern', list: `paper newspaper gun bottle clock soap sugar tea* coffee* tobacco* potato* tomato* pen number shop business company electricity train telephone car airplane hospital police government` },
};
const eras = {}, missing = [];
for (const [era, e] of Object.entries(ERAS)) {
  const out = [];
  for (let w of e.list.split(/\s+/).filter(Boolean)) {
    const regional = w.endsWith('*'); w = w.replace('*', '').replace(/_/g, ' '); if (w.includes('(x)')) continue;
    let o = byName.get(w) || row.get(w.toUpperCase());
    if (!o) { missing.push(`${era}: ${w}`); if (!OURS.has(w)) continue; }
    const n = OURS.has(w) ? w : nameOf(o, era === 'farming' ? null : o.cat === 'Noun' ? 'culture' : null);
    if (core.includes(n) || wide.includes(n)) { missing.push(`${era}: ${w} is already paleo`); continue; }
    out.push([n, o ? Math.round(o.bor * 100) / 100 : 0.4, regional ? 0.5 : 1]);
  }
  eras[era] = { label: e.label, words: out };
}
// the rest of CLICS 4's meanings, picked by hand (tools/extra-meanings.js)
const { EXTRA } = require('./extra-meanings.js'), byId = new Map(S.filter(o => o.c).map(o => [o.c, o])), REGIONAL = [];
const ERA_KEY = { f: 'farming', t: 'towns', m: 'modern' }; let extra = 0;
for (const x of EXTRA) {
  if (OURS.has(x.name) || NEW.has(x.name)) { missing.push('extra: ' + x.name + ' exists'); continue; }
  NEW.set(x.name, [x.field, x.pos, x.id]); extra++;
  if (x.era === 'p') { wide.push(x.name); if (x.regional) REGIONAL.push(x.name); }
  else { const o = byId.get(x.id); eras[ERA_KEY[x.era]].words.push([x.name, o ? Math.round(o.bor * 100) / 100 : 0.4, x.regional ? 0.5 : 1]); }
}
const file = path.join(ROOT, 'src', 'erasdata.js');
fs.writeFileSync(file, `// Panini — generated by tools/import-eras.js. Do not edit by hand.
// NEW: meanings neither NorthEuraLex nor the hand-made list has: name → [field, part of speech, Concepticon ID].
// CORE: the words you are asked for when inventing a language, most basic first. WIDE: the rest of a
// forager vocabulary, for generated languages. ERAS: later meanings as [meaning, share borrowed, chance
// a run's world has it]. REGIONAL: forager words for things of one region (monkey, bamboo), in half the runs. Borrowing shares and nativeness come from the World Loanword Database
// (Haspelmath & Tadmor 2009, https://wold.clld.org, CC BY 3.0 DE); the era of each word is Panini's.
const ERAS_DATA = ${JSON.stringify({ NEW: Object.fromEntries(NEW), CORE: core, WIDE: wide, REGIONAL, ERAS: eras })};
if (typeof module !== 'undefined') module.exports = ERAS_DATA; else window.PaniniEras = ERAS_DATA;
`);
console.log(`core ${core.length}, wide ${wide.length}, new to Panini ${NEW.size} (${extra} of them from tools/extra-meanings.js), eras ${Object.entries(eras).map(([k, e]) => k + ' ' + e.words.length).join(', ')}; ${(fs.statSync(file).size / 1e3).toFixed(0)} kB`);
if (missing.length) console.log('check:', missing.join('; '));
console.log('core:', core.join(', ')); console.log('wide:', wide.join(', ')); console.log('new:', [...NEW].map(([n, v]) => n + '/' + v[0]).join(', '));
