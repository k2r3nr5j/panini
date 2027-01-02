// Import NorthEuraLex (Dellert et al. 2020, CC-BY 4.0) into Panini.
//
// Reads the CLDF files in raw/northeuralex/ (forms.csv, languages.csv, parameters.csv from
// https://github.com/lexibank/northeuralex) and writes:
//   src/lexdata.js        the shared meaning list and the catalog of starting languages
//   data/langs/<id>.js    one word list per language, loaded by the page on demand
//
// Usage: node tools/import-northeuralex.js
// NorthEuraLex transcriptions are converted to the IPA subset Panini models. What is lost
// (tone, ejection, pharyngealization, some vowel qualities) is listed in docs/MODELS.md.

const fs = require('fs');
const path = require('path');
const Ph = require('../src/phonology.js');

const ROOT = path.join(__dirname, '..');
const RAW = path.join(ROOT, 'raw', 'northeuralex');

// ---------- CSV ----------
function readCsv(file, dir) {
  const text = fs.readFileSync(path.join(dir || RAW, file), 'utf8');
  const rows = []; let row = [], cell = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; }
      else cell += c;
    } else if (c === '"') q = true;
    else if (c === ',') { row.push(cell); cell = ''; }
    else if (c === '\n') { row.push(cell); rows.push(row); row = []; cell = ''; }
    else if (c !== '\r') cell += c;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  const head = rows.shift();
  return rows.filter(r => r.length === head.length).map(r => Object.fromEntries(head.map((h, i) => [h, r[i]])));
}

// ---------- meanings ----------
const POS_WORD = { N: 'noun', V: 'verb', A: 'adjective', ADV: 'adverb', PRP: 'preposition', PRN: 'pronoun', CNJ: 'conjunction', NUM: 'number', FPRN: 'question word', FADV: 'question word', FNUM: 'question word' };

// Panini's existing meanings that NorthEuraLex names differently or that need a specific sense
const ALIAS = { person: '192_human', hundred: '673_ahundred', you: '641_thou', city: '406_town', lie: '679_lie', blow: '690_blow' };

// Readable keys for NorthEuraLex concepts whose plain name is already taken by another sense
const KEY = {
  '329_nail': 'nail (metal)', '448_end': 'end (of time)', '601_once': 'once (one time)', '715_rise': 'go up',
  '717_shine': 'gleam', '728_blow': 'blow (with the mouth)', '869_swing': 'swing (something)', '897_burn': 'burn (something)',
  '810_hear': 'perceive', '792_move': 'move (emotionally)', '817_stop': 'cease', '809_show': 'be visible',
  '925_leave': 'abandon', '951_catch': 'catch hold', '953_drive': 'drive (cattle)', '961_boil': 'boil (something)',
  '894_break': 'shatter', '900_give': 'donate', '906_cover': 'cover up', '975_wash': 'wash oneself', '973_sweep': 'sweep up',
  '899_hand': 'hand over', '823_place': 'set down', '858_stick': 'stick in', '644_you': 'you (plural)',
};

// Fields for new meanings. NorthEuraLex orders its concepts by topic, so a field starts at a
// given concept and runs until the next start. Adjectives, verbs, adverbs etc. go by part of speech.
const NOUN_FIELDS = [
  ['1_eye', 'body'], ['56_sky', 'nature'], ['122_horn', 'animal'], ['171_berry', 'material'], ['185_iron', 'culture'],
  ['188_coal', 'material'], ['192_human', 'kin'], ['212_joy', 'mind'], ['243_people', 'society'], ['253_matter', 'abstract'],
  ['287_boat', 'material'], ['295_north', 'nature'], ['299_wood', 'material'], ['362_tea', 'culture'], ['363_leather', 'material'],
  ['391_force', 'abstract'], ['398_medicine', 'culture'], ['399_bridge', 'material'], ['405_village', 'society'],
  ['407_letter', 'culture'], ['411_life', 'society'], ['414_church', 'culture'], ['415_sin', 'society'], ['417_worker', 'society'],
  ['420_doctor', 'culture'], ['422_money', 'culture'], ['429_world', 'society'], ['431_state', 'culture'], ['432_king', 'society'],
  ['435_war', 'culture'], ['442_mistake', 'abstract'], ['447_age', 'time'], ['462_january', 'culture'],
];
const POS_FIELD = { A: 'quality', V: 'action', ADV: 'function', PRP: 'function', CNJ: 'function', PRN: 'grammar', FPRN: 'grammar', FADV: 'grammar', FNUM: 'grammar', NUM: 'number' };
const FIELD_FIX = { '290_ski': 'culture', '410_newspaper': 'culture', '444_damage': 'abstract', '421_teacher': 'culture', '268_side': 'abstract' };

