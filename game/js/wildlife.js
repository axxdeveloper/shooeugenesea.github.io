import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rng, zone, geo } from './track.js';

const route = new URLSearchParams(location.search).get('route');
const SEA = route && !['central', 'south', 'ali', 'wuling', 'guo5', 'guo3', 'guo3n', 'guo3c', 'guo6', 'guo10', 'yangjin'].includes(route) ? await import('./east/shore.js') : null;
const CLIFFS = ['kenting',
  'lanyu', 'kinmen',
  'neicoast', 'penghu', 'nanhui', 'suhua', 'nine', 'central', 'south', 'ali', 'wuling', 'yangjin'].includes(route);
const MAX = 72, CELL = 400, TAU = Math.PI * 2;
const R = () => Math.random(), span = (a, b) => a + R() * (b - a), side = () => R() < .5 ? -1 : 1;

function birdShape() {
  const v = [], tri = (...p) => p.forEach(q => v.push(...q));
  const nose = [0, 0, -.3], tail = [0, 0, .3], left = [-.055, 0, 0], right = [.055, 0, 0], top = [0, .07, -.02], belly = [0, -.06, 0];
  for (const y of [top, belly]) tri(nose, left, y, nose, y, right, left, tail, y, y, tail, right);
  tri([0, 0, -.3], [-.022, .01, -.4], [.022, .01, -.4], [0, 0, .24], [-.07, 0, .38], [.07, 0, .38]);
  for (const k of [-1, 1]) {
    const a = [k * .04, 0, -.13], b = [k * .04, 0, .09], c = [k * .27, 0, -.1], d = [k * .25, 0, .08], tip = [k * .5, 0, .06];
    tri(a, c, b, b, c, d, c, tip, d);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(v.flatMap((q, i) => i % 3 ? [] : Array(3).fill(Math.abs(q) > .45 ? .3 : Math.abs(q) > .2 ? .82 : 1)), 3)); return g;
}

