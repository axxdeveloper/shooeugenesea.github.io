import * as THREE from 'three';
import { clamp, noise, rng } from '../track.js';
import { Kit, litPane } from './towns.js';
import { C, ROUTE } from './cfg.js';
import { Stamps, stampHouse, stampFence, HOUSES, uStreet } from './street.js';
import { getFlora } from '../central/flora.js';

const LOT = 13, ROOF = ['#9a4438', '#3f6d8c', '#8d9295', '#7c5a48', '#2f6e5c', '#a8aaa6'], WALL = ['#d8d4c8', '#c9c2b0', '#b9bfc0', '#8f9a8c', '#c7a58c', '#e4e2da', '#7d8a93'];
const SHOPFRONTS = { central: [[31000, 36500, 0], [76000, 86000, 2], [160000, 168000, 0]], south: [[35000, 38500, 2], [40000, 45000, 0]], ali: [[0, 75000, 1]], wuling: [[0, 30000, 1], [30000, 41000, 2]], yangjin: [[9000, 27000, 0]], neicoast: [[0, 60000, 3]], nanhui: [[0, 80000, 2]] }[ROUTE] ?? [];
const wireM = new THREE.LineBasicMaterial({ color: '#23252a' });
const pick = (R, l) => l[R() * l.length | 0];