// ---------- segment conversion ----------
const STRIP = /[ˑ͈̚ˤˠˀʼ’̞̹̝̟̻̠̆̂̌́̀⁰¹²³⁴⁵⁶⁷⁸⁹_˞ⁿ()]/g;
const AFFR = [['tʃ', 't͡ʃ'], ['dʒ', 'd͡ʒ'], ['ts', 't͡s'], ['dz', 'd͡z'], ['ds', 'd͡z'], ['tɕ', 't͡ɕ'], ['dʑ', 'd͡ʑ'], ['ʈʂ', 'ʈ͡ʂ'], ['ɖʐ', 'ɖ͡ʐ'], ['pf', 'p͡f'], ['cç', 'c'], ['ɟʝ', 'ɟ'], ['qχ', 'q'], ['kx', 'k'], ['tθ', 't͡θ'], ['tp', 'p']];
const REPLACE = { 'ɥ': 'j', 'ɺ': 'l', 'ɧ': 'ʃ', 'ʜ': 'ħ', 'ʡ': 'ʔ', 'ʘ': 'p', 'ä': 'a' };
const DEVOICE = { b: 'p', d: 't', g: 'k', ɡ: 'k', v: 'f', z: 's', ʒ: 'ʃ', ɣ: 'x', ʁ: 'χ', ʝ: 'ç', ð: 'θ', β: 'ɸ', ɟ: 'c', ɖ: 'ʈ', 'ɦ': 'h' };
const VOWELS = new Set([...'iyɨʉɯuɪʏʊeøɘɵɤoəɛœɜɞʌɔæɐaɶɑɒ']);
const HIGH = new Set([...'iyɨʉɯuɪʏʊ']);
const BACK_ROUND = new Set([...'uʊo']);

function convertToken(tok) {
  if (tok === '+') return '';
  let t = tok.normalize('NFD').replace(STRIP, '').normalize('NFC');
  t = t.replace(/^ʰ/, '');
  for (const [k, v] of Object.entries(REPLACE)) t = t.split(k).join(v);
  // voiceless marks: devoice obstruents, drop on sonorants (Panini would read ̥ as syllabic)
  t = t.replace(/(.)[̥̊]/g, (m, c) => DEVOICE[c] || c);
  for (const [k, v] of AFFR) if (t.startsWith(k)) { t = v + t.slice(k.length); break; }
  // diphthongs: split into vowel units, turn the non-syllabic high one into a glide
  const units = [];
  for (const ch of t.normalize('NFD')) {
    if (VOWELS.has(ch)) units.push(ch);
    else if (units.length && /[̃̄ː]/.test(ch)) units[units.length - 1] += ch;
    else return t; // a consonant: leave as is
  }
  if (units.length < 2) return t;
  const glide = u => BACK_ROUND.has(u[0]) ? 'w' : 'j';
  const hi = units.map(u => HIGH.has(u[0]));
  const long = units.map(u => u.includes('ː'));
  return units.map((u, i) => {
    if (units.length === 2) {
      if (i === 1 && hi[1] && !hi[0] && !long[1]) return glide(u);       // falling: aɪ > aj
      if (i === 1 && hi[0] && hi[1] && !long[1]) return glide(u);        // ui > uj, iu > iw
      if (i === 0 && hi[0] && !hi[1] && !long[0]) return glide(u);       // rising: ie > je
    } else if (i > 0 && hi[i] && !long[i]) return glide(u);
    return u;
  }).join('');
}

