import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rng, clamp, noise, smooth } from '../track.js';
import { Kit, NAME } from '../east/towns.js';
import { C } from '../east/cfg.js';
import { HOUSES, TURBINES, RIVERS } from './houses.js';
import { CROWD, soul } from '../crowd.js';
import { PLANTS, leafMat } from '../verge.js';
const colored = (g, hex) => { const c = new THREE.Color(hex), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) c.toArray(a, i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.deleteAttribute('uv'); return g.index ? g.toNonIndexed() : g; };
const lumpy = (g, amt, seed) => { const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + amt * Math.sin(x * 9.1 + y * 5.3 + seed) * Math.sin(z * 7.7 + x * 3.9 + seed * 2); p.setXYZ(i, x * k, y * k, z * k); } g.computeVertexNormals(); return g; };


function atlas() {
  const c = Object.assign(document.createElement('canvas'), { width: 512, height: 512 }), x = c.getContext('2d'), R = rng(71);
  x.fillStyle = '#cfcac0'; x.fillRect(0, 0, 256, 256);
  for (let row = 0; row < 7; row++) for (let px = -(row % 2) * 20; px < 250;) {
    const w = 26 + R() * 26, y = row * 37 + 3, k = R(), j = () => R() * 7;
    x.fillStyle = k < .4 ? '#6f665a' : k < .65 ? '#847764' : k < .82 ? '#55524c' : '#9a8d78';
    x.beginPath(); x.moveTo(px + 4 + j(), y + j() * .5); x.lineTo(px + w * .55, y - 1); x.lineTo(px + w - j(), y + j()); x.lineTo(px + w + 1 - j() * .5, y + 22 + j()); x.lineTo(px + w - 6 - j(), y + 32); x.lineTo(px + 5 + j(), y + 31 - j() * .5); x.lineTo(px + 1, y + 14 + j()); x.fill();
    for (let i = 0; i < 7; i++) { x.fillStyle = R() < .5 ? 'rgba(40,34,26,.35)' : 'rgba(226,218,200,.3)'; x.fillRect(px + 6 + R() * (w - 12), y + 5 + R() * 22, 3, 3); }
    px += w + 7;
  }
  x.fillStyle = '#ffffff'; x.fillRect(256, 0, 256, 512);
  for (let i = 0; i < 500; i++) { x.fillStyle = `rgba(120,112,96,${R() * .12})`; x.fillRect(256 + R() * 256, R() * 256, 2 + R() * 3, 6 + R() * 18); }
  x.fillStyle = '#d8d0c6'; x.fillRect(0, 256, 256, 256);
  for (let px = 0; px < 256; px += 16) { x.fillStyle = '#f6f0e6'; x.fillRect(px + 3, 256, 7, 256); x.fillStyle = '#9d9186'; x.fillRect(px + 13, 256, 3, 256); }
  for (let py = 256; py < 512; py += 26) { x.fillStyle = 'rgba(90,70,56,.4)'; x.fillRect(0, py, 256, 3); }
  x.fillStyle = '#736857'; x.fillRect(256, 256, 256, 256);
  for (let row = 0; row < 11; row++) for (let px = 256 - (row % 2) * 12; px < 512;) {
    const w = 18 + R() * 18, y = 256 + row * 23.5, k = R(), j = () => R() * 5;
    x.fillStyle = k < .3 ? '#b3a68f' : k < .55 ? '#c9bb9f' : k < .75 ? '#9c9283' : k < .9 ? '#d8ccb2' : '#8a857c';
    x.beginPath(); x.moveTo(px + 3 + j(), y + j() * .4); x.lineTo(px + w - 3 - j(), y + j() * .4); x.lineTo(px + w - .5, y + 8 + j()); x.lineTo(px + w - 4 - j(), y + 22); x.lineTo(px + 3 + j(), y + 22 - j() * .4); x.lineTo(px + .5, y + 10 + j()); x.fill();
    for (let i = 0; i < 4; i++) { x.fillStyle = R() < .5 ? 'rgba(40,34,26,.3)' : 'rgba(226,218,200,.3)'; x.fillRect(px + 4 + R() * (w - 9), y + 4 + R() * 14, 3, 3); }
    px += w + 1.5;
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
const UV = { stone: [0, .5, .5, 1], paint: [.52, .51, .98, .99], tile: [0, 0, .5, .5], dry: [.5, 0, 1, .5] };
const RGB = new Map(), rgb = hex => { let c = RGB.get(hex); if (!c) RGB.set(hex, c = new THREE.Color(hex).toArray()); return c; };

class Mass {
  constructor() { this.lit = []; this.p = []; this.u = []; this.c = []; this.o = [0, 0, 0]; this.cos = 1; this.sin = 0; }
  at(x, y, z, yaw) { this.o = [x, y, z]; this.cos = Math.cos(yaw); this.sin = Math.sin(yaw); }
  quad(a, b, c, d, kind, hex) {
    const span = (p, q) => Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]), U = UV[kind], col = rgb(hex), flat = kind === 'paint';
    const w = Math.max(span(a, b), span(d, c)), h = Math.max(span(a, d), span(b, c)), nx = flat ? 1 : Math.max(1, Math.ceil(w / 2.4)), ny = flat ? 1 : Math.max(1, Math.ceil(h / 2.4));
    const mix = (s, t) => [0, 1, 2].map(k => (a[k] + (b[k] - a[k]) * s) * (1 - t) + (d[k] + (c[k] - d[k]) * s) * t);
    for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) {
      const q = [mix(i / nx, j / ny), mix((i + 1) / nx, j / ny), mix((i + 1) / nx, (j + 1) / ny), mix(i / nx, (j + 1) / ny)];
      const uw = (U[2] - U[0]) * Math.min(1, w / nx / 2.4), vh = (U[3] - U[1]) * Math.min(1, h / ny / 2.4), uv = [[U[0], U[1]], [U[0] + uw, U[1]], [U[0] + uw, U[1] + vh], [U[0], U[1] + vh]];
      for (const n of [0, 1, 2, 0, 2, 3]) { const [x, y, z] = q[n]; this.p.push(this.o[0] + x * this.cos + z * this.sin, this.o[1] + y, this.o[2] - x * this.sin + z * this.cos); this.u.push(...uv[n]); this.c.push(...col); }
    }
  }
  box(x0, x1, y0, y1, z0, z1, kind, hex, cap = hex, capKind = kind) {
    this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], kind, hex); this.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], kind, hex);
    this.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], kind, hex); this.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], kind, hex);
    this.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], capKind, cap);
  }
  gable(x0, x1, y, rise, z0, z1, kind, wall, roof) {
    const zm = (z0 + z1) / 2;
    this.quad([x0 - .25, y, z1 + .35], [x1 + .25, y, z1 + .35], [x1 + .25, y + rise, zm], [x0 - .25, y + rise, zm], 'tile', roof);
    this.quad([x1 + .25, y, z0 - .35], [x0 - .25, y, z0 - .35], [x0 - .25, y + rise, zm], [x1 + .25, y + rise, zm], 'tile', roof);
    for (const x of [x0, x1]) { this.quad([x, y, z1], [x, y, z0], [x, y + rise, zm], [x, y + rise, zm], kind, wall); this.quad([x, y, z0], [x, y, z1], [x, y + rise, zm], [x, y + rise, zm], kind, wall); }
    this.box(x0 - .3, x1 + .3, y + rise - .08, y + rise + .2, zm - .14, zm + .14, 'paint', '#e8e2d6');
    for (const x of [x0 - .3, x1 + .3]) this.box(x - .12, x + .12, y + rise, y + rise + .55, zm - .16, zm + .16, 'paint', '#b5492f');
  }
  openings(x0, x1, y, z, n) {
    const step = (x1 - x0) / n;
    for (let i = 0; i < n; i++) {
      const cx = x0 + step * (i + .5), door = !y && i === (n >> 1), hw = door ? .6 : .55, lo = door ? 0 : y + .9, hi = door ? 2.2 : y + 2.1;
      this.quad([cx - hw - .12, lo, z + .02], [cx + hw + .12, lo, z + .02], [cx + hw + .12, hi + .12, z + .02], [cx - hw - .12, hi + .12, z + .02], 'paint', door ? '#b23a28' : '#e9e4d8');
      this.quad([cx - hw, lo + .08, z + .035], [cx + hw, lo + .08, z + .035], [cx + hw, hi, z + .035], [cx - hw, hi, z + .035], 'paint', door ? '#5a2f22' : '#2d4656');
      if (!door && Math.abs(Math.sin((this.o[0] + cx) * 12.9 + (this.o[2] + lo) * 78.2)) > .45) this.pane(cx - hw, cx + hw, lo + .08, hi, z + .05);
    }
  }
  pane(x0, x1, y0, y1, z) {
    for (const [x, y] of [[x0, y0], [x1, y0], [x1, y1], [x0, y0], [x1, y1], [x0, y1]]) this.lit.push(this.o[0] + x * this.cos + z * this.sin, this.o[1] + y, this.o[2] - x * this.sin + z * this.cos);
  }
  glow(origin) {
    if (!this.lit.length) return null;
    const p = new Float32Array(this.lit); for (let i = 0; i < p.length; i += 3) p[i] -= origin.x, p[i + 1] -= origin.y, p[i + 2] -= origin.z;
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.computeVertexNormals(); g.computeBoundingSphere(); return g;
  }
  geometry(origin) {
    if (!this.p.length) return null;
    const p = new Float32Array(this.p); for (let i = 0; i < p.length; i += 3) p[i] -= origin.x, p[i + 1] -= origin.y, p[i + 2] -= origin.z;
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.computeVertexNormals(); g.computeBoundingSphere(); return g;
  }
}

