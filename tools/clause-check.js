// Do the sentences Panini starts from have the order real sentences have? Every starting language with a treebank says a plain sentence and
// a negative one at century 0; the order is compared with the commonest one counted in its treebank (raw/udneg/clauses.json, tools/clause-order.py).
// "held out": treebanks whose licence keeps them out of the settings, so they test the other sources. docs/MEASURED.md section 25.
// Usage: node tools/clause-check.js
const D = require('../src/data.js'), E = require('../src/engine.js'), S = require('../src/sentence.js'), nlp = require('../vendor/compromise/compromise.js'), UD = JSON.parse(require('fs').readFileSync(require('path').join(__dirname, '../raw/udneg/clauses.json')));
const top = (d, min) => { const e = Object.entries(d || {}).sort((a, b) => b[1] - a[1]), n = e.reduce((s, x) => s + x[1], 0); return n >= min && e[0][1] >= 0.6 * n ? [e[0][0], e[0][1] / n] : null; };
const side = d => { const n = [0, 0]; for (const [p, k] of Object.entries(d)) n[+(p.indexOf('N') > p.indexOf('V'))] += k; const t = n[0] + n[1]; return t >= 5 && Math.max(...n) >= 0.6 * t ? [n[0] > n[1] ? 'before' : 'after', Math.max(...n) / t] : null; };
const T = { used: {}, 'held out': {} }, wrong = [];
for (const l of D.LANGUAGES) { const u = UD[l.id]; if (!u) continue;
  D.loadLanguage(l.id, (e, s) => { const R = E.simulate({ seed: 'check', start: s, table: 'synthetic', centuries: 0, nMode: 'exactly', nLanguages: 1, lambda: 0, mu: 0 });
    const say = t => E.sayClause(R, S.parse(t, nlp, D).clause, [{ id: 0, gen: 0 }])[0].parts.map(p => p.gloss), at = (g, re) => g.findIndex(x => re.test(x));
    const plain = say('The king saw the dog.'), neg = say('The king does not see the dog.'), v = at(neg, /(^|-)see/), n = at(neg, /NEG|^not/);
    const order = [['S', at(plain, /^king/)], ['V', at(plain, /^see/)], ['O', at(plain, /^dog/)]].sort((a, b) => a[1] - b[1]).map(x => x[0]).join('');
    const real = { 'subject, verb, object': [top(u.plain, 10), order], '"not" and the verb': [side(u.neg.plain), n < 0 || /NEG/.test(neg[v]) || n === v ? null : n < v ? 'before' : 'after'],
      'adjective': [top({ before: u.adj[0], after: u.adj[1] }, 10), (g => at(g, /^big/) < at(g, /^dog/) ? 'before' : 'after')(say('A big dog came.'))] };
    for (const [k, [r, got]] of Object.entries(real)) { if (!r || got == null) continue; const c = T[u.nc ? 'held out' : 'used'], x = c[k] = c[k] || [0, 0]; x[1]++; if (r[0] === got) x[0]++; else wrong.push(`${l.name}${u.nc ? ' (held out)' : ''}, ${k}: Panini ${got}, treebank ${r[0]} (${(100 * r[1]).toFixed(0)}%)`); } }); }
for (const [k, c] of Object.entries(T)) console.log(k + ':', Object.entries(c).map(([q, [a, b]]) => `${q} ${a}/${b}`).join('; '));
console.log(wrong.join('\n'));
