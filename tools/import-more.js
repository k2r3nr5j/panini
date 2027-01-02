// More words for the starting languages: every meaning in src/data.js that a list lacks, from
//   tables  the English Wiktionary's translation tables (tools/fetch-translations.js), one sense per
//           meaning (tools/senses.json, tools/pick-senses.js)
//   dict    the dictionaries of old languages in raw/wiktionary (kaikki.org), by their glosses
//   clics   the word lists behind CLICS 4
// Spellings, romanizations and other transcriptions are turned into the list's own notation by a
// converter learned from the words it already has (tools/transcribe.js); each is scored on held-out words, a
// word uses the best one that can read it, and converters with more than MAX_ERR of sounds wrong are not used.
// Appends to data/langs/<id>.js (a rerun replaces what it added) and writes src/lexdata-more.js (counts).
// Run after import-northeuralex.js and import-ancient.js. Usage: node --max-old-space-size=8000 tools/import-more.js [ids]
const fs = require('fs'), path = require('path');
// a file's lines, read in pieces: some dictionaries are longer than the longest string node allows
function* eachLine(file) {
  const fd = fs.openSync(file, 'r'), buf = Buffer.alloc(1 << 24), dec = new (require('string_decoder').StringDecoder)('utf8'); let rest = '', n;
  while ((n = fs.readSync(fd, buf, 0, buf.length)) > 0) { const parts = (rest + dec.write(buf.subarray(0, n))).split('\n'); rest = parts.pop(); yield* parts; }
  fs.closeSync(fd); if (rest) yield rest;
}
const { csv, raw, glottolog, varieties, concepts } = require('./clics-lib.js');
const D = require('../src/data.js'), Ph = require('../src/phonology.js'), FAM = require('./clics-families.json');
const { latinStress } = require('./import-northeuralex.js'), { IECOR, SAGART } = require('./import-ancient.js');
const { train, heldOut, units, editDist } = require('./transcribe.js');
const ROOT = path.join(__dirname, '..'), MAX_ERR = 0.3, only = process.argv.slice(2).filter(x => x !== '--check'), CHECK = process.argv.includes('--check'); // --check: writes nothing, lists letters of the added words that the converter has hardly seen
const K = JSON.parse(fs.readFileSync(path.join(__dirname, 'concept-keys.json'), 'utf8')), SENSES = JSON.parse(fs.readFileSync(path.join(__dirname, 'senses.json'), 'utf8'));
// Panini id → Wiktionary codes; → eSpeak voice; → dictionary file
const CODE = { pie: 'ine-pro', abk: 'ab', ady: 'ady', sqi: 'sq', arb: 'ar', hye: 'hy', ava: 'av', azj: 'az', bak: 'ba', eus: 'eu', bel: 'be', ben: 'bn', bre: 'br', bul: 'bg', cat: 'ca', che: 'ce', chv: 'cv', hrv: 'sh hbs', ces: 'cs', dan: 'da', nld: 'nl', eng: 'en', ekk: 'et', fin: 'fi', fra: 'fr', kat: 'ka', deu: 'de', ell: 'el', kal: 'kl', heb: 'he', hin: 'hi', hun: 'hu', isl: 'is', gle: 'ga', ita: 'it', jpn: 'ja', kan: 'kn', kaz: 'kk', koi: 'koi', kor: 'ko', kmr: 'kmr ku', lat: 'la', lav: 'lv', lit: 'lt', mal: 'ml', mhr: 'chm mhr', khk: 'mn', sme: 'se', nor: 'nb no', oss: 'os', pbu: 'ps', pes: 'fa', pol: 'pl', por: 'pt', ron: 'ro', rus: 'ru', slk: 'sk', slv: 'sl', spa: 'es', swe: 'sv', tam: 'ta', tat: 'tt', tel: 'te', tur: 'tr', ukr: 'uk', uzn: 'uz', cym: 'cy', koine: 'grc', cnx: 'kw', 'cnx-m': 'kw cnx', chu: 'cu', 'ces-o': 'zlw-ocs', 'pol-o': 'zlw-opl', 'gmh-sv': 'gmq-osw', 'cat-o': 'roa-oca', vsn: 'sa', otb: 'otb', map: 'map-pro', pmp: 'poz-pro', poc: 'poz-oce-pro', bua: 'bua bxr', ale: 'ale', ain: 'ain', cmn: 'cmn zh' };
const VOICE = { sqi: 'sq', arb: 'ar', hye: 'hy', azj: 'az', bak: 'ba', eus: 'eu', bel: 'be', ben: 'bn', bul: 'bg', cat: 'ca', chv: 'cv', hrv: 'hr', ces: 'cs', dan: 'da', nld: 'nl', eng: 'en', ekk: 'et', fin: 'fi', fra: 'fr', kat: 'ka', deu: 'de', ell: 'el', kal: 'kl', heb: 'he', hin: 'hi', hun: 'hu', isl: 'is', gle: 'ga', ita: 'it', jpn: 'ja', kan: 'kn', kaz: 'kk', kor: 'ko', kmr: 'ku', lat: 'la', lav: 'lv', lit: 'lt', mal: 'ml', nor: 'nb', pes: 'fa', pol: 'pl', por: 'pt', ron: 'ro', rus: 'ru', slk: 'sk', slv: 'sl', spa: 'es', swe: 'sv', tam: 'ta', tat: 'tt', tel: 'te', tur: 'tr', ukr: 'uk', uzn: 'uz', cym: 'cy', cmn: 'cmn', smj: 'smj' };
const DICT = { pie: 'pie', grc: 'ancient-greek', koine: 'ancient-greek', ang: 'ang', non: 'non', vsn: 'sanskrit', sga: 'old-irish', xcl: 'old-armenian', goh: 'old-high-german', gmh: 'middle-high-german', dum: 'middle-dutch', osp: 'old-spanish', 'ces-o': 'old-czech', 'pol-o': 'old-polish', osx: 'old-saxon', ofs: 'old-frisian', 'gmh-sv': 'old-swedish', wlm: 'middle-welsh', pli: 'pali', got: 'gothic', chu: 'old-church-slavonic', hit: 'hittite', txb: 'tocharian-b', xto: 'tocharian-a', dlm: 'dalmatian', pox: 'polabian', txg: 'tangut', pmp: 'poz-pro', lat: 'lat' };
const langs = D.LANGUAGES.filter(l => !only.length || only.includes(l.id)), codeOf = id => (CODE[id] || id).split(' ');
const bareTokens = w => [...w.normalize('NFC').toLowerCase().replace(/[()*\[\]]/g, '')].filter(c => !/[\s.,;!?‌‍]/.test(c));
const ipaTokens = w => { try { return units(w.replace(/[\/\[\]()_.ˌ‿]/g, '').split(/[,~]/)[0]); } catch (_) { return []; } };
const norm = w => w.normalize('NFC').toLowerCase().replace(/[()*]/g, '').trim();
// vowel marks that tables print and lists don't: Arabic and Hebrew points, Cyrillic stress, Latin macrons and acutes
const bare = w => norm(w).normalize('NFD').replace(/[̀-ً̄̆-ْٰ֑-ׇ]/g, '').normalize('NFC');

