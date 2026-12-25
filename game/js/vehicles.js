import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { weather } from './weather.js';
import * as THREE from 'three';

const AW = 2048, AH = 1920, SLOT = ['sedan', 'hatch', 'suv', 'mpv', 'van', 'pickup', 'cab', 'bus', 'coach'];
const slotAt = i => [(i % 2) * 1024, (i >> 1) * 384];
const col = new THREE.Color(), WHITE = [1990 / AW, 1 - 1890 / AH], PAINT = 0, GLASS = 1, MATTE = 2, CHROME = 3;
const DARK = '#141518', TRIM = '#23262a', SEAM = '#202226', PANE = '#8b959c', SIDE = '#737d85', STEEL = '#a9b0b5', AMBER = '#c9731a';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
let LOW = false;
const SKY = [[0, '#101417'], [.45, '#232d34'], [.74, '#7d96a6'], [1, '#43525e']];
const skyAt = u => { let i = 0; while (i < SKY.length - 2 && u > SKY[i + 1][0]) i++; const [a, p] = SKY[i], [b, q] = SKY[i + 1]; return '#' + new THREE.Color(p).lerp(new THREE.Color(q), Math.max(0, Math.min(1, (u - a) / (b - a)))).getHexString(); };

class Body {
  constructor() { this.p = []; this.n = []; this.c = []; this.u = []; this.k = []; }
  push(p, n, color, surf, uv = WHITE) { col.set(color); this.p.push(...p); this.n.push(...n); this.c.push(col.r, col.g, col.b); this.u.push(...uv); this.k.push(surf); }
  tri(a, b, c, color, surf = PAINT) {
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...n) || 1;
    for (const q of [a, b, c]) this.push(q, [n[0] / l, n[1] / l, n[2] / l], color, surf);
  }
  quad(a, b, c, d, color, surf = PAINT) {
    if (surf !== GLASS || color !== PANE && color !== SIDE || LOW) { this.tri(a, b, c, color, surf); this.tri(a, c, d, color, surf); return; }
    if (a[1] > d[1]) [a, b, c, d] = [d, c, b, a];
    const at = (p, q, u) => p.map((v, i) => v + (q[i] - v) * u), shadeTri = (p, u) => { const before = this.c.length; this.tri(...p, color, surf); u.forEach((w, i) => { col.set(skyAt(w)); this.c.splice(before + i * 3, 3, col.r, col.g, col.b); }); };
    for (const [u, v] of [[0, .45], [.45, .74], [.74, 1]]) { const p = at(a, d, u), q = at(b, c, u), r = at(b, c, v), s = at(a, d, v); shadeTri([p, q, r], [u, u, v]); shadeTri([p, r, s], [u, v, v]); }
  }
  plate(z, y, w, dir, cell) {
    const h = w * .46, x = w / 2 * dir, [ox, oy] = slotAt(9), px = ox + (cell % 4) * 128, py = oy + (cell >> 2) * 128 + 24, u0 = (px + 3) / AW, u1 = (px + 125) / AW, v0 = 1 - (py + 68) / AH, v1 = 1 - (py + 2) / AH, n = [0, 0, dir];
    const a = [[-x, y - h / 2, z], [u0, v0]], b = [[x, y - h / 2, z], [u1, v0]], c = [[x, y + h / 2, z], [u1, v1]], d = [[-x, y + h / 2, z], [u0, v1]];
    for (const [p, uv] of [a, b, c, a, c, d]) this.push(p, n, '#ffffff', MATTE, uv);
  }
  geo(g, color, surf = PAINT) {
    const t = g.index ? g.toNonIndexed() : g, p = t.attributes.position, n = t.attributes.normal;
    for (let i = 0; i < p.count; i++) this.push([p.getX(i), p.getY(i), p.getZ(i)], [n.getX(i), n.getY(i), n.getZ(i)], color, surf);
  }
  box(w, h, d, x, y, z, color, surf = PAINT, rx = 0, ry = 0, rz = 0) { if (LOW && (Math.max(w, h, d) < .9 || [w, h, d].sort((a, b) => a - b)[1] < .25)) return; this.geo(new THREE.BoxGeometry(w, h, d).rotateX(rx).rotateY(ry).rotateZ(rz).translate(x, y, z), color, surf); }
  tube(r1, r2, h, x, y, z, color, surf = PAINT, seg = 8, rx = 0, rz = 0) { if (LOW && Math.max(r1, r2) < .6) return; this.geo(new THREE.CylinderGeometry(r1, r2, h, seg).rotateX(rx).rotateZ(rz).translate(x, y, z), color, surf); }
  bar(a, b, t, color, surf = PAINT) {
    if (LOW && t < .1) return;
    const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), l = d.length();
    this.geo(new THREE.BoxGeometry(t, t, l).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), d.normalize())).translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2), color, surf);
  }
  loft(rows, color, surf = PAINT, ox = 0) {
    const rings = rows.map(([z, hw, yb, yt, r = .13]) => {
      const mid = yb + (yt - yb) * .52, half = [[hw * .84, yb], [hw * .975, yb + r * .7], [hw, mid], [hw * .985, yt - r], [hw * .93, yt - r * .28], [hw * .76, yt]];
      return [...half, [0, yt + r * .16], ...half.slice().reverse().map(([x, y]) => [-x, y])].map(([x, y]) => new THREE.Vector3(x + ox, y, z));
    });
    const m = rings[0].length, norm = rings.map(() => Array.from({ length: m }, () => new THREE.Vector3())), e = new THREE.Vector3(), f = new THREE.Vector3();
    for (let i = 0; i + 1 < rings.length; i++) for (let j = 0; j < m; j++) {
      const k = (j + 1) % m, a = rings[i][j], b = rings[i][k], c = rings[i + 1][k], d = rings[i + 1][j];
      e.subVectors(c, a); f.subVectors(d, b); e.cross(f); for (const v of [norm[i][j], norm[i][k], norm[i + 1][k], norm[i + 1][j]]) v.add(e);
    }
    for (const r of norm) for (const v of r) v.normalize();
    const put = (i, j, under) => this.push(rings[i][j].toArray(), norm[i][j].toArray(), under ? '#1b1d20' : color, under ? MATTE : surf);
    for (let i = 0; i + 1 < rings.length; i++) for (let j = 0; j < m; j++) { const k = (j + 1) % m, u = j === m - 1; put(i, j, u); put(i, k, u); put(i + 1, k, u); put(i, j, u); put(i + 1, k, u); put(i + 1, j, u); }
    for (const [i, dir] of [[0, -1], [rings.length - 1, 1]]) {
      const ring = rings[i], c = ring.reduce((s, v) => s.add(v), new THREE.Vector3()).divideScalar(m).toArray();
      for (let j = 0; j < m; j++) { const k = (j + 1) % m; dir < 0 ? this.tri(c, ring[k].toArray(), ring[j].toArray(), color, surf) : this.tri(c, ring[j].toArray(), ring[k].toArray(), color, surf); }
    }
  }
  skin(from, to, name, { z0, z1, y0 = .1, y1, hw }) {
    const [ox, oy] = slotAt(SLOT.indexOf(name)), put = (i, X, Y) => { this.u[i * 2] = X / AW; this.u[i * 2 + 1] = 1 - Y / AH; };
    for (let t = from; t + 2 < to; t += 3) {
      if (this.k[t] === CHROME) continue;
      let ny = 0, nz = 0; for (let i = t; i < t + 3; i++) ny += this.n[i * 3 + 1] / 3, nz += this.n[i * 3 + 2] / 3;
      for (let i = t; i < t + 3; i++) {
        const x = this.p[i * 3], y = this.p[i * 3 + 1], z = this.p[i * 3 + 2], a = clamp((z - z0) / (z1 - z0), .002, .998), h = clamp((y - y0) / (y1 - y0), .004, .996), w = clamp(x / hw / 2 + .5, .004, .996);
        if (Math.abs(nz) > .72) put(i, ox + 768 + (nz < 0 ? w : 1 - w) * 256, oy + (nz < 0 ? 0 : 192) + (1 - h) * 192);
        else if (ny > .62) put(i, ox + a * 768, oy + 256 + w * 128);
        else put(i, ox + a * 768, oy + (1 - h) * 256);
      }
    }
  }
  done() {
    const g = new THREE.BufferGeometry();
    for (const [name, data, size] of [['position', this.p, 3], ['normal', this.n, 3], ['color', this.c, 3], ['uv', this.u, 2], ['surf', this.k, 1]]) g.setAttribute(name, new THREE.Float32BufferAttribute(data, size));
    g.computeBoundingBox(); g.computeBoundingSphere(); return g;
  }
}

const driver = (b, lo, hi, x, front) => {
  if (LOW) return;
  const at = (t, u, lift) => [x + u, lo[0] + (hi[0] - lo[0]) * t, lo[1] + (hi[1] - lo[1]) * t + (front ? -lift : lift)];
  const fan = pts => { const c = pts.reduce((s, q) => [s[0] + q[0] / pts.length, s[1] + q[1] / pts.length], [0, 0]); pts.forEach((q, i) => { const r = pts[(i + 1) % pts.length], v = [at(...c, .012), at(...q, .012), at(...r, .012)]; b.tri(...front ? [v[0], v[2], v[1]] : v, '#141c25', GLASS); }); };
  fan([[.04, -.25], [.04, .25], [.28, .2], [.36, .07], [.36, -.07], [.28, -.2]]);
  fan([[.34, -.07], [.34, .07], [.45, .12], [.6, .11], [.68, .04], [.68, -.04], [.6, -.11], [.45, -.12]]);
};

const arches = (b, wheels, hw) => {
  for (const [x, r, z] of wheels) {
    const k = Math.sign(x), e = k * (hw + .006), n = 10, pt = (a, q) => [e, r + Math.sin(a) * q, z + Math.cos(a) * q];
    for (let i = 0; i < n; i++) {
      const a = i / n * Math.PI, a1 = (i + 1) / n * Math.PI, dark = [[e, r, z], pt(a, r * 1.18), pt(a1, r * 1.18)];
      b.tri(...k > 0 ? [dark[0], dark[2], dark[1]] : dark, '#0b0c0e', MATTE);
      const lip = [pt(a, r * 1.17), pt(a1, r * 1.17), pt(a1, r * 1.29), pt(a, r * 1.29)].map(q => [q[0] + k * .008, q[1], q[2]]);
      b.quad(...k > 0 ? lip : lip.reverse(), TRIM, MATTE);
    }
  }
};
const sideLine = (b, hw, y0, y1, z0, z1, color = SEAM, w = .014) => { for (const k of [-1, 1]) b.bar([k * (hw + .004), y0, z0], [k * (hw + .004), y1, z1], w, color, MATTE); };
const wheelSet = (zs, x, r, w) => zs.flatMap(z => [-1, 1].map(k => [k * x, r, z, w]));
const duals = (zs, x, r) => [...wheelSet(zs, x, r, .27), ...wheelSet(zs, x - .33, r, .27)];
const axles = (b, zs, x, r) => { for (const z of zs) { b.tube(.07, .07, x * 2, 0, r, z, '#1d1f22', MATTE, 7, 0, Math.PI / 2); b.tube(.17, .17, .3, 0, r, z, '#26282b', MATTE, 8, 0, Math.PI / 2); } };
const blot = (b, X, y, z, rz, ry, color, R) => { if (LOW) return; const k = Math.sign(X), n = 8, ring = []; for (let i = 0; i < n; i++) { const a = i / n * 6.2832, q = .55 + R() * .6; ring.push([X, y + Math.max(-.3, Math.sin(a)) * ry * q, z + Math.cos(a) * rz * q]); } for (let i = 0; i < n; i++) { const v = [[X, y, z], ring[i], ring[(i + 1) % n]]; b.tri(...k > 0 ? [v[0], v[2], v[1]] : v, color, MATTE); } };
const dirt = (b, x, y0, z0, z1, seed, n) => { let h = seed * 577 + 31; const R = () => (h = (h * 75 + 74) % 65537) / 65537; for (let i = 0; i < n; i++) blot(b, (i % 2 ? 1 : -1) * (x + R() * .002), y0 + .05, z0 + R() * (z1 - z0), .12 + R() * .3, .04 + R() * .08, ['#8b8272', '#80776a', '#968d7c'][i % 3], R); };
const mirrors = (b, hw, y, z, c) => { if (LOW) return; for (const k of [-1, 1]) { b.bar([k * (hw - .1), y - .05, z], [k * (hw + .08), y, z], .05, TRIM, MATTE); b.geo(new THREE.SphereGeometry(1, 9, 6).scale(.11, .075, .085).translate(k * (hw + .13), y + .02, z), c); b.box(.15, .09, .012, k * (hw + .13), y + .02, z + .08, '#93a7b8', GLASS); } };
const lampPair = (l, x, y, z, w, h, dir, slant = 0) => {
  const parts = LOW ? [[0, 1, 0, 1, '#ffffff']] : dir > 0 ? [[0, 1, .02, .3, '#9a9a9a'], [0, 1, .38, .66, '#ffffff'], [0, 1, .74, .98, '#c4c4c4']] : [[.1, .46, .2, .8, '#ffffff'], [.56, .9, .2, .8, '#ffffff']];
  for (const k of [-1, 1]) for (const [u0, u1, v0, v1, g] of parts) {
    const at = (u, v) => [k * (x - w / 2 + w * u), y - h / 2 + h * v + slant * u, z - dir * .02 * u], q = [at(u0, v0), at(u1, v0), at(u1, v1), at(u0, v1)];
    l.quad(...k * dir > 0 ? q : q.reverse(), g);
  }
};
const housing = (b, x, y, z, w, h, dir) => { const color = '#161c23'; for (const k of [-1, 1]) b.box(w + .035, h + .035, .03, k * x, y, z - dir * .022, color, MATTE); };

