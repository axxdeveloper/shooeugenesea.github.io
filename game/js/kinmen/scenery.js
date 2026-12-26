import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { clamp, rng, noise } from '../track.js';
import { Kit, NAME } from '../east/towns.js';
import { stampLamp, Stamps, uStreet } from '../east/street.js';
import { C } from '../east/cfg.js';
import { shoreDist } from '../east/shore.js';
import { HOUSES } from './houses.js';
import { LAKES } from './lakes.js';
import { regreen } from './ground.js';
import { boulder, rockMaterial, rockU } from './rocks.js';
import { trees } from './trees.js';

const std = o => new THREE.MeshStandardMaterial({ roughness: .93, ...o });
const RGB = new Map(), rgb = hex => { let c = RGB.get(hex); if (!c) RGB.set(hex, c = new THREE.Color(hex).toArray()); return c; };
const tints = a => a.map(h => new THREE.Color(h));
const px = (x, y, w, h) => [x / 1024, 1 - (y + h) / 1024, (x + w) / 1024, 1 - y / 1024];
const UV = { brick: px(2, 2, 380, 380), granite: px(386, 2, 380, 380), plaster: px(770, 2, 252, 380), tile: px(2, 386, 380, 380), window: px(384, 384, 256, 256), door: px(640, 384, 256, 384), panel: px(386, 642, 252, 380), drip: px(2, 770, 380, 252), paint: px(920, 660, 24, 24) };
const FIT = { window: true, door: true, panel: true, drip: true, paint: true };
const shade = (hex, k) => '#' + new THREE.Color(hex).multiplyScalar(k).getHexString();

