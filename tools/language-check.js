// Every starting language, one by one: what can be said, what is missing, and what an independent source bears out. docs/MEASURED.md section 30.
//   joining words   borne out by the language's own dictionary entry (its gloss says the same), by its treebank (the word occurs there), or by neither.
//                   They were taken from English Wiktionary's translation tables, so both are second opinions (raw/joining, tools/build-paradigms.js)
//   order           relative clauses against WALS 90A; subject, verb and object, adjectives and "not" are in tools/clause-check.js
//   forms           verbs without a past or person form where the language has one; "must" and "can" left bare in a language whose verbs show person
//   crash           anything that can't be said at all
// Usage: node tools/language-check.js [ids] [--list]     (--list: a line for each language)
const fs = require('fs'), path = require('path'), { spawn } = require('child_process'), at = (...p) => path.join(__dirname, '..', ...p), arg = k => { const i = process.argv.indexOf(k); return i < 0 ? null : process.argv[i + 1]; };
const D = require('../src/data.js'), PART = arg('--part'), JOBS = 4, LIST = process.argv.includes('--list'), only = process.argv.slice(2).filter(x => D.LANGUAGES.some(l => l.id === x)), ids = D.LANGUAGES.map(l => l.id).filter(id => !only.length || only.includes(id));
const TEXT = ['The man who saw the snake ran.', 'I know that the woman came.', 'I want to eat.', 'You must go.', 'She can sing.', 'If it rains, we go home.', 'I ran because the wolf came.', 'When the sun rises, the birds sing.', 'The dog slept but the man ate.', 'The wolf is bigger than the dog.', 'The old man does not eat fish.', 'We saw the king in the house.', 'They gave bread to the child.', 'Is there water in the river?', 'Everyone loves the king.', 'The woman was strong.', 'He sings like a bird.', 'Two dogs came from the forest.', 'The children ran up and down.', 'Nobody helped me.'];
if (PART == null) {
  const all = []; let left = JOBS;
  for (let p = 0; p < JOBS; p++) { let out = ''; const c = spawn(process.execPath, [__filename, ...process.argv.slice(2), '--part', p], { stdio: ['ignore', 'pipe', 'inherit'] }); c.stdout.on('data', x => { out += x; }); c.on('close', () => { all.push(...out.trim().split('\n').filter(Boolean).map(x => JSON.parse(x))); if (!--left) report(all); }); }
} else {
  const E = require('../src/engine.js'), S = require('../src/sentence.js'), nlp = require('../vendor/compromise/compromise.js');
  ids.forEach((id, i) => { if (i % JOBS !== +PART) return; D.loadLanguage(id, (err, spec) => {
    const r = { id, bad: [], gone: {}, gaps: {}, lost: 0, words: 0 }; try {
      const R = E.simulate({ seed: 'check', start: spec, table: 'synthetic', centuries: 0, nMode: 'exactly', nLanguages: 1, lambda: 0, mu: 0 }), sn = R.lineages[0].snaps[0], g = sn.grammar; S.known = k => !!sn.words[k]; S.can = S.abilities(g); r.pers = !!(g.tab && g.tab.PERS); r.real = g.real;
      for (const t of TEXT) { const { clause } = S.parse(t, nlp, D), [x] = E.sayClause(R, clause, [{ id: 0, gen: 0 }], true); r.lost += S.lost(clause, x.parts).length; r.words += x.parts.length; for (const p of x.parts) { if (p.missing) r.gone[p.missing] = (r.gone[p.missing] || 0) + 1; else if (!p.ipa || /undefined|null|NaN/.test(p.ipa)) r.bad.push(t); } for (const k of x.gaps) r.gaps[k] = (r.gaps[k] || 0) + 1;
        if (t === TEXT[0]) { const gl = x.parts.map(p => p.gloss.split('-')[0]), m = gl.indexOf('man'), s = gl.indexOf('snake'); r.rel = s < 0 || m < 0 ? null : s > m ? 'after' : 'before'; } }
    } catch (e) { r.bad.push(e.message); }
    fs.writeSync(1, JSON.stringify(r) + '\n'); }); });
}
function report(all) {
  if (!fs.existsSync(at('raw', 'wals', 'values.csv'))) { const bad = all.filter(r => r.bad.length || r.lost); console.log(`${all.length} languages; can't be said or lose a word: ${bad.length} ${bad.map(r => r.id).join(' ')}`); process.exitCode = bad.length ? 1 : 0; return; } // the sources aren't in the repository
  const { csv, raw } = require('./clics-lib.js'), name = new Map(D.LANGUAGES.map(l => [l.id, l.name])), iso = new Map(csv(raw('wals', 'languages.csv')).map(r => [r.ID, r.ISO639P3code])), rel = new Map(csv(raw('wals', 'values.csv')).filter(r => r.Parameter_ID === '90A').map(r => [iso.get(r.Language_ID), { 1: 'after', 2: 'before' }[r.Value]]));
  const J = id => { try { return JSON.parse(fs.readFileSync(raw('joining', id + '.json'))); } catch (_) { return {}; } }, count = (o, k) => { o[k] = (o[k] || 0) + 1; }; all.sort((a, b) => ids.indexOf(a.id) - ids.indexOf(b.id));
  const T = { said: 0, missing: 0, both: 0, one: 0, none: 0 }, order = [0, 0], wrong = [], doubt = [], bare = [], tense = [], miss = {}, second = { text: 0, dict: 0, none: [] };
  for (const r of all) {
    const j = J(r.id), ks = Object.entries(j); let ok = 0; for (const [k, [w, d, n]] of ks) { const good = (d === 1) + (n > 0); T[good === 2 ? 'both' : good ? 'one' : 'none']++; if (good) ok++; else if (d === 0 && n === 0) doubt.push(`${r.id} ${k} ${w}`); } r.ok = ok; r.n = ks.length;
    const text = ks.some(([, x]) => x[2] >= 0), dict = ks.some(([, x]) => x[1] === 1); if (text) second.text++; else if (dict) second.dict++; else second.none.push(r.id);
    const gone = Object.values(r.gone).reduce((a, b) => a + b, 0); T.missing += gone; T.said += r.words - gone; r.share = 1 - gone / Math.max(1, r.words); for (const k of Object.keys(r.gone)) count(miss, k);
    const w = rel.get(r.id); if (w && r.rel) { order[1]++; if (w === r.rel) order[0]++; else wrong.push(`${name.get(r.id)} (Panini ${r.rel}, WALS ${w})`); }
    if (r.pers && j.must && !j.must[3]) bare.push(r.id); if (r.gaps.PAST) tense.push(r.id);
  }
  const bad = all.filter(r => r.bad.length || r.lost);
  console.log(`${all.length} languages; can't be said or lose a word: ${bad.length}${bad.length ? ' ' + bad.map(r => `${r.id} ${r.bad.concat(r.lost ? r.lost + ' lost' : []).join('; ')}`).join(' | ') : ''}`);
  console.log(`of all words in ${TEXT.length} sentences, ${(100 * T.said / (T.said + T.missing)).toFixed(0)}% are said, the rest shown as missing; most often missing, in languages: ${Object.entries(miss).sort((a, b) => b[1] - a[1]).slice(0, 16).map(x => x.join(' ')).join(', ')}`);
  console.log(`joining words recorded: ${T.both + T.one + T.none}; borne out by dictionary and text ${T.both}, by one of them ${T.one}, by neither ${T.none}, of which found in neither though both were there ${doubt.length}`);
  console.log(`second opinion: a treebank for ${second.text} languages, only a dictionary for ${second.dict}, none for ${second.none.length}: ${second.none.join(' ')}`);
  console.log(`relative clauses on WALS's side of the noun: ${order.join(' of ')}${wrong.length ? '; not: ' + wrong.join(', ') : ''}`);
  console.log(`"must" without person forms in a language whose verbs have them: ${bare.join(' ') || '-'}\nno past form for some verb or "was": ${tense.join(' ') || '-'}`);
  if (doubt.length) console.log('in neither (the word counts of a treebank are of its grammatical words, so a rare one can be right): ' + doubt.join(', '));
  if (LIST) for (const r of all) console.log(`${r.id.padEnd(7)} ${name.get(r.id).slice(0, 28).padEnd(28)} said ${(100 * r.share).toFixed(0).padStart(3)}%  joining words ${r.ok}/${r.n} borne out  missing: ${Object.keys(r.gone).join(', ') || '-'}  no form: ${Object.keys(r.gaps).join(', ') || '-'}`);
  process.exitCode = bad.length ? 1 : 0;
}