export default function (world) {
  const T = world.T, F = getFlora(), MARGIN = 900, spans = [];
  for (const p of T.places ?? []) if (/village|hamlet|town/.test(p.kind) && p.dist < 120) spans.push([p.s, p.s, p.kind === 'hamlet' ? 260 : 450]);
  const core = [...C.ZONES.filter(z => z[2] !== 'farm'), ...C.VILLAGES ?? []];
  for (const [a, b] of core) spans.push([a, b, MARGIN]);
  const low = s => !T.gorge?.(s) && T.roadY(s) < 2300;
  const density = s => { let v = 0; for (const [a, b, m] of spans) { const out = s < a ? a - s : s > b ? s - b : 0; if (out < m) v = Math.max(v, 1 - .4 * out / m); } return v && low(s) ? v : 0; };
  const built = s => core.some(([a, b]) => s >= a && s < b);
  const open = s => s > 20 && s < T.length - 20 && !T.inTunnel(s) && !T.inShed(s) && !T.onBridge(s);
  const lots = new Map();
  const lot = (k, side) => {
    const key = k * 2 + (side > 0); let v = lots.get(key); if (v !== undefined) return v;
    const R = rng(k * 911 + (side > 0 ? 5 : 3)), s = k * LOT + 6, p = density(s), roll = R();
    v = C.NOLOTS || !p || side === C.coast?.(s).sign && C.coast(s).dist < 260 || C.QUIET?.some(([a, b]) => s >= a && s < b) || !open(s - 7) || !open(s + 7) || Math.abs(T.curve(s)) > 1 / 30 ? null : built(s) ? (roll < .25 ? 'wall' : null) : roll < .52 * p ? 'house' : roll < .68 * p ? 'shed' : roll < .95 * p ? 'wall' : null;
    lots.set(key, v); return v;
  };
  world.lot = (s, d) => { const side = d < 0 ? -1 : 1, out = d < 0 ? -d : d - T.width(clamp(s, 0, T.length - 1)), v = lot(Math.floor(s / LOT), side); return (v === 'house' || v === 'shed') && out < 11; };
  const bare = T.bare; T.bare = (s, side) => bare?.(s, side) || world.lot(s, side > 0 ? T.width(s) + 3 : -3);

  world.layers.push({
    update(dt, st) { if (!C.NOLOTS) uStreet.value = st.night; },
    *build(q) {
      const { s0, s1, at, ground, group } = q, K = new Kit(), wires = [], grove = [], R = rng(q.i * 6151 + 29);
      const Y = s => T.roadY(s), edge = (s, side, e) => side > 0 ? T.width(s) + e : -e, rise = (s, side, e) => ground(s, edge(s, side, e)) - Y(s);
      const built = new Stamps();
      const stand = (s, side, e) => { const p = at(s, edge(s, side, e)); K.at(p.x, p.y - .1, p.z, -p.h - side * Math.PI / 2); return p; };

      for (let k = Math.ceil((s0 - 6) / LOT); k * LOT + 6 < s1; k++) for (const side of [-1, 1]) {
        const kind = lot(k, side); if (!kind) continue;
        yield;
        const r = rng(k * 313 + (side > 0 ? 17 : 11)), s = k * LOT + 6, e = 1.8 + r() * 1.6;
        if (kind === 'wall') {
          if (Math.abs(rise(s, side, 2)) > 2 || !world.clear(s, edge(s, side, 1.9), .4)) continue;
          stand(s, side, 1.75); stampFence(built, (k * 3 + (side > 0 ? 1 : 0)) % 4, K.x, K.y, K.z, K.a);
          continue;
        }
        const w = 5 + r() * 4.5, depth = 4 + r() * 2.5, front = rise(s, side, e), back = rise(s, side, e + depth);
        if (front > 2.5 || back > 5.5 || back < -16 || !world.clear(s, edge(s, side, e), .6) || !world.clear(s, edge(s, side, e + depth), w / 2)) continue;
        stand(s, side, e);
        const h = kind === 'shed' ? 2.7 + r() * .5 : r() < .3 ? 5.3 : 2.7 + r() * .6, roof = pick(r, ROOF), foot = Math.min(0, front, back) - 1;
        if (kind === 'shed') {
          K.box(-w / 2, w / 2, foot, .05, -depth, 0, '#8a867c');
          for (const x of [-w / 2 + .15, 0, w / 2 - .15]) for (const z of [-.2, -depth + .2]) K.box(x - .07, x + .07, 0, h, z - .07, z + .07, '#6f7376');
          K.box(-w / 2, w / 2, 0, h - .3, -depth, -depth + .1, pick(r, WALL));
          for (let n = 0; n < 4; n++) { const x = -w / 2 + .5 + r() * (w - 1.8), z = -depth + .4 + r() * 1.5; K.box(x, x + .5 + r() * .8, 0, .4 + r() * .9, z, z + .6, pick(r, ['#b06a2c', '#3f6d8c', '#7b6a4c', '#c9c5b8'])); }
        } else {
          const shop = SHOPFRONTS.find(([a, b]) => s >= a && s < b), v = (k * 5 + (side > 0 ? 3 : 0)) % HOUSES;
          stampHouse(built, v, h > 4, shop && (k + (side > 0 ? 3 : 0)) % 7 === 0 ? shop[2] : -1, K.x, K.y, K.z, K.a, w, depth, foot);
        }
        const hi = h + .9, z0 = -depth - .35, z1 = .7;
        K.quad([-w / 2 - .3, h, z1], [w / 2 + .3, h, z1], [w / 2 + .3, hi, z0], [-w / 2 - .3, hi, z0], roof); K.quad([w / 2 + .3, h - .05, z1], [-w / 2 - .3, h - .05, z1], [-w / 2 - .3, hi - .05, z0], [w / 2 + .3, hi - .05, z0], '#9a9d9f');
        for (let x = -w / 2; x < w / 2; x += .9) K.quad([x, h + .03, z1], [x + .14, h + .03, z1], [x + .14, hi + .03, z0], [x, hi + .03, z0], '#d0cec6');
        if (kind === 'house') for (const x of [-w / 2, w / 2]) K.quad(...(x > 0 ? [[x, h, -.05], [x, h, -depth]] : [[x, h, -depth], [x, h, -.05]]), [x, hi - .08, -depth], [x, hi - .08, -depth], '#b9b2a4');
        if (kind === 'house' && r() < .5) { const x = -w / 2 + 1 + r() * (w - 2), z = -depth + 1.1; for (const u of [-.45, .45]) K.box(x + u - .05, x + u + .05, h, hi + .5, z - .05, z + .05, '#77797c'); K.cyl(x, z, hi + .5, hi + 1.7, .62, .62, '#c9ced2', 8); K.cyl(x, z, hi + 1.7, hi + 1.95, .62, .12, '#aab0b4', 8); }
      }

      let prev = null;
      for (let k = Math.ceil(s0 / 32); k * 32 <= s1 + 31; k++) {
        yield;
        const s = Math.min(k * 32, T.length - 30), side = noise(s / 900, 6.6) < .5 ? -1 : 1;
        if (!density(s) || !open(s) || !world.clear(s, edge(s, side, 1.7), .1)) { prev = null; continue; }
        const inside = s < s1, p = at(s, edge(s, side, 1.7)), head = [-.55, 0, .55].map((u, n) => [p.x + Math.cos(p.h) * u, p.y + 8.3 - (n === 1 ? .7 : 0), p.z + Math.sin(p.h) * u]);
        if (inside) { K.at(p.x, p.y, p.z, -p.h); K.cyl(0, 0, Math.min(-.5, rise(s, side, 1.7) - .5), 8.6, .16, .11, '#8b877c', 6); K.box(-.7, .7, 8.2, 8.34, -.06, .06, '#4d4a44'); if (k % 4 === 0) K.cyl(.25, 0, 6.4, 7.2, .22, .22, '#8d9295', 6); }
        if (prev && prev.side === side) for (let n = 0; n < 3; n++) for (let j = 0; j < 5; j++) for (const u of [j / 5, (j + 1) / 5]) wires.push(prev.head[n][0] + (head[n][0] - prev.head[n][0]) * u, prev.head[n][1] + (head[n][1] - prev.head[n][1]) * u - 1.8 * u * (1 - u), prev.head[n][2] + (head[n][2] - prev.head[n][2]) * u);
        prev = inside ? { head, side } : null;
      }

      for (let s = Math.ceil(s0 / 36) * 36; s < s1; s += 36) {
        if (s < 40 || s > T.length - 40 || T.inTunnel(s) || T.inShed(s) || T.gorge?.(s) || T.roadY(s) > 900 || !(T.width(s) >= 12 || T.onBridge(s) && T.width(s) >= 9)) continue;
        for (const side of [-1, 1]) {
          stand(s, side, 1.6); K.cyl(0, 0, -1, 8.4, .13, .08, '#c3c7c8', 6); K.bar([0, 8.4, 0], [0, 9.1, 1.7], .09, '#c3c7c8'); K.box(-.22, .22, 8.95, 9.18, 1.5, 2.25, '#d8dbd8'); K.box(-.16, .16, 8.9, 8.95, 1.6, 2.15, '#f4eec8');
        }
      }

      for (let s = Math.ceil(s0 / 3.4) * 3.4; s < s1; s += 3.4) {
        const c = T.curve(s), bend = Math.abs(c) >= 1 / 180; if (!open(s) || T.gorge?.(s) || T.roadY(s) > 2600 || C.BALD?.some(([a, b]) => s >= a && s < b)) continue;
        yield;
        for (const side of [-1, 1]) {
          if (C.coast && T.view?.(s, side)) continue;
          const hill = rise(s, side, 8) > 1.2, inner = bend && c * side > 0 && !hill, e = (inner ? 13 : 3.4) + R() * R() * (bend ? 11 : 6), size = 1.3 + R() * 1.7; if (!bend && (!hill || R() > .5) || noise(s / 80, side * 4.4) < .26 || world.lot(s, edge(s, side, e))) continue;
          const d = edge(s, side, e), h = rise(s, side, e); if (h < -12 || h > 14 || !hill && !world.clear(s, d, size) || hill && world.roadDist(T.pos(s, d, {}).x, T.pos(s, d, {}).z) < size * .6 + .7 || T.view?.(s, side) && h + size * 2.2 > 1 && noise(s / 55, side * 9.1) < .42) continue;
          const v = .55 + R() * .35; grove.push([s + R() * 3, d, Y(s) + h - .3, size, h < -2 ? (2 + R() * 3 - h) / 1.4 : size * (1.5 + R() * .8), size, R() * 6.3, new THREE.Color(v * (.85 + R() * .25), v, v * (.8 + R() * .3))]);
        }
      }

      yield;
      const m = K.mesh(false); if (m) group.add(m);
      yield;
      const houses = built.mesh(false); if (houses) group.add(houses);
      yield;
      if (wires.length) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(wires, 3)); g.computeBoundingSphere(); const { center, radius } = g.boundingSphere, lod = new THREE.LOD(); lod.position.copy(center); g.translate(-center.x, -center.y, -center.z); lod.addLevel(new THREE.LineSegments(g, wireM), 0); lod.addLevel(new THREE.Object3D(), radius + 90); group.add(lod); }
      const t = q.inst(F.shrub, F.leaves, grove); if (t) t.userData.shared = true;
    },
  });
}
