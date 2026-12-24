import * as THREE from 'three';
import { clamp, smooth, LANE, rng } from './track.js';
import { soul, CROWD } from './crowd.js';
import { merge, paint, box } from './cars.js';
const HALF = .95, THICK = .42, CAP = { cone: 1600, wall: 2400, board: 40 }, STEP = 2;
const std = o => new THREE.MeshStandardMaterial({ roughness: .6, ...o });
const coneGeo = () => merge([paint(new THREE.CylinderGeometry(.1, .17, .34, 10).translate(0, .2, 0), '#f2641a'), paint(new THREE.CylinderGeometry(.07, .1, .18, 10).translate(0, .46, 0), '#f4f4ee'), paint(new THREE.CylinderGeometry(.025, .07, .22, 10).translate(0, .66, 0), '#f2641a'), box(.42, .05, .42, 0, .025, 0, '#2a2a2c')]);
const wallGeo = () => merge([box(THICK, .34, 1.96, 0, .17, 0, '#ffffff'), box(THICK * .7, .42, 1.96, 0, .55, 0, '#ffffff'), box(THICK * .76, .12, 1.98, 0, .56, 0, '#c9c9c4')]);
const board = arrow => { const c = document.createElement('canvas'); c.width = 320; c.height = 192; const x = c.getContext('2d'); x.fillStyle = '#f2c40f'; x.fillRect(0, 0, 320, 192); x.strokeStyle = '#111'; x.lineWidth = 10; x.strokeRect(8, 8, 304, 176); x.fillStyle = '#111'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = '900 78px "Noto Sans TC","PingFang TC",sans-serif'; x.fillText('封閉', 160, 66); x.lineWidth = 22; x.lineCap = 'round'; x.beginPath(); const k = arrow; x.moveTo(160 - 80 * k, 142); x.lineTo(160 + 80 * k, 142); x.moveTo(160 + 46 * k, 118); x.lineTo(160 + 82 * k, 142); x.lineTo(160 + 46 * k, 166); x.stroke(); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };
export class Closures {
  constructor(scene, T, course) {
    this.T = T; this.K = course; this.g = new THREE.Group(); scene.add(this.g); this.key = ''; this.at = -1e9; this.o = { x: 0, y: 0, z: 0 };
    const make = (geo, mat, n) => { const m = new THREE.InstancedMesh(geo, mat, n); m.count = 0; m.frustumCulled = false; m.receiveShadow = true; this.g.add(m); return m; };
    this.cone = make(coneGeo(), std({ vertexColors: true, emissive: '#1c0a00' }), CAP.cone); this.wall = make(wallGeo(), std({ vertexColors: true }), CAP.wall);
    const panel = new THREE.BoxGeometry(1.7, 1.02, .06).translate(0, .95, 0);
    this.boards = [-1, 1].map(k => { const m = std({ map: board(k), emissive: '#fff', emissiveMap: null, emissiveIntensity: 0 }); return make(panel, m, CAP.board); });
    this.wall.setColorAt(0, new THREE.Color());
  }
  update(G, O) {
    const K = this.K, T = this.T, key = [K.on, K.ramps.map(r => r.ic + r.kind).join(), T.closed?.length ?? 0].join('|');
    if (key !== this.key || Math.abs(G.s - this.at) > 250) this.key = key, this.at = G.s, this.build(G.s - 400, G.s + 2200);
    this.g.position.set(this.o.x - O.x, this.o.y - O.y, this.o.z - O.z);
  }
  lane(s, x, z) { const T = this.T, p = T.pos(s, 0, {}); return (x - p.x) * Math.cos(p.h) + (z - p.z) * Math.sin(p.h); }
  build(a, b) {
    const T = this.T, K = this.K, out = { cone: [], wall: [], l: [], r: [], worker: [] }, o = this.o = T.pos(clamp(a, 0, T.length - 1), 0, {}); a = Math.max(0, a); b = Math.min(T.length - 2, b);
    const P = {}, at = (s, d, dy = 0) => { T.pos(clamp(s, 0, T.length - 1), d, P); return { x: P.x, y: P.y + dy, z: P.z, h: P.h }; };
    const line = (pts, kind = 'wall') => { for (let i = 0; i < pts.length; i++) { const p = pts[i], q = pts[Math.min(i + 1, pts.length - 1)], r = pts[Math.max(i - 1, 0)], h = pts.length > 1 ? Math.atan2(q.x - r.x, -(q.z - r.z)) : p.h; out[p.kind ?? kind].push({ ...p, h }); } };
    this.gaps(a, b, at, line, out); this.funnels(a, b, at, line, out); this.sides(a, b, line, out);
    const R = rng(Math.round(a));
    CROWD.add('workers', out.worker.map(p => soul(R, { x: p.x, y: p.y, z: p.z, yaw: Math.PI - p.h, shirt: '#ee7a1c', pants: '#2c3444', size: 1 }, 7)));
    const X = new THREE.Object3D(), red = new THREE.Color('#d0271d'), white = new THREE.Color('#f1f1ea');
    for (const [list, mesh, cap] of [[out.cone, this.cone, CAP.cone], [out.wall, this.wall, CAP.wall], [out.l, this.boards[0], CAP.board], [out.r, this.boards[1], CAP.board]]) {
      mesh.count = Math.min(cap, list.length);
      for (let i = 0; i < mesh.count; i++) { const p = list[i]; X.position.set(p.x - o.x, p.y - o.y, p.z - o.z); X.rotation.set(0, -p.h, 0); X.updateMatrix(); mesh.setMatrixAt(i, X.matrix); if (mesh === this.wall) mesh.setColorAt(i, i % 2 ? white : red); }
      mesh.boundingSphere = null; mesh.instanceMatrix.needsUpdate = true; if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
    this.list = out;
  }
  gaps(a, b, at, line, out) {
    const T = this.T;
    for (const q of T.ic) {
      if (!/交流道|轉接道/.test(q[1]) || q[0] + 480 < a || q[0] - 262 > b || T.closed?.some(v => Math.abs(v - q[0]) < 50)) continue;
      if (T.areas.some(r => r.sMax > q[0] - (r.ramp ? 450 : 260) && r.sMin < q[0] + (r.ramp ? 700 : 480))) continue;
      for (const [from, to, dir] of [[q[0] - 268, q[0] - 90, 1], [q[0] + 55, q[0] + 221, -1]]) {
        const open = s => { const s0 = Math.floor(s / 400) * 400; return !(s0 + 200 < T.e0 || T.at(T.water, s0 + 200) > .5 || T.at(T.up, s0 + 200) > 5); };
        const face = s => T.width(s) + 1.7 + HALF, pts = []; for (let s = from; s <= to; s += STEP) if (open(s)) pts.push(at(s, face(s) + THICK / 2 + .02));
        if (!pts.length) continue; line(pts);
        for (const s of [from + 16, to - 16]) if (open(s)) out.worker.push(at(s, face(s) + 1.1));
        for (const [end, k] of [[from, -1], [to, 1]]) if (open(end)) for (let i = 1; i <= 4; i++) out.cone.push(at(end + k * i * 1.6, face(end) + .2 + i * .12));
        const end = dir > 0 ? from : to; if (open(end)) out.l.push(at(end - 6, T.width(end) + 3.75));
        const A = dir > 0 ? q[0] - 260 : q[0] + 30, B = A + (dir > 0 ? 450 : 450), ramp = s => { const t = dir > 0 ? (s - A) / (B - A) : (B - s) / (B - A); return [T.width(s) - 2 + 21 * smooth(0, .95, t) ** 1.25, 5.5 * smooth(.35, 1, t) * (/系統/.test(q[1]) ? 1 : .55)]; }, mid = dir > 0 ? A + 270 : B - 270;
        if (open(mid)) { for (let e = .4; e <= 5.2; e += 1.2) { const s = mid - dir * e * 2.2, [off, up] = ramp(s); out.cone.push(at(s, off + e, up)); } for (let e = 1; e < 5; e += 2) { const [off, up] = ramp(mid + dir * 3); out.wall.push(at(mid + dir * 3, off + e, up)); } const [off, up] = ramp(mid - dir * 2); out.l.push(at(mid - dir * 2, off + 2.7, up)); }
      }
    }
  }
  funnels(a, b, at, line, out) {
    const T = this.T, K = this.K;
    for (const r of T.areas) {
      if (r.kind === 'on' || r.s0 < a - 200 || r.s0 - r.fun > b) continue;
      const pts = []; let first = null; if (!r.kind) { for (let s = r.s0 - r.fun; s < r.s0; s += STEP) if (K.lo(s) >= T.lo(s) + .5) { first = s; break; } }
      for (let s = r.s0 - r.fun; s < r.s0; s += STEP) {
        const lo = K.lo(s); if (lo < T.lo(s) + .5) continue; first ??= s;
        if (!r.kind) continue;
        const d = lo - HALF - THICK / 2 - .02, through = Math.max(0, T.laneCount(s) - 3) * LANE + 3.1;
        if (d - THICK / 2 >= through) pts.push(at(s, d)); else pts.push({ ...at(s, lo - HALF - .22), kind: 'cone' });
      }
      line(pts); if (first != null && !r.kind) for (let i = 0; i < 5; i++) out.cone.push(at(first - 2 - i * 3, Math.max(-.6, K.lo(first) - HALF - .3 - i * .12)));
      if (first != null) for (let s = first + 4; s < r.s0 - 40; s += 130) out.r.push(at(s, Math.max(-.2, K.lo(s) - HALF - 1.7)));
    }
  }
  sides(a, b, line, found) {
    const T = this.T, p = {}, q = {};
    for (const r of T.areas) {
      if (!r.kind || r.sMax < a || r.sMin > b) continue;
      for (const k of [-1, 1]) {
        let pts = [];
        const flush = () => { if (pts.length > 1) line(pts); pts = []; };
        for (let u = 0; u <= r.L; u += STEP) {
          const e = k < 0 ? r.lo(u) : r.hi(u), s = r.at(r.s, u); r.pos(u, e + k * (HALF + .5), p);
          const d = this.lane(s, p.x, p.z), w = T.width(s), paved = d > -1.5 && d < w + 3.2 && Math.abs(p.y - T.roadY(s)) < 1;
          if (!paved) { flush(); continue; }
          r.pos(u, e + k * (HALF + THICK / 2 + .02), q); const db = this.lane(s, q.x, q.z), through = r.kind === 'on' ? 0 : Math.max(0, T.laneCount(s) - 3) * LANE + 3.1;
          if (db < 0) { flush(); continue; }
          if (db < through + .2) { flush(); const c = r.pos(u, e + k * (HALF + .22), {}); found.cone.push({ x: c.x, y: c.y, z: c.z, h: c.h }); continue; }
          pts.push({ x: q.x, y: q.y, z: q.z, h: q.h });
        }
        flush();
      }
    }
  }
}
