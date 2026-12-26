import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { clamp, noise, rng } from '../track.js';
import { night } from '../relief.js';
import { shoreDist } from '../east/shore.js';
import { HOUSES } from './houses.js';
import { regreen } from './ground.js';
import { material as townSkin } from '../east/towns.js';
import { SETTLE, GOATS } from './config.js';
import { boulder, rockMaterial, stack, rockU } from './rocks.js';

const KX = 111320 * Math.cos(23.8 * Math.PI / 180), KZ = 110700;
const geo = (lat, lon) => ({ x: (lon - 121.4979022) * KX, z: (25.0766762 - lat) * KZ });
const std = o => new THREE.MeshStandardMaterial({ roughness: .95, vertexColors: true, ...o });
const COL = new THREE.Color();
const paint = (g, hex, vary = 0, seed = 1) => {
  g = g.index ? g.toNonIndexed() : g; const n = g.attributes.position.count, a = new Float32Array(n * 3), R = rng((seed * 977 + n) | 0); COL.set(hex);
  let k = 1; for (let i = 0; i < n; i++) { if (i % 3 === 0) k = 1 + (R() - .5) * vary; a[i * 3] = COL.r * k; a[i * 3 + 1] = COL.g * k; a[i * 3 + 2] = COL.b * k; }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.deleteAttribute('uv'); return g;
};
const box = (w, h, d, x, y, z, hex, vary = 0) => paint(new THREE.BoxGeometry(w, h, d).translate(x, y, z), hex, vary, x * 7 + y * 3 + z);
const quads = () => {
  const p = [], c = [];
  const tri = (a, b, d, hex) => { COL.set(hex); for (const v of [a, b, d]) { p.push(v[0], v[1], v[2]); c.push(COL.r, COL.g, COL.b); } };
  return {
    tri, quad(a, b, d, e, hex) { tri(a, b, d, hex); tri(a, d, e, hex); },
    geometry() { if (!p.length) return null; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.computeVertexNormals(); return g; },
  };
};

const at = (g, x, y, z, ry = 0, rz = 0) => g.rotateZ(rz).rotateY(ry).translate(x, y, z);
const solid = (parts, o) => { const m = new THREE.Mesh(mergeGeometries(parts), std(o)); parts.forEach(g => g.dispose()); m.receiveShadow = true; m.userData.shared = true; return m; };
const hash = (a, b) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); };

const STACKS = [
  ['mantou', geo(22.0462, 121.5094), 4500, 34],
  ['lions', geo(22.0855, 121.5673), 3800, 52],
  ['warship', { s: 11750, off: 210 }, 4500, 95],
  ['tank', geo(22.0854, 121.5051), 2600, 16],
  ['croc', geo(22.0842, 121.5025), 2600, 20],
  ['maiden', geo(22.0803, 121.5174), 2600, 11],
  ['trunk', geo(22.0846, 121.5462), 2600, 30],
  ['lovers', { s: 14120, off: 26 }, 3200, 46],
  ['dragon', geo(22.0019, 121.5885), 3500, 34],
  ['elder', geo(22.0035, 121.5723), 3000, 14],
];

function hull(R, long) {
  const Q = quads(), N = 12, half = t => .78 * (1 - Math.abs(t) ** 3) + .03, keel = t => .02 + .85 * Math.abs(t) ** 4, top = t => .72 + 1.25 * Math.abs(t) ** 3;
  const WHITE = '#e9e4d6', RED = '#a32a1e', BLACK = '#1c1a18';
  const ring = t => [0, .34, .62, .8, 1].map(f => [half(t) * Math.sqrt(Math.min(1, f * 1.25)), keel(t) + (top(t) - keel(t)) * f, t * long / 2]);
  const BAND = [RED, WHITE, BLACK, WHITE];
  for (let i = 0; i < N; i++) {
    const a = ring(-1 + 2 * i / N), b = ring(-1 + 2 * (i + 1) / N);
    for (const s of [-1, 1]) {
      const m = v => [v[0] * s, v[1], v[2]];
      for (let k = 0; k < 4; k++) Q.quad(m(a[k]), m(b[k]), m(b[k + 1]), m(a[k + 1]), BAND[k]);
      const u = m(a[3]), v = m(b[3]), w = m(b[4]), x = m(a[4]), out = s * .012;
      Q.tri([u[0] + out, u[1], u[2]], [v[0] + out, v[1], v[2]], [(w[0] + x[0]) / 2 + out, (w[1] + x[1]) / 2, (w[2] + x[2]) / 2], i % 2 ? RED : BLACK);
      Q.quad(m(a[4]), m(b[4]), [b[4][0] * s * .82, b[4][1] - .09, b[4][2]], [a[4][0] * s * .82, a[4][1] - .09, a[4][2]], RED);
      Q.quad([a[4][0] * s * .82, a[4][1] - .09, a[4][2]], [b[4][0] * s * .82, b[4][1] - .09, b[4][2]], [b[1][0] * s * .7, b[1][1], b[1][2]], [a[1][0] * s * .7, a[1][1], a[1][2]], '#6d4a2e');
    }
    Q.quad([-a[1][0], a[1][1], a[1][2]], [a[1][0], a[1][1], a[1][2]], [b[1][0], b[1][1], b[1][2]], [-b[1][0], b[1][1], b[1][2]], '#5a3d27');
  }
  for (const t of [-.45, 0, .45]) Q.quad([-half(t), top(t) * .72, t * long / 2 - .14], [half(t), top(t) * .72, t * long / 2 - .14], [half(t), top(t) * .72, t * long / 2 + .14], [-half(t), top(t) * .72, t * long / 2 + .14], '#7a5636');
  return Q.geometry();
}

