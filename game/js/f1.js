import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { AT, SW, swatch, liveryFor, livery, finishSheet, weave, wheelSheet, ledSheet } from './livery.js';
// Metres; front is -z. Proportions follow a current ground-effect car: 5.5 long, 2.0 wide, 3.6 wheelbase, 0.72 tyres, 0.95 high.
const FA = -1.75, RA = 1.85, TAU = Math.PI * 2, V = (x, y, z) => new THREE.Vector3(x, y, z), C = new THREE.Color();
const cr = (a, b, c, d, t) => b + .5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)));
const uvIn = ([x, y, w, h], u, v) => [(x + 2 + u * (w - 4)) / 2048, 1 - (y + 2 + v * (h - 4)) / 2048];
// Gives a geometry uv and colour. f(x, y, z, i) returns a uv; without f the uv is (0, 0): plain.
const set = (g, color, f) => {
  if (g.index) g = g.toNonIndexed(); if (!g.attributes.normal) g.computeVertexNormals();
  const p = g.attributes.position, n = p.count, uv = new Float32Array(n * 2), col = new Float32Array(n * 3); C.set(color);
  for (let i = 0; i < n; i++) { if (f) uv.set(f(p.getX(i), p.getY(i), p.getZ(i), i), i * 2); col.set([C.r, C.g, C.b], i * 3); }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.clearGroups(); return g;
};
// planar twill mapping by the dominant axis of each face
const twill = g => { const p = g.attributes.position, uv = g.attributes.uv, a = V(), b = V(), c = V(); for (let i = 0; i < p.count; i += 3) { a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1).sub(a); c.fromBufferAttribute(p, i + 2).sub(a); b.cross(c); const x = Math.abs(b.x), y = Math.abs(b.y), z = Math.abs(b.z); for (let k = i; k < i + 3; k++) { const X = p.getX(k), Y = p.getY(k), Z = p.getZ(k); uv.setXY(k, (x > y && x > z ? Z : X) * 14 + .013, (y >= x && y >= z ? Z : Y) * 14 + .013); } } return g; };
const CF = '#34373c', BLK = '#0b0c0e';
const cf = (g, color = CF) => twill(set(g, color));
const flat = (g, color) => set(g, color);
const box = (w, h, d, x, y, z, rx = 0, ry = 0, rz = 0) => new THREE.BoxGeometry(w, h, d).rotateX(rx).rotateY(ry).rotateZ(rz).translate(x, y, z);
const cyl = (r1, r2, h, x, y, z, seg = 10, rx = 0, rz = 0) => new THREE.CylinderGeometry(r1, r2, h, seg).rotateX(rx).rotateZ(rz).translate(x, y, z);
const between = (g, a, b) => { const A = V(...a), B = V(...b), d = B.clone().sub(A); return g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize())).translate((A.x + B.x) / 2, (A.y + B.y) / 2, (A.z + B.z) / 2); };
const len = (a, b) => V(...a).distanceTo(V(...b));
// streamlined suspension arm: w is the chord, t the thickness
const strut = (a, b, w = .05, t = .014) => between(new THREE.CylinderGeometry(1, 1, len(a, b), 8).scale(t / 2, 1, w / 2), a, b);
const rod = (a, b, r, seg = 8) => between(new THREE.CylinderGeometry(r, r, len(a, b), seg), a, b);
const capsule = (a, b, r, seg = 8) => between(new THREE.CapsuleGeometry(r, len(a, b), 3, seg), a, b);
const curve = pts => new THREE.CatmullRomCurve3(pts.map(p => V(...p)));
const tube = (pts, r, seg = 48, radial = 10) => new THREE.TubeGeometry(curve(pts), seg, r, radial);
// flat plate from a [z, y] outline standing in the y-z plane at x; holes are outlines too
const plate = (pts, x, t, { yaw = 0, curved = true, holes = [], bevel = .002 } = {}) => {
  const path = (s, q) => { if (!curved) return s.setFromPoints(q.map(p => new THREE.Vector2(...p))); return s.setFromPoints(new THREE.CatmullRomCurve3(q.map(p => V(p[0], p[1], 0)), true, 'catmullrom', .18).getPoints(48).map(p => new THREE.Vector2(p.x, p.y))); };
  const s = path(new THREE.Shape(), pts); s.holes = holes.map(h => path(new THREE.Path(), h)); const zc = pts.reduce((a, p) => a + p[0], 0) / pts.length;
  return new THREE.ExtrudeGeometry(s, { depth: t - bevel * 2, bevelEnabled: bevel > 0, bevelSize: bevel, bevelOffset: -bevel, bevelThickness: bevel, bevelSegments: 1 }).translate(-zc, 0, -t / 2 + bevel).rotateY(-Math.PI / 2).rotateY(yaw).translate(x, 0, zc);
};
const slab = (pts, y, t) => new THREE.ExtrudeGeometry(new THREE.Shape(pts.map(p => new THREE.Vector2(p[0], -p[1]))), { depth: t, bevelEnabled: true, bevelSize: .008, bevelOffset: -.008, bevelThickness: .006, bevelSegments: 1 }).rotateX(-Math.PI / 2).translate(0, y, 0);
const indexed = (v, ix, uv) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); if (uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals(); return g; };
const weld = (g, a, b) => { const n = g.attributes.normal, m = V().fromBufferAttribute(n, a).add(V().fromBufferAttribute(n, b)).normalize(); n.setXYZ(a, m.x, m.y, m.z); n.setXYZ(b, m.x, m.y, m.z); };
// loft. section: [z, yBottom, yTop, x0Bottom, x1Bottom, x0Top, x1Top, exponent]; ring starts at the keel, uv v is girth length
const skin = (keys, atlas, z0, z1, { side = 1, seg = 44, sub = 6, well = false } = {}) => {
  const S = []; keys.forEach((q, k) => { const n = keys[k + 1]; if (!n) return S.push(q); const p = keys[k - 1] || q, r = keys[k + 2] || n; for (let i = 0; i < sub; i++) S.push(q.map((_, j) => j ? cr(p[j], q[j], n[j], r[j], i / sub) : q[0] + (n[0] - q[0]) * i / sub)); });
  const v = [], ix = [], uv = [], dark = [], w = seg + 1;
  for (const [z, yb, yt, a0, a1, b0, b1, e] of S) {
    const ring = []; for (let i = 0; i <= seg; i++) { const a = i / seg * TAU - Math.PI / 2, f = t => Math.sign(t) * Math.abs(t) ** (2 / e), s = (f(Math.sin(a)) + 1) / 2, c = (f(Math.cos(a)) + 1) / 2, l = a0 + (b0 - a0) * s, r = a1 + (b1 - a1) * s, x = l + (r - l) * c; let y = yb + (yt - yb) * s; const cut = well && z > -.52 && z < .43 && y > .52 && Math.abs(x) < .212; if (cut) y = .4; ring.push([side * x, y, z, cut]); }
    let total = 0; const run = ring.map((p, i) => (total += i ? Math.hypot(p[0] - ring[i - 1][0], p[1] - ring[i - 1][1]) : 0));
    ring.forEach((p, i) => { v.push(p[0], p[1], p[2]); dark.push(p[3]); uv.push(uvIn(atlas, (z - z0) / (z1 - z0), 1 - run[i] / (total || 1))); });
  }
  const tri = (a, b, c) => side > 0 ? ix.push(a, b, c) : ix.push(a, c, b);
  for (let k = 0; k < S.length - 1; k++) for (let i = 0; i < seg; i++) { const a = k * w + i, b = a + 1; tri(a, b, a + w); tri(b, b + w, a + w); }
  const body = indexed(v, ix); for (let k = 0; k < S.length; k++) weld(body, k * w, k * w + seg);
  const g = set(body.toNonIndexed(), '#ffffff'), U = g.attributes.uv, col = g.attributes.color, N = g.attributes.normal, P = g.attributes.position;
  for (let i = 0; i < ix.length; i += 3) { const cut = [0, 1, 2].some(j => dark[ix[i + j]]); for (let j = 0; j < 3; j++) { const k = i + j; U.setXY(k, ...(cut ? swatch(SW.black) : uv[ix[k]])); const ao = .62 + .38 * Math.min(1, Math.max(0, (N.getY(k) + .75) / .9)) * Math.min(1, .45 + P.getY(k) * 2.4); col.setXYZ(k, ao, ao, ao); } }
  const caps = [0, S.length - 1].map(k => { const cv = [], ci = []; let x = 0, y = 0; for (let i = 0; i < seg; i++) { const o = (k * w + i) * 3; cv.push(v[o], v[o + 1], v[o + 2]); x += v[o] / seg; y += v[o + 1] / seg; } cv.push(x, y, S[k][0]); for (let i = 0; i < seg; i++) (k > 0) === (side > 0) ? ci.push(i, (i + 1) % seg, seg) : ci.push((i + 1) % seg, i, seg); return set(indexed(cv, ci), '#ffffff', () => swatch(SW.dark)); });
  return [g, ...caps];
};
// the halo: a tube whose uv is (length, angle from the top), so its lettering sits on the upper face
const hoopTube = (pts, r, flatten, seg, radial) => {
  const c = curve(pts), v = [], uv = [], ix = [], w = radial + 1, up = V(), side = V();
  for (let k = 0; k <= seg; k++) { const p = c.getPointAt(k / seg), t = c.getTangentAt(k / seg); up.set(0, 1, 0).addScaledVector(t, -t.y).normalize(); side.crossVectors(t, up); for (let i = 0; i <= radial; i++) { const a = i / radial * TAU - Math.PI, q = p.clone().addScaledVector(up, Math.cos(a) * r * flatten).addScaledVector(side, Math.sin(a) * r); v.push(q.x, q.y, q.z); uv.push(...uvIn(AT.halo, k / seg, a / TAU + .5)); } }
  for (let k = 0; k < seg; k++) for (let i = 0; i < radial; i++) { const a = k * w + i; ix.push(a, a + 1, a + w, a + 1, a + w + 1, a + w); }
  const g = indexed(v, ix, uv); for (let k = 0; k <= seg; k++) weld(g, k * w, k * w + radial); const q = g.toNonIndexed(), U = q.attributes.uv.clone(); return set(q, '#ffffff', (x, y, z, i) => [U.getX(i), U.getY(i)]);
};
// aerofoil: at(u) gives [z, y, chord, angle] along the span u = -1..1
const foil = (half, at, { thick = .1, camber = .1, n = 24, m = 14 } = {}) => {
  const v = [], ix = [], meta = [];
  for (let k = 0; k <= n; k++) { const u = k / n * 2 - 1, [z, y, c, a] = at(u), ca = Math.cos(a), sa = Math.sin(a); for (let i = 0; i < m; i++) { const t = i / m * TAU, x = (1 - Math.cos(t)) / 2, h = (i % (m / 2) ? Math.sign(Math.sin(t)) : 0) * thick * 1.6 * (Math.sqrt(x) * .6 - x * .35 - x * x * .25) - camber * 4 * x * (1 - x); v.push(u * half, y + c * (x * sa + h * ca), z + c * (x * ca - h * sa)); meta.push([u, x]); } }
  for (let k = 0; k < n; k++) for (let i = 0; i < m; i++) { const a = k * m + i, b = k * m + (i + 1) % m; ix.push(a, b, a + m, b, b + m, a + m); }
  for (const k of [0, n]) { const o = v.length / 3; let y = 0, z = 0; for (let i = 0; i < m; i++) { const q = (k * m + i) * 3; v.push(v[q], v[q + 1], v[q + 2]); meta.push(meta[k * m + i]); y += v[q + 1] / m; z += v[q + 2] / m; } v.push(v[k * m * 3], y, z); meta.push(meta[k * m]); for (let i = 0; i < m; i++) k ? ix.push(o + i, o + (i + 1) % m, o + m) : ix.push(o + (i + 1) % m, o + i, o + m); }
  const g = indexed(v, ix); g.userData = { ix, meta, m, n }; return g;
};
// painted foil: uvOf(u, chordwise, underside) gives the uv
const wing = (g, uvOf) => { const { ix, meta, m, n } = g.userData, q = set(g.toNonIndexed(), '#ffffff'), U = q.attributes.uv, lim = n * m * 6; for (let i = 0; i < ix.length; i += 3) { const low = i < lim && (Math.floor(i / 6) % m) >= m / 2; for (let j = i; j < i + 3; j++) U.setXY(j, ...uvOf(...meta[ix[j]], low)); } return q; };
// painted plate: side faces take the atlas box for their side, edges a swatch
const panel = (g, k, atlas, z0, z1, y0, y1, edge = SW.base) => { g = g.index ? g.toNonIndexed() : g; g.computeVertexNormals(); const n = g.attributes.normal; return set(g, '#ffffff', (x, y, z, i) => n.getX(i) * k > .7 ? uvIn(atlas, k > 0 ? (z1 - z) / (z1 - z0) : (z - z0) / (z1 - z0), (y1 - y) / (y1 - y0)) : swatch(edge)); };
const solid = (g, i) => set(g, '#ffffff', () => swatch(i));
const merge = a => { const g = mergeGeometries(a); g.computeBoundingSphere(); return g; };

