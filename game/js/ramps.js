import * as THREE from 'three';
import { clamp, lerp, smooth, rng, zone, STAGES } from './track.js';
import { M, tools } from './world.js';
import { Branch } from './rest.js';
import { PLANTS, COLS, leafMat } from './verge.js';
const EDGE = 5.2, U0 = 40, GRID = [0, 1, 2, 3, 4, 5].map(k => [k * 8, k % 2 ? -2.4 : 2.4]);
export const START_U = U0;

export class Ramp extends Branch {
  constructor(T, q) {
    super(T, { name: q.name, s0: q.s0, s1: q.s1, fun: q.fun, pts: q.pts });
    const on = q.kind === 'on', n = this.n;
    Object.assign(this, { kind: q.kind, ic: q.ic, fin: q.fin, ramp: true, dMax: -1e9, extra: 0 });
    if (on) this.s0 = this.s1 - this.L; else this.s1 = this.s0 + this.L;
    this.d0 = this.d1 = on ? this.d[n - 1] : this.d[0];
    const rise = i => { const f = i / (n - 1) * (q.h.length - 1), j = Math.min(f | 0, q.h.length - 2); return lerp(q.h[j], q.h[j + 1], f - j); };
    // height only builds up once the ramp has left the mainline, so the gore stays flat
    const free = new Array(n); for (let k = 0, top = 0; k < n; k++) { const i = on ? n - 1 - k : k; free[i] = top = Math.max(top, smooth(12, 24, this.d[i] - T.width(this.s[i]))); }
    let y = this.y.map((v, i) => v + rise(i) * free[i]); const floor = this.s.map((s, i) => T.at(T.up, s) > 4 ? -1e9 : Math.max(...[-6, 0, 6].map(e => T.ground(s, this.d[i] + e))) + .25);
    y = y.map((v, i) => Math.max(v, floor[i])); for (let k = 0; k < 3; k++) y = y.map((v, i) => Math.max(floor[i], i > 3 && i < n - 4 ? y.slice(i - 4, i + 5).reduce((a, b) => a + b, 0) / 9 : v)); this.y = y;
    if (!on) for (let i = 0; i < n; i++) this.v[i] = Math.min(this.v[i], Math.sqrt(20 * Math.max(0, this.L - 12 - i * this.step)));
    const hit = []; for (let k = 0; k < n; k++) { const i = on ? n - 1 - k : k, w = T.width(this.s[i]); if (this.d[i] - 6.6 < w + 3.6 && this.d[i] + 6.6 > w + 2.8) hit.push(this.s[i]); else if (hit.length) break; }
    const a = Math.min(...hit) - 6, b = Math.max(...hit) + 6; this.mouth = [[a, b], [b, b]];
  }
  lo() { return -EDGE; }
  hi() { return EDGE; }
  dist(x, z) { return super.dist(x, z) - 18; }
  pos(u, e, o = {}) {
    const c = clamp(u, 0, this.L), h = this.at(this.h, c), out = u - c; o.x = this.at(this.x, c) + Math.cos(h) * e + Math.sin(h) * out; o.z = this.at(this.z, c) + Math.sin(h) * e - Math.cos(h) * out; o.y = this.at(this.y, c) + .02; o.h = h; return o;
  }
}
export const loadRamps = (T, data) => {
  const all = data.map(q => new Ramp(T, q)), on = all.filter(r => r.kind === 'on'), off = all.filter(r => r.kind === 'off');
  STAGES.forEach((S, i) => { S[0] = on[i].s1; S[1] = off[i].s0; });
  return { on, off };
};

