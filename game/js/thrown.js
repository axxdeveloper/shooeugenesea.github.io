import * as THREE from 'three';
import { CROWD } from './crowd.js';
import { two, materials } from './vehicles.js';
import { weather } from './weather.js';

const MAX = 6, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), ease = (a, b, k) => a + (b - a) * Math.min(1, k);
export const THROWN = { jump: 1.2, react: .25, step: 4, far: 35, up: 7 };

export function makeThrown({ scene, T, course, G, cars, thud, toast }) {
  const A = {}, B = {}, C = {};
  const limbGeo = (len, r) => new THREE.CapsuleGeometry(r, len - r, 3, 7).translate(0, -len / 2, 0);
  const geo = { torso: new THREE.CapsuleGeometry(.17, .34, 3, 9).scale(1, 1, .7).translate(0, .3, 0), head: new THREE.SphereGeometry(.11, 9, 7), cap: new THREE.SphereGeometry(.14, 9, 6, 0, 6.2832, 0, 1.75), thigh: limbGeo(.44, .078), shin: limbGeo(.44, .06), arm: limbGeo(.3, .052), fore: limbGeo(.28, .042), tyre: new THREE.CylinderGeometry(1, 1, 1, 14).rotateZ(Math.PI / 2), rim: new THREE.TorusGeometry(1, .075, 5, 20).rotateY(Math.PI / 2) };
  const mats = new Map(), mat = c => { let m = mats.get(c); if (!m) mats.set(c, m = new THREE.MeshStandardMaterial({ color: c, roughness: .82 })); return m; };
  const mesh = (g, parent, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(g, mat('#333333')); m.position.set(x, y, z); m.castShadow = true; parent.add(m); return m; };
  const figure = () => {
    const root = new THREE.Group(), body = new THREE.Group(), u = { shirt: [], pants: [], skin: [], hat: [] }; root.add(body); root.rotation.order = 'YXZ';
    u.shirt.push(mesh(geo.torso, body)); u.skin.push(mesh(geo.head, body, 0, .72, 0)); u.cap = mesh(geo.cap, body, 0, .75, 0); u.hat.push(u.cap);
    const limb = (x, y, len, top, low, a, b) => { const p = new THREE.Group(), q = new THREE.Group(); p.position.set(x, y, 0); q.position.y = -len; body.add(p); p.add(q); top.push(mesh(a, p)); low.push(mesh(b, q)); return [p, q]; };
    u.arms = [-1, 1].map(k => limb(k * .23, .52, .3, u.shirt, u.skin, geo.arm, geo.fore));
    u.legs = [-1, 1].map(k => limb(k * .1, 0, .44, u.pants, u.pants, geo.thigh, geo.shin));
    root.userData = u; root.visible = false; scene.add(root); return root;
  };
  const rides = new Map(), bikeGeo = (kind, paint) => { const key = kind + paint; let g = rides.get(key); if (!g) rides.set(key, g = two(kind, paint, paint, paint, true)); return g; };
  const bike = () => {
    const root = new THREE.Group(), frame = new THREE.Mesh(new THREE.BufferGeometry(), materials().plain), wheels = [mesh(geo.tyre, root), mesh(geo.tyre, root)]; frame.castShadow = true; root.add(frame); root.rotation.order = 'YXZ';
    root.userData = { frame, wheels }; root.visible = false; scene.add(root); return root;
  };
  const men = [], bikes = [], live = [];
  let clock = 0, last = -9, wave = null, lists = new WeakMap(), jumping = new Set(), count = 0;
  const free = (pool, make) => { let m = pool.find(o => !o.visible); if (!m && pool.length < MAX) pool.push(m = make()); if (!m) { const old = live.findIndex(b => pool.includes(b.g)); m = live[old].g; live.splice(old, 1); } m.visible = true; return m; };
  const edges = (s, d) => { const [lo, hi] = course.bounds({ s, d, br: null, via: false }); return [lo - .45, hi + .45]; };

  const launch = (g, o, dv, side, isBike) => {
    const [lo, hi] = edges(o.s, o.d), target = side > 0 ? hi : lo, h = isBike ? .05 : .9, vh = isBike ? clamp(dv * .05, .3, 2.6) : clamp(dv * .13, .8, THROWN.up);
    const air = (vh + Math.sqrt(vh * vh + 19.6 * h)) / 9.8, far = clamp(dv * (isBike ? .5 : .62), .6, THROWN.far - 1), vs = (-air + Math.sqrt(air * air + .08 * far)) / .04;
    live.push({ g, bike: isBike, s: o.s, d: o.d, h, vs, vd: clamp((target - o.d) / (air + .5), -7, 7), vh, air: true, target, side, dv, t: 0, still: 0, spin: 0, roll: 0, from: o.s, top: h, n: count++ });
  };
  const sideOf = o => { const off = o.d - G.d; if (Math.abs(off) > .4) return Math.sign(off); const [lo, hi] = edges(o.s, o.d); return o.d - lo < hi - o.d ? -1 : 1; };
  const throwMan = (o, look, dv, side) => {
    const g = free(men, figure), u = g.userData;
    for (const [list, c] of [[u.shirt, look[0]], [u.pants, look[1]], [u.hat, look[2] ?? '#2a211c']]) for (const m of list) m.material = mat(c);
    for (const m of u.skin) m.material = mat('#c9956f');
    u.cap.scale.setScalar(look[2] ? 1 : .82);
    launch(g, o, dv, side, false);
  };
  const throwBike = (o, kind, paint, dv, side) => {
    const g = free(bikes, bike), u = g.userData, q = bikeGeo(kind, paint); u.frame.geometry = q.body;
    u.wheels.forEach((w, i) => { const at = q.wheels[i] ?? [0, .34, i ? .53 : -.53]; w.geometry = q.wheels.length ? geo.tyre : geo.rim; w.material = mat('#17181a'); w.position.set(0, at[1], at[2]); if (q.wheels.length) w.scale.set(at[3], at[1], at[1]); else w.scale.setScalar(.33); });
    launch(g, o, dv, side, true);
  };
  const pay = o => {
    wave = { s: o.s, t: 4 };
    if (clock - last < 1) return;
    last = clock;
    const kmh = G.v * 3.6;
    G.v *= 1 - clamp(.35 + (kmh - 60) / 140 * .15, .35, .5);
    G.hits++; G.shake = Math.max(G.shake, .9); thud(); toast('撞到人了，減速', '', 1.6);
  };

  const riders = () => {
    const L = (G.Lp ?? 5) / 2, W = (G.Wp ?? 1.9) / 2;
    for (const c of G.riders ?? []) {
      if (!c.g?.visible || Math.abs(c.s - G.s) > L + .9 || Math.abs(c.d - G.d) > W + .3) continue;
      const dv = G.v - c.v * c.dir; if (dv < 1) continue;
      const side = sideOf(c), look = c.look ?? ['#2f5f8a', '#e8e8e4', '#22252a'], o = { s: Math.max(c.s, G.s + L), d: c.d };
      throwMan(o, [look[0], c.kind === 'bicycle' ? '#17191d' : '#343b4a', look[1]], dv, side);
      throwBike({ s: o.s, d: c.d - side * .25 }, c.kind, look[2], dv, side);
      pay(o);
      c.g.visible = false; scene.remove(c.g); c.s = -1e9;
    }
  };

  const frameAt = s => { T.pos(s, 0, A); T.pos(s + 1, 0, B); T.pos(s, 1, C); return { fx: B.x - A.x, fz: B.z - A.z, rx: C.x - A.x, rz: C.z - A.z }; };
  const locate = (x, z, s) => { for (let i = 0; i < 4; i++) { const f = frameAt(clamp(s, 0, T.length - 2)); s = clamp(s, 0, T.length - 2) + ((x - A.x) * f.fx + (z - A.z) * f.fz) / (f.fx * f.fx + f.fz * f.fz); } const f = frameAt(clamp(s, 0, T.length - 2)); return { s, d: ((x - A.x) * f.rx + (z - A.z) * f.rz) / (f.rx * f.rx + f.rz * f.rz) }; };
  const spot = q => {
    let x = q.x, z = q.z;
    if (q.act === 6) { const u = (CROWD.time() * .09 + q.ph) % 1, off = (Math.abs(u * 2 - 1) - .5) * -6 * q.size; x += Math.cos(q.yaw) * off; z -= Math.sin(q.yaw) * off; }
    return [x, z];
  };
  const hidden = q => (weather.now === 'night' || weather.now === 'rain') && q.act !== 7 && q.ph > (weather.now === 'night' ? .55 : .5);
  const people = dt => {
    const me = T.pos(clamp(G.s, 0, T.length - 1), G.d, {}), L = (G.Lp ?? 5) / 2, W = (G.Wp ?? 1.9) / 2, reach = Math.max(8, G.v * THROWN.jump + L);
    for (const j of jumping) {
      j.t += dt; if (j.t < THROWN.react) continue;
      const step = Math.sign(j.to - j.d) * Math.min(Math.abs(j.to - j.d), THROWN.step * dt), a = T.pos(j.s, j.d, A), b = T.pos(j.s, j.d + step, B);
      j.d += step; j.q.x += b.x - a.x; j.q.z += b.z - a.z; j.q.y += b.y - a.y; CROWD.touch();
      if (Math.abs(j.to - j.d) < .02) j.q.jumping = false, jumping.delete(j);
    }
    CROWD.each(list => {
      let b = lists.get(list);
      if (!b || b.n !== list.length) { let x = 0, z = 0, r = 0; for (const q of list) x += q.x / list.length, z += q.z / list.length; for (const q of list) r = Math.max(r, Math.hypot(q.x - x, q.z - z)); lists.set(list, b = { x, z, r: r + 8, n: list.length }); }
      if (!list.length || Math.hypot(b.x - me.x, b.z - me.z) > b.r + reach) return;
      for (let i = list.length - 1; i >= 0; i--) {
        const q = list[i], [x, z] = spot(q);
        if (Math.hypot(x - me.x, z - me.z) > reach + 3 || hidden(q)) continue;
        const p = locate(x, z, G.s), ds = p.s - G.s, dd = p.d - G.d;
        if (Math.abs(q.y - T.pos(clamp(p.s, 0, T.length - 1), p.d, C).y) > 2.5) continue;
        if (Math.abs(ds) < L + .25 && Math.abs(dd) < W + .25) {
          if (G.v < 2) continue;
          const side = sideOf(p), o = { s: Math.max(p.s, G.s + L), d: p.d };
          throwMan(o, [q.shirt, q.pants, null], G.v, side); pay(o);
          list.splice(i, 1); CROWD.touch();
          for (const j of jumping) if (j.q === q) jumping.delete(j);
        } else if (!q.jumping && G.v > 3 && ds > 0 && ds - L < G.v * THROWN.jump && Math.abs(dd) < W + .7) {
          q.jumping = true; jumping.add({ q, s: p.s, d: p.d, to: G.d + (dd < 0 ? -1 : 1) * (W + 1.3), t: 0 });
        }
      }
    });
  };

  const car = (b, dt) => {
    if (b.t < .12 || b.air && b.h > 1.7) return;
    const L = (G.Lp ?? 5) / 2 + .6, W = (G.Wp ?? 1.9) / 2 + .7;
    if (Math.abs(b.s - G.s) > L || Math.abs(b.d - G.d) > W) return;
    const [lo, hi] = edges(b.s, b.d); let side = Math.sign(b.d - G.d) || b.side;
    if (G.d + side * W > hi + .3 || G.d + side * W < lo - .3) side = -side;
    b.d += clamp(G.d + side * W - b.d, -14 * dt, 14 * dt); b.target = side > 0 ? hi : lo;
  };
  const move = (b, dt) => {
    b.t += dt;
    b.s = Math.min(T.length - 2, b.s + b.vs * dt); b.d += b.vd * dt;
    if (b.air) {
      b.vh -= 9.8 * dt; b.h += b.vh * dt; b.top = Math.max(b.top, b.h);
      const floor = b.bike ? .05 : .18;
      if (b.h <= floor && b.vh < 0) b.h = floor, b.vh = 0, b.air = false, b.vs *= .6, b.vd *= .6;
    } else {
      const v = Math.hypot(b.vs, b.vd), k = v > 0 ? Math.max(0, v - 9 * dt) / v : 0; b.vs *= k; b.vd *= k;
      b.d += clamp(b.target - b.d, -3 * dt, 3 * dt);
    }
    const [lo, hi] = edges(b.s, b.d), kept = clamp(b.d, lo, hi); if (kept !== b.d) b.d = kept, b.vd = 0;
    b.target = clamp(b.target, lo, hi);
    car(b, dt);
    if (!b.air && Math.abs(b.vs) < .2 && Math.abs(b.target - b.d) < .1) b.still += dt;
  };
  const pose = (b, dt, O) => {
    const g = b.g, u = g.userData, p = T.pos(clamp(b.s, 0, T.length - 1), b.d, A), k = dt * 8;
    g.position.set(p.x - O.x, p.y - O.y + b.h, p.z - O.z);
    if (b.bike) {
      if (b.air || b.vs > .5) b.spin += b.vs * dt * .12 * b.side;
      b.roll = ease(b.roll, b.side * 1.5, dt * (b.air ? 3 : 8));
      g.rotation.set(0, -p.h + b.spin, b.roll); g.position.y += Math.sin(Math.abs(b.roll)) * .2;
      return;
    }
    const up = b.still > 2.2, stand = up && (b.dv < 9 || b.n % 2 === 0), slow = b.dv < 5, flail = b.air ? 1 : clamp(b.vs / 8, 0, .5);
    if (b.air) b.spin -= dt * (slow ? 3.2 : 2 + b.dv * .09), b.yaw = -p.h;
    else if (!up) b.spin = ease(b.spin, Math.round((b.spin + 1.5708) / 6.2832) * 6.2832 - 1.5708, dt * 9);
    else b.spin = ease(b.spin, Math.round(b.spin / 6.2832) * 6.2832, dt * 2.5), b.yaw = ease(b.yaw ?? 0, -p.h + Math.PI, dt * 2.5);
    b.rise = ease(b.rise ?? 0, up ? 1 : 0, dt * 2.5);
    g.rotation.set(b.spin, b.yaw ?? -p.h, b.air ? Math.sin(b.t * 5 + b.n) * .4 * b.side : 0);
    if (up) g.position.y = p.y - O.y + ease(.18, stand ? .9 : .17, b.rise);
    const waving = up && b.rise > .9 && Math.sin(clock * .7 + b.n) > -.2;
    u.arms.forEach(([a, f], i) => {
      const s = i ? 1 : -1, w = Math.sin(b.t * 9 + i * 2.4 + b.n);
      a.rotation.x = ease(a.rotation.x, flail * (1.4 + w * 1.3) + (up && !stand ? .35 : 0), k);
      a.rotation.z = ease(a.rotation.z, waving && i ? 2.5 + Math.sin(clock * 7) * .25 : s * (.18 + flail * (.9 + w * .5) + (!b.air && !up ? .7 : 0)), k);
      f.rotation.x = ease(f.rotation.x, waving && i ? 0 : .3 + flail * (.5 + w * .4), k);
      f.rotation.z = ease(f.rotation.z, waving && i ? .5 + Math.sin(clock * 7) * .4 : 0, k);
    });
    u.legs.forEach(([a, f], i) => {
      const s = i ? 1 : -1, w = Math.sin(b.t * 7 + i * 3.1 + b.n);
      a.rotation.x = ease(a.rotation.x, up && !stand ? 1.5 - i * .15 : flail * w * 1.1 + (!b.air && !up && i ? .5 : 0), k);
      a.rotation.z = ease(a.rotation.z, s * (.04 + flail * .25), k);
      f.rotation.x = ease(f.rotation.x, up ? (stand ? 0 : -.1 - i * .5) : -(flail * (.7 + w * .6)) - (!b.air && i ? .9 : 0), k);
    });
  };

  return {
    live,
    reset() { for (const b of live) b.g.visible = false; live.length = 0; jumping.clear(); lists = new WeakMap(); wave = null; last = -9; },
    update(dt, O) {
      clock += dt;
      if (G.mode === 'race' && !G.br && !G.via && !G.acc) riders(), people(dt);
      for (let i = live.length - 1; i >= 0; i--) {
        const b = live[i]; move(b, dt);
        if (b.s - G.s < -70 || b.s - G.s > 900) b.g.visible = false, live.splice(i, 1); else pose(b, dt, O);
      }
      if (wave && (wave.t -= dt) > 0) {
        for (const c of cars) {
          if (c.on === false || !c.g.visible || c.wreck) continue;
          const e = (wave.s - c.s) * c.dir, gap = e - 6;
          if (e > 0 && e < 80) c.v = Math.min(c.v, Math.max(c.v - 9 * dt, Math.max(4, Math.sqrt(10 * Math.max(0, gap))))), c.braking = .3;
        }
      }
    },
  };
}
