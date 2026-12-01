// Ancestor–descendant edges for the measured change model: which Wiktionary extract
// (raw/wiktionary/<file>.jsonl, from kaikki.org), how the ancestor's words become IPA, its date,
// and its daughter languages with the eSpeak NG voice that reads them.
// attested: the ancestor is a recorded language, not a reconstruction. Only attested edges are used
// to fit and test the model (reconstructions were made from these same daughters).
// branch: a group of related ancestors (Latin and Old Spanish ...); a held-out test leaves out the whole branch.
// via: a daughter word counts only if its path passes through a node whose language matches (viaExempt: daughters
// that are themselves the middle stage). daughterTo: dates of daughters that aren't modern.
// A daughter given a spelling table instead of an eSpeak voice is read from Wiktionary's romanization where it has one.
// to: the daughter stage's date when it isn't a modern language (default 2000).
// ancVoice: an eSpeak voice that also reads the ancestor (from its headword spelling), so both
// sides of a pair can come from one transcription system.
// Dates are rough midpoints of scholarly estimates (years CE; negative is BCE) and uncertain,
// especially for proto-languages: rates per century inherit that uncertainty.
const { ACD_MAP, acdIpa } = require('./import-ancient.js');

// letters to IPA, longest match first; anything not listed passes through to Panini's parser
function mapper(table, pre) {
  const keys = Object.keys(table).sort((a, b) => b.length - a.length);
  return word => {
    let w = (pre ? pre(word) : word).normalize('NFC');
    let out = '';
    for (let i = 0; i < w.length;) {
      const k = keys.find(k => w.startsWith(k, i));
      if (k) { out += table[k]; i += k.length; } else { out += w[i]; i++; }
    }
    return out;
  };
}
const strip = w => w.replace(/^\*/, '').replace(/[()]/g, '').split(/\s*[/,~]\s*/)[0].replace(/^-|-$/g, '').trim();
// doubled vowel letters are long vowels (Finnic, Turkic notation)
const longVowels = w => w.replace(/([aeiouyäöüëæøɤɯ])\1/g, '$1ː');

const OLD_NORSE = mapper({
  'á': 'aː', 'é': 'eː', 'í': 'iː', 'ó': 'oː', 'ú': 'uː', 'ý': 'yː', 'ī': 'iː', 'ō': 'oː', 'ū': 'uː',
  'æ': 'ɛː', 'ǽ': 'ɛː', 'œ': 'øː', 'ǿ': 'øː', 'ø': 'ø', 'ǫ': 'ɔ',
  'ei': 'ej', 'au': 'aw', 'ey': 'øj', 'þ': 'θ', 'ng': 'ŋg', 'nk': 'ŋk', 'hv': 'xw', 'v': 'w', 'z': 't͡s', 'x': 'ks', 'ʀ': 'ʀ',
}, w => strip(w).toLowerCase());
const PROTO_FINNIC = mapper({ 'ä': 'æ', 'ö': 'ø', 'ü': 'y', 'ë': 'ɤ', 'š': 'ʃ', 'č': 't͡ʃ', 'c': 't͡s', "'": 'ʲ', 'ŋ': 'ŋ' }, w => longVowels(strip(w).replace(/ä/g, 'æ').replace(/ö/g, 'ø').replace(/ü/g, 'y').replace(/ë/g, 'ɤ')));
const PROTO_TURKIC = mapper({
  'ā': 'aː', 'ē': 'eː', 'ī': 'iː', 'ō': 'oː', 'ū': 'uː', 'ǖ': 'yː', 'ǟ': 'æː', 'ȫ': 'øː', '̄': 'ː',
  'ä': 'æ', 'ï': 'ɯ', 'ö': 'ø', 'ü': 'y', 'ẹ': 'e', 'č': 't͡ʃ', 'š': 'ʃ', 'ĺ': 'lʲ', 'ń': 'ɲ', 'ŕ': 'rʲ', 'y': 'j', 'T': 't',
  'ʸ': '', 'ᶴ': '', 'ᶻ': '',
}, w => strip(w));
const PMP = w => acdIpa(strip(w).replace(/ʀ/g, 'R'), Object.assign({}, ACD_MAP, { x: 'x' }));
// Tagalog spelling is close to phonemic; eSpeak has no Tagalog voice
const TAGALOG = mapper({ 'ng': 'ŋ', 'y': 'j', 'r': 'ɾ', 'ñ': 'ɲ', '-': 'ʔ' }, w => w.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, ''));

