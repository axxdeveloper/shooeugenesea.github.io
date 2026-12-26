import * as THREE from 'three';
import { LANE, clamp, lerp, smooth } from './track.js';
import { M, tools } from './world.js';

export const NOSE = 8484, END = 26600, LINE = 3 * LANE;
const JOIN = 26124, HOLD = 20;
const OFF = [0, 14, 20, 15, 18, 30, 35, 29, 34, 39, 39, 46, 39, 39, 33, 35, 40, 42, 54, 46, 39, 41, 41, 33, 31, 22, 23, 23, 25, 25, 28, 23, 25, 26, 23, 23, 33, 37, 28, 21, 20, 23, 26, 29, 33, 37, 35, 37, 32, 26, 26, 23, 23, 19, 3, 0];
const FROM = 8400, GAP = 300, CH = 400, LEAD = 2100;
const raw = s => { const u = (s - FROM) / GAP, i = Math.floor(u); return i < 0 || i >= OFF.length - 1 ? 0 : lerp(OFF[i], OFF[i + 1], u - i); };
const soft = s => { let v = 0; for (let k = -6; k <= 6; k++) v += raw(s + k * 25); return v / 13; };
export const width = s => LANE * (2 + smooth(9600, 9750, s) + smooth(24850, 25000, s) - smooth(JOIN - 100, JOIN + 180, s));
export const edge = s => s <= NOSE ? LINE : s >= END ? 0 : lerp(LINE, lerp(Math.max(0, soft(s) + 2 * LANE - width(s) / 2), HOLD, smooth(23700, 24500, s)), smooth(NOSE, 9100, s)) * (1 - smooth(JOIN, END - 40, s));
const lanes = s => s < 9675 ? 2 : s < 24925 || s > JOIN + 40 ? 3 : 4;
export const lanesOf = (T, s, via) => via ? lanes(s) : s >= NOSE && s < 8800 ? 3 : T.laneCount(s);
export const widthOf = (T, o) => o.via ? width(o.s) : T.width(o.s);
export const lift = (T, s) => s >= END || s <= NOSE ? 0 : Math.max(0, 15 * smooth(8650, 9550, s) - T.at(T.up, s));
export const same = (a, b) => !a.via === !b.via;
export const place = (T, s, d, o = {}) => { T.pos(s, d + edge(s), o); o.y += lift(T, s); o.h += Math.atan((edge(s + 5) - edge(s - 5)) / 10); return o; };
export const forkGap = [NOSE - 80, 9100], joinGap = [JOIN + 140, END - 10];

export function cross(o) {
  const last = o.ls; o.ls = o.s;
  if (o.br || last == null) return null;
  if (o.via) { if (o.s >= END || o.s < NOSE) { o.d += edge(o.s); o.via = false; } return null; }
  if (last >= NOSE || o.s < NOSE || o.s > NOSE + 200) return null;
  if (o.d <= LINE) return 'ground';
  o.d -= edge(o.s); o.via = true; return 'via';
}

