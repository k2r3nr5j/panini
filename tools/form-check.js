// Checks real inflected forms (src/inflect.js, docs/MEASURED.md section 23). Usage: node tools/form-check.js [ids]
//   pattern  hide a word's own table and give it the endings of similar words: how often is the real form hit?
//   replay   run a starting word through a language's logged sound laws: how often does it land on the word the engine has?
const fs = require('fs'), path = require('path'), E = require('../src/engine.js'), D = require('../src/data.js'), Inf = require('../src/inflect.js');
const dir = path.join(__dirname, '..', 'data', 'forms'), ids = process.argv.length > 2 ? process.argv.slice(2) : fs.readdirSync(dir).map(f => f.replace('.js', '')), ASK = { N: [['PL', { n: 'PL' }, ['n']], ['ACC', { c: 'ACC' }, ['c']], ['GEN', { c: 'GEN' }, ['c']], ['DAT', { c: 'DAT' }, ['c']]], V: [['past', { t: 'PST' }, ['t']], ['1sg', { t: 'PRS', p: '1' }, ['t', 'p']], ['3pl', { t: 'PRS', p: '3', n: 'PL' }, ['t', 'p', 'n']]], A: [['F', { g: 'F' }, ['g']], ['PL', { n: 'PL' }, ['n']]] };
const plain = s => s.normalize('NFD').replace(/\u0301/g, ''), tot = { hit: 0, n: 0, sum: 0, langs: 0, rh: 0, rn: 0 };
for (const id of ids) D.loadLanguage(id, (err, s) => {
  if (err || !s.forms) return; const R = E.simulate({ seed: 'check', start: s, table: 'synthetic', centuries: 12, nMode: 'exactly', nLanguages: 1, lambda: 0, mu: 0 });
  const { I } = E.inflector(R, 0, 0); if (!I) return; const out = []; let H = 0, N = 0; const W = s.forms.W;
  for (const [k, asks] of Object.entries(ASK)) { const ws = Object.keys(W).filter(g => s.forms.P[W[g][1]].length && E.kindOf(g) === k && R.lineages[0].snaps[0].words[g]).filter((_, i, a) => i % Math.ceil(a.length / 60) === 0);
    for (const [name, want, need] of asks) { let h = 0, n = 0; for (const g of ws) { const t = I.table(g), i = Inf.choose(t.map(x => x[0]), want, need); if (i < 0) continue; const p = I.pattern(g, want, need, R.lineages[0].snaps[0].words[g][0], g); if (!p) continue; n++; if (plain(p.ipa) === plain(I.form(g, want, need).ipa)) h++; } if (n >= 10) { out.push(`${k}.${name} ${Math.round(100 * h / n)}%`); H += h; N += n; } } }
  const end = R.lineages[0].snaps.at(-1), J = E.inflector(R, 0, 12).I; let rh = 0, rn = 0; for (const [g, w] of Object.entries(end.words)) if (w[1] === 'inherited' && g[0] !== '~') { rn++; if (plain(J.run(R.lineages[0].snaps[0].words[g][0], g)) === plain(w[0])) rh++; }
  tot.rh += rh; tot.rn += rn; if (N) { tot.hit += H; tot.n += N; tot.sum += H / N; tot.langs++; }
  console.log(id.padEnd(7), 'pattern', N ? Math.round(100 * H / N) + '%' : '–', ' replay', Math.round(100 * rh / rn) + '%', '', out.join('  '));
});
console.log(`all: pattern ${(100 * tot.sum / tot.langs).toFixed(0)}% (mean of ${tot.langs} languages, ${tot.n} forms); replay ${(100 * tot.rh / tot.rn).toFixed(1)}% of ${tot.rn} words`);