const armPart = (n, m, own) => {
  const ix = [];
  for (let k = 0; k < 2; k++) for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const a = k * (n + 1) * m + i * m + j, b = k * (n + 1) * m + i * m + (j + 1) % m; ix.push(a, b, a + m, b, b + m, a + m); }
  const grid = indexed(new Float32Array(2 * (n + 1) * m * 3), ix), g = set(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(ix.length * 3), 3)), '#ffffff'), col = g.attributes.color;
  const suit = new THREE.Color(own ? '#17624a' : '#262b34'), seam = new THREE.Color(own ? '#c8f53a' : '#aeb4bb'), cuff = new THREE.Color('#15181d');
  ix.forEach((v, i) => { const q = v % ((n + 1) * m), t = (q / m | 0) / n, j = q % m, c = t > .9 ? cuff : j === 0 || (t > .895 && t < .91) ? seam : suit, shade = 1 - .45 * Math.max(0, Math.sin(t * 92)) * Math.exp(-(((t - .5) / .1) ** 2)) - (j === 7 ? .3 : 0); col.setXYZ(i, c.r * shade, c.g * shade, c.b * shade); });
  g.userData = { grid, ix, n, m };
  return g;
};
const poseArms = ({ grid, ix, n, m }, wrists, target, at) => {
  const P = grid.attributes.position, up = V(), side = V(), t_ = V(), p = V(), q = V();
  wrists.forEach((W, k) => {
    const s = k ? 1 : -1, S = V(s * .165, .57, .1), d = W.clone().sub(S), D = Math.min(d.length(), .508), dir = d.normalize(), a = (.25 ** 2 - .26 ** 2 + D * D) / (2 * D), h = Math.sqrt(Math.max(0, .0625 - a * a)), pole = V(s, -.55, .15); pole.addScaledVector(dir, -pole.dot(dir)).normalize();
    const E = S.clone().addScaledVector(dir, a).addScaledVector(pole, h), A = S.clone().lerp(E, .72), B = E.clone().lerp(W, .28);
    const path = (t, o) => t < .36 ? o.lerpVectors(S, A, t / .36) : t > .64 ? o.lerpVectors(B, W, (t - .64) / .36) : o.set(0, 0, 0).addScaledVector(A, (1 - (t - .36) / .28) ** 2).addScaledVector(E, 2 * (1 - (t - .36) / .28) * (t - .36) / .28).addScaledVector(B, ((t - .36) / .28) ** 2);
    for (let i = 0; i <= n; i++) {
      const t = i / n; path(t, p); path(Math.min(1, t + .02), t_).sub(path(Math.max(0, t - .02), q)).normalize(); up.set(0, 1, 0).addScaledVector(t_, -t_.y).normalize(); side.crossVectors(t_, up);
      for (let j = 0; j < m; j++) { const th = j / m * TAU, r = (t < .5 ? .047 - .014 * t * 2 : .036 - .012 * (t - .5) * 2) + .008 * Math.sin(t * 92 + Math.sin(th * 2)) * Math.exp(-(((t - .5) / .1) ** 2)) + .0026 * Math.sin(t * 130 + th * 3) * Math.exp(-(((t - .84) / .08) ** 2)) + .0035 * Math.sin(th * 3 + t * 17 + k) * (1 - t) + (t > .9 ? .003 : 0); q.copy(p).addScaledVector(up, Math.cos(th) * r).addScaledVector(side, Math.sin(th) * r); P.setXYZ(k * (n + 1) * m + i * m + j, q.x, q.y, q.z); }
    }
  });
  grid.computeVertexNormals(); const N = grid.attributes.normal, TP = target.attributes.position, TN = target.attributes.normal;
  ix.forEach((v, i) => { TP.setXYZ(at + i, P.getX(v), P.getY(v), P.getZ(v)); TN.setXYZ(at + i, N.getX(v), N.getY(v), N.getZ(v)); });
};
const HUB = new THREE.Object3D(); HUB.position.set(0, .655, -.34); HUB.rotation.x = -.32;
const wristsAt = steer => { HUB.rotation.z = -steer * .55; HUB.updateMatrix(); return [-1, 1].map(k => V(k * .15, -.058, .07).applyMatrix4(HUB.matrix)); };