export function install(T, course) {
  const pose = course.pose.bind(course), bounds = course.bounds.bind(course), mid = course.mid.bind(course), move = course.move.bind(course), hi = course.hi.bind(course);
  course.pose = (o, dc, d, p = {}) => o.via && !o.br ? place(T, clamp(o.s + dc, 0, T.length - 1), d, p) : pose(o, dc, d, p);
  course.hi = s => { if (s < NOSE || s >= 10000) return hi(s); const k = smooth(NOSE, NOSE + 40, s); return Math.min(hi(s), edge(s) - .9 * k + 6 * (1 - k)); };
  course.bounds = o => { if (!o.via || o.br) return bounds(o); const k = smooth(NOSE, NOSE + 40, o.s); return [lerp(0, T.lo(o.s), k) + .9 * k * (1 - smooth(NOSE + 300, NOSE + 500, o.s)), width(o.s) + 1.7]; };
  course.mid = o => o.via && !o.br ? width(o.s) / 2 : mid(o);
  course.move = (o, m) => { if (!o.via) return move(o, m); const exit = course.exit; course.exit = null; move(o, m); course.exit = exit; };
  const corridor = (s, d, pad) => s > NOSE - 90 && s < JOIN && d > T.width(s) + 3.4 && d > edge(s) - 3 - pad && d < edge(s) + width(s) + 5 + pad;
  const blocked = T.blocked.bind(T), onLoop = T.onLoop.bind(T), deckR = T.deckR.bind(T);
  T.blocked = (s, d) => corridor(s, d, 0) || blocked(s, d);
  T.onLoop = (s, d, m) => corridor(s, d, Math.max(0, (m ?? 8.6) - 8.6)) || onLoop(s, d, m);
  T.deckR = s => s > 8200 && s < JOIN ? null : deckR(s);
  T.deckCap = (x, z) => {
    const q = T.near(x, z); if (q.dist > 150 || q.s < NOSE - 100 || q.s > JOIN) return 1e9;
    const c = T.pos(q.s, 0, {}), d = (x - c.x) * Math.cos(c.h) + (z - c.z) * Math.sin(c.h);
    return d > Math.max(T.width(q.s) + 4, edge(q.s) - 4) && d < edge(q.s) + width(q.s) + 6 ? T.roadY(q.s) + Math.max(-.2, lift(T, q.s) - 2.5) : 1e9;
  };
}

const WALLS = [[10600, 12000], [14200, 15200], [21000, 22200], [31600, 32600]];
const UP = [[9900, '國道 1 號 高架　南下', '往楊梅　中途不下橋'], [12900, '林口', '高架直行　往楊梅'], [20900, '桃園', '高架直行　往楊梅'], [25600, '機場系統', '高架直行　往楊梅']];
const AHEAD = [[NOSE - 2000, '前方 2 公里'], [NOSE - 1000, '前方 1 公里'], [NOSE - 500, '前方 500 公尺'], [NOSE - 45, '分岔點']];

