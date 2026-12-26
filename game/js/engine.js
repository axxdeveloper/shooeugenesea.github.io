export const PRESET = 'C';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const PRESETS = {
  I4: { fire: [34, 267], rpm: [1000, 8000], bands: [1100, 1900, 3100, 4800, 7200], orders: [], breath: 0, jit: 0, lp: [1150, 1900, 1100], form: [[95, 1, 2], [240, 1.2, 1], [620, 1.4, .5], [3200, .8, -5]], hum: .06, bite: .2, gain: 1.35, turbo: true },
  C: { fire: [170, 500], orders: [.3, .78, .26, .92, .28, .9, .84, .55, .66, .42, .46, .3, .24, .18, .12, .09], breath: .55, jit: .011, lp: [1000, 1100, 1400], form: [[170, 1, 1.5], [430, 1.3, 1.5], [950, 1.6, 2.5], [1600, 2, 3]], hum: .045, bite: .16, gain: 1.42 },
  A: { fire: [140, 400], orders: [.32, .85, .28, .95, .28, .8, .7, .42, .45, .25, .24, .14, .1, .07, .04, .03], breath: .6, jit: .012, lp: [650, 700, 500], form: [[125, 1, 2], [330, 1.3, 1.5], [700, 1.6, 2], [1250, 2, 1]], hum: .05, bite: .06, gain: 2.2 } };
