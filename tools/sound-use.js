// How unevenly do real languages use their sounds? A sound that many languages have is also used more within a language.
// In the word lists of the attested starting languages, the log of a sound's share among the list's consonants (or vowels) is
// compared with the log of its PHOIBLE share (src/typology.js), within each language: the slope, and the scatter around it.
// Marginal sounds (under 0.5% of all, MARGINAL in src/engine.js) are left out, as PHOIBLE leaves them out. Prints the values of
// SOUND_USE in src/engine.js. Usage: node tools/sound-use.js
const D = require('../src/data.js'), E = require('../src/engine.js'), Ph = require('../src/phonology.js'), T = require('../src/typology.js');
const core = new Set([...D.ERA.CORE, ...D.ERA.WIDE]), load = id => new Promise(r => D.loadLanguage(id, (e, s) => r(e ? null : s))), mean = a => a.reduce((x, y) => x + y, 0) / a.length;
(async () => {
  const langs = []; for (const l of D.LANGUAGES) { if (/reconstructed/i.test(l.sub || '') || /^Proto|PIE/.test(l.name)) continue; const s = await load(l.id), w = s ? E.parseLexicon(s.text).words.filter(x => core.has(x.gloss)) : []; if (w.length >= 200) langs.push({ f: l.family, w }); }
  const out = {}; for (const t of ['C', 'V']) {
    const per = langs.map(({ f, w }) => { const n = new Map(); let all = 0, tot = 0; for (const x of w) for (const s of x.segs) { all++; if (s.t !== t) continue; tot++; const k = Ph.phonemeKey(s); n.set(k, (n.get(k) || 0) + 1); }
      const p = [...n].filter(([, c]) => c / all >= 0.005).map(([k, c]) => [Math.log(T.freq(k)), Math.log(c / tot)]), mx = mean(p.map(q => q[0])), my = mean(p.map(q => q[1])); return { f, xy: p.reduce((s, [x, y]) => s + (x - mx) * (y - my), 0), xx: p.reduce((s, [x]) => s + (x - mx) ** 2, 0), p: p.map(([x, y]) => [x - mx, y - my]) }; });
    const fit = L => { const b = L.reduce((s, l) => s + l.xy, 0) / L.reduce((s, l) => s + l.xx, 0); let ss = 0, df = -1; for (const l of L) { for (const [x, y] of l.p) ss += (y - b * x) ** 2; df += l.p.length - 1; } return [b, Math.sqrt(ss / df)]; };
    const [b, sd] = fit(per), rng = E.makeRng('sound-use|' + t), fams = [...new Set(per.map(l => l.f))], boot = Array.from({ length: 400 }, () => fit(fams.flatMap(() => { const f = fams[Math.floor(rng() * fams.length)]; return per.filter(l => l.f === f); }))), ci = i => { const v = boot.map(x => x[i]).sort((x, y) => x - y); return `${v[10].toFixed(2)}–${v[389].toFixed(2)}`; };
    out[t] = [+b.toFixed(2), +sd.toFixed(2)]; console.log(`${t === 'C' ? 'consonants' : 'vowels'}: share ∝ PHOIBLE share ^ ${b.toFixed(2)} (95% ${ci(0)}, families resampled), scatter ${sd.toFixed(2)} (${ci(1)}); ${langs.length} languages, ${fams.length} families`);
  }
  console.log('SOUND_USE =', JSON.stringify(out));
})();
