const noises = new WeakMap(), noise = ac => { let b = noises.get(ac); if (!b) { b = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = b.getChannelData(0); let q = 1; for (let i = 0; i < d.length; i++) { q = q * 16807 % 2147483647; d[i] = q / 1073741823.5 - 1; } noises.set(ac, b); } return b; };
const env = (ac, out, t, peak, rise, len) => { const g = ac.createGain(); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + rise); g.gain.exponentialRampToValueAtTime(.0001, t + len); g.connect(out); return g; };
const hush = (ac, out, t, type, f, q, peak, rise, len) => { const s = ac.createBufferSource(), b = ac.createBiquadFilter(); s.buffer = noise(ac); b.type = type; b.frequency.value = f; b.Q.value = q; s.connect(b).connect(env(ac, out, t, peak, rise, len)); s.start(t, .1); s.stop(t + len + .02); };
const note = (ac, out, t, type, f0, f1, peak, rise, len) => { const o = ac.createOscillator(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + len); o.connect(env(ac, out, t, peak, rise, len)); o.start(t); o.stop(t + len + .02); };
export const CRASH = {
  car: (ac, out, t, v) => { note(ac, out, t, 'sine', 120, 55, .091 * v, .006, .2); hush(ac, out, t, 'lowpass', 700, .7, .07 * v, .004, .12); note(ac, out, t, 'triangle', 640, 610, .0126 * v, .003, .11); note(ac, out, t, 'triangle', 958, 930, .0084 * v, .003, .08); },
  truck: (ac, out, t, v) => { note(ac, out, t, 'sine', 75, 38, .097 * v, .008, .4); hush(ac, out, t, 'lowpass', 260, .7, .091 * v, .006, .28); },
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
  car: { f: [392, 494], type: 'sawtooth', cut: 1900, peak: .038, long: [[0, .5], [.62, .75]], short: [[0, .32]] },
  truck: { f: [155, 196], type: 'sawtooth', cut: 850, peak: .058, long: [[0, 1.5]], short: [[0, .52]] },
  bus: { f: [247, 311], type: 'sawtooth', cut: 1100, peak: .048, long: [[0, .55], [.7, .85]], short: [[0, .42]] },
  scooter: { f: [880], type: 'square', cut: 1900, peak: .024, long: [[0, .12], [.2, .12], [.4, .45]], short: [[0, .1], [.16, .14]] },
};
function call(ac, out, t, h, beeps, level, pan, near, far, pass, grow = level) {
  const g = ac.createGain(), lp = ac.createBiquadFilter(), end = beeps.at(-1)[0] + beeps.at(-1)[1], drop = Math.max(.02, Math.min(end - .06, pass - .09)); lp.type = 'lowpass'; lp.frequency.value = h.cut;
  g.gain.setValueAtTime(0, t); for (const [a, d] of beeps) { const fade = Math.min(.07, d * .4); g.gain.setValueAtTime(0, t + a); g.gain.linearRampToValueAtTime(h.peak * level, t + a + .03); g.gain.setValueAtTime(h.peak * level, t + a + d - fade); g.gain.linearRampToValueAtTime(0, t + a + d); }
  let tail = out; if (ac.createStereoPanner) { tail = ac.createStereoPanner(); tail.pan.value = pan; tail.connect(out); }
  const swell = ac.createGain(); swell.gain.setValueAtTime(1, t); swell.gain.linearRampToValueAtTime(grow / level, t + end); lp.connect(g).connect(swell).connect(tail);
  for (const f of h.f) { const o = ac.createOscillator(); o.type = h.type; o.frequency.setValueAtTime(f * near, t); o.frequency.setValueAtTime(f * near, t + drop); o.frequency.linearRampToValueAtTime(f * far, t + drop + .18); o.connect(lp); o.start(t); o.stop(t + end + .02); }
}
const loud = rel => .18 + .82 / (1 + Math.max(0, rel) / 55), heavy_ = c => /truck|semi|tanker|trailer|bus|coach/.test(c.type);
const lamp = (c, front) => c.g.children.find(m => { if (!m.isMesh || m.material.vertexColors) return false; if (!m.geometry.boundingBox) m.geometry.computeBoundingBox(); const b = m.geometry.boundingBox; return front ? b.max.z < 0 : b.min.z > 0; });
export function sfx(get, G, T, course, cars) {
  let quiet = 0, last = 0, lastAt = 0, clock = 0, next = 0, hot = null, glare = null, voices = [];
  const met = new WeakMap(), flashing = new Set();
  const dark = c => { const m = c.head; if (m) m.material = c.plain; c.head = null; flashing.delete(c); };
  const flash = (c, len) => { const m = c.head ?? lamp(c, true); if (!m) return; if (!c.head) c.head = m, c.plain = m.material; glare ??= c.plain.clone(); glare.color.setRGB(5, 4.6, 3.4); c.flash = len; flashing.add(c); };
  const A = {}, B = {}, P = {};
  const sight = (c, rel) => {
    T.pos(c.s, c.d, A); T.pos(G.s, G.d, B); const n = Math.min(8, Math.max(2, Math.ceil(rel / 25)));
    for (let i = 1; i < n; i++) {
      const f = i / n, at = c.s - rel * f, half = T.width(at) / 2; T.pos(at, half, P);
      const off = (A.x + (B.x - A.x) * f - P.x) * Math.cos(P.h) + (A.z + (B.z - A.z) * f - P.z) * Math.sin(P.h), room = T.inTunnel?.(at) || T.inShed?.(at) ? .4 : T.gorge?.(at) ? 1.5 : 6;
      if (Math.abs(off) > half + room || P.y > A.y + 1.2 + (B.y - A.y) * f - .15) return false;
    }
    for (const o of cars) { if (o === c || o.dir > 0 || !heavy_(o) || !shown(o)) continue; const e = c.s - o.s; if (e > 6 && e < rel - 6 && Math.abs(o.d - (c.d + (G.d - c.d) * e / rel)) < (o.W || 2.4) / 2) return false; }
    return true;
  };
  const toot = (c, q, rel, closing, tm, mode) => {
    const s = get(); if (!s) return false;
    const kind = /bus|coach/.test(c.type) ? 'bus' : heavy_(c) ? 'truck' : c.type === 'scooter' ? 'scooter' : 'car', h = MEET[kind], stretch = .85 + Math.random() * .3, beeps = (mode === 'head' ? h.long : mode === 'late' ? h.short.concat([[h.short.at(-1)[0] + h.short.at(-1)[1] + .09, .3]]) : h.short).map(([a, d]) => [a * stretch, d * stretch]), len = beeps.at(-1)[0] + beeps.at(-1)[1], wait = Math.random() * .04, tune = .94 + Math.random() * .12, bend = Math.min(.09, Math.max(0, closing) / 343 * .7);
    voices = voices.filter(v => v > clock); const crowd = voices.length < 3 ? 1 : voices.length < 6 ? .3 : .12; voices.push(clock + wait + len);
    const k = crowd * (mode === 'head' ? 1 : mode === 'late' ? .7 : .5), level = k * loud(Math.abs(rel)), grow = mode === 'head' ? k * loud(rel - closing * len) : level;
    call(s.ac, s.bus, s.ac.currentTime + wait, h, beeps, level, Math.max(-.8, Math.min(.8, (c.d - G.d) / 5)), tune * (mode === 'late' ? 1 - bend : 1 + bend), tune * (1 - bend), mode === 'late' ? 9 : Math.max(0, tm - wait), grow);
    if (mode === 'head') q.next = clock + wait + len + .25, flash(c, wait + len);
    api.log.push(`horn ${kind} ${mode} ${tm.toFixed(2)}`);
    return true;
  };
  const meet = c => {
    const rel = c.s - G.s, closing = G.v + c.v; let q = met.get(c); if (!q || rel > q.rel + 40) met.set(c, q = { rel, look: clock + Math.random() * .2, seen: false, since: null, next: 0, horned: false }); q.rel = rel;
    if (rel > 260 || rel < -30 || closing < 4 || c.wreck) return;
    c.nerve_ ??= Math.random() < .1 ? 1.45 + Math.random() * .15 : .7 + Math.random() * .6;
    const tm = rel / closing, wd = ((c.W || 1.9) + 1.9) / 2, dd = c.d - G.d;
    if (rel > 6 && tm < 1.1 && closing > 18 && Math.abs(dd) < wd + .6 && !q.dodged) q.dodged = true, c.side_ = Math.sign(dd || 1), c.react = .35;
    if (q.angry && rel < -2) q.angry = !toot(c, q, rel, closing, tm, 'late');
    if (rel <= 0 || tm > 6) return;
    if (!q.seen && clock >= q.look) { q.look = clock + .2; q.seen = sight(c, rel); }
    if (!q.seen) return;
    const head = Math.abs(dd) < wd + .7 || Math.abs(c.d - G.d - (G.vd || 0) * Math.min(tm, .7)) < wd + .2;
    if (head) {
      if (q.since === null) q.since = clock;
      if (q.horned) { if (clock >= q.next && tm > .5) toot(c, q, rel, closing, tm, 'head'); return; }
      if (clock - q.since < c.nerve_ || q.short) return;
      if (tm > .4) q.horned = toot(c, q, rel, closing, tm, 'head'); else q.short = true, q.angry = Math.random() < .5;
    } else {
      if (!q.horned) q.since = null;
      if (tm < .3 && q.roll === undefined && !q.horned) { q.roll = Math.random() < .25 + (closing > 70 ? .2 : 0) + (Math.abs(dd) < wd + 1.6 ? .3 : 0); if (q.roll) toot(c, q, rel, closing, tm, 'safe'); }
    }
  };
  const shown = c => c.on !== false && c.g.visible, heavy = c => /truck|trailer|bus/.test(c.type);
  const api = {
    log: [],
    crash() {
      const s = get(); if (!s) return; const now = s.ac.currentTime; quiet = now + 1.5; last = 9; lastAt = now; api.log.push('crash');
      note(s.ac, s.bus, now, 'sine', 95, 32, .2, .008, .7); hush(s.ac, s.bus, now, 'lowpass', 900, .6, .16, .006, .45); hush(s.ac, s.bus, now + .09, 'bandpass', 2200, 1, .045, .01, .5); note(s.ac, s.bus, now + .02, 'triangle', 410, 370, .028, .004, .3); hush(s.ac, s.bus, now + .3, 'bandpass', 1300, 1.4, .06, .08, .9);
    },
    hit(v, k = 'car') {
      const s = get(); if (!s) return; const now = s.ac.currentTime, held = now < quiet; quiet = now + .9; if (held && !(v > last * 1.5 && now - lastAt >= .3)) return;
      last = v; lastAt = now; CRASH[k](s.ac, s.bus, now, k === 'rail' || k === 'cone' ? 1 : Math.min(1, v / .9)); api.log.push(k);
    },
    update(dt) {
      clock += dt;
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
