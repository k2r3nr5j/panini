// Fill in modern English IPA for the extracted pairs (raw/pairs/*.json) with eSpeak NG (British
// English voice), and parse every IPA string into Panini's segments to check it can be read.
// Usage: node tools/pairs-ipa.mjs
import fs from 'fs';
import path from 'path';
import { createRequire } from 'module';
import { fileURLToPath } from 'url';
import { wordsToIpa } from './espeak-node.mjs';
const require = createRequire(import.meta.url);
const Ph = require('../src/phonology.js');
const S = require('../src/speech.js');
const DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'raw', 'pairs');

const unknown = new Map();
const check = s => { if (!s) return false; const r = Ph.parse(s); r.unknown.forEach(u => unknown.set(u, (unknown.get(u) || 0) + 1)); return r.unknown.length === 0 && r.segs.length > 0; };
const load = n => JSON.parse(fs.readFileSync(path.join(DIR, n), 'utf8'));
const save = (n, rows) => fs.writeFileSync(path.join(DIR, n), JSON.stringify(rows));
const enmEn = load('enm-en.json'), chains = load('ang-enm-en.json');
const words = [...new Set([...enmEn.map(r => r.desc), ...chains.map(r => r.en)])].filter(w => /^[a-zA-Z' -]+$/.test(w));
const raw = await wordsToIpa(words, 'en');
const en = new Map(words.map((w, i) => [w, S.cleanEspeakIpa(raw[i]).ipa]));
for (const r of enmEn) r.descIpa = en.get(r.desc) || '';
for (const r of chains) r.enIpa = en.get(r.en) || '';
save('enm-en.json', enmEn); save('ang-enm-en.json', chains);
// the other edges (tools/edges.js): daughters by eSpeak voice, or by a spelling table where eSpeak has none
const { EDGES } = require('./edges.js');
for (const E of EDGES) {
  const file = path.join(DIR, E.id + '.json');
  if (!fs.existsSync(file)) continue;
  const rows = JSON.parse(fs.readFileSync(file, 'utf8'));
  const byVoice = new Map();
  for (const r of rows) { const v = E.daughters[r.lang]; if (!byVoice.has(v)) byVoice.set(v, []); byVoice.get(v).push(r); }
  for (const [v, rs] of byVoice) {
    if (typeof v === 'function') { for (const r of rs) r.descIpa = v(r.descRoman || r.desc); continue; }
    // Wiktionary marks stress on Slavic words (ру́да, vȁda); eSpeak reads its own stress, so the marks go
    const STRESSED = new Set(['ru', 'uk', 'be', 'bg', 'mk', 'sr', 'hr', 'sl']);
    const ws = rs.map(r => { const w = r.desc.replace(/[\[\]]/g, ''); return STRESSED.has(v) ? w.normalize('NFD').replace(/[\u0300\u0301\u030F\u0311]/g, '').normalize('NFC') : w; });
    const out = await wordsToIpa(ws, v);
    rs.forEach((r, i) => { const c = S.cleanEspeakIpa(out[i]); r.descIpa = c.switched ? '' : c.ipa; });
  }
  if (E.ancVoice) { // the ancestor read by eSpeak too, from its headword spelling
    const out = await wordsToIpa(rows.map(r => (r.ancCanon || r.anc).replace(/[\[\]]/g, '')), E.ancVoice);
    rows.forEach((r, i) => { const c = S.cleanEspeakIpa(out[i]); r.ancIpaEs = c.switched ? '' : c.ipa; });
  }
  fs.writeFileSync(file, JSON.stringify(rows));
  const clean = rows.filter(r => check(r.ancIpa) && check(r.descIpa)).length;
  console.log(`${E.name}: ${rows.length} pairs, ${clean} parse cleanly on both sides`);
}

// how many IPA strings Panini's parser reads cleanly
const angEnm = load('ang-enm.json');
const stat = (name, rows, a, b) => { const both = rows.filter(r => r[a] && r[b]); const clean = both.filter(r => check(r[a]) && check(r[b])); console.log(`${name}: ${both.length} with IPA on both sides, ${clean.length} parse cleanly`); };
stat('Old English > Middle English', angEnm, 'ancIpa', 'descIpa');
stat('Middle English > English', enmEn, 'ancIpa', 'descIpa');
console.log('symbols the parser skips:', [...unknown].sort((a, b) => b[1] - a[1]).slice(0, 20).map(([k, n]) => `${JSON.stringify(k)} ${n}`).join(', '));