const { canvas, fit, panel, unit, lampPole, lampHead } = tools, col = h => new THREE.Color(h), DS = THREE.DoubleSide;
const chev = canvas(128, 128, (x, w, h) => { x.fillStyle = '#f2c40f'; x.fillRect(0, 0, w, h); x.strokeStyle = '#111'; x.lineWidth = 24; for (const o of [-8, 46]) { x.beginPath(); x.moveTo(22 + o, 10); x.lineTo(66 + o, 64); x.lineTo(22 + o, 118); x.stroke(); } });
const chevM = [false, true].map(f => { const t = chev.clone(); if (f) { t.repeat.x = -1; t.offset.x = 1; } return new THREE.MeshStandardMaterial({ map: t, side: DS, roughness: .6 }); });
const check = canvas(512, 128, (x, w, h) => { const c = h / 4; for (let r = 0; r < 4; r++) for (let e = 0; e < w / c; e++) { x.fillStyle = (r + e) % 2 ? '#141414' : '#f4f4ee'; x.fillRect(e * c, r * c, c, c); } });
const checkM = new THREE.MeshStandardMaterial({ map: check, roughness: .7, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6 });
const cone = (() => { const g = new THREE.CylinderGeometry(.04, .2, .75, 8).translate(0, .42, 0); return g; })(), coneM = new THREE.MeshStandardMaterial({ color: '#f26a1b', roughness: .6, emissive: '#5a2000' });
const barrel = new THREE.CylinderGeometry(.45, .45, 1, 12).translate(0, .5, 0), face = new THREE.PlaneGeometry(1.5, 1.5);
export const LAMP_OFF = new THREE.Color('#2c0a0a'), LAMP_ON = new THREE.Color(1.4, 0, 0);
const dark = new THREE.MeshStandardMaterial({ color: '#14161a', roughness: .5 }), lampDisc = new THREE.CircleGeometry(.3, 20);
const lit = new THREE.MeshBasicMaterial({ color: '#2cff7a', side: DS, toneMapped: false }), unlit = new THREE.MeshStandardMaterial({ color: '#2a1a12', side: DS });
const paintM = new THREE.MeshStandardMaterial({ roughness: .7 }), grassM = new THREE.MeshStandardMaterial({ map: canvas(256, 256, (x, w, h) => { x.fillStyle = '#5f7a3c'; x.fillRect(0, 0, w, h); for (let i = 0; i < 2600; i++) { x.fillStyle = `rgba(${60 + Math.random() * 90 | 0},${95 + Math.random() * 70 | 0},${40 + Math.random() * 30 | 0},.55)`; x.fillRect(Math.random() * w, Math.random() * h, 2 + Math.random() * 4, 2 + Math.random() * 7); } }), roughness: 1, side: DS });
grassM.map.wrapS = grassM.map.wrapT = THREE.RepeatWrapping;

const stain = M.conc.clone(); stain.color.set('#8f8d86');
const disc = new THREE.CircleGeometry(.12, 10), discM = new THREE.MeshStandardMaterial({ color: '#ff8a1c', emissive: '#c85a00', emissiveIntensity: .45, side: DS });
const tank = new THREE.CylinderGeometry(.5, .5, 1, 10).translate(0, .5, 0), tankM = new THREE.MeshStandardMaterial({ color: '#c4cacd', metalness: .7, roughness: .3 });
const EXIT = [['', ''], ['52', '蘆竹　桃園機場'], ['71', '楊梅端'], ['99', '竹南　後龍'], ['125', '造橋　頭屋'], ['150', '三義'], ['165', '台中系統'], ['207', '員林　埔鹽　草屯'], ['235', '斗六　虎尾'], ['264', '嘉義'], ['299', '下營系統'], ['327', '仁德　台南'], ['349', '岡山'], ['373', '高雄航空站　中山四路']];
const shield = (x, X, Y, r) => { x.fillStyle = '#fff'; for (let i = 0; i < 5; i++) { const a = i * 1.2566 - 1.5708; x.beginPath(); x.arc(X + Math.cos(a) * r * .55, Y + Math.sin(a) * r * .55, r * .52, 0, 7); x.fill(); } x.beginPath(); x.arc(X, Y, r * .6, 0, 7); x.fill(); x.fillStyle = '#111'; fit(x, '1', X, Y + r * .06, r, r * 1.15, 900); };
const exitSign = (ic, w, h, sub) => panel(w, h, '#00693e', (x, a, c) => { const [num, to] = EXIT[ic]; shield(x, c * .26, c * .3, c * .19); x.fillStyle = '#fff'; fit(x, to, a * .48, c * .34, a * .52, c * .34, 900); x.fillStyle = '#ffd200'; x.fillRect(a - c * .62, 16, c * .55, c * .32); x.fillStyle = '#111'; fit(x, num, a - c * .345, 16 + c * .17, c * .48, c * .25, 900); x.fillStyle = '#ffd23a'; fit(x, sub, a / 2, c * .74, a - 60, c * .25, 900); });

