import * as THREE from 'three';
import { RAIL } from './raildata.js';
import { C, ROUTE } from './east/cfg.js';
import { M as ROAD } from './world.js';
import { clearer } from './railview.js';

const KIND = {
  hsr: { cars: 8, len: 25, wide: 3.3, tall: 3.5, speed: [70, 82], body: '#f2f3f1', band: '#e8701a', trim: '#20242b', nose: 7 },
  express: { cars: 6, len: 20, wide: 2.9, tall: 3.3, speed: [26, 33], body: '#eceee9', band: '#8d98a3', trim: '#232a33', nose: 2.6 },
  local: { cars: 4, len: 20, wide: 2.9, tall: 3.3, speed: [22, 28], body: '#e9ece8', band: '#1f5fae', trim: '#232a33', nose: .9 },
  forest: { cars: 5, len: 8, wide: 2.1, tall: 2.6, speed: [5.6, 6.9], body: '#b1231b', band: '#e8dcc0', trim: '#232a33', nose: .5 },
};
const rand = (a, b) => a + Math.random() * (b - a), clamp = (v, a, b) => Math.max(a, Math.min(b, v));

const atlas = () => {
  const c = document.createElement('canvas'); c.width = 64; c.height = 32; const x = c.getContext('2d');
  x.fillStyle = '#8b837a'; x.fillRect(0, 0, 48, 32);
  for (let i = 0; i < 420; i++) { x.fillStyle = `hsl(28 8% ${30 + Math.random() * 38}%)`; x.fillRect(Math.random() * 46, Math.random() * 31, 2, 1.5); }
  x.fillStyle = '#56493d'; x.fillRect(9, 6, 30, 12); x.fillStyle = '#fff'; x.fillRect(48, 0, 16, 32);
  const t = new THREE.CanvasTexture(c); t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
};

const builder = () => {
  const p = [], c = [], uv = [], g = [], C = new THREE.Color();
  const vert = (v, col, u, w, glow) => { p.push(v[0], v[1], v[2]); C.set(col); c.push(C.r, C.g, C.b); uv.push(u, w); g.push(glow); };
  const quad = (a, b, d, e, col, uvs, glow = 0) => { const q = uvs ?? [[.9, 0], [.9, 0], [.9, 0], [.9, 0]]; for (const [v, i] of [[a, 0], [b, 1], [d, 2], [a, 0], [d, 2], [e, 3]]) vert(v, col, q[i][0], q[i][1], glow); };
  const box = (x, y, z, w, h, d, col, glow = 0) => {
    const v = (i, j, k) => [x + i * w / 2, y + j * h / 2, z + k * d / 2];
    for (const f of [[[1, -1, 1], [1, -1, -1], [1, 1, -1], [1, 1, 1]], [[-1, -1, -1], [-1, -1, 1], [-1, 1, 1], [-1, 1, -1]], [[-1, 1, 1], [1, 1, 1], [1, 1, -1], [-1, 1, -1]], [[-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]], [[1, -1, -1], [-1, -1, -1], [-1, 1, -1], [1, 1, -1]]]) quad(...f.map(q => v(...q)), col, null, glow);
  };
  const done = () => { const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); q.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); q.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); q.setAttribute('glow', new THREE.Float32BufferAttribute(g, 1)); q.computeVertexNormals(); return q; };
  return { quad, box, done, size: () => p.length };
};