function canvas(size, draw) {
  const c = Object.assign(document.createElement('canvas'), { width: size, height: size }); draw(c.getContext('2d'));
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
const speckle = (x, R, x0, y0, w, h, n, dark, light, s = 3) => { for (let i = 0; i < n; i++) { x.fillStyle = R() < .5 ? dark : light; x.fillRect(x0 + R() * (w - s), y0 + R() * (h - s), 1 + R() * s, 1 + R() * s); } };
const stain = (x, R, x0, y0, w, h, n, col) => {
  x.save(); x.beginPath(); x.rect(x0, y0, w, h); x.clip();
  for (let i = 0; i < n; i++) { const cx = x0 + R() * w, cy = y0 + R() * h, r = 8 + R() * 46, g = x.createRadialGradient(cx, cy, 0, cx, cy, r); g.addColorStop(0, `rgba(${col},${.08 + R() * .16})`); g.addColorStop(1, `rgba(${col},0)`); x.fillStyle = g; x.fillRect(cx - r, cy - r, r * 2, r * 2); }
  for (let i = 0; i < n; i++) { const cx = x0 + R() * w, len = 20 + R() * 120, g = x.createLinearGradient(0, y0, 0, y0 + len); g.addColorStop(0, `rgba(${col},.18)`); g.addColorStop(1, `rgba(${col},0)`); x.fillStyle = g; x.fillRect(cx, y0, 2 + R() * 6, len); }
  x.restore();
};
function atlas() {
  return canvas(1024, x => {
    const R = rng(1949);
    x.fillStyle = '#b9a492'; x.fillRect(0, 0, 384, 384);
    for (let row = 0; row < 32; row++) for (let bx = -(row % 2) * 24 - 2; bx < 384; bx += 48) { const k = R(); x.fillStyle = k < .3 ? '#a4432c' : k < .6 ? '#b04d32' : k < .85 ? '#96402c' : '#7c3526'; x.fillRect(bx + 1, row * 12 + 1, 46, 10); }
    speckle(x, R, 0, 0, 384, 384, 2600, 'rgba(60,20,10,.25)', 'rgba(240,190,160,.18)'); stain(x, R, 0, 0, 384, 384, 18, '50,34,26');
    x.fillStyle = '#8d877c'; x.fillRect(384, 0, 384, 384);
    for (let row = 0; row < 8; row++) for (let bx = 384 - (row % 2) * 40; bx < 768;) { const w = 62 + R() * 60, k = R(); x.fillStyle = k < .35 ? '#b9b0a0' : k < .7 ? '#aaa293' : '#c4baa8'; x.fillRect(Math.max(384, bx) + 2, row * 48 + 2, Math.min(w - 4, 768 - Math.max(384, bx) - 2), 44); bx += w; }
    speckle(x, R, 384, 0, 384, 384, 5200, 'rgba(48,42,36,.45)', 'rgba(245,238,224,.4)'); stain(x, R, 384, 0, 384, 384, 14, '70,62,44');
    const soft = (x0, y0, w, h, n, col, r0, a) => { for (let i = 0; i < n; i++) { const r = r0 * (.5 + R() * .5), cx = x0 + r + R() * Math.max(0, w - 2 * r), cy = y0 + r + R() * Math.max(0, h - 2 * r), g = x.createRadialGradient(cx, cy, 0, cx, cy, r); g.addColorStop(0, `rgba(${col},${a * (.4 + R() * .6)})`); g.addColorStop(1, `rgba(${col},0)`); x.fillStyle = g; x.fillRect(cx - r, cy - r, r * 2, r * 2); } };
    x.fillStyle = '#d3c8b4'; x.fillRect(768, 0, 256, 384); soft(768, 0, 256, 384, 16, '118,102,80', 110, .2); soft(768, 0, 256, 384, 9, '244,236,220', 100, .28);
    x.fillStyle = '#d3c8b4'; x.fillRect(0, 768, 384, 256);
    for (let i = 0; i < 26; i++) { const cx = 30 + R() * 318, len = 70 + R() * 180, w = 4 + R() * 14, g = x.createLinearGradient(0, 768, 0, 768 + len); g.addColorStop(0, `rgba(78,66,48,${.2 + R() * .3})`); g.addColorStop(1, 'rgba(78,66,48,0)'); x.fillStyle = g; x.fillRect(cx, 768, w, len); }
    x.fillStyle = '#c9c2b2'; x.fillRect(384, 640, 256, 384); x.fillStyle = '#d9d4c8'; x.fillRect(404, 660, 216, 364);
    for (const dx of [412, 516]) { x.fillStyle = '#e8e4da'; x.fillRect(dx, 668, 96, 356); x.strokeStyle = 'rgba(0,0,0,.28)'; x.lineWidth = 5; for (const [py, ph] of [[686, 92], [792, 92], [898, 108]]) x.strokeRect(dx + 14, py, 68, ph); x.fillStyle = '#6a5428'; x.beginPath(); x.arc(dx + (dx < 500 ? 84 : 12), 888, 6, 0, 7); x.fill(); }
    x.fillStyle = 'rgba(0,0,0,.35)'; x.fillRect(508, 668, 8, 356); soft(384, 900, 256, 124, 8, '60,48,32', 60, .4);
    x.fillStyle = '#8e3f2a'; x.fillRect(0, 384, 384, 384);
    for (let c = 0; c < 16; c++) {
      const g = x.createLinearGradient(c * 24, 0, c * 24 + 24, 0); g.addColorStop(0, '#5f2a1d'); g.addColorStop(.5, c % 3 ? '#c0623f' : '#b25535'); g.addColorStop(1, '#6d3022'); x.fillStyle = g; x.fillRect(c * 24 + 3, 384, 18, 384);
      for (let row = 0; row < 16; row++) { x.fillStyle = 'rgba(40,16,10,.45)'; x.fillRect(c * 24 + 3, 384 + row * 24 + (c % 2), 18, 3); }
    }
    speckle(x, R, 0, 384, 384, 384, 2000, 'rgba(40,20,14,.3)', 'rgba(230,170,140,.2)'); stain(x, R, 0, 384, 384, 384, 26, '56,60,36');
    x.fillStyle = '#c8bfae'; x.fillRect(384, 384, 256, 256); x.fillStyle = '#7c7366'; x.fillRect(398, 398, 228, 228); x.fillStyle = '#233238'; x.fillRect(410, 410, 204, 204);
    const sky = x.createLinearGradient(410, 410, 614, 614); sky.addColorStop(0, 'rgba(170,200,215,.55)'); sky.addColorStop(.5, 'rgba(60,80,90,.1)'); sky.addColorStop(1, 'rgba(20,28,32,.5)'); x.fillStyle = sky; x.fillRect(410, 410, 204, 204);
    x.fillStyle = '#2f6b52'; for (let i = 0; i <= 4; i++) x.fillRect(408 + i * 50, 410, 10, 204); for (const y of [410, 505, 606]) x.fillRect(408, y, 212, 9);
    x.fillStyle = 'rgba(60,46,32,.3)'; x.fillRect(384, 626, 256, 14); stain(x, R, 384, 384, 256, 256, 6, '70,56,40');
    x.fillStyle = '#b9b0a0'; x.fillRect(640, 384, 256, 384); x.fillStyle = '#7b2a1e'; x.fillRect(668, 424, 200, 344);
    x.fillStyle = '#c4361f'; x.fillRect(672, 430, 22, 330); x.fillRect(842, 430, 22, 330); x.fillRect(704, 396, 128, 24);
    for (const dx of [700, 770]) { x.fillStyle = '#6a2418'; x.fillRect(dx, 440, 66, 328); x.fillStyle = 'rgba(0,0,0,.35)'; for (let k = 0; k < 6; k++) x.fillRect(dx + 6 + k * 10, 440, 2, 328); x.fillStyle = '#c9a24a'; x.beginPath(); x.arc(dx + (dx < 750 ? 56 : 10), 600, 7, 0, 7); x.fill(); }
    speckle(x, R, 640, 384, 256, 384, 900, 'rgba(30,14,8,.3)', 'rgba(230,200,170,.2)'); stain(x, R, 640, 700, 256, 68, 8, '40,30,20');
    x.fillStyle = '#ffffff'; x.fillRect(896, 640, 80, 80);
  });
}

class Mass {
  constructor() { this.lit = []; this.p = []; this.u = []; this.c = []; this.at(0, 0, 0, 0); }
  at(x, y, z, yaw) { this.o = [x, y, z]; this.cos = Math.cos(yaw); this.sin = Math.sin(yaw); }
  vert(q, uv, col) { const [x, y, z] = q; this.p.push(this.o[0] + x * this.cos + z * this.sin, this.o[1] + y, this.o[2] - x * this.sin + z * this.cos); this.u.push(uv[0], uv[1]); this.c.push(col[0], col[1], col[2]); }
  quad(a, b, c, d, kind, hex = '#ffffff') {
    const span = (p, q) => Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]), U = UV[kind], col = rgb(hex), fit = FIT[kind];
    const w = Math.max(span(a, b), span(d, c)), h = Math.max(span(a, d), span(b, c)), cell = kind === 'plaster' ? 7 : 2.4, nx = fit ? 1 : Math.max(1, Math.ceil(w / cell)), ny = fit ? 1 : Math.max(1, Math.ceil(h / cell));
    const mix = (s, t) => [0, 1, 2].map(k => (a[k] + (b[k] - a[k]) * s) * (1 - t) + (d[k] + (c[k] - d[k]) * s) * t);
    for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) {
      const q = [mix(i / nx, j / ny), mix((i + 1) / nx, j / ny), mix((i + 1) / nx, (j + 1) / ny), mix(i / nx, (j + 1) / ny)];
      const uw = (U[2] - U[0]) * (fit ? 1 : Math.min(1, w / nx / cell)), vh = (U[3] - U[1]) * (fit ? 1 : Math.min(1, h / ny / cell)), uv = [[U[0], U[1]], [U[0] + uw, U[1]], [U[0] + uw, U[1] + vh], [U[0], U[1] + vh]];
      for (const n of [0, 1, 2, 0, 2, 3]) this.vert(q[n], uv[n], col);
    }
  }
  box(x0, x1, y0, y1, z0, z1, kind, hex = '#ffffff', capKind = kind, cap = hex) {
    this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], kind, hex); this.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], kind, hex);
    this.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], kind, hex); this.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], kind, hex);
    this.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], capKind, cap);
  }
  beam(a, b, hw, h, hex) {
    this.quad([a[0], a[1], a[2] + hw], [b[0], b[1], b[2] + hw], [b[0], b[1] + h, b[2] + hw], [a[0], a[1] + h, a[2] + hw], 'paint', hex);
    this.quad([b[0], b[1], b[2] - hw], [a[0], a[1], a[2] - hw], [a[0], a[1] + h, a[2] - hw], [b[0], b[1] + h, b[2] - hw], 'paint', hex);
    this.quad([a[0], a[1] + h, a[2] + hw], [b[0], b[1] + h, b[2] + hw], [b[0], b[1] + h, b[2] - hw], [a[0], a[1] + h, a[2] - hw], 'paint', hex);
  }
  roof(x0, x1, y, rise, z0, z1, tail) {
    const N = 8, zm = (z0 + z1) / 2, mx = (x0 + x1) / 2, w = x1 - x0, lift = x => tail ? .62 * Math.abs(2 * (x - mx) / w) ** 3 : 0, over = .35;
    for (let i = 0; i < N; i++) {
      const a = x0 + w * i / N, b = x0 + w * (i + 1) / N, ra = y + rise + lift(a), rb = y + rise + lift(b), ea = y + lift(a) * .3, eb = y + lift(b) * .3;
      this.quad([a, ea, z1 + over], [b, eb, z1 + over], [b, rb, zm], [a, ra, zm], 'tile'); this.quad([b, eb, z0 - over], [a, ea, z0 - over], [a, ra, zm], [b, rb, zm], 'tile');
      this.quad([a, ea - .16, z1 + over], [b, eb - .16, z1 + over], [b, eb, z1 + over], [a, ea, z1 + over], 'paint', '#8f8478'); this.quad([b, eb - .16, z0 - over], [a, ea - .16, z0 - over], [a, ea, z0 - over], [b, eb, z0 - over], 'paint', '#8f8478');
      this.beam([a, ra - .05, zm], [b, rb - .05, zm], .14, .3, '#cfc6b6'); this.beam([a, ra + .25, zm], [b, rb + .25, zm], .1, .08, '#9d3b28');
    }
    for (const [x, s] of [[x0, -1], [x1, 1]]) {
      this.quad([x, y, z1], [x, y, z0], [x, y + rise, zm], [x, y + rise, zm], 'brick'); this.quad([x, y, z0], [x, y, z1], [x, y + rise, zm], [x, y + rise, zm], 'brick');
      const top = y + rise + lift(x);
      if (tail) for (const dz of [-.13, .13]) {
        let p = [x, top + .12, zm];
        for (let k = 1; k <= 4; k++) { const q = [x + s * k * .24, top + .12 + k * k * .055, zm + dz * k * .55]; this.beam(s > 0 ? p : q, s > 0 ? q : p, .07 - k * .011, .2 - k * .032, '#a4432c'); p = q; }
      }
    }
  }
  horseback(x, y, rise, z0, z1) {
    const zm = (z0 + z1) / 2, half = (z1 - z0) / 2 + .42, prof = z => { const u = Math.abs(z - zm) / half; return y + rise * (1 - u) + .34 + (u < .34 ? .42 * Math.cos(u / .34 * Math.PI / 2) : 0); }, N = 14;
    for (let i = 0; i < N; i++) {
      const a = z0 - .42 + 2 * half * i / N, b = a + 2 * half / N;
      for (const [off, flip] of [[.17, false], [-.17, true]]) { const q = [[x + off, y - .1, a], [x + off, y - .1, b], [x + off, prof(b), b], [x + off, prof(a), a]]; if (flip) this.quad(q[1], q[0], q[3], q[2], 'brick'); else this.quad(q[0], q[1], q[2], q[3], 'brick'); }
      this.quad([x - .24, prof(a), a], [x + .24, prof(a), a], [x + .24, prof(b), b], [x - .24, prof(b), b], 'paint', '#d9d0c0');
      for (const off of [-.24, .24]) this.quad([x + off, prof(a) - .14, a], [x + off, prof(b) - .14, b], [x + off, prof(b), b], [x + off, prof(a), a], 'paint', '#c9bfae');
    }
  }
  opening(cx, y0, w, h, z, kind, pane, hex, wall) {
    this.quad([cx - w / 2, y0, z], [cx + w / 2, y0, z], [cx + w / 2, y0 + h, z], [cx - w / 2, y0 + h, z], kind, hex);
    if (wall && kind === 'window') this.quad([cx - w / 2 - .08, y0 - .85, z - .012], [cx + w / 2 + .08, y0 - .85, z - .012], [cx + w / 2 + .08, y0 - .1, z - .012], [cx - w / 2 - .08, y0 - .1, z - .012], 'drip', wall);
    if (kind === 'window') { this.box(cx - w / 2 - .06, cx + w / 2 + .06, y0 - .1, y0, z - .05, z + .12, 'granite'); if (pane) this.pane(cx - w * .38, cx + w * .38, y0 + h * .12, y0 + h * .88, z + .02); }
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

function house(M, R, yard) {
  const type = R(), lit = () => R() > .5;
  if (type < .62) {
    const hw = 4.2 + R() * 1.3, d = 6 + R() * 1.4, H = 3.1, tail = R() < .58, rise = 1.7;
    M.box(-hw, hw, -1.6, .9, -d, 0, 'granite'); M.box(-hw, hw, .9, H, -d, 0, 'brick');
    M.roof(-hw, hw, H, rise, -d, 0, tail);
    if (!tail) for (const x of [-hw - .06, hw + .06]) M.horseback(x, H, rise, -d, 0);
    M.opening(0, 0, 1.7, 2.6, .03, 'door');
    for (const x of [-hw * .62, hw * .62]) M.opening(x, 1.15, 1.15, 1.1, .03, 'window', lit());
    M.quad([-1.3, 2.7, .04], [1.3, 2.7, .04], [1.3, 3, .04], [-1.3, 3, .04], 'paint', '#e8dfcc');
    M.box(-1.2, 1.2, -.3, .14, 0, .55, 'granite');
    if (yard) {
      const out = 4.2, side = hw + .5;
      for (const s of [-1, 1]) {
        const a = Math.min(s * (side - 2.6), s * side), b = a + 2.6;
        M.box(a, b, -1.6, .8, .02, out, 'granite'); M.box(a, b, .8, 2.45, .02, out, 'brick');
        M.quad([a - .15, 2.45, out + .2], [(a + b) / 2, 3.3, out + .2], [(a + b) / 2, 3.3, 0], [a - .15, 2.45, 0], 'tile'); M.quad([(a + b) / 2, 3.3, out + .2], [b + .15, 2.45, out + .2], [b + .15, 2.45, 0], [(a + b) / 2, 3.3, 0], 'tile');
        M.quad([a, 2.45, out], [b, 2.45, out], [(a + b) / 2, 3.3, out], [(a + b) / 2, 3.3, out], 'brick');
        M.opening((a + b) / 2, 1.05, .9, .9, out + .02, 'window', lit());
        M.box(s > 0 ? 1.2 : -side + 2.6, s > 0 ? side - 2.6 : -1.2, -1.2, 1.3, out - .35, out, 'brick', '#ffffff', 'granite');
      }
    }
  } else if (type < .8) {
    const hw = 5.2 + R(), d = 7, H = 6.6, porch = 1.9, pick = a => a[R() * a.length | 0];
    const cream = pick(['#ffffff', '#f6d9a4', '#efc3a8', '#cfe0cc', '#cdd9e0', '#e2d8c6']), door = pick(['#a3352a', '#35705a', '#345a86', '#80532e']);
    M.box(-hw, hw, -1.6, H, -d, -porch, 'plaster', cream);
    for (const [y0, y1] of [[0, 3.1], [3.5, 6.1]]) M.quad([-hw, y0, -porch + .012], [hw, y0, -porch + .012], [hw, y1, -porch + .012], [-hw, y1, -porch + .012], 'plaster', shade(cream, .66));
    M.box(-hw, hw, -1.6, .15, -porch, .1, 'granite');
    for (const y of [3.1, 6.1]) { M.box(-hw, hw, y, y + (y > 4 ? .5 : .4), -porch, .1, 'plaster', cream); M.quad([-hw, y - .004, -porch], [hw, y - .004, -porch], [hw, y - .004, .1], [-hw, y - .004, .1], 'plaster', shade(cream, .5)); M.box(-hw - .1, hw + .1, y + .34, y + .46, .02, .22, 'plaster', shade(cream, .9)); }
    for (let i = 0; i <= 5; i++) { const x = -hw + 2 * hw * i / 5; for (const y of [0, 3.5]) { M.box(x - .2, x + .2, y, y + 2.2, -.45, .03, y ? 'plaster' : 'granite', y ? cream : '#ffffff'); M.box(x - .3, x + .3, y + 2.02, y + 2.22, -.5, .09, 'plaster', shade(cream, .88)); } }
    for (let i = 0; i < 5; i++) {
      const x0 = -hw + 2 * hw * i / 5, w = 2 * hw / 5, cx = x0 + w / 2;
      for (const [y, rise, top] of [[2.2, .82, 3.12], [5.45, .6, 6.12]]) for (let k = 0; k < 10; k++) {
        const u = k / 10, v = (k + 1) / 10, arc = t => y + rise * Math.sqrt(Math.max(0, 1 - (2 * t - 1) ** 2)), ax = x0 + w * u, bx = x0 + w * v;
        M.quad([ax, arc(u), 0], [bx, arc(v), 0], [bx, top, 0], [ax, top, 0], 'plaster', cream);
        M.quad([bx, arc(v), -.45], [ax, arc(u), -.45], [ax, top, -.45], [bx, top, -.45], 'plaster', shade(cream, .66));
        M.quad([ax, arc(u), -.45], [bx, arc(v), -.45], [bx, arc(v), 0], [ax, arc(u), 0], 'plaster', shade(cream, .56));
        M.beam([ax, arc(u), -.01], [bx, arc(v), -.01], .03, .09, shade(cream, .8));
      }
      if (i === 2) M.opening(cx, 0, 1.4, 2.4, -porch + .03, 'panel', false, door);
      else M.opening(cx, .9, 1.1, 1.4, -porch + .03, 'window', lit(), undefined, shade(cream, .66));
      M.opening(cx, i === 2 ? 3.5 : 4.3, i === 2 ? 1.1 : 1.05, i === 2 ? 2.1 : 1.3, -porch + .03, i === 2 ? 'panel' : 'window', lit(), i === 2 ? door : undefined, i === 2 ? undefined : shade(cream, .66));
      for (let k = 1; k < 8; k++) M.box(x0 + w * k / 8 - .05, x0 + w * k / 8 + .05, 3.5, 4.2, -.2, -.1, 'plaster', shade(cream, .92));
      M.box(x0 + .2, x0 + w - .2, 4.2, 4.32, -.24, -.06, 'granite');
    }
    M.box(-hw - .1, hw + .1, H, H + .9, -.25, .15, 'plaster', cream);
    M.quad([-hw, H - .7, .165], [hw, H - .7, .165], [hw, H + .9, .165], [-hw, H + .9, .165], 'drip', cream);
    M.quad([-2, H + .9, .17], [2, H + .9, .17], [.5, H + 2.2, .17], [-.5, H + 2.2, .17], 'plaster', cream); M.quad([2, H + .9, -.26], [-2, H + .9, -.26], [-.5, H + 2.2, -.26], [.5, H + 2.2, -.26], 'plaster', cream);
    M.beam([-2.1, H + .9, -.05], [-.5, H + 2.2, -.05], .25, .12, '#b0523a'); M.beam([-.5, H + 2.2, -.05], [.5, H + 2.2, -.05], .25, .14, '#b0523a'); M.beam([.5, H + 2.2, -.05], [2.1, H + .9, -.05], .25, .12, '#b0523a');
    for (const x of [-hw, hw, -2.2, 2.2]) M.box(x - .2, x + .2, H + .9, H + 1.35, -.26, .16, 'brick');
  } else {
    const hw = 3.6 + R() * 1.2, d = 6 + R(), two = R() < .6, H = two ? 6 : 3.3, wall = R() < .5 ? '#ffffff' : R() < .5 ? '#d8e2da' : '#efe0c6', door = R() < .5 ? '#a3352a' : R() < .5 ? '#35705a' : '#345a86';
    M.box(-hw, hw, -1.6, H, -d, 0, 'plaster', wall); M.box(-hw - .12, hw + .12, H, H + .35, -d - .12, .12, 'plaster', '#c9c2b4');
    for (const y of two ? [0, 3] : [0]) for (const x of [-hw * .58, 0, hw * .58]) { if (!x && !y) M.opening(0, 0, 1.3, 2.4, .03, 'panel', false, door); else M.opening(x, y + 1, 1.2, 1.25, .03, 'window', lit(), undefined, wall); }
    if (two) M.box(-hw, hw, 2.85, 3.05, 0, .7, 'plaster', '#d5cec0');
    if (R() < .5) M.box(hw * .2, hw * .2 + 1.6, H + .35, H + 1.7, -d + .6, -d + 2.2, 'plaster', '#b9c4c8');
  }
}

const painted = (g, hex) => { const c = new THREE.Color(hex), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) c.toArray(a, i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g.index ? g.toNonIndexed() : g; };
const ball = (r, x, y, z, hex, sx = 1, sy = 1, sz = 1) => painted(new THREE.SphereGeometry(r, 12, 9).scale(sx, sy, sz).translate(x, y, z), hex);
const rod = (a, b, x, y, z, hex, rz = 0, rx = 0, seg = 9) => painted(new THREE.CylinderGeometry(a, b, 1, seg).translate(0, .5, 0).applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y[0], z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, 0, rz)), new THREE.Vector3(1, y[1] - y[0], 1))), hex);
function lion() {
  const S = '#cfc4b0', D = '#a39884', parts = [painted(new THREE.BoxGeometry(1.1, .5, .95).translate(0, .05, 0), D), painted(new THREE.BoxGeometry(.9, .16, .8).translate(0, .38, 0), S)];
  parts.push(rod(.24, .34, 0, [.45, 1.35], -.05, S), ball(.3, 0, 1.22, .02, S, 1.05, 1, .95));
  for (const x of [-.2, .2]) parts.push(rod(.09, .11, x, [.45, 1.15], .22, S), ball(.13, x, .5, .3, S, 1, .7, 1.3), ball(.22, x * 1.35, .66, -.12, S, .9, 1.1, 1.2));
  parts.push(ball(.34, 0, 1.66, .08, S, 1.08, .98, .95), ball(.17, 0, 1.55, .38, S, 1.35, .75, 1), ball(.075, 0, 1.65, .52, D), painted(new THREE.BoxGeometry(.32, .08, .14).translate(0, 1.47, .42), '#8c2c1e'));
  for (let i = 0; i < 5; i++) parts.push(painted(new THREE.ConeGeometry(.026, .08, 5).translate(-.12 + i * .06, 1.5, .5), '#f0ead8'));
  for (const x of [-.14, .14]) parts.push(ball(.085, x, 1.76, .34, '#eee8d8'), ball(.04, x, 1.76, .41, '#1a1612'), ball(.11, x, 1.86, .3, D, 1.3, .5, .8), ball(.1, x * 2.1, 1.93, .02, S, .8, 1.3, .6));
  for (let i = 0; i < 16; i++) { const a = -2.5 + i / 15 * 5; parts.push(ball(.11, Math.sin(a) * .36, 1.64 + Math.cos(a) * .3, .06 - Math.abs(Math.sin(a)) * .08, i % 2 ? S : D)); }
  parts.push(painted(new THREE.CylinderGeometry(.27, .56, .95, 18, 3, true, Math.PI * .5, Math.PI).translate(0, .95, -.08), '#b3231a'), painted(new THREE.TorusGeometry(.27, .05, 6, 18).rotateX(Math.PI / 2).translate(0, 1.42, -.02), '#b3231a'));
  return mergeGeometries(parts);
}
function sorghum() {
  const R = rng(31), parts = [], blade = (x, y, z, yaw, len, w, lean, hex) => { const g = new THREE.BufferGeometry(), dx = Math.cos(yaw), dz = Math.sin(yaw); g.setAttribute('position', new THREE.Float32BufferAttribute([x - dz * w, y, z + dx * w, x + dz * w, y, z - dx * w, x + dx * len, y + lean, z + dz * len], 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0], 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1], 2)); return painted(g, hex); };
  for (let i = 0; i < 11; i++) {
    const x = -1.5 + i * .3 + (R() - .5) * .16, z = (R() - .5) * .34, h = 1.05 + R() * .35;
    parts.push(rod(.012, .022, x, [0, h], z, '#8a9a48', 0, 0, 4));
    for (let k = 0; k < 4; k++) parts.push(blade(x, .15 + k * h * .19, z, R() * 6.3, .32 + R() * .22, .035, .08 + R() * .2, k < 2 ? '#8d9440' : '#6f8a32'));
    parts.push(painted(new THREE.OctahedronGeometry(1, 1).scale(.065, .16, .065).translate(x, h + .1, z), R() < .5 ? '#a4441e' : '#8a3318'));
  }
  return mergeGeometries(parts);
}
function peanut() {
  const R = rng(12), p = [], c = [], a = new THREE.Color('#2f5418'), b = new THREE.Color('#7da238'), t = new THREE.Color();
  for (let n = 0; n < 5; n++) for (let i = 0; i < 34; i++) {
    const h = R(), ang = R() * 6.3, r = Math.sqrt(R()) * (1 - h * .5) * .27, x = -1.3 + n * .65 + Math.cos(ang) * r, z = Math.sin(ang) * r, y = h * .24, q = ang + R() - .5, l = .09 + R() * .06, dx = Math.cos(q) * l, dz = Math.sin(q) * l;
    p.push(x - dz * .55, y, z + dx * .55, x + dx, y + l * .4, z + dz, x + dz * .55, y + .02, z - dx * .55); t.copy(a).lerp(b, clamp(h + (R() - .5) * .6, 0, 1)); for (let k = 0; k < 3; k++) c.push(t.r, t.g, t.b);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(p.map((v, k) => k % 3 === 1 ? 1 : 0), 3)); return g;
}
function cormorant() {
  const K = '#14171a';
  return mergeGeometries([rod(.07, .09, 0, [-1.4, .5], 0, '#6b5a44'), ball(.17, 0, .72, -.03, K, .8, 1.15, 1.25), rod(.035, .06, 0, [.82, 1.12], .1, K, 0, .35), ball(.065, 0, 1.14, .24, K, .9, .85, 1.2), painted(new THREE.ConeGeometry(.022, .17, 6).rotateX(Math.PI / 2).translate(0, 1.13, .38), '#c9a23a'), painted(new THREE.BoxGeometry(.09, .025, .34).rotateX(-.7).translate(0, .55, -.28), K)]);
}