const smooth = (keys, z, i) => {
  let n = 0; while (n < keys.length - 2 && z > keys[n + 1][0]) n++;
  const a = keys[n], b = keys[n + 1], h = b[0] - a[0], u = clamp((z - a[0]) / h, 0, 1), d = (b[i] - a[i]) / h;
  const slope = m => { const p = keys[m - 1], q = keys[m + 1]; if (!p || !q) return d; const l = (keys[m][i] - p[i]) / (keys[m][0] - p[0]), r = (q[i] - keys[m][i]) / (q[0] - keys[m][0]); return l * r <= 0 ? 0 : 2 * l * r / (l + r); };
  const m0 = slope(n) * h, m1 = slope(n + 1) * h, u2 = u * u, u3 = u2 * u;
  return (2 * u3 - 3 * u2 + 1) * a[i] + (u3 - 2 * u2 + u) * m0 + (-2 * u3 + 3 * u2) * b[i] + (u3 - u2) * m1;
};
const CARTAIL = [[.14, .42, '#6a6a6a'], [.46, .88, '#ffffff']];
const TAIL = [[.04, .3, '#9a9a9a'], [.38, .66, '#ffffff'], [.74, .9, '#c4c4c4']];
const within = (z, r) => r && z > r[0] && z < r[1];
const shade = (c, k, dirty = 0) => { const q = new THREE.Color(c).multiplyScalar(k); if (dirty) q.lerp(new THREE.Color('#6e6558'), dirty); return '#' + q.getHexString(); };
const shell = (b, t, f, c, d) => {
  const { keys, rw = .66, axles = [], r = .34 } = d, zf = keys[0][0], zr = keys[keys.length - 1][0], R = r + .055;
  const zs = new Set(keys.map(k => k[0]));
  for (const z of [...(d.side ?? []), ...(d.screen ?? []), ...(d.back ?? [])]) zs.add(z);
  if (!LOW) {
    for (const z of d.pillars ?? []) zs.add(z - .045), zs.add(z + .045);
    for (const z of d.gaps ?? []) zs.add(z - .007), zs.add(z + .007);
    for (let i = 0; i + 1 < keys.length; i++) { const n = Math.ceil((keys[i + 1][0] - keys[i][0]) / (d.decal ? .2 : .28)); for (let j = 1; j < n; j++) zs.add(keys[i][0] + (keys[i + 1][0] - keys[i][0]) * j / n); }
    zs.add(zf + .26); zs.add(zr - .2);
  }
  for (const za of axles) for (const q of LOW ? [0] : [-1, -.97, -.88, -.7, -.45, -.15, .15, .45, .7, .88, .97, 1]) zs.add(za + q * R);
  const list = [...zs].filter(z => z >= zf && z <= zr).sort((p, q) => p - q).filter((z, i, l) => !i || z - l[i - 1] > .004);
  const idx = LOW ? [0, 3, 6, 8, 11] : [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
  const section = z => {
    let w = smooth(keys, z, 1), yb = smooth(keys, z, 2); const belt = smooth(keys, z, 3), top = Math.max(smooth(keys, z, 4), belt + .012), h = top - belt;
    for (const za of axles) { const e = Math.abs(z - za); if (e < R) yb = Math.max(yb, Math.min(r + Math.sqrt(R * R - e * e), belt - .13)); }
    const tall = clamp(h / .4, 0, 1), gw = w * (d.gw ?? .895), top8 = w * (.8 - (.8 - rw) * tall);
    const y2 = Math.min(yb + .15, belt - .13), y3 = Math.max(y2 + .015, belt - (d.band ?? .24)), y4 = Math.max(y3 + .015, belt - .085), y5 = Math.max(y4 + .012, belt - .02);
    const half = [[w * .84, yb], [w * .965, yb + .045], [w * .99, y2], [w, y3], [w * .993, y4], [w * .955, y5], [gw, belt + Math.min(.02, h * .1)], [(gw + top8) / 2 + w * .012, belt + h * .52], [top8, belt + h * .88], [top8 * .84, belt + h * .98], [top8 * .5, top + .012], [0, top + .022]];
    const pick = idx.map(i => half[i]);
    return { z, yb, belt, top, w, gw, pts: [...pick, ...pick.slice(0, -1).reverse().map(([x, y]) => [-x, y])] };
  };
  const S = list.map(section), m = S[0].pts.length, n = idx.length, jOf = k => idx[k < n - 1 ? k : m - 2 - k];
  const rings = S.map(q => q.pts.map(([x, y]) => new THREE.Vector3(x, y, q.z)));
  const norm = rings.map(() => Array.from({ length: m }, () => new THREE.Vector3())), e = new THREE.Vector3(), g = new THREE.Vector3();
  for (let i = 0; i + 1 < rings.length; i++) for (let j = 0; j < m; j++) {
    const k = (j + 1) % m, A = rings[i][j], B = rings[i][k], C = rings[i + 1][k], D = rings[i + 1][j];
    e.subVectors(C, A); g.subVectors(D, B); e.cross(g); for (const v of [norm[i][j], norm[i][k], norm[i + 1][k], norm[i + 1][j]]) v.add(e);
  }
  for (const row of norm) for (const v of row) v.normalize();
  const peak = Math.max(.3, ...S.map(q => q.top - q.belt));
  const glassAt = (y, q) => skyAt(q.top - q.belt < .001 ? 0 : clamp((y - q.belt) / Math.max(.2, q.top - q.belt), 0, 1));
  const paintAt = (y, q) => { const u = clamp((y - q.yb) / Math.max(.2, q.belt - q.yb), 0, 1); return shade(c, .7 + .3 * Math.min(1, u * 1.6), LOW ? 0 : Math.max(0, .34 - u) * .9); };
  for (let i = 0; i + 1 < rings.length; i++) for (let j = 0; j < m; j++) {
    const k = (j + 1) % m, p = S[i], q = S[i + 1], z = (p.z + q.z) / 2, under = j === m - 1, seg = under ? -1 : jOf(j), h = (p.top + q.top - p.belt - q.belt) / 2;
    let kind = 'paint';
    if (under || seg === 0 && !LOW) kind = 'trim';
    else if ((seg === 6 || seg === 7) && h > .12 && within(z, d.side)) kind = (d.pillars ?? []).some(v => Math.abs(z - v) < .046) ? 'pillar' : 'glass';
    else if (seg >= (d.screenFrom ?? 9) && within(z, d.screen) || seg >= 8 && !LOW && within(z, d.back) && seg >= 9 || LOW && seg >= 8 && (within(z, d.screen) || within(z, d.back))) kind = 'glass';
    else if (seg >= 1 && seg <= 5 && (d.gaps ?? []).some(v => Math.abs(z - v) < .008)) kind = 'gap';
    const tall = (d.screen || d.back) && seg >= 8;
    const put = (a, v) => {
      const y = rings[a][v].y, col = kind === 'glass' ? tall ? skyAt(clamp((S[a].top - S[a].belt) / peak, 0, 1)) : glassAt(y, S[a]) : kind === 'trim' ? '#17191c' : kind === 'pillar' ? '#0f1215' : kind === 'gap' ? shade(c, .28) : paintAt(y, S[a]);
      b.push(rings[a][v].toArray(), norm[a][v].toArray(), col, kind === 'glass' || kind === 'pillar' ? GLASS : kind === 'trim' ? MATTE : PAINT);
    };
    put(i, j); put(i, k); put(i + 1, k); put(i, j); put(i + 1, k); put(i + 1, j);
    const front = d.frontLamp && z < zf + d.frontLamp, rear = t && d.rearLamp && z > zr - d.rearLamp;
    if (!LOW && (front || rear) && seg === 3) {
      const o = (a, v, lift) => rings[a][v].clone().addScaledVector(norm[a][v], lift).toArray(), up = j < n - 1 ? k : j, low = up === k ? j : k;
      const mix = (a, u, lift) => { const p = o(a, low, lift), q = o(a, up, lift); return p.map((v, i) => v + (q[i] - v) * u); };
      if (front) { if (!d.decal) b.quad(o(i, j, .006), o(i, k, .006), o(i + 1, k, .006), o(i + 1, j, .006), '#1a222b', GLASS); if (z < zf + .16) f.quad(mix(i, d.decal ? .5 : .34, .008), mix(i, .74, .008), mix(i + 1, .74, .008), mix(i + 1, d.decal ? .5 : .34, .008), '#ffffff'); }
      else { b.quad(o(i, j, .006), o(i, k, .006), o(i + 1, k, .006), o(i + 1, j, .006), '#3a0d0b', GLASS); for (const [u, v, g] of d.decal ? CARTAIL : TAIL) t.quad(mix(i, u, .011), mix(i, v, .011), mix(i + 1, v, .011), mix(i + 1, u, .011), g); }
    }
  }
  const F = LOW ? [1, -1] : [1, .8, .58, .36, 0, -.36, -.58, -.8, -1], caps = [];
  for (const [i, dir] of [[0, -1], [S.length - 1, 1]]) {
    const q = S[i], half = q.pts.slice(0, n), bulge = dir < 0 ? d.noseBulge ?? .06 : d.tailBulge ?? .045;
    const at = (j, u, lift = 0) => [u * half[j][0], half[j][1], q.z + dir * (bulge * (1 - u * u) + lift)];
    caps.push({ q, at, z: q.z + dir * bulge });
    for (let j = 0; j + 1 < n; j++) {
      const seg = idx[j], glass = dir < 0 ? within(seg, d.capFront) : within(seg, d.capBack), trim = seg < (d.dark ?? 1);
      for (let a = 0; a + 1 < F.length; a++) {
        const u = F[a], v = F[a + 1], inner = glass && Math.max(Math.abs(u), Math.abs(v)) <= .81, col = inner ? glassAt(half[j][1], q) : trim ? '#17191c' : paintAt(half[j][1], q), surf = inner ? GLASS : trim ? MATTE : PAINT;
        const quad = dir > 0 ? [at(j, v), at(j, u), at(j + 1, u), at(j + 1, v)] : [at(j, u), at(j, v), at(j + 1, v), at(j + 1, u)];
        b.quad(...quad, col, surf);
        const outer = Math.min(Math.abs(u), Math.abs(v)) >= .57, lamp = dir < 0 ? d.frontLamp : t && d.rearLamp;
        if (lamp && !LOW && outer && seg === 3) {
          const out = (p, lift) => [p[0], p[1], p[2] + dir * lift];
          const y0 = half[j][1], h = half[j + 1][1] - y0, tall = p => p[1] > y0 + h / 2;
          if (dir > 0) { b.quad(...quad.map(p => out(p, .006)), '#3a0d0b', GLASS); for (const [u, v, g] of d.decal ? CARTAIL : TAIL) t.quad(...quad.map(p => out([p[0], y0 + h * (tall(p) ? v : u), p[2]], .012)), g); }
          else {
            if (!d.decal) b.quad(...quad.map(p => out(p, .006)), '#1a222b', GLASS);
            const xs = quad.map(p => p[0]), x0 = Math.min(...xs), w = Math.max(...xs) - x0, mid = x0 + w / 2;
            f.quad(...quad.map(p => out([mid + (p[0] - mid) * (d.decal ? .72 : .66), y0 + h * (tall(p) ? d.decal ? .76 : .8 : d.decal ? .42 : .24), p[2]], .009)), '#ffffff');
          }
        }
      }
    }
  }
  return { section, front: caps[0], rear: caps[1] };
};
const silhouette = (b, sh, x, z0, z1) => {
  if (LOW) return;
  const at = (u, v) => { const z = z0 + (z1 - z0) * v, q = sh.section(z), h = q.top - q.belt; return [x + u, q.belt + h * .995 + .016, z]; };
  const shape = [[-.23, 0], [.23, 0], [.2, .32], [.08, .4], [.1, .55], [.06, .68], [-.06, .68], [-.1, .55], [-.08, .4], [-.2, .32]];
  for (let i = 1; i + 1 < shape.length; i++) b.tri(at(...shape[0]), at(...shape[i]), at(...shape[i + 1]), '#131b23', GLASS);
};
const sideDriver = (b, sh, z) => {
  if (LOW) return;
  for (const k of [-1, 1]) {
    const at = (v, dz) => { const q = sh.section(z + dz), h = q.top - q.belt; return [k * (q.gw + .024 - v * (q.gw - q.w * .66)), q.belt + h * v + .012, z + dz]; };
    const shape = [[0, -.2], [.28, -.15], [.4, -.06], [.62, -.07], [.72, .02], [.64, .11], [.42, .11], [.3, .2], [0, .22]];
    for (let i = 1; i + 1 < shape.length; i++) { const v = [shape[0], shape[i], shape[i + 1]].map(p => at(...p)); b.tri(...k < 0 ? v : [v[0], v[2], v[1]], '#131b23', GLASS); }
  }
};

const frontFace = (b, f, q, z) => {
  const w = q.w, top = q.belt - .035, foot = q.yb, flat = (pts, dz, color, surf = MATTE) => { for (let i = 1; i + 1 < pts.length; i++) b.tri(...[pts[0], pts[i + 1], pts[i]].map(([x, y]) => [x, y, z - dz]), color, surf); };
  const rim = (pts, dz, t, color) => pts.forEach((p, i) => { const n = pts[(i + 1) % pts.length]; b.bar([p[0], p[1], z - dz], [n[0], n[1], z - dz], t, color, CHROME); });
  const grille = [[-w * .42, top], [w * .42, top], [w * .34, top - .13], [-w * .34, top - .13]];
  flat(grille, .008, '#101316'); rim(grille, .012, .018, '#c9d0d5');
  for (const k of [.3, .55, .8]) b.box(w * (.8 - .14 * k), .012, .01, 0, top - .13 * k, z - .012, '#8d969d', CHROME);
  for (const k of [-1, 1]) {
    const lamp = [[k * w * .5, top], [k * w * .94, top], [k * w * .92, top - .11], [k * w * .56, top - .11]];
    flat(k > 0 ? lamp : lamp.slice().reverse(), .01, '#2b353e', GLASS); rim(lamp, .014, .016, '#aab4bc');
    const lens = [[k * w * .58, top - .022], [k * w * .76, top - .022], [k * w * .75, top - .088], [k * w * .59, top - .088]];
    for (let i = 1; i < 3; i++) f.tri(...[lens[0], lens[k > 0 ? i + 1 : i], lens[k > 0 ? i : i + 1]].map(([x, y]) => [x, y, z - .022]), '#ffffff');
    b.box(.09, .05, .014, k * w * .72, foot + .09, z - .008, '#c9d2da', GLASS);
  }
  const low = [[-w * .55, foot + .12], [w * .55, foot + .12], [w * .46, foot + .03], [-w * .46, foot + .03]];
  flat(low, .006, '#0e1013');
};
const skinX = (sh, z, y) => { const q = sh.section(z), t = clamp((y - q.belt) / Math.max(.05, q.top - q.belt), 0, 1), upper = q.pts[8]?.[0] ?? q.gw * .9; return y <= q.belt ? q.w : t < .5 ? q.gw + ((q.gw + upper) / 2 - q.gw) * t * 2 : (q.gw + upper) / 2 + (upper - (q.gw + upper) / 2) * Math.min(1, (t - .5) / .38); };
const car = d => (c, cell) => {
  const b = new Body(), t = new Body(), f = new Body(), hw = d.hw, r = d.r, zf = d.keys[0][0], zr = d.keys[d.keys.length - 1][0];
  const wheels = wheelSet(d.axles, hw - .115, r, .24), roofZ = (d.screen[1] + d.back[0]) / 2;
  const sh = shell(b, t, f, c, { ...d, frontLamp: d.face ? 0 : .26, rearLamp: .2, decal: true, noseBulge: d.face ? 0 : d.noseBulge }), F = sh.front, B = sh.rear, q0 = F.q, q1 = B.q;
  b.skin(0, b.k.length, d.name, extent(d));
  for (const za of d.axles) b.box(hw * 1.5, r * 1.1, r * 2 + .08, 0, r * .95, za, '#0b0c0e', MATTE);
  mirrors(b, hw * .93, sh.section(d.screen[0] + .24).belt + .07, d.screen[0] + .24, c);
  if (d.face) frontFace(b, f, q0, F.z);
  b.plate(F.z - .03, q0.yb + .14, .3, -1, cell);
  const py = d.plateY ?? q1.belt - .17;
  b.plate(B.z + .012, py, .34, 1, cell);
  for (const k of [-1, 1]) { b.box(.11, .07, .02, k * q1.w * .5, q1.belt - (d.band ?? .24) + .03, B.z - .016, '#e6ebef', GLASS); b.box(.16, .04, .02, k * q1.w * .6, q1.yb + .14, B.z - .01, '#b9211a', MATTE); }
  b.tube(.045, .045, .16, q1.w * .55, q1.yb + .02, zr - .05, '#aeb3b7', CHROME, 9, Math.PI / 2);
  if (d.rails) for (const k of [-1, 1]) { const top = sh.section(roofZ).top; b.bar([k * hw * .6, top + .045, d.screen[1] + .2], [k * hw * .6, top + .045, d.back[0] - .25], .04, TRIM, CHROME); for (const z of [d.screen[1] + .22, d.back[0] - .27]) b.box(.05, .09, .07, k * hw * .6, top, z, TRIM, MATTE); }
  if (d.wiper && !LOW) { const z = d.back[1] - .08, y = sh.section(z).top; b.bar([-.02, y + .045, z], [-.34, y + .035, z + .02], .02, DARK, MATTE); }
  if (d.taxi) { const y = sh.section(roofZ).top; b.box(.6, .05, .22, 0, y + .045, roofZ, TRIM, MATTE); b.loft([[roofZ - .09, .24, y + .07, y + .2, .05], [roofZ, .29, y + .07, y + .235, .06], [roofZ + .09, .24, y + .07, y + .2, .05]], '#f7f4e6', MATTE); b.box(.57, .03, .2, 0, y + .14, roofZ, '#1b1d20', MATTE); }
  return { body: b.done(), tail: t.done(), head: f.done(), wheels, blink: { x: q1.w * .84, y: q1.belt - .15, zr: B.z + .022, xf: q0.w * (d.face ? .84 : .88), yf: q0.belt - (d.face ? .085 : .075), zf: F.z - (d.face ? .03 : .022) }, shadow: [hw * 2.35, zr - zf + .55] };
};

const SEDAN = { name: 'sedan', hw: .9, r: .34, axles: [-1.4, 1.36], rw: .63, handles: [-.12, .9], gaps: [-.92, .1, 1.1], pillars: [.12],
  screen: [-1.0, -.28], side: [-.86, 1.38], back: [.86, 1.55],
  keys: [[-2.3, .74, .32, .82, .83], [-2.24, .84, .27, .88, .89], [-2.1, .89, .24, .91, .925], [-1.7, .9, .23, .95, .975], [-1.0, .9, .22, 1.02, 1.05], [-.62, .9, .22, 1.03, 1.31], [-.28, .9, .22, 1.035, 1.47], [.25, .9, .22, 1.04, 1.51], [.86, .9, .22, 1.05, 1.48], [1.22, .9, .23, 1.07, 1.33], [1.55, .895, .24, 1.09, 1.14], [2.0, .88, .27, 1.11, 1.13], [2.19, .85, .32, 1.1, 1.115], [2.27, .76, .4, 1.05, 1.06]] };
const HATCH = { ...SEDAN, name: 'hatch', axles: [-1.33, 1.3], handles: [-.1, .85], gaps: [-.9, .1, 1.05], pillars: [.1, 1.12], wiper: true,
  screen: [-.98, -.24], side: [-.84, 1.55], back: [1.52, 2.0],
  keys: [[-2.15, .74, .32, .83, .84], [-2.09, .84, .27, .89, .9], [-1.95, .89, .24, .92, .935], [-1.55, .9, .23, .96, .985], [-.98, .9, .22, 1.02, 1.05], [-.6, .9, .22, 1.035, 1.34], [-.24, .9, .22, 1.04, 1.51], [.5, .9, .22, 1.05, 1.56], [1.52, .9, .23, 1.07, 1.5], [1.82, .89, .26, 1.08, 1.29], [2.0, .87, .3, 1.08, 1.12], [2.1, .78, .42, 1.03, 1.05]] };
const SUV = { name: 'suv', clad: true, hw: .945, r: .37, axles: [-1.42, 1.38], rw: .7, rails: true, wiper: true, handles: [-.1, .9], gaps: [-.92, .14, 1.18], pillars: [.16, 1.24], band: .27,
  screen: [-1.05, -.38], side: [-.9, 1.82], back: [1.78, 2.2],
  keys: [[-2.32, .78, .44, .94, .95], [-2.25, .89, .36, 1.01, 1.025], [-2.08, .935, .32, 1.07, 1.09], [-1.6, .945, .3, 1.12, 1.155], [-1.05, .945, .29, 1.17, 1.21], [-.72, .945, .29, 1.175, 1.52], [-.38, .945, .29, 1.18, 1.73], [.6, .945, .29, 1.19, 1.775], [1.78, .94, .3, 1.21, 1.72], [2.08, .93, .33, 1.22, 1.5], [2.22, .9, .39, 1.21, 1.24], [2.3, .8, .5, 1.15, 1.16]] };
const MPV = { name: 'mpv', face: true, screenFrom: 7, hw: .91, r: .34, axles: [-1.52, 1.5], rw: .72, wiper: true, handles: [-.3, .35], gaps: [-1.1, -.02, 1.2], pillars: [-.04, 1.15], plateY: .82, band: .3,
  screen: [-1.5, -.6], side: [-1.3, 2.05], back: [2.1, 2.34],
  keys: [[-2.38, .76, .4, .89, .9], [-2.3, .87, .32, .96, .975], [-2.1, .91, .28, 1.02, 1.04], [-1.5, .91, .26, 1.1, 1.15], [-1.05, .91, .26, 1.11, 1.55], [-.6, .91, .26, 1.11, 1.82], [.5, .91, .26, 1.12, 1.86], [2.1, .91, .28, 1.13, 1.8], [2.3, .89, .34, 1.14, 1.32], [2.38, .82, .46, 1.09, 1.1]] };
const VAN = { ...MPV, name: 'van', wiper: false, handles: [-.45], gaps: [-1.2, -.08, 1.2], pillars: [-1.05], side: [-1.52, -.08], screen: [-2.08, -1.45], back: [2.12, 2.36],
  keys: [[-2.38, .78, .4, .92, .93], [-2.3, .89, .32, .99, 1.01], [-2.08, .92, .28, 1.05, 1.09], [-1.78, .92, .27, 1.08, 1.55], [-1.45, .92, .27, 1.09, 1.88], [-.5, .92, .27, 1.1, 1.97], [2.12, .92, .28, 1.11, 1.93], [2.32, .9, .33, 1.11, 1.5], [2.38, .84, .44, 1.08, 1.09]] };

const pickup = (c, cell) => {
  const b = new Body(), t = new Body(), f = new Body(), wheels = wheelSet([-1.52, 1.3], .71, .32, .23);
  const sh = shell(b, null, f, c, { keys: [[-2.24, .62, .46, .9, .91], [-2.19, .75, .39, 1.02, 1.05], [-2.08, .815, .36, 1.07, 1.45], [-1.9, .825, .36, 1.08, 1.8], [-1.6, .825, .36, 1.08, 1.86], [-.85, .825, .36, 1.08, 1.85], [-.74, .79, .4, 1.07, 1.78]], rw: .7, axles: [-1.52], r: .32, screen: [-2.14, -1.9], screenFrom: 8, side: [-2.0, -1.05], gaps: [-1.98, -.98], band: .22 });
  const fz = sh.front.z;
  b.box(1.2, .3, .05, 0, 1.55, -.73, '#3d5266', GLASS);
  b.box(1.3, .18, 4.0, 0, .58, -.02, DARK, MATTE); b.box(1.66, .09, 2.85, 0, .86, .74, c);
  for (const k of [-1, 1]) { b.box(.07, .4, 2.85, k * .82, 1.1, .74, c); b.box(.05, .045, 2.85, k * .845, 1.31, .74, shade(c, .8)); for (let i = 0; i < 4; i++) b.box(.02, .38, .04, k * .862, 1.1, -.45 + i * .8, shade(c, .4), MATTE); b.box(.3, .34, .03, k * .66, .48, 2.16, '#141516', MATTE); b.box(.05, .12, .9, k * .7, .66, 1.3, DARK, MATTE); }
  b.box(1.7, .4, .07, 0, 1.1, 2.14, c); b.box(1.5, .03, .02, 0, 1.2, 2.182, shade(c, .4), MATTE); b.box(1.7, .045, .09, 0, 1.31, 2.14, shade(c, .8));
  b.box(1.66, .05, .06, 0, 1.93, -.66, STEEL, CHROME); for (const k of [-1, 1]) b.box(.05, 1.02, .05, k * .79, 1.42, -.66, STEEL, CHROME);
  const tarp = cell % 2 ? '#2a5da8' : '#3f6b45';
  b.loft([[-.55, .55, .9, 1.24, .14], [-.4, .7, .9, 1.5, .24], [-.1, .76, .9, 1.66, .3], [.45, .74, .9, 1.54, .28], [.72, .72, .9, 1.42, .2], [.9, .6, .9, 1.2, .14]], tarp, MATTE);
  for (const z of [-.15, .5]) b.bar([-.74, 1.63, z], [.74, 1.63, z], .02, '#d8c27a', MATTE);
  for (const [x, z, w, h, dd, q] of [[-.4, 1.28, .6, .44, .48, '#b9894e'], [.36, 1.36, .6, .34, .52, '#c2403a'], [.34, 1.84, .62, .46, .4, '#8a8f93'], [-.42, 1.84, .5, .3, .4, '#d9d5c8']]) { b.box(w, h, dd, x, .9 + h / 2, z, q, MATTE); b.box(w + .012, .03, dd + .012, x, .9 + h * .66, z, '#6d5638', MATTE); }
  for (const x of [-.14, .02]) b.tube(.045, .045, 1.5, x, 1.34, 1.4, '#c9b48a', MATTE, 7, Math.PI / 2);
  sideDriver(b, sh, -1.55);
  mirrors(b, .82, 1.32, -2.02, TRIM);
  for (const k of [-1, 1]) {
    const at = (z, y) => [k * (skinX(sh, z, y) + .006), y, z], loop = (pts, th, color) => pts.forEach((p, i) => { const n = pts[(i + 1) % pts.length]; b.bar(at(...p), at(...n), th, color, MATTE); });
    loop([[-1.98, 1.2], [-1.86, 1.72], [-1.1, 1.72], [-1.1, 1.2]], .06, '#0d0f11');
    loop([[-2.05, .5], [-2.0, 1.76], [-1.0, 1.78], [-.98, .5]], .022, '#12141a');
    b.box(.02, .04, .15, k * .845, 1.06, -1.14, '#d5dade', CHROME);
    for (const y of [.52, .7]) b.bar([k * .82, y, -.75], [k * .82, y, .85], .06, '#c3cad0', CHROME);
    b.box(.04, .3, .06, k * .79, .66, .05, '#2b2e31', MATTE);
    b.bar([k * .84, 1.4, -2.0], [k * 1.02, 1.55, -2.16], .03, TRIM, MATTE); b.box(.09, .3, .06, k * 1.05, 1.52, -2.18, '#15171a', MATTE);
    b.box(.3, .18, .09, k * .66, .66, 2.17, '#c3cad0', CHROME);
  }
  for (let i = 0; i < 8; i++) b.box(.2, .09, .02, -.7 + i * .2, .95, 2.19, i % 2 ? '#f2f2ec' : '#d42a1e', MATTE);
  b.loft([[fz - .07, .74, .42, .62, .07], [fz + .02, .81, .38, .66, .07], [fz + .2, .83, .38, .64, .07]], TRIM, MATTE);
  b.box(.86, .15, .03, 0, .82, fz - .004, '#101215', MATTE); for (let i = 0; i < 3; i++) b.box(.82, .012, .02, 0, .775 + i * .045, fz - .022, STEEL, CHROME);
  b.box(.3, .03, .02, 0, .96, fz - .004, STEEL, CHROME);
  for (const k of [-1, 1]) { b.box(.07, .11, .02, k * .72, .82, fz - .006, AMBER, GLASS); if (!LOW) b.bar([k * .08, 1.16, -2.15], [k * .55, 1.22, -2.14], .02, DARK, MATTE); }
  b.box(1.62, .09, .08, 0, .66, 2.14, DARK, MATTE);
  b.plate(2.19, .66, .34, 1, cell); b.plate(fz - .085, .5, .34, -1, cell);
  housing(b, .66, .66, 2.23, .24, .13, 1); lampPair(t, .66, .66, 2.232, .24, .13, 1);
  housing(b, .55, .83, fz - .012, .24, .14, -1); lampPair(f, .55, .83, fz - .03, .22, .12, -1);
  return { body: b.done(), tail: t.done(), head: f.done(), wheels, blink: { x: .73, y: .66, zr: 2.245, xf: .66, yf: .83, zf: fz - .045 }, shadow: [2.05, 5] };
};

const cab = (b, f, c, z0, z1, hw, top, floor, cell) => {
  const belt = top - 1.22, from = b.k.length;
  const sh = shell(b, null, f, c, { keys: [[z0, hw * .83, floor + .14, belt, top - .34], [z0 + .06, hw * .93, floor + .06, belt, top - .23], [z0 + .2, hw * .99, floor, belt, top - .15], [z0 + .5, hw, floor, belt, top - .02], [z0 + .9, hw, floor, belt, top], [z1 - .14, hw, floor, belt, top], [z1, hw * .95, floor + .06, belt, top - .1]], rw: .84, gw: .975, screen: [z0 + .03, z0 + .24], screenFrom: 7, capFront: [5.5, 12], side: [z0 + .34, z0 + 1.3], gaps: [z0 + .26, z0 + 1.42], band: .3 });
  b.skin(from, b.k.length, 'cab', { z0, z1, y0: floor, y1: top, hw });
  const fz = sh.front.z, wy0 = belt + .03;
  for (const k of [-1, 1]) {
    const y0 = belt + .04, y1 = top - .34, a = z0 + .34, e = z0 + 1.3, at = (z, y) => [k * (skinX(sh, z, y) + .008), y, z], loop = (pts, th, color) => pts.forEach((p, i) => { const n = pts[(i + 1) % pts.length]; b.bar(at(...p), at(...n), th, color, MATTE); });
    loop([[a, y0], [a + .12, y1], [e, y1], [e, y0]], .075, '#0d0f11');
    loop([[z0 + .26, floor + .1], [z0 + .3, top - .24], [z0 + 1.4, top - .24], [z0 + 1.42, floor + .1]], .028, '#15171a');
    b.bar(at(a + .62, y0), at(a + .62, y1), .045, '#0d0f11', MATTE);
    b.box(.024, .05, hw * .62, k * (hw + .008), floor + .2, z0 + .86, '#d5dade', CHROME);
    b.loft([[z0 - .06, .045, belt + .02, belt + .66, .05], [z0 + .04, .1, belt - .02, belt + .7, .06], [z0 + .13, .075, belt + .02, belt + .66, .05]], '#1a1c1f', MATTE, k * (hw + .3));
    b.bar([k * hw, belt - .05, z0 + .2], [k * (hw + .3), belt + .04, z0 + .04], .045, TRIM, MATTE);
    b.box(.5, .27, .09, k * hw * .66, floor + .05, fz - .1, '#c3cad0', CHROME);
    b.box(.11, .12, .02, k * (hw * .66 + .17), floor + .05, fz - .165, AMBER, GLASS);
    for (let i = 0; i < 12; i++) { const u0 = i / 12 * Math.PI, u1 = (i + 1) / 12 * Math.PI, R = .64, cz = z0 + 1.16; b.bar([k * (hw + .03), .52 + Math.sin(u0) * R, cz + Math.cos(u0) * R], [k * (hw + .03), .52 + Math.sin(u1) * R, cz + Math.cos(u1) * R], .13, '#17181a', MATTE); }
    b.box(.34, .46, .035, k * (hw - .2), floor - .42, z0 + 1.86, '#0f1012', MATTE);
  }
  b.bar([-hw * .86, belt + .03, fz - .012], [hw * .86, belt + .03, fz - .012], .07, '#0d0f11', MATTE);
  b.bar([-hw * .8, top - .3, fz - .004], [hw * .8, top - .3, fz - .004], .09, '#d5dade', CHROME);
  for (const k of [-1, 1]) b.bar([k * hw * .85, belt + .03, fz - .012], [k * hw * .83, top - .3, fz - .004], .07, '#0d0f11', MATTE);
  driver(b, [belt + .06, fz - .006], [top - .34, fz - .006], -hw * .45, true); sideDriver(b, sh, z0 + .85);
  b.box(.045, top - .3 - belt, .02, 0, (top - .26 + belt) / 2, fz - .004, TRIM, MATTE);
  b.box(hw * 1.66, .05, .02, 0, belt + .01, fz - .002, TRIM, MATTE);
  for (const k of [-1, 1]) {
    const x = k * (hw + .006);
    b.box(.03, .05, .16, x, belt - .16, z0 + 1.2, STEEL, CHROME);
    b.bar([k * hw, belt + .5, z0 + .22], [k * (hw + .24), belt + .5, z0 - .02], .04, TRIM, MATTE);
    b.loft([[z0 - .09, .03, belt + .08, belt + .5, .03], [z0 - .02, .07, belt + .05, belt + .53, .04], [z0 + .04, .06, belt + .08, belt + .5, .03]], TRIM, MATTE, k * (hw + .26));
    b.box(hw * .14, .5, .9, k * (hw - .06), floor - .12, z0 + .65, TRIM, MATTE);
    for (const [y, dx] of [[floor - .28, .02], [floor - .52, .09]]) b.box(.2, .05, .46, k * (hw - dx), y, z0 + .62, '#8d9296', CHROME);
    b.bar([k * (hw + .02), belt - .2, z0 + .3], [k * (hw + .02), belt + .6, z0 + .34], .03, STEEL, CHROME);
    b.box(.13, .08, .06, k * hw * .66, top + .01, z0 + .55, AMBER, GLASS);
    if (!LOW) b.bar([k * hw * .1, wy0 + .06, fz - .008], [k * hw * .72, wy0 + .22, fz - .008], .022, DARK, MATTE);
    b.box(.09, .14, .02, k * (hw * .8), floor + .06, fz - .02, AMBER, GLASS);
  }
  b.loft([[fz - .11, hw * .88, floor - .18, floor + .12, .07], [fz - .02, hw * 1.01, floor - .22, floor + .16, .08], [z0 + .2, hw * 1.02, floor - .2, floor + .14, .08]], '#3a3d40', MATTE);
  b.box(hw * 1.3, .42, .04, 0, belt - .34, fz - .004, '#101215', MATTE);
  for (let i = 0; i < 4; i++) b.box(hw * 1.24, .022, .02, 0, belt - .5 + i * .1, fz - .03, STEEL, CHROME);
  b.box(hw * 1.5, .07, .02, 0, belt - .08, fz - .014, STEEL, CHROME);
  b.loft([[z0 - .05, hw * .9, top - .2, top - .13, .03], [z0 + .25, hw * .96, top - .17, top - .06, .04]], '#24272a', MATTE);
  dirt(b, hw + .004, floor + .02, z0 + .2, z1 - .2, cell + 3, 26);
  b.plate(fz - .12, floor - .02, .46, -1, cell);
  for (const k of [-1, 1]) b.box(.42, .2, .02, k * hw * .66, floor + .05, fz - .15, '#161c23', GLASS);
  lampPair(f, hw * .62, floor + .05, fz - .165, .24, .15, -1);
};
const rust = (b, x, y0, y1, z0, z1, seed, n) => {
  let h = seed * 977 + 13; const R = () => (h = (h * 75 + 74) % 65537) / 65537;
  for (let i = 0; i < n; i++) {
    const k = i % 2 ? 1 : -1, z = z0 + R() * (z1 - z0), X = k * x, tone = R() < .5 ? '#6e452c' : '#86603f';
    if (R() < .65) blot(b, X, y0 + .04 + R() * .1, z, .05 + R() * .14, .03 + R() * .07, tone, R);
    else { const top = y1 - .05 - R() * .2, len = .15 + R() * .5, w = .012 + R() * .025, q = [[X, top, z - w], [X, top, z + w], [X, top - len, z + w * .2], [X, top - len, z - w * .2]]; b.quad(...k < 0 ? q : q.slice().reverse(), tone, MATTE); blot(b, X + k * .001, top, z, w * 2.4, w * 1.6, tone, R); }
  }
};
const rearEnd = (b, t, z, hw, y, cell) => {
  b.box(hw * 2, .13, .1, 0, .62, z - .08, '#2b2e31', MATTE);
  for (const k of [-1, 1]) {
    b.box(.1, .42, .08, k * hw * .55, .85, z - .12, '#2b2e31', MATTE);
    b.box(.56, .62, .035, k * (hw - .34), .46, z - .3, '#101113', MATTE);
    b.box(.54, .03, .04, k * (hw - .34), .76, z - .3, STEEL, CHROME);
    b.box(.6, .28, .14, k * (hw - .34), y, z - .01, DARK, MATTE);
    for (const dy of [-.155, .155]) b.box(.62, .03, .17, k * (hw - .34), y + dy, z, STEEL, CHROME);
    b.box(.15, .2, .03, k * (hw - .4), y, z + .068, AMBER, GLASS);
    b.box(.12, .2, .03, k * (hw - .56), y, z + .068, '#e8ecef', GLASS);
    for (let i = 0; i < 4; i++) b.box(.16, .08, .012, k * (hw - .1 - i * .17), .62, z - .022, i % 2 ? '#e8e8e2' : '#c8261c', MATTE);
  }
  lampPair(t, hw - .19, y, z + .084, .24, .2, 1);
  b.plate(z - .016, y - .02, .4, 1, cell);
};
const dumpBed = (b, c, z0, z1, cell) => {
  const lo = .98, hi = 1.2, y0 = 1.28, y1 = 2.5, dark = col.set(c).multiplyScalar(.6).getStyle(), mid = col.set(c).multiplyScalar(.82).getStyle();
  const face = (a, d, e, f, color) => { b.quad(a, d, e, f, color); };
  face([-lo, y0, z0], [lo, y0, z0], [lo, y0, z1], [-lo, y0, z1], dark);
  for (const k of [-1, 1]) {
    const q = [[k * lo, y0, z0], [k * lo, y0, z1], [k * hi, y1, z1], [k * hi, y1, z0]]; face(...k < 0 ? q : q.slice().reverse(), c);
    const i = [[k * (lo - .05), y0 + .05, z0], [k * (lo - .05), y0 + .05, z1], [k * (hi - .05), y1, z1], [k * (hi - .05), y1, z0]]; face(...k < 0 ? i.slice().reverse() : i, dark);
    b.bar([k * hi, y1, z0], [k * hi, y1, z1], .13, mid); b.bar([k * lo, y0, z0], [k * lo, y0, z1], .12, dark);
    for (let z = z0 + .08; z <= z1; z += (z1 - z0 - .16) / 6) b.bar([k * (lo + .02), y0, z], [k * (hi + .02), y1, z], .09, mid);
  }
  for (const [z, top] of [[z0, y1 + .42], [z1, y1]]) {
    const q = [[-lo, y0, z], [lo, y0, z], [hi, y1, z], [-hi, y1, z]]; face(...q, c);
    b.bar([-hi, y1, z], [hi, y1, z], .13, mid); for (const k of [-1, 1]) b.bar([k * lo, y0, z], [k * hi, y1, z], .12, mid);
    if (top > y1) { b.box(hi * 2, top - y1, .08, 0, (top + y1) / 2, z, c); b.box(hi * 1.6, .05, .7, 0, top, z - .3, mid); }
  }
  b.bar([-1.1, y0 + .45, z1 + .02], [1.1, y0 + .45, z1 + .02], .08, mid);
  for (const k of [-1, 1]) { b.box(.12, .24, .12, k * (hi - .06), y1 + .04, z1 + .02, TRIM, MATTE); b.box(.18, .2, .07, k * .7, y0 + .08, z1 + .04, TRIM, MATTE); }
  b.tube(.09, .09, 1, 0, 1.75, z0 - .12, STEEL, CHROME, 9); b.tube(.13, .13, .7, 0, 1.2, z0 - .12, '#2b2e31', MATTE, 9);
  let h = cell * 331 + 7; const R = () => (h = (h * 75 + 74) % 65537) / 65537, nx = LOW ? 3 : 8, nz = LOW ? 4 : 16, P = [];
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { const u = i / nx * 2 - 1, v = j / nz, heap = Math.max(0, 1 - u * u) * Math.sin(Math.PI * Math.min(.97, Math.max(.03, v))) ** .6; P.push([u * (hi - .09) + (R() - .5) * .08, y1 - .22 + heap * (.62 + (R() - .5) * .24), z0 + .1 + v * (z1 - z0 - .2) + (R() - .5) * .1]); }
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, q = a + nx + 1, tone = () => ['#7d786f', '#8f887c', '#6c675f', '#9a9082'][R() * 4 | 0]; b.tri(P[a], P[q], P[a + 1], tone(), MATTE); b.tri(P[a + 1], P[q], P[q + 1], tone(), MATTE); }
  const tarp = ['#2f6b4a', '#2a5da8', '#4a4f55'][cell % 3];
  for (const k of [-1, 1]) { b.bar([k * (hi + .01), y1 + .07, z0], [k * (hi + .01), y1 + .07, z1], .17, tarp, MATTE); for (let z = z0 + .25, i = 0; z < z1 - .2; z += .62, i++) { const q = [[k * (hi + .075), y1 + .05, z - .26], [k * (hi + .085), y1 - .16 - (i % 3) * .05, z], [k * (hi + .075), y1 + .05, z + .26]]; b.tri(...k < 0 ? q : [q[0], q[2], q[1]], tarp, MATTE); b.bar([k * (hi + .08), y1 - .1, z], [k * (hi + .03), y1 - .36, z], .018, '#c9b48a', MATTE); } }
  for (const k of [-1, 1]) for (let z = z0 + .3, i = 0; z < z1 - .3; z += .42, i++) b.box(.03, .11, .42, k * (lo + .09), y0 + .02, z, i % 2 ? '#f2f2ec' : '#d42a1e', MATTE);
  rust(b, hi + .03, y0 + .05, y1 - .05, z0 + .1, z1 - .1, cell + 5, 12); dirt(b, lo + .09, y0, z0, z1 - .5, cell, 24);
};
const cargo = (b, c, z0, z1, y0, y1, hw, { ribs = .5, doors = true, stripe } = {}) => {
  b.box(hw * 2, y1 - y0, z1 - z0, 0, (y0 + y1) / 2, (z0 + z1) / 2, c);
  const dark = col.set(c).multiplyScalar(.72).getStyle(), rib = col.set(c).multiplyScalar(.88).getStyle();
  for (let z = z0 + ribs; z < z1 - .2; z += ribs) for (const k of [-1, 1]) b.box(.035, y1 - y0 - .14, ribs * .34, k * (hw + .012), (y0 + y1) / 2, z, rib);
  for (const y of [y0 + .05, y1 - .05]) for (const k of [-1, 1]) b.box(.06, .11, z1 - z0 + .02, k * hw, y, (z0 + z1) / 2, dark);
  for (const k of [-1, 1]) for (const z of [z0 + .05, z1 - .03]) b.box(.11, y1 - y0 + .02, .11, k * (hw - .03), (y0 + y1) / 2, z, dark);
  b.box(hw * 2, .11, .06, 0, y1 - .05, z1 + .01, dark); b.box(hw * 2, .13, .06, 0, y0 + .06, z1 + .01, dark);
  if (doors) {
    b.box(.03, y1 - y0 - .2, .02, 0, (y0 + y1) / 2, z1 + .012, DARK, MATTE);
    for (const x of [-.72, -.3, .3, .72]) { b.tube(.022, .022, y1 - y0 - .1, x * hw, (y0 + y1) / 2, z1 + .035, STEEL, CHROME, 5); b.box(.26, .045, .03, x * hw + .1, y0 + .62, z1 + .055, STEEL, CHROME); for (const y of [y0 + .12, y1 - .12]) b.box(.09, .08, .04, x * hw, y, z1 + .03, TRIM, MATTE); }
    for (const k of [-1, 1]) for (let i = 0; i < 4; i++) b.box(.07, .11, .04, k * (hw - .09), y0 + .35 + i * (y1 - y0 - .7) / 3, z1 + .02, TRIM, MATTE);
  }
  for (const k of [-1, 1]) for (let z = z0 + .35, i = 0; z < z1 - .3; z += .42, i++) b.box(.02, .14, .42, k * (hw + .045), y0 + .14, z, i % 2 ? '#f2f2ec' : '#d42a1e', MATTE);
  for (let i = 0; i < 10; i++) b.box(hw * .2, .11, .02, -hw * .9 + i * hw * .2, y0 + .15, z1 + .045, i % 2 ? '#f2f2ec' : '#d42a1e', MATTE);
  if (stripe) for (const k of [-1, 1]) b.box(.02, .34, z1 - z0 - .3, k * (hw + .034), y0 + .5, (z0 + z1) / 2, stripe);
};
const chassis = (b, z0, z1, x = .5) => { for (const k of [-1, 1]) b.box(.14, .3, z1 - z0, k * x, .95, (z0 + z1) / 2, '#26282b', MATTE); for (let z = z0 + .4; z < z1; z += 1.6) b.box(x * 2, .1, .12, 0, .92, z, '#26282b', MATTE); };
const tankBody = (b, c, z0, z1, y, r, cell) => {
  const g = new THREE.CylinderGeometry(r, r, z1 - z0, 20, 1, true).rotateX(Math.PI / 2).scale(1.04, .94, 1).translate(0, y, (z0 + z1) / 2);
  b.geo(g, c);
  for (const [z, k] of [[z0, -1], [z1, 1]]) b.geo(new THREE.SphereGeometry(r, LOW ? 8 : 20, LOW ? 2 : 5, 0, Math.PI * 2, 0, Math.PI / 2).scale(1.04, .34, .94).rotateX(k * Math.PI / 2).translate(0, y, z), c);
  for (let z = z0 + .12; z < z1; z += (z1 - z0 - .24) / 3) b.geo(new THREE.CylinderGeometry(r + .025, r + .025, .12, LOW ? 8 : 20, 1, true).rotateX(Math.PI / 2).scale(1.04, .94, 1).translate(0, y, z), '#8d9296', CHROME);
  for (const k of [-1, 1]) { b.bar([k * .18, y - r * .9, z1 + .36], [k * .18, y + r * .95, z1 + .36], .04, STEEL, CHROME); b.box(.06, .2, z1 - z0 - .6, k * (r * .8), y - r * .72, (z0 + z1) / 2, '#2b2e31', MATTE); }
  for (let i = 0; i < 8; i++) b.box(.36, .03, .03, 0, y - r * .85 + i * r * .25, z1 + .36, STEEL, CHROME);
  b.box(.7, .06, z1 - z0 - 1, 0, y + r * .96, (z0 + z1) / 2, '#555a5e', MATTE);
  for (let z = z0 + 1; z < z1 - .5; z += 2.4) b.tube(.28, .28, .14, 0, y + r, z, STEEL, CHROME, 10);
  b.box(.42, .32, .02, -.55, y - .15, z1 + r * .34 + .03, '#e8772a', MATTE);
};