// the romanization Wiktionary gives for an entry (Armenian, Georgian, Japanese, Prakrit ...)
const romanOf = (w, d) => { const f = d && (d.forms || []).find(x => (x.tags || []).includes('romanization')); return f ? f.form : w; };
const viaRoman = table => (w, d) => table(romanOf(w, d));
// IAST (Sanskrit, Pali and Prakrit romanization), written in the conventions of Wiktionary's own
// Sanskrit IPA so the two sides of a Sanskrit > Pali or Prakrit pair don't differ by notation:
// short a as ɐ, ā as ɑː, c j as t͡ɕ d͡ʑ, plain t d. Panini has no breathy series, so bh dh gh jh
// become aspirated voiced stops (ʱ is read as aspiration); anusvara ṃ is written as m.
const IAST = mapper({
  'kh': 'kʰ', 'gh': 'gʱ', 'ch': 't͡ɕʰ', 'jh': 'd͡ʑʱ', 'ṭh': 'ʈʰ', 'ḍh': 'ɖʱ', 'th': 'tʰ', 'dh': 'dʱ', 'ph': 'pʰ', 'bh': 'bʱ',
  'ā': 'ɑː', 'a': 'ɐ', 'ī': 'iː', 'ū': 'uː', 'e': 'eː', 'o': 'oː', 'ĕ': 'e', 'ŏ': 'o', 'ai': 'ɐj', 'au': 'ɐw', 'ṛ': 'r̩', 'ṝ': 'r̩', 'ḷ': 'l̩',
  'ṅ': 'ŋ', 'ñ': 'ɲ', 'ṭ': 'ʈ', 'ḍ': 'ɖ', 'ṇ': 'ɳ', 'ś': 'ɕ', 'ṣ': 'ʂ', 'c': 't͡ɕ', 'j': 'd͡ʑ', 'y': 'j', 'v': 'ʋ', 'ṃ': 'm', 'ṁ': 'm', 'ḥ': 'h',
}, w => strip(w).toLowerCase());
// Classical Armenian, Hübschmann–Meillet romanization; ʻ marks aspiration
const ARMENIAN = mapper({
  'pʻ': 'pʰ', 'tʻ': 'tʰ', 'kʻ': 'kʰ', 'cʻ': 't͡sʰ', 'čʻ': 't͡ʃʰ', 'ow': 'u', 'c': 't͡s', 'j': 'd͡z', 'č': 't͡ʃ', 'ǰ': 'd͡ʒ', 'ł': 'ɫ', 'ṙ': 'r', 'r': 'ɾ',
  'š': 'ʃ', 'ž': 'ʒ', 'x': 'χ', 'ō': 'o', 'ē': 'e', 'y': 'j', 'ɫ': 'ɫ',
}, w => strip(w).toLowerCase());
// Georgian national romanization; the ejectives (ṗ ṭ ḳ q̇ ç ċ) are written plain, as Panini has no
// ejectives (eSpeak's Georgian drops them too)
const GEORGIAN = mapper({
  'ṗ': 'p', 'ṭ': 't', 'ḳ': 'k', 'q̇': 'q', 'ç': 't͡ʃ', 'ċ': 't͡s', 'c': 't͡s', 'č': 't͡ʃ', 'ʒ': 'd͡z', 'ǯ': 'd͡ʒ', 'š': 'ʃ', 'ž': 'ʒ', 'x': 'χ', 'ɣ': 'ʁ', 'y': 'j', 'ē': 'ej', 'ŏ': 'o',
}, w => strip(w).toLowerCase());
// Old Japanese (Frellesvig–Whitman style): ï ë ö are the "type B" vowels
const OLD_JAPANESE = mapper({ 'ï': 'ɨ', 'ë': 'ə', 'ö': 'ɵ', 'y': 'j', 'p': 'p', 'w': 'w', 'si': 'si', 'ti': 'ti', 'tu': 'tu', 'z': 'z', 'r': 'ɾ' }, w => strip(w).toLowerCase().replace(/[₁₂]/g, ''));
// modern Japanese, Hepburn romanization (Wiktionary's `roman`); eSpeak can't read kanji
const JAPANESE = mapper({
  'shi': 'ɕi', 'chi': 't͡ɕi', 'tsu': 't͡sɯ', 'fu': 'ɸɯ', 'sh': 'ɕ', 'ch': 't͡ɕ', 'j': 'd͡ʑ', 'ā': 'aː', 'ī': 'iː', 'ū': 'ɯː', 'ē': 'eː', 'ō': 'oː',
  'u': 'ɯ', 'r': 'ɾ', 'y': 'j', 'n\'': 'n', '-': '',
}, w => strip(w).toLowerCase().split(/[ ,]/)[0]);

