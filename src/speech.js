// Panini — pronunciation through eSpeak NG (GPL-3.0, vendored in vendor/espeak-ng).
// eSpeak cannot read IPA, but it accepts its own phoneme codes inside [[ ]]. toEspeak() converts a
// Panini word into codes for the French voice. Probing every code this file emits showed French
// accepts all of them except ɜ ɑ ʊ (mapped to ə a u here), keeps final consonants voiced, and
// trills R in any position. The German voice was tried first: it devoices final obstruents and
// silently drops the rest of a word at the first code it does not know. Sounds eSpeak lacks
// map to the nearest one it has. If the engine cannot load (for example when the page is opened as a local file),
// the built-in formant synthesizer is used instead.

const _Ps = (typeof require !== 'undefined') ? require('./phonology.js') : window.PaniniPhon;

const VOICE = 'fr';
const CONS = {
  p: 'p', b: 'b', t: 't', d: 'd', k: 'k', g: 'g', q: 'q', 'ɢ': 'g', 'ʔ': '?',
  't̪': 't', 'd̪': 'd', 'ʈ': 't', 'ɖ': 'd', c: 'c', 'ɟ': 'J',
  m: 'm', 'ɱ': 'm', n: 'n', 'n̪': 'n', 'ɳ': 'n', 'ɲ': 'n^', 'ŋ': 'N', 'ɴ': 'N',
  l: 'l', 'l̪': 'l', 'ɭ': 'l', 'ʎ': 'l^', 'ʟ': 'L',
  r: 'R', 'ɾ': '*', 'ɽ': '*', 'ʀ': 'R', 'ɹ': '*', 'ɻ': '*',
  'ɸ': 'f', 'β': 'B', f: 'f', v: 'v', 'ʋ': 'v', 'θ': 'T', 'ð': 'D', s: 's', z: 'z', 'ʃ': 'S', 'ʒ': 'Z',
  'ʂ': 's;', 'ʐ': 'Z', 'ç': 'C', 'ʝ': 'J^', x: 'x', 'ɣ': 'Q', 'χ': 'X', 'ʁ': 'r', 'ħ': 'h', 'ʕ': 'h',
  h: 'h', 'ɦ': 'h', 'ɬ': 'l#', 'ɮ': 'l',
  't͡s': 'ts', 'd͡z': 'dz', 't͡ʃ': 'tS', 'd͡ʒ': 'dZ', 't͡ɕ': 'tS;', 'd͡ʑ': 'dz;', 'p͡f': 'pf', 'b͡v': 'bv',
  't͡θ': 'tT', 'd͡ð': 'dD', 'k͡x': 'kx', 'g͡ɣ': 'gQ', 'ʈ͡ʂ': 'tS', 'ɖ͡ʐ': 'dZ',
  w: 'w', j: 'j', 'ɰ': 'w',
};
const BY_MANNER = { stop: 't', affr: 'ts', fric: 's', latfric: 'l#', nasal: 'n', trill: 'R', tap: '*', lat: 'l', approx: 'j' };
const VOW = {
  '0f0': 'i', '0f1': 'y', '0c0': 'I', '0c1': 'y', '0b0': 'u', '0b1': 'u',
  '1f0': 'e', '1f1': 'Y', '1c0': '@', '1c1': 'Y', '1b0': 'o', '1b1': 'o',
  '2f0': 'E', '2f1': 'W', '2c0': '@', '2c1': 'W', '2b0': 'V', '2b1': 'O',
  '3f0': 'E', '3f1': 'W', '3c0': 'a', '3c1': 'O', '3b0': 'a', '3b1': 'O',
};

function consCode(s) {
  const bare = Object.assign({}, s, { palz: false, labz: false, asp: false, syl: false, stress: false });
  let k = _Ps.phonemeKey(bare);
  let code = CONS[k] || CONS[k.normalize('NFD').replace(/[̀-͢͠-ͯ]/g, '')] || BY_MANNER[s.manner] || 't';
  if (s.syl) {
    if (['l', 'R', 'r', 'm', 'n'].includes(code)) code = (code === 'R' ? 'r' : code) + '-';
    else code = '@' + code;
  }
  if (s.prenas) code = ({ lab: 'm', labdent: 'm', vel: 'N', uvu: 'N', pal: 'n^' }[s.place] || 'n') + code; // ᵐb as m + b
  if (s.palz && s.place !== 'pal') code += 'j';
  if (s.labz) code += 'w';
  if (s.asp) code += 'h';
  return code;
}
function vowelCode(s) {
  if (s.nas) return s.r ? (s.b === 'b' ? 'O~' : 'W~') : s.b === 'f' ? 'E~' : (s.b === 'b' && s.h < 2 ? 'O~' : 'A~');
  let c = VOW[`${s.h}${s.b}${s.r ? 1 : 0}`] || '@';
  if (s.long && !c.endsWith(':')) c += ':';
  return c;
}

// segments -> eSpeak phoneme string, with ' before the stressed syllable
function toEspeak(segs) {
  const codes = segs.map(s => s.t === 'V' ? vowelCode(s) : consCode(s));
  const si = segs.findIndex(s => s.stress && _Ps.isNuc(s));
  if (si >= 0 && segs.filter(_Ps.isNuc).length > 1) {
    let at = si;
    if (si > 0 && segs[si - 1].t === 'C' && !segs[si - 1].syl) at = si - 1;
    codes[at] = "'" + codes[at];
  }
  return codes.join('');
}