const sideGuard = (b, x, z0, z1) => { for (const k of [-1, 1]) { for (const y of [.5, .68, .86]) b.bar([k * (x + .05), y, z0], [k * (x + .05), y, z1], .11, '#d5dade', CHROME); for (let z = z0; z <= z1 + .01; z += (z1 - z0) / 2) b.box(.06, .52, .08, k * (x - .04), .74, z, '#2b2e31', MATTE); } };
const rigid = load => (c, cell) => {
  const b = new Body(), t = new Body(), f = new Body(), wheels = [...wheelSet([-3.1], 1.02, .5, .32), ...duals([1.9, 3.15], 1.05, .5)];
  axles(b, [-3.1, 1.9, 3.15], 1, .5); sideGuard(b, 1.14, -2.2, 1.1);
  cab(b, f, c, -4.26, -2.3, 1.12, 3.05, .95, cell);
  chassis(b, -3.9, 4.1);
  arches(b, wheelSet([-3.1], 1.0, .5, .3), 1.12);
  if (load === 'tank') tankBody(b, '#d5d9dc', -1.75, 3.6, 2.3, 1.08, cell);
  else if (load === 'flat') {
    b.box(2.44, .12, 6.1, 0, 1.3, 1.05, '#4a4d50', MATTE); b.box(2.46, .08, 6.12, 0, 1.22, 1.05, c);
    b.box(2.4, .9, .1, 0, 1.8, -1.98, c); for (const k of [-1, 1]) for (let z = -1.3; z < 4; z += 1.3) b.box(.07, .3, .09, k * 1.19, 1.5, z, STEEL, CHROME);
    if (cell % 2) for (const z of [-.7, 1.2, 3.1]) { b.tube(.62, .62, 1.5, 0, 1.98, z, '#8f979e', CHROME, 16, 0, Math.PI / 2); b.tube(.24, .24, 1.52, 0, 1.98, z, '#22252a', MATTE, 12, 0, Math.PI / 2); for (const k of [-1, 1]) { b.box(.06, 1.3, .1, k * .8, 1.98, z, '#d98a1c', MATTE); b.box(1.7, .06, .1, 0, 2.63, z, '#d98a1c', MATTE); b.box(.16, .2, .5, k * .5, 1.45, z, '#6b5138', MATTE); } }
    else { for (let y = 0; y < 3; y++) for (let x = 0; x < 4 - (y === 2 ? 1 : 0); x++) b.tube(.27, .27, 5.4, (x - 1.5 + (y === 2 ? .5 : 0)) * .56, 1.64 + y * .48, 1.15, ['#a97c50', '#96693f', '#b58a5c'][(x + y) % 3], MATTE, 9, Math.PI / 2); for (const z of [-.9, 1.15, 3.2]) { b.box(2.34, .05, .08, 0, 2.62, z, '#d98a1c', MATTE); for (const k of [-1, 1]) b.box(.05, 1.25, .08, k * 1.15, 1.98, z, '#d98a1c', MATTE); } }
  }
  else if (load === 'dump') dumpBed(b, ['#d98a1c', '#2a5d9e', '#b23a2a', '#8c9094'][cell % 4], -1.95, 4.1, cell);
  else { cargo(b, '#dfe1dc', -2.05, 4.12, 1.22, 3.55, 1.19, { ribs: .62, stripe: c }); rust(b, 1.236, 1.24, 3.5, -2, 3.9, cell, 14); }
  b.box(.5, .42, 1.1, -.86, .72, -.9, '#6d7277', CHROME); b.tube(.3, .3, 1.2, .84, .74, -.8, STEEL, CHROME, 12, Math.PI / 2);
  rearEnd(b, t, 4.28, 1.18, .9, cell);
  return { body: b.done(), tail: t.done(), head: f.done(), wheels, blink: { x: .9, y: .9, zr: 4.385, xf: .9, yf: 1.0, zf: -4.5 }, shadow: [2.9, 9.2] };
};
const semi = tank => (c, cell) => {
  const b = new Body(), t = new Body(), f = new Body(), wheels = [...wheelSet([-6.35], 1.06, .52, .34), ...duals([-4.4, -3.2], 1.09, .52), ...duals([4.3, 5.45, 6.6], 1.09, .52)];
  axles(b, [-6.35, -4.4, -3.2, 4.3, 5.45, 6.6], 1.02, .52); sideGuard(b, 1.16, -2.0, 3.4); dirt(b, 1.235, 1.34, -4.4, 7, cell + 11, 40);
  const head = ['#e8e7e1', '#c43a2c', '#2459a6', '#e8e7e1', '#3a3f45'][cell % 5];
  cab(b, f, head, -7.42, -5.2, 1.18, 3.3, 1.02, cell);
  b.box(2.2, .5, .5, 0, 3.4, -5.75, head, PAINT, -.35);
  chassis(b, -6.9, 7.2, .52);
  for (const z of [-4.4, -3.2]) for (const k of [-1, 1]) b.box(.62, .07, 1.0, k * .94, 1.12, z, '#1b1c1e', MATTE);
  for (const k of [-1, 1]) { b.box(.62, .5, .03, k * .92, .55, -2.45, '#101113', MATTE); b.bar([k * .95, .78, -2], [k * .95, .78, 3.4], .08, STEEL, CHROME); b.bar([k * .95, .52, -2], [k * .95, .52, 3.4], .08, STEEL, CHROME); b.box(.12, 1.0, .12, k * .8, .55, -1.9, '#2b2e31', MATTE); }
  b.tube(.32, .32, 1.3, -.88, .86, -5.0, STEEL, CHROME, 12, Math.PI / 2);
  if (tank) tankBody(b, '#cfd4d8', -3.9, 6.9, 2.55, 1.16, cell);
  else { cargo(b, c, -4.5, 7.3, 1.32, 3.92, 1.22, { ribs: .3 }); rust(b, 1.262, 1.34, 3.86, -4.4, 7.1, cell * 3, 34); }
  rearEnd(b, t, 7.46, 1.22, 1.05, cell);
  return { body: b.done(), tail: t.done(), head: f.done(), wheels, blink: { x: .94, y: 1.05, zr: 7.565, xf: .95, yf: 1.07, zf: -7.66 }, shadow: [3, 15.6] };
};