const RED = ['#c2563a', '#b14a34', '#cc6a45'], WHITE = ['#f3f0e8', '#ece7da', '#f6f2e6', '#dfe4e0', '#e8d9bd'];
function temple(M) {
  const roof = (w, y, rise, front, back, hex) => {
    const N = 14, T = .34, zm = (front + back) / 2, lift = x => 1.15 * (2 * x / w) ** 4 + .22 * (2 * x / w) ** 2;
    const eave = x => y + lift(x), top = x => y + rise + lift(x) * 1.45;
    const bar = (a, b, ya, yb, za, zb, hw, h, col) => {
      M.quad([a, ya, za + hw], [b, yb, zb + hw], [b, yb + h, zb + hw], [a, ya + h, za + hw], 'paint', col); M.quad([b, yb, zb - hw], [a, ya, za - hw], [a, ya + h, za - hw], [b, yb + h, zb - hw], 'paint', col);
      M.quad([a, ya + h, za + hw], [b, yb + h, zb + hw], [b, yb + h, zb - hw], [a, ya + h, za - hw], 'paint', col);
    };
    for (let i = 0; i < N; i++) {
      const a = -w / 2 + w * i / N, b = a + w / N;
      for (const [z, s] of [[front, 1], [back, -1]]) {
        const u = s > 0 ? a : b, v = s > 0 ? b : a;
        M.quad([u, eave(u), z], [v, eave(v), z], [v, top(v), zm], [u, top(u), zm], 'tile', hex);
        M.quad([v, eave(v) - T, z], [u, eave(u) - T, z], [u, top(u) - T, zm], [v, top(v) - T, zm], 'paint', '#5d2a20');
        M.quad([u, eave(u) - T, z], [v, eave(v) - T, z], [v, eave(v), z], [u, eave(u), z], 'paint', '#2c5c48');
      }
      bar(a, b, top(a) - .05, top(b) - .05, zm, zm, .2, .42, '#2c5c48');
    }
    for (let x = -w / 2 + .12; x <= w / 2; x += .62) for (const z of [front, back]) {
      const dz = z > zm ? .06 : -.06;
      M.quad([x - .09, eave(x) + .1, z + dz], [x + .09, eave(x) + .1, z + dz], [x + .09, top(x) + .08, zm], [x - .09, top(x) + .08, zm], 'paint', '#8c3524');
      M.box(x - .12, x + .12, eave(x) - .16, eave(x) + .14, z - .08, z + .08, 'paint', '#3d7560');
    }
    for (const x of [-w / 2, w / 2]) {
      const out = Math.sign(x);
      for (const z of [front, back]) bar(x - .14, x + .14, eave(x), eave(x), z, z, .06, .2, '#2c5c48'), M.quad([x, eave(x), z], [x, eave(x) - T, z], [x, top(x) - T, zm], [x, top(x), zm], 'paint', '#8c3524');
      M.quad([x, eave(x) - T, front], [x, eave(x) - T, back], [x, top(x) - T, zm], [x, top(x) - T, zm], 'paint', '#93402f');
      let px = x, py = top(x) + .2;
      for (let k = 1; k <= 4; k++) { const nx = x + out * k * .34, ny = top(x) + .2 + k * k * .085, lo = out > 0 ? [px, py, nx, ny] : [nx, ny, px, py]; bar(lo[0], lo[2], lo[1], lo[3], zm, zm, .16 - k * .028, .34 - k * .05, '#2c5c48'); px = nx; py = ny; }
    }
    M.box(-.45, .45, y + rise + .35, y + rise + .95, zm - .25, zm + .25, 'paint', '#c99b3f');
  };
  M.box(-8, 8, -6, .5, -10, 3, 'stone', '#ffffff', '#c9c3b4', 'paint');
  M.box(-6.5, 6.5, .5, 4.8, -8.5, -1, 'paint', '#a9402f');
  for (const x of [-4, 0, 4]) { M.quad([x - 1.1, .5, -.97], [x + 1.1, .5, -.97], [x + 1.1, 3.4, -.97], [x - 1.1, 3.4, -.97], 'paint', '#3a241c'); M.quad([x - 1.3, 3.5, -.97], [x + 1.3, 3.5, -.97], [x + 1.3, 4.3, -.97], [x - 1.3, 4.3, -.97], 'paint', '#c4983e'); }
  for (const x of [-6.3, -2.2, 2.2, 6.3]) M.box(x - .28, x + .28, .5, 4.9, 0, .56, 'paint', '#cfc8b8');
  M.box(-6.8, 6.8, 4.3, 4.8, -8.7, .6, 'paint', '#7e3226');
  roof(15.5, 4.8, 2.2, 1.2, -9.6, '#b4492c');
  M.box(-4.3, 4.3, 5.8, 8.5, -6.4, -2.4, 'paint', '#a9402f');
  for (const x of [-2.6, 0, 2.6]) M.quad([x - .8, 7.2, -2.37], [x + .8, 7.2, -2.37], [x + .8, 8.2, -2.37], [x - .8, 8.2, -2.37], 'paint', '#c4983e');
  roof(10, 8.5, 1.8, -1.2, -7.6, '#b4492c');
}

const std = o => new THREE.MeshStandardMaterial({ roughness: .95, ...o });

const WIND = [-.71, .71];
const TEMPLES = [[370, 1, 22, 1.35], [9900, -1, 22, .9], [16600, 1, 22, .9], [21000, -1, 24, .8], [30240, -1, 20, 1.45], [36300, 1, 22, .8], [40800, -1, 22, .9], [108300, 1, 22, .9], [121000, -1, 24, .9], [128100, 1, 22, 1], [142790, 1, 18, 1.55]];
const ARCHES = [[330, '拱天宮'], [9800, '通霄'], [16250, '苑裡'], [30080, '鎮瀾宮'], [39800, '清水'], [106900, '西螺'], [120300, '虎尾'], [127800, '土庫'], [141000, '北港'], [142300, '朝天宮']];
const LANTERNS = [[120, 700, 60], [9800, 10200, 80], [16400, 16800, 80], [29800, 30900, 45], [40300, 41050, 60], [106100, 106700, 70], [128000, 128500, 80], [139700, 141200, 55], [141200, 142900, 24]];
const TALL = [[20000, -1, 70, 'silo'], [24000, 1, 60, 'tower'], [112000, 1, 60, 'silo'], [116500, -1, 70, 'tower'], [121500, 1, 130, 'chimney'], [134500, -1, 65, 'silo'], [137500, 1, 70, 'tower']];
const STATIONS = [[850, 1, 26, '白沙屯'], [9950, 1, 40, '通霄']];
const SIGNS = ['米粉', '碗粿', '麻糬', '大餅', '醬油', '花生糖', '麵線', '冰品'];
const SHOPS = ['阿明麵店', '順發五金', '大豐米行', '合成機車', '美味早餐', '新興藥局', '金記餅舖', '永昌鐵工廠', '米粉', '碗粿', '冰品', '麵線'];
const PLACES = [[0, '白沙屯'], [10000, '通霄'], [16600, '苑裡'], [30200, '大甲'], [41080, '清水'], [107000, '西螺'], [120800, '虎尾'], [128100, '土庫'], [142730, '北港']];
const LIGHTS = ['#ff4fa0', '#4fe0ff', '#7dff6a', '#ffd84a'];
const TRUSS = [104115, 106050];
const tints = a => a.map(h => new THREE.Color(h));
const ONE = tints(['#ffffff', '#e9f0d8', '#fff4e0']);
const FRONT = ['#e8e2d4', '#d9cfc0', '#c9b7a8', '#b9c4c6', '#e4d3c0', '#cfd4c4', '#f1efe8', '#c49c8c'], METAL = ['#3f6d94', '#8a4a3c', '#59806a', '#9aa0a4'], AWN = ['#b8402f', '#2f6a8c', '#3c7a52', '#c28a2c', '#7a4a86'];
const PADDY = ['#5f9a2e', '#74aa34', '#4f8a30', '#c6a63c', '#8fa5a0', '#8a7350', '#6c9c3c'];

