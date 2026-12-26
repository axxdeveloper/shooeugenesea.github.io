import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { clamp, rng, noise, smooth } from '../track.js';
import { Kit, NAME } from '../east/towns.js';
import { streetPlan, Stamps, stampFront, stampLamp, uStreet } from '../east/street.js';
import { C } from '../east/cfg.js';
import { HOUSES } from './houses.js';
import { farmed } from './fields.js';
import { PLANTS, leafMat } from '../verge.js';

const xz = (lat, lon) => [(lon - 121.4979022) * 111320 * Math.cos(23.8 * Math.PI / 180), (25.0766762 - lat) * 110700];
const TURBINES = [[23.6140, 119.6127], [23.6159, 119.6129], [23.6177, 119.6128], [23.6197, 119.6131], [23.6198, 119.6114], [23.6203, 119.6095], [23.6206, 119.6078], [23.6217, 119.6073]];
const LIGHT = [23.5626, 119.4691];
const ARCH = 20100, BOARD = 29390;
const CLIFF = [23.5952, 119.5162];
const TEMPLES = [[6055, 1, 28], [12980, 1, 30], [14900, -1, 26], [26400, 1, 26]];
const WIND = [-.71, .71];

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
  quad(a, b, c, d, kind, hex, shift = 0) {
    const span = (p, q) => Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]), U = UV[kind], col = rgb(hex), flat = kind === 'paint';
    const w = Math.max(span(a, b), span(d, c)), h = Math.max(span(a, d), span(b, c)), nx = flat ? 1 : Math.max(1, Math.ceil(w / 2.4)), ny = flat ? 1 : Math.max(1, Math.ceil(h / 2.4));
    const mix = (s, t) => [0, 1, 2].map(k => (a[k] + (b[k] - a[k]) * s) * (1 - t) + (d[k] + (c[k] - d[k]) * s) * t);
    for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) {
      const q = [mix(i / nx, j / ny), mix((i + 1) / nx, j / ny), mix((i + 1) / nx, (j + 1) / ny), mix(i / nx, (j + 1) / ny)];
      const uw = (U[2] - U[0]) * Math.min(1, w / nx / 2.4), vh = (U[3] - U[1]) * Math.min(1, h / ny / 2.4), u0 = U[0] + shift * Math.max(0, U[2] - U[0] - uw), uv = [[u0, U[1]], [u0 + uw, U[1]], [u0 + uw, U[1] + vh], [u0, U[1] + vh]];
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
function house(M, R, yard) {
  const pick = a => a[R() * a.length | 0], type = R(), w = 7 + R() * 3, d = 5 + R() * 1.5, hw = w / 2, white = pick(WHITE), roof = pick(RED);
  if (type < .4) {
    const coral = R() < .7, kind = coral ? 'stone' : 'paint', wall = coral ? '#ffffff' : white;
    M.box(-hw, hw, -1.6, 2.8, -d, 0, kind, wall); M.gable(-hw, hw, 2.8, 1.5, -d, 0, kind, wall, roof); M.openings(-hw, hw, 0, 0, 3);
  } else if (type < .72) {
    M.box(-hw, hw, -1.6, 3, -d, 0, 'paint', white, '#b9b5aa'); M.openings(-hw, hw, 0, 0, 3);
    for (const [a, b, c, e] of [[-hw, hw, -.18, 0], [-hw, hw, -d, -d + .18], [-hw, -hw + .18, -d, 0], [hw - .18, hw, -d, 0]]) M.box(a, b, 3, 3.5, c, e, 'paint', white);
  } else {
    M.box(-hw, hw, -1.6, 2.9, -d, 0, 'stone', '#ffffff'); M.box(-hw, hw, 2.9, 5.6, -d, 0, 'paint', white, '#b9b5aa'); M.openings(-hw, hw, 0, 0, 3); M.openings(-hw, hw, 2.6, 0, 3);
    if (R() < .5) M.gable(-hw, hw, 5.6, 1.3, -d, 0, 'paint', white, roof); else M.box(-hw - .1, hw + .1, 5.6, 6, -d - .1, .1, 'paint', white);
  }
  if (yard) {
    const out = 2.6 + R() * 1.6, side = hw + 1;
    for (const [a, b, c, e] of [[-side, -1.1, out - .4, out], [1.1, side, out - .4, out], [-side, -side + .4, -d, out], [side - .4, side, -d, out]]) M.box(a, b, -1, 1.35, c, e, 'stone', '#ffffff', '#d9d5ca', 'paint');
    for (const x of [-1.1, 1.1]) M.box(x - .28, x + .28, 0, 1.9, out - .48, out + .08, 'paint', '#ece7da', '#b5492f');
  }
}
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
const LIT = std({ color: '#2d4656', emissive: '#ffbe62', emissiveIntensity: 0, side: THREE.DoubleSide });

function shapes() {
  const B = rng(8), bp = [], bc = [], tri = ([a, b, c], hex) => { for (const q of (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]) < 0 ? [a, c, b] : [a, b, c]) bp.push(...q), bc.push(...rgb(hex)); };
  for (let i = 0; i < 6; i++) {
    const a = i * 1.047 + B(), r = .08 + B() * .42, x = Math.cos(a) * r, z = Math.sin(a) * r, y = .14 + B() * .14, gold = B() < .34, turn = B() * 6.3;
    const spoke = (u, len, lift) => [x + Math.cos(u) * len, y + lift, z + Math.sin(u) * len];
    for (let k = 0; k < 9; k++) {
      const u = turn + k * .698, l = spoke(u - .3, .045, .006), m = spoke(u + .3, .045, .006);
      tri([[x, y, z], l, m], gold ? '#f7a800' : '#e2400a'); tri([l, spoke(u, .078, .012), m], '#ffc20e');
    }
    for (let k = 0; k < 6; k++) tri([[x, y + .014, z], spoke(turn + k * 1.047, .022, .008), spoke(turn + (k + 1) * 1.047, .022, .008)], '#6e0d02');
    tri([[x - .008, 0, z], [x + .008, 0, z], [x, y, z]], '#3c6a1c');
    for (let k = 0; k < 3; k++) { const u = B() * 6.3, l = .09 + B() * .07; tri([[x - Math.sin(u) * .02, .01, z + Math.cos(u) * .02], [x + Math.cos(u) * l, .06 + B() * .05, z + Math.sin(u) * l], [x + Math.sin(u) * .02, .01, z - Math.cos(u) * .02]], B() < .5 ? '#3c6a1c' : '#5c8a2c'); }
  }
  const bloom = new THREE.BufferGeometry(); bloom.setAttribute('position', new THREE.Float32BufferAttribute(bp, 3)); bloom.setAttribute('color', new THREE.Float32BufferAttribute(bc, 3)); bloom.setAttribute('normal', new THREE.Float32BufferAttribute(bp.map((v, k) => k % 3 === 1 ? 1 : 0), 3));
  const R = rng(5), tuft = [], col = [];
  for (let i = 0; i < 16; i++) {
    const a = R() * 6.3, r = R() * .2, h = .45 + R() * .4, lean = .12 + R() * .3, dx = Math.cos(a), dz = Math.sin(a), bx = dx * r, bz = dz * r;
    tuft.push(bx - dz * .03, 0, bz + dx * .03, bx + dz * .03, 0, bz - dx * .03, bx + dx * lean - .18, h, bz + dz * lean + .18);
    col.push(...rgb('#8a7a48'), ...rgb('#8a7a48'), ...rgb(i % 3 ? '#e4d6a4' : '#f4f0e0'));
  }
  const grass = new THREE.BufferGeometry(); grass.setAttribute('position', new THREE.Float32BufferAttribute(tuft, 3)); grass.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); grass.setAttribute('normal', new THREE.Float32BufferAttribute(tuft.flatMap((v, i) => i % 3 === 1 ? 1 : 0), 3));
  const tree = mergeGeometries([colored(new THREE.CylinderGeometry(.13, .24, 2.6, 6).translate(0, 1.3, 0).applyMatrix4(new THREE.Matrix4().makeShear(0, 0, .42, 0, 0, 0)), '#6d5a45'), colored(lumpy(new THREE.IcosahedronGeometry(1, 2), .3, 2.2).scale(2.5, .8, 1.5).translate(1.9, 2.9, 0), '#4f6b33'), colored(lumpy(new THREE.IcosahedronGeometry(1, 1), .35, 4.1).scale(1.4, .65, 1.1).translate(.4, 2.6, .2), '#425c2c')]);
  return { bloom, grass, tree };
}
const tints = a => a.map(h => new THREE.Color(h));
const ONE = tints(['#ffffff', '#e9e9e0', '#fff6e8']);
const DRIFTS = [[2600, 3000], [7200, 7600], [13300, 13700], [15600, 16000], [21000, 21400], [27300, 27700], [30950, 31300], [33400, 33800]];