let engine = null, failed = null, ctx = null;
const BASE = 'vendor/espeak-ng/';
function load() {
  if (!engine) engine = (async () => {
    const mod = await import(new URL(BASE + 'espeak-ng.js', document.baseURI).href);
    const parts = await Promise.all(['part1', 'part2'].map(p => fetch(BASE + 'espeak-ng.' + p + '.wasm').then(r => {
      if (!r.ok) throw new Error('the speech engine did not load (HTTP ' + r.status + ')');
      return r.arrayBuffer();
    })));
    const bytes = new Uint8Array(parts.reduce((a, b) => a + b.byteLength, 0));
    let o = 0; for (const p of parts) { bytes.set(new Uint8Array(p), o); o += p.byteLength; }
    return { ESpeakNG: mod.default, wasm: await WebAssembly.compile(bytes) };
  })();
  return engine;
}

async function wavFor(ipaStr) {
  const phon = toEspeak(_Ps.applyStress(_Ps.parse(ipaStr).segs, 'free'));
  const { ESpeakNG, wasm } = await load();
  const m = await ESpeakNG({
    arguments: ['-v', VOICE, '-s', '120', '-w', '/o.wav', `[[${phon}]]`],
    instantiateWasm: (imports, ok) => { WebAssembly.instantiate(wasm, imports).then(inst => ok(inst)); return {}; },
    print() {}, printErr() {},
  });
  return m.FS.readFile('/o.wav');
}

async function speak(ipaStr) {
  if (!failed) {
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!ctx) ctx = new AC();
      if (ctx.state === 'suspended') await ctx.resume();
      // a sentence: each word is synthesized on its own and joined with a short pause
      const words = ipaStr.trim().split(/\s+/).filter(Boolean);
      const bufs = [];
      for (const w of words) { const wav = await wavFor(w); bufs.push(await ctx.decodeAudioData(wav.buffer.slice(wav.byteOffset, wav.byteOffset + wav.byteLength))); }
      // trim eSpeak's own silence around each word so the pause between words is exactly `gap`
      const parts = bufs.map(b => { const d = b.getChannelData(0); let i = 0, j = d.length - 1; if (bufs.length > 1) { while (i < j && Math.abs(d[i]) < 0.01) i++; while (j > i && Math.abs(d[j]) < 0.01) j--; } return d.subarray(i, j + 1); });
      const gap = Math.round(0.2 * bufs[0].sampleRate);
      const total = parts.reduce((n, d) => n + d.length, 0) + gap * (parts.length - 1);
      const buf = ctx.createBuffer(1, total, bufs[0].sampleRate);
      let at = 0; for (const d of parts) { buf.getChannelData(0).set(d, at); at += d.length + gap; }
      const node = ctx.createBufferSource(); node.buffer = buf; node.connect(ctx.destination); node.start();
      return node;
    } catch (err) {
      failed = err.message || String(err);
      console.warn('eSpeak unavailable, using the built-in synthesizer:', failed);
      if (API.onFallback) API.onFallback(failed);
    }
  }
  return window.PaniniSynth.speak(ipaStr);
}

// ---------- spelling to IPA ----------
// eSpeak reads ordinary spelling in many languages and can print what it would say as IPA, with
// '_' between sounds. Languages must be typed in their own script, or eSpeak quietly switches to
// English pronunciation for that word.
const SPELL_LANGS = [
  ['en-us', 'English (US)'], ['en', 'English (UK)'], ['es', 'Spanish'], ['fr', 'French'], ['de', 'German'],
  ['it', 'Italian'], ['pt', 'Portuguese'], ['nl', 'Dutch'], ['pl', 'Polish'], ['sw', 'Swahili'], ['la', 'Latin'],
  ['hi', 'Hindi (Devanagari)'], ['ru', 'Russian (Cyrillic)'], ['grc', 'Ancient Greek (Greek script)'], ['ar', 'Arabic (Arabic script)'],
];
function cleanEspeakIpa(raw) {
  const switched = /\([a-z-]+\)/.test(raw);
  const ipaStr = raw.replace(/\([a-z-]+\)/g, '').split(/\s+/).map(word => word.split('_').filter(Boolean).map(tok => {
    const core = tok.replace(/[ˈˌː]/g, '');
    return /^[tdp][ʃʒszɕʑf]$/.test(core) ? tok.replace(/([tdp])([ʃʒszɕʑf])/, '$1\u0361$2') : tok;
  }).join('')).join('').replace(/[0-9]/g, '').trim();
  return { ipa: ipaStr, switched };
}
async function textToIpa(text, voice) {
  const clean = String(text).replace(/[\[\]]/g, '').trim();
  if (!clean) return { ipa: '', switched: false };
  const { ESpeakNG, wasm } = await load();
  const m = await ESpeakNG({
    arguments: ['-v', voice, '-q', '--ipa=1', '--phonout', '/p.txt', clean],
    instantiateWasm: (imports, ok) => { WebAssembly.instantiate(wasm, imports).then(inst => ok(inst)); return {}; },
    print() {}, printErr() {},
  });
  return cleanEspeakIpa(m.FS.readFile('/p.txt', { encoding: 'utf8' }));
}

const API = { toEspeak, speak, textToIpa, cleanEspeakIpa, SPELL_LANGS, get fallbackReason() { return failed; }, onFallback: null };
if (typeof module !== 'undefined') module.exports = API; else window.PaniniSpeech = API;