// one more draw per car: contact shadow (car space), brake glow (car space) and mirror glass (body space)
const fxGeo = () => {
  const pos = [], q = [], kind = [];
  const add = (g, k, uvOf) => { g = g.index ? g.toNonIndexed() : g; const p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) { pos.push(p.getX(i), p.getY(i), p.getZ(i)); q.push(...uvOf(uv, i)); kind.push(k); } };
  add(new THREE.PlaneGeometry(3.2, 6.8).rotateX(-Math.PI / 2).translate(0, -.012, 0), 0, () => [0, 0]);
  for (const [z, inner] of [[FA, .6725], [RA, .5825]]) for (const k of [-1, 1]) { add(new THREE.CylinderGeometry(.162, .162, .045, 20, 1, true).rotateZ(Math.PI / 2).translate(k * (inner - .092), .345, z), 1, () => [0, 0]); add(new THREE.RingGeometry(.075, .158, 20).rotateY(-k * Math.PI / 2).translate(k * (inner - .11), .345, z), 1, () => [0, 0]); }
  for (const k of [-1, 1]) add(new THREE.PlaneGeometry(.174, .054).translate(k * .575, .74, -.359), k < 0 ? 2 : 3, (uv, i) => [uv.getX(i) * 2 - 1, uv.getY(i) * 2 - 1]);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('q', new THREE.Float32BufferAttribute(q, 2)); g.setAttribute('kind', new THREE.Float32BufferAttribute(kind, 1)); g.computeBoundingSphere(); return g;
};
const fxMat = () => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
  uniforms: { bodyM: { value: new THREE.Matrix4() }, heat: { value: 0 }, top: { value: new THREE.Color('#5d86b8') }, hor: { value: new THREE.Color('#b9c6d0') }, night: { value: 0 }, roll: { value: 0 }, blobs: { value: [new THREE.Vector4(), new THREE.Vector4()] }, tint: { value: [new THREE.Color(), new THREE.Color()] } },
  vertexShader: `attribute vec2 q; attribute float kind; uniform mat4 bodyM; varying vec2 vq; varying vec3 vp; varying float vk;
    void main(){ vq = q; vk = kind; vp = position; vec4 p = vec4(position, 1.); if (kind > 1.5) p = bodyM * p; gl_Position = projectionMatrix * modelViewMatrix * p; }`,
  fragmentShader: `uniform float heat, night, roll; uniform vec3 top, hor, tint[2]; uniform vec4 blobs[2]; varying vec2 vq; varying vec3 vp; varying float vk;
    float box(vec2 p, vec2 c, vec2 h, float soft){ vec2 d = abs(p - c) - h; return 1. - smoothstep(-soft, soft, length(max(d, 0.)) + min(max(d.x, d.y), 0.)); }
    float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
    void main(){
      if (vk < .5) { vec2 p = vp.xz; float a = 1. - (1. - .66 * box(p, vec2(0., .35), vec2(.78, 1.45), .24)) * (1. - .4 * box(p, vec2(0., .1), vec2(.95, 2.35), .55)) * (1. - .34 * box(p, vec2(0., -1.75), vec2(.14, .75), .22)) * (1. - .36 * box(p, vec2(0., -2.48), vec2(.86, .17), .2)) * (1. - .4 * box(p, vec2(0., 2.2), vec2(.45, .34), .25));
        for (int i = 0; i < 4; i++) { float s = i < 2 ? -1. : 1., rear = mod(float(i), 2.); vec2 c = vec2(s * mix(.825, .785, rear), mix(-1.75, 1.85, rear)); float w = mix(.15, .2, rear); a = 1. - (1. - a) * (1. - .92 * box(p, c, vec2(w - .015, .1), .06)) * (1. - .66 * box(p, c, vec2(w + .03, .27), .22)); }
        gl_FragColor = vec4(0., 0., 0., min(a, .94)); return; }
      if (vk < 1.5) { gl_FragColor = vec4(vec3(1.9, .42, .04) * heat * heat, 0.); return; }
      float side = vk < 2.5 ? -1. : 1., h = .34 + vq.x * side * .03; vec3 c;
      if (vq.y > h) c = mix(hor, top, clamp((vq.y - h) * .9, 0., 1.));
      else { float d = 1. / (h - vq.y + .09), x = (vq.x + side * .55) * d; float streak = hash(vec2(floor(x * 9.), floor(d * .7 + roll))) * .5 + hash(vec2(floor(x * 23.), 3.)) * .5;
        c = vec3(.035, .036, .04) * (.7 + .6 * streak) + vec3(.55) * step(abs(fract(x * .42) - .5), .025) * .5; c = mix(c, hor * .28, smoothstep(.2, .7, side * vq.x + (h - vq.y) * -.4)); c = mix(c, hor * .6, smoothstep(.22, 0., h - vq.y)); c *= 1. - night * .6; }
      for (int i = 0; i < 2; i++) { vec4 b = blobs[i]; if (b.z <= 0. || b.w * side < 0.) continue; vec2 p = (vq - b.xy) * vec2(1., .31) / b.z; float body = box(p, vec2(0.), vec2(.55, .25), .1), wheels = box(vec2(abs(p.x), p.y), vec2(.78, -.08), vec2(.19, .27), .08); c = mix(c, tint[i] * (.55 - night * .3), body); c = mix(c, vec3(.012), wheels); }
      c *= 1. - .35 * smoothstep(.6, 1.25, length(vq * vec2(1., .8)));
      gl_FragColor = vec4(c * .9, 1.);
    }` });

