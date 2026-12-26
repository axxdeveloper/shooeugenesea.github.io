import { grime } from '../look.js';
import { leaf as sprite, clump, covered, leafShade } from '../flora-tex.js';
import * as THREE from 'three';
import { CENTRAL } from './cfg.js';
import { clamp, lerp, smooth, noise, rng } from '../track.js';
import { CELL } from './eterrain.js';
import { townAt } from './towns.js';
import { C } from './cfg.js';
const OPEN_COAST = !!C?.coast;

const TAU = Math.PI * 2, FONT = '"PingFang TC","Heiti TC",sans-serif';
const canvas = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
const hsl = (h, s, l) => `hsl(${h},${s}%,${l}%)`;

function atlas() {
  return covered(canvas(1024, 1024, x => {
    const R = rng(77);
    const cell = (i, f) => { x.save(); x.translate((i % 4) * 256, (i >> 2) * 256); x.beginPath(); x.rect(3, 3, 250, 250); x.clip(); f(); x.restore(); };
    const leaf = (px, py, a, rx, ry, col) => { const l = +/([\d.]+)%\)$/.exec(col)[1], slim = rx / ry > 3; sprite(x, px, py, a, rx * 2.3, Math.max(ry * 2.3, rx * (slim ? .5 : 1.2)), (l - 14) / 36, slim ? 0 : 1, (px * 7 + py) & 7); };
    const blob = (n, hue, lo, size, count, spread = 108) => clump(x, R, 128, 128, spread * .9, Math.round(n * 1.6), Math.round(count * .68), size * 1.7, (lo - 20) / 40, (lo + 8) / 40, hue > 90 ? 0 : 1);
    cell(0, () => blob(30, 96, 20, 8, 46));
    cell(1, () => blob(26, 82, 27, 7, 46));
    cell(2, () => { x.strokeStyle = hsl(70, 30, 26); x.lineWidth = 4; x.beginPath(); x.moveTo(0, 128); x.lineTo(250, 128); x.stroke(); for (let i = 6; i < 244; i += 9) { const l = 58 * Math.sin(Math.PI * (i / 270 + .06)) + 6; for (const s of [-1, 1]) leaf(i + l * .22, 128 + s * l * .55, s * (1.15 - i / 700), l * .56, 4.4, hsl(92 + R() * 14, 40, 25 + R() * 10)); } });
    cell(3, () => { x.lineCap = 'round'; for (let i = 0; i < 220; i++) { const bx = 128 + (R() - .5) * 64, tx = 128 + (R() - .5) * 244, ty = 34 + R() * 160, l = 20 + (1 - ty / 200) * 24 + R() * 14; x.strokeStyle = hsl(66 + R() * 26, 30 + R() * 16, l); x.lineWidth = .9 + R() * 2; x.beginPath(); x.moveTo(bx, 256); x.quadraticCurveTo(lerp(bx, tx, .35), ty - 28, tx, ty + 18 + R() * 50); x.stroke(); } for (let i = 0; i < 9; i++) { const bx = 128 + (R() - .5) * 50, tx = 128 + (R() - .5) * 180, ty = 8 + R() * 66, lean = tx < 128 ? -1 : 1; x.strokeStyle = hsl(52, 22, 40); x.lineWidth = 1.4; x.beginPath(); x.moveTo(bx, 250); x.quadraticCurveTo(bx, ty + 60, tx, ty + 6); x.stroke(); for (let k = 0; k < 44; k++) { const u = k / 44, px = tx + lean * u * u * 24, py = ty + u * 30 + (R() - .5) * 5; x.strokeStyle = hsl(32 + R() * 18, 16 + R() * 14, 44 + (1 - u) * 18 + R() * 16); x.lineWidth = .9; x.beginPath(); x.moveTo(px, py); x.lineTo(px + lean * (R() - .2) * 15, py + 3 + R() * 13); x.stroke(); } } });
    cell(4, () => { x.fillStyle = hsl(92, 40, 31); x.beginPath(); x.moveTo(4, 128); x.bezierCurveTo(50, 30, 200, 44, 252, 128); x.bezierCurveTo(200, 214, 50, 228, 4, 128); x.fill(); x.strokeStyle = hsl(78, 40, 52); x.lineWidth = 6; x.beginPath(); x.moveTo(4, 128); x.lineTo(248, 128); x.stroke(); for (let i = 20; i < 240; i += 11) for (const s of [-1, 1]) { x.strokeStyle = `rgba(20,44,10,${.25 + R() * .3})`; x.lineWidth = 2; x.beginPath(); x.moveTo(i, 128); x.lineTo(i + 26, 128 + s * 88); x.stroke(); } x.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 12; i++) { const px = 40 + R() * 190, s = i % 2 ? 1 : -1; x.beginPath(); x.moveTo(px, 128 + s * 20); x.lineTo(px + 24, 128 + s * 110); x.lineTo(px + 34 + R() * 8, 128 + s * 110); x.fill(); } x.globalCompositeOperation = 'source-over'; });
    cell(5, () => { for (let i = 0; i < 24; i++) { const ox = 128 + (R() - .5) * 50, oy = 150 + (R() - .5) * 90, a = i * 2.4 + R(), r = 34 + R() * 74, ex = 128 + Math.cos(a) * r, ey = 118 + Math.sin(a) * r * .85, up = 1 - ey / 256; x.strokeStyle = hsl(62, 28, 34); x.lineWidth = 1.4; x.beginPath(); x.moveTo(ox, oy); x.quadraticCurveTo((ox + ex) / 2, ey - 26, ex, ey); x.stroke(); for (let k = 0; k < 24; k++) { const u = .35 + R() * .7, px = lerp(ox, ex, u) + (R() - .5) * 20, py = lerp(oy, ey, u) - Math.sin(Math.min(1, u) * 3.1416) * 13 + (R() - .3) * 16; leaf(px, py, 1.57 + (R() - .5) * 1.7, 9 + R() * 7, 2.3, hsl(70 + R() * 24, 36, 22 + up * 24 + R() * 12)); } } });
    cell(6, () => { x.strokeStyle = hsl(60, 34, 36); x.lineWidth = 5; x.beginPath(); x.moveTo(0, 128); x.lineTo(252, 128); x.stroke(); for (let i = 8; i < 248; i += 5.5) { const l = 92 * Math.sin(Math.PI * (i / 285 + .05)) + 14; for (const s of [-1, 1]) { x.strokeStyle = hsl(82 + R() * 20, 36, 24 + R() * 13); x.lineWidth = 3.6; x.beginPath(); x.moveTo(i, 128); x.quadraticCurveTo(i + l * .3, 128 + s * l * .65, i + l * .62, 128 + s * l * (.9 + R() * .15)); x.stroke(); } } });
    cell(7, () => { for (let i = 0; i < 70; i++) { const a = R() * TAU, l = 70 + R() * 55, px = 128 + Math.cos(a) * l, py = 140 + Math.sin(a) * l * .8 + (R() < .4 ? 30 : 0); x.strokeStyle = hsl(70 + R() * 26, 30, 30 + R() * 18); x.lineWidth = 6.5; x.lineCap = 'round'; x.beginPath(); x.moveTo(128, 140); x.quadraticCurveTo(128 + Math.cos(a) * l * .6, 140 + Math.sin(a) * l * .5 - 26, px, py); x.stroke(); } });
    cell(8, () => { for (let i = 0; i < 1500; i++) { const a = R() * TAU, r = Math.sqrt(R()), px = 128 + Math.cos(a) * r * 86, py = 128 + Math.sin(a) * r * 120; x.strokeStyle = hsl(100 + R() * 20, 20 + R() * 10, 22 + R() * 17); x.lineWidth = 1.5; x.beginPath(); x.moveTo(px, py); x.lineTo(px + (R() - .5) * 14, py + 9 + R() * 12); x.stroke(); } });
    cell(9, () => { x.strokeStyle = hsl(40, 16, 24); x.lineWidth = 9; x.beginPath(); x.moveTo(128, 256); x.lineTo(128, 130); x.stroke(); blob(36, 98, 19, 7.5, 44, 100); });
    cell(10, () => { x.fillStyle = '#565248'; x.fillRect(0, 0, 256, 256); for (let i = 0; i < 900; i++) { x.fillStyle = `rgba(${R() < .5 ? '30,28,24' : '132,132,118'},${.12 + R() * .3})`; x.fillRect(R() * 256, R() * 256, 2 + R() * 6, 8 + R() * 30); } for (let i = 0; i < 90; i++) { x.fillStyle = `rgba(70,96,40,${.2 + R() * .3})`; x.beginPath(); x.arc(R() * 256, 130 + R() * 130, 3 + R() * 10, 0, TAU); x.fill(); } });
    cell(11, () => { for (let k = 0; k < 26; k++) { let px = R() * 256, py = -6; const n = 4 + R() * 17 | 0; for (let i = 0; i < n; i++) { px += (R() - .5) * 16; py += 10 + R() * 5; leaf(px + (R() - .5) * 18, py, R() * TAU, 8 + R() * 5, 5, hsl(88 + R() * 24, 36, 22 + R() * 17)); } } for (let i = 0; i < 260; i++) leaf(R() * 256, R() * R() * 90, R() * TAU, 9, 5, hsl(88 + R() * 20, 36, 22 + R() * 17)); });
    cell(12, () => { x.fillStyle = hsl(36, 8, 46); x.fillRect(0, 0, 256, 256); for (let i = 0; i < 700; i++) { x.fillStyle = `rgba(${R() < .5 ? '40,36,30' : '214,208,196'},${.2 + R() * .4})`; x.beginPath(); x.ellipse(R() * 256, R() * 256, 4 + R() * 20, 3 + R() * 11, R(), 0, TAU); x.fill(); } });
    cell(13, () => blob(34, 90, 23, 9, 40, 112));
    cell(14, () => { for (let i = 0; i < 1800; i++) { const px = R() * 256, py = 256 - R() * R() * 200; leaf(px, py, -1.57 + (R() - .5) * 1.8, 4 + R() * 7, 1.6 + R() * 1.6, hsl(80 + R() * 28, 34, 22 + R() * 20)); } });
    cell(15, () => { for (let i = 0; i < 40; i++) { const a = R() * TAU, r = Math.sqrt(R()) * 90, px = 128 + Math.cos(a) * r, py = 128 + Math.sin(a) * r; x.strokeStyle = hsl(36, 14, 34 + R() * 14); x.lineWidth = 1 + R() * 2; x.beginPath(); x.moveTo(128, 240); x.quadraticCurveTo(128 + (R() - .5) * 90, 190, px, py); x.stroke(); } blob(20, 84, 30, 6, 16, 100); });
  }));
}
const cellUV = i => { const u = (i % 4) * .25 + .006, v = 1 - (i >> 2) * .25 - .25 + .006; return [u, v, u + .238, v + .238]; };

