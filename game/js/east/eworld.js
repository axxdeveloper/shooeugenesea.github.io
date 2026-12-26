import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { clamp, lerp, smooth, noise, rng, STAGES } from '../track.js';
import { M, tools } from '../world.js';
import { night } from '../relief.js';
import { ETerrain, CELL, key } from './eterrain.js';
import { F } from './etrack.js';
import { extras } from './layers.js';
import { C, ROUTE } from './cfg.js';
import { barriers, barrierKind, stripes } from './barrier.js';
import * as furniture from './furniture.js';
import { grade, opened, centre, earth } from './real.js';
import { vergeLook, skidLook } from '../look.js';
import { getFlora } from '../central/flora.js';
import { uNight } from './towns.js';
import { bushes } from '../flora-tex.js';
import { wallFace } from './wallface.js';

export const CH = 200, BUDGET = 6, SHOULDER = .8;
const std = o => new THREE.MeshStandardMaterial({ roughness: .9, ...o }), DS = THREE.DoubleSide;
export const MATS = {
  verge: std({ vertexColors: true, side: DS }),
  lining: std({ color: '#9b988e', emissive: '#4a4236', side: DS }),
  hill: new THREE.MeshLambertMaterial({ color: '#66774a' }),
  lamp: new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 1.9, 1.1) }),
  exit: new THREE.MeshBasicMaterial({ color: '#1fd86a' }),
};
vergeLook(MATS.verge);
const skids = (strip, { s0, s1, T }) => {
  for (let a = Math.ceil(s0 / 45) * 45; a < s1 - 20; a += 45) {
    if (T.inTunnel(a) || Math.abs(T.curve(clamp(a + 40, 0, T.length - 1))) < 1 / 140 || Math.abs(T.curve(a)) > 1 / 200 || noise(a / 45, 8.3) < .3) continue;
    const mid = s => T.oneway(s) ? T.width(s) * .5 : (T.axis(s) + T.width(s)) / 2;
    strip(s => [[mid(s) - 1.1, T.roadY(s) + .034], [mid(s) + 1.1, T.roadY(s) + .034]], skidLook(), { a, b: a + 34, uv: (s, d) => [d > mid(s) ? 1 : 0, (s - a) / 34] });
  }
};
const tone = h => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; };
const SOIL = tone('#b9a88c'), GROWN = tone('#90a266'), DIRT = tone('#8a8270'), STONE = tone('#a5a49a'), COVER = tone('#55693a'), ASPH = tone('#ffffff'), HARD = tone('#c9c4b8'), COPE = tone('#b9b6ab'), unitC = new THREE.BoxGeometry(1, 1, 1).translate(0, .5, 0);