function bar(M, a, b, t, hex) {
  const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], L = Math.hypot(dx, dy, dz) || 1, u = [dx / L, dy / L, dz / L];
  let p = Math.abs(u[1]) > .9 ? [1, 0, 0] : [-u[2], 0, u[0]]; const pl = Math.hypot(...p); p = p.map(v => v / pl * t / 2);
  const q = [u[1] * p[2] - u[2] * p[1], u[2] * p[0] - u[0] * p[2], u[0] * p[1] - u[1] * p[0]];
  const c = (o, i, j) => [o[0] + p[0] * i + q[0] * j, o[1] + p[1] * i + q[1] * j, o[2] + p[2] * i + q[2] * j], S = [[1, 1], [-1, 1], [-1, -1], [1, -1]];
  for (let k = 0; k < 4; k++) { const [i0, j0] = S[k], [i1, j1] = S[(k + 1) % 4]; M.quad(c(a, i0, j0), c(a, i1, j1), c(b, i1, j1), c(b, i0, j0), 'paint', hex); }
}
function townhouse(M, R) {
  const pick = a => a[R() * a.length | 0], w = 4.2 + R() * 1.6, hw = w / 2, d = 7 + R() * 3, floors = 2 + (R() * R() * 3 | 0), h = 3.5 + (floors - 1) * 3, wall = pick(FRONT);
  M.box(-hw, hw, -1.6, 3.5, -d, 0, 'paint', pick(['#b9b2a4', '#a9a49a', '#c3b7a6']));
  M.box(-hw, hw, 3.5, h, -d, 1.6, 'paint', wall, '#a9a69d');
  for (const x of [-hw + .16, hw - .16]) M.box(x - .16, x + .16, -1.6, 3.5, 1.28, 1.6, 'paint', wall);
  const shut = R() < .3;
  M.quad([-hw + .35, 0, .03], [hw - .35, 0, .03], [hw - .35, 2.8, .03], [-hw + .35, 2.8, .03], 'paint', shut ? pick(['#8f979c', '#7a6254']) : '#3c4a52');
  if (!shut) M.pane(-hw + .5, hw - .5, .9, 2.6, .05);
  for (let f = 1; f < floors; f++) {
    const y = 3.5 + (f - 1) * 3;
    for (const [a, b] of [[-hw + .35, -.15], [.15, hw - .35]]) { M.quad([a, y + .8, 1.63], [b, y + .8, 1.63], [b, y + 2.3, 1.63], [a, y + 2.3, 1.63], 'paint', '#31465a'); if (R() < .45) M.pane(a + .08, b - .08, y + .88, y + 2.22, 1.66); }
    if (R() < .5) M.box(-hw + .15, hw - .15, y - .05, y + .75, 2.05, 2.15, 'paint', pick(['#8b9094', '#c9c5b8', wall]));
  }
  const top = R();
  if (top < .35) M.gable(-hw, hw, h, .9, -d, 1.6, 'paint', wall, pick(METAL));
  else { M.box(-hw, hw, h, h + .7, 1.4, 1.6, 'paint', wall); if (top < .75) M.box(-.7, .7, h, h + 1.6, -d * .6, -d * .6 + 1.3, 'paint', '#c6cbce'); }
  const blade = R() < .35; if (blade) M.box(hw - .2, hw - .02, 3.8, 6.2, 1.7, 2.6, 'paint', pick(['#c8302a', '#e2b320', '#2f6a8c', '#3c7a52']));
  return [-hw + .2, hw - .2, 3.55, 4.45, 1.66, pick(SHOPS)];
}
const SIGNTEXT = [...SHOPS, '大順加油站', '好鄰超商', '檳榔', '水果'];
const signTex = () => {
  const c = Object.assign(document.createElement('canvas'), { width: 1024, height: 1024 }), x = c.getContext('2d');
  const back = ['#c8302a', '#f2c230', '#1f5fae', '#f4f1e8', '#1e7a4a', '#e8741c', '#7a3c92', '#22272e'], ink = ['#fff6d8', '#b01e18', '#ffffff', '#c0241c', '#fff6d8', '#ffffff', '#fff0a0', '#ffd84a'];
  SIGNTEXT.forEach((t, i) => { const X = i % 2 * 512, Y = (i >> 1) * 128; x.fillStyle = back[i % 8]; x.fillRect(X, Y, 512, 128); x.fillStyle = ink[i % 8]; x.font = '900 88px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(t, X + 256, Y + 68, 480); });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
};
class Signs {
  constructor() { this.p = []; this.u = []; this.o = [0, 0, 0]; this.yaw = 0; }
  at(x, y, z, yaw) { this.o = [x, y, z]; this.yaw = yaw; }
  sign(a, b, c, d, z, i) {
    const cos = Math.cos(this.yaw), sin = Math.sin(this.yaw), u0 = i % 2 * .5 + .004, u1 = u0 + .492, v1 = 1 - (i >> 1) / 8 - .004, v0 = v1 - .117;
    for (const [x, y, u, v] of [[a, c, u0, v0], [b, c, u1, v0], [b, d, u1, v1], [a, c, u0, v0], [b, d, u1, v1], [a, d, u0, v1]]) { this.p.push(this.o[0] + x * cos + z * sin, this.o[1] + y, this.o[2] - x * sin + z * cos); this.u.push(u, v); }
  }
  geometry(origin) {
    if (!this.p.length) return null;
    const p = new Float32Array(this.p); for (let i = 0; i < p.length; i += 3) p[i] -= origin.x, p[i + 1] -= origin.y, p[i + 2] -= origin.z;
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2)); g.computeVertexNormals(); g.computeBoundingSphere(); return g;
  }
}
function workshop(M, R) {
  const pick = a => a[R() * a.length | 0], wall = pick(['#8f9a9e', '#6d8a76', '#b3ada0', '#7f93ab']), roof = pick(METAL);
  M.box(-8, 8, -1.6, 4.6, -10, 0, 'paint', wall);
  for (let x = -7.6; x < 7.8; x += 1.1) M.box(x, x + .08, 0, 4.6, 0, .08, 'paint', '#d8d8d0');
  M.quad([-3, 0, .12], [3, 0, .12], [3, 3.6, .12], [-3, 3.6, .12], 'paint', '#4f5c64');
  M.gable(-8, 8, 4.6, 1.8, -10, 0, 'paint', wall, roof);
  M.pane(4.4, 6.6, 1.4, 2.8, .14);
  return R() < .4 ? [-4.5, 4.5, 3.75, 4.55, .2, '永昌鐵工廠'] : null;
}
function petrol(M) {
  for (const x of [-6, 6]) for (const z of [-7, -3]) M.box(x - .22, x + .22, -1.6, 5, z - .22, z + .22, 'paint', '#d8d8d4');
  M.box(-8, 8, 5, 5.8, -9, -1, 'paint', '#f2f2ee', '#c9ccce'); M.box(-8.05, 8.05, 5.25, 5.55, -9.05, -.95, 'paint', '#d9462c');
  for (const x of [-3, 3]) { M.box(x - .4, x + .4, -.6, 1.6, -5.4, -4.6, 'paint', '#e8e4da'); M.box(x - .42, x + .42, 1.1, 1.5, -5.42, -4.58, 'paint', '#2f6a8c'); }
  for (const x of [-5, 0, 5]) M.pane(x - 1.2, x + 1.2, 4.94, 4.99, -5);
  M.box(-7, 7, -1.6, 3.4, -15, -11, 'paint', '#e4e0d4'); M.pane(-5.5, 5.5, .5, 2.6, -10.96);
  M.box(8.6, 9, -1.6, 4.4, -1.4, -1, 'paint', '#8a8f93');
  return [-6, 6, 5.85, 7.1, -1, '大順加油站'];
}
function betel(M, R) {
  M.box(-1.4, 1.4, -1.6, .5, -2.4, 0, 'paint', '#8f8a80'); M.box(-1.4, 1.4, .5, 2.5, -2.4, -2.3, 'paint', '#3d5f66'); for (const x of [-1.36, 1.36]) M.box(x - .05, x + .05, .5, 2.5, -2.4, 0, 'paint', '#9fc4c8');
  M.box(-1.6, 1.6, 2.5, 2.85, -2.6, .4, 'paint', '#c8302a');
  M.pane(-1.25, 1.25, .7, 2.3, -2.25);
  for (let i = 0; i < 4; i++) M.box(-1.5 + i * .78, -1.5 + i * .78 + .6, 2.9, 3.05, .3, .42, 'paint', LIGHTS[i]);
  return [-1.3, 1.3, 3.15, 4.15, .4, '檳榔'];
}
function fruit(M, R) {
  const pick = a => a[R() * a.length | 0];
  for (const x of [-3, 3]) for (const z of [-2.6, .4]) M.box(x - .07, x + .07, -1.6, 2.8, z - .07, z + .07, 'paint', '#8a8f93');
  M.gable(-3.2, 3.2, 2.8, .7, -2.8, .6, 'paint', '#d8cdb4', pick(AWN));
  for (let i = 0; i < 6; i++) { const x = -2.7 + i * .95; M.box(x, x + .8, -.6, .8, -.9, 0, 'paint', '#a58258'); M.box(x + .05, x + .75, .8, 1.05, -.85, -.05, 'paint', pick(['#e8862a', '#d8c22a', '#5f9a2e', '#c8402a', '#e8862a'])); }
  return [-2, 2, 3.5, 4.5, .5, '水果'];
}
function store(M) {
  M.box(-6, 6, -1.6, 3.9, -8, 0, 'paint', '#e8e8e4', '#b9bcc0');
  M.quad([-5.5, 0, .03], [5.5, 0, .03], [5.5, 2.7, .03], [-5.5, 2.7, .03], 'paint', '#40606c'); M.pane(-5.3, 5.3, .15, 2.55, .06);
  for (const x of [-3.3, -1.1, 1.1, 3.3]) M.box(x - .05, x + .05, 0, 2.7, .06, .1, 'paint', '#d8d8d4');
  M.box(-6.05, 6.05, 2.8, 3.1, -8.05, .12, 'paint', '#e8741c'); M.box(-6.05, 6.05, 3.1, 3.3, -8.05, .12, 'paint', '#6a3f98');
  return [-3.6, 3.6, 3.35, 4.45, .14, '好鄰超商'];
}
function eatery(M, R) {
  const pick = a => a[R() * a.length | 0], wall = pick(FRONT);
  M.box(-4.5, 4.5, -1.6, 3.4, -6, 0, 'paint', wall, '#a9a69d'); M.quad([-3.6, 0, .03], [3.6, 0, .03], [3.6, 2.5, .03], [-3.6, 2.5, .03], 'paint', '#4a3f38'); M.pane(-3.3, 3.3, .9, 2.3, .05);
  M.quad([-4.7, 2.7, 1.5], [4.7, 2.7, 1.5], [4.7, 3.1, .05], [-4.7, 3.1, .05], 'tile', pick(AWN));
  return [-3.4, 3.4, 3.45, 4.55, .08, pick(SHOPS)];
}
const BUILD = { row: townhouse, farm: (M, R) => { farmhouse(M, R); return null; }, workshop, petrol, betel, fruit, store, eatery };
function farmhouse(M, R) {
  const brick = R() < .7 ? '#b0543c' : '#d6cdbb', roof = R() < .7 ? '#a9472f' : '#59806a';
  M.box(-6, 6, -1.6, 3, -5.5, 0, 'tile', brick); M.gable(-6, 6, 3, 1.7, -5.5, 0, 'tile', brick, roof); M.openings(-6, 6, 0, 0, 5);
  for (const x of [-6, 3.2]) { M.box(x, x + 2.8, -1.6, 2.6, 0, 5, 'tile', brick); for (const [a, b] of [[x - .3, x + 1.4], [x + 3.1, x + 1.4]]) M.quad([a, 2.6, 5.2], [b, 3.7, 5.2], [b, 3.7, 0], [a, 2.6, 0], 'tile', roof); M.quad([x, 2.6, 5], [x + 2.8, 2.6, 5], [x + 1.4, 3.6, 5], [x + 1.4, 3.6, 5], 'tile', brick); }
}