const bus = coach => (c, cell) => {
  const b = new Body(), t = new Body(), f = new Body(), hw = 1.22, floor = coach ? .48 : .38, top = coach ? 3.42 : 3.14, w0 = coach ? 1.9 : 1.38, w1 = coach ? 2.98 : 2.6, roofC = '#e9e7e0';
  const wheels = [...wheelSet([-3.9], 1.04, .5, .34), ...wheelSet(coach ? [2.9, 4.05] : [3.5], .96, .5, .56)];
  const base = coach ? c : c;
  const round = (rows, z0, z1) => [[z0, .83, 0], [z0 + .08, .925, 0], [z0 + .2, .975, 1], [z0 + .38, 1, 1], [z1 - .38, 1, 1], [z1 - .2, .975, 1], [z1 - .08, .925, 0], [z1, .84, 0]].filter((r, i) => !LOW || [0, 3, 4, 7].includes(i)).map(([z, k, full]) => [z, hw * k, ...rows(full)]);
  b.loft(round(full => [floor + (full ? 0 : .08), w1 + (full ? .1 : 0), .24], -5.99, 5.97), base);
  b.loft(round(full => [w1, top - (full ? 0 : .16), full ? .3 : .24], -5.93, 5.93).map(([z, w, ...q]) => [z, w * .985, ...q]), coach ? roofC : c);
  const panel = { z0: -5.99, z1: 5.97, y0: floor, y1: top, hw };
  b.skin(0, b.k.length, coach ? 'coach' : 'bus', panel);
  b.box(1.9, .24, coach ? 4.2 : 6, 0, top + .1, 1.2, '#d0d2ce', MATTE);
  for (const k of [-1, 1]) {
    const x = k * (hw + .012), band = (za, zb, ya, yb, color, surf) => { const q = [[x, ya, za], [x, ya, zb], [x, yb, zb], [x, yb, za]]; b.quad(...k < 0 ? q : q.slice().reverse(), color, surf); };
    const glass = b.k.length; band(-5.6, 5.4, w0, w1 - .02, SIDE, GLASS); b.skin(glass, b.k.length, coach ? 'coach' : 'bus', panel);
    const lit = [[x + k * .004, w1 - .1, -5.45], [x + k * .004, w1 - .1, 5.25], [x + k * .004, w1 - .07, 5.25], [x + k * .004, w1 - .07, -5.45]]; if (!LOW) f.quad(...k < 0 ? lit : lit.slice().reverse(), '#ffd39a');
    if (!LOW) for (const z of [-5.2, -1.8, 1.8, 5.2]) f.box(.02, .05, .12, k * (hw + .03), floor + .34, z, '#ff9a2e');
    for (let z = -4.3; z < 5.2; z += coach ? 1.7 : 1.35) b.bar([x, w0, z], [x, w1 - .02, z + (coach ? .28 : 0)], .075, DARK, MATTE);
    b.bar([x, w0, -5.6], [x, w0, 5.4], .11, '#0d0f11', MATTE);
    b.bar([x, w1 - .02, -5.6], [x, w1 - .02, 5.4], .1, '#0d0f11', MATTE);
    b.bar([x, w1 - .3, -5.6], [x, w1 - .3, 5.4], .03, '#c9d0d5', CHROME);
    for (let z = -5.6; z < 5.2; z += coach ? 1.7 : 1.35) b.bar([x + k * .004, w0, z], [x + k * .004, w1 - .02, z], .05, '#c9d0d5', CHROME);
    b.box(.02, .22, 11.4, k * (hw + .006), floor + .18, 0, '#4a4f55', MATTE);
    for (let z = -5; z < 5.4; z += 2.1) b.box(.03, .07, .14, k * (hw + .02), floor + .36, z, AMBER, GLASS);
    for (const [, r, z] of wheels.filter(w => w[0] * k > 0)) b.box(.05, .42, .05, k * (hw - .12), r - .14, z + r + .14, '#0f1012', MATTE);
    b.bar([k * hw, w1 + .12, -5.75], [k * (hw + .34), w1 - .05, -6.32], .07, TRIM, MATTE); b.loft([[-6.42, .06, w1 - .66, w1 - .02, .06], [-6.32, .11, w1 - .7, w1 + .02, .07], [-6.24, .08, w1 - .66, w1 - .02, .06]], '#15171a', MATTE, k * (hw + .34));
    b.box(.016, .12, 11.2, k * (hw + .008), w0 - .22, 0, roofC, MATTE);
    if (coach) { for (let z = -2.6; z < 2.4; z += 1.25) { sideLine(b, hw, .7, 1.55, z, z); b.box(.02, .04, .2, k * (hw + .012), 1.42, z + .6, STEEL, CHROME); } b.bar([x, 1.05, -5.4], [x, 1.62, 5.5], .11, '#e8c34a', MATTE); }
    b.bar([k * hw, w1 + .05, -5.7], [k * (hw + .2), w1 - .2, -6.2], .05, TRIM, MATTE); b.box(.14, .38, .12, k * (hw + .22), w1 - .42, -6.2, TRIM, MATTE);
  }
  for (const z of [-4.95, coach ? -4.95 : -.2]) for (const dz of [-.45, 0, .45]) b.bar([hw + .016, floor + .1, z + dz], [hw + .016, w1 - .05, z + dz], .03, dz ? DARK : SEAM, MATTE);
  arches(b, wheels, hw);
  const fz = -6.045;
  b.quad([.99, coach ? 1.35 : 1.22, fz], [-.99, coach ? 1.35 : 1.22, fz], [-.95, w1 - .08, fz + .045], [.95, w1 - .08, fz + .045], PANE, GLASS);
  driver(b, [coach ? 1.35 : 1.22, fz], [w1 - .08, fz + .045], -.62, true);
  b.box(.04, w1 - 1.4, .02, 0, (w1 + 1.3) / 2, fz + .02, TRIM, MATTE);
  b.box(1.5, .24, .04, 0, w1 + .12, -5.93, DARK, MATTE); b.box(1.1, .07, .02, 0, w1 + .12, -5.955, '#e8a02a', MATTE);
  b.loft([[-6.03, .92, floor - .02, floor + .3, .1], [-5.9, 1.12, floor - .04, floor + .32, .1], [-5.66, 1.23, floor - .04, floor + .3, .1]], TRIM, MATTE);
  b.plate(-6.012, floor + .18, .46, -1, cell);
  lampPair(f, .72, floor + .52, -6.07, .46, .22, -1, .04);
  housing(b, .72, floor + .52, -6.045, .48, .24, -1);
  b.box(.9, .2, .03, 0, floor + .52, -6.0, DARK, MATTE); for (let i = 0; i < 3; i++) b.box(.86, .014, .02, 0, floor + .46 + i * .06, -6.02, STEEL, CHROME);
  b.box(1.96, .05, .02, 0, (coach ? 1.3 : 1.17), -6.04, STEEL, CHROME);
  for (const k of [-1, 1]) { b.bar([k * .1, (coach ? 1.4 : 1.27), -6.07], [k * .85, (coach ? 1.7 : 1.55), -6.06], .025, DARK, MATTE); b.box(.12, .1, .02, k * .84, floor + .14, -6.035, AMBER, GLASS); }
  const rz = 5.975;
  b.box(1.96, .56, .03, 0, w1 - .42, rz, DARK, MATTE);
  b.quad([-.92, w1 - .66, rz + .02], [.92, w1 - .66, rz + .02], [.9, w1 - .18, rz + .02], [-.9, w1 - .18, rz + .02], PANE, GLASS);
  b.box(1.3, .17, .03, 0, w1 + .06, rz, DARK, MATTE); b.box(.5, .06, .012, 0, w1 + .06, rz + .024, '#e8a02a', MATTE);
  if (coach) b.box(1.7, .07, .34, 0, top - .04, 5.86, c);
  b.box(2.02, .86, .02, 0, floor + .86, rz + .006, col.set(base).multiplyScalar(.82).getStyle());
  b.box(1.42, .62, .02, 0, floor + .86, rz + .018, DARK, MATTE);
  for (let i = 0; i < 8; i++) b.box(1.36, .028, .03, 0, floor + .6 + i * .075, rz + .026, '#6d7277', CHROME);
  b.bar([0, floor + .5, rz + .034], [0, floor + 1.22, rz + .034], .02, SEAM, MATTE);
  for (const k of [-1, 1]) {
    b.box(.3, .92, .1, k * .88, floor + .86, rz + .03, '#c3cad0', CHROME);
    b.box(.23, .84, .06, k * .88, floor + .86, rz + .062, DARK, MATTE);
    b.box(.16, .2, .02, k * .88, floor + .84, rz + .096, AMBER, GLASS);
    b.box(.16, .14, .02, k * .88, floor + .55, rz + .096, '#e8ecef', GLASS);
    b.box(.14, .05, .02, k * .7, top - .3, rz - .02, '#c8261c', MATTE);
  }
  lampPair(t, .88, floor + 1.12, rz + .1, .18, .28, 1);
  for (let i = 0; i < 12; i++) b.box(.16, .1, .02, -.9 + i * .165, floor + .22, rz + .06, i % 2 ? '#f2f2ec' : '#d42a1e', MATTE);
  b.loft([[5.66, 1.23, floor - .04, floor + .3, .1], [5.9, 1.12, floor - .04, floor + .32, .1], [6.03, .92, floor - .02, floor + .3, .1]], TRIM, MATTE);
  b.plate(rz + .046, floor + .18, .46, 1, cell);
  b.tube(.075, .075, .2, -.8, floor - .02, rz - .1, '#3a3d40', CHROME, 8, Math.PI / 2);
  return { body: b.done(), tail: t.done(), head: f.done(), wheels, blink: { x: .88, y: floor + .95, zr: rz + .125, xf: .9, yf: floor + .52, zf: -6.09 }, shadow: [3.1, 12.8] };
};

