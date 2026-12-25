import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { clamp, smooth, noise, rng } from '../track.js';
import { night } from '../relief.js';
import { height } from '../east/erelief.js';
import { shoreDist } from '../east/shore.js';
import { CLIFFLINES } from './data.js';
import { RAIL } from '../raildata.js';

const KX = 111320 * Math.cos(23.8 * Math.PI / 180), KZ = 110700;
const geo = (lat, lon) => ({ x: (lon - 121.4979022) * KX, z: (25.0766762 - lat) * KZ });
const BAY = geo(25.1229, 121.8636), RUIN = geo(25.1201, 121.8634), NANYA = geo(25.1199, 121.8993), BITOU = geo(25.12875, 121.92353), SANDIAO = geo(25.00785, 122.0017), GUISHAN = geo(24.8427, 121.9505), LANYANG = geo(24.8688, 121.8325), FULONG = geo(25.0203, 121.9462), WAIAO = geo(24.8790, 121.8444), GLIDE = geo(24.8788, 121.8350);
const RIVER = [[25.0262, 121.9210], [25.0264, 121.9233], [25.0252, 121.9255], [25.0251, 121.9284], [25.0227, 121.9313], [25.0224, 121.9398], [25.0202, 121.9441], [25.0200, 121.9480], [25.0203, 121.9520]].map(([a, b]) => geo(a, b));
const DONGJIAO = [[25.0992, 121.9182], [25.1036, 121.9229], [25.1042, 121.9238], [25.1051, 121.9233], [25.1062, 121.9228], [25.1071, 121.9233], [25.1081, 121.9232], [25.1092, 121.9227], [25.1094, 121.9207]].map(([a, b]) => geo(a, b));