function shapes() {
  const R = rng(5), tuft = [], col = [], rgbv = h => new THREE.Color(h).toArray();
  for (let i = 0; i < 14; i++) {
    const a = R() * 6.3, r = R() * .25, h = .35 + R() * .3, lean = .08 + R() * .2, dx = Math.cos(a), dz = Math.sin(a), bx = dx * r, bz = dz * r;
    tuft.push(bx - dz * .035, 0, bz + dx * .035, bx + dz * .035, 0, bz - dx * .035, bx + dx * lean, h, bz + dz * lean);
    col.push(...rgbv('#3f6a22'), ...rgbv('#3f6a22'), ...rgbv(i % 3 ? '#8fc044' : '#c2d46a'));
  }
  const grass = new THREE.BufferGeometry(); grass.setAttribute('position', new THREE.Float32BufferAttribute(tuft, 3)); grass.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); grass.setAttribute('normal', new THREE.Float32BufferAttribute(tuft.flatMap((v, i) => i % 3 === 1 ? 1 : 0), 3));
  const veg = mergeGeometries([0, 1, 2, 3].map(i => colored(lumpy(new THREE.IcosahedronGeometry(.3, 0), .4, i * 1.7).scale(1, .7, 1).translate(i * .75 - 1.1, .15, 0), i % 2 ? '#5f8f3a' : '#77a84a')));
  const lantern = mergeGeometries([colored(new THREE.SphereGeometry(.34, 10, 8).scale(1, .82, 1), '#ffffff'), colored(new THREE.CylinderGeometry(.13, .13, .12, 8).translate(0, .32, 0), '#8a7020'), colored(new THREE.CylinderGeometry(.13, .13, .12, 8).translate(0, -.32, 0), '#8a7020')]);
  const frond = [];
  for (let i = 0; i < 9; i++) for (const [a, b, len] of [[.75, 0, 1.3], [-.1, 1.1, 1.1], [-.8, 2.1, .9]]) frond.push(colored(new THREE.ConeGeometry(.2, len, 4).scale(1, 1, .25).translate(0, len / 2, 0).rotateZ(a - Math.PI / 2).translate(b, 6.7 + (b ? (b > 1.5 ? .15 : .55) : 0), 0).rotateY(i * .7), i % 2 ? '#3f7a2c' : '#5a9436'));
  const palm = mergeGeometries([colored(new THREE.CylinderGeometry(.11, .17, 6.8, 6).translate(0, 3.2, 0), '#8d8672'), colored(new THREE.CylinderGeometry(.13, .12, .9, 6).translate(0, 6.3, 0), '#7aa03e'), ...frond]);
  return { grass, veg, lantern, palm };
}