export function buildRamp(b) {
  const T = b.T, on = b.kind === 'on', g = new THREE.Group(), o = b.pos(b.L / 2, 0), P = {}, X = new THREE.Object3D();
  const sign = (p, x, y, z, ry) => { p.position.set(x - o.x, y - o.y, z - o.z); p.rotation.set(0, -ry, 0, 'YXZ'); g.add(p); return p; };
  const W = s => T.width(s), sAt = u => b.at(b.s, u), over = u => b.at(b.d, clamp(u, 0, b.L)) - W(sAt(u)), up = u => T.at(T.up, sAt(u));
  const inst = (geo, mat, l, shadow) => { if (!l.length) return; const m = new THREE.InstancedMesh(geo, mat, l.length); l.forEach(([x, y, z, h, sx = 1, sy = 1, sz = 1, c], i) => { X.position.set(x - o.x, y - o.y, z - o.z); X.rotation.set(0, -h, 0); X.scale.set(sx, sy, sz); X.updateMatrix(); m.setMatrixAt(i, X.matrix); if (c) m.setColorAt(i, c); }); m.castShadow = !!shadow; m.receiveShadow = true; m.computeBoundingSphere(); g.add(m); };
  const at = (u, e, y = 0, dh = 0, ...r) => { b.pos(u, e, P); return [P.x, P.y + y, P.z, P.h + dh, ...r]; }, sd = (s, d, y = 0, dh = 0, ...r) => { T.pos(s, d, P); return [P.x, P.y + y, P.z, P.h + dh, ...r]; };
  const mesh = (v, uv, ix, mat, c) => { if (!ix.length) return; const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); if (uv) q.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); if (c) q.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); q.setIndex(ix); q.computeVertexNormals(); const m = new THREE.Mesh(q, mat); m.receiveShadow = true; g.add(m); return m; };
  // prof(u) gives [e, height, world height] points, or null for a gap
  const ribbon = (prof, mat, u0 = 0, u1 = b.L, st = 3, uv = (u, e) => [e / 3.65, u / 4]) => {
    const v = [], t = [], c = [], ix = [], n = Math.max(1, Math.ceil((u1 - u0) / st)); let prev = -1;
    for (let i = 0; i <= n; i++) { const u = lerp(u0, u1, i / n), pr = prof(u); if (!pr) { prev = -1; continue; } const k = v.length / 3; pr.forEach(([e, y, abs], j) => { b.pos(u, e, P); v.push(P.x - o.x, (abs ?? P.y + y) - o.y, P.z - o.z); t.push(...uv(u, e, j)); c.push(1, 1, 1); }); if (prev >= 0) for (let j = 0; j < pr.length - 1; j++) ix.push(prev + j, prev + j + 1, k + j, prev + j + 1, k + j + 1, k + j); prev = k; }
    return mesh(v, t, ix, mat, mat.vertexColors ? c : null);
  };
  const inner = u => { const d = b.at(b.d, u), w = W(sAt(u)); return d - w < 14.8 ? Math.min(5.9, w + 2.9 - d) : -5.9; };
  ribbon(u => { const a = inner(u); return [0, .25, .5, .75, 1].map(k => [lerp(a, 5.9, k), 0]); }, M.road);
  const line = (e, w, mat, show, u0 = 0, u1 = b.L) => ribbon(u => show(over(u)) ? [[e - w / 2, .014], [e + w / 2, .014]] : null, mat, u0, u1);
  line(-4.9, .18, M.yellow, v => v - 4.9 > .3); line(4.9, .18, M.white, v => v + 4.9 > .5);
  for (let u = 2; u < b.L - 6; u += 10) if (over(u) > 2.5 && (!on || u > 110) && (on || Math.abs(u - b.fin) > 6)) line(0, .15, M.white, () => true, u, u + 4);
  // gore: hatching between the mainline edge line and the ramp edge line
  { const v = [], ix = []; for (let u = 0; u < b.L; u += 4) { const gap = over(u) - 5; if (gap < 1.2 || gap > 9.5 || Math.abs(b.at(b.y, u) - T.roadY(sAt(u))) > .6) continue; const a = -5.2 - gap + .5, c = -5.2, m = (a + c) / 2, lean = on ? -2 : 2; for (const [p, q] of [[a, m], [c, m]]) { const k = v.length / 3; for (const [du, e] of [[0, p], [.7, p], [lean + .7, q], [lean, q]]) { b.pos(u + du, e, P); v.push(P.x - o.x, P.y + .016 - o.y, P.z - o.z); } ix.push(k, k + 1, k + 2, k, k + 2, k + 3); } } const m = M.white.clone(); m.side = DS; m.userData.shared = true; mesh(v, null, ix, m); }
  const outerOk = u => over(u) + 6.5 > 3.8, innerOk = u => over(u) - 6.5 > 4.4;
  ribbon(u => outerOk(u) ? [[6.18, -.1], [6.34, .35], [6.4, .9], [6.6, .9], [6.66, .35], [6.82, -.1]] : null, stain);
  { const l = []; for (let u = 6; u < b.L; u += 8) if (outerOk(u)) l.push(at(u, 6.42, 1.02)); inst(disc, discM, l); }
  for (const [a, c] of [[.45, .55], [.55, .66], [.66, .8]]) ribbon(u => innerOk(u) ? [[-6.3 - (c === .66 ? .06 : 0), a], [-6.3 - (c === .66 ? 0 : .06), c]] : null, M.steel);
  const posts = [], refl = [], lamps = [], cushion = [];
  for (let u = 2; u < b.L; u += 4) if (innerOk(u)) { posts.push(at(u, -6.42, 0, 0, .12, .75, .12)); if (u % 12 < 4) refl.push(at(u, -6.25, .82, 0, .1, .1, .03)); }
  for (let u = on ? 20 : 60; u < b.L - 20; u += 36) if (over(u) > 3) lamps.push(at(u, 7.6));
  inst(unit, M.steel, posts); inst(unit, M.amber, refl); inst(lampPole, M.prop, lamps); inst(lampHead, M.lamp, lamps);
  { let u = on ? b.L : 0; while (u >= 0 && u <= b.L && !innerOk(u)) u += on ? -2 : 2; if (u > 4 && u < b.L - 4) { const k = on ? -1 : 1; for (const [row, n] of [[0, 1], [1, 2], [2, 3]]) for (let j = 0; j < n; j++) cushion.push(at(u + k * row * .95, -7.3 + (j - (n - 1) / 2) * .95, 0, 0, 1, 1.1, 1, col('#f0b41c'))); const v = u + k * 3.2; if (!on) { inst(face, chevM[0], [at(v, -7.3, 1.9)]); inst(unit, M.steel, [at(v + .15, -7.3, 0, 0, .12, 1.3, .12)]); const p = exitSign(b.ic, 3.6, 1.9, '出口 ↗'), w = v + 6; b.pos(w, -7.3, P); sign(p, P.x, P.y + 3.6, P.z, P.h); inst(unit, M.steel, [at(w + .1, -7.3, 0, 0, .18, 2.7, .18)]); } } }
  inst(barrel, paintM, cushion, true);
  // embankment, or a slab and piers beside the elevated mainline
  const low = u => up(u) <= 4, drop = (u, e) => { b.pos(u, e, P); return P.y - T.ground(sAt(u), b.at(b.d, u) + e); };
  for (const k of [-1, 1]) ribbon(u => { if (!low(u) || (k < 0 ? !innerOk(u) : !outerOk(u))) return null; const h = drop(u, k * 6.8); if (h < .35) return null; const far = k * (7 + h * 1.6); b.pos(u, far, P); const gy = T.ground(sAt(u), b.at(b.d, u) + far); return [[k * 6.7, -.06], [far, 0, Math.min(P.y, gy) - .4]]; }, grassM);
  ribbon(u => low(u) ? null : [[6.82, 1], [6.82, -.6], [4, -1.7], [Math.max(-4, inner(u)), -1.7], [inner(u), -.05]], M.soffit);
  { const piers = []; for (let u = 20; u < b.L; u += 36) if (!low(u) && over(u) > 9) { b.pos(u, 0, P); const gy = T.ground(sAt(u), b.at(b.d, u)) - .5; piers.push([P.x, gy, P.z, P.h, 2.6, P.y - 1.7 - gy, 2.1]); } inst(unit, M.soffit, piers, true); }
  if (zone(b.s1).b > .55) { const wall = u => over(u) > -3 && (on || Math.abs(u - b.fin) > 30); ribbon(u => wall(u) ? [[7.3, 4], [7.3, .4]] : null, M.wallGreen, 0, on ? b.L - 60 : b.L, 3, (u, e, j) => [u / 3, 1 - j]); const l = []; for (let u = 1; u < (on ? b.L - 60 : b.L); u += 4) if (wall(u)) l.push(at(u, 7.26, 0, 0, .14, 4.15, .14)); inst(unit, M.soffit, l); }
  // signs and road furniture
  { const side = u => over(u) > 7 && up(u) < 30, lane = (e0, e1, y, mat) => ribbon(u => side(u) ? [e0, e1].map(e => { b.pos(u, e, P); return [e, 0, T.ground(sAt(u), b.at(b.d, u) + e) + y]; }) : null, mat, 0, b.L, 4);
    lane(13.5, 21.5, .1, M.road); lane(13.8, 13.95, .12, M.white); lane(17.43, 17.57, .12, M.yellow); lane(21.05, 21.2, .12, M.white); lane(21.5, 23.2, .22, M.soffit);
    const R = rng(b.s0 | 0), houses = [], roofs = [], signs = [], tanks = [], poles = [], wires = [];
    for (let u = 6; u < b.L - 10;) { const w = 4.2 + R() * 3, built = zone(sAt(u)).b; if (side(u) && R() < .15 + built * .6) { b.pos(u, 25.8, P); const gy = T.ground(sAt(u), b.at(b.d, u) + 25.8) - .2, H = 3.5 + Math.floor(R() ** 1.3 * (2.5 + built * 2.5)) * 3.25, c = col(['#ffffff', '#f4ecda', '#dde5e8', '#f4e0d2', '#d6cdbd', '#dcbcac', '#ccdacc'][R() * 7 | 0]); houses.push([P.x, gy, P.z, P.h + Math.PI / 2, w, H, 5, c]); roofs.push([P.x, gy + H, P.z, P.h + Math.PI / 2, w + .3, .35, 5.4]); tanks.push([P.x, gy + H + .35, P.z, 0, 1.1, 1.2, 1.1]); if (H > 4 && R() < .7) signs.push(at(u, 23.1, 0, 0, .15, .8, w * .85, col(['#c8202a', '#1d5fb4', '#1f7a45', '#e8a012', '#f4f4ee'][R() * 5 | 0]))); const q = signs.at(-1); if (q) q[1] = Math.max(q[1], gy + 3.1); u += w + (R() < .25 ? 2 + R() * 6 : .1); } else u += w + R() * 9; }
    for (let u = 12; u < b.L - 10; u += 28) if (side(u)) { const q = at(u, 22.4, 0, 0, .28, 10, .28); q[1] = T.ground(sAt(u), b.at(b.d, u) + 22.4); poles.push(q); for (const y of [9.2, 9.8]) wires.push([q[0], q[1] + y, q[2], q[3], .03, .03, 28]); }
    inst(unit, M.build, houses, true); inst(unit, M.soffit, roofs); inst(tank, tankM, tanks); inst(unit, paintM, signs); inst(unit, M.soffit, poles); inst(unit, dark, wires); }
  { const R = rng((b.s0 | 0) + 5), lists = [[], [], [], []];
    const put = (k, u, e, q, sink) => { b.pos(u, e, P); const s = sAt(u), d = b.at(b.d, u) + e; if (d < W(s) + 6 || T.areas.some(a => a !== b && a.dist(P.x, P.z) + (a.ramp ? 18 : 0) < 12)) return; const gy = T.ground(s, d); if (gy > P.y + 2.5 && Math.abs(e) < 12) return; lists[k].push([P.x, gy - sink, P.z, R() * 6, q, q * (.8 + R() * .4), q, COLS[R() * COLS.length | 0]]); };
    for (let u = 2; u < b.L - 2; u += 2.2 + R() * 2) {
      if (up(u) > 4) continue; const bank = Math.max(0, b.at(b.y, u) - T.ground(sAt(u), b.at(b.d, u))) * 1.6;
      for (const k of [-1, 1]) {
        const from = 10 + bank; put(3, u, k * (from + R() * 2), .5 + R() * .6, .1); if (R() < .6) put(0, u + R() * 2, k * (from + .8 + R() * 1.4), .45 + R() * .35, .4);
        if (R() < .3) put(k < 0 || over(u) <= 7 ? (R() < .6 ? 1 : 2) : 0, u + R() * 2, k < 0 ? -(from + 3 + R() * 9) : over(u) > 7 ? from + 1.5 : from + 3 + R() * 9, k > 0 && over(u) > 7 ? .5 : .6 + R() * .4, .5);
      }
      if (over(u) > 7 && R() < .7) put(R() < .5 ? 1 : 2, u, 31 + R() * 14, .6 + R() * .5, .5);
    }
    lists.forEach((l, k) => inst(PLANTS[k], leafMat, l)); }
  const limit = (u, e) => { const t = canvas(128, 128, (x, w) => { x.clearRect(0, 0, w, w); x.fillStyle = '#fff'; x.beginPath(); x.arc(64, 64, 62, 0, 7); x.fill(); x.strokeStyle = '#d8202a'; x.lineWidth = 14; x.beginPath(); x.arc(64, 64, 54, 0, 7); x.stroke(); x.fillStyle = '#111'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = '900 58px sans-serif'; x.fillText('40', 64, 68); }), m = new THREE.Mesh(new THREE.CircleGeometry(.6, 24), new THREE.MeshStandardMaterial({ map: t, roughness: .5 })); m.userData.own = true; b.pos(u, e, P); sign(m, P.x, P.y + 2.4, P.z, P.h); inst(unit, M.steel, [at(u + .08, e, 0, 0, .1, 1.9, .1)]); };
  const label = (text, w, h, bg, u, e, y) => { const p = panel(w, h, bg, (x, a, c) => text.forEach((t, i) => { x.fillStyle = i ? '#ffd23a' : '#fff'; fit(x, t, a / 2, c * (text.length > 1 ? .33 + i * .4 : .54), a - 50, c * (text.length > 1 ? i ? .28 : .36 : .62), 900); })); b.pos(u, e, P); return sign(p, P.x, P.y + y, P.z, P.h); };
  const board = (text, u, e, y = 2) => { label([text], 1.8, 1.2, '#12301f', u, e, y); inst(unit, M.steel, [at(u, e, 0, 0, .1, y - .4, .1)]); };
  const arch = (u, h) => inst(unit, M.steel, [...[-7.2, 7.2].map(e => at(u, e, 0, 0, .35, h, .35)), at(u, 0, h - .25, 0, 14.4, .22, .22), at(u, 0, h - 1.4, 0, 14.4, .14, .14)], true);
  const banner = (u, text, y) => { const p = panel(12.6, 1.6, '#f4f4ee', (x, a, h) => { const c = h / 4; for (let r = 0; r < 4; r++) for (let e = 0; e < a / c; e++) if ((r + e) % 2) { x.fillStyle = '#111'; x.fillRect(e * c, r * c, c, c); } x.fillStyle = '#e4312b'; x.fillRect(a * .25, 0, a * .5, h); x.fillStyle = '#fff'; fit(x, text, a / 2, h * .54, a * .46, h * .72, 900); }); p.material.side = DS; b.pos(u, 0, P); sign(p, P.x, P.y + y, P.z, P.h); };
  const stripe = (u, e, w, len, mat = M.white) => ribbon(() => [[e - w / 2, .018], [e + w / 2, .018]], mat, u - len / 2, u + len / 2, 1.5);
  const arrows = []; { const s = new THREE.Shape([[-.12, -1.8], [.12, -1.8], [.12, .5], [.5, .5], [0, 1.8], [-.5, .5], [-.12, .5]].map(q => new THREE.Vector2(...q))), a = new THREE.ShapeGeometry(s).rotateX(-Math.PI / 2); for (let u = on ? 135 : 30; u < b.L - 60; u += 45) if (over(u) > 1.5 && (on || Math.abs(u - b.fin) > 12)) for (const e of [-2.4, 2.4]) arrows.push(at(u, e, .022)); inst(a, M.white, arrows); }
  const name = b.name.replace(/系統$/, '') + (b.name.endsWith('系統') ? '系統' : '') + (b.name === '高雄端' ? '' : '交流道');
  if (on) {
    for (const [du, e] of GRID) { const u = U0 + du + 3.6; stripe(u, e, 3.3, .35); for (const k of [-1.55, 1.55]) stripe(u - 1.7, e + k, .22, 3.4); }
    const front = U0 + 48; stripe(front, 0, 9.8, .55); arch(front, 7.6); banner(front, `起點 START`, 6.4);
    const bar = new THREE.Mesh(new THREE.BoxGeometry(6.4, 1.5, .25), dark); b.pos(front - .3, 0, P); sign(bar, P.x, P.y + 4.75, P.z, P.h);
    b.lights = [-2, -1, 0, 1, 2].map(k => { const m = new THREE.MeshBasicMaterial({ color: LAMP_OFF, toneMapped: false }); for (const y of [4.4, 5.1]) { b.pos(front - .45, k * 1.2, P); sign(new THREE.Mesh(lampDisc, m), P.x, P.y + y, P.z, P.h); } return m; });
    const S = STAGES[b.ic]; label([`${S[2]} → ${S[3]}`, `${name} 入口匝道`], 7.4, 3, '#00693e', U0 + 92, 11, 3.6); inst(unit, M.steel, [8.3, 13.7].map(e => at(U0 + 92, e, -.5, 0, .25, 2.8, .25)));
    for (const [u, e] of [[U0 + 34, 7.9], [U0 + 80, -7.9]]) if (e > 0 || innerOk(u)) { label(['國道 1 南下', '高雄 ↑'], 3.6, 1.9, '#00693e', u, e, 2.9); inst(unit, M.steel, [at(u, e, 0, 0, .16, 2.1, .16)]); }
    limit(U0 + 20, 7.7);
    { const u = U0 + 60; for (const e of [-7.4, 7.4]) if (e > 0 || innerOk(u)) { inst(unit, M.steel, [at(u, e, 0, 0, .14, 3.4, .14)]); inst(unit, dark, [at(u - .08, e, 2.7, 0, .42, 1.15, .24)]); inst(disc, lit, [at(u - .22, e, 2.9, 0, 1.3, 1.3, 1)]); inst(disc, unlit, [3.28, 3.66].map(y => at(u - .22, e, y, 0, 1.3, 1.3, 1))); } label(['匝道儀控'], 2.2, .8, '#00693e', u, 8.9, 3.1); inst(unit, M.steel, [at(u + .06, 8.9, 0, 0, .1, 2.7, .1)]); }
    if (b.L > 200) { arch(Math.min(b.L - 70, 190), 7.4); label(['匯入主線　靠左注意', '國道 1 南下'], 9, 2.1, '#00693e', Math.min(b.L - 70, 190), 0, 6.1); }
    for (let e = -5.4; e <= 5.5; e += 1.8) if (innerOk(3) || over(3) + e > 4) { inst(unit, paintM, [at(3, e, 0, 0, 1.7, .9, .5, col(Math.round(e / 1.8) % 2 ? '#d8352b' : '#f4f4ee'))]); }
  } else {
    const F = b.fin;
    limit(60, 7.7);
    for (let i = 0; i < 2; i++) ribbon(u => [-5.9, -2.95, 0, 2.95, 5.9].map(e => [e, .02]), checkM, F - 1.6, F + 1.6, 1.6);
    arch(F, 8); banner(F, '終點 FINISH', 6.7); label([`${name} 出口　${STAGES[b.ic - 1][2]} → ${STAGES[b.ic - 1][3]}`], 10, 1.1, '#00693e', F - .1, 0, 5.2);
    for (const m of [200, 100, 50]) if (F - m > 20) for (const e of [-7.6, 7.6]) if (e > 0 ? over(F - m) > 2 : innerOk(F - m)) board(`終點 ${m}`, F - m, e, 2.1);
    const kerbs = [], sharp = [[], []], sp = [];
    for (let u = 1, i = 0; u < b.L; u += 2, i++) { const k = b.curve(u); if (Math.abs(k) < .009) continue; if (innerOk(u)) for (const e of [-5.55, 5.55]) kerbs.push(at(u, e, -.02, 0, .7, .07, 2.02, col(i % 2 ? '#d8d6cd' : '#c9252c'))); if (i % 6 === 0 && Math.abs(k) > .012 && over(u) > 6) { const e = k > 0 ? -7.6 : 7.6; if (e > 0 || innerOk(u)) { sharp[k > 0 ? 1 : 0].push(at(u, e, 1.6, 0)); sp.push(at(u, e, 0, 0, .1, 1, .1)); } } }
    inst(unit, paintM, kerbs); sharp.forEach((l, k) => inst(face, chevM[k], l)); inst(unit, M.steel, sp);
    for (let i = 40; i < b.n - 20; i++) if (b.turn[i] < 45 && b.turn[i] <= Math.min(...b.turn.slice(i - 20, i + 20))) for (const m of [150, 100, 50]) { const u = i * b.step - m; if (u > 10 && over(u) > 3 && Math.abs(u - F) > 25) board(String(m), u, 7.6, 1.8); }
    label(['煞車　SLOW', '賽道結束'], 8, 2, '#8a1f1f', Math.min(F + 110, b.L - 60), 0, 5.6); arch(Math.min(F + 110, b.L - 60), 6.8);
    for (let e = -5.4; e <= 5.5; e += 1.8) inst(unit, paintM, [at(b.L - 1, e, 0, 0, 1.7, 1, .5, col(Math.round(e / 1.8) % 2 ? '#d8352b' : '#f4f4ee'))]);
    inst(face, chevM[0], [-3, 0, 3].map(e => at(b.L - 1, e, 1.7)));
    // mainline approach: distance signs, then cones that funnel the field into the two right lanes
    for (const [off, t] of [[1000, '1 km'], [500, '500 m']]) { const s = b.s0 - off; if (s < 0) continue; const w = W(s); inst(unit, M.steel, [sd(s, -1.3, 0, 0, .35, 8.6, .35), sd(s, w + 3.7, 0, 0, .35, 8.6, .35), sd(s, w / 2 + 1.2, 7.9, 0, w + 5.2, .2, .2), sd(s, w / 2 + 1.2, 6.5, 0, w + 5.2, .2, .2)], true); const p = exitSign(b.ic, 10, 3.3, `${name} ${t}　終點靠右 ↘`); T.pos(s - .4, w - 4, P); sign(p, P.x, P.y + 7.3, P.z, P.h); }
    const cones = [];
    for (let s = b.s0 - b.fun; s < b.s0; s += 5) { const d = lerp(.1, b.d0 - EDGE, smooth(b.s0 - b.fun, b.s0 - b.fun * .3, s)) - 1.1; if (d > .4) cones.push(sd(s, d)); }
    for (let u = 0, n = 0; u < b.L && n < 2; u += 5) if (over(u) > 6) { cones.push(at(u, -(over(u) + 4.8) / 2)); n++; }
    inst(cone, coneM, cones);
    for (const s of [b.s0 - 320, b.s0 - 180]) { const w = W(s); for (const d of [w - 5.5, w - 1.8]) { const a = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 6).rotateX(-Math.PI / 2), arrowM); a.userData.shared = false; T.pos(s, d, P); sign(a, P.x, P.y + .03, P.z, P.h); a.material = arrowM; } }
  }
  return { g, o };
}
const arrowM = new THREE.MeshStandardMaterial({ map: canvas(128, 512, (x, w, h) => { x.clearRect(0, 0, w, h); x.fillStyle = '#e9e9e2'; x.translate(w / 2, h / 2); x.beginPath(); for (const p of [[-12, 240], [12, 240], [12, -40], [36, -60], [30, -10], [56, -40], [56, -200], [-4, -150], [22, -140], [-12, -100]]) x.lineTo(...p); x.fill(); }), alphaTest: .4, roughness: .7, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -5 });
