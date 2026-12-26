import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { clamp, noise, rng, smooth } from '../track.js';
import { night } from '../relief.js';
import { weather } from '../weather.js';
import { HOUSES } from './houses.js';
import { LAKE_RINGS, CABLE } from './data.js';
import { regreen } from './ground.js';
import { material as townSkin } from '../east/towns.js';
import { SETTLE, SHOPS, TEA, WL } from './config.js';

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


const CELL = 6;
const shoreField = () => {
  const rings = LAKE_RINGS, pts = rings.flat();
  const x0 = Math.min(...pts.map(p => p[0])) - 240, z0 = Math.min(...pts.map(p => p[1])) - 240, nx = Math.ceil((Math.max(...pts.map(p => p[0])) + 240 - x0) / CELL), nz = Math.ceil((Math.max(...pts.map(p => p[1])) + 240 - z0) / CELL);
  const wet = new Uint8Array(nx * nz), D = new Float32Array(nx * nz).fill(1e5);
  for (let j = 0; j < nz; j++) {
    const z = z0 + j * CELL + .013, xs = [];
    for (const r of rings) for (let i = 1; i < r.length; i++) { const a = r[i - 1], b = r[i]; if ((a[1] > z) !== (b[1] > z)) xs.push(a[0] + (z - a[1]) / (b[1] - a[1]) * (b[0] - a[0])); }
    xs.sort((a, b) => a - b);
    for (let k = 0; k + 1 < xs.length; k += 2) for (let i = Math.max(0, Math.ceil((xs[k] - x0) / CELL)); i <= Math.min(nx - 1, (xs[k + 1] - x0) / CELL); i++) wet[j * nx + i] = 1;
  }
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const k = j * nx + i; if (i && wet[k] !== wet[k - 1] || i < nx - 1 && wet[k] !== wet[k + 1] || j && wet[k] !== wet[k - nx] || j < nz - 1 && wet[k] !== wet[k + nx]) D[k] = CELL / 2; }
  const relax = (k, n, w) => { if (D[n] + w < D[k]) D[k] = D[n] + w; };
  for (let j = 1; j < nz; j++) for (let i = 1; i < nx - 1; i++) { const k = j * nx + i; relax(k, k - 1, CELL); relax(k, k - nx, CELL); relax(k, k - nx - 1, CELL * 1.41); relax(k, k - nx + 1, CELL * 1.41); }
  for (let j = nz - 2; j >= 0; j--) for (let i = nx - 2; i > 0; i--) { const k = j * nx + i; relax(k, k + 1, CELL); relax(k, k + nx, CELL); relax(k, k + nx + 1, CELL * 1.41); relax(k, k + nx - 1, CELL * 1.41); }
  for (let k = 0; k < D.length; k++) if (wet[k]) D[k] = -D[k];
  return (x, z) => {
    const u = (x - x0) / CELL, v = (z - z0) / CELL; if (u < 0 || v < 0 || u >= nx - 1 || v >= nz - 1) return 1e5;
    const i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * nx + i;
    return (D[k] * (1 - a) + D[k + 1] * a) * (1 - b) + (D[k + nx] * (1 - a) + D[k + nx + 1] * a) * b;
  };
};

