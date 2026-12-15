// The translation tables of the English Wiktionary (CC BY-SA 4.0), as extracted by kaikki.org (Ylönen 2022):
// streams the 3.4 GB English file and keeps only each entry's translations.
// → raw/wiktionary-en/translations.jsonl: { w: word, p: part of speech, g: [first glosses], t: [[code, sense, word, roman, tags]] }
// Usage: curl -s <url> | node tools/fetch-translations.js   (url: https://kaikki.org/dictionary/English/kaikki.org-dictionary-English.jsonl)
const fs = require('fs'), path = require('path'), rl = require('readline').createInterface({ input: process.stdin, crlfDelay: Infinity });
const out = fs.createWriteStream(path.join(__dirname, '..', 'raw', 'wiktionary-en', 'translations.jsonl')); let n = 0, k = 0;
rl.on('line', l => {
  n++; if (!l.includes('"translations"')) return; let d; try { d = JSON.parse(l); } catch (_) { return; }
  const t = [...(d.translations || []), ...(d.senses || []).flatMap(s => (s.translations || []).map(x => Object.assign({ sense: (s.glosses || [''])[0] }, x)))].filter(x => x.word);
  if (t.length < 3) return; k++;
  out.write(JSON.stringify({ w: d.word, p: d.pos, g: (d.senses || []).slice(0, 8).map(s => (s.glosses || [''])[0]), t: t.map(x => [x.lang_code || x.code, x.sense || '', x.word, x.roman || '', (x.tags || []).join(' ')]) }) + '\n');
}).on('close', () => out.end(() => console.log(`${n} entries read, ${k} with translations`)));