export class Viaduct {
  constructor(scene, T) { this.scene = scene; this.T = T; this.chunks = new Map(); this.boards = new Map(); this.job = null; this.budget = 3; }
  update(s, o, sync) {
    const first = Math.floor((NOSE - LEAD) / CH), last = Math.floor(END / CH), a = Math.max(first, Math.floor((s - 600) / CH)), b = Math.min(last, Math.floor((s + 3400) / CH));
    for (const [i, c] of this.chunks) if (i < a || i > b) { this.drop(c); this.chunks.delete(i); }
    const add = (i, c) => { this.chunks.set(i, c); this.scene.add(c.g); };
    if (sync || this.job && (this.job.i < a || this.job.i > b)) this.job = null;
    for (let i = a; i <= b; i++) if (!this.chunks.has(i)) {
      if (sync || i * CH - s < 900) { if (this.job?.i === i) this.job = null; add(i, this.build(i)); if (!sync) break; continue; }
      if (this.job && this.job.i !== i && !this.chunks.has(this.job.i)) i = this.job.i; else if (this.job?.i !== i) this.job = { i, gen: this.parts(i) };
      const t = performance.now(); let r; do r = this.job.gen.next(); while (!r.done && performance.now() - t < this.budget); if (r.done) { add(i, r.value); this.job = null; } break;
    }
    for (const c of this.chunks.values()) c.g.position.set(c.o.x - o.x, c.o.y - o.y, c.o.z - o.z);
  }
  *warm(s) {
    const first = Math.floor((NOSE - LEAD) / CH), last = Math.floor(END / CH);
    for (let i = Math.max(first, Math.floor((s - 600) / CH)); i <= Math.min(last, Math.floor((s + 3400) / CH)); i++) if (!this.chunks.has(i)) { const c = yield* this.parts(i); this.chunks.set(i, c); this.scene.add(c.g); yield; }
  }
  reset() { this.job = null; for (const c of this.chunks.values()) this.drop(c); this.chunks.clear(); }
  drop(c) { this.scene.remove(c.g); c.g.traverse(m => { if (m.isInstancedMesh) m.dispose(); else if (m.isMesh && !m.userData.shared) m.geometry.dispose(); }); }
  *board(key, w, h, ...lines) { let p = this.boards.get(key); if (!p) { p = tools.panel(w, h, '#00693e', () => {}); const c = p.material.map.image; for (const line of lines) { line(c.getContext('2d'), c.width, c.height); yield; } this.boards.set(key, p); } const m = p.clone(); m.userData = { shared: true }; return m; }
  build(i) { const g = this.parts(i); let r; do r = g.next(); while (!r.done); return r.value; }
  *parts(i) {
    const T = this.T, s0 = i * CH, s1 = s0 + CH, g = new THREE.Group(), o = T.pos(s0, 0, {}), P = {}, X = new THREE.Object3D();
    const L = s => edge(s), R = s => edge(s) + width(s), Y = s => T.roadY(s) + lift(T, s), G = s => T.at(T.gy, s), lf = s => lift(T, s);
    const strip = (prof, mat, a0, b0, step = 6.25, uv) => {
      a0 = Math.max(a0, s0); b0 = Math.min(b0, s1); if (b0 - a0 < .5) return;
      const n = Math.max(1, Math.round((b0 - a0) / step)), v = [], u = [], c = [], ix = []; let m = 0;
      for (let k = 0; k <= n; k++) {
        const s = a0 + (b0 - a0) * k / n, pr = prof(s); m = pr.length;
        pr.forEach(([d, y], j) => { T.pos(s, d, P); v.push(P.x - o.x, y - o.y, P.z - o.z); u.push(...(uv ? uv(s, d, j) : [d / LANE, (s - s0) / 4])); c.push(1, 1, 1); });
        if (k < n) for (let j = 0; j < m - 1; j++) { const q = k * m + j; ix.push(q, q + 1, q + m, q + 1, q + m + 1, q + m); }
      }
      const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); q.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); if (mat.vertexColors) q.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
      q.setIndex(ix); q.computeVertexNormals(); const mesh = new THREE.Mesh(q, mat); mesh.receiveShadow = true; g.add(mesh);
    };
    const inst = (geo, mat, list, shadow) => {
      if (!list.length) return; const m = new THREE.InstancedMesh(geo, mat, list.length);
      list.forEach(([s, d, y, sx = 1, sy = 1, sz = 1, ry = 0, col], k) => { T.pos(s, d, P); X.position.set(P.x - o.x, y - o.y, P.z - o.z); X.rotation.set(sy < .01 && sz > 1.5 ? Math.atan((Y(s + 2) - Y(s - 2)) / 4) : 0, ry - P.h, 0, 'YXZ'); X.scale.set(sx, sy, sz); X.updateMatrix(); m.setMatrixAt(k, X.matrix); if (col) m.setColorAt(k, col); });
      m.castShadow = !!shadow; m.receiveShadow = true; m.computeBoundingSphere(); g.add(m);
    };
    const put = (mesh, s, d, y) => { T.pos(s, d, P); mesh.position.set(P.x - o.x, y - o.y, P.z - o.z); mesh.rotation.set(0, -P.h, 0, 'YXZ'); g.add(mesh); };
    const flat = (a, b, y) => [[a, y], [b, y]], nj = (d, y, h) => [[d - .32, y - .1], [d - .16, y + .35], [d - .1, y + h], [d + .1, y + h], [d + .16, y + .35], [d + .32, y - .1]];
    const gantry = (s, d0, d1, y) => inst(tools.unit, M.steel, [[s, d0, y - .5, .35, 8.4, .35], [s, d1, y - .5, .35, 8.4, .35], [s, (d0 + d1) / 2, y + 7.7, d1 - d0, .24, .24]], true);
    const units = [], piers = [], lamps = [], heads = [], dashes = [];

    for (const [s, when] of AHEAD) if (s >= s0 && s < s1) {
      const y = T.roadY(s), split = s > NOSE - 100;
      gantry(s, -1.5, LINE + width(s) + 2.4, y);
      put(yield* this.board('flat' + when, 9.6, 3, (x, w, h) => { x.fillStyle = '#fff'; tools.fit(x, '平面　林口 桃園', w / 2, h * .3, w - 40, h * .3, 900); }, (x, w, h) => tools.fit(x, '↑　↑　↑', w / 2, h * .62, w - 40, h * .28, 900), (x, w, h) => { x.fillStyle = '#ffd23a'; tools.fit(x, when, w / 2, h * .86, w - 40, h * .17, 900); }), s - .3, 5.2, y + 6.3);
      yield;
      put(yield* this.board('up' + when, 8.6, 3, (x, w, h) => { x.fillStyle = '#fff'; tools.fit(x, '五楊高架 ↗', w / 2, h * .28, w - 30, h * .34, 900); }, (x, w, h) => tools.fit(x, '林口 桃園 中壢 楊梅', w / 2, h * .57, w - 30, h * .24, 900), (x, w, h) => { x.fillStyle = '#ffd23a'; tools.fit(x, split ? '右側車道　直走上高架' : when + '　靠右側車道', w / 2, h * .83, w - 30, h * .19, 900); }), s - .3, LINE + 4.6, y + 6.3);
    }
    yield;
    for (const back of [600, 380, 160]) { const s = NOSE - back; if (s >= s0 && s < s1) for (const [d, turn] of [[LANE * .5, 0], [LANE * 1.5, 0], [LANE * 2.5, 0], [LANE * 3.5, -.12]]) units.push([s, d, T.roadY(s) + .022, .22, .006, 5, turn], [s + 2.9, d - .34, T.roadY(s) + .022, .22, .006, 1.5, turn + .55], [s + 2.9, d + .34, T.roadY(s) + .022, .22, .006, 1.5, turn - .55]); }
    inst(tools.unit, M.white, units);
    strip(s => flat(LINE - .12, LINE + .12, T.roadY(s) + .022), M.white, NOSE - 350, NOSE);

    const a0 = Math.max(s0, NOSE - 260), b0 = Math.min(s1, END), apart = s => s < JOIN || L(s) > T.width(s) + 1.2, last = test => { let s = JOIN; while (s < END && test(s)) s += 5; return Math.min(b0, s); }, c0 = last(apart), c1 = last(s => R(s) + 2.6 > T.width(s) + 3);
    if (b0 > a0) {
      const outer = s => s < NOSE ? lerp(T.width(s) + 1, LINE + width(s) + .9, smooth(NOSE - 260, NOSE - 40, s)) : R(s) + 2.6;
      strip(s => flat(s < NOSE ? T.width(s) + .6 : L(s) - .5, outer(s), Y(s) + .012), M.road, a0, b0);
      strip(s => flat(outer(s) - 1.9, outer(s) - 1.72, Y(s) + .03), M.white, a0, c1);
      strip(s => flat(L(s) - .08, L(s) + .1, Y(s) + .032), lf(s0) > 1 ? M.yellow : M.white, Math.max(a0, NOSE), c0);
      for (let s = a0 + 2; s < b0; s += 10) if (s >= NOSE && apart(s)) for (let k = 1; k < lanes(s); k++) dashes.push([s, L(s) + k * LANE, Y(s) + .03, .15, .006, 4]);
      strip(s => nj(outer(s) + .35, Y(s), 1.05), M.conc, a0, c1, 12.5, (s, d, j) => [(s - s0) / 6, j * .35]);
      strip(s => nj(L(s) - .75, Y(s), lf(s) > 1 ? 1.05 : .8), M.conc, Math.max(a0, NOSE + 12), c0, 12.5, (s, d, j) => [(s - s0) / 6, j * .35]);
      yield;
      const deep = s => Math.min(1.7, Math.max(.05, lf(s) - .2));
      if (lf(a0) > .1 || lf(b0) > .1 || lf((a0 + b0) / 2) > .1) strip(s => { const l = L(s) - 1.1, r = outer(s) + .7, y = Y(s), h = deep(s), w = (r - l) * .27; return [[r, y], [r, y - Math.min(.5, h)], [r - w * .75, y - h * .6], [r - w * 1.15, y - h], [l + w * 1.15, y - h], [l + w * .75, y - h * .6], [l, y - Math.min(.5, h)], [l, y]]; }, M.soffit, Math.max(a0, 8650), b0, 8, (s, d, j) => [(s - s0) / 9, j * .22]);
      for (let s = s0 + 20; s < b0; s += 40) if (s >= 8650 && lf(s) > .3) {
        const y = Y(s), g0 = G(s) - .5, t = y - deep(s), c = (L(s) + outer(s)) / 2;
        if (t - g0 < .4) continue;
        if (L(s) > T.width(s) + 4.5) piers.push([s, c, g0, lf(s) > 4 ? 2.6 : 4.4, t - g0, 2.1]);
        else if (lf(s) > 6) { const l = -1.3, r = Math.max(T.width(s), outer(s)) + 3.9; piers.push([s, l, g0, .9, t - g0 - .9, 1.4], [s, r, g0, .9, t - g0 - .9, 1.4], [s, (l + r) / 2, t - .95, r - l + .9, .95, 1.6]); }
      }
      yield;
      for (let s = s0 + 40; s < b0; s += 80) if (s > NOSE + 40 && s < JOIN) { lamps.push([s, outer(s) + .2, Y(s) + 1]); heads.push([s, outer(s) + .2, Y(s) + 1]); }
      for (const [a, b] of WALLS) strip(s => [[R(s) + 3.3, Y(s) + 2.9], [R(s) + 3.3, Y(s) + .9]], M.wallWhite, Math.max(a, s0), Math.min(b, s1, c1), 12.5, (s, d, j) => [(s - s0) / 4, 1 - j]);
      for (const [s, big, small] of UP) if (s >= s0 && s < s1) {
        yield;
        const w = width(s), y = Y(s); gantry(s, L(s) - 1.4, R(s) + 3.6, y);
        put(yield* this.board(big, Math.min(11, w + 2), 2.9, (x, a, h) => { x.fillStyle = '#fff'; tools.fit(x, big, a / 2, h * .38, a - 50, h * .36, 900); }, (x, a, h) => { x.fillStyle = '#ffd23a'; tools.fit(x, small, a / 2, h * .76, a - 60, h * .27, 900); }), s - .3, L(s) + w / 2, y + 6.2);
      }
      yield;
      if (NOSE >= s0 && NOSE < s1) {
        const y = T.roadY(NOSE), yellow = new THREE.Color('#f0b41c');
        inst(tools.unit, M.white, [0, 1, 2, 3].map(k => [NOSE + 9 + k * 1.1, LINE - .2, y + .05, .75, .8 + k * .12, .75, 0, yellow]), true);
        put(yield* this.board('nose', 1.6, 1.9, (x, w, h) => { x.fillStyle = '#ffd23a'; x.fillRect(20, 20, w - 40, h - 40); x.fillStyle = '#111'; tools.fit(x, '⇙ ⇘', w / 2, h * .55, w - 60, h * .4, 900); }), NOSE + 8, LINE - .2, y + 2);
      }
    }
    yield;
    inst(tools.unit, M.soffit, piers, true); inst(tools.unit, M.white, dashes); inst(tools.lampPole, M.prop, lamps); inst(tools.lampHead, M.lamp, heads);
    return { g, o };
  }
}