const mat = o => new THREE.MeshStandardMaterial({ roughness: .95, vertexColors: true, ...o });
const paint = (g, hex, vary = 0, seed = 1) => {
  g = g.index ? g.toNonIndexed() : g; const c = new THREE.Color(hex), n = g.attributes.position.count, a = new Float32Array(n * 3), R = rng(seed * 977 + n);
  let k = 1; for (let i = 0; i < n; i++) { if (i % 3 === 0) k = 1 + (R() - .5) * vary; a[i * 3] = c.r * k; a[i * 3 + 1] = c.g * k; a[i * 3 + 2] = c.b * k; }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.deleteAttribute('uv'); return g;
};
const box = (w, h, d, x, y, z, hex, ry = 0, vary = 0) => paint(new THREE.BoxGeometry(w, h, d).rotateY(ry).translate(x, y, z), hex, vary, x * 7 + y * 3 + z);
const banded = (r0, r1, h, bands, colors, seed, jag = .18) => {
  const g = new THREE.CylinderGeometry(r1, r0, h, 11, bands).translate(0, h / 2, 0).toNonIndexed(), p = g.attributes.position, a = new Float32Array(p.count * 3), cs = colors.map(c => new THREE.Color(c));
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + (noise(y * 1.7 + seed, Math.atan2(z, x) * 2.1) - .5) * 2 * jag + Math.sin(y * 5.3 + seed) * .07; p.setX(i, x * k); p.setZ(i, z * k); }
  for (let i = 0; i < p.count; i += 3) { const y = (p.getY(i) + p.getY(i + 1) + p.getY(i + 2)) / 3, c = cs[Math.abs(Math.floor(noise(y * 2.3, seed) * 9 + y * 1.1)) % cs.length]; for (let k = 0; k < 3; k++) c.toArray(a, (i + k) * 3); }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.deleteAttribute('uv'); g.computeVertexNormals(); return g;
};
const riverDist = (x, z) => { let d = 1e9; for (let i = 1; i < RIVER.length; i++) { const a = RIVER[i - 1], b = RIVER[i], dx = b.x - a.x, dz = b.z - a.z, t = clamp(((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz), 0, 1); d = Math.min(d, Math.hypot(x - a.x - dx * t, z - a.z - dz * t)); } return d; };

export default function (world) {
  const T = world.T, P = {};
  const ground = (x, z) => world.land.surface(x, z).h;
  const clear = (x, z, r) => world.roadDist(x, z) > r;
  world.shapers.push((x, z, h) => {
    if (x < RIVER[0].x - 100 || x > RIVER[RIVER.length - 1].x + 100 || Math.abs(z - RIVER[4].z) > 600) return h;
    const d = riverDist(x, z) + (noise(x / 23, z / 23) - .5) * 14; if (d > 75) return h;
    const q = T.near(x, z); if (q.dist < 22 && !T.onBridge(q.s)) return h;
    return d < 55 ? -2 : Math.min(h, -2 + (d - 55) * .2);
  });

  const bed = new Map();
  for (const [, , x0, z0, d] of RAIL.neicoast.c) {
    let x = x0, z = z0;
    for (let i = 0; i < d.length; i += 3) { x += d[i]; z += d[i + 1]; if (d[i + 2] & 3) continue; const k = Math.floor(x / 24) * 65536 + Math.floor(z / 24); (bed.get(k) ?? bed.set(k, []).get(k)).push([x, z]); }
  }
  world.shapers.push((x, z, h) => {
    const a = Math.floor(x / 24), b = Math.floor(z / 24); let d = 1e9;
    for (let i = a - 1; i <= a + 1; i++) for (let j = b - 1; j <= b + 1; j++) for (const [px, pz] of bed.get(i * 65536 + j) ?? []) d = Math.min(d, Math.hypot(x - px, z - pz));
    if (d > 24) return h;
    const q = T.near(x, z); if (q.dist > 110 || q.dist < 11) return h;
    const to = T.roadY(q.s) - 1.6; return h >= to || to - h > 26 ? h : h + (to - h) * (1 - smooth(8, 24, d));
  });

  const things = [];
  const thing = (at, far, make, lit) => things.push({ at, far, make, lit, obj: null });
  const solid = (parts, o) => { const m = new THREE.Mesh(mergeGeometries(parts), mat(o)); m.receiveShadow = true; m.userData.shared = true; return m; };

  thing(BAY, 3200, () => {
    const pos = [], col = [], deep = new THREE.Color('#0b4a70'), gold = new THREE.Color('#a87000'), rust = new THREE.Color('#843400'), c = new THREE.Color(), STEP = 8, NX = 110, NZ = 70, x0 = BAY.x - 440, z0 = BAY.z - 420;
    const at = (i, j) => {
      const x = x0 + i * STEP, z = z0 + j * STEP, D = shoreDist(x, z, .8), m = Math.hypot((x - BAY.x - 20) / 1.5, z - BAY.z + 40) + (noise(x / 47, z / 47) - .5) * 90 + (noise(x / 13, z / 13) - .5) * 26;
      const a = D < 1.5 ? clamp((135 - m) / 30, 0, 1) * clamp((1.5 - D) / 3, 0, 1) * .94 : 0;
      c.copy(gold).lerp(rust, smooth(70, 10, m)).lerp(deep, smooth(80, 135, m) * .7); return [x - BAY.x, .42 + noise(x / 9, z / 9) * .05, z - BAY.z, c.r, c.g, c.b, a];
    };
    for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) {
      const q = [at(i, j), at(i, j + 1), at(i + 1, j + 1), at(i + 1, j)]; if (!q.some(v => v[6] > 0)) continue;
      for (const k of [0, 1, 2, 0, 2, 3]) { pos.push(q[k][0], q[k][1], q[k][2]); col.push(q[k][3], q[k][4], q[k][5], q[k][6]); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 4)); g.computeVertexNormals();
    const m = new THREE.Mesh(g, mat({ transparent: true, depthWrite: false, roughness: 1 })); m.renderOrder = 2; return m;
  });

  const beside = (s, d) => T.pos(s, d, {});
  const openSea = s => s > 22800 && s < 25900 || (s + 90 * Math.sin(s / 410)) % 520 < 330;
  const mouth = s => s > 22700 && s < 24300;
  const opened = (s, side) => (mouth(s) || s > 20900 && s < 22450) && side < 0 || s > 22880 && s < 23210 || (side < 0 ? openSea(s) && (T.coast(s).dist < 420 || s > 23400 && s < 25900) : s > 2600 && s < 3450);
  const view = T.view; T.view = (s, side) => view?.(s, side) || opened(s, side);
  const bare = T.bare; T.bare = (s, side) => bare?.(s, side) || opened(s, side);

  const ruinAt = (() => { const p = beside(3240, T.width(3240) + 34); return { x: p.x, z: p.z, h: p.h }; })();
  thing(ruinAt, 2600, () => {
    const parts = [], R = rng(1933), wall = ['#c9b98f', '#b09c74', '#d6c59c', '#988763'], { h } = ruinAt, ax = Math.sin(h), az = -Math.cos(h), ox = Math.cos(h), oz = Math.sin(h), yaw = Math.atan2(-az, ax);
    for (let row = 0; row < 7; row++) {
      const n = 5 - (row > 4 ? 2 : row > 2 ? 1 : 0);
      for (let k = 0; k < n; k++) {
        const u = (k - (n - 1) / 2) * 17 + (R() - .5) * 3, out = row * 10, x = ax * u + ox * out, z = az * u + oz * out;
        if (!clear(ruinAt.x + x, ruinAt.z + z, 14)) continue;
        const w = 13 + R() * 4, tall = 6 + R() * 3, base = Math.max(ground(ruinAt.x + x, ruinAt.z + z), 4 + row * 6), foot = Math.max(1, ground(ruinAt.x + x, ruinAt.z + z)) - 3;
        const put = (bw, bh, bd, du, y, dv, hex, vary = 0) => parts.push(box(bw, bh, bd, x + ax * du + ox * dv, y, z + az * du + oz * dv, hex, yaw, vary));
        put(w, base + tall - foot, 8, 0, (base + tall + foot) / 2, 0, wall[R() * 4 | 0], .12);
        put(w + 1, .6, 9, 0, base + tall + .3, 0, '#a9a08c');
        for (let f = 0; f < 2; f++) for (let v = -w / 2 + 1.6; v < w / 2 - 1; v += 2.7) if (R() < .9) put(1.4, 1.9, .3, v, base + 1.5 + f * 3, -4.1, '#1d1c1a');
        for (let v = -w / 2; v <= w / 2 + .1; v += w / 3) put(.8, base + tall - foot, .9, v, (base + tall + foot) / 2, -4.4, '#bdb093');
      }
    }
    return parts.length ? solid(parts) : new THREE.Group();
  });

  const beiguan = beside(52250, 0);
  thing({ x: beiguan.x, z: beiguan.z }, 1600, () => {
    const parts = [], R = rng(5202), C = ['#6e604a', '#3f382e', '#8a7a5a', '#544a3b'];
    for (let s = 51900; s < 52650; s += 9 + R() * 8) {
      const near = R() < .6, e = near ? 9 + R() * 8 : 20 + R() * 26, p = beside(s, -e), len = 9 + R() * 9, tall = 3 + R() * 3.5 + (near ? 0 : 3), yaw = Math.atan2(Math.cos(p.h), Math.sin(p.h)) + (R() - .5) * .2;
      if (!clear(p.x, p.z, 8)) continue;
      const y = Math.max(0, ground(p.x, p.z));
      for (let k = 0; k < 5; k++) { const g = new THREE.BoxGeometry(len * (1 - k * .11 - R() * .15), .55, 3.6 - k * .35, 7, 1, 2), v = g.attributes.position; for (let i = 0; i < v.count; i++) { const j = Math.sin(v.getX(i) * 2.3 + s + k) * Math.sin(v.getZ(i) * 3.1 + k * 5); v.setXYZ(i, v.getX(i) + j * .5, v.getY(i) + j * .28, v.getZ(i) * (1 + j * .3)); } g.rotateZ(.55).translate(-k * 1.1, k * .5 + tall * .3 - 1.4, (R() - .5) * 1.6).rotateY(yaw).translate(p.x - beiguan.x, y, p.z - beiguan.z); parts.push(paint(g, C[(k + (near ? 0 : 1)) % 4], .14, s + k)); }
    }
    return solid(parts, { flatShading: true });
  });

  const nanya = (() => { const s = T.near(NANYA.x, NANYA.z).s + 90, p = T.pos(s, -22, {}); return { x: p.x, z: p.z }; })();
  thing(nanya, 1500, () => {
    const NANYA = nanya, parts = [], R = rng(77), C = ['#c59a56', '#a8743e', '#d8b878', '#8a5a30', '#bf8f4e'];
    const spots = [[0, 0, 11, 3.8], [13, 5, 7, 3], [-12, 3, 6, 2.6], [20, -3, 5, 3.4], [-22, -2, 9, 2.4], [5, -9, 4, 3], [-6, 10, 5, 3.8]];
    spots.forEach(([dx, dz, h, r], i) => {
      const x = NANYA.x + dx, z = NANYA.z + dz; if (!clear(x, z, r * 1.4 + 5)) return;
      const y = Math.max(0, ground(x, z)) - .6, neck = i % 2 === 0;
      parts.push(banded(r * 1.25, r * (neck ? .55 : .8), h * .72, 9, C, i * 7 + 3).scale(1, 1.35, 1).translate(dx, y, dz));
      parts.push(banded(r * (neck ? .95 : .8), r * .25, h * .36, 5, C, i * 7 + 5, .1).translate(dx, y + h * .95, dz));
    });
    for (let i = 0; i < 26; i++) { const dx = (R() - .5) * 70, dz = (R() - .5) * 34; if (!clear(NANYA.x + dx, NANYA.z + dz, 9)) continue; parts.push(banded(1.5 + R() * 2.5, .6 + R(), .8 + R() * 1.4, 3, C, i + 40).translate(dx, Math.max(0, ground(NANYA.x + dx, NANYA.z + dz)) - .5, dz)); }
    return solid(parts, { flatShading: true });
  });

  const lighthouse = (p, tall, far) => thing(p, far, () => {
    const y = Math.max(0, ground(p.x, p.z)) - 1;
    const tube = (r0, r1, h, at, hex) => paint(new THREE.CylinderGeometry(r1, r0, h, 14).translate(0, y + at + h / 2, 0), hex);
    return solid([tube(3.1, 2.4, tall, 0, '#f4f2ea'), tube(3.2, 3.2, .7, tall, '#e8e6de'), tube(1.9, 1.9, 2.4, tall + .7, '#2c3438'), tube(2.2, .1, 1.6, tall + 3.1, '#f4f2ea'), box(12, 5, 7, 9, y + 2.5, 3, '#eceae2'), box(12.6, .5, 7.6, 9, y + 5.2, 3, '#9b9890'), box(26, 1.6, .5, 4, y + .9, -9, '#eceae2')]);
  });
  lighthouse(BITOU, 16, 4500); lighthouse(SANDIAO, 20, 3000);
  const beams = [BITOU, SANDIAO].map(p => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ color: '#fff1c0', sizeAttenuation: false, fog: false })); s.scale.setScalar(.008); s.visible = false; return { p, s, y: null }; });

  thing(geo(25.106, 121.922), 3500, () => {
    const pos = [], col = [], R = rng(1234), tone = ['#cfc8b6', '#b9b2a0', '#dbd5c4', '#a39d8d', '#c4b9a2'].map(c => new THREE.Color(c));
    const lines = [DONGJIAO, ...CLIFFLINES.map(c => c[1].map(([x, z]) => ({ x, z })))];
    for (const line of lines) {
      const pts = []; for (let i = 1; i < line.length; i++) { const a = line[i - 1], b = line[i], L = Math.hypot(b.x - a.x, b.z - a.z), n = Math.max(1, Math.ceil(L / 9)); for (let k = 0; k < n; k++) pts.push({ x: a.x + (b.x - a.x) * k / n, z: a.z + (b.z - a.z) * k / n }); }
      const cols = pts.map((p, i) => {
        const a = pts[Math.max(0, i - 2)], b = pts[Math.min(pts.length - 1, i + 2)], L = Math.hypot(b.x - a.x, b.z - a.z) || 1, nx = -(b.z - a.z) / L, nz = (b.x - a.x) / L;
        const inward = height(p.x + nx * 30, p.z + nz * 30) > height(p.x - nx * 30, p.z - nz * 30) ? 1 : -1;
        const H = clamp(height(p.x + nx * inward * 30, p.z + nz * inward * 30) + 6, 20, 44) * (.8 + R() * .35) * smooth(0, 4, Math.min(i, pts.length - 1 - i)), out = -inward * (noise(p.x / 17, p.z / 17) - .3) * 9;
        const rows = [[-2, 5], [H * .34, 2], [H * .7, -1], [H, -5], [H + 1, -16]];
        return rows.map(([y, d], k) => { const push = -inward * d + out * (k < 4 ? 1 : 0) + (R() - .5) * 2.4; return [p.x + nx * push - 0, y + (k ? (R() - .5) * 1.6 : 0), p.z + nz * push]; });
      });
      for (let i = 1; i < cols.length; i++) for (let k = 0; k < 4; k++) {
        const q = [cols[i - 1][k], cols[i][k], cols[i][k + 1], cols[i - 1][k + 1]], c = k === 3 ? new THREE.Color('#5f7043') : tone[R() * tone.length | 0];
        if (!clear(q[0][0], q[0][2], 12)) continue;
        for (const v of [q[0], q[1], q[2], q[0], q[2], q[3]]) { pos.push(v[0] - DONGJIAO[0].x, v[1], v[2] - DONGJIAO[0].z); col.push(c.r, c.g, c.b); }
      }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals();
    const m = new THREE.Mesh(g, mat({ flatShading: true, side: THREE.DoubleSide })); m.userData.at = DONGJIAO[0]; return m;
  });

  const ridges = (from, to, o) => thing(T.pos((from + to) / 2, 0, {}), 1800, () => {
    const parts = [], R = rng(from), mid = T.pos((from + to) / 2, 0, {}), P = {};
    for (let s = from; s < to; s += o.every) {
      const W = T.width(s), h = T.heading(s), c = T.coast(s), nx = Math.cos(h) * c.sign, nz = Math.sin(h) * c.sign; T.pos(s, c.sign > 0 ? W + 2 : -2, P);
      let a = 0; while (a < 500 && shoreDist(P.x + nx * a, P.z + nz * a, .5) > 0) a += 6; if (a >= 500) continue;
      const off = a + o.out[0] + R() * (o.out[1] - o.out[0]), x = P.x + nx * off + (R() - .5) * 8, z = P.z + nz * off + (R() - .5) * 8, len = o.len[0] + R() * (o.len[1] - o.len[0]);
      if (!clear(x, z, len * .6 + 6)) continue;
      const tall = o.tall[0] + R() * (o.tall[1] - o.tall[0]), yaw = Math.atan2(nx, nz) + o.yaw + (R() - .5) * .15, wid = o.wid * (.7 + R() * .6);
      const g = new THREE.BoxGeometry(wid, tall * 2, len, 1, 2, 7).toNonIndexed(), p = g.attributes.position;
      for (let i = 0; i < p.count; i++) { const u = p.getZ(i) / len + .5, v = p.getY(i), k = noise(u * 9 + s, p.getX(i)); p.setY(i, v > 0 ? v * (.35 + .65 * Math.sin(Math.PI * clamp(u * .9 + .05, 0, 1))) * (.75 + k * .5) : v); if (v > 0) p.setX(i, p.getX(i) * .45); }
      g.rotateZ(o.lean).rotateY(yaw).translate(x - mid.x, Math.max(-.2, ground(x, z)) - tall * .45, z - mid.z); g.computeVertexNormals();
      parts.push(paint(g, o.colors[R() * o.colors.length | 0], .22, s));
    }
    const m = solid(parts, { flatShading: true }); m.userData.at = mid; return m;
  });
  ridges(9000, 9500, { every: 16, out: [-14, 18], len: [14, 34], tall: [1, 2.4], wid: 3.5, yaw: .7, lean: .3, colors: ['#a99c7c', '#8f8266', '#bfae86'] });
  ridges(34500, 36900, { every: 12, out: [-24, 34], len: [18, 52], tall: [.9, 2.2], wid: 2.8, yaw: .85, lean: .5, colors: ['#726a58', '#5e5848', '#877d66', '#4d4a3e'] });

  const seaward = (s, e) => { const p = T.pos(s, -(T.width(s) + e), {}); return { x: p.x, z: p.z, h: T.pos(s, 0, {}).h }; };
  const landmark = (at, far, list) => thing(at, far, () => { const y = Math.max(0, ground(at.x, at.z)), c = Math.cos(at.h), k = Math.sin(at.h); return solid(list.map(([w, h, d, u, v, up, hex]) => box(w, h, d, u * c, y + up + h / 2, u * k, hex, -at.h).translate(-v * k, 0, v * c))); });
  landmark(seaward(21680, 14), 1800, [[14, 1, 10, 0, 0, -.6, '#b9b5a8'], [9, .7, 7, 0, 0, .4, '#cfcabc'], [4.4, 2.4, 4.4, 0, 0, 1.1, '#8d8a80'], [2.4, 11, 2.4, 0, 0, 3.5, '#d8d4c6'], [1.5, 2.2, 1.5, 0, 0, 14.5, '#d8d4c6'], [.7, 1.4, .7, 0, 0, 16.7, '#c9c4b4'], [8, 3, .7, -9, 0, .4, '#a9a498'], [8, 3, .7, 9, 0, .4, '#a9a498']]);
  landmark(seaward(22150, 120), 2600, [[46, 40, 46, -45, 0, -2, '#d9d3c2'], [46.4, 5, 46.4, -45, 0, 25, '#5d7f92'], [46, 40, 46, 45, 0, -2, '#d9d3c2'], [46.4, 5, 46.4, 45, 0, 25, '#5d7f92'], [200, 18, 30, 0, -42, -2, '#c3c6c2'], [200.4, 2, 30.4, 0, -42, 9, '#7b8a92'], [5, 92, 5, 0, 12, -2, '#e6e4dc'], [5.3, 6, 5.3, 0, 12, 72, '#b4402f'], [5.3, 6, 5.3, 0, 12, 84, '#b4402f']]);
  thing(FULONG, 1500, () => {
    const parts = [], R = rng(31), C = ['#e0523c', '#2f7fc4', '#f2b533', '#f1efe6', '#2c9a72'];
    for (let i = 0; i < 90 && parts.length < 90; i++) {
      const x = FULONG.x + (R() - .5) * 330, z = FULONG.z + (R() - .5) * 160, D = shoreDist(x, z, 0); if (D < 8 || D > 60 || !clear(x, z, 16) || riverDist(x, z) < 75) continue;
      const y = Math.max(0, ground(x, z));
      parts.push(paint(new THREE.ConeGeometry(1.7, .7, 8).translate(x - FULONG.x, y + 2.2, z - FULONG.z), C[R() * 5 | 0]), box(.1, 2.2, .1, x - FULONG.x, y + 1.1, z - FULONG.z, '#c9c9c4'));
    }
    return parts.length ? solid(parts) : new THREE.Group();
  });

  thing(WAIAO, 1400, () => {
    const parts = [], R = rng(57), C = ['#f1efe6', '#f2b533', '#3aa0c8', '#e0523c'];
    for (let i = 0; i < 300 && parts.length < 70; i++) {
      const x = WAIAO.x + (R() - .5) * 420, z = WAIAO.z + (R() - .5) * 640, D = shoreDist(x, z, .1); if (D > -4 || D < -45) continue;
      const dx = x - WAIAO.x, dz = z - WAIAO.z, ry = R() * 3;
      parts.push(box(.6, .12, 2.6, dx, .5, dz, C[R() * 4 | 0], ry), box(.45, .5, .9, dx, .8, dz, '#14181c', ry), box(.3, .3, .3, dx, 1.2, dz, '#3a2c22', ry));
    }
    return parts.length ? solid(parts) : new THREE.Group();
  });

  thing(GLIDE, 3000, () => {
    const g = new THREE.Group(), R = rng(8), C = ['#e0523c', '#f2b533', '#3aa0c8', '#7a4fb0'];
    for (let i = 0; i < 4; i++) {
      const wing = paint(new THREE.CylinderGeometry(6, 6, 2.6, 12, 1, true, -.8, 1.6).rotateX(Math.PI / 2).translate(0, -4.5, 0), C[i]), man = box(.7, 1.3, .6, 0, -6.6, 0, '#23262a');
      const m = solid([wing, man], { side: THREE.DoubleSide }); m.position.set(80 + (R() - .3) * 420, 110 + R() * 130, (R() - .5) * 600); m.rotation.y = R() * 6; g.add(m);
    }
    return g;
  });

  thing(LANYANG, 2500, () => {
    const y = Math.max(0, ground(LANYANG.x, LANYANG.z));
    const wedge = (w, h, d, x, z, hex) => { const g = new THREE.BoxGeometry(w, h, d, 6, 1, 1).toNonIndexed(), p = g.attributes.position; for (let i = 0; i < p.count; i++) if (p.getY(i) > 0) p.setY(i, -h / 2 + h * (.12 + .88 * (p.getX(i) / w + .5))); g.translate(x, y + h / 2, z); g.computeVertexNormals(); return paint(g, hex, .16, x + 3); };
    return clear(LANYANG.x, LANYANG.z, 60) ? solid([wedge(62, 30, 26, 0, 0, '#6e6a63'), wedge(30, 16, 20, 34, 24, '#8a6e56')], { roughness: .6 }) : new THREE.Group();
  });

  const island = (() => {
    const NX = 120, NZ = 56, W = 3300, D = 1700, pos = [], col = [], c = new THREE.Color();
    const bump = (x, z, cx, cz, rx, rz, h, p = 2) => { const d = Math.hypot((x - cx) / rx, (z - cz) / rz); return d < 1 ? h * (1 - d ** p) : 0; };
    const H = (x, z) => {
      const body = Math.max(bump(x, z, 150, 0, 820, 720, 398, 1.7), bump(x, z, -250, 60, 640, 560, 250, 2)), head = Math.max(bump(x, z, 1150, -40, 380, 400, 215, 2.6), bump(x, z, 800, 0, 420, 320, 105, 2)), tail = bump(x, z, -900, 120, 820, 190, 26, 4);
      const h = Math.max(body, head, tail);
      return h > 0 ? Math.max(1.5, h * (.9 + .2 * noise(x / 140, z / 140)) + (noise(x / 47, z / 47) - .5) * 16) : -30;
    };
    const at = (i, j) => { const x = (i / NX - .5) * W, z = (j / NZ - .5) * D; return [x, H(x, z), z]; };
    for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) {
      const q = [at(i, j), at(i, j + 1), at(i + 1, j + 1), at(i + 1, j)]; if (q.every(v => v[1] < 0)) continue;
      for (const tri of [[0, 1, 2], [0, 2, 3]]) {
        const [a, b, d] = tri.map(k => q[k]), y = (a[1] + b[1] + d[1]) / 3, steep = (Math.max(a[1], b[1], d[1]) - Math.min(a[1], b[1], d[1])) / 30, n = noise((a[0] + b[0]) / 90, (a[2] + d[2]) / 90);
        c.set(y < 14 ? '#9a9584' : steep > 1.25 || a[0] > 1200 && y < 150 ? '#8d8470' : n > .55 ? '#2f4f35' : '#3c5f3c').multiplyScalar(.88 + n * .3);
        for (const v of [a, b, d]) { pos.push(...v); col.push(c.r, c.g, c.b); }
      }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals();
    const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true, fog: false })), haze = { value: new THREE.Color('#9fbcd4') }, k = { value: .4 };
    m.material.onBeforeCompile = s => { s.uniforms.uHaze = haze; s.uniforms.uK = k; s.fragmentShader = 'uniform vec3 uHaze; uniform float uK;\n' + s.fragmentShader.replace('#include <dithering_fragment>', '#include <dithering_fragment>\ngl_FragColor.rgb = mix(gl_FragColor.rgb, uHaze, uK);'); };
    m.frustumCulled = false; m.visible = false;
    return { m, haze, k };
  })();

  let added = false, seen = false;
  world.layers.push({
    build: function* () {},
    update(dt, st) {
      const o = st.o;
      if (!added) { added = true; st.scene.add(island.m); for (const b of beams) st.scene.add(b.s); }
      const here = T.pos(clamp(st.s, 0, T.length - 1), 0, P);
      for (const t of things) {
        const d = Math.hypot(t.at.x - here.x, t.at.z - here.z);
        if (!t.obj && d < t.far) { t.obj = t.make(); t.base = t.obj.userData.at ?? t.at; t.y0 = t.obj.position.y; st.scene.add(t.obj); }
        if (t.obj) { t.obj.visible = d < t.far + 200; t.obj.position.set(t.base.x - o.x, t.y0 - o.y, t.base.z - o.z); }
      }
      if (st.G?.mode === 'race') { if (!seen && st.s >= 49800 && st.s < 50100) st.G.say?.('龜山島', '前方海上那座像烏龜的島', 3.5); seen = st.s >= 49800; }
      const dark = night.value > .5;
      for (const b of beams) { b.y ??= Math.max(0, height(b.p.x, b.p.z)) + 19; b.s.visible = dark && Math.hypot(b.p.x - here.x, b.p.z - here.z) < 5000; b.s.position.set(b.p.x - o.x, b.y - o.y, b.p.z - o.z); }
      const cam = st.cam.position, dx = GUISHAN.x - o.x - cam.x, dz = GUISHAN.z - o.z - cam.z, L = Math.hypot(dx, dz), far = Math.min(L, 7600), k = far / L, m = island.m;
      m.visible = L < 24000; m.scale.set(k * 1.25, k * 1.45, k * 1.25); m.position.set(cam.x + dx * k, cam.y + (-o.y - cam.y) * k, cam.z + dz * k);
      const fog = st.scene.fog; if (fog) island.haze.value.copy(fog.color); island.k.value = clamp(.06 + L / 60000 + (fog?.far < 6000 ? 1 - fog.far / 6000 : 0), 0, .97);
    },
    dispose() {},
  });
}
