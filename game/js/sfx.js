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
export function sfx(get, G, T, course, cars) {
  let quiet = 0, last = 0, lastAt = 0, clock = 0, next = 0, hot = null;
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
      for (const c of cars) {
        if (c.lamp > 0) { const m = c.g.children[1]; if ((c.lamp -= dt) <= 0 && c.tail) m.material = c.tail; }
        const rel = c.s - G.s;
        if (G.mode !== 'race' || G.br || !shown(c) || Math.abs(rel) > 60 || c.dir < 0 && !G.X || c.dir > 0 && !c.via !== !G.via) { c.was = null; continue; }
        const dd = c.d - G.d, wd = ((c.W || 1.9) + 1.9) / 2, prev = c.was, closing = c.dir > 0 ? G.v - c.v : G.v + c.v; c.was = rel;
        if (c.react > 0) { c.react -= dt; const d = c.d + c.side_ * 2.6 * dt, hi = T.width(Math.max(0, Math.min(T.length - 1, c.s))) - (c.W || 1.9) / 2; if (d > (c.W || 1.9) / 2 && d < hi && !cars.some(o => o !== c && shown(o) && Math.abs(o.s - c.s) < ((o.L || 5) + (c.L || 5)) / 2 + 1 && Math.abs(o.d - d) < ((o.W || 2) + (c.W || 2)) / 2 + .2)) c.d = d; }
        if (Math.abs(dd) > 2.2 && rel > -16 && rel < 25) c.apart = clock;
        const passed = prev > 0 && rel <= 0 && Math.abs(dd) - wd < (c.dir < 0 ? 2.8 : 1.2) && closing > 25, cut = c.dir > 0 && rel < -5 && rel > -16 && Math.abs(dd) < 1.2 && clock - c.apart < 1.2, at = rel > 6 && Math.abs(dd) < wd + (c.dir < 0 ? .6 : -.3) && closing > 18 && rel < closing * 1.1;
        if (!(passed || cut || at) || clock < next || clock < c.mute) continue;
        c.mute = clock + 8; if (Math.random() > (G.X ? 1 : .16)) continue;
        next = clock + 4 + Math.random() * (G.X ? 2 : 6);
        const type = heavy(c) ? 'truck' : c.type === 'scooter' ? 'scooter' : 'car', s = get(), bend = Math.min(.09, Math.max(0, closing) / 343 * .7);
        c.side_ = Math.sign(dd || 1); c.react = .35; c.lamp = .8; hot ??= c.g.children[1].material.clone(); hot.color.set('#ff6a50'); if (c.g.children[1].material !== hot) c.tail = c.g.children[1].material, c.g.children[1].material = hot;
        if (s) horn(s.ac, s.bus, s.ac.currentTime, type, 1 / (1 + Math.abs(rel) / 25), Math.max(-.8, Math.min(.8, dd / 5)), 1 + (rel > 0 ? bend : -bend * .3), 1 - bend);
        api.log.push('horn ' + type + ' ' + (passed ? 'pass' : cut ? 'cut' : 'at'));
      }
    },
  };
  return api;
}
