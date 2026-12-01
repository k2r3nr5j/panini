// Ancestor–descendant word pairs from English Wiktionary (via kaikki.org, CC BY-SA 4.0), one
// documented step at a time: Old English > Middle English > English, for the measured change model
// (docs/ROADMAP.md). Reads raw/wiktionary/ang.jsonl and enm.jsonl
// (https://kaikki.org/dictionary/Old English/ and .../Middle English/), writes raw/pairs/*.json.
//
// Pairs come from each ancestor entry's descendants tree. Anything Wiktionary marks as borrowed,
// learned, a calque, reshaped by analogy or uncertain is skipped: only regular inheritance counts.
// IPA: Old English from Wiktionary (phonemic); Middle English from Wiktionary where the entry has it,
// otherwise left empty for now; English is filled in later by eSpeak (tools/pairs-ipa.mjs).
//
// The other edges (tools/edges.js: Latin > Romance, Old Norse > Scandinavian, Proto-Finnic,
// Proto-Turkic, Proto-Malayo-Polynesian) take every daughter word found anywhere below the
// ancestor in its descendants tree (through subgroup labels and intermediate stages such as
// Old French), unless something on the path is marked as borrowed, learned and so on. The
// ancestor's IPA is Wiktionary's where the edge says so, else converted from its notation.
// Usage: node tools/extract-pairs.js [english] [edge ids ...]   (default: all)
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

async function edge(E) {
  const rows = [], seen = new Set();
  let lemmas = 0;
  for await (const d of entries(path.join(RAW, E.file + '.jsonl'))) {
    if (!isLemma(d) || !d.descendants) continue;
    lemmas++;
    const ipa = E.ipa === 'wiktionary' ? phonemic(d) : E.ipa(d.word, d);
    // the headword as Wiktionary spells it (Latin with macrons for long vowels), for eSpeak
    const cf = (d.forms || []).find(f => (f.tags || []).includes('canonical'));
    const canon = cf ? cf.form : d.word;
    if (!ipa) continue;
    const walk = (ds, viaSeen) => {
      for (const x of ds) {
        if (!ok(x)) continue; // a borrowed or learned node, and everything below it
        const voice = E.daughters[x.lang];
        const viaOk = !E.via || viaSeen || (E.viaExempt && E.viaExempt.has(x.lang));
        if (voice && x.word && viaOk) {
          const k = d.word + '|' + x.lang;
          if (!seen.has(k)) { seen.add(k); rows.push({ anc: d.word, ancCanon: canon, ancIpa: ipa, desc: clean(x.word), descRoman: x.roman || '', lang: x.lang, gloss: gloss(d), pos: d.pos }); }
        }
        walk(x.descendants || [], viaSeen || (E.via && E.via.test(x.lang || '')));
      }
    };
    walk(d.descendants, false);
  }
  fs.writeFileSync(path.join(OUT, E.id + '.json'), JSON.stringify(rows));
  const by = {}; for (const r of rows) by[r.lang] = (by[r.lang] || 0) + 1;
  console.log(`${E.name}: ${lemmas} lemmas with descendants, ${rows.length} pairs: ${Object.entries(by).map(([k, v]) => k + ' ' + v).join(', ')}`);
}

async function english() {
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
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const { EDGES } = require('./edges.js');
  const want = process.argv.slice(2);
  if (!want.length || want.includes('english')) await english();
  for (const E of EDGES) if (!want.length || want.includes(E.id)) await edge(E);
})();
