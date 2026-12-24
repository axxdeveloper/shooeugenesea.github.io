import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { clamp, lerp, smooth, rng, noise } from './track.js';
import { M, tools } from './world.js';
import { box, cyl, merge, paint, parkedGeo } from './cars.js';
const { canvas, fit, panel, unit, TREES, hedge, lampPole, lampHead } = tools, col = h => new THREE.Color(h), C = new Map(), rgb = h => { let c = C.get(h); if (!c) C.set(h, c = col(h)); return c; };
const FONT = '"Noto Sans TC","PingFang TC","Microsoft JhengHei",sans-serif', BRUSH = '"Kaiti TC","BiauKai","DFKai-SB","Noto Serif TC",serif', D2 = THREE.DoubleSide;

// Growable vertex store: thousands of small parts become one draw call.
class Bag {
  constructor(uv) { this.cap = 3000; this.n = 0; this.p = new Float32Array(9000); this.q = new Float32Array(9000); this.c = new Float32Array(9000); this.u = uv ? new Float32Array(6000) : null; }
  room(k) { if (this.n + k <= this.cap) return; while (this.n + k > this.cap) this.cap *= 2; for (const [key, z] of [['p', 3], ['q', 3], ['c', 3], ['u', 2]]) if (this[key]) { const a = new Float32Array(this.cap * z); a.set(this[key].subarray(0, this.n * z)); this[key] = a; } }
  tri(a, b, c, k, ua, ub, uc) {
    this.room(3); const i = this.n, ax = b[0] - a[0], ay = b[1] - a[1], az = b[2] - a[2], bx = c[0] - a[0], by = c[1] - a[1], bz = c[2] - a[2];
    let x = ay * bz - az * by, y = az * bx - ax * bz, z = ax * by - ay * bx; const l = Math.hypot(x, y, z) || 1; x /= l; y /= l; z /= l;
    [a, b, c].forEach((v, j) => { const o = (i + j) * 3; this.p[o] = v[0]; this.p[o + 1] = v[1]; this.p[o + 2] = v[2]; this.q[o] = x; this.q[o + 1] = y; this.q[o + 2] = z; this.c[o] = k.r; this.c[o + 1] = k.g; this.c[o + 2] = k.b; });
    if (this.u && ua) this.u.set([ua[0], ua[1], ub[0], ub[1], uc[0], uc[1]], i * 2); this.n += 3;
  }
  quad(a, b, c, d, k, uv) { this.tri(a, b, c, k, uv?.[0], uv?.[1], uv?.[2]); this.tri(a, c, d, k, uv?.[0], uv?.[2], uv?.[3]); }
  // copy a vertex-coloured template, turned by h (heading) about y
  stamp(g, x, y, z, h = 0, sx = 1, sy = 1, sz = 1, tint) {
    const P = g.attributes.position.array, N = g.attributes.normal.array, K = g.attributes.color.array, m = P.length / 3, c = Math.cos(h), s = Math.sin(h); this.room(m); let o = this.n * 3;
    for (let i = 0; i < m * 3; i += 3, o += 3) {
      const px = P[i] * sx, pz = P[i + 2] * sz, nx = N[i], nz = N[i + 2]; this.p[o] = x + px * c - pz * s; this.p[o + 1] = y + P[i + 1] * sy; this.p[o + 2] = z + px * s + pz * c;
      this.q[o] = nx * c - nz * s; this.q[o + 1] = N[i + 1]; this.q[o + 2] = nx * s + nz * c; const t = tint && K[i] > .99 && K[i + 2] > .99 ? tint : null; this.c[o] = t ? t.r : K[i]; this.c[o + 1] = t ? t.g : K[i + 1]; this.c[o + 2] = t ? t.b : K[i + 2];
    }
    this.n += m;
  }
  mesh(mat, cast) {
    if (!this.n) return null; const g = new THREE.BufferGeometry(); for (const [name, a, z] of [['position', this.p, 3], ['normal', this.q, 3], ['color', this.c, 3], ['uv', this.u, 2]]) if (a) g.setAttribute(name, new THREE.BufferAttribute(a.slice(0, this.n * z), z));
    g.computeBoundingSphere(); const m = new THREE.Mesh(g, mat); m.castShadow = !!cast; m.receiveShadow = true; return m;
  }
}

const speck = (x, w, h, n, a, lo, hi, R) => { for (let i = 0; i < n; i++) { const v = lo + R() * (hi - lo) | 0; x.fillStyle = `rgba(${v},${v},${v},${a})`; x.fillRect(R() * w, R() * h, 1 + R() * 2.5, 1 + R() * 2.5); } };
let MAT;
function* materials() {
  if (MAT) return MAT;
  const std = o => { const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .85, side: D2, ...o }); m.onBeforeCompile = washed; return m; }, R = rng(31);
  const tile = canvas(256, 256, (x, w, h) => { x.fillStyle = '#f4f4f4'; x.fillRect(0, 0, w, h); for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) { const v = 225 + R() * 30 | 0; x.fillStyle = `rgb(${v},${v},${v})`; x.fillRect(i * 32 + 2, j * 32 + 2, 29, 29); } x.fillStyle = '#b9b7b2'; for (let i = 0; i < 8; i++) { x.fillRect(i * 32, 0, 2, h); x.fillRect(0, i * 32, w, 2); } speck(x, w, h, 900, .12, 90, 200, R); for (let i = 0; i < 14; i++) { const g = x.createLinearGradient(0, 0, 0, 90); g.addColorStop(0, 'rgba(70,62,50,.14)'); g.addColorStop(1, 'rgba(70,62,50,0)'); x.fillStyle = g; x.fillRect(R() * w, 0, 3 + R() * 9, 90); } });
  yield;
  const rib = canvas(256, 256, (x, w, h) => { for (let i = 0; i < 16; i++) { const g = x.createLinearGradient(i * 16, 0, i * 16 + 16, 0); g.addColorStop(0, '#9a9a9a'); g.addColorStop(.3, '#ffffff'); g.addColorStop(.65, '#dedede'); g.addColorStop(1, '#8d8d8d'); x.fillStyle = g; x.fillRect(i * 16, 0, 16, h); } speck(x, w, h, 700, .18, 80, 210, R); x.fillStyle = 'rgba(0,0,0,.12)'; x.fillRect(0, 126, w, 4); for (let i = 0; i < 20; i++) { x.fillStyle = 'rgba(110,70,40,.12)'; x.fillRect(R() * w, R() * h, 2 + R() * 4, 30 + R() * 80); } });
  yield;
  const glass = canvas(512, 320, (x, w, h) => {
    const box_ = (a, b, c, d, k) => { x.fillStyle = k; x.fillRect(a, b, c, d); };
    box_(0, 0, w, h, '#3b342c'); box_(0, 0, w, 74, '#4f473c'); box_(0, 250, w, 70, '#6d604e');
    for (let i = -3; i <= 3; i++) { x.strokeStyle = 'rgba(40,30,20,.35)'; x.beginPath(); x.moveTo(256 + i * 40, 222); x.lineTo(256 + i * 130, h); x.stroke(); }
    for (let r = 0; r < 3; r++) for (let i = 0; i < 6; i++) box_(30 + i * 88 - r * (i - 2.5) * 9, 14 + r * 20, 40 - r * 8, 6 - r, `rgba(255,240,200,${.95 - r * .15})`);
    for (let i = 0; i < 5; i++) { const px = 8 + i * 102; box_(px, 84, 90, 34, '#f4e6c2'); box_(px, 84, 90, 9, ['#b5483a', '#2f6e58', '#c07d2c', '#31577e'][i % 4]); for (let q = 0; q < 8; q++) box_(px + 6 + (q % 4) * 21, 98 + (q / 4 | 0) * 9, 16, 5, 'rgba(80,60,40,.7)'); }
    for (let i = 0; i < 4; i++) { const px = 10 + i * 128; box_(px, 130, 112, 92, '#5a4a38'); for (let q = 0; q < 4; q++) { box_(px, 130 + q * 23, 112, 3, '#8d7a5e'); for (let k = 0; k < 12; k++) box_(px + 3 + k * 9, 136 + q * 23 + R() * 5, 7, 16 - R() * 5, `hsl(${R() * 360 | 0},${30 + R() * 30}%,${40 + R() * 30}%)`); } }
    for (const px of [40, 296]) { box_(px, 196, 180, 10, '#e2d3b4'); box_(px + 4, 206, 172, 46, '#8a5c3a'); for (let k = 0; k < 6; k++) box_(px + 10 + k * 29, 180, 20, 14, `hsl(${18 + R() * 35},60%,${45 + R() * 20}%)`); }
    for (let i = 0; i < 9; i++) { const px = R() * w, py = 178 + R() * 40, k = `hsl(${R() * 360 | 0},20%,${18 + R() * 25}%)`; x.fillStyle = k; x.beginPath(); x.arc(px, py, 10, 0, 6.3); x.fill(); x.beginPath(); x.ellipse(px, py + 34, 15, 25, 0, 0, 6.3); x.fill(); box_(px - 9, py + 50, 7, 30, '#262320'); box_(px + 3, py + 50, 7, 30, '#262320'); }
    const q = x.createLinearGradient(0, 0, w, h); q.addColorStop(.12, 'rgba(190,215,235,0)'); q.addColorStop(.3, 'rgba(190,215,235,.26)'); q.addColorStop(.42, 'rgba(190,215,235,.03)'); q.addColorStop(.72, 'rgba(190,215,235,.17)'); q.addColorStop(.85, 'rgba(190,215,235,0)'); x.fillStyle = q; x.fillRect(0, 0, w, h); });
  yield;
  const paving = kind => canvas(256, 256, (x, w, h) => {
    x.fillStyle = '#d9d7d2'; x.fillRect(0, 0, w, h);
    if (kind === 'crazy') { x.strokeStyle = '#8d8a84'; x.lineWidth = 2; const P = Array.from({ length: 60 }, () => [R() * w, R() * h]); for (let i = 0; i < w; i += 4) for (let j = 0; j < h; j += 4) { let a = 1e9, b = 1e9, k = 0; P.forEach(([px, py], n) => { const dx = Math.min(Math.abs(px - i), w - Math.abs(px - i)), dy = Math.min(Math.abs(py - j), h - Math.abs(py - j)), d = dx * dx + dy * dy; if (d < a) { b = a; a = d; k = n; } else if (d < b) b = d; }); const v = Math.sqrt(b) - Math.sqrt(a) < 4 ? 224 : 118 + (k * 37) % 70; x.fillStyle = `rgb(${v},${v},${v})`; x.fillRect(i, j, 4, 4); } }
    else for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) { const v = kind === 'check' ? ((i + j) % 2 ? 168 : 232) - R() * 18 | 0 : (i % 4 === 0 && kind === 'band' ? 165 : 205 + R() * 35 | 0); x.fillStyle = `rgb(${v},${v},${v})`; x.fillRect(i * 32 + 1, j * 32 + 1, 30, 30); }
    speck(x, w, h, 1400, .2, 60, 230, R); });
  yield;
  const conc = canvas(512, 512, (x, w, h) => { x.fillStyle = '#c9c7c1'; x.fillRect(0, 0, w, h); for (let i = 0; i < 60; i++) { const px = R() * w, py = R() * h, r = 20 + R() * 70, g = x.createRadialGradient(px, py, 0, px, py, r), v = R() < .6 ? '70,64,54' : '240,238,230'; g.addColorStop(0, `rgba(${v},.16)`); g.addColorStop(1, `rgba(${v},0)`); x.fillStyle = g; x.fillRect(px - r, py - r, 2 * r, 2 * r); } speck(x, w, h, 9000, .22, 60, 230, R); x.fillStyle = '#6f6c66'; x.fillRect(0, 0, w, 4); x.fillRect(0, 0, 4, h); x.strokeStyle = 'rgba(60,56,50,.45)'; x.lineWidth = 1.5; for (let i = 0; i < 6; i++) { let px = R() * w, py = R() * h; x.beginPath(); x.moveTo(px, py); for (let j = 0; j < 7; j++) x.lineTo(px += R() * 44 - 16, py += R() * 36 - 18); x.stroke(); } });
  yield;
  const blot = canvas(512, 512, (x, w, h) => {
    const soft = (px, py, q, c, a) => { const g = x.createRadialGradient(px, py, 0, px, py, q); g.addColorStop(0, `rgba(${c},${a})`); g.addColorStop(1, `rgba(${c},0)`); x.fillStyle = g; x.fillRect(px - q, py - q, 2 * q, 2 * q); };
    for (let i = 0; i < 26; i++) { const a = R() * 6.3, r = R() * R() * 80; soft(128 + Math.cos(a) * r, 128 + Math.sin(a) * r, 8 + R() * 46, '14,13,12', .45); }
    x.strokeStyle = 'rgba(20,18,16,.7)'; for (let i = 0; i < 7; i++) { let px = 300 + R() * 160, py = 16 + R() * 60; x.lineWidth = 1 + R() * 2; x.beginPath(); x.moveTo(px, py); for (let j = 0; j < 11; j++) x.lineTo(px = clamp(px + R() * 52 - 26, 262, 506), py = clamp(py + R() * 30 - 7, 6, 250)); x.stroke(); }
    x.fillStyle = 'rgba(38,38,40,.62)'; x.beginPath(); x.roundRect(24, 296, 208, 176, 22); x.fill(); x.strokeStyle = 'rgba(12,12,12,.6)'; x.lineWidth = 4; x.stroke(); speck(x, 512, 512, 0, 0, 0, 0, R); for (let i = 0; i < 900; i++) { x.fillStyle = `rgba(150,148,140,${R() * .35})`; x.fillRect(30 + R() * 196, 302 + R() * 164, 2, 2); }
    for (let i = 0; i < 22; i++) { const a = R() * 6.3, r = R() * 70; soft(384 + Math.cos(a) * r, 384 + Math.sin(a) * r, 14 + R() * 40, '196,188,170', .2); } });
  yield;
  const faces = {}; for (const k of ['square', 'band', 'crazy', 'check']) { faces[k] = paving(k); yield; }
  return MAT = {
    vc: std({}), shine: std({ roughness: .3, metalness: .38, side: THREE.FrontSide }), tile: std({ map: tile, roughness: .7 }), rib: std({ map: rib, roughness: .55, metalness: .2 }),
    glass: std({ map: glass, emissive: '#fff', emissiveMap: glass, emissiveIntensity: .05, roughness: .12, metalness: .45 }),
    lift: std({ map: canvas(64, 64, (x, w, h) => { const q = x.createLinearGradient(0, 0, w, h); q.addColorStop(0, '#9fbccb'); q.addColorStop(.5, '#5d7b8a'); q.addColorStop(1, '#8aa6b2'); x.fillStyle = q; x.fillRect(0, 0, w, h); x.fillStyle = 'rgba(30,40,46,.55)'; x.fillRect(0, 58, w, 6); }), roughness: .1, metalness: .55 }),
    paint: std({ roughness: .65, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -5 }), conc: std({ map: conc, roughness: .92 }),
    block: new THREE.MeshStandardMaterial({ roughness: .9, map: (() => { const t = canvas(512, 256, (x, w, h) => { x.fillStyle = '#f2f0ea'; x.fillRect(0, 0, w, h); speck(x, w, h, 2200, .14, 90, 200, R); for (let i = 0; i < 40; i++) { x.fillStyle = `rgba(150,140,118,${.05 + R() * .08})`; x.beginPath(); x.ellipse(R() * w, h * (.45 + R() * .55), 3 + R() * 9, 2 + R() * 5, 0, 0, 6.3); x.fill(); } for (let i = 0; i < 26; i++) { x.fillStyle = `rgba(105,102,94,${.35 + R() * .35})`; x.fillRect(R() * w, R() < .6 ? R() * 14 : R() * h, 1.5 + R() * 3, 1.5 + R() * 2.5); } const g = x.createLinearGradient(0, h, 0, h * .6); g.addColorStop(0, 'rgba(80,70,52,.34)'); g.addColorStop(1, 'rgba(80,70,52,0)'); x.fillStyle = g; x.fillRect(0, 0, w, h); for (let i = 0; i < 60; i++) { x.fillStyle = `rgba(26,24,22,${.12 + R() * .25})`; x.fillRect(R() * w, h - 8 - R() * R() * h * .3, 12 + R() * 60, 1 + R() * 3); } x.fillStyle = 'rgba(34,32,30,.45)'; x.fillRect(0, h - 14, w, 14); x.fillStyle = 'rgba(60,56,50,.5)'; x.fillRect(0, 0, 2, h); }); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; })() }),
    pool: new THREE.MeshBasicMaterial({ map: canvas(128, 128, (x, w) => { const g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(255,214,150,1)'); g.addColorStop(.55, 'rgba(255,196,120,.42)'); g.addColorStop(1, 'rgba(255,180,100,0)'); x.fillStyle = g; x.fillRect(0, 0, w, w); }), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0, polygonOffset: true, polygonOffsetFactor: -8, polygonOffsetUnits: -8 }),
    blot: new THREE.MeshStandardMaterial({ map: blot, transparent: true, depthWrite: false, roughness: .45, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }),
    pave: Object.fromEntries(['square', 'band', 'crazy', 'check'].map(k => [k, std({ map: faces[k], roughness: .85 })])),
  };
}

// Templates for small things that are copied into merged meshes.
let KIT;
function* kit() {
  if (KIT) return KIT;
  const beam = (a, b, t, c, n = 4) => { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A); return paint(new THREE.CylinderGeometry(t, t, d.length(), n).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())).translate((A.x + B.x) / 2, (A.y + B.y) / 2, (A.z + B.z) / 2), c); };
  const limb = (a, b, r0, r1, c, n = 5) => { const A = new THREE.Vector3(...a), d = new THREE.Vector3(...b).sub(A); return paint(new THREE.CylinderGeometry(r1, r0, d.length(), n, 1, true).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize())).translate(A.x + d.x / 2, A.y + d.y / 2, A.z + d.z / 2), c); };
  const ball = (r, x, y, z, c, sx = 1, sy = 1, sz = 1, w = 6, h = 4) => paint(new THREE.SphereGeometry(r, w, h).scale(sx, sy, sz).translate(x, y, z), c);
  // pose 0 standing, 1 walking, 2 on a phone, 3 sitting; faces -z
  const person = (shirt, pants, hair, pose, style, skin = '#c9956f') => {
    const sit = pose === 3, hip = sit ? .53 : .9, v = [], torso = [[0, 0], [.135, 0], [.128, .14], [.158, .34], [.182, .47], [.15, .545], [.055, .59], [0, .59]].map(q => new THREE.Vector2(...q));
    for (const k of [-1, 1]) {
      const step = pose === 1 ? k * .22 : 0, knee = sit ? [k * .11, .55, -.4] : [k * .095, .49, -step * .5 - .02], foot = sit ? [k * .12, .08, -.42] : [k * .1, .08 + (pose === 1 && k > 0 ? .05 : 0), -step];
      v.push(limb([k * .082, hip, 0], knee, .082, .062, pants), limb(knee, foot, .062, .046, style % 4 === 3 ? skin : pants), ball(.06, foot[0], foot[1] - .025, foot[2] - .055, '#2a2725', .9, .7, 1.75, 5, 3));
      const sh = [k * .2, hip + .49, 0], el = pose === 2 && k > 0 ? [.27, hip + .24, -.04] : sit ? [k * .25, hip + .23, -.07] : [k * .25, hip + .21, step * .35], hd = pose === 2 && k > 0 ? [.1, hip + .42, -.24] : sit ? [k * .14, hip + .07, -.26] : [k * .265, hip - .05, step * .6 - .02];
      v.push(ball(.066, sh[0] * .93, sh[1] - .02, 0, shirt, 1, 1, 1, 5, 3), limb(sh, el, .052, .04, shirt, 5), limb(el, hd, .037, .028, skin, 5), ball(.034, hd[0], hd[1] - .02, hd[2], skin, 1, 1.25, .8, 5, 3));
    }
    v.push(paint(new THREE.LatheGeometry(torso, 8).scale(1, 1, .66).translate(0, hip - .02, 0), shirt), ball(.135, 0, hip + .01, 0, pants, 1, .75, .72), limb([0, hip + .55, 0], [0, hip + .64, -.008], .05, .045, skin), ball(.108, 0, hip + .74, -.012, skin, .93, 1.13, 1, 8, 5));
    v.push(paint(new THREE.SphereGeometry(.119, 8, 4, 0, 6.29, 0, 1.75).rotateX(.42).scale(.97, 1.1, 1.05).translate(0, hip + .752, .006), hair));
    if (style % 3 === 1) v.push(ball(.11, 0, hip + .67, .055, hair, 1, 1.3, .6));
    if (style % 5 === 2) v.push(paint(new THREE.CylinderGeometry(.075, .13, .08, 9).translate(0, hip + .85, -.01), '#e6dfcd'), paint(new THREE.CylinderGeometry(.19, .19, .012, 10).translate(0, hip + .815, -.01), '#e6dfcd'));
    if (style === 1 || style === 6) v.push(ball(.14, 0, hip + .29, .17, style === 1 ? '#2f4a6b' : '#3a3a3c', 1, 1.25, .62));
    if (style === 3 || style === 5) v.push(ball(.1, -.33, hip - .2, 0, style === 3 ? '#8a5a34' : '#d9d6cc', .65, 1.05, 1.1), limb([-.27, hip - .03, 0], [-.33, hip - .12, 0], .008, .008, '#444', 4));
    return merge(v);
  };
  yield;
  const chair = (c = '#b9bfc4') => [box(.46, .05, .44, 0, .46, 0, c), box(.46, .42, .04, 0, .72, .22, c), ...[-1, 1].map(k => box(.04, .46, .4, k * .2, .23, 0, '#8d9296'))];
  const table = () => merge([cyl(.45, .45, .04, 0, .74, 0, '#c9ced2', 14), cyl(.04, .05, .72, 0, .37, 0, '#9aa0a5', 6), ...[0, 1, 2, 3].flatMap(i => chair().map(g => g.translate(0, 0, .75).rotateY(i * Math.PI / 2)))]);
  const umbrella = c => merge([cyl(.035, .035, 2.4, 0, 1.2, 0, '#8d9296', 6), paint(new THREE.ConeGeometry(1.5, .55, 8, 1, true).translate(0, 2.5, 0), c), table()]);
  const bench = merge([...[-.14, 0, .14].map(z => box(1.7, .05, .12, 0, .45, z, '#8a5f3c')), ...[.62, .8].map(y => box(1.7, .13, .045, 0, y, .28, '#8a5f3c', -.15)), ...[-1, 1].flatMap(k => [box(.07, .45, .5, k * .75, .22, .02, '#33373a'), box(.07, .5, .06, k * .75, .65, .28, '#33373a')])]);
  const bin = c => merge([box(.42, .85, .42, 0, .45, 0, c), box(.48, .1, .48, 0, .92, 0, '#3c4043'), box(.24, .12, .02, 0, .74, -.22, '#16181a')]);
  const planter = (rim, soil = '#5a4a36') => merge([cyl(1.15, 1.02, .5, 0, .25, 0, '#5c5a58', 16), cyl(1.3, 1.3, .12, 0, .55, 0, rim, 18), cyl(1.05, 1.05, .04, 0, .63, 0, soil, 14)]);
  const bollard = merge([cyl(.07, .08, .8, 0, .4, 0, '#c9cdd0', 8), cyl(.085, .085, .09, 0, .72, 0, '#d8262b', 8)]);
  const cone = merge([box(.4, .05, .4, 0, .025, 0, '#222426'), cyl(.03, .17, .7, 0, .39, 0, '#f0621c', 10), cyl(.085, .11, .14, 0, .42, 0, '#eef0ee', 10)]);
  const ac = merge([box(1, .75, .4, 0, .4, 0, '#d9dbd6'), ...[-.23, .23].flatMap(x => [cyl(.21, .21, .02, x, .42, -.21, '#3b3f41', 12, Math.PI / 2), cyl(.06, .06, .03, x, .42, -.22, '#a9adaa', 8, Math.PI / 2)]), box(.9, .07, .06, 0, .03, 0, '#6d7072')]);
  yield;
  const flower = (bloom, seed, n = 260) => { const R = rng(seed), v = [cyl(.05, .09, .9, 0, .45, 0, '#8d7a5e', 5)]; const blobs = [[0, 1.55, 0, .7], [.55, 1.15, .2, .4], [-.5, 1.3, -.2, .42]]; for (let i = 0; i < n; i++) { const [x, y, z, r] = blobs[i % 3], a = R() * 6.3, b = Math.acos(2 * R() - 1), q = r * (.65 + R() * .35), px = x + Math.sin(b) * Math.cos(a) * q, py = y + Math.cos(b) * q * .8, pz = z + Math.sin(b) * Math.sin(a) * q; v.push(paint(new THREE.TetrahedronGeometry(.085 + R() * .05).rotateX(R() * 3).rotateY(R() * 3).translate(px, py, pz), i % 3 ? bloom : '#4f7a33')); } return merge(v); };
  const bed = cs => { const R = rng(9); return merge(Array.from({ length: 48 }, (_, i) => paint(new THREE.TetrahedronGeometry(.14 + R() * .13).rotateX(R() * 3).rotateY(R() * 3).translate(R() * 1.9 - .95, .08 + R() * .2, R() * .9 - .45), cs[i % cs.length]))); };
  const juniper = (() => { const R = rng(3), v = [cyl(.08, .14, 1, 0, .5, 0, '#5b4c3c', 5)]; for (let i = 0; i < 7; i++) v.push(paint(new THREE.ConeGeometry(1.25 - i * .15, 1.5, 9, 1, true).rotateY(R() * 6).translate(R() * .1 - .05, 1.3 + i * .72, R() * .1 - .05), i % 2 ? '#2e5232' : '#3a6238')); return merge(v); })();
  yield;
  const fan = (() => { const R = rng(17), v = Array.from({ length: 14 }, (_, i) => cyl(.125 - i * .002 + (i % 2) * .012, .125 - i * .002, .62, 0, .31 + i * .62, 0, i % 2 ? '#4b433a' : '#574e43', 7)); v.push(cyl(.14, .34, 1.4, 0, 8.65, 0, '#6e5c3a', 9)); for (let i = 0; i < 20; i++) { const g = new THREE.CircleGeometry(1.6, 13, -.85, 1.7), p = g.attributes.position; for (let j = 1; j < p.count; j++) { const x = p.getX(j), y = p.getY(j), k = j % 2 ? 1 : .5; p.setXYZ(j, x * k, y * k, -Math.hypot(x, y) * .22 * (j % 2)); } g.rotateX(-Math.PI / 2).translate(.55, 0, 0).rotateZ(.85 - (i % 4) * .48).rotateY(i * 2.4 + R()).translate(0, 9.4 + (i % 3 === 0 ? .25 : 0), 0); g.computeVertexNormals(); v.push(paint(g, ['#557f35', '#416b2c', '#6a9140'][i % 3])); } return merge(v); })();
  yield;
  const canopy = (() => { const R = rng(23), v = [], u = [], nn = [], c = [], ix = [], q = new THREE.Vector3(), X_ = new THREE.Vector3(), Y_ = new THREE.Vector3(), blobs = [[0, 5.2, 0, 2.7], [2.6, 4.7, .8, 2], [-2.6, 4.9, -.6, 2.1], [.6, 4.8, 2.5, 1.9], [-.5, 5, -2.5, 1.9], [1.2, 6.6, -.6, 1.8], [-1.4, 6.4, 1, 1.7]];
    for (let i = 0; i < 160; i++) { const [bx, by, bz, br] = blobs[i % blobs.length]; q.set(R() - .5, R() - .5, R() - .5).normalize(); const r = br * (.55 + R() * .45), p = [bx + q.x * r, by + q.y * r * .72, bz + q.z * r]; X_.set(R() - .5, R() - .5, R() - .5).cross(q).normalize(); Y_.crossVectors(q, X_).addScaledVector(q, R() * .6 - .3).normalize(); const z = .68 + R() * .45, k = v.length / 3, m = .3 + .66 * clamp((p[1] - 3.2) / 4.6, 0, 1) + R() * .14;
      for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { v.push(p[0] + (X_.x * a + Y_.x * b) * z, p[1] + (X_.y * a + Y_.y * b) * z, p[2] + (X_.z * a + Y_.z * b) * z); u.push((a + 1) / 2, (b + 1) / 2); nn.push(q.x, q.y * .7 + .5, q.z); c.push(m * .9, m * .95, m * .82); } ix.push(k, k + 1, k + 2, k, k + 2, k + 3); }
    const g = new THREE.BufferGeometry(); for (const [k, a, z] of [['position', v, 3], ['uv', u, 2], ['normal', nn, 3], ['color', c, 3]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, z)); g.setIndex(ix); return g; })();
  const trunk = merge([cyl(.2, .34, 2.6, 0, 1.3, 0, '#5a4c3d', 7), ...[[1.5, .5], [-1.4, -.3], [.1, -1.4]].map(([x, z]) => beam([0, 2.1, 0], [x, 4.7, z], .1, '#55473a', 4)), beam([.3, 2.4, .1], [.57, 0, .19], .045, '#6d5d4a', 3)]);
  const banyanRoot = merge([cyl(.22, .34, 3.2, 0, 1.6, 0, '#7a6a55', 7), ...Array.from({ length: 7 }, (_, i) => cyl(.035, .06, 3.1, Math.cos(i) * (.35 + i % 3 * .14), 1.55, Math.sin(i) * (.35 + i % 3 * .14), '#8a785f', 4))]);
  const rail = merge([...[.55, 1.05].map(y => box(2, .05, .05, 0, y, 0, '#c6cbce')), ...[-.99, -.5, 0, .5].map(x => box(.04, 1.05, .04, x, .53, 0, '#aeb4b8'))]);
  const stop = merge([cyl(.05, .05, 2.7, 0, 1.35, 0, '#8d9296', 6), box(.75, .42, .06, 0, 2.55, 0, '#1c5aa8'), box(.5, .9, .05, 0, 1.45, 0, '#e7e9e4')]);
  yield;
  const WEAR = [['#a9514a', '#2e3445', '#1b1714'], ['#d9d6cd', '#3f4146', '#2a1f18'], ['#4a6a8e', '#6e604b', '#141414'], ['#48705a', '#26282d', '#3a2a1c'], ['#c4954a', '#3b4352', '#161210'], ['#33353b', '#566584', '#77726c'], ['#bd8293', '#bcb6a8', '#241a14'], ['#86a3b8', '#31333a', '#101010']];
  const people = [], sitters = []; for (const [i, c] of WEAR.entries()) { people.push(person(...c, [0, 1, 2, 0, 1, 2, 0, 1][i], i)); if (i < 4) sitters.push(person(...c, 3, i + 4)); yield; }
  yield;
  const memo = f => { const m = new Map(); return (...a) => { const k = a.join(); let v = m.get(k); if (!v) m.set(k, v = f(...a)); return v; }; };
  return KIT = { beam, canopy, trunk, people, sitters, chair, table: table(), umbrellas: ['#c3362f', '#2f7f5a', '#e8e4d8', '#2a5d9c'].map(umbrella), bench, bins: ['#2f7f4f', '#2a62a8', '#c9a21c'].map(bin), planter: memo(planter), bollard, cone, ac, flower: memo(flower), bed: memo(bed), juniper, fan, banyanRoot, rail, stop, tableOnly: table() };
}