export default function (world) {
  const T = world.T;
  const ground = (x, z) => world.land.surface(x, z).h;
  const clear = (x, z, r) => world.roadDist(x, z) > r;
  const frame = (s, side, e) => { const W = T.width(s), h = T.heading(s), p = T.pos(s, side > 0 ? W + e : -e, {}); return { x: p.x, z: p.z, h, nx: Math.cos(h) * side, nz: Math.sin(h) * side }; };
  const TERRACES = [[11640, 11920], [12540, 12820]];
  const terraced = (s, signed, e) => signed > 0 && e > 2 && e < 52 && within(TERRACES, s);
  const facing = f => Math.atan2(-f.nx, -f.nz);
  const within = (list, s) => list.some(([a, b]) => s >= a && s < b);
  const things = [];
  const thing = (p, far, make) => things.push({ at: p, far, make, obj: null, added: false });
  const toward = (p, s) => { const t = clamp(s, 0, T.length - 1), c = T.pos(t, T.width(t) / 2, {}); return Math.atan2(c.x - p.x, c.z - p.z); };
  const floor = p => ground(p.x, p.z);
  const tube = (r0, r1, h, x, y, z, hex, n = 16) => paint(new THREE.CylinderGeometry(r1, r0, h, n).translate(x, y + h / 2, z), hex, .06);
  const roadY = s => T.pos(s, T.axis(s), {}).y;
  const lake = shoreField();
  const lakeSide = s => { const a = frame(s, 1, 45), b = frame(s, -1, 45); return lake(a.x, a.z) < lake(b.x, b.z) ? 1 : -1; };
  const snap = (lat, lon) => { const p = geo(lat, lon); let s = 0, best = 1e18; const c = {}; for (let u = 0; u < T.length - 1; u += 10) { T.pos(u, T.axis(u), c); const d = (c.x - p.x) ** 2 + (c.z - p.z) ** 2; if (d < best) best = d, s = u; } return { p, s, d: Math.sqrt(best) }; };

  const temple = snap(23.8700, 120.9277), centre = snap(23.8520, 120.9021), pagoda = snap(23.8420, 120.9208), lalu = { x: -59040, z: 134750 }, shuishe = geo(23.8644, 120.9119), ita = geo(23.8489, 120.9355), xuan = geo(23.8530, 120.9130);
  temple.side = -lakeSide(temple.s); temple.f = frame(temple.s, temple.side, 24);
  centre.side = lakeSide(centre.s); centre.f = frame(centre.s, centre.side, 27);
  const pads = [temple, centre].map(m => ({ x: m.f.x, z: m.f.z, y: roadY(m.s) - .4, ux: Math.sin(m.f.h), uz: -Math.cos(m.f.h) }));
  {
    const c = {};
    world.shapers.push((x, z, h) => {
      const d = lake(x, z);
      if (d < 1e4) {
        const q = d < 14 ? T.near(x, z) : null;
        if (q && q.dist < 13) return h;
        if (d < 0) h = Math.min(h, WL - .7 - Math.min(7, -d * .16));
        else if (d < 14) h = Math.max(h, WL + Math.min(1.4, .1 + d * .12));
      }
      if (d >= 0) for (const [a, b] of SHOPS) {
        const q = T.near(x, z);
        if (q.s < a - 30 || q.s > b + 30 || q.dist > 40) continue;
        const e = q.dist - T.width(q.s) / 2, k = (1 - smooth(16, 28, e)) * smooth(a - 30, a, q.s) * (1 - smooth(b, b + 30, q.s));
        if (e > 1) h += (roadY(q.s) - .12 - h) * k;
      }
      if (d >= 0) for (const [a, b] of TERRACES) {
        const q = T.near(x, z);
        if (q.s < a - 20 || q.s > b + 20 || q.dist > 80) continue;
        const c = T.pos(q.s, T.axis(q.s)), head = T.heading(q.s), signed = (x - c.x) * Math.cos(head) + (z - c.z) * Math.sin(head), e = Math.abs(signed) - T.width(q.s) / 2;
        if (signed > 0 && e > 1) h += (c.y + Math.max(0, e - 5) * .24 - h) * smooth(1, 5, e) * (1 - smooth(50, 70, e)) * smooth(a - 20, a, q.s) * (1 - smooth(b, b + 20, q.s));
      }
      for (const p of pads) {
        const dx = x - p.x, dz = z - p.z, u = Math.abs(dx * p.ux + dz * p.uz), v = Math.abs(dx * p.uz - dz * p.ux);
        if (u > 75 || v > 45) continue;
        const k = (1 - smooth(52, 75, u)) * (1 - smooth(20, 45, v)), road = T.near(x, z);
        if (road.dist > 9) h += (p.y - h) * k;
      }
      return h;
    });
  }

  const courses = (w, h, base, mortar) => {
    const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'), R = rng(419); g.fillStyle = mortar; g.fillRect(0, 0, w, h);
    for (let y = 0, row = 0; y < h; y += 32, row++) for (let x = row % 2 ? -32 : 0; x < w; x += 64) { g.fillStyle = base[R() * base.length | 0]; g.fillRect(x + 2, y + 2, 60, 28); for (let n = 0; n < 40; n++) { g.fillStyle = R() < .5 ? '#00000022' : '#ffffff18'; g.fillRect(x + 3 + R() * 56, y + 3 + R() * 24, 1 + R() * 4, 1 + R() * 3); } }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t;
  };
  const stoneTex = courses(256, 256, ['#8d8273', '#7b7268', '#9b8f7d', '#6f685f', '#877560'], '#c2bbac'); stoneTex.repeat.set(.45, .45);
  const tileTex = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); g.fillStyle = '#3f4a47'; g.fillRect(0, 0, 64, 64);
    for (let x = 0; x < 64; x += 16) { g.fillStyle = '#69766f'; g.fillRect(x + 3, 0, 8, 64); g.fillStyle = '#242b29'; g.fillRect(x + 13, 0, 3, 64); for (let y = 0; y < 64; y += 16) { g.fillStyle = '#2b3331'; g.fillRect(x + 3, y, 8, 2); } }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t;
  })();
  const masonry = new THREE.MeshStandardMaterial({ map: stoneTex, roughness: 1 }), tiles = new THREE.MeshStandardMaterial({ map: tileTex, roughness: .8, side: THREE.DoubleSide });
  const block = (w, h, d, x, y, z) => { const g = new THREE.BoxGeometry(w, h, d), uv = g.attributes.uv, p = g.attributes.position, n = g.attributes.normal; g.translate(x, y, z); for (let i = 0; i < uv.count; i++) { const side = Math.abs(n.getX(i)) > .5; uv.setXY(i, side ? p.getZ(i) : p.getX(i), Math.abs(n.getY(i)) > .5 ? p.getZ(i) : p.getY(i)); } return g.toNonIndexed(); };
  const roof = (w, d, y, rise, lift) => {
    const P0 = [], U = [], N = 24, M = 6, at3 = (i, j, k) => { const u = i / N * 2 - 1, v = j / M, e = Math.abs(u) ** 3; return [u * (w / 2) * (1 - .2 * (1 - v)) + u * e * lift * .5 * v, y + rise * (1 - v) - rise * .35 * Math.sin(v * Math.PI) * .5 + lift * e * (.55 + .45 * v), k * (d / 2) * v]; };
    for (const k of [-1, 1]) for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) { const q = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j], [i + 1, j + 1], [i, j + 1]]; for (const [a, c] of q) { const v = at3(a, c, k); P0.push(...v); U.push(v[0] * 1.1, c / M * d * .6); } }
    for (const i of [0, N]) for (let j = 0; j < M; j++) { const a = at3(i, j, -1), b = at3(i, j + 1, -1), c = at3(i, j + 1, 1), e = at3(i, j, 1); for (const v of [a, b, c, a, c, e]) { P0.push(...v); U.push(v[2], v[1]); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P0, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.computeVertexNormals();
    const ridge = []; for (let i = 0; i < 20; i++) { const u0 = i / 20 * 2 - 1, u1 = (i + 1) / 20 * 2 - 1, f = u => [u * (w / 2) * .8 + u * Math.abs(u) ** 3 * 0, y + rise + lift * Math.abs(u) ** 3 * .55], a = f(u0), b = f(u1), L = Math.hypot(b[0] - a[0], b[1] - a[1]); ridge.push(paint(new THREE.BoxGeometry(L + .08, .34, .34).rotateZ(Math.atan2(b[1] - a[1], b[0] - a[0])).translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + .1, 0), '#b4552f', .1)); }
    for (const k of [-1, 1]) for (const t of [.16, -.16]) ridge.push(paint(new THREE.ConeGeometry(.16, 1.5, 6).rotateZ(-k * (1 - t * 2)).translate(k * (w * .4 + .45), y + rise + lift * .55 + .55 + t, 0), '#b4552f'));
    return { g, ridge };
  };

  const goldTex = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); g.fillStyle = '#c98a14'; g.fillRect(0, 0, 64, 64);
    for (let x = 0; x < 64; x += 16) { g.fillStyle = '#f2bc34'; g.fillRect(x + 3, 0, 8, 64); g.fillStyle = '#8a5a0c'; g.fillRect(x + 13, 0, 3, 64); for (let y = 0; y < 64; y += 16) { g.fillStyle = '#a9700f'; g.fillRect(x + 3, y, 8, 2); } }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t;
  })();
  const gold = new THREE.MeshStandardMaterial({ map: goldTex, roughness: .5, metalness: .25, emissive: '#3a2604', side: THREE.DoubleSide });

  const hall = (wall, tile, w, d, y0, h, x, z, tiers) => {
    const RED = '#b3261b', put = (g, list = wall) => list.push(g.translate(x, 0, z));
    put(box(w, h, d - 2, 0, y0 + h / 2, -1, '#c23a26', .06));
    for (let u = -w / 2 + .6; u <= w / 2 - .5; u += (w - 1.2) / Math.round(w / 4.5)) put(paint(new THREE.CylinderGeometry(.34, .38, h, 10).translate(u, y0 + h / 2, d / 2), RED));
    for (let u = -w / 2 + 2.8; u < w / 2 - 2; u += (w - 1.2) / Math.round(w / 4.5)) { put(box(2.4, h * .7, .15, u, y0 + h * .35, d / 2 - 1.95, '#5a1710')); put(box(1.7, h * .45, .18, u, y0 + h * .42, d / 2 - 1.93, '#d9a43a')); }
    put(box(w + .8, .9, d + .8, 0, y0 + h + .1, 0, '#2f6f5c', .2)); put(box(w + 1.2, .25, d + 1.2, 0, y0 + h + .65, 0, '#e8b942'));
    let top = y0 + h + .7;
    for (let n = 0; n < tiers; n++) {
      const k = 1 - n * .26, r = roof(w * k + 4, d * k + 3.5, top, 2.4, 2.2);
      put(r.g, tile); for (const p of r.ridge) { const c = p.attributes.color; for (let i = 0; i < c.count; i++) c.setXYZ(i, .72, .44, .03); put(p); }
      if (n < tiers - 1) { put(box(w * (k - .26), 2.4, d * (k - .26), 0, top + 3, 0, '#c23a26', .06)); put(box(w * (k - .26) + .6, .5, d * (k - .26) + .6, 0, top + 4.3, 0, '#2f6f5c', .2)); top += 4.4; }
    }
  };
  const textured = (list, mat) => { const m = new THREE.Mesh(mergeGeometries(list), mat); m.receiveShadow = true; m.userData.shared = true; return m; };

  thing(temple.f, 2500, () => {
    const wall = [], tile = [], STONE = '#d8d2c2';
    wall.push(box(96, 9, 34, 0, -3.4, -4, STONE, .1), box(30, 1, 5, 0, .4, 14.5, '#c8c1ae'), box(26, .9, 4, 0, -.2, 16.5, '#c8c1ae'));
    hall(wall, tile, 34, 12, 3.2, 7.5, 0, -10, 3);
    wall.push(box(40, 3.2, 16, 0, 2.6, -10, STONE, .1));
    for (const k of [-1, 1]) {
      hall(wall, tile, 17, 9, 1.1, 5.6, k * 32, -5, 2);
      wall.push(box(2.6, 1.4, 3.4, k * 9, 1.8, 11, STONE, .1));
      const L = (g, x, y, z) => wall.push(g.translate(k * 9 + x, y, z)), RED = '#c0291c';
      L(paint(new THREE.SphereGeometry(1.5, 12, 9).scale(.85, 1.15, 1), RED, .15), 0, 3.9, 10.6);
      L(paint(new THREE.SphereGeometry(1.15, 12, 9), RED, .15), 0, 5.8, 11.4);
      for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283; L(paint(new THREE.SphereGeometry(.42, 6, 5), '#9d1f14', .2), Math.cos(a) * 1.05, 5.75 + Math.sin(a) * 1.05, 11.1); }
      for (const u of [-.75, .75]) L(paint(new THREE.CylinderGeometry(.34, .42, 2, 8), RED, .15), u, 3.2, 12);
      for (const u of [-.45, .45]) L(paint(new THREE.SphereGeometry(.2, 6, 5), '#f4e6b0'), u, 6.15, 12.4);
      for (let u = 13; u < 46; u += 3) wall.push(box(.3, 1.3, .3, k * u, 1.6, 12.6, STONE), box(3, .2, .2, k * (u + 1.5), 2.15, 12.6, STONE));
    }
    for (const x of [-10.5, -4, 4, 10.5]) wall.push(paint(new THREE.CylinderGeometry(.55, .65, x * x > 50 ? 7 : 9.4, 10).translate(x, x * x > 50 ? 4 : 5.2, 16), '#b3261b'), box(1.7, .9, 1.7, x, .9, 16, STONE));
    for (const [x, w, y] of [[0, 9.4, 10], [-7.3, 8, 7.6], [7.3, 8, 7.6]]) {
      wall.push(box(w, 1.3, .8, x, y - .4, 16, '#2f6f5c', .25), box(w * .5, 1, .9, x, y - .4, 16.02, '#e8b942'));
      const r = roof(w, 3, y + .3, 1.2, 1.4); tile.push(r.g.translate(x, 0, 16)); for (const p of r.ridge) wall.push(p.translate(x, 0, 16));
    }
    const g = new THREE.Group(); g.add(solid(wall), textured(tile, gold)); g.rotation.y = facing(temple.f); g.userData.y = pads[0].y + .2; return g;
  });

  thing(centre.f, 2500, () => {
    const parts = [], Q = quads(), wing = (x0, len, z0, depth, rise, lean) => {
      const N = 40, M = 10, at3 = (i, j, drop) => { const u = i / N, v = j / M * 2 - 1, H = rise * Math.pow(Math.max(0, Math.sin(Math.PI * (.04 + u * .92))), .9) * (1 - lean * u); return [x0 + u * len, H * (1 - .18 * v * v) + .6 - drop, z0 + v * depth / 2 + Math.sin(u * 3.2) * 6]; };
      for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) {
        const turf = j > 0 && j < M - 1, k = noise(i / 3.3 + j * .7, j / 2.1);
        Q.quad(at3(i, j, 0), at3(i, j + 1, 0), at3(i + 1, j + 1, 0), at3(i + 1, j, 0), turf ? k > .55 ? '#557a36' : k > .42 ? '#4d7232' : '#5d8040' : '#d9d5c9');
        Q.quad(at3(i, j, 2.1), at3(i + 1, j, 2.1), at3(i + 1, j + 1, 2.1), at3(i, j + 1, 2.1), '#a9a599');
      }
      for (let i = 0; i < N; i++) for (const j of [0, M]) Q.quad(at3(i, j, 0), at3(i + 1, j, 0), at3(i + 1, j, 2.1), at3(i, j, 2.1), '#e6e2d5');
      for (const i of [0, N]) for (let j = 0; j < M; j++) Q.quad(at3(i, j, 0), at3(i, j + 1, 0), at3(i, j + 1, 2.1), at3(i, j, 2.1), '#e6e2d5');
      for (const [u0, u1] of [[.03, .2], [.8, .97]]) for (let i = Math.round(u0 * N); i < Math.round(u1 * N); i++) { const a = at3(i, M / 2, 2.1); parts.push(box(len / N + .05, Math.max(.2, a[1]), depth * .5, a[0] + len / N / 2, a[1] / 2, a[2], '#cbc7ba', .08)); }
      for (let i = Math.round(.2 * N); i < Math.round(.8 * N); i += 3) { const a = at3(i, M / 2, 2.1); parts.push(box(len / N * 2.8, 3.6, .3, a[0] + len / N * 1.5, 1.8, a[2] - depth * .2, '#38505c', .25), box(.2, 3.7, .45, a[0], 1.85, a[2] - depth * .2, '#e4e1d6')); }
    };
    wing(-56, 72, -6, 15, 19, .12); wing(-4, 60, 7, 13, 14, .3);
    parts.push(box(116, .5, 34, 0, -.1, 0, '#c2bcae', .12), box(40, .2, 8, 6, .3, 12, '#4f7f86'));
    const g = new THREE.Group(); g.add(solid(parts, { roughness: .85 }), solid([Q.geometry()], { side: THREE.DoubleSide, roughness: .85 })); g.rotation.y = facing(centre.f); g.userData.y = pads[1].y; return g;
  });

  const pagodaAt = { x: -58990, z: 136719 };
  const sight = (() => { const c = T.pos(31400, T.axis(31400), {}), dx = pagodaAt.x - c.x, dz = pagodaAt.z - c.z; return (x, z) => { const t = clamp(((x - c.x) * dx + (z - c.z) * dz) / (dx * dx + dz * dz), 0, 1); return Math.hypot(x - c.x - dx * t, z - c.z - dz * t) < 14 + 16 * t; }; })();
  thing(pagodaAt, 6000, () => {
    const parts = [tube(17, 14, 16, 0, -10, 0, '#cfc8b4', 8), tube(15, 15, 1.2, 0, 6, 0, '#e4ddc8', 8)];
    let y = 7.2;
    for (let i = 0; i < 9; i++) {
      const r = 10 - i * .58;
      parts.push(tube(r, r * .97, 6, 0, y, 0, '#f1e3c4', 8), tube(r + 3.4, r * .8, 2.1, 0, y + 5.6, 0, '#d8862a', 8), tube(r + 3.5, r + 3.5, .35, 0, y + 5.3, 0, '#a9361f', 8));
      for (let k = 0; k < 8; k++) { const a = (k + .5) / 8 * 6.283; parts.push(box(r * .34, 3, .4, 0, y + 2.6, r * .93, '#7a2a1c').rotateY(a), paint(new THREE.ConeGeometry(.5, 1.8, 5).translate(Math.sin(a - .39) * (r + 3.4), y + 6.3, Math.cos(a - .39) * (r + 3.4)), '#e8a83c')); }
      y += 7.2;
    }
    parts.push(tube(3, .6, 6, 0, y, 0, '#d9a62c', 8), tube(.35, .2, 11, 0, y + 5, 0, '#d9a62c', 6));
    for (let k = 0; k < 4; k++) parts.push(paint(new THREE.TorusGeometry(1.5 - k * .2, .25, 6, 12).rotateX(Math.PI / 2).translate(0, y + 7 + k * 2, 0), '#e8b942'));
    const m = solid(parts); m.scale.setScalar(.66); m.userData.y = floor(pagodaAt) - 1; return m;
  });

  const clumpGeo = (() => { const g = new THREE.IcosahedronGeometry(1, 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const k = 1 + (noise(p.getX(i) * 3.1 + p.getY(i) * 2, p.getZ(i) * 3.1) - .5) * .7; p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, p.getZ(i) * k); } g.computeVertexNormals(); return g; })();
  thing(lalu, 5000, () => {
    const parts = [], R = rng(77);
    parts.push(paint(new THREE.CylinderGeometry(30, 36, 5, 28).translate(0, .5, 0), '#8d8674', .3), paint(new THREE.SphereGeometry(28, 24, 8, 0, 6.3, 0, Math.PI / 2).scale(1, .3, 1).translate(0, 2.8, 0), '#4d6b2e', .3));
    for (let i = 0; i < 90; i++) { const a = R() * 6.283, r = Math.sqrt(R()) * 25, k = 3 + R() * 3.6, x = Math.cos(a) * r, z = Math.sin(a) * r; parts.push(paint(clumpGeo.clone().scale(k, k * 1.25, k).translate(x, 6 + (1 - r / 28) * 9 + R() * 3, z), ['#27461f', '#355a27', '#44682c', '#2f5024'][R() * 4 | 0], .35)); }
    for (let i = 0; i < 44; i++) { const a = i / 44 * 6.283; parts.push(box(6.4, .5, 3, 0, .6, 45, '#a98a5c', .3).rotateY(a), box(.3, 1.6, .3, 0, 1.2, 46.3, '#7a5f3c').rotateY(a)); }
    const deer = (p, k) => [box(1, 1, 2.2, 0, 1.6, 0, '#f4f2ea'), box(.5, 1.3, .6, 0, 2.5, 1.1, '#f4f2ea'), box(.55, .55, .9, 0, 3.2, 1.45, '#f4f2ea'), ...[-.35, .35].flatMap(u => [-.8, .8].map(v => box(.2, 1.2, .2, u, .6, v, '#e6e2d6'))), box(.12, .9, .12, -.3, 3.8, 1.3, '#cbbf9e'), box(.12, .9, .12, .3, 3.8, 1.3, '#cbbf9e')].map(g => g.scale(k, k, k).translate(p[0], p[1], p[2]));
    parts.push(...deer([8, 3.4, 32], 1.6), ...deer([-14, 3.4, 29], 1.3));
    for (const [tx, tz] of [[-58645, 135716], [-59252, 133737]]) { const yaw = Math.atan2(tx - lalu.x, tz - lalu.z); parts.push(box(3.4, .4, 18, 0, .6, 54, '#b5946a', .2).rotateY(yaw), box(12, .4, 3.4, 0, .6, 63, '#b5946a', .2).rotateY(yaw)); for (const u of [-1.5, 1.5]) for (let v = 47; v <= 63; v += 4) parts.push(box(.3, 1.8, .3, u, .9, v, '#6b5535').rotateY(yaw)); }
    const m = solid(parts); m.scale.set(3.4, 3, 3.4); m.userData.y = WL - 1.6;
    m.material = m.material.clone(); m.material.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <fog_fragment>', 'vec3 sharp = gl_FragColor.rgb;\n#include <fog_fragment>\ngl_FragColor.rgb = mix(sharp, gl_FragColor.rgb, .3);'); }; m.material.customProgramCacheKey = () => 'sunmoon-lalu';
    return m;
  });

  const shoreNear = (p, r = 420) => {
    let best = null, b = 1e9;
    for (let x = p.x - r; x <= p.x + r; x += 8) for (let z = p.z - r; z <= p.z + r; z += 8) { const d = Math.hypot(x - p.x, z - p.z); if (d < b && d <= r && Math.abs(lake(x, z)) < 6) b = d, best = { x, z }; }
    if (!best) return null;
    const gx = lake(best.x + 9, best.z) - lake(best.x - 9, best.z), gz = lake(best.x, best.z + 9) - lake(best.x, best.z - 9), L = Math.hypot(gx, gz) || 1;
    return { x: best.x, z: best.z, ox: -gx / L, oz: -gz / L };
  };
  const boat = (parts, x, z, yaw, hue, k = 1) => {
    const put = g => parts.push(g.scale(k, k, k).rotateY(yaw).translate(x, 0, z));
    put(box(4.2, 1.2, 12, 0, .5, 0, '#f2f0e8', .05)); put(paint(new THREE.CylinderGeometry(.01, 2.1, 3.4, 4).rotateX(Math.PI / 2).rotateZ(Math.PI / 4).scale(1, .42, 1).translate(0, .5, 7.7), '#f2f0e8'));
    put(box(4.3, .35, 12.2, 0, .35, 0, hue)); put(box(3.6, 1.5, 7.6, 0, 1.8, -.8, '#2c4350', .1));
    for (let v = -4.4; v <= 3; v += 1.85) put(box(3.72, 1.5, .14, 0, 1.8, v, '#e8e6de'));
    put(box(4.4, .3, 9, 0, 2.75, -.6, '#fbfaf4', .06)); put(box(4.46, .14, 9.06, 0, 2.58, -.6, hue, .1)); put(box(2, .8, 2, 0, 3.2, 1.6, '#f2f0e8'));
  };
  const HUES = ['#b7372c', '#1f5f8b', '#2f7a58', '#d8871f', '#7a3f6b'];
  const piers = [shuishe, ita, xuan].map(p => shoreNear(p)).filter(Boolean).map(p => ({ ...p, x: p.x + p.ox * 30, z: p.z + p.oz * 30 }));
  piers.forEach((pier, n) => thing(pier, 3000, () => {
    const parts = [], yaw = Math.atan2(pier.ox, pier.oz), c = Math.cos(yaw), s = Math.sin(yaw), R = rng(31 + n);
    const at3 = (u, v) => [u * c + v * s, -u * s + v * c], put = g => parts.push(g.rotateY(yaw));
    put(box(5, .5, 52, 0, .7, 22, '#a48455', .3)); put(box(46, .5, 5, 0, .7, 48, '#a48455', .3)); put(box(26, .5, 8, 0, .8, 3, '#b9b2a0', .2)); put(box(5, .5, 30, 0, .7, -18, '#a48455', .3));
    for (let v = 0; v <= 46; v += 5) for (const u of [-2.4, 2.4]) put(box(.25, 1.5, .25, u, 1.3, v, '#5d4a30'));
    for (const u of [-2.4, 2.4]) put(box(.12, .12, 46, u, 2, 23, '#e8e4d8'));
    for (const u of [-10, 0, 10]) { for (const a of [-4, 4]) for (const b of [-2.5, 2.5]) put(box(.25, 3, .25, u + a, 2.4, 3 + b, '#7b2e22')); put(paint(new THREE.ConeGeometry(6.4, 1.8, 4).rotateY(Math.PI / 4).scale(1.05, 1, .7).translate(u, 4.7, 3), n === 1 ? '#8a4a2c' : '#2f6f5c', .2)); }
    for (let i = 0; i < 6; i++) { const u = -22 + i * 8.8 + (R() - .5) * 2, v = i % 2 ? 57 : 39; const p = at3(u, v); boat(parts, p[0], p[1], yaw + (R() - .5) * .3 + (i % 2 ? Math.PI : 0), HUES[R() * 5 | 0], 1.45); }
    const m = solid(parts); m.userData.y = WL; return m;
  }));

  const cruisers = (() => {
    const out = [], R = rng(404);
    for (const p of [shuishe, ita, lalu, xuan, shuishe]) {
      let c = null;
      for (let k = 0; k < 200 && !c; k++) { const x = p.x + (R() - .5) * 900, z = p.z + (R() - .5) * 900; if (lake(x, z) < -130) c = { x, z }; }
      if (c) out.push({ ...c, r: 45 + R() * 50, a: R() * 6.3, w: (R() < .5 ? -1 : 1) * (.02 + R() * .02), hue: HUES[out.length % 5], obj: null });
    }
    for (const [r, a, w] of [[165, .4, .03], [215, 3.3, -.024], [290, 1.9, .02]]) out.push({ x: lalu.x, z: lalu.z, r, a, w, hue: HUES[out.length % 5], obj: null });
    return out;
  })();
  const wake = new THREE.MeshBasicMaterial({ color: '#e8f4f0', transparent: true, opacity: .42, depthWrite: false });
  const boats = () => cruisers.map(b => { const parts = []; boat(parts, 0, 0, 0, b.hue, 2); const g = new THREE.Group(); const trail = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), wake); const t = new THREE.BufferGeometry().setFromPoints([[-2.8, .12, -11], [2.8, .12, -11], [13, .12, -62], [-2.8, .12, -11], [13, .12, -62], [-13, .12, -62]].map(v => new THREE.Vector3(...v))); trail.geometry = t; g.add(solid(parts), trail); b.obj = g; return g; });

  const cable = (() => {
    const pts = [], out = { towers: [], line: [], cars: [] };
    for (let i = 1; i < CABLE.length; i++) pts.push(CABLE[i - 1]);
    pts.push(CABLE.at(-1) ?? [0, 0]);
    let L = 0; const acc = [0]; for (let i = 1; i < pts.length; i++) { L += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); acc.push(L); }
    out.at = d => { let i = 1; while (i < pts.length - 1 && acc[i] < d) i++; const k = clamp((d - acc[i - 1]) / (acc[i] - acc[i - 1] || 1), 0, 1); return [pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * k, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * k]; };
    out.length = L; return out;
  })();
  const cableAt = { x: cable.at(120)[0], z: cable.at(120)[1] };
  let line = null;
  thing(cableAt, 5000, () => {
    const g = new THREE.Group(), parts = [], n = Math.max(2, Math.round(Math.min(cable.length, 1700) / 230)), tops = [];
    for (let i = 0; i <= n; i++) {
      const [x, z] = cable.at(Math.min(cable.length, 1700) * i / n), base = ground(x, z), h = i ? 46 : 16;
      tops.push({ x, y: base + h, z });
      parts.push(tube(2.4, 1.3, h, x - cableAt.x, base - 2, z - cableAt.z, '#d8d6cc', 8), box(9, 1.4, 2.4, x - cableAt.x, base + h - 1.5, z - cableAt.z, '#c0392b'));
    }
    const P = [];
    for (let i = 0; i < n; i++) for (let k = 0; k < 14; k++) for (const t of [k / 14, (k + 1) / 14]) { const a = tops[i], b = tops[i + 1]; P.push(a.x + (b.x - a.x) * t - cableAt.x, a.y + (b.y - a.y) * t - 26 * t * (1 - t), a.z + (b.z - a.z) * t - cableAt.z); }
    for (let i = 0; i < P.length; i += 6) { const a = new THREE.Vector3(P[i], P[i + 1], P[i + 2]), b = new THREE.Vector3(P[i + 3], P[i + 4], P[i + 5]), m = a.clone().add(b).multiplyScalar(.5), d = b.clone().sub(a), l = d.length(); parts.push(paint(new THREE.BoxGeometry(.45, .45, l).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), d.normalize())).translate(m.x, m.y, m.z), '#3b3f42')); }
    g.add(solid(parts));
    const car = []; car.push(box(3.6, 3, 4.2, 0, -5, 0, '#d83a2c', .08), box(3.7, 1.3, 4.3, 0, -4.4, 0, '#9fc7d6'), box(3.8, .4, 4.4, 0, -3.3, 0, '#f4f1e8'), box(.3, 3.4, .3, 0, -1.6, 0, '#3b3f42'));
    const shell = solid(car), cars = [];
    for (let i = 0; i < 9; i++) { const c = shell.clone(); c.scale.setScalar(1.35); g.add(c); cars.push(c); }
    line = { cars, tops, t: 0 };
    g.userData.y = 0; return g;
  });

  const NAMES = ['湖畔茶屋', '紅玉紅茶行', '青龍阿婆茶葉蛋', '曲腰魚餐館', '晨霧民宿', '泊岸咖啡', '山胞手作坊', '月牙麻糬', '杵音小米酒', '蜜香紅茶冰', '環湖商行', '朝霧豆花', '白鹿紀念品', '老碼頭便當'];
  const signs = (() => {
    const c = document.createElement('canvas'); c.width = 512; c.height = 64 * NAMES.length; const g = c.getContext('2d');
    const BACK = ['#b5372b', '#f2e4bf', '#1f5f8b', '#2f7a58', '#e08a1e', '#f4f4f0', '#6d3b7a', '#c94f6d', '#1d1d24', '#d9b21f', '#8a4b2a', '#177c78', '#e9e2cf', '#d2502f'], DARK = [1, 5, 9, 12];
    NAMES.forEach((name, i) => { g.fillStyle = BACK[i]; g.fillRect(0, i * 64, 512, 64); g.fillStyle = DARK.includes(i) ? '#4a2318' : '#ffffff'; g.font = 'bold 46px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(name, 256, i * 64 + 34); });
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
    return new THREE.MeshStandardMaterial({ map: t, emissive: '#ffffff', emissiveMap: t, emissiveIntensity: .12, roughness: .8 });
  })();
  const board = (i, w, h) => { const g = new THREE.PlaneGeometry(w, h), uv = g.attributes.uv; for (let k = 0; k < uv.count; k++) uv.setY(k, 1 - (i + 1 - uv.getY(k)) / NAMES.length); return g; };

  const paving = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'), R = rng(233); g.fillStyle = '#6d675e'; g.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 256; y += 32) for (let x = 0; x < 256; x += 32) { g.fillStyle = ['#a89c8a', '#b2a794', '#9e9382', '#a9806c', '#afa593'][R() * R() * 5 | 0]; g.fillRect(x + 1, y + 1, 30, 30); for (let n = 0; n < 26; n++) { g.fillStyle = R() < .5 ? '#00000020' : '#ffffff20'; g.fillRect(x + 2 + R() * 27, y + 2 + R() * 27, 2, 2); } }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8;
    return new THREE.MeshStandardMaterial({ map: t, roughness: 1, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3 });
  })();

  const bulbs = new THREE.MeshBasicMaterial({ vertexColors: true });
  const glass = new THREE.MeshBasicMaterial({ color: '#ffd58a' });
  const bodies = std({ side: THREE.DoubleSide });
  const leaves = std({ side: THREE.DoubleSide, roughness: .85 });
  const lamps = new Set();

  const teaRow = (() => {
    const R = rng(61), Q = quads(), N = 7;
    Q.quad([-2.2, .1, .72], [2.2, .1, .72], [2.2, .1, 1.75], [-2.2, .1, 1.75], '#a5623c');
    for (let i = 0; i < 260; i++) {
      const u = R() * 4.4 - 2.2, a = R() * Math.PI, r = .72 + R() * .28, y = Math.sin(a) * r * .85, v = Math.cos(a) * r * .75, k = .16 + R() * .12, b = R() * 6.283;
      const hex = ['#417a28', '#579532', '#72ad3e', '#356422', '#8cc04c'][R() * 5 | 0];
      Q.tri([u, y + k * .4, v], [u + Math.cos(b) * k * 1.6, y - k * .2, v + Math.sin(b) * k], [u + Math.cos(b + 2.2) * k * 1.6, y - k * .5, v + Math.sin(b + 2.2) * k], hex);
    }
    for (let i = 0; i < N; i++) { const a = i / N * Math.PI, b = (i + 1) / N * Math.PI, hex = i % 2 ? '#4a8429' : '#3f7424', p = (t, x) => [x, Math.sin(t) * .68, Math.cos(t) * .6]; Q.quad(p(a, -2.2), p(b, -2.2), p(b, 2.2), p(a, 2.2), hex); }
    return Q.geometry();
  })();
  const betel = (() => {
    const Q = quads(), trunk = (y0, y1, r0, r1) => { for (let i = 0; i < 5; i++) { const a = i / 5 * 6.283, b = (i + 1) / 5 * 6.283; Q.quad([Math.cos(a) * r0, y0, Math.sin(a) * r0], [Math.cos(b) * r0, y0, Math.sin(b) * r0], [Math.cos(b) * r1, y1, Math.sin(b) * r1], [Math.cos(a) * r1, y1, Math.sin(a) * r1], i % 2 ? '#8b8b72' : '#75765f'); } };
    trunk(-.5, 10, .19, .13); trunk(10, 11.4, .14, .08);
    for (let i = 0; i < 8; i++) {
      const a = i * .785 + (i % 2) * .2, c = Math.cos(a), s = Math.sin(a), lift = i % 2 ? .9 : .35;
      const mid = [c * 1.3, 11.4 + lift, s * 1.3], tip = [c * 2.7, 10.5 + lift * .6, s * 2.7], w = .55;
      Q.quad([0, 11.2, 0], [mid[0] - s * w, mid[1] - .25, mid[2] + c * w], tip, mid, '#3f7026');
      Q.quad([0, 11.2, 0], mid, tip, [mid[0] + s * w, mid[1] - .25, mid[2] - c * w], '#54882f');
    }
    return Q.geometry();
  })();

  const skin = townSkin();
  const warm = () => {
    const g = new THREE.Group(), tiny = paint(new THREE.BoxGeometry(.1, .1, .1), '#888888'), dressed = new THREE.BoxGeometry(.1, .1, .1);
    dressed.setAttribute('color', new THREE.BufferAttribute(new Float32Array(dressed.attributes.position.count * 3), 3)); dressed.setAttribute('glow', new THREE.BufferAttribute(new Float32Array(dressed.attributes.position.count), 1));
    const town = new THREE.Mesh(dressed, skin); town.receiveShadow = true; g.add(town);
    const plate = new THREE.Mesh(board(0, .1, .1), signs); plate.receiveShadow = true; g.add(plate);
    const sheet = new THREE.Mesh(new THREE.PlaneGeometry(.1, .1), paving); sheet.receiveShadow = true; g.add(sheet);
    for (const m of [bulbs, masonry, tiles, gold, signs, bodies, leaves, glass, wake]) { const a = new THREE.Mesh(tiny, m), b = new THREE.InstancedMesh(tiny, m, 1); a.receiveShadow = b.receiveShadow = true; g.add(a, b); }
    for (const t of things) { t.obj ??= t.make(); g.add(t.obj.clone()); }
    g.add(water.mesh.clone(), new THREE.Sprite(mist.mat));
    return g;
  };

  const water = (() => {
    const flat = LAKE_RINGS.map(r => r.slice(0, -1)), holes = [], big = flat.reduce((a, b) => b.length > a.length ? b : a);
    const cx = big[0][0], cz = big[0][1], V = list => list.map(([x, z]) => new THREE.Vector2(x - cx, z - cz));
    const P = [], U = [], ix = [];
    for (const ring of flat) {
      const inner = ring === big ? holes : [], all = ring.concat(...inner), tri = THREE.ShapeUtils.triangulateShape(V(ring), inner.map(V)), base = P.length / 3;
      for (const [x, z] of all) { P.push(x - cx, 0, z - cz); U.push((x - cx) / 120, (z - cz) / 70); }
      for (const [a, b, c] of tri) { const A = all[a], B = all[b], C = all[c]; if ((B[1] - A[1]) * (C[0] - A[0]) - (B[0] - A[0]) * (C[1] - A[1]) > 0) ix.push(base + a, base + b, base + c); else ix.push(base + a, base + c, base + b); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('normal', new THREE.Float32BufferAttribute(P.map((_, i) => i % 3 === 1 ? 1 : 0), 3)); g.setIndex(ix);
    const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'), img = x.createImageData(256, 256), RN = rng(5), H = new Float32Array(65536);
    for (const [cells, amp] of [[7, 1], [17, .55], [41, .25]]) { const G2 = Float32Array.from({ length: cells * cells }, RN), at3 = (i, j) => G2[(j % cells) * cells + i % cells]; for (let j = 0; j < 256; j++) for (let i = 0; i < 256; i++) { const u = i / 256 * cells, v = j / 256 * cells * 1, a = u | 0, b = v | 0, fu = u - a, fv = v - b, su = fu * fu * (3 - 2 * fu), sv = fv * fv * (3 - 2 * fv); H[j * 256 + i] += amp * ((at3(a, b) * (1 - su) + at3(a + 1, b) * su) * (1 - sv) + (at3(a, b + 1) * (1 - su) + at3(a + 1, b + 1) * su) * sv); } }
    for (let j = 0; j < 256; j++) for (let i = 0; i < 256; i++) { const dx = (H[j * 256 + (i + 1) % 256] - H[j * 256 + (i + 255) % 256]) * 9, dy = (H[((j + 1) % 256) * 256 + i] - H[((j + 255) % 256) * 256 + i]) * 9, l = Math.hypot(dx, dy, 1); img.data.set([(-dx / l * .5 + .5) * 255, (dy / l * .5 + .5) * 255, (1 / l * .5 + .5) * 255, 255], (j * 256 + i) * 4); }
    x.putImageData(img, 0, 0);
    const ripple = new THREE.CanvasTexture(c); ripple.wrapS = ripple.wrapT = THREE.RepeatWrapping; ripple.anisotropy = 8;
    const m = new THREE.MeshStandardMaterial({ color: '#0b4a35', roughness: .2, metalness: .1, normalMap: ripple, normalScale: new THREE.Vector2(.2, .2) });
    const sky = { value: new THREE.Color('#86b0b4') };
    m.onBeforeCompile = s => { s.uniforms.uSky = sky; s.fragmentShader = 'uniform vec3 uSky;\n' + s.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n  totalEmissiveRadiance += uSky * (.01 + .14 * pow(1. - clamp(abs(dot(normal, normalize(vViewPosition))), 0., 1.), 4.)) + vec3(.0, .045, .026);'); };
    m.customProgramCacheKey = () => 'sunmoon-water';
    const mesh = new THREE.Mesh(g, m); mesh.receiveShadow = true; mesh.userData.shared = true; mesh.frustumCulled = false;
    return { mesh, cx, cz, ripple, sky };
  })();

  const mist = (() => {
    const c = document.createElement('canvas'); c.width = 256; c.height = 64; const g = c.getContext('2d'), R = rng(12);
    for (let i = 0; i < 46; i++) { const r = 7 + R() * 17, x = r + R() * (256 - 2 * r), y = 32 + (R() - .5) * (62 - 2 * r), f = g.createRadialGradient(x, y, 0, x, y, r), k = (.2 * Math.sin(Math.PI * x / 256)).toFixed(3); f.addColorStop(0, `rgba(255,255,255,${k})`); f.addColorStop(.5, `rgba(255,255,255,${k / 2})`); f.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = f; g.fillRect(x - r, y - r, 2 * r, 2 * r); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    const mat = new THREE.SpriteMaterial({ map: t, color: '#e9eef2', transparent: true, depthWrite: false, opacity: .5 }), group = new THREE.Group(), list = [];
    const S = rng(99);
    for (let s = 0; s < T.length - 1 && list.length < 150; s += 90) {
      const f = frame(s, lakeSide(s), 70 + S() * 260);
      if (lake(f.x, f.z) > -45) continue;
      for (let i = 0; i < 2; i++) { const sp = new THREE.Sprite(mat), k = 34 + S() * 46, h = k * (.17 + S() * .08); sp.scale.set(k, h, 1); list.push({ sp, x: f.x + (S() - .5) * 90, z: f.z + (S() - .5) * 90, y: WL + h * .48 + S() * 1.5, v: .6 + S(), p: S() * 6.3 }); group.add(sp); }
    }
    group.visible = false; return { group, list, mat };
  })();

  let warmed = false, greened = false, clock = 0;
  const P = {};
  const keep = world.hides, P3 = {};
  world.hides = (x, z, r, top) => {
    if (lake(x, z) < 3 + (r ?? 0) * .6) return true;
    const q = T.near(x, z), p = T.pos(q.s, T.axis(q.s), P3), e = (x - p.x) * Math.cos(p.h) + (z - p.z) * Math.sin(p.h) - T.width(q.s) / 2;
    if (Math.abs(e) < 38 && within(SHOPS, q.s) || Math.abs(e) < 62 && within(TEA, q.s) && noise(q.s / 150, e > 0 ? 3.1 : 8.7) > .38) return true;
    if (Math.abs(e) < 75 && lake(x + (x - p.x) * .9, z + (z - p.z) * .9) < 20 && top > p.y + 1.6 && noise(q.s / 75, 5.2) > .4) return true;
    if (sight(x, z)) return true;
    if (terraced(q.s, (x - p.x) * Math.cos(p.h) + (z - p.z) * Math.sin(p.h), Math.abs(e))) return true;
    for (const [c, far] of [[temple.f, 62], [centre.f, 66]]) if (Math.hypot(x - c.x, z - c.z) < far) return true;
    return keep?.(x, z, r, top) ?? false;
  };

  const homes = HOUSES.map(([s, x, z]) => ({ s, x, z })).filter(h => { const c = T.pos(h.s, T.axis(h.s), {}), head = T.heading(h.s); return !terraced(h.s, (h.x - c.x) * Math.cos(head) + (h.z - c.z) * Math.sin(head), 20); }).filter(h => !within(SHOPS, h.s) && lake(h.x, h.z) > 8 && Math.hypot(h.x - temple.f.x, h.z - temple.f.z) > 75 && Math.hypot(h.x - centre.f.x, h.z - centre.f.z) > 75);
  {
    const R = rng(808);
    for (const [a, b] of SETTLE) for (let s = a; s < b; s += 17) for (const e of [7, 21]) {
      if (within(SHOPS, s) || within(TERRACES, s) || R() < (e > 10 ? .65 : .45)) continue;
      const f = frame(s + R() * 5, R() < .5 ? 1 : -1, e + R() * 4);
      if (lake(f.x, f.z) > 8 && Math.hypot(f.x - temple.f.x, f.z - temple.f.z) > 75 && !homes.some(h => Math.hypot(h.x - f.x, h.z - f.z) < 13)) homes.push({ s, x: f.x, z: f.z });
    }
  }
  world.probe = () => things.map(t => [t.at.x, t.at.z, t.obj?.userData.y ?? 0, t.added]);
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

      const tea = [], palms = [], G = rng(q.i * 911 + 3);
      for (const [a, b] of TEA) for (let s = Math.ceil(Math.max(s0, a) / 4) * 4; s < Math.min(s1, b); s += 4) {
        yield;
        for (const side of [-1, 1]) {
          const step = side > 0 && within(TERRACES, s);
          if (!step && noise(s / 150, side > 0 ? 3.1 : 8.7) <= .38) continue;
          for (let e = 5; e < 58; e += 2.9) {
            const f = frame(s, side, e);
            if (!clear(f.x, f.z, 3.6) || lake(f.x, f.z) < 9 || !step && noise(f.x / 70, f.z / 70) < .3) continue;
            const y = land(f.x, f.z), n = frame(s + 4, side, e), rise = land(n.x, n.z) - y;
            if (!step && Math.abs(rise) > 2.2 || homes.some(h => Math.abs(h.x - f.x) < 9 && Math.abs(h.z - f.z) < 9)) continue;
            const dx = n.x - f.x, dz = n.z - f.z;
            tea.push([f.x - o.x, y - o.y - .06, f.z - o.z, Math.hypot(dx, dz) / 4.1, .92 + G() * .16, 1, Math.atan2(-dz, dx)]);
          }
          if (!step && G() < .3) { const e = 6 + G() * 50; for (let k = 0; k < 7; k++) { const f = frame(s + (G() - .5) * 14, side, e + (G() - .5) * 8); if (!clear(f.x, f.z, 4) || lake(f.x, f.z) < 9) continue; const n = .75 + G() * .5; palms.push([f.x - o.x, land(f.x, f.z) - o.y, f.z - o.z, n, n, n, G() * 6.3]); } }
        }
      }
      swarm(tea, teaRow, leaves); yield;
      swarm(palms, betel, leaves); yield;
      const shell = [], plates = [], pave = [], paveUv = [], glow = [], wire = [], shine = [], folk = [];
      const lamp = (x, y, z, hex) => glow.push(paint(new THREE.OctahedronGeometry(.12).translate(x, y, z), hex));
      const strand = (a, b, sag, n) => {
        let p = a;
        for (let i = 1; i <= n; i++) {
          const t = i / n, c = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - sag * 4 * t * (1 - t), a[2] + (b[2] - a[2]) * t], dx = c[0] - p[0], dy = c[1] - p[1], dz = c[2] - p[2], L = Math.hypot(dx, dy, dz);
          wire.push(paint(new THREE.BoxGeometry(.03, .03, L).rotateX(-Math.asin(dy / L)).rotateY(Math.atan2(dx, dz)).translate((p[0] + c[0]) / 2, (p[1] + c[1]) / 2, (p[2] + c[2]) / 2), '#2a2a2c'));
          if (i < n) lamp(c[0], c[1] - .14, c[2], ['#ffd27a', '#ffe9b0', '#ff9a5c', '#ffd27a', '#9fe0d0'][i % 5]);
          p = c;
        }
      };
      const person = (put, x, z, turn, shirt, k) => {
        const n = Math.abs(Math.round(x * 31 + z * 57 + turn * 13)), skin = ['#b98a6a', '#c99c7c', '#a87a5c'][n % 3], legs = ['#2f3640', '#4a4640', '#3b4652', '#5c5548'][n % 4], step = (n % 5 - 2) * .06;
        const limb = (r0, r1, a, b, hex) => { const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], L = Math.hypot(dx, dy, dz); return paint(new THREE.CylinderGeometry(r1, r0, L, 6).translate(0, L / 2, 0).rotateX(Math.atan2(dz, dy)).rotateZ(-Math.atan2(dx, Math.hypot(dy, dz))).translate(a[0], a[1], a[2]), hex, .06); };
        const parts = [paint(new THREE.CylinderGeometry(.19, .14, .56, 8).scale(1, 1, .64).translate(0, 1.16, 0), shirt, .08), paint(new THREE.CylinderGeometry(.145, .16, .18, 8).scale(1, 1, .68).translate(0, .84, 0), legs),
          limb(.052, .048, [0, 1.43, 0], [0, 1.53, 0], skin), paint(new THREE.SphereGeometry(.115, 10, 8).scale(.92, 1.12, 1).translate(0, 1.64, .005), skin), paint(new THREE.SphereGeometry(.125, 10, 6, 0, 6.3, 0, 1.75).scale(.95, 1.05, 1.05).translate(0, 1.66, -.015), ['#211b17', '#3a2a20', '#57534d'][n % 3])];
        for (const u of [-1, 1]) {
          const knee = [u * .1, .46, step * u], foot = [u * .11, .04, step * u * 2.1], elbow = [u * .27, 1.08, (n % 2 ? .02 : -.04) * u], hand = [u * .28, .8, (n % 3 ? .08 : 0) * u + .02];
          parts.push(limb(.068, .085, knee, [u * .085, .84, 0], legs), limb(.045, .066, foot, knee, legs), box(.1, .07, .22, foot[0], .035, foot[2] + .05, '#2b2724'),
            limb(.043, .055, elbow, [u * .21, 1.39, 0], shirt), limb(.03, .042, hand, elbow, skin));
        }
        for (const p of parts) put(p.scale(k, k, k).rotateY(turn).translate(x, 0, z), folk);
      };
      for (const [a, b] of SHOPS) for (let s = Math.ceil(Math.max(s0, a) / 4) * 4; s < Math.min(s1, b); s += 4) for (const side of [-1, 1]) {
        const P4 = [[s, .15], [s + 4, .15], [s + 4, 7.4], [s, 7.4]].map(([t, e]) => { const f = frame(t, side, e); return [f.x - o.x, Math.max(land(f.x, f.z), T.pos(t, T.axis(t), {}).y - .05) + .07 - o.y, f.z - o.z, e, t]; });
        for (const i of [0, 1, 2, 0, 2, 3]) { const v = P4[i]; pave.push(v[0], v[1], v[2]); paveUv.push(v[3] / 3.2, v[4] / 3.2); }
      }
      for (const [a, b] of SHOPS) for (let n = Math.ceil(Math.max(s0, a) / 7.6); n * 7.6 < Math.min(s1, b); n++) for (const side of [-1, 1]) {
        if (n * 7.6 > 36550 && n * 7.6 < 36730 && side === lakeSide(n * 7.6)) continue;
        const s = n * 7.6, G = rng(n * 131 + side + 7), f = frame(s, side, 10.6 + (n * 5 % 3) * .35), yaw = facing(f);
        if (!clear(f.x, f.z, 6) || lake(f.x, f.z) < 6) continue;
        const y = land(f.x, f.z); if (y < 1) continue;
        yield;
        const base = T.pos(s, T.axis(s), {}).y + .05, i = (n * 3 + (side > 0 ? 7 : 0)) % NAMES.length, kind = (n * 7 + side + 8) % 4;
        const floors = [2, 3, 1.5, 2.5][(n * 3 + side + 4) % 4] + (G() < .25 ? .5 : 0), H0 = floors * 3.05, W = 6.5 + G() * .9, col = ['#e8ddc6', '#d9a679', '#a9c8d2', '#e6b3a4', '#c3d6ae', '#eeeae0', '#bfa9d0', '#e4c56a'][(n * 5 + side + 9) % 8];
        const put = (g, list = shell) => list.push(g.rotateY(yaw).translate(f.x - o.x, y - o.y, f.z - o.z));
        const drop = base - y;
        put(box(W, H0 + 1.6, 7, 0, (H0 - 1.6) / 2, 0, col, .08));
        if (kind === 0) for (const k of [-1, 1]) put(paint(new THREE.BoxGeometry(W + .5, .16, 4.3).rotateX(k * .42).translate(0, H0 + .85, k * 1.9), '#9a4d38', .25));
        else if (kind === 1) { put(box(W + .3, .5, 7.3, 0, H0 + .2, 0, '#8d8a82', .1)); put(box(W * .6, 1.5, .25, 0, H0 + 1.15, 3.4, col, .1)); put(box(W * .6 + .2, .16, .4, 0, H0 + 2, 3.4, '#f1ede2')); }
        else if (kind === 2) { put(box(W + .3, .25, 7.3, 0, H0 + .1, 0, '#8d8a82', .1)); for (let u = -W / 2 + .2; u <= W / 2; u += .55) put(box(.08, .9, .08, u, H0 + .65, 3.5, '#f1ede2')); put(box(W, .1, .12, 0, H0 + 1.12, 3.5, '#f1ede2')); put(box(2.6, 1.9, 2.6, W * .2, H0 + 1.1, -1.6, '#d8d2c4', .08)); }
        else { put(box(W + .3, .5, 7.3, 0, H0 + .2, 0, '#6f7a7c', .1)); put(paint(new THREE.CylinderGeometry(.75, .75, 1.5, 12).translate(-W * .22, H0 + 1.5, -1), '#b4bcc0', .08)); put(box(1.2, .7, 1.2, -W * .22, H0 + .6, -1, '#5c6064')); }
        put(box(W - .5, 2.6, .1, 0, 1.3, 3.52, '#2b2622'));
        if (i % 3 === 0) { put(box(W - 1, .95, .7, 0, .5, 3.75, '#7a5638', .3)); for (let k = -3; k <= 3; k++) put(box(.45, .35, .4, k * .72, 1.14, 3.8, ['#e2a23c', '#c2452f', '#6f9a3f', '#e8d9a0'][(k + 8) % 4], .3)); put(box(W - 1.2, 1, .05, 0, 2, 3.58, '#e0ad66', .3)); }
        else for (let k = -1; k <= 1; k++) { put(box((W - .9) / 3 - .12, 2, .06, k * (W - .9) / 3, 1.15, 3.58, k === (n % 3) - 1 ? '#6b4a32' : '#d9a35b', .5)); put(box(.06, 2, .03, k * (W - .9) / 3, 1.15, 3.62, '#4a3a2c')); }
        const awn = ['#a63f33', '#2c6d7a', '#d48a2a', '#4d7a3d', '#8a3f66', '#31548c'][(n * 5 + side + 12) % 6], shape = (n + side + 4) % 3;
        if (shape === 0) for (let k = 0, m = 9; k < m; k++) put(paint(new THREE.BoxGeometry(W / m, .07, 2).rotateX(.3).translate((k - (m - 1) / 2) * W / m, 2.95, 4.35), k % 2 ? '#f0ece0' : awn));
        else if (shape === 1) { put(paint(new THREE.BoxGeometry(W - .2, .12, 1.7).rotateX(.18).translate(0, 2.95, 4.3), awn, .2)); put(box(W - .2, .34, .06, 0, 2.62, 5.12, awn, .1)); }
        else { put(paint(new THREE.CylinderGeometry(1.15, 1.15, W - .4, 10, 1, false, 0, Math.PI / 2).rotateZ(Math.PI / 2).translate(0, 2.35, 3.55), awn, .15)); }
        for (let fl = 1; fl + .5 <= floors; fl++) { const m = 1 + (n + fl + side + 4) % 3; for (let k = 0; k < m; k++) { const u = (k - (m - 1) / 2) * (W - .6) / m, ww = Math.min(2.6, (W - 1) / m - .2); put(box(ww + .22, 1.5, .08, u, fl * 3.05 + 1.7, 3.52, '#e6e4dc')); put(box(ww, 1.3, .1, u, fl * 3.05 + 1.7, 3.56, '#263640')); put(box(ww + .4, .1, .35, u, fl * 3.05 + .9, 3.64, '#8f8a80')); if (G() < .45) { const g = new THREE.PlaneGeometry(ww - .1, 1.2).translate(u, fl * 3.05 + 1.7, 3.62); g.deleteAttribute('uv'); put(g, shine); } } }
        put(box(6.1, .9, .06, 0, 3.55, 3.56, '#33302c')); put(board(i, 5.9, .78).translate(0, 3.55, 3.62), plates);
        if (G() < .45 && H0 > 6) put(board((i + 5) % NAMES.length, 2.6, .55).rotateZ(Math.PI / 2).translate(G() < .5 ? -W / 2 + .35 : W / 2 - .35, Math.min(H0 - 1.4, 5.8), 3.75), plates);
        const c = Math.cos(yaw), sn = Math.sin(yaw), world2 = (u, v, h) => [f.x - o.x + u * c + v * sn, base + h - o.y, f.z - o.z - u * sn + v * c];
        strand(world2(-3.8, 5.3, 3.5), world2(3.8, 5.3, 3.5), .35, 9);
        const near = frame(s, side, 3.4), far2 = frame(s, -side, 3.4);
        if (side > 0 && n % 3 === 0) strand([near.x - o.x, base + 6.2 - o.y, near.z - o.z], [far2.x - o.x, base + 6.2 - o.y, far2.z - o.z], .7, 22);
        if (side > 0 && n % 3 === 0) for (const q of [near, far2]) wire.push(box(.14, 6.3, .14, q.x - o.x, base + 3.1 - o.y, q.z - o.z, '#4c4f52'));
        if (world.roadDist(f.x, f.z) > 6 && (n + side) % 2 === 0) {
          const g = frame(s + 1.5, side, 5.2), gy = base, face = facing(g) , stall = (p, list = shell) => list.push(p.rotateY(face).translate(g.x - o.x, gy - o.y, g.z - o.z)), hue = ['#c5402f', '#e2a120', '#2f7f9a', '#4f8a3c'][(n + 8) % 4];
          stall(box(2.2, .9, .9, 0, .45, 0, '#8f8a80', .2)); stall(box(2.3, .08, 1, 0, .93, 0, '#d8d5cc'));
          for (let k = -2; k <= 2; k++) stall(box(.3, .18, .5, k * .42, 1.06, 0, ['#e2a23c', '#b8432f', '#7ca447', '#efe2b0'][(k + 6) % 4], .4));
          for (const u of [-1.05, 1.05]) stall(box(.06, 1.6, .06, u, 1.7, -.4, '#55585a'));
          for (let k = -3; k <= 3; k++) stall(paint(new THREE.BoxGeometry(.34, .06, 1.5).rotateX(.14).translate(k * .34, 2.45, 0), k % 2 ? '#f0ece0' : hue));
          for (let k = -2; k <= 2; k++) { const p = new THREE.OctahedronGeometry(.09).translate(k * .5, 2.22, .68).rotateY(face).translate(g.x - o.x, gy - o.y, g.z - o.z); glow.push(paint(p, '#ffd27a')); }
          { person(stall, -.5, -.85, 0, ['#5f6f7c', '#b9b2a2', '#6d6a5a'][n % 3 < 0 ? 0 : n % 3], 1); person(stall, .55, 1.05, Math.PI, ['#7c8a76', '#9a7f68', '#54596a'][(n + 1) % 3], .95); }
        }
        for (let k = 0; k < 3; k++) if (G() < .55) { const g = frame(s - 3 + G() * 6, side, 4.2 + G() * 2.6), pk = (p, list) => list.push(p.translate(g.x - o.x, base - o.y, g.z - o.z)); person(pk, 0, 0, G() * 6.3, ['#7a5750', '#c2bcae', '#54687c', '#66765a', '#a08d66', '#36393f'][G() * 6 | 0], .88 + G() * .16); }
      }
      for (const [a, b] of SHOPS) for (let s = Math.ceil(Math.max(s0, a) / 2.4) * 2.4; s < Math.min(s1, b); s += 2.4) for (const side of [-1, 1]) {
        const A = frame(s, side, 2.9), B = frame(s + 2.4, side, 2.9), dx = B.x - A.x, dz = B.z - A.z, L = Math.hypot(dx, dz), y = T.pos(s, T.axis(s), {}).y + .08 - o.y, turn = Math.atan2(dx, dz);
        wire.push(box(.09, 1.05, .09, A.x - o.x, y + .5, A.z - o.z, '#d8dad6'));
        for (const h of [.62, .98]) wire.push(paint(new THREE.BoxGeometry(.06, .07, L).rotateY(turn).translate((A.x + B.x) / 2 - o.x, y + h, (A.z + B.z) / 2 - o.z), '#d8dad6'));
      }
      add(shell, bodies, true); yield;
      add(plates, signs); add(wire, bodies); yield;
      add(folk, bodies, true); yield;
      if (glow.length) add(glow, bulbs);
      if (shine.length) { const m = add(shine, glass); m.visible = night.value > .5; lamps.add(m); }
      if (pave.length) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pave, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(paveUv, 2)); g.computeVertexNormals(); const m = new THREE.Mesh(g, paving); m.receiveShadow = true; group.add(m); }
      yield;


    },
    drop(info) { for (const m of lamps) if (info.group.children.includes(m)) lamps.delete(m); },
    update(dt, st) {
      const o = st.o;
      clock += dt;
      if (!greened) { greened = true; regreen(world.land.mat); }
      if (!warmed) { warmed = true; world.prepare?.([warm()]); st.scene.add(water.mesh, mist.group, ...boats()); }
      const here = T.pos(clamp(st.s, 0, T.length - 1), 0, P), dark = night.value > .5, dawn = weather.time === 'dawn';
      water.mesh.position.set(water.cx - o.x, WL - o.y, water.cz - o.z);
      water.ripple.offset.set(clock * .013 % 1, clock * .007 % 1);
      water.sky.value.set(dark ? '#0d1626' : dawn ? '#c9c4c8' : weather.time === 'dusk' ? '#b08a86' : '#86b0b4');
      mist.group.visible = dawn;
      if (dawn) for (const m of mist.list) m.sp.position.set(m.x + Math.sin(clock * .03 * m.v + m.p) * 26 - o.x, m.y - o.y, m.z + Math.cos(clock * .02 * m.v + m.p) * 18 - o.z);
      for (const b of cruisers) if (b.obj) { const a = b.a + clock * b.w; b.obj.position.set(b.x + Math.cos(a) * b.r - o.x, WL + .1 - o.y, b.z + Math.sin(a) * b.r - o.z); b.obj.rotation.y = Math.atan2(-Math.sin(a) * b.w, Math.cos(a) * b.w); }
      let made = false;
      for (const t of things) {
        const d = Math.hypot(t.at.x - here.x, t.at.z - here.z);
        if (!t.added && d < t.far && !made) { made = true; t.added = true; t.y0 = t.obj.userData.y ?? 0; st.scene.add(t.obj); }
        if (t.added) { t.obj.visible = d < t.far + 200; t.obj.position.set(t.at.x - o.x, t.y0 - o.y, t.at.z - o.z); }
      }
      if (line) {
        line.t = (line.t + dt * .012) % 1;
        const n = line.tops.length - 1;
        line.cars.forEach((c, i) => { const u = (line.t + i / line.cars.length) % 1 * n, k = Math.min(n - 1, u | 0), f = u - k, a = line.tops[k], b = line.tops[k + 1]; c.position.set(a.x + (b.x - a.x) * f - cableAt.x, a.y + (b.y - a.y) * f - 26 * f * (1 - f), a.z + (b.z - a.z) * f - cableAt.z); });
      }
      for (const m of lamps) m.visible = dark;
    },
    dispose() {},
  });
}