export default function (world) {
  const T = world.T, P = {};
  const ground = (x, z) => world.land.surface(x, z).h;
  const clear = (x, z, r) => world.roadDist(x, z) > r;
  const frame = (s, side, e) => { const W = T.width(s), h = T.heading(s), p = T.pos(s, side > 0 ? W + e : -e, {}); return { x: p.x, z: p.z, h, nx: Math.cos(h) * side, nz: Math.sin(h) * side }; };
  const facing = f => Math.atan2(-f.nx, -f.nz);

  const things = [];
  const thing = (p, far, make) => things.push({ at: p, far, make, obj: null });
  const crags = rockMaterial('#605a52');
  STACKS.forEach(([kind, p, far, reach]) => {
    let { x, z } = p, view;
    if (p.off) {
      const f = frame(p.s, -1, 1); let a = 8; while (a < 600 && shoreDist(f.x + f.nx * a, f.z + f.nz * a, .3) > 0) a += 6;
      x = f.x + f.nx * (a + p.off); z = f.z + f.nz * (a + p.off); view = T.pos(p.s - 260, T.width(p.s - 260) / 2, {});
    } else {
      const q = T.near(x, z), c = T.pos(q.s, T.axis(q.s), {}), dx = x - c.x, dz = z - c.z, L = Math.hypot(dx, dz) || 1, need = reach + 16;
      if (L < need) { x = c.x + dx / L * need; z = c.z + dz / L * need; }
      view = T.pos(Math.max(0, q.s - 220), T.width(Math.max(0, q.s - 220)) / 2, {});
    }
    const dx = x - view.x, dz = z - view.z, L = Math.hypot(dx, dz), yaw = Math.atan2(-dx / L, -dz / L);
    thing({ x, z }, far, () => { const m = new THREE.Mesh(stack(kind), crags); m.receiveShadow = true; m.userData.shared = true; m.rotation.y = yaw; m.userData.y = Math.max(-1, Math.min(3, ground(x, z) - 1)); return m; });
  });

  const light = frame(2250, 1, 36);
  thing(light, 1100, () => {
    const y = Math.max(0, ground(light.x, light.z)) - 1;
    beam.userData.y = y + 23;
    const tube = (r0, r1, h, from, hex) => paint(new THREE.CylinderGeometry(r1, r0, h, 14).translate(0, y + from + h / 2, 0), hex);
    const m = solid([tube(2.6, 2, 15, 0, '#f4f2ea'), tube(2.8, 2.8, .6, 15, '#e8e6de'), tube(1.6, 1.6, 2.2, 15.6, '#2c3438'), tube(1.9, .1, 1.4, 17.8, '#f4f2ea'), box(11, 4.4, 6, 8, y + 2.2, 0, '#eae7dc'), box(11.4, .4, 6.4, 8, y + 4.6, 0, '#8a8f94')].map(g => g.translate(0, -y, 0).scale(1.3, 1.3, 1.3)));
    m.userData.y = y; return m;
  });
  const beam = new THREE.Sprite(new THREE.SpriteMaterial({ color: '#fff1c0', sizeAttenuation: false, fog: false })); beam.scale.setScalar(.008); beam.visible = false;

  const station = frame(28050, 1, 85);
  thing(station, 1100, () => {
    const y = Math.max(0, ground(station.x, station.z)) - 1;
    const m = solid([box(20, 6, 9, 0, y + 3, 0, '#ece9df'), box(20.6, .5, 9.6, 0, y + 6.2, 0, '#7d858c'), ...[-7, -3.5, 0, 3.5, 7].map(u => box(1.8, 1.8, .2, u, y + 3.4, 4.55, '#2e4252')), ...[-7, -3.5, 0, 3.5, 7].map(u => box(1.8, 1.8, .2, u, y + 3.4, -4.55, '#2e4252')),
      paint(new THREE.CylinderGeometry(2.4, 2.8, 6, 10).translate(13, y + 3, 0), '#d8d5cc'), paint(new THREE.SphereGeometry(4.2, 14, 10).translate(13, y + 9.2, 0), '#f6f6f2'), paint(new THREE.CylinderGeometry(.16, .28, 18, 6).translate(-13, y + 9, 0), '#b9bec2'), box(3, .2, .2, -13, y + 16, 0, '#b9bec2'), box(.2, .2, 3, -13, y + 13, 0, '#b9bec2')].map(g => g.translate(0, -y, 0).scale(1.4, 1.4, 1.4)));
    m.userData.y = y; return m;
  });

  const mid = frame(14400, -1, 40);
  thing(mid, 1500, () => {
    const R = rng(1414), parts = [];
    for (let s = 14250, n = 0; s < 14950 && n < 9; s += 22) {
      const f = frame(s, -1, 1); let a = 8; while (a < 150 && shoreDist(f.x + f.nx * a, f.z + f.nz * a, .3) > 0) a += 4;
      if (a >= 150 || a < 16) continue;
      const d = Math.max(13, a - 9 - R() * 5), x = f.x + f.nx * d, z = f.z + f.nz * d, yaw = Math.atan2(f.nx, f.nz) + (R() - .5) * .3, long = 6.2 + R() * 2.2;
      if (!clear(x, z, 11)) continue;
      const y = Math.max(.25, ground(x, z)) + .12; n++;
      parts.push(hull(R, long).rotateY(yaw).translate(x - mid.x, y, z - mid.z), ...[-1.8, 1.8].map(u => at(box(2.1, .2, .24, 0, 0, 0, '#5b4330'), x - mid.x + Math.sin(yaw) * u, y - .04, z - mid.z + Math.cos(yaw) * u, yaw)));
    }
    return parts.length ? solid(parts, { side: THREE.DoubleSide, roughness: .7 }) : new THREE.Group();
  });

  const DIG = [[6450, 6900], [16480, 16950]], TARO = [[1500, 1900], [6980, 7350], [14800, 15250], [16050, 16400], [27350, 27850], [32900, 33300]];
  const within = (list, s) => list.some(([a, b]) => s >= a && s < b);
  const homes = HOUSES.filter(h => !within(DIG, h[0])).map(([s, x, z]) => ({ s, x, z }));
  {
    const R = rng(808);
    for (const [a, b] of SETTLE) for (let s = a; s < b; s += 17) for (const e of [7, 21]) {
      if (within(DIG, s) || R() < (e > 10 ? .55 : .3)) continue;
      const f = frame(s + R() * 5, 1, e + R() * 4);
      if (!homes.some(h => Math.hypot(h.x - f.x, h.z - f.z) < 13)) homes.push({ s, x: f.x, z: f.z });
    }
  }

  const glass = new THREE.MeshBasicMaterial({ color: '#ffd58a' });
  const bodies = std({ side: THREE.DoubleSide }), stones = rockMaterial('#645e56', false), water = new THREE.MeshStandardMaterial({ color: '#405a50', roughness: .12, metalness: .3 });
  const lamps = new Set();
  const leaf = (() => {
    const Q = quads(), rim = [[0, 0, -.1], [.34, .1, .08], [.4, .16, .42], [.22, .12, .72], [0, .06, .92], [-.22, .12, .72], [-.4, .16, .42], [-.34, .1, .08]];
    rim.forEach((v, i) => Q.tri([0, .03, .3], rim[(i + 1) % 8], v, i % 2 ? '#3f7a33' : '#4f8c3a'));
    Q.quad([-.018, -.55, 0], [.018, -.55, 0], [.018, 0, .12], [-.018, 0, .12], '#6d8a44');
    return Q.geometry();
  })();
  const leaves = std({ side: THREE.DoubleSide, roughness: .8 });
  const pandan = (() => {
    const R = rng(91), Q = quads(), crown = (cx, cy, cz, k) => {
      for (let i = 0; i < 30; i++) {
        const a = i / 30 * 6.283 + R() * .5, lift = (R() - .25) * 1.3, len = (.75 + R() * .5) * k, c = Math.cos(a), n = Math.sin(a), w = .075 * k, hex = ['#2d5220', '#3b6427', '#24451d', '#4d7430'][R() * 4 | 0];
        const mx = cx + c * len * .6, my = cy + Math.sin(lift) * len * .6 + .18 * k, mz = cz + n * len * .6, ex = cx + c * len * 1.15, ey = my - (.2 + R() * .35) * k, ez = cz + n * len * 1.15;
        Q.quad([cx - n * w, cy, cz + c * w], [cx + n * w, cy, cz - c * w], [mx + n * w, my, mz - c * w], [mx - n * w, my, mz + c * w], hex);
        Q.tri([mx - n * w, my, mz + c * w], [mx + n * w, my, mz - c * w], [ex, ey, ez], hex);
      }
    };
    const limb = (a, b, w) => Q.quad([a[0] - w, a[1], a[2]], [a[0] + w, a[1], a[2]], [b[0] + w, b[1], b[2]], [b[0] - w, b[1], b[2]], '#6e6048');
    for (const [x, y, z, k] of [[0, 1.75, 0, 1], [.7, 1.15, .3, .8], [-.6, 1.25, -.35, .75], [-.2, .7, .65, .65], [.35, .6, -.6, .6]]) { limb([0, .5, 0], [x, y, z], .07); crown(x, y, z, k); }
    for (let i = 0; i < 5; i++) { const a = i * 1.26; limb([Math.cos(a) * .45, -.1, Math.sin(a) * .45], [0, .65, 0], .045); }
    return Q.geometry();
  })();
  const stone1 = boulder(1, .7, 7), coral = boulder(2, .9, 23);
  const pale = rockMaterial('#8f8574', false);

  const blades = (() => {
    const R = rng(57), Q = quads();
    for (let i = 0; i < 24; i++) {
      const a = R() * 6.283, r = R() * .42, x = Math.cos(a) * r, z = Math.sin(a) * r, h = .25 + R() * .45, lean = .15 + R() * .4, c = Math.cos(a), n = Math.sin(a), w = .05;
      const hex = ['#3f5f20', '#53702a', '#6f7c32', '#33501c', '#857f40'][R() * 5 | 0], mx = x + c * lean * .45, mz = z + n * lean * .45;
      Q.quad([x - n * w, -.08, z + c * w], [x + n * w, -.08, z - c * w], [mx + n * w * .7, h * .7, mz - c * w * .7], [mx - n * w * .7, h * .7, mz + c * w * .7], hex);
      Q.tri([mx - n * w * .7, h * .7, mz + c * w * .7], [mx + n * w * .7, h * .7, mz - c * w * .7], [x + c * lean, h, z + n * lean], hex);
    }
    return Q.geometry();
  })();
  const bush = (() => {
    const R = rng(73), Q = quads();
    for (let i = 0; i < 140; i++) {
      const a = R() * 6.283, v = R() * 2 - 1, r = Math.sqrt(1 - v * v) * (.55 + R() * .45), x = Math.cos(a) * r, z = Math.sin(a) * r, y = v * .55 - Math.max(0, r - .6) * R() * 1.6, k = .13 + R() * .09, b = R() * 6.283;
      const hex = ['#2c4f1e', '#3f6a28', '#557a2c', '#27421c'][R() * 4 | 0];
      Q.tri([x, y, z], [x + Math.cos(b) * k, y + k * .3, z + Math.sin(b) * k], [x + Math.cos(b + 1.5) * k, y - k * .9, z + Math.sin(b + 1.5) * k], hex);
    }
    return Q.geometry();
  })();

  const skin = townSkin();
  const warm = () => {
    const g = new THREE.Group(), tiny = paint(new THREE.BoxGeometry(.1, .1, .1), '#888888'), dressed = new THREE.BoxGeometry(.1, .1, .1);
    dressed.setAttribute('color', new THREE.BufferAttribute(new Float32Array(dressed.attributes.position.count * 3), 3)); dressed.setAttribute('glow', new THREE.BufferAttribute(new Float32Array(dressed.attributes.position.count), 1));
    const town = new THREE.Mesh(dressed, skin); town.receiveShadow = true; g.add(town);
    for (const m of [stones, pale, crags, bodies, leaves, water, glass, std({ side: THREE.DoubleSide, roughness: .7 })]) { const a = new THREE.Mesh(tiny, m), b = new THREE.InstancedMesh(tiny, m, 1); a.receiveShadow = b.receiveShadow = true; g.add(a, b); }
    return g;
  };
  let warmed = false, greened = false;

  const keep = world.hides, P3 = {};
  world.hides = (x, z, r, top) => {
    const q = T.near(x, z), p = T.pos(q.s, T.axis(q.s), P3), e = (x - p.x) * Math.cos(p.h) + (z - p.z) * Math.sin(p.h) - T.width(q.s) / 2;
    if (e > 0 && e < 52 && (within(DIG, q.s) || within(GOATS, q.s) || e < 34 && within(TARO, q.s))) return true;
    return keep?.(x, z, r, top) ?? false;
  };

  world.layers.push({
    *build(q) {
      const { s0, s1, origin: o, group } = q, R = rng(q.i * 4421 + 17), X = new THREE.Object3D();
      const add = (parts, mat, shadow = false) => { if (!parts.length) return; const g = mergeGeometries(parts); parts.forEach(p => p.dispose()); const m = new THREE.Mesh(g, mat); m.receiveShadow = true; m.castShadow = shadow; m.computeBoundingSphere?.(); group.add(m); return m; };
      const land = (x, z) => q.groundAt(x, z);
      const swarm = (list, geo, mat, shadow) => {
        if (!list.length) return;
        const m = new THREE.InstancedMesh(geo, mat, list.length);
        list.forEach(([x, y, z, sx, sy, sz, yaw, tip = 0], i) => { X.position.set(x, y, z); X.rotation.set(tip, yaw, 0, 'YXZ'); X.scale.set(sx, sy, sz); X.updateMatrix(); m.setMatrixAt(i, X.matrix); });
        m.receiveShadow = true; m.castShadow = !!shadow; m.computeBoundingSphere(); m.userData.shared = true; group.add(m);
      };

      const walls = [], lit = [];
      const WALL = ['#d9d2bf', '#c9b896', '#a9bcc2', '#d6c19f', '#9fb29c', '#c79a82', '#cfccc2'], ROOF = ['#6e706d', '#585e60', '#7d4c3c', '#465a66'];
      for (const h of homes) {
        if (h.s < s0 || h.s >= s1) continue;
        const near = T.near(h.x, h.z), c = T.pos(near.s, T.axis(near.s), {}), dx = c.x - h.x, dz = c.z - h.z, yaw = Math.atan2(dx, dz), w = 6 + R() * 4, d = 5 + R() * 2.5, tall = R() < .42 ? 6 : 3.3;
        if (!clear(h.x, h.z, Math.hypot(w, d) / 2 + 3.2)) continue;
        yield;
        const y = land(h.x, h.z); if (y < 1.1) continue;
        const col = WALL[R() * WALL.length | 0], roof = ROOF[R() * ROOF.length | 0], put = (g, list = walls) => list.push(g.rotateY(yaw).translate(h.x - o.x, y - o.y, h.z - o.z));
        const dim = k => '#' + COL.set(col).multiplyScalar(k).getHexString();
        put(box(w, tall + 2.4, d, 0, (tall - 2.4) / 2, 0, col, .1));
        put(box(w + .06, 1, d + .06, 0, .2, 0, dim(.55), .25));
        for (const [u, z, ww, dd] of [[0, d / 2, w + .4, .22], [0, -d / 2, w + .4, .22], [w / 2, 0, .22, d], [-w / 2, 0, .22, d]]) put(box(ww, .45, dd, u, tall + .2, z, dim(.8), .1));
        put(box(w, .12, d, 0, tall + .08, 0, roof, .2));
        for (let n = 0; n < 7; n++) { const u = (R() - .5) * (w - .6), len = .5 + R() * 1.6, side = R() < .5 ? 1 : -1; put(box(.08 + R() * .2, len, .02, u, tall - len / 2, side * (d / 2 + .012), dim(.62), .2)); }
        for (const [turn, half, span] of [[0, d / 2, w], [Math.PI, d / 2, w], [Math.PI / 2, w / 2, d], [-Math.PI / 2, w / 2, d]]) {
          const face = (g, list) => put(g.rotateY(turn), list);
          for (let floor = 0; floor < (tall > 4 ? 2 : 1); floor++) for (let k = 0, n = Math.floor(span / 2.4); k < n; k++) {
            const u = (k - (n - 1) / 2) * 2.3, door = !floor && k === 0 && !turn, y0 = floor * 2.9 + (door ? 1.05 : 1.7);
            face(box(1.45, door ? 2.25 : 1.35, .06, u, y0, half + .02, '#e6e4dc'));
            face(box(1.2, door ? 2.1 : 1.12, .08, u, y0 - (door ? .06 : 0), half + .04, door ? '#4a382c' : '#27363f'));
            if (!door) { face(box(.05, 1.12, .02, u, y0, half + .09, '#b9bcb8')); face(box(1.6, .1, .2, u, y0 - .72, half + .08, dim(.7))); }
            if (!door && R() < .3) { const g = new THREE.PlaneGeometry(1.05, .95).translate(u, y0, half + .1); g.deleteAttribute('uv'); face(g, lit); }
          }
        }
        if (R() < .75) { const u = (R() - .5) * w * .5, z = (R() - .5) * d * .5; for (const a of [-.4, .4]) for (const b of [-.4, .4]) put(box(.08, .5, .08, u + a, tall + .35, z + b, '#55595c')); put(paint(new THREE.CylinderGeometry(.6, .6, 1.2, 10).translate(u, tall + 1.2, z), '#aeb6ba', .1)); put(paint(new THREE.ConeGeometry(.62, .3, 10).translate(u, tall + 1.95, z), '#8f979b')); }
        if (R() < .5) put(box(.5, .34, .25, w / 2 + .1, 2.2, (R() - .5) * d * .6, '#cfd2d0'));
        if (tall < 4 && R() < .55) { put(box(w * .85, .12, 2.2, 0, 2.75, d / 2 + 1.1, roof, .25)); for (const u of [-w * .4, w * .4]) put(box(.12, 2.75, .12, u, 1.35, d / 2 + 2.1, '#77736a')); }
      }
      add(walls, bodies, true);
      if (lit.length) { const m = add(lit, glass); m.visible = night.value > .5; lamps.add(m); }
      yield;

      const lining = [], tuft = [], roofs = [], deck = [], CW = 15, CD = 13, E0 = 8;
      for (const [a, b] of DIG) for (let i = Math.max(0, Math.ceil((s0 - a) / CW)); a + i * CW < Math.min(s1, b); i++) for (let row = 0; row < 3; row++) {
        const sa = a + i * CW, ea = E0 + row * CD;
        const P2 = (u, v) => { const f = frame(clamp(sa + u, 0, T.length - 1), 1, ea + v); return [f.x, land(f.x, f.z), f.z]; };
        if (!clear(...(([x, , z]) => [x, z])(P2(CW / 2, 1)), 7)) continue;
        yield;
        const pavilion = (i + row * 2) % 5 === 3, US = [0, 2.2, CW / 4, CW / 2, CW * 3 / 4, CW - 2.2, CW], VS = [0, 2.4, CD / 2, CD - 2.4, CD];
        const top = (u, v) => { const [x, y, z] = P2(u, v); return [x - o.x, y + 1.7 - o.y, z - o.z]; };
        const Q = quads(), GREEN = ['#2f4f1e', '#3a5c24', '#46662a', '#55612f'];
        for (let m = 0; m < US.length - 1; m++) for (let n = 0; n < VS.length - 1; n++) {
          if (!pavilion && m > 0 && m < US.length - 2 && n > 0 && n < VS.length - 2) continue;
          Q.quad(top(US[m], VS[n]), top(US[m], VS[n + 1]), top(US[m + 1], VS[n + 1]), top(US[m + 1], VS[n]), '#3b5723');
          for (let t = 0; t < 2; t++) { const A = top(US[m] + R() * (US[m + 1] - US[m]), VS[n] + R() * (VS[n + 1] - VS[n])), r = .25 + R() * .5; tuft.push([A[0], A[1], A[2], r, r * .7, r, R() * 6.3]); }
        }
        const skirt = (u0, v0, u1, v1, hex) => { const low = p => [p[0], p[1] - 2.6, p[2]]; for (let k = 0; k < 6; k++) { const A = top(u0 + (u1 - u0) * k / 6, v0 + (v1 - v0) * k / 6), B = top(u0 + (u1 - u0) * (k + 1) / 6, v0 + (v1 - v0) * (k + 1) / 6); Q.quad(low(A), low(B), B, A, hex); }
          if (hex !== '#4a453c') return;
          const num = Math.round(Math.hypot(u1 - u0, v1 - v0) / .9);
          for (let k = 0; k < num; k++) for (let c = 0; c < 4; c++) { const t = (k + .5 * (c % 2) + .25) / num, C4 = top(u0 + (u1 - u0) * t, v0 + (v1 - v0) * t), r = .45 + R() * .2; lining.push([C4[0], C4[1] - .2 - c * .6, C4[2], r, r * .75, r, R() * 6.3]); }
        };
        if (row === 0) skirt(0, 0, CW, 0, '#4a453c');
        if (i === 0) skirt(0, 0, 0, CD, '#4a453c');
        if (sa + CW >= b) skirt(CW, 0, CW, CD, '#4a453c');
        if (!pavilion) for (const [u0, v0, u1, v1] of [[2.2, 2.4, CW - 2.2, 2.4], [CW - 2.2, 2.4, CW - 2.2, CD - 2.4], [CW - 2.2, CD - 2.4, 2.2, CD - 2.4], [2.2, CD - 2.4, 2.2, 2.4]]) {
          skirt(u0, v0, u1, v1, '#27241f');
          const len = Math.hypot(u1 - u0, v1 - v0), num = Math.round(len / .85);
          for (let k = 0; k < num; k++) for (let c = 0; c < 3; c++) {
            const t = (k + .5 * (c % 2) + .25) / num, A = top(u0 + (u1 - u0) * t, v0 + (v1 - v0) * t), r = .42 + R() * .2;
            lining.push([A[0], A[1] - .18 - c * .55, A[2], r, r * .75, r, R() * 6.3]);
          }
        }
        deck.push(Q.geometry());
        const f = frame(clamp(sa + CW / 2, 0, T.length - 1), 1, ea + CD / 2), [cx, fy, cz] = P2(CW / 2, CD / 2), yaw = facing(f), high = top(CW / 2, CD / 2)[1] + o.y;
        const put = (g, list = roofs) => list.push(g.rotateY(yaw).translate(cx - o.x, high - o.y, cz - o.z));
        const G = quads();
        if (pavilion) {
          for (const u of [-1.7, 1.7]) for (const v of [-1.4, 1.4]) put(box(.16, 2.9, .16, u, 1.4, v, '#4d3a29', .2));
          put(box(3.8, .16, 3.2, 0, 1.05, 0, '#7a5f42', .35));
          const k = [[-2.3, 2.75, -2], [2.3, 2.75, -2], [2.3, 2.75, 2], [-2.3, 2.75, 2]];
          G.quad(k[3], k[2], [1.1, 3.75, 0], [-1.1, 3.75, 0], '#6d5f45'); G.quad(k[1], k[0], [-1.1, 3.75, 0], [1.1, 3.75, 0], '#62553e'); G.tri(k[2], k[1], [1.1, 3.75, 0], '#574b37'); G.tri(k[0], k[3], [-1.1, 3.75, 0], '#574b37');
          put(G.geometry());
          continue;
        }
        const tar = R() < .55, eave = -.15, ridge = 1.15 + R() * .25, W2 = 4.2, D2 = 2.85;
        const A = [-W2, eave, D2], B = [W2, eave, D2], C3 = [W2, eave, -D2], D = [-W2, eave, -D2], L = [-W2, ridge, 0], M = [W2, ridge, 0];
        const BOARD = tar ? ['#2b2a28', '#33312e', '#262523'] : ['#57504a', '#66605a', '#48423c', '#6f6a62'];
        for (const [p0, p1, q1, q0] of [[A, B, M, L], [C3, D, L, M]]) for (let k = 0, n = tar ? 6 : 16; k < n; k++) {
          const lerp3 = (u, v, t) => [u[0] + (v[0] - u[0]) * t, u[1] + (v[1] - u[1]) * t, u[2] + (v[2] - u[2]) * t], hex = BOARD[R() * BOARD.length | 0], lift = k % 2 * .025, up = v => [v[0], v[1] + lift, v[2]];
          G.quad(up(lerp3(p0, p1, k / n)), up(lerp3(p0, p1, (k + 1) / n)), up(lerp3(q0, q1, (k + 1) / n)), up(lerp3(q0, q1, k / n)), hex);
        }
        G.tri(B, C3, M, '#3b3128'); G.tri(D, A, L, '#3b3128');
        for (const [u, v] of [[A, B], [C3, D]]) G.quad([u[0], fy - high, u[2] * .96], [v[0], fy - high, v[2] * .96], [v[0], eave, v[2] * .96], [u[0], eave, u[2] * .96], '#4a3b2d');
        for (const u of [-W2 * .98, W2 * .98]) G.quad([u, fy - high, -D2 * .96], [u, fy - high, D2 * .96], [u, eave, D2 * .96], [u, eave, -D2 * .96], '#3f3327');
        put(G.geometry());
        put(box(W2 * 2 + .2, .16, .3, 0, ridge + .05, 0, '#24221f'));
      }
      add(deck, bodies); add(roofs, bodies, true); swarm(lining, stone1, stones); swarm(tuft, pandan, leaves);
      yield;

      const beds = [], banks = [], rim = [], plants = [], PW = 11, PD = 9;
      for (const [a, b] of TARO) for (let i = Math.max(0, Math.ceil((s0 - a) / PW)); a + i * PW < Math.min(s1, b); i++) for (let row = 0; row < 3; row++) {
        const corner = (ci, cr) => { const s = a + ci * PW + (hash(ci, cr) - .5) * 5.5, e = 7.5 + cr * PD + (hash(cr + 9, ci) - .5) * 4; const f = frame(clamp(s, 0, T.length - 1), 1, Math.max(6.2, e)); return [f.x, f.z]; };
        const K = [corner(i, row), corner(i + 1, row), corner(i + 1, row + 1), corner(i, row + 1)], mx = (K[0][0] + K[1][0] + K[2][0] + K[3][0]) / 4, mz = (K[0][1] + K[1][1] + K[2][1] + K[3][1]) / 4;
        if (!clear(mx, mz, 9)) continue;
        yield;
        const hs = K.map(([x, z]) => land(x, z)), y = Math.max(land(mx, mz), ...hs) - .1;
        if (Math.min(...hs) < 1 || y - Math.min(...hs) > 1.8) continue;
        const Q = quads(), v = ([x, z], h) => [x - o.x, h - o.y, z - o.z];
        Q.quad(v(K[0], y), v(K[3], y), v(K[2], y), v(K[1], y), '#ffffff'); beds.push(Q.geometry());
        const B = quads();
        for (let k = 0; k < 4; k++) {
          const p0 = K[k], p1 = K[(k + 1) % 4], len = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]);
          B.quad(v(p0, y - 1.9), v(p1, y - 1.9), v(p1, y + .06), v(p0, y + .06), '#3d4526');
          for (let t = R() * .6; t < len; t += .55 + R() * .5) { const u = t / len, r = .3 + R() * .32; rim.push([p0[0] + (p1[0] - p0[0]) * u - o.x, y + .03 - o.y, p0[1] + (p1[1] - p0[1]) * u - o.z, r, r * .7, r, R() * 6.3]); }
        }
        banks.push(B.geometry());
        for (let u = .09; u < .95; u += .11) for (let w = .1; w < .95; w += .13) {
          if (R() < .15) continue;
          const uu = u + (R() - .5) * .06, ww = w + (R() - .5) * .06, at2 = j => (K[0][j] * (1 - uu) + K[1][j] * uu) * (1 - ww) + (K[3][j] * (1 - uu) + K[2][j] * uu) * ww;
          for (let n = 0; n < 2; n++) { const k = .55 + R() * .55; plants.push([at2(0) - o.x, y - o.y + .34 + R() * .3, at2(1) - o.z, k, k, k, R() * 6.3, -.25 - R() * .45]); }
        }
      }
      add(beds, water); add(banks, bodies); swarm(rim, stone1, pale); swarm(plants, leaf, leaves);
      yield;

      const herd = [], perch = [];
      for (const [a, b] of GOATS) {
        if (b <= s0 || a >= s1) continue;
        const G = rng(a);
        for (let n = 0; n < 4; n++) {
          const s = a + (n + .2 + G() * .5) * (b - a) / 4, e = 14 + G() * 16, head = G() * 6.3, count = 3 + (G() * 4 | 0), hex = ['#2a2522', '#5a3d28', '#d8d2c4', '#4a3b30'][G() * 4 | 0];
          for (let m = 0; m < count; m++) {
            const f = frame(clamp(s + (G() - .5) * 11, 0, T.length - 1), 1, clamp(e + (G() - .5) * 8, 13, 36)), yaw = head + (G() - .5) * 2.2, k = m ? .8 + G() * .45 : 1.45, coat = G() < .3 ? '#d8d2c4' : hex;
            if (s < s0 || s >= s1 || !clear(f.x, f.z, 10)) continue;
            let y = land(f.x, f.z); if (y < 1) continue;
            const onRock = m % 3 === 0; if (onRock) { const r = 1 + G() * .9; perch.push([f.x - o.x, y - o.y, f.z - o.z, r * 1.3, r * .8, r, G() * 6.3]); y += r * .68; }
            const part = g => herd.push(g.scale(k, k, k).rotateY(yaw).translate(f.x - o.x, y - o.y, f.z - o.z));
            part(paint(new THREE.SphereGeometry(.5, 9, 7).scale(.62, .68, 1.12).translate(0, .74, 0), coat, .12, m));
            part(paint(new THREE.SphereGeometry(.19, 7, 5).scale(.9, 1, 1.4).translate(0, 1.14, .68), coat, .12, m + 3));
            part(at(box(.18, .44, .2, 0, 0, 0, coat), 0, .95, .49));
            for (const u of [-.19, .19]) for (const v of [-.34, .34]) part(box(.1, .58, .11, u, .27, v, '#2c2621'));
            for (const u of [-.09, .09]) { part(box(.045, .26, .045, u, 1.4, .6, '#bcae8c')); part(box(.18, .07, .1, u * 2, 1.18, .57, coat)); }
            part(box(.08, .2, .08, 0, .97, -.58, coat));
          }
        }
      }
      add(herd, bodies, true); swarm(perch, stone1, stones, true);
      yield;

      const pand = [], reef = [], G = rng(q.i * 911 + 3);
      const wet = (x, z) => shoreDist(x, z, .3);
      for (let s = Math.ceil(s0 / 6) * 6, n = 0; s < s1 && s < T.length; s += 6) {
        const f = frame(s, -1, 6); let a = 0; while (a < 420 && wet(f.x + f.nx * a, f.z + f.nz * a) > 0) a += 6;
        yield;
        const plant = (d, big, list) => {
          const x = f.x + f.nx * d + (G() - .5) * 5, z = f.z + f.nz * d + (G() - .5) * 5, k = big * (.75 + G() * .6), yaw = G() * 6.3;
          if (!clear(x, z, 8) || within(DIG, s)) return;
          const y = land(x, z); if (y < .5 || y > 30 || wet(x, z) < 2) return;
          list.push([x - o.x, y - o.y - .1, z - o.z, k, list === reef ? k * (.16 + G() * .14) : k * (.85 + G() * .3), k, yaw]);
        };
        if (a < 420) {
          if (noise(s / 90, 4.2) > .36) for (let k = 0; k < 3; k++) plant(a - 7 - G() * 9, 1.25, pand);
          for (let k = 0; k < 3; k++) if (noise(s / 55, 8.1 + k) > .45) plant(a - 2 - G() * 22, 2.1, reef);
        }
        for (let k = 0; k < 12; k++) { const d = 3 + G() ** 1.2 * Math.min(200, Math.max(10, a - 12)), x = f.x + f.nx * d, z = f.z + f.nz * d; if (noise(x / 31, z / 31) > .5) plant(d, 1.25, pand); else if (noise(x / 23 + 9, z / 23) > .66) plant(d, 1.3, reef); }
      }
      swarm(pand, pandan, leaves); yield;
      swarm(reef, coral, pale);
      yield;

      const clumps = [], hang = [], crop = [], H = rng(q.i * 733 + 11), Pa = {};
      let count = 0;
      for (let s = Math.ceil(s0 / 2) * 2; s < s1 && s < T.length; s += 2) {
        if (++count % 8 === 0) yield;
        if (within(DIG, s) || within(TARO, s)) continue;
        const base = T.pos(s, T.axis(s), Pa).y ?? 0;
        for (const side of [-1, 1]) {
          const f = frame(s, side, 0), spot = d => [f.x + f.nx * d + (H() - .5) * 2, f.z + f.nz * d + (H() - .5) * 2];
          for (let k = 0; k < 4; k++) {
            const [x, z] = spot(1.8 + H() ** 1.7 * 17);
            if (noise(x / 9, z / 9) < .3 || !clear(x, z, 2) || shoreDist(x, z, .3) < 3) continue;
            const y = land(x, z); if (y < .6) continue;
            const n = .55 + H() * .8;
            clumps.push([x - o.x, y - o.y, z - o.z, n, n * (.7 + H() * .7), n, H() * 6.3]);
          }
          for (let d = 1.5; d < 27; d += 2.4) {
            const x0 = f.x + f.nx * d, z0 = f.z + f.nz * d, y0 = land(x0, z0), rise = land(x0 + f.nx * 2.4, z0 + f.nz * 2.4) - y0;
            if (rise < 1.15 || y0 < base - 1.5) continue;
            const [x, z] = spot(d + H() * 2.4);
            if (!clear(x, z, 2)) continue;
            const y = land(x, z), patch = noise(x / 8 + 5, (z + y * 2) / 8), yaw = H() * 6.3;
            if (patch > .53 && H() < (rise > 3.6 ? .9 : .6)) { const r = .7 + H() * 1.3, u = x + f.nx * r * .55, w = z + f.nz * r * .55; if (clear(u, w, 1.4 + r)) crop.push([u - o.x, Math.min(land(u - f.nx * r * .7, w - f.nz * r * .7), land(u, w) - r * .5) - o.y + r * .1, w - o.z, r * 1.2, r * (.45 + H() * .4), r, yaw]); }
            if (H() < .5) { const r = .55 + H() * .85; if (clear(x, z, 1.2 + r)) hang.push([x - o.x, y - o.y + r * .15, z - o.z, r, r * (.8 + H() * .5), r, yaw]); }
            for (let k = 0; k < 1; k++) { const [u, w] = spot(d + H() * 2.4), r = .9 + H(); if (clear(u, w, 2.2)) clumps.push([u - o.x, land(u, w) - o.y - .15, w - o.z, r, r * (.8 + H() * .8), r, H() * 6.3]); }
          }
        }
      }
      swarm(clumps, blades, leaves); yield;
      swarm(hang, bush, leaves); yield;
      swarm(crop, stone1, stones);
    },
    drop(info) { for (const m of lamps) if (info.group.children.includes(m)) lamps.delete(m); },
    update(dt, st) {
      const o = st.o;
      rockU.uRockO.value.set(o.x, o.y, o.z); rockU.uRockClock.value += dt;
      if (!greened) { greened = true; regreen(world.land.mat); }
      if (!beam.parent) st.scene.add(beam);
      if (!warmed) { warmed = true; world.prepare?.([warm()]); }
      const here = T.pos(clamp(st.s, 0, T.length - 1), 0, P), dark = night.value > .5;
      let made = false;
      for (const t of things) {
        const d = Math.hypot(t.at.x - here.x, t.at.z - here.z);
        if (!t.obj && d < t.far && !made) { made = true; t.obj = t.make(); t.y0 = t.obj.userData.y ?? t.obj.position.y; st.scene.add(t.obj); }
        if (t.obj) { t.obj.visible = d < t.far + 200; t.obj.position.set(t.at.x - o.x, t.y0 - o.y, t.at.z - o.z); }
      }
      for (const m of lamps) m.visible = dark;
      beam.visible = dark && beam.userData.y > 0 && Math.hypot(light.x - here.x, light.z - here.z) < 1100; beam.position.set(light.x - o.x, (beam.userData.y ?? 0) - o.y, light.z - o.z);
    },
    dispose() {},
  });
}
