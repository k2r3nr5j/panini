// Ancestor–descendant word pairs from English Wiktionary (via kaikki.org, CC BY-SA 4.0), one
// documented step at a time: Old English > Middle English > English, for the measured change model
// (docs/ROADMAP.md). Reads raw/wiktionary/ang.jsonl and enm.jsonl
// (https://kaikki.org/dictionary/Old English/ and .../Middle English/), writes raw/pairs/*.json.
//
// Pairs come from each ancestor entry's descendants tree. Anything Wiktionary marks as borrowed,
// learned, a calque, reshaped by analogy or uncertain is skipped: only regular inheritance counts.
// IPA: Old English from Wiktionary (phonemic); Middle English from Wiktionary where the entry has it,
// otherwise left empty for now; English is filled in later by eSpeak (tools/pairs-ipa.mjs).
// Usage: node tools/extract-pairs.js
const fs = require('fs');
const path = require('path');
const readline = require('readline');

const ROOT = path.join(__dirname, '..');
const RAW = path.join(ROOT, 'raw', 'wiktionary');
const OUT = path.join(ROOT, 'raw', 'pairs');
const POS = new Set(['noun', 'verb', 'adj', 'adv', 'num', 'pron', 'prep', 'conj', 'det', 'particle', 'postp', 'intj']);
const BAD = /borrow|learned|calque|reshaped|uncertain|influenced|remodel|rebuilt|analog|possibly|misspelling|hapax|superseded/i;

async function* entries(file) {
  const rl = readline.createInterface({ input: fs.createReadStream(file), crlfDelay: Infinity });
  for await (const line of rl) if (line) yield JSON.parse(line);
}
const isLemma = d => POS.has(d.pos) && (d.senses || []).some(s => !s.form_of && !s.alt_of && !(s.tags || []).includes('form-of'));
const gloss = d => { const s = (d.senses || []).find(s => s.glosses && !s.form_of); return s ? s.glosses[0] : ''; };
// first phonemic transcription; optional sounds in parentheses are kept (Chaucerian final -e)
function phonemic(d) {
  const ipas = (d.sounds || []).map(s => s.ipa).filter(Boolean);
  const p = ipas.find(x => x.startsWith('/')) || ipas[0];
  return p ? p.replace(/^[/[]|[/\]]$/g, '').split(/\s*[,~]\s*/)[0].replace(/[()]/g, '').trim() : '';
}
const clean = w => (w || '').replace(/^\*/, '').trim();
const ok = x => !BAD.test([...(x.tags || []), ...(x.raw_tags || [])].join(' '));

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  // Middle English lemmas: IPA, and their English descendants (one per entry, the first)
  const enmIpa = new Map(), enmEn = [];
  for await (const d of entries(path.join(RAW, 'enm.jsonl'))) {
    if (!isLemma(d)) continue;
    const ipa = phonemic(d);
    if (ipa && !enmIpa.has(d.word)) enmIpa.set(d.word, ipa);
    const x = (d.descendants || []).find(x => x.lang_code === 'en' && ok(x) && x.word);
    if (x) enmEn.push({ anc: d.word, ancIpa: ipa, desc: clean(x.word), gloss: gloss(d), pos: d.pos });
  }
  // Old English lemmas and their chains
  const angEnm = [], chains = [];
  const seen = new Set();
  for await (const d of entries(path.join(RAW, 'ang.jsonl'))) {
    if (!isLemma(d) || !d.descendants) continue;
    const ipa = phonemic(d);
    if (!ipa) continue;
    // Wiktionary lists spelling variants of one descendant separately (word, vord, weord ...):
    // keep one, the Middle English headword (it has an entry, usually with IPA), else the first
    const cands = d.descendants.filter(m => m.lang_code === 'enm' && ok(m) && m.word);
    const m = cands.find(x => enmIpa.has(clean(x.word))) || cands[0];
    if (m) {
      const me = clean(m.word), key = d.word + '>' + me;
      if (seen.has(key)) continue; seen.add(key);
      angEnm.push({ anc: d.word, ancIpa: ipa, desc: me, descIpa: enmIpa.get(me) || '', gloss: gloss(d), pos: d.pos });
      const e = (m.descendants || []).find(e => e.lang_code === 'en' && ok(e) && e.word);
      if (e) chains.push({ ang: d.word, angIpa: ipa, enm: me, enmIpa: enmIpa.get(me) || '', en: clean(e.word), gloss: gloss(d), pos: d.pos });
    }
  }
  for (const p of enmEn) p.ancIpa = p.ancIpa || enmIpa.get(p.anc) || '';
  const write = (name, rows) => fs.writeFileSync(path.join(OUT, name), JSON.stringify(rows));
  write('ang-enm.json', angEnm); write('enm-en.json', enmEn); write('ang-enm-en.json', chains);
  const withIpa = rows => rows.filter(r => r.descIpa || r.enmIpa).length;
  console.log(`Old English > Middle English: ${angEnm.length} pairs (${withIpa(angEnm)} with Middle English IPA)`);
  console.log(`Middle English > English: ${enmEn.length} pairs (${enmEn.filter(r => r.ancIpa).length} with Middle English IPA)`);
  console.log(`whole chains: ${chains.length} (${withIpa(chains)} with Middle English IPA)`);
  console.log('examples:', chains.slice(0, 8).map(c => `${c.ang} /${c.angIpa}/ > ${c.enm} /${c.enmIpa}/ > ${c.en}`).join('\n  '));
})();