function hardAtlas() {
  return canvas(1024, 1024, x => {
    const R = rng(31), dot = (col, px, py, rx, ry = rx) => { x.fillStyle = col; x.beginPath(); x.ellipse(px, py, rx, ry, R() * .6 - .3, 0, TAU); x.fill(); };
    x.fillStyle = '#97958a'; x.fillRect(0, 0, 1024, 256);
    for (let i = 0; i < 9000; i++) { x.fillStyle = `rgba(${R() < .5 ? '40,38,32' : '205,203,192'},${R() * .25})`; x.fillRect(R() * 1024, R() * 256, 2 + R() * 3, 2 + R() * 3); }
    for (let i = 0; i < 90; i++) { const px = R() * 1024, l = 30 + R() * 190, g = x.createLinearGradient(0, 0, 0, l); g.addColorStop(0, 'rgba(34,34,24,.45)'); g.addColorStop(1, 'rgba(34,34,24,0)'); x.fillStyle = g; x.fillRect(px, 0, 5 + R() * 20, l); }
    for (let i = 0; i < 2200; i++) { const px = R() * 1024, py = R() < .6 ? 256 - R() * R() * 130 : R() * R() * 60; dot(`rgba(${52 + R() * 36 | 0},${70 + R() * 40 | 0},${28 + R() * 20 | 0},${.25 + R() * .5})`, px, py, 2 + R() * 9, 2 + R() * 6); }
    x.fillStyle = 'rgba(30,28,22,.5)'; for (let px = 0; px < 1024; px += 256) x.fillRect(px, 0, 3, 256); for (let px = 100; px < 1024; px += 170) dot('rgba(20,18,14,.85)', px, 180, 9);
    x.fillStyle = '#87847a'; x.fillRect(0, 256, 1024, 256);
    for (let row = 0; row < 6; row++) for (let px = -(row % 2) * 30; px < 1040;) { const w = 40 + R() * 40, l = 112 + R() * 44, cy = 256 + row * 43, j = () => R() * 9; x.fillStyle = `rgb(${l + 6 | 0},${l + 3 | 0},${l - 8 | 0})`; x.beginPath(); x.moveTo(px + 2 + j(), cy + 2 + j()); x.lineTo(px + w * .55, cy + 2 + j() * .4); x.lineTo(px + w - 2 - j(), cy + 3 + j()); x.lineTo(px + w - 2 - j() * .4, cy + 24 + j()); x.lineTo(px + w - 4 - j(), cy + 41 - j()); x.lineTo(px + 4 + j(), cy + 41 - j()); x.lineTo(px + 2 + j() * .4, cy + 20 + j()); x.fill(); x.fillStyle = 'rgba(255,252,238,.16)'; x.fillRect(px + 9, cy + 7, w - 22, 6); px += w; }
    for (let i = 0; i < 260; i++) dot(`rgba(${55 + R() * 40 | 0},${74 + R() * 40 | 0},32,${.2 + R() * .6})`, R() * 1024, 256 + R() * 256, 2 + R() * 7);
    x.fillStyle = '#9c998e'; x.fillRect(0, 512, 1024, 256);
    for (let py = 512; py < 768; py += 64) for (let px = (py / 64 % 2) * 32; px < 1056; px += 64) { x.save(); x.translate(px, py + 32); x.rotate(Math.PI / 4); x.fillStyle = '#4a4a38'; x.fillRect(-18, -18, 36, 36); for (let i = 0; i < 26; i++) dot(`rgb(${50 + R() * 50 | 0},${72 + R() * 50 | 0},${30 + R() * 20 | 0})`, (R() - .5) * 30, (R() - .5) * 30, 3 + R() * 4); x.restore(); }
    for (let i = 0; i < 3000; i++) { x.fillStyle = `rgba(50,46,38,${R() * .3})`; x.fillRect(R() * 1024, 512 + R() * 256, 3, 3 + R() * 9); }
    x.fillStyle = '#eca414'; x.fillRect(0, 768, 128, 128); x.fillStyle = '#141414'; x.beginPath(); x.moveTo(26, 778); x.lineTo(66, 778); x.lineTo(112, 832); x.lineTo(66, 886); x.lineTo(26, 886); x.lineTo(72, 832); x.fill(); x.strokeStyle = '#1b1b1b'; x.lineWidth = 4; x.strokeRect(3, 771, 122, 122);
    ['前有跨越雙黃線取締', '連續彎道請減速慢行', '注意落石禁止停車'].forEach((t, i) => { const px = 128 + i * 128; x.fillStyle = '#e8a812'; x.fillRect(px, 768, 128, 256); x.strokeStyle = '#1b1b1b'; x.lineWidth = 4; x.strokeRect(px + 4, 772, 120, 248); x.fillStyle = '#161616'; x.textAlign = 'center'; x.textBaseline = 'middle'; const n = Math.ceil(t.length / 2); x.font = `900 ${Math.min(46, 232 / n)}px ${FONT}`; [...t].forEach((q, k) => x.fillText(q, px + (k < n ? 92 : 38), 784 + (k % n + .5) * 232 / n)); });
    x.fillStyle = '#fff'; x.fillRect(512, 768, 128, 128);
  });
}
const WHITE = [.545, .15, .59, .19], CHEV = [.002, .127, .123, .248], VSIGN = k => [.127 + k * .125, .002, .248 + k * .125, .248];

const push3 = (a, x, y, z) => a.push(x, y, z);
class Bag {
  constructor() { this.p = []; this.n = []; this.u = []; this.c = []; this.i = []; this.parts = []; }
  quad(a, b, c, d, uv, n, ca, cb = ca) { const k = this.p.length / 3; push3(this.p, ...a); push3(this.p, ...b); push3(this.p, ...c); push3(this.p, ...d); for (let j = 0; j < 4; j++) push3(this.n, ...n); this.u.push(uv[0], uv[1], uv[2], uv[1], uv[2], uv[3], uv[0], uv[3]); push3(this.c, ...ca); push3(this.c, ...ca); push3(this.c, ...cb); push3(this.c, ...cb); this.i.push(k, k + 1, k + 2, k, k + 2, k + 3); }
  add(t, x, y, z, ux, uz, sx, sy, r, g, b) {
    const k = this.p.length / 3, p = t.p, n = t.n, c = t.c; this.parts.push(k);
    for (let j = 0; j < p.length; j += 3) { const lx = p[j] * sx, lz = p[j + 2] * sx; this.p.push(x + lx * ux - lz * uz, y + p[j + 1] * sy, z + lx * uz + lz * ux); this.n.push(n[j] * ux - n[j + 2] * uz, n[j + 1], n[j] * uz + n[j + 2] * ux); this.c.push(c[j] * r, c[j + 1] * g, c[j + 2] * b); }
    for (const v of t.u) this.u.push(v); for (const v of t.i) this.i.push(k + v);
  }
  mesh(mat) {
    if (!this.i.length) return null; const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.userData.parts = this.parts; g.setIndex(this.i); g.computeBoundingSphere();
    const m = new THREE.Mesh(g, mat); m.matrixAutoUpdate = false; return m;
  }
}

