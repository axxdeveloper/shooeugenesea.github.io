import { BW } from './grip.js';
import * as THREE from 'three';

export const LIMIT = { over: [260, 230, 150], medium: 25, heavy: 60, roll: 110, retire: 95, grace: 3, slow: .8, panel: 1.4, accident: [160, 120, 60], rear: [190, 160, 80], rival: [160, 130, 80], twist: [.25, .35, .8], ease: [2.1, 1.8, 1.25], wall: [46, 56], wallSim: [40, 50], wallSpeed: 14, push: .3 };
const MASS = { player: 800, rival: 800, sedan: 1400, suv: 2000, van: 2000, truck: 15000, trailer: 15000, bus: 15000 };
const NAME = { sedan: '轎車', suv: '休旅車', van: '廂型車', truck: '大貨車', trailer: '聯結車', bus: '客運', rival: '賽車' };
const TALL = { sedan: 1.45, suv: 1.75, van: 2, rival: 1 };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), out3 = x => 1 - (1 - x) ** 3;
export const dvOf = (closing, other, off) => closing * 3.6 * (other ? MASS[other] / (MASS[other] + MASS.player) : 1) * (1 - .6 * clamp(off, 0, 1));

export const keep = (dv, level = 1) => 1 - [.35, .45, .6][level] * Math.min(1, dv / 90) ** 1.5;