const merge = g => {
  const by = new Map();
  for (const m of g.children) if (!m.isInstancedMesh && m.isMesh && !m.userData.own) { const k = m.material.uuid + m.castShadow + Object.keys(m.geometry.attributes).sort(); (by.get(k) ?? by.set(k, []).get(k)).push(m); }
  for (const list of by.values()) {
    if (list.length < 2) continue;
    const geos = list.map(m => { m.updateMatrix(); return m.geometry.applyMatrix4(m.matrix); }), one = new THREE.Mesh(mergeGeometries(geos), list[0].material);
    one.castShadow = list[0].castShadow; one.receiveShadow = true; g.remove(...list); geos.forEach(x => x.dispose()); g.add(one);
  }
};
export class EWorld {
  constructor(scene, T) {
    this.scene = scene; this.T = T; this.layers = []; this.shapers = []; this.paint = []; this.chunks = new Map(); this.part = new Map(); this.builds = []; this.warmAt = C?.WARM; this.ctx = null; this.last = 0; this.ms = [];
    if (C) grade(ROUTE);
    for (const f of extras) f(this);
    T.kindOf = (s, side) => barrierKind(this, s, side); this.land = new ETerrain(scene, T, this); this.lampsets = [];
    this.cells = []; for (let i = 0; i * CH < T.length; i++) { const set = new Set(); for (let s = i * CH; s <= Math.min(T.length, (i + 1) * CH); s += 20) { const k = Math.min(T.n - 1, s / 5 | 0), x = T.x[k], z = T.z[k]; for (let a = Math.floor((x - 150) / CELL); a <= Math.floor((x + 150) / CELL); a++) for (let b = Math.floor((z - 150) / CELL); b <= Math.floor((z + 150) / CELL); b++) if (this.land.level.has(key(a, b))) set.add(key(a, b)); } this.cells.push([...set]); }
    for (const f of furniture.layers) f(this);
    if (C && ROUTE !== 'wuling') opened(this);
  }
  roadDist(x, z, skip = -1e9) {
    const T = this.T; let best = 1e9; const list = this.land.cand.get(key(Math.floor(x / CELL), Math.floor(z / CELL))); if (!list) return best;
    for (const i of list) { if (Math.abs(i * 5 - skip) < 60) continue; const d = Math.hypot(T.x[i] - x, T.z[i] - z) - Math.max(T.wl[i], T.wr[i]) - SHOULDER; if (d < best) best = d; }
    return best;
  }
  clear(s, d, r = .5) {
    const T = this.T, p = T.pos(clamp(s, 0, T.length - 1), d, {}), W = T.width(s), out = d < 0 ? -d : d > W ? d - W : 0;
    if (!out || T.inTunnel(s) || this.roadDist(p.x, p.z) < r + .7) return false;
    let k = 0; for (let e = -10; e <= 40; e += 10) { const c = T.curve(clamp(s + e, 0, T.length)); if (Math.abs(c) > Math.abs(k)) k = c; }
    return !(Math.abs(k) > 1 / 250 && (k > 0 ? d > W : d < 0) && out - r < Math.min(12, 200 * Math.abs(k)));
  }
  info(i) {
    const T = this.T, s0 = i * CH, s1 = Math.min(T.length - .1, s0 + CH), o = T.pos(s0, T.axis(s0), {}), group = new THREE.Group(), P = {}, X = new THREE.Object3D(), world = this;
    const at = (s, d, y = null) => { T.pos(clamp(s, 0, T.length - .1), d, P); return { x: P.x - o.x, y: (y ?? P.y) - o.y, z: P.z - o.z, h: P.h }; };
    const groundAt = (x, z) => world.land.meshY(x, z) ?? world.land.surface(x, z).h;
    const ground = (s, d) => { T.pos(clamp(s, 0, T.length - .1), d, P); return groundAt(P.x, P.z); };
    const inst = (geo, mat, list, shadow = false) => {
      if (!list.length) return null; const m = new THREE.InstancedMesh(geo, mat, list.length);
      list.forEach(([s, d, y, sx = 1, sy = 1, sz = 1, ry = 0, c], k) => { const q = at(s, d, y); X.position.set(q.x, q.y, q.z); X.rotation.set(0, ry - q.h, 0); X.scale.set(sx, sy, sz); X.updateMatrix(); m.setMatrixAt(k, X.matrix); if (c) m.setColorAt(k, c); });
      m.castShadow = shadow; m.receiveShadow = true; m.computeBoundingSphere(); m.userData.shared = true; group.add(m); return m;
    };
    const ss = [s0]; while (ss.at(-1) < s1 - .01) { const s = ss.at(-1), k = Math.max(Math.abs(T.curve(s)), Math.abs(T.curve(Math.min(s + 5, T.length - 1)))); ss.push(Math.min(s1, s + (k > 1 / 35 ? 1.25 : k > 1 / 120 ? 2.5 : 5))); }
    const strip = (prof, mat, { a = s0, b = s1, uv = (s, d) => [d / 3.65, (s - s0) / 4], shadow = false } = {}) => {
      a = Math.max(a, s0); b = Math.min(b, s1); if (b - a < .2) return null;
      const v = [], u = [], c = [], ix = []; let prev = -1, tinted = false; const list = [a, ...ss.filter(s => s > a + .1 && s < b - .1), b];
      for (const s of list) {
        const pr = prof(s); if (!pr) { prev = -1; continue; } const k = v.length / 3, ax = T.axis(s), kk = T.curve(s), lim = Math.abs(kk) > .01 ? Math.max(.5, 1 / Math.abs(kk) - 1.2) : 1e9;
        for (const [d0, y, rgb, out] of pr) { let e = d0 - ax; if (e * kk > 0 && Math.abs(e) > lim) e = Math.sign(e) * lim; T.pos(s, e + ax, P); v.push(P.x - o.x, y - o.y, P.z - o.z); u.push(...uv(s, d0, y, out)); if (rgb) c.push(...rgb), tinted = true; }
        if (prev >= 0) for (let j = 0; j < pr.length - 1; j++) ix.push(prev + j, prev + j + 1, k + j, prev + j + 1, k + j + 1, k + j); prev = k;
      }
      if (!ix.length) return null; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); if (tinted) g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setIndex(ix); g.computeVertexNormals();
      const m = new THREE.Mesh(g, mat); m.receiveShadow = true; m.castShadow = shadow; group.add(m); return m;
    };
    return { i, s0, s1, origin: o, group, T, world, R: rng(i * 7919 + 13), samples: ss, region: T.region(s0 + CH / 2), shore: T.shore(s0 + CH / 2), coast: T.coast(s0 + CH / 2), tunnels: T.tunnels.filter(q => q.s1 > s0 && q.s0 < s1), bridges: T.bridges.filter(q => q.s1 > s0 && q.s0 < s1), tunnel: s => T.inTunnel(s), shed: s => T.inShed(s), bridge: s => T.onBridge(s), at, ground, groundAt, clear: (s, d, r) => world.clear(s, d, r), inst, strip };
  }
  *road(q) {
    const { T, s0, s1, strip, inst, ground, R } = q, W = s => T.width(s), Y = s => T.roadY(s);
    const fringe = [], Rf = rng(Math.floor(s0 / CH) * 131 + 7);
    for (const side of [-1, 1]) for (let v = Math.ceil(s0); v < s1; v += .75 + Rf() * .5) {
      if (noise(v / 17, side * 5.7) < .36 || T.inTunnel(v) || T.inShed(v) || T.onBridge(v) || T.gorge(v) || this.townAt?.(v) === 'town' || T.zone(v).b > .7 || this.seaWall?.(v, side)) continue;
      const big = Math.abs(T.curve(v)) < 1 / 90 && Rf() < .16, size = big ? .8 + Rf() * .3 : .36 + Rf() * .42, e = Math.max(1.55, 1.15 + size * .9) + Rf() * .45, d = side > 0 ? W(v) + e : -e, low = ground(v, d), P = T.pos(v, d, {});
      if (Y(v) - low > 1.3 || this.roadDist(P.x, P.z, v) < 1 || Rf() > (C?.FRINGE ?? 1)) continue;
      fringe.push([v, d, Y(v) - .2, size * 1.15, size * (big ? 1.25 : .95), size * 1.15, Rf() * 6.3]);
    }
    const hem = inst(bushes.g, bushes.mat, fringe); if (hem) hem.userData.shared = true;
    yield;
    const wear = (s, d) => { const t = .95 + .1 * Math.sin(s / 17 + d * 2.3) * Math.sin(s / 41 - d) - .07 * Math.exp(-((Math.abs(((d / 3.4) % 1 + 1) % 1 - .5) - .26) ** 2) / .01); return [t, t, t * .985]; };
    strip(s => { const w = W(s), L = T.axis(s), y = Y(s); return [[-SHOULDER, y - .01, HARD, SHOULDER], [0, y, HARD, 0], [0, y, wear(s, 0)], [L / 2, y, wear(s, L / 2)], [L, y, wear(s, L)], [(L + w) / 2, y, wear(s, (L + w) / 2)], [w, y, wear(s, w)], [w, y, HARD, 0], [w + SHOULDER, y - .01, HARD, SHOULDER]]; }, M.road, { uv: (s, d, y, out) => [out === undefined ? d / 3.65 : 64 + out / 3.65, (s - s0) / 4] });
    skids(strip, { s0, s1, T });
    const line = (d, w, m, on, a, b) => strip(s => on && !on(s) ? null : [[d(s) - w / 2, Y(s) + .02], [d(s) + w / 2, Y(s) + .02]], m, { a, b });
    const two = s => !T.oneway(s) && !C?.PLAIN?.(s);
    line(() => .18, .14, M.white, two); line(s => W(s) - .18, .14, M.white);
    line(() => .25, .14, M.yellow, s => T.oneway(s));
    for (const e of [-.14, .14]) line(s => T.axis(s) + e, .11, M.yellow, s => two(s) && centre(T, s) === 'double');
    for (let s = Math.ceil(s0 / 9) * 9; s < s1; s += 9) if (two(s) && centre(T, s) === 'dash') line(v => T.axis(v), .12, M.yellow, null, s, Math.min(s1, s + 4));
    for (let s = s0 + 2; s < s1 - 4; s += 10) { const n = T.laneCount(s); for (let l = 1; l < n; l++) for (const dir of T.oneway(s) ? [1] : [1, -1]) line(v => { const L = T.axis(v), w = W(v); return T.oneway(s) ? l * w / n : dir > 0 ? L + l * (w - L) / n : L - l * L / n; }, .13, M.white, null, s, s + 4); }
    for (const side of [-1, 1]) {
      yield;
      const edge = s => side > 0 ? W(s) : 0, at = (s, e) => edge(s) + side * e;
      strip(s => { if (T.inTunnel(s) || T.onBridge(s) || T.gorge(s)) return null; const y = Y(s), low = Math.min(y - .7, ground(s, at(s, 1.75)) - .35), wall = y - low > 1.3, c = wall ? STONE : DIRT; return [[at(s, SHOULDER), y - .012, DIRT], [at(s, 1.4), y - .1, DIRT], [at(s, 1.42), y - .12, c], [at(s, wall ? 1.55 : 1.85), low, c]]; }, MATS.verge, { uv: (s, d, y) => [s / 4, y / 3] });
      const wall = [];
      for (let a = s0; a < s1 - .5; a += 10) {
        const b = Math.min(s1, a + 10), m = (a + b) / 2; if (T.inTunnel(m) || T.inShed(m) || T.onBridge(m) || T.gorge(m) || C?.OWNWALL || this.seaWall?.(m, side)) continue;
        if (!C?.SLOPE?.(m) && ground(m, at(m, 4.6)) - Y(m) > 1.3 && (this.townAt?.(m) ?? 'farm') === 'farm') wall.push([a, b]);
      }
      const runs = l => l.reduce((o, [a, b]) => { const p = o.at(-1); p && a - p[1] < .1 ? p[1] = b : o.push([a, b]); return o; }, []);
      for (const [a, b] of runs(wall)) {
        const face = (lo, top) => { strip(s => { const d = at(s, 1.9), P = T.pos(s, d, {}); if (this.roadDist(P.x, P.z, s) < 1) return null; const y = Y(s), t = top(s); return [[at(s, 1.52), y - .6], [at(s, 1.62 + t * .13), y + t]]; }, wallFace(), { a, b, uv: (s, d, y) => [s % 10200, y - Y(s)] }); strip(s => { const d = at(s, 1.9), P = T.pos(s, d, {}); if (this.roadDist(P.x, P.z, s) < 1) return null; const y = Y(s), t = top(s), e = 1.62 + t * .13; return [[at(s, e), y + t, COPE], [at(s, e + .45), y + t + .02, COPE], [at(s, e + .5), y + t - .05, DIRT], [at(s, e + 2), Math.min(y + t + .5, ground(s, at(s, e + 2))) - .2, DIRT]]; }, MATS.verge, { a, b, uv: (s, d, y) => [s / 4, y / 3] }); };
        if (C && b - a > 18 && Math.floor(a / 170) % 3 !== 0 && ground((a + b) / 2, at((a + b) / 2, 4.6)) - Y((a + b) / 2) > 2) {
          const tall = s => clamp(ground(s, at(s, 4.6)) - Y(s) + .3, 1.2, 4.6);
          face(Y, s => (tall(s - 8) + tall(s - 4) + 2 * tall(s) + tall(s + 4) + tall(s + 8)) / 6 * (.4 + .6 * Math.min(1, (s - a) / 6 + (a === s0 ? 1 : 0), (b - s) / 6 + (b === s1 ? 1 : 0))));
          continue;
        }
        if (C) {
          const rise = s => clamp(ground(s, at(s, 4.6)) - Y(s), .3, 2.6) * (.35 + .65 * Math.min(1, (s - a) / 8 + (a === s0 ? 1 : 0), (b - s) / 8 + (b === s1 ? 1 : 0)));
          strip(s => { const y = Y(s), t = rise(s) * (.8 + .4 * noise(s / 13, side * 3)), P = T.pos(s, at(s, 3), {}); if (this.roadDist(P.x, P.z, s) < 1) return null; return [[at(s, 1.5), y - .6, SOIL], [at(s, 1.95), y + t * .3, noise(s / 9, side) > .6 ? SOIL : GROWN], [at(s, 2.9), y + t * .85, GROWN], [at(s, 3.9), y + t + .15, GROWN], [at(s, 4.8), Math.min(y + t, ground(s, at(s, 4.8))) - .3, GROWN]]; }, earth(), { a, b, uv: (s, d, y) => [s / 2.5, (y + d) / 2.5] });
          const tufts = [], G = getFlora();
          for (let v = Math.ceil(a / .9) * .9; v < b; v += .9) { const e = 1.9 + R() * 1.9, size = .25 + R() * .4, P = T.pos(v, at(v, 3), {}); if (this.roadDist(P.x, P.z, v) >= 1) tufts.push([v, at(v, e), Y(v) + rise(v) * Math.min(.9, (e - 1.5) / 1.7) - .12, size * 1.6, size * 1.3, size * 1.6, R() * 6.3]); }
          const m = inst(G.shrub, G.leaves, tufts); if (m) m.userData.shared = true;
          continue;
        }
        const h = s => { const d = at(s, 1.9), P = T.pos(s, d, {}); return this.roadDist(P.x, P.z, s) < 1 ? .4 : clamp(ground(s, at(s, 4.6)) - Y(s) - .2, .4, 3.6); };
        const taper = s => (h(s - 6) + 2 * h(s) + h(s + 6)) / 4 * (.35 + .65 * Math.min(1, (s - a) / 8 + (a === s0 ? 1 : 0), (b - s) / 8 + (b === s1 ? 1 : 0)));
        face(Y, taper);
      }
    }
    yield; this.bridge(q); this.tube(q); yield; barriers(this, q);
  }
  groundY(p) { return this.land.meshY(p.x, p.z) ?? this.land.surface(p.x, p.z).h; }
  bridge(q) {
    const { T, s0, s1, strip, inst, ground } = q, W = s => T.width(s), Y = s => T.roadY(s);
    let any = false; for (let s = s0; s <= s1; s += 5) any ||= T.onBridge(s); if (!any) return;
    const on = f => s => T.onBridge(s) ? f(s) : null;
    strip(on(s => { const y = Y(s), w = W(s); return [[-1.45, y + .02], [-1.45, y - .6], [-.6, y - 1.7], [w + .6, y - 1.7], [w + 1.45, y - .6], [w + 1.45, y + .02], [w + .8, y - .012]]; }), M.conc, { uv: (s, d) => [s / 6, d / 6], shadow: true });
    strip(on(s => [[-.8, Y(s) - .012], [-1.45, Y(s) + .02]]), M.conc);
    const piers = []; for (let s = Math.ceil(s0 / 30) * 30; s < s1; s += 30) { if (!T.onBridge(s - 6) || !T.onBridge(s + 6) || C?.NOPIER && s > C.NOPIER[0] && s < C.NOPIER[1]) continue; const d = T.axis(s), P = T.pos(s, d, {}), g = Math.max(ground(s, d), -3) - 1.5, top = Y(s) - 1.6; if (top - g > 1.5 && this.roadDist(P.x, P.z, s) > 1) piers.push([s, d, g, Math.min(5, W(s) * .55), top - g, 1.6]); }
    inst(unitC, M.conc, piers, true);
  }
  tube(q) {
    const { T, s0, s1, strip, inst, at } = q, W = s => T.width(s), Y = s => T.roadY(s);
    let any = false; for (let s = s0; s <= s1; s += 5) any ||= T.inTunnel(s) || T.inShed(s); if (!any) return;
    const arch = s => { const w = W(s), y = Y(s), c = w / 2, r = w / 2 + 1.25; return [[-1.25, y - .2], [-1.25, y + 3.4], ...[1, 2, 3, 4, 5, 6, 7].map(k => { const a = Math.PI * (1 - k / 8); return [c + Math.cos(a) * r, y + 3.4 + Math.sin(a) * 2.9]; }), [w + 1.25, y + 3.4], [w + 1.25, y - .2]]; };
    strip(s => T.inTunnel(s) && !T.gorge(s) ? arch(s) : null, MATS.lining, { uv: (s, d, y) => [s / 6, (d + y) / 4], shadow: true });
    for (const t of T.tunnels) if (!t.shed) for (const [a, b] of [[t.s0, Math.min(t.s1, t.s0 + 18)], [Math.max(t.s0, t.s1 - 18), t.s1]]) strip(s => { if (!T.inTunnel(s)) return null; const w = W(s), y = Y(s); return [[-11, y - 1.5, COVER], [-9, y + 7.4, COVER], [-2, y + 9.2, COVER], [w + 2, y + 9.2, COVER], [w + 9, y + 7.4, COVER], [w + 11, y - 1.5, COVER]]; }, MATS.verge, { a, b, uv: (s, d, y) => [s / 4, d / 3] });
    const lamps = [], exits = [];
    for (let s = Math.ceil(s0 / 8) * 8; s < s1; s += 8) if (T.inTunnel(s) && (!T.gorge(s) || T.gorgeTunnels.some(t => s >= t.s0 && s <= t.s1 && /天祥隧道|布洛灣隧道/.test(t.name)))) for (const d of [.6, W(s) - .6]) lamps.push([s, d, Y(s) + 4.75, .35, .1, 1.6]);
    for (let s = Math.ceil(s0 / 60) * 60; s < s1; s += 60) if (T.inTunnel(s)) exits.push([s, -1.15, Y(s) + 1.5, .08, .35, .9]);
    inst(unitC, MATS.lamp, lamps); inst(unitC, MATS.exit, exits);
    for (const t of T.tunnels) {
      if (t.shed) continue;
      for (const [s, face] of [[t.s0, 1], [t.s1, -1]]) {
        if (s < s0 || s >= s1 + .01 || !T.inTunnel(s + face * 3)) continue;
        const w = W(s), sh = new THREE.Shape(); sh.moveTo(-w / 2 - 6, -1.5); sh.lineTo(w / 2 + 6, -1.5); sh.lineTo(w / 2 + 6, 9.5); sh.lineTo(-w / 2 - 6, 9.5);
        const hole = new THREE.Path(); arch(s).forEach(([d, y], k) => hole[k ? 'lineTo' : 'moveTo'](d - w / 2, Math.max(-1, y - Y(s)))); sh.holes.push(hole);
        const cv = [], ci = [];
        for (let d = -10, k = 0; d <= w + 10.01; d += (w + 20) / 16, k++) {
          const P = T.pos(s + face * 5, d, {}), dome = C?.MOUND ? Y(s) + lerp(9.6, -1.5, clamp((Math.abs(d - w / 2) - w / 2 - 1) / 9, 0, 1)) : Y(s) + 9.6, top = Math.max(dome, this.land.surface(P.x, P.z).h + .3), foot = Math.abs(d - w / 2) < w / 2 + 5.9 ? Y(s) + 9.3 : Y(s) - 1.5, p = at(s + face * .35, d, foot);
          cv.push(p.x, p.y, p.z, p.x, p.y + top - foot, p.z); if (k) face > 0 ? ci.push(2 * k - 2, 2 * k, 2 * k - 1, 2 * k, 2 * k + 1, 2 * k - 1) : ci.push(2 * k - 2, 2 * k - 1, 2 * k, 2 * k, 2 * k - 1, 2 * k + 1);
        }
        const cg = new THREE.BufferGeometry(); cg.setAttribute('position', new THREE.Float32BufferAttribute(cv, 3)); cg.setIndex(ci); cg.setAttribute('normal', new THREE.Float32BufferAttribute(cv.map((v, k) => k % 3 === 1 ? 1 : 0), 3)); if (C?.MOUND) { cg.setAttribute('uv', new THREE.Float32BufferAttribute(cv.flatMap((v, k) => k % 3 ? [] : [k / 12, cv[k + 1] / 3]), 2)); cg.setAttribute('color', new THREE.Float32BufferAttribute(cv.flatMap((v, k) => k % 3 ? [] : GROWN), 3)); }
        q.group.add(new THREE.Mesh(cg, C?.MOUND ? earth() : MATS.hill));
        const m = new THREE.Mesh(new THREE.ShapeGeometry(sh), M.conc), p = at(s, w / 2); m.position.set(p.x, p.y, p.z); m.rotation.y = -p.h; m.receiveShadow = true; q.group.add(m);
        const plate = tools.panel(Math.min(7, w * .7), 1.1, '#d9d4c4', (x, a, c) => { x.fillStyle = '#26221c'; tools.fit(x, t.name ?? '隧道', a / 2, c * .54, a - 60, c * .62, 900); });
        const n = at(s - face * .15, w / 2); plate.position.set(n.x, n.y + 7.6, n.z); plate.rotation.y = -n.h + (face > 0 ? 0 : Math.PI); q.group.add(plate);
      }
    }
    for (let a = s0; a < s1 - .5; a += 5) {
      if (!T.inShed(a + 2.5) || T.gorge(a)) continue; const b = Math.min(s1, a + 5), open = T.coast(a).sign, edge = (s, side, e) => (side > 0 ? W(s) + e : -e);
      strip(s => [[edge(s, -open, 1.2), Y(s) - .5], [edge(s, -open, 1.2), Y(s) + 5.4]], MATS.lining, { a, b, shadow: true });
      strip(s => { const y = Y(s), l = edge(s, -open, 1.5), r = edge(s, open, 1.5); return [[l, y + 5.4], [r, y + 5.4], [r, y + 6.1], [l, y + 6.1], [l, y + 5.4]]; }, M.conc, { a, b, shadow: true });
      inst(unitC, M.conc, [[a + 2.5, edge(a + 2.5, open, 1.36), Y(a + 2.5) - .5, .5, 6, .5]], true);
      if (C) inst(unitC, stripes(), [[a + 2.5, edge(a + 2.5, open, 1.36), Y(a + 2.5), .54, 1.1, .54]]);
    }
  }
  drop(c) {
    for (const l of this.layers) l.drop?.(c.info);
    this.scene.remove(c.info.group); c.info.group.traverse(m => { if (m.isInstancedMesh) { m.dispose(); if (!m.userData.shared) m.geometry.dispose(); } else if ((m.isMesh || m.isLine) && !m.userData.shared) m.geometry.dispose(); if (m.userData.own) { m.material.map?.dispose(); m.material.dispose(); } });
  }
  reset() { for (const c of this.chunks.values()) this.drop(c); this.chunks.clear(); this.builds.length = 0; this.part.clear(); }
  *chunk(i) {
    const info = this.info(i); yield; yield* this.road(info); yield; merge(info.group); yield; this.prepare?.(info.group.children); yield;
    this.scene.add(info.group); this.chunks.set(i, { info, g: info.group, o: info.origin });
    for (const l of this.layers) if (l.build) this.builds.push({ i, info, l });
  }
  step(job) {
    if (this.chunks.get(job.i)?.info !== job.info) return true;
    const list = job.info.group.children; job.from ??= list.length;
    if (!job.held) {
      if (!job.gen) { const r = job.l.build(job.info); if (r?.next) job.gen = r; }
      if (job.gen && !job.gen.next().done) return false;
      job.held = list.slice(job.from).filter(o => o.visible); for (const o of job.held) o.visible = false;
    }
    const o = job.held.shift(); if (o) { this.prepare?.([o]); o.visible = true; }
    return !job.held.length;
  }
  update(s, o, sync) { for (const _ of this.work(s, o, sync)); }
  *work(s, o, sync) {
    uNight.value = night.value;
    const T = this.T, L = this.land, t0 = performance.now(), dt = clamp((t0 - this.last) / 1000, 0, .05); this.last = t0;
    const a = Math.max(0, Math.floor((s - 250) / CH)), b = Math.min(this.cells.length - 1, Math.floor((s + 1300) / CH));
    for (const [i, c] of this.chunks) if (i < a || i > b) { this.drop(c); this.chunks.delete(i); }
    const want = new Set(), order = []; const here = Math.floor(s / CH);
    for (let i = a; i <= Math.min(this.cells.length - 1, b + 1); i++) order.push(i); order.sort((p, q) => Math.abs(p - here - 1) - Math.abs(q - here - 1));
    for (const i of order) for (const k of this.cells[i]) want.add(k);
    for (const k of L.made.keys()) if (!want.has(k)) L.dropNear(k);
    const P = T.pos(clamp(s + 900, 0, T.length - 1), 0, {}), mids = L.wantMid(P.x, P.z);
    const over = () => !sync && performance.now() - t0 > BUDGET;
    let did = 0, tiles = 0; const part = this.part, at = k => [Math.floor(k / 16384) - 8192, k % 16384 - 8192];
    const run = function* (k, make) { let g = part.get(k); if (!g) part.set(k, g = make()); while (!g.next().done) { did++; yield; if (over()) return false; } part.delete(k); did++; yield; return true; };
    const near = k => run(k, () => L.nearGen(...at(k)));
    for (const k of part.keys()) if (typeof k === 'number' ? !want.has(k) : k[0] === 'c' ? +k.slice(1) < a || +k.slice(1) > b : !mids.some(m => k === `m${m.i},${m.j}`)) part.delete(k);
    for (const m of mids) { if (tiles && (!sync || tiles >= 4)) break; if (!(yield* run(`m${m.i},${m.j}`, () => L.midGen(m.i, m.j)))) break; tiles++; }
    for (const i of order) { if (i > b || this.chunks.has(i) || sync && Math.abs(i - here) > 1) continue; if (did && over()) break; for (const k of this.cells[i]) if (!L.made.has(k)) { if (did && over() || !(yield* near(k))) break; } if (this.cells[i].some(k => !L.made.has(k)) || did && over()) break; if (!(yield* run(`c${i}`, () => this.chunk(i)))) break; }
    for (const k of want) { if (sync || did && over()) break; if (L.made.has(k)) continue; if (!(yield* near(k))) break; }
    let n = 0; while (this.builds.length && (sync || !n && !did || !over())) { if (this.step(this.builds[0])) this.builds.shift(); n++; yield; }
    for (const c of this.chunks.values()) c.g.position.set(c.o.x - o.x, c.o.y - o.y, c.o.z - o.z);
    L.update(P.x, P.z, o);
    const state = { s, o, dt, night: night.value, clock: t0 / 1000, ...this.ctx };
    for (const l of this.layers) l.update?.(dt, state);
    if (!sync) { this.ms.push(performance.now() - t0); if (this.ms.length > 5000) this.ms.shift(); }
  }
  built(s) { const here = Math.floor(s / CH), near = i => Math.abs(i - here) <= 1; for (let i = Math.max(0, here - 1); i <= Math.min(this.cells.length - 1, here + 1); i++) if (!this.chunks.has(i)) return false; return !this.builds.some(j => near(j.i)); }
  dispose() { this.reset(); for (const l of this.layers) l.dispose?.(); }
}
