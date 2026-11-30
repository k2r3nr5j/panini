// Panini — a small formant synthesizer that pronounces any word from its features.
// It is a toy (think 1970s speech chip), not a natural voice, but it renders every sound the
// simulator can produce, including ones no text-to-speech voice supports.
// Formant targets, burst bands and fricative spectra are adapted from the MIT-licensed
// `conlang` package (conlang/speech/phones.py), translated to this project's feature set.

const _P = (typeof require !== 'undefined') ? require('./phonology.js') : window.PaniniPhon;

const SR = 22050;
const F1_BY_H = [300, 420, 600, 760];
const F2_BY_B = { f: 2150, c: 1500, b: 900 };
const PLACE_F2 = { lab: 800, labdent: 1000, dent: 1700, alv: 1700, post: 2000, retro: 1600, pal: 2300, vel: 2000, uvu: 1400, phar: 1200, glot: 1500 };
const BURST = { lab: 900, labdent: 1200, dent: 2600, alv: 3200, post: 2500, retro: 2200, pal: 2800, vel: 1800, uvu: 1400, phar: 1200, glot: 1000 };
const VOT = { lab: 0.015, labdent: 0.015, dent: 0.022, alv: 0.025, post: 0.025, retro: 0.025, pal: 0.03, vel: 0.035, uvu: 0.035, phar: 0.03, glot: 0 };
const FRIC = {
  lab: [[1000, 1500, 0.7], [2500, 2000, 0.5]], labdent: [[1500, 2000, 0.6], [5500, 2500, 0.6]],
  dent: [[1800, 2000, 0.5], [6500, 2500, 0.6]], alv: [[4000, 1500, 0.5], [6800, 1000, 1.0]],
  post: [[2500, 1200, 1.0], [4200, 1500, 0.6]], retro: [[2000, 1200, 1.0], [3000, 1500, 0.5]],
  pal: [[3000, 1500, 1.0], [5000, 2000, 0.4]], vel: [[1500, 1000, 1.0]], uvu: [[1200, 1000, 1.0]],
  phar: [[1000, 900, 1.0]], glot: [[1500, 1200, 0.6]],
};

function vowelF(s) {
  let f1 = F1_BY_H[s.h], f2 = F2_BY_B[s.b], f3 = s.b === 'f' ? 2600 : 2500;
  if (s.r) { f2 -= s.b === 'b' ? 150 : 300; f3 -= 200; }
  return [f1, f2, f3];
}
function consF(s) {
  const f2 = PLACE_F2[s.place] || 1500;
  if (s.manner === 'nasal') return [260, f2, 2500];
  if (s.manner === 'lat') return [350, 1100, 2600];
  if (s.manner === 'trill' || s.manner === 'tap') return [400, 1300, 1700];
  if (s.manner === 'approx') {
    if (s.place === 'pal') return [300, 2200, 2900];
    if (s.place === 'lab' || s.place === 'labdent') return [320, 800, 2200];
    if (s.place === 'retro' || s.place === 'alv') return [400, 1200, 1600];
    return [350, 1300, 2400];
  }
  return [300, f2, 2500];
}

// One phone = a formant anchor + a list of excitation segments
function plan(s, prevSeg, nextSeg) {
  if (s.t === 'V') {
    let dur = s.long ? 0.26 : 0.15;
    if (s.stress) dur *= 1.25;
    return { f: vowelF(s), res: true, nasal: !!s.nas, stress: !!s.stress, src: [{ d: dur, k: 'v', a: 1 }] };
  }
  const f = consF(s), m = s.manner, v = s.voice;
  const out = { f, res: false, src: [] };
  if (s.syl) { out.res = true; out.stress = !!s.stress; out.src.push({ d: 0.14 * (s.stress ? 1.2 : 1), k: 'v', a: m === 'nasal' ? 0.55 : 0.7 }); out.nasalMurmur = m === 'nasal'; return out; }
  if (m === 'stop' || m === 'affr') {
    out.src.push(v ? { d: 0.05, k: 'v', a: 0.5, bar: true } : { d: 0.06, k: 's' });
    if (s.place !== 'glot') out.src.push({ d: 0.012, k: 'n', a: 0.6, bands: [[BURST[s.place], 1500, 1]] });
    if (m === 'affr') out.src.push({ d: 0.07, k: 'n', a: 0.5, bands: FRIC[s.place] || FRIC.alv, vn: v });
    if (s.asp) out.src.push({ d: v ? 0.05 : 0.06, k: 'n', a: 0.45, bands: [[1500, 2000, 1]], vn: v, asp: true });
    else if (!v && m === 'stop' && s.place !== 'glot') out.src.push({ d: VOT[s.place] || 0.02, k: 'n', a: 0.25, bands: [[1500, 2000, 1]], asp: true });
    return out;
  }
  if (m === 'fric' || m === 'latfric') {
    const glot = s.place === 'glot';
    let bands = FRIC[s.place] || FRIC.alv;
    if (glot) { const nb = [prevSeg, nextSeg].find(x => x && x.t === 'V'); if (nb) bands = [[vowelF(nb)[1], 700, 0.6], [vowelF(nb)[0], 300, 0.4]]; }
    if (m === 'latfric') bands = [[3500, 2000, 0.7], [5500, 2000, 0.4]];
    out.src.push({ d: glot ? 0.07 : 0.1, k: 'n', a: glot ? 0.35 : (s.place === 'alv' || s.place === 'post' || s.place === 'retro' ? 0.6 : 0.35), bands, vn: v });
    return out;
  }
  // sonorants
  out.res = true;
  if (m === 'nasal') { out.src.push({ d: 0.075, k: 'v', a: 0.45 }); out.nasalMurmur = true; return out; }
  if (m === 'trill') { out.src.push({ d: 0.09, k: 'v', a: 0.55, mod: 26 }); return out; }
  if (m === 'tap') { out.src.push({ d: 0.03, k: 'v', a: 0.45 }); return out; }
  out.src.push({ d: m === 'lat' ? 0.07 : 0.06, k: 'v', a: m === 'lat' ? 0.6 : 0.65 });
  return out;
}