export function makeCrash({ scene, T, course, G, O, cars, rivals, emit, fx, toast, panel, nameOf, cam, paint }) {
  const wrecks = new Set(), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), V = new THREE.Vector3(), S = new THREE.Vector3(), P = {};
  const pool = (n, geo, mat) => { const m = new THREE.InstancedMesh(geo, mat, n); m.frustumCulled = false; m.count = 0; scene.add(m); return { m, list: [] }; };
  const bits = pool(48, new THREE.BoxGeometry(.11, .025, .07), new THREE.MeshStandardMaterial({ roughness: .5, metalness: .3 }));
  const soft = document.createElement('canvas'); soft.width = soft.height = 64;
  { const x = soft.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32); for (let i = 0; i <= 8; i++) g.addColorStop(i / 8, `rgba(255,255,255,${(1 - i / 8) ** 2})`); x.fillStyle = g; x.fillRect(0, 0, 64, 64); }
  const tex = new THREE.CanvasTexture(soft), sprite = (color, blending = THREE.NormalBlending) => new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, color, blending, transparent: true, depthWrite: false }));
  const smoke = { list: [], all: Array.from({ length: 40 }, () => { const s = sprite('#c4c7ca'); s.visible = false; scene.add(s); return s; }) };
  const lampGeo = new THREE.BoxGeometry(.3, .16, .08), lampMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, .75, .01) }), deadMat = new THREE.MeshBasicMaterial({ color: '#17181a' }), deadGeo = new THREE.BoxGeometry(.38, .2, .07), CARBON = new THREE.Color('#2b2e33'), tint = new THREE.Color();
  const add = (p, q) => { p.list.push(q); if (p.list.length > 48 - (p === smoke) * 8) p.list.shift(); };
  const paintOf = o => { if (o === G) return tint.set(paint); if (o.car) return tint.set(o.car.color); const a = o.g.children[0].geometry.attributes.color; return tint.fromBufferAttribute(a, 0); };
  const burstBits = (o, n, v) => { course.pose(o, 0, o.d, P); const body = paintOf(o).clone(); for (let i = 0; i < n; i++) add(bits, { c: i % 2 ? body : CARBON, x: P.x + Math.random() - .5, y: P.y + .5, z: P.z + Math.random() - .5, g: P.y + .03, vx: Math.sin(P.h) * v * .4 + (Math.random() - .5) * 7, vy: 2 + Math.random() * 4, vz: -Math.cos(P.h) * v * .4 + (Math.random() - .5) * 7, r: Math.random() * 6, l: 3 + Math.random() * 2 }); };
  const puff = (o, back) => { course.pose(o, back, o.d + (Math.random() - .5), P); add(smoke, { x: P.x, y: P.y + .3, z: P.z, vx: -Math.sin(P.h) * 4, vz: Math.cos(P.h) * 4, a: Math.random() * 6, t: 0, l: 1.1 + Math.random() * .7 }); };
  const root = o => o.g ?? o.car.root;
  const bend = (mesh, depth) => {
    const geo = mesh.geometry.clone(), p = geo.attributes.position; geo.computeBoundingBox(); const end = mesh.userData.end;
    for (let i = 0; i < p.count; i++) { const z = p.getZ(i), k = clamp((z - end + 1) / 1, 0, 1); if (!k) continue; const x = p.getX(i), y = p.getY(i); p.setXYZ(i, x * (1 - .05 * k), y > .45 ? y - k * depth * (y > .97 ? (x < 0 ? .9 : .35) : .45) : y, z - k * depth * (x < 0 ? 1.35 : .75)); }
    geo.computeVertexNormals(); geo.computeBoundingBox(); geo.computeBoundingSphere(); mesh.userData.whole = mesh.geometry; mesh.geometry = geo;
  };
  const damage = o => {
    const g = o.g, [body, tail] = g.children; body.geometry.computeBoundingBox(); body.userData.end = tail.userData.end = body.geometry.boundingBox.max.z;
    const depth = o.heavy ? .14 : .38; bend(body, depth); bend(tail, depth);
    const b = tail.geometry.boundingBox, x = b.max.x - .15, y = (b.min.y + b.max.y) / 2, z = b.max.z, extra = new THREE.Group(), lamps = new THREE.Group();
    const dead = new THREE.Mesh(deadGeo, deadMat); dead.position.set(-x, y, z + .01); extra.add(dead);
    for (const sx of [-x, x]) for (const [at, up, out] of [[z + .03, .26, 1], [-body.userData.end - .02, 0, -1]]) { const m = new THREE.Mesh(lampGeo, lampMat); m.position.set(sx, y + up, at); const glow = sprite(new THREE.Color(1.8, .55, .02), THREE.AdditiveBlending); glow.material.opacity = .55; glow.scale.setScalar(.7); glow.position.set(sx, y + up, at + out * .07); lamps.add(m, glow); }
    const scrap = (w, h, x0, y0, tilt, z0) => { const m = new THREE.Mesh(deadGeo, deadMat); m.scale.set(w / .38, h / .2, 1); m.position.set(x0, y0, z0); m.rotation.z = tilt; extra.add(m); }, rear = body.userData.end - (o.heavy ? 0 : depth * .7);
    if (!o.heavy) scrap(x * 2.1, .13, -.08, y - .3, .17, rear + .06), scrap(.8, .045, -.2, y + .02, -.32, rear + .05), scrap(.45, .045, -.35, y - .1, .55, rear + .05);
    extra.add(lamps); g.add(extra); return { g, extra, lamps };
  };
  const mend = w => { if (!w?.hurt) return; const { g, extra } = w.hurt; extra.removeFromParent(); extra.traverse(q => q.isSprite && q.material.dispose()); for (const m of g.children) if (m.userData.whole) m.geometry.dispose(), m.geometry = m.userData.whole, delete m.userData.whole; w.hurt = null; };
  const wreck = (o, set) => {
    const w = o.wreck ??= { t: 0, yaw: 0, roll: 0, lift: 0 };
    Object.assign(w, { t: 0, yaw0: w.yaw, roll0: w.roll, yawTo: w.yaw, rollTo: w.roll, vd: 0, sway: 0, dead: w.dead }, set);
    if (!o.car) w.hurt ??= damage(o);
    wrecks.add(o); return w;
  };
  G.unwreck = o => { if (o.wreck) { mend(o.wreck); o.wreck = null; } o.haz = 0; o.ghost = 0; wrecks.delete(o); };
  const self = {
    impacts: [], lean: 0, info: null, slew: null, skid: null, limp: null, power: 1,
    reset() { for (const o of wrecks) { mend(o.wreck); o.wreck = null; if (o.car) o.car.root.rotation.set(0, 0, 0); } wrecks.clear(); for (const r of rivals) r.touch = -9, r.ghost = 0; bits.list.length = 0; smoke.list.length = 0; bits.m.count = 0; for (const q of smoke.all) q.visible = false; G.accident?.reset(); G.rivalAcc?.reset(); G.cliffFx?.reset(); self.info = self.slew = self.skid = self.limp = null; self.power = 1; G.fling = null; },
    over(cause, dv, kmh) {
      if (G.mode !== 'race' || G.auto || G.acc || G.t < LIMIT.grace || dv < LIMIT.over[G.level ?? 1]) return false;
      G.mode = 'crash'; self.slew = null; self.info = { cause, dv: Math.round(dv), kmh: Math.round(kmh), t: 0, shown: false, dir: G.vd > 0 ? -1 : 1 };
      G.shake = 1.8; fx().crash(); burstBits(G, 24, G.v); emit(G.s + 2, G.d, G.v, 40); return true;
    },
    loses: () => G.mode === 'race' && !G.auto && !G.acc && G.t >= LIMIT.grace && !(G.t < G.immune),
    wall(dv, v = G.v, edge = G.vd > 0 ? -1 : 1) {
      self.impacts.push({ kind: 'wall', dv, t: G.t });
      if (G.cliffFx?.start(dv, v, edge)) return;
      const cause = course.lo(G.s) > T.lo(G.s) + .3 ? '撞上路障' : '撞上護欄';
      if (!self.over(cause, dv, G.v * 3.6) && dv >= (G.sim ? LIMIT.wallSim : LIMIT.wall)[-self.lean * Math.sign(G.vd) > LIMIT.push ? 0 : 1] * LIMIT.ease[G.level ?? 1] && G.v > LIMIT.wallSpeed && self.loses()) G.accident.start(cause, dv, G.vd < 0 ? 1 : -1);
    },
    hit(o, kind, dd, width, rel) {
      if (G.acc) return true;
      if (kind === 'side' && rel > 2 && G.v - o.v * (o.dir ?? 1) > 10) kind = o.dir < 0 ? 'head' : 'rear';
      if (!o.car) o.heavy ||= /truck|trailer|bus/.test(o.type); const rival = !!o.car, type = rival ? 'rival' : o.type, v = G.v, ov = o.v, dir = o.dir ?? 1, side = dd >= 0 ? 1 : -1, off = Math.min(1, Math.abs(dd) / width);
      const closing = kind === 'head' ? v + ov : kind === 'rear' ? v - ov : 0;
      if (closing <= 0) return false;
      const dv = dvOf(closing, type, off);
      self.impacts.push({ kind, type, dv, off, t: G.t });
      const crashed = !(kind === 'rear' && ov > 15 && (G.level ?? 1) < 2) && self.over(`${kind === 'head' ? '對撞' : '追撞'}${NAME[type] ?? '車輛'}`, dv, v * 3.6);
      if (!crashed && dv < LIMIT.medium) return false;
      const out = !crashed && (kind === 'rear' || kind === 'head') && dv >= (rival ? LIMIT.rival : kind === 'rear' ? LIMIT.rear : LIMIT.accident)[G.level ?? 1] && self.loses();
      const share = MASS.player / (MASS.player + (MASS[type] ?? 1400)), gain = closing * share * (1 - .6 * off) * 1.2, heavy = o.heavy, strong = dv >= LIMIT.heavy, small = TALL[type];
      if (kind === 'head') { G.v = Math.max(Math.min(v, 12), v - dv / 3.6); o.v = Math.max(0, ov - gain); }
      else if (rival) { const both = (v + ov) / 2, part = closing * .06; G.v = both - part; o.v = both + part; }
      else { G.v = Math.max(Math.min(v, 9), v - dv / 3.6); o.v = ov + gain; }
      if (!out && !crashed) self.limp = { t: 0, len: Math.min(1.2, dv / 100) };
      if (!out && !crashed) self.skid = { t: 0, len: .5 + dv / 160, from: G.v, to: G.v * keep(dv, G.level ?? 1) };
      G.vd = -side * Math.min(7, dv * .07 * off * 2); G.knock = .8; G.shake = Math.max(G.shake, strong ? 1.3 : .8); G.dive = 1;
      if (G.sim) G.real.rr += -side * off * Math.min(.9, dv / 90);
      burstBits(o, strong ? 16 : 8, v); emit(G.s + 2.5, G.d + side * .6, v, strong ? 30 : 12);
      if (out) G.accident.start(`${kind === 'head' ? '對撞' : '追撞'}${NAME[type] ?? '車輛'}`, dv, -side);
      else if (!crashed && strong && off > .3 && kind !== 'side') self.slew = { t: 0, len: 1.3, dir: -side, amp: Math.min(LIMIT.twist[G.level ?? 1], dv > 85 ? Math.PI * 2 : clamp((dv - 40) / 70, .35, 1.05)) };
      if (rival && (out || crashed)) G.rivalAcc.start(o, dv, -side);
      else if (rival) {
        wreck(o, { yawTo: -side * off * .22, len: .7, cap: o.v, vd: side * off * 1.2, back: true });
      } else {
        const roll = !heavy && dv >= 90 && off > .35 ? dv >= LIMIT.roll ? Math.PI : Math.PI / 2 : 0, flat = o.wreck?.rollTo || 0;
        wreck(o, heavy ? { sway: clamp(dv / 90, .2, 1), len: 1, vd: side * off * .8 } : { yawTo: -side * off * clamp(dv / 60, .35, strong ? Math.PI : 1.2), rollTo: flat || side * roll, len: roll ? 1.1 : .9, vd: side * Math.min(5, dv * .06 * (off + .15)) });
        o.wreck.H = small ?? 3; o.wreck.hold = 1.2; o.wreck.brake = out ? 13 : null;
        if (!strong && !out) toast('追撞', '繞過前車再加速', 1.4);
      }
      return true;
    },
    step(dt, real) {
      if (self.limp && ((self.limp.t += dt) >= self.limp.len || G.acc || G.mode !== 'race')) self.limp = null;
      self.power = self.limp ? .3 + .7 * (self.limp.t / self.limp.len) ** 2 : 1;
      if (self.skid) { const k = self.skid; k.t += dt; if (G.mode !== 'race' || G.acc || k.t >= k.len) self.skid = null; else G.v = Math.min(G.v, k.from + (k.to - k.from) * out3(k.t / k.len)); }
      const push = Math.abs(G.inp || 0) > .5 ? Math.sign(G.inp) : 0; self.lean = push && push === Math.sign(self.lean || push) ? self.lean + push * dt : 0;
      for (const o of wrecks) {
        const w = o.wreck, g = w && root(o);
        if (!w || !o.car && !g.parent) { mend(w); wrecks.delete(o); continue; }
        w.t += dt; const k = out3(Math.min(1, w.t / w.len));
        if (G.mode === 'race' && !o.car && o.v < 1 && w.t > 6) { G.unwreck(o); o.s = -1e6; continue; }
        w.yaw = w.yaw0 + (w.yawTo - w.yaw0) * k; w.roll = w.roll0 + (w.rollTo - w.roll0) * k;
        w.lift = w.rollTo ? Math.sin(Math.PI * Math.min(1, w.t / w.len)) * .6 + Math.abs(Math.sin(w.roll)) * (o.W || BW) / 2 + Math.max(0, -Math.cos(w.roll)) * w.H : 0;
        if (w.sway) w.roll = w.sway * .09 * Math.sin(w.t * 9) * Math.exp(-w.t * 2.2);
        if (w.hurt) w.hurt.lamps.visible = w.t * 1.6 % 1 < .6;
        if (w.t < w.len + .5 && (Math.abs(w.yawTo - w.yaw0) > .3 || w.rollTo) && Math.random() < dt * 30) puff(o, -1.5);
        if (w.rollTo && w.t < 1.8 && o.v > 2 && Math.random() < dt * 25) emit(o.s + 1, o.d, o.v, 3);
        if (o.car) {
          if (w.dead) o.v = Math.max(0, o.v - 14 * dt);
          else if (w.t < w.len) o.v = Math.min(o.v, w.cap = Math.max(25, w.cap - (w.back ? 4 : 18) * dt));
          else { wrecks.delete(o); o.wreck = null; }
          continue;
        }
        o.v = Math.max(0, o.v - (w.brake ?? (w.t < w.hold ? 3 : w.rollTo ? 14 : o.heavy ? 2 : 7)) * dt);
        o.s += o.v * dt * (o.dir ?? 1); o.d += w.vd * dt; w.vd *= Math.exp(-dt * 1.6);
        const [lo_, hi_] = course.bounds(o), lo = lo_ + .9, hi = hi_ - .2; o.d = clamp(o.d, lo, Math.max(lo, hi));
      }
      const q = self.slew;
      if (q) { const inp = G.inp || 0; q.t += dt * (inp * q.dir < 0 ? 1.8 : 1); G.v *= Math.exp(-dt * .15); if (Math.random() < dt * 30) puff(G, -2); if (q.t >= q.len) self.slew = null; }
      G.dive = Math.max(0, (G.dive || 0) - real * 2.2);
    },
    tick(dt) {
      if (G.cliff) return G.cliffFx.tick(dt);
      const c = self.info; if (!c || G.mode !== 'crash') return dt;
      c.t += dt; const k = c.t < LIMIT.slow ? .3 : 1, d = dt * k;
      if (!c.shown && c.t >= LIMIT.panel) c.shown = true, panel(c);
      G.v = Math.max(0, G.v - (6 + G.v * 1.8) * d); G.d += G.vd * d * .4; G.vd *= Math.exp(-d * 2); if (G.v > .5) course.move(G, G.v * d);
      const [lo, hi] = course.bounds(G); G.d = clamp(G.d, lo, hi); G.boost = false; G.throttle = 0; G.gas = false;
      if (G.v > 3 && Math.random() < d * 30) emit(G.s + 1, G.d, G.v, 4);
      if (Math.random() < d * 14) puff(G, -1);
      return d;
    },
    pose(player) {
      for (const o of wrecks) { const w = o.wreck, g = root(o); if (o.car) { g.rotation.y += w.yaw; continue; } if (!g.visible) continue; g.rotation.y += w.yaw; g.rotation.z += w.roll + (w.hurt ? .075 : 0); g.rotation.x += w.hurt ? .05 : 0; g.position.y += w.lift - (w.hurt ? .06 : 0); }
      const q = self.slew, c = self.info;
      if (q) { const x = q.t / q.len; player.rotation.y += q.dir * (q.amp > 6 ? q.amp * (x * x * (3 - 2 * x)) : q.amp * Math.sin(Math.PI * x)); }
      if (G.dive) player.rotation.x -= .07 * G.dive;
      if (c) { const x = out3(Math.min(1, c.t / 1.3)); player.rotation.y += c.dir * 2.3 * x; player.rotation.z += c.dir * Math.PI * 2 * x; player.position.y += Math.sin(Math.PI * Math.min(1, c.t / 1.2)) * 1.1; }
    },
    draw(dt) {
      let n = 0; const near = (x, y, z) => Math.hypot(x - cam.position.x, y - cam.position.y, z - cam.position.z);
      for (const p of bits.list) { if ((p.l -= dt) <= 0) continue; p.vy -= 9.8 * dt; p.x += p.vx * dt; p.y = Math.max(p.g, p.y + p.vy * dt); p.z += p.vz * dt; if (p.y <= p.g) { p.vx *= Math.exp(-dt * 4); p.vz *= Math.exp(-dt * 4); p.vy = 0; } else p.r += dt * 9; V.set(p.x - O.x, p.y - O.y, p.z - O.z); if (near(V.x, V.y, V.z) < 1.3) continue; bits.m.setColorAt(n, p.c); bits.m.setMatrixAt(n++, M.compose(V, Q.setFromEuler(E.set(p.y > p.g ? p.r : 0, p.r, 0)), S.setScalar(1))); }
      bits.m.count = n; bits.m.instanceMatrix.needsUpdate = true; if (bits.m.instanceColor) bits.m.instanceColor.needsUpdate = true;
      smoke.list = smoke.list.filter(p => (p.t += dt) < p.l);
      smoke.all.forEach((q, i) => { const p = smoke.list[i]; q.visible = !!p; if (!p) return; const x = p.t / p.l, drag = Math.exp(-dt * 1.2); p.x += p.vx * dt; p.z += p.vz * dt; p.y += .9 * dt; p.vx *= drag; p.vz *= drag; q.position.set(p.x - O.x, p.y - O.y, p.z - O.z); q.scale.setScalar(.9 + x * 3.2); q.material.rotation = p.a + x; q.material.opacity = .3 * Math.min(1, x * 6) * (1 - x) ** 1.3 * clamp((near(q.position.x, q.position.y, q.position.z) - 1.5) / 3, 0, 1); });
    },
  };
  return self;
}