function templates() {
  const R = rng(5);
  const norm = (x, y, z) => { const l = Math.hypot(x, y, z) || 1; return [x / l, y / l, z / l]; };
  const card = (t, c, uvCell, ax, ay, hw, hh, n, lo, hi) => { const u = cellUV(uvCell), [cx, cy, cz] = c; t.quad([cx - ax[0] * hw - ay[0] * hh, cy - ax[1] * hw - ay[1] * hh, cz - ax[2] * hw - ay[2] * hh], [cx + ax[0] * hw - ay[0] * hh, cy + ax[1] * hw - ay[1] * hh, cz + ax[2] * hw - ay[2] * hh], [cx + ax[0] * hw + ay[0] * hh, cy + ax[1] * hw + ay[1] * hh, cz + ax[2] * hw + ay[2] * hh], [cx - ax[0] * hw + ay[0] * hh, cy - ax[1] * hw + ay[1] * hh, cz - ax[2] * hw + ay[2] * hh], u, n, [lo, lo, lo], [hi, hi, hi]); };
  const clump = (t, c, r, cell, k = 3, lo = .62, hi = 1.12, centre = c) => { const a0 = R() * TAU; for (let i = 0; i < k; i++) { const a = a0 + i * Math.PI / k + R() * .3, tilt = (R() - .5) * .8, ax = [Math.cos(a), 0, Math.sin(a)], ay = norm(-Math.sin(a) * Math.sin(tilt), Math.cos(tilt), Math.cos(a) * Math.sin(tilt)); card(t, c, cell, ax, ay, r, r * .9, norm(c[0] - centre[0] + Math.sin(a) * .2, c[1] - centre[1] + r * .9, c[2] - centre[2]), lo, hi); } if (k > 2) { const a = R() * TAU; card(t, [c[0], c[1] + r * .15, c[2]], cell, [Math.cos(a), 0, Math.sin(a)], norm(-Math.sin(a), C?.CAP ?? .35, Math.cos(a)), r * .95, r * .95, [0, 1, 0], hi * .9, hi); } };
  const stem = (t, a, b, r0, r1, col = 1) => { const u = cellUV(10), d = norm(b[0] - a[0], b[1] - a[1], b[2] - a[2]); for (const [ox, oz] of [[1, 0], [-.5, .87], [-.5, -.87]].map(([p, q]) => [p, q])) { const sx = -oz, sz = ox; t.quad([a[0] + (ox - sx * .87) * r0, a[1], a[2] + (oz - sz * .87) * r0], [a[0] + (ox + sx * .87) * r0, a[1], a[2] + (oz + sz * .87) * r0], [b[0] + (ox + sx * .87) * r1, b[1], b[2] + (oz + sz * .87) * r1], [b[0] + (ox - sx * .87) * r1, b[1], b[2] + (oz - sz * .87) * r1], u, norm(ox, .3 + 0 * d[0], oz), [col * .8, col * .8, col * .8], [col, col, col]); } };
  const frond = (t, base, a, len, wid, rise, droop, cell, lo = .7, hi = 1.1, segs = 2) => {
    const u = cellUV(cell), dx = Math.cos(a), dz = Math.sin(a), pt = f => [base[0] + dx * len * f, base[1] + len * (rise * f - droop * f * f), base[2] + dz * len * f];
    for (let i = 0; i < segs; i++) { const f0 = i / segs, f1 = (i + 1) / segs, p = pt(f0), q = pt(f1), w = wid / 2, k = t.p.length / 3, u0 = lerp(u[0], u[2], f0), u1 = lerp(u[0], u[2], f1); t.p.push(p[0] + dz * w, p[1] - w * .25, p[2] - dx * w, q[0] + dz * w, q[1] - w * .25, q[2] - dx * w, q[0], q[1], q[2], p[0], p[1], p[2], p[0] - dz * w, p[1] - w * .25, p[2] + dx * w, q[0] - dz * w, q[1] - w * .25, q[2] + dx * w); const n = norm(dx * (droop * (f0 + f1) - rise) * .6, 1, dz * (droop * (f0 + f1) - rise) * .6); for (let j = 0; j < 6; j++) t.n.push(...n); const um = (u[1] + u[3]) / 2; t.u.push(u0, u[1], u1, u[1], u1, um, u0, um, u0, u[3], u1, u[3]); const c0 = lerp(lo, hi, f0), c1 = lerp(lo, hi, f1); for (const c of [c0, c1, c1, c0, c0, c1]) t.c.push(c, c, c); t.i.push(k, k + 1, k + 2, k, k + 2, k + 3, k + 3, k + 2, k + 5, k + 3, k + 5, k + 4); }
  };
  const upright = (t, cell, w, h, k, lo = .6, hi = 1.15, lean = 0, y0 = 0) => { const a0 = R() * TAU; for (let i = 0; i < k; i++) { const a = a0 + i * Math.PI / k, ax = [Math.cos(a), 0, Math.sin(a)], ay = norm(lean, 1, 0); card(t, [ay[0] * h / 2, y0 + h / 2 * ay[1], 0], cell, ax, ay, w / 2, h / 2, norm(-Math.sin(a) * .3, 1, Math.cos(a) * .3), lo, hi); } };
  const make = f => [0, 1, 2].map(v => { const t = new Bag(); f(t, v); return t; });
  return {
    tree: make((t, v) => { const H = 8.5 + v * 1.6, lean = 1.1 + v * .5, top = [lean, H * .7, 0]; stem(t, [0, -1.5, 0], top, .34, .17); const c = [lean + .5, H * .76, 0]; for (let i = 0; i < 7; i++) { const a = i / 6 * TAU + R(), r = i === 6 ? 0 : 1.9 + R() * .9, p = [c[0] + Math.cos(a) * r, c[1] + (R() - .45) * 2.4 + (i === 6 ? 1.5 : 0), Math.sin(a) * r]; clump(t, p, 1.55 + R() * .55, i % 3 ? 0 : 1, 2, .55, 1.14, [c[0], c[1] - 1.2, 0]); stem(t, [top[0] * .8, top[1] * .8, 0], p, .13, .06); } clump(t, [lean * .4, H * .36, .3], 1.35, 0, 2, .45, .8); clump(t, [-.3, H * .22, -.4], 1.1, 13, 2, .6, .95); clump(t, [lean * .8, H * .56, -.2], 1.8, 0, 3, .65, 1); }),
    canopy: make((t, v) => { const H = 7.2 + v * .7, reach = 3.4 + v * .7; stem(t, [0, -1.5, 0], [.7, H * .55, 0], .3, .22); stem(t, [.7, H * .55, 0], [reach, H + .3, .3], .22, .09); stem(t, [.7, H * .55, 0], [1.2, H + 1.4, -.9], .2, .09); for (const [p, r] of [[[reach, H + .5, .2], 1.9], [[reach * .55, H + 1.4, -1.3], 2], [[.6, H + 1.9, .6], 2.2], [[reach * .7, H, 1.7], 1.6], [[-.5, H * .72, -.3], 2], [[0, H * .36, .2], 1.3]]) clump(t, p, r, v === 1 ? 1 : 0, 2, .5, 1.1, [1, H - 1.5, 0]); }),
    tall: make((t, v) => { const H = 11 + v * 1.8; stem(t, [0, -2.5, 0], [.4, H * .5, .1], .34, .22); stem(t, [.4, H * .5, .1], [.2, H * .93, -.2], .2, .06); for (let i = 0; i < 9; i++) { const f = .48 + i * .062, a = i * 2.4 + v, r = (1 - f) * 4.6 + .5, p = [.3 + Math.cos(a) * r, H * f + R() * .7, Math.sin(a) * r]; stem(t, [.35, H * f - .7, 0], p, .055, .02); clump(t, p, 1.3 + R() * .6, i % 2 ? 1 : 0, 2, .6, 1.2, [p[0], p[1] - 1, p[2]]); } clump(t, [.2, H, -.2], 1.2, 1, 3, .7, 1.2); }),
    shrub: make((t, v) => { clump(t, [0, .8, 0], 1.15, v === 2 ? 1 : 13, 3, .5, 1.1, [0, -.4, 0]); clump(t, [.6, 1.3, .5], .8, 13, 2, .6, 1.2, [0, 0, 0]); }),
    low: make((t, v) => { upright(t, 14, 2.4 + v * .3, 1.2 + v * .25, 3, .55, 1.15); }),
    grass: make((t, v) => { upright(t, 3, 2 + v * .35, 2.3 + v * .35, 3, .55, 1.15, .22 + v * .1); }),
    fern: make((t, v) => { for (let i = 0; i < 7; i++) frond(t, [0, .35, 0], i / 7 * TAU + v + R() * .4, 1.3 + R() * .7, .75, .95 + R() * .3, .95, 2, .5, 1.1); }),
    treefern: make((t, v) => { const H = 3.6 + v * 1.1; stem(t, [0, -1, 0], [.3, H, 0], .24, .17, .85); for (let i = 0; i < 10; i++) frond(t, [.3, H, 0], i / 10 * TAU + v + R() * .3, 2.5 + R() * .7, 1.15, .6 + R() * .3, .85, 2, .62, 1.18); }),
    banana: make((t, v) => { stem(t, [0, -.3, 0], [.1, 2 + v * .3, 0], .13, .08, 1.3); for (let i = 0; i < 8; i++) frond(t, [.1, 1.9 + v * .3 + R() * .4, 0], i / 8 * TAU + R() * .5, 1.9 + R() * .7, .9, 1.25 - i * .09, .85 + R() * .2, 4, .75, 1.2); }),
    bamboo: make((t, v) => { const Q = rng(331 + v); for (let i = 0; i < 7; i++) { const a = i * 2.4 + v, dx = Math.cos(a), dz = Math.sin(a), lean = 1.2 + R() * 2.2, H = 6.5 + R() * 3, b = [dx * .6, -.3, dz * .6], m = [b[0] + dx * lean * .3, H * .62, b[2] + dz * lean * .3], e = [b[0] + dx * lean, H * .94, b[2] + dz * lean], tip = [b[0] + dx * (lean * 1.5 + .5), H * .86, b[2] + dz * (lean * 1.5 + .5)]; stem(t, b, m, .08, .06, 1.25); stem(t, m, e, .06, .035, 1.25); stem(t, e, tip, .035, .015, 1.25); for (let k = 0; k < 6; k++) { const u = k / 5, p = u < .5 ? [lerp(m[0], e[0], u * 2), lerp(m[1], e[1], u * 2), lerp(m[2], e[2], u * 2)] : [lerp(e[0], tip[0], u * 2 - 1), lerp(e[1], tip[1], u * 2 - 1), lerp(e[2], tip[2], u * 2 - 1)], g = a + 1.57 + (Q() - .5) * 2.2; card(t, [p[0] + (Q() - .5) * .7, p[1] - .15 - Q() * .6, p[2] + (Q() - .5) * .7], 5, [Math.cos(g), 0, Math.sin(g)], norm(dx * .5, 1, dz * .5), .55 + Q() * .3, .75 + Q() * .45, norm(dx * .4, 1, dz * .4), .7, 1.16); } clump(t, [m[0] * .5, H * .3, m[2] * .5], 1.2, 5, 2, .65, 1, [0, 0, 0]); } }),
    coconut: make((t, v) => { const H = 8 + v * 1.3, lean = 1 + v * .6; let p = [0, -.4, 0]; for (let i = 1; i <= 3; i++) { const q = [lean * (i / 3) ** 2, H * i / 3, 0]; stem(t, p, q, .27 - i * .03, .24 - i * .03, 1.25); p = q; } for (let i = 0; i < 12; i++) frond(t, [lean, H, 0], i / 12 * TAU + R() * .35, 3.4 + R() * .8, 1.7, .9 - (i % 3) * .42, .95, 6, .7, 1.15, 3); clump(t, [lean, H - .15, 0], .45, 10, 2, .5, .8); }),
    betel: make((t, v) => { const H = 8.5 + v * 1.4; stem(t, [0, -1, 0], [0, H, 0], .16, .12, 1.45); stem(t, [0, H, 0], [0, H + 1.1, 0], .1, .06, 1); card(t, [0, H + .5, 0], 4, [0, 1, 0], [0, 0, 1], .6, .09, [0, 1, 0], .9, 1); for (let i = 0; i < 8; i++) frond(t, [0, H + 1.05, 0], i / 8 * TAU + R() * .4, 1.9 + R() * .4, 1.1, 1 - (i % 3) * .35, .85, 6, .75, 1.2, 2); }),
    pandanus: make((t, v) => { const H = 1.3 + v * .45; for (let i = 0; i < 3; i++) { const a = i * 2.1 + v; stem(t, [Math.cos(a) * .7, -.3, Math.sin(a) * .7], [0, H * .6, 0], .07, .09, 1.2); } stem(t, [0, H * .5, 0], [.2, H + .5, .1], .12, .09, 1.2); for (const [p, r] of [[[.2, H + 1, .1], 1.25], [[-.9, H + .3, .7], .95], [[.8, H + .2, -.9], .9]]) { stem(t, [0, H * .7, 0], [p[0], p[1] - .3, p[2]], .08, .06, 1.2); clump(t, p, r, 7, 3, .65, 1.15, [p[0], p[1] - 1.5, p[2]]); } }),
    casuarina: make((t, v) => { const H = 10 + v * 1.6; stem(t, [0, -.5, 0], [.15, H * .8, 0], .22, .06); upright(t, 8, 3.8, H * .7, 3, .6, 1.1, 0, H * .32); for (let i = 0; i < 4; i++) { const f = .42 + i * .13, a = i * 2.4 + v; clump(t, [Math.cos(a) * 1.1, H * f, Math.sin(a) * 1.1], .9, 8, 2, .65, 1.05, [0, H * f - 1.4, 0]); } }),
    hibiscus: make((t, v) => { for (let i = 0; i < 3; i++) { const a = i * 2.2 + v; stem(t, [0, -.3, 0], [Math.cos(a) * 1.2, 2.4, Math.sin(a) * 1.2], .12, .05); clump(t, [Math.cos(a) * 1.6, 2.7 + R(), Math.sin(a) * 1.6], 1.6, 1, 2, .55, 1.15, [0, 1, 0]); } clump(t, [0, 3.5, 0], 1.8, 1, 3, .6, 1.15, [0, 1.5, 0]); }),
    dead: make((t, v) => { upright(t, 15, 3.6 + v, 4 + v, 2, .8, 1.1); }),
    vine: make((t, v) => { card(t, [0, -1.1 - v * .2, 0], 11, [0, 0, 1], [0, 1, 0], 1.5, 1.2 + v * .2, norm(1, .7, 0), .75, 1.1); }),
    rock: make((t, v) => { const P = []; for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + R(); P.push([Math.cos(a) * (.6 + R() * .5), 0, Math.sin(a) * (.6 + R() * .5)]); } const top = [(R() - .5) * .3, .6 + R() * .4, (R() - .5) * .3], u = cellUV(12); for (let i = 0; i < 4; i++) { const a = P[i], b = P[(i + 1) % 4]; t.quad([a[0], -.3, a[2]], [b[0], -.3, b[2]], [lerp(b[0], top[0], .6), top[1], lerp(b[2], top[2], .6)], [lerp(a[0], top[0], .6), top[1], lerp(a[2], top[2], .6)], u, norm(a[0] + b[0], .9, a[2] + b[2]), [.8, .8, .8], [1.15, 1.15, 1.15]); } t.quad(...[0, 1, 2, 3].map(i => [lerp(P[i][0], top[0], .6), top[1], lerp(P[i][2], top[2], .6)]), u, [0, 1, 0], [1.2, 1.2, 1.2]); }),
    far: make((t, v) => { const w = 6.4 + v, h = 7 + v * .8; stem(t, [0, -1.5, 0], [0, h * .55, 0], .34, .2); upright(t, 9, w, h, 2, .78, 1.12); }),
    mound: make((t, v) => { const Q = rng(211 + v); for (let i = 0; i < 6; i++) { const a = i * 1.57 + Q(), r = i < 2 ? .3 : 1.9 + v * .2, b = i * 1.05 + Q(), y = i < 2 ? .5 + i * .9 : -.1 + Q() * .5; card(t, [Math.cos(a) * r, y, Math.sin(a) * r], 13, [Math.cos(b), 0, Math.sin(b)], [0, 1, 0], 1.8 + v * .15, 1.55 + v * .15, norm(-Math.sin(b) * .3, 1, Math.cos(b) * .3), .76, 1.14); } }),
    crown: make((t, v) => { upright(t, v === 1 ? 1 : 13, 2.5, 2, 2, .66, 1.1, 0, -.75); const a = R() * TAU, c = Math.cos(a), s = Math.sin(a); card(t, [0, .5, 0], v === 2 ? 0 : 13, [c, 0, s], norm(-s, C?.CAP ?? .42, c), 1.2, 1.15, [0, 1, 0], 1.02, 1.12); }),
    farpalm: make((t, v) => { const H = 9 + v; stem(t, [0, -1, 0], [.6, H, 0], .24, .16, 1.3); upright(t, 7, 5.6, 4.4, 2, .8, 1.1, .1, H - 2); }),
    farlow: make((t, v) => { upright(t, 14, 4.4, 1.8 + v * .3, 2, .6, 1.1); }),
  };
}

const FAR = { tree: 'far', canopy: 'far', tall: 'far', casuarina: 'far', hibiscus: 'far', bamboo: 'far', coconut: 'farpalm', betel: 'farpalm', treefern: 'farpalm', banana: 'mound', shrub: 'mound', pandanus: 'mound', grass: 'farlow' };