export default function (world) {
  const T = world.T, P = {}, G = shapes();
  const [lx, lz] = xz(...LIGHT);
  const lite = matchMedia('(pointer: coarse)').matches;
  const MAT = { bloom: new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, emissive: '#1a0c00' }), grass: std({ vertexColors: true, side: THREE.DoubleSide, emissive: '#2c2614' }), tree: std({ vertexColors: true, flatShading: true }) };
  const town = std({ map: atlas(), vertexColors: true, side: THREE.DoubleSide });
  const ground = (x, z) => world.land.surface(x, z).h;
  const settled = s => C.SETTLE.some(([a, b]) => s >= a && s < b);
  const open = s => !T.onBridge(s) && !T.onBridge(s + 25) && !T.onBridge(s - 25);
  const view = T.view; T.view = (s, side) => view?.(s, side) || true;
  const bare = (s, side) => s > 19380 && s < 19780 && side < 0;
  const reserved = (s, side) => TEMPLES.some(([ts, k]) => k === side && Math.abs(s - ts + 25) < 45) || bare(s, side);
  const [cx, cz] = xz(...CLIFF), shade = T.pos(19640, -30, {}), bx = shade.x, bz = shade.z;
  const sacred = (x, z) => Math.hypot(x - bx, z - bz) < 40 || Math.hypot(x - cx, z - cz) < 110;

  const lots = [];
  {
    const R = rng(909), used = [], near = (x, z, r) => used.some(([a, b]) => Math.hypot(a - x, b - z) < r);
    const add = (s, x, z, yaw, yard, front) => { if (sacred(x, z) || near(x, z, 11.5)) return; used.push([x, z]); lots.push({ s, x, z, yaw, yard, front, seed: lots.length * 37 + 11 }); };
    const facing = (s, x, z) => { const p = T.pos(clamp(s, 0, T.length - 1), T.axis(s), {}); return Math.atan2(p.x - x, p.z - z); };
    for (const [s, k] of TEMPLES) { const p = T.pos(s, k > 0 ? T.width(s) + 20 : -20, P); used.push([p.x, p.z], [p.x + 6, p.z], [p.x - 6, p.z]); }
    for (const [s, x, z] of HOUSES) { if (!open(s)) continue; let px = x, pz = z; const p = T.pos(s, T.axis(s), P), d = Math.hypot(x - p.x, z - p.z), min = T.width(s) / 2 + 9; if (d < min) px = p.x + (x - p.x) / d * min, pz = p.z + (z - p.z) / d * min; const side = (px - p.x) * Math.cos(p.h) + (pz - p.z) * Math.sin(p.h) > 0 ? 1 : -1; if (!reserved(s, side)) add(s, px, pz, facing(s, px, pz), false); }
    for (const [a, b] of C.SETTLE) for (const row of [0, 1]) for (let s = a + row * 6; s < b; s += 13) for (const side of [-1, 1]) {
      if (!open(s) || reserved(s, side) || R() < (row ? .55 : .3)) continue;
      const e = (row ? 24 : 8.5) + R() * 6, p = T.pos(s, side > 0 ? T.width(s) + e : -e, P), yaw = facing(s, p.x, p.z) + (R() - .5) * .25;
      add(s, p.x, p.z, yaw, !row && e > 10.5 && R() < .7, !row);
    }
  }
  const plan = streetPlan(7717), lamps = [];
  for (const l of lots.filter(q => q.front && !q.yard).sort((a, b) => a.s - b.s)) {
    const city = l.s < 2600, p = T.pos(l.s, T.axis(l.s), P), side = (l.x - p.x) * Math.cos(p.h) + (l.z - p.z) * Math.sin(p.h) > 0 ? 1 : -1;
    if (!city && rng(l.seed + 3)() > .55) continue;
    l.pair = [plan(side, l.s - 3, city ? 9 : 2), plan(side, l.s + 3, city ? 9 : 2)];
  }
  for (const [a, b] of C.SETTLE) for (let s = a + 9, i = 0; s < b; s += 31, i++) {
    const side = i % 2 ? 1 : -1;
    if (!open(s) || reserved(s, side)) continue;
    const p = T.pos(s, side > 0 ? T.width(s) + 2.2 : -2.2, P);
    lamps.push({ s, x: p.x, z: p.z, yaw: -p.h - side * Math.PI / 2 });
  }
  const fields = (s, side) => !settled(s) && !settled(s + 12) && open(s) && !reserved(s, side) && noise(s / 420, side * 2.3 + 9) > (farmed(s) ? -.1 : .4);

  function* build(q) {
    const { s0, s1, origin: o, group } = q, R = rng(q.i * 2917 + 5), lists = { bloom: [], grass: [], tree: [] }, M = new Mass(), K = new Stamps();
    const pick = a => a[R() * a.length | 0];
    const at = (s, side, e) => { const p = T.pos(clamp(s, 0, T.length - 1), side > 0 ? T.width(s) + e : -e, P); return [p.x, p.z, p.h]; };
    const put = (kind, x, z, lift, sx, sy, sz, yaw, c, clear = 4.5) => { if (world.roadDist(x, z) < clear || sacred(x, z)) return false; const y = q.groundAt(x, z); if (y < .9) return false; lists[kind].push([x, y + lift, z, sx, sy, sz, yaw, c]); return true; };
    for (const l of lots) {
      if (l.s < s0 || l.s >= s1 || world.roadDist(l.x, l.z) < 6) continue;
      const y = q.groundAt(l.x, l.z); if (y < 1.2) continue;
      if (l.pair) {
        l.pair.forEach((spec, i) => { const u = (i - .5) * 5.4, out = .8 - spec.set; stampFront(K, spec, l.x - o.x + Math.cos(l.yaw) * u + Math.sin(l.yaw) * out, y - o.y, l.z - o.z - Math.sin(l.yaw) * u + Math.cos(l.yaw) * out, l.yaw, lite); });
        continue;
      }
      M.at(l.x, y, l.z, l.yaw); house(M, rng(l.seed), l.yard && world.roadDist(l.x, l.z) > 9.5);
    }
    for (const l of lamps) if (l.s >= s0 && l.s < s1 && world.roadDist(l.x, l.z) > 1) { stampLamp(K, l.x - o.x, q.groundAt(l.x, l.z) - o.y, l.z - o.z, l.yaw); }
    const fronts = K.mesh(!lite); if (fronts) group.add(fronts);
    for (const [s, side, dist] of TEMPLES) if (s >= s0 && s < s1) {
      const [x, z] = at(s, side, Math.max(12, dist - 8)), p = T.pos(s, T.axis(s), P), y = Math.max(q.groundAt(x, z), p.y - .6);
      M.at(x, y, z, Math.atan2(p.x - x, p.z - z) * .55 + (-p.h) * .45); temple(M);
    }
    yield;
    const wall = (ax, az, bx_, bz_, h, hex = '#ffffff') => {
      const L = Math.hypot(bx_ - ax, bz_ - az), n = Math.max(1, Math.round(L / (lite ? 2 : 1.2))), tx = (bx_ - ax) / L, tz = (bz_ - az) / L, ox = -tz, oz = tx, k = .26, k2 = .17;
      const node = i => { const x = ax + (bx_ - ax) * i / n, z = az + (bz_ - az) * i / n, j = Math.abs(Math.sin(x * 12.9 + z * 78.2) * 437.5) % 1; return { x, z, y: q.groundAt(x, z), h: h + (noise(x * .55, z * .55) - .5) * .3 + (j - .5) * .2, j }; };
      const P_ = (p, y, off) => [p.x + ox * off, y, p.z + oz * off];
      const stone = (x, y, z, size, yaw) => { M.at(x, y, z, yaw); M.box(-size, size, -.04, size * 1.1, -size * .7, size * .7, 'dry', hex); M.at(0, 0, 0, 0); };
      let open_ = true;
      for (let i = 0; i < n; i++) {
        const a = node(i), b = node(i + 1), mx = (a.x + b.x) / 2, mz = (a.z + b.z) / 2;
        if (world.roadDist(mx, mz) < 3.2 || sacred(mx, mz) || a.y < .9 || b.y < .9) { open_ = true; continue; }
        M.at(0, 0, 0, 0);
        if (a.j > .91 && i > 0 && i < n - 1) {
          for (let t = 0; t < 6; t++) { const u = (a.j * 97 + t * .37) % 1, v = (a.j * 53 + t * .61) % 1, off = (v - .5) * 1.5; stone(a.x + (b.x - a.x) * u + ox * off, q.groundAt(mx, mz), a.z + (b.z - a.z) * u + oz * off, .09 + .09 * ((u + v) % 1), v * 6.3); }
          open_ = true; continue;
        }
        M.quad(P_(a, a.y - .2, k), P_(b, b.y - .2, k), P_(b, b.y + b.h, k2), P_(a, a.y + a.h, k2), 'dry', hex, a.j);
        M.quad(P_(b, b.y - .2, -k), P_(a, a.y - .2, -k), P_(a, a.y + a.h, -k2), P_(b, b.y + b.h, -k2), 'dry', hex, b.j);
        M.quad(P_(a, a.y + a.h, k2), P_(b, b.y + b.h, k2), P_(b, b.y + b.h, -k2), P_(a, a.y + a.h, -k2), 'paint', '#a89f8c');
        if (open_) M.quad(P_(a, a.y - .2, -k), P_(a, a.y - .2, k), P_(a, a.y + a.h, k2), P_(a, a.y + a.h, -k2), 'dry', hex);
        const nx = node(i + 1); if (i === n - 2 || nx.j > .91) M.quad(P_(b, b.y - .2, k), P_(b, b.y - .2, -k), P_(b, b.y + b.h, -k2), P_(b, b.y + b.h, k2), 'dry', hex);
        open_ = false;
        if (b.j < .4) stone(mx, (a.y + a.h + b.y + b.h) / 2, mz, .08 + b.j * .2, b.j * 20);
      }
    };
    const CW = 13, rows = lite ? 3 : 5;
    for (let s = Math.ceil(s0 / CW) * CW; s < s1; s += CW) for (const side of [-1, 1]) {
      if (!fields(s, side) || Math.abs(T.curve(s)) > 1 / 90) continue;
      for (let r = 0; r < rows; r++) {
        const e = 5.5 + r * 8.5, h = (1.05 + noise(s / 90, r * 3.1) * .35) * (r || !farmed(s) ? 1 : .55), shift = (r % 2) * CW / 2;
        const [ax, az] = at(s, side, e), [bx2, bz2] = at(s + CW, side, e); wall(ax, az, bx2, bz2, h, farmed(s) ? '#fff0d4' : '#ffffff');
        if (r < rows - 1) { const [cx1, cz1] = at(s + shift, side, e), [dx, dz] = at(s + shift, side, e + 8.5); wall(cx1, cz1, dx, dz, h, farmed(s) ? '#fff0d4' : '#ffffff'); }
      }
    }
    yield;
    for (let s = Math.ceil(s0 / 2.5) * 2.5; s < s1; s += 2.5) {
      if (!open(s) || settled(s)) continue;
      for (const side of [-1, 1]) {
        const drift = DRIFTS.find(([a, b]) => s >= a && s < b);
        if (drift) {
          const fade = Math.min(1, (s - drift[0]) / 40, (drift[1] - s) / 40);
          for (let n = 0; n < (lite ? 4 : 8); n++) {
            const v = s + R() * 2.5, e = .8 + R() ** 1.5 * 3.8;
            if (noise(v / 11 + side * 7, e / 1.6) * fade < .3) continue;
            const [x, z] = at(v, side, e), k = 1.5 + R() * .7; put('bloom', x, z, -.02, k, k, k, R() * 6.3, pick(ONE), .25);
          }
        }
        for (let n = 0; n < (lite ? 1 : 2); n++) { const [x, z] = at(s + R() * 2.5, side, (drift ? 6 : 1) + R() * R() * 26), k = .7 + R() * .7; put('grass', x, z, -.05, k, k, k, (R() - .5) * .9, pick(ONE), .3); }
      }
    }
    for (let s = Math.ceil(s0 / 140) * 140; s < s1; s += 140) {
      if (!open(s) || settled(s) || R() > .5) continue;
      const side = R() < .5 ? -1 : 1; if (fields(s, side)) continue;
      const [x, z] = at(s + R() * 50, side, 6 + R() * 12);
      for (let n = 0; n < 1 + R() * 3; n++) { const k = .7 + R() * .5; put('tree', x + n * 3.2 * WIND[0] + R() * 2, z + n * 3.2 * WIND[1] + R() * 2, -.1, k, k, k, Math.atan2(-WIND[1], WIND[0]) + (R() - .5) * .25, pick(ONE), 4); }
    }
    yield;
    const geo = M.geometry(o); if (geo) { const m = new THREE.Mesh(geo, town); m.castShadow = m.receiveShadow = true; group.add(m); }
    const pane = M.glow(o); if (pane) group.add(new THREE.Mesh(pane, LIT));
    const X = new THREE.Object3D();
    for (const [kind, list] of Object.entries(lists)) {
      if (!list.length) continue;
      const m = new THREE.InstancedMesh(G[kind], MAT[kind], list.length);
      list.forEach(([x, y, z, sx, sy, sz, yaw, c], k) => { X.position.set(x - o.x, y - o.y, z - o.z); X.rotation.set(0, yaw, 0); X.scale.set(sx, sy, sz); X.updateMatrix(); m.setMatrixAt(k, X.matrix); m.setColorAt(k, c); });
      m.receiveShadow = true; m.castShadow = kind === 'tree'; m.computeBoundingSphere(); m.userData.shared = true; group.add(m);
    }
  }

  const things = [];
  const thing = (p, far, make) => things.push({ p, far, make, obj: null });
  const deckAt = (K, origin) => (s, d, turn = 0) => { const p = T.pos(s, d, P); K.at(p.x - origin.x, p.y - .15 - origin.y, p.z - origin.z, -p.h + turn); };
  const kitted = (s, far, draw) => thing(T.pos(s, 0, {}), far, origin => { const K = new Kit(); draw(deckAt(K, origin), K); return K.mesh(false); });

  kitted(ARCH, 1700, (on, K) => {
    const W = T.width(ARCH); on(ARCH, 0);
    for (const [a, b] of [[-3.1, -1.5], [W + 1.5, W + 3.1]]) { K.box(a, b, -.6, 7.4, -.8, .8, '#e9e6dc'); K.box(a - .2, b + .2, -.6, .9, -1, 1, '#8b8578'); K.box(a - .15, b + .15, 7.4, 7.9, -.95, .95, '#b8412f'); }
    K.box(-1.6, W + 1.6, 5.9, 7.5, -.45, .45, '#e9e6dc'); K.box(-1.9, W + 1.9, 7.5, 7.85, -.7, .7, '#b8412f');
    K.face(W / 2 - 4.2, W / 2 + 4.2, 6.02, 7.38, .47, '#ffffff', NAME('澎湖跨海大橋'), .6);
  });
  kitted(BOARD, 900, (on, K) => {
    on(BOARD, T.width(BOARD) + 2.6);
    for (const x of [.1, 3.4]) K.box(x - .08, x + .08, -1, 2.4, -.08, .08, '#7d8285');
    K.box(-.1, 3.6, 2.3, 3.9, -.1, .02, '#5b4632'); K.face(.05, 3.45, 2.45, 3.75, .04, '#ffffff', NAME('大菓葉'), .5);
  });

  for (const [at, text] of [[19330, '通梁大榕樹'], [23400, '合界漁港'], [32300, '內垵漁港'], [35300, '漁翁島燈塔']]) kitted(at, 900, (on, K) => {
    on(at, T.width(at) + 2.6);
    for (const x of [.1, 4.4]) K.box(x - .08, x + .08, -1, 2.4, -.08, .08, '#7d8285');
    K.box(-.1, 4.6, 2.3, 3.9, -.1, .02, '#1f5c3a'); K.face(.05, 4.45, 2.45, 3.75, .04, '#ffffff', NAME(text), .6);
  });

  thing({ x: lx, y: 0, z: lz }, 2600, origin => {
    const g = new THREE.Group(), low = ground(lx, lz), y = Math.max(low, T.roadY(T.length - 1) - 2), white = std({ color: '#f2f0e8', roughness: .7 }), dark = std({ color: '#23272b', roughness: .5 }), glass = std({ color: '#fdf2c0', emissive: '#c9a640', roughness: .2 });
    const add = (geo, mat, h) => { const m = new THREE.Mesh(geo, mat); m.position.y = h; m.castShadow = m.receiveShadow = true; tall.add(m); };
    const tall = new THREE.Group(); tall.position.y = y - origin.y; tall.scale.setScalar(1.8); g.add(tall);
    const rock = new THREE.Mesh(new THREE.CylinderGeometry(16, 34, y - low + 2, 14), std({ color: '#6f7048', flatShading: true })); rock.position.y = (y + low) / 2 - 1 - origin.y; g.add(rock);
    add(new THREE.CylinderGeometry(2.1, 2.7, 11, 20), white, 5.5);
    add(new THREE.CylinderGeometry(2.7, 2.7, .35, 20), white, 11.1);
    add(new THREE.CylinderGeometry(2.65, 2.65, .9, 20, 1, true), std({ color: '#f2f0e8', side: THREE.DoubleSide, wireframe: true }), 11.7);
    add(new THREE.CylinderGeometry(1.45, 1.45, 2.2, 14), glass, 12.4);
    add(new THREE.ConeGeometry(1.9, 1.5, 14), dark, 14.2);
    add(new THREE.SphereGeometry(.3, 8, 6), dark, 15.1);
    add(new THREE.BoxGeometry(9, 3.2, 6).translate(6.5, 0, 2), white, 1.2);
    add(new THREE.BoxGeometry(9.4, .4, 6.4).translate(6.5, 0, 2), std({ color: '#a94a35' }), 2.9);
    return g;
  });


  thing({ x: cx, y: 0, z: cz }, 3200, origin => {
    const g = new THREE.Group(), R = rng(17), near = T.pos(29450, 0, {}), face = Math.atan2(near.x - cx, near.z - cz), base = Math.max(2, ground(cx, cz));
    const geo = new THREE.CylinderGeometry(1, 1.05, 1, 6).translate(0, .5, 0).toNonIndexed(); geo.computeVertexNormals();
    const n = 340, m = new THREE.InstancedMesh(geo, std({ flatShading: true }), n), X = new THREE.Object3D(), tone = tints(['#6b5e50', '#4f4640', '#85745f', '#3f3a37']);
    for (let i = 0; i < n; i++) {
      const row = i % 2, u = (i >> 1) / (n / 2) * 270 - 135, h = 29 + 9 * noise(u / 23, 3) + R() * 3 - row * 7, fwd = row * 2.2 + noise(u / 31, 7) * 4;
      X.position.set(Math.cos(face) * u + Math.sin(face) * fwd, base - 2 - origin.y, -Math.sin(face) * u + Math.cos(face) * fwd); X.rotation.y = R(); X.scale.set(1.3, h * (1 - .35 * (u / 135) ** 4), 1.3); X.updateMatrix(); m.setMatrixAt(i, X.matrix); m.setColorAt(i, tone[R() * 4 | 0]);
    }
    m.computeBoundingSphere(); g.add(m);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(272, 3.4, 18), std({ color: '#7d7a48' })); cap.position.set(-Math.sin(face) * 7, base + 27 - origin.y, -Math.cos(face) * 7); cap.rotation.y = face; g.add(cap);
    return g;
  });
  thing({ x: bx, y: 0, z: bz }, 1800, origin => {
    const R = rng(23), g = new THREE.Group(), X = new THREE.Object3D(), Y0 = Math.max(1, ground(bx, bz)) - origin.y;
    const crown = new THREE.InstancedMesh(PLANTS[0], leafMat, 120), tone = tints(['#8fae72', '#a7c486', '#7d9c66', '#b9d096']);
    for (let i = 0; i < 120; i++) {
      const layer = i < 56 ? 0 : i < 96 ? 1 : 2, a = R() * 6.3, r = Math.sqrt(R()) * [19, 14, 8][layer];
      X.position.set(Math.cos(a) * r, 6.6 + layer * 2.1 + R() * 1.1 - (r / 19) * 1.2, Math.sin(a) * r); X.rotation.set(0, R() * 6.3, 0); X.scale.set(1.45 + R() * .5, .72 + R() * .3, 1.45 + R() * .5); X.updateMatrix(); crown.setMatrixAt(i, X.matrix); crown.setColorAt(i, tone[R() * 4 | 0]);
    }
    crown.position.y = Y0; crown.userData.shared = true; crown.castShadow = crown.receiveShadow = true; crown.computeBoundingSphere(); g.add(crown);
    const parts = [];
    for (let i = 0; i < 7; i++) { const a = i * .9 + R(), r = i ? 3 + R() * 7 : 0; parts.push(colored(new THREE.CylinderGeometry(i ? .22 : .7, i ? .34 : 1.1, 9, 9).translate(Math.cos(a) * r, 3.5, Math.sin(a) * r), '#8d7c68')); }
    for (let i = 0; i < 150; i++) { const a = R() * 6.3, r = 2 + Math.sqrt(R()) * 15, len = R() < .25 ? 9.5 : 1.5 + R() * 4; parts.push(colored(new THREE.CylinderGeometry(.045, .02 + R() * .03, len, 4).translate(Math.cos(a) * r, 8 - len / 2, Math.sin(a) * r), i % 3 ? '#a8957c' : '#8d7c68')); }
    for (let i = 0; i < 12; i++) { const a = R() * 6.3, r = 6 + R() * 8, limb = new THREE.CylinderGeometry(.12, .3, r, 6).rotateZ(Math.PI / 2).translate(r / 2, 7.6 + R(), 0).rotateY(a); parts.push(colored(limb, '#8d7c68')); }
    const m = new THREE.Mesh(mergeGeometries(parts), std({ vertexColors: true })); m.position.y = Y0; m.castShadow = true; g.add(m);
    const near = T.pos(19640, 0, {}), face = Math.atan2(near.x - bx, near.z - bz), M = new Mass();
    M.at(-Math.cos(face) * 30, 0, Math.sin(face) * 30, face); temple(M);
    const t = new THREE.Mesh(M.geometry({ x: 0, y: 0, z: 0 }), town); t.position.y = Y0; t.castShadow = true; g.add(t); return g;
  });

  const rotors = [];
  const steel = std({ color: '#e6e8e8', roughness: .5 });
  const blade = new THREE.CylinderGeometry(.12, .95, 22, 6).scale(1, 1, .22).translate(0, 11.6, 0);
  const rotorGeo = mergeGeometries([0, 1, 2].map(i => blade.clone().rotateZ(i * 2.094)).concat(new THREE.SphereGeometry(1.5, 10, 8)));
  TURBINES.forEach(([la, lo], i) => {
    const [x, z] = xz(la, lo);
    thing({ x, y: 0, z }, 5200, origin => {
      const g = new THREE.Group(), y = ground(x, z), face = Math.atan2(-WIND[0], -WIND[1]);
      const add = (geo, h) => { const m = new THREE.Mesh(geo, steel); m.position.y = y + h - origin.y; m.userData.shared = true; g.add(m); return m; };
      add(new THREE.CylinderGeometry(1.3, 2.6, 62, 12), 30);
      add(new THREE.BoxGeometry(3, 3, 7), 62).rotation.y = face;
      const r = add(rotorGeo, 62); r.scale.setScalar(1.35); r.position.x = Math.sin(face) * 4.4; r.position.z = Math.cos(face) * 4.4; r.rotation.set(0, face, i * .8, 'YXZ'); rotors.push(r);
      return g;
    });
  });

  let tuned = false;
  world.layers.push({
    build,
    update(dt, st) {
      LIT.emissiveIntensity = 1.3 * Math.max(st.sky?.night ?? 0, clamp((T.day(st.s) - .72) * 6, 0, 1));
      uStreet.value = Math.max(st.sky?.night ?? 0, clamp((T.day(st.s) - .72) * 6, 0, 1));
      if (!tuned && st.sky) tuned = true, st.sky.tune = C.SKY, st.sky.last = -9;
      const here = T.pos(clamp(st.s, 0, T.length - 1), 0, P), hx = here.x, hz = here.z;
      for (const t of things) {
        const d = Math.hypot(t.p.x - hx, t.p.z - hz);
        if (!t.obj && d < t.far) { t.obj = t.make(t.p); if (t.obj) st.scene.add(t.obj); }
        if (t.obj) { t.obj.visible = d < t.far + 200; t.obj.position.set(t.p.x - st.o.x, t.p.y - st.o.y, t.p.z - st.o.z); }
      }
      for (const r of rotors) r.rotation.z += dt * 1.9;
    },
    dispose() {},
  });
}
