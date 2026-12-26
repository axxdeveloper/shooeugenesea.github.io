const noises = new WeakMap(), noise = ac => { let b = noises.get(ac); if (!b) { b = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = b.getChannelData(0); let q = 1; for (let i = 0; i < d.length; i++) { q = q * 16807 % 2147483647; d[i] = q / 1073741823.5 - 1; } noises.set(ac, b); } return b; };
const env = (ac, out, t, peak, rise, len) => { const g = ac.createGain(); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + rise); g.gain.exponentialRampToValueAtTime(.0001, t + len); g.connect(out); return g; };
const hush = (ac, out, t, type, f, q, peak, rise, len) => { const s = ac.createBufferSource(), b = ac.createBiquadFilter(); s.buffer = noise(ac); b.type = type; b.frequency.value = f; b.Q.value = q; s.connect(b).connect(env(ac, out, t, peak, rise, len)); s.start(t, .1); s.stop(t + len + .02); };
const crunch = (ac, out, t, peak, len) => { const s = ac.createBufferSource(), b = ac.createBiquadFilter(), lows = [ac.createBiquadFilter(), ac.createBiquadFilter()]; s.buffer = noise(ac); b.type = 'bandpass'; b.frequency.value = 520; b.Q.value = .9; for (const q of lows) q.type = 'lowpass', q.frequency.value = 900; s.connect(b).connect(lows[0]).connect(lows[1]).connect(env(ac, out, t, peak, .003, len)); s.start(t, .1); s.stop(t + len + .02); };
const note = (ac, out, t, type, f0, f1, peak, rise, len) => { const o = ac.createOscillator(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + len); o.connect(env(ac, out, t, peak, rise, len)); o.start(t); o.stop(t + len + .02); };
export const CRASH = {
  car: (ac, out, t, v) => { const hard = v > .6 ? v : 0; note(ac, out, t, 'sine', 105, 42, .083 * v, .006, .2 + .14 * v); hush(ac, out, t, 'lowpass', 500, .7, .055 * v, .004, .12); if (hard) crunch(ac, out, t + .03, .06 * hard, .11); },
  truck: (ac, out, t, v) => { note(ac, out, t, 'sine', 75, 38, .097 * v, .008, .4); hush(ac, out, t, 'lowpass', 260, .7, .091 * v, .006, .28); if (v > .6) crunch(ac, out, t + .03, .025 * v, .12); },
  rail: (ac, out, t, v) => hush(ac, out, t, 'bandpass', 1300, 1.4, .09 * v, .05, .6),
  cone: (ac, out, t, v) => { note(ac, out, t, 'triangle', 430, 250, .033 * v, .003, .08); hush(ac, out, t, 'bandpass', 1900, 2, .05 * v, .002, .06); },
};
const HORNS = { car: { f: [415, 523], type: 'sawtooth', cut: 2200, peak: .04, beeps: [[0, .42]] }, truck: { f: [185, 233], type: 'sawtooth', cut: 900, peak: .055, beeps: [[0, .8]] }, scooter: { f: [1180], type: 'square', cut: 2600, peak: .035, beeps: [[0, .09], [.15, .12]] } };
export function horn(ac, out, t, kind, level, pan, near, far) {
  const h = HORNS[kind], g = ac.createGain(), lp = ac.createBiquadFilter(), end = h.beeps.at(-1)[0] + h.beeps.at(-1)[1]; lp.type = 'lowpass'; lp.frequency.value = h.cut;
  g.gain.setValueAtTime(0, t); for (const [a, d] of h.beeps) { g.gain.setValueAtTime(0, t + a); g.gain.linearRampToValueAtTime(h.peak * level, t + a + .03); g.gain.setValueAtTime(h.peak * level, t + a + d - .08); g.gain.linearRampToValueAtTime(0, t + a + d); }
  let tail = out; if (ac.createStereoPanner) { tail = ac.createStereoPanner(); tail.pan.value = pan; tail.connect(out); }
  lp.connect(g).connect(tail);
  for (const f of h.f) { const o = ac.createOscillator(); o.type = h.type; o.frequency.setValueAtTime(f * near, t); o.frequency.setValueAtTime(f * near, t + end * .35); o.frequency.linearRampToValueAtTime(f * far, t + end * .75); o.connect(lp); o.start(t); o.stop(t + end + .02); }
}
const MEET = {
  car: { f: [392, 494], type: 'sawtooth', cut: 2300, peak: .34, long: [[0, .5], [.62, .75]], short: [[0, .32]] },
  truck: { f: [155, 196], type: 'sawtooth', cut: 1100, peak: .42, long: [[0, 1.5]], short: [[0, .52]] },
  bus: { f: [247, 311], type: 'sawtooth', cut: 1400, peak: .38, long: [[0, .55], [.7, .85]], short: [[0, .42]] },
  scooter: { f: [880], type: 'square', cut: 2200, peak: .18, long: [[0, .12], [.2, .12], [.4, .45]], short: [[0, .1], [.16, .14]] },
};
function call(ac, out, t, h, beeps, level, pan, near, far, pass, grow = level) {
  const g = ac.createGain(), lp = ac.createBiquadFilter(), end = beeps.at(-1)[0] + beeps.at(-1)[1], drop = Math.max(.02, Math.min(end - .06, pass - .09)); lp.type = 'lowpass'; lp.frequency.value = h.cut;
  g.gain.setValueAtTime(0, t); for (const [a, d] of beeps) { const fade = Math.min(.07, d * .4); g.gain.setValueAtTime(0, t + a); g.gain.linearRampToValueAtTime(h.peak * level, t + a + .03); g.gain.setValueAtTime(h.peak * level, t + a + d - fade); g.gain.linearRampToValueAtTime(0, t + a + d); }
  let tail = out; if (ac.createStereoPanner) { tail = ac.createStereoPanner(); tail.pan.value = pan; tail.connect(out); }
  const swell = ac.createGain(); swell.gain.setValueAtTime(1, t); swell.gain.linearRampToValueAtTime(grow / level, t + end); lp.connect(g).connect(swell).connect(tail);
  for (const f of h.f) { const o = ac.createOscillator(); o.type = h.type; o.frequency.setValueAtTime(f * near, t); o.frequency.setValueAtTime(f * near, t + drop); o.frequency.linearRampToValueAtTime(f * far, t + drop + .18); o.connect(lp); o.start(t); o.stop(t + end + .02); }
}
const loud = rel => .3 + .7 / (1 + Math.max(0, rel) / 70), heavy_ = c => /truck|semi|tanker|trailer|bus|coach/.test(c.type);
const lamp = (c, front) => c.g.children.find(m => { if (!m.isMesh || m.material.vertexColors) return false; if (!m.geometry.boundingBox) m.geometry.computeBoundingBox(); const b = m.geometry.boundingBox; return front ? b.max.z < 0 : b.min.z > 0; });
const PASS = {
  car: { f: 96, wave: 'sawtooth', cut: 380, eng: .022, rush: .15, hiss: 950, reach: 6, thump: 0 },
  heavy: { f: 58, wave: 'sawtooth', cut: 420, eng: .085, rush: .19, hiss: 480, reach: 11, thump: .22 },
  scooter: { f: 185, wave: 'square', cut: 1100, eng: .022, rush: .05, hiss: 1100, reach: 5, thump: 0 },
  rival: { f: 390, wave: 'sawtooth', cut: 2100, eng: .045, rush: .12, hiss: 900, reach: 9, thump: 0 },
};
function passing(get, G, T, cars) {
  let ac = null, out, send, room, tun = 0, wait = 0, voices;
  const build = s => {
    ac = s.ac; const n = ac.sampleRate * 2, buf = ac.createBuffer(1, n, ac.sampleRate), d = buf.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    const gain = (v, to) => { const q = ac.createGain(); q.gain.value = v; q.connect(to); return q; }, low = (f, to) => { const q = ac.createBiquadFilter(); q.type = 'lowpass'; q.frequency.value = f; q.Q.value = .5; q.connect(to); return q; };
    out = ac.createGain(); send = ac.createGain(); send.gain.value = 0;
    const ir = ac.createBuffer(2, Math.round(ac.sampleRate * 1.1), ac.sampleRate); for (let k = 0; k < 2; k++) { const a = ir.getChannelData(k); let y = 0; for (let i = 0; i < a.length; i++) y += .25 * ((Math.random() * 2 - 1) * Math.exp(-6 * i / a.length) - y), a[i] = y; }
    room = ac.createConvolver(); room.buffer = ir; send.connect(room);
    voices = [0, 1, 2, 3].map(() => {
      const pan = ac.createStereoPanner ? ac.createStereoPanner() : ac.createGain(); pan.connect(out);
      const eng = gain(0, pan), cut = low(600, eng), rush = gain(0, pan), hiss = low(800, rush), thump = gain(0, pan), deep = low(130, thump);
      const osc = [1, 1.012].map(m => { const q = ac.createOscillator(); q.frequency.value = 90 * m; q.connect(cut); q.start(); return { q, m }; });
      const nz = ac.createBufferSource(); nz.buffer = buf; nz.loop = true; nz.connect(hiss); nz.connect(deep); nz.start(0, Math.random() * 1.9);
      return { pan, eng, cut, rush, hiss, thump, osc, c: null, free: 0, kind: null, ahead: 0, tune: 1 };
    });
  };
  const set = (p, v, tau = .045) => p.setTargetAtTime(v, ac.currentTime, tau);
  const quiet = q => { for (const g of [q.eng, q.rush, q.thump]) set(g.gain, 0, .08); };
  let dest = null;
  return dt => {
    if ((wait -= dt) > 0) return; wait = .03;
    const s = get(); if (!s) return;
    if (s.ac !== ac) build(s), dest = null;
    if (dest !== s.bus) { out.disconnect(); room.disconnect(); dest = s.bus; out.connect(dest); out.connect(send); room.connect(dest); for (const q of voices) { for (const g of [q.eng, q.rush, q.thump]) g.gain.cancelScheduledValues(0), g.gain.value = 0; q.c = null; } }
    const near = [];
    if (G.mode === 'race' && !G.br) {
      const add = (c, ahead, vel, kind) => { if (Math.abs(ahead) > 55) return; const side = c.d - G.d; if (Math.abs(side) > 16) return; const d = Math.hypot(ahead, side); near.push({ c, ahead, side, d, rel: vel - G.v, kind }); };
      for (const c of cars) if (c.on !== false && c.g.visible && !c.wreck) add(c, c.s - G.s, c.dir < 0 ? -c.v : c.v, /truck|semi|tanker|trailer|bus|coach/.test(c.type) ? 'heavy' : c.type === 'scooter' ? 'scooter' : 'car');
      for (const c of G.rivals || []) if (c.on) add(c, G.X ? c.s - G.s : c.c - G.c, c.v, 'rival');
      near.sort((a, b) => a.d - b.d); near.length = Math.min(near.length, 4);
    }
    const now = ac.currentTime;
    for (const q of voices) if (q.c && !near.some(o => o.c === q.c)) quiet(q), q.c = null, q.free = now + .3;
    for (const o of near) if (!voices.some(q => q.c === o.c)) { const q = voices.find(q => !q.c && now >= q.free); if (!q) continue; q.c = o.c; q.kind = o.kind; q.ahead = o.ahead; q.tune = .9 + Math.random() * .2; const h = PASS[o.kind]; for (const { q: n, m } of q.osc) n.type = h.wave, n.frequency.setValueAtTime(h.f * m * q.tune, now); q.cut.frequency.setValueAtTime(h.cut, now); }
    for (const q of voices) {
      const o = q.c && near.find(o => o.c === q.c); if (!o) continue;
      const h = PASS[q.kind], x = o.d / h.reach, close = 1 / (1 + x * x), fast = Math.max(.12, Math.min(1, Math.abs(o.rel) / 40)), pitch = Math.max(.82, Math.min(1.2, 343 / (343 + o.ahead * o.rel / Math.max(1, o.d) * 1.5)));
      for (const { q: n, m } of q.osc) set(n.frequency, h.f * m * q.tune * pitch);
      set(q.eng.gain, h.eng * close * (.45 + .55 * fast)); set(q.rush.gain, h.rush * close * close ** .5 * fast); set(q.hiss.frequency, h.hiss * pitch * (.7 + .6 * fast));
      set(q.pan.pan || q.pan.gain, q.pan.pan ? Math.max(-.85, Math.min(.85, o.side / (Math.abs(o.ahead) * .5 + 3))) : 1);
      if (h.thump && q.ahead * o.ahead < 0 && Math.abs(o.side) < 9) { const g = q.thump.gain, v = h.thump * fast / (1 + Math.abs(o.side) / 8); g.cancelScheduledValues(now); g.setTargetAtTime(v, now, .04); g.setTargetAtTime(0, now + .14, .12); }
      q.ahead = o.ahead;
    }
    const inside = !!(T.inShed?.(G.s) || T.inTunnel?.(G.s));
    if (inside !== !!tun) tun = inside ? 1 : 0, set(send.gain, inside ? .8 : 0, .15);
  };
}
let murmur = null;
function crowdSound(s, G) {
  if (!s) return;
  const ac = s.ac, now = ac.currentTime;
  let heard = 0, pan = 0;
  if (G.mode === 'race' && !document.hidden) for (const c of G.cheer ?? []) { const v = Math.min(1, c.size / 60) / (1 + (Math.hypot(c.distance, c.side) / 30) ** 2); heard += v; pan += v * Math.max(-.8, Math.min(.8, c.side / (c.distance * .5 + 6))); }
  if (!murmur || murmur.ac !== ac) {
    if (!heard) return;
    const buf = ac.createBuffer(1, ac.sampleRate * 3, ac.sampleRate), d = buf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const src = ac.createBufferSource(), out = ac.createGain(), side = ac.createStereoPanner ? ac.createStereoPanner() : ac.createGain(); src.buffer = buf; src.loop = true; out.gain.value = 0; out.connect(side); src.start();
    for (const [f, q, level, rate, swing] of [[430, 3.5, 1, .43, 90], [880, 4.5, .7, .71, 170], [1650, 5, .28, 1.13, 260]]) {
      const bp = ac.createBiquadFilter(), g = ac.createGain(), lfo = ac.createOscillator(), depth = ac.createGain(), wob = ac.createOscillator(), amp = ac.createGain();
      bp.type = 'bandpass'; bp.frequency.value = f; bp.Q.value = q; g.gain.value = level; lfo.frequency.value = rate; depth.gain.value = swing; wob.frequency.value = rate * 3.7; amp.gain.value = level * .35;
      lfo.connect(depth).connect(bp.frequency); wob.connect(amp).connect(g.gain); src.connect(bp).connect(g).connect(out); lfo.start(); wob.start();
    }
    murmur = { ac, out, side, bus: null };
  }
  if (murmur.bus !== s.bus) { murmur.side.disconnect(); murmur.side.connect(murmur.bus = s.bus); }
  const g = murmur.out.gain;
  g.cancelScheduledValues(now); g.setTargetAtTime(.12 * Math.min(1, heard), now, .25); g.setTargetAtTime(0, now + .3, .12);
  if (murmur.side.pan) murmur.side.pan.setTargetAtTime(heard ? pan / heard : 0, now, .1);
}
const sat = v => Math.max(0, Math.min(1, v)), step = (a, b, v) => { const t = sat((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const grip_ = s => s <= .8 ? 0 : s < 1 ? ((s - .8) / .2) ** 1.2 : 1 + .7 * sat((s - 1) / .15);
export function tyreSignals(G, coupe, latMax, peak, wet) {
  const R = G.real, V = G.v; if (!R || G.mode !== 'race' || G.rev || G.acc || V < 6) return null;
  const lat = Math.min(1.5, Math.abs(G.ay || 0) / latMax(V, G.sim)), turning = step(.15, .4, lat);
  let f = 0, r = 0, lock = 0, spin = 0, pan = -Math.sign(R.delta || 0) * sat(Math.abs(R.delta || 0) * 25);
  if (coupe) {
    f = (R.sig?.[0] ?? 0) * turning; r = (R.sig?.[1] ?? 0) * turning;
    if (G.sim && R.w) { const rw = G.car.id === 'f1' ? .36 : .31; if (G.ax < -3) lock = step(.5, .85, 1 - Math.min(...R.w.map(w => Math.abs(w))) * rw / V); spin = step(2, 7, Math.max(R.w[2], R.w[3]) * rw - V); }
    if (R.load) pan = (R.load[1] + R.load[3] - R.load[0] - R.load[2]) / Math.max(1, R.load[0] + R.load[1] + R.load[2] + R.load[3]) * 1.6;
  } else if (G.sim) {
    f = R.front > 0 ? 1.05 + 1.2 * R.front : lat * turning; r = R.spin ? 1.5 : R.slide > 0 ? .8 + 1.2 * R.slide : lat * .95 * turning;
  } else if (V > 15) { f = Math.min(G.use || 0, lat * 1.25); r = Math.min(Math.abs(R.sr || 0) / peak, lat); }
  if (G.drift?.amt > 0) r = Math.max(r, 1 + .15 * G.drift.amt);
  return { f, r, lock, spin, wheel: V + 6 * spin, pan: Math.max(-.35, Math.min(.35, pan * .35)), rumble: G.surface === 'shoulder' ? sat(V / 25) : 0, wet, k: G.sim ? 1 : .5 };
}
export function tyreSynth() {
  let ac = null, out, side, dest = null, L = null;
  const build = a => {
    ac = a; out = ac.createGain(); side = ac.createStereoPanner ? ac.createStereoPanner() : ac.createGain(); side.connect(out);
    const src = ac.createBufferSource(); src.buffer = noise(ac); src.loop = true; src.start();
    const filter = (type, f, q) => { const b = ac.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; return b; };
    const layer = (type, f, q, to, buzz) => { const band = filter(type, f, q), top = filter('lowpass', 2400, .5), top2 = filter('lowpass', 2800, .5), g = ac.createGain(); g.gain.value = 0; src.connect(band).connect(top).connect(top2); let last = top2, depth = null; if (buzz) { const am = ac.createGain(), o = ac.createOscillator(); depth = ac.createGain(); depth.gain.value = 0; o.frequency.value = buzz; o.connect(depth).connect(am.gain); o.start(); last.connect(am); last = am; } last.connect(g).connect(to); return { band, g, depth }; };
    L = { scrub: layer('bandpass', 420, 1.4, side, 27), howl: layer('bandpass', 900, 9, side), lock: layer('bandpass', 1350, 14, side), spin: layer('bandpass', 500, 8, side), hiss: layer('bandpass', 1800, .9, side), rumble: layer('lowpass', 170, .8, out, 38) };
  };
  const set = (p, v, tau = .06) => { const t = ac.currentTime; p.cancelScheduledValues(t); p.setTargetAtTime(v, t, tau); };
  const hold = (g, v) => { set(g.gain, v); if (v) g.gain.setTargetAtTime(0, ac.currentTime + .2, .08); };
  return {
    get out() { return out; },
    update(s, q) {
      if (!s) return;
      if (s.ac !== ac) { if (!q) return; build(s.ac); dest = null; }
      if (dest !== s.bus) { out.disconnect(); out.connect(dest = s.bus); }
      if (!q) { for (const l of Object.values(L)) set(l.g.gain, 0, .03); return; }
      const f = grip_(q.f), r = grip_(q.r), push = step(1, 1.15, q.f), slide = step(.98, 1.15, q.r), near = sat((Math.max(q.f, q.r) - .8) / .2), dry = q.wet ? 0 : 1, k = q.k;
      set(L.scrub.band.frequency, (300 + 260 * near) * (1 - .4 * push * (1 - slide))); set(L.scrub.depth.gain, .7 * push);
      set(L.howl.band.frequency, 850 + 220 * sat((q.r - 1) / .3)); set(L.spin.band.frequency, Math.min(1500, 260 + 11 * q.wheel));
      hold(L.scrub.g, k * dry * .2 * Math.max(f, r * .8) * (1 + .5 * push));
      hold(L.howl.g, k * dry * .24 * slide * r);
      hold(L.lock.g, k * dry * .3 * q.lock);
      hold(L.spin.g, k * dry * .24 * q.spin);
      hold(L.hiss.g, k * (q.wet ? .09 * Math.max(f, r, q.lock * 1.5, q.spin * 1.5) : 0));
      hold(L.rumble.g, k * .3 * q.rumble);
      if (side.pan) set(side.pan, q.pan, .1);
    },
  };
}
export function sfx(get, G, T, course, cars) {
  const sweep = passing(get, G, T, cars);
  let quiet = 0, last = 0, lastAt = 0, clock = 0, next = 0, hot = null, glare = null, voices = [];
  const met = new WeakMap(), flashing = new Set();
  const dark = c => { const m = c.head; if (m) m.material = c.plain; c.head = null; flashing.delete(c); };
  const flash = (c, len) => { c.g.userData.flash = len; };
  const A = {}, B = {}, P = {};
  const sight = (c, rel) => {
    if (rel < 45) return true;
    T.pos(c.s, c.d, A); T.pos(G.s, G.d, B); const n = Math.min(8, Math.max(2, Math.ceil(rel / 25)));
    for (let i = 1; i < n; i++) {
      const f = i / n, at = c.s - rel * f, half = T.width(at) / 2; T.pos(at, half, P);
      const off = (A.x + (B.x - A.x) * f - P.x) * Math.cos(P.h) + (A.z + (B.z - A.z) * f - P.z) * Math.sin(P.h), room = T.inTunnel?.(at) || T.inShed?.(at) ? 1 : T.gorge?.(at) ? 5 : 18;
      if (Math.abs(off) > half + room || P.y > A.y + 1.2 + (B.y - A.y) * f - .15) return false;
    }
    for (const o of cars) { if (o === c || o.dir > 0 || !heavy_(o) || !shown(o)) continue; const e = c.s - o.s; if (e > 6 && e < rel - 6 && Math.abs(o.d - (c.d + (G.d - c.d) * e / rel)) < (o.W || 2.4) / 2) return false; }
    return true;
  };
  const toot = (c, q, rel, closing, tm, mode) => {
    const s = get(); if (!s) return false;
    const kind = /bus|coach/.test(c.type) ? 'bus' : heavy_(c) ? 'truck' : c.type === 'scooter' ? 'scooter' : 'car', h = MEET[kind], stretch = .85 + Math.random() * .3, beeps = (mode === 'head' ? h.long : mode === 'late' ? h.short.concat([[h.short.at(-1)[0] + h.short.at(-1)[1] + .09, .3]]) : h.short).map(([a, d]) => [a * stretch, d * stretch]), len = beeps.at(-1)[0] + beeps.at(-1)[1], wait = Math.random() * .04, tune = .94 + Math.random() * .12, bend = Math.min(.09, Math.max(0, closing) / 343 * .7);
    voices = voices.filter(v => v > clock); const crowd = voices.length < 2 ? 1 : voices.length < 4 ? .55 : .25; voices.push(clock + wait + len);
    const k = crowd * (mode === 'head' ? 1 : mode === 'late' ? .6 : .35), level = k * loud(Math.abs(rel)), grow = mode === 'head' ? k * loud(rel - closing * len) : level;
    call(s.ac, s.bus, s.ac.currentTime + wait, h, beeps, level, Math.max(-.8, Math.min(.8, (c.d - G.d) / 5)), tune * (mode === 'late' ? 1 - bend : 1 + bend), tune * (1 - bend), mode === 'late' ? 9 : Math.max(0, tm - wait), grow);
    if (mode === 'head') api.duck = s.ac.currentTime + wait + len, c.give = Math.max(c.give || 0, tm + .5), flash(c, wait + len);
    api.log.push(`horn ${kind} ${mode} ${tm.toFixed(2)}`);
    return true;
  };
  const cuts = rel => {
    let bend = false, over = G.d + Math.min(0, G.vd || 0) - .95 < T.axis(G.s) + .2;
    for (let x = 0; x < rel; x += 8) { const s = G.s + x; if (Math.abs(T.curve(s)) > 1 / 450) bend = true; if (T.lineD && T.lineD(s) - .95 < T.axis(s) - .3) over = true; }
    return bend && over;
  };
  const meet = c => {
    const rel = c.s - G.s, closing = G.v + c.v; let q = met.get(c); if (!q || rel > q.rel + 40) met.set(c, q = { rel, look: clock + Math.random() * .2, seen: false, since: null, horned: false }); q.rel = rel;
    if (rel > 450 || rel < -30 || closing < 4 || c.wreck) return;
    c.nerve_ ??= Math.random() < .1 ? 1.2 + Math.random() * .2 : .35 + Math.random() * .4;
    const tm = rel / closing, wd = ((c.W || 1.9) + 1.9) / 2, dd = c.d - G.d;
    if (rel > 6 && tm < 1.1 && closing > 18 && Math.abs(dd) < wd + .6 && !q.dodged) q.dodged = true, c.side_ = Math.sign(dd || 1), c.react = .35;
    if (q.angry && rel < -2) q.angry = !toot(c, q, rel, closing, tm, 'late');
    if (rel <= 0 || tm > 6) return;
    if (!q.horned && tm < 4.5 && tm > 1 && !T.oneway(c.s) && cuts(rel)) q.horned = toot(c, q, rel, closing, tm, 'head');
    if (rel > 260) return;
    if (!q.seen && clock >= q.look) { q.look = clock + .1; q.seen = sight(c, rel); }
    if (!q.seen) return;
    const head = Math.abs(dd) < wd + .7 || Math.abs(c.d - G.d - (G.vd || 0) * Math.min(tm, .7)) < wd + .2;
    if (head) {
      if (q.since === null) q.since = clock;
      if (q.horned) return;
      if (clock - q.since < c.nerve_ || q.short) return;
      if (tm > .4) q.horned = toot(c, q, rel, closing, tm, 'head'); else q.short = true, q.angry = Math.random() < .5;
    } else {
      if (!q.horned) q.since = null;
      if (tm < .3 && q.roll === undefined && !q.horned) { q.roll = Math.random() < .25 + (closing > 70 ? .2 : 0) + (Math.abs(dd) < wd + 1.6 ? .3 : 0); if (q.roll) toot(c, q, rel, closing, tm, 'safe'); }
    }
  };
  const shown = c => c.on !== false && c.g.visible, heavy = c => /truck|trailer|bus/.test(c.type);
  const api = {
    log: [], duck: 0,
    crash() {
      const s = get(); if (!s) return; const now = s.ac.currentTime; quiet = now + 1.5; last = 9; lastAt = now; api.log.push('crash');
      note(s.ac, s.bus, now, 'sine', 95, 32, .2, .008, .7); hush(s.ac, s.bus, now, 'lowpass', 900, .6, .16, .006, .45); hush(s.ac, s.bus, now + .09, 'bandpass', 2200, 1, .045, .01, .5); crunch(s.ac, s.bus, now + .02, .05, .14); hush(s.ac, s.bus, now + .3, 'bandpass', 1300, 1.4, .06, .08, .9);
    },
    hit(v, k = 'car') {
      const s = get(); if (!s) return; const now = s.ac.currentTime, held = now < quiet; quiet = now + .9; if (held && !(v > last * 1.5 && now - lastAt >= .3)) return;
      last = v; lastAt = now; CRASH[k](s.ac, s.bus, now, k === 'rail' || k === 'cone' ? 1 : Math.min(1, v / .9)); api.log.push(k);
    },
    update(dt) {
      clock += dt; sweep(dt); crowdSound(get(), G);
      for (const c of flashing) if ((c.flash -= dt) <= 0 || G.mode !== 'race' || !shown(c)) dark(c); else c.head.material = c.flash % .24 > .1 ? glare : c.plain;
      for (const c of cars) {
        if (c.lamp > 0) { const m = c.braked; if ((c.lamp -= dt) <= 0 && c.tail && m) m.material = c.tail; }
        const rel = c.s - G.s;
        if (c.react > 0 && G.mode === 'race') { c.react -= dt; const d = c.d + c.side_ * 2.6 * dt, hi = T.width(Math.max(0, Math.min(T.length - 1, c.s))) - (c.W || 1.9) / 2; if (d > (c.W || 1.9) / 2 && d < hi && !cars.some(o => o !== c && shown(o) && Math.abs(o.s - c.s) < ((o.L || 5) + (c.L || 5)) / 2 + 1 && Math.abs(o.d - d) < ((o.W || 2) + (c.W || 2)) / 2 + .2)) c.d = d; }
        if (c.dir < 0) { if (G.X && G.mode === 'race' && !G.br && shown(c)) meet(c); continue; }
        if (G.mode !== 'race' || G.br || !shown(c) || Math.abs(rel) > 60 || !c.via !== !G.via) { c.was = null; continue; }
        const dd = c.d - G.d, wd = ((c.W || 1.9) + 1.9) / 2, prev = c.was, closing = c.dir > 0 ? G.v - c.v : G.v + c.v; c.was = rel;
        if (Math.abs(dd) > 2.2 && rel > -16 && rel < 25) c.apart = clock;
        const passed = prev > 0 && rel <= 0 && Math.abs(dd) - wd < (c.dir < 0 ? 2.8 : 1.2) && closing > 25, cut = c.dir > 0 && rel < -5 && rel > -16 && Math.abs(dd) < 1.2 && clock - c.apart < 1.2, at = rel > 6 && Math.abs(dd) < wd + (c.dir < 0 ? .6 : -.3) && closing > 18 && rel < closing * 1.1;
        if (!(passed || cut || at) || clock < next || clock < c.mute) continue;
        c.mute = clock + 8; if (Math.random() > (G.X ? 1 : .16)) continue;
        next = clock + 4 + Math.random() * (G.X ? 2 : 6);
        const type = heavy(c) ? 'truck' : c.type === 'scooter' ? 'scooter' : 'car', s = get(), bend = Math.min(.09, Math.max(0, closing) / 343 * .7);
        c.side_ = Math.sign(dd || 1); c.react = .35; c.lamp = .8; const rear = c.braked = lamp(c, false); if (rear) { hot ??= rear.material.clone(); hot.color.set('#ff6a50'); if (rear.material !== hot) c.tail = rear.material, rear.material = hot; }
        if (s) horn(s.ac, s.bus, s.ac.currentTime, type, 1 / (1 + Math.abs(rel) / 25), Math.max(-.8, Math.min(.8, dd / 5)), 1 + (rel > 0 ? bend : -bend * .3), 1 - bend);
        api.log.push('horn ' + type + ' ' + (passed ? 'pass' : cut ? 'cut' : 'at'));
      }
    },
  };
  return api;
}