const PALE = new THREE.Color('#e6e2b8');
const foliageMat = tex => {
  const m = new THREE.MeshLambertMaterial({ map: tex, vertexColors: true, side: THREE.DoubleSide, alphaTest: .42, emissive: '#5c7a38', emissiveMap: tex });
  if (CENTRAL) m.color.setRGB(.66, .72, .7), m.emissive.set('#34482c');
  m.onBeforeCompile = s => { leafShade(s); s.vertexShader = 'varying vec3 kLeaf;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
  float kSeed = 0.;
  #ifdef USE_INSTANCING
  kSeed = fract(instanceMatrix[3].x * .137 + instanceMatrix[3].z * .071);
  #endif
  kLeaf = vec3(kSeed, position.y, 0.);`); s.fragmentShader = 'varying vec3 kLeaf;\n' + s.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance *= (.62 + .3 * smoothstep(0., 3.5, kLeaf.y)) * (.65 + .75 * clamp(kLeaf.x, 0., 1.));\n #if NUM_DIR_LIGHTS > 0\n totalEmissiveRadiance += diffuseColor.rgb * directionalLights[0].color * .11 * pow(max(dot(normalize(-vViewPosition), directionalLights[0].direction), 0.), 3.);\n #endif\n').replace('#include <color_fragment>', '#include <color_fragment>\n diffuseColor.rgb *= mix(vec3(.8, .88, .84), vec3(1.14, 1.06, .84), kLeaf.x) * (.92 + .34 * smoothstep(0., 3.5, kLeaf.y));').replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;').replace('#include <alphatest_fragment>', 'diffuseColor.a *= 1. + .28 * clamp(log2(max(fwidth(vMapUv.x), fwidth(vMapUv.y)) * 1024.), 0., 4.);\n#include <alphatest_fragment>'); };
  return m;
};
function rockTex() {
  const R = rng(53), S = 1024, layer = draw => { const c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d', { willReadFrequently: true }); draw(x); return x; };
  const wrap = (x, px, py, r, f) => { for (const ox of [-S, 0, S]) for (const oy of [-S, 0, S]) if (px + ox + r > 0 && px + ox - r < S && py + oy + r > 0 && py + oy - r < S) { x.save(); x.translate(px + ox, py + oy); f(); x.restore(); } };
  const grey = (v, a = 1) => `rgba(${v | 0},${v | 0},${v | 0},${a})`;
  const rock = layer(x => {
    x.fillStyle = grey(128); x.fillRect(0, 0, S, S);
    for (const [n, lo, hi, spread, a] of [[260, 40, 190, 70, .55], [1100, 28, 70, 40, .5], [2600, 12, 26, 30, .45]]) for (let i = 0; i < n; i++) {
      const px = R() * S, py = R() * S, r = lo + R() * (hi - lo) * .5, rot = -.55 + (R() - .5) * .7, pts = Array.from({ length: 5 }, (_, k) => { const g = k / 5 * TAU + R() * .9, q = r * (.5 + R() * .8); return [Math.cos(g) * q * 1.5, Math.sin(g) * q * .7]; }), v = 128 + (R() - .5) * spread * 2;
      wrap(x, px, py, r * 2.2, () => { x.rotate(rot); x.fillStyle = grey(v, a); x.beginPath(); pts.forEach(([u, w], k) => k ? x.lineTo(u, w) : x.moveTo(u, w)); x.fill(); x.strokeStyle = grey(235, a * .5); x.lineWidth = 2; x.beginPath(); x.moveTo(...pts[3]); x.lineTo(...pts[4]); x.lineTo(...pts[0]); x.stroke(); x.strokeStyle = grey(20, a * .7); x.beginPath(); x.moveTo(...pts[0]); x.lineTo(...pts[1]); x.lineTo(...pts[2]); x.stroke(); });
    }
    for (let i = 0; i < 150; i++) { const steep = R() < .55; let a = steep ? 1.15 + (R() - .5) * .5 : -.5 + (R() - .5) * .4, u = 0, w = 0; const path = [[0, 0]]; for (let k = 3 + R() * 9; k > 0; k--) { a += (R() - .5) * .9; u += Math.cos(a) * (10 + R() * 22); w += Math.sin(a) * (10 + R() * 22); path.push([u, w]); } const lw = 1 + R() * R() * 5, al = .5 + R() * .45; wrap(x, R() * S, R() * S, 260, () => { x.strokeStyle = grey(32, al * .8); x.lineWidth = lw; x.beginPath(); path.forEach(([u, w], k) => k ? x.lineTo(u, w) : x.moveTo(u, w)); x.stroke(); }); }
    for (let i = 0; i < 26000; i++) { x.fillStyle = grey(R() < .5 ? 20 : 240, .12 + R() * .3); x.fillRect(R() * S, R() * S, 2 + R() * 3, 2 + R() * 3); }
  });
  const leaves = layer(x => {
    x.fillStyle = grey(70); x.fillRect(0, 0, S, S);
    for (let i = 0; i < 900; i++) { const px = R() * S, py = R() * S, r = 14 + R() * 30, v = 60 + R() * 130, list = Array.from({ length: 22 }, () => [(R() - .5) * r * 2, (R() - .5) * r * 1.5, R() * TAU, 6 + R() * 6]); wrap(x, px, py, r * 1.6, () => { x.fillStyle = grey(22, .55); x.beginPath(); x.ellipse(3, r * .5, r, r * .6, 0, 0, TAU); x.fill(); for (const [u, w, a, l] of list) { x.fillStyle = grey(v - w / r * 55 + (R() - .5) * 40); x.beginPath(); x.ellipse(u, w, l, l * .45, a, 0, TAU); x.fill(); } }); }
  });
  const d = rock.getImageData(0, 0, S, S), g = leaves.getImageData(0, 0, S, S).data; for (let i = 0; i < d.data.length; i += 4) d.data[i + 1] = g[i];
  rock.putImageData(d, 0, 0); const t = new THREE.CanvasTexture(rock.canvas); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t;
}

export const cliffMat = () => {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .95, side: THREE.DoubleSide, envMapIntensity: .7 }), uRock = { value: rockTex() };
  m.onBeforeCompile = s => {
    s.uniforms.uRock = uRock;
    s.vertexShader = 'varying vec2 vRk;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n vRk = uv;');
    s.fragmentShader = `varying vec2 vRk; uniform sampler2D uRock;
float kh(vec2 p){ p = fract(p * vec2(.1031, .1173)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
float kn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(kh(i), kh(i + vec2(1, 0)), f.x), mix(kh(i + vec2(0, 1)), kh(i + 1.), f.x), f.y); }
` + s.fragmentShader.replace('#include <color_fragment>', `
{ vec2 p = vRk, q = vec2(p.x * .83 - p.y * .56, p.x * .56 + p.y * .83);
  float big = texture2D(uRock, p / 29.).r, block = texture2D(uRock, q / 9.3 + .31).r, grain = texture2D(uRock, p / 2.9 + .57).r;
  float patchy = kn(p / 8.) * .65 + kn(p / 2.7 + 9.) * .35;
  float l = vColor.r;
  vec3 warm = mix(vec3(.13, .11, .08), vec3(.52, .53, .51), l * l);
  float tone = .76 + (big - .5) * 1.1 + (block - .5) * 1.7 + (grain - .5) * 1.1 + (patchy - .5) * .8;
  float bed = smoothstep(.55, .75, kn(vec2((p.x * .5 + p.y) / .9, (p.x - p.y * .5) / 7.) + block * .7));
  vec3 c = warm * max(.07, tone) * (1.12 - .38 * bed);
  c = mix(c, vec3(.3, .25, .16) * (.35 + 1.3 * block), smoothstep(.56, .78, kn(p / 13. + 31.)) * .5);
  float streak = smoothstep(.5, .78, kn(vec2(p.x / 1.3 + kn(p / 5.), p.y / 19.)));
  c *= 1. - .4 * streak * smoothstep(.3, .7, kn(p / vec2(11., 17.) + 4.));
  float rust = smoothstep(.6, .8, kn(vec2(p.x / 2.6, p.y / 9. + p.x / 23.) + 9.)) * smoothstep(.45, .7, kn(p / 14. + 3.));
  c = mix(c, vec3(.23, .12, .05) * (.25 + 1.5 * grain), rust * .7);
  float scar = clamp(-vColor.g * 1.5, 0., 1.);
  if (scar > 0.) c = mix(c, vec3(.62, .54, .42) * max(.3, 1. + (texture2D(uRock, p / 5.1).r - .5) * 2.4 + (grain - .5) * 1.2), smoothstep(0., .5, scar + (patchy - .5)));
  float leaf = texture2D(uRock, p / 6.7).g, sprig = texture2D(uRock, q / 17. + .43).g;
  float vb = vColor.b + ${C ? '.55' : '0.'} * step(.05, vColor.b);
  float moss = smoothstep(.55, .75, kn(vec2(p.x / 3.1, p.y / 5.) + 3.) * .6 + block * .4) * smoothstep(.3, .9, vColor.b + .25);
  c = mix(c, vec3(.07, .1, .025) * (.2 + 2. * grain), moss * .6 * (1. - scar));
  float veg = smoothstep(.62 - vb * .34, .7 - vb * .34, (kn(vec2(p.x / 6., p.y / 3.2)) * .65 + kn(p / 1.9) * .35) * .7 + leaf * .45 - .08) * (1. - scar);
  vec3 green = mix(vec3(.01, .024, .004), vec3(.17, .26, .06), clamp(leaf * .75 + sprig * .55 - .2, 0., 1.));
  c = mix(c, green, veg);
  vec2 g = vec2(p.x + p.y * .58, p.x - p.y * .58) / .34, gw = fwidth(g), ln = smoothstep(vec2(.43), vec2(.49), abs(fract(g) - .5));
  float net = max(ln.x, ln.y) * (1. - smoothstep(.12, .5, max(gw.x, gw.y))) + .14 * smoothstep(.12, .5, max(gw.x, gw.y));
  float cable = smoothstep(.05, .02, abs(fract(p.x / 4.) - .5));
  c = mix(c, vec3(.15, .17, .15), clamp(vColor.g, 0., 1.) * clamp(net * .6 + cable * .45, 0., 1.));
  diffuseColor.rgb = c; }`);
  };
  return m;
};
const shadeTex = () => { const t = canvas(512, 1024, (x, w, h) => { const R = rng(91); x.fillStyle = '#d2d6de'; x.fillRect(0, 0, w, h); for (let i = 0; i < 2600; i++) { const px = R() * w, py = R() * h, edge = Math.min(px, w - px) / (w / 2), r = 2 + R() * R() * 17 * (.4 + edge); if (R() > .1 + edge * .5 + .4 * noise(px / 70, py / 70)) continue; const g = x.createRadialGradient(px, py, 0, px, py, r); g.addColorStop(0, 'rgba(255,252,240,.95)'); g.addColorStop(.6, 'rgba(255,252,240,.6)'); g.addColorStop(1, 'rgba(255,252,240,0)'); x.fillStyle = g; for (const oy of [-h, 0, h]) { x.beginPath(); x.ellipse(px, py + oy, r, r * (.35 + (i % 7) / 12), i * 2.4, 0, TAU); x.fill(); } } for (let i = 0; i < 260; i++) { x.fillStyle = `rgba(255,255,255,${R() * .25})`; const py = R() * h; x.fillRect(R() * w, py, 20 + R() * 90, 10 + R() * 40); } }); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; };

const DENSE = { beiyi: 1, pinglin: .35, nineturns: 1, suao: 1, nanao: 1, qingshui: .5, baqi: 1, shiti: .9, changbin: .7, sanxian: .8, dulan: .7, taimali: .75, dawu: 1, nanhui: 1, lanyang: 0, xindian: 0, hualien: .25 };
const OVER = { beiyi: .9, baqi: .55, shiti: .15, suao: .25, nanao: .25, nanhui: .15, nineturns: 0, dulan: .12, sanxian: .08 };
const MIX = {
  beiyi: { front: ['canopy', 'canopy', 'tree', 'treefern', 'treefern', 'bamboo', 'banana', 'shrub', 'shrub'], back: ['tree', 'tree', 'tree', 'bamboo', 'treefern', 'mound'], low: ['fern', 'fern', 'low', 'low', 'grass', 'shrub'] },
  pinglin: { front: ['tree', 'bamboo', 'banana', 'shrub'], back: ['tree', 'tree', 'bamboo'], low: ['low', 'low', 'grass', 'shrub'] },
  nineturns: { front: ['tree', 'tree', 'canopy', 'shrub', 'treefern'], back: ['tree', 'tree', 'mound'], low: ['grass', 'low', 'low', 'shrub', 'fern'] },
  suao: { front: ['tree', 'canopy', 'shrub', 'shrub', 'banana', 'treefern'], back: ['tree', 'mound', 'mound'], low: ['low', 'low', 'grass', 'fern', 'shrub'] },
  nanao: { front: ['tree', 'canopy', 'shrub', 'hibiscus', 'banana'], back: ['tree', 'mound', 'mound'], low: ['low', 'grass', 'grass', 'fern', 'shrub'] },
  qingshui: { front: ['shrub', 'shrub', 'pandanus', 'tree'], back: ['mound', 'shrub', 'tree'], low: ['low', 'grass', 'fern'] },
  baqi: { front: ['canopy', 'tree', 'hibiscus', 'shrub', 'pandanus', 'dead'], back: ['tree', 'mound', 'mound', 'hibiscus'], low: ['grass', 'grass', 'low', 'fern', 'shrub'] },
  shiti: { front: ['hibiscus', 'shrub', 'pandanus', 'tree'], back: ['mound', 'mound', 'tree'], low: ['grass', 'low', 'low', 'shrub'] },
  changbin: { front: ['hibiscus', 'shrub', 'tree', 'betel', 'banana'], back: ['mound', 'mound', 'tree', 'coconut'], low: ['grass', 'low', 'grass', 'shrub'] },
  sanxian: { front: ['hibiscus', 'shrub', 'tree', 'casuarina', 'coconut', 'betel'], back: ['mound', 'mound', 'tree', 'betel'], low: ['grass', 'grass', 'low', 'shrub'] },
  dulan: { front: ['coconut', 'betel', 'betel', 'tree', 'hibiscus', 'banana'], back: ['mound', 'tree', 'betel', 'coconut'], low: ['grass', 'low', 'shrub'] },
  taimali: { front: ['coconut', 'betel', 'tree', 'shrub', 'banana'], back: ['mound', 'mound', 'betel', 'tree'], low: ['low', 'grass', 'shrub'] },
  dawu: { front: ['tree', 'tree', 'shrub', 'hibiscus', 'banana'], back: ['tree', 'mound', 'mound'], low: ['low', 'grass', 'shrub', 'fern'] },
  nanhui: { front: ['tree', 'tree', 'shrub', 'bamboo', 'treefern'], back: ['tree', 'mound', 'mound', 'tree'], low: ['low', 'grass', 'fern', 'shrub'] },
  hualien: { front: ['tree', 'betel', 'shrub'], back: ['tree', 'mound'], low: ['low', 'grass'] },
};
const SEAWARD = { baqi: ['grass', 'grass', 'grass', 'pandanus', 'shrub', 'dead', 'hibiscus'], shiti: ['grass', 'grass', 'pandanus', 'pandanus', 'shrub'], changbin: ['grass', 'grass', 'pandanus', 'coconut', 'shrub'], sanxian: ['grass', 'pandanus', 'casuarina', 'casuarina', 'shrub', 'grass'], dulan: ['coconut', 'betel', 'grass', 'shrub', 'casuarina'], taimali: ['coconut', 'grass', 'shrub', 'betel', 'grass'], dawu: ['grass'], suao: ['shrub', 'grass', 'tree', 'low'], nanao: ['shrub', 'tree', 'tree', 'grass'], qingshui: ['shrub', 'grass'], hualien: ['grass', 'shrub'] };
const RAD = { shrub: 2.1, hibiscus: 1.9, grass: 1.3, low: 1.25, fern: 1.9, pandanus: 2.2, banana: 2.1, mound: 3.6, far: 3.4, casuarina: 1.6, tree: 1, dead: 2 };
const HIGH = { tree: 11, canopy: 10, treefern: 6, bamboo: 9, coconut: 12, betel: 11, casuarina: 13, hibiscus: 5, banana: 4, pandanus: 3.6, mound: 3.2, far: 8.5, shrub: 2.2, dead: 5 };
Object.assign(DENSE, C?.DENSE); Object.assign(OVER, C?.OVER); Object.assign(MIX, C?.MIX);
const SCARS = [99200, 118400, 155300, 159760, 162235, 163700];
const TALL = new Set(['tree', 'canopy', 'tall', 'casuarina', 'hibiscus', 'bamboo', 'coconut', 'betel', 'treefern', 'far']);

export default function (world) {
  const T = world.T, tpl = templates(), tex = atlas(), leafM = foliageMat(tex), vineM = foliageMat(tex), hard = hardAtlas(); hard.wrapS = THREE.RepeatWrapping;
  const hardM = new THREE.MeshStandardMaterial({ map: hard, vertexColors: true, roughness: .92, side: THREE.DoubleSide }), rockM = cliffMat(); grime(hardM, .08);
  const shadeM = new THREE.MeshBasicMaterial({ map: shadeTex(), blending: THREE.MultiplyBlending, premultipliedAlpha: true, transparent: true, depthWrite: false, fog: false, vertexColors: true, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6 });
  shadeM.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', 'diffuseColor.rgb = mix(vec3(1.), diffuseColor.rgb, vColor.r);'); };
  const inTown = s => (townAt(s) ?? 'farm') !== 'farm';
  const crownG = tpl.crown.map(b => b.mesh(leafM).geometry);
  const lows = new Map(), lowR = (kind, v, scale) => { const key = kind + v + (scale * 4 | 0); let r = lows.get(key); if (r === undefined) { const p = tpl[kind][v].p, top = 3.8 / ((scale * 4 | 0) / 4 + .1); r = 0; for (let j = 0; j < p.length; j += 3) if (p[j + 1] < top && p[j + 1] > 0) r = Math.max(r, Math.hypot(p[j], p[j + 2])); lows.set(key, r); } return r * scale; };
  const trim = function* (bag, o) { const p = bag.p, hit = new Uint8Array(p.length / 3), keep = []; for (let k = 0; k < hit.length; k++) { if (k % 1200 === 1199) yield; const x = p[k * 3] + o.x, z = p[k * 3 + 2] + o.z; if (world.roadDist(x, z) > -.45) continue; const s = T.near(x, z).s; if (!T.inTunnel(s) && p[k * 3 + 1] + o.y < T.roadY(s) + 3) hit[k] = 1; } const I = bag.i; const mid = (a, b, c = b) => { const at = k => (p[a * 3 + k] + p[b * 3 + k] + p[c * 3 + k] + (c === b ? p[a * 3 + k] - p[c * 3 + k] : 0)) / 3, half = k => (p[a * 3 + k] + p[b * 3 + k]) / 2, q = c === b ? half : at, x = q(0) + o.x, z = q(2) + o.z; if (world.roadDist(x, z) > -.45) return false; const s = T.near(x, z).s; return !T.inTunnel(s) && q(1) + o.y < T.roadY(s) + 3; }; for (let t = 0; t < I.length; t += 3) { if (t % 2400 === 2397) yield; const a = I[t], b = I[t + 1], c = I[t + 2]; if (!hit[a] && !hit[b] && !hit[c] && !mid(a, b) && !mid(b, c) && !mid(c, a) && !mid(a, b, c)) keep.push(a, b, c); } bag.i = keep; };
  const chunks = new Map(), id = s => T.region(s).id, green = /^c-|beiyi|pinglin|nineturns|suao|nanao|baqi|shiti|changbin|sanxian|dawu|nanhui|dulan|taimali/;
  const seaSide = s => { const c = T.coast(s); return (C?.coast || s > 93000) && c.dist < 420 ? c.sign : 0; };

  world.paint.push((w, x, z, h, slope, s) => {
    const r = id(s); if (h < 3.4 || w[3] > 0) { if (r === 'nanhui' && slope < .1 && h > -.4 && h < T.roadY(s) - 7) w[3] = 1; return; }
    if (r === 'qingshui') { const scar = noise(x / 46 + h / 90, z / 46) * .7 + noise(x / 11, h / 40) * .3; if (slope > .65 && scar > .76) { w[3] = -.65; w[2] *= .25; } else { w[3] = slope > 1.2 ? -.25 : 0; w[2] = Math.max(w[2], .95); } return; }
    if (!green.test(r)) return;
    if (r === 'nanhui' && slope < .1 && h < T.roadY(s) - 7) { w[3] = 1; return; }
    const dry = r === 'nanhui' ? smooth(436000, 445000, s) * .7 : 0;
    const scar = /suao|nanao/.test(r) && slope > 1 && noise(x / 38, z / 38 + h / 50) > .7;
    if (scar) return;
    w[3] *= .12 + .5 * dry; w[2] = Math.max(w[2], lerp(1, .45, dry) * (w[0] < .5 && w[1] < .4 ? 1 : .3)); if (dry) w[0] = Math.max(w[0], dry * .35);
  });

  function* build(q) {
    const { s0, s1, at, group } = q, near = new Bag(), hang = new Bag(), far = new Bag(), stuff = new Bag(), detail = [], R = rng(q.i * 2713 + 17), reg = id((s0 + s1) / 2);
    let t = performance.now(); const tick = () => performance.now() - t > 2.8;
    const Y = s => T.roadY(s), W = s => T.width(s), edge = (s, side, e) => side > 0 ? W(s) + e : -e, P = {};
    const solid = s => !T.inTunnel(s) && !T.inShed(s);
    const rise = (s, side, e) => q.ground(s, edge(s, side, e)) - Y(s);
    const wallAt = (s, side) => {
      const own = world.ownWall?.(clamp(s, 0, T.length - 1), side); if (own) return own;
      if (!solid(s) || T.onBridge(s)) return 0; const r = id(s), town = /xindian|pinglin/.test(r) && T.zone(s).b > .7;
      const faced = /suao|nanao|baqi|shiti|sanxian|dulan|dawu/.test(r) && side !== T.coast(s).sign && noise(s / 150, 12.5) > .48;
      const known = s > 158800 && s < 160200; if (town || rise(s, side, 4.6) <= (known ? .5 : faced ? 1.4 : 2.2) || !known && (rise(s, side, 9) <= 4 || noise(s / 140, side * 4.1 + 2) < (faced ? .52 : .46))) return 0; const p = T.pos(s, edge(s, side, 1.9), P); return world.roadDist(p.x, p.z, s) < 1 ? .4 : faced ? clamp(rise(s, side, 4.6) + .5, 1.4, 3.6) : clamp(rise(s, side, 4.6) - .2, .4, 3.6);
    };
    const cliffy = (s, side) => {
      if (!solid(s) || T.onBridge(s) || side === T.coast(s).sign) return 0; const r = id(s);
      if (r === 'qingshui') return s > 164200 ? 0 : noise(s / 130, side * 3) < .72 ? 1 : .45;
      const n = noise(s / 170 + side * 17, 4.2);
      if (r === 'suao' || r === 'nanao') return n > .72 ? smooth(.72, .77, n) : 0;
      if (s > 269600 && s < 271600) return smooth(269600, 269800, s) * (1 - smooth(271400, 271600, s));
      if (r === 'baqi' || r === 'sanxian' || r === 'nanhui') return side > 0 && n > .76 ? smooth(.76, .81, n) * .7 : 0;
      return 0;
    };
    const cliffH = (s, side) => { const k = cliffy(s, side); if (!k) return 0; const up = Math.max(rise(s, side, 14), rise(s, side, 26)), h = clamp(id(s) === 'changbin' && up > 6 ? Math.max(up, 34) : up, 0, 38) * k; const p = T.pos(s, edge(s, side, id(s) === 'changbin' ? 22 : 9), P); return world.roadDist(p.x, p.z, s) < 6 ? 0 : h; };

    const tops = new Map(), rawH = (s, side) => { const k = Math.round(clamp(s, 0, T.length - 1) / 5) * 2 + (side > 0 ? 1 : 0); let v = tops.get(k); if (v === undefined) tops.set(k, v = cliffH(Math.round(clamp(s, 0, T.length - 1) / 5) * 5, side)); return v; };
    const easedH = (s, side) => { let h = cliffH(s, side); for (let d = -30; h >= 4 && d <= 30; d += 5) if (d) h = Math.min(h, rawH(s + d, side) + Math.max(0, Math.abs(d) - 5) * 1.3); return h; };

    const place = (kind, s, side, e, scale, tint, o = {}) => {
      const reach = (RAD[kind] ?? 3) * scale; if (e < 32 && inTown(s)) return false; if (e < reach + 5 && (T.inTunnel(clamp(s - reach, 0, T.length - 1)) || T.inTunnel(clamp(s + reach, 0, T.length - 1)))) return false;
      const d = edge(s, side, e), p = T.pos(clamp(s, 0, T.length - 1), d, P), x = p.x, z = p.z, h = p.h;
      if (world.sightGap?.(x, z) < 1e8 && (HIGH[kind] ?? 2.6) * scale > 1.6) return false;
      const other = world.roadDist(x, z, s); if (other < (o.over ? 2.2 : 1.1)) return false;
      if (world.roadDist(x, z) < Math.max(.7, (RAD[kind] ?? 0) * scale - .4)) return false;
      const y = o.y ?? Math.max(q.groundAt(x, z), o.floor ?? -1e9); if (y < .4 || y > Y(s) + (o.hi ?? 60)) return false;
      if (kind !== 'tall') { const cap = world.viewCap?.(x, z) ?? 1e9; if (cap < 1e8 && y + (HIGH[kind] ?? 2.6) * scale > Math.max(cap, Y(s) + 1.7)) return false; }
      if (T.view?.(s, side) && y + (HIGH[kind] ?? 2.6) * scale > Y(s) + .6 || T.bare?.(s, side) && (HIGH[kind] ?? 2.6) * scale > .8) return false;
      if (world.hides?.(x, z, reach * .8, y + (HIGH[kind] ?? 2.6) * scale)) return false;
      const v = R() * 3 | 0, loc = at(s, d, y - .22);
      if (s > 300000 && s < 358000 && side === T.coast(s).sign && T.coast(s).dist < 250 && (s / 250 | 0) % 2 === 0 && y + (HIGH[kind] ?? 2.6) * scale > Y(s) + .7) return false;
      if (o.near !== false && world.roadDist(x, z) + .7 < lowR(kind, v, scale)) return false;
      let ux, uz; if (o.toRoad) { const j = (R() - .5) * .7; ux = -side * Math.cos(h + j); uz = -side * Math.sin(h + j); } else { const a = R() * TAU; ux = Math.cos(a); uz = Math.sin(a); }
      const sy = scale * (.85 + R() * .3);
      if (o.near !== false) near.add(tpl[kind][v], loc.x, loc.y, loc.z, ux, uz, scale, sy, ...tint);
      const fk = o.far === false ? null : o.far ?? FAR[kind]; if (fk) far.add(tpl[fk][v], loc.x, loc.y, loc.z, ux, uz, scale * (o.fs ?? 1), sy * (o.fs ?? 1), ...tint);
      return true;
    };
    const tintAt = (s, k = 1) => { const n = noise(s / 23, 9), dry = id(s) === 'nanhui' ? smooth(434000, 442000, s) : 0, b = (.78 + R() * .42) * k * (id(s) === 'beiyi' ? 1.18 : 1); return [b * (.93 + n * .24 + dry * .55), b * (.97 + dry * .02), b * (.95 + (1 - n) * .3 - dry * .1)]; };

    for (const side of [-1, 1]) for (let s = s0 + R() * 2; s < s1; s += 2) {
      if (tick()) { yield; t = performance.now(); }
      const r = id(s), m = MIX[r]; if (!m || !solid(s)) continue;
      const density = DENSE[r] ?? 0; if (!density) continue;
      const sea = seaSide(s) === side, bridge = T.onBridge(s), drop = rise(s, side, 9), town = r === 'pinglin' && T.zone(s).b > .6;
      const open = r === 'nineturns' && drop < -1.2 || /suao|nanao/.test(r) && (drop < -7 || side === T.coast(s).sign && drop < -2.5), gap = open ? noise(s / 38, side * 5) : 1;
      const k = T.curve(clamp(s + 12, 0, T.length - 1)), inner = Math.abs(k) > 1 / 120 && k * side > 0;
      const p = T.pos(s, edge(s, side, 4), P), sighted = !inner || world.clear(s, edge(s, side, 4), 1);
      const wh = wallAt(s, side), floor = wh ? Y(s) + wh - .35 : -1e9, ch = cliffH(s, side);
      const cz = Math.floor(s / 2) % 2 === 0;
      if (side > 0 && s > 348600 && s < 349900) {
        if (cz && R() < .2) place('coconut', s + R() * 2, side, 7.5 + R() * 5, .75 + R() * .3, tintAt(s), { floor: Y(s) + 3.6, toRoad: true });
        if (R() < .9) place(R() < .7 ? 'grass' : 'low', s + R() * 2, side, 6.6 + R() * 7, .5 + R() * .3, [1.35, 1.05, .7], { floor: Y(s) + 3.8, far: R() < .4 ? 'farlow' : false });
        if (R() < .4) place('shrub', s, side, 12 + R() * 14, .8 + R() * .5, tintAt(s, .9), { floor: Y(s) + 4, far: 'mound' });
        continue;
      }
      if (s > 443300) {
        if (side > 0) { if (R() < .22) place(R() < .5 ? 'grass' : 'low', s + R() * 2, side, 2 + R() * R() * 12, .4 + R() * .35, [1.2, 1.05, .75]); if (R() < .05) place(R() < .6 ? 'casuarina' : 'shrub', s, side, 8 + R() * 25, .6 + R() * .3, tintAt(s, .9)); if (R() < .09) { const e = 3 + R() * 14, d = edge(s, side, e), l = at(s, d, q.ground(s, d)), a = R() * TAU, k = .4 + R() * R() * 1.6; near.add(tpl.rock[R() * 3 | 0], l.x, l.y, l.z, Math.cos(a), Math.sin(a), k, k * .7, 1.2, 1.15, 1.05); } continue; }
        for (let n = 0; n < 5; n++) if (R() < .8) place(R() < .5 ? 'shrub' : R() < .75 ? 'mound' : 'grass', s + R() * 2, side, 3.6 + R() * R() * 40, .6 + R() * .7, tintAt(s, .95), { floor });
        continue;
      }
      if (bridge) {
        for (let n = 0; n < 2; n++) { const e = 4 + R() * 30, g = rise(s, side, e); if (g < -5) place(m.back[R() * m.back.length | 0], s + R() * 2, side, e, .8 + R() * .5, tintAt(s, .85), { near: false, far: R() < .5 ? 'far' : 'mound' }); else if (g < -1) place(m.front[R() * m.front.length | 0], s, side, e, .9, tintAt(s)); }
        continue;
      }
      if (sea && r !== 'beiyi') {
        const list = SEAWARD[r] ?? m.low, dist = T.coast(s).dist, beach = r === 'dawu' || r === 'qingshui' && dist < 60, shore = noise(s / 85, 3.3);
        if (beach) { if (R() < .2 && drop > -3) place('low', s, side, 2 + R(), .5 + R() * .3, tintAt(s, .9), { far: false }); continue; }
        if (dist < 25) { for (let n = 0; n < 2; n++) { const e = 4 + R() * 14; if (rise(s, side, e) > 1.8) place(R() < .5 ? 'shrub' : R() < .5 ? 'mound' : 'pandanus', s + R() * 2, side, e, .6 + R() * .5, tintAt(s, .9), { far: 'mound' }); } if (R() < .5) place(R() < .6 ? 'grass' : 'low', s, side, 2 + R() * 2, .5 + R() * .3, tintAt(s)); continue; }
        if (shore < .36) { if (R() < .6) place('grass', s + R() * 2, side, 2.4 + R() * 3, .5 + R() * .35, tintAt(s, 1.05)); continue; }
        const view = /dawu|taimali|qingshui|baqi|changbin/.test(r) && drop < 1.5;
        for (let n = 0; n < 2; n++) { let kind = list[R() * list.length | 0]; if (view && (TALL.has(kind) || kind === 'pandanus' || kind === 'hibiscus')) kind = 'grass'; const e = (TALL.has(kind) ? 4.2 : 1.9) + R() * R() * 9; if (TALL.has(kind) && (!sighted || R() > .55)) continue; place(kind, s + R() * 2, side, e, .75 + R() * .4, tintAt(s), { floor }); }
        if (drop > 1.5) for (let n = 0; n < 2; n++) place(R() < .3 ? 'shrub' : 'mound', s + R() * 2, side, 5 + R() * 24, .6 + R() * .6, tintAt(s, .85), { far: 'mound' });
        else if (!view && R() < .45) place('mound', s, side, 9 + R() * 18, .7 + R() * .5, tintAt(s, .85), { near: false, far: 'mound' });
        continue;
      }
      for (let n = 0; n < 2; n++) {
        if (R() > density) continue; const e = 1.75 + R() * 1.7 + (wh ? .5 : 0); if (ch > 4) break;
        const kind = m.low[R() * m.low.length | 0]; place(kind, s + R() * 2, side, e, (inner && !sighted ? .42 : .62) + R() * .42, tintAt(s), { floor, far: kind === 'grass' && R() < .5 ? 'farlow' : false });
      }
      if (ch > 4 && r === 'changbin') { if (R() < .5) place(R() < .5 ? 'shrub' : 'low', s, side, 3 + R() * 9, .5 + R() * .3, tintAt(s, .9), { far: false }); continue; }
      if (ch > 4) { if (R() < .35) place(R() < .6 ? 'low' : 'shrub', s, side, 2 + R() * .4, .4 + R() * .3, tintAt(s, .9), { floor, far: false }); if (R() < .16) { const e = 2.4 + R(), l = at(s, edge(s, side, e), Y(s) + 3 + R() * Math.min(14, ch - 3)), hd = l.h; near.add(tpl.vine[R() * 3 | 0], l.x, l.y, l.z, -side * Math.cos(hd), -side * Math.sin(hd), .8 + R(), .8 + R() * 1.4, ...tintAt(s, .95)); } continue; }
      if (town) { if (R() < .3) place(m.back[R() * m.back.length | 0], s, side, 22 + R() * 30, .9 + R() * .4, tintAt(s, .85), { near: false, far: 'far' }); continue; }
      if (!sighted && !open) { for (let n = 0; n < 2; n++) if (R() < density) place(R() < .5 ? 'shrub' : 'mound', s + R() * 2, side, 5 + R() * 14, .45 + R() * .35, tintAt(s, .85), { floor, far: false }); if (R() < .7) place(R() < .5 ? 'shrub' : 'low', s, side, 2.4 + R() * 3, .5 + R() * .3, tintAt(s), { floor }); if (R() < density * .5) place(R() < .5 ? 'tree' : 'mound', s, side, 14 + R() * 16, .9 + R() * .4, tintAt(s, .9), { floor, far: 'far' }); continue; }
      if (open) {
        if (r === 'nineturns') { if (Math.floor(s / 2) % 6 === 0 && gap > .3) place('tall', s + R() * 3, side, 2.6 + R() * 3, .8 + R() * .5, tintAt(s, 1.1)); }
        else if (cz && gap > .36 && R() < .3) place('tall', s + R() * 3, side, 2.4 + R() * 3.5, .6 + R() * R() * .8, tintAt(s, 1.05), { fs: 1.15 });
        else if (cz && R() < .35 && r !== 'nineturns') place(R() < .5 ? 'hibiscus' : 'tree', s, side, 4 + R() * 5, .55 + R() * .4, tintAt(s));
        else if (gap > .36 && r !== 'nineturns' && R() < .5) place('tree', s, side, 7 + R() * 7, .8 + R() * .3, tintAt(s, .9));
        if (R() < .7) place(R() < .45 ? 'grass' : R() < .6 ? 'shrub' : 'low', s + R() * 2, side, 2 + R() * 2.6, (r === 'nineturns' ? .38 : .5) + R() * .35, tintAt(s), { toRoad: true });
        if (r !== 'nineturns' && R() < .5) place('mound', s, side, 9 + R() * 16, .8 + R() * .5, tintAt(s, .85), { near: true, far: 'mound' });
        continue;
      }
      if (cz && R() < density) {
        const over = R() < (OVER[r] ?? 0); let kind = over ? 'canopy' : m.front[R() * m.front.length | 0]; if (kind === 'canopy' && !over) kind = 'tree';
        const e = over ? Math.max(1.9, wh ? 2.8 : 1.9) + R() * .8 : (kind === 'tree' ? 4.6 : 3.2) + R() * 2.4;
        place(kind, s + R() * 2, side, e, over ? .9 + R() * .25 : .7 + R() * .4, tintAt(s), { floor, toRoad: over || kind === 'tree', over });
      }
      if (r === 'beiyi' && cz && R() < .34) place('treefern', s + R() * 2, side, 3 + R() * 1.4, .5 + R() * .3, tintAt(s, 1.2), { floor, far: false });
      for (let n = 0; n < 3; n++) if (R() < density) place(m.low[R() * m.low.length | 0] === 'grass' ? 'grass' : R() < .6 ? 'shrub' : m.front[R() * m.front.length | 0], s + R() * 2, side, 3.4 + R() * 4, .7 + R() * .45, tintAt(s, .92), { floor, far: R() < .3 ? 'mound' : false });
      if (cz && R() < density * .7) place('mound', s + R() * 2, side, 6.5 + R() * 5, .75 + R() * .5, tintAt(s, .8), { floor, far: false });
      if (R() < density * .75) { const kind = m.back[R() * m.back.length | 0]; place(kind, s + R() * 2, side, 7 + R() * 8, .9 + R() * .45, tintAt(s, .9), { floor, toRoad: kind === 'tree' }); }
      if (R() < density * .8) place('mound', s + R() * 2, side, 15 + R() * R() * 26, 1 + R() * .8, tintAt(s, .82), { far: 'mound' });
      if (R() < density * .28) place('far', s + R() * 2, side, 24 + R() * 40, 1.1 + R() * .6, tintAt(s, .78), { far: 'far' });
    }
    yield; t = performance.now();

    const [cu0, cv0, cu1, cv1] = WHITE, C = (hex) => { const c = new THREE.Color(hex); return [c.r, c.g, c.b]; };
    const conc = C('#b9b7ae'), pole = C('#8d8a80'), wire = C('#1c1c1e'), green0 = C('#2f6a4c'), pink = C('#c9989a'), white = C('#e4e2da');
    const box = (s, d, y0, w, h, len, col, uv = WHITE) => {
      const p = T.pos(clamp(s, 0, T.length - 1), d, P), hd = p.h, o = q.origin, cx = p.x - o.x, cz = p.z - o.z, y = y0 - o.y, fx = Math.sin(hd) * len / 2, fz = -Math.cos(hd) * len / 2, rx = Math.cos(hd) * w / 2, rz = Math.sin(hd) * w / 2;
      const V = (a, b, c) => [cx + a * rx + c * fx, y + b * h, cz + a * rz + c * fz];
      stuff.quad(V(-1, 0, -1), V(1, 0, -1), V(1, 1, -1), V(-1, 1, -1), uv, [-Math.sin(hd), 0, Math.cos(hd)], col);
      stuff.quad(V(1, 0, 1), V(-1, 0, 1), V(-1, 1, 1), V(1, 1, 1), uv, [Math.sin(hd), 0, -Math.cos(hd)], col);
      stuff.quad(V(1, 0, -1), V(1, 0, 1), V(1, 1, 1), V(1, 1, -1), uv, [Math.cos(hd), 0, Math.sin(hd)], col);
      stuff.quad(V(-1, 0, 1), V(-1, 0, -1), V(-1, 1, -1), V(-1, 1, 1), uv, [-Math.cos(hd), 0, -Math.sin(hd)], col);
      stuff.quad(V(-1, 1, -1), V(1, 1, -1), V(1, 1, 1), V(-1, 1, 1), uv, [0, 1, 0], col);
    };
    const band = (a, b, prof, v0, v1, col, ulen, step = 4) => {
      let prev = null; for (let s = a; ; s += step) { const u = Math.min(s, b), p = prof(u), cur = p && p.map(([d, y]) => { const l = at(u, d, y); return [l.x, l.y, l.z, l.h]; });
        if (cur && prev) for (let j = 0; j < cur.length - 1; j++) { const n = [Math.cos(cur[j][3]) * (p[0][0] < 0 ? 1 : -1), .25, Math.sin(cur[j][3]) * (p[0][0] < 0 ? 1 : -1)], k = stuff.p.length / 3, flat = ulen > 1e5, base = flat ? 0 : Math.floor(a / ulen), A = flat ? .567 : prev.u / ulen - base, B = flat ? .567 : u / ulen - base, f0 = v0[j], f1 = v1[j]; stuff.p.push(...prev.c[j].slice(0, 3), ...cur[j].slice(0, 3), ...cur[j + 1].slice(0, 3), ...prev.c[j + 1].slice(0, 3)); for (let e = 0; e < 4; e++) stuff.n.push(...n); stuff.u.push(A, f0, B, f0, B, f1, A, f1); for (let e = 0; e < 4; e++) stuff.c.push(...col); stuff.i.push(k, k + 1, k + 2, k, k + 2, k + 3); }
        prev = cur && { c: cur, u }; if (u >= b) break; }
    };

    if (s0 >= 443800 && s0 < 446200) band(s0, s1, s => { const y = Y(s); return [[edge(s, -1, 1.55), y - .4], [edge(s, -1, 2.1), y + 1.35], [edge(s, -1, 2.6), y + 1.4]]; }, [.26, .45], [.45, .49], [1.15, .62, .45], 6, 4);

    for (const side of [-1, 1]) {
      if (tick()) { yield; t = performance.now(); }
      let run = null;
      const flush = b => {
        if (run == null) return; const a = run; run = null; const r = id(a);
        const kind = /beiyi|pinglin|hualien/.test(r) || /suao|nanao/.test(r) && noise(a / 300, 7) > .35 ? 0 : /taimali/.test(r) ? 2 : /nineturns|nanhui/.test(r) ? (noise(a / 300, 2) > .5 ? 0 : 2) : /baqi|shiti|sanxian/.test(r) && noise(a / 300, 2) > .45 ? 2 : 1;
        const vb = [.75, .5, .25][kind] + .004, vt = vb + .242;
        const h = s => wallAt(clamp(s, 0, T.length - 1), side) || .4, taper = s => h(s) * (.35 + .65 * Math.min(1, (s - a) / 8 + (a === s0 ? 1 : 0), (b - s) / 8 + (b === s1 ? 1 : 0)));
        const sprayed = !OPEN_COAST && kind !== 0 && r !== 'qingshui' && noise(a / 260, side * 5 + 9) > .66, netted = !sprayed && noise(a / 210, side * 3 + 4) > .6;
        if (netted) for (let s = a; s < b; s += 1.4) { const y = Y(s), v = taper(s), foot = at(s, edge(s, side, 1.44), y - .1), head = at(s, edge(s, side, 1.73), y + v), foot2 = at(s + .05, edge(s, side, 1.44), y - .1), head2 = at(s + .05, edge(s, side, 1.73), y + v), n = [-side * Math.cos(foot.h), .2, -side * Math.sin(foot.h)]; const q = [[foot.x, foot.y, foot.z], [foot2.x, foot2.y, foot2.z], [head2.x, head2.y, head2.z], [head.x, head.y, head.z]]; stuff.quad(...(side > 0 ? q : [q[1], q[0], q[3], q[2]]), WHITE, n, wire); }
        if (netted) for (const f of [.25, .5, .75]) band(a, b, s => { const y = Y(s), v = taper(s), o = edge(s, side, 1.45 + .3 * f); return [[o, y - .15 + (v + .17) * f], [o, y - .12 + (v + .17) * f]]; }, [cv0], [cv1], wire, 1e6, 2.5);
        const face = s => { const y = Y(s), v = taper(s); return [[edge(s, side, 1.47), y - .15], [edge(s, side, 1.77), y + v + .02], [edge(s, side, 2.05), y + v + .04], [edge(s, side, 3.3), Math.min(y + v, q.ground(s, edge(s, side, 3.3))) - .3]]; };
        if (sprayed) band(a, b, face, [cv0, cv0, cv0], [cv1, cv1, cv1], conc.map(v => v * .72), 1e6, 3); else band(a, b, face, [vb, vt - .03, vb], [vt - .03, vt, vt - .03], r === 'dawu' ? [.5, .5, .54] : [1, 1, 1], kind === 2 ? 8 : 12, 3);
        for (let s = a + R() * 3; s < b; s += 2.6 + R() * 2) { if (R() > (kind === 0 ? .8 : .5) || id(s) === 'qingshui') continue; const l = at(s, edge(s, side, 1.73), Y(s) + taper(s) + .25), hd = l.h; near.add(tpl.vine[R() * 3 | 0], l.x, l.y, l.z, -side * Math.cos(hd), -side * Math.sin(hd), .7 + R() * .4, Math.min(1, taper(s) * .5) * (.6 + R() * .5), ...tintAt(s)); }
      };
      for (let a = s0; a < s1 - .5; a += 10) { const m = (a + Math.min(s1, a + 10)) / 2; if (side > 0 && m > 348600 && m < 349900) { flush(a); band(a, Math.min(s1, a + 10), s => { const y = Y(s); return [[edge(s, 1, 1.6), y - .3], [edge(s, 1, 2.3), y + .9], [edge(s, 1, 6.2), y + 4.2], [edge(s, 1, 9), y + 4.3]]; }, [.504, .6, .06], [.6, .74, .2], [1.08, 1.05, 1], 5.5, 5); } else if (wallAt(m, side) && !world.ownWall?.(m, side)) run ??= a; else flush(a); }
      flush(s1);

      for (let a = s0; a < s1 - .5; a += 10) {
        const b = Math.min(s1, a + 10), m = (a + b) / 2, r = id(m);
        const cm = -T.coast(m).sign;
        if (side === cm && cliffy(m, side) > 0 && r === 'qingshui') band(a, b, s => { const y = Y(s), v = .85 + noise(s / 9, 3) * .5; return [[edge(s, side, 1.6), y - .3], [edge(s, side, 1.95), y + v], [edge(s, side, 2.7), y + v + .05]]; }, [.504, .7], [.7, .74], [.95, .95, .92], 8, 2.5);
        if (r === 'qingshui' && m > 158800 && m < 160200 && wallAt(m, side) > .6) {
          const top = s => Y(s) + Math.max(1, wallAt(clamp(s, 0, T.length - 1), side));
          for (let s = a; s < b; s += 2.5) box(s, edge(s, side, 2.05), top(s), .09, 2.3, .09, green0);
          for (const h of [.35, .8, 1.25, 1.7, 2.2]) band(a, b, s => [[edge(s, side, 2.02), top(s) + h], [edge(s, side, 2.02), top(s) + h + .035]], [cv0], [cv1], green0, 1e6, 2.5);
        }
        const nanhui = r === 'nanhui', donghe = r === 'sanxian' && m > 312000;
        if ((nanhui || donghe) && T.onBridge(m)) {
          const col = nanhui ? green0 : pink, e = 1.22;
          for (let s = a; s < b; s += 2.5) if (T.onBridge(s)) box(s, edge(s, side, e), Y(s) + .4, .2, nanhui ? 1.05 : .85, .2, col);
          for (const [hh, th] of nanhui ? [[1.3, .12]] : [[1.2, .16], [.82, .08]]) band(a, b, s => T.onBridge(s) ? [[edge(s, side, e - .14), Y(s) + hh], [edge(s, side, e - .14), Y(s) + hh + th]] : null, [cv0], [cv1], donghe && hh < 1 ? white : col, 1e6, 2.5);
        }
      }
    }

    for (let s = Math.ceil(s0 / 32) * 32; s < s1; s += 32) {
      const r = id(s); if (!/beiyi|pinglin|nanao|baqi|shiti|changbin|sanxian|dulan|taimali|hualien/.test(r) || !solid(s) || T.onBridge(s)) continue;
      const side = r === 'beiyi' ? 1 : seaSide(s) || 1, top = s + 32 < T.length;
      const spot = v => { const d = edge(v, side, wallAt(v, side) ? 2.35 : 2.1), p = T.pos(v, d, P); return world.roadDist(p.x, p.z, v) < 1 || !solid(v) || T.onBridge(v) ? null : [d, Math.max(q.ground(v, d), Y(v))]; };
      const a = spot(s); if (!a) continue;
      box(s, a[0], a[1] - .5, .24, 9.3, .24, pole); box(s, a[0] - side * .1, a[1] + 8.3, 1.5, .1, .12, pole); box(s, a[0] - side * .1, a[1] + 7.6, 1.1, .1, .1, pole); box(s, a[0], a[1] + 5.6, .5, .7, .45, pole);
      const b = top && spot(s + 32); if (!b) continue;
      for (const [off, h] of [[-.65, 8.45], [.45, 8.45], [-.3, 7.75], [0, 6.6], [0, 6.1]]) { const pts = [0, .25, .5, .75, 1].map(f => { const l = at(s + 32 * f, lerp(a[0], b[0], f) + off * side, lerp(a[1], b[1], f) + h - 1.6 * f * (1 - f)); return [l.x, l.y, l.z]; }); for (let j = 0; j < 4; j++) stuff.quad(pts[j], pts[j + 1], [pts[j + 1][0], pts[j + 1][1] + .035, pts[j + 1][2]], [pts[j][0], pts[j][1] + .035, pts[j][2]], WHITE, [0, 1, 0], wire); }
    }

    const facing = (s, d, y, w, h, uv, yaw, post = true) => {
      const p = at(s, d, y), a = p.h + yaw, rx = Math.cos(a) * w / 2, rz = Math.sin(a) * w / 2, n = [-Math.sin(a), 0, Math.cos(a)];
      stuff.quad([p.x - rx, p.y, p.z - rz], [p.x + rx, p.y, p.z + rz], [p.x + rx, p.y + h, p.z + rz], [p.x - rx, p.y + h, p.z - rz], uv, n, [1.05, 1.05, 1.05]);
      if (post) box(s + .06, d, y - 2, .08, 2 + h * .6, .06, pole);
    };
    if (reg !== 'lanyang' && reg !== 'xindian') for (let s = Math.ceil(s0 / 5.5) * 5.5; s < s1; s += 5.5) {
      const r = id(s); let k = T.curve(s); if (r === 'nineturns') for (const e of [-14, -7, 7, 14]) { const c = T.curve(clamp(s + e, 0, T.length - 1)); if (Math.abs(c) > Math.abs(k)) k = c; } const hair = r === 'nineturns' && Math.abs(k) > 1 / 30, bend = /^c-(?!gorge)|beiyi|suao|nanao|qingshui|baqi|nanhui/.test(r) && Math.abs(k) > (r === 'baqi' ? 1 / 80 : 1 / 48) && Math.floor(s / 5.5) % 2 === 0;
      if (!(hair || bend) || !solid(s) || T.onBridge(s)) continue;
      const side = k > 0 ? -1 : 1, d = edge(s, side, 1.55), p = T.pos(s, d, P); const wh = wallAt(s, side); if (world.roadDist(p.x, p.z, s) < .6 || wh > 1.6 && !hair) continue;
      const uv = k > 0 ? CHEV : [CHEV[2], CHEV[1], CHEV[0], CHEV[3]];
      facing(s, d, Y(s) + Math.max(1.05, wh + .15), hair ? 1.2 : .96, hair ? 1.45 : 1.14, uv, -side * .45);
    }
    for (let s = Math.ceil(s0 / 430) * 430 + 90; s < s1; s += 430) {
      const r = id(s); if (!/beiyi|nineturns|suao|nanao|qingshui/.test(r) || !solid(s) || T.onBridge(s)) continue;
      const d = edge(s, 1, 1.9), p = T.pos(s, d, P); if (world.roadDist(p.x, p.z, s) < 1) continue;
      facing(s, d, Y(s) + 1.3 + (wallAt(s, 1) > 1 ? .5 : 0), .9, 1.8, VSIGN(/qingshui|suao|nanao/.test(r) ? 2 : Math.floor(s / 430) % 2), 0);
    }
    for (let s = Math.ceil(s0 / 3) * 3; s < s1; s += 3) {
      if (id(s) !== 'nanhui' || !T.onBridge(s)) continue;
      for (let n = 0; n < 3; n++) { const side = R() < .5 ? -1 : 1, e = -W(s) / 2 + R() * 34, d = edge(s, side, e), g = q.ground(s, d); if (g < Y(s) - 6) { const l = at(s + R() * 3, d, g), a = R() * TAU, k = .4 + R() * R() * 1.8; near.add(tpl.rock[R() * 3 | 0], l.x, l.y, l.z, Math.cos(a), Math.sin(a), k, k * .7, 1.25, 1.22, 1.15); } }
    }
    for (const tn of T.tunnels) if (!tn.shed) for (const [m, face] of [[tn.s0, 1], [tn.s1, -1]]) {
      if (m < s0 || m >= s1) continue;
      for (let i = 0; i < 90; i++) { const s = m + face * (.8 + R() * 14), d = -7 + R() * (W(m) + 14), inside = d > -2.5 && d < W(m) + 2.5, y = Y(s) + (inside ? 8.8 + (s - m) * face * .06 : lerp(5, -.5, smooth(1.5, 7, d < 0 ? -d : d - W(m)))); if (inside && (s - m) * face < 2.6) continue; const beyond = d < 0 ? -d : d - W(m); if (!inside && (beyond < 4.5 || q.ground(s, d) < y - 2.5)) continue; const l = at(s, d, inside ? y : Math.min(y, q.ground(s, d) + .3)), a = R() * TAU, kind = R() < .6 ? 'shrub' : 'mound', k = kind === 'shrub' ? 1 + R() * .7 : .6 + R() * .4, tint = tintAt(s, .85); near.add(tpl[kind][R() * 3 | 0], l.x, l.y, l.z, Math.cos(a), Math.sin(a), k, k, ...tint); far.add(tpl.mound[R() * 3 | 0], l.x, l.y, l.z, Math.cos(a), Math.sin(a), k * .6, k * .6, ...tint); }
      for (let d = -.5; d <= W(m) + .5; d += 1.3) { const l = at(m - face * .12, d, Y(m) + 9.7), a = l.h; hang.add(tpl.vine[R() * 3 | 0], l.x, l.y, l.z, face * Math.sin(a), -face * Math.cos(a), .8, .4 + R() * .45, ...tintAt(m, .9)); }
    }
    yield; t = performance.now();

    const cells = [];
    const uvBase = Math.floor(s0 / 2000) * 2000, rocks = [], stuffRocks = near;
    for (const side of [-1, 1]) {
      let any = false; for (let s = s0; s <= s1; s += 20) any ||= cliffy(s, side) > 0; if (!any) continue;
      const rows = 18, step = 2.5, pos = [], col = [], uv = [], ix = []; let prev = -1;
      for (let k = 0; ; k++) {
        if (tick()) { yield; t = performance.now(); }
        const s = Math.min(s1, s0 + k * step), H = easedH(s, side);
        if (H < 4) prev = -1; else {
          const r = id(s), marble = r === 'qingshui', light = marble ? .74 + noise(s / 60, 1) * .34 : r === 'changbin' ? .62 : .25 + noise(s / 90, 2) * .25, net = r !== 'changbin' && noise(s / 75, side * 9 + 7) > (marble ? .54 : .58) ? 1 : 0, veg = r === 'changbin' ? .42 : marble ? .1 + smooth(.4, .8, noise(s / 190, 8)) * .6 : .55 + noise(s / 55, 8) * .4, y0 = Y(s);
          const sc = SCARS.find(c => Math.abs(s - c) < 30), curve = T.curve(s), lim = curve * side > 0 ? Math.max(8, .8 / Math.max(1e-4, Math.abs(curve))) : 1e9, base = pos.length / 3;
          let arc = y0, pe = null, py = 0; const ring = [], put = (e, y, c) => { ring.push([e, y, c]); const l = at(s, edge(s, side, Math.min(e, lim)), y); pos.push(l.x, l.y, l.z); col.push(...c); if (pe !== null) arc += Math.hypot(e - pe, y - py); else arc = y; pe = e; py = y; uv.push(s - uvBase + (e - 2.5) * .35, arc); };
          for (let j = 0; j <= rows; j++) {
            const f = j / rows, lift = Math.min(1, f * 4);
            const gully = (smooth(.6, .92, noise(s / 13 + f * 1.1, side * 4)) * 6.5 + smooth(.62, .9, noise(s / 4.5 - f * 2.3, side * 7)) * 1.8) * lift;
            const bench = f * 3.4 + noise(s / 19, side * 3) * 2.2, ledge = bench - Math.floor(bench), juts = -(smooth(0, .8, ledge) * 2.3 - smooth(.8, 1, ledge) * 2.3) * lift;
            const block = (noise(Math.floor(s / 3.6 + j * .37) * 1.7, Math.floor(j / 2.3 + noise(s / 9, 2) * 3) * 3.1) - .5) * 1.9 * lift + (noise(s / 2.2, f * 23) - .5) * .6;
            let e = 2.5 + (r === 'changbin' ? 1 : 0) + H * .2 * f * f + H * .04 * f + gully + juts + block, scar = 0;
            if (sc !== undefined) { const half = 7 + (1 - f) * 17 + (noise(j * 1.9, sc) - .5) * 6; scar = 1 - smooth(half * .65, half, Math.abs(s - sc + (f - .5) * 9)); e += scar * (2.2 * lift + (noise(s / 3, j * 2.7) - .5) * 1.3); }
            e = Math.max(2.15, e); const y = y0 - .7 + (H * (1 - .22 * gully / 8) + .7) * f;
            put(e, y, [light * (1 - .22 * smooth(2, 6, gully)), scar > .05 ? -scar : net * (f < .8 ? 1 : 0), veg + (f > .86 ? .45 : 0) + (ledge > .86 ? .22 : 0)]);
            if (j > 2 && (k + j) % 2 === 0 && scar < .05 && !net && noise(s / 6 + 40, j / 2.2) * .7 + noise(s / 27, j / 6 + side) * .3 < veg * .75 + .12 + (ledge > .8 ? .12 : 0)) { const l = at(s + (R() - .5) * 2, edge(s, side, Math.min(e + .25, lim)), y), w = .7 + R() * 1.3, b = .55 + R() * .4 + noise(s / 9, j) * .2; if (e > 2.5 + w * .25) cells.push([l.x + q.origin.x, l.y + q.origin.y - .2, l.z + q.origin.z, w, w * (.7 + R() * .5), R() * TAU, b * .95, b, b * .9]); }
            if (j > 1 && j < rows && k % 2 === 0 && ledge > .78 && noise(s * 3.7, j * 5.1) > .5 && scar < .1) rocks.push([s, side, e - .3, y - .1]);
          }
          const top = Math.max(30, H * .4 + 12); put(top, Math.min(y0 + H + 2, q.ground(s, edge(s, side, top)) - .6), [light * .5, 0, 1]);
          if (sc !== undefined && Math.abs(s - sc) < 14) for (let n = 0; n < 3; n++) { const e = 2 + R() * .9, d = edge(s + R() * 2, side, e), l = at(s + R() * 2, d, y0 + (wallAt(s, side) || 0) + R() * .5), a = R() * TAU, z = .35 + R() * R() * 1.1; stuffRocks.add(tpl.rock[R() * 3 | 0], l.x, l.y, l.z, Math.cos(a), Math.sin(a), z, z * .8, 1.35, 1.25, 1.1); }
          const link = (from, to) => { for (let j = 0; j <= rows; j++) { const a = from + j, c = to + j; if (side > 0) ix.push(a, c, c + 1, a, c + 1, a + 1); else ix.push(a, c + 1, c, a, a + 1, c + 1); } };
          if (prev >= 0) link(prev, base);
          for (const way of [-1, 1]) {
            const next = s + way * step; if (next < 0 || next > T.length - 1 || easedH(next, side) >= 4) continue;
            const v = clamp(s + way * 6, 0, T.length - 1), foot = pos.length / 3;
            for (const [e, y, c] of ring) { const d = edge(v, side, Math.min(e, lim)), l = at(v, d, Math.min(y, q.ground(v, d) - .8)); pos.push(l.x, l.y, l.z); col.push(...c); uv.push(v - uvBase + (e - 2.5) * .35, y); }
            if (way < 0) link(foot, base); else link(base, foot);
          }
          prev = base;
        }
        if (s >= s1) break;
      }
      if (ix.length) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals(); const m = new THREE.Mesh(g, rockM); m.receiveShadow = true; m.matrixAutoUpdate = false; group.add(m); }
      yield; t = performance.now();
    }
    {
      const land = world.land, H = new Map(), G = land.constructor;
      const corner = (i, j) => { const k = i * 65536 + j; let h = H.get(k); if (h === undefined) H.set(k, h = land.raw(i * CELL, j * CELL)); return h; };
      const drawn = (x, z) => { const m = land.meshY(x, z); if (m !== null) return m; const i = Math.floor(x / CELL), j = Math.floor(z / CELL), p = x / CELL - i, r = z / CELL - j; if (p + r <= 1) { const h = corner(i, j); return h + (corner(i + 1, j) - h) * p + (corner(i, j + 1) - h) * r; } const h = corner(i + 1, j + 1); return h + (corner(i, j + 1) - h) * (1 - p) + (corner(i + 1, j) - h) * (1 - r); };
      for (const [e0, e1, gap] of [[5, 26, 4], [26, 62, 6], [62, 150, 8.5], [150, 340, 13]]) for (const side of [-1, 1]) for (let s = s0; s < s1; s += gap) {
        if (tick()) { yield; t = performance.now(); }
        const sm = clamp(s, 0, T.length - 1); if (T.inShed(sm) || e0 < 58 && inTown(sm)) continue;
        const hugged = cliffH(sm, side);
        const sea = seaSide(sm) === side, open = id(sm) === 'nineturns' ? noise(s / 45, side * 5) : 1;
        for (let e = (e0 < 26 && T.inTunnel(sm) ? -T.width(sm) : e0) + R() * gap; e < e1; e += gap) {
          const ee = e + (R() - .5) * gap * .8; if (hugged >= 4 && ee < (id(sm) === 'qingshui' ? 7 + hugged * .26 : 6)) continue; 
          const p = T.pos(clamp(s + (R() - .5) * gap, 0, T.length - 1), edge(sm, side, ee), P), x = p.x, z = p.z;
          const roofed = T.inTunnel(sm);
          const h = drawn(x, z), y0 = Y(sm); if (roofed && ee < 30 && h < y0 + 17) continue; if (h < 3 || sea && h < y0 + 6) continue;
          const slope = Math.hypot(drawn(x + 5, z) - h, drawn(x, z + 5) - h) / 5, w = land.weights(x, z, h, slope, sm, Math.max(20, ee));
          if (w[2] < .45 || w[0] > .4 || w[1] > .35 || w[3] > .4 || w[3] < -.75 || slope > 2.6) continue;
          let r = gap * (.55 + R() * R() * .5) ;
          const cap = world.viewCap?.(x, z) ?? 1e9; if (h + r * 1.25 > cap) { r = (cap - h) / 1.25; if (r < 1.4) continue; }
          if (!(roofed && h > y0 + 17) && world.roadDist(x, z) < r * 1.1 + (e0 < 26 ? .4 : 3)) continue;
          if (e0 < 26 && h < y0 + 1.5 && h > y0 - 1.5 - r * 1.3) continue;
          if (ee < 230 && h + r * 1.3 > y0 - 1 && T.view?.(sm, side) || ee < 60 && T.bare?.(sm, side) || T.high?.(sm) && R() < .6) continue;
          if (ee < 90 && h < y0 - 1 && (h + r * 1.3 > y0 - 1.5 && (open < .62 || ee < 30))) continue;
          const n = noise(x / 34, z / 34), dry = id(sm) === 'nanhui' ? smooth(434000, 444000, sm) : 0, b = (.56 + n * .5 + R() * .22);
          if (world.hides?.(x, z, r, h + r * 1.3)) continue;
          cells.push([x, h - r * .12, z, r, r * (.8 + R() * .5), R() * TAU, b * (.9 + noise(x / 90, z / 90) * .3 + dry * .55), b * (1 + dry * .02), b * (.9 + R() * .15 - dry * .1)]);
        }
      }
    }
    yield; t = performance.now();
    {
      const X = new THREE.Object3D(), C = new THREE.Color();
      if (cells.length) {
        const cg = crownG[q.i % 3]; cg.computeBoundingBox(); const bx = cg.boundingBox, wide = Math.hypot(Math.max(-bx.min.x, bx.max.x), Math.max(-bx.min.z, bx.max.z)), low = -bx.min.y, list = cells.filter(([x, y, z, r, ry]) => world.roadDist(x, z) > r * wide - .5 || y - ry * low > T.roadY(T.near(x, z).s) + 2.6), m = new THREE.InstancedMesh(cg, leafM, list.length);
        list.forEach(([x, y, z, r, ry, a, cr, cg, cb], i) => { X.position.set(x - q.origin.x, y - q.origin.y, z - q.origin.z); X.scale.set(r, ry, r); X.rotation.y = a; X.updateMatrix(); m.setMatrixAt(i, X.matrix); m.setColorAt(i, C.setRGB(cr, cg, cb)); });
        m.userData.shared = true; m.matrixAutoUpdate = false; m.computeBoundingSphere(); group.add(m); yield; t = performance.now();
      }
    }
    for (const [s, side, e, y] of rocks) { if (R() > (id(s) === 'changbin' ? .5 : .46)) continue; const l = at(s, edge(s, side, e), y), a = R() * TAU, k = .35 + R() * .6, kind = R() < .7 ? 'shrub' : 'grass'; near.add(tpl[kind][R() * 3 | 0], l.x, l.y, l.z, Math.cos(a), Math.sin(a), k, k * .8, ...tintAt(s, .9)); }

    let shaded = s => solid(s) && !T.onBridge(s) && ((id(s) === 'beiyi') || id(s) === 'baqi' && noise(s / 90, 6) > .45 || id(s) === 'nineturns' && noise(s / 45, 6) > .55 || /suao|nanao|nanhui|shiti/.test(id(s)) && noise(s / 70, 6) > .64);
    let has = false; for (let s = s0; s <= s1; s += 10) has ||= shaded(s);
    if (has) {
      const fade = s => { let n = 0; for (let e = -18; e <= 18; e += 4.5) n += shaded(clamp(s + e, 0, T.length - 1)) ? 1 : 0; const f = clamp(n / 9 * 2 - 1, 0, 1); return [f, f, f]; };
      const m = q.strip(s => shaded(s) ? [[-.8, Y(s) + .028, fade(s)], [T.axis(s), Y(s) + .028, fade(s)], [W(s) + .8, Y(s) + .028, fade(s)]] : null, shadeM, { uv: (s, d) => [(d + .8) / (W(s) + 1.6), (s % 3600) / 18] });
      if (m) { m.receiveShadow = false; m.renderOrder = 1; detail.push(m); }
    }
    yield; yield* trim(near, q.origin); yield; const nm = near.mesh(leafM); yield; yield* trim(far, q.origin); yield; const fm = far.mesh(leafM); yield; const hm = stuff.mesh(hardM);
    yield* trim(hang, q.origin); const vm = hang.mesh(vineM);
    for (const m of [nm, fm, hm, vm]) if (m) { m.updateMatrix(); group.add(m); }
    if (hm) hm.receiveShadow = true;
    if (hm) detail.push(hm);
    chunks.set(q.i, { nm, fm, vm, detail, s0, s1 }); if (nm) nm.visible = false; if (vm) vm.visible = false;
  }

  world.layers.push({
    build,
    update(dt, st) {
      leafM.emissiveIntensity = 1 - st.night * .85; vineM.emissiveIntensity = 1 + st.night * 1.5; vineM.emissive.copy(leafM.emissive).lerp(PALE, st.night); vineM.alphaTest = .42 - st.night * .2;
      for (const c of chunks.values()) { const ahead = c.s0 - st.s, near = ahead < 230 && st.s - c.s1 < 60; if (c.nm) c.nm.visible = near; if (c.vm) c.vm.visible = near; if (c.fm) c.fm.visible = !near; const close = ahead < 450 && st.s - c.s1 < 120; for (const m of c.detail) m.visible = close; }
    },
    drop(q) { chunks.delete(q.i); },
  });
}