export default function (world) {
  const T = world.T, P = {}, lite = matchMedia('(pointer: coarse)').matches;
  const skin = atlas();
  const town = std({ map: skin, vertexColors: true, side: THREE.DoubleSide });
  const LIT = std({ color: '#2d4656', emissive: '#ffbe62', emissiveIntensity: 0, side: THREE.DoubleSide });
  const stoneMap = canvas(256, x => { const R = rng(5); x.fillStyle = '#d9d4cc'; x.fillRect(0, 0, 256, 256); speckle(x, R, 0, 0, 256, 256, 3200, 'rgba(60,54,46,.5)', 'rgba(255,252,244,.55)'); stain(x, R, 0, 0, 256, 256, 10, '84,78,52'); });
  const F = trees(lite);
  const G = { lion: lion(), sorghum: sorghum(), peanut: peanut(), cormorant: cormorant(), trunk: F.casuarina.wood, bole: F.camphor.wood, casuarina: F.casuarina.crown, camphor: F.camphor.crown, rock: boulder(3, .34, 2.6), rail: new THREE.CylinderGeometry(.07, .09, 2.6, 7).translate(0, 1.1, 0) };
  const MAT = { lion: std({ map: stoneMap, vertexColors: true }), sorghum: new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, emissive: '#1c1408' }), peanut: new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, emissive: '#142008' }), cormorant: std({ vertexColors: true, roughness: .5 }), trunk: F.barkM, bole: F.barkM, casuarina: F.needleM, camphor: F.leafM, rock: rockMaterial('#a8917a', false), rail: std({ color: '#6e4530', roughness: .8, metalness: .2 }) };
  const soilM = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const ground = (x, z) => world.land.surface(x, z).h;
  const settled = s => C.SETTLE.some(([a, b]) => s >= a - 8 && s < b + 8);
  const open = s => !T.onBridge(s) && !T.onBridge(s + 25) && !T.onBridge(s - 25);
  const at = (s, side, e) => { const p = T.pos(clamp(s, 0, T.length - 1), side > 0 ? T.width(s) + e : -e, P); return [p.x, p.z, p.h]; };
  const view = T.view; T.view = (s, side) => view?.(s, side) || true;

  const waters = LAKES.map(([s, area, pts]) => { const xs = pts.map(p => p[0]), zs = pts.map(p => p[1]); return { s, area, pts, x0: Math.min(...xs), x1: Math.max(...xs), z0: Math.min(...zs), z1: Math.max(...zs) }; });
  const wet = (x, z) => waters.some(w => {
    if (x < w.x0 || x > w.x1 || z < w.z0 || z > w.z1) return false;
    let in_ = false; for (let i = 0, j = w.pts.length - 1; i < w.pts.length; j = i++) { const a = w.pts[i], b = w.pts[j]; if ((a[1] > z) !== (b[1] > z) && x < (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) + a[0]) in_ = !in_; }
    return in_;
  });

  const lots = [], lions = [];
  {
    const R = rng(1661), grid = new Map(), key = (x, z) => (Math.floor(x / 16) * 73856093) ^ (Math.floor(z / 16) * 19349663);
    const near = (x, z, r) => { for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const [a, b] of grid.get(key(x + i * 16, z + j * 16)) ?? []) if (Math.hypot(a - x, b - z) < r) return true; return false; };
    const add = (s, x, z, yaw, yard) => { if (near(x, z, 12.5) || wet(x, z)) return; const k = key(x, z); (grid.get(k) ?? grid.set(k, []).get(k)).push([x, z]); lots.push({ s, x, z, yaw, yard, seed: lots.length * 37 + 11 }); };
    const facing = (s, x, z) => { const p = T.pos(clamp(s, 0, T.length - 1), T.axis(s), {}); return Math.atan2(p.x - x, p.z - z); };
    for (const [s, x, z] of HOUSES) { if (!open(s)) continue; let hx = x, hz = z; const p = T.pos(s, T.axis(s), P), d = Math.hypot(x - p.x, z - p.z), min = T.width(s) / 2 + 13; if (d < min) hx = p.x + (x - p.x) / d * min, hz = p.z + (z - p.z) / d * min; add(s, hx, hz, facing(s, hx, hz), R() < .4 && d > 17); }
    for (const [a, b] of C.SETTLE) for (const row of [0, 1]) for (let s = a + row * 7; s < b; s += 14) for (const side of [-1, 1]) {
      if (!open(s) || R() < (row ? .55 : .35)) continue;
      const e = (row ? 30 : 10) + R() * 6, p = T.pos(s, side > 0 ? T.width(s) + e : -e, P); add(s, p.x, p.z, facing(s, p.x, p.z) + (R() - .5) * .25, !row && e > 12);
    }
    const spots = [300, 760, 3050, 3900, 6970, 8760, 11450, 12600, 14080, 19155, 20600, 24450, 24900, 28420, 28700, 31000, 33650, 38600];
    spots.forEach((s, i) => { const side = i % 3 ? 1 : -1, [x, z, h] = at(s, side, 3.1); const p = T.pos(s - 26, T.axis(s), {}); lions.push({ s, x, z, yaw: Math.atan2(p.x - x, p.z - z) }); });
  }
  const lamps = [];
  for (const [a, b] of C.SETTLE) for (let s = a + 9, i = 0; s < b; s += 36, i++) {
    const side = i % 2 ? 1 : -1; if (!open(s)) continue;
    const p = T.pos(s, side > 0 ? T.width(s) + 2.2 : -2.2, P); lamps.push({ s, x: p.x, z: p.z, yaw: -p.h - side * Math.PI / 2 });
  }
  const clearOfLion = (s, side) => !lions.some(l => Math.abs(l.s - 8 - s) < 16);
  const camphor = s => noise(s / 1400, 4.2) > .6;
  const fielded = (s, side) => !settled(s) && !settled(s + 14) && open(s) && noise(s / 380, side * 2.3 + 9) > .34;

  function* build(q) {
    const { s0, s1, origin: o, group } = q, R = rng(q.i * 2917 + 5), M = new Mass(), K = new Stamps();
    const lists = { lion: [], sorghum: [], peanut: [], trunk: [], bole: [], casuarina: [], camphor: [], rock: [] };
    const white = new THREE.Color('#ffffff');
    const put = (kind, x, y, z, sx, sy, sz, yaw, c = white) => lists[kind].push([x, y, z, sx, sy, sz, yaw, c]);
    let n = 0;
    for (const l of lots) {
      if (l.s < s0 || l.s >= s1 || world.roadDist(l.x, l.z) < 9) continue;
      const y = q.groundAt(l.x, l.z); if (y < 1.2) continue;
      M.at(l.x, y, l.z, l.yaw); house(M, rng(l.seed), l.yard && world.roadDist(l.x, l.z) > 12);
      if (world.roadDist(l.x, l.z) > 13) M.box(-6, 6, -1.6, .03, -8.5, 4.6, 'granite', '#d8d2c6');
      if (++n % 6 === 0) yield;
    }
    for (const l of lamps) if (l.s >= s0 && l.s < s1 && world.roadDist(l.x, l.z) > 1) stampLamp(K, l.x - o.x, q.groundAt(l.x, l.z) - o.y, l.z - o.z, l.yaw);
    const lampsMesh = K.mesh(false); if (lampsMesh) group.add(lampsMesh);
    for (const l of lions) if (l.s >= s0 && l.s < s1 && world.roadDist(l.x, l.z) > 1.6) put('lion', l.x, q.groundAt(l.x, l.z), l.z, 1.15, 1.15, 1.15, l.yaw);
    yield;
    const green = tints(['#e6ecda', '#ced8c4', '#dce6d0', '#f4f6e6']), deep = tints(['#d8f0b4', '#c2dca0', '#eef8c8', '#b0cc98']);
    for (let s = Math.ceil(s0 / 7) * 7; s < s1; s += 7) {
      if (!open(s)) continue;
      const town_ = settled(s), broad = camphor(s);
      for (const side of [-1, 1]) {
        if (town_ && R() < .82 || R() < .07 || !clearOfLion(s, side)) continue;
        if (broad && (s / 7 & 1)) continue;
        for (let row = 0; row < (broad || lite ? 1 : 2); row++) {
          if (row && noise(s / 260, side * 5.1) < .48) continue;
          const [x, z] = at(s + row * 3.5 + (R() - .5), side, (broad ? 3.9 : 2.9) + row * 3.2 + R() * .5);
          if (world.roadDist(x, z) < 2.3 || wet(x, z)) continue;
          const y = q.groundAt(x, z); if (y < 1.1) continue;
          const k = broad ? .85 + R() * .3 : .72 + R() * .32, yaw = R() * 6.3;
          if (broad) put('bole', x, y - .1, z, k, k, k, yaw), put('camphor', x, y - .1, z, k, k, k, yaw, deep[R() * 4 | 0]);
          else put('trunk', x, y - .1, z, k, k, k, yaw), put('casuarina', x, y - .1, z, k, k * (.92 + R() * .2), k, yaw, green[R() * 4 | 0]);
        }
      }
      if (n++ % 20 === 0) yield;
    }
    for (let s = Math.ceil(s0 / 31) * 31; s < s1; s += 31) {
      if (!open(s)) continue;
      for (const side of [-1, 1]) {
        if (R() < .45) continue;
        const [x, z] = at(s + R() * 25, side, 40 + R() * 90); if (world.roadDist(x, z) < 30 || wet(x, z)) continue;
        for (let k = 0, m = 2 + R() * 5 | 0; k < m; k++) { const tx = x + (R() - .5) * 16, tz = z + (R() - .5) * 16, y = q.groundAt(tx, tz); if (y < 1.2 || wet(tx, tz)) continue; const size = .7 + R() * .45; if (R() < .5) put('trunk', tx, y - .2, tz, size, size, size, 0), put('casuarina', tx, y - .2, tz, size, size, size, 0, green[R() * 4 | 0]); else put('bole', tx, y - .2, tz, size, size, size, 0), put('camphor', tx, y - .2, tz, size, size, size, 0, deep[R() * 4 | 0]); }
      }
    }
    yield;
    const CW = 14, pos = [], col = [], idx = [];
    for (let s = Math.ceil(s0 / CW) * CW; s < s1; s += CW) for (const side of [-1, 1]) {
      if (!fielded(s, side) || Math.abs(T.curve(s)) > 1 / 110) continue;
      for (let r = 0; r < (lite ? 2 : 3); r++) {
        const e = 9.5 + r * 10, roll = R(), kind = roll < .38 ? 'sorghum' : roll < .72 ? 'peanut' : 'bare';
        if (R() < .12) continue;
        const NU = 6, NV = 8, base = pos.length / 3, soil = new THREE.Color(R() < .5 ? '#6f4534' : '#7d5238'), verts = [];
        let ok = true;
        for (let j = 0; j <= NV; j++) for (let i = 0; i <= NU; i++) { const [x, z] = at(s + .6 + (CW - 1.2) * i / NU, side, e + .5 + 9 * j / NV), y = q.groundAt(x, z); if (world.roadDist(x, z) < 6 || y < 1.3 || wet(x, z)) ok = false; verts.push([x, y, z, j, i]); }
        if (!ok) continue;
        for (const [x, y, z, j, i] of verts) { pos.push(x - o.x, y + .09 - o.y, z - o.z); const k = (j % 2 ? .76 : 1) * (.9 + .2 * noise(x / 2.3, z / 2.3)); const m_ = k * (.7 + .6 * noise(x / .9 + 7, z / .9)); col.push(soil.r * m_, soil.g * m_, soil.b * m_); }
        for (let j = 0; j < NV; j++) for (let i = 0; i < NU; i++) { const a = base + j * (NU + 1) + i, b = a + NU + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); }
        if (kind === 'bare') continue;
        const step = lite ? 2 : 1.25, size = .85 + R() * .3;
        for (let w = 1; w < 9; w += kind === 'sorghum' ? step : step * .85) for (let u = 2.2; u < CW - 1.4; u += 3.1) {
          const [x, z, h] = at(s + u, side, e + w); put(kind, x, q.groundAt(x, z) + .05, z, size, size * (.9 + R() * .2), size, -h - Math.PI / 2 + (R() - .5) * .08);
        }
        if (++n % 3 === 0) yield;
      }
    }
    if (idx.length) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals(); g.computeBoundingSphere(); const m = new THREE.Mesh(g, soilM); m.receiveShadow = true; group.add(m); }
    yield;
    for (let s = Math.ceil(s0 / 45) * 45; s < s1; s += 45) {
      if (!open(s) || settled(s)) continue;
      const hills = s > 29500 && s < 37500, side = R() < .5 ? -1 : 1;
      if (noise(s / 520, side * 1.7 + 5) < (hills ? .3 : .55)) continue;
      const [x, z] = at(s + R() * 30, side, (fielded(s, side) ? 42 : 11) + R() * (hills ? 45 : 18));
      for (let k = 0, m = 2 + R() * 5 | 0; k < m; k++) {
        const big = k ? .5 + R() * 1.2 : 1.4 + R() * (hills ? 3 : 1.6), tx = x + (k ? (R() - .5) * 7 : 0), tz = z + (k ? (R() - .5) * 7 : 0), y = q.groundAt(tx, tz);
        if (world.roadDist(tx, tz) < big * 1.6 + 3 || y < 1 || wet(tx, tz)) continue;
        put('rock', tx, y + big * .18, tz, big * (1 + R() * .5), big * (.6 + R() * .45), big * (.9 + R() * .4), R() * 6.3);
      }
    }
    yield;
    const geo = M.geometry(o); if (geo) { const m = new THREE.Mesh(geo, town); m.castShadow = m.receiveShadow = true; group.add(m); }
    const pane = M.glow(o); if (pane) group.add(new THREE.Mesh(pane, LIT));
    yield;
    const X = new THREE.Object3D();
    for (const [kind, list] of Object.entries(lists)) {
      if (!list.length) continue;
      const m = new THREE.InstancedMesh(G[kind], MAT[kind], list.length);
      list.forEach(([x, y, z, sx, sy, sz, yaw, c], k) => { X.position.set(x - o.x, y - o.y, z - o.z); X.rotation.set(0, yaw, 0); X.scale.set(sx, sy, sz); X.updateMatrix(); m.setMatrixAt(k, X.matrix); m.setColorAt(k, c); });
      m.receiveShadow = kind !== 'casuarina' && kind !== 'camphor'; m.castShadow = kind === 'lion' || kind === 'rock' || !lite && (kind === 'trunk' || kind === 'bole' || kind === 'casuarina' || kind === 'camphor'); m.computeBoundingSphere(); m.userData.shared = true; group.add(m);
      yield;
    }
  }

  const things = [];
  const thing = (p, far, make) => things.push({ p, far, make, obj: null });
  const ripple = (() => { const t = canvas(256, x => { const R = rng(3); x.fillStyle = 'rgb(128,128,255)'; x.fillRect(0, 0, 256, 256); for (let i = 0; i < 700; i++) { const a = R(), cx = R() * 256, cy = R() * 256; x.fillStyle = a < .5 ? 'rgba(150,108,250,.35)' : 'rgba(108,150,250,.35)'; x.beginPath(); x.ellipse(cx, cy, 6 + R() * 14, 2 + R() * 3, 0, 0, 7); x.fill(); } }); t.colorSpace = THREE.NoColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1 / 14, 1 / 14); return t; })();
  const water = std({ color: '#2c5358', roughness: .12, metalness: .25, normalMap: ripple, normalScale: new THREE.Vector2(.5, .5), polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
  for (const w of waters) {
    const cx = (w.x0 + w.x1) / 2, cz = (w.z0 + w.z1) / 2;
    thing({ x: cx, y: 0, z: cz }, 1400 + Math.hypot(w.x1 - w.x0, w.z1 - w.z0) / 2, origin => {
      const hs = w.pts.filter((_, i) => i % Math.max(1, Math.floor(w.pts.length / 30)) === 0).map(([x, z]) => ground(x, z)).sort((a, b) => a - b);
      const y = Math.min(Math.max(1.35, hs[hs.length >> 1] + .12), T.roadY(clamp(w.s, 0, T.length - 1)) - .9);
      const g = new THREE.ShapeGeometry(new THREE.Shape(w.pts.map(([x, z]) => new THREE.Vector2(x - cx, cz - z)))).rotateX(-Math.PI / 2);
      const m = new THREE.Mesh(g, water); m.position.y = y - origin.y; m.receiveShadow = true; const out = new THREE.Group(); out.add(m); w.y = y; return out;
    });
  }
  const cihu = waters.filter(w => w.area > 500000)[0], flock = [];
  if (cihu) {
    const stakes = [];
    const fill = () => { if (stakes.length) return; const R = rng(88); for (let s = 8500; s < 10800; s += 23) for (const side of [-1, 1]) { const e = 12 + R() * 45, [x, z] = at(s, side, e); if (wet(x, z) && world.roadDist(x, z) > 9) for (let k = 0; k < 1 + R() * 3; k++) stakes.push([x + (R() - .5) * 5, z + (R() - .5) * 5, R() * 6.3]); } };
    const mid = T.pos(9405, 0, {});
    thing({ x: mid.x, y: 0, z: mid.z }, 1500, origin => {
      fill(); const g = new THREE.Group(), X = new THREE.Object3D(), y = cihu.y ?? 1.5, m = new THREE.InstancedMesh(G.cormorant, MAT.cormorant, Math.max(1, stakes.length));
      stakes.forEach(([x, z, yaw], i) => { X.position.set(x - mid.x, y + .15 - origin.y, z - mid.z); X.rotation.set(0, yaw, 0); X.scale.setScalar(1.25); X.updateMatrix(); m.setMatrixAt(i, X.matrix); });
      m.computeBoundingSphere(); m.userData.shared = true; g.add(m);
      const wing = new THREE.BufferGeometry(); wing.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, .25, -.85, .12, -.1, 0, 0, -.15, 0, 0, .25, 0, 0, -.15, .85, .12, -.1, 0, .04, .7, -.07, 0, .2, .07, 0, .2], 3)); wing.computeVertexNormals();
      const birds = new THREE.InstancedMesh(wing, new THREE.MeshBasicMaterial({ color: '#171a1c', side: THREE.DoubleSide }), 36); birds.position.y = y - origin.y; birds.frustumCulled = false; g.add(birds); flock.push({ birds, R: rng(4) }); return g;
    });
    thing({ x: mid.x, y: 0, z: mid.z }, 900, origin => {
      const g = new THREE.Group(), X = new THREE.Object3D(), R2 = rng(19), rails = [];
      for (let s = 8050; s < 9500; s += 4) {
        const c = T.coast(s), h = T.heading(s), nx = Math.cos(h) * c.sign, nz = Math.sin(h) * c.sign, p = T.pos(s, c.sign > 0 ? T.width(s) + 5 : -5, P), px_ = p.x, pz_ = p.z;
        let a = 0; while (a < 440 && shoreDist(px_ + nx * a, pz_ + nz * a, .5) > 0) a += 4;
        if (a >= 440 || a < 8) continue;
        for (let row = 0; row < 3; row++) { if (R2() < .25) continue; const off = a - 9 + row * 3.6 + R2(), x = px_ + nx * off + (R2() - .5) * 3 * -nz, z = pz_ + nz * off + (R2() - .5) * 3 * nx; rails.push([x, Math.max(0, ground(x, z)), z, nx, nz, .55 + R2() * .3]); }
      }
      const m = new THREE.InstancedMesh(G.rail, MAT.rail, Math.max(1, rails.length)), up = new THREE.Vector3(0, 1, 0), v = new THREE.Vector3();
      rails.forEach(([x, y, z, nx, nz, lean], i) => { X.position.set(x - mid.x, y - .35 - origin.y, z - mid.z); X.quaternion.setFromUnitVectors(up, v.set(nx * Math.sin(lean), Math.cos(lean), nz * Math.sin(lean))); X.scale.set(1.3, 1.25, 1.3); X.updateMatrix(); m.setMatrixAt(i, X.matrix); });
      m.count = rails.length; m.computeBoundingSphere(); m.userData.shared = true; m.castShadow = true; g.add(m);
      return g;
    });
  }

  const deckAt = (K, origin) => (s, d, turn = 0) => { const p = T.pos(s, d, P); K.at(p.x - origin.x, p.y - .15 - origin.y, p.z - origin.z, -p.h + turn); };
  for (const [s, text] of [[2700, '金城'], [8350, '慈湖'], [11050, '古寧頭'], [18600, '瓊林'], [24250, '沙美'], [28150, '山后民俗村'], [38350, '太湖']]) thing(T.pos(s, 0, {}), 800, origin => {
    const K = new Kit(); deckAt(K, origin)(s, T.width(s) + 2.2);
    for (const x of [.1, 3.6]) K.box(x - .08, x + .08, -1, 2.4, -.08, .08, '#7d8285');
    K.box(-.1, 3.8, 2.3, 3.7, -.1, .02, '#1d4f8c'); K.face(.05, 3.65, 2.42, 3.58, .04, '#ffffff', NAME(text), .6);
    return K.mesh(false);
  });

  let tuned = false, greened = false, clock = 0;
  const Y = new THREE.Object3D();
  world.layers.push({
    build,
    update(dt, st) {
      clock += dt;
      const dark = Math.max(st.sky?.night ?? 0, clamp((T.day(st.s) - .72) * 6, 0, 1));
      LIT.emissiveIntensity = 1.3 * dark; uStreet.value = dark;
      if (!tuned && st.sky) tuned = true, st.sky.tune = C.SKY, st.sky.last = -9;
      rockU.uRockO.value.set(st.o.x, st.o.y, st.o.z); rockU.uRockClock.value += dt;
      if (!greened) { greened = true; regreen(world.land.mat); }
      ripple.offset.set(clock * .012 % 1, clock * .007 % 1);
      for (const { birds } of flock) {
        for (let i = 0; i < 36; i++) { const a = clock * (.14 + (i % 5) * .012) + i * .42 + Math.sin(i * 7.1), r = 40 + (i % 9) * 9; Y.position.set(Math.cos(a) * r + (i % 4) * 11, 9 + (i % 7) * 2.2 + Math.sin(clock * .7 + i) * 1.2, Math.sin(a) * r * .6 + (i % 3) * 14); Y.rotation.set(0, -a, Math.sin(clock * 6 + i) * .12); Y.scale.set(1, 1 + Math.sin(clock * 7 + i * 2) * 2.2, 1); Y.updateMatrix(); birds.setMatrixAt(i, Y.matrix); }
        birds.instanceMatrix.needsUpdate = true;
      }
      const here = T.pos(clamp(st.s, 0, T.length - 1), 0, P), hx = here.x, hz = here.z;
      for (const t of things) {
        const d = Math.hypot(t.p.x - hx, t.p.z - hz);
        if (!t.obj && d < t.far) { t.obj = t.make(t.p); if (t.obj) st.scene.add(t.obj); }
        if (t.obj) { t.obj.visible = d < t.far + 200; t.obj.position.set(t.p.x - st.o.x, t.p.y - st.o.y, t.p.z - st.o.z); }
      }
    },
    dispose() {},
  });
}