const carGeometry = (K, end) => {
  const b = builder(), w = K.wide / 2, H = K.tall, L = K.len - .5, y0 = .9, nose = end ? K.nose : 0;
  const rings = [[L / 2, 1, 1]];
  if (end) rings.push([-L / 2 + nose, 1, 1], [-L / 2 + nose * .45, .92, .78], [-L / 2, .62, .42]); else rings.push([-L / 2, 1, 1]);
  const rows = [[0, .86, K.trim, 0], [.18, 1, K.band, 0], [.34, 1, K.body, 0], [.5, 1, K.trim, 1], [.74, .98, K.body, 0], [.92, .78, K.body, 0], [1, .45, K.body, 0]];
  const at = (r, i, s) => [s * rows[i][1] * w * r[1], y0 + rows[i][0] * H * r[2], r[0]];
  for (let k = 0; k + 1 < rings.length; k++) {
    const a = rings[k], c = rings[k + 1];
    for (let i = 0; i + 1 < rows.length; i++) {
      const col = rows[i][2], glow = rows[i][3] && k === 0 ? 1 : 0;
      b.quad(at(a, i, 1), at(c, i, 1), at(c, i + 1, 1), at(a, i + 1, 1), col, null, glow);
      b.quad(at(c, i, -1), at(a, i, -1), at(a, i + 1, -1), at(c, i + 1, -1), col, null, glow);
    }
    b.quad(at(a, rows.length - 1, 1), at(c, rows.length - 1, 1), at(c, rows.length - 1, -1), at(a, rows.length - 1, -1), K.body);
  }
  for (const r of [rings[0], rings.at(-1)]) for (let i = 0; i + 1 < rows.length; i++) { const f = r[0] < 0; b.quad(at(r, i, f ? -1 : 1), at(r, i, f ? 1 : -1), at(r, i + 1, f ? 1 : -1), at(r, i + 1, f ? -1 : 1), end && f && i === 3 ? K.trim : K.body); }
  for (const z of [-L * .33, L * .33]) b.box(0, .55, z, K.wide * .72, .7, Math.min(3, L * .22), '#2b2d30');
  if (end) for (const x of [-.55, .55]) b.box(x * w, y0 + H * .26 * .6, -L / 2 - .03, .28, .2, .06, '#fff3cc', 3);
  return b.done();
};

