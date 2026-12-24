import { BL, BW } from './grip.js';
import * as THREE from 'three';

export const RIVAL = { retire: 95, turn: 1.2, chance: [.8, .55, .4] };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export function makeRivalAccidents({ G, course, rivals, cars, emit, toast, nameOf, same, cross }) {
  const geo = new THREE.BoxGeometry(.2, .14, .08), mat = new THREE.MeshBasicMaterial({ color: new THREE.Color(4, 1.9, .1), transparent: true, opacity: 0, blending: THREE.NoBlending });
  const soft = document.createElement('canvas'); soft.width = soft.height = 64;
  { const x = soft.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32); for (let i = 0; i <= 8; i++) g.addColorStop(i / 8, `rgba(255,255,255,${(1 - i / 8) ** 2})`); x.fillStyle = g; x.fillRect(0, 0, 64, 64); }
  const glow = new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(soft), color: new THREE.Color(2, .8, .02), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, opacity: .8 });
  let plan = null, planned = false;
  const lamps = r => r.lamps ??= (() => { const g = new THREE.Group(); for (const x of [-.75, .75]) for (const z of [-1.6, 2.4]) { const m = new THREE.Mesh(geo, mat); m.position.set(x, .7, z); const s = new THREE.Sprite(glow); s.position.copy(m.position); g.add(m, s); } r.car.root.add(g); return g; })();
  const self = {
    log: [],
    start(r, dv, dir, cause = 'player') {
      if (r.acc) return;
      const retire = dv >= RIVAL.retire, v = Math.max(r.v, 0);
      r.acc = { t: 0, len: clamp(v / 28, 1, 2.3), v0: v, vs: v, vl: clamp((r.vd || 0) - dir * dv * .03, -8, 8), psi: 0, end: dir * clamp(dv / 40, 1, 3), stand: 1.5 + Math.random() * 1.5, phase: 'slide', wait: 0, from: 0 };
      r.retired = retire; r.boost = false; self.log.push({ i: rivals.indexOf(r), dv: Math.round(dv), t: +G.t.toFixed(1), c: Math.round(r.c), cause, retire });
      emit(r.s + 1, r.d, v, 20); if (retire) toast(`${nameOf(r)} 退賽`, '', 2);
    },
    step(r, dt) {
      const a = r.acc; a.t += dt; const [lo, hi] = course.bounds(r);
      if (a.phase === 'slide') {
        const x = Math.min(1, a.t / a.len); a.psi = a.end * (1 - (1 - x) ** 2); a.vs = Math.max(0, a.vs - a.v0 / a.len * dt); a.vl *= Math.exp(-dt * 1.6);
        if (r.retired) a.vl += ((r.d > (lo + hi) / 2 ? hi - 1.2 : lo + 1.2) - r.d) * 3 * dt;
        if (Math.random() < dt * 24 && a.vs > 8) emit(r.s + 1, r.d, a.vs, 3);
        if (x >= 1) a.phase = r.retired ? 'out' : 'stand', a.vs = a.vl = 0, a.psi = Math.atan2(Math.sin(a.psi), Math.cos(a.psi));
      } else if (a.phase === 'stand') { if ((a.wait += dt) >= a.stand) a.phase = 'turn', a.from = a.psi, a.wait = 0; }
      else if (a.phase === 'turn') { a.wait += dt; a.psi = a.from * Math.max(0, 1 - a.wait / RIVAL.turn); }
      let m = a.vs * dt;
      for (const c of cars) {
        if (c.on === false || !c.g.visible || c.dir < 0 || !same(c, r)) continue;
        const e = c.s - r.s, L = ((c.L || 5) + BL) / 2;
        if (e > 0 && e < L + m && Math.abs(c.d - r.d) < ((c.W || 2) + BW) / 2) { if (a.vs > 8) emit(r.s + 2, r.d, a.vs, 20), c.haz = 5; m = Math.max(0, e - L); a.vs = 0; }
      }
      r.v = a.vs; r.av = a.vs; r.vd = a.vl; r.d += a.vl * dt; course.move(r, m); if (cross) { const via = r.via; cross(r); if (via !== r.via) r.lane = 0; }
      const [l, h] = course.bounds(r); r.d = clamp(r.d, l + .9, Math.max(l + .9, h - .9)); r.tx = r.d; r.want = 0; course.sync(r);
      if (a.phase === 'turn' && a.wait >= RIVAL.turn) r.acc = null, r.v = 0, r.vd = 0, r.stuck = 0, r.immune = G.t + 3;
    },
    random() {
      if (G.mode !== 'race' || G.auto) return;
      if (!planned && G.t > 1) {
        planned = true; const on = rivals.filter(r => r.on);
        if (on.length && Math.random() < RIVAL.chance[G.level ?? 1]) { const r = on[Math.random() * on.length | 0]; plan = { r, at: r.c + (.15 + Math.random() * .6) * Math.max(0, G.end - r.c) }; }
      }
      const r = plan?.r; if (!r || r.acc || r.ft || r.c < plan.at) return;
      for (const c of cars) {
        if (c.on === false || !c.g.visible || c.dir < 0 || !same(c, r)) continue;
        const e = c.s - r.s, close = r.v - c.v;
        if (close > 7 && e > ((c.L || 5) + BL) / 2 && e < close * 1.3 + 14 && Math.abs(c.d - r.d) < 2.2) { plan = null; self.start(r, Math.random() < .15 ? RIVAL.retire : clamp(close * 2.2, 45, 90), c.d > r.d ? -1 : 1, 'own'); return; }
      }
    },
    show(r) { const a = r.acc; if (a || r.lamps) { const g = lamps(r), size = Math.max(.6, Math.min(4, Math.abs(r.c - G.c) * .018)); g.visible = !!a && G.t * 1.6 % 1 < .6; for (const s of g.children) if (s.isSprite) s.scale.setScalar(size); } if (a) r.car.root.rotation.y -= a.psi; },
    reset() { plan = null; planned = false; self.log.length = 0; for (const r of rivals) { r.acc = null; r.retired = false; r.immune = 0; if (r.lamps) r.lamps.visible = false; } },
  };
  return self;
}
