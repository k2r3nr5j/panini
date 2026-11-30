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
    let dur = s.long ? 0.24 : 0.13;
    if (s.stress) dur *= 1.25;
    return { f: vowelF(s), res: true, nasal: !!s.nas, stress: !!s.stress, src: [{ d: dur, k: 'v', a: 1 }] };
  }
  const f = consF(s), m = s.manner, v = s.voice;
  const out = { f, res: false, src: [] };
  if (s.syl) { out.res = true; out.stress = !!s.stress; out.src.push({ d: 0.14 * (s.stress ? 1.2 : 1), k: 'v', a: m === 'nasal' ? 0.55 : 0.7 }); out.nasalMurmur = m === 'nasal'; return out; }
  if (m === 'stop' || m === 'affr') {
    out.src.push(v ? { d: 0.05, k: 'v', a: 0.25 } : { d: 0.06, k: 's' });
    if (s.place !== 'glot') out.src.push({ d: 0.012, k: 'n', a: 0.6, bands: [[BURST[s.place], 1500, 1]] });
    if (m === 'affr') out.src.push({ d: 0.07, k: 'n', a: 0.5, bands: FRIC[s.place] || FRIC.alv, vn: v });
    if (s.asp) out.src.push({ d: v ? 0.05 : 0.06, k: 'n', a: 0.28, bands: [[1500, 2000, 1]], vn: v });
    else if (!v && m === 'stop' && s.place !== 'glot') out.src.push({ d: VOT[s.place] || 0.02, k: 'n', a: 0.15, bands: [[1500, 2000, 1]] });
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
  const lead = 0.05, tail = 0.12;
  let t = lead;
  const anchors = [];
  const pieces = [];
  phones.forEach((p, i) => {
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

  // formant track: hold during resonant phones, glide between anchors
  const fAt = time => {
    let k = 0; while (k < anchors.length - 1 && anchors[k + 1].t <= time) k++;
    const a = anchors[k], b = anchors[Math.min(k + 1, anchors.length - 1)];
    if (time <= anchors[0].t) return anchors[0].f;
    if (a === b) return a.f;
    const ha = a.res ? (a.end - a.start) * 0.3 : 0, hb = b.res ? (b.end - b.start) * 0.3 : 0;
    const s0 = a.t + ha, s1 = b.t - hb;
    const u = s1 <= s0 ? (time < (a.t + b.t) / 2 ? 0 : 1) : Math.max(0, Math.min(1, (time - s0) / (s1 - s0)));
    return [0, 1, 2].map(j => a.f[j] + (b.f[j] - a.f[j]) * u);
  };
  // pitch: gentle declination, raised on the stressed syllable
  const stressIdx = phones.findIndex(p => p.stress);
  const sp = stressIdx >= 0 ? anchors[stressIdx] : null;
  const f0At = time => {
    let f0 = 128 - 30 * (time / total);
    if (sp) { const d = (time - sp.t) / 0.12; f0 += 22 * Math.exp(-d * d); }
    return f0 * (opts.pitch || 1);
  };

  const R1 = resonator(500, 60), R2 = resonator(1500, 90), R3 = resonator(2500, 150), RN = resonator(260, 100);
  let phase = 0, seed = 12345;
  const noise = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x3fffffff - 1; };
  const nres = pieces.map(p => (p.bands || []).map(([c, bw, a]) => ({ r: resonator(Math.min(c, SR / 2 - 400), bw), a })));
  let pi = 0;
  for (let i = 0; i < n; i++) {
    const time = i / SR;
    while (pi < pieces.length - 1 && time >= pieces[pi].t1) pi++;
    const pc = pieces[pi];
    const inPiece = time >= pc.t0 && time < pc.t1;
    // envelope with 6 ms ramps
    let env = 0;
    if (inPiece) { const r = 0.006; env = Math.min(1, (time - pc.t0) / r, (pc.t1 - time) / r); env = Math.max(0, env) * (pc.a || 0); }
    if (pc.mod && inPiece) env *= 0.55 + 0.45 * Math.cos(2 * Math.PI * pc.mod * (time - pc.t0));
    // glottal source
    const f0 = f0At(time);
    phase += f0 / SR; if (phase >= 1) phase -= 1;
    const glott = phase < 0.6 ? Math.sin(Math.PI * phase / 0.6) ** 2 - 0.35 : -0.35; // Rosenberg-ish pulse
    const [F1, F2, F3] = fAt(time);
    let sample = 0;
    const voiced = inPiece && (pc.k === 'v' || pc.vn);
    const vAmp = pc.k === 'v' ? env : env * 0.5;
    let x = voiced ? glott * vAmp : 0;
    if (inPiece && pc.k === 'v' && pc.phone.nasal) x *= 0.85;
    const nas = inPiece && (pc.phone.nasalMurmur || pc.phone.nasal);
    const v1 = R1(x * (pc.phone.nasalMurmur ? 0.35 : 1), F1, pc.phone.nasal ? 150 : 80);
    const v2 = R2(v1, F2, 100);
    const v3 = R3(v2, F3, 160);
    sample += v3 * 0.9 + v1 * 0.25;
    if (nas) sample += RN(x, 260, 100) * (pc.phone.nasalMurmur ? 1.4 : 0.6);
    else RN(0, 260, 100);
    // noise source
    if (inPiece && pc.k === 'n') {
      const w = noise();
      let ns = 0; for (const b of nres[pi]) ns += b.r(w) * b.a;
      sample += ns * env * 1.6;
    }
    out[i] = sample;
  }
  // normalize
  let peak = 0; for (let i = 0; i < n; i++) peak = Math.max(peak, Math.abs(out[i]));
  if (peak > 0) for (let i = 0; i < n; i++) out[i] = out[i] / peak * 0.8;
  return { samples: out, sampleRate: SR };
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