export function makeTrains({ scene, T, world, east, phone, sound }) {
  const data = RAIL[east ? ROUTE === 'nine' || ROUTE === 'suhua' ? 'east' : ROUTE : 'national'];
  const night = { value: 0 }, tex = atlas();
  const trackMat = new THREE.MeshLambertMaterial({ map: tex, vertexColors: true, side: THREE.DoubleSide });
  const carMat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  carMat.onBeforeCompile = s => {
    s.uniforms.uNight = night;
    s.vertexShader = 'attribute float glow;\nvarying float vGlow;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvGlow = glow;');
    s.fragmentShader = 'uniform float uNight;\nvarying float vGlow;\n' + s.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vec3(1.0, .82, .5) * vGlow * uNight;');
  };
  const root = new THREE.Group(); root.name = 'rail'; scene.add(root);
  const P = {}, ground = (x, z, s, d) => east ? world.land.meshY(x, z) ?? world.land.surface(x, z).h : T.ground(s, d);
  const extent = s => east ? [-T.axis(s) - 2, T.width(s) - T.axis(s) + 2] : [-T.width(s) - 11, T.width(s) + 5];
  const crossings = data?.x ?? [];

  const chains = (data?.c ?? []).map(([k, e, x, z, d]) => {
    const pts = []; let u = 0;
    for (let i = 0; i < d.length; i += 3) { x += d[i]; z += d[i + 1]; if (i) u += Math.hypot(d[i], d[i + 1]); pts.push({ x, z, f: d[i + 2], u }); }
    const near = [], level = [];
    for (const q of pts) {
      const n = T.near(q.x, q.z); q.s = n.s; q.dist = n.dist;
      if (crossings.some(c => Math.hypot(c[0] - q.x, c[1] - q.z) < 12)) level.push(q.u);
      if (n.dist <= 250 && !(q.f & 2) && !T.inTunnel?.(n.s)) near.push(q);
    }
    return { kind: k === 'h' ? 'hsr' : k === 'f' ? 'forest' : 't', power: !!e, pts, near, level, length: u, chunks: [] };
  });

  const shape = (c, i) => {
    const q = c.pts[i]; if (q.base !== undefined) return q;
    let x = q.x, z = q.z; q.hide = !!(q.f & 2); q.lift = 0; q.cross = false;
    const a = c.pts[Math.max(0, i - 1)], b = c.pts[Math.min(c.pts.length - 1, i + 1)];
    let d = 0;
    if (q.dist < 60) {
      T.pos(q.s, east ? T.axis(q.s) : 0, P); const nx = Math.cos(P.h), nz = Math.sin(P.h); d = (x - P.x) * nx + (z - P.z) * nz;
      const [lo, hi] = extent(q.s), dx = b.x - a.x, dz = b.z - a.z, along = Math.abs(dx * Math.sin(P.h) - dz * Math.cos(P.h)) / (Math.hypot(dx, dz) || 1), half = c.pts.some((p, j) => Math.abs(j - i) < 3 && p.f & 4) ? 5 : 3;
      if (d > lo - half && d < hi + half) {
        const level = c.level.some(u => Math.abs(u - q.u) < 45);
        if (q.f & 1) q.lift = P.y + 8;
        else if (level) q.cross = true;
        else if (along > .9) { const to = d < (lo + hi) / 2 ? lo - half : hi + half; x += nx * (to - d); z += nz * (to - d); d = to; }
        else q.hide = true;
      }
    } else d = q.dist;
    q.X = x; q.Z = z; q.g = q.cross ? P.y : ground(x, z, q.s, d);
    let shown = -1e9; if (!q.cross && !q.hide && c.kind !== 'forest' && q.dist < 210 && !(q.f & 1) && !C?.LOWRAIL) { T.pos(q.s, east ? T.axis(q.s) : 0, P); shown = Math.max(q.g + 2, Math.min(P.y + (ROUTE === 'neicoast' ? .3 : 2.4), q.g + 8)); }
    q.base = q.cross ? P.y - .19 : Math.max(q.g + .35, q.f & 1 ? q.g + (c.kind === 'hsr' ? 12 : 4.5) : -1e9, q.lift, shown);
    return q;
  };
  const height = (c, i) => {
    const q = shape(c, i); if (q.y !== undefined) return q;
    const slope = c.kind === 'forest' ? .3 : .028; let y = q.base;
    if (!q.cross) for (const k of [-1, 1]) for (let j = i + k; j >= 0 && j < c.pts.length; j += k) { const du = Math.abs(c.pts[j].u - q.u); if (du > 320) break; const o = shape(c, j); if (!o.hide) y = Math.max(y, o.base - slope * du); }
    const fix = C?.HALT, k = fix && q.dist < 90 ? clamp(1 - Math.max(fix.s0 - q.s, q.s - fix.s1, 0) / fix.ramp, 0, 1) : 0;
    if (k) y += (T.roadY(fix.at) + fix.up - y) * k;
    q.y = y; return q;
  };
  const normal = (c, i) => { const a = height(c, Math.max(0, i - 1)), b = height(c, Math.min(c.pts.length - 1, i + 1)), dx = b.X - a.X, dz = b.Z - a.Z, l = Math.hypot(dx, dz) || 1; return [-dz / l, dx / l]; };

  const build = (c, from) => {
    const to = Math.min(c.pts.length - 1, from + 18), o = height(c, from), b = builder(), narrow = c.kind === 'forest';
    for (let i = from; i < to; i++) {
      const A = height(c, i), B = height(c, i + 1), na = normal(c, i), nb = normal(c, i + 1), len = Math.hypot(B.X - A.X, B.Z - A.Z);
      if (A.hide !== B.hide) {
        const Q = A.hide ? B : A, n = A.hide ? nb : na, w = A.f & 4 ? 5.2 : 3.2;
        if ((A.f | B.f) & 2) for (const [s0, s1, y0, y1, col] of [[-w - 1, -w, -1, 7.5, '#a9a69d'], [w, w + 1, -1, 7.5, '#a9a69d'], [-w - 1, w + 1, 6.2, 7.5, '#a9a69d'], [-w, w, -.2, 6.2, '#0b0c0d']]) b.quad(...[[s0, y0], [s1, y0], [s1, y1], [s0, y1]].map(([s, y]) => [Q.X - o.X + n[0] * s, Q.y - o.y + y, Q.Z - o.Z + n[1] * s]), col);
        continue;
      }
      if (A.hide) continue;
      const twin = !!(A.f & 4), half = narrow ? 1.3 : twin ? 4.3 : 2.1, va = A.u / .65, vb = va + len / .65;
      const at = (Q, n, s, y) => [Q.X - o.X + n[0] * s, Q.y - o.y + y, Q.Z - o.Z + n[1] * s];
      const tracks = twin ? [-2.15, 2.15] : [0], viaduct = !A.cross && (A.f & 1 || A.y - A.g > 6);
      for (const t of tracks) {
        const w = narrow ? 1.3 : 2.1, gauge = narrow ? .38 : .72;
        if (!A.cross) b.quad(at(A, na, t - w, .06), at(B, nb, t - w, .06), at(B, nb, t + w, .06), at(A, na, t + w, .06), '#ffffff', [[0, va], [0, vb], [.73, vb], [.73, va]]);
        for (const r of [t - gauge, t + gauge]) {
          b.quad(at(A, na, r - .06, .22), at(B, nb, r - .06, .22), at(B, nb, r + .06, .22), at(A, na, r + .06, .22), '#b9bec4');
          for (const e of [-.06, .06]) b.quad(at(A, na, r + e, .06), at(B, nb, r + e, .06), at(B, nb, r + e, .22), at(A, na, r + e, .22), '#5d4a3f');
        }
        if (c.power) b.quad(at(A, na, t, 5.4), at(B, nb, t, 5.4), at(B, nb, t, 5.45), at(A, na, t, 5.45), '#3c4044');
      }
      if (A.cross) continue;
      for (const e of [-1, 1]) {
        if (viaduct) b.quad(at(A, na, e * (half + .4), .35), at(B, nb, e * (half + .4), .35), at(B, nb, e * (half + .4), -1.3), at(A, na, e * (half + .4), -1.3), '#b7b5ad');
        else b.quad(at(A, na, e * half, .05), at(B, nb, e * half, .05), at(B, nb, e * (half + .9), Math.min(-.5, B.g - B.y - .5)), at(A, na, e * (half + .9), Math.min(-.5, A.g - A.y - .5)), ROUTE === 'neicoast' ? '#c6c4b6' : '#77706a');
      }
      if (viaduct) {
        b.quad(at(A, na, -half - .4, -1.3), at(B, nb, -half - .4, -1.3), at(B, nb, half + .4, -1.3), at(A, na, half + .4, -1.3), '#8f8d86');
        if (i % 2 === 0 && !(A.dist < 16)) { const h = A.y - 1.3 - (A.g - 1); b.box(A.X - o.X, A.y - o.y - 1.3 - h / 2, A.Z - o.Z, c.kind === 'hsr' ? 2.8 : 1.8, h, c.kind === 'hsr' ? 2.8 : 1.8, '#a9a79f'); }
      }
      if (c.power && i % 2 === 0) { const s = half + .25, p = at(A, na, s, 0), m = at(A, na, s / 2, 0); b.box(p[0], p[1] + 3.1, p[2], .18, 6.2, .18, '#6d7277'); b.quad(p.map((v, k) => k === 1 ? v + 5.9 : v), at(A, na, twin ? -2.15 : 0, 5.9), at(A, na, twin ? -2.15 : 0, 5.8), p.map((v, k) => k === 1 ? v + 5.8 : v), '#6d7277'); }
    }
    for (const k of crossings) for (let i = from; i < to; i++) { const q = height(c, i); if (!q.cross || Math.hypot(k[0] - q.x, k[1] - q.z) > 11) continue; T.pos(q.s, east ? T.axis(q.s) : 0, P); const [lo, hi] = extent(q.s); for (const e of [lo - .6, hi + .6]) { const x = P.x + Math.cos(P.h) * e - o.X, z = P.z + Math.sin(P.h) * e - o.Z, y = P.y - o.y; for (let j = 0; j < 6; j++) b.box(x, y + .25 + j * .5, z, .18, .5, .18, j % 2 ? '#1c1d1f' : '#f2c11d'); b.box(x, y + 3.2, z, .75, .28, .12, '#d22a1e', .8); } break; }
    if (!b.size()) return null;
    const m = new THREE.Mesh(b.done(), trackMat); m.position.set(o.X, o.y, o.Z); root.add(m); return m;
  };

  const windows = [];
  for (const c of chains) {
    let run = [], last = -9;
    const close = () => {
      if (run.length > 2) {
        const len = run.at(-1).u - run[0].u, span = run.map(q => q.s), s0 = Math.min(...span), s1 = Math.max(...span);
        if (len >= (c.kind === 'forest' ? 60 : 150) && s1 - s0 >= (c.kind === 'forest' ? 40 : 120)) windows.push({ c, s0, s1, len, dir: run.at(-1).s >= run[0].s ? 1 : -1, pts: [...run].sort((a, b) => a.s - b.s) });
      }
      run = [];
    };
    c.pts.forEach((q, i) => {
      const a = c.pts[Math.max(0, i - 1)], b = c.pts[Math.min(c.pts.length - 1, i + 1)];
      let ok = q.dist <= (c.kind === 'forest' ? 190 : 140) && q.dist >= 14 && !(q.f & 2) && !T.inTunnel?.(q.s);
      if (ok) { T.pos(q.s, east ? T.axis(q.s) : 0, P); q.lat = (q.x - P.x) * Math.cos(P.h) + (q.z - P.z) * Math.sin(P.h); ok = c.kind === 'forest' || Math.abs((b.x - a.x) * Math.cos(P.h) + (b.z - a.z) * Math.sin(P.h)) < .55 * Math.hypot(b.x - a.x, b.z - a.z); }
      if (!ok) return;
      if (i - last > 4 || run.length && Math.sign(q.lat) !== Math.sign(run.at(-1).lat)) close();
      run.push(q); last = i;
    });
    close();
  }
  windows.sort((a, b) => b.len - a.len);
  const long = windows.filter(w => w.len >= (w.c.kind === 'forest' ? 60 : 400)), pick = long.length ? long : windows.slice(0, 2);
  const chosen = pick.filter((w, i) => !pick.slice(0, i).some(o => Math.min(o.s1, w.s1) - Math.max(o.s0, w.s0) > (w.s1 - w.s0) * .5)).sort((a, b) => a.s0 - b.s0);
  if (chosen.length && chosen[0].c.kind === 'forest') chosen.splice(1);
  const tidy = ROUTE === 'neicoast' || C?.NOTIDY ? () => {} : clearer({ T, world, east, chains, windows: chosen, walls: new Set([ROAD.wallGreen, ROAD.wallGrey, ROAD.wallWhite]), skip: new Set([ROAD.steel, ROAD.white, ROAD.beacon]) });
  const served = new Set();
  const stage = (G, w) => {
    const c = w.c, v = Math.max(G.v, 60), name = c.kind === 't' ? Math.random() < .5 ? 'express' : 'local' : c.kind, K = KIND[name];
    const speed = rand(...K.speed), L = K.cars * K.len, mid = w.pts[w.pts.length >> 1], lat = Math.abs(mid.lat);
    const target = c.kind === 'forest' ? w.s0 + (w.s1 - w.s0) * .8 : clamp(G.s + clamp(lat + Math.max(0, v - speed) * 4.5, 160, 480), w.s0 + Math.min(220, (w.s1 - w.s0) * .45), w.s1);
    const q = w.pts.reduce((a, b) => Math.abs(b.s - target) < Math.abs(a.s - target) ? b : a);
    if (trains.length > 1) { const far = trains.reduce((a, b) => b.dist > a.dist ? b : a); for (const m of fleet(far.name)[far.slot]) m.count = 0; trains = trains.filter(t => t !== far); }
    const slot = [0, 1].find(i => !trains.some(t => t.slot === i));
    trains.push({ c, name, K, dir: w.dir, speed, head: q.u + (c.kind === 'forest' ? L / 2 : w.dir * Math.min(L / 2, 60)), L, slot, age: 0, horn: Math.random() < .5, w, x: 0, y: 0, z: 0, dist: 1e9, hide: true });
  };

  const meshes = {};
  const fleet = name => meshes[name] ??= (K => Array.from({ length: 2 }, () => [false, true].map(end => { const m = new THREE.InstancedMesh(carGeometry(K, end), carMat, end ? 2 : K.cars); m.count = 0; m.frustumCulled = false; root.add(m); return m; })))(KIND[name]);
  let trains = [], clock = 0, next = 0, lastS = null, scan = 0;
  const M = new THREE.Matrix4(), V = new THREE.Vector3(), Q = new THREE.Quaternion(), E = new THREE.Euler(0, 0, 0, 'YXZ'), ONE = new THREE.Vector3(1, 1, 1), A = {}, B = {}, ear = { x: 0, z: 0 };

  const along = (c, u, side, out) => {
    if (u < 0 || u > c.length) return null;
    let lo = 0, hi = c.pts.length - 1; while (hi - lo > 1) { const m = lo + hi >> 1; if (c.pts[m].u > u) hi = m; else lo = m; }
    const a = height(c, lo), b = height(c, hi), t = (u - a.u) / (b.u - a.u || 1), n = normal(c, t < .5 ? lo : hi), o = side * (c.pts[lo].f & 4 ? 2.15 : 0);
    out.x = a.X + (b.X - a.X) * t + n[0] * o; out.y = a.y + (b.y - a.y) * t + .22; out.z = a.Z + (b.Z - a.Z) * t + n[1] * o; out.hide = a.hide || b.hide; return out;
  };

  const spawn = G => {
    const v = Math.max(G.v, 30), found = [];
    for (const c of chains) { if (c.kind === 'forest' || trains.some(t => t.c === c)) continue; let best = null, least = 1e9; for (const q of c.near) { const ahead = q.s - G.s; const score = Math.abs(ahead - v * 4) + q.dist * 2; if (ahead > 90 && ahead < 650 && score < least) best = q, least = score; } if (best) found.push([c, best]); }
    if (!found.length) return false;
    found.sort((a, b) => a[1].dist - b[1].dist);
    const [c, q] = found[0], name = c.kind === 't' ? Math.random() < .5 ? 'express' : 'local' : c.kind, K = KIND[name];
    const speed = rand(...K.speed), L = K.cars * K.len, meet = (q.s - G.s) / v;
    for (const dir of Math.random() < .5 ? [1, -1] : [-1, 1]) {
      const head = clamp(q.u - dir * (speed * meet - L / 2), -L, c.length + L);
      const blocked = c.level.some(u => { const x = c.pts.find(p => p.u >= u); const at = (x.s - G.s) / v; if (at < 0 || x.s - G.s > 900) return false; for (let t = at - 4; t <= at + 3; t += .5) { const h = head + dir * speed * t; if ((h - u) * dir > -25 && (h - dir * L - u) * dir < 25) return true; } return false; });
      if (blocked) continue;
      const slot = [0, 1].find(i => !trains.some(t => t.slot === i));
      trains.push({ c, name, K, dir, speed, head, L, slot, age: 0, horn: Math.random() < .45, x: 0, y: 0, z: 0, dist: 1e9, hide: true });
      return true;
    }
    return false;
  };

  const draw = (t, G) => {
    const pair = fleet(t.name)[t.slot], K = t.K, count = [0, 0]; let best = 1e9, anchored = false;
    for (let i = 0; i < K.cars; i++) {
      const front = t.head - t.dir * (i * K.len + K.len * .15), rear = front - t.dir * K.len * .7;
      if (!along(t.c, front, -t.dir, A) || !along(t.c, rear, -t.dir, B) || A.hide || B.hide) continue;
      const dx = A.x - B.x, dy = A.y - B.y, dz = A.z - B.z, last = i === K.cars - 1, end = !i || last ? 1 : 0;
      E.set(Math.atan2(dy, Math.hypot(dx, dz)), Math.atan2(-dx, -dz), 0); Q.setFromEuler(E);
      if (last) { E.set(-E.x, E.y + Math.PI, 0); Q.setFromEuler(E); }
      V.set((A.x + B.x) / 2, (A.y + B.y) / 2, (A.z + B.z) / 2); if (!anchored) { anchored = true; for (const m of pair) m.position.copy(V); } V.sub(pair[0].position); M.compose(V, Q, ONE); pair[end].setMatrixAt(count[end]++, M);
      V.add(pair[0].position); const d = Math.hypot(V.x - ear.x, V.z - ear.z); if (d < best) { best = d; t.x = V.x; t.y = V.y; t.z = V.z; }
    }
    pair.forEach((m, k) => { m.count = count[k]; m.instanceMatrix.needsUpdate = true; });
    t.dist = best; t.hide = best > 1e8;
  };
  const clear = () => { served.clear(); trains = []; for (const slots of Object.values(meshes)) for (const pair of slots) for (const m of pair) m.count = 0; };

  const audio = makeSound(sound);
  return {
    chains, root, windows: chosen, get trains() { return trains; },
    reset() { clear(); next = clock; },
    nearest() { return trains.filter(t => !t.hide).sort((a, b) => a.dist - b.dist)[0] ?? null; },
    update(dt, G, o, dark = 0) {
      root.position.set(-o.x, -o.y, -o.z);
      clock += dt; night.value = clamp(dark, 0, 1) * 1.4;
      if (lastS !== null && Math.abs(G.s - lastS) > 250) { clear(); next = clock; scan = 0; }
      lastS = G.s; T.pos(G.s, G.d, P); ear.x = P.x; ear.z = P.z; ear.h = P.h;
      if (G.mode === 'race') for (const w of chosen) if (!served.has(w) && G.s > w.s0 - (w.c.kind === 'forest' ? 420 : 320) && G.s < w.s1 - 60) { served.add(w); stage(G, w); next = clock + 60; }
      tidy(dt, G);
      if ((scan -= dt) <= 0) {
        scan = .25; const reach = phone ? 750 : 1100; let built = false;
        for (const c of chains) for (let from = 0, i = 0; from < c.pts.length - 1; from += 18, i++) {
          const mid = c.pts[Math.min(c.pts.length - 1, from + 9)], d = Math.hypot(mid.x - ear.x, mid.z - ear.z);
          if (d < reach && c.chunks[i] === undefined && !built) { c.chunks[i] = build(c, from); built = true; scan = 0; }
          else if (d > reach + 300 && c.chunks[i] !== undefined) { const m = c.chunks[i]; if (m) { root.remove(m); m.geometry.dispose(); } delete c.chunks[i]; }
        }
      }
      if (trains.length < 2 && clock >= next && (G.mode === 'race' || G.mode === 'menu') && chains.length && !chosen.some(w => G.s > w.s0 - 1500 && G.s < w.s1)) next = clock + (spawn(G) ? rand(60, 90) : 1);
      for (const t of trains) { t.head += t.dir * t.speed * dt; t.age += dt; draw(t, G); }
      const gone = trains.filter(t => (t.dir > 0 ? t.head - t.L > t.c.length : t.head + t.L < 0) || t.age > 12 && t.dist > 900);
      for (const t of gone) for (const m of fleet(t.name)[t.slot]) m.count = 0;
      if (gone.length) trains = trains.filter(t => !gone.includes(t));
      audio(dt, G, this.nearest(), ear, !!T.inTunnel?.(G.s));
    },
  };
}

