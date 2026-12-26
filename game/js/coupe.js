import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { liveryFor } from './livery.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), C = new THREE.Color(), TAU = Math.PI * 2;
const lerp = (a, b, t) => a + (b - a) * t, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const hash = (x, y, z) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); };
const FZ = -1.3, RZ = 1.22, WR = .31, AR = .372, WX = .742;
const PAINTS = { '#0a5a3a': '#0d3b2e', '#1c3f8f': '#13285c', '#8f2438': '#6e0f1a', '#b8683a': '#a4470f', '#c3c9cc': '#b9bdbf', '#5a3d86': '#2e2440' };

const table = rows => z => {
  const n = rows.length; let i = 0; while (i < n - 2 && z > rows[i + 1][0]) i++;
  const a = rows[i], b = rows[i + 1], p = rows[i - 1] ?? a, q = rows[i + 2] ?? b, h = b[0] - a[0], t = clamp((z - a[0]) / h, 0, 1), t2 = t * t, t3 = t2 * t;
  return a.map((v, j) => { if (!j) return z; const m0 = (b[j] - p[j]) / (b[0] - p[0]) * h, m1 = (q[j] - a[j]) / (q[0] - a[0]) * h; return (2 * t3 - 3 * t2 + 1) * v + (t3 - 2 * t2 + t) * m0 + (-2 * t3 + 3 * t2) * b[j] + (t3 - t2) * m1; });
};
// z, half width, floor, shoulder, deck edge, centre
const HULL = table([[-2.17, .56, .29, .465, .515, .537], [-2.145, .665, .245, .508, .556, .578], [-2.08, .758, .208, .548, .592, .613], [-1.98, .8, .192, .59, .635, .645], [-1.86, .828, .185, .63, .672, .675], [-1.3, .86, .18, .725, .762, .73], [-.78, .848, .18, .765, .81, .826], [0, .855, .18, .79, .86, .875], [.8, .865, .19, .83, .892, .9], [1.25, .872, .2, .86, .915, .912], [1.75, .85, .23, .85, .905, .925], [2.07, .805, .29, .815, .868, .895], [2.15, .755, .34, .75, .82, .85]]);
const Z0 = -2.17, Z1 = 2.15, OPEN = [-.78, 1.05];
const archY = z => { let y = 0; for (const c of [FZ, RZ]) { const d = z - c; if (Math.abs(d) < AR) y = Math.max(y, WR + Math.sqrt(AR * AR - d * d)); } return y; };
const STRIPS = {
  under: (w, yb) => [[0, yb], [w * .78, yb], [w * .925, yb + .045]],
  low: (w, yb, ys) => { const ym = lerp(yb, ys, .64); return [[w * .925, yb + .045], [w * .99, yb + .14], [w * .972, lerp(yb + .14, ym, .6)], [w, ym]]; },
  up: (w, yb, ys) => { const ym = lerp(yb, ys, .64); return [[w, ym], [w * .986, lerp(ym, ys, .55)], [w * .952, ys]]; },
  top: (w, yb, ys, yt, yc) => [[w * .952, ys], [w * .915, lerp(ys, yt, .85)], [w * .86, yt], [w * .5, lerp(yt, yc, .72) + .004], [0, yc]],
};
const section = (name, z) => { const [, w, yb, ys, yt, yc] = HULL(z); const a = archY(z), pts = STRIPS[name](w, yb, ys, yt, yc); return name === 'top' ? pts : pts.map(([x, y]) => [x, a && x > w * .7 ? Math.max(y, a) : y]); };
const cr = (p, a, b, q, t) => a + .5 * t * (b - p + t * (2 * p - 5 * a + 4 * b - q + t * (3 * (a - b) + q - p)));
const along = (pts, u) => { const n = pts.length - 1, i = Math.min(n - 1, Math.floor(u * n)), t = u * n - i, p = pts[i - 1] ?? pts[i], q = pts[i + 2] ?? pts[i + 1]; return [cr(p[0], pts[i][0], pts[i + 1][0], q[0], t), cr(p[1], pts[i][1], pts[i + 1][1], q[1], t)]; };
const hull = (name, z, u, side = 1) => { const [x, y] = along(section(name, z), u); return V(side * x, y, z); };

// glasshouse: belt edge to roof rail (side), rail to centre line (roof)
const ROOF = table([[-.8, .814], [-.62, .945], [-.36, 1.122], [-.04, 1.27], [.3, 1.285], [.66, 1.25], [1.02, 1.1], [1.37, .922]]);
const house = (name, z, u, side = 1) => {
  const [, w, , , yt] = HULL(z), top = Math.max(yt, ROOF(z)[1]), xb = w * .86, k = clamp((top - yt) / .37, 0, 1), xr = lerp(xb * .99, .57, k), yr = yt + (top - yt) * .85;
  if (name === 'side') return V(side * (lerp(xb, xr, u) + Math.sin(u * Math.PI) * .022 * k), lerp(yt - .006, yr, u), z);
  return V(side * xr * Math.cos(u * Math.PI / 2) ** .72, yr + (top - yr) * Math.sin(u * Math.PI / 2) ** .9, z);
};

const finish = (g, color, surf = 0, dirt = false) => {
  if (g.index) g = g.toNonIndexed(); if (!g.attributes.normal) g.computeVertexNormals();
  const p = g.attributes.position, n = p.count, col = new Float32Array(n * 3), s = new Float32Array(n).fill(surf), d = new Float32Array(n), uv = new Float32Array(n * 2).fill(.1);
  C.set(color);
  for (let i = 0; i < n; i++) {
    col.set([C.r, C.g, C.b], i * 3);
    if (!dirt) continue;
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), spray = Math.max(smooth(.62, .34, Math.abs(z - FZ - .52)), smooth(.75, .34, Math.abs(z - RZ - .58)), smooth(1.85, 2.15, z));
    d[i] = clamp(smooth(.46, .2, y) * .7 + spray * smooth(.75, .28, y) * .5 + (hash(x, y, z) - .5) * .12 * smooth(.6, .25, y), 0, .85);
  }
  for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('surf', new THREE.BufferAttribute(s, 1)); g.setAttribute('dirt', new THREE.BufferAttribute(d, 1)); g.clearGroups(); return g;
};
// grid surface f(i, j) with smooth normals; out(point) gives the side it should face; keep(i, j) picks cells
const surface = (nu, nv, f, out, keep) => {
  const p = [], ix = [], P = [], w = nv + 1;
  for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { const q = f(i, j); P.push(q); p.push(q.x, q.y, q.z); }
  const tri = [];
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = i * w + j, b = a + 1, c = a + w, d = c + 1; tri.push([a, c, b, i, j], [b, c, d, i, j]); }
  let vote = 0; const e = V(), h = V(), m = V();
  for (const [a, b, c] of tri) { e.subVectors(P[b], P[a]); h.subVectors(P[c], P[a]); e.cross(h); if (out) { m.copy(P[a]).add(P[b]).add(P[c]).divideScalar(3); vote += e.dot(out(m)); } }
  for (const [a, b, c] of tri) vote < 0 ? ix.push(a, c, b) : ix.push(a, b, c);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals();
  const N = g.attributes.normal;
  for (let k = 0; k < P.length; k++) if (Math.abs(P[k].x) < 1e-4) { m.fromBufferAttribute(N, k); m.x = 0; m.normalize(); N.setXYZ(k, m.x, m.y, m.z); }
  if (keep) { const kept = []; tri.forEach(([, , , i, j], t) => { if (keep(i, j)) kept.push(ix[t * 3], ix[t * 3 + 1], ix[t * 3 + 2]); }); g.setIndex(kept); }
  return g.toNonIndexed();
};
const radial = m => V(m.x, m.y - .55, 0);
const stations = step => {
  const keys = [Z0, Z1, OPEN[0], OPEN[1], -2.145, -2.08, -1.98, 2.07];
  for (const c of [FZ, RZ]) for (let k = 0; k <= (step < .06 ? 16 : step < .2 ? 8 : 4); k++) keys.push(c - AR * Math.cos(k / (step < .06 ? 16 : step < .2 ? 8 : 4) * Math.PI));
  for (let z = Z0; z < Z1; z += step) keys.push(z);
  return keys.sort((a, b) => a - b).filter((z, i, a) => !i || z - a[i - 1] > .012);
};
// thin conforming strip laid on a surface: used for panel gaps, lamps and seals
const decal = (fn, u0, u1, z0, z1, off, out = radial, nu = 2, nz = 10) => surface(nz, nu, (i, j) => {
  const z = lerp(z0, z1, i / nz), u = lerp(u0, u1, j / nu), p = fn(z, u), e = fn(Math.min(z + .004, Z1), u).sub(fn(Math.max(z - .004, Z0), u)), f = fn(z, Math.min(1, u + .01)).sub(fn(z, Math.max(0, u - .01))), n = e.cross(f).normalize();
  if (n.dot(out(p)) < 0) n.negate(); return p.addScaledVector(n, off);
}, out);
const rbox = (w, h, d, x, y, z, rx = 0, ry = 0, rz = 0, r = .012, seg = 2) => new RoundedBoxGeometry(w, h, d, seg, Math.min(r, w / 2.05, h / 2.05, d / 2.05)).rotateX(rx).rotateY(ry).rotateZ(rz).translate(x, y, z);
const cyl = (r1, r2, h, x, y, z, seg = 16, rx = 0, rz = 0, open = false) => new THREE.CylinderGeometry(r1, r2, h, seg, 1, open).rotateX(rx).rotateZ(rz).translate(x, y, z);
const rod = (a, b, r, seg = 8, r2 = r) => { const A = V(...a), d = V(...b).sub(A), l = d.length(); return new THREE.CylinderGeometry(r2, r, l, seg).translate(0, l / 2, 0).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize())).translate(...a); };
const capsule = (a, b, r, seg = 8) => { const A = V(...a), B = V(...b), d = B.clone().sub(A), l = d.length(); return new THREE.CapsuleGeometry(r, l, 3, seg).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize())).translate((A.x + B.x) / 2, (A.y + B.y) / 2, (A.z + B.z) / 2); };
// polygon swept across the car: pts are [z, y] going clockwise seen from +x
const across = (pts, x0, x1, bevel = .012) => new THREE.ExtrudeGeometry(new THREE.Shape(pts.map(([z, y]) => new THREE.Vector2(z, y))), { depth: x1 - x0 - bevel * 2, bevelEnabled: true, bevelSize: bevel, bevelOffset: -bevel, bevelThickness: bevel, bevelSegments: 2 }).translate(0, 0, bevel).rotateY(-Math.PI / 2).scale(1, 1, 1).translate(x1, 0, 0);
const merge = list => mergeGeometries(list, false);

