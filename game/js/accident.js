import { BL, BW } from './grip.js';
import * as THREE from 'three';
import { state as realState } from './real.js';

export const ACC = { turn: .55, immune: 4, clear: 5, stand: 0 };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export function makeAccident({ G, course, cars, root, emit, phone, pedal, sound, done }) {
  const box = document.createElement('div'); box.id = 'acc'; box.hidden = true;
  box.style.cssText = 'position:fixed;left:50%;top:24%;transform:translateX(-50%);z-index:6;pointer-events:none;text-align:center;white-space:nowrap;padding:8px 18px;border-radius:10px;background:rgba(10,14,18,.72);color:#fff;font:700 18px system-ui,sans-serif';
  const head = document.createElement('div'), tip = document.createElement('div'), bar = document.createElement('div'), fill = document.createElement('i'); head.style.fontSize = '24px'; bar.style.cssText = 'height:5px;margin-top:6px;background:rgba(255,255,255,.25)'; fill.style.cssText = 'display:block;height:5px;width:0;background:#ffd23a'; bar.append(fill); box.append(head, tip, bar); document.body.append(box);
  let wing = null; const mat = new THREE.MeshStandardMaterial({ color: '#141518', roughness: .45, metalness: .3, transparent: true, opacity: 0, blending: THREE.NoBlending });
  const hurt = () => {
    if (wing) return;
    wing = new THREE.Group();
    for (const [w, h, d, x, y, z, ry, rz] of [[.95, .04, .34, -.75, .07, -2.75, .45, -.16], [.5, .035, .16, .5, .16, -2.95, -.6, .5], [.05, .3, .3, -1.25, .14, -2.55, .3, .7], [.3, .02, .12, .9, .03, -2.2, 1.1, 0]]) { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); m.rotation.set(0, ry, rz); wing.add(m); }
    root.add(wing);
  };
  const self = {
    log: [],
    start(cause, dv, dir) {
      const a = G.acc = { t: 0, len: clamp(G.v / 34, .9, 1.8), vs: G.v, v0: G.v, vl: clamp(G.vd - dir * dv * .02, -8, 8), dir, end: dir * clamp(dv / 160, .3, .9), psi: 0, stopped: false, armed: false, done: 0, from: 0 };
      G.ers = 0; G.boost = false; G.drift.on = false; G.drift.amt = 0; G.hits++; G.shake = Math.max(G.shake, 1.2); self.log.push({ cause, dv: Math.round(dv), t: G.t }); hurt(); return a;
    },
    arm() { if (G.acc?.stopped) G.acc.armed = true; },
    drive(dt, inp, gas, brake) {
      const a = G.acc; a.t += dt; G.ers = 0; G.boost = false; G.gas = false; G.throttle = 0; G.ax = 0; G.ay = 0; G.still = 0; G.rev = false; G.rv = 0; G.slip = 0;
      if (!a.stopped) {
        const x = Math.min(1, a.t / a.len), brakeBy = a.v0 / a.len * dt;
        a.psi = a.end * (1 - (1 - x) ** 2); a.vs = Math.max(0, a.vs - brakeBy); a.vl = a.vl * Math.exp(-dt * 1.6) + inp * 4 * dt;
        if (x >= 1) a.vs = 0, a.vl = 0, a.stopped = true, a.ready = a.t + ACC.stand, a.from = a.psi = Math.atan2(Math.sin(a.psi), Math.cos(a.psi));
        if (a.from && Math.abs(a.from) < .2) a.from = a.psi = a.dir * .2;
      } else {
        const ok = gas || brake;
        if (ok) { const step = dt; a.go = gas; a.done += step; a.psi = a.from * Math.max(0, 1 - a.done / ACC.turn); }
        G.gas = ok; G.throttle = ok ? .35 : 0;
      }
      const sin = Math.abs(Math.sin(a.psi)), cos = Math.abs(Math.cos(a.psi)), wide = BW * cos + BL * sin, long = BL * cos + BW * sin;
      G.v = Math.hypot(a.vs, a.vl); G.vd = a.vl; G.d += a.vl * dt; if (a.vs > 0) course.move(G, a.vs * dt);
      const [lo0, hi0] = course.bounds(G), pad = Math.max(0, wide - BW) / 2 * Math.min(1, a.t * 3), lo = lo0 + pad, hi = Math.max(lo, hi0 - pad);
      if (G.d < lo || G.d > hi) { const side = G.d < lo ? -1 : 1; G.d = a.stopped ? G.d + clamp((side < 0 ? lo : hi) - G.d, -2 * dt, 2 * dt) : clamp(G.d, lo, hi); if (a.vl * side > 1) a.vl *= -.3, a.vs *= .85, emit(G.s + 2, G.d + side, G.v, 12); }
      for (const c of cars) {
        if (c.on === false || !c.g.visible) continue;
        const e = c.s - G.s, dd = c.d - G.d, L = ((c.L || 5) + long) / 2, W = ((c.W || 2) + wide) / 2, way = c.dir ?? 1, gap = Math.abs(e) - L - 1;
        if (!c.wreck && (way > 0 ? e < 0 : e > 0) && gap < 90 && Math.abs(dd) < W + .4) c.v = Math.min(c.v, Math.sqrt(24 * Math.max(0, gap)));
        if (Math.abs(e) >= L || Math.abs(dd) >= W) continue;
        if (e > 0) { if (a.stopped) c.d += (dd < 0 ? -2 : 2) * dt; else course.move(G, e - L), a.vs = Math.min(a.vs, Math.max(0, c.v * way)); } else if (!c.wreck) c.s = G.s - L, c.v = 0;
      }
      if (a.v0 > 8 && !a.stopped && Math.random() < dt * 24) emit(G.s + 1, G.d, G.v, 3);
    },
    show() {
      const a = G.acc, on = !!a && G.mode === 'race'; box.hidden = !on;
      if (!on) return;
      const touch = phone();
      head.textContent = '發生事故'; tip.textContent = a.stopped ? (touch && !pedal?.() ? '繼續開' : '按住油門繼續開') : '車子失控'; bar.hidden = !a.stopped; fill.style.width = `${Math.min(100, a.done / ACC.turn * 100)}%`;
    },
    update() {
      const a = G.acc;
      if (a && a.stopped && a.done >= ACC.turn) { G.v = a.go ? 6 : 0; G.acc = null; G.vd = 0; G.rail = 0; G.immune = G.t + ACC.immune; G.clear = G.t + ACC.clear; G.real = realState(); G.use = 0; G.Lp = BL; G.Wp = BW; done(); }
      else if (!a && G.t < G.clear) for (const c of cars) { const e = c.s - G.s, dd = c.d - G.d; if (c.on !== false && c.g.visible && e > -2 && e < ((c.L || 5) + BL) / 2 + .6 && Math.abs(dd) < ((c.W || 2) + BW) / 2 && (c.wreck || c.v < 3 || c.dir < 0)) c.d += (dd < 0 ? -5 : 5) / 60; }
      self.show();
    },
    reset() { G.acc = null; G.immune = G.clear = 0; self.log.length = 0; box.hidden = true; if (wing) wing.removeFromParent(), wing.children.forEach(m => m.geometry.dispose()), wing = null; },
  };
  return self;
}