function makeSound(get) {
  let n = null, beat = 0, horned = new WeakSet(), prev = null, was = 0, rate = 1;
  const make = ({ ac, bus }) => {
    const buf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate), d = buf.getChannelData(0); let v = 0; for (let i = 0; i < d.length; i++) d[i] = v = (v + (Math.random() * 2 - 1) * .12) * .985;
    const out = ac.createGain(); out.gain.value = 0; const pan = ac.createStereoPanner ? ac.createStereoPanner() : ac.createGain(), tone = ac.createBiquadFilter(); tone.type = 'lowpass'; tone.frequency.value = 900; tone.connect(out).connect(pan).connect(bus);
    const layer = (type, f, q) => { const s = ac.createBufferSource(), flt = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = buf; s.loop = true; flt.type = type; flt.frequency.value = f; flt.Q.value = q; g.gain.value = 0; s.connect(flt).connect(g).connect(tone); s.start(0, Math.random()); return { s, flt, g }; };
    return { ac, bus, buf, pan, tone, out, rumble: layer('lowpass', 240, .7), wind: layer('bandpass', 620, .6) };
  };
  const drop = () => { if (!n) return; for (const l of [n.rumble, n.wind]) l.s.stop(); n.pan.disconnect(); n = null; };
  const knock = (when, level, f) => { const { ac } = n, s = ac.createBufferSource(), b = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = n.buf; b.type = 'bandpass'; b.frequency.value = f; b.Q.value = 1.4; g.gain.setValueAtTime(.0001, when); g.gain.exponentialRampToValueAtTime(level, when + .012); g.gain.exponentialRampToValueAtTime(.0001, when + .11); s.connect(b).connect(g).connect(n.tone); s.start(when, Math.random()); s.stop(when + .13); };
  const horn = () => { const { ac } = n, t = ac.currentTime; for (const f of [311, 370]) { const o = ac.createOscillator(), g = ac.createGain(); o.type = 'triangle'; o.frequency.value = f * rate; g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.16, t + .12); g.gain.setValueAtTime(.16, t + .8); g.gain.exponentialRampToValueAtTime(.0001, t + 1.25); o.connect(g).connect(n.tone); o.start(t); o.stop(t + 1.3); } };
  return (dt, G, t, ear, tunnel) => {
    const s = get?.(), on = s && G.mode === 'race';
    if (n && (!s || n.bus !== s.bus)) drop();
    if (!on || !t || t.dist > 320) { if (n) n.out.gain.setTargetAtTime(0, n.ac.currentTime, .15); prev = null; return; }
    n ??= make(s);
    const now = n.ac.currentTime, closing = prev === t && dt > 0 ? clamp((was - t.dist) / dt, -110, 110) : 0; prev = t; was = t.dist;
    rate += (clamp(343 / (343 - closing), .78, 1.3) - rate) * Math.min(1, dt * 5);
    const fade = (1 - t.dist / 320) ** 2, hsr = t.name === 'hsr', forest = t.name === 'forest';
    n.out.gain.setTargetAtTime(.5 * fade * (forest ? .7 : 1), now, .1);
    n.tone.frequency.setTargetAtTime((tunnel ? 280 : 500 + 900 * fade) * rate, now, .1);
    if (n.pan.pan) n.pan.pan.setTargetAtTime(clamp(((t.x - ear.x) * Math.cos(ear.h) + (t.z - ear.z) * Math.sin(ear.h)) / (t.dist + 15), -.85, .85), now, .08);
    for (const l of [n.rumble, n.wind]) l.s.playbackRate.setTargetAtTime(rate * (forest ? .7 : hsr ? 1.2 : 1), now, .1);
    n.rumble.g.gain.setTargetAtTime(forest ? .25 : .55, now, .1); n.wind.g.gain.setTargetAtTime(hsr ? .5 : forest ? 0 : .12, now, .1);
    if ((beat -= dt) <= 0) {
      beat = (forest ? .34 : clamp(18 / t.speed, .24, .9)) / rate;
      if (forest) knock(now + .02, .5, 180 * rate);
      else if (!hsr) { knock(now + .02, .55, 210 * rate); knock(now + .02 + 2.6 / t.speed, .45, 190 * rate); }
    }
    if (t.horn && !horned.has(t) && t.dist < 260 && closing > 0) { horned.add(t); horn(); }
  };
}