function resonator(F, BW) {
  // Klatt two-pole resonator with time-varying frequency
  let y1 = 0, y2 = 0;
  return function (x, f, bw) {
    const T = 1 / SR, ff = f || F, b0 = bw || BW;
    const C = -Math.exp(-2 * Math.PI * b0 * T);
    const B = 2 * Math.exp(-Math.PI * b0 * T) * Math.cos(2 * Math.PI * ff * T);
    const A = 1 - B - C;
    const y = A * x + B * y1 + C * y2;
    y2 = y1; y1 = y; return y;
  };
}

function synthesize(segs, opts) {
  opts = opts || {};
  const rate = opts.rate || 1;
  const segsN = segs.length;
  const phones = segs.map((s, i) => plan(s, segs[i - 1], segs[i + 1]));
  // velar pinch: velar loci move toward neighbouring vowels' F2
  segs.forEach((s, i) => {
    if (s.t === 'C' && s.place === 'vel' && !phones[i].res) {
      const nb = [segs[i - 1], segs[i + 1]].filter(x => x && x.t === 'V').map(x => vowelF(x)[1]);
      if (nb.length) phones[i].f = [phones[i].f[0], phones[i].f[1] + 0.6 * (nb.reduce((a, b) => a + b) / nb.length - phones[i].f[1]), phones[i].f[2]];
    }
    if (s.labz) phones[i].f = [phones[i].f[0], Math.min(phones[i].f[1], 900), phones[i].f[2]];
    if (s.palz) phones[i].f = [phones[i].f[0], Math.max(phones[i].f[1], 2200), phones[i].f[2]];
  });
  // timeline
  const lead = 0.06, tail = 0.08;
  let t = lead;
  const anchors = [];
  const pieces = [];
  phones.forEach((p, i) => {
    // a word-final stop is released softly, with no breath of aspiration after it
    if (i === phones.length - 1 && !p.res) p.src = p.src.filter(x => !(x.k === 'n' && x.asp));
    const dur = p.src.reduce((a, s) => a + s.d, 0) / rate;
    anchors.push({ t: t + dur / 2, f: p.f, res: p.res, start: t, end: t + dur });
    let tt = t;
    for (const s of p.src) { pieces.push(Object.assign({}, s, { t0: tt, t1: tt + s.d / rate, phone: p, i })); tt += s.d / rate; }
    t += dur;
  });
  const total = t + tail;
  const n = Math.ceil(total * SR);
  const out = new Float32Array(n);
  if (!anchors.length) return { samples: out, sampleRate: SR };

  // formant track: hold steady through the middle of resonant phones, glide between them
  const fAt = time => {
    if (time <= anchors[0].t) return anchors[0].f;
    let k = 0; while (k < anchors.length - 1 && anchors[k + 1].t <= time) k++;
    const a = anchors[k], b = anchors[Math.min(k + 1, anchors.length - 1)];
    if (a === b) return a.f;
    const ha = a.res ? (a.end - a.start) * 0.3 : 0, hb = b.res ? (b.end - b.start) * 0.3 : 0;
    const s0 = a.t + ha, s1 = b.t - hb;
    const u = s1 <= s0 ? (time < (a.t + b.t) / 2 ? 0 : 1) : Math.max(0, Math.min(1, (time - s0) / (s1 - s0)));
    const e = u * u * (3 - 2 * u); // smooth glide
    return [0, 1, 2].map(j => a.f[j] + (b.f[j] - a.f[j]) * e);
  };
  // pitch: gentle declination, raised on the stressed syllable
  const stressIdx = phones.findIndex(p => p.stress);
  const sp = stressIdx >= 0 ? anchors[stressIdx] : null;
  const f0At = time => {
    let f0 = 125 - 25 * (time / total);
    if (sp) { const d = (time - sp.t) / 0.12; f0 += 20 * Math.exp(-d * d); }
    return f0 * (opts.pitch || 1);
  };

  // vocal tract: cascade F1 > F2 > F3 > fixed F4 (unity gain at 0 Hz, so formant peaks keep natural relative levels)
  const R1 = resonator(500, 60), R2 = resonator(1500, 90), R3 = resonator(2500, 150), R4 = resonator(3500, 250);
  const RN = resonator(260, 100);     // nasal murmur
  const RB = resonator(180, 120);     // voice bar during voiced closures
  let phase = 0, seed = 12345, prevFlow = 0, prevOut = 0;
  const white = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x3fffffff - 1; };
  // noise filters normalised to unity gain at their own centre, so loudness follows the amplitude weights
  const nres = pieces.map(p => (p.bands || []).map(([c, bw, a]) => { const f = Math.min(c, SR / 2 - 600); return { r: resonator(f, bw), a: a / peakGain(f, bw) }; }));
  const envOf = (pc, time) => {
    const r = 0.008;
    const e = Math.max(0, Math.min(1, (time - pc.t0) / r, (pc.t1 - time) / r));
    return e * (pc.a || 0) * (pc.mod ? 0.6 + 0.4 * Math.cos(2 * Math.PI * pc.mod * (time - pc.t0)) : 1);
  };
  let pi = 0;
  for (let i = 0; i < n; i++) {
    const time = i / SR;
    while (pi < pieces.length - 1 && time >= pieces[pi].t1) pi++;
    const pc = pieces[pi];
    const inPiece = time >= pc.t0 && time < pc.t1;
    const env = inPiece ? envOf(pc, time) : 0;
    // glottal source: Rosenberg flow pulse, differentiated (that derivative is what excites the tract)
    phase += f0At(time) / SR; if (phase >= 1) phase -= 1;
    const flow = phase < 0.4 ? 0.5 * (1 - Math.cos(Math.PI * phase / 0.4)) : phase < 0.6 ? Math.cos(Math.PI * (phase - 0.4) / 0.4) : 0;
    const dflow = (flow - prevFlow) * 12; prevFlow = flow;
    const [F1, F2, F3] = fAt(time);
    const ph = inPiece ? pc.phone : null;
    const voicedTract = inPiece && pc.k === 'v' && !pc.bar;
    let xt = voicedTract ? dflow * env : 0;
    if (inPiece && pc.vn) xt = dflow * env * 0.35; // voiced fricative: weaker buzz under the noise
    if (ph && ph.nasalMurmur) xt *= 0.25;
    const t1 = R1(xt, F1, ph && (ph.nasal || ph.nasalMurmur) ? 180 : 70);
    const t2 = R2(t1, F2, 100);
    const t3 = R3(t2, F3, 140);
    const t4 = R4(t3, 3500, 250);
    let sample = t4;
    const nasalIn = ph && (ph.nasalMurmur || ph.nasal) && pc.k === 'v' ? dflow * env : 0;
    sample += RN(nasalIn, 260, 110) * (ph && ph.nasalMurmur ? 0.9 : 0.35);
    sample += RB(inPiece && pc.bar ? dflow * env : 0, 180, 120) * 0.6;
    if (inPiece && pc.k === 'n') {
      const w = white();
      let ns = 0; for (const b of nres[pi]) ns += b.r(w) * b.a;
      sample += ns * env * 0.18;
    } else for (const b of nres[pi]) b.r(0);
    // lip radiation adds the high-frequency tilt that keeps vowels from sounding muffled
    const rad = sample - 0.9 * prevOut; prevOut = sample;
    out[i] = rad;
  }
  // fade the last 40 ms so nothing rings or hisses after the word
  const fade = Math.floor(0.04 * SR);
  for (let i = 0; i < fade; i++) out[n - 1 - i] *= i / fade;
  let peak = 0; for (let i = 0; i < n; i++) peak = Math.max(peak, Math.abs(out[i]));
  if (peak > 0) for (let i = 0; i < n; i++) out[i] = out[i] / peak * 0.8;
  return { samples: out, sampleRate: SR };
}

