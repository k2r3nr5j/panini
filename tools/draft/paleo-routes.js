// Draft paleo lists from raw/wold/paleo-scores.json (tools/draft/paleo.py), and which later meanings
// could get a word from paleo words alone, by the CLICS link table.
const fs = require('fs'); const { concepts, csv, raw } = require('../clics-lib.js');
const { LINKS: T } = require('../../src/linkdata.js'); const D = require('../../src/data.js');
const S = JSON.parse(fs.readFileSync('raw/wold/paleo-scores.json')); const C = [...concepts().values()];
const cid = new Map(csv(raw('clics', 'parameters.csv')).map(p => [p.Concepticon_ID, p.ID])); const K = JSON.parse(fs.readFileSync('tools/concept-keys.json'));
const byId = new Map(C.map(c => [c.id, c]));
const idx = new Map(T.names.map((n, i) => [n, i]));
const nm = o => { const c = byId.get(cid.get(o.c)); if (c) return c.gs.length ? c.gs : ['+' + c.gloss.toLowerCase()]; return K[o.c] ? [K[o.c]] : ['?' + o.name.toLowerCase()]; };
const LATE = /^(field|rafter|knead|bake|grind|ride|window|sweep)/i;
const paleo = S.filter(o => o.nat >= 4 && !LATE.test(o.name)), core = paleo.filter(o => o.basic || o.hg >= 120);
console.log('native in 4+ of 6 forager languages:', paleo.length, '| core:', core.length);
const by = {}; for (const o of core) (by[o.field] = by[o.field] || new Set()).add(o.name.toLowerCase().replace(/ \((something|organic substance)\)/, '')); for (const f in by) console.log(`  ${f} (${by[f].size}): ${[...by[f]].join(', ')}`);
console.log('in basic lists but failing the forager test:', [...new Set(S.filter(o => o.basic && o.nat < 4).map(o => `${o.name.toLowerCase()} ${o.nat}/6`))].join(', '));
const P = new Set(paleo.flatMap(nm)), base = Object.keys(D.BASE_MEANINGS); console.log('current core not paleo:', base.filter(g => !P.has(g)).join(', '));
const G = new Set([...P].map(n => idx.get(n)).filter(i => i != null));
const routes = (y, G) => { const r = []; for (const x of T.same) for (const [a, b] of [[0, 1], [1, 0]]) if (x[b] === y && G.has(x[a])) r.push([x[2], 'shift', [x[a]], x[3]]); for (const x of T.part) if (x[1] === y && G.has(x[0])) r.push([x[2], 'built', [x[0]], x[3]]); for (const x of T.compound) if (x[2] === y && G.has(x[0]) && G.has(x[1])) r.push([x[3], 'compound', [x[0], x[1]], x[4]]); return r.sort((a, b) => b[0] - a[0]); };
const later = S.filter(o => o.nat < 4 && ['Agriculture and vegetation', 'Animals', 'Food and drink', 'Modern world', 'Law', 'Religion and belief', 'Social and political relations', 'Warfare and hunting', 'Possession', 'The house', 'Clothing and grooming', 'Basic actions and technology'].includes(o.field));
const tally = {}; for (const o of later) { const i = nm(o).map(n => idx.get(n)).find(i => i != null); const t = tally[o.field] = tally[o.field] || [0, 0, 0]; t[0]++; if (i == null) t[2]++; else if (routes(i, G).length) t[1]++; }
console.log('later meanings reachable straight from paleo words:'); for (const f in tally) console.log(`  ${f}: ${tally[f][1]} of ${tally[f][0] - tally[f][2]} (${tally[f][2]} more aren't in CLICS)`);
for (const g of ['chicken', 'cow', 'horse', 'sheep', '+goat', 'pig', 'plow', 'wheat', 'grain', 'milk', 'bread', 'field', 'iron', 'gold', 'money', 'king', 'book', 'wheel', 'village', 'city', 'law', 'wine', 'school', 'soldier']) { const i = idx.get(g); console.log(`${g} <- ${i == null ? '(no such row)' : routes(i, G).slice(0, 6).map(r => `${r[2].map(j => T.names[j]).join('+')} [${r[1]} ${r[0] / 100}% ${r[3]}f]`).join(', ') || 'nothing paleo'}`); }
const J = JSON.parse(fs.readFileSync(raw('clics', 'links.json'))); const ck = C.filter(c => /^(CHICKEN|FOWL|HEN|ROOSTER)$/.test(c.gloss)).map(c => c.id), fe = C.filter(c => c.gloss === 'FEATHER').map(c => c.id);
for (const t of ['same', 'part']) console.log(t, 'feather–chicken anywhere:', J[t].filter(x => x.c.some(c => ck.includes(c)) && x.c.some(c => fe.includes(c))).map(x => x.c.join('→') + ' ' + Object.entries(x.k).map(([f, k]) => J.families[f] + ' ' + k).join(', ')).join('; ') || 'none');
