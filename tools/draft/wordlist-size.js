// How many meanings each site language has now, and how many CLICS 4 could add.
const { varieties, glottolog, concepts } = require('../clics-lib.js');
const D = require('../../src/data.js'), M = require('../clics-families.json');
const C = concepts(), by = new Map();
for (const v of varieties(glottolog())) { const s = by.get(v.glottocode) || by.set(v.glottocode, new Set()).get(v.glottocode); for (const c of v.words.keys()) s.add(c); }
const rows = D.LANGUAGES.map(l => { const s = by.get(M[l.id].glottocode) || new Set(); const extra = [...s].filter(c => !C.get(c).gs.length).length; return { l, now: l.n, clics: s.size, extra, fam: M[l.id].familyName }; });
const med = a => { a = [...a].sort((x, y) => x - y); return a[a.length >> 1]; };
const mod = rows.filter(r => !r.l.extinct), old = rows.filter(r => r.l.extinct);
console.log('modern', mod.length, 'now median', med(mod.map(r => r.now)), '| CLICS adds, median', med(mod.map(r => r.extra)), 'max', mod.sort((a, b) => b.extra - a.extra).slice(0, 14).map(r => `${r.l.name} ${r.now}+${r.extra}`).join(', '));
console.log('modern gaining 300+:', mod.filter(r => r.extra >= 300).length);
console.log('old', old.length, old.map(r => `${r.l.name} ${r.now}+${r.extra}`).join(', '));
const none = [...C.values()].filter(c => !c.gs.length); console.log('CLICS meanings not in Panini:', none.length, none.slice(0, 60).map(c => c.gloss.toLowerCase()).join(', '));