const LOOK = {
  湖口: { pave: 'band', tint: '#c9c2bc', depth: 9, wall: '#d2d3cf', trees: [[3, 1, 1]], minor: ['#c9c8c2', '#b7b4ab'] },
  泰安: { pave: 'crazy', tint: '#cfc8bc', depth: 16, wall: '#d6b9aa', trees: [[2, 1.6, 1.35], [0, 1.1, 1]], minor: ['#d8cdbf', '#e6e2d8'] },
  西螺: { pave: 'square', tint: '#bdb8ae', depth: 8, wall: '#8e9b74', trees: [[3, 1.15, 1.05]], minor: ['#d7d8d2', '#9aa283'] },
  新營: { pave: 'square', tint: '#e0d9cb', depth: 10, wall: '#97735a', trees: [[2, 1.05, 1.1], [0, .7, .75]], minor: ['#cfc6b4', '#8f6c55'] },
  仁德: { pave: 'check', tint: '#d9958a', depth: 9, wall: '#4a362b', trees: [[3, 1.1, 1.05]], minor: ['#c4663f', '#e6e2da'] },
};
// invented traders only
const SHOPS = { 湖口: ['客家粄條', '湖光茶飲', '柿餅本舖', '鐵道便當', '阿滿米粉', '山線咖啡'], 泰安: ['雅亭麵食', '櫻花伴手禮', '草莓工坊', '阿安便當', '客庄擂茶', '山城冰品'], 西螺: ['濁水米糕', '醬缸本舖', '黑豆豆花', '田庄肉圓', '蔗香果汁', '米香食堂'], 新營: ['鹽水意麵', '蓮香冬瓜茶', '阿營雞肉飯', '白河藕粉', '府城碗粿', '綠隧茶飲'], 仁德: ['虱目魚粥', '紅瓦擔仔麵', '糖廠冰棒', '阿德肉燥飯', '鳳梨酥舖', '南風咖啡'] };
const FASCIA = { 湖口: [-.45, 2.95, 3.72], 泰安: [-.66, 3.15, 3.95], 西螺: [.12, 2.98, 3.46], 新營: [-.36, 2.45, 3.05], 仁德: [-.22, 2.3, 2.82] };
const INKS = [['#8f3b32', '#f6ead0'], ['#2f5d4a', '#f2eedc'], ['#e9ddc0', '#5a2e1c'], ['#31506e', '#f4f1e6'], ['#b67a2c', '#2b1d10'], ['#f2efe6', '#9a3227']];
const PYLON = { 湖口: '#7d3b86', 泰安: '#8a3428', 西螺: '#1d5b44', 新營: '#1b3f96', 仁德: '#1777ad' };
const EXTRA = {
  湖口: [['car', 60028, 60100, 24, 56], ['car', 60032, 60110, 76, 138], ['car', 59930, 59958, 130, 150]], 仁德: [],
  泰安: [['car', 131968, 132120, 143, 166], ['car', 132010, 132120, 188, 204], ['bus', 132040, 132190, 222, 262], ['car', 131900, 132120, 40, 72], ['truck', 132185, 132262, 150, 250]],
  西螺: [['truck', 203340, 203385, 62, 130], ['truck', 203262, 203326, 121, 160]],
  新營: [['car', 257790, 257845, 24, 80], ['truck', 258050, 258130, 72, 120]],
};