export const two = (kind, shirt, helmet, paintC, empty) => {
  const b = new Body(), bike = kind === 'bicycle', r = bike ? .34 : kind === 'motor' ? .31 : .24, z = bike ? .53 : .66, skin = '#c9956f', pants = bike ? '#17191d' : '#343b4a';
  const ball = (rx, ry, rz, x, y, zz, color, surf = MATTE) => b.geo(new THREE.SphereGeometry(1, 9, 7).scale(rx, ry, rz).translate(x, y, zz), color, surf);
  const limb = (p, q, w, color) => b.bar(p, q, w, color, MATTE);
  let hip, sh, hand, foot;
  if (bike) {
    for (const [p, q] of [[[0, .34, .53], [0, .3, .06]], [[0, .3, .06], [0, .82, .18]], [[0, .82, .18], [0, .34, .53]], [[0, .3, .06], [0, .78, -.34]], [[0, .82, .18], [0, .8, -.34]], [[0, .9, -.37], [0, .34, -.53]]]) b.bar(p, q, .035, paintC);
    for (const zz of [-.53, .53]) { b.geo(new THREE.TorusGeometry(.32, .022, 5, 20).rotateY(Math.PI / 2).translate(0, .34, zz), '#141517', MATTE); for (let i = 0; i < 4; i++) b.box(.008, .62, .008, 0, .34, zz, STEEL, CHROME, i * Math.PI / 4); }
    b.box(.1, .04, .26, 0, .93, .2, DARK, MATTE); b.box(.44, .035, .04, 0, .97, -.4, DARK, MATTE);
    hip = [0, .99, .17]; sh = [0, 1.36, -.14]; hand = [.19, .98, -.4]; foot = [.12, .3, .06];
  } else {
    const moto = kind === 'motor';
    if (moto) { b.loft([[-.34, .1, .55, .82, .06], [-.1, .19, .5, .95, .08], [.18, .15, .5, .84, .06]], paintC); b.loft([[.14, .12, .6, .8, .05], [.66, .1, .66, .86, .05], [.92, .06, .74, .88, .03]], paintC); b.box(.22, .26, .4, 0, .42, -.05, '#4a4e53', CHROME); b.tube(.05, .06, .66, .17, .36, .55, '#9aa0a5', CHROME, 8, Math.PI / 2); }
    else { b.loft([[.08, .14, .38, .72, .08], [.3, .2, .34, .8, .1], [.78, .19, .42, .82, .1], [.93, .12, .54, .76, .06]], paintC); b.box(.3, .07, .42, 0, .34, -.12, TRIM, MATTE); b.loft([[-.56, .13, .42, .78, .07], [-.46, .2, .34, 1.02, .1], [-.32, .17, .34, .96, .08]], paintC); b.tube(.04, .05, .4, .14, .28, .62, '#70757a', CHROME, 7, Math.PI / 2); }
    b.box(.24, .08, .56, 0, moto ? .9 : .84, .34, DARK, MATTE);
    for (const k of [-1, 1]) b.bar([k * .05, r, -z], [k * .05, .96, -.44], .045, '#8d9296', CHROME);
    b.box(.62, .04, .05, 0, 1.07, -.4, DARK, MATTE);
    for (const k of [-1, 1]) { b.bar([k * .22, 1.08, -.4], [k * .34, 1.24, -.42], .02, '#77797c', CHROME); ball(.055, .04, .02, k * .35, 1.26, -.42, '#4a5660', CHROME); }
    b.box(.18, .1, .05, 0, 1.0, -.5, '#eef0e0', GLASS);
    b.plate(z + .24, moto ? .66 : .56, .2, 1, kind === 'motor' ? 5 : 2);
    b.box(.06, .05, .28, 0, moto ? .74 : .66, z + .1, TRIM, MATTE);
    if (kind === 'scooter') { b.box(.34, .28, .3, 0, .96, .72, '#2b2e31', MATTE); }
    hip = [0, moto ? 1.0 : .95, .22]; sh = [0, 1.44, moto ? -.04 : .1]; hand = [.27, 1.08, -.38]; foot = [.15, .38, moto ? .02 : -.18];
  }
  if (empty) return { body: b.done(), wheels: bike ? [] : [[0, r, -z, .13], [0, r, z, .15]] };
  const mid = [0, (hip[1] + sh[1]) / 2, (hip[2] + sh[2]) / 2], lean = Math.atan2(sh[2] - hip[2], sh[1] - hip[1]);
  b.geo(new THREE.CylinderGeometry(.19, .14, Math.hypot(sh[1] - hip[1], sh[2] - hip[2]), 9).scale(1, 1, .68).rotateX(lean).translate(...mid), shirt, MATTE);
  ball(.2, .1, .12, sh[0], sh[1] - .03, sh[2], shirt); ball(.15, .1, .13, hip[0], hip[1], hip[2], pants);
  for (const k of [-1, 1]) {
    const s = [k * .2, sh[1] - .03, sh[2]], h = [k * hand[0], hand[1], hand[2]], el = [(s[0] + h[0]) / 2 + k * .07, (s[1] + h[1]) / 2 - .03, (s[2] + h[2]) / 2 + .04];
    limb(s, el, .085, shirt); limb(el, h, .062, bike ? skin : shirt); ball(.04, .04, .05, ...h, bike ? skin : '#2a2c30');
    const hp = [k * .1, hip[1], hip[2]], f = [k * foot[0], foot[1], foot[2]], knee = [k * .15, bike ? .66 : hip[1] - .1, bike ? -.1 : hip[2] - .42];
    limb(hp, knee, .13, pants); limb(knee, f, .09, bike ? skin : pants); b.box(.1, .07, .22, f[0], f[1] - .02, f[2] - .04, '#222428', MATTE);
  }
  const head = [0, sh[1] + .18, sh[2] - .05];
  limb([0, sh[1] - .02, sh[2]], head, .09, skin);
  ball(.095, .11, .1, ...head, skin);
  if (bike) ball(.125, .085, .15, 0, head[1] + .07, head[2] + .01, helmet, PAINT);
  else { ball(.15, .14, .16, 0, head[1] + .035, head[2] + .015, helmet, PAINT); b.box(.2, .075, .04, 0, head[1] + .02, head[2] - .135, '#27313c', GLASS); }
  const tl = new Body(); tl.box(.11, .07, .04, 0, bike ? .9 : kind === 'motor' ? .8 : .72, bike ? .34 : z + .2, '#ffffff');
  return { body: b.done(), tail: tl.done(), wheels: bike ? [] : [[0, r, -z, .13], [0, r, z, .15]], shadow: [.7, bike ? 1.8 : 2] };
};