const ORDERS = [1 / 3, .5, 2 / 3, 1, 4 / 3, 1.5, 2, 2.5, 3, 3.5, 4, 5, 6, 7, 8, 9], RATE = 24000, WAVE = Float32Array.from({ length: 4096 }, (_, i) => Math.sin(i / 4096 * 2 * Math.PI));
const LOAD = [{ tilt: -.3, breath: 2.3, jit: 1.6, rms: .1 }, { tilt: 0, breath: 1, jit: 1, rms: .17 }];
const blank = (ac, n) => ac ? ac.createBuffer(1, n, RATE) : new AudioBuffer({ length: n, sampleRate: RATE });
const loop = (ac, p, fire, k, bank) => {
  const q = LOAD[k], cycles = Math.round(fire / 6 * (bank ? 2.7 : 2.2)), n = Math.round(cycles * 6 / fire * RATE), x = new Float32Array(n), air = new Float32Array(n);
  let seed = 11 + Math.round(fire) * 7 + k * 3 + bank; const rnd = () => (seed = (seed * 48271) % 2147483647) / 1073741824 - 1;
  const nodes = cycles * 6, shift = Float32Array.from({ length: nodes }, (_, j) => rnd() * p.jit * q.jit * 1.7 / 6 + Math.sin(2 * Math.PI * 2 * j / nodes + bank * 2) * .02), turn = new Float32Array(n);
  for (let i = 0; i < n; i++) { const u = i / n * nodes, j = u | 0, f = u - j; turn[i] = i / n * cycles + shift[j] + (shift[(j + 1) % nodes] - shift[j]) * f * f * (3 - 2 * f); }
  const secs = n / RATE, swell = (depth) => { const waves = [4, 9, 17].map(hz => [Math.max(1, Math.round(hz * secs * (1 + rnd() * .3))), rnd() * Math.PI]), out = new Float32Array(Math.ceil(n / 64) + 2); for (let j = 0; j < out.length; j++) out[j] = 1 + depth * waves.reduce((v, [c, ph]) => v + Math.sin(2 * Math.PI * c * j * 64 / n + ph), 0) / 1.8; return out; };
  ORDERS.forEach((h, o) => {
    const amp = p.orders[o] * h ** q.tilt * (1 + rnd() * .12), turns = h * 6, phase = rnd() * .2 + 1, am = swell(.42);
    if (fire * h > 4200) return;
    for (let i = 0; i < n; i++) { const j = i >> 6, f = (i & 63) / 64; x[i] += amp * (am[j] + (am[j + 1] - am[j]) * f) * WAVE[(turn[i] * turns + phase) * 4096 & 4095]; }
  });
  const am = swell(.3); let low = 0, lower = 0;
  for (let i = 0; i < n + 400; i++) { const at = i % n, beat = .5 + .5 * WAVE[turn[at] * 24576 & 4095]; low += .3 * (rnd() - low); lower += .012 * (low - lower); if (i >= 400 || n < 400) air[at] = (low - lower) * (.35 + beat * beat) * am[at >> 6]; }
  const rms = v => { let mean = 0, e = 0; for (const a of v) mean += a / n; for (let i = 0; i < n; i++) v[i] -= mean, e += v[i] * v[i] / n; return Math.sqrt(e); };
  const ex = rms(x), ea = rms(air), mix = p.breath * q.breath; for (let i = 0; i < n; i++) x[i] = x[i] / ex + air[i] / ea * mix;
  const buf = blank(ac, n), d = buf.getChannelData(0), e = rms(x); for (let i = 0; i < n; i++) d[i] = Math.tanh(x[i] / e * q.rms * 1.3) / 1.3;
  return buf;
};
const four = (ac, rpm, k, bank) => {
  const fire = rpm / 30, cycles = Math.max(10, Math.round(fire / 2 * 1.6)), secs = cycles * 120 / rpm, n = Math.round(secs * RATE), x = new Float32Array(n), period = n / cycles / 4;
  let seed = 41 + rpm + k * 13 + bank * 5; const rnd = () => (seed = (seed * 48271) % 2147483647) / 1073741824 - 1;
  const trim = [1, .8, .93, .72], lag = [0, .035, -.012, .022], tone = [1, 1.09, .95, 1.05];
  for (let e = 0; e < cycles * 4; e++) {
    const cyl = e % 4, at = (e + lag[cyl] + rnd() * (k ? .012 : .035)) * period, amp = trim[cyl] * (1 + rnd() * (k ? .09 : .3)) * (k || rnd() > -.82 ? 1 : .35);
    const rise = period * (k ? .09 : .16), fall = period * (k ? .34 : .5), pipe = 2 * Math.PI * (k ? 205 : 150) * tone[cyl] * (.8 + rpm / 16000) / RATE, port = 2 * Math.PI * 540 * tone[cyl] / RATE, len = Math.min(n, Math.round(rise + fall * 6));
    for (let i = 0; i < len; i++) {
      const env = i < rise ? Math.sin(i / rise * Math.PI / 2) ** 2 : Math.exp(-(i - rise) / fall);
      const flow = env - (i > rise ? .42 * Math.exp(-(i - rise) / (fall * 2.6)) * (1 - env) : 0);
      const ring = Math.sin(pipe * i) * Math.exp(-i / (RATE * .011)) * .55 + Math.sin(port * i) * Math.exp(-i / (RATE * .004)) * (k ? .3 : .12);
      const air = rnd() * env * (k ? .2 : .28);
      x[((Math.round(at) + i) % n + n) % n] += amp * (flow + ring + air);
    }
  }
  let low = 0, mean = 0; for (const v of x) mean += v / n;
  for (let pass = 0; pass < 2; pass++) for (let i = 0; i < n; i++) { low += (k ? .5 : .28) * (x[i] - mean - low); if (pass) x[i] = low; }
  let power = 0; for (const v of x) power += v * v / n;
  const buf = blank(ac, n), d = buf.getChannelData(0), gain = (k ? .17 : .09) / Math.sqrt(power);
  for (let i = 0; i < n; i++) d[i] = Math.tanh(x[i] * gain * 1.25) / 1.25;
  return buf;
};
const noise = (ac, sec) => { const b = ac.createBuffer(1, Math.round(ac.sampleRate * sec), ac.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return b; };
const room = (ac, sec, dark, early) => {
  const sr = ac.sampleRate, n = Math.round(sr * sec), b = ac.createBuffer(2, n, sr), a = 1 - Math.exp(-2 * Math.PI * dark / sr);
  for (let c = 0; c < 2; c++) {
    const d = b.getChannelData(c); let y = 0;
    for (let i = 0; i < n; i++) { y += a * ((Math.random() * 2 - 1) * Math.exp(-6.9 * i / n) - y); d[i] = y * Math.min(1, i / (sr * .012)); }
    for (const [t, g] of early) d[Math.round((t + c * .004) * sr) % n] += g;
  }
  return b;
};
const node = (ac, type, props, to) => { const q = ac[type](); for (const [k, v] of Object.entries(props)) if (q[k]?.setValueAtTime) q[k].value = v; else q[k] = v; if (to) q.connect(to); return q; };
const made = new Map(), bandsOf = p => p.bands ? p.bands.map(r => r / 30) : [0, 1, 2, 3].map(i => p.fire[0] * (p.fire[1] / p.fire[0]) ** (i / 3));
const take = (ac, preset, base, k, b) => { const key = `${preset}|${base}|${k}|${b}`, p = PRESETS[preset]; let q = made.get(key); if (!q) made.set(key, q = p.bands ? four(ac, Math.round(base * 30), k, b) : loop(ac, p, base, k, b)); return q; };
export function* prepare(preset = PRESET) {
  if (typeof AudioBuffer !== 'function') return;
  for (const k of [0, 1]) for (const base of bandsOf(PRESETS[preset])) for (const b of [0, 1]) { try { take(null, preset, base, k, b); } catch { return; } yield; }
}
export class Sound {
  constructor(ac, engine, mix, preset = PRESET) {
    this.ac = ac; this.gear = 1; this.cutAt = this.crackAt = -9; this.thr = this.spool = this.calm = this.push = this.wob = 0; this.cover = null; this.downs = 0;
    const p = this.p = PRESETS[preset], g = (v, to) => node(ac, 'createGain', { gain: v }, to), f = (type, frequency, Q, to) => node(ac, 'createBiquadFilter', { type, frequency, Q }, to);
    const src = (buffer, to, at = 0) => { const q = node(ac, 'createBufferSource', { buffer, loop: true }, to); q.start(0, at); return q; };
    const side = (v, to) => ac.createStereoPanner ? node(ac, 'createStereoPanner', { pan: v }, to) : to;
    this.mix = mix; this.all = g(1.2 * p.gain, engine); this.shelf = node(ac, 'createBiquadFilter', { type: 'lowshelf', frequency: 320, gain: 0 }, this.all);
    this.roll = []; this.roll[1] = f('lowpass', p.lp[0], -3, this.shelf); this.roll[0] = f('lowpass', p.lp[0], -3, this.roll[1]);
    let head = this.roll[0]; for (const [frequency, Q, gain] of [...p.form].reverse()) head = node(ac, 'createBiquadFilter', { type: 'peaking', frequency, Q, gain }, head);
    this.top = f('highpass', 55, -3, head); this.cut = g(1, this.top);
    this.bands = bandsOf(p);
    const banks = [side(-.45, this.cut), side(.45, this.cut)];
    this.layers = [0, 1].map(k => this.bands.map(base => { const gain = [g(0, banks[0]), g(0, banks[1])]; return { base, gain, src: gain.map((to, b) => src(take(ac, preset, base, k, b), to, b * .004)) }; }));
    const nz = noise(ac, 3.1), hum = (type, freq, q, to = this.all) => { const gain = g(0, to), filter = f(type, freq, q, gain); src(nz, filter, Math.random() * 3).playbackRate.value = .9 + Math.random() * .2; return { gain, filter }; };
    this.intake = hum('bandpass', 700, .7, f('lowpass', 1700, -3, f('lowpass', 2200, -3, this.all))); this.pipe = hum('lowpass', 420, -3); this.whistle = hum('bandpass', 1900, 5); this.tyre = hum('lowpass', 500, -3);
    this.wind = g(0, mix); src(nz, f('lowpass', 850, -3, f('lowpass', 1400, -3, this.wind)));
    this.whine = g(0, this.all); this.motor = [1, 1.51].map((m, i) => { const q = node(ac, 'createOscillator', { frequency: 700 * m }, g(i ? .4 : 1, this.whine)); q.start(); return { q, m }; });
    this.crack = g(0, this.top); src(nz, f('bandpass', 520, .9, this.crack));
    this.air = g(.2, mix); this.all.connect(node(ac, 'createConvolver', { buffer: room(ac, .24, 2200, [[.009, .3], [.023, .18]]) }, this.air));
    this.rivals = [0, 1].map(() => { const pan = ac.createStereoPanner ? node(ac, 'createStereoPanner', {}, mix) : null, gain = g(0, pan ?? mix), low = f('lowpass', 1500, -3, gain); return { pan, gain, src: src(this.layers[1][2].src[0].buffer, low), id: null }; });
    this.echo = g(0); this.wet = {}; this.rooms = { tunnel: room(ac, 1.8, 2200, [[.021, .5], [.047, .35]]), gallery: room(ac, .6, 3600, [[.012, .55], [.029, .3]]) };
    const delay = node(ac, 'createDelay', { delayTime: .085 }, null), back = g(.22, delay), dull = f('lowpass', 1800, .5, back);
    this.echo.connect(delay); delay.connect(dull); delay.connect(g(.5, mix));
  }
  ramp(param, v, tau) { param.setTargetAtTime(v, this.ac.currentTime, tau); }
  space(kind, gorge) {
    const t = this.ac.currentTime;
    if (kind !== this.cover) {
      this.cover = kind;
      for (const [k, w] of Object.entries(this.wet)) if (k !== kind) this.ramp(w.out.gain, 0, .13), w.until = t + 2.5;
      if (kind) {
        let w = this.wet[kind];
        if (!w) { const out = node(this.ac, 'createGain', { gain: 0 }, this.mix), conv = node(this.ac, 'createConvolver', { buffer: this.rooms[kind] }, out), tap = node(this.ac, 'createGain', {}, conv); this.all.connect(tap); w = this.wet[kind] = { out, conv, tap }; }
        w.until = Infinity; this.ramp(w.out.gain, kind === 'tunnel' ? .9 : .8, .13);
      }
      this.ramp(this.shelf.gain, kind ? 3 : 0, .13);
    }
    for (const [k, w] of Object.entries(this.wet)) if (t > w.until) { this.all.disconnect(w.tap); w.conv.disconnect(); w.out.disconnect(); delete this.wet[k]; }
    const near = gorge && !kind;
    if (near !== !!this.near) { this.near = near; if (near) this.all.connect(this.echo); this.ramp(this.echo.gain, near ? .24 : 0, .13); this.echoEnd = t + 1.5; }
    if (!near && this.echoEnd && t > this.echoEnd) this.all.disconnect(this.echo), this.echoEnd = 0;
  }
  joint(level) {
    const t = this.ac.currentTime, o = node(this.ac, 'createOscillator', {}), g = node(this.ac, 'createGain', { gain: 0 }, this.mix);
    o.frequency.setValueAtTime(95, t); o.frequency.exponentialRampToValueAtTime(48, t + .09); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.035 * level, t + .008); g.gain.exponentialRampToValueAtTime(.0001, t + .1); o.connect(g); o.start(t); o.stop(t + .12);
  }
  hush() {
    const still = p => { p.cancelScheduledValues(0); p.value = 0; };
    for (const row of this.layers) for (const l of row) l.gain.forEach(g => still(g.gain));
    for (const g of [this.intake.gain, this.pipe.gain, this.whistle.gain, this.tyre.gain, this.wind, this.whine, this.crack]) still(g.gain);
    for (const q of this.rivals) still(q.gain.gain), q.id = null;
    for (const w of Object.values(this.wet)) this.all.disconnect(w.tap), w.conv.disconnect(), w.out.disconnect();
    if (this.near || this.echoEnd) this.all.disconnect(this.echo);
    still(this.echo.gain); this.cut.gain.cancelScheduledValues(0); this.cut.gain.value = 1; this.wet = {}; this.cover = null; this.near = false; this.echoEnd = 0;
  }
  update(s) {
    const t = this.ac.currentTime, dt = clamp(t - (this.at ?? t), 0, .1); this.at = t;
    const p = this.p, on = s.on, rev = clamp((s.rpm - .2) / .8, 0, 1), fire = p.rpm ? (p.rpm[0] + (p.rpm[1] - p.rpm[0]) * rev) / 30 : p.fire[0] * (p.fire[1] / p.fire[0]) ** rev, throttle = clamp(s.throttle, 0, 1), v = s.speed, ease = k => 1 - Math.exp(-dt * k);
    this.thr += (throttle - this.thr) * ease(10); this.spool += (throttle * s.rpm - this.spool) * ease(throttle ? 2.5 : 5); this.calm += (this.spool - this.calm) * ease(1.1); this.push += ((s.boost ? 1 : 0) - this.push) * ease(s.boost ? 1.4 : 6);
    this.wob = clamp(this.wob * (1 - ease(2)) + (Math.random() - .5) * .006 * Math.sqrt(dt * 60), -.008, .008);
    if (on && s.gear > this.gear && throttle > .5 && t - this.cutAt > .25) { this.cutAt = t; const q = this.cut.gain; q.cancelScheduledValues(t); q.setTargetAtTime(.45, t, .016); q.setTargetAtTime(1, t + .06, .04); }
    if (on && s.gear < this.gear && v > 15) {
      this.blipAt = t;
      if (++this.downs % 3 === 1 && t - this.crackAt > 1.5) { this.crackAt = t; const q = this.crack.gain; q.cancelScheduledValues(t); for (let i = 0, at = t + .05; i < 3; i++, at += .06 + Math.random() * .06) q.setTargetAtTime(.04 + Math.random() * .03, at, .006), q.setTargetAtTime(0, at + .014, .018); }
    }
    this.gear = s.gear;
    if (p.turbo) {
      if (throttle > .5) this.boosted = Math.min(1, (this.boosted ?? 0) + dt * rev * 1.4);
      else { if (on && this.boosted > .35 && t - (this.ventAt ?? -9) > 1) { this.ventAt = t; this.vent = this.boosted; } this.boosted = Math.max(0, (this.boosted ?? 0) - dt * 2); }
    }
    const gone = t - (this.ventAt ?? -9), vent = p.turbo && on && gone < .7 ? this.vent * Math.min(1, gone / .03) * Math.exp(-gone * 6) * (.75 + .25 * Math.cos(gone * 95)) : 0;
    const since = t - (this.blipAt ?? -9), blip = since < .14 ? Math.sin(Math.PI * since / .14) : 0, load = Math.max(this.thr, blip * .6), note = fire * (1 + this.wob + blip * .05 + this.push * .025);
    const bands = this.bands; let i = 0; while (i < bands.length - 2 && note > bands[i + 1]) i++;
    const x = clamp(Math.log(note / bands[i]) / Math.log(bands[i + 1] / bands[i]), 0, 1), mix = x * x * (3 - 2 * x);
    this.layers.forEach((row, k) => row.forEach((l, j) => {
      const share = j === i ? Math.cos(mix * Math.PI / 2) : j === i + 1 ? Math.sin(mix * Math.PI / 2) : 0, level = share * (k ? Math.sin(load * Math.PI / 2) : Math.cos(load * Math.PI / 2)) * .72;
      l.src.forEach((q, b) => { this.ramp(l.gain[b].gain, level, .045); this.ramp(q.playbackRate, note / l.base * (b ? .9975 : 1.0025), .055); });
    }));
    const red = clamp((s.rpm - .82) / .18, 0, 1) * this.thr, open = (p.lp[0] + p.lp[1] * rev + p.lp[2] * red) * (.7 + .3 * load) * (1 + this.push * .08);
    for (const q of this.roll) this.ramp(q.frequency, open, .08);
    const fast = clamp(v / 95, 0, 1.1);
    this.ramp(this.intake.gain.gain, on ? p.bite * this.thr * (.15 + rev * rev) : 0, .08); this.ramp(this.intake.filter.frequency, 500 + 800 * rev, .08);
    this.ramp(this.pipe.gain.gain, on ? p.hum * (.8 + 1.2 * rev) : 0, .1); this.ramp(this.pipe.filter.frequency, 220 + 380 * rev, .08);
    this.ramp(this.whistle.gain.gain, on ? (p.turbo ? .02 * this.spool + .11 * vent : .05 * Math.abs(this.spool - this.calm)) : 0, p.turbo ? .012 : .1); this.ramp(this.whistle.filter.frequency, p.turbo ? (vent ? 2100 - 900 * gone : 1300 + 900 * this.spool) : 1400 + 800 * this.spool, .05); if (p.turbo) this.whistle.filter.Q.value = vent ? 1.2 : 6;
    this.ramp(this.whine.gain, on && s.boost && !p.rpm ? .0055 * (1 - this.push * .75) : 0, .12); for (const { q, m } of this.motor) this.ramp(q.frequency, (620 + v * 8) * m * (1 + this.wob), .1);
    const road = s.surface; this.ramp(this.tyre.gain.gain, on ? .22 * fast * (road === 'bridge' ? .7 : 1) : 0, .1); this.ramp(this.tyre.filter.frequency, (220 + 420 * fast) * (road === 'bridge' ? 1.25 : road === 'shoulder' ? .65 : road === 'rough' ? 1.12 : 1), .1);
    this.ramp(this.wind.gain, on ? fast * fast * (s.boost ? .34 : .26) * (this.cover ? .45 : 1) : 0, .12);
    this.pass(on ? s.rivals : [], v);
    this.space(on ? s.cover : null, on && s.gorge);
  }
  pass(list) {
    const near = list.filter(r => Math.abs(r.ahead) < 40).sort((a, b) => Math.abs(a.ahead) - Math.abs(b.ahead)).slice(0, 2);
    const taken = new Set(this.rivals.map(q => q.id));
    for (const q of this.rivals) if (!near.some(r => r.id === q.id)) { this.ramp(q.gain.gain, 0, .08); q.quiet ??= this.ac.currentTime + .25; if (this.ac.currentTime > q.quiet) q.id = null; } else q.quiet = undefined;
    for (const r of near) if (!taken.has(r.id)) { const q = this.rivals.find(q => q.id === null); if (q) q.id = r.id; }
    for (const q of this.rivals) {
      const r = near.find(r => r.id === q.id); if (!r) continue;
      const d = Math.hypot(r.ahead, r.side), away = (r.ahead * r.closing) / Math.max(1, d), doppler = clamp(340 / (340 + away * 3), .8, 1.25), gear = (r.speed % 14) / 14;
      this.ramp(q.gain.gain, .28 * clamp(1 - d / 40, 0, 1) ** 2, .06); this.ramp(q.src.playbackRate, (.75 + .4 * gear) * doppler, .06);
      if (q.pan) this.ramp(q.pan.pan, clamp(r.side / (Math.abs(r.ahead) * .5 + 3), -.85, .85), .06);
    }
  }
}