export default function (world) {
  const T = world.T, P = {}, G = shapes();
  const lite = matchMedia('(pointer: coarse)').matches;
  const MAT = { grass: std({ vertexColors: true, side: THREE.DoubleSide, emissive: '#101a06' }), veg: std({ vertexColors: true, flatShading: true }), palm: std({ vertexColors: true, flatShading: true, side: THREE.DoubleSide }), lantern: std({ color: '#d8241c', emissive: '#ff2408', emissiveIntensity: .4, roughness: .55 }) };
  const town = std({ map: atlas(), vertexColors: true, side: THREE.DoubleSide });
  const ground = (x, z) => world.land.surface(x, z).h;
  const E = (s, side) => T.barrier(s, side).e;
  const D = (s, side, e) => side > 0 ? T.width(s) + e : -e;
  const settled = s => C.SETTLE.some(([a, b]) => s >= a && s < b);
  const open = s => s > 20 && s < T.length - 20 && !T.onBridge(s) && !T.onBridge(s + 20) && !T.onBridge(s - 20);
  const temple_at = (s, side) => TEMPLES.some(([ts, k, , z]) => k === side && s - ts < 28 * z && ts - s < (z > 1.2 ? 120 : 30));
  const lanterned = s => LANTERNS.some(([a, b]) => s >= a && s < b);
  const dense = s => { let n = 0; for (const h of HOUSES) if (Math.abs(h[0] - s) < 120) n++; return n >= 9; };

  const water = std({ vertexColors: true, roughness: .07, metalness: .85, side: THREE.DoubleSide });
  const tex = signTex(), SIGNMAT = std({ map: tex, emissive: '#ffffff', emissiveMap: tex, emissiveIntensity: .06 });
  const LIT = std({ color: '#40505a', emissive: '#ffbe62', emissiveIntensity: 0, side: THREE.DoubleSide });
  const bend = s => { let k = 0; for (let d = -50; d <= 50; d += 10) { const v = T.curve(clamp(s + d, 0, T.length - 1)); if (Math.abs(v) > Math.abs(k)) k = v; } return k; };
  const outer = (s, side, e) => { const k = bend(s); return Math.abs(k) > 1 / 70 && k * side < 0 && e < 18; };

  world.shapers.push((x, z, h) => {
    const at = T.near(x, z).s, Y = T.roadY(at), rise = Math.abs(h - Y);
    if (h < .7 || rise > 9 || T.onBridge(at)) return h;
    const p = T.pos(at, T.axis(at), {}), d = Math.hypot(x - p.x, z - p.z);
    return d > 340 ? h : h + (Y - .55 - h) * (1 - smooth(220, 340, d)) * smooth(7, 13, d) * (1 - smooth(6, 9, rise));
  });
  world.paint.push((w, x, z, h, slope, s) => {
    if (h < .7 || Math.abs(h - T.roadY(s)) > 9) return;
    const k = 1 - smooth(.08, .2, slope); w[0] = Math.max(w[0], k); w[1] *= 1 - k; w[2] *= 1 - k; w[3] *= 1 - k;
  });

  const lots = [], grid = new Map(), cellKey = (i, j) => i * 100000 + j;
  const taken = (x, z, r) => { const i = Math.floor(x / 20), j = Math.floor(z / 20); for (let a = i - 1; a <= i + 1; a++) for (let b = j - 1; b <= j + 1; b++) for (const [u, v, q] of grid.get(cellKey(a, b)) ?? []) if (Math.hypot(u - x, v - z) < r + q) return true; return false; };
  {
    const R = rng(911);
    const SIZE = { row: 2.6, farm: 8, workshop: 9, petrol: 11, betel: 2, fruit: 3.5, store: 6.5, eatery: 5 };
    const put = (s, side, e, kind) => {
      if (!open(s) || temple_at(s, side) || outer(s, side, e)) return false;
      const r = SIZE[kind], p = T.pos(s, D(s, side, E(s, side) + e), {}), back = kind === 'row' ? 4 : r * .6, nx = Math.cos(p.h) * side, nz = Math.sin(p.h) * side, cx = p.x + nx * back, cz = p.z + nz * back;
      if (taken(cx, cz, r)) return false;
      const k = cellKey(Math.floor(cx / 20), Math.floor(cz / 20)); (grid.get(k) ?? grid.set(k, []).get(k)).push([cx, cz, r]);
      lots.push({ s, side, x: p.x, z: p.z, kind, yaw: -p.h + (side > 0 ? -Math.PI / 2 : Math.PI / 2), seed: lots.length * 37 + 11 });
      return true;
    };
    const both = () => R() < .5 ? -1 : 1;
    for (let s = 2600, i = 0; s < T.length - 500; s += 5200, i++) for (let t = s; t < s + 900 && !put(t, i % 2 ? 1 : -1, 5, 'petrol'); t += 60);
    for (let s = 1200, i = 0; s < T.length - 500; s += 2700, i++) for (let t = s; t < s + 600 && !put(t, i % 2 ? -1 : 1, 4.5, 'store'); t += 40);
    for (const [a, b] of C.SETTLE) for (let s = a; s < b; s += 5.6) {
      for (const side of [-1, 1]) {
        if (R() < .14) continue;
        const special = R();
        put(s, side, 3.6 + R() * R() * 3, special < .03 ? 'eatery' : special < .045 ? 'betel' : special < .06 ? 'fruit' : 'row');
      }
    }
    for (let s = 500; s < T.length - 300; s += 70) for (const side of [-1, 1]) {
      if (settled(s) || R() < .42) continue;
      const q = R(), kind = q < .34 ? 'farm' : q < .54 ? 'workshop' : q < .66 ? 'betel' : q < .76 ? 'fruit' : q < .88 ? 'eatery' : 'row';
      const at = s + R() * 45;
      if (kind === 'row') { const n = 3 + (R() * 4 | 0); for (let i = 0; i < n; i++) put(at + i * 5.6, side, 5, 'row'); }
      else put(at, side, kind === 'farm' ? 9 + R() * 16 : kind === 'workshop' ? 7 + R() * 9 : 3.5 + R() * 3, kind);
    }
    for (const [s, x, z] of HOUSES) {
      if (!open(s)) continue;
      const p = T.pos(s, T.axis(s), {}), side = (x - p.x) * Math.cos(p.h) + (z - p.z) * Math.sin(p.h) > 0 ? 1 : -1;
      const e = Math.hypot(x - p.x, z - p.z) - T.width(s) / 2 - E(s, side);
      if (e > 6) put(s, side, e, R() < .55 ? 'farm' : R() < .7 ? 'row' : 'workshop');
    }
  }

  const GROW = { green: ['#5f9e2c', '#86c63e'], yellow: ['#b8962f', '#e0c452'], stubble: ['#9a8258', '#c2ad74'], veg: ['#8a6a48', '#4f8f3c'], garlic: ['#97795a', '#a6c884'], peanut: ['#a5855a', '#3f7430'] };
  const ONE_ = ['green', 'yellow', 'water', 'green', 'stubble', 'water', 'green', 'yellow'], TWO = ['veg', 'garlic', 'net', 'peanut', 'green', 'veg', 'water', 'yellow', 'garlic', 'net'];
  const COLS = PADDY;
  function* build(q) {
    const { s0, s1, origin: o, group } = q, R = rng(q.i * 2917 + 5), lists = { grass: [], veg: [], lantern: [], palm: [] }, M = new Mass(), W = new Mass(), G2 = new Signs();
    const pick = a => a[R() * a.length | 0];
    const at = (s, d) => { const p = T.pos(clamp(s, 0, T.length - 1), d, P); return [p.x, p.z]; };
    const put = (kind, x, y, z, k, yaw, c) => lists[kind].push([x, y, z, k, k, k, yaw, c]);
    for (const l of lots) {
      if (l.s < s0 || l.s >= s1 || world.roadDist(l.x, l.z) < 2) continue;
      const y = q.groundAt(l.x, l.z); if (y < .8) continue;
      const roadY = T.roadY(l.s), base = Math.max(y, roadY - .4);
      M.at(l.x, base, l.z, l.yaw);
      const sign = BUILD[l.kind](M, rng(l.seed));
      if (sign) { const [a, b, c, d, z, name] = sign; G2.at(M.o[0], M.o[1], M.o[2], l.yaw); G2.sign(a, b, c, d, z, Math.max(0, SIGNTEXT.indexOf(name))); }
    }
    yield;
    const CL = 28, E0 = 3.4, WIDE = 15, ROWN = lite ? 3 : 5;
    for (let s = Math.ceil(s0 / CL) * CL; s < s1; s += CL) for (const side of [-1, 1]) {
      if (!open(s) || !open(s + CL) || temple_at(s, side) || temple_at(s + CL, side)) continue;
      const curve = bend(s + CL / 2), Y = T.roadY(s);
      const point = (s_, e, lift) => { const [x, z] = at(s_, D(s_, side, E(s_, side) + e)); return [x, q.groundAt(x, z) + lift, z]; };
      if (!settled(s) && Math.abs(curve) < 1 / 90) {
        M.at(0, 0, 0, 0); W.at(0, 0, 0, 0);
        const a = point(s, 1.5, .12), b = point(s + CL / 2, 1.5, .12), c = point(s + CL, 1.5, .12), d = point(s, 2.6, .12), e = point(s + CL / 2, 2.6, .12), f = point(s + CL, 2.6, .12);
        if ([a, b, c].every(v => v[1] > .9 && Math.abs(v[1] - Y) < 2)) { W.quad(a, b, e, d, 'paint', '#7fa3b4'); W.quad(b, c, f, e, 'paint', '#7fa3b4'); for (const [u, v] of [[a, b], [b, c], [d, e], [e, f]]) bar(M, u, v, .22, '#b9b6a8'); }
      }
      for (let row = 0; row < ROWN; row++) {
        const e = E0 + row * WIDE;
        if (Math.abs(curve) > 1 / 500 && curve * side > 0 && (row > 1 || Math.abs(curve) > 1 / 120)) continue;
        if ([.15, .5, .85].some(u => [.25, .75].some(v => { const c = point(s + CL * u, e + WIDE * v, 0); return taken(c[0], c[2], 6.5) || world.roadDist(c[0], c[2]) < 2; }))) continue;
        const list = s > 100000 ? TWO : ONE_, type = list[Math.floor(noise(Math.floor(s / (CL * 2)) * 7.3, side * 3.1 + Math.floor(row / 2) * 5.7) * 37) % list.length];
        const g = []; let bad = false;
        for (let i = 0; i <= 2; i++) { g.push([]); for (let j = 0; j <= 2; j++) { const c = point(s + .5 + (CL - 1) * i / 2, e + .4 + (WIDE - .8) * j / 2, .1); if (c[1] < .9 || Math.abs(c[1] - Y) > 3.5) bad = true; g[i].push(c); } }
        if (bad) continue;
        const uv = (u, v, lift = 0) => { const i = Math.min(1, u * 2 | 0), j = Math.min(1, v * 2 | 0), p = u * 2 - i, r = v * 2 - j; return [0, 1, 2].map(k => (g[i][j][k] * (1 - p) + g[i + 1][j][k] * p) * (1 - r) + (g[i][j + 1][k] * (1 - p) + g[i + 1][j + 1][k] * p) * r + (k === 1 ? lift : 0)); };
        const patch = (mass, u0, u1, v0, v1, lift, hex) => { for (let i = 0; i < 2; i++) { const a = u0 + (u1 - u0) * i / 2, b = u0 + (u1 - u0) * (i + 1) / 2; mass.quad(uv(a, v0, lift), uv(b, v0, lift), uv(b, v1, lift), uv(a, v1, lift), 'paint', hex); } };
        M.at(0, 0, 0, 0); W.at(0, 0, 0, 0);
        if (type === 'water') {
          patch(W, 0, 1, 0, 1, 0, '#b4cede');
          for (let k = 1; k < 8; k += 1) if (row < 2) patch(M, .02, .98, k / 8, k / 8 + .012, .06, '#6f9a44');
        } else if (type === 'net') {
          patch(M, 0, 1, 0, 1, 0, '#8a6a48');
          for (let k = 0; k < 3; k++) {
            const v0 = .04 + k / 3, v1 = v0 + .27, m = (v0 + v1) / 2;
            for (let i = 0; i < 2; i++) { const a = .04 + i * .46, b = a + .46; M.quad(uv(a, v0, 0), uv(b, v0, 0), uv(b, v0, 1.5), uv(a, v0, 1.5), 'paint', '#cfd6d2'); M.quad(uv(a, v1, 0), uv(b, v1, 0), uv(b, v1, 1.5), uv(a, v1, 1.5), 'paint', '#cfd6d2'); M.quad(uv(a, v0, 1.5), uv(b, v0, 1.5), uv(b, m, 2.3), uv(a, m, 2.3), 'paint', '#eef1ee'); M.quad(uv(a, m, 2.3), uv(b, m, 2.3), uv(b, v1, 1.5), uv(a, v1, 1.5), 'paint', '#dde3e0'); }
          }
        } else {
          const [base, crop] = GROW[type], n = type === 'garlic' ? 10 : type === 'veg' ? 6 : 8, tall = type === 'veg' ? .32 : type === 'yellow' ? .22 : .14, across = (type === 'veg' || type === 'garlic' || type === 'peanut') && Math.floor(s / CL) % 2 === 0;
          patch(M, 0, 1, 0, 1, 0, base);
          for (let k = 0; k < n; k++) {
            const a = (k + .2) / n, b = (k + .66) / n;
            if (across) M.quad(uv(a, .02, tall), uv(b, .02, tall), uv(b, .98, tall), uv(a, .98, tall), 'paint', crop);
            else patch(M, .01, .99, a, b, tall, crop);
          }
          if (!lite && !row && (type === 'green' || type === 'yellow')) for (let k = 0; k < 24; k++) { const [x, y, z] = uv((k % 8 + .3 + R() * .4) / 8, (Math.floor(k / 8) + .5) / 7, 0); put('grass', x, y - .05, z, .65, R() * 6.3, ONE[type === 'yellow' ? 2 : 0]); }
        }
        bar(M, uv(0, 1, .08), uv(.5, 1, .08), .5, '#9c8660'); bar(M, uv(.5, 1, .08), uv(1, 1, .08), .5, '#9c8660'); bar(M, uv(0, 0, .08), uv(0, 1, .08), .5, '#9c8660');
        if (!row) { bar(M, uv(0, 0, .08), uv(.5, 0, .08), .5, '#9c8660'); bar(M, uv(.5, 0, .08), uv(1, 0, .08), .5, '#9c8660'); }
      }
    }
    for (let s = Math.ceil(s0 / 410) * 410; s < s1; s += 410) {
      const side = (s / 410) % 2 ? 1 : -1;
      if (!open(s) || settled(s) || temple_at(s, side) || outer(s, side, 3)) continue;
      const pt = (u, e) => { const [x, z] = at(s + u, D(s + u, side, E(s + u, side) + e)); return [x, q.groundAt(x, z) + .3, z]; };
      M.at(0, 0, 0, 0); M.quad(pt(-1.6, .2), pt(1.6, .2), pt(1.6, 30), pt(-1.6, 30), 'paint', '#b0a488');
      for (const [u, e] of [[-3.5, 3.2], [3.6, 4.6]]) { const [x, y, z] = pt(u, e); if (world.roadDist(x, z) > 2) put('palm', x, y - .5, z, .85 + R() * .3, R() * 6.3, ONE[0]); }
      const [x, y, z] = pt(5.5, 3); if (world.roadDist(x, z) > 2) put('veg', x, y - .3, z, 1, R() * 6.3, ONE[0]);
    }
    for (let s = Math.ceil(s0 / 3) * 3; s < s1; s += 3) {
      if (!open(s) || settled(s)) continue;
      for (const side of [-1, 1]) if (R() < .12) { const [x, z] = at(s + R() * 3, D(s, side, E(s, side) + .3 + R())), y = q.groundAt(x, z); if (y > .8 && world.roadDist(x, z) > .3) put('grass', x, y - .05, z, .7 + R() * .4, R() * 6.3, ONE[R() * 3 | 0]); }
    }
    yield;
    for (const [a, b, step] of LANTERNS) for (let s = Math.ceil(Math.max(s0, a) / step) * step; s < Math.min(s1, b); s += step) {
      if (!open(s)) continue;
      M.at(0, 0, 0, 0);
      const y0 = T.roadY(s), L = -(E(s, -1) + .7), Rr = T.width(s) + E(s, 1) + .7, ends = [at(s, L), at(s, Rr)];
      for (const [x, z] of ends) bar(M, [x, y0 - .6, z], [x, y0 + 7.6, z], .18, '#8c8f92');
      const N = Math.ceil((Rr - L) / 1.25);
      let prev = null;
      for (let i = 0; i <= N; i++) {
        const t = i / N, [x, z] = at(s, L + (Rr - L) * t), y = y0 + 7.55 - 2.2 * t * (1 - t);
        if (prev) bar(M, prev, [x, y, z], .045, '#2b2b2b');
        prev = [x, y, z];
        if (i && i < N) put('lantern', x, y - .46, z, 1, 0, ONE[0]);
      }
    }
    for (const q of gather) for (let s = Math.ceil((q.s - q.n * .45 - 1) / 2) * 2; s < q.s + q.n * .45 + 1; s += 2) {
      if (s < s0 || s >= s1 || !open(s)) continue;
      M.at(0, 0, 0, 0);
      const p = d => { const v = T.pos(s + d, D(s + d, q.side, E(s + d, q.side) + .3), P); return [v.x, v.z]; }, y = T.roadY(s), a = p(0), b = p(2);
      for (const h of [.55, 1]) bar(M, [a[0], y + h, a[1]], [b[0], y + h, b[1]], .06, '#cfd3d6');
      bar(M, [a[0], y - .2, a[1]], [a[0], y + 1, a[1]], .07, '#9aa0a5');
    }
    for (let s = Math.ceil(s0 / 17) * 17; s < s1; s += 17) {
      if (!lanterned(s) || !open(s)) continue;
      for (const side of [-1, 1]) {
        if (temple_at(s, side)) continue;
        M.at(0, 0, 0, 0);
        const [x, z] = at(s, D(s, side, E(s, side) + 1.1)), y = T.roadY(s), c = pick(['#e2b320', '#c8302a', '#e2b320', '#e06a1c']), p = T.pos(s, 0, P), fx = Math.sin(p.h) * 1.1, fz = -Math.cos(p.h) * 1.1;
        bar(M, [x, y - .6, z], [x, y + 4.6, z], .09, '#b9bcc0');
        M.quad([x, y + 4.55, z], [x + fx, y + 4.0, z + fz], [x + fx, y + 4.0, z + fz], [x, y + 3.2, z], 'paint', c);
        if (R() < .16) {
          const [tx, tz] = at(s + 5, D(s, side, E(s, side) + 1.7)); M.at(tx, y - .15, tz, -p.h);
          M.box(-.5, .5, .72, .8, -1.1, 1.1, 'paint', '#d9d4c4'); for (const u of [-1, 1]) M.box(-.4, .4, -.4, .72, u - .05, u + .05, 'paint', '#6f6a60');
          for (let k = 0; k < 9; k++) M.box(-.25 + (k % 3) * .2, -.17 + (k % 3) * .2, .8, 1.08, -.8 + Math.floor(k / 3) * .5, -.72 + Math.floor(k / 3) * .5, 'paint', '#a9d4ee');
          M.box(-.04, .04, .8, 2.3, -.04, .04, 'paint', '#8c8f92'); M.gable(-1.1, 1.1, 2.3, .45, -1.2, 1.2, 'paint', '#e9e4d8', pick(['#3f6d94', '#59806a', '#c8302a']));
        }
      }
    }
    if (s1 > TRUSS[0] && s0 < TRUSS[1]) {
      const SPAN = 62, NP = 8, red = '#c0392b';
      M.at(0, 0, 0, 0);
      for (let k = 0; TRUSS[0] + k * SPAN < TRUSS[1] - 30; k++) {
        const a = TRUSS[0] + k * SPAN, len = Math.min(SPAN, TRUSS[1] - a);
        if (a < s0 || a >= s1) continue;
        const pt = (i, side, h) => { const s = a + .4 + (len - .8) * i / NP, p = T.pos(s, D(s, side, E(s, side) + .75), P); return [p.x, T.roadY(s) + h, p.z]; };
        const top = i => i === 0 || i === NP ? 0 : 6.6 + 2.4 * Math.sin(Math.PI * i / NP);
        for (const side of [-1, 1]) {
          for (let i = 0; i < NP; i++) {
            bar(M, pt(i, side, .2), pt(i + 1, side, .2), .42, red);
            bar(M, pt(i, side, top(i) || .2), pt(i + 1, side, top(i + 1) || .2), .42, red);
            if (i) bar(M, pt(i, side, .2), pt(i, side, top(i)), .26, red);
            if (i && i < NP - 1) bar(M, pt(i, side, i < NP / 2 ? top(i) : .2), pt(i + 1, side, i < NP / 2 ? .2 : top(i + 1)), .22, red);
          }
        }
        for (let i = 1; i < NP; i++) { bar(M, pt(i, -1, top(i)), pt(i, 1, top(i)), .28, red); if (i < NP - 1) bar(M, pt(i, -1, top(i)), pt(i + 1, 1, top(i + 1)), .13, red); }
        bar(M, pt(1, -1, top(1) - 1.1), pt(1, 1, top(1) - 1.1), .2, red);
      }
    }
    yield;
    const geo = M.geometry(o); if (geo) { const m = new THREE.Mesh(geo, town); m.castShadow = m.receiveShadow = true; group.add(m); }
    const wet = W.geometry(o); if (wet) { const m = new THREE.Mesh(wet, water); m.receiveShadow = true; group.add(m); }
    const pane = M.glow(o); if (pane) group.add(new THREE.Mesh(pane, LIT));
    const signs = G2.geometry(o); if (signs) group.add(new THREE.Mesh(signs, SIGNMAT));
    const X = new THREE.Object3D();
    for (const [kind, list] of Object.entries(lists)) {
      if (!list.length) continue;
      const m = new THREE.InstancedMesh(G[kind], MAT[kind], list.length);
      list.forEach(([x, y, z, sx, sy, sz, yaw, c], k) => { X.position.set(x - o.x, y - o.y, z - o.z); X.rotation.set(0, yaw, 0); X.scale.set(sx, sy, sz); X.updateMatrix(); m.setMatrixAt(k, X.matrix); m.setColorAt(k, c); });
      m.receiveShadow = kind !== 'lantern'; m.castShadow = kind === 'palm'; m.computeBoundingSphere(); m.userData.shared = true; group.add(m);
    }
  }

  const things = [];
  const thing = (p, far, make) => things.push({ p, far, make, obj: null });
  const beside = (s, side, e) => { const p = T.pos(s, D(s, side, e), {}), c = T.pos(s, T.axis(s), {}); return { x: p.x, z: p.z, yaw: Math.atan2(c.x - p.x, c.z - p.z), base: T.roadY(s) - .25 }; };

  const KINDS = ['shrine', 'banyan', 'house', 'tower', 'board', 'shrine', 'silo', 'banyan', 'board'];
  const spots = [];
  for (let s = 2400, k = 0; s < T.length - 900; s += 1500) {
    if (s > 41100 && s < 103600) continue;
    let at = s; while (at < s + 900 && (!open(at) || !open(at - 40) || !open(at + 40) || settled(at) || TEMPLES.some(t => Math.abs(t[0] - at) < 200))) at += 60;
    if (at >= s + 900) continue;
    const side = k % 3 === 0 ? -1 : 1; spots.push([at, side, KINDS[k % KINDS.length], k]); k++;
  }
  for (const [s, side, kind, k] of spots) {
    const b = beside(s, side, E(s, side) + (kind === 'board' ? 5 : kind === 'shrine' ? 9 : 14));
    thing({ x: b.x, y: 0, z: b.z }, 900, () => {
      const g = new THREE.Group(), y = Math.max(b.base - .1, ground(b.x, b.z) - .3), R = rng(k * 97 + 3);
      const mesh = (geo, mat, x = 0, h = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, h, z); m.castShadow = m.receiveShadow = true; g.add(m); return m; };
      const built = draw => { const M = new Mass(); draw(M); return mesh(M.geometry({ x: 0, y: 0, z: 0 }), town); };
      if (kind === 'shrine') { built(M => { temple(M); M.box(-8, 8, -3, .1, 1, 8, 'stone', '#e8e4da', '#bdb6a6', 'paint'); }).scale.setScalar(.55); for (let i = 0; i < 5; i++) { const sp = new THREE.Sprite(haze); sp.position.set((i % 2 ? -2 : 2), 1.6 + i * .7, 3.6); sp.scale.setScalar(2 + i * .5); g.add(sp); } }
      else if (kind === 'banyan') {
        const crown = new THREE.InstancedMesh(PLANTS[0], leafMat, 70), tone = tints(['#8fae72', '#a7c486', '#7d9c66', '#b9d096']), X = new THREE.Object3D();
        for (let i = 0; i < 70; i++) { const a = R() * 6.3, r = Math.sqrt(R()) * (i < 46 ? 9 : 5); X.position.set(Math.cos(a) * r, (i < 46 ? 6 : 8.4) + R() * 1.2 - r / 9, Math.sin(a) * r); X.rotation.set(0, R() * 6.3, 0); X.scale.set(1.3 + R() * .4, .8, 1.3 + R() * .4); X.updateMatrix(); crown.setMatrixAt(i, X.matrix); crown.setColorAt(i, tone[R() * 4 | 0]); }
        crown.userData.shared = true; crown.castShadow = true; crown.computeBoundingSphere(); g.add(crown);
        mesh(new THREE.CylinderGeometry(.6, 1, 7, 9), std({ color: '#8d7c68' }), 0, 3.2);
      }
      else if (kind === 'house') built(M => { farmhouse(M, R); M.box(8, 15, -2, 3.4, -4, 2, 'paint', '#d8d4c8'); M.gable(8, 15, 3.4, 1.2, -4, 2, 'paint', '#d8d4c8', '#3f6d94'); });
      else if (kind === 'tower') { for (const x of [-2, 2]) mesh(new THREE.CylinderGeometry(.35, .5, 17, 8), std({ color: '#b9b4a8' }), x, 8); mesh(new THREE.CylinderGeometry(4, 3.4, 5, 16), std({ color: '#d8d2c2' }), 0, 19); mesh(new THREE.ConeGeometry(4.2, 1.8, 16), std({ color: '#a9472f' }), 0, 22.4); }
      else if (kind === 'silo') { for (const x of [-7, 0, 7]) { mesh(new THREE.CylinderGeometry(3.1, 3.1, 13, 18), std({ color: '#c9cdd0' }), x, 6); mesh(new THREE.ConeGeometry(3.3, 2.4, 18), std({ color: '#8f9598' }), x, 13.7); } }
      else {
        for (const x of [-3.2, 3.2]) mesh(new THREE.CylinderGeometry(.14, .18, 7, 8), std({ color: '#8a8f93' }), x, 3);
        const color = ['#c8302a', '#2f6a8c', '#3c7a52', '#e2b320'][k % 4];
        mesh(new THREE.BoxGeometry(8.4, 3.2, .25), std({ color }), 0, 6.6);
        const K = new Kit(); K.face(-3.9, 3.9, 5.4, 7.8, .15, '#ffffff', NAME(SIGNS[k % SIGNS.length]), .9); const sign = K.mesh(false); if (sign) g.add(sign);
      }
      const inner = new THREE.Group(); inner.add(...g.children); inner.position.set(b.x, y, b.z); inner.rotation.y = kind === 'board' ? b.yaw + side * 1.1 : b.yaw; g.add(inner); return g;
    });
  }

  const haze = (() => { const c = Object.assign(document.createElement('canvas'), { width: 64, height: 64 }), x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 2, 32, 32, 31); g.addColorStop(0, 'rgba(235,228,216,.75)'); g.addColorStop(1, 'rgba(235,228,216,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), transparent: true, opacity: .28, depthWrite: false }); })();
  for (let s = 1500, i = 0; s < T.length - 600; s += 3000, i++) {
    if (s > 41000 && s < 104000) { if (s > 41000) s += 0; continue; }
    let at = s; while (at < s + 600 && (!open(at) || Math.abs(T.curve(at)) > 1 / 200 || ARCHES.some(a => Math.abs(a[0] - at) < 150) || at > TRUSS[0] - 100 && at < TRUSS[1] + 100)) at += 40;
    if (at >= s + 600) continue;
    const race = at < 100000 ? 0 : 1, next = PLACES.filter(([ps]) => ps > at + 700 && (race ? ps > 100000 : ps < 100000)).slice(0, 2);
    if (!next.length) continue;
    const p = T.pos(at, T.axis(at), {}), station = at;
    thing({ x: p.x, y: 0, z: p.z }, 700, () => {
      const g = new THREE.Group(), y = T.roadY(station), L = -(E(station, -1) + .8), Rr = T.width(station) + E(station, 1) + .8, a = T.pos(station, L, {}), b = T.pos(station, Rr, {});
      const M = new Mass(); M.at(0, 0, 0, 0);
      for (const v of [a, b]) bar(M, [v.x, y - .6, v.z], [v.x, y + 8.4, v.z], .32, '#9aa0a5');
      bar(M, [a.x, y + 5.9, a.z], [b.x, y + 5.9, b.z], .24, '#9aa0a5'); bar(M, [a.x, y + 8.3, a.z], [b.x, y + 8.3, b.z], .24, '#9aa0a5');
      const m = new THREE.Mesh(M.geometry({ x: 0, y: 0, z: 0 }), town); m.castShadow = true; g.add(m);
      const c = Object.assign(document.createElement('canvas'), { width: 512, height: 160 }), x = c.getContext('2d');
      x.fillStyle = '#0d6b45'; x.fillRect(0, 0, 512, 160); x.strokeStyle = '#fff'; x.lineWidth = 6; x.strokeRect(7, 7, 498, 146);
      x.fillStyle = '#fff'; x.font = '700 54px sans-serif'; x.textBaseline = 'middle';
      next.forEach(([ps, name], k) => { const yy = next.length > 1 ? 48 + k * 66 : 80; x.textAlign = 'left'; x.fillText(name, 128, yy); x.textAlign = 'right'; x.fillText(Math.max(1, Math.round((ps - station) / 1000)) + ' km', 486, yy); });
      x.beginPath(); x.arc(66, 80, 44, 0, 6.3); x.fill(); x.fillStyle = '#14449a'; x.textAlign = 'center'; x.font = `700 ${race ? 36 : 54}px sans-serif`; x.fillText(race ? '145' : '1', 66, 82);
      const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
      const panel = new THREE.Mesh(new THREE.PlaneGeometry(8.6, 2.7), new THREE.MeshStandardMaterial({ map: tex, emissive: '#ffffff', emissiveMap: tex, emissiveIntensity: .18, roughness: .8 }));
      const mid = T.pos(station, T.width(station) * .62, {}); panel.position.set(mid.x, y + 7.1, mid.z); panel.rotation.y = -mid.h; panel.translateZ(.18); g.add(panel); return g;
    });
  }
  for (const [s, side, e, size] of TEMPLES) {
    const b = beside(s, side, e + 3 * size);
    thing({ x: b.x, y: 0, z: b.z }, 1500, () => {
      const g = new THREE.Group(), M = new Mass(); temple(M);
      M.box(-11, 11, -5, .1, 2, 11, 'stone', '#e8e4da', '#bdb6a6', 'paint');
      for (const x of [-4, 4]) { M.box(x - .5, x + .5, 0, 1.3, 6, 7, 'paint', '#6d5a3a'); M.box(x - .7, x + .7, 1.3, 1.6, 5.8, 7.2, 'paint', '#8a6f3f'); }
      const m = new THREE.Mesh(M.geometry({ x: 0, y: 0, z: 0 }), town); m.castShadow = m.receiveShadow = true; g.add(m);
      for (let i = 0; i < 7; i++) { const sp = new THREE.Sprite(haze); sp.position.set((i % 2 ? -4 : 4) + (i - 3) * .4, 2.2 + i * .8, 6.5 + (i % 3)); sp.scale.setScalar(2.4 + i * .6); g.add(sp); }
      const inner = new THREE.Group(); inner.add(...g.children); inner.position.set(b.x, b.base, b.z); inner.rotation.y = b.yaw; inner.scale.setScalar(size); g.add(inner); return g;
    });
  }
  for (const [s, name] of ARCHES) {
    const p = T.pos(s, 0, {});
    thing(p, 1500, origin => {
      const M = new Mass(), y = T.roadY(s), L = -(E(s, -1) + 1), Rr = T.width(s) + E(s, 1) + 1, a = T.pos(s, L, {}), b = T.pos(s, Rr, {});
      const W = Math.hypot(b.x - a.x, b.z - a.z), mx = (a.x + b.x) / 2, mz = (a.z + b.z) / 2, yaw = Math.atan2(a.z - b.z, b.x - a.x);
      M.at(mx, y, mz, yaw);
      const h = W / 2;
      for (const x of [-h, h]) { M.box(x - .45, x + .45, -.6, 7.6, -.45, .45, 'paint', '#b23a2c'); M.box(x - .75, x + .75, -.6, .9, -.75, .75, 'stone', '#ffffff'); }
      M.box(-h - .9, h + .9, 6.2, 6.6, -.4, .4, 'paint', '#d0a53c'); M.box(-h - .9, h + .9, 7.6, 8.1, -.5, .5, 'paint', '#b23a2c');
      for (const [w, base] of [[h + 2, 8.1], [h * .5, 9.5]]) { for (const z of [-1.2, 1.2]) M.quad([-w, base + .35, z], [w, base + .35, z], [w - .5, base + 1.25, 0], [-w + .5, base + 1.25, 0], 'tile', '#b4492c'); M.box(-w + .4, w - .4, base + 1.2, base + 1.45, -.12, .12, 'paint', '#2c5c48'); for (const k of [-1, 1]) bar(M, [k * (w - .5), base + 1.35, 0], [k * (w + .5), base + 2.1, 0], .22, '#2c5c48'); }
      M.box(-h * .45, h * .45, 8.1, 9.5, -.3, .3, 'paint', '#7e3226');
      const geo = M.geometry({ x: 0, y: 0, z: 0 }), m = new THREE.Mesh(geo, town); m.castShadow = true;
      const K = new Kit(); K.at(mx, y, mz, yaw); K.face(-3, 3, 6.65, 7.55, .52, '#ffffff', NAME(name), .9);
      const g = new THREE.Group(); g.add(m); const sign = K.mesh(false); if (sign) g.add(sign); return g;
    });
  }
  for (const [s, side, e, name] of STATIONS) {
    const b = beside(s, side, e);
    thing({ x: b.x, y: 0, z: b.z }, 900, () => {
      const M = new Mass(); M.box(-9, 9, -3, 3.6, -7, 0, 'paint', '#e6dfcc'); M.gable(-9, 9, 3.6, 2, -7, 0, 'paint', '#e6dfcc', '#a9472f'); M.openings(-9, 9, 0, 0, 7); M.box(-10, 10, 2.9, 3.15, 0, 2.4, 'paint', '#8a4a3c');
      const g = new THREE.Group(), m = new THREE.Mesh(M.geometry({ x: 0, y: 0, z: 0 }), town); g.add(m);
      const K = new Kit(); K.face(-2.6, 2.6, 3.7, 5, 2.45, '#ffffff', NAME(name), .9); const sign = K.mesh(false); if (sign) g.add(sign);
      const inner = new THREE.Group(); inner.add(...g.children); inner.position.set(b.x, b.base, b.z); inner.rotation.y = b.yaw; g.add(inner); return g;
    });
  }
  for (const [s, side, e, kind] of TALL) {
    const b = beside(s, side, e);
    thing({ x: b.x, y: 0, z: b.z }, 2500, () => {
      const g = new THREE.Group(), y = Math.max(ground(b.x, b.z), b.base - 1);
      const add = (geo, hex, h, x = 0) => { const m = new THREE.Mesh(geo, std({ color: hex })); m.position.set(b.x + x, y + h, b.z); m.castShadow = true; g.add(m); };
      if (kind === 'silo') for (const x of [-9, 0, 9]) { add(new THREE.CylinderGeometry(4, 4, 18, 18), '#c9cdd0', 9, x); add(new THREE.ConeGeometry(4.2, 3, 18), '#8f9598', 19.5, x); }
      else if (kind === 'tower') { for (const x of [-2.5, 2.5]) add(new THREE.CylinderGeometry(.4, .55, 22, 8), '#b9b4a8', 11, x); add(new THREE.CylinderGeometry(5, 4.2, 6, 16), '#d8d2c2', 25); add(new THREE.ConeGeometry(5.2, 2.2, 16), '#a9472f', 29); }
      else { add(new THREE.CylinderGeometry(1.5, 2.6, 48, 14), '#a9533c', 24); add(new THREE.CylinderGeometry(1.8, 1.8, 1.6, 14), '#7a3c2c', 48); add(new THREE.BoxGeometry(34, 9, 14), '#c9c2b0', 4.5, -22); add(new THREE.BoxGeometry(35, 1, 15), '#8a4a3c', 9.4, -22); }
      return g;
    });
  }
  for (const [width, pts] of RIVERS) {
    const mid = pts[pts.length >> 1];
    thing({ x: mid[0], y: 0, z: mid[1] }, 6000, () => {
      const g = new THREE.Group();
      for (const [w, lift, hex] of [[width * 2.4, .25, '#a89c84'], [width * .7, .45, '#5f8288']]) {
        const pos = [];
        const edge = i => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz) || 1, wob = lift > .3 ? Math.sin(i * .7) * width * .5 : 0, cx = pts[i][0] - dz / L * wob, cz = pts[i][1] + dx / L * wob, y = Math.max(.3, ground(cx, cz)) + lift; return [[cx - dz / L * w / 2, y, cz + dx / L * w / 2], [cx + dz / L * w / 2, y, cz - dx / L * w / 2]]; };
        for (let i = 0; i + 1 < pts.length; i++) { const [a, b] = edge(i), [c, d] = edge(i + 1); pos.push(...a, ...b, ...d, ...a, ...d, ...c); }
        const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.computeVertexNormals(); geo.computeBoundingSphere();
        const m = new THREE.Mesh(geo, std({ color: hex, side: THREE.DoubleSide, roughness: lift > .3 ? .25 : .95 })); m.receiveShadow = true; g.add(m);
      }
      return g;
    });
  }
  const rotors = [], steel = std({ color: '#e6e8e8', roughness: .5 });
  const blade = new THREE.CylinderGeometry(.12, .95, 22, 6).scale(1, 1, .22).translate(0, 11.6, 0);
  const rotorGeo = mergeGeometries([0, 1, 2].map(i => blade.clone().rotateZ(i * 2.094)).concat(new THREE.SphereGeometry(1.5, 10, 8)));
  const WINDMILLS = TURBINES.map(q => q.slice(0, 2));
  WINDMILLS.forEach(([x, z], i) => {
    thing({ x, y: 0, z }, 4200, () => {
      const g = new THREE.Group(), y = Math.max(.5, ground(x, z)), face = Math.atan2(-WIND[0], -WIND[1]);
      const add = (geo, h) => { const m = new THREE.Mesh(geo, steel); m.position.set(x, y + h, z); m.userData.shared = true; g.add(m); return m; };
      add(new THREE.CylinderGeometry(1.4, 2.8, 72, 12), 35); add(new THREE.BoxGeometry(3, 3, 7), 72).rotation.y = face;
      const r = add(rotorGeo, 72); r.scale.setScalar(1.6); r.position.x += Math.sin(face) * 4.4; r.position.z += Math.cos(face) * 4.4; r.rotation.set(0, face, i * .8, 'YXZ'); rotors.push(r);
      return g;
    });
  });

  window.__mz = () => things.filter(t => t.obj).map(t => [Math.round(t.p.x), Math.round(t.p.z), t.obj.visible, t.obj.children.length, Math.round(t.obj.children[0]?.position.y ?? 0)]);
  const gather = [[330, 1, 24], [300, -1, 14], [9900, -1, 10], [16600, 1, 10], [30080, -1, 16], [30240, -1, 14], [30240, 1, 16], [40700, 1, 14], [106300, 1, 12], [108300, 1, 8], [128100, 1, 14], [141000, -1, 12], [142000, 1, 16], [142300, -1, 22], [142750, 1, 30], [142750, -1, 30]].map(([s, side, n], k) => ({ s, side, n, k, list: null, at: T.pos(s, 0, {}) }));
  const flock = q => {
    const R = rng(q.k * 733 + 17), list = [];
    for (let i = 0; i < Math.round(q.n * (lite ? .55 : 1)); i++) {
      const s = clamp(q.s - q.n * .45 + i * .9 + R() * .5, 20, T.length - 20), p = T.pos(s, D(s, q.side, E(s, q.side) + .8 + (i % 2) * .8 + R() * .2), {});
      const who = soul(R, { x: p.x, y: T.roadY(s) - .06, z: p.z, yaw: -p.h + q.side * Math.PI / 2 + R() * .4 - .2 }, R() < .5 ? 3 : R() < .5 ? 1 : 0);
      who.look |= 1; who.acc = '#ee7fa8'; list.push(who);
    }
    return list;
  };
  let tuned = false;
  world.layers.push({
    build,
    update(dt, st) {
      if (!tuned && st.sky) tuned = true, st.sky.tune = C.SKY, st.sky.last = -9;
      const here = T.pos(clamp(st.s, 0, T.length - 1), 0, P), hx = here.x, hz = here.z;
      for (const t of things) {
        const d = Math.hypot(t.p.x - hx, t.p.z - hz);
        if (!t.obj && d < t.far) { t.obj = t.make(); if (t.obj) st.scene.add(t.obj); }
        if (t.obj) { t.obj.visible = d < t.far + 200; t.obj.position.set(-st.o.x, -st.o.y, -st.o.z); }
      }
      if (st.sky && T.day(st.s) >= .75) { st.sky.u.cover.value = .25; st.sky.u.top.value.set(T.day(st.s) > .88 ? '#33508c' : '#3670b8'); st.sky.u.hor.value.set(T.day(st.s) > .88 ? '#ee9a68' : T.day(st.s) > .83 ? '#e8c49a' : '#b4cde6'); }
      LIT.emissiveIntensity = 1.3 * Math.max(st.sky?.night ?? 0, clamp((T.day(st.s) - .72) * 6, 0, 1));
      SIGNMAT.emissiveIntensity = .06 + .8 * Math.max(st.sky?.night ?? 0, clamp((T.day(st.s) - .72) * 6, 0, 1));
      MAT.lantern.emissiveIntensity = .35 + 1.5 * Math.max(st.sky?.night ?? 0, clamp((T.day(st.s) - .72) * 6, 0, 1));
      for (const q of gather) {
        const near = Math.hypot(q.at.x - hx, q.at.z - hz) < 420;
        if (near && !q.list) q.list = flock(q), CROWD.add(q, q.list);
        else if (!near && q.list) CROWD.drop(q), q.list = null;
      }
      for (const r of rotors) r.rotation.z += dt * 1.9;
    },
    dispose() { for (const q of gather) CROWD.drop(q); },
  });
}