// NorthEuraLex often writes a diphthong as two vowel tokens (English "a ɪ"). A short high vowel
// right after another vowel and before a consonant or the word's end becomes a glide.
function joinTokens(toks) {
  toks = toks.filter(t => t !== '');
  const isVtok = t => t && [...t.normalize('NFD')].every(ch => VOWELS.has(ch) || /[̃̄ː]/.test(ch)) && VOWELS.has(t[0]);
  return toks.map((t, i) => {
    if (i > 0 && isVtok(toks[i - 1]) && isVtok(t) && t.length === 1 && HIGH.has(t) && !isVtok(toks[i + 1])
        && !HIGH.has(toks[i - 1][0])) return BACK_ROUND.has(t) ? 'w' : 'j';
    return t;
  }).join('');
}

// Latin stress: penult if heavy (long vowel or closed), else antepenult
function latinStress(segs) {
  const nuc = Ph.nucleusIdx(segs);
  if (!nuc.length) return segs;
  let t = nuc[0];
  if (nuc.length === 2) t = nuc[0];
  else if (nuc.length >= 3) {
    const p = nuc[nuc.length - 2], next = nuc[nuc.length - 1];
    const cons = segs.slice(p + 1, next).filter(s => s.t === 'C').length;
    t = (segs[p].long || cons >= 2) ? p : nuc[nuc.length - 3];
  }
  for (const i of nuc) segs[i].stress = false;
  segs[t].stress = true;
  return segs;
}

// ---------- per-language settings ----------
// stress: the closest fixed rule Panini has (initial, penult, final) or 'latin'.
// flag: an ISO 3166 code from the flag-icons set, or null for an emblem.
const LANG = {
  fin: ['initial', 'fi'], krl: ['initial', null], olo: ['initial', null], vep: ['initial', null], ekk: ['initial', 'ee'], liv: ['initial', null],
  sma: ['initial', null], smj: ['initial', null], sme: ['initial', null], smn: ['initial', null], sms: ['initial', null], sjd: ['initial', null],
  mrj: ['final', null], mhr: ['penult', null], mdf: ['initial', null], myv: ['initial', null], udm: ['final', null], koi: ['initial', null], kpv: ['initial', null],
  hun: ['initial', 'hu'], kca: ['initial', null], mns: ['initial', null], sel: ['initial', null], yrk: ['initial', null], enf: ['initial', null], nio: ['initial', null],
  ben: ['initial', 'bd'], hin: ['penult', 'in'], pbu: ['final', 'af'], pes: ['final', 'ir'], kmr: ['final', null], oss: ['penult', null], hye: ['final', 'am'],
  ell: ['penult', 'gr'], sqi: ['penult', 'al'], bul: ['penult', 'bg'], hrv: ['initial', 'hr'], slv: ['penult', 'si'], slk: ['initial', 'sk'], ces: ['initial', 'cz'],
  pol: ['penult', 'pl'], ukr: ['penult', 'ua'], bel: ['penult', 'by'], rus: ['penult', 'ru'], lit: ['penult', 'lt'], lav: ['initial', 'lv'],
  isl: ['initial', 'is'], nor: ['initial', 'no'], swe: ['initial', 'se'], dan: ['initial', 'dk'], deu: ['initial', 'de'], nld: ['initial', 'nl'], eng: ['initial', 'gb'],
  gle: ['initial', 'ie'], cym: ['penult', 'gb-wls'], bre: ['penult', null], lat: ['latin', null], fra: ['final', 'fr'], cat: ['penult', 'es-ct'], spa: ['penult', 'es'],
  por: ['penult', 'pt'], ita: ['penult', 'it'], ron: ['penult', 'ro'], tur: ['final', 'tr'], azj: ['final', 'az'], uzn: ['final', 'uz'], kaz: ['final', 'kz'],
  bak: ['final', null], tat: ['final', null], sah: ['final', null], chv: ['final', null], khk: ['initial', 'mn'], bua: ['initial', null], xal: ['initial', null],
  evn: ['initial', null], mnc: ['final', null], gld: ['initial', null], ket: ['initial', null], ykg: ['final', null], yux: ['final', null], itl: ['final', null],
  ckt: ['penult', null], niv: ['initial', null], ain: ['penult', null], kor: ['initial', 'kr'], jpn: ['penult', 'jp'], ale: ['penult', null], ess: ['penult', null],
  kal: ['penult', 'gl'], kan: ['initial', 'in'], mal: ['initial', 'in'], tam: ['initial', 'in'], tel: ['initial', 'in'], bsk: ['penult', null], kat: ['initial', 'ge'],
  eus: ['penult', 'es-pv'], abk: ['final', null], ady: ['penult', null], ava: ['penult', null], ddo: ['initial', null], lbe: ['initial', null], lez: ['penult', null],
  dar: ['penult', null], che: ['initial', null], arb: ['penult', null], heb: ['final', 'il'], cmn: ['initial', 'cn'],
};
const NAME_FIX = { pes: 'Persian (Farsi)', khk: 'Mongolian (Khalkha)', ell: 'Greek', sqi: 'Albanian', arb: 'Arabic (Standard)', heb: 'Hebrew', cmn: 'Mandarin Chinese', nor: 'Norwegian (Bokmål)', kal: 'Greenlandic (Kalaallisut)', ekk: 'Estonian', uzn: 'Uzbek', azj: 'Azerbaijani', pbu: 'Pashto', kmr: 'Kurdish (Kurmanji)' };