function peakGain(F, BW) {
  const T = 1 / SR, C = -Math.exp(-2 * Math.PI * BW * T), B = 2 * Math.exp(-Math.PI * BW * T) * Math.cos(2 * Math.PI * F * T), A = 1 - B - C;
  const w = 2 * Math.PI * F * T;
  const re = 1 - B * Math.cos(w) - C * Math.cos(2 * w), im = B * Math.sin(w) + C * Math.sin(2 * w);
  return Math.abs(A) / Math.hypot(re, im);
}

let ctx = null;
function speak(form, opts) {
  const segs = typeof form === 'string' ? _P.applyStress(_P.parse(form).segs, 'free') : form;
  const { samples, sampleRate } = synthesize(segs, opts);
  if (typeof window === 'undefined') return samples;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) throw new Error('This browser has no Web Audio support.');
  if (!ctx) ctx = new AC();
  if (ctx.state === 'suspended') ctx.resume();
  const buf = ctx.createBuffer(1, samples.length, sampleRate);
  buf.copyToChannel ? buf.copyToChannel(samples, 0) : buf.getChannelData(0).set(samples);
  const node = ctx.createBufferSource();
  node.buffer = buf; node.connect(ctx.destination); node.start();
  return node;
}

const SYNTH = { synthesize, speak, SR };
if (typeof module !== 'undefined') module.exports = SYNTH; else window.PaniniSynth = SYNTH;