const DROP = .05, MATTE = 0, GLOSS = 1, METAL = 2, CLOTH = 3, LEATHER = 4, GLOVE = 5;
const BLACK = '#0c0d0f', PLASTIC = '#1b1c1f', SOFT = '#232427', TRIM = '#141517', ALLOY = '#b4b8bb', SEATC = '#2a2b30', LEA = '#17181a';

const shell = (lv) => {
  const step = [.045, .14, .4][lv], sub = [1, 2, 4][lv] , Z = stations(step), paint = [], glass = [], trim = [], inner = [];
  const P = (g, c = '#ffffff') => paint.push(finish(g, c, 0, true)), T = (g, c, s = MATTE, dirt = false) => trim.push(finish(g, c, s, dirt));
  const res = { under: 2, low: 9, up: 4, top: 12 };
  for (const side of [1, -1]) {
    for (const name of ['under', 'low', 'up', 'top']) {
      const n = Math.max(name === 'top' ? 4 : 2, Math.round(res[name] / sub)), m = name === 'top' ? Math.ceil(n / 2) * 2 : n;
      const g = surface(Z.length - 1, m, (i, j) => hull(name, Z[i], j / m, side), name === 'under' ? () => V(0, -1, 0) : radial, name === 'top' ? (i, j) => j < m / 2 || Z[i] < OPEN[0] - .001 || Z[i + 1] > OPEN[1] + .001 : null);
      name === 'under' ? T(g, '#111214', MATTE, true) : P(g);
    }
    // nose and tail faces
    for (const z of [Z0, Z1]) {
      const ring = []; for (const name of ['under', 'low', 'up', 'top']) for (let j = 0; j <= 6; j++) ring.push(hull(name, z, j / 6, side));
      const d = z < 0 ? -1 : 1, mid = V(0, lerp(ring[0].y, ring[ring.length - 1].y, .5), z + d * [.022, .018][z < 0 ? 0 : 1]);
      P(surface(ring.length - 1, 3, (i, j) => { const k = j / 3, p = ring[i].clone().lerp(mid, k); p.z = z + (mid.z - z) * Math.sin(k * Math.PI / 2); return p; }, () => V(0, 0, d)));
    }
    // glasshouse
    const zs = [-.8, -.72, -.62, -.5, -.4, -.3, -.2, -.1, -.02, .1, .24, .38, .44, .53, .66, .78, .9, 1.02, 1.14, 1.26, 1.37], HZ = lv === 2 ? zs.filter((_, i) => i % 3 === 0 || i === zs.length - 1) : lv === 1 ? zs.filter((z, i) => i % 2 === 0) : zs.flatMap((z, i) => i < zs.length - 1 ? [z, (z + zs[i + 1]) / 2] : [z]);
    for (const [name, us] of [['side', [0, .07, .3, .55, .78, .93, 1]], ['roof', [0, .08, .16, .2, .34, .5, .66, .83, 1]]]) {
      const kind = (i, j) => {
        const z = (HZ[i] + HZ[i + 1]) / 2, u = (us[j] + us[j + 1]) / 2;
        if (name === 'side') return u > .93 ? (z < 1.02 ? 'paint' : 'glass') : z > 1.02 ? 'paint' : u < .07 || (z > .4 && z < .54) ? 'black' : 'glass';
        if (z < -.03) return u < .2 ? 'paint' : u < .34 ? 'black' : 'glass';
        if (z < .66) return 'paint';
        return u < .2 || z > 1.3 ? 'paint' : u < .26 ? 'black' : 'glass';
      };
      const out = name === 'side' ? () => V(side, 0, 0) : m => V(m.x * .3, 1, m.z < .2 ? -.6 : .6);
      for (const k of ['paint', 'glass', 'black']) {
        const g = surface(HZ.length - 1, us.length - 1, (i, j) => house(name, HZ[i], us[j], side), out, (i, j) => kind(i, j) === k);
        if (!g.attributes.position.count) continue;
        if (k === 'paint') P(g); else if (k === 'glass') glass.push(finish(g, '#05080a')); else T(g, BLACK, GLOSS);
        if (k !== 'glass' && !lv) {
          const q = g.clone(), a = q.attributes.position, nn = q.attributes.normal;
          for (let i = 0; i < a.count; i += 3) { const v = [0, 1, 2].map(j => V().fromBufferAttribute(a, i + j).addScaledVector(V().fromBufferAttribute(nn, i + j), -.02)), m = [0, 1, 2].map(j => V().fromBufferAttribute(nn, i + j).negate()); [0, 2, 1].forEach((o, j) => { a.setXYZ(i + j, v[o].x, v[o].y, v[o].z); nn.setXYZ(i + j, m[o].x, m[o].y, m[o].z); }); }
          inner.push(finish(q, k === 'black' ? '#101113' : '#2b2c2f', CLOTH));
        }
      }
    }
    // wheel arch liners and painted lips
    for (const c of [FZ, RZ]) {
      const n = [20, 10, 6][lv], w = HULL(c)[1];
      T(surface(n, 1, (i, j) => { const a = i / n * Math.PI; return V(side * lerp(.5, HULL(c - AR * Math.cos(a))[1] * .93, j), WR + Math.sin(a) * AR, c - Math.cos(a) * AR); }, m => V(0, WR - m.y, c - m.z)), '#0a0a0b', MATTE);
      T(cyl(AR, AR, .02, side * .5, WR, c, n, 0, Math.PI / 2), '#08080a');
      if (lv < 2) P(surface(n, 3, (i, j) => { const a = i / n * Math.PI, r = [AR - .002, AR + .004, AR + .028, AR + .05][j], z = c - Math.cos(a) * r, y = WR + Math.sin(a) * r, sx = HULL(z)[1] * .99; return V(side * (sx + [-.02, .013, .01, -.012][j]), y, z); }, () => V(side, 0, 0)));
    }
    // sill and lower bumper, intake, splitter
    P(rbox(.05, .07, RZ - FZ - AR * 2 - .02, side * .826, .232, (FZ + RZ) / 2, 0, 0, 0, .024, 3));
    const top = (z, u) => hull('top', z, u, side), up = (z, u) => hull('up', z, u, side), low = (z, u) => hull('low', z, u, side);
    // slim headlamps, and seals along the glass
    if (lv < 2) {
      T(decal(top, .03, .43, -2.135, -1.83, .004, radial, 6, 10), BLACK, GLOSS);
      T(decal(top, .02, .045, -2.135, -1.83, .009, radial, 1, 10), '#9aa0a6', METAL);
      T(rbox(.2, .075, .03, side * .52, .31, -2.152, 0, side * .24, 0, .022, 3), '#060607', MATTE, true);
      P(decal((z, u) => hull('low', z, u, side), .1, .2, -2.1, -1.66, .006, radial, 2, 8));
      T(decal((z, u) => house('side', clamp(z, -.8, 1.3), u, side), 0, .06, -.74, 1.04, .006, () => V(side, 0, 0), 1, 20), BLACK, MATTE);
    }
    if (!lv) {
      const gap = (g) => T(g, '#030303', MATTE);
      // bonnet, doors, boot lid, fuel flap, bumpers
      gap(decal(top, .46, .478, -1.78, -.8, .0022, radial, 1, 24));
      for (const z of [-.66, .66]) { gap(decal(low, .12, 1, z, z + .007, .0025, radial, 8, 1)); gap(decal(up, 0, 1, z, z + .007, .0025, radial, 5, 1)); gap(decal(top, 0, .5, z, z + .007, .0025, radial, 4, 1)); }
      gap(decal(low, .12, .14, -.66, .66, .0025, radial, 1, 16));
      gap(decal(top, .46, .478, 1.42, 2.06, .0022, radial, 1, 12)); gap(decal(top, .47, 1, 1.42, 1.427, .0025, radial, 6, 1));
      for (const z of [-1.8, -1.775]) if (z === -1.8) gap(decal(top, .45, 1, z, z + .007, .0025, radial, 8, 1));
      gap(decal(up, 0, 1, -1.86, -1.853, .0025, radial, 4, 1)); gap(decal(up, 0, 1, 1.86, 1.867, .0025, radial, 4, 1));
      gap(decal(low, .1, 1, -1.86, -1.853, .0025, radial, 6, 1)); gap(decal(low, .1, 1, 1.86, 1.867, .0025, radial, 6, 1));
      if (side < 0) for (let i = 0; i < 20; i++) { const a = i / 20 * TAU; gap(new THREE.BoxGeometry(.004, .02, .006).rotateX(a).translate(-HULL(1.5)[1] * .985, lerp(.18, .85, .84) + Math.sin(a + Math.PI / 2) * .06, 1.5 + Math.cos(a + Math.PI / 2) * .06)); }
      T(rbox(.014, .022, .13, side * .856, .665, .46, 0, 0, 0, .006), BLACK, GLOSS);
    }
    // wing mirrors on stalks
    const mz = -.58;
    T(rod([side * .76, .875, mz], [side * .9, .93, mz + .01], .02, 8), TRIM, GLOSS);
    P(rbox(.17, .105, .11, side * .94, .945, mz, 0, -side * .12, 0, .045, lv ? 1 : 3));
    T(rbox(.148, .088, .006, side * .933, .945, mz + .057, 0, -side * .12, 0, .002, 1), '#2b3338', METAL);
    // caliper behind each front and rear disc
    if (!lv) for (const c of [FZ, RZ]) T(rbox(.05, .075, .15, side * (WX - .012), WR, c + .125, 0, 0, 0, .02), '#5a1410', GLOSS);
    // exhaust tip
    if (side > 0 && lv < 2) { T(cyl(.048, .048, .16, .46, .275, 2.1, 16, Math.PI / 2, 0, true), '#a7a9aa', METAL); T(cyl(.04, .04, .01, .46, .275, 2.1, 12, Math.PI / 2), '#050505'); }
  }
  // grille, lower intake, splitter, diffuser, plates
  T(rbox(.78, .1, .03, 0, .322, -2.186, 0, 0, 0, .02), '#060607', MATTE, true);
  if (!lv) for (let i = 0; i < 3; i++) T(rbox(.74, .007, .012, 0, .295 + i * .028, -2.203, 0, 0, 0, .002, 1), '#2b2d30', GLOSS, true);
  T(rbox(1.08, .022, .12, 0, .212, -2.1, 0, 0, 0, .012), '#111214', MATTE, true);
  T(rbox(1.1, .09, .14, 0, .3, 2.1, -.25, 0, 0, .02), '#111214', MATTE, true);
  for (const [y, z, turn] of [[.6, 2.181, 0], [.43, -2.207, Math.PI]]) {
    T(rbox(.335, .155, .012, 0, y, z - Math.cos(turn) * .008, 0, 0, 0, .004, 1), '#17181a', MATTE);
    const q = finish(new THREE.PlaneGeometry(.32, .14).rotateY(turn).translate(0, y, z), '#d6d6d0'), uv = q.attributes.uv, a = q.attributes.position;
    for (let i = 0; i < a.count; i++) uv.setXY(i, (a.getX(i) * Math.cos(turn) / .32 + .5) * .39, .77 + ((a.getY(i) - y) / .14 + .5) * .23);
    paint.push(q);
  }
  // modest rear wing
  P(across([[1.86, 1.035], [1.93, 1.058], [2.08, 1.055], [2.1, 1.036], [2.08, 1.028], [1.93, 1.03]], -.72, .72, .008));
  for (const x of [-.55, .55]) P(across([[1.9, .905], [1.93, 1.035], [2.02, 1.035], [2.03, .9]], x - .022, x + .022, .006));
  // roof number
  if (lv < 2) {
    const g = surface(6, 8, (i, j) => { const z = lerp(.06, .5, i / 6), x = lerp(-.22, .22, j / 8), side = x < 0 ? -1 : 1, p = house('roof', z, 1, side); let a = 0, b = 1; for (let k = 0; k < 16; k++) { const m = (a + b) / 2; Math.abs(house('roof', z, m, side).x) > Math.abs(x) ? a = m : b = m; } const q = house('roof', z, a, side); return V(x, (Math.abs(x) < 1e-3 ? p.y : q.y) + .005, z); }, () => V(0, 1, 0));
    const q = finish(g, '#ffffff'), a = q.attributes.position, uv = q.attributes.uv;
    for (let i = 0; i < a.count; i++) uv.setXY(i, .5 + (a.getX(i) + .22) / .44 * .5, 1 - (a.getZ(i) - .06) / .44);
    paint.push(q);
  }
  return { paint, glass, trim, inner };
};