// ---------- main ----------
function main() {
  const params = readCsv('parameters.csv');
  const langs = readCsv('languages.csv');
  const forms = readCsv('forms.csv');
  const D = { MEANINGS: require('../src/data.js').BASE_MEANINGS };

  // 1. meaning keys
  const byId = new Map(params.map(p => [p.ID, p]));
  const posOf = p => p.NorthEuralex_Gloss.split('::')[1];
  const keyOf = new Map(); const used = new Set(Object.keys(D.MEANINGS));
  const panPos = f => f === 'action' ? 'V' : f === 'quality' ? 'A' : f === 'number' ? 'NUM' : f === 'grammar' ? null : 'N';
  for (const [g, id] of Object.entries(ALIAS)) keyOf.set(id, g);
  for (const [g, [f]] of Object.entries(D.MEANINGS)) {
    if (Object.keys(ALIAS).includes(g)) continue;
    const want = panPos(f);
    const p = params.find(p => p.Name === g && !keyOf.has(p.ID) && (want == null || posOf(p) === want || (want === 'N' && posOf(p) === 'N')));
    if (p) keyOf.set(p.ID, g);
  }
  const fieldStarts = NOUN_FIELDS.map(([id, f]) => [params.findIndex(p => p.ID === id), f]);
  for (const [i] of fieldStarts) if (i < 0) throw new Error('bad NOUN_FIELDS id');
  const newMeanings = [];
  params.forEach((p, idx) => {
    const pos = posOf(p);
    let field = POS_FIELD[pos];
    if (pos === 'N') field = fieldStarts.filter(([i]) => i <= idx).pop()[1];
    if (/^(Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday)$/.test(p.Name)) field = 'culture';
    if (FIELD_FIX[p.ID]) field = FIELD_FIX[p.ID];
    if (keyOf.has(p.ID)) return;
    let k = KEY[p.ID] || p.Name;
    if (used.has(k)) k = `${p.Name} (${POS_WORD[pos]})`;
    if (used.has(k)) throw new Error(`key collision for ${p.ID}: ${k}`);
    used.add(k); keyOf.set(p.ID, k);
    newMeanings.push([k, field, pos]);
  });

  // 2. word lists
  const firstForm = new Map(); // lang|param -> segments
  for (const f of forms) {
    const k = f.Language_ID + '|' + f.Parameter_ID;
    if (!firstForm.has(k)) firstForm.set(k, f.Segments);
  }
  const unknown = new Map();
  fs.mkdirSync(path.join(ROOT, 'data', 'langs'), { recursive: true });
  const catalog = [];
  for (const l of langs) {
    const cfg = LANG[l.ID];
    if (!cfg) throw new Error('no settings for ' + l.ID);
    const lines = [];
    for (const p of params) {
      const seg = firstForm.get(l.ID + '|' + p.ID);
      if (!seg) continue;
      const ipa = joinTokens(seg.split(/\s+/).map(convertToken));
      const r = Ph.parse(ipa);
      for (const u of r.unknown) unknown.set(u, (unknown.get(u) || 0) + 1);
      if (!r.segs.length || !r.segs.some(Ph.isNuc)) continue;
      let segs = r.segs;
      if (cfg[0] === 'latin') segs = latinStress(segs);
      lines.push(`${keyOf.get(p.ID)} = ${Ph.render(segs)}`);
    }
    const text = lines.join('\n');
    fs.writeFileSync(path.join(ROOT, 'data', 'langs', l.ID + '.js'),
      `// ${l.Name}, from NorthEuraLex 0.9 (Dellert et al. 2020), CC-BY 4.0. Generated by tools/import-northeuralex.js.\n` +
      `(function (g) { (g.PaniniLangData = g.PaniniLangData || {})[${JSON.stringify(l.ID)}] = ${JSON.stringify(text)}; })(typeof window !== 'undefined' ? window : globalThis);\n`);
    catalog.push({ id: l.ID, name: NAME_FIX[l.ID] || l.Name, family: l.Family, sub: l.Subfamily, stress: cfg[0] === 'latin' ? 'free' : cfg[0], flag: cfg[1], n: lines.length, src: 'nelex' });
  }
  catalog.sort((a, b) => a.name.localeCompare(b.name));

  const out = `// Panini — generated by tools/import-northeuralex.js from NorthEuraLex 0.9 (CC-BY 4.0). Do not edit by hand.
// NEW_MEANINGS: [key, field, part of speech] for every NorthEuraLex concept Panini's hand-made list lacks.
// LANGUAGES: the starting languages whose word lists live in data/langs/<id>.js.
const NEW_MEANINGS = ${JSON.stringify(newMeanings)};
const LANGUAGES = ${JSON.stringify(catalog)};
if (typeof module !== 'undefined') module.exports = { NEW_MEANINGS, LANGUAGES }; else window.PaniniLexData = { NEW_MEANINGS, LANGUAGES };
`;
  fs.writeFileSync(path.join(ROOT, 'src', 'lexdata.js'), out);
  // Concepticon ID -> Panini meaning key, for the other importers (tools/import-ancient.js)
  const ckeys = {};
  for (const p of params) if (p.Concepticon_ID && !ckeys[p.Concepticon_ID]) ckeys[p.Concepticon_ID] = keyOf.get(p.ID);
  fs.writeFileSync(path.join(__dirname, 'concept-keys.json'), JSON.stringify(ckeys, null, 0) + '\n');
  console.log(`${newMeanings.length} new meanings, ${catalog.length} languages, ${keyOf.size} concepts mapped`);
  console.log('unparsed symbols:', [...unknown.entries()].sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k}:${v}`).join(' ') || 'none');
}

if (require.main === module) main();
module.exports = { readCsv, convertToken, joinTokens, latinStress, VOWELS, HIGH };