function birds(scene) {
  const geom = birdShape(), flap = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 3), 3); flap.setUsage(THREE.DynamicDrawUsage); geom.setAttribute('aFlap', flap);
  const time = { value: 0 }, mat = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, vertexColors: true });
  mat.onBeforeCompile = s => {
    s.uniforms.uT = time;
    s.vertexShader = 'attribute vec3 aFlap; uniform float uT;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      float span = abs(position.x), perched = step(aFlap.z, -.5);
      float beat = smoothstep(-.25, .35, sin(uT * .9 + aFlap.y * 3.1) + 1. - 2. * clamp(aFlap.z, 0., 1.));
      float ang = mix(.16, sin(uT * aFlap.x + aFlap.y - span * 2.4) * .85, beat) * (1. - perched);
      transformed.y += sin(ang) * span + perched * span * .06;
      transformed.x *= mix(cos(ang), .16, perched);`);
  };
  mat.customProgramCacheKey = () => 'bird';
  const mesh = new THREE.InstancedMesh(geom, mat, MAX); mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); mesh.frustumCulled = false; mesh.count = 0;
  mesh.setColorAt(0, new THREE.Color()); scene.add(mesh);
  return { mesh, flap, time };
}

const tint = (g, hex) => { const q = g.index ? g.toNonIndexed() : g, c = new THREE.Color(hex), n = q.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) c.toArray(a, i * 3); q.setAttribute('color', new THREE.BufferAttribute(a, 3)); q.deleteAttribute('uv'); return q; };
const box = (w, h, l, x, y, z, c) => tint(new THREE.BoxGeometry(w, h, l).translate(x, y, z), c);
function hull(w, h, l, y, c, sheer = .55) {
  const g = new THREE.BoxGeometry(w, h, l, 1, 1, 8), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const z = p.getZ(i), bow = Math.max(0, (-z - l * .15) / (l * .35)), low = p.getY(i) < 0; p.setXYZ(i, p.getX(i) * (1 - bow * .92) * (low ? .72 : 1), p.getY(i) + (low ? 0 : bow * bow * h * sheer), z); }
  g.computeVertexNormals(); return tint(g.translate(0, y, 0), c);
}
function fleet() {
  const fishing = [hull(3.8, 1.5, 14, .55, '#f2f3ee', .9), box(3.9, .42, 10, 0, .75, 1.6, '#1f5f9e'), box(2.5, 2, 3.4, 0, 2.3, 3.4, '#f4f4ee'), box(2.6, .55, 3.5, 0, 2.75, 3.4, '#26333f'), box(2.9, .18, 3.8, 0, 3.4, 3.4, '#1f5f9e'), box(.12, 4.2, .12, 0, 3.4, -2.6, '#c9cbc4'), box(.08, .08, 6, 0, 2.85, -2, '#55595c'), box(.1, 1.6, .1, 0, 2.1, -4.9, '#c9cbc4')];
  for (let k = 0; k < 7; k++) fishing.push(box(.3, .4, .3, 0, 2.55, -4.7 + k * .8, '#fff6c4'));
  const raft = [box(.3, .12, 8.4, 0, .5, 0, '#8a7a5a'), box(1, .9, 1.1, .2, .95, 2.4, '#e9e6da'), box(.45, 1.1, .4, -.3, 1.1, 1, '#d8652f')];
  for (let k = -3; k <= 3; k++) raft.push(tint(new THREE.CylinderGeometry(.27, .27, 9, 7).rotateX(Math.PI / 2).translate(k * .55, .2, 0), k % 2 ? '#e8ecec' : '#2a7fc0'));
  const cargo = [hull(20, 4, 130, 1.2, '#8a2b22', 0), hull(20.2, 5, 130, 5.6, '#1d232b', .35), box(17, 13, 15, 0, 14.5, 48, '#eeeeea'), box(17.2, 1.3, 15.2, 0, 19, 48, '#26333f'), box(3.5, 5, 4, 0, 23, 52, '#b3372c')];
  ['#b5432f', '#2f6f9e', '#3f7f5c', '#c8a03a', '#9a9d9f'].forEach((c, k) => cargo.push(box(17, 5.5 + (k % 3) * 2, 15, 0, 10.8 + (k % 3), -36 + k * 16, c)));
  const guard = [hull(6.4, 3, 34, 1.3, '#f6f7f4', .6), box(6.45, .5, 25, 0, 1.3, 3.5, '#d9772f'), box(4.8, 2.6, 13, 0, 4.1, 2, '#f6f7f4'), box(4.9, .7, 13.1, 0, 4.5, 2, '#1f2d3a'), box(3.4, 2, 5, 0, 6.3, 0, '#f6f7f4'), box(3.5, .6, 5.1, 0, 6.5, 0, '#1f2d3a'), box(.25, 5, .25, 0, 9.6, 1, '#d5d8d4'), box(3, .15, .5, 0, 10.4, 1, '#d5d8d4')];
  return { fishing: mergeGeometries(fishing), raft: mergeGeometries(raft), cargo: mergeGeometries(cargo), guard: mergeGeometries(guard) };
}

function harbourStretch(T) {
  return [geo(24.5855, 121.8690), geo(23.0975, 121.3792), geo(22.7917, 121.1917)].map(([x, z]) => T.near(x, z)).filter(q => q.dist < 2500).map(q => q.s);
}

function sea(scene, T, phone) {
  const { coastal, shoreDist, params } = SEA, shapes = fleet(), X = new THREE.Object3D(), P = {}, p = {};
  const paint = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .6, emissive: '#20262b' });
  const meshes = Object.fromEntries(Object.entries(shapes).map(([k, g]) => { const m = new THREE.InstancedMesh(g, paint, 40); m.frustumCulled = false; m.count = 0; scene.add(m); return [k, m]; }));
  const wg = new THREE.BufferGeometry(); wg.setAttribute('position', new THREE.Float32BufferAttribute([-.9, 0, 0, .9, 0, 0, -3.2, 0, 16, .9, 0, 0, 3.2, 0, 16, -3.2, 0, 16], 3));
  wg.setAttribute('color', new THREE.Float32BufferAttribute([1, 1, 1, .85, 1, 1, 1, .85, 1, 1, 1, 0, 1, 1, 1, .85, 1, 1, 1, 0, 1, 1, 1, 0], 4));
  const wake = new THREE.InstancedMesh(wg, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 }), 48); wake.frustumCulled = false; wake.count = 0; scene.add(wake);
  const dot = document.createElement('canvas'); dot.width = dot.height = 64; { const x = dot.getContext('2d'), g = x.createRadialGradient(32, 32, 2, 32, 32, 31); g.addColorStop(0, '#fff'); g.addColorStop(.5, '#ffffffb0'); g.addColorStop(1, '#fff0'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); }
  const SPRAY = phone ? 120 : 260, sp = new Float32Array(SPRAY * 3), sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(sp, 3).setUsage(THREE.DynamicDrawUsage));
  const spray = new THREE.Points(sg, new THREE.PointsMaterial({ map: new THREE.CanvasTexture(dot), size: 3.2, transparent: true, opacity: .8, depthWrite: false, color: '#f2f7f8' })); spray.frustumCulled = false; scene.add(spray);
  const harbours = harbourStretch(T), cells = new Map();
  const cell = i => {
    let c = cells.get(i); if (c) return c;
    c = { boats: [], rocks: [] }; cells.set(i, c); if (cells.size > 40) cells.delete(cells.keys().next().value);
    const q = rng(i * 977 + 41), s = (i + .5) * CELL; if (s < 0 || s >= T.length || !coastal(T, s)) return c;
    const out = s0 => { const k = T.coast(s0), h = T.heading(s0); T.pos(s0, T.axis(s0), P); return { x: P.x, z: P.z, nx: Math.cos(h) * k.sign, nz: Math.sin(h) * k.sign, dist: k.dist, h }; };
    const busy = harbours.some(h => Math.abs(h - s) < 2500);
    const add = (type, from, to, speed, scale) => {
      for (let n = 0; n < 5; n++) {
        const at = s + (q() - .5) * CELL, o = out(at), a = o.dist + from + q() * (to - from), x = o.x + o.nx * a, z = o.z + o.nz * a;
        if (shoreDist(x, z) > -28) continue;
        c.boats.push({ type, x, z, yaw: -o.h + (q() < .5 ? 0 : Math.PI) + (q() - .5) * .7, speed: speed * (.5 + q()), scale, phase: q() * 100 }); return;
      }
    };
    for (let n = busy ? 5 : q() < .6 ? 2 : 1; n > 0; n--) add('fishing', 20, busy ? 260 : 450, busy ? 2.5 : 3.5, 2.8);
    if (q() < (busy ? .8 : .4)) add('raft', 12, 70, .6, 2.6);
    if (i % 7 === 3) add('cargo', 1300, 2400, 5, 1.6);
    if (i % 11 === 5) add('guard', 250, 600, 6, 1.5);
    for (let at = s - CELL / 2; at < s + CELL / 2; at += 45) {
      params(at, p); if (p.rocks + p.reef < .5 && p.rise < 1.5) continue; if (T.inTunnel(at)) continue;
      const o = out(at), reach = Math.min(o.dist + 90, 400); let a = 8; while (a < reach && shoreDist(o.x + o.nx * a, o.z + o.nz * a, p.grain) > 0) a += 6;
      if (a < reach) c.rocks.push({ x: o.x + o.nx * (a + 1), z: o.z + o.nz * (a + 1), phase: q() * 9, big: .5 + Math.min(1.4, p.rocks + p.reef) });
    }
    return c;
  };
  return {
    cell,
    update(t, s, o, night) {
      wake.material.color.setScalar(1 - .85 * night); spray.material.color.set('#f2f7f8').multiplyScalar(1 - .85 * night);
      const used = { fishing: 0, raft: 0, cargo: 0, guard: 0 }; let wakes = 0, drops = 0;
      const from = Math.floor((s - 300) / CELL), to = Math.floor((s + (phone ? 1800 : 2600)) / CELL);
      for (let i = from; i <= to; i++) {
        const c = cell(i);
        for (const b of c.boats) {
          const m = meshes[b.type], k = used[b.type]; if (k >= 40) continue;
          const run = ((t * b.speed + b.phase) % 160) - 80, x = b.x - Math.sin(b.yaw) * run, z = b.z - Math.cos(b.yaw) * run, heave = b.type === 'cargo' ? .12 : .34;
          X.position.set(x - o.x, Math.sin(t * 1.25 + b.phase) * heave - o.y + .1, z - o.z); X.rotation.set(Math.sin(t * .9 + b.phase) * heave * .09, b.yaw, Math.sin(t * 1.1 + b.phase * 2) * heave * .16, 'YXZ'); X.scale.setScalar(b.scale); X.updateMatrix(); m.setMatrixAt(k, X.matrix); used[b.type] = k + 1;
          if (b.speed > 1 && wakes < 48) { const half = { fishing: 6.5, raft: 4, cargo: 60, guard: 16 }[b.type] * b.scale, w = { fishing: 1, raft: .7, cargo: 4.5, guard: 1.8 }[b.type] * b.scale; X.position.set(x + Math.sin(b.yaw) * half - o.x, .45 - o.y, z + Math.cos(b.yaw) * half - o.z); X.rotation.set(0, b.yaw, 0); X.scale.set(w, 1, w * 1.6); X.updateMatrix(); wake.setMatrixAt(wakes++, X.matrix); }
        }
        for (const e of c.rocks) {
          const q = ((t + e.phase) % 4.2) / 1.5; if (q >= 1) continue;
          for (let n = 0; n < 7 && drops < SPRAY; n++, drops++) { const a = n * 2.4 + e.phase, r = (1 + n * .5) * q * e.big; sp[drops * 3] = e.x + Math.cos(a) * r - o.x; sp[drops * 3 + 1] = Math.sin(q * Math.PI) * (2 + n * .6) * e.big + .4 - o.y; sp[drops * 3 + 2] = e.z + Math.sin(a) * r - o.z; }
        }
      }
      for (const [k, m] of Object.entries(meshes)) { m.count = used[k]; m.instanceMatrix.needsUpdate = true; }
      wake.count = wakes; wake.instanceMatrix.needsUpdate = true; sg.setDrawRange(0, drops); sg.attributes.position.needsUpdate = true;
    },
  };
}

const EGRET = '#fbfbf6', TERN = '#f4f6f8', DARK = '#1b1a1a', BROWN = '#4a3524', PIGEON = '#5d6470', SWIFT = '#14161c';

export function makeWildlife({ scene, T, east, phone }) {
  const flock = birds(scene), water = SEA ? sea(scene, T, phone) : null, X = new THREE.Object3D(), P = {}, Q = {}, C = new THREE.Color();
  let groups = [], clock = 0, next = 3, last = null, previous = '';
  const count = n => Math.max(1, Math.round(n * (phone ? .6 : 1)));
  const width = s => T.width(s), curve = s => Math.abs(T.curve?.(s) ?? 0);
  const coastAt = s => SEA && SEA.coastal(T, s) && T.coast(s).dist < 700 ? T.coast(s) : null;

  const make = (kind, s, v) => {
    const g = { kind, age: 0, birds: [] }, add = (n, f) => { for (let i = 0; i < count(n); i++) g.birds.push({ ph: R() * TAU, rate: 1, ...f(i) }); };
    const mid = width(s) / 2, edge = (k, out) => k > 0 ? width(s) + out : -out, k = side();
    if (kind === 'cross') { const d = mid + k * (mid + span(20, 34)); Object.assign(g, { s: s + Math.min(60, v), d, h: span(7.5, 9.5), vs: span(4, 12), vd: -k * span(6, 8), color: EGRET, size: 3.9, life: 9 }); add(8, i => ({ ds: (i % 3) * 3.5 + R() * 2, dd: k * i * 2.6, dh: R() * 2.4, freq: span(7, 9), amp: 1, glide: .3 })); }
    else if (kind === 'along') { Object.assign(g, { s, d: edge(k, span(9, 18)), h: span(3.5, 7), vs: span(9, 15), vd: 0, color: EGRET, size: 3.6, life: 14 }); add(6, i => ({ ds: -i * 2.8 + R(), dd: k * Math.abs(i - 2.5) * 1.6, dh: R() * 1.2, freq: span(7, 9), amp: 1, glide: .45 })); }
    else if (kind === 'circle') { Object.assign(g, { s: s + 60, d: edge(k, span(24, 44)), h: span(8.5, 12), vs: 0, vd: 0, ring: 13, spin: 1.1 * side(), color: PIGEON, size: 2.9, life: 16 }); add(16, i => ({ a: i * .34 + R() * .3, ds: (R() - .5) * 5, dd: (R() - .5) * 5, dh: R() * 3.5, freq: span(13, 17), amp: 1, glide: .2 })); }
    else if (kind === 'perch') { const coast = coastAt(s), e = coast ? coast.sign : k; Object.assign(g, { s, d: edge(e, 2.2), h: 1.35, vs: 0, vd: 0, away: e, color: coast ? TERN : !east && R() < .6 ? EGRET : DARK, size: coast ? 2.6 : 2.2, life: 30, wait: true }); add(7, i => ({ ds: i * span(1.1, 1.9), dd: 0, dh: 0, freq: span(14, 19), amp: -1, glide: .15, jx: span(3, 8), jy: span(3, 6), jz: span(-4, 8) })); }
    else if (kind === 'eagle') { Object.assign(g, { s: s + 70, d: mid + k * span(15, 35), h: span(18, 26), vs: 0, vd: 0, ring: span(30, 45), spin: .22 * k, color: DARK, size: 9, life: 26 }); add(R() < .35 && !phone ? 2 : 1, i => ({ a: i * 2.6, ds: 0, dd: 0, dh: i * 7, freq: 3, amp: 1, glide: .97 })); }
    else if (kind === 'swift') { Object.assign(g, { s: s + 25, d: edge(k, CLIFFS ? span(2, 4) : span(7, 12)), h: span(6.5, 9), vs: span(-9, -5), vd: 0, dart: k, color: SWIFT, size: 1.7, life: 9 }); add(10, i => ({ ds: i * 3 + R() * 6, dd: k * R() * 6, dh: R() * 5, freq: span(17, 22), amp: 1, glide: .6 })); }
    else { const c = coastAt(s) ?? { sign: k }; Object.assign(g, { s, d: edge(c.sign, span(16, 40)), h: span(2.5, 7), vs: span(5, 11) * (R() < .6 ? 1 : -1), vd: 0, wave: true, color: TERN, size: 3, life: 18 }); add(7, i => ({ ds: -i * span(3, 6), dd: c.sign * R() * 14, dh: R() * 4, freq: span(8, 11), amp: 1, glide: .7 })); }
    return g;
  };

  const choose = s => {
    const coast = coastAt(s), z = zone(s);
    const list = coast ? [['tern', 5], ['perch', 1.5], ...CLIFFS ? [['swift', 1.5], ['eagle', 1.5]] : [['along', 1], ['cross', .7]]]
      : CLIFFS ? [['eagle', 3], ['swift', 3], ['perch', 1], ['along', .4]]
      : z.b > .55 ? [['circle', 4], ['perch', 3], ['cross', 1.5]] : [['cross', 4], ['along', 3], ['perch', 2], ['circle', .8]];
    const open = list.filter(q => q[0] !== previous); let r = R() * open.reduce((a, q) => a + q[1], 0);
    return previous = (open.find(q => (r -= q[1]) <= 0) ?? open[0])[0];
  };

  function spawn(G) {
    if (!east || route === 'guo5' || route === 'guo3' || route === 'guo3n' || route === 'guo3c' || route === 'guo6' || route === 'guo10') return false;
    const v = Math.max(20, G.v || 0), s = G.s + Math.min(330, 90 + v * 2.2);
    if (s > T.length - 100 || curve(s) > 1 / 70 || T.inTunnel?.(s) || T.inShed?.(s) || T.inTunnel?.(G.s)) return false;
    groups.push(make(choose(s), s, v));
    if (water) {
      const c = water.cell(Math.floor((G.s + 450) / CELL)), boat = c.boats.find(b => b.type === 'fishing');
      if (boat && R() < .5 && !groups.some(g => g.boat)) { const g = { kind: 'follow', boat, age: 0, life: 24, color: TERN, size: 3.6, birds: [] }; for (let i = 0; i < count(7); i++) g.birds.push({ a: R() * TAU, ring: span(5, 13), dh: span(5, 11), spin: span(.5, 1) * side(), ph: R() * TAU, freq: span(7, 10), amp: 1, glide: .6 }); groups.push(g); }
    }
    return true;
  }

  return {
    get groups() { return groups; },
    reset() { groups = []; next = clock + 3; },
    update(dt, G, o, night = 0) {
      clock += dt; flock.time.value = clock % 3600;
      if (last != null && Math.abs(G.s - last) > 250) this.reset();
      last = G.s;
      water?.update(clock % 3600, G.s, o, night);
      const lit = 1 - .82 * night;
      if (clock >= next) next = clock + (night < .5 && spawn(G) ? span(17, 28) : 4);
      let n = 0; const fa = flock.flap.array;
      for (const g of groups) {
        g.age += dt;
        if (g.wait && g.s - G.s < Math.max(55, (G.v || 0) * 1.1)) { g.wait = false; g.up = 0; }
        if (g.up != null) g.up += dt;
        if (!g.boat) { g.s += g.vs * dt; g.d += g.vd * dt; }
        for (const b of g.birds) {
          if (n >= MAX) break;
          let x, y, z, yaw, amp = b.amp, roll = 0;
          if (g.boat) {
            const a = b.a + g.age * b.spin; x = g.boat.x + Math.cos(a) * b.ring; z = g.boat.z + Math.sin(a) * b.ring; y = b.dh + Math.sin(g.age * 1.3 + b.ph); yaw = Math.atan2(-(-Math.sin(a) * b.spin), -(Math.cos(a) * b.spin)); roll = -.35 * Math.sign(b.spin);
          } else {
            let s = g.s + (b.ds ?? 0), d = g.d + (b.dd ?? 0), h = g.h + (b.dh ?? 0), vs = g.vs, vd = g.vd;
            if (g.ring) { const a = b.a + g.age * g.spin, r = g.ring + (b.dd ?? 0); s = g.s + Math.cos(a) * r; d = g.d + Math.sin(a) * r * .8; vs = -Math.sin(a) * g.spin; vd = Math.cos(a) * g.spin * .8; roll = -.3 * Math.sign(g.spin); }
            if (g.dart) { const a = g.age * 3.1 + b.ph; d += g.dart * (1 + Math.sin(a)) * 2.6; h += Math.sin(a * 1.7) * 1.8; vd = g.dart * Math.cos(a) * 8; roll = Math.cos(a) * .7 * g.dart; }
            if (g.wave) { h += Math.sin(g.age * .8 + b.ph) * 1.4; roll = Math.sin(g.age * .5 + b.ph) * .3; }
            if (g.up != null) { s += b.jz * g.up; d += g.away * b.jx * g.up; h += b.jy * g.up; vs = b.jz; vd = g.away * b.jx; amp = 1; }
            s = Math.max(1, Math.min(T.length - 2, s));
            if (h < 8 && g.up == null && !g.wait && d > -4 && d < width(s) + 4) h = 8;
            if (g.up != null || g.wait) d = g.away > 0 ? Math.max(d, width(s) + 2) : Math.min(d, -2);
            T.pos(s, d, P); x = P.x; z = P.z; y = P.y + h;
            T.pos(Math.min(T.length - 1, s + 1), d, Q); const heading = Math.atan2(Q.x - P.x, -(Q.z - P.z));
            yaw = -heading - (g.wait ? b.ph : Math.atan2(vd, vs));
          }
          X.position.set(x - o.x, y - o.y, z - o.z); X.rotation.set(0, yaw, roll, 'YXZ'); X.scale.setScalar(g.size * .5 * (.9 + Math.min(.5, Math.max(0, Math.hypot(x - o.x, z - o.z)) / 80)) * (phone ? 1.15 : 1)); X.updateMatrix();
          flock.mesh.setMatrixAt(n, X.matrix); const pale = g.color === EGRET || g.color === TERN, sky = y - (g.boat ? 0 : P.y) > 6.5; flock.mesh.setColorAt(n, (pale ? sky ? C.set('#424a57') : C.set(g.color).multiplyScalar(2) : C.set(g.color)).multiplyScalar(lit)); fa[n * 3] = b.freq; fa[n * 3 + 1] = b.ph; fa[n * 3 + 2] = amp < 0 ? -1 : b.glide; n++;
        }
      }
      groups = groups.filter(g => g.age < g.life && (g.boat || g.wait || g.s > G.s - 120));
      flock.mesh.count = n; flock.mesh.instanceMatrix.needsUpdate = true; flock.mesh.instanceColor.needsUpdate = true; flock.flap.needsUpdate = true;
    },
  };
}