// cabin seen through the glass and from the driver's eye
const cabin = (lv) => {
  const g = [], K = (q, c, s = MATTE) => g.push(finish(q, c, s));
  K(rbox(1.5, .04, 1.95, 0, .27, .15), '#101012', CLOTH);
  for (const x of [-.33, .33]) {
    K(rbox(.46, .12, .5, x, .39, .46, .06, 0, 0, .05, lv ? 1 : 3), SEATC, CLOTH);
    K(rbox(.46, .6, .12, x, .68, .76, -.2, 0, 0, .055, lv ? 1 : 3), SEATC, CLOTH);
    K(rbox(.26, .17, .09, x, 1.03, .85, -.1, 0, 0, .04, lv ? 1 : 3), SEATC, CLOTH);
    if (!lv) for (const k of [-1, 1]) { K(rbox(.09, .55, .15, x + k * .21, .68, .72, -.2, 0, k * .04, .04), '#1c1d21', LEATHER); K(rbox(.09, .11, .46, x + k * .215, .43, .46, .06, 0, 0, .04), '#1c1d21', LEATHER); }
  }
  for (const s of [-1, 1]) {
    K(rbox(.05, .56, 1.86, s * .742, .56, .14, 0, 0, 0, .02), PLASTIC, MATTE);
    if (!lv) { K(rbox(.035, .2, 1.0, s * .712, .62, .05, 0, 0, 0, .014), '#2a2b30', CLOTH); K(rbox(.085, .045, .55, s * .695, .575, .18, 0, 0, 0, .018), LEA, LEATHER); K(rbox(.02, .03, .12, s * .71, .7, -.2, 0, 0, 0, .008), ALLOY, METAL); K(rbox(.07, .035, 1.6, s * .735, .845, .12, 0, 0, 0, .012), SOFT, LEATHER); }
  }
  K(rbox(1.52, .62, .06, 0, .56, 1.12, -.1, 0, 0, .02), '#141518', CLOTH);
  K(rbox(1.42, .03, .34, 0, .875, 1.2, .06, 0, 0, .012), '#141416', CLOTH);
  K(rbox(1.5, .6, .05, 0, .5, -.66), '#0d0d0f');
  // dash
  K(across([[-.81, .83], [-.66, .862], [-.44, .866], [-.37, .852], [-.35, .828], [-.37, .815], [-.6, .8], [-.81, .8]], -.73, -.56), SOFT, LEATHER);
  K(across([[-.81, .83], [-.66, .862], [-.52, .862], [-.5, .84], [-.52, .72], [-.7, .72], [-.81, .8]], -.56, -.1), SOFT, LEATHER);
  K(across([[-.81, .83], [-.66, .862], [-.44, .866], [-.37, .852], [-.35, .828], [-.37, .815], [-.6, .8], [-.81, .8]], -.1, .73), SOFT, LEATHER);
  K(across([[-.62, .82], [-.39, .81], [-.37, .7], [-.43, .58], [-.62, .56]], -.08, .73), PLASTIC);
  K(across([[-.62, .73], [-.43, .72], [-.42, .62], [-.47, .54], [-.62, .54]], -.56, -.08), PLASTIC);
  K(across([[-.62, .8], [-.39, .8], [-.37, .7], [-.43, .58], [-.62, .56]], -.73, -.56), PLASTIC);
  // instrument hood over the driver's dials
  if (!lv) {
    const hx = -.33, n = 14, arc = (i, j) => { const a = Math.PI * i / n, r = j ? 1 : .94; return V(hx - Math.cos(a) * .205 * (j ? 1.04 : 1), .835 + Math.pow(Math.sin(a), .55) * (j ? .103 : .086), j > 1 ? -.5 : -.345); };
    K(surface(n, 2, (i, j) => { const a = Math.PI * i / n, s = Math.pow(Math.sin(a), .55); return j === 0 ? V(hx - Math.cos(a) * .2, .838 + s * .08, -.355) : j === 1 ? V(hx - Math.cos(a) * .215, .84 + s * .097, -.36) : V(hx - Math.cos(a) * .2, .83 + s * .07, -.56); }, m => V(m.x - hx, m.y - .8, 0)), LEA, LEATHER);
    K(surface(n, 1, (i, j) => { const a = Math.PI * i / n, s = Math.pow(Math.sin(a), .55); return j ? V(hx - Math.cos(a) * .2, .838 + s * .08, -.355) : V(hx - Math.cos(a) * .185, .83 + s * .055, -.49); }, m => V(hx - m.x, .8 - m.y, 0)), '#0a0a0b', MATTE);
    K(rbox(.39, .15, .02, hx, .82, -.505), '#060607');
    // steering column
    K(rod([hx, .733, -.2], [hx, .66, -.56], .04, 12), PLASTIC);
    for (const [s, l] of [[-1, .1], [1, .09]]) K(rod([hx + s * .04, .725, -.23], [hx + s * (.04 + l), .75, -.22], .008, 8), BLACK, GLOSS);
    // centre stack: vents, audio, three knobs
    for (const x of [-.01, .13]) { K(rbox(.12, .058, .025, x, .765, -.372, -.1), '#08090a', GLOSS); for (let i = 0; i < 4; i++) K(rbox(.108, .004, .012, x, .745 + i * .0135, -.357, -.1, 0, 0, .001, 1), '#3b3d40', GLOSS); }
    for (const [x, w] of [[.52, .12], [-.67, .09]]) { K(rbox(w, .056, .025, x, .765, -.375, -.1), '#08090a', GLOSS); for (let i = 0; i < 4; i++) K(rbox(w - .012, .004, .012, x, .745 + i * .0135, -.36, -.1, 0, 0, .001, 1), '#3b3d40', GLOSS); }
    K(rbox(.26, .075, .02, .06, .66, -.39, -.42), '#0b0c0e', GLOSS); K(rbox(.14, .022, .006, .06, .675, -.372, -.42), '#1d3b2a', GLOSS);
    for (const x of [-.03, .06, .15]) { K(cyl(.017, .019, .02, x, .625, -.395, 18, Math.PI / 2 - .5), PLASTIC, GLOSS); K(rbox(.003, .014, .004, x, .634, -.381, -.5, 0, 0, .001, 1), '#d8d8d4'); }
    // glovebox seam, console, gear lever, handbrake
    K(rbox(.4, .003, .006, .45, .735, -.366), '#040404'); K(rbox(.05, .012, .008, .45, .715, -.365, 0, 0, 0, .003), ALLOY, METAL);
    K(across([[-.5, .66], [-.12, .5], [.5, .48], [.56, .4], [-.5, .4]], -.1, .1), PLASTIC);
    K(new THREE.LatheGeometry([[.062, 0], [.05, .02], [.028, .065], [.014, .095]].map(p => new THREE.Vector2(...p)), 14).translate(0, .52, -.04), LEA, LEATHER);
    K(rod([0, .6, -.04], [-.008, .7, -.02], .008, 10), ALLOY, METAL); K(new THREE.SphereGeometry(.029, 18, 14).scale(1, 1.08, 1).translate(-.008, .72, -.018), LEA, LEATHER);
    K(capsule([.06, .53, .2], [.06, .6, .36], .017, 10), LEA, LEATHER);
    // header rail, sun visors, inner mirror housing and stalk
    for (const x of [-.33, .33]) K(rbox(.4, .018, .15, x, 1.243, .09, .05, 0, 0, .008), '#3a3b3e', CLOTH);
    K(rbox(.178, .062, .032, -.03, 1.168, -.11, 0, -.3, 0, .014, 3), BLACK, GLOSS);
    K(rod([-.02, 1.2, -.125], [0, 1.238, -.09], .007, 8), BLACK, GLOSS);
    // wiper park and cowl vents
    K(rbox(1.3, .014, .07, 0, .852, -.79, -.1), '#08080a');
  }
  for (const q of g) { q.computeBoundingBox(); if (q.boundingBox.max.z < -.28 && q.boundingBox.max.y > .6) q.translate(0, -DROP, 0); }
  return g;
};