const EDGES = [
  { id: 'lat', name: 'Latin', branch: 'Romance', attested: true, file: 'lat', ipa: 'wiktionary', ancVoice: 'la', date: 100, daughters: { Spanish: 'es', Italian: 'it', French: 'fr', Portuguese: 'pt', Romanian: 'ro', Catalan: 'ca' } },
  { id: 'non', name: 'Old Norse', branch: 'Germanic', attested: true, file: 'non', ipa: OLD_NORSE, date: 1200, daughters: { Icelandic: 'is', Swedish: 'sv', Danish: 'da', 'Norwegian Bokmål': 'nb', Norwegian: 'nb' } },
  { id: 'fin', name: 'Proto-Finnic', branch: 'Finnic', file: 'urj-fin-pro', ipa: PROTO_FINNIC, date: 0, daughters: { Finnish: 'fi', Estonian: 'et' } },
  { id: 'trk', name: 'Proto-Turkic', branch: 'Turkic', file: 'trk-pro', ipa: PROTO_TURKIC, date: -500, daughters: { Turkish: 'tr', Azerbaijani: 'az', Kazakh: 'kk', Kyrgyz: 'ky', Uzbek: 'uz', Tatar: 'tt', Bashkir: 'ba' } },
  // ---- attested ancestors added 2026-11-30 (branch: related ancestors are held out together) ----
  { id: 'san', name: 'Sanskrit', branch: 'Indo-Aryan', attested: true, file: 'sanskrit', ipa: 'wiktionary', date: -500,
    // modern words only through a Middle Indo-Aryan stage: words listed straight under Sanskrit
    // include learned borrowings (tatsamas) that Wiktionary doesn't tag
    via: /Prakrit|Pali|Apabhramsa/, daughterTo: { Pali: -300, Prakrit: 300 },
    daughters: { Pali: IAST, Prakrit: IAST, Hindi: 'hi', Bengali: 'bn', Marathi: 'mr', Gujarati: 'gu', Assamese: 'as', Odia: 'or', Nepali: 'ne', Sinhalese: 'si', Urdu: 'ur', Punjabi: 'pa' },
    viaExempt: new Set(['Pali', 'Prakrit']) },
  { id: 'pra', name: 'Prakrit', branch: 'Indo-Aryan', attested: true, file: 'prakrit', ipa: viaRoman(IAST), date: 300,
    daughters: { Hindi: 'hi', Bengali: 'bn', Marathi: 'mr', Gujarati: 'gu', Assamese: 'as', Odia: 'or', Nepali: 'ne', Sinhalese: 'si', Urdu: 'ur', Punjabi: 'pa' } },
  { id: 'grc', name: 'Ancient Greek', branch: 'Greek', attested: true, file: 'ancient-greek', ipa: 'wiktionary', date: -400, daughters: { Greek: 'el' } },
  { id: 'sga', name: 'Old Irish', branch: 'Celtic', attested: true, file: 'old-irish', ipa: 'wiktionary', date: 800, daughters: { Irish: 'ga', 'Scottish Gaelic': 'gd' } },
  { id: 'mga', name: 'Middle Irish', branch: 'Celtic', attested: true, file: 'middle-irish', ipa: 'wiktionary', date: 1100, daughters: { Irish: 'ga', 'Scottish Gaelic': 'gd' } },
  { id: 'wlm', name: 'Middle Welsh', branch: 'Celtic', attested: true, file: 'middle-welsh', ipa: 'wiktionary', date: 1300, daughters: { Welsh: 'cy' } },
  { id: 'orv', name: 'Old East Slavic', branch: 'Slavic', attested: true, file: 'old-east-slavic', ipa: 'wiktionary', date: 1100, daughters: { Russian: 'ru', Ukrainian: 'uk', Belarusian: 'be' } },
  { id: 'zlw-opl', name: 'Old Polish', branch: 'Slavic', attested: true, file: 'old-polish', ipa: 'wiktionary', date: 1400, daughters: { Polish: 'pl' } },
  { id: 'ocs-cz', name: 'Old Czech', branch: 'Slavic', attested: true, file: 'old-czech', ipa: 'wiktionary', date: 1300, daughters: { Czech: 'cs' } },
  { id: 'xcl', name: 'Old Armenian', branch: 'Armenian', attested: true, file: 'old-armenian', ipa: viaRoman(ARMENIAN), date: 450, daughters: { Armenian: 'hy' } },
  { id: 'osp', name: 'Old Spanish', branch: 'Romance', attested: true, file: 'old-spanish', ipa: 'wiktionary', date: 1200, daughters: { Spanish: 'es' } },
  { id: 'gmh', name: 'Middle High German', branch: 'Germanic', attested: true, file: 'middle-high-german', ipa: 'wiktionary', date: 1200, daughters: { German: 'de', Luxembourgish: 'lb' } },
  { id: 'okm', name: 'Middle Korean', branch: 'Korean', attested: true, file: 'middle-korean', ipa: 'wiktionary', date: 1450, daughters: { Korean: 'ko' } },
  { id: 'oge', name: 'Old Georgian', branch: 'Kartvelian', attested: true, file: 'old-georgian', ipa: viaRoman(GEORGIAN), date: 500, daughters: { Georgian: 'ka' } },
  { id: 'ojp', name: 'Old Japanese', branch: 'Japonic', attested: true, file: 'old-japanese', ipa: viaRoman(OLD_JAPANESE), date: 750, daughters: { Japanese: JAPANESE } },
  { id: 'pmp', name: 'Proto-Malayo-Polynesian', branch: 'Malayo-Polynesian', file: 'poz-pro', ipa: PMP, date: -2500, daughters: { Malay: 'ms', Indonesian: 'id', Tagalog: TAGALOG, Hawaiian: 'haw' } },
];
const MODERN = 2000;

module.exports = { EDGES, MODERN };