export const low = (kind, c, cell) => { LOW = true; try { return BUILD[kind](c, cell).body; } finally { LOW = false; } };
const parks = new Map();
export const parked = (kind, c) => { const key = kind + c; let g = parks.get(key); if (g) return g; LOW = true; let q; try { q = BUILD[kind](c, 0); } finally { LOW = false; } const wheel = wheelGeo(); g = mergeGeometries([q.body, ...q.wheels.map(([x, r, z, w]) => wheel.clone().scale(w, r, r).translate(x, r, z))]); parks.set(key, g); return g; };
export const PARKED = ['#e9ebea', '#aeb4b8', '#8d1f22', '#27466b', '#7d858b', '#3d5a4a', '#c7c2b4'];
export const BUILD = { sedan: car(SEDAN), taxi: car({ ...SEDAN, taxi: true }), hatch: car(HATCH), suv: car(SUV), mpv: car(MPV), van: car(VAN), pickup, box: rigid('box'), tank: rigid('tank'), flat: rigid('flat'), dump: rigid('dump'), container: semi(false), tanker: semi(true), bus: bus(false), coach: bus(true) };

const extent = d => ({ z0: d.keys[0][0] - .12, z1: d.keys[d.keys.length - 1][0] + .12, y1: Math.max(...d.keys.map(k => k[4])) + .12, hw: d.hw + .03 });
const ink = a => `rgba(8,10,12,${a})`, shine = a => `rgba(225,238,248,${a})`, mud = a => `rgba(126,112,92,${a})`;
const inRect = (x, rx, ry, rw, rh, a0, a1, b0, b1, draw) => {
  x.save(); x.beginPath(); x.rect(rx, ry, rw, rh); x.clip();
  x.translate(rx, ry + rh); x.scale(rw / (a1 - a0), -rh / (b1 - b0)); x.translate(-a0, -b0); draw(); x.restore();
};
const path = (x, pts) => { x.beginPath(); pts.forEach(([a, b], i) => i ? x.lineTo(a, b) : x.moveTo(a, b)); };
const fill = (x, pts, color) => { path(x, pts); x.closePath(); x.fillStyle = color; x.fill(); };
const line = (x, pts, width, color) => { path(x, pts); x.lineWidth = width; x.strokeStyle = color; x.lineJoin = x.lineCap = 'round'; x.stroke(); };
const dot = (x, a, b, r, color) => { x.beginPath(); x.arc(a, b, r, 0, 6.2832); x.fillStyle = color; x.fill(); };
const speck = seed => { let h = seed * 577 + 31; return () => (h = (h * 75 + 74) % 65537) / 65537; };
const carDecal = (x, d, i) => {
  const [ox, oy] = slotAt(i), { z0, z1, y1, hw } = extent(d), r = d.r, R = r + .055, zf = d.keys[0][0], zr = d.keys[d.keys.length - 1][0];
  const at = (z, k) => smooth(d.keys, z, k), belt = z => at(z, 3), top = z => Math.max(at(z, 4), belt(z) + .012), rand = speck(i + 3);
  const range = (a, b, n = 24) => Array.from({ length: n + 1 }, (_, k) => a + (b - a) * k / n);
  inRect(x, ox, oy, 768, 256, z0, z1, .1, y1, () => {
    const [s0, s1] = d.side, low = z => belt(z) + .035, high = z => Math.max(low(z), belt(z) + (top(z) - belt(z)) * .84);
    const g = x.createLinearGradient(0, .22, 0, .62); g.addColorStop(0, ink(.5)); g.addColorStop(1, ink(0)); x.fillStyle = g; x.fillRect(zf, .1, zr - zf, .55);
    const tall = d.name === 'mpv' || d.name === 'van', front = tall ? Math.max(s0 + .14, d.screen[1] + .06) : s0 + .14, win = [...range(s0, s1).map(z => [z, low(z)]), ...range(s1 - .14, front).map(z => [z, high(z)])];
    line(x, [...win, win[0]], .075, ink(.92));
    x.save(); path(x, win); x.closePath(); x.clip();
    const mid = d.pillars[0];
    for (const z of [mid - .12, mid + .78]) { const b = belt(z); fill(x, [[z - .11, b], [z + .14, b], [z + .2, b + .3], [z + .06, b + .34]], 'rgba(104,108,114,.75)'); dot(x, z + .13, b + .39, .075, 'rgba(104,108,114,.75)'); }
    const zd = mid - .62, bd = belt(zd); fill(x, [[zd - .12, bd], [zd + .2, bd], [zd + .14, bd + .22], [zd - .02, bd + .2]], 'rgba(92,80,76,.9)'); dot(x, zd + .04, bd + .3, .085, 'rgba(150,118,100,.9)'); line(x, [[zd - .42, bd + .06], [zd - .3, bd + .17]], .035, ink(.75));
    for (const [z, w] of [[s0 + .35, .16], [s0 + .66, .05], [mid + .45, .2]]) fill(x, [[z, .5], [z + w, .5], [z + w + .55, 2.2], [z + .55, 2.2]], shine(.22));
    x.restore();
    line(x, range(s0, s1).map(z => [z, low(z) - .03]), .022, 'rgba(196,204,210,.95)');
    for (const z of d.pillars) line(x, [[z, low(z)], [z + .02, high(z)]], .09, ink(.95));
    if (!tall) line(x, [[s0 + .2, low(s0 + .2)], [s0 + .34, high(s0 + .34) - .02]], .03, ink(.85));
    const doors = d.gaps;
    doors.forEach((z, k) => line(x, [[z + (k ? 0 : .12), belt(z)], [z, belt(z) - .2], [z + (k === doors.length - 1 ? -.14 : .02), .36]], .016, ink(.85)));
    line(x, [[doors[0] + .02, .37], [doors[doors.length - 1] - .14, .37]], .016, ink(.8));
    for (const z of d.handles) { const y = belt(z) - .13; x.fillStyle = ink(.7); x.fillRect(z - .11, y - .035, .22, .065); x.fillStyle = 'rgba(205,212,218,.95)'; x.fillRect(z - .09, y - .008, .18, .028); }
    line(x, range(zf + .3, zr - .3).map(z => [z, belt(z) - .085]), .018, shine(.2));
    line(x, range(zf + .3, zr - .3).map(z => [z, belt(z) - .108]), .02, ink(.28));
    line(x, [[doors[0], .52], [doors[doors.length - 1] - .1, .54]], .03, ink(.22));
    line(x, [[doors[0], .49], [doors[doors.length - 1] - .1, .51]], .016, shine(.14));
    x.fillStyle = ink(.9); x.fillRect(d.axles[0] + R, .1, d.axles[1] - d.axles[0] - 2 * R, d.clad ? .29 : .18);
    for (const za of d.axles) { x.beginPath(); x.arc(za, r, R + (d.clad ? .045 : .022), 0, Math.PI); x.lineWidth = d.clad ? .1 : .045; x.strokeStyle = ink(.92); x.stroke(); x.beginPath(); x.arc(za, r, R + (d.clad ? .11 : .06), 0, Math.PI); x.lineWidth = .016; x.strokeStyle = shine(.12); x.stroke(); }
    if (d.clad) { x.fillStyle = ink(.9); x.fillRect(zf, .1, d.axles[0] - R - zf, .34); x.fillRect(d.axles[1] + R, .1, zr - d.axles[1] - R, .36); }
    const fy = belt(zf + .2), ry = belt(zr - .2);
    if (!d.face) { fill(x, [[zf - .1, fy - .13], [zf + .2, fy - .12], [zf + .46, fy - .015], [zf - .1, fy - .02]], '#1b242d'); line(x, [[zf, fy - .045], [zf + .34, fy - .035]], .022, '#dfe8ee'); }
    fill(x, [[zr + .1, ry - .2], [zr - .16, ry - .18], [zr - .42, ry - .035], [zr + .1, ry - .03]], '#8c1512'); line(x, [[zr - .32, ry - .07], [zr, ry - .08]], .025, '#e2483a');
    line(x, [[zf, .5], [d.axles[0] - R - .03, .52]], .018, ink(.6)); line(x, [[d.axles[1] + R + .03, .55], [zr, .56]], .018, ink(.6));
    for (let k = 0; k < 900; k++) { const near = rand() < .6, za = d.axles[rand() * 2 | 0], z = near ? za + (rand() - .25) * 1.1 : zf + rand() * (zr - zf), y = .24 + rand() ** 2.2 * (near ? .42 : .2); dot(x, z, y, .006 + rand() * .022, mud(.1 + rand() * .2)); }
  });
  const nose = at(zf, 3), tail = at(zr, 3), w0 = at(zf + .1, 1), w1 = at(zr - .1, 1), foot = at(zf, 2), heel = at(zr, 2);
  inRect(x, ox + 768, oy, 256, 192, -hw, hw, .1, y1, () => {
    const g = x.createLinearGradient(0, foot, 0, foot + .2); g.addColorStop(0, ink(.55)); g.addColorStop(1, ink(0)); x.fillStyle = g; x.fillRect(-hw, .1, 2 * hw, foot + .1);
    line(x, [[-w0 * 1.1, nose + .01], [-w0 * .5, nose - .012], [w0 * .5, nose - .012], [w0 * 1.1, nose + .01]], .014, ink(.7));
    const gy = nose - .085;
    if (d.face) return;
    fill(x, [[-w0 * .47, gy + .05], [w0 * .47, gy + .05], [w0 * .34, gy - .09], [-w0 * .34, gy - .09]], '#0c0f12');
    for (let k = 0; k < 4; k++) line(x, [[-w0 * (.43 - k * .03), gy + .025 - k * .032], [w0 * (.43 - k * .03), gy + .025 - k * .032]], .008, '#8d969d');
    line(x, [[-w0 * .48, gy + .058], [w0 * .48, gy + .058]], .016, '#c9d0d5');
    for (const k of [-1, 1]) {
      fill(x, [[k * w0 * .52, nose - .025], [k * hw, nose - .005], [k * hw, nose - .12], [k * w0 * .66, nose - .14]], '#1b242d');
      dot(x, k * w0 * .74, nose - .085, .038, '#cfd9e2'); dot(x, k * w0 * .74, nose - .085, .017, '#56646f'); dot(x, k * w0 * .95, nose - .075, .03, '#aab7c2');
      
      fill(x, [[k * w0 * .6, foot + .17], [k * w0 * 1.02, foot + .19], [k * w0 * .96, foot + .07], [k * w0 * .68, foot + .07]], '#0f1215'); dot(x, k * w0 * .82, foot + .125, .028, '#9fb0bd');
    }
    fill(x, [[-w0 * .5, foot + .1], [w0 * .5, foot + .1], [w0 * .42, foot + .005], [-w0 * .42, foot + .005]], '#0c0f12');
    line(x, [[-w0, foot + .22], [-w0 * .55, foot + .2], [w0 * .55, foot + .2], [w0, foot + .22]], .012, ink(.45));
    x.fillStyle = ink(.85); x.fillRect(-.19, foot + .065, .38, .15);
    for (let k = 0; k < 160; k++) dot(x, (rand() - .5) * 2 * w0, foot + rand() ** 2 * .22, .005 + rand() * .016, mud(.12 + rand() * .2));
  });
  inRect(x, ox + 768, oy + 192, 256, 192, -hw, hw, .1, y1, () => {
    const py = d.plateY ?? tail - .17;
    x.fillStyle = ink(.92); x.fillRect(-hw, .1, 2 * hw, heel + .09);
    line(x, [[-w1 * 1.05, tail - .005], [w1 * 1.05, tail - .005]], .014, ink(.75));
    line(x, [[-w1 * .5, tail], [-w1 * .5, py - .13], [w1 * .5, py - .13], [w1 * .5, tail]], .012, ink(.7));
    x.fillStyle = ink(.45); x.fillRect(-.23, py - .1, .46, .2);
    line(x, [[-w1 * .34, py + .12], [w1 * .34, py + .12]], .024, '#c9d0d5');
    for (const k of [-1, 1]) {
      fill(x, [[k * w1 * .52, tail - .04], [k * hw, tail - .025], [k * hw, tail - .2], [k * w1 * .6, tail - .18]], '#5e0c0b');
      line(x, [[k * w1 * .58, tail - .065], [k * hw, tail - .055]], .022, '#d93a2d');
      x.fillStyle = '#dbe2e6'; x.fillRect(k * w1 * .66 - .05, tail - .175, .1, .04);
      x.fillStyle = '#b01c14'; x.fillRect(k * w1 * .76 - .07, heel + .11, .14, .035);
    }
    line(x, [[-w1, heel + .2], [w1, heel + .2]], .014, ink(.6));
    for (let k = 0; k < 260; k++) dot(x, (rand() - .5) * 2 * w1, heel + rand() ** 1.8 * .4, .005 + rand() * .018, mud(.1 + rand() * .2));
  });
  inRect(x, ox, oy + 256, 768, 128, z0, z1, hw, -hw, () => {
    const [c0, c1] = d.screen, [r0, r1] = d.back, w = z => at(z, 1) * (d.gw ?? .895), rw = z => at(z, 1) * d.rw;
    for (const k of [-1, 1]) {
      line(x, range(zf + .08, c0 - .1, 10).map(z => [z, k * at(z, 1) * .6]), .02, ink(.55));
      line(x, range(zf + .12, c0 - .14, 10).map(z => [z, k * at(z, 1) * .34]), .03, shine(.09));
      if (d.name !== 'mpv' && d.name !== 'van') line(x, [[c0, k * w(c0) * .96], [c1, k * rw(c1) * .98]], .075, ink(.9));
      line(x, [[r0, k * rw(r0) * .98], [r1, k * w(r1) * .9]], .09, ink(.85));
    }
    fill(x, [[c0 - .13, -w(c0)], [c0 + .03, -w(c0) * .98], [c0 + .03, w(c0) * .98], [c0 - .13, w(c0)]], ink(.88));
    line(x, [[c0 + .05, -w(c0) * .92], [c0 + .14, -.06]], .022, ink(.9)); line(x, [[c0 + .05, .02], [c0 + .12, w(c0) * .72]], .022, ink(.9));
    line(x, [[c1 + .02, -rw(c1)], [c1 + .02, rw(c1)]], .05, ink(.85));
    line(x, [[r0, -rw(r0)], [r0, rw(r0)]], .045, ink(.8)); line(x, [[r1 + .02, -w(r1) * .9], [r1 + .02, w(r1) * .9]], .05, ink(.8));
    const za = c0 + (c1 - c0) * .72;
    for (const s of [-.36, .36]) { dot(x, za, s, .11, ink(s < 0 ? .5 : .3)); x.fillStyle = ink(s < 0 ? .45 : .28); x.fillRect(za - .05, s - .2, .1, .4); }
    fill(x, [[c0 + .1, -.3], [c0 + .2, -.55], [c1, -.1], [c1 - .1, .2]], shine(.14));
  });
};
const cabDecal = x => {
  const [ox, oy] = slotAt(SLOT.indexOf('cab')), rand = speck(17);
  inRect(x, ox, oy, 768, 256, 0, 1, 0, 1, () => {
    const g = x.createLinearGradient(0, 0, 0, .25); g.addColorStop(0, ink(.55)); g.addColorStop(1, ink(0)); x.fillStyle = g; x.fillRect(0, 0, 1, .25);
    const door = [[.16, .08], [.15, .86], [.21, .91], [.6, .91], [.62, .86], [.62, .08]];
    line(x, [...door, door[0]], .007, ink(.8));
    const win = [[.19, .5], [.2, .83], [.57, .83], [.59, .5]]; line(x, [...win, win[0]], .016, ink(.92));
    line(x, [[.2, .47], [.58, .47]], .008, shine(.25));
    x.fillStyle = ink(.75); x.fillRect(.5, .38, .07, .04);
    line(x, [[0, .27], [1, .27]], .006, ink(.5)); line(x, [[.72, .3], [.72, .9]], .005, ink(.5));
    for (const u of [.77, .8, .83, .86]) line(x, [[u, .55], [u, .74]], .008, ink(.6));
    const m = x.createLinearGradient(0, 0, 0, .34); m.addColorStop(0, mud(.75)); m.addColorStop(1, mud(0)); x.fillStyle = m; x.fillRect(0, 0, 1, .34);
    for (let k = 0; k < 160; k++) dot(x, rand(), rand() ** 2.2 * .34, .003 + rand() * .008, mud(.12 + rand() * .22));
  });
  for (const dy of [0, 192]) inRect(x, ox + 768, oy + dy, 256, 192, 0, 1, 0, 1, () => {
    const g = x.createLinearGradient(0, 0, 0, .25); g.addColorStop(0, ink(.6)); g.addColorStop(1, ink(0)); x.fillStyle = g; x.fillRect(0, 0, 1, .25);
    for (let k = 0; k < 160; k++) dot(x, rand(), rand() ** 2 * .3, .004 + rand() * .012, mud(.14 + rand() * .2));
  });
};
const busDecal = (x, name, w0, w1) => {
  const [ox, oy] = slotAt(SLOT.indexOf(name)), rand = speck(name.length + 40);
  inRect(x, ox, oy, 768, 256, 0, 1, 0, 1, () => {
    const g = x.createLinearGradient(0, 0, 0, .22); g.addColorStop(0, ink(.5)); g.addColorStop(1, ink(0)); x.fillStyle = g; x.fillRect(0, 0, 1, .22);
    const h = w1 - w0;
    for (let u = .1; u < .9; u += .062) { fill(x, [[u, w0], [u + .026, w0], [u + .024, w0 + h * .5], [u + .006, w0 + h * .56]], 'rgba(104,108,116,.6)'); if (rand() < .4) dot(x, u + .016, w0 + h * .66, h * .02 + .006, 'rgba(120,100,90,.75)'); }
    for (let u = .15; u < .85; u += .2) fill(x, [[u, w0], [u + .03, w0], [u + .09, w1], [u + .06, w1]], shine(.14));
    line(x, [[0, w0 - .015], [1, w0 - .015]], .008, ink(.6)); line(x, [[0, w1 + .02], [1, w1 + .02]], .006, ink(.45));
    for (let u = .28; u < .74; u += .11) { line(x, [[u, .06], [u, w0 - .13], [u + .1, w0 - .13], [u + .1, .06]], .004, ink(.55)); x.fillStyle = ink(.6); x.fillRect(u + .075, w0 - .17, .018, .02); }
    line(x, [[0, .1], [1, .1]], .02, ink(.7));
    const m = x.createLinearGradient(0, 0, 0, .28); m.addColorStop(0, mud(.6)); m.addColorStop(1, mud(0)); x.fillStyle = m; x.fillRect(0, 0, 1, .28);
    for (let k = 0; k < 300; k++) dot(x, rand(), rand() ** 2.4 * .3, .002 + rand() * .006, mud(.1 + rand() * .2));
  });
  for (const dy of [0, 192]) inRect(x, ox + 768, oy + dy, 256, 192, 0, 1, 0, 1, () => {
    const g = x.createLinearGradient(0, 0, 0, .2); g.addColorStop(0, ink(.6)); g.addColorStop(1, ink(0)); x.fillStyle = g; x.fillRect(0, 0, 1, .2);
    line(x, [[.05, .2], [.95, .2]], .008, ink(.6));
    for (let k = 0; k < 200; k++) dot(x, rand(), rand() ** 2 * .28, .004 + rand() * .012, mud(.12 + rand() * .2));
  });
};
const atlas = () => {
  const c = document.createElement('canvas'); c.width = AW; c.height = AH; const x = c.getContext('2d');
  [SEDAN, HATCH, SUV, MPV, VAN].forEach(d => carDecal(x, d, SLOT.indexOf(d.name)));
  cabDecal(x); busDecal(x, 'bus', .36, .8); busDecal(x, 'coach', .48, .85);
  const kinds = [['#f4f4f0', '#141414'], ['#f4f4f0', '#b4161c'], ['#1f7a3e', '#f4f4f0']], numbers = ['BKD-5728', 'AGH-3061', 'RBE-9142', 'ATK-2705', 'BQF-6613', 'ALM-8350', 'KEA-417', 'TDC-926', '358-V7', 'KLB-2039', 'FAE-716', 'HBA-5082'], [ox, oy] = slotAt(9);
  numbers.forEach((text, i) => {
    const [bg, ink] = kinds[i < 6 ? 0 : i < 9 ? 1 : 2], u = ox + (i % 4) * 128, v = oy + (i >> 2) * 128 + 24;
    x.fillStyle = bg; x.fillRect(u, v, 128, 70); x.strokeStyle = ink; x.lineWidth = 3; x.strokeRect(u + 5, v + 6, 118, 58);
    x.fillStyle = ink; x.font = '700 27px "Helvetica Neue",Arial,sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(text, u + 64, v + 37, 108);
  });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
};

