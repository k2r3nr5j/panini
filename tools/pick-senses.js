// Which translation table of the English Wiktionary belongs to each of Panini's meanings → tools/senses.json:
// meaning → [[word, part of speech, sense]].
// Meanings in NorthEuraLex: the table whose translations agree with the most of its word lists (by spelling),
// whatever its English headword. The others: the table of the same-named entry and part of speech that covers
// the most of Panini's languages, unless tools/senses-hand.js names another (read through by hand).
// Usage: node --max-old-space-size=8000 tools/pick-senses.js
const fs = require('fs'), path = require('path');
const { csv, raw } = require('./clics-lib.js'), D = require('../src/data.js');
const HAND = require('./senses-hand.js');
const K = JSON.parse(fs.readFileSync(path.join(__dirname, 'concept-keys.json'), 'utf8'));
const CODE = { arb: 'ar', hye: 'hy', bel: 'be', bul: 'bg', cat: 'ca', ces: 'cs', dan: 'da', nld: 'nl', ekk: 'et', fin: 'fi', fra: 'fr', kat: 'ka', deu: 'de', ell: 'el', heb: 'he', hin: 'hi', hun: 'hu', isl: 'is', gle: 'ga', ita: 'it', jpn: 'ja', kaz: 'kk', kor: 'ko', lat: 'la', lav: 'lv', lit: 'lt', nor: 'nb', pes: 'fa', pol: 'pl', por: 'pt', ron: 'ro', rus: 'ru', slk: 'sk', slv: 'sl', spa: 'es', swe: 'sv', tam: 'ta', tel: 'te', tur: 'tr', ukr: 'uk', cym: 'cy', eus: 'eu', ben: 'bn', cmn: 'cmn', azj: 'az', sqi: 'sq', kan: 'kn', mal: 'ml', khk: 'mn', uzn: 'uz', bre: 'br', hrv: 'sh' };
const bare = w => w.normalize('NFD').toLowerCase().replace(/[̀-ً̄̆-ْٰ֑-ׇ]/g, '').normalize('NFC').trim();
const P = new Map(csv(raw('northeuralex', 'parameters.csv')).map(p => [p.ID, K[p.Concepticon_ID]])), idx = new Map(), nLang = {};
for (const f of csv(raw('northeuralex', 'forms.csv'))) { const c = CODE[f.Language_ID], g = P.get(f.Parameter_ID); if (!c || !g) continue; const k = c + '|' + bare(f.Value); (idx.get(k) || idx.set(k, new Set()).get(k)).add(g); (nLang[g] = nLang[g] || new Set()).add(c); }
const agree = new Map(), byName = new Map(), size = new Map(), codes = new Set(Object.values(CODE));
for (const l of fs.readFileSync(raw('wiktionary-en', 'translations.jsonl'), 'utf8').split('\n')) {
  if (!l) continue; const d = JSON.parse(l), T = new Map(), seen = new Set();
  for (const [c, s, w] of d.t) {
    const k = d.w + '|' + d.p + '|' + s; if (!T.has(k)) T.set(k, new Set()); if (codes.has(c)) T.get(k).add(c);
    for (const g of idx.get(c + '|' + bare(w)) || []) { const q = k + '\t' + g + '\t' + c; if (!seen.has(q)) { seen.add(q); const a = agree.get(g) || agree.set(g, new Map()).get(g); a.set(k, (a.get(k) || 0) + 1); } }
  }
  for (const [k, cs] of T) { size.set(k, cs.size); const n = d.w.toLowerCase() + '|' + d.p; (byName.get(n) || byName.set(n, []).get(n)).push(k); }
}
const POS = { N: ['noun', 'name', 'num', 'pron'], V: ['verb'], A: ['adj', 'verb'], ADV: ['adv', 'prep', 'det', 'pron', 'adj', 'intj', 'conj', 'num'], NUM: ['num', 'noun'] };
const posOf = g => POS[D.POS[g]] || ((D.MEANINGS[g] || [])[0] === 'action' ? POS.V : (D.MEANINGS[g] || [])[0] === 'quality' ? POS.A : [...POS.N, ...POS.ADV]);
const out = {}, review = [], none = [];
for (const g of Object.keys(D.MEANINGS)) {
  const split = k => { const i = k.indexOf('|'), j = k.indexOf('|', i + 1); return [k.slice(0, i), k.slice(i + 1, j), k.slice(j + 1)]; };
  if (HAND[g] === null) { none.push(g); continue; }
  if (HAND[g]) { const [w, p, re] = HAND[g], c = (byName.get(w + '|' + p) || []).filter(k => !re || split(k)[2].toLowerCase().includes(re.toLowerCase())).sort((a, b) => size.get(b) - size.get(a)); if (c.length) { out[g] = [split(c[0])]; continue; } review.push(`!! ${g}: no table ${HAND[g].join(' / ')}`); }
  const a = [...(agree.get(g) || [])].map(([k, n]) => [k, n, n / Math.sqrt(size.get(k) + 5)]).sort((x, y) => y[2] - x[2]);
  if (a.length && a[0][1] >= 5) { out[g] = [split(a[0][0])]; if (a[0][1] < 9) review.push(`?  ${g}: ${split(a[0][0]).join(' / ')} (${a[0][1]})`); continue; }
  const nm = g.replace(/ \(.*/, '').toLowerCase(), c = posOf(g).flatMap((p, i) => (byName.get(nm + '|' + p) || []).map(k => [k, size.get(k) - i])).sort((x, y) => y[1] - x[1]);
  if (c.length && c[0][1] >= 3) { out[g] = [split(c[0][0])]; review.push(`   ${g}: ${split(c[0][0]).slice(1).join(' / ').slice(0, 70)} (${c[0][1]})`); } else none.push(g);
}
fs.writeFileSync(path.join(__dirname, 'senses.json'), JSON.stringify(out));
console.log(review.join('\n')); console.log(`${Object.keys(out).length} of ${Object.keys(D.MEANINGS).length} meanings have a table; none: ${none.join(', ')}`);