const driver = (lv) => {
  const g = [], K = (q, c, s = MATTE) => g.push(finish(q, c, s)), x = -.33, seg = lv ? 8 : 16;
  K(capsule([x, .55, .62], [x, .86, .7], .14, seg), '#24262c', CLOTH);
  K(capsule([x - .17, .87, .69], [x + .17, .87, .69], .075, seg), '#24262c', CLOTH);
  K(new THREE.SphereGeometry(.122, seg + 6, seg).scale(1, 1.02, 1.1).translate(x, 1.065, .62), '#2b2e33', GLOSS);
  K(new THREE.SphereGeometry(.127, seg + 6, 6, Math.PI * 1.18, Math.PI * .64, Math.PI * .38, Math.PI * .19).scale(1, 1.02, 1.11).translate(x, 1.065, .62), '#08090b', GLOSS);
  for (const k of [-1, 1]) { K(capsule([x + k * .19, .85, .65], [x + k * .24, .68, .38], .046, 8), '#24262c', CLOTH); K(capsule([x + k * .24, .68, .38], [x + k * .15, .82, -.12], .034, 8), '#24262c', CLOTH); }
  return g;
};

// steering wheel with gloved hands, in the plane it turns in
const WHEEL_R = .17;
const stitch = pts => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 10, .00075, 4);
const loft = (pts, wide, thick, side, rings, round) => {
  const curve = new THREE.CatmullRomCurve3(pts), p = [], ix = [];
  for (let i = -2; i <= rings + 2; i++) {
    const t = clamp(i / rings, 0, 1), cap = i < 0 || i > rings ? (Math.abs(i < 0 ? i : i - rings) === 1 ? .7 : .04) : 1, c = curve.getPointAt(t), T = curve.getTangentAt(t), u = side.clone().addScaledVector(T, -side.dot(T)).normalize(), v = V().crossVectors(T, u), w = wide(t) / 2 * cap, h = (thick ?? wide)(t) / 2 * cap;
    if (cap < 1) c.addScaledVector(T, (i < 0 ? -1 : 1) * h / cap * (Math.abs(i < 0 ? i : i - rings) === 1 ? .6 : .95));
    for (let j = 0; j <= round; j++) { const a = j / round * TAU, x = Math.cos(a), y = Math.sin(a), q = c.clone().addScaledVector(u, Math.sign(x) * Math.abs(x) ** .85 * w).addScaledVector(v, Math.sign(y) * Math.abs(y) ** .85 * h); p.push(q.x, q.y, q.z); }
  }
  for (let i = 0; i < rings + 4; i++) for (let j = 0; j < round; j++) { const a = i * (round + 1) + j, b = a + 1, c = a + round + 1, d = c + 1; ix.push(a, b, c, b, d, c); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals(); return g;
};
const steering = () => {
  const g = [], K = (q, c, s = MATTE) => g.push(finish(q, c, s));
  K(new THREE.TorusGeometry(WHEEL_R, .0175, 16, 96), LEA, LEATHER);
  for (let i = 0; i < 90; i++) { const a = i / 90 * TAU; K(new THREE.BoxGeometry(.0065, .0016, .0016).rotateZ(i % 2 ? .6 : -.6).translate(0, WHEEL_R - .0125, .0128).rotateZ(a), '#8d8a80'); }
  for (const a of [0, Math.PI, -Math.PI / 2]) K(rbox(.13, .036, .016, .095, 0, -.012, 0, 0, 0, .007).rotateZ(a), '#1a1b1e', LEATHER);
  K(rbox(.135, .095, .045, 0, -.004, -.006, 0, 0, 0, .03, 4), '#17181a', LEATHER);
  K(cyl(.022, .022, .004, 0, -.002, .018, 28, Math.PI / 2), '#33353a', GLOSS);
  for (const k of [-1, 1]) {
    const at = (a, r = 0, z = 0) => V(k * Math.cos(a) * (WHEEL_R + r), Math.sin(a) * (WHEEL_R + r), z), along = a => V(-k * Math.sin(a), Math.cos(a), 0), a0 = .72, leather = '#2b1d14', dark = '#160f0b', thread = '#9a7c5e';
    for (let i = 0; i < 4; i++) {
      const a = a0 - .2 + i * .116, d = [.0188, .0196, .0192, .0172][i], path = [at(a - .02, .03, .019), at(a, .036, .003), at(a, .026, -.022), at(a + .01, -.004, -.031), at(a + .02, -.026, -.012), at(a + .022, -.027, .004)];
      K(loft(path, t => d * (1 - .2 * t) * (1 + .035 * Math.max(0, 1 - Math.abs(t - .27) * 11) + .03 * Math.max(0, 1 - Math.abs(t - .62) * 11)), null, along(a), 16, 10), leather, GLOVE);
      K(stitch([at(a - .012, .0395, .019), at(a, .0458, .004), at(a, .033, -.018)]), thread, LEATHER);
      K(new THREE.TorusGeometry(d * .43, .0008, 4, 12).rotateX(Math.PI / 2).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), path[2].clone().sub(path[1]).normalize())).translate(...path[1].clone().lerp(path[2], .45).toArray()), dark, LEATHER);
    }
    const knuckle = at(a0 - .04, .03, .016), mid = at(a0 - .17, .03, .036), wrist = at(a0 - .37, .02, .06);
    K(loft([at(a0 - .01, .032, .01), knuckle, mid, wrist], t => .078 - .026 * smooth(.3, 1, t) - .02 * (1 - smooth(0, .14, t)), t => .014 + .024 * smooth(0, .55, t), along(a0 - .1), 18, 18), leather, GLOVE);
    for (const off of [-.018, 0, .018]) K(stitch([at(a0 - .05, .0335, .027).addScaledVector(along(a0 - .05), off), at(a0 - .17, .033, .0535).addScaledVector(along(a0 - .17), off * .8), at(a0 - .29, .026, .068).addScaledVector(along(a0 - .29), off * .55)]), off ? thread : dark, LEATHER);
    const thumb = [at(a0 - .24, .012, .046), at(a0 - .08, -.008, .043), at(a0 + .06, -.014, .031), at(a0 + .21, -.006, .024)];
    K(loft(thumb, t => .031 - .013 * t + .0022 * Math.max(0, 1 - Math.abs(t - .6) * 8), null, along(a0).cross(V(0, 0, 1)), 18, 12), leather, GLOVE);
    K(stitch([at(a0 - .22, .018, .06), at(a0 - .08, -.004, .0565), at(a0 + .08, -.012, .0425)]), thread, LEATHER);
    const end = wrist.clone().add(V(k * .016, -.038, .024)), axis = end.clone().sub(wrist), turn = new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), axis.clone().normalize());
    K(loft([wrist.clone().addScaledVector(axis, -.12), wrist.clone().lerp(end, .5), end], t => .05 + .02 * t, t => .038 + .026 * t, along(a0 - .37), 8, 20), leather, GLOVE);
    for (const [t, w, c] of [[.04, .0012, dark], [.36, .0052, dark], [.95, .0024, dark], [.86, .0007, thread]]) K(new THREE.TorusGeometry(1, w / (.028 + .006 * t), 6, 24).scale((.05 + .02 * t) / 2 + .0006, (.038 + .026 * t) / 2 + .0006, .03).applyQuaternion(turn).translate(...wrist.clone().lerp(end, t).toArray()), c, LEATHER);
    K(new THREE.SphereGeometry(.0052, 10, 8).scale(1, 1, .6).translate(...wrist.clone().lerp(end, .36).add(V(-k * .004, .004, .024)).toArray()), '#8b8d91', METAL);
    K(rod(end.toArray(), [k * .22, -.13, .2], .033, 16, .052), '#24262c', CLOTH);
  }
  return merge(g);
};