// Dusk floodlights: they light upright faces only, in proportion to their own colour.
const flood = { value: 0 }, washed = s => { s.uniforms.flood = flood; s.fragmentShader = 'uniform float flood;\n' + s.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += diffuseColor.rgb * vec3(1., .8, .56) * flood * (1. - smoothstep(.35, .8, abs(inverseTransformDirection(normal, viewMatrix).y)));'); };

export function buildRest(b) {
  const g = new THREE.Group(), o = b.pos(b.L / 2, 0), job = make(b, g, o), dusk = clamp((b.s0 / b.T.length - .8) / .07, 0, 1); let done = false;
  const pump = () => {
    if (done) return; const near = b.dist(o.x - g.position.x, o.z - g.position.z) < 600, t = performance.now();
    let r; do { r = job.next(); done = r.done; } while (!done && (near || (r.value !== 'frame' && performance.now() - t < 3)));
  };
  g.updateMatrixWorld = function (force) { if (this.parent) pump(); const n = M.lamp.emissiveIntensity / 5, lit = Math.max(n, dusk * .75); flood.value = dusk * 1.2; if (MAT) { MAT.glass.emissiveIntensity = .07 + lit * .95; MAT.pool.opacity = lit * .5; MAT.pool.visible = lit > .04; } for (const m of this.userData.signs ?? []) m.emissiveIntensity = .1 + lit * .6; THREE.Group.prototype.updateMatrixWorld.call(this, force); };
  return { g, o };
}

function* make(b, g, o) {
  const T = b.T, P = {}, R = rng(b.s0 | 0), W = s => T.width(s), look = LOOK[b.name] ?? LOOK.湖口, name = b.name, X = new THREE.Object3D();
  const mats = yield* materials(); yield;
  const K = yield* kit(); yield;
  const plazaKeep = [];
  yield;
  // loop sample hash: exact clearance from the race line
  const cells = new Map(), key = (i, j) => i * 100003 + j;
  for (let u = 0; u <= b.L; u += 1) { const x = b.at(b.x, u) - o.x, z = b.at(b.z, u) - o.z, k = key(Math.floor(x / 16), Math.floor(z / 16)); let l = cells.get(k); if (!l) cells.set(k, l = []); l.push([x, z, b.at(b.y, u) - o.y]); }
  const clear = (x, z) => { let e = 576; const i = Math.floor(x / 16), j = Math.floor(z / 16); for (let a = -1; a < 2; a++) for (let c = -1; c < 2; c++) for (const q of cells.get(key(i + a, j + c)) ?? []) e = Math.min(e, (q[0] - x) ** 2 + (q[1] - z) ** 2); return Math.sqrt(e); };
  // paving must stay under the loop surface, whose height is smoothed
  const sink = v => { const i = Math.floor(v[0] / 16), j = Math.floor(v[2] / 16); let y = v[1]; for (let a = -1; a < 2; a++) for (let c = -1; c < 2; c++) for (const q of cells.get(key(i + a, j + c)) ?? []) if ((q[0] - v[0]) ** 2 + (q[1] - v[2]) ** 2 < 121) y = Math.min(y, q[2] - .07); v[1] = y; return v; };
  // ground point of road coordinates (d measured from the median), relative to o
  const ROWS = [4.5, 9, 13, 17, 24, 34, 48, 68, 95, 130, 175, 225, 280, 340, 400, 452], land = new Map();
  // the terrain mesh is linear between rows 25 m apart, so sample it the same way
  const gnd = (s, d) => { const s0 = Math.floor(s / 25) * 25, t = (s - s0) / 25, row = q => { const e = d - W(q); let i = 0; while (i < ROWS.length - 2 && e > ROWS[i + 1]) i++; const k = clamp((e - ROWS[i]) / (ROWS[i + 1] - ROWS[i]), 0, 1), at = j => { const key_ = q * 100 + j; let v = land.get(key_); if (v === undefined) land.set(key_, v = T.ground(q, W(q) + ROWS[j]) - T.roadY(q)); return v; }; return lerp(at(i), at(i + 1), k) + T.roadY(q); }; return lerp(row(s0), row(s0 + 25), t); };
  const S = (s, d, up = 0) => { T.pos(s, d, P); return [P.x - o.x, gnd(s, d) + .2 - o.y + up, P.z - o.z]; };
  const free = (s, d, r = 0) => { const q = S(s, d); return d > W(s) + 4.8 + r && clear(q[0], q[2]) > 7.7 + r; };
  const D = a => a.map(([s, d]) => [s, d + W(s) / 2]), areas = b.raw.area.map(D), lots = b.raw.park.map(q => ({ n: q.n, p: D(q.p) })), blds = b.raw.b.map((q, i) => ({ ...q, i, p: D(q.p) }));
  const inside = (p, g) => { let c = false; for (let i = 0, j = g.length - 1; i < g.length; j = i++) if ((g[i][1] > p[1]) !== (g[j][1] > p[1]) && p[0] < (g[j][0] - g[i][0]) * (p[1] - g[i][1]) / (g[j][1] - g[i][1]) + g[i][0]) c = !c; return c; };
  const rect = ([, s0, s1, d0, d1]) => [[s0, d0], [s1, d0], [s1, d1], [s0, d1]];
  for (const e of EXTRA[name] ?? []) lots.push({ n: { car: '小型車', truck: '聯結車', bus: '大型車' }[e[0]], p: D(rect(e)) });

  const bag = { vc: new Bag(), shine: new Bag(), tile: new Bag(true), rib: new Bag(true), glass: new Bag(true), lift: new Bag(true), paint: new Bag(), conc: new Bag(true), pave: new Bag(true), lamp: new Bag(), blot: new Bag(true), pool: new Bag(true) };
  const flush = (k, cast = false, mat = mats[k]) => { const m = bag[k].mesh(mat, cast); if (m) g.add(m); bag[k] = new Bag(!!bag[k].u); };
  const V = bag.vc;

  // ---- signs: one atlas, one mesh
  const atlas = document.createElement('canvas'); atlas.width = atlas.height = 2048; const ax = atlas.getContext('2d'); let px = 0, py = 0, row = 0;
  const art = (w, h, draw) => { if (px + w > 2048) { px = 0; py += row + 4; row = 0; } const r = [px, py, w, h]; ax.save(); ax.translate(px, py); ax.beginPath(); ax.rect(0, 0, w, h); ax.clip(); ax.textAlign = 'center'; ax.textBaseline = 'middle'; draw(ax, w, h); ax.restore(); px += w + 4; row = Math.max(row, h); return [r[0] / 2048, 1 - (r[1] + r[3]) / 2048, (r[0] + r[2]) / 2048, 1 - r[1] / 2048]; };
  const signs = new Bag(true), inks = new Bag(true), white = col('#ffffff');
  const uvq = r => [[r[0], r[1]], [r[2], r[1]], [r[2], r[3]], [r[0], r[3]]];
  const signAt = (x, y, z, nx, nz, w, h, r) => { const rx = nz * w / 2, rz = -nx * w / 2; signs.quad([x - rx, y, z - rz], [x + rx, y, z + rz], [x + rx, y + h, z + rz], [x - rx, y + h, z - rz], white, uvq(r)); };
  const words = (t, w, h, bg, fg, font = FONT, wt = 900) => art(w, h, (x, W_, H) => { if (bg) { x.fillStyle = bg; x.fillRect(0, 0, W_, H); } x.fillStyle = fg; const lines = [].concat(t); lines.forEach((l, i) => { const big = lines.length === 1 ? .76 : i ? .26 : .56, y = lines.length === 1 ? H * .53 : i ? H * .82 : H * .38; x.font = `${wt} ${H * big}px ${font}`; const m = x.measureText(l).width; if (m > W_ - 16) x.font = `${wt} ${H * big * (W_ - 16) / m}px ${font}`; x.fillText(l, W_ / 2, y); }); });
  const vertical = (t, w, h, bg, fg, font = FONT) => art(w, h, (x, W_, H) => { if (bg) { x.fillStyle = bg; x.fillRect(0, 0, W_, H); } x.fillStyle = fg; const q = [...t], step = H / q.length; x.font = `900 ${Math.min(W_ * .92, step * .92)}px ${font}`; q.forEach((c, i) => x.fillText(c, W_ / 2, step * (i + .52))); });
  const glyph = {}; { const r = art(560, 64, x => { x.fillStyle = '#e4e4de'; x.font = `700 58px ${FONT}`; [...'ABCD0123456789'].forEach((c, i) => x.fillText(c, i * 40 + 20, 34)); }); [...'ABCD0123456789'].forEach((c, i) => { const a = r[0] + i * 40 / 2048; glyph[c] = [a, r[1], a + 40 / 2048, r[3]]; }); }
  const wheelchair = art(96, 96, x => { x.strokeStyle = x.fillStyle = '#eef2f6'; x.lineWidth = 9; x.beginPath(); x.arc(45, 62, 24, .2, 5.2); x.stroke(); x.beginPath(); x.arc(48, 14, 9, 0, 7); x.fill(); x.beginPath(); x.moveTo(46, 26); x.lineTo(46, 56); x.lineTo(68, 56); x.lineTo(78, 82); x.moveTo(46, 40); x.lineTo(68, 40); x.stroke(); });
  // flat paint on the ground: centre, half-extents along local axes (tx,tz) and its normal
  const flat = (bg, x, y, z, tx, tz, a, c, k, r) => bg.quad([x - tx * a - tz * c, y, z - tz * a + tx * c], [x + tx * a - tz * c, y, z + tz * a + tx * c], [x + tx * a + tz * c, y, z + tz * a - tx * c], [x - tx * a + tz * c, y, z - tz * a - tx * c], k, r && uvq(r));
  const line = (p, q, w, k, up = 0) => { const dx = q[0] - p[0], dz = q[2] - p[2], l = Math.hypot(dx, dz) || 1, nx = -dz / l * w / 2, nz = dx / l * w / 2; bag.paint.quad([p[0] + nx, p[1] + up, p[2] + nz], [q[0] + nx, q[1] + up, q[2] + nz], [q[0] - nx, q[1] + up, q[2] - nz], [p[0] - nx, p[1] + up, p[2] - nz], rgb(k).clone().multiplyScalar(.7 + .34 * noise(p[0] / 1.7, p[2] / 2.3))); };

  // ---- facade frames: a along the wall, out away from it, h above its base
  const frame = (p, q, y, nx, nz) => { const L = Math.hypot(q[0] - p[0], q[1] - p[1]), tx = (q[0] - p[0]) / L, tz = (q[1] - p[1]) / L; return { L, tx, tz, nx, nz, y, at: (a, out, h) => [p[0] + tx * a + nx * out, y + h, p[1] + tz * a + nz * out] }; };
  const fbox = (f, a0, a1, h0, h1, o0, o1, k, bg = V) => { const c = rgb(k), v = i => f.at(i & 1 ? a1 : a0, i & 2 ? o1 : o0, i & 4 ? h1 : h0), uv = bg.u ? [[0, 0], [(a1 - a0) / 2.4, 0], [(a1 - a0) / 2.4, (h1 - h0) / 2.4], [0, (h1 - h0) / 2.4]] : null; for (const [i, j, m, n] of [[2, 3, 7, 6], [1, 0, 4, 5], [0, 2, 6, 4], [3, 1, 5, 7], [4, 6, 7, 5], [0, 1, 3, 2]]) bg.quad(v(i), v(j), v(m), v(n), c, uv); };
  const wallq = (f, a0, a1, h0, h1, out, k, bg = V, su = 2.4, sv = 2.4) => bg.quad(f.at(a0, out, h0), f.at(a1, out, h0), f.at(a1, out, h1), f.at(a0, out, h1), rgb(k), bg.u ? [[a0 / su, h0 / sv], [a1 / su, h0 / sv], [a1 / su, h1 / sv], [a0 / su, h1 / sv]] : null);
  const glaze = (f, a0, a1, h0, h1, out, bay = 4.8, mull = 1.2, frameK = '#353b3f') => {
    wallq(f, a0, a1, h0, h1, out, '#c2ccd4', bag.glass, bay, h1 - h0); const n = Math.max(1, Math.round((a1 - a0) / mull));
    for (let i = 0; i <= n; i++) { const a = lerp(a0, a1, i / n); fbox(f, a - .035, a + .035, h0, h1, out, out + .07, frameK); }
    for (const h of [h0, lerp(h0, h1, .74), h1 - .08]) fbox(f, a0, a1, h, h + .08, out, out + .08, frameK);
  };
  const prism = (pts, y0, y1, k, bg = V) => {
    const c = rgb(k), tri = THREE.ShapeUtils.triangulateShape(pts.map(p => new THREE.Vector2(p[0], p[1])), []), uv = p => [p[0] / 2.4, p[1] / 2.4];
    for (const t of tri) { const [a, b_, c_] = t.map(i => pts[i]); bg.tri([a[0], y1, a[1]], [b_[0], y1, b_[1]], [c_[0], y1, c_[1]], c, uv(a), uv(b_), uv(c_)); bg.tri([c_[0], y0, c_[1]], [b_[0], y0, b_[1]], [a[0], y0, a[1]], c, uv(c_), uv(b_), uv(a)); }
    pts.forEach((p, i) => { const q = pts[(i + 1) % pts.length], l = Math.hypot(q[0] - p[0], q[1] - p[1]) / 2.4; bg.quad([p[0], y0, p[1]], [q[0], y0, q[1]], [q[0], y1, q[1]], [p[0], y1, p[1]], c, [[0, y0 / 2.4], [l, y0 / 2.4], [l, y1 / 2.4], [0, y1 / 2.4]]); });
  };
  const footprint = (q, raise = 0) => {
    const cs = q.p.reduce((a, v) => a + v[0], 0) / q.p.length, cd = q.p.reduce((a, v) => a + v[1], 0) / q.p.length, y = S(cs, cd)[1] + raise;
    let pts = q.p.map(([s, d]) => { const v = S(s, d); return [v[0], v[2]]; }); pts = pts.filter((p, i) => { const n = pts[(i + 1) % pts.length]; return Math.hypot(n[0] - p[0], n[1] - p[1]) > .6; });
    let area = 0; pts.forEach((p, i) => { const n = pts[(i + 1) % pts.length]; area += p[0] * n[1] - n[0] * p[1]; }); if (area < 0) pts.reverse();
    const cx = pts.reduce((a, v) => a + v[0], 0) / pts.length, cz = pts.reduce((a, v) => a + v[1], 0) / pts.length;
    const frames = pts.map((p, i) => { const n = pts[(i + 1) % pts.length], l = Math.hypot(n[0] - p[0], n[1] - p[1]); return frame(p, n, y, (n[1] - p[1]) / l, -(n[0] - p[0]) / l); });
    for (const f of frames) {
      const [mx, , mz] = f.at(f.L / 2, 0, 0); let best = 1e9, qx = 0, qz = 0; for (let u = 0; u < b.L; u += 4) { const x = b.at(b.x, u) - o.x, z = b.at(b.z, u) - o.z, e = Math.hypot(x - mx, z - mz); if (e < best) { best = e; qx = x; qz = z; } }
      f.near = best; f.face = ((qx - mx) * f.nx + (qz - mz) * f.nz) / best;
      // how far something may stick out of this wall
      f.room = want => { let w = want; for (; w > 0; w -= .25) { let ok = true; for (let i = 0; i <= 6 && ok; i++) { const v = f.at(f.L * i / 6, w, 0); ok = clear(v[0], v[2]) > 7.8; } if (ok) break; } return Math.max(0, w); };
    }
    return { pts, frames, y, cx, cz, cs, cd };
  };
  const offset = (fp, k) => fp.pts.map((p, i) => { const a = fp.frames[(i + fp.pts.length - 1) % fp.pts.length], c = fp.frames[i], x = a.nx + c.nx, z = a.nz + c.nz, l = Math.max(.6, (x * x + z * z) / 2), v = [p[0] + x * k / l, p[1] + z * k / l]; return k > 0 && clear(v[0], v[1]) < 7.7 ? p : v; });

  // ---- which walls face the race line
  const podium = name === '泰安' ? .45 : 0, main = blds.find(q => q.k === 'main'), M_ = main && footprint(main, podium), fronts = M_ ? M_.frames.filter(f => f.L > 9 && f.face > .25).sort((a, c) => c.L * c.face - a.L * a.face) : [];
  if (M_ && !fronts.length) fronts.push(...M_.frames.slice().sort((a, c) => c.L - a.L).slice(0, 2));
  // the forecourt: a strip in front of each long wall, following the slope of the road
  const lift = (f, dy = 0) => ({ ...f, at: (a, out, h) => { const v = f.at(a, out, h + dy), q = T.heading(M_.cs), ds = (v[0] - M_.cx) * Math.sin(q) - (v[2] - M_.cz) * Math.cos(q); v[1] += T.roadY(M_.cs + ds) - T.roadY(M_.cs); return v; } });
  const plazas = (M_ ? M_.frames.filter(f => f.L > 9 && (f.face > -.2 || name !== '西螺')) : []).map((f, i) => ({ f: lift(f), depth: look.depth + i * .001, up: .09 + i * .004 }));
  const local = (f, x, z) => { const v = f.at(0, 0, 0), dx = x - v[0], dz = z - v[2]; return [dx * f.tx + dz * f.tz, dx * f.nx + dz * f.nz]; };
  const inPlaza = (x, z, m = 0) => plazas.some(q => { const [a, c] = local(q.f, x, z); return a > -2 - m && a < q.f.L + 2 + m && c > -1 && c < q.depth + m; });
  const inSight = (x, z) => fronts.slice(0, 3).some(f => { const [a, c] = local(f, x, z); return a > -6 && a < f.L + 6 && c > 0 && c < Math.min(70, f.near); });
  const fps = blds.map(q => { if (q === main) return M_; const fp = footprint(q), up = Math.max(...q.p.map(v => S(v[0], v[1])[1])) - fp.y; if (up > .4) { fp.y += up - .1; for (const f of fp.frames) f.y = fp.y; } return fp; });
  const inBld = (s, d, m = 0) => { const v = S(s, d); return fps.some(fp => inside([v[0], v[2]], fp.pts) || (m && fp.frames.some(f => { const [a, c] = local(f, v[0], v[2]); return a > 0 && a < f.L && Math.abs(c) < m; }))); };

  // ---- generic pieces
  const beam = (a, c, t, k, n = 4) => { const d = new THREE.Vector3(c[0] - a[0], c[1] - a[1], c[2] - a[2]), u = new THREE.Vector3(d.z, 0, -d.x); if (u.lengthSq() < 1e-6) u.set(1, 0, 0); u.normalize().multiplyScalar(t); const w = d.clone().cross(u).normalize().multiplyScalar(t), ring = p => Array.from({ length: n }, (_, i) => { const q = i / n * 6.283, x = Math.cos(q), y = Math.sin(q); return [p[0] + u.x * x + w.x * y, p[1] + u.y * x + w.y * y, p[2] + u.z * x + w.z * y]; }), A = ring(a), B = ring(c), kk = rgb(k); for (let i = 0; i < n; i++) V.quad(A[i], A[(i + 1) % n], B[(i + 1) % n], B[i], kk); };
  const put = (geo, x, y, z, h, sx, sy, sz, tint) => V.stamp(geo, x, y, z, h, sx, sy, sz, tint);
  const headOf = f => Math.atan2(f.tz, f.tx);
  const roofKit = (fp, h, n) => { let placed = 0; for (let i = 0; i < n * 8 && placed < n; i++) { const f = fp.frames[R() * fp.frames.length | 0], v = f.at(R() * f.L, -2 - R() * 7, h); if (!inside([v[0], v[2]], fp.pts)) continue; placed++; if (placed % 4 === 0) { put(box(2.4, 1.3, 1.8, 0, .65, 0, '#b9bcb6'), v[0], v[1], v[2], headOf(f)); put(cyl(.55, .55, .5, .4, 1.55, 0, '#8c9092', 12), v[0], v[1], v[2], headOf(f)); } else if (placed % 7 === 3) { put(cyl(.8, .8, 1.6, 0, 1.1, 0, '#c9ced0', 14), v[0], v[1], v[2], 0); put(cyl(.1, .1, .4, 0, .2, .5, '#777', 6), v[0], v[1], v[2], 0); } else put(K.ac, v[0], v[1], v[2], headOf(f) + (R() < .5 ? 0 : Math.PI / 2), 1.2, 1.1, 1.2); } };
  const parapet = (fp, h, k, t = .5) => { for (const f of fp.frames) fbox(f, -.1, f.L + .1, h, h + t, -.22, .06, k); };
  const column = (f, a, out, h, s, k, bg = V) => fbox(f, a - s / 2, a + s / 2, 0, h, out - s / 2, out + s / 2, k, bg);
  const bays = (f, step) => { const n = Math.max(1, Math.round(f.L / step)); return Array.from({ length: n + 1 }, (_, i) => f.L * i / n); };
  const steps = (f, a0, a1, out, n = 3) => { for (let i = 0; i < n; i++) fbox(f, a0, a1, i * .16, (i + 1) * .16, 0, out + (n - 1 - i) * .38, i % 2 ? '#a9a8a4' : '#bdbcb7'); };
  const letters = (f, a, out, h, t, hh, fg, bg, font) => { const n = [...t].length, w = Math.min(f.L * .9, n * hh * 1.08), r = words(t, Math.round(w / hh * 128), 128, bg, fg, font); const v = f.at(a, out, h); signAt(v[0], v[1], v[2], f.nx, f.nz, w, hh, r); return w; };

  // ---- ground: asphalt, concrete truck aprons and forecourts
  const box_ = main && [Math.min(...main.p.map(v => v[0])) - 26, Math.max(...main.p.map(v => v[0])) + 26, Math.min(...main.p.map(v => v[1])) - 24, Math.max(...main.p.map(v => v[1])) + 18];
  const CELL = 4, paved = new Set(), near = (s, d) => { const q = S(s, d); return clear(q[0], q[2]); };
  {
    const v = [], t = [], c = [], ix = [], heavy = lots.filter(q => /大型|聯結/.test(q.n)); let n = 0;
    for (let s = b.sMin - 20; s < b.sMax + 20; s += CELL) {
      for (let d = 14; d < b.dMax + 60; d += CELL) {
        const p = [s + 2, d + 2], w = W(s) + 4.6; if (d < w || !(areas.some(a => inside(p, a)) || lots.some(a => inside(p, a.p)) || near(...p) < 10 || (M_ && p[0] > box_[0] && p[0] < box_[1] && p[1] > box_[2] && p[1] < box_[3]))) continue; if (d > w + 5) paved.add(`${Math.round(s / CELL)},${Math.round(d / CELL)}`);
        if (heavy.some(a => inside(p, a.p)) && near(...p) > 11) { const k = col('#d4d2cc').multiplyScalar(.9 + .24 * (noise(s / 17, d / 13) - .5)), q = [[0, 0], [CELL, 0], [CELL, CELL], [0, CELL]].map(([a, e]) => sink(S(s + a, d + e, .005))); bag.conc.quad(q[0], q[3], q[2], q[1], k, [[0, 0], [0, .5], [.5, .5], [.5, 0]].map(([a, e]) => [a + s / 8, e + d / 8])); }
        else { const k = v.length / 3; for (const [a, e] of [[0, 0], [CELL, 0], [CELL, CELL], [0, CELL]]) { const q = sink(S(s + a, d + e)); v.push(...q); t.push((s + a - b.s0) / 7.3, (d + e) / 7.3); const l = .88 + .26 * (noise((s + a) / 19, (d + e) / 17) - .5) + .12 * (noise((s + a) / 5, (d + e) / 7) - .5); c.push(l * 1.06, l * 1.05, l * 1.04); } ix.push(k, k + 2, k + 1, k, k + 3, k + 2); }
      }
      if (++n % 4 === 0) yield;
    }
    { const W4 = [[.5, .5, 1, 1], [0, 0, .5, .5], [.5, 0, 1, .5], [0, .5, .5, 1], [.5, .5, 1, 1]], Rw = rng((b.s0 | 0) + 11); let k = 0;
      for (const key_ of paved) { if (Rw() > .085) continue; const [i, j] = key_.split(',').map(Number), s_ = i * CELL + Rw() * 3, d_ = j * CELL + Rw() * 3, v_ = S(s_, d_, .012); if (clear(v_[0], v_[2]) < 12) continue; const t_ = Rw() * 5 | 0, a = Rw() * 6.3, q = t_ % 4 === 0 ? 2 + Rw() * 2.4 : .9 + Rw() * 1.8; flat(bag.blot, v_[0], v_[1], v_[2], Math.cos(a), Math.sin(a), q, q * (t_ === 2 ? .55 : 1), white, W4[t_]); if (++k % 60 === 0) yield; } }
    const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); q.setAttribute('uv', new THREE.Float32BufferAttribute(t, 2)); q.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); q.setIndex(ix); q.computeVertexNormals(); const m = new THREE.Mesh(q, M.road); m.receiveShadow = true; g.add(m); yield; flush('conc');
  }
  // ---- the race loop itself, its lines and arrows
  const mesh = (v, uv, ix, mat, c) => { const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); q.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); q.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); q.setIndex(ix); q.computeVertexNormals(); const m = new THREE.Mesh(q, mat); m.receiveShadow = true; g.add(m); return m; };
  const ribbon = (prof, mat, st = 3, u0 = 0, u1 = b.L) => { const v = [], t = [], c = [], ix = [], n = Math.max(1, Math.round((u1 - u0) / st)), m = prof.length; for (let i = 0; i <= n; i++) { const u = lerp(u0, u1, i / n); prof.forEach(([e, y], j) => { b.pos(u, e, P); v.push(P.x - o.x, P.y + y - o.y, P.z - o.z); t.push(e / 3.65, u / 4); const l = Math.abs(Math.abs(e) - 1), w = .92 + .14 * (noise(u / 31, e / 3) - .5) - .16 * Math.exp(-l * l / .35); c.push(w, w, w); if (i < n && j < m - 1) { const a = i * m + j; ix.push(a, a + 1, a + m, a + 1, a + m + 1, a + m); } }); } return mesh(v, t, ix, mat, c); };
  ribbon([[-7.1, 0], [-4.8, 0], [-2.6, 0], [-1, 0], [0, 0], [1, 0], [2.6, 0], [4.8, 0], [7.1, 0]], M.road); for (const e of [-4.85, 4.85]) ribbon([[e - .08, .02], [e + .08, .02]], M.white, 3, 20, b.L - 20);
  yield;
  const inst = (geo, mat, l, shadow) => { if (!l.length) return; const m = new THREE.InstancedMesh(geo, mat, l.length); l.forEach(([x, y, z, h, sx = 1, sy = 1, sz = 1, c], i) => { X.position.set(x, y, z); X.rotation.set(0, -h, 0); X.scale.set(sx, sy, sz); X.updateMatrix(); m.setMatrixAt(i, X.matrix); if (c) m.setColorAt(i, c); }); m.castShadow = !!shadow; m.receiveShadow = true; m.computeBoundingSphere(); g.add(m); return m; };
  const on = (u, e, y = 0, dh = 0, ...r) => { b.pos(u, e, P); return [P.x - o.x, P.y + y - o.y, P.z - o.z, P.h + dh, ...r]; }, sd = (s, d, y = 0, dh = 0, ...r) => { T.pos(s, d, P); return [P.x - o.x, P.y + y - o.y, P.z - o.z, P.h + dh, ...r]; };
  const label = (t, w, h, bg, u, e, y, face = 0) => { const p = panel(w, h, bg, (x, a, c) => fit(x, t, a / 2, c * .53, a - 50, c * .62, 900)); b.pos(u, e, P); p.position.set(P.x - o.x, P.y + y - o.y, P.z - o.z); p.rotation.set(0, -P.h + face, 0, 'YXZ'); g.add(p); return p; };
  {
    const chev = dir => canvas(128, 128, (x, w, h) => { x.fillStyle = '#c8202a'; x.fillRect(0, 0, w, h); x.strokeStyle = '#fff'; x.lineWidth = 22; x.lineJoin = 'miter'; for (const q of [-6, 44]) { x.beginPath(); const Z = v => dir > 0 ? v : w - v; x.moveTo(Z(22 + q), 14); x.lineTo(Z(64 + q), 64); x.lineTo(Z(22 + q), 114); x.stroke(); } });
    const CH = [-1, 1].map(k => new THREE.MeshBasicMaterial({ map: chev(k), side: D2 })), face = new THREE.PlaneGeometry(1.5, 1.5), block = (() => { const s = new THREE.Shape([[-.3, 0], [.3, 0], [.26, .22], [.1, .42], [.08, .85], [-.08, .85], [-.1, .42], [-.26, .22]].map(q => new THREE.Vector2(...q))); const g = new THREE.ExtrudeGeometry(s, { depth: 1.92, bevelEnabled: false }).translate(0, 0, -.96), p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getZ(i) / 1.92 + .5, p.getY(i) / .85); return g; })(), blockM = mats.block;
    yield;
    const wh = col('#c9c6bb'), rd = col('#98524a'), og = col('#b58e6e'), kerbs = [], wall = [], arrows = [], boards = [[], []], poles = [], lamps = [], heads = [];
    const edge = (u, e) => { b.pos(u, e, P); const i = Math.round(u / b.step), s = b.s[i], h = b.h[i] - T.heading(s); return b.d[i] + e * Math.cos(h) - W(s); };
    const sill = (u, e) => { if (!M_) return 1; b.pos(u, 0, P); const x = M_.cx - (P.x - o.x), z = M_.cz - (P.z - o.z); return Math.hypot(x, z) < 210 && (x * Math.cos(P.h) + z * Math.sin(P.h)) * Math.sign(e) > -20 ? .66 : 1; };
    for (let u = 1, i = 0; u < b.L; u += 2, i++) {
      const k = b.curve(u), hot = Math.abs(k) > .012, c = i % 2 ? wh : hot ? rd : og; if (hot) for (const e of [-5.45, 5.45]) kerbs.push(on(u, e, -.02, 0, 1.1, .08, 2.02, i % 2 ? wh : rd));
      const l = b.lo(u) - 1.23, r = b.hi(u) + 1.23; if (!(u > b.L / 2 && b.d0 + l < 1)) wall.push(on(u, l, 0, 0, 1, sill(u, -7), 1, c)); if (edge(u, r) > 1.5) wall.push(on(u, r, 0, 0, 1, sill(u, 7), 1, c));
      if (Math.abs(k) > .017 && i % 5 === 0) { const e = k > 0 ? -7.9 : 7.9; if (edge(u, e) > 4) { boards[k > 0 ? 1 : 0].push(on(u, e, 1.75, 0)); poles.push(on(u, e, 0, 0, .1, 1.2, .1)); } }
      if (i % 22 === 9) { const e = 8.6; if (edge(u, e) > 6) { b.pos(u, e, P); const x = P.x - o.x, z = P.z - o.z; if (clear(x, z) > 7.7 && !fps.some(fp => inside([x, z], fp.pts))) { lamps.push(on(u, e)); heads.push(on(u, e)); } } }
    }
    for (let s = b.s0 - b.fun; s < b.s0; s += 2) { const lo = lerp(.1, b.d0 + b.lo(0), smooth(b.s0 - b.fun, b.s0 - b.fun * .3, s)) - 1.25, k = Math.round(s / 2); if (lo > -.6) { const sl = (smooth(b.s0 - b.fun, b.s0 - b.fun * .3, s + 1) - smooth(b.s0 - b.fun, b.s0 - b.fun * .3, s - 1)) / 2 * (b.d0 + b.lo(0)); wall.push(sd(s, lo, .02, Math.atan(sl), 1, 1, 1, k % 2 ? wh : og)); if (k % 12 === 0) { boards[1].push(sd(s, lo - .5, 1.8)); poles.push(sd(s, lo - .5, 0, 0, .1, 1.2, .1)); } } }
    yield;
    inst(unit, new THREE.MeshStandardMaterial({ roughness: .7 }), kerbs); inst(block, blockM, wall, true); boards.forEach((l, k) => inst(face, CH[k], l)); inst(unit, M.steel, poles); inst(lampPole, M.prop, lamps); inst(lampHead, M.lamp, heads);
    const s = new THREE.Shape([[-.12, -1.6], [.12, -1.6], [.12, .5], [.5, .5], [0, 1.6], [-.5, .5], [-.12, .5]].map(q => new THREE.Vector2(...q))), a = new THREE.ShapeGeometry(s).rotateX(-Math.PI / 2); for (let u = 60; u < b.L - 40; u += 55) arrows.push(on(u, 0, .025)); inst(a, M.white, arrows);
    yield;
    // entry and exit arches, brake boards, mainline gantries
    const arch = (u, t, bg) => { inst(unit, M.steel, [-7.6, 7.6].map(e => on(u, e, 0, 0, .3, 6.6, .3))); label(t, 13, 1.7, bg, u, 0, 5.8); };
    arch(90, `${name}休息站賽道`, '#1c4f9c'); yield; arch(b.L - 130, '↑ 回主線　國道 1 南下', '#00693e');
    yield;
    for (let i = 40; i < b.n - 20; i++) if (b.turn[i] < 34 && b.turn[i] <= Math.min(...b.turn.slice(i - 20, i + 20)) && Math.max(...b.v.slice(Math.max(0, i - 75), i)) > b.turn[i] * 1.5) for (const m of [100, 50]) { const u = i * b.step - m; if (u > 10 && edge(u, 8.2) > 4) { label(String(m), 1.5, 1.1, '#111', u, 8.2, 1.7); inst(unit, M.steel, [on(u, 8.2, 0, 0, .1, 1.2, .1)]); } }
    yield;
    for (const [off, a] of [[1000, '1 公里'], [b.fun + 60, '主線封閉 靠右']]) { yield; const s = b.s0 - off; if (s < 0) continue; const w = W(s); inst(unit, M.steel, [sd(s, -1.3, 0, 0, .35, 8.6, .35), sd(s, w + 3.7, 0, 0, .35, 8.6, .35), sd(s, w / 2 + 1.2, 7.9, 0, w + 5.2, .2, .2), sd(s, w / 2 + 1.2, 6.5, 0, w + 5.2, .2, .2)]); const p = panel(9.5, 3, '#1c4f9c', (x, W_, H) => { fit(x, `${name}休息站 賽道`, W_ / 2, H * .34, W_ - 50, 74, 900); x.fillStyle = '#ffd23a'; fit(x, a + ' ↗', W_ / 2, H * .74, W_ - 70, 58, 900); }); T.pos(s - .4, w / 2 + 1.2, P); p.position.set(P.x - o.x, P.y + 7.2 - o.y, P.z - o.z); p.rotation.y = -P.h; g.add(p); }
  }
  yield;

  // ---- main buildings, one design per station
  const STYLE = {
    *湖口(fp) {
      const H = 5.4;
      for (const [fi, f] of fp.frames.entries()) {
        if (fi % 3 === 2) yield;
        wallq(f, 0, f.L, 3.9, H, -.45, '#d6d7d3', bag.tile); wallq(f, 0, f.L, 0, .35, -.45, '#77766f');
        if (f.L > 6) { glaze(f, .3, f.L - .3, .35, 3.9, -.6); for (const a of bays(f, 5.4)) column(f, a, -.3, H, .5, '#c9cac6', bag.tile); } else wallq(f, 0, f.L, .35, 3.9, -.45, '#cfd0cc', bag.tile);
        const e = f.room(f.L > 9 ? 2.7 : 1.4); fbox(f, -e * .8, f.L + e * .8, H, H + .22, -.5, e, '#c4c5c1'); fbox(f, -e * .8, f.L + e * .8, H + .22, H + .7, e - .35, e + .06, '#dcddd9');
        if (e > 2.2 && f.L > 9) for (const a of bays(f, 5.4)) column(f, a, e - .55, H, .42, '#d4d5d1');
        if (f.face > .2 && f.L > 9) for (const a of bays(f, 5.4).slice(0, -1)) fbox(f, a + 1.2, a + 4.2, H - .06, H - .02, .4, 1, '#f6f1df', bag.lamp);
      }
      yield;
      prism(offset(fp, -.3), fp.y + H + .1, fp.y + H + .28, '#8f918d'); roofKit(fp, H + .28, 22); parapet(fp, H + .28, '#c9cac6', .45);
      const box2 = frame([fp.cx - 6, fp.cz - 4], [fp.cx + 6, fp.cz - 4], fp.y, 0, -1); fbox(box2, 0, 12, H + .28, H + 2.6, -8, 0, '#cfd0cb', bag.tile); fbox(box2, -.2, 12.2, H + 2.6, H + 2.85, -8.2, .2, '#b9bab6');
      for (const [i, f] of fronts.slice(0, 2).entries()) { yield;
        const mid = f.L * (i ? .5 : .42), e = f.room(5.2);
        if (e > 2.5) {
          for (const a of [mid - 4.6, mid + 4.6]) column(f, a, e - .4, 3.7, .48, '#dfe3e0');
          fbox(f, mid - 5.2, mid + 5.2, 3.6, 3.9, -.3, e, '#d8d9d4');
          const r = art(768, 192, (x, W_, H_) => { x.fillStyle = '#8a3f8f'; x.fillRect(0, 0, W_, H_ * .66); x.fillStyle = '#9a9a9c'; x.fillRect(0, H_ * .66, W_, H_); x.fillStyle = '#fff'; fit(x, '湖 口 服 務 區', W_ / 2, H_ * .24, W_ - 40, 76, 900); fit(x, 'HU KOU SERVICE AREA', W_ / 2, H_ * .52, W_ - 80, 36, 700); fit(x, '購物　　休閒　　美食　　咖啡', W_ / 2, H_ * .83, W_ - 60, 32, 700); });
          const v = f.at(mid, e + .06, 3.75); signAt(v[0], v[1], v[2], f.nx, f.nz, 8.2, 2.05, r);
        }
        if (!i) letters(f, f.L * .76, f.room(2.7) + .1, H + .75, '湖口服務區', 1.5, '#d8327a', null);
      }
    },
    *泰安(fp) {
      const H = 9.4, pink = '#d5b7a8';
      for (const [fi, f] of fp.frames.entries()) {
        if (fi % 3 === 2) yield;
        if (f.L < 3) { wallq(f, 0, f.L, 0, H, 0, pink, bag.tile); continue; }
        wallq(f, 0, f.L, 0, .65, 0, '#8f8b86', bag.tile); glaze(f, 0, f.L, .65, 4.1, -.9, 4.2, 1.1, '#2c2a28');
        wallq(f, 0, f.L, 4.1, 5.6, -.2, pink, bag.tile); glaze(f, .2, f.L - .2, 5.6, 8.1, -.55, 4.2, 1.3); wallq(f, 0, f.L, 8.1, H, 0, pink, bag.tile);
        for (const a of bays(f, 6.5)) { column(f, a, -.25, H, .55, pink, bag.tile); column(f, a, -.75, 4.1, .34, '#3d2b26'); }
        const e = f.room(f.face > .2 ? 3.4 : .9), end = f === fronts[0] ? f.L - Math.max(9, Math.min(13, f.L * .34)) : f.L;
        fbox(f, -.2, end + .2, 4.2, 4.35, -.6, e, '#e9e4da'); fbox(f, -.2, end + .2, 4.35, 5.25, e - .4, e + .04, '#e7e2da', bag.tile);
        if (e > 2) for (const a of bays(f, 1.6).slice(1).filter(a => a < end)) fbox(f, a - .8, a - .74, 5.25, 6.3, e - .55, e - .49, '#4a5054');
        if (e > 2) { fbox(f, 0, end, 6.26, 6.34, e - .57, e - .47, '#4a5054'); fbox(f, 0, end, 5.75, 5.8, e - .55, e - .5, '#4a5054'); }
        if (f.face > .2) steps(f, .5, f.L - .5, f.room(2) - .7, 4);
      }
      yield;
      prism(offset(fp, -.2), fp.y + H - .15, fp.y + H, '#a8a298'); parapet(fp, H, '#ded8ce', .7); roofKit(fp, H, 24);
      const f = fronts[0]; if (!f) return;
      const e = f.room(1.6), w = Math.max(9, Math.min(13, f.L * .34)), a0 = f.L - w;
      const slant = (o0) => { const p = [f.at(a0, o0, 0), f.at(f.L, o0, 0), f.at(f.L, o0, 15.6), f.at(a0, o0, 12.4)]; bag.tile.quad(...p, rgb(pink), [[0, 0], [w / 2.4, 0], [w / 2.4, 6.5], [0, 5.2]]); };
      slant(e); slant(-1.5);
      for (const [a, h] of [[a0, 12.4], [f.L, 15.6]]) bag.tile.quad(f.at(a, -1.5, 0), f.at(a, e, 0), f.at(a, e, h), f.at(a, -1.5, h), rgb('#c9ab9d'), [[0, 0], [1, 0], [1, h / 2.4], [0, h / 2.4]]);
      V.quad(f.at(a0, -1.5, 12.4), f.at(f.L, -1.5, 15.6), f.at(f.L, e, 15.6), f.at(a0, e, 12.4), rgb('#e2ddd4'));
      const name_ = vertical('泰安服務區', 200, 960, null, '#1b1614', BRUSH); let v = f.at(a0 + w * .52, e + .06, 3.2); signAt(v[0], v[1], v[2], f.nx, f.nz, 1.9, 9.1, name_);
      const en = vertical('SERVICEAREA', 56, 640, '#e8e6e0', '#2a2a2a'); v = f.at(a0 + w * .52 + 1.7, e + .06, 3.6); signAt(v[0], v[1], v[2], f.nx, f.nz, .62, 6.2, en);
      const seal = art(96, 96, x => { x.fillStyle = '#eee'; x.fillRect(0, 0, 96, 96); x.strokeStyle = '#a8221c'; x.lineWidth = 6; x.strokeRect(6, 6, 84, 84); x.fillStyle = '#a8221c'; x.font = `900 36px ${BRUSH}`; x.fillText('泰', 62, 30); x.fillText('安', 62, 68); x.fillText('之', 30, 30); x.fillText('印', 30, 68); }); v = f.at(a0 + w * .26, e + .06, 3.6); signAt(v[0], v[1], v[2], f.nx, f.nz, .9, .9, seal);
      // lit roof sign and the glass lift tower
      const mid = a0 * .55, board = words(['泰安服務區', 'SERVICE AREA'], 768, 176, '#ffe9a6', '#8a4b10', BRUSH), eb = f.room(3.5); fbox(f, mid - 6.3, mid + 6.3, H - .1, H + 2.8, -.2, eb - .1, '#e8cf8c'); v = f.at(mid, eb, H); signAt(v[0], v[1], v[2], f.nx, f.nz, 12, 2.7, board);
      const red = words(['泰安服務區'], 640, 96, '#c32a24', '#ffffff'); v = f.at(mid, eb + .12, 4.32); signAt(v[0], v[1], v[2], f.nx, f.nz, 6.6, .95, red);
      const tw = 4.4, ta = Math.max(0, mid - 12), to = Math.min(5.4, f.room(5.4)), t = 15.5;
      if (to > 2.6) {
        const front = frame([f.at(ta, to, 0)[0], f.at(ta, to, 0)[2]], [f.at(ta + tw, to, 0)[0], f.at(ta + tw, to, 0)[2]], f.y, f.nx, f.nz);
        for (let h = .2; h < t; h += 2.6) wallq(front, 0, tw, h, Math.min(t, h + 2.6), 0, '#e8f2f6', bag.lift); for (const a of [0, 1.45, 2.95, tw]) fbox(front, a - .05, a + .05, .2, t, 0, .09, '#e6dcc0');
        for (const a of [0, tw]) { bag.lift.quad(f.at(ta + a, 0, .2), f.at(ta + a, to, .2), f.at(ta + a, to, t), f.at(ta + a, 0, t), rgb('#e8f2f6'), [[0, 0], [1, 0], [1, 6], [0, 6]]); fbox(f, ta + a - .1, ta + a + .1, 0, t, to - .15, to + .08, '#d8c9a8'); }
        for (let h = 2.6; h <= t; h += 2.6) fbox(f, ta - .15, ta + tw + .15, h, h + .16, -.1, to + .12, '#cbbb98');
        const apex = f.at(ta + tw / 2, to / 2, t + 3.4), c4 = [f.at(ta - .5, -.4, t), f.at(ta + tw + .5, -.4, t), f.at(ta + tw + .5, to + .4, t), f.at(ta - .5, to + .4, t)]; c4.forEach((p, i) => V.tri(p, c4[(i + 1) % 4], apex, rgb(i % 2 ? '#5d6a63' : '#72807a')));
      }
      // barrel-roofed walkway
      const we = f.room(7.5); if (we > 5.5) {
        const a1 = Math.max(3, ta - 1), b1 = a1 - 1, arc = i => [we - 2.6 + Math.cos(Math.PI * (1 - i / 8)) * 1.7, 2.9 + Math.sin(Math.PI * i / 8) * .85];
        for (let i = 0; i < 8; i++) { const [p, q] = arc(i), [r, s] = arc(i + 1); V.quad(f.at(0, p, q), f.at(b1, p, q), f.at(b1, r, s), f.at(0, r, s), rgb(i % 2 ? '#5b4a40' : '#6e5a4c')); }
        for (let a = .2; a <= b1; a += 3.5) for (const out of [we - 4.3, we - .9]) column(f, a, out, 2.95, .14, '#3f3431');
      }
    },
    *西螺(fp) {
      const H = 5.2, green = '#8f9c74';
      for (const [fi, f] of fp.frames.entries()) {
        if (fi % 3 === 2) yield;
        const front = f.face > .2;
        wallq(f, 0, f.L, 0, .5, 0, '#8d8a83');
        wallq(f, 0, f.L, .5, H, -.02, green, bag.rib, 2.4, 4.6); fbox(f, -.1, f.L + .1, H - .18, H, -.05, .14, '#cfd2c6');
        if (f.L > 8) for (const a of bays(f, 6)) fbox(f, a - .09, a + .09, 0, H, -.02, .16, '#7a8566');
        if (front && f.L > 9) for (let a = 2; a < f.L - 4; a += 7) { glaze(f, a, a + 2.4, 1.3, 2.9, .03, 4, .8, '#dfe2da'); fbox(f, a - .2, a + 2.6, 2.95, 3.12, 0, f.room(.7), '#dfe2da'); }
      }
      // gable roofs over the three wings of the footprint
      const wing = (s0, s1, d0, d1, alongS, rise, over) => {
        const c = (a, c_) => { const s = alongS ? lerp(s0 - over, s1 + over, a) : lerp(s0 - over, s1 + over, c_), d = alongS ? lerp(d0 - over, d1 + over, c_) : lerp(d0 - over, d1 + over, a), v = S(s, d + W(s) / 2); return v; }, up = (v, h) => [v[0], fp.y + h, v[2]];
        const len = alongS ? s1 - s0 : d1 - d0, n = Math.max(1, Math.round(len / 4));
        for (let i = 0; i < n; i++) for (const k of [0, 1]) { const a = i / n, c1 = (i + 1) / n, e0 = up(c(a, k), H - .1), e1 = up(c(c1, k), H - .1), r0 = up(c(a, .5), H + rise), r1 = up(c(c1, .5), H + rise); bag.rib.quad(e0, e1, r1, r0, rgb(i % 9 === 4 ? '#b3b9a8' : '#7e8a62'), [[a * len / 2.4, 0], [c1 * len / 2.4, 0], [c1 * len / 2.4, 2], [a * len / 2.4, 2]]); }
        for (const a of [0, 1]) { const p = up(c(a, over / ((alongS ? d1 - d0 : s1 - s0) + 2 * over)), H), q = up(c(a, 1 - over / ((alongS ? d1 - d0 : s1 - s0) + 2 * over)), H), r = up(c(a, .5), H + rise - .12); bag.rib.tri(p, q, r, rgb(green), [0, 0], [4, 0], [2, 1.4]); }
        for (const k of [0, .5, 1]) { const h = k === .5 ? H + rise + .06 : H - .1; beam(up(c(0, k), h), up(c(1, k), h), .11, '#c9ccc0'); }
      };
      const sd0 = [[203238.6, 203258, 85, 143.6, false, 3.1, .7], [203258, 203284, 87, 110.6, true, 2.6, .7], [203284, 203309.4, 84.4, 89.8, true, 1, .35]];
      for (const w of sd0) wing(...w);
      // back of the hall: condensers, ducts, cold-store huts and the grey fence
      for (const [fi, f] of fp.frames.entries()) {
        if (fi % 3 === 2) yield;
        if (f.L < 9 || f.near > 60) continue; const h = headOf(f), e = f.room(2.6);
        if (f.face <= .2 || f.L < 30) {
          for (let a = 2; a < f.L - 2; a += 1.5) { const v = f.at(a, .3, 3.1); if (R() < .6) { put(K.ac, v[0], v[1], v[2], h); fbox(f, a - .5, a + .5, 3.02, 3.1, 0, .55, '#565b5e'); } if (R() < .25) { fbox(f, a - .06, a + .06, 2.6, H + 1.6, .05, .18, '#c7cac4'); } }
          if (e > 1.8) for (let a = 1; a + 6.5 < f.L; a += 15) {
            fbox(f, a, a + 5.6, 0, 2.7, 0, e - .2, '#d4d6d0'); fbox(f, a - .15, a + 5.75, 2.7, 2.86, -.05, e, '#aeb1ab');
            for (const k of [.7, 3.2]) { fbox(f, a + k, a + k + 1.2, .15, 2.25, e - .2, e - .14, '#c2c5be'); fbox(f, a + k + 1, a + k + 1.08, 1.1, 1.35, e - .14, e - .08, '#555'); }
            const v = f.at(a + 2.7, e - 1, 2.86); put(K.ac, v[0], v[1], v[2], h, 1.3, 1.2, 1);
            fbox(f, a + 6, a + 9, 0, 2.2, e - .25, e - .18, '#565d61'); for (let q = 0; q < 3; q += .28) fbox(f, a + 6 + q, a + 6.1 + q, 0, 2.2, e - .18, e - .12, '#6a7175');
          }
          const d = f.at(f.L * .12, .7, H - .6); put(merge([box(1.1, .9, 1.4, 0, .45, 0, '#b9bec0'), box(.55, 3, .55, 0, 2.3, -.2, '#c6cbcd'), box(.7, .5, 1.1, 0, 3.9, .1, '#c6cbcd')]), d[0], d[1], d[2], h);
        }
      }
      // front canopy and the station name on roof edge and gable walls
      fronts.slice(0, 1).concat(M_.frames.filter(f => f.L > 30 && f.face <= .2).slice(0, 1)).forEach(f => {
        const e = f.room(4.6); if (e < 2) return;
        fbox(f, 1, f.L - 1, 3.5, 3.72, -.05, e, '#e6e6df'); fbox(f, 1, f.L - 1, 3.72, 4.1, e - .18, e, '#2f7d5b'); for (const a of bays(f, 7)) column(f, clamp(a, 1.3, f.L - 1.3), e - .35, 3.5, .2, '#dcdfd8');
        glaze(f, 3, f.L - 3, .1, 3.4, .06, 4.4, 1.3);
      });
      const faces = M_.frames.filter(f => f.L > 9).sort((a, c) => c.L * (c.face + 1.2) - a.L * (a.face + 1.2)).slice(0, 3);
      yield;
      const board = words(['西螺服務區', 'XILUO SERVICE AREA'], 896, 208, '#f3f4ee', '#1d5b44');
      for (const f of faces) { yield; const w = Math.min(13, f.L - 1), v = f.at(f.L / 2, .45, H + .15); fbox(f, f.L / 2 - w / 2 - .15, f.L / 2 + w / 2 + .15, H + .05, H + w / 4.3 + .3, .28, .42, '#55605a'); for (const k of [-.35, .35]) fbox(f, f.L / 2 + k * w - .08, f.L / 2 + k * w + .08, H - 1, H + .3, -.02, .3, '#55605a'); signAt(v[0], v[1], v[2], f.nx, f.nz, w, w / 4.3, board); }
    },
    *新營(fp) {
      const H = 4.4, brown = '#8d6a54', conc = '#b9b4a8';
      for (const [fi, f] of fp.frames.entries()) {
        if (fi % 3 === 2) yield;
        wallq(f, 0, f.L, 3.1, H, -.3, brown, bag.tile, 1.6, 1.6); wallq(f, 0, f.L, 0, .45, -.3, '#6f665c');
        if (f.L > 6 && f.face > -.3) { glaze(f, .25, f.L - .25, .45, 3.1, -.55, 4, 1.15); for (const a of bays(f, 4.6)) column(f, a, -.28, 3.2, .5, brown, bag.tile); } else { wallq(f, 0, f.L, .45, 3.1, -.3, brown, bag.tile, 1.6, 1.6); if (f.L > 4) for (const a of bays(f, 3.6).slice(0, -1)) glaze(f, a + .9, a + 2.4, 1.2, 2.6, -.27, 3, .75, '#cfd2cc'); }
        const e = f.room(f.face > .2 ? 1.9 : .8);
        fbox(f, -e, f.L + e, H - .15, H + .12, -.5, e - .25, '#a19c90'); fbox(f, -e * .7, f.L + e * .7, H - .35, H + .75, e - .3, e, conc);
        // green vertical slats in a slow wave along the parapet
        for (let a = .1, i = 0; a < f.L; a += .36, i++) { const h = 1.45 + .55 * Math.sin(a * .55) + (i % 2) * .16; fbox(f, a, a + .17, H + .9, H + .9 + h, e - .42, e - .3, i % 5 ? '#63b548' : '#8fce4e'); }
        for (const h of [H + .95, H + 2]) fbox(f, 0, f.L, h, h + .07, e - .5, e - .43, '#6f7568');
        for (const a of bays(f, 2.4)) fbox(f, a - .04, a + .04, H + .7, H + 2.7, e - .52, e - .44, '#6f7568');
      }
      yield;
      prism(offset(fp, -.3), fp.y + H - .1, fp.y + H + .1, '#8d897f'); roofKit(fp, H + .1, 20);
      const tower = frame([fp.cx - 3, fp.cz], [fp.cx + 3, fp.cz], fp.y, 0, -1); fbox(tower, 0, 6, H, H + 3.6, -5, 0, '#c9a59a', bag.tile); for (const [a, h] of [[1, 8], [4.6, 5]]) { beam(tower.at(a, -2, H + 3.6), tower.at(a, -2, H + 3.6 + h), .09, '#9aa0a4'); beam(tower.at(a - .6, -2, H + 3 + h), tower.at(a + .6, -2, H + 3 + h), .05, '#9aa0a4'); }
      for (const [i, f] of fronts.slice(0, 2).entries()) { yield;
        const w = Math.min(10, f.L - 2), mid = f.L / 2, e = f.room(7);
        if (e > 4) {
          for (const a of [mid - w / 2, mid + w / 2]) { column(f, a, e - .4, 6.2, .34, '#f1f1ec'); beam(f.at(a, .2, 6.1), f.at(a, e - .1, 6.1), .12, '#f1f1ec'); }
          for (let a = mid - w / 2 - .7; a <= mid + w / 2 + .71; a += (w + 1.4) / 8) fbox(f, a - .05, a + .05, 6.02, 6.14, 0, e, '#eef0ea');
          for (let q = .4; q <= e; q += 1.1) fbox(f, mid - w / 2 - .8, mid + w / 2 + .8, 6.14, 6.22, q - .05, q + .05, '#eef0ea');
          fbox(f, mid - w / 2 - .7, mid + w / 2 + .7, 6.23, 6.25, 0, e, '#b4cfd6');
          for (const s of [-1, 1]) { const x = mid + s * (w / 2 - .7), base = f.at(x, e - 1, 0); beam(base, f.at(x, e - 1, 3.2), .15, '#e7b416', 6); for (const [p, q] of [[-1.6, -1.8], [1.6, -1.2], [-1.2, 1], [1.4, .8]]) beam(f.at(x, e - 1, 2.6 + Math.abs(p) * .3), f.at(x + p, clamp(e - 1 + q, .3, e - .2), 6), .08, '#e7b416', 5); }
          steps(f, mid - w / 2 + 1, mid + w / 2 - 1, 1.4, 3);
        }
        const up = 7.05, q = f.room(1.6), sq = Math.min(1.7, (f.L - 1) / 5.6);
        for (const a of [mid - sq * 3, mid + sq * 3]) column(f, a, q - .25, up + sq, .2, '#dfe2e0');
        for (const h of [up - .2, up + sq + .06]) fbox(f, mid - sq * 3, mid + sq * 3, h, h + .14, q - .32, q - .18, '#dfe2e0');
        [...'新營服務區'].forEach((c, k) => { const v = f.at(mid + (2 - k) * sq * 1.13 * (f.nz * f.tx - f.nx * f.tz < 0 ? 1 : -1), q, up); signAt(v[0], v[1], v[2], f.nx, f.nz, sq, sq, words(c, 128, 128, '#1b3f96', '#ffffff')); });
        const v = f.at(mid, q, up - 1); signAt(v[0], v[1], v[2], f.nx, f.nz, sq * 4, .72, words('Xinying Service Area', 640, 96, '#5d646a', '#ffffff'));
      }
    },
    *仁德(fp) {
      const H = 4.7, wood = '#47342a', terra = '#bd5f3b';
      for (const [fi, f] of fp.frames.entries()) {
        if (fi % 3 === 2) yield;
        wallq(f, 0, f.L, 0, H, -.4, '#2e241e');
        if (f.L > 7 && f.face > -.2) {
          for (const [i, a] of bays(f, 4.8).slice(0, -1).entries()) { const n = f.L / Math.max(1, Math.round(f.L / 4.8)); if (i % 4 !== 3) glaze(f, a + .25, a + n - .25, .25, 2.8, -.36, 4.8, 1.1, '#2a2d2f'); else wallq(f, a, a + n, 0, 2.8, -.3, terra, bag.tile, 1.8, 1.8); }
        } else wallq(f, 0, f.L, 0, 2.8, -.3, terra, bag.tile, 1.8, 1.8);
        for (let h = 3.05; h < H; h += .3) fbox(f, 0, f.L, h, h + .14, -.32, -.08, wood);
        for (let a = .4; a < f.L; a += 1.2) fbox(f, a, a + .12, 3, H, -.1, .02, '#6a4d38');
        for (const a of bays(f, 4.8)) column(f, a, -.1, H, .46, '#7b6a5c');
        const e = f.room(f.face > .2 ? 2 : .6);
        fbox(f, -e, f.L + e, 2.85, 3.02, -.3, e, '#5a4436'); fbox(f, -.3, f.L + .3, H, H + .45, -.6, .35, '#3a2b23'); fbox(f, -.3, f.L + .3, H + .45, H + .55, -.6, .42, '#8b8580');
        if (f.L > 14) for (let a = 3; a < f.L - 6; a += 16) { fbox(f, a, a + 5, H + .5, H + 2.1, -2.2, -.2, terra, bag.tile); fbox(f, a - .3, a + 5.3, H + 2.1, H + 2.35, -2.4, .05, '#9c4a2e'); }
      }
      yield;
      prism(offset(fp, -.3), fp.y + H + .2, fp.y + H + .4, '#77726b'); roofKit(fp, H + .4, 14);
      // solar panels on steel frames above the roof
      const f0 = M_.frames.slice().sort((a, c) => c.L - a.L)[0];
      for (let row = 0; row < 3; row++) for (let a = 3; a < f0.L - 5; a += 5.2) {
        const d = -4 - row * 4.2, h = H + 2.3, c = f0.at(a + 2.4, d - 1.5, 0); if (!inside([c[0], c[2]], fp.pts)) continue;
        V.quad(f0.at(a, d, h), f0.at(a + 4.8, d, h), f0.at(a + 4.8, d - 3, h + .8), f0.at(a, d - 3, h + .8), rgb('#1d2b45'));
        for (let q = 0; q <= 4.8; q += 1.2) beam(f0.at(a + q, d, h + .03), f0.at(a + q, d - 3, h + .83), .03, '#a9b4bd');
        for (const q of [.2, 4.6]) { beam(f0.at(a + q, d - .2, H + .4), f0.at(a + q, d - .2, h), .06, '#8d9296'); beam(f0.at(a + q, d - 2.8, H + .4), f0.at(a + q, d - 2.8, h + .7), .06, '#8d9296'); }
      }
      for (const [i, f] of fronts.slice(0, 2).entries()) { yield;
        const w = Math.min(14, f.L - 2), a = f.L * (i ? .5 : .6), q = .5;
        const board = art(896, 240, (x, W_, H_) => { x.fillStyle = '#f7f8f6'; x.fillRect(0, 0, W_, H_); x.fillStyle = '#1b8fd0'; fit(x, '仁德服務區', W_ / 2, H_ * .38, W_ - 40, 150, 900); fit(x, 'Rende Service Area', W_ / 2, H_ * .8, W_ - 80, 70, 700); });
        for (const k of [-.4, 0, .4]) beam(f.at(a + k * w, q - .35, H), f.at(a + k * w, q - .35, H + 2), .09, '#8d9296');
        const v = f.at(a, q, H + .9); signAt(v[0], v[1], v[2], f.nx, f.nz, w * .8, w * .8 / 3.73, board);
        const mid = f.L * (i ? .25 : .3), e = f.room(4.5);
        if (e > 2.6) { for (const k of [-3, 3]) column(f, mid + k, e - .4, 3.5, .7, '#d9d6cc', bag.tile); fbox(f, mid - 3.8, mid + 3.8, 3.4, 3.95, -.3, e, '#e8e5da'); fbox(f, mid - 3.8, mid + 3.8, 3.55, 3.75, e - .02, e + .02, terra); }
      }
      // flag
      const f = fronts[0]; if (f) { const a = f.L * .18, p = f.at(a, .2, H); beam(p, [p[0], p[1] + 5.5, p[2]], .07, '#cfd3d6', 6); const flag = art(192, 128, x => { x.fillStyle = '#c8222c'; x.fillRect(0, 0, 192, 128); x.fillStyle = '#152c78'; x.fillRect(0, 0, 96, 64); x.fillStyle = '#fff'; x.beginPath(); for (let i = 0; i < 24; i++) { const r = i % 2 ? 13 : 26, t = i / 24 * 6.283; x.lineTo(48 + Math.cos(t) * r, 32 + Math.sin(t) * r); } x.fill(); }); signAt(p[0] + f.nz * .95, p[1] + 4.2, p[2] - f.nx * .95, f.nx, f.nz, 1.8, 1.2, flag); }
    },
  };
  if (M_) { prism(M_.pts, M_.y - podium - 1.6, M_.y + .03, '#8a867f'); yield* STYLE[name](M_); }
  yield;

  // ---- shop fronts: fascia boards, lit menu boxes, posters, banners
  if (M_) {
    const shops = SHOPS[name], [wallOut, y0, y1] = FASCIA[name];
    const fascia = []; for (const [i, t] of shops.entries()) { fascia.push(words(t, 384, 84, INKS[i][0], INKS[i][1], i % 2 ? BRUSH : FONT)); yield; }
    yield;
    const menus = [0, 1, 2].map(i => art(150, 200, (x, w, h) => { x.fillStyle = ['#f7edd2', '#fdf6e4', '#f2e3c4'][i]; x.fillRect(0, 0, w, h); x.fillStyle = INKS[i * 2 % 6][0]; x.fillRect(0, 0, w, 34); x.fillStyle = '#fff'; x.font = `900 22px ${FONT}`; x.fillText(['今日推薦', '人氣餐點', '冰涼飲品'][i], w / 2, 19); for (let q = 0; q < 6; q++) { const cx = 40 + (q % 2) * 70, cy = 62 + (q / 2 | 0) * 44; x.fillStyle = '#e8e2d4'; x.beginPath(); x.ellipse(cx, cy, 30, 17, 0, 0, 7); x.fill(); x.fillStyle = `hsl(${18 + (q * 37 + i * 61) % 80},55%,${38 + q * 4}%)`; x.beginPath(); x.ellipse(cx, cy - 2, 20, 11, 0, 0, 7); x.fill(); x.fillStyle = '#4a2a18'; x.font = `700 12px ${FONT}`; x.fillText(`${['招牌', '經典', '古早味', '手作', '特製', '季節'][q]} ${45 + q * 10}元`, cx, cy + 20); } })); yield;
    const posters = [['限定', '伴手禮', '#a8413a'], ['休息', '再上路', '#2f6a78'], ['在地', '好味道', '#6b7a2c']].map(([a, c, k]) => art(128, 180, (x, w, h) => { x.fillStyle = k; x.fillRect(0, 0, w, h); x.fillStyle = 'rgba(255,240,200,.85)'; x.beginPath(); x.arc(w / 2, 70, 40, 0, 7); x.fill(); x.fillStyle = k; x.font = `900 30px ${BRUSH}`; x.fillText(a, w / 2, 72); x.fillStyle = '#fff'; x.font = `900 32px ${FONT}`; x.fillText(c, w / 2, 140); }));
    yield;
    const flags = [['現做現賣', '#b4382f'], ['冰涼飲料', '#2b6a8e'], ['在地名產', '#c28a22']].map(([t, k]) => vertical(t, 96, 384, k, '#fff6e0'));
    yield;
    let n = 0;
    for (const f of M_.frames) {
      if (f.L < 6 || f.face < -.2 || (name === '西螺' && f.L >= 30)) continue; yield;
      const m = Math.max(1, Math.floor(f.L / 4.6)), w = f.L / m, out = wallOut + .09;
      for (let i = 0; i < m; i++, n++) {
        const a = (i + .5) * w, v = f.at(a, out + .1, y0), half = Math.min(w - .7, 3.6) / 2;
        fbox(f, a - half - .06, a + half + .06, y0 - .05, y1 + .05, out - .08, out + .08, '#3a342e'); signAt(v[0], v[1], v[2], f.nx, f.nz, half * 2, y1 - y0, fascia[n % fascia.length]);
        const p = f.at(a - half + .35, wallOut + .14, .95); signAt(p[0], p[1], p[2], f.nx, f.nz, .6, .85, posters[n % 3]);
        flat(bag.pool, ...f.at(a, 1.1, .12 + podium * 0), f.tx, f.tz, w * .62, 2.1, white, [0, 0, 1, 1]);
        const reach = Math.min(f.room(2.2), 1.5); if (reach < .7) continue;
        if (n % 2 === 0) { const c = a + half * .5; fbox(f, c - .5, c + .5, .42, 1.78, reach - .12, reach, '#2e3134'); for (const k of [-.4, .4]) fbox(f, c + k - .03, c + k + .03, 0, .45, reach - .09, reach - .03, '#555a5e'); const q = f.at(c, reach + .02, .48); signAt(q[0], q[1], q[2], f.nx, f.nz, .9, 1.22, menus[(n >> 1) % 3]); }
        else if (n % 4 === 1) { const c = a; fbox(f, c - 1.1, c + 1.1, 0, .92, reach - .75, reach - .1, '#8a6a4a'); fbox(f, c - 1.18, c + 1.18, .92, .99, reach - .8, reach - .02, '#d9d4c6'); for (let q = -.85; q < .9; q += .34) fbox(f, c + q, c + q + .24, .99, 1.12 + (q * 7 & 1) * .09, reach - .5, reach - .2, ['#c9803a', '#a94a3a', '#d8c27a', '#6f8a46'][(q * 9 + 20 | 0) % 4]); const q = f.at(c, reach - .09, .22); signAt(q[0], q[1], q[2], f.nx, f.nz, 1.9, .42, fascia[(n + 3) % fascia.length]); }
      }
      if (f.face > .2) for (let a = 2.2, i = 0; a < f.L - 1; a += 6.8, i++) {
        const reach = Math.min(look.depth - 1.7, f.room(look.depth)); if (reach < 2.5) continue; const p = f.at(a, reach, 0); if (clear(p[0], p[2]) < 8.6) continue;
        beam([p[0], p[1], p[2]], [p[0], p[1] + 2.75, p[2]], .025, '#c4c8ca'); beam(f.at(a, reach, 2.72), f.at(a + .66, reach, 2.72), .018, '#c4c8ca'); for (const k of [1, -1]) { const q = f.at(a + .35, reach + k * .006, .72); signAt(q[0], q[1], q[2], f.nx * k, f.nz * k, .6, 1.95, flags[(i + (a | 0)) % 3]); }
      }
    }
  }
  yield;

  if (M_) {
    for (let u = 100; u < b.L - 160; u += 6) {
      b.pos(u, 0, P); const h = P.h, rx = Math.cos(h), rz = Math.sin(h), dx = M_.cx - (P.x - o.x), dz = M_.cz - (P.z - o.z), far = Math.hypot(dx, dz);
      if (far > 120 || (dx * Math.sin(h) - dz * Math.cos(h)) / far < .8) continue; const k = dx * rx + dz * rz > 0 ? 9.6 : -9.6; b.pos(u + 24, k, P); const x = P.x - o.x, z = P.z - o.z; T.pos(b.at(b.s, u + 24), 0, P); const y = b.at(b.y, u + 24) - o.y - .1;
      if (clear(x, z) < 8.8 || fps.some(fp => inside([x, z], fp.pts))) continue;
      const nx = -Math.sin(h), nz = Math.cos(h), rot = Math.atan2(rz, rx);
      put(box(3.3, 9.4, .45, 0, 5, 0, PYLON[name]), x, y, z, rot); put(box(3.7, .35, .7, 0, 9.85, 0, '#e8e8e4'), x, y, z, rot); put(box(3.7, .4, .8, 0, .2, 0, '#8d8a83'), x, y, z, rot);
      const r = art(200, 620, (c, W_, H_) => { c.fillStyle = PYLON[name]; c.fillRect(0, 0, W_, H_); c.fillStyle = '#fff'; [...name + '服務區'].forEach((q, i) => { c.font = `900 96px ${FONT}`; c.fillText(q, W_ / 2, 62 + i * 104); }); c.font = `700 26px ${FONT}`; c.fillText('SERVICE AREA', W_ / 2, H_ - 36); });
      for (const s of [1, -1]) signAt(x + nx * s * .25, y + .6, z + nz * s * .25, nx * s, nz * s, 2.9, 9, r); break;
    }
  }
  // ---- a name board on the roof, turned to the drivers coming in
  if (M_ && /湖口|新營/.test(name)) {
    let uc = 0, e = 1e9; for (let u = 0; u < b.L; u += 3) { const d = Math.hypot(b.at(b.x, u) - o.x - M_.cx, b.at(b.z, u) - o.z - M_.cz); if (d < e) { e = d; uc = u; } }
    b.pos(Math.max(0, uc - 95), 0, P); const l = Math.hypot(P.x - o.x - M_.cx, P.z - o.z - M_.cz), nx = (P.x - o.x - M_.cx) / l, nz = (P.z - o.z - M_.cz) / l, H = name === '湖口' ? 7.6 : 8, y = M_.y + H, at = (a, h, k = 0) => [M_.cx + nz * a + nx * k, y + h, M_.cz - nx * a + nz * k];
    const board = words(name + '服務區', 640, 128, PYLON[name], '#ffffff'), v = at(0, 0, .14); signAt(v[0], v[1], v[2], nx, nz, 13, 2.6, board);
    bag.vc.quad(at(-6.6, -.1), at(6.6, -.1), at(6.6, 2.7), at(-6.6, 2.7), rgb('#4a5054')); for (const a of [-5, 5]) beam(at(a, -H * .45), at(a, 0), .12, '#70777b'); for (const a of [-4, 0, 4]) { beam(at(a, 2.7), at(a, 3.05, .8), .04, '#444'); fbox({ at: (p, q, h) => at(a + p, h, q) }, -.25, .25, 2.95, 3.1, .6, 1, '#fff2cf', bag.lamp); }
  }
  // ---- canopy of a filling station
  const fuel = (fp, look_) => {
    const h = 5, f = fp.frames.slice().sort((a, c) => c.L - a.L)[0], dep = Math.max(...fp.pts.map(p => -local(f, p[0], p[1])[1])), deck = offset(fp, .6);
    prism(deck, fp.y + h, fp.y + h + .95, look_.deck); const out = offset(fp, .68); prism(out, fp.y + h + .12, fp.y + h + .42, look_.band1); prism(out, fp.y + h + .42, fp.y + h + .62, look_.band2);
    for (const a of [f.L * .2, f.L * .8]) {
      const q = -dep / 2; column(f, a, q, h, .65, look_.post, bag.tile); fbox(f, a - 1.2, a + 1.2, 0, .2, q - 3.6, q + 3.6, '#c9c5bb');
      for (const k of [-2.4, 2.4]) {
        fbox(f, a - .45, a + .45, .2, 1.75, q + k - .3, q + k + .3, '#e6e7e3'); fbox(f, a - .46, a + .46, 1.75, 2.15, q + k - .32, q + k + .32, look_.band1); fbox(f, a - .3, a + .3, 1.15, 1.55, q + k - .32, q + k + .32, '#1a2a33');
        for (const m of [-.55, .55]) beam(f.at(a + m, q + k, 1.4), f.at(a + m, q + k, .5), .04, '#111');
        const v = f.at(a, q + k + Math.sign(k) * 1.4, 0); put(K.cone, v[0], v[1], v[2], 0);
      }
      for (const k of [-3.3, 3.3]) { const v = f.at(a + 1, q + k, 0); put(K.bollard, v[0], v[1], v[2], 0, 2, 1.3, 2); }
    }
    for (let a = 3; a < f.L - 3; a += 5) for (const q of [.25, .75]) fbox(f, a, a + 1.4, h - .06, h - .01, -dep * q - .5, -dep * q + .5, '#fbf7e6', bag.lamp);
    const sign_ = words('加油站　' + name, 512, 96, look_.band1, '#ffffff'); for (const q of fp.frames.slice().sort((a, c) => c.face - a.face).slice(0, 1)) { const v = q.at(q.L / 2, .76, h + .14); signAt(v[0], v[1], v[2], q.nx, q.nz, Math.min(7, q.L), .75, sign_); }
  };
  const FUEL = { 湖口: { deck: '#bdbcb4', band1: '#2f7d55', band2: '#d5d3c8', post: '#2f7d55' }, 西螺: { deck: '#e2e2dc', band1: '#2f7d55', band2: '#d9a21c', post: '#d8dad4' }, 新營: { deck: '#e6e6e0', band1: '#c9372c', band2: '#2a5d9c', post: '#e0ddd2' }, 仁德: { deck: '#eef0ee', band1: '#2253a4', band2: '#c9302c', post: '#d8c9a8' } };

  // ---- the other buildings
  for (const q of blds) {
    const fp = fps[q.i]; if (q === main) continue;
    yield;
    if (q.k === 'fuel') { fuel(fp, FUEL[name] ?? FUEL.湖口); continue; }
    if (Math.min(...fp.frames.map(f => f.near)) > 120) { prism(fp.pts, fp.y - .4, fp.y + 7, '#bfc1bd'); for (const f of fp.frames) { for (let a = 2; a < f.L - 3; a += 4.5) for (const h of [1.2, 4]) wallq(f, a, a + 2.4, h, h + 1.5, .04, '#48565e'); } parapet(fp, 7, '#8d9092', .8); continue; }
    if (q.n === '福德祠') { prism(fp.pts, fp.y, fp.y + 3, '#a8453a'); prism(offset(fp, 1), fp.y + 3, fp.y + 3.35, '#d98a24'); prism(offset(fp, -.6), fp.y + 3.35, fp.y + 4.2, '#c9701c'); for (const f of fp.frames) { wallq(f, f.L * .3, f.L * .7, 0, 2.3, .04, '#3a1c14'); } continue; }
    prism(fp.pts, fp.y - 1.6, fp.y + .03, '#8a867f');
    let style = 'house', H = 4 + (q.i % 3) * .7;
    if (name === '仁德' && fp.frames.length <= 6 && q.i === 3) { style = 'pink'; H = 11.5; }
    if (name === '泰安' && (q.i === 0 || q.i === 3)) { style = 'wing'; H = 7.6; }
    if (name === '新營' && q.i === 1) style = 'shed';
    if ((name === '湖口' && q.i === 6) || (name === '新營' && q.i === 6)) style = 'arcade';
    if (style === 'shed' || style === 'arcade') {
      const roof = style === 'shed' ? '#4e5256' : '#c2c3bf', h = style === 'shed' ? 3.7 : 3.4;
      for (const f of fp.frames) { for (const a of bays(f, 4)) { const v = f.at(a, -.3, 0); if (clear(v[0], v[2]) > 7.9) column(f, a, -.3, h, .24, style === 'shed' ? '#d9dad6' : '#9b9d98'); } fbox(f, -.5, f.L + .5, h, h + .3, -.6, Math.min(.5, f.room(.5)), roof); if (style === 'shed') for (let a = .3; a < f.L; a += .5) fbox(f, a, a + .14, h - .9, h, -.35, -.25, '#8a5b3c'); }
      prism(offset(fp, -.5), fp.y + h + .05, fp.y + h + .2, roof);
      const fr = fp.frames.slice().sort((a, c) => c.L - a.L)[0];
      for (let a = 2.5; a < fr.L - 2; a += 4.2) { const v = fr.at(a, -3, 0); if (clear(v[0], v[2]) > 9) { fbox(fr, a - 1.3, a + 1.3, 0, 1, -4, -2.6, '#8d8f93'); fbox(fr, a - 1.35, a + 1.35, 1, 1.12, -4.1, -2.5, '#c9a46a'); fbox(fr, a - 1.4, a + 1.4, 2.3, 2.8, -4.1, -3.9, ['#c3362f', '#2f7f5a', '#d99a1c'][(a | 0) % 3]); put(K.people[(a * 7 | 0) % 8], v[0], v[1], v[2], headOf(fr)); } }
      continue;
    }
    const wk = style === 'pink' ? '#e29a8a' : style === 'wing' ? '#dccabb' : look.minor[q.i % 2];
    for (const [j, f] of fp.frames.entries()) {
      if (j % 3 === 2) yield;
      wallq(f, 0, f.L, 0, H, 0, wk, bag.tile); fbox(f, -.06, f.L + .06, 0, .3, -.02, .08, '#77746d');
      const n = Math.floor(f.L / 3.2), floors = Math.max(1, Math.floor(H / 3.1));
      for (let i = 0; i < n; i++) for (let k = 0; k < floors; k++) {
        const a = (f.L - n * 3.2) / 2 + i * 3.2 + .7, h = k * 3.1 + (k ? .9 : .2), door = !k && (i + q.i) % 4 === 1, w = 1.8, top = door ? 2.5 : h + 1.35;
        if (style === 'wing' && f.face > 0) { glaze(f, a - .4, a + w + .4, h, h + 2.1, .03, 3, .9, '#8a7d70'); continue; }
        wallq(f, a, a + w, door ? .3 : h, top, .02, '#8fa0aa', bag.glass, 2.4, 2.2);
        const fk = '#e4e2da'; fbox(f, a - .1, a, door ? .3 : h, top, 0, .14, fk); fbox(f, a + w, a + w + .1, door ? .3 : h, top, 0, .14, fk); fbox(f, a - .15, a + w + .15, top, top + .12, 0, .22, fk); if (!door) fbox(f, a - .15, a + w + .15, h - .1, h, 0, .2, '#b9b6ae'); fbox(f, a + w / 2 - .025, a + w / 2 + .025, door ? .3 : h, top, .02, .07, '#555b5f');
      }
      if (f.L > 6 && (q.i + (f.L | 0)) % 2) { const v = f.at(f.L * .8, .25, H - 1.3); put(K.ac, v[0], v[1], v[2], headOf(f)); }
      if (style === 'wing') fbox(f, -.3, f.L + .3, 3.3, 3.55, -.1, f.room(1.6), '#e9e4da');
    }
    prism(fp.pts, fp.y + H - .05, fp.y + H + .05, style === 'pink' ? '#9a8c84' : '#8f8d87'); parapet(fp, H, style === 'pink' ? '#c4735f' : wk, .55); roofKit(fp, H + .05, 5);
    if (q.n === '駕駛人休息室') { const f = fp.frames.slice().sort((a, c) => c.face - a.face)[0]; letters(f, f.L / 2, .2, 2.8, '駕駛人休息室', .7, '#ffffff', '#1c4f9c'); }
    if (style === 'pink') fp.frames.filter(f => f.L > 6 && f.face > 0).slice(0, 1).forEach(f => letters(f, f.L / 2, .2, 6.9, '旅客服務中心', .8, '#7a2a20', '#f6efe6'));
  }
  yield;

  // ---- station landmarks
  const spot = (s, d, r) => { const dD = d + W(s) / 2; return free(s, dD, r) && !inBld(s, dD, r) ? S(s, dD) : null; };
  const seek = (s, d, r) => { for (let k = 0; k < 60; k++) { const a = k * 2.4, q = k * .7, v = spot(s + Math.cos(a) * q, d + Math.sin(a) * q, r); if (v) return v; } return null; };
  if (name === '湖口') {
    const v = seek(60004, 40, 4.5); if (v) {
      const H = 46, w = h => lerp(3.4, .9, h / H), at = (x, h, z) => [v[0] + x * w(h), v[1] + h, v[2] + z * w(h)];
      for (const [x, z] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) beam(at(x, 0, z), at(x, H, z), .14, '#8d949a');
      for (let h = 0; h < H; h += 3.2) { const t = Math.min(H, h + 3.2), c = (h / 3.2) % 2 ? '#a3a9ae' : '#868d93'; for (const k of [-1, 1]) { beam(at(-1, h, k), at(1, t, k), .06, c); beam(at(1, h, k), at(-1, t, k), .06, c); beam(at(k, h, -1), at(k, t, 1), .06, c); beam(at(k, h, 1), at(k, t, -1), .06, c); beam(at(-1, t, k), at(1, t, k), .06, c); beam(at(k, t, -1), at(k, t, 1), .06, c); } }
      for (const h of [33, 39, 45]) { put(cyl(2.1, 2.1, .12, 0, 0, 0, '#777e84', 12), v[0], v[1] + h, v[2], 0); for (let i = 0; i < 8; i++) put(box(.3, 1.9, .14, 0, .9, 2.2, '#dfe2e0'), v[0], v[1] + h, v[2], i * .785); }
      beam([v[0], v[1] + H, v[2]], [v[0], v[1] + H + 5, v[2]], .09, '#c33'); for (const [x, z] of [[1, 0], [-1, 0], [0, 1]]) put(cyl(.6, .6, .25, 0, 0, 0, '#e4e6e3', 12, Math.PI / 2), v[0] + x * 1.8, v[1] + 28, v[2] + z * 1.8, x);
      put(box(6, 3, 5, 0, 1.5, 0, '#cfd0ca'), v[0] + 6, v[1], v[2], 0);
    }
    for (let i = 0; i < 5; i++) { const f = fronts[0]; if (!f) break; const v = f.at(3 + i * 7, Math.min(look.depth - .8, f.room(look.depth)), 0); if (clear(v[0], v[2]) > 8.5) put(K.stop, v[0], v[1], v[2], headOf(f)); }
  }
  if (name === '泰安' && fronts[0]) {
    const f = fronts[0];
    // carousel
    let v = null; for (const [a, q] of [[-9, 9], [f.L + 9, 9], [-9, 15], [f.L + 8, 17], [f.L * .2, 20]]) { const p = f.at(a, q, 0); if (clear(p[0], p[2]) > 13) { v = p; break; } }
    if (v) {
      put(cyl(4.3, 4.5, .45, 0, .22, 0, '#d8d4cc', 24), v[0], v[1], v[2], 0); put(cyl(.35, .35, 3.6, 0, 2.2, 0, '#e9d9b0', 10), v[0], v[1], v[2], 0);
      for (let i = 0; i < 16; i++) { const a = i / 16 * 6.283, c = i % 2 ? '#f4f2ee' : '#d98f9a', p = (t, r, h) => [v[0] + Math.cos(t) * r, v[1] + h, v[2] + Math.sin(t) * r], a1 = a + .3927; V.tri(p(a, 4.6, 3.9), p(a1, 4.6, 3.9), p(a, .1, 6), rgb(c)); V.quad(p(a, 4.6, 3.45), p(a1, 4.6, 3.45), p(a1, 4.6, 3.9), p(a, 4.6, 3.9), rgb(c)); }
      for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283, x = v[0] + Math.cos(a) * 3.1, z = v[2] + Math.sin(a) * 3.1; beam([x, v[1] + .4, z], [x, v[1] + 3.7, z], .045, '#c9a43c'); put(merge([box(.34, .45, 1, 0, 1.35, 0, '#f4f2ee'), box(.22, .6, .25, 0, 1.75, -.45, '#f4f2ee'), box(.2, .22, .45, 0, 2.05, -.65, '#f4f2ee'), ...[-1, 1].flatMap(k => [box(.09, .55, .11, k * .11, .92, -.35, '#e8e4dc', .4), box(.09, .55, .11, k * .11, .92, .38, '#e8e4dc', -.4)]), box(.36, .12, .4, 0, 1.6, .05, ['#c3362f', '#2a5d9c', '#2f7f5a', '#d99a1c'][i % 4])]), x, v[1] + (i % 2) * .25, z, a + Math.PI); }
    }
    // A-frame timber cafe
    for (const [a, q] of [[f.L + 11, 4], [-16, 4], [f.L + 8, 24], [-12, 22]]) {
      const c = f.at(a, q, 0); if (clear(c[0], c[2]) < 13) continue; const tx = f.tx, tz = f.tz, nx = f.nx, nz = f.nz, p = (x, h, z) => [c[0] + tx * x + nx * z, c[1] + h, c[2] + tz * x + nz * z];
      for (const k of [-1, 1]) { V.quad(p(k * 4.2, 0, -3.5), p(k * 4.2, 0, 3.5), p(0, 6.2, 3.5), p(0, 6.2, -3.5), rgb('#7a4e2c')); for (let z = -3.5; z <= 3.5; z += .9) beam(p(k * 4.3, 0, z), p(-k * .35, 6.7, z), .09, '#a87444'); }
      for (const z of [-3.1, 3.1]) { V.tri(p(-3.9, 0, z), p(3.9, 0, z), p(0, 5.8, z), rgb('#c99a63')); }
      const gf = frame([p(-2.2, 0, 3.15)[0], p(-2.2, 0, 3.15)[2]], [p(2.2, 0, 3.15)[0], p(2.2, 0, 3.15)[2]], c[1], nx, nz); glaze(gf, 0, 4.4, .1, 2.6, 0, 4.4, 1.1, '#5a3a20'); const s_ = p(0, 2.75, 3.24); signAt(s_[0], s_[1], s_[2], nx, nz, 3, .6, words('咖啡　COFFEE', 480, 96, '#4a2e18', '#f4e2b8')); break;
    }
    // stepped retaining walls bedded in the hillside behind
    for (const d0 of [328, 337, 346]) for (let s = 131900; s < 132130; s += 6) {
      const d = D([[s, d0]])[0][1]; if (!free(s, d, 3) || inBld(s + 3, d, 4)) continue;
      const a = S(s, d), c = S(s + 6, d0 + W(s + 6) / 2), h = Math.max(1.3, S(s + 3, d + 4)[1] - (a[1] + c[1]) / 2), up = (v, y) => [v[0], v[1] + y, v[2]];
      bag.tile.quad(up(a, -.8), up(c, -.8), up(c, h), up(a, h), rgb('#a39c8d'), [[0, 0], [2.5, 0], [2.5, h / 2.4], [0, h / 2.4]]);
      beam(up(a, h), up(c, h), .16, '#c4beb0'); put(K.bed(['#3f6b2c', '#547d36', '#2f5424']), (a[0] + c[0]) / 2, (a[1] + c[1]) / 2 + h, (a[2] + c[2]) / 2, Math.atan2(c[2] - a[2], c[0] - a[0]), 3, 2, 1.2);
    }
  }
  if (name === '西螺') {
    // dark arched canopy over the walkway from the truck park
    const f = M_.frames.filter(q => q.L > 8).sort((a, c) => c.face - a.face)[0];
    if (f) { const m = f.L * .3, e = f.room(8); if (e > 5) for (let z = 1.5; z <= e - .6; z += 1.4) { let prev = null; for (let i = 0; i <= 10; i++) { const t = Math.PI * i / 10, p = f.at(m - Math.cos(t) * 2.6, z, Math.sin(t) * 1.3 + 2.5); if (prev) beam(prev, p, .07, '#2c2f31'); else beam(p, [p[0], f.y, p[2]], .07, '#2c2f31'); if (i === 10) beam(p, [p[0], f.y, p[2]], .07, '#2c2f31'); prev = p; } } }
  }
  if (name === '仁德') {
    { let uc = 0, e_ = 1e9; for (let u = 0; u < b.L; u += 3) { const d = Math.hypot(b.at(b.x, u) - o.x - M_.cx, b.at(b.z, u) - o.z - M_.cz); if (d < e_) { e_ = d; uc = u; } }
      search: for (const du of [-85, -105, -65, -130, 60, 85, -160]) for (const e of [-23, 23, -30, 30]) {
        const u = uc + du, s_ = b.at(b.s, u), d_ = b.at(b.d, u) + e, p = [[s_ - 10, d_ - 6], [s_ + 10, d_ - 6], [s_ + 10, d_ + 6], [s_ - 10, d_ + 6]];
        if (u > 0 && p.every(q => free(q[0], q[1], 2) && !inBld(q[0], q[1], 2))) { fuel(footprint({ p }), FUEL.仁德); plazaKeep.push([s_ - 13, s_ + 13, d_ - W(s_) / 2 - 9, d_ - W(s_) / 2 + 9]); break search; }
      }
    }
    // solar roofs over part of the car park
    for (const [s0, d0] of [[309084, 28], [309104, 28], [309012, 26]]) for (let s = s0; s < s0 + 16; s += 5.4) {
      const q = D([[s, d0], [s + 5, d0], [s + 5, d0 + 5.4], [s, d0 + 5.4]]); if (!q.every(v => free(v[0], v[1], .5))) continue; const c = q.map(([x, y], i) => S(x, y, i < 2 ? 2.9 : 3.5));
      V.quad(...c, rgb('#22314c')); for (let i = 0; i <= 4; i++) beam([lerp(c[0][0], c[1][0], i / 4), lerp(c[0][1], c[1][1], i / 4) + .05, lerp(c[0][2], c[1][2], i / 4)], [lerp(c[3][0], c[2][0], i / 4), lerp(c[3][1], c[2][1], i / 4) + .05, lerp(c[3][2], c[2][2], i / 4)], .035, '#aab4bc');
      for (const i of [0, 3]) beam([c[i][0], c[i][1], c[i][2]], [c[i][0], S(s, q[i][1])[1], c[i][2]], .1, '#d8dbd6');
    }
    // mosaic arch in its basin
    const f = fronts[0]; if (f) for (const a of [f.L + 7, -7, f.L * .85]) {
      const c = f.at(a, 6, 0); if (clear(c[0], c[2]) < 12) continue;
      put(cyl(4, 4.1, .45, 0, .22, 0, '#e4e0d6', 24), c[0], c[1], c[2], 0); put(cyl(3.3, 3.3, .08, 0, .5, 0, '#55585a', 22), c[0], c[1], c[2], 0);
      const hues = ['#2f8a6a', '#d9822b', '#e3c35a', '#3a6fa8', '#4a3a34', '#b8402f']; let prev = null; for (let i = 0; i <= 14; i++) { const t = Math.PI * i / 14, p = [c[0] - f.tx * Math.cos(t) * 2.3, c[1] + .5 + Math.sin(t) * 2.5, c[2] - f.tz * Math.cos(t) * 2.3]; if (prev) beam(prev, p, .42 + .12 * Math.sin(t), hues[(i * 5) % 6], 8); prev = p; }
      break;
    }
  }
  yield;

  // ---- forecourt paving, kerbs, furniture and people
  {
    const tint = col(look.tint), crowd = [], R2 = rng((b.s0 | 0) + 5);
    for (const { f, depth, up } of plazas) {
      yield;
      const n = Math.ceil((f.L + 3) / 2), m = Math.ceil(depth / 2), ok = (i, j) => { if (i < 0 || j < 0 || i >= n || j >= m) return false; const a = -1.5 + i * 2 + 1, c = j * 2 + 1; for (const [da, dc] of [[0, 0], [-1, -1], [1, -1], [1, 1], [-1, 1]]) { const v = f.at(a + da, c + dc, 0); if (clear(v[0], v[2]) < 7.7) return false; } const v = f.at(a, c, 0); return !fps.some(fp => inside([v[0], v[2]], fp.pts)); };
      for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) {
        if (!j && i % 7 === 6) yield;
        if (!ok(i, j)) continue; const a = -1.5 + i * 2, c = j * 2, q = [f.at(a, c, up), f.at(a + 2, c, up), f.at(a + 2, c + 2, up), f.at(a, c + 2, up)];
        bag.pave.quad(...q, tint.clone().multiplyScalar(.93 + .14 * noise((q[0][0]) / 6, q[0][2] / 6)), q.map(v => [v[0] / 2.6, v[2] / 2.6]));
        for (const [di, dj, p0, p1] of [[0, 1, [a, c + 2], [a + 2, c + 2]], [-1, 0, [a, c], [a, c + 2]], [1, 0, [a + 2, c], [a + 2, c + 2]]]) {
          if (ok(i + di, j + dj)) continue; const x = f.at(p0[0], p0[1], 0), y = f.at(p1[0], p1[1], 0), dark = name === '新營' || name === '湖口';
          if (podium) bag.tile.quad([x[0], x[1] - podium - 1, x[2]], [y[0], y[1] - podium - 1, y[2]], [y[0], y[1] + up, y[2]], [x[0], x[1] + up, x[2]], rgb('#b4ab9c'), [[0, 0], [1, 0], [1, 1], [0, 1]]);
          for (let k = 0; k < 4; k++) { const p = [lerp(x[0], y[0], k / 4), x[1], lerp(x[2], y[2], k / 4)], r = [lerp(x[0], y[0], (k + 1) / 4), y[1], lerp(x[2], y[2], (k + 1) / 4)]; beam([p[0], p[1] + .08, p[2]], [r[0], r[1] + .08, r[2]], .14, dark ? (k % 2 ? '#1c1c1c' : name === '湖口' ? '#d9822b' : '#e8bc1a') : '#b9b7b0'); }
        }
      }
      yield;
      // furniture along the outer edge, people behind a rail on the side the cars pass
      const h = headOf(f), out = f.nz * f.tx - f.nx * f.tz < 0 ? 0 : Math.PI, far = f.face > .2 && f.L > 12;
      for (let a = 1, i = 0; a < f.L; a += 2.1, i++) {
        const reach = Math.min(depth - .4, f.room(depth)); if (reach < 3) break; const v = f.at(a, reach, up), w = f.at(a, reach - 1.1, up), ok_ = p => clear(p[0], p[2]) > 8.2 && !fps.some(fp => inside([p[0], p[2]], fp.pts));
        if (far && ok_(v)) { if (a % 10 < 7.5) put(K.rail, v[0], v[1], v[2], h); if (R2() < .55 && ok_(w)) put(K.people[R2() * 8 | 0], w[0] + R2() * .6 - .3, w[1], w[2] + R2() * .6 - .3, h + out + R2() * 1.2 - .6, 1, .93 + R2() * .12, 1); }
        const q = f.at(a, reach * .55, up); if (!ok_(q)) continue;
        if (i % 6 === 1) { put(K.bench, q[0], q[1], q[2], h + out + Math.PI); if (R2() < .7) put(K.sitters[R2() * 4 | 0], q[0] + f.tx * (R2() - .5), q[1], q[2] + f.tz * (R2() - .5), h + out + Math.PI + Math.PI); }
        else if (i % 6 === 2) put(K.bins[i % 3], q[0], q[1], q[2], h + out);
        else if (i % 6 === 4 && reach > 4.5) { if (name === '湖口') { put(K.planter('#e27a1e'), q[0], q[1], q[2], 0); crowd.push(q); } else { const turn = R2() * 3; put(K.umbrellas[(i + (name === '泰安' ? 2 : 0)) % 4], q[0], q[1], q[2], turn); for (let k = 0; k < 4; k += 2) { const a = turn + k * Math.PI / 2; put(K.sitters[(i + k) % 4], q[0] - Math.sin(a) * .75, q[1], q[2] + Math.cos(a) * .75, a); } } if (R2() < .7) { const p = [q[0] + .9, q[1], q[2] + .5]; if (ok_(p)) put(K.people[R2() * 8 | 0], p[0], p[1], p[2], R2() * 6); } }
        else if (R2() < .22) put(K.people[R2() * 8 | 0], q[0], q[1], q[2], R2() * 6);
      }
      // vending machines against the wall
      if (f.face > 0 && f.L > 14 && f.room(2) > 1.4) for (const [k, c] of [[0, '#c8272e'], [1, '#1d6fb8'], [2, '#e8e8e4']]) {
        const a = f.L - 2.2 - k * 1.1; fbox(f, a - .48, a + .48, 0, 1.95, .1, .85, c); wallq(f, a - .36, a + .24, .75, 1.75, .87, '#cfe0e8', bag.glass, 1.2, 1); fbox(f, a + .28, a + .4, .9, 1.4, .85, .88, '#222');
      }
    }
    // plant boxes along the walls
    for (const f of M_?.frames ?? []) if (f.L > 8 && name !== '西螺') for (let a = 1.5; a < f.L - 1.5; a += name === '泰安' ? 9 : 5.5) { const e = f.room(2.6); if (e < 2) break; const v = f.at(a, Math.min(e, 2.9) - .3, .1); put(box(1.6, .5, .6, 0, .25, 0, '#8d877c'), v[0], v[1], v[2], headOf(f)); put(K.bed(name === '新營' ? ['#c2187a', '#d9368f', '#3d7a30'] : ['#3f7a2e', '#59933a', '#a8322a']), v[0], v[1] + .4, v[2], headOf(f), .8, 1.4, .6); }
    g.userData.crowd = crowd;
  }
  yield;

  // ---- parking: bays, numbers, vehicles, islands
  if (name === '西螺') plazaKeep.push([203270, 203287, 100, 172]);
  const trees = [[], [], [], []], junipers = [], palms = [], blooms = [], hedges = [], taken = new Set();
  const tree = (v, kind, s, sy) => { if (clear(v[0], v[2]) < 12.5) return; const [t, w, h] = kind ?? look.trees[R() * look.trees.length | 0], q = .82 + R() * .36; trees[t].push([v[0], v[1] - .05, v[2], R() * 6, w * q * (s ?? 1), h * q * (sy ?? s ?? 1), w * q * (s ?? 1)]); if (name === '泰安' && t === 2 && q < 1 && R() < .5) put(K.banyanRoot, v[0], v[1], v[2], R() * 6, q * 1.2, q, q * 1.2); };
  const bayTaken = (pts) => pts.some(([x, z]) => taken.has(`${Math.floor(x / 2.2)},${Math.floor(z / 2.2)}`));
  const vehicles = [];
  let lotNo = 0;
  for (const q of lots) {
    const Sx = q.p.map(v => v[0]), E = q.p.map(v => v[1]), s0 = Math.min(...Sx), s1 = Math.max(...Sx), d0 = Math.min(...E), d1 = Math.max(...E), semi = /聯結/.test(q.n), big = semi || /大型/.test(q.n), factory = /普利司通/.test(q.n);
    const alongS = s1 - s0 >= d1 - d0, U0 = alongS ? s0 : d0, U1 = alongS ? s1 : d1, V0 = alongS ? d0 : s0, V1 = alongS ? d1 : s1, wide = semi ? 3.6 : big ? 3.8 : 2.5, depth = semi ? 16.5 : big ? 12.5 : 5.5, aisle = big ? 9 : 6, at = (u, v, up) => alongS ? S(u, v, up) : S(v, u, up), sdOf = (u, v) => alongS ? [u, v] : [v, u];
    const blue = !big && !factory && lotNo === 0; let rowNo = 0, count = 0; if (!big) lotNo++;
    for (let v = V0 + .4, k = 0; v + depth * .8 <= V1; v += k++ % 2 ? depth + aisle : depth) {
      yield;
      let run = false, n = 0; const inner = k % 2 ? v : v + depth, mouth = k % 2 ? v + depth : v; rowNo++;
      for (let u = U0 + .8; u + wide <= U1; u += wide) {
        const corners = [[u, v], [u + wide, v], [u + wide, v + depth], [u, v + depth], [u + wide / 2, v + depth / 2]].map(([a, c]) => sdOf(a, c)), mid = corners[4];
        const ok = inside(mid, q.p) && corners.every(([s, d]) => free(s, d, .1) && !inBld(s, d, 1)) && !corners.some(([s, d]) => { const p = S(s, d); return inPlaza(p[0], p[2], .2); }) && !plazaKeep.some(([a, c, e, f]) => mid[0] > a && mid[0] < c && mid[1] - W(mid[0]) / 2 > e && mid[1] - W(mid[0]) / 2 < f);
        const pts = ok && corners.map(([s, d]) => { const p = S(s, d); return [p[0], p[2]]; }), cpt = ok && [[pts[4][0], pts[4][1]], [(pts[0][0] + pts[4][0]) / 2, (pts[0][1] + pts[4][1]) / 2], [(pts[2][0] + pts[4][0]) / 2, (pts[2][1] + pts[4][1]) / 2]];
        if (!ok || bayTaken(cpt)) { if (run) { line(at(u, v, .025), at(u, v + depth, .025), .13, '#e8e8e2'); island(u + .9, v + depth / 2, depth); run = false; } continue; }
        cpt.forEach(([x, z]) => taken.add(`${Math.floor(x / 2.2)},${Math.floor(z / 2.2)}`));
        if (!run) { island(u - .9, v + depth / 2, depth); run = true; }
        const c = at(u + wide / 2, v + depth / 2, .02), e = at(u + wide, v + depth / 2, .02), tl = Math.hypot(e[0] - c[0], e[2] - c[2]), tx = (e[0] - c[0]) / tl, tz = (e[2] - c[2]) / tl;
        const isBlue = blue && rowNo === 1 && n < 4;
        if (isBlue) { flat(bag.paint, c[0], c[1] - .006, c[2], tx, tz, wide / 2 - .08, depth / 2 - .08, rgb('#486a8e')); flat(inks, c[0], c[1] + .006, c[2], tx, tz, .65, .65, white, wheelchair); }
        line(at(u, v, .025), at(u, v + depth, .025), isBlue ? .2 : .12, '#e8e8e2'); line(at(u, inner, .025), at(u + wide, inner, .025), .12, '#e8e8e2');
        if (!big) { for (const off of [-.6, .6]) { const w = at(u + wide / 2 + off, k % 2 ? v + .65 : v + depth - .65, 0); put(box(.55, .12, .18, 0, .06, 0, '#e3b21c'), w[0], w[1], w[2], Math.atan2(tz, tx)); } }
        if (!big && !factory) { const num = 'ABCD'[(lotNo - 1) % 4] + (rowNo * 20 + n), w = at(u + wide / 2, k % 2 ? mouth - .5 : mouth + .5, .03); const dir = k % 2 ? -1 : 1; [...num].forEach((ch, i) => flat(inks, w[0] + dir * tx * (i - (num.length - 1) / 2) * .34, w[1], w[2] + dir * tz * (i - (num.length - 1) / 2) * .34, dir * tx, dir * tz, .16, .3, white, glyph[ch])); }
        else if (big && n % 2 === 0) line(at(u + wide / 2, mouth + (k % 2 ? -3 : 3), .025), at(u + wide / 2, mouth + (k % 2 ? -1 : 1), .025), .3, '#e8c11c');
        n++; count++;
        if (R() < (big ? .12 : .3)) { const w = at(u + wide / 2 + R() - .5, v + depth * (.3 + R() * .4), .012); flat(bag.blot, w[0], w[1], w[2], tx, tz, .5 + R() * .9, .7 + R() * 1.4, white, [0, .5, .5, 1]); }
        if (R() < (big ? .58 : factory ? .75 : .66) && !(isBlue && R() < .8)) {
          const kind = semi ? ['semi', 'semi', 'semiblue', 'tanker', 'semi'][R() * 5 | 0] : big ? (name === '泰安' || R() < .45 ? 'coach' : 'boxtruck') : ['sedan', 'sedan', 'sedan', 'suv', 'suv', 'hatch', 'mpv', 'pickup'][R() * 8 | 0];
          const flip = R() < (big ? .25 : .4), jig = (R() - .5) * (big ? .03 : .07), w = at(u + wide / 2 + (R() - .5) * .25, v + depth / 2 + (R() - .5) * (big ? 1.2 : .4) + (kind === 'boxtruck' ? .5 : 0), 0);
          vehicles.push([kind, R() * 8 | 0, w, Math.atan2(tz, tx) + (flip ^ (k % 2) ? Math.PI : 0) + jig]);
        }
      }
      if (run) { const u = U0 + .8 + Math.floor((U1 - U0 - .8) / wide) * wide; line(at(u, v, .025), at(u, v + depth, .025), .13, '#e8e8e2'); island(u + .9, v + depth / 2, depth); }
      if (k % 2 === 0 && count) for (let u = U0 + 8; u < U1 - 6; u += 16) { const w = at(u, v - aisle / 2, .03), e = at(u + 2, v - aisle / 2, .03); if (clear(w[0], w[2]) > 9 && inside(sdOf(u, v - aisle / 2), q.p)) { line(w, e, .2, '#e8e8e2'); const tx = (e[0] - w[0]) / 2, tz = (e[2] - w[2]) / 2; bag.paint.tri([e[0] - tz * .5, e[1], e[2] + tx * .5], [e[0] + tx * 1.1, e[1], e[2] + tz * 1.1], [e[0] + tz * .5, e[1], e[2] - tx * .5], rgb('#e8e8e2')); } }
    }
    function island(u, v, len) {
      const [s, d] = sdOf(u, v); if (!free(s, d, len / 2) || inBld(s, d, 1.5)) return; const c = S(s, d); if (inPlaza(c[0], c[2], .5)) return;
      const e = at(u + 1, v, 0), h = Math.atan2(e[2] - c[2], e[0] - c[0]), dark = name === '新營' || name === '湖口';
      put(box(1.3, .2, len - .4, 0, .1, 0, '#b9b6ad'), c[0], c[1], c[2], h); put(box(1.02, .04, len - .7, 0, .22, 0, '#4e6b33'), c[0], c[1], c[2], h);
      if (dark) for (let i = 0; i < 6; i++) for (const k of [-.66, .66]) put(box(.04, .21, len / 14, k, .1, (i - 2.5) * len / 7, i % 2 ? '#181818' : '#e4b518'), c[0], c[1], c[2], h);
      if (!inSight(c[0], c[2]) && R() < (name === '泰安' ? .5 : .75)) tree(c, M_ && Math.hypot(c[0] - M_.cx, c[2] - M_.cz) > 100 ? [R() < .5 ? 0 : 2, .95, .9] : null, big ? .9 : .8, big ? .9 : .82);
      else put(K.bed(['#3f7a2e', '#59933a', '#7a9a32']), c[0], c[1] + .18, c[2], h + Math.PI / 2, len / 2.4, 1, 1);
    }
    yield;
  }
  // coaches and a few small trucks waiting at the kerb in front of the hall
  for (const [i, f] of fronts.slice(0, 2).map(f => lift(f, -podium)).entries()) {
    const e = look.depth + 2.3, a = f.L + 7, v = f.at(a, e, 0); let ok = true; for (const k of [-6, 0, 6]) { const p = f.at(a + k, e, 0); ok &&= clear(p[0], p[2]) > 10 && !fps.some(fp => inside([p[0], p[2]], fp.pts)); }
    if (ok && !/新營|仁德/.test(name)) vehicles.push([i ? 'boxtruck' : 'coach', (b.s0 | 0) % 5, v, Math.atan2(f.tz, f.tx) + Math.PI / 2]);
    for (let t = -3; t < f.L; t += 2) { const p = f.at(t, look.depth + .7, .025); if (clear(p[0], p[2]) > 8) line(p, f.at(t + 2, look.depth + .7, .025), .14, '#d8262b'); }
    // zebra crossing from the car park to the doors
    const m = f.L * .3; for (let q = look.depth + .5; q < look.depth + 9; q += 1.05) { const p = f.at(m, q, .028); if (clear(p[0], p[2]) > 9.5) line(f.at(m - 2.2, q, .028), f.at(m + 2.2, q, .028), .55, name === '仁德' ? '#3f9a62' : '#e8e8e2'); }
    for (let k = 0; k < 9; k++) { const p = f.at(m - 7 + k * .55, look.depth + .3, .1); if (Math.abs(k - 4) > 2 && clear(p[0], p[2]) > 8.2) put(K.bollard, p[0], p[1], p[2], 0); }
    // speed hump across the front road
    const hu = f.L * .86; for (let k = 0; k < 14; k++) { const p = f.at(hu, look.depth + 1 + k * .4, 0); if (clear(p[0], p[2]) > 8.6) fbox(f, hu - .22, hu + .22, 0, .07, look.depth + 1 + k * .4, look.depth + 1.4 + k * .4, k % 2 ? '#1a1a1a' : '#e3b41c'); }
    for (let t = 0; t < 8; t++) line(f.at(f.L + 1 + t * .9, look.depth + 1, .028), f.at(f.L + 2.6 + t * .9, look.depth + 4, .028), .28, name === '湖口' ? '#d9822b' : '#e8e8e2');
  }
  yield;
  const hides = (x, z) => fronts.slice(0, 3).some(f => { const [a, c] = local(f, x, z); return c > 1 && c < f.near + 3 && a > -4 - c * .5 && a < f.L + 4 + c * .5; });
  for (let i = 0; i < vehicles.length; i++) { const [kind, c, w, h] = vehicles[i]; if (/semi|coach|boxtruck|tanker/.test(kind) && hides(w[0], w[2])) continue; bag.shine.stamp(parkedGeo(kind, c, clear(w[0], w[2]) >= 19), w[0], w[1], w[2], h); if (i % 3 === 2) yield; }
  flush('shine', true, mats.shine); yield 'frame'; yield;

  // ---- tall lamp masts in the car parks
  { let n = 0; const seen = [];
    for (let k = 0; k < 500 && n < 16; k++) {
      const s = lerp(b.sMin + 10, b.sMax - 10, R()), d = W(s) + 10 + R() * Math.max(10, b.dMax - 20 - W(s)); if (!free(s, d, 1.5) || inBld(s, d, 4) || !paved.has(`${Math.round(s / CELL)},${Math.round(d / CELL)}`)) continue; const v = S(s, d);
      if (inSight(v[0], v[2]) || inPlaza(v[0], v[2], 1) || seen.some(q => Math.hypot(q[0] - v[0], q[2] - v[2]) < 30)) continue; seen.push(v); n++;
      const H = name === '泰安' ? 18 : 12; put(cyl(.09, .2, H, 0, H / 2, 0, '#b4babc', 8), v[0], v[1], v[2], 0); put(cyl(.32, .36, .5, 0, .25, 0, '#8d8a83', 8), v[0], v[1], v[2], 0);
      flat(bag.pool, v[0], v[1] + .06, v[2], 1, 0, 8, 8, white, [0, 0, 1, 1]);
      for (let j = 0; j < 4; j++) { put(box(.07, .07, 1.3, 0, H, .65, '#a9b0b3'), v[0], v[1], v[2], j * Math.PI / 2 + .4); bag.lamp.stamp(box(.35, .14, .6, 0, H - .05, 1.35, '#fff6dc'), v[0], v[1], v[2], j * Math.PI / 2 + .4); }
    }
  }
  yield;
  // ---- planting
  const rows = (s, d, kind, scale, sy) => { const v = spot(s, d, 3.2); if (v && !inSight(v[0], v[2]) && !inPlaza(v[0], v[2], 1) && !taken.has(`${Math.floor(v[0] / 2.2)},${Math.floor(v[2] / 2.2)}`)) tree(v, kind, scale, sy); };
  for (const v of g.userData.crowd ?? []) trees[0].push([v[0], v[1] + .3, v[2], R() * 6, .48, .55, .48]);
  if (name === '西螺') for (let q = 203262; q < 203330; q += 8) { const v = spot(q, 116 + R() * 2, 2.5); if (v) tree(v, [3, 1.05, 1.05]); }
  if (name === '西螺') for (const d of [16, 40, 59]) for (let s = 203222; s < 203380; s += 13) { const v = spot(s, d + (R() - .5) * 2, 3); if (v && !inPlaza(v[0], v[2], 1)) tree(v, [0, 2.1, 1.15]); }
  if (name === '泰安') { for (let s = 131800; s < 132240; s += 13) for (const d of [121, 160, 198, 356, 368, 382]) rows(s + R() * 4, d + R() * 5, R() < .6 ? [2, 1.7, 1.45] : [0, 1.2, 1.1]); for (let s = 131810; s < 132230; s += 5.5) { const v = spot(s, 124 + (R() < .5 ? 0 : 46) + R() * 3, 1.5); if (v && !inSight(v[0], v[2]) && R() < .5) junipers.push([v[0], v[1], v[2], R() * 6, 1, .8 + R() * .5, 1]); } }
  if (name === '仁德') for (let s = 308960; s < 309200; s += 10) { rows(s, 90 + R() * 6, null); rows(s, 118 + R() * 14, null, 1.15); }
  yield;
  for (const f of M_?.frames ?? []) if (f.L > 8) {
    yield;
    const front = f.face > .2;
    for (let a = 0; a <= f.L; a += 6) {
      const p = f.at(a, look.depth - 1.2, .1); if (clear(p[0], p[2]) < 9) continue;
      if (name === '新營' && front) { palms.push([p[0], p[1], p[2], R() * 6, 1.1, 1.3 + R() * .35, 1.1]); put(K.bed(['#8c1f4a', '#a8325a', '#6f7a2a']), p[0] + f.tx * 2, p[1], p[2] + f.tz * 2, headOf(f), 1.3, 1.3, 1); const q = f.at(a + 3, look.depth - 2.4, .1); if (clear(q[0], q[2]) > 9) blooms.push([q[0], q[1], q[2], R() * 6, 1, 1 + R() * .3, 1]); }
      else if (name === '湖口' && !front) { if (a % 12 === 0) tree(p, [0, .9, .75]); }
      else if (name === '泰安' && front && a % 18 === 0) palms.push([p[0], p[1], p[2], R() * 6, .9, .8, .9]);
      else if (name === '仁德' && front && a % 12 === 6) tree(p, [3, 1.05, 1]);
    }
    if (name !== '新營' && name !== '仁德') for (let a = 2; a < f.L; a += 7) { const e = front ? -1 : 6 + R() * 8, p = f.at(a, e, 0); if (e > 0 && clear(p[0], p[2]) > 10 && !fps.some(fp => inside([p[0], p[2]], fp.pts)) && !inSight(p[0], p[2]) && !taken.has(`${Math.floor(p[0] / 2.2)},${Math.floor(p[2] / 2.2)}`)) tree(p); }
  }
  for (let i = 0, n = 0; i < 2600 && n < (name === '新營' ? 140 : name === '泰安' ? 130 : 190); i++) {
    if (i % 300 === 299) yield;
    const s = lerp(b.sMin - 60, b.sMax + 60, R()), d = W(s) + 7 + R() * (b.dMax + 60 - W(s)), k = `${Math.round(s / CELL)},${Math.round(d / CELL)}`; if (paved.has(k) || !free(s, d, 3.5) || inBld(s, d, 6)) continue;
    const v = S(s, d, -.3); if (inSight(v[0], v[2]) || inPlaza(v[0], v[2], 2)) continue; n++;
    if ((name === '新營' || name === '仁德') && R() < .25) palms.push([v[0], v[1], v[2], R() * 6, 1, 1 + R() * .4, 1]); else tree(v, [R() < .55 ? 0 : 2, 1, .95], .9 + R() * .35);
  }
  yield;
  if (M_ && /湖口|西螺|仁德/.test(name)) for (let u = 60, i = 0; u < b.L - 60; u += name === '西螺' ? 7 : 11, i++) for (const side of [-1, 1]) {
    if (i % 8 === 7) yield;
    b.pos(u, side * (16 + R() * 3), P); const x = P.x - o.x, z = P.z - o.z, s = b.at(b.s, u), far = Math.hypot(x - M_.cx, z - M_.cz);
    if (far > 210 || clear(x, z) < 15 || inBld(s, b.at(b.d, u) + side * 17, 5) || fps.some(fp => inside([x, z], fp.pts)) || inPlaza(x, z, .5)) continue;
    // keep a clear sight line from the loop to the doors
    if (far < 110 && fronts.slice(0, 3).some(f => { const [a, c] = local(f, x, z); return a > -8 && a < f.L + 8 && c > 0 && c < f.near + 4 && (name !== '仁德' || i % 3); })) continue;
    let d = b.at(b.d, u), sn = s; { const h = T.heading(s), q = T.pos(s, d, {}), dx = P.x - q.x, dz = P.z - q.z; sn += dx * Math.sin(h) - dz * Math.cos(h); d += dx * Math.cos(h) + dz * Math.sin(h); }
    if (d < W(sn) + 8 || taken.has(`${Math.floor(x / 2.2)},${Math.floor(z / 2.2)}`)) continue; taken.add(`${Math.floor(x / 2.2)},${Math.floor(z / 2.2)}`); b.pos(u, 0, P); const y = P.y - .1 - o.y, v = [x, y, z]; tree(v, [3, .95 + R() * .25, 1.05 + R() * .2]);
    if (far < 120) hedges.push([x, y - .2, z, R() * 6, 1.1, .8, 1.1]);
  }
  yield;
  if (name === '新營' && M_) for (let u = 50, i = 0; u < b.L - 50; u += 7, i++) for (const side of [-1, 1]) {
    if (i % 12 === 11) yield;
    b.pos(u, side * 10.6, P); const x = P.x - o.x, z = P.z - o.z, far = Math.hypot(x - M_.cx, z - M_.cz); if (far > 170 || clear(x, z) < 9.6 || fps.some(fp => inside([x, z], fp.pts)) || inPlaza(x, z, .2)) continue;
    const y = P.y - .1 - o.y; if (i % 3 === 0) blooms.push([x, y - .35, z, R() * 6, .95, .85 + R() * .2, .95]); else hedges.push([x, y - .15, z, R() * 6, 1.05, .9, 1.05]);
  }
  yield;
  for (let u = 40; u < b.L; u += 1.6) for (const e of [-9, 9]) { if (noise(u / 40, e + b.s0) < .42) continue; b.pos(u, e, P); const x = P.x - o.x, z = P.z - o.z; if (clear(x, z) < 8.6) continue; const s = b.at(b.s, u), d = b.at(b.d, u); T.pos(s, d, P); if (d + e < W(s) + 7 || fps.some(fp => inside([x, z], fp.pts)) || inPlaza(x, z, 1.5) || inSight(x, z) || taken.has(`${Math.floor(x / 2.2)},${Math.floor(z / 2.2)}`)) continue; hedges.push(on(u, e, -.2, R(), .9, .55 + R() * .25, .9)); }
  yield;
  for (const l of [...trees, hedges, blooms, junipers]) { let n = 0; for (const v of l) if (!hides(v[0], v[2])) l[n++] = v; l.length = n; }
  yield;
  trees.slice(0, 3).forEach((l, k) => { inst(TREES[k][0], M.leaf, l, true); inst(TREES[k][1], M.prop, l); }); inst(K.canopy, M.leaf, trees[3], true); inst(K.trunk, mats.vc, trees[3]); inst(hedge, M.leaf, hedges); inst(K.fan, mats.vc, palms, true); inst(K.juniper, mats.vc, junipers, true); if (blooms.length) inst(K.flower('#c21c80', 5), mats.vc, blooms, true);
  yield;
  for (const k of ['vc', 'tile', 'rib']) { flush(k, true); yield 'frame'; }
  yield;
  for (const [k, mat] of [['glass'], ['lift'], ['paint'], ['conc'], ['pave', mats.pave[look.pave]], ['blot'], ['pool'], ['lamp', M.lamp]]) { flush(k, false, mat); yield 'frame'; }
  const t = new THREE.CanvasTexture(atlas); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  g.userData.signs = [];
  for (const [bg, extra] of [[signs, {}], [inks, { polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6 }]]) {
    const mat = new THREE.MeshStandardMaterial({ map: t, emissive: '#fff', emissiveMap: t, emissiveIntensity: .1, alphaTest: .35, alphaToCoverage: true, roughness: .6, ...extra }); const m = bg.mesh(mat); if (m) { m.userData.own = true; g.add(m); if (bg === signs) g.userData.signs.push(mat); }
  }
}
