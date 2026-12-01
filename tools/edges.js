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

// ---- third round (2026-11-30): scholarly transcriptions and spelling tables ----
// strip stress and tone accents (acute, grave, double grave, inverted breve) but keep letters
// that carry them as part of the letter (ā, č, ę, ǫ ...)
const unaccent = w => w.normalize('NFD').replace(/[\u0300\u0301\u030B\u030F\u0311]/g, '').normalize('NFC');
// the shared table for transcriptions of Uralic, Slavic, Iranian and other scholarly romanizations;
// y is j (Japonic, Iranian) or ɨ (Russian-based transliterations of Samoyedic, Permic, Kildin Sami)
const COMMON = {
  'č': 't͡ʃ', 'š': 'ʃ', 'ž': 'ʒ', 'ǯ': 'd͡ʒ', 'ʒ': 'd͡z', 'dž': 'd͡ʒ', 'dz': 'd͡z', 'c': 't͡s', 'ń': 'ɲ', 'ň': 'ɲ', 'ś': 'ɕ', 'ź': 'ʑ', 'ć': 't͡ɕ',
  'ď': 'ɟ', 'ť': 'c', 'ľ': 'ʎ', 'ĺ': 'lʲ', 'ŕ': 'rʲ', 'ʹ': 'ʲ', 'ʼ': 'ʔ', 'ä': 'æ', 'ö': 'ø', 'ü': 'y', 'å': 'ɔ',
  'ā': 'aː', 'ē': 'eː', 'ī': 'iː', 'ō': 'oː', 'ū': 'uː', 'ȳ': 'yː', 'ǟ': 'æː', 'ȫ': 'øː', 'ǖ': 'yː', 'ë': 'ə', 'ê': 'ɘ', 'ô': 'ɵ', 'â': 'ɐ', 'õ': 'ɘ',
  'đ': 'ð', 'ŧ': 'θ', 'δ': 'ð', 'ǩ': 'c', 'ǧ': 'ɟ', 'ı': 'ɯ',
};
const translit = (yAs, extra, keepAccents) => mapper(Object.assign({}, COMMON, { y: yAs }, extra || {}), w => (keepAccents ? strip(w) : unaccent(strip(w))).toLowerCase());
const TRANS_J = translit('j'), TRANS_Y = translit('ɨ');
// Proto-Slavic: the yers ь ъ as short ɪ ʊ, ě as long æː, nasal ę ǫ; a i u y were long
const PROTO_SLAVIC = translit('ɨː', { 'ь': 'ɪ', 'ъ': 'ʊ', 'ě': 'æː', 'ę': 'ẽ', 'ǫ': 'õ', 'a': 'aː', 'i': 'iː', 'u': 'uː', 'v': 'ʋ' });
// Proto-West Germanic: þ ð ƀ ǥ, hw, nasal vowels with ogonek
const PROTO_WEST_GERMANIC = translit('j', { 'þ': 'θ', 'ƀ': 'β', 'ǥ': 'ɣ', 'hw': 'xʷ', 'ą': 'ã', 'į': 'ĩ', 'ų': 'ũ', 'ǭ': 'õː', 'ę': 'ẽ' });
const PROTO_CELTIC = translit('j', { 'φ': 'ɸ', 'w': 'w' });
// Proto-Iranian: H (a laryngeal) is dropped; ć ȷ́ are the affricates of the satem series
const PROTO_IRANIAN_T = translit('j', { 'ć': 't͡s', 'ȷ́': 'd͡z', 'ǰ': 'd͡ʒ', 'ṛ': 'r̩', 'ŕ': 'r̩' });
const PROTO_IRANIAN = w => PROTO_IRANIAN_T(w.replace(/H/g, ''));
// Proto-Sami: ë is the reduced vowel
const PROTO_SAMI = translit('j', { 'ë': 'ə' });
// Sami spelling (Northern, Lule, Inari, Skolt, Pite, Southern, Ume): á is a letter, not an accent
// doubled vowel letters are long; Skolt's ʹ after a vowel (palatalized syllable) is lost, as Panini can't attach it to a syllable
const SAMI_T = translit('y', { 'á': 'a', 'z': 'd͡z', 'ʹ': 'ʲ' }, true);
const SAMI = w => SAMI_T(longVowels(w.toLowerCase()));
// Old Anatolian Turkish, in Wiktionary's Turkish-style romanization
const OLD_ANATOLIAN_TURKISH = mapper({ 'c': 'd͡ʒ', 'ç': 't͡ʃ', 'ş': 'ʃ', 'ı': 'ɯ', 'ö': 'ø', 'ü': 'y', 'ğ': 'ɣ', 'ä': 'æ', 'ā': 'aː', 'ē': 'eː', 'ī': 'iː', 'ō': 'oː', 'ū': 'uː', 'y': 'j', 'j': 'ʒ', 'ḳ': 'q', 'ż': 'z', 'ṣ': 's', 'ṭ': 't', 'ḥ': 'h', 'ẕ': 'z', 'ẓ': 'z', 'ʿ': 'ʔ', 'ʾ': 'ʔ', "'": 'ʔ' }, w => strip(w).toLowerCase());
// Javanese and Balinese romanization: plain e is ə, é è are e ɛ; dh th are retroflex
const JAVANESE = mapper({ 'é': 'e', 'è': 'ɛ', 'ê': 'ə', 'e': 'ə', 'ô': 'ɔ', 'dh': 'ɖ', 'th': 'ʈ', 'ng': 'ŋ', 'ny': 'ɲ', 'c': 't͡ʃ', 'j': 'd͡ʒ', 'y': 'j' }, w => strip(w).toLowerCase());
// Nheengatu spelling: y is ɨ, x ʃ, the acute marks stress
const NHEENGATU = mapper({ 'x': 'ʃ', 'nh': 'ɲ', 'tx': 't͡ʃ', 'y': 'ɨ', 'r': 'ɾ', 'ç': 's' }, w => unaccent(strip(w)).toLowerCase());
// Galician spelling (eSpeak has no Galician): x is ʃ, z and c before e i are θ
const GALICIAN = mapper({ 'x': 'ʃ', 'll': 'ʎ', 'ñ': 'ɲ', 'nh': 'ŋ', 'ch': 't͡ʃ', 'qu': 'k', 'gu': 'g', 'ce': 'θe', 'ci': 'θi', 'c': 'k', 'z': 'θ', 'h': '', 'rr': 'r', 'r': 'ɾ', 'v': 'b', 'y': 'j' }, w => unaccent(strip(w)).toLowerCase());
const RYUKYUAN = (w) => JAPANESE(w);
const RYUKYU_LANGS = ['Okinawan', 'Kunigami', 'Miyako', 'Yaeyama', 'Yonaguni', 'Yoron', 'Northern Amami Ōshima', 'Southern Amami Ōshima', 'Okinoerabu', 'Kikai', 'Tokunoshima'];