const tyreAndRim = (lv) => {
  const g = [], K = (q, c, s) => g.push(finish(q, c, s)), seg = [64, 24, 10][lv];
  const lathe = pts => new THREE.LatheGeometry(pts.map(([r, x]) => new THREE.Vector2(r, x)), seg).rotateZ(-Math.PI / 2);
  K(lathe([[.213, -.1], [.26, -.113], [.292, -.108], [.307, -.09], [.31, -.06], [.31, .06], [.307, .09], [.292, .108], [.262, .114], [.236, .106], [.213, .1]]), '#111213', MATTE);
  if (!lv) { for (const x of [-.05, 0, .05]) K(lathe([[.3101, x - .007], [.3104, x], [.3101, x + .007]]), '#030303', MATTE); K(lathe([[.262, .1145], [.266, .1155], [.27, .1142]]), '#26272a', MATTE); }
  K(lathe([[.175, -.1], [.208, -.104], [.214, -.09], [.2, -.06], [.198, .07], [.213, .096], [.22, .104], [.208, .11], [.196, .096]]), '#a5a9ad', METAL);
  if (lv === 2) { K(cyl(.2, .2, .02, .07, 0, 0, seg, 0, Math.PI / 2), '#8d9195', METAL); return merge(g); }
  for (let i = 0; i < 5; i++) {
    const a = i / 5 * TAU, s = new THREE.Shape(); s.moveTo(-.034, .05); s.lineTo(-.02, .12); s.lineTo(-.034, .197); s.lineTo(.034, .197); s.lineTo(.02, .12); s.lineTo(.034, .05);
    K(new THREE.ExtrudeGeometry(s, { depth: .016, bevelEnabled: true, bevelSize: .006, bevelThickness: .006, bevelSegments: lv ? 1 : 3 }).rotateY(Math.PI / 2).translate(.076, 0, 0).rotateX(a), '#b9bdc1', METAL);
    K(cyl(.008, .008, .014, .1, Math.cos(a + .63) * .042, Math.sin(a + .63) * .042, 8, 0, Math.PI / 2), '#4a4d50', METAL);
  }
  K(cyl(.062, .068, .035, .08, 0, 0, seg > 30 ? 32 : 12, 0, Math.PI / 2), '#aeb2b6', METAL);
  K(cyl(.024, .028, .02, .11, 0, 0, 16, 0, Math.PI / 2), '#2a2c2f', GLOSS);
  K(lathe([[.075, -.012], [.158, -.012], [.158, .012], [.075, .012]]), '#8b8884', METAL);
  if (!lv) for (let i = 0; i < 24; i++) { const a = i / 24 * TAU; K(cyl(.006, .006, .004, .0135, Math.cos(a) * (i % 2 ? .132 : .108), Math.sin(a) * (i % 2 ? .132 : .108), 8, 0, Math.PI / 2), '#141210', MATTE); }
  K(cyl(.168, .168, .03, -.07, 0, 0, seg > 30 ? 32 : 12, 0, Math.PI / 2), '#0a0a0b', MATTE);
  return merge(g);
};