const profile = h => {
  const side = k => [[.235, .84], [.243, .92], [.258, .975], [.28, .998], [.3, 1], [.318, .992], [.333, .968], [.345, .925], [.353, .87], [.3575, .81], [.3595, .73], [.36, .62]].map(([r, a]) => [r, a * h * k, (.36 - r) / .125 * 256, k]);
  const tread = k => [[.36, .62], [.3607, .36], [.361, 0]].map(([r, a]) => [r, a * h * k, 384 + a * h * k * 560, k]);
  const cover = k => [[.235, .84], [.232, .875], [.224, .875], [.218, .8], [.2, .775], [.16, .79], [.12, .825], [.085, .835], [.062, .79], [.05, .775], [.001, .775]].map(([r, a]) => [r, a * h * k, 512 + (.235 - r) / .235 * 384, k]);
  return [[...side(-1), ...tread(-1).slice(1)], [...tread(1).reverse(), ...side(1).reverse().slice(1)], cover(1), cover(-1).reverse()];
};
const wheelGeo = (w, seg) => {
  const h = w / 2, parts = [];
  for (const P of profile(h)) {
    const v = [], uv = [], ix = [], m = P.length;
    for (let i = 0; i <= seg; i++) { const t = i / seg * TAU; for (const [r, a, row, k] of P) { v.push(a, r * Math.cos(t), r * Math.sin(t)); uv.push(k > 0 ? 1 - i / seg : i / seg, 1 - row / 1024); } }
    for (let i = 0; i < seg; i++) for (let j = 0; j < m - 1; j++) { const a = i * m + j, b = a + m; ix.push(a, b, a + 1, b, b + 1, a + 1); }
    const g = indexed(v, ix, uv); for (let j = 0; j < m; j++) weld(g, j, seg * m + j);
    parts.push(g.toNonIndexed());
  }
  const nut = (g, i) => { g = g.toNonIndexed(); const uv = g.attributes.uv; for (let k = 0; k < uv.count; k++) uv.setXY(k, (64 + i * 128) / 2048, 1 - 960 / 1024); return g; };
  for (const k of [-1, 1]) {
    parts.push(nut(cyl(.038, .044, .03, k * (h * .775 + .012), 0, 0, 6, 0, Math.PI / 2), 0), nut(cyl(.02, .026, .026, k * (h * .775 + .036), 0, 0, 12, 0, Math.PI / 2), 2), nut(cyl(.008, .008, .012, k * (h * .775 + .052), 0, 0, 6, 0, Math.PI / 2), 1));
    for (let a = 0; a < 6; a++) parts.push(nut(cyl(.006, .006, .008, k * (h * .8 + .008), Math.cos(a * 1.047) * .062, Math.sin(a * 1.047) * .062, 6, 0, Math.PI / 2), 2));
  }
  const g = mergeGeometries(parts); g.computeBoundingSphere(); return g;
};