function base(id) { const f = path.join(ROOT, 'data', 'langs', id + '.js'); if (!fs.existsSync(f)) return null; const src = fs.readFileSync(f, 'utf8'), n = +((/\+(\d+) words added/.exec(src) || [])[1] || 0); const text = JSON.parse(/ = ("(?:[^"\\]|\\.)*");/.exec(src)[1]); const lines = text.split('\n'); return { f, src, lines: n ? lines.slice(0, -n) : lines }; }
const head = s => s.split('\n')[0].replace(/ \+\d+ words added.*$/, '');

(async () => {
  const espeak = await import('./espeak-node.mjs');
  // known spellings of the lists: id → meaning → [spelling]
  const spell = {}, put = (id, g, w) => { if (g && w) ((spell[id] = spell[id] || new Map()).get(g) || spell[id].set(g, []).get(g)).push(w); };
  { const P = new Map(csv(raw('northeuralex', 'parameters.csv')).map(p => [p.ID, K[p.Concepticon_ID]])); for (const f of csv(raw('northeuralex', 'forms.csv'))) put(f.Language_ID, P.get(f.Parameter_ID), f.Value); }
  for (const [src, T] of [['iecor', IECOR], ['sagartst', SAGART]]) { const P = new Map(csv(raw(src, 'parameters.csv')).map(p => [p.ID, K[p.Concepticon_ID] || p.Name])); for (const f of csv(raw(src, 'forms.csv'))) if (T[f.Language_ID]) put(T[f.Language_ID][0], P.get(f.Parameter_ID), f.Form || f.Value); }
  // translations: code → meaning → [[word, roman]]
  const want = new Map(); for (const [g, s] of Object.entries(SENSES)) if (s) for (const [w, p, sense] of s) { const k = w + '|' + p + '|' + sense; (want.get(k) || want.set(k, []).get(k)).push(g); }
  const tab = new Map();
  for (const l of eachLine(raw('wiktionary-en', 'translations.jsonl'))) { if (!l) continue; const d = JSON.parse(l); for (const [c, s, w, r, t] of d.t) { const gs = want.get(d.w + '|' + d.p + '|' + s); if (!gs || /obsolete|archaic|dialect|rare|slang|vulgar|regional|dated|plural/.test(t)) continue; if (!tab.has(c)) tab.set(c, new Map()); const m = tab.get(c); for (const g of gs) (m.get(g) || m.set(g, []).get(g)).push([w, r]); } }
  // CLICS word lists by glottocode
  const C = concepts(), cl = new Map(); for (const v of varieties(glottolog())) { if (v.src === 'northeuralex' || v.src === 'iecor') continue; for (const [c, ws] of v.words) for (const g of C.get(c).gs) { const k = v.glottocode; if (!cl.has(k)) cl.set(k, new Map()); const m = cl.get(k); (m.get(g) || m.set(g, []).get(g)).push(...ws.map(w => w.join(''))); } }
  const report = [];
  for (const l of langs) {
    const B = base(l.id); let lines, text;
    if (B) lines = B.lines; else { let s; D.loadLanguage(l.id, (e, x) => { s = x; }); continue; }
    const have = new Map(lines.map(x => { const [g, f] = x.split(' = '); return [g.trim(), f.trim()]; })), target = new Map([...have].map(([g, f]) => [g, units(f)]));
    const T = new Map(); for (const c of codeOf(l.id)) for (const [g, ws] of tab.get(c) || []) (T.get(g) || T.set(g, []).get(g)).push(...ws);
    if (l.id === 'eng') for (const g of Object.keys(D.MEANINGS)) if (SENSES[g] && SENSES[g][0] && !/ /.test(SENSES[g][0][0])) T.set(g, [[SENSES[g][0][0], '']]);
    const SP = spell[l.id] || new Map();
    // the dictionary: word → { ipa, roman }, gloss → words
    const dict = new Map(), byGloss = new Map();
    if (DICT[l.id]) for (const x of eachLine(raw('wiktionary', DICT[l.id] + '.jsonl'))) {
      if (!x) continue; const d = JSON.parse(x), real = (d.senses || []).filter(s => s.glosses && !s.form_of && !s.alt_of && !/obsolete|archaic|dialect|rare|figurative/.test((s.tags || []).join(' '))); if (!real.length || /-$|^-/.test(d.word)) continue;
      const snd = (d.sounds || []).filter(s => s.ipa), old = snd.find(s => /Vedic|Attic|Classical|Early/i.test((s.tags || []).join(' ') + (s.note || ''))) || snd[0], rom = (d.forms || []).find(f => (f.tags || []).includes('romanization')), can = (d.forms || []).find(f => (f.tags || []).includes('canonical'));
      const e = { w: can && !/ /.test(can.form) ? can.form : d.word, ipa: old && old.ipa || '', roman: rom ? rom.form : '', rank: 0 }; for (const k of new Set([norm(d.word), norm(e.w)])) if (!dict.has(k)) dict.set(k, e);
      if (['noun', 'verb', 'adj', 'adv', 'num', 'pron', 'prep', 'intj', 'det', 'conj', 'root'].includes(d.pos)) real.slice(0, 2).forEach((s, i) => s.glosses[0].split(/[,;]\s*/).slice(0, 3).forEach((gl, j) => { const k = d.pos + '|' + gl.toLowerCase().replace(/\s*\([^)]*\)/g, '').replace(/^(a|an|the|to)\s+/, '').trim(); if (k.length < 40) (byGloss.get(k) || byGloss.set(k, []).get(k)).push([i * 3 + j, e]); }));
    }
    const cm = cl.get((FAM[l.id] || {}).glottocode) || new Map();
    // each candidate: { spell, roman, ipa, clics }
    // a list spelled in Latin letters whose dictionary is in another script (Classical Armenian, Hittite): use the
    // dictionary's romanization as the spelling; cuneiform signs and sign names (hyphens, capitals) are skipped
    const latin = w => /^[\p{Script=Latin}\p{M}\p{Lm}ʿʾ’]+$/u.test(w), known1 = [...SP.values()].map(v => v[0]);
    if (known1.length && known1.filter(w => latin(w.replace(/[()*\s-]/g, ''))).length > 0.8 * known1.length) for (const e of dict.values()) if (!latin(e.w) && e.roman && latin(e.roman) && e.roman === e.roman.toLowerCase()) e.w = e.roman;
    const cands = g => {
      const out = []; for (const [w, r] of T.get(g) || []) { if (/\s/.test(w.trim())) continue; const e = dict.get(norm(w)); out.push({ spell: e ? e.w : w, roman: r || e && e.roman || '', ipa: e && e.ipa || '' }); }
      for (const w of cm.get(g) || []) out.push({ clics: w });
      if (DICT[l.id] && SENSES[g]) for (const [w, p] of SENSES[g].slice(0, 1)) { const pos = p === 'verb' ? ['verb', 'root'] : [p]; const hit = pos.flatMap(q => byGloss.get(q + '|' + w.toLowerCase()) || []).sort((a, b) => a[0] - b[0] || (b[1].ipa ? 1 : 0) - (a[1].ipa ? 1 : 0)); for (const [, e] of hit.slice(0, 4)) if (!/\s/.test(e.w)) out.push({ spell: e.w, roman: e.roman, ipa: e.ipa }); }
      return out;
    };
    // training pairs per notation: a known word, and the same word in that notation
    const pairs = { spell: [], roman: [], ipa: [], clics: [], voice: [] }, near = (S, t) => S.length && editDist(S, t) / Math.max(S.length, t.length) <= 0.5;
    const vw = [], listed = [];
    for (const [g, t] of target) {
      const known = (SP.get(g) || []).filter(w => !/\s/.test(w)), kn = new Set(known.map(bare));
      // a known word is learned as the source of the new words spells it (Latin hōra, where the list has hora): a letter seen only in the new words can't be read
      const cs = cands(g), as = known.length && cs.find(c => c.spell && kn.has(bare(c.spell)) && !/\s/.test(c.spell));
      if (known.length) { pairs.spell.push([bareTokens(as ? as.spell : known[0]), t, g]); listed.push([bareTokens(known[0]), t, g]); vw.push([known[0], t]); }
      for (const c of cs) {
        const same = c.spell && kn.has(bare(c.spell));
        if (same && c.roman && !pairs.roman.some(p => p[2] === g)) pairs.roman.push([bareTokens(c.roman), t, g]);
        if (c.ipa && (same || near(ipaTokens(c.ipa), t)) && !pairs.ipa.some(p => p[2] === g)) pairs.ipa.push([ipaTokens(c.ipa), t, g]);
        if (c.clics && near(ipaTokens(c.clics), t) && !pairs.clics.some(p => p[2] === g)) pairs.clics.push([ipaTokens(c.clics), t, g]);
        if (!known.length && c.spell && near(bareTokens(c.spell), t) && !pairs.spell.some(p => p[2] === g)) { pairs.spell.push([bareTokens(c.spell), t, g]); listed.push([bareTokens(c.spell), t, g]); }
      }
    }
    const need = Object.keys(D.MEANINGS).filter(g => !have.has(g)), cand = new Map(need.map(g => [g, cands(g)]));
    const voice = VOICE[l.id]; let said = new Map();
    if (voice) { const ws = [...new Set([...vw.map(x => x[0]), ...[...cand.values()].flat().filter(c => c.spell).map(c => c.spell)])]; const ip = await espeak.wordsToIpa(ws, voice); said = new Map(ws.map((w, i) => [w, ip[i]])); for (const [w, t] of vw) pairs.voice.push([ipaTokens(said.get(w) || ''), t]); }
    const err = {}, conv = {}; const pass = s => s;
    if (listed.length >= 40 && heldOut(listed, pass) <= heldOut(pairs.spell, pass)) pairs.spell = listed; // whichever spelling reads held-out words better
    for (const k in pairs) { const p = pairs[k].filter(x => x[0].length); if (p.length < 40) continue; err[k] = heldOut(p, pass); if (err[k] <= MAX_ERR) conv[k] = train(p, pass); }
    const order = Object.keys(conv).sort((a, b) => err[a] - err[b]), inv = new Set([...target.values()].flat()), added = [];
    const marked = l.stress === 'free';
    for (const g of need) {
      let hit = null;
      for (const c of cand.get(g)) {
        for (const k of order) {
          const s = k === 'voice' ? c.spell && said.get(c.spell) : c[k]; if (!s) continue;
          const tok = k === 'spell' || k === 'roman' ? bareTokens(s) : ipaTokens(s); if (!tok.length || tok.length > 18) continue;
          const u = conv[k](tok), r = Ph.parse(u.join('')); if (!r.segs.length || !r.segs.some(Ph.isNuc) || r.unknown.length || u.some(x => !inv.has(x))) continue;
          let segs = r.segs;
          if (marked) { if (l.id === 'lat') segs = latinStress(segs); else { const p = s.normalize('NFD'), vs = [...p].filter(ch => /[aeiouyæœøɐɑəɛɔɪʊαεηιουωỹ́͂]/i.test(ch)); let vi = -1, at = -1; for (const ch of p) { if (/[́͂]/.test(ch)) { at = vi; break; } if (/[aeiouyæɐɑəɛɔɪʊαεηιουω]/i.test(ch)) vi++; } const nuc = Ph.nucleusIdx(segs); segs.forEach(x => { x.stress = false; }); segs[nuc[at >= 0 && at < nuc.length ? at : Math.max(0, nuc.length - 2)]].stress = true; } }
          hit = [Ph.render(marked ? Ph.applyStress(segs, 'free') : segs), k]; break;
        }
        if (hit) break;
      }
      if (hit) added.push([g, hit[0], hit[1]]);
    }
    if (CHECK) { const old = [...target.keys()].map(g => (SP.get(g) || [])[0]).filter(Boolean).map(bareTokens), n = {}; for (const w of old) for (const c of new Set(w)) n[c] = (n[c] || 0) + 1; let hit = 0, tot = 0; const rare = {}; for (const [g, , k] of added) { if (k !== 'spell') continue; tot++; const c = cand.get(g).find(c => c.spell), b = c ? bareTokens(c.spell).filter(x => (n[x] || 0) < 5) : []; if (b.length) hit++; b.forEach(x => { rare[x] = (rare[x] || 0) + 1; }); } console.log(`CHECK ${l.id.padEnd(7)} core spellings ${old.length}, added by spelling ${tot} of ${added.length}, with letters the core hardly has: ${hit}`, Object.entries(rare).sort((a, b) => b[1] - a[1]).slice(0, 8).map(x => x.join(':')).join(' ')); continue; }
    const by = {}; for (const a of added) by[a[2]] = (by[a[2]] || 0) + 1;
    const textOut = [...lines, ...added.map(a => a[0] + ' = ' + a[1])].join('\n');
    fs.writeFileSync(B.f, `${head(B.src)}${added.length ? ` +${added.length} words added by tools/import-more.js (English Wiktionary, CC BY-SA 4.0; CLICS 4, CC BY 4.0).` : ''}\n(function (g) { (g.PaniniLangData = g.PaniniLangData || {})[${JSON.stringify(l.id)}] = ${JSON.stringify(textOut)}; })(typeof window !== 'undefined' ? window : globalThis);\n`);
    report.push([l.id, lines.length, added.length, lines.length + added.length]);
    console.log(`${l.id.padEnd(7)} ${l.name.slice(0, 26).padEnd(26)} ${String(lines.length).padStart(4)} + ${String(added.length).padStart(4)}  errors ${Object.entries(err).map(([k, e]) => `${k} ${(100 * e).toFixed(0)}%/${pairs[k].length}`).join(', ')}  used ${JSON.stringify(by)}`);
  }
  if (CHECK) return;
  const f = path.join(ROOT, 'src', 'lexdata-more.js'); let N = {}; if (only.length && fs.existsSync(f)) N = require(f).COUNTS; for (const r of report) N[r[0]] = r[3];
  fs.writeFileSync(f, `// Panini — generated by tools/import-more.js. Do not edit by hand.\n// Words per starting language, counting the added ones.\nconst COUNTS = ${JSON.stringify(N)};\nif (typeof module !== 'undefined') module.exports = { COUNTS }; else window.PaniniMore = { COUNTS };\n`);
  const q = report.map(r => r[3]).sort((a, b) => a - b); console.log(`${report.length} languages; words: median ${q[q.length >> 1]}, smallest ${q[0]}, largest ${q[q.length - 1]}`);
})();