const lampGeo = (lv) => {
  const g = [], K = (q, c, s) => g.push(finish(q, c, s)), seg = lv ? 10 : 28;
  for (const side of [-1, 1]) {
    K(decal((z, u) => hull('top', z, u, side), .07, .39, -2.118, -1.855, .0075, radial, 4, 9), '#39424a', 1);
    for (const [u, z, r] of [[.16, -2.04, .027], [.29, -1.955, .024]]) {
      const p = hull('top', z, u, side);
      K(new THREE.SphereGeometry(r, seg, 8).scale(1, .2, 1).translate(p.x, p.y + .007, p.z), '#c9d0d6', 1);
    }
    for (const [x, r] of [[.53, .078]]) {
      K(cyl(r, r, .03, side * x, .7, 2.165, seg, Math.PI / 2), '#5c0806', 2);
      if (!lv) { K(new THREE.TorusGeometry(r, .008, 8, seg).translate(side * x, .7, 2.182), '#101010', 0); K(new THREE.TorusGeometry(r * .5, .004, 6, seg).translate(side * x, .7, 2.182), '#3a0403', 2); }
    }
    K(rbox(.085, .032, .012, side * .53, .43, -2.19, 0, side * .1, 0, .005, 1), '#7a4a10', 0);
  }
  K(rbox(.86, .05, .012, 0, .7, 2.168, 0, 0, 0, .012, 1), '#1c0605', 0);
  K(rbox(.3, .014, .016, 0, 1.045, 2.1, 0, 0, 0, .004, 1), '#5c0806', 2);
  return merge(g);
};

const patch = (m, kind) => {
  const u = m.userData.u = { head: { value: 0 }, tail: { value: 0 }, heat: { value: 0 } }, before = m.onBeforeCompile;
  m.onBeforeCompile = (s, r) => {
    before.call(m, s, r); Object.assign(s.uniforms, { uHead: u.head, uTail: u.tail, uHeat: u.heat });
    s.vertexShader = 'attribute float surf; attribute float dirt; varying float vSurf; varying float vDirt; varying vec3 vObj;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vSurf = surf; vDirt = dirt; vObj = position;');
    let f = 'uniform float uHead; uniform float uTail; uniform float uHeat; varying float vSurf; varying float vDirt; varying vec3 vObj;\n' + s.fragmentShader;
    const grit = 'fract(sin(dot(floor(vObj * 210.), vec3(12.9898, 78.233, 37.719))) * 43758.5453)';
    if (kind === 'paint') f = f.replace('#include <color_fragment>', `#include <color_fragment>\n float grit = vDirt * (.75 + .5 * ${grit}); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.075, .06, .044), clamp(grit, 0., .85));`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = mix(roughnessFactor, .92, vDirt);')
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n material.clearcoat *= 1. - vDirt;');
    else {
      if (kind === 'lamp') f = f.replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = .1;');
      else f = f.replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = vSurf < .5 ? .84 : vSurf < 1.5 ? .22 : vSurf < 2.5 ? .34 : vSurf < 3.5 ? .97 : vSurf < 4.5 ? .58 : .66;')
        .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n metalnessFactor = abs(vSurf - 2.) < .5 ? .92 : 0.;');
      if (kind === 'trim') f = f.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n if (vSurf > 2.5) totalEmissiveRadiance += diffuseColor.rgb * uHead;').replace('#include <color_fragment>', `#include <color_fragment>\n if (vSurf > 2.5) diffuseColor.rgb *= vSurf > 4.5 ? .93 + .14 * ${grit} : .8 + .42 * ${grit}; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.028, .022, .015), vDirt * .7);`);
      if (kind === 'lamp') f = f.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += abs(vSurf - 1.) < .5 ? vec3(1., .93, .8) * uHead : abs(vSurf - 2.) < .5 ? vec3(1., .03, .01) * uTail : vec3(0.);');
      if (kind === 'wheel') f = f.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n float rr = length(vObj.yz); if (abs(vSurf - 2.) < .5 && rr < .159 && abs(vObj.x) < .016) totalEmissiveRadiance += vec3(1., .2, .02) * uHeat * uHeat * 1.6;');
    }
    s.fragmentShader = f;
  };
  m.customProgramCacheKey = () => 'coupe-' + kind;
  return m;
};

const numberSheet = (body, n) => {
  const c = document.createElement('canvas'); c.width = 512; c.height = 256; const x = c.getContext('2d');
  x.fillStyle = '#fff'; x.fillRect(0, 0, 256, 256);
  x.fillStyle = '#16171a'; x.font = '700 44px "Barlow Condensed","Arial Narrow",Arial,sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(`GS-${n.padStart(2, '0')}94`, 100, 30, 184); x.fillStyle = body; x.fillRect(256, 0, 256, 256);
  x.fillStyle = '#e8e8e3'; x.beginPath(); x.arc(384, 128, 100, 0, TAU); x.fill();
  x.fillStyle = '#111'; x.font = 'italic 800 130px "Barlow Condensed","Arial Narrow",Arial,sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(n, 384, 136);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
};

const cache = {};
const geos = lv => cache[lv] ?? (cache[lv] = (() => {
  const s = shell(lv), cab = cabin(lv ? 1 : 0), body = merge(s.paint), out = { paint: body, glass: merge(s.glass), lamps: lampGeo(lv), wheel: tyreAndRim(lv) };
  out.trim = merge([...s.trim, ...(lv === 2 ? [] : cab), ...s.inner, ...(lv ? driver(1) : [])]);
  if (!lv) out.driver = merge(driver(0));
  return out;
})());