const HALO = [[-.262, .655, .5], [-.275, .79, .36], [-.262, .87, .07], [-.195, .905, -.23], [-.09, .918, -.4], [0, .922, -.445], [.09, .918, -.4], [.195, .905, -.23], [.262, .87, .07], [.275, .79, .36], [.262, .655, .5]];
const bodyGeo = own => {
  const det = own ? { seg: 48, sub: 6 } : { seg: 32, sub: 4 }, fo = own ? { n: 28, m: 16 } : { n: 16, m: 10 }, ts = own ? 56 : 24, tr = own ? 10 : 7;
  const sym = (z, yb, yt, wb, wt, e = 2.8) => [z, yb, yt, -wb, wb, -wt, wt, e];
  const paint = [], car = [];
  paint.push(...skin([sym(-2.765, .158, .19, .028, .022, 2.2), sym(-2.745, .142, .208, .06, .048, 2.4), sym(-2.71, .134, .222, .08, .064), sym(-2.62, .14, .27, .1, .08), sym(-2.35, .17, .345, .125, .1), sym(-2, .205, .44, .145, .12), sym(-1.6, .215, .53, .175, .145), sym(-1.2, .19, .595, .22, .175), sym(-.8, .15, .635, .28, .215), sym(-.52, .12, .652, .318, .248), sym(-.4, .11, .655, .33, .255), sym(.1, .09, .66, .345, .27), sym(.44, .09, .657, .336, .258), sym(.6, .09, .655, .33, .25), sym(1.2, .1, .5, .22, .14), sym(1.8, .13, .36, .12, .08), sym(2.3, .22, .35, .06, .05)], AT.tub, -2.75, 2.35, { ...det, well: true }));
  paint.push(...skin([sym(.44, .62, .955, .15, .085, 2.4), sym(.62, .56, .97, .19, .1, 2.4), sym(.95, .46, .915, .2, .075, 2.3), sym(1.35, .34, .76, .165, .05, 2.3), sym(1.8, .27, .56, .11, .04, 2.3), sym(2.2, .25, .43, .07, .04, 2.4), sym(2.42, .27, .4, .05, .04, 2.4)], AT.cover, .42, 2.45, det));
  for (const k of [1, -1]) paint.push(...skin([[-.44, .44, .605, .2, .58, .2, .655, 4], [-.36, .4, .628, .18, .61, .18, .71, 3.6], [-.1, .3, .642, .16, .6, .16, .765, 3.2], [.3, .22, .6, .14, .57, .14, .765, 3], [.7, .165, .5, .12, .52, .12, .67, 2.8], [1.05, .13, .37, .1, .4, .1, .5, 2.6], [1.4, .115, .25, .08, .27, .08, .33, 2.5], [1.75, .11, .18, .06, .18, .06, .2, 2.4], [2, .11, .16, .04, .16, .04, .17, 2.4]], k > 0 ? AT.podR : AT.podL, -.45, 2.02, { ...det, side: k }));
  // front wing: four elements, the upper two painted
  [[-2.77, .072, .24, .04], [-2.57, .11, .16, .2], [-2.44, .157, .14, .36], [-2.34, .212, .12, .52]].forEach(([z, y, c, a], i) => { const g = foil(.93, u => { const q = Math.abs(u), nose = i > 1 ? Math.max(0, 1 - q / .14) : 0; return [z + .17 * q ** 1.7, y + .035 * q * q - .022 * Math.exp(-((q - .45) ** 2) / .03), c * (1 - .2 * q) * (1 - nose * .45), a * (1 - .3 * q)]; }, { thick: .07, camber: .06, ...fo }); if (i > 1) paint.push(wing(g, (u, x) => uvIn(AT.fw, (1 - u) / 2, 1 - (i - 2 + x) / 2))); else car.push(cf(g)); });
  // rear wing: main plane, DRS flap, beam wing
  paint.push(wing(foil(.478, u => [2.28, .79 - .07 * (1 - u ** 6) - .02 * u ** 10, .27, .2 + .08 * (1 - u ** 6)], { thick: .06, camber: .07, ...fo }), (u, x, low) => low ? uvIn(AT.rwM, (u + 1) / 2, 1 - x) : swatch(SW.dark)));
  const flap = wing(foil(.478, u => [2.5, .862 - .03 * (1 - u ** 6) - .05 * u ** 10, .17, .92], { thick: .065, camber: .05, ...fo }), (u, x, low) => low ? uvIn(AT.rwF, (u + 1) / 2, 1 - x) : swatch(SW.dark)); paint.push(flap);
  car.push(cf(foil(.44, u => [2.3, .415 + .025 * u * u, .17, .3], { thick: .07, camber: .07, ...fo })), cf(foil(.43, u => [2.42, .475 + .025 * u * u, .11, .7], { thick: .07, camber: .05, ...fo })));
  car.push(cf(capsule([0, .875, 2.44], [0, .9, 2.54], .014)), cf(strut([0, .73, 2.42], [0, .875, 2.47], .08, .018)));
  for (const k of [-1, 1]) {
    paint.push(panel(plate([[2.23, .7], [2.2, .84], [2.25, .925], [2.37, .975], [2.53, .99], [2.64, .965], [2.7, .9], [2.69, .76], [2.6, .62], [2.45, .57], [2.33, .6]], k * .487, .014, { holes: [[[2.42, .64], [2.56, .655], [2.6, .71], [2.47, .7]]] }), k, k > 0 ? AT.epR : AT.epL, 2.2, 2.7, .55, 1));
    car.push(cf(plate([[2.3, .62], [2.45, .585], [2.52, .46], [2.5, .3], [2.4, .3], [2.42, .46]], k * .482, .01)), cf(box(.02, .012, .16, k * .485, .99, 2.5)));
    for (const [y, z] of [[.33, .02], [.38, .0]]) car.push(cf(box(.09, .008, .05, k * .53, y, 2.44 + z, .35)));
  }
  car.push(cf(plate([[.98, .9], [1.5, .815], [2.04, .755], [2.1, .56], [1.6, .6], [1.1, .8]], 0, .012)));
  // floor, edge wing, fences, diffuser
  const half = [[.2, -.98], [.44, -.93], [.7, -.62], [.79, -.34], [.8, .4], [.77, .72], [.8, 1.02], [.74, 1.3], [.58, 1.45], [.53, 1.62], [.52, 2.1]];
  car.push(flat(slab([...half, ...half.slice().reverse().map(([x, z]) => [-x, z])], .05, .022), '#0f1012'), flat(box(.3, .014, 2.6, 0, .044, .2), '#4a3a2a'));
  for (const k of [-1, 1]) {
    car.push(cf(tube([[k * .73, .088, -.56], [k * .815, .1, -.2], [k * .815, .1, .45], [k * .79, .09, .74]], .008, ts / 2, 5)), cf(tube([[k * .79, .09, .8], [k * .83, .13, 1.02], [k * .76, .11, 1.28]], .01, ts >> 1, 5)));
    for (let i = 0; i < 4; i++) car.push(cf(box(.01, .03, .02, k * .795, .08, -.1 + i * .24)));
    paint.push(solid(tube([[k * .2, .08, -.985], [k * .44, .08, -.93], [k * .7, .08, -.62], [k * .79, .08, -.34], [k * .8, .08, .4], [k * .77, .08, .72], [k * .8, .08, 1.02], [k * .74, .08, 1.3]], .008, ts, 4), SW.accent));
    for (const [x, z, y] of [[.34, -.97, .26], [.47, -.89, .23], [.6, -.72, .19]]) car.push(cf(plate([[z, .06], [z + .04, y], [z + .3, y + .03], [z + .46, .17], [z + .46, .06]], k * x, .009, { yaw: k * .16 })));
    car.push(cf(plate([[1.62, .07], [2.05, .075], [2.55, .2], [2.56, .34], [2.2, .22], [1.75, .14]], k * .515, .012, { curved: false })));
    for (const x of [.13, .27, .4]) car.push(cf(plate([[1.98, .062], [2.54, .2], [2.54, .285], [2.12, .12]], k * x, .008, { curved: false })));
  }
  const ramp = (z0, y0, z1, y1) => cf(box(1.02, .01, Math.hypot(z1 - z0, y1 - y0), 0, (y0 + y1) / 2, (z0 + z1) / 2, -Math.atan2(y1 - y0, z1 - z0)));
  car.push(ramp(1.75, .07, 2.15, .14), ramp(2.15, .14, 2.52, .29), cf(box(1.04, .014, .025, 0, .298, 2.52)));
  // gearbox, crash structure, exhaust, rain light housing
  car.push(cf(between(new THREE.CylinderGeometry(.085, .16, .6, 14), [0, .34, 1.9], [0, .36, 2.5])), flat(box(.13, .17, .045, 0, .36, 2.515), BLK));
  for (let i = 0; i < 3; i++) for (let j = 0; j < 5; j++) car.push(flat(box(.014, .014, .006, -.022 + i * .022, .31 + j * .025, 2.54), '#3a0806'));
  car.push(flat(new THREE.CylinderGeometry(.062, .058, .3, ts / 2, 1, true).rotateX(Math.PI / 2).translate(0, .52, 2.33), '#77726a'), flat(new THREE.CylinderGeometry(.052, .048, .3, ts / 2, 1, true).scale(-1, 1, 1).rotateX(Math.PI / 2).translate(0, .52, 2.33), '#1a1512'), flat(new THREE.RingGeometry(.052, .062, ts / 2).translate(0, .52, 2.48), '#a59a88'), flat(new THREE.CircleGeometry(.05, 12).translate(0, .52, 2.3), '#030303'));
  car.push(cf(strut([0, .5, 2.25], [0, .73, 2.36], .12, .014)));
  const rr = (s, w, h, r) => s.moveTo(-w + r, -h).lineTo(w - r, -h).quadraticCurveTo(w, -h, w, -h + r).lineTo(w, h - r).quadraticCurveTo(w, h, w - r, h).lineTo(-w + r, h).quadraticCurveTo(-w, h, -w, h - r).lineTo(-w, -h + r).quadraticCurveTo(-w, -h, -w + r, -h); const ringShape = rr(new THREE.Shape(), .052, .088, .025); ringShape.holes.push(rr(new THREE.Path(), .042, .077, .018)); car.push(flat(new THREE.ExtrudeGeometry(ringShape, { depth: .014, bevelEnabled: false, curveSegments: 14 }).translate(0, .36, 2.532), '#8fb82a'));
  for (const k of [-1, 1]) car.push(cf(plate([[1.66, .14], [1.68, .5], [1.86, .6], [2.1, .52], [2.14, .2], [1.95, .12]], k * .555, .03), '#1c1e22'), cf(plate([[1.95, .1], [2.2, .13], [2.54, .27], [2.55, .4], [2.3, .3], [2.0, .24]], k * .42, .012, { curved: false }), '#1c1e22'), cf(box(.2, .012, .16, k * .36, .27, 2.4, -.34), '#1c1e22'));
  // suspension
  for (const k of [-1, 1]) {
    car.push(...[[[.14, .5, -1.98], [.66, .51, FA - .02]], [[.17, .52, -1.42], [.66, .51, FA + .04]], [[.14, .26, -2.02], [.67, .2, FA - .03]], [[.19, .24, -1.38], [.67, .2, FA + .04]], [[.16, .485, -1.68], [.64, .24, FA], .035, .02], [[.15, .4, -1.9], [.66, .39, FA - .1], .03, .016],
      [[.16, .46, 1.5], [.6, .5, RA - .03]], [[.1, .42, 2.1], [.6, .5, RA + .04]], [[.18, .22, 1.42], [.6, .2, RA - .05]], [[.08, .22, 2.12], [.6, .2, RA + .05]], [[.1, .36, RA], [.6, .36, RA], .045, .035], [[.15, .3, 1.62], [.58, .47, RA], .03, .02]]
      .map(([a, b, w, t]) => cf(strut([k * a[0], a[1], a[2]], [k * b[0], b[1], b[2]], w, t))));
    for (const [z, wx, h] of [[FA, .825, .1525], [RA, .785, .2025]]) {
      const inner = wx - h;
      car.push(cf(cyl(.205, .205, .07, k * (inner - .045), .36, z, ts / 2, 0, Math.PI / 2)), flat(cyl(.15, .15, .03, k * (inner - .09), .36, z, ts / 2, 0, Math.PI / 2), '#34363a'), flat(cyl(.05, .05, .1, k * (inner - .08), .36, z, 10, 0, Math.PI / 2), '#8c9198'));
      car.push(cf(plate([[z - .3, .2], [z - .22, .5], [z - .1, .54], [z - .12, .2]], k * (inner - .06), .03)), flat(box(.05, .2, .012, k * (inner - .07), .35, z - .285, .12), BLK));
      for (let i = 0; i < 4; i++) car.push(cf(box(.07, .007, .1, k * (inner - .05), .2 + i * .045, z + .17, -.25)));
      car.push(cf(tube([[k * (inner - .01), .44, z], [k * (inner + .03), .34, z - .24], [k * (inner - .02), .16, z - .2]], .007, 12, 5)));
    }
    // wheel wake deflector over the front tyre: two skins with a painted lip
    for (const [r, flip] of [[.392, 1], [.383, -1]]) car.push(cf(new THREE.CylinderGeometry(r, r, .085, ts / 2, 1, true, Math.PI / 2 - .575, 1.15).scale(flip, flip, flip).rotateZ(Math.PI / 2 * flip).translate(k * .7, .36, FA)));
    paint.push(solid(new THREE.TorusGeometry(.3875, .006, 5, ts / 2, 1.15).rotateZ(Math.PI / 2 - .575).rotateY(Math.PI / 2).translate(k * .743, .36, FA), SW.accent));
  }
  // cockpit: padded coaming, head rest, dash, driver
  const collar = [[-.218, .652, -.5], [-.222, .668, -.2], [-.23, .675, .1], [-.218, .685, .27], [-.145, .697, .4], [0, .702, .44], [.145, .697, .4], [.218, .685, .27], [.23, .675, .1], [.222, .668, -.2], [.218, .652, -.5]];
  car.push(cf(tube(collar, .031, ts, tr).scale(1, .55, 1).translate(0, .306, 0), '#26282c'), cf(box(.44, .05, .09, 0, .62, -.52, .12)), cf(box(.42, .2, .02, 0, .5, -.5)), flat(box(.44, .02, .96, 0, .405, -.04), BLK), flat(box(.34, .05, .34, 0, .445, -.02), '#23262d'));
  for (const k of [-1, 1]) {
    for (let i = 0; i < 5; i++) car.push(flat(cyl(.006, .006, .006, k * .228, .7, -.3 + i * .15, 6), '#aab0b6'));
    car.push(flat(strut([k * .1, .625, .1], [k * .065, .5, -.08], .05, .012), '#b8211d'), flat(strut([k * .065, .5, -.08], [k * .03, .44, -.2], .05, .012), '#b8211d'), flat(box(.05, .014, .04, k * .085, .565, .02, .75), '#b9bec4'));
    car.push(cf(capsule([k * .075, .65, .17], [k * .09, .632, .02], .022, tr), '#3a3d42'));
  }
  car.push(flat(capsule([-.11, .55, .19], [.11, .55, .19], .085, tr), '#dfe1dc'), cf(tube([[-.09, .66, .08], [-.095, .675, .18], [0, .687, .25], [.095, .675, .18], [.09, .66, .08]], .022, ts / 2, tr)));
  // halo, mirrors, camera, roll hoop, antenna, sensors
  paint.push(hoopTube(HALO, .029, .78, ts * 2, own ? 18 : 8));
  car.push(cf(strut([0, .915, -.445], [0, .645, -.67], .075, .02)));
  paint.push(solid(tube([[-.205, .93, -.21], [-.095, .946, -.39], [0, .95, -.452], [.095, .946, -.39], [.205, .93, -.21]], .007, ts, 6), SW.base));
  for (const k of [-1, 1]) {
    car.push(cf(box(.03, .005, .07, k * .222, .928, -.2, 0, k * .55)), cf(box(.04, .005, .04, k * .285, .83, .24, -.5)));
    const m = V(k * .575, .74, -.385);
    const shell = new THREE.SphereGeometry(1, ts >> 1, 10, Math.PI, Math.PI), sp = shell.attributes.position; for (let i = 0; i < sp.count; i++) { const f = v => Math.sign(v) * Math.abs(v) ** .65; sp.setXYZ(i, f(sp.getX(i)) * .108, f(sp.getY(i)) * .041, f(sp.getZ(i)) * .075); } shell.computeVertexNormals();
    paint.push(solid(shell.translate(m.x, m.y, m.z + .012), SW.white));
    { const back = Array.from({ length: 24 }, (_, i) => { const a = i / 24 * TAU, f = v => Math.sign(v) * Math.abs(v) ** .65; return new THREE.Vector2(f(Math.cos(a)) * .106, f(Math.sin(a)) * .04); }); car.push(flat(new THREE.ShapeGeometry(new THREE.Shape(back)).translate(m.x, m.y, m.z + .015), '#101114')); }
    car.push(cf(strut([k * .29, .635, -.37], [k * .51, .715, -.385], .05, .01)), cf(strut([k * .53, .6, -.36], [k * .575, .7, -.385], .035, .01)), flat(rod([k * .66, .79, -.4], [k * .66, .83, -.41], .0035, 5), '#8c9198'));
    car.push(cf(rod([k * .17, .63, -.56], [k * .17, .7, -.575], .005, 5)), flat(box(.016, .016, .03, k * .17, .708, -.578), '#8c9198'));
  }
  car.push(cf(cyl(.014, .018, .06, 0, .992, .62)), flat(box(.06, .045, .15, 0, 1.038, .61), '#e8c21c'), flat(box(.2, .012, .035, 0, 1.038, .6), BLK), flat(box(.03, .02, .03, 0, 1.038, .53), BLK), flat(box(.012, .025, .025, 0, 1.072, .63), '#d8261e'));
  const hoop = new THREE.Shape().absellipse(0, 0, .083, .098, 0, TAU); hoop.holes.push(new THREE.Path().absellipse(0, -.004, .062, .074, 0, TAU, true));
  paint.push(solid(new THREE.ExtrudeGeometry(hoop, { depth: .035, bevelEnabled: false, curveSegments: ts >> 1 }).translate(0, .852, .415), SW.base));
  car.push(flat(new THREE.CircleGeometry(.5, ts / 2).scale(.13, .155, 1).rotateY(Math.PI).translate(0, .85, .434), '#030303'));
  car.push(flat(rod([0, .65, -.8], [0, .875, -.825], .0035, 5), '#1a1b1d'), flat(box(.014, .026, .05, 0, .66, -.8), BLK), flat(rod([0, .34, -2.38], [0, .415, -2.4], .005, 6), '#9aa0a6'), flat(rod([0, .415, -2.4], [0, .415, -2.52], .005, 6), '#9aa0a6'));
  for (const k of [-1, 1]) {
    car.push(cf(box(.03, .022, .09, k * .15, .345, -2.28, .1, k * .1)), flat(box(.018, .014, .006, k * .155, .345, -2.327), '#33465a'));
    car.push(cf(strut([k * .06, .175, -2.55], [k * .085, .09, -2.57], .15, .014)));
    // sidepod inlet lip
    const q = Array.from({ length: 32 }, (_, i) => { const a = i / 32 * TAU, f = t => Math.sign(t) * Math.abs(t) ** .55; return V(f(Math.cos(a)) * .175, f(Math.sin(a)) * .064, 0); });
    car.push(flat(new THREE.ShapeGeometry(new THREE.Shape(q.map(p => new THREE.Vector2(p.x, p.y)))).rotateY(Math.PI).translate(k * .405, .536, -.447), '#030304'), cf(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(q, true), ts, .009, 5, true).translate(k * .405, .536, -.447)));
    car.push(cf(box(.3, .006, .012, k * .41, .528, -.455)));
    // front endplate and flap adjusters
    paint.push(panel(plate([[-2.74, .045], [-2.76, .15], [-2.62, .255], [-2.4, .32], [-2.2, .315], [-2.17, .12], [-2.22, .045]], k * .945, .016, { yaw: -k * .07 }), k, k > 0 ? AT.feR : AT.feL, -2.78, -2.16, .03, .34));
    car.push(cf(plate([[-2.78, .04], [-2.5, .045], [-2.16, .075], [-2.18, .04]], k * .97, .05, { yaw: -k * .07, curved: false })));
    for (const x of [.36, .66]) car.push(flat(cyl(.009, .009, .05, k * x, .252 + .03 * x * x, -2.3 + .1 * x, 8, .5), '#b9bec4'));
  }
  if (own) for (const k of [-1, 1]) {
    for (let i = 0; i < 9; i++) car.push(flat(cyl(.007, .007, .006, k * (.8 - (i > 6 ? .06 : 0)), .074, -.3 + i * .2, 6), '#8c9198'));
    for (let i = 0; i < 5; i++) car.push(flat(cyl(.005, .005, .004, k * .496, .72 + i * .05, 2.27 + i * .004, 6, 0, Math.PI / 2), '#aab0b6'), flat(cyl(.005, .005, .004, k * .955, .08 + i * .042, -2.3, 6, 0, Math.PI / 2), '#aab0b6'));
  }
  const arms = own ? armPart(28, 13, true) : armPart(14, 8, false); poseArms(arms.userData, wristsAt(0), arms, 0);
  car.push(arms);
  const lon = g => { g = g.toNonIndexed(); const p = g.attributes.position, uv = []; for (let i = 0; i < p.count; i += 3) { const a = [0, 1, 2].map(j => (Math.atan2(p.getX(i + j), p.getZ(i + j) - .12) / TAU + 1) % 1), wrap = Math.max(...a) - Math.min(...a) > .5; a.forEach((u, j) => uv.push(uvIn(AT.helmet, wrap && u < .5 ? 1 : u, Math.acos(Math.min(1, Math.max(-1, (p.getY(i + j) - .775) / .137))) / Math.PI))); } return set(g, '#ffffff', (x, y, z, i) => uv[i]); };
  const shell = new THREE.SphereGeometry(.128, own ? 48 : 24, own ? 32 : 16); { const p = shell.attributes.position; for (let i = 0; i < p.count; i++) { let x = p.getX(i) * .96, y = p.getY(i) * 1.02, z = p.getZ(i) * 1.13; const low = Math.max(0, -y / .13); if (z < 0) z *= 1 + low * .16; x *= 1 - low * low * .2; if (y < -.1) y = -.1 - (y + .1) * .2; p.setXYZ(i, x, y + .775, z + .12); } shell.computeVertexNormals(); }
  const helmet = [lon(shell), solid(box(.17, .008, .05, 0, .812, -.005, .12), SW.black)];
  if (!own) return { paint: merge([...paint, ...helmet]), carbon: merge(car), helmet: null };
  const at = a => a.reduce((n, g) => n + g.attributes.position.count, 0);
  return { paint: merge(paint), carbon: merge(car), helmet: merge(helmet), flap: [at(paint.slice(0, paint.indexOf(flap))), flap.attributes.position.count], arms: { ...arms.userData, at: at(car) - arms.attributes.position.count } };
};