const EDGES = [
  { id: 'lat', name: 'Latin', branch: 'Romance', attested: true, file: 'lat', ipa: 'wiktionary', ancVoice: 'la', date: 100, daughters: { Spanish: 'es', Italian: 'it', French: 'fr', Portuguese: 'pt', Romanian: 'ro', Catalan: 'ca' } },
  { id: 'non', name: 'Old Norse', branch: 'Germanic', attested: true, file: 'non', ipa: OLD_NORSE, date: 1200, daughters: { Icelandic: 'is', Swedish: 'sv', Danish: 'da', 'Norwegian Bokmål': 'nb', Norwegian: 'nb' } },
  { id: 'fin', name: 'Proto-Finnic', branch: 'Uralic', file: 'urj-fin-pro', ipa: PROTO_FINNIC, date: 0, daughters: { Finnish: 'fi', Estonian: 'et' } },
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
  // ---- third round: recorded ancestors ----
  { id: 'roa-ogp', name: 'Old Galician-Portuguese', branch: 'Romance', attested: true, file: 'old-galician-portuguese', ipa: 'wiktionary', date: 1250, daughters: { Portuguese: 'pt', Galician: GALICIAN } },
  { id: 'trk-oat', name: 'Old Anatolian Turkish', branch: 'Turkic', attested: true, file: 'old-anatolian-turkish', ipa: viaRoman(OLD_ANATOLIAN_TURKISH), date: 1300, daughters: { Turkish: 'tr', Azerbaijani: 'az' } },
  { id: 'tpw', name: 'Old Tupi', branch: 'Tupian', attested: true, file: 'old-tupi', ipa: 'wiktionary', date: 1600, daughters: { Nheengatu: NHEENGATU } },
  { id: 'kaw', name: 'Old Javanese', branch: 'Malayo-Polynesian', attested: true, file: 'old-javanese', ipa: 'wiktionary', date: 900, daughters: { Javanese: JAVANESE, Balinese: JAVANESE } },
  // ---- third round: reconstructed ancestors (table cells only; never fitted or tested on) ----
  { id: 'gem-pro', name: 'Proto-Germanic', branch: 'Germanic', file: 'proto-germanic', ipa: 'wiktionary', date: -500, daughters: { English: 'en', German: 'de', Dutch: 'nl', Icelandic: 'is', Swedish: 'sv', Danish: 'da', 'Norwegian Bokmål': 'nb', Afrikaans: 'af', Luxembourgish: 'lb' } },
  { id: 'gmw-pro', name: 'Proto-West Germanic', branch: 'Germanic', file: 'proto-west-germanic', ipa: PROTO_WEST_GERMANIC, date: 400, daughters: { English: 'en', German: 'de', Dutch: 'nl', Afrikaans: 'af', Luxembourgish: 'lb' } },
  { id: 'sla-pro', name: 'Proto-Slavic', branch: 'Slavic', file: 'proto-slavic', ipa: PROTO_SLAVIC, date: 600, daughters: { Russian: 'ru', Ukrainian: 'uk', Belarusian: 'be', Polish: 'pl', Czech: 'cs', Slovak: 'sk', Slovene: 'sl', Bulgarian: 'bg', Macedonian: 'mk', 'Serbo-Croatian': 'hr' } },
  { id: 'cel-pro', name: 'Proto-Celtic', branch: 'Celtic', file: 'proto-celtic', ipa: PROTO_CELTIC, date: -800, daughters: { Irish: 'ga', 'Scottish Gaelic': 'gd', Welsh: 'cy' } },
  { id: 'ira-pro', name: 'Proto-Iranian', branch: 'Iranian', file: 'proto-iranian', ipa: PROTO_IRANIAN, date: -1500, daughters: { Persian: 'fa', 'Northern Kurdish': 'ku', Pashto: TRANS_J, 'Central Kurdish': TRANS_J } },
  { id: 'smi-pro', name: 'Proto-Sami', branch: 'Uralic', file: 'proto-sami', ipa: PROTO_SAMI, date: 0, daughters: { 'Northern Sami': SAMI, 'Lule Sami': SAMI, 'Inari Sami': SAMI, 'Skolt Sami': SAMI, 'Pite Sami': SAMI, 'Southern Sami': SAMI, 'Ume Sami': SAMI, 'Kildin Sami': TRANS_Y } },
  { id: 'syd-pro', name: 'Proto-Samoyedic', branch: 'Uralic', file: 'proto-samoyedic', ipa: TRANS_J, date: -500, daughters: { 'Tundra Nenets': TRANS_Y, 'Forest Nenets': TRANS_Y, 'Forest Enets': TRANS_Y, 'Northern Selkup': TRANS_Y, Nganasan: TRANS_Y, Kamassian: TRANS_Y, Mator: TRANS_Y } },
  { id: 'urj-prm-pro', name: 'Proto-Permic', branch: 'Uralic', file: 'proto-permic', ipa: TRANS_J, date: 800, daughters: { 'Komi-Zyrian': TRANS_Y, Udmurt: TRANS_Y, 'Komi-Permyak': TRANS_Y } },
  { id: 'jpx-pro', name: 'Proto-Japonic', branch: 'Japonic', file: 'proto-japonic', ipa: TRANS_J, date: -500, daughters: Object.assign({ Japanese: JAPANESE }, Object.fromEntries(RYUKYU_LANGS.map(l => [l, RYUKYUAN]))) },
  { id: 'jpx-ryu-pro', name: 'Proto-Ryukyuan', branch: 'Japonic', file: 'proto-ryukyuan', ipa: TRANS_J, date: 1000, daughters: Object.fromEntries(RYUKYU_LANGS.map(l => [l, RYUKYUAN])) },
  { id: 'pmp', name: 'Proto-Malayo-Polynesian', branch: 'Malayo-Polynesian', file: 'poz-pro', ipa: PMP, date: -2500, daughters: { Malay: 'ms', Indonesian: 'id', Tagalog: TAGALOG, Hawaiian: 'haw' } },
];
const MODERN = 2000;

module.exports = { EDGES, MODERN };