const shadowTex = () => {
  const c = document.createElement('canvas'); c.width = 128; c.height = 256; const x = c.getContext('2d');
  x.filter = 'blur(13px)'; x.fillStyle = 'rgba(0,0,0,.62)'; x.beginPath(); x.roundRect(24, 30, 80, 196, 30); x.fill();
  x.filter = 'blur(6px)'; x.fillStyle = 'rgba(0,0,0,.6)'; for (const [a, b] of [[30, 62], [98, 62], [30, 192], [98, 192]]) { x.beginPath(); x.ellipse(a, b, 9, 20, 0, 0, TAU); x.fill(); }
  return new THREE.CanvasTexture(c);
};

const FONT = '"Barlow Condensed","Arial Narrow",Arial,sans-serif';
const dialFace = () => {
  const c = document.createElement('canvas'); c.width = 768; c.height = 300; const x = c.getContext('2d');
  x.fillStyle = '#060708'; x.fillRect(0, 0, 768, 300);
  const dial = (cx, cy, r, from, to, marks, minor, label, red, font) => {
    x.fillStyle = '#0c0d0f'; x.beginPath(); x.arc(cx, cy, r + 8, 0, TAU); x.fill(); x.strokeStyle = '#6d7175'; x.lineWidth = 3; x.stroke();
    const n = (marks.length - 1) * minor;
    for (let i = 0; i <= n; i++) { const a = from + (to - from) * i / n, major = i % minor === 0, hot = red != null && i / n >= red; x.strokeStyle = hot ? '#d8362b' : '#e8e6de'; x.lineWidth = major ? 4 : 2; x.beginPath(); x.moveTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); x.lineTo(cx + Math.cos(a) * (r - (major ? 16 : 9)), cy + Math.sin(a) * (r - (major ? 16 : 9))); x.stroke(); }
    if (red != null) { x.strokeStyle = '#d8362b'; x.lineWidth = 7; x.beginPath(); x.arc(cx, cy, r + 1, from + (to - from) * red, to); x.stroke(); }
    x.fillStyle = '#eceae2'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = `700 ${font}px ${FONT}`;
    marks.forEach((m, i) => { const a = from + (to - from) * i / (marks.length - 1); x.fillText(m, cx + Math.cos(a) * (r - 34), cy + Math.sin(a) * (r - 34)); });
    x.fillStyle = '#a9adae'; x.font = `600 17px ${FONT}`; x.fillText(label, cx, cy + r * .4);
  };
  dial(250, 152, 128, Math.PI * .75, Math.PI * 2.25, [0, 1, 2, 3, 4, 5, 6, 7, 8, 9], 5, 'x1000 r/min', 8 / 9, 31);
  dial(542, 152, 122, Math.PI * .75, Math.PI * 2.25, [0, 20, 40, 60, 80, 100, 120, 140, 160, 180, 200, 220, 240, 260], 2, 'km/h', null, 21);
  dial(62, 176, 46, Math.PI * 1.1, Math.PI * 1.9, ['C', '', 'H'], 4, '水溫', null, 18);
  dial(720, 176, 40, Math.PI * 1.1, Math.PI * 1.9, ['E', '', 'F'], 4, '油量', null, 17);
  return c;
};
const needle = (x, cx, cy, len, a, w = 5) => {
  x.strokeStyle = '#ff5a24'; x.lineWidth = w; x.lineCap = 'round'; x.beginPath(); x.moveTo(cx - Math.cos(a) * 18, cy - Math.sin(a) * 18); x.lineTo(cx + Math.cos(a) * len, cy + Math.sin(a) * len); x.stroke();
  x.fillStyle = '#17181a'; x.beginPath(); x.arc(cx, cy, w * 2.4, 0, TAU); x.fill();
};
const instruments = () => {
  const face = dialFace(), c = document.createElement('canvas'); c.width = 768; c.height = 512; const x = c.getContext('2d');
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8; tex.generateMipmaps = false; tex.minFilter = THREE.LinearFilter;
  const quad = (w, h, u0, v0, u1, v1) => { const g = new THREE.PlaneGeometry(w, h), uv = g.attributes.uv; for (let i = 0; i < 4; i++) uv.setXY(i, lerp(u0, u1, uv.getX(i)), lerp(v0, v1, uv.getY(i))); return g; };
  const geo = merge([quad(.356, .139, 0, 1 - 300 / 512, 1, 1).rotateX(-.2).translate(-.33, .853 - DROP, -.42), quad(.163, .049, 0, 0, 512 / 768, 1 - 320 / 512).rotateY(-.3).translate(-.035, 1.168, -.092), ...[-1, 1].map(k => quad(.138, .078, k < 0 ? .42 : .25, 0, k < 0 ? .25 : .42, 1 - 320 / 512).rotateY(-k * .12).translate(k * .933 + .0074 * -k, .945, -.5173))]);
  const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: tex, color: '#d8d8d8', transparent: true, opacity: 0, blending: THREE.NoBlending, toneMapped: false }));
  let shown = '', mirrorAt = -1;
  const draw = (gear, kmh, rpm, behind, sky, time) => {
    const rev = clamp((rpm - .2) / .8, 0, 1), r = 1000 + rev * 7000, key = `${gear}|${kmh}|${Math.round(r / 60)}`, look = behind && time - mirrorAt > .07;
    if (key === shown && !look) return;
    if (key !== shown) {
      shown = key; x.drawImage(face, 0, 0);
      const A = Math.PI * .75, S = Math.PI * 1.5;
      needle(x, 250, 152, 108, A + S * r / 9000); needle(x, 542, 152, 104, A + S * clamp(kmh, 0, 260) / 260);
      needle(x, 62, 176, 36, Math.PI * 1.46, 3); needle(x, 720, 176, 32, Math.PI * 1.66, 3);
      x.fillStyle = '#ffb347'; x.font = `700 34px ${FONT}`; x.textAlign = 'center'; x.fillText(gear, 396, 262);
    }
    if (look) {
      mirrorAt = time; const tube = !!behind.tunnel, night = tube ? 1 : sky?.night ?? 0, top = sky ? '#' + sky.u.top.value.getHexString() : '#7f9ab5', hor = sky ? '#' + sky.u.hor.value.getHexString() : '#c3cfd8';
      x.save(); x.beginPath(); x.rect(0, 320, 512, 192); x.clip();
      const g = x.createLinearGradient(0, 320, 0, 410); g.addColorStop(0, top); g.addColorStop(1, hor); x.fillStyle = g; x.fillRect(0, 320, 512, 96);
      x.fillStyle = night > .5 ? '#0b0d0c' : '#34432f'; x.beginPath(); x.moveTo(0, 410); for (let i = 0; i <= 512; i += 32) x.lineTo(i, 402 + Math.sin(i * .045) * 9); x.lineTo(512, 512); x.lineTo(0, 512); x.fill();
      x.fillStyle = night > .5 ? '#151719' : '#54585a'; x.beginPath(); x.moveTo(216, 412); x.lineTo(296, 412); x.lineTo(470, 512); x.lineTo(42, 512); x.fill();
      if (tube) { x.fillStyle = '#23221f'; x.fillRect(0, 320, 512, 92); x.fillStyle = '#5d5a50'; for (const k of [-1, 1]) { x.beginPath(); x.moveTo(256 + k * 42, 380); x.lineTo(256 + k * 256, 330); x.lineTo(256 + k * 256, 512); x.lineTo(256 + k * 214, 512); x.lineTo(256 + k * 42, 412); x.fill(); } x.fillStyle = '#0c0c0b'; x.fillRect(214, 380, 84, 32); x.fillStyle = '#fff1cf'; for (const [p, w, h] of [[.12, 5, 2], [.3, 9, 3], [.55, 16, 5], [.95, 28, 8]]) for (const k of [-1, 1]) x.fillRect(256 + k * (14 + 90 * p) - w / 2, 378 - 54 * p, w, h); }
      x.strokeStyle = night > .5 ? '#56584f' : '#d9d8c8'; x.lineWidth = 3; x.setLineDash([14, 12]); x.beginPath(); x.moveTo(256, 414); x.lineTo(256, 512); x.stroke(); x.setLineDash([]);
      for (const [dx, back, col] of [...behind].sort((a, b) => b[1] - a[1])) {
        const s = 260 / Math.max(3, back), px = 256 - dx * s * .9, py = 418 + s * 1.05, w = s * 1.72, h = s * 1.1;
        x.fillStyle = col; x.beginPath(); x.roundRect(px - w / 2, py - h * .62, w, h * .55, h * .18); x.fill(); x.beginPath(); x.roundRect(px - w * .32, py - h, w * .64, h * .45, h * .15); x.fill();
        x.fillStyle = '#10151a'; x.fillRect(px - w * .25, py - h * .92, w * .5, h * .24); x.fillRect(px - w / 2, py - h * .14, w * .18, h * .16); x.fillRect(px + w * .32, py - h * .14, w * .18, h * .16);
        if (night > .5) { x.fillStyle = '#fff6d8'; for (const k of [-1, 1]) { x.beginPath(); x.arc(px + k * w * .34, py - h * .4, Math.max(2, h * .09), 0, TAU); x.fill(); } }
      }
      x.fillStyle = 'rgba(0,0,0,.18)'; x.fillRect(0, 320, 512, 192); x.restore();
    }
    tex.needsUpdate = true;
  };
  return { mesh, draw };
};