const hubGeo = () => {
  const g = [], out = [[-.105, .062], [-.05, .07], [.05, .07], [.105, .062], [.12, .02], [.105, -.05], [.06, -.064], [.035, -.045], [-.035, -.045], [-.06, -.064], [-.105, -.05], [-.12, .02]];
  g.push(cf(new THREE.ExtrudeGeometry(new THREE.Shape(out.map(p => new THREE.Vector2(...p))), { depth: .016, bevelEnabled: true, bevelSize: .006, bevelThickness: .005, bevelSegments: 2 }).translate(0, 0, -.008)));
  g.push(flat(box(.104, .064, .004, 0, .008, .012), '#07090b'), flat(rod([0, -.005, -.01], [0, -.02, -.14], .022, 10), '#24262b'));
  for (const k of [-1, 1]) {
    g.push(flat(tube([[k * .095, .06, 0], [k * .13, .05, .004], [k * .14, 0, .008], [k * .125, -.052, .004], [k * .09, -.06, 0]], .016, 24, 10), '#26282d'), flat(box(.05, .09, .006, k * .085, .0, -.022), '#3a3d42'));
    for (const [c, x, y] of [['#e4312b', .072, .042], ['#ffd21f', .08, .012], ['#3fb3ff', .068, -.016], ['#35d46a', .088, -.026]]) g.push(flat(cyl(.008, .008, .012, k * x, y, .018, 12, Math.PI / 2), c));
    g.push(flat(cyl(.015, .015, .016, k * .046, -.036, .018, 14, Math.PI / 2), '#b9bec4'), flat(box(.004, .016, .006, k * .046, -.03, .028), '#111'));
    // gloved hand wrapped round the grip
    const x = k * .137, arc = (R, r, y, from, sweep, c) => g.push(flat(new THREE.TorusGeometry(R, r, 7, 12, sweep).rotateZ(from).rotateX(-Math.PI / 2).translate(x, y, 0), c));
    for (let i = 0; i < 4; i++) { const y = .03 - i * .019; arc(.0245, .0092 - i * .0003, y, k > 0 ? -1.35 : Math.PI - 1.9, 3.25, i % 2 ? '#d5d8d2' : '#e8eae5'); arc(.0262, .0035, y, k > 0 ? .45 : Math.PI - .95, .5, '#1d1f23'); }
    g.push(flat(new THREE.SphereGeometry(.031, 16, 12).scale(.95, 1.35, .62).translate(x + k * .006, -.004, .028), '#e8eae5'), flat(new THREE.SphereGeometry(.022, 12, 8).scale(1, 1.8, .4).translate(x + k * .008, -.004, .047), '#1d1f23'));
    g.push(flat(capsule([x - k * .004, .02, .036], [x - k * .022, .046, .024], .0115, 8), '#e8eae5'), flat(capsule([x - k * .022, .046, .024], [x - k * .044, .05, .016], .0095, 8), '#1d1f23'), flat(capsule([x + k * .008, -.022, .036], [k * .15, -.058, .07], .027, 10), '#1d1f23'));
  }
  return merge(g);
};