const patch = (m, coat) => {
  m.onBeforeCompile = s => {
    s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', '').replace('#include <color_fragment>', '#include <color_fragment>\n#ifdef USE_MAP\n vec4 decal = texture2D(map, vMapUv); diffuseColor.rgb = mix(diffuseColor.rgb, decal.rgb, decal.a);\n#endif');
    s.vertexShader = 'attribute float surf; varying float vSurf;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vSurf = surf;');
    s.fragmentShader = 'varying float vSurf;\n' + s.fragmentShader.replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>
if (vSurf > 2.5) { roughnessFactor = .28; metalnessFactor = .85; } else if (vSurf > 1.5) { roughnessFactor = .85; metalnessFactor = 0.; } else if (vSurf > .5) { roughnessFactor = .06; metalnessFactor = .85; }`);
    if (coat) s.fragmentShader = s.fragmentShader.replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n material.clearcoat *= step(vSurf, .5);');
    s.fragmentShader = s.fragmentShader.replace('#include <envmap_physical_pars_fragment>', '#include <envmap_physical_pars_fragment>').replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n if (vSurf > .5 && vSurf < 1.5) reflectedLight.indirectSpecular *= 1.9;');
  };
  m.customProgramCacheKey = () => 'vehicle' + coat; return m;
};

let shared;
export const materials = () => shared ??= (() => {
  const map = atlas(), base = { vertexColors: true, map, roughness: .38, metalness: .28, side: THREE.DoubleSide };
  return {
    fine: patch(new THREE.MeshPhysicalMaterial({ ...base, clearcoat: .7, clearcoatRoughness: .08 }), 1),
    plain: patch(new THREE.MeshStandardMaterial(base), 0),
    tail: new THREE.MeshBasicMaterial({ color: '#b01812', vertexColors: true, side: THREE.DoubleSide }),
    brake: new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, .025, .018), vertexColors: true, side: THREE.DoubleSide }),
    glow: new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, .09, .06), vertexColors: true, side: THREE.DoubleSide }),
    head: new THREE.MeshBasicMaterial({ color: '#aab6c0', vertexColors: true, side: THREE.DoubleSide }),
    lit: new THREE.MeshBasicMaterial({ color: new THREE.Color(4.2, 3.8, 3), vertexColors: true, side: THREE.DoubleSide }),
  };
})();

const wheelGeo = () => {
  const b = new Body(), n = 20;
  b.geo(new THREE.CylinderGeometry(1, 1, .74, n, 1, true).rotateZ(Math.PI / 2), '#17181a', MATTE);
  for (const k of [-1, 1]) {
    b.geo(new THREE.CylinderGeometry(.9, 1, .13, n, 1, true).rotateZ(-k * Math.PI / 2).translate(k * .435, 0, 0), '#1d1e21', MATTE);
    const face = (r0, r1, x, color, surf) => { const g = new THREE.RingGeometry(r0, r1, n).rotateY(k * Math.PI / 2).translate(k * x, 0, 0); b.geo(g, color, surf); };
    face(.8, .9, .5, '#1d1e21', MATTE); face(.76, .8, .515, '#2c2e32', MATTE); face(.64, .76, .5, '#1d1e21', MATTE); face(.54, .64, .51, '#c4cace', CHROME); face(0, .54, .4, '#26292d', MATTE); face(.2, .44, .415, '#6d7378', CHROME);
    for (let i = 0; i < 5; i++) for (const o of [-.13, .13]) b.box(.05, .46, .075, k * .48, Math.cos(i * 1.2566 + o) * .33, Math.sin(i * 1.2566 + o) * .33, '#b4babf', CHROME, i * 1.2566 + o * 1.5);
    b.tube(.17, .17, .08, k * .5, 0, 0, '#9aa0a5', CHROME, 8, 0, Math.PI / 2);
  }
  return b.done();
};
const blobTex = () => {
  const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d');
  x.filter = 'blur(6px)'; x.fillStyle = 'rgba(0,0,0,.95)'; x.fillRect(12, 9, 40, 46);
  return new THREE.CanvasTexture(c);
};

const MAX = 640, M = new THREE.Matrix4(), L = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), V = new THREE.Vector3(), S = new THREE.Vector3();
const SHIRTS = ['#c25a44', '#2f5f8a', '#d9a62c', '#48705a', '#33353b', '#e3e1da'], HELMETS = ['#e8e8e4', '#1b1d21', '#c0392b', '#2b5ea8', '#e0a526'], BODIES = ['#e4e5e2', '#22252a', '#b4352c', '#3a78b0', '#8a8f94'];
function riders(scene, T, G, route, cars) {
  const kinds = ['central', 'wuling'].includes(route) ? ['motor', 'scooter', 'bicycle', 'bicycle', 'motor', 'bicycle'] : ['scooter', 'scooter', 'motor', 'scooter', 'motor', 'scooter'];
  const made = new Map(), P = {}, list = [];
  G.riders = list;
  return (dt, O, m, out) => {
    for (const c of list) {
      const rel = c.s - G.s;
      if (rel < -90 || rel > 1100 || !c.g) {
        c.s = G.s + (c.g ? 420 : 90) + c.i * 110 + Math.random() * 90;
        const key = c.kind + (c.i + (Math.random() * 3 | 0)) % 6;
        let q = made.get(key); if (!q) made.set(key, q = two(c.kind, SHIRTS[+key.slice(-1)], HELMETS[(+key.slice(-1) * 2 + c.i) % 5], BODIES[+key.slice(-1) % 5]));
        if (c.g) scene.remove(c.g);
        c.g = new THREE.Group(); const body = new THREE.Mesh(q.body, m.plain); body.castShadow = body.receiveShadow = true; c.g.add(body, new THREE.Mesh(q.tail, m.tail)); c.g.userData = { wheels: q.wheels, shadow: q.shadow }; scene.add(c.g); c.look = [SHIRTS[+key.slice(-1)], HELMETS[(+key.slice(-1) * 2 + c.i) % 5], BODIES[+key.slice(-1) % 5]];
        c.v = c.kind === 'bicycle' ? 3.5 + Math.random() * 2 : c.kind === 'scooter' ? 10 + Math.random() * 3 : 13 + Math.random() * 4; c.off = 0;
      }
      c.s += c.v * dt * c.dir * weather.pace * (Math.abs(T.curve?.(c.s) ?? 0) > 1 / 60 ? .8 : 1);
      c.g.visible = c.s > 5 && c.s < T.length - 5 && !T.inTunnel?.(c.s) && !(c.dir < 0 && T.oneway?.(c.s));
      if (!c.g.visible) continue;
      const W = T.width(c.s), edge = c.dir > 0 ? W - .34 : .34, gap = c.s - G.s;
      let off = 0, fear = 0;
      for (const o of [G, ...G.rivals ?? []]) {
        if (o.on === false) continue;
        const e = c.s - o.s; if (!(e > -4 && e < 22)) continue;
        const near = Math.abs(edge - o.d); if (near < 2.6) fear = Math.max(fear, 1), off = Math.max(off, .28);
        if (e < 5 && Math.abs(edge + c.dir * off - o.d) < 1.35) off = Math.max(off, (o.d - edge) * c.dir + 1.4);
      }
      for (const o of cars) {
        if (o.on === false || !o.g.visible) continue;
        const half = (o.L || 4.6) / 2 + 1.4, e = (c.s - o.s) * c.dir, need = (o.d - edge) * c.dir + (o.W || 1.9) / 2 + .42;
        if (e > -half && e < half + 14 && need > off && need < 2.6) off = need, fear = 1;
      }
      const bar = T.barrier?.(c.s, c.dir), room = bar ? Math.max(0, bar.e - bar.pad) : 0;
      off = Math.min(off, room + 1);
      c.off += (off - c.off) * Math.min(1, dt * (off > c.off ? 9 : 1.5));
      c.d = edge + c.dir * c.off;
      T.pos(c.s, c.d, P); c.g.position.set(P.x - O.x, P.y - O.y, P.z - O.z);
      const wob = fear ? Math.sin(c.s * 2.3) * .09 : Math.sin(c.s * .5 + c.i) * (c.kind === 'bicycle' ? .035 : .012);
      c.g.rotation.set(Math.atan((T.roadY(Math.min(T.length, c.s + 2)) - T.roadY(Math.max(0, c.s - 2))) / 4) * c.dir, -P.h + (c.dir < 0 ? Math.PI : 0), wob, 'YXZ');
      out.push(c);
    }
  };
}

export function fleet(scene, cars, T, G, route) {
  const two2 = riders(scene, T, G, route, cars), extra = [];
  const m = materials(), wheels = new THREE.InstancedMesh(wheelGeo(), m.plain, MAX), shadows = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: blobTex(), color: '#000', transparent: true, opacity: .55, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), 80);
  for (const q of [wheels, shadows]) { q.frustumCulled = false; q.count = 0; scene.add(q); }
  wheels.receiveShadow = true; shadows.renderOrder = 1;
  return function sync(dt, night, fine, O) {
    let n = 0, k = 0;
    extra.length = 0; two2(G.mode === 'pause' ? 0 : dt, O, m, extra);
    for (const c of [...cars, ...extra]) {
      const g = c.g; if (!g.visible || !g.parent) { c.last = null; continue; }
      const u = g.userData, [body, tail, head] = g.children, last = c.last ??= { v: c.v, d: c.d, lat: 0, acc: 0, roll: 0, pitch: 0, brake: 0 };
      if (dt > .001) {
        const acc = clamp((c.v - last.v) / dt, -12, 12), lat = clamp((c.d - last.d) / dt, -4, 4);
        last.acc += (acc - last.acc) * Math.min(1, dt * 6);
        const side = clamp((lat - last.lat) / dt, -6, 6) * (c.dir ?? 1) + clamp(c.ay || 0, -6, 6);
        last.roll += (clamp(side * .007, -.04, .04) - last.roll) * Math.min(1, dt * 5);
        last.pitch += (clamp(last.acc * .006, -.03, .018) - last.pitch) * Math.min(1, dt * 5);
        last.brake = c.braking > 0 || acc < -1.4 ? .45 : last.brake - dt;
        const want = c.drv && c.v > 3 && !c.wreck ? clamp(Math.atan2(last.lat * (c.dir ?? 1), c.v), -.1, .1) : 0;
        last.yaw = (last.yaw || 0) + (-want - (last.yaw || 0)) * Math.min(1, dt * 8);
        last.t = (last.t || 0) + dt;
        last.lat += (lat - last.lat) * Math.min(1, dt * 8); last.v = c.v; last.d = c.d;
        u.spin = (u.spin ?? 0) - c.v * dt;
      }
      const soft = c.wreck ? 0 : c.heavy ? .6 : 1;
      body.material = fine ? m.fine : m.plain;
      const away = Math.abs(c.s - G.s) > 60 && !c.wreck;
      const yaw = last.yaw || 0, far = Math.min(1, Math.max(0, (Math.abs(c.s - G.s) - 6) / 20)), t = last.t || 0;
      const sway = c.drv && !c.wreck && c.v > 3 ? c.drv.wander * far * (Math.sin(t * .53 + c.drv.phase) * .7 + Math.sin(t * 1.31 + c.drv.phase * 2.7) * .3) : 0;
      const turn = c.drv && !c.wreck ? Math.max(-.3, Math.min(.3, yaw * 1.5 - (c.ay || 0) / Math.max(c.v * c.v, 40) * 2.9)) : 0, cy = Math.cos(yaw), sy = Math.sin(yaw);
      if (u.lod && !body.userData.whole) body.geometry = u.lod[away ? 1 : 0];
      body.castShadow = !away;
      if (head) {
        for (const q of [body, tail, head]) q.rotation.set(last.pitch * soft, yaw, last.roll * soft, 'YXZ'), q.position.x = sway;
        if (!(c.lamp > 0)) tail.material = last.brake > 0 ? m.brake : night > .25 ? m.glow : m.tail;
        const flash = g.userData.flash > 0 ? (g.userData.flash -= dt) : c.dir < 0 ? c.lamp : 0;
        head.material = flash > 0 ? (flash * 7 % 1 < .5 ? m.lit : m.head) : night > .25 || weather.rainAt?.(c.s) > .25 || T.inTunnel?.(c.s) || T.inShed?.(c.s) ? m.lit : m.head;
      }
      g.updateMatrix();
      for (const [x, r, z, w] of away && Math.abs(c.s - G.s) > 140 ? [] : u.wheels) {
        if (n >= MAX) break;
        M.compose(V.set(x * cy + z * sy + sway, r, z * cy - x * sy), Q.setFromEuler(E.set((u.spin ?? 0) / r, yaw + (z < 0 ? turn : 0), 0, 'YXZ')), S.set(w, r, r)); wheels.setMatrixAt(n++, L.multiplyMatrices(g.matrix, M));
      }
      if (k < 80 && Math.abs(g.rotation.z) < .4) { M.compose(V.set(0, .03, 0), Q.identity(), S.set(u.shadow[0], 1, u.shadow[1])); shadows.setMatrixAt(k++, L.multiplyMatrices(g.matrix, M)); }
    }
    wheels.count = n; shadows.count = k; wheels.instanceMatrix.needsUpdate = shadows.instanceMatrix.needsUpdate = true;
  };
}
