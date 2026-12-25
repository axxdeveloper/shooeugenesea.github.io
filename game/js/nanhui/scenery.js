import { clamp, smooth } from '../track.js';
import { Kit, NAME } from '../east/towns.js';
import { RAIL } from '../raildata.js';
import { HALT } from './config.js';

const STATION = [HALT.s0, HALT.s1], PASS = 27150;

export default function (world) {
  const T = world.T, P = {};
  const ground = (x, z) => world.land.surface(x, z).h;
  const lat = q => { const p = T.pos(q.s, T.axis(q.s), {}); return (q.x - p.x) * Math.cos(p.h) + (q.z - p.z) * Math.sin(p.h); };

  const bed = new Map(), station = [];
  for (const [, , x0, z0, d] of RAIL.nanhui.c) {
    let x = x0, z = z0;
    for (let i = 0; i < d.length; i += 3) {
      x += d[i]; z += d[i + 1]; if (d[i + 2] & 3) continue;
      const n = T.near(x, z), here = n.s > STATION[0] - 120 && n.s < STATION[1] + 120 && n.dist < 90;
      const k = Math.floor(x / 24) * 65536 + Math.floor(z / 24); (bed.get(k) ?? bed.set(k, []).get(k)).push([x, z, here]);
      if (here && n.s > STATION[0] && n.s < STATION[1]) { const q = { x, z, s: n.s }; if (lat(q) < 0) station.push(q); }
    }
  }
  station.sort((a, b) => a.s - b.s);
  const LEVEL = T.roadY(HALT.at) + HALT.up;
  world.shapers.push((x, z, h) => {
    const a = Math.floor(x / 24), b = Math.floor(z / 24); let d = 1e9, flat = false;
    for (let i = a - 1; i <= a + 1; i++) for (let j = b - 1; j <= b + 1; j++) for (const [px, pz, here] of bed.get(i * 65536 + j) ?? []) { const e = Math.hypot(x - px, z - pz); if (e < d) d = e, flat = here; }
    if (d > 26) return h;
    const q = T.near(x, z); if (q.dist > 110 || q.dist < 11) return h;
    if (flat) return h + (LEVEL - .4 - h) * (1 - smooth(9, 24, d)) * smooth(24, 29, q.dist);
    const to = T.roadY(q.s) - 1.6; return h >= to || to - h > 26 ? h : h + (to - h) * (1 - smooth(8, 24, d));
  });

  const hot = [PASS, (STATION[0] + STATION[1]) / 2].map(s => T.pos(s, 0, {}));
  world.shapers.push((x, z, h) => {
    if (!hot.some(p => Math.abs(x - p.x) < 260 && Math.abs(z - p.z) < 260)) return h;
    const q = T.near(x, z); if (q.dist > 30 || q.dist < 5.5) return h;
    const pass = q.s > PASS - 60 && q.s < PASS + 55, halt = q.s > STATION[0] && q.s < STATION[1];
    if (!pass && !halt) return h;
    const p = T.pos(q.s, T.axis(q.s), {}), side = (x - p.x) * Math.cos(p.h) + (z - p.z) * Math.sin(p.h);
    if (pass && side > 0 && q.dist < 28) return T.roadY(q.s) - .25;
    return halt && side < 0 && q.dist < 27.5 ? Math.min(h, T.roadY(q.s) - .3) : h;
  });

  const shown = s => s > STATION[0] - 250 && s < STATION[1] + 40;
  const openSea = s => s > 38100 && s < 39300 || s > 72600 && s < 73600 || (s + 90 * Math.sin(s / 410)) % 520 < 340;
  const opened = (s, side) => side > 0 ? openSea(s) && T.coast(s).dist < 420 || s > PASS - 110 && s < PASS + 60 : shown(s);
  const view = T.view; T.view = (s, side) => view?.(s, side) || opened(s, side);
  const bare = T.bare; T.bare = (s, side) => bare?.(s, side) || opened(s, side);

  const things = [];
  const thing = (s, far, build) => things.push({ s, far, build, mesh: null, at: null });
  const frame = (K, origin) => (s, d, turn = 0, lift = 0) => { const p = T.pos(s, d, P), y = Math.min(p.y - .15, ground(p.x, p.z) + .1) + lift; K.at(p.x - origin.x, y - origin.y, p.z - origin.z, -p.h + turn); return y; };
  const deckAt = (K, origin) => (s, d, turn = 0) => { const p = T.pos(s, d, P); K.at(p.x - origin.x, p.y - .15 - origin.y, p.z - origin.z, -p.h + turn); };

  thing(PASS, 1800, (K, origin) => {
    const on = deckAt(K, origin), W = T.width(PASS);
    on(PASS, W + 10.5);
    K.box(-4, 6.5, -9, .12, -13, 11, '#8d8a83');
    K.box(-.2, 6, .12, 4.1, -7, 7, '#e8e4d8'); K.box(-.5, 6.3, 4.1, 4.45, -7.3, 7.3, '#a8412f');
    K.box(.4, 5.4, 4.45, 5.5, -6.4, 6.4, '#8f3527');
    for (const z of [-5.4, -2.2, 4.4]) K.box(-.26, -.2, 1.1, 2.8, z - 1, z + 1, '#2f4754');
    K.box(-.26, -.2, .12, 2.9, .8, 2.4, '#4a3428');
    K.box(-2.4, -.2, 3.1, 3.3, -7, 7, '#c9c4b8'); for (const z of [-6.8, 0, 6.8]) K.box(-2.35, -2.15, .12, 3.1, z - .1, z + .1, '#8d9092');
    on(PASS - 22, W + 2.6, -.3);
    K.box(-.1, .1, 0, 3.4, -.1, .1, '#6b3a2a'); K.box(3.7, 3.9, 0, 3.4, -.1, .1, '#6b3a2a'); K.box(-.15, 3.95, 3, 5.2, -.12, .08, '#6b3a2a'); K.face(0, 3.8, 3.15, 5.05, .09, '#ffffff', NAME('壽卡鐵馬驛站'), .5);
    on(PASS + 24, W + 2.6);
    K.box(.2, 2.6, -1, .5, -.6, .6, '#77736a'); K.box(.45, 2.35, .5, 3.1, -.35, .35, '#b9b4a6'); K.face(.55, 2.25, 1.2, 2.5, .36, '#ffffff', NAME('壽卡'), .5);
  });

  if (station.length > 4) thing(64640, 1900, (K, origin) => {
    K.at(0, 0, 0, 0);
    const pts = [];
    for (let i = 0; i < station.length; i++) if (!pts.length || Math.hypot(station[i].x - pts.at(-1).x, station[i].z - pts.at(-1).z) > 6) pts.push(station[i]);
    const toward = q => { const p = T.pos(q.s, T.axis(q.s), P), dx = p.x - q.x, dz = p.z - q.z, l = Math.hypot(dx, dz) || 1; return [dx / l, dz / l, l, p.y]; };
    const at = (q, e, y) => { const [ux, uz] = toward(q); return [q.x + ux * e - origin.x, y - origin.y, q.z + uz * e - origin.z]; };
    const strip = (a, b, e0, y0, e1, y1, c) => { const q = [at(a, e0, y0), at(b, e0, y0), at(b, e1, y1), at(a, e1, y1)]; K.quad(q[0], q[1], q[2], q[3], c); K.quad(q[3], q[2], q[1], q[0], c); };
    const run = pts.filter(q => q.s > 64540 && q.s < 64740 && toward(q)[2] > 22), L = LEVEL;
    for (let i = 1; i < run.length; i++) {
      const a = run[i - 1], b = run[i], low = Math.min(toward(a)[3], toward(b)[3]) - 1;
      strip(a, b, -2.6, L + 1.1, -7.5, L + 1.1, '#cbc6b9'); strip(a, b, -2.6, L, -2.6, L + 1.1, '#9a968c'); strip(a, b, -2.6, L + 1.11, -3.1, L + 1.11, '#e3b62c');
      strip(a, b, 2.6, L + .05, 10.4, L + .05, '#b7b2a5'); strip(a, b, 10.4, L + .05, 10.8, low, '#b4b0a4');
      for (const y of [L - .2, L - 2.2]) strip(a, b, 10.85, y, 10.95, y - .3, '#6f6a5e');
      for (const u of [0, .5]) { const e = at(a, 10.8, 0), f = at(b, 10.8, 0), x = e[0] + (f[0] - e[0]) * u, z = e[2] + (f[2] - e[2]) * u; K.box(x - .45, x + .45, low - origin.y, L - origin.y, z - .45, z + .45, '#a7a296'); }
      strip(a, b, 11, low + 1.3, 11.8, low, '#4d6338');
      for (const h of [.6, 1.1]) K.bar(at(a, 10.3, L + h), at(b, 10.3, L + h), .16, '#c8231c');
      for (let u = 0; u < 1; u += .25) { const e = at(a, 10.3, L), f = at(b, 10.3, L), x = e[0] + (f[0] - e[0]) * u, z = e[2] + (f[2] - e[2]) * u; K.box(x - .05, x + .05, e[1], e[1] + 1.15, z - .05, z + .05, '#c8231c'); }
    }
    const mid = run[run.length >> 1];
    if (!mid) return;
    for (const q of run.filter((_, i) => i > 1 && i < run.length - 2)) { const p = at(q, -6.4, LEVEL + 1.1); K.box(p[0] - .12, p[0] + .12, p[1], p[1] + 5, p[2] - .12, p[2] + .12, '#6f7477'); }
    for (let i = 3; i < run.length - 2; i++) { strip(run[i - 1], run[i], -3.4, LEVEL + 5.6, -7.6, LEVEL + 6.3, '#3f6f8a'); strip(run[i - 1], run[i], -3.4, LEVEL + 5.6, -3.4, LEVEL + 5.1, '#e8e4d8'); }
    const first = run[1] ?? mid, [ux, uz, gap] = toward(first), p = at(first, Math.min(12, gap - 10), LEVEL + .2), h = T.heading(first.s);
    K.at(p[0], p[1], p[2], -h);
    for (const x of [-4.2, 4.2]) K.box(x - .15, x + .15, -10, 3.2, -.15, .15, '#6b3a2a');
    K.box(-4.8, 4.8, 1.2, 3.8, -.14, .1, '#6b3a2a'); K.face(-4.5, 4.5, 1.35, 3.65, .12, '#ffffff', NAME('多良車站'), .5);
  });

  world.layers.push({
    build: function* () {},
    update(dt, st) {
      const here = T.pos(clamp(st.s, 0, T.length - 1), 0, P), hx = here.x, hz = here.z;
      for (const t of things) {
        t.at ??= T.pos(t.s, 0, {});
        const d = Math.hypot(t.at.x - hx, t.at.z - hz);
        if (!t.mesh && d < t.far) { const K = new Kit(); t.build(K, t.at); t.mesh = K.mesh(false); if (t.mesh) st.scene.add(t.mesh); }
        if (t.mesh) { t.mesh.visible = d < t.far + 200; t.mesh.position.set(t.at.x - st.o.x, t.at.y - st.o.y, t.at.z - st.o.z); }
      }
    },
    dispose() {},
  });
}