// sky-only reflections get a dark road below and a dim treeline at the horizon
const ground = m => { m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <envmap_physical_pars_fragment>', `vec3 carGround(float y){ vec3 c = mix(vec3(.22, .21, .19), vec3(1.), smoothstep(-.1, .1, y)); return c * (1. - .5 * exp(-pow((y - .07) / .06, 2.))) * (1. + .6 * smoothstep(.3, .9, y)); }\n` + THREE.ShaderChunk.envmap_physical_pars_fragment.replace('return PI * envMapColor.rgb * envMapIntensity;', 'return PI * envMapColor.rgb * envMapIntensity * carGround(worldNormal.y * .6 + .15);').replace('return envMapColor.rgb * envMapIntensity;', 'return envMapColor.rgb * envMapIntensity * carGround(reflectVec.y) * 1.5;')); }; return m; };
const spinBlur = m => { const base = m.onBeforeCompile; m.userData.blur = { value: 0 }; m.onBeforeCompile = s => { base(s); s.uniforms.uBlur = m.userData.blur; s.fragmentShader = 'uniform float uBlur;\n' + s.fragmentShader.replace('#include <map_fragment>', `{ vec4 sum = vec4(0.); vec2 gx = vec2(uBlur / 9., 0.) + dFdx(vMapUv), gy = dFdy(vMapUv); for (int i = 0; i < 9; i++) sum += textureGrad(map, vMapUv + vec2(uBlur * (float(i) / 8. - .5), 0.), gx, gy); diffuseColor *= sum / 9.; }`); }; return m; };
const cache = {};
const shared = () => cache.shared || (cache.shared = (() => {
  const [map, rough, normal] = weave(), wheels = {};
  return {
    finish: finishSheet(),
    carbon: ground(new THREE.MeshPhysicalMaterial({ vertexColors: true, map, roughnessMap: rough, clearcoatMap: rough, normalMap: normal, normalScale: new THREE.Vector2(.45, .45), roughness: .55, metalness: .2, clearcoat: .35, clearcoatRoughness: .28 })),
    wheel: c => { const [map, roughnessMap] = wheels[c] || (wheels[c] = wheelSheet(c)); return spinBlur(ground(new THREE.MeshStandardMaterial({ map, roughnessMap, roughness: .95, metalness: .08 }))); },
    fx: fxGeo(),
    led: new THREE.MeshBasicMaterial({ map: ledSheet(), color: new THREE.Color(2.2, 1.6, 1.6) }),
  };
})());
const geo = own => cache[own] || (cache[own] = { ...bodyGeo(own), wheels: [wheelGeo(.305, own ? 54 : 30), wheelGeo(.405, own ? 54 : 30)] });

export function makeF1(c1 = '#0a5a3a', c2 = '#e9ece6', c3 = '#c9302a', own = false) {
  const root = new THREE.Group(), L = liveryFor(c1, c2, c3), S = shared(), G = geo(own);
  const paint = ground(new THREE.MeshPhysicalMaterial({ vertexColors: true, map: livery(L, own ? 2048 : 1024), roughnessMap: S.finish, metalnessMap: S.finish, roughness: 1, metalness: 1, clearcoat: .9, clearcoatRoughness: .05 })), carbon = S.carbon, rubber = S.wheel(['1', '3', '5'].includes(L.n[0]) ? '#e8332a' : '#ffd21f');
  const body = new THREE.Group(), fxm = fxMat(), U = fxm.uniforms; root.add(body);
  const add = (g, m, p = body) => { const o = new THREE.Mesh(g, m); o.castShadow = o.receiveShadow = true; p.add(o); return o; };
  const geoPaint = G.paint, geoCarbon = G.carbon;
  add(geoPaint, paint); add(geoCarbon, carbon);
  const helmet = G.helmet ? add(G.helmet, paint) : new THREE.Object3D();
  const fx = new THREE.Mesh(S.fx, fxm); fx.renderOrder = 2; root.add(fx);
  const wheels = [[-.825, FA, 0], [.825, FA, 0], [-.785, RA, 1], [.785, RA, 1]].map(([x, z, w], i) => { const piv = new THREE.Group(), m = add(G.wheels[w], rubber, piv); piv.position.set(x, .336, z); root.add(piv); return { piv, m, front: i < 2 }; });
  const rain = new THREE.Mesh(new THREE.PlaneGeometry(.074, .14), S.led); rain.position.set(0, .36, 2.548); body.add(rain);
  const flame = new THREE.Mesh(new THREE.ConeGeometry(.04, .24, 10).rotateX(Math.PI / 2).translate(0, 0, .12), new THREE.MeshBasicMaterial({ color: '#ff9a4a', transparent: true, opacity: .35, blending: THREE.AdditiveBlending, depthWrite: false })); flame.position.set(0, .52, 2.47); body.add(flame);
  const out = { root, body, wheels, rain, flame, helmet, color: L.base, mats: [paint, carbon, rubber] };
  let heat = 0, open = 0, steered = 0, clock = 0, hub = null, drs = () => {}, arms = () => {};
  // s: { dt, v, ax, ay, steer, brake, boost, sky, behind: [[right, metres back, colour]] }
  out.animate = ({ dt, v = 0, ax = 0, ay = 0, steer = 0, brake = false, boost = false, sky, behind }) => {
    clock += dt; const f = Math.min(1, v / 90), buzz = Math.sin(clock * 47) * Math.sin(clock * 31) * f * f;
    body.position.y = -.016 * f * f + buzz * .0035; body.rotation.set(Math.max(-.014, Math.min(.008, ax * .00032)), 0, Math.max(-.022, Math.min(.022, ay * .0005))); body.updateMatrix();
    wheels.forEach((w, i) => w.piv.position.y = .336 + (i < 2 ? 1 : .6) * buzz * .0016);
    rubber.userData.blur.value = .11 * Math.min(1, Math.max(0, (v - 8) / 55));
    heat = brake && v > 12 ? Math.min(1, heat + dt * 1.8) : Math.max(0, heat - dt * .7); U.heat.value = heat; U.bodyM.value.copy(body.matrix); U.roll.value = (U.roll.value + v * dt * .6) % 997;
    if (sky) { U.top.value.copy(sky.u.top.value); U.hor.value.copy(sky.u.hor.value); U.night.value = sky.night; }
    U.blobs.value.forEach((b, i) => { const c = behind?.[i]; if (!c) return b.z = 0; const [dx, back, col] = c, side = dx < 0 ? -1 : 1; b.set(Math.max(-.9, Math.min(.9, dx / back * 2.6 - side * .3)), .3 - 3 / back, Math.min(.85, 6 / back), side); U.tint.value[i].set(col); });
    if (!hub) return;
    const to = boost ? 1 : 0; if (open !== to) { open = Math.max(0, Math.min(1, open + (to ? 7 : -9) * dt)); drs(open); }
    steered += (steer - steered) * Math.min(1, dt * 18); hub.rotation.z = -steered * .55; arms(steered);
    helmet.rotation.set(Math.max(-.08, Math.min(.05, ax * .0022)), Math.max(-.12, Math.min(.12, -ay * .003)), Math.max(-.16, Math.min(.16, ay * .0036)));
    const pivot = V(0, .66, .12); helmet.position.copy(pivot).sub(pivot.clone().applyEuler(helmet.rotation)); helmet.position.x += .042 - ay * .0004; helmet.position.y += buzz * .002;
  };
  if (!own) return out;
  hub = new THREE.Group(); hub.position.copy(HUB.position); hub.rotation.x = HUB.rotation.x; body.add(hub);
  add(cache.hub || (cache.hub = hubGeo()), carbon, hub);
  { const [at, count] = G.flap, attrs = ['position', 'normal'].map(k => geoPaint.attributes[k]), base = attrs.map(a => a.array.slice(at * 3, (at + count) * 3)), pivot = V(0, .997, 2.603), m = new THREE.Matrix4(), p = V();
    drs = o => { m.makeRotationX(.74 * o); attrs.forEach((a, k) => { for (let i = 0; i < count; i++) { p.fromArray(base[k], i * 3); if (!k) p.sub(pivot); p.applyMatrix4(m); if (!k) p.add(pivot); a.setXYZ(at + i, p.x, p.y, p.z); } a.needsUpdate = true; }); }; }
  { let shown = null; arms = st => { if (shown !== null && Math.abs(st - shown) < .002) return; shown = st; poseArms(G.arms, wristsAt(st), geoCarbon, G.arms.at); geoCarbon.attributes.position.needsUpdate = geoCarbon.attributes.normal.needsUpdate = true; }; arms(0); }
  const face = document.createElement('canvas'); face.width = 256; face.height = 144; const ft = new THREE.CanvasTexture(face); ft.colorSpace = THREE.SRGBColorSpace; const screen = new THREE.MeshBasicMaterial({ map: ft, transparent: true, opacity: 0, blending: THREE.NoBlending }); hub.add(new THREE.Mesh(new THREE.PlaneGeometry(.096, .054).translate(0, .008, .0146), screen)); let shown = '';
  const dash = (gear, kmh, rpm) => { const n = Math.round(rpm * 15), k = `${gear}|${kmh}|${n}`; if (k === shown) return; shown = k; const x = face.getContext('2d'); x.fillStyle = '#05080a'; x.fillRect(0, 0, 256, 144); for (let i = 0; i < 15; i++) { x.fillStyle = i < n ? (i < 5 ? '#35d46a' : i < 10 ? '#ff3b2e' : '#6f7bff') : '#1c2226'; x.fillRect(9 + i * 16, 8, 12, 12); } x.fillStyle = '#fff'; x.textAlign = 'center'; x.font = '700 92px sans-serif'; x.fillText(gear, 128, 112); x.font = '700 40px sans-serif'; x.fillText(kmh, 48, 84); x.fillStyle = '#35d46a'; x.fillText('ERS', 208, 62); x.fillStyle = '#ffd21f'; x.font = '700 26px sans-serif'; x.fillText(L.n, 208, 112); x.fillStyle = '#7d8a94'; x.font = '600 18px sans-serif'; x.fillText('km/h', 48, 108); ft.needsUpdate = true; };
  return Object.assign(out, { hub, dash });
}
