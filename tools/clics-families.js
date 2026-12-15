// Maps every language on the site to CLICS 4: the same language if CLICS has it, else its closest
// relatives by Glottolog's classification. Writes tools/clics-families.json.
// Usage: node tools/clics-families.js
const fs = require('fs');
const path = require('path');
const { csv, raw, glottolog } = require('./clics-lib.js');
const D = require('../src/data.js');
const G = glottolog();
const code = new Map();
for (const l of csv(raw('northeuralex', 'languages.csv'))) code.set(l.ID, l.Glottocode);
// the ancient and reconstructed ones: Glottolog languages or, for a proto-language, the node it roots
Object.entries({
  pie: 'indo1319', lat: 'lati1261', grc: 'anci1242', ave: 'aves1237', xcl: 'clas1249', dlm: 'dalm1243', got: 'goth1244', hit: 'hitt1242', kho: 'khot1251', xco: 'khwa1238', koine: 'koin1234',
  cnx: 'corn1251', xbm: 'midd1359', 'cnx-m': 'corn1251', dum: 'midd1321', gmh: 'midd1343', pal: 'pahl1241', wlm: 'midd1363', obr: 'oldb1235', 'cat-o': 'stan1289', och: 'oldc1244', chu: 'chur1257', 'ces-o': 'czec1258',
  ang: 'olde1238', ofs: 'oldf1241', goh: 'oldh1241', sga: 'oldi1245', non: 'oldn1244', 'orv-n': 'oldr1238', 'pol-o': 'poli1260', osx: 'olds1250', osp: 'olds1249', 'gmh-sv': 'olds1252', otb: 'clas1254', pli: 'pali1273', xpr: 'part1239',
  pox: 'pola1255', map: 'aust1307', pmp: 'mala1545', poc: 'ocea1241', sog: 'sogd1245', txg: 'tang1334', xto: 'tokh1242', txb: 'tokh1243', vsn: 'sans1269'
}).forEach(([k, v]) => code.set(k, v));

const clics = new Map(); // glottocode → path
for (const l of csv(raw('clics', 'languages.csv'))) clics.set(l.Glottocode, G.full(l.Glottocode));
const under = new Map(); // node → CLICS languages below it
for (const [g, p] of clics) for (const n of p) (under.get(n) || under.set(n, new Set()).get(n)).add(g);

const out = {}, bad = [];
for (const l of D.LANGUAGES) {
  const g = code.get(l.id);
  if (!g || !G.known(g)) { bad.push(`${l.id} ${l.name} (${g || 'no code'})`); continue; }
  const p = G.full(g), fam = p[0];
  const near = p.filter(n => under.has(n)).pop();
  out[l.id] = { name: l.name, glottocode: g, glottolog: G.name(g), family: fam, familyName: G.name(fam),
    inClics: clics.has(g), closest: near || null, closestName: near ? G.name(near) : null,
    closestLanguages: near ? under.get(near).size : 0, familyLanguages: under.has(fam) ? under.get(fam).size : 0 };
}
fs.writeFileSync(path.join(__dirname, 'clics-families.json'), JSON.stringify(out, null, 1) + '\n');
if (bad.length) console.log('NO GLOTTOCODE:', bad.join('; '));
const fams = new Map();
for (const l of D.LANGUAGES) { const o = out[l.id]; if (!o) continue; const k = l.family; const f = fams.get(k) || fams.set(k, { site: 0, same: 0, names: new Set(), n: o.familyLanguages, rel: [] }).get(k); f.site++; f.names.add(o.familyName); if (o.inClics) f.same++; else f.rel.push(`${l.name} [${o.glottolog}] ≈ ${o.closestName} (${o.closestLanguages})`); }
for (const [k, f] of [...fams].sort((a, b) => b[1].site - a[1].site)) console.log(`${k.padEnd(20)} site ${String(f.site).padStart(3)}  same language in CLICS ${String(f.same).padStart(3)}  Glottolog ${[...f.names].join('/')}  CLICS languages ${f.n}${f.rel.length ? '\n      ' + f.rel.join('; ') : ''}`);