export function makeCoupe(c1 = '#0a5a3a', c2 = '#e9ece6', c3 = '#c9302a', own = false) {
  const root = new THREE.Group(), body = new THREE.Group(), L = liveryFor(c1, c2, c3), color = PAINTS[c1] ?? L.base, G = geos(own ? 0 : 1); root.add(body);
  const roof = numberSheet('#' + new THREE.Color(color).getHexString(), L.n);
  const std = (kind, extra = {}) => patch(new THREE.MeshStandardMaterial({ vertexColors: true, ...extra }), kind);
  const paint = new THREE.MeshPhysicalMaterial({ vertexColors: true, map: roof, metalness: .42, roughness: .34, clearcoat: 1, clearcoatRoughness: .035 });
  paint.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <envmap_physical_pars_fragment>', `vec3 carGround(float y){ return mix(vec3(.2, .19, .17), vec3(1.), smoothstep(-.12, .08, y)) * (1. - .45 * exp(-pow((y - .06) / .055, 2.))) * (1. + .7 * smoothstep(.25, .9, y)); }\n` + THREE.ShaderChunk.envmap_physical_pars_fragment.replace('return envMapColor.rgb * envMapIntensity;', 'return envMapColor.rgb * envMapIntensity * carGround(reflectVec.y) * 1.6;')); };
  patch(paint, 'paint');
  const bodyColor = new THREE.Color(color);
  const trim = std('trim'), lampM = std('lamp', { metalness: .3, roughness: .12 }), rubber = std('wheel');
  const glass = new THREE.MeshPhysicalMaterial({ color: '#04070a', roughness: .02, metalness: 0, ior: 2, envMapIntensity: 1, transparent: true, opacity: own ? .68 : .76, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.ZeroFactor });
  const add = (g, m, p = body, shadow = true) => { const o = new THREE.Mesh(g, m); o.castShadow = o.receiveShadow = shadow; p.add(o); return o; };
  const tint = g => { const q = g.clone(), a = q.attributes.color, uv = q.attributes.uv; for (let i = 0; i < a.count; i++) if (uv.getX(i) < .5 && uv.getY(i) < .5) a.setXYZ(i, a.getX(i) * bodyColor.r, a.getY(i) * bodyColor.g, a.getZ(i) * bodyColor.b); return q; };
  const bodyMesh = add(tint(G.paint), paint), trimMesh = add(G.trim, trim), glassMesh = add(G.glass, glass, body, false), lamps = add(G.lamps, lampM, body, false);
  glassMesh.renderOrder = 1;
  const wheels = [[-WX, FZ], [WX, FZ], [-WX, RZ], [WX, RZ]].map(([x, z], i) => { const piv = new THREE.Group(), turn = new THREE.Group(), m = add(G.wheel, rubber, turn); if (x < 0) turn.rotation.y = Math.PI; piv.add(turn); piv.position.set(x, WR, z); root.add(piv); const spin = { rotation: { set x(v) { m.rotation.x = x < 0 ? -v : v; }, get x() { return x < 0 ? -m.rotation.x : m.rotation.x; } } }; return { piv, m: spin, mesh: m, front: i < 2 }; });
  const rain = new THREE.Object3D(), flame = new THREE.Object3D(), helmet = own ? add(G.driver, trim) : new THREE.Object3D();
  const out = { root, body, wheels, rain, flame, helmet, color, mats: [paint, trim, lampM, rubber] };
  let heat = 0, steered = 0, clock = 0, level = own ? 0 : 1, tints = { 1: bodyMesh.geometry }, hub = null, dials = null, wipers = null, inside = false, sweep = 0;
  const night = sky => sky?.night ?? 0;
  // s: { dt, v, ax, ay, steer, brake, boost, sky, behind: [[right, metres back, colour]], wet }
  out.animate = ({ dt, v = 0, ax = 0, ay = 0, steer = 0, brake = false, sky, behind, wet }) => {
    clock += dt; const f = Math.min(1, v / 70), buzz = Math.sin(clock * 47) * Math.sin(clock * 31) * f * f, dark = night(sky);
    body.position.y = -.01 * f * f + buzz * .0025; body.rotation.set(clamp(ax * .0009, -.026, .016), 0, clamp(ay * .0011, -.038, .038)); body.updateMatrix();
    wheels.forEach(w => w.piv.position.y = WR + buzz * .0012);
    heat = brake && v > 12 ? Math.min(1, heat + dt * 1.2) : Math.max(0, heat - dt * .5); rubber.userData.u.heat.value = heat;
    out.lights(dark > .35, brake);
    if (!hub) return;
    steered += (steer - steered) * Math.min(1, dt * 14); hub.rotation.z = -steered * 1.15;
    wipers.visible = !!wet && inside; if (wet) { sweep += dt * 4.4; wipers.children.forEach(w => w.rotation.z = .06 + (1 - Math.cos(sweep)) * .78); }
  };
  out.lights = (on, brake) => { lampM.userData.u.head.value = on ? 2.6 : .06; lampM.userData.u.tail.value = brake ? 3.4 : on ? .8 : .03; trim.userData.u.head.value = own && on ? .3 : 0; };
  out.lights(false, false);
  out.lod = d => {
    const next = d > 45 ? 2 : 1; if (own || next === level) return; level = next; const g = geos(level);
    bodyMesh.geometry = tints[level] ??= tint(g.paint); trimMesh.geometry = g.trim; glassMesh.geometry = g.glass; lamps.geometry = g.lamps; wheels.forEach(w => w.mesh.geometry = g.wheel);
  };
  if (!own) return out;
  const blob = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 4.9).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: shadowTex(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 })); blob.position.y = .015; blob.renderOrder = 1; root.add(blob);
  hub = new THREE.Group(); const column = new THREE.Group(); column.position.set(-.33, .712, -.17); column.rotation.x = -.34; column.add(hub); body.add(column);
  const wheelMesh = add(steering(), trim, hub, false);
  dials = instruments(); body.add(dials.mesh);
  wipers = new THREE.Group(); wipers.visible = false; body.add(wipers);
  { const tilt = Math.atan2(.76, .39), blade = finish(merge([new THREE.BoxGeometry(.46, .012, .008).translate(.33, 0, 0), new THREE.BoxGeometry(.34, .02, .012).translate(.4, -.014, 0)]), '#050506', GLOSS);
    for (const x of [-.58, .02]) { const arm = new THREE.Group(); arm.position.set(x, .884 - DROP, -.775); arm.rotation.x = tilt; add(blade, trim, arm, false); wipers.add(arm); } }
  out.mats.push(dials.mesh.material);
  out.view = on => { inside = on; helmet.visible = !on; hub.visible = dials.mesh.visible = on; glassMesh.visible = !on; lamps.visible = !on; };
  out.dash = (gear, kmh, rpm, behind, sky) => { if (inside) dials.draw(gear, kmh, rpm, behind, sky, clock); };
  return Object.assign(out, { hub, dash: out.dash });
}
