// Ancestor–descendant edges for the measured change model: which Wiktionary extract
// (raw/wiktionary/<file>.jsonl, from kaikki.org), how the ancestor's words become IPA, its date,
// and its daughter languages with the eSpeak NG voice that reads them.
// attested: the ancestor is a recorded language, not a reconstruction. Only attested edges are used
// to fit and test the model (reconstructions were made from these same daughters).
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

const EDGES = [
  { id: 'lat', name: 'Latin', attested: true, file: 'lat', ipa: 'wiktionary', ancVoice: 'la', date: 100, daughters: { Spanish: 'es', Italian: 'it', French: 'fr', Portuguese: 'pt', Romanian: 'ro', Catalan: 'ca' } },
  { id: 'non', name: 'Old Norse', attested: true, file: 'non', ipa: OLD_NORSE, date: 1200, daughters: { Icelandic: 'is', Swedish: 'sv', Danish: 'da', 'Norwegian Bokmål': 'nb', Norwegian: 'nb' } },
  { id: 'fin', name: 'Proto-Finnic', file: 'urj-fin-pro', ipa: PROTO_FINNIC, date: 0, daughters: { Finnish: 'fi', Estonian: 'et' } },
  { id: 'trk', name: 'Proto-Turkic', file: 'trk-pro', ipa: PROTO_TURKIC, date: -500, daughters: { Turkish: 'tr', Azerbaijani: 'az', Kazakh: 'kk', Kyrgyz: 'ky', Uzbek: 'uz', Tatar: 'tt', Bashkir: 'ba' } },
  { id: 'pmp', name: 'Proto-Malayo-Polynesian', file: 'poz-pro', ipa: PMP, date: -2500, daughters: { Malay: 'ms', Indonesian: 'id', Tagalog: TAGALOG, Hawaiian: 'haw' } },
];
const MODERN = 2000;

module.exports = { EDGES, MODERN };
