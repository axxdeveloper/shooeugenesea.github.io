import * as THREE from 'three';
import { geo, noise, rng, clamp, lerp, smooth } from './track.js';
import { box, cyl, merge, paint } from './cars.js';
import { height } from './relief.js';
const std = o => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .8, ...o });
const lamp = { value: 0 }, floodlit = std({ side: THREE.DoubleSide }); floodlit.onBeforeCompile = s => { s.uniforms.lamp = lamp; s.fragmentShader = 'uniform float lamp;\n' + s.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += vColor * lamp * .75;'); };
const mat = std({ side: THREE.DoubleSide }), rock = std({ roughness: 1, side: THREE.DoubleSide }), glow = std({ emissive: '#fff', emissiveIntensity: 0 });
const tube = (a, b, r, c, seg = 5) => { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A); return paint(new THREE.CylinderGeometry(r, r, d.length(), seg, 1, true).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())).translate((A.x + B.x) / 2, (A.y + B.y) / 2, (A.z + B.z) / 2), c); };
const ball = (r, x, y, z, c, sx = 1, sy = 1, sz = 1) => paint(new THREE.SphereGeometry(r, 16, 10).scale(sx, sy, sz).translate(x, y, z), c);
const dome = (r, x, y, z, c, sy = 1) => paint(new THREE.SphereGeometry(r, 24, 8, 0, 7, 0, Math.PI / 2).scale(1, sy, 1).translate(x, y, z), c);
const mesh = (g, list, m = mat) => { const q = new THREE.Mesh(merge(list), m); q.castShadow = false; q.receiveShadow = false; g.add(q); return q; };
// windowed block: floors as alternating wall and glass bands, so towers read at a distance
const block = (out, x, z, y, w, h, d, wall, glass, ry = 0) => { const n = Math.max(1, Math.round(h / 3.6)), f = h / n, place = g => out.push(g.rotateY(ry).translate(x, y, z)); for (let i = 0; i < n; i++) { place(box(w, f * .45, d, 0, i * f + f * .23, 0, wall)); place(box(w * .96, f * .55, d * .96, 0, i * f + f * .72, 0, glass)); } for (const a of [-1, -.33, .33, 1]) for (const b of [-1, 1]) place(box(.9, h, .5, a * (w / 2 - .45), h / 2, b * d / 2, wall)); place(box(w * .9, 1.4, d * .9, 0, h + .7, 0, wall)); place(box(w * .3, 4, d * .3, 0, h + 3, 0, '#8f9092')); };

const huoyan = function* (g, o, T, tools) {
  const NX = 230, NZ = 160, C = 10, v = [], c = [], ix = [], hs = [], col = new THREE.Color(), crest = [];
  const pal = ['#a58c69', '#8b7354', '#b5a484', '#7c664c', '#96805f'].map(h => new THREE.Color(h)), green = new THREE.Color('#34492a'), green2 = new THREE.Color('#4a5c32'), sand = new THREE.Color('#b9ad92');
  const ridge = (x, z) => 1 - Math.abs(noise(x, z) * 2 - 1);
  for (let j = 0; j <= NZ; j++) for (let i = 0; i <= NX; i++) {
    if (!i && j && j % 24 === 0) yield;
    const X = (i - NX / 2) * C, Z = (j - NZ / 2) * C, x = o.x + X, z = o.z + Z, q = T.near(x, z), e = Math.hypot(X / (NX * C / 2), Z / (NZ * C / 2));
    const m = (1 - smooth(.55, 1, e + (noise(x / 210, z / 210) - .5) * .5)) * smooth(230, 430, q.dist);
    const warp = noise(x / 90, z / 90) * 2.6, a = ridge((x + z * .45) / 72 + warp, z / 480), b = ridge((x + z * .3) / 27 + warp * 2, z / 170), k = a ** 2.4 * .72 + b ** 3 * .28;
    const h = height(x, z) + m * (k * 185 + 45) - (m < .02 ? 8 : -3);
    v.push(X, h - o.y, Z); hs.push([k, m, x, z, h]);
  }
  yield;
  for (let j = 0; j <= NZ; j++) for (let i = 0; i <= NX; i++) {
    if (!i && j && j % 50 === 0) yield;
    const n = j * (NX + 1) + i, [k, m, x, z, h] = hs[n], bare = smooth(-260, 260, z - o.z + (noise(x / 150, 3) - .5) * 300) * smooth(.12, .4, m) * (1 - smooth(.66, .85, k) * smooth(.4, .55, noise(x / 45, z / 45))) * (1 - .85 * smooth(.62, .74, noise(x / 120 + 7, z / 120)));
    col.copy(pal[Math.floor(noise(h / 7 + noise(x / 160, z / 160) * 3, 3.3) * 4.99)]).multiplyScalar(.42 + .95 * k + .4 * (noise(x / 11, z / 11) - .5));
    if (k < .14) col.lerp(sand, .7);
    const gr = (noise(x / 30, z / 30) > .5 ? green : green2);
    col.lerp(gr, 1 - bare); c.push(col.r, col.g, col.b);
    if (bare < .5 && m > .1 && (i * 7 + j * 13) % 5 === 0) crest.push([x - o.x, h - o.y - 1, z - o.z]);
    if (i < NX && j < NZ) ix.push(n, n + NX + 1, n + 1, n + 1, n + NX + 1, n + NX + 2);
  }
  yield;
  const b = new THREE.BufferGeometry(); b.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); b.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); b.setIndex(ix); b.computeVertexNormals(); g.add(new THREE.Mesh(b, rock));
  const t = new THREE.InstancedMesh(tools.TREES[2][0], tools.leaf, crest.length), M4 = new THREE.Matrix4(); crest.forEach(([x, y, z], i) => { const s = 1.3 + (i % 5) * .25; t.setMatrixAt(i, M4.makeScale(s, s, s).setPosition(x, y, z)); }); t.computeBoundingSphere(); g.add(t);
};
const lihpao = function* (g, o, T, tools) {
  const p = [], R = 56, hub = 66, white = '#eef1f2', blue = '#2b5fb8', at = (a, r, x = 0) => [x, hub + Math.sin(a) * r, Math.cos(a) * r];
  for (let i = 0; i < 48; i++) { const a = i / 48 * 6.283, b = (i + 1) / 48 * 6.283; for (const x of [-2.2, 2.2]) { p.push(tube(at(a, R, x), at(b, R, x), 1.3, white), tube(at(a, R * .84, x), at(b, R * .84, x), .85, white), tube(at(a, R * .42, x), at(b, R * .42, x), .6, white)); if (i % 2 === 0) p.push(tube([x, hub, 0], at(a, R, x), .5, white, 3)); } p.push(tube(at(a, R, -2.2), at(a, R, 2.2), .2, white, 3), tube(at(a, R * .84, 0), at(b, R, 0), .14, white, 3)); }
  for (let i = 0; i < 40; i++) { const a = i / 40 * 6.283, [, y, z] = at(a, R + 2.6); p.push(box(3.6, 3.4, 3.2, 0, y - .6, z, '#c8262c'), box(3.7, 1.3, 3.3, 0, y - .4, z, '#2a3540'), ball(1.9, 0, y + 1.1, z, '#d8383c', 1, .45, .95)); }
  yield;
  p.push(cyl(7, 7, 8, 0, hub, 0, white, 16, 0, Math.PI / 2));
  for (const x of [-7, 7]) { for (const z of [-26, 26]) { p.push(tube([x * 2.2, 0, z], [x * .65, hub, z * .04], 1.1, blue, 8)); } for (let k = 1; k < 5; k++) { const t = k / 5, X = lerp(x * 2.2, x * .65, t), Z = lerp(26, 1, t); p.push(tube([X, hub * t, -Z], [X, hub * t, Z], .4, blue), tube([X, hub * t, -Z], [lerp(x * 2.2, x * .65, t - .2), hub * (t - .2), lerp(26, 1, t - .2)], .3, blue)); } }
  yield;
  const wheel = mesh(g, p, floodlit); wheel.position.y = 6; wheel.userData.main = true; if (o.v) wheel.rotation.y = Math.atan2(-o.v[1], o.v[0]);
  yield;
  const q = [], Rn = rng(41), pastel = ['#e8a9a0', '#efd79a', '#f0b9c4', '#e9dcc4', '#c7d6c0', '#e2946f'];
  for (let i = 0; i < 34; i++) { const x = (Rn() - .5) * 150, z = (Rn() - .5) * 300, w = 14 + Rn() * 18, d = 12 + Rn() * 16, h = 9 + Rn() * 12, y = height(o.x + x, o.z + z) - o.y; if (Math.abs(z) < 45 && Math.abs(x) < 25) continue; const c = pastel[i % 6]; q.push(box(w, h, d, x, y + h / 2, z, c), box(w + .6, .9, d + .6, x, y + h, z, '#f4efe2')); for (let k = -w / 2 + 2; k < w / 2 - 1; k += 3.4) for (let f = 2.5; f < h - 1; f += 3.6) q.push(box(1.5, 1.9, d + .2, x + k, y + f, z, '#44566a')); q.push(cyl(.1, Math.min(w, d) * .66, 5, x, y + h + 2.9, z, '#5c7488', 4)); if (i % 5 === 0) q.push(cyl(4, 4.6, h + 9, x + w / 2, y + (h + 9) / 2, z, c, 12), dome(4.6, x + w / 2, y + h + 9, z, '#3f7f96', 1.3), cyl(.1, .5, 4, x + w / 2, y + h + 16, z, '#e8c25a', 6)); }
  yield;
  const path = new THREE.CatmullRomCurve3([[0, 6], [10, 46], [34, 8], [58, 33], [70, 12], [46, 24], [22, 6]].map(([u, h], i) => new THREE.Vector3(i < 5 ? 30 + u * .25 : 62, h, 70 + (i < 5 ? u * 1.7 : u * 1.6))), true), pts = path.getSpacedPoints(130);
  for (let i = 0; i < 130; i++) { const a = pts[i], b = pts[i + 1]; for (const k of [-1, 1]) q.push(tube([a.x + k, a.y, a.z], [b.x + k, b.y, b.z], .35, '#d9472b')); if (i % 4 === 0) q.push(tube([a.x, 0, a.z], [a.x, a.y - .5, a.z], .45, '#e9e5da'), tube([a.x - 1, a.y, a.z], [a.x + 1, a.y, a.z], .25, '#d9472b')); }
  mesh(g, q);
  const n = 70, palm = new THREE.InstancedMesh(tools.palm, tools.prop, n), M4 = new THREE.Matrix4(); for (let i = 0; i < n; i++) { const x = (Rn() - .5) * 180, z = (Rn() - .5) * 320; palm.setMatrixAt(i, M4.makeScale(1, .9 + Rn() * .4, 1).setPosition(x, height(o.x + x, o.z + z) - o.y, z)); } palm.computeBoundingSphere(); g.add(palm);
};
const towers = (seed, n, rx, rz, h0, h1, cols, stepped) => function* (g, o, T) {
  let p = []; const R = rng(seed);
  for (let i = 0; i < n; i++) { if (i && i % 6 === 0 && p.length) { mesh(g, p); p = []; yield; } const x = (R() - .5) * rx, z = (R() - .5) * rz, q = T.near(o.x + x, o.z + z); if (q.dist < 140) continue; const h = h0 + R() ** 1.6 * (h1 - h0), w = 18 + R() * 12, y = height(o.x + x, o.z + z) - o.y - 2, c = cols[R() * cols.length | 0], ry = R() < .5 ? 0 : .4; block(p, x, z, y, w, h, w * (.6 + R() * .3), c, R() < .5 ? '#4d6478' : '#5a6468', ry); if (stepped && R() < .5) block(p, x, z, y + h, w * .55, h * .14, w * .4, c, '#4d6478', ry); }
  if (p.length) mesh(g, p);
};
const hospital = (g, o) => { const p = [], y = height(o.x, o.z) - o.y - 2; for (const [x, z, w, h, d] of [[-24, -20, 38, 116, 22], [24, -20, 38, 116, 22], [0, 20, 84, 52, 26], [50, 14, 18, 70, 24], [-50, 14, 18, 44, 26]]) block(p, x, z, y, w, h, d, '#e6dccb', '#51626c'); for (const x of [-24, 24]) p.push(box(30, 7, .6, x, y + 110, -31.6, '#2e7d4f'), box(3, 11, .7, x, y + 99, -31.7, '#c8362c'), box(11, 3, .7, x, y + 99, -31.7, '#c8362c')); mesh(g, p); if (o.v) g.rotation.y = Math.atan2(-o.v[0], -o.v[1]); };
const fabs = (g, o, T) => {
  const p = [], R = rng(77);
  for (let i = 0; i < 16; i++) { const x = (i % 4 - 1.5) * 190 + R() * 40, z = (Math.floor(i / 4) - 1.5) * 150 + R() * 30, q = T.near(o.x + x, o.z + z); if (q.dist < 180) continue; const w = 110 + R() * 50, d = 70 + R() * 30, h = 26 + R() * 16, y = height(o.x + x, o.z + z) - o.y - 3, c = ['#e6e8ea', '#d3d8dc', '#c9d2d6', '#eceae4'][i % 4];
    p.push(box(w, h, d, x, y + h / 2, z, c), box(w + .4, 3, d + .4, x, y + h * .72, z, i % 3 ? '#3d6f9e' : '#7d8a92'), box(w * .9, 2, d * .9, x, y + h + 1, z, '#aeb4b8'));
    for (let k = -w / 2 + 6; k < w / 2; k += 9) p.push(box(.5, h, d + .5, x + k, y + h / 2, z, '#aab2b8'));
    for (let k = 0; k < 14; k++) p.push(box(6 + R() * 8, 3 + R() * 4, 6 + R() * 6, x + (R() - .5) * w * .8, y + h + 3, z + (R() - .5) * d * .7, '#b9bfc3'));
    for (let k = 0; k < 4; k++) p.push(cyl(1.3, 1.3, 16, x - w * .3 + k * 8, y + h + 8, z - d * .3, '#d9dcde', 8));
    if (i % 3 === 0) p.push(ball(8, x + w / 2 + 12, y + 9, z, '#e9ecee')); }
  mesh(g, p);
};
const buddha = (g, o) => {
  let top = 0; for (let a = -200; a <= 200; a += 50) for (let b = -200; b <= 200; b += 50) top = Math.max(top, height(o.x + a, o.z + b)); const p = [], y = top - o.y, k = '#2f2a27';
  const hill = [cyl(18, 44, top - height(o.x, o.z) + 8, 0, y - (top - height(o.x, o.z)) / 2 - 4, 0, '#3c5328', 14)];
  p.push(cyl(15, 17, 7, 0, y + 3.5, 0, '#b9b2a4', 8), cyl(11, 13, 4, 0, y + 9, 0, '#7b3f30', 8));
  for (let i = 0; i < 18; i++) { const a = i / 18 * 6.283; p.push(ball(2.6, Math.cos(a) * 9.6, y + 12, Math.sin(a) * 9.6, '#4a423a', .8, 1.2, .8)); }
  p.push(ball(9, 0, y + 14.5, 0, k, 1.15, .42, 1.15), ball(6, -.6, y + 20, 0, k, .85, 1.15, 1.05), ball(3.2, -.2, y + 25.5, 0, k, 1, .7, 1.9), ball(3.1, 0, y + 30, 0, k, .95, 1.15, .95), ball(1.3, 0, y + 33.6, 0, k));
  for (const s of [-1, 1]) p.push(tube([0, y + 25, s * 5], [1.5, y + 18, s * 6], 1.5, k, 8), tube([1.5, y + 18, s * 6], [6, y + 16.5, s * 1.2], 1.2, k, 8), ball(.6, 0, y + 30, s * 3.1, k, 1, 2.6, 1));
  block(p, -55, 40, y - 3, 34, 16, 20, '#c8452f', '#5a3a30'); for (let i = 0; i < 3; i++) p.push(cyl(3, 20 - i * 4, 3.4, -55, y + 15 + i * 4.5, 40, '#d98a2b', 4));
  for (let i = 0; i < 7; i++) p.push(cyl(4.4 - i * .35, 4.7 - i * .35, 3.2, -30, y + 2 + i * 4.6, -55, '#e3d5b8', 8), cyl(3, 6.4 - i * .45, 1.4, -30, y + 4.3 + i * 4.6, -55, '#c25a2c', 8));
  for (const q of [mesh(g, p), mesh(g, hill)]) { q.rotation.y = o.v ? Math.atan2(-o.v[1], o.v[0]) : Math.PI; q.scale.setScalar(1.6); q.position.y = -y * .6; q.userData.main = q === g.children[0]; }
};
const xiluo = function* (g, o, T) {
  const [s1, d] = o.by, ends = [s1 - 600, s1 + 600].map(q => T.pos(q, d, {})), a = [o.x + (ends[0].x - o.x) / o.k, o.z + (ends[0].z - o.z) / o.k], b = [o.x + (ends[1].x - o.x) / o.k, o.z + (ends[1].z - o.z) / o.k];
  let p = []; const piers = [], dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz), n = Math.round(L / 62), span = L / n, red = '#c8321f', deck = (T.pos(s1, d, {}).y + 3 - o.y) / o.k, at = (u, w, h) => [a[0] - o.x + dx * u / L - dz / L * w, deck + h, a[1] - o.z + dz * u / L + dx / L * w];
  for (let i = 0; i < n; i++) { const u = i * span; if (i && i % 6 === 0) { mesh(g, p); p = []; yield; }
    for (const w of [-4.5, 4.5]) { const top = [0, 1, 2, 3, 4, 5, 6].map(k => [u + k * span / 6, k === 0 || k === 6 ? 0 : 11 + 3 * Math.sin(k / 6 * Math.PI)]); p.push(tube(at(u, w, 0), at(u + span, w, 0), .6, red, 4));
      for (let k = 0; k < 6; k++) { const [u0, h0] = top[k], [u1, h1] = top[k + 1]; p.push(tube(at(u0, w, h0), at(u1, w, h1), .55, red, 4), tube(at(u0, w, h0), at(u1, w, 0), .3, red, 3)); if (k) p.push(tube(at(u0, w, 0), at(u0, w, h0), .3, red, 3), tube(at(u0, w, 0), at(u1, w, h1), .22, red, 3)); } }
    for (let k = 1; k < 6; k++) p.push(tube(at(u + k * span / 6, -4.5, 11), at(u + k * span / 6, 4.5, 11), .16, red, 3));
    p.push(tube(at(u, 0, -.6), at(u + span, 0, -.6), 1, '#77736a', 4)); piers.push(tube(at(u, 0, -18), at(u, 0, -.8), 2.6, '#a9a59a', 8));
  }
  mesh(g, p); mesh(g, piers).userData.main = false; for (const q of g.children) if (q.userData.main !== false) q.userData.main = true;
};
const chimei = (g, o) => {
  const p = [], y = height(o.x, o.z) - o.y, stone = '#e8dfc8', roof = '#8c9aa0';
  p.push(box(46, 3, 130, 0, y + 1.5, 0, '#cfc6b0'), box(36, 17, 46, 0, y + 11.5, 0, stone), box(28, 13, 44, 0, y + 9.5, 44, stone), box(28, 13, 44, 0, y + 9.5, -44, stone));
  for (const z of [0, 44, -44]) { const w = z ? 30 : 38, h = z ? 16 : 20; p.push(box(w, 1.6, z ? 45 : 48, 0, y + h + .8, z, '#f2ead6'), box(w - 6, 2.4, z ? 40 : 42, 0, y + h + 2.8, z, roof)); }
  for (let z = -64; z <= 64; z += 5) { const x = Math.abs(z) < 24 ? 20.5 : 16; p.push(cyl(.8, .9, Math.abs(z) < 24 ? 14 : 10, x, y + (Math.abs(z) < 24 ? 10 : 8), z, '#f6f0e0', 8), box(.3, 6, 2.2, Math.abs(z) < 24 ? 18.1 : 14.1, y + 9, z, '#4b4a44')); }
  p.push(cyl(13, 13, 9, 0, y + 27, 0, stone, 24), dome(13.6, 0, y + 31.5, 0, '#77878e', 1.15), cyl(2.4, 2.4, 4, 0, y + 49, 0, stone, 12), dome(2.8, 0, y + 51, 0, roof), cyl(.1, .4, 4, 0, y + 55, 0, '#d9b65a', 6), paint(new THREE.CylinderGeometry(9, 9, 36, 3).rotateX(Math.PI / 2).rotateZ(Math.PI / 2).scale(1, .5, 1).rotateY(Math.PI / 2).translate(20, y + 20, 0), '#f2ead6'));
  for (let i = 0; i < 16; i++) { const a = i / 16 * 6.283; p.push(cyl(.6, .6, 8, Math.cos(a) * 13.6, y + 27, Math.sin(a) * 13.6, '#f6f0e0', 6)); }
  const pool = [cyl(24, 24, .8, 52, y + .6, 0, '#cfc6b0', 32), cyl(22, 22, .9, 52, y + .9, 0, '#4f8793', 32), cyl(3, 6, 7, 52, y + 4, 0, '#ded6c2', 12)];
  mesh(g, p).userData.main = true; mesh(g, pool); if (o.v) g.rotation.y = Math.atan2(-o.v[1], o.v[0]);
};
const eye = (g, o) => {
  const p = [], y = height(o.x, o.z) - o.y, red = '#b4512e';
  const loop = k => { const u = k / 48 * 6.283; return [Math.cos(u) * 22, y + 17 + Math.sin(u) * 3, Math.sin(u) * 9 * Math.abs(Math.sin(u)) ** .3]; };
  for (let i = 0; i < 48; i++) { const a = loop(i), b = loop(i + 1); p.push(tube(a, b, 1.5, red, 6), tube([a[0], a[1] + 2.4, a[2]], [b[0], b[1] + 2.4, b[2]], .25, '#e8e4da')); if (i % 4 === 0) p.push(tube([a[0] * .8, y - 6, a[2] * .8], a, .5, '#8d8f90')); }
  p.push(tube([0, y - 6, -9], [0, y + 44, 0], 1.1, red), tube([0, y + 44, 0], [0, y - 6, 9], 1.1, red), tube([22, y + 17, 0], [58, y + 4, 12], 1.2, red));
  for (const x of [-13, -5, 5, 13]) p.push(tube([0, y + 44, 0], [x, y + 17, 6], .12, '#e8e4da', 3), tube([0, y + 44, 0], [x, y + 17, -6], .12, '#e8e4da', 3));
  mesh(g, p);
};
const grand = (g, o) => {
  const p = [], y = height(o.x, o.z) - o.y - 1, red = '#b23a2a', tile = '#d9862c', cream = '#e9d9bd';
  const roof = (w, d, h, yy) => p.push(paint(new THREE.CylinderGeometry(.5 * .62, .5 * 1.42, 1, 4, 3).rotateY(Math.PI / 4).scale(w, h, d).translate(0, yy + h / 2, 0), tile), box(w * .46, 1.2, d * .46, 0, yy + h + .4, 0, '#a5551f'), ...[-1, 1].flatMap(a => [-1, 1].map(b => tube([a * w * .42, yy + h * .2, b * d * .42], [a * w * .56, yy + h * .5, b * d * .56], .9, tile))));
  p.push(box(46, 8, 100, 0, y + 4, 0, cream), box(34, 30, 76, 0, y + 23, 0, cream));
  for (let f = 0; f < 6; f++) p.push(box(34.6, 2.3, 75, 0, y + 11 + f * 4.8, 0, '#5a4a44'), box(37, .8, 79, 0, y + 9.3 + f * 4.8, 0, red));
  for (let z = -37; z <= 37; z += 6.2) for (const x of [-18.4, 18.4]) p.push(cyl(.7, .7, 30, x, y + 23, z, red, 8));
  roof(46, 92, 9, y + 38); p.push(box(28, 8, 58, 0, y + 50, 0, red)); for (let z = -26; z <= 26; z += 5) p.push(box(28.5, 5, 2, 0, y + 50, z, cream)); roof(40, 76, 13, y + 54);
  p.push(cyl(2.4, 3.6, 60, 40, y + 40, -90, '#e8e6e0', 10), cyl(7, 4, 8, 40, y + 73, -90, '#d8d5cc', 10), cyl(.3, .6, 14, 40, y + 84, -90, '#c9463a', 6));
  const q = mesh(g, p, floodlit); q.scale.setScalar(1.6); q.position.y = 52; q.rotation.y = 1.1; mesh(g, [cyl(75, 190, 62, 0, y + 22, 0, '#34492c', 18)]);
};
const tuntex = (g, o) => {
  const p = [], y = height(o.x, o.z) - o.y - 2, wall = '#9aa6b0', gl = '#4a6276';
  for (const z of [-24, 24]) { block(p, 0, z, y, 30, 148, 22, wall, gl); block(p, 0, z * .7, y + 148, 26, 24, 16, wall, gl); }
  block(p, 0, 0, y + 128, 34, 122, 34, wall, gl);
  for (const [w, h, yy] of [[26, 26, 250], [18, 22, 276], [11, 18, 298]]) block(p, 0, 0, y + yy, w, h, w, wall, gl);
  p.push(cyl(.4, 4, 34, 0, y + 335, 0, '#c9ced2', 4), cyl(.3, .5, 30, 0, y + 364, 0, '#d9463a', 6));
  mesh(g, p); mesh(g, [box(2, 2, 2, 0, y + 380, 0, '#ff3a24')], glow); if (o.v) g.rotation.y = Math.atan2(-o.v[1], o.v[0]);
};
const tropic = (g, o) => {
  const p = [], y = height(o.x, o.z) - o.y;
  p.push(cyl(1.4, 2.6, 24, 0, y + 12, 0, '#f0eee6', 8), paint(new THREE.TorusGeometry(7, 1.1, 8, 32).translate(0, y + 30, 0), '#d8d5cc'), ball(3, 0, y + 30, 0, '#e0a32c'), box(.6, .6, 18, 0, y + 30, 0, '#c8372d'));
  const hall = [cyl(14, 15, 1.5, 0, y + .7, 0, '#c9c6bc', 24)]; block(hall, 30, 0, y - 1, 20, 9, 34, '#e9e4d6', '#56707c'); hall.push(dome(9, 30, y + 10, 0, '#c9ccd0'));
  mesh(g, p).userData.main = true; mesh(g, hall); if (o.v) g.rotation.y = Math.atan2(o.v[0], o.v[1]);
};
// [name, lat, lon, builder]; every position is the real one, so bearing and distance from the road are true
const MARKS = [
  ['林口長庚', 25.0608, 121.3668, hospital, { k: 1.45, up: 116, r: 80, by: [14300, -110, 5.8] }],
  ['新竹科學園區', 24.7730, 121.0150, fabs, { k: 1.3, n: 1.3, up: 40, r: 350 }],
  ['火炎山', 24.3670, 120.7290, huoyan, { up: 250, r: 900 }],
  ['麗寶樂園', 24.3253, 120.7003, lihpao, { k: 2, up: 125, r: 100, at: [-81464, 84516, 133400] }],
  ['台中七期', 24.1625, 120.6405, towers(11, 46, 900, 1300, 70, 190, ['#d9d2c4', '#c7bba8', '#aab4bd', '#e8e4da', '#8d9aa6'], true), { k: 1.2, n: 1.3, up: 130, r: 450 }],
  ['台中市區', 24.1500, 120.6620, towers(12, 70, 1800, 2400, 35, 120, ['#d8d0c0', '#c0b4a4', '#b9bdc0', '#e2ddd0']), { k: 1.3, n: 1.5, up: 110, r: 900 }],
  ['八卦山大佛', 24.0786, 120.5489, buddha, { k: 2, up: 60, r: 70, at: [-96726, 108537, 166550] }],
  ['西螺大橋', 23.8126, 120.4609, xiluo, { k: 2, up: 20, r: 200, by: [200700, -55, 2] }],
  ['北回歸線標', 23.4366, null, tropic, { k: 2, up: 38, r: 30, by: [245700, 42, 4] }],
  ['奇美博物館', 22.9345, 120.2262, chimei, { k: 1.8, up: 57, r: 75, at: [-127240, 236468, 304500] }],
  ['岡山之眼', 22.8163, 120.3348, eye, { k: 2, up: 34, r: 60, by: [320600, -72, 4] }],
  ['高雄圓山大飯店', 22.6550, 120.3465, grand],
  ['高雄85大樓', 22.6116, 120.3003, tuntex, { k: 1.3, up: 379, r: 40, by: [341900, 200, 5] }],
  ['高雄市區', 22.6200, 120.3070, towers(13, 90, 2600, 3600, 35, 130, ['#d8d0c0', '#c0b4a4', '#a9b4bc', '#e2ddd0', '#b98f7c']), { k: 1.3, n: 1.5, up: 90, r: 1200 }],
];
const nearest = (T, x, z) => { let e = 1e18, k = 0; for (let i = 0; i < T.n; i += 8) { const d = (T.x[i] - x) ** 2 + (T.z[i] - z) ** 2; if (d < e) { e = d; k = i; } } return k * T.step; };
const turn = (T, s, x, z) => { const p = T.pos(s, 0, {}), a = Math.atan2(x - p.x, p.z - z) - T.heading(s); return Math.atan2(Math.sin(a), Math.cos(a)); };
let placed;
const place = T => placed ??= MARKS.map(([name, lat, lon, build, { k = 1, n = 1, up = 40, r = 80, at, by } = {}]) => {
  if (by) { const [s1, d, ahead = 4.3] = by, p = T.pos(s1, d, {}), end = Math.round(s1 - Math.abs(d) * ahead), v = T.pos(end - 250, 0, {}); return { name, x: p.x, z: p.z, build, k, up, r: r * k, from: end - 500, end, s: s1, v: [v.x - p.x, v.z - p.z], by }; }
  if (at) { const [x, z, end] = at; const v = T.pos(end - 250, 0, {}); return { name, x, z, build, k, up, r: r * k, from: end - 500, end, s: nearest(T, x, z), v: [v.x - x, v.z - z] }; }
  let x, z;
  if (lon === null) { let s = 0, best = 1e9; for (let q = 0; q < T.length; q += 25) { const p = T.pos(q, 0, {}), e = Math.abs(p.z - geo(lat, 120.4)[1]); if (e < best) best = e, s = q; } const p = T.pos(s, T.width(s) + 110, {}); x = p.x; z = p.z; }
  else [x, z] = geo(lat, lon);
  const s0 = nearest(T, x, z);
  let end = s0; for (let s = s0 + 600; s > s0 - 6000; s -= 50) { const p = T.pos(s, 0, {}); if (s > 700 && Math.abs(turn(T, s, x, z)) < .68 && Math.hypot(x - p.x, z - p.z) > up * k * 4.5) { end = s; break; } }
  const from = Math.max(100, end - 750);
  if (n > 1) { const v = T.pos(end - 350, 0, {}); x = v.x + (x - v.x) / n; z = v.z + (z - v.z) / n; }
  return { name, x, z, build, k, up, r, from, end, s: nearest(T, x, z) };
});
const CELL = 8;
let caps;
const NOTES = { 林口長庚: '白色醫院大樓群', 麗寶樂園: '紅色車廂的摩天輪與雲霄飛車', 八卦山大佛: '山頭上的黑色大佛', 西螺大橋: '紅色鋼桁架長橋', 北回歸線標: '白色標塔與圓環', 岡山之眼: '紅色環形天空步道', 奇美博物館: '白色穹頂與噴水池', 高雄85大樓: '高雄港邊的高塔' };
export const SIGHTS = [];
export const listSights = T => {
  if (!SIGHTS.length) {
    for (const m of place(T)) if (m.name in NOTES) SIGHTS.push({ name: m.name, s: Math.round(m.end), from: Math.round(m.from), side: turn(T, Math.max(0, m.end - 300), m.x, m.z) > 0 ? '右' : '左', note: NOTES[m.name] });
    SIGHTS.sort((a, b) => a.s - b.s);
  }
  return SIGHTS;
};
export const lid = (T, x, z) => {
  if (!caps) {
    caps = new Map();
    for (const m of place(T)) {
      const ty = height(m.x, m.z) + m.up * m.k * .06;
      for (let s = m.from - (m.v ? 500 : 0); s <= m.end; s += 30) {
        const p = T.pos(s, T.width(s) - 5.5, {}), dx = m.x - p.x, dz = m.z - p.z, L = Math.hypot(dx, dz);
        for (let u = 10; u < L - m.r * .8; u += CELL * .7) for (let w = -1; w <= 1; w += .25) {
          const off = w * (5 + u / L * m.r * .7), px = p.x + dx / L * u - dz / L * off, pz = p.z + dz / L * u + dx / L * off, y = p.y + 1.5 + (ty - p.y - 1.5) * u / L, c = Math.floor(px / CELL) * 131072 + Math.floor(pz / CELL), v = caps.get(c);
          if (v === undefined || y < v) caps.set(c, y);
        }
      }
    }
  }
  return Math.min(caps.get(Math.floor(x / CELL) * 131072 + Math.floor(z / CELL)) ?? 1e9, T.deckCap?.(x, z) ?? 1e9);
};
export const hides = (T, x, z, top) => top > lid(T, x, z);
export class Landmarks {
  constructor(scene, T, tools) { this.scene = scene; this.T = T; this.tools = tools; this.marks = place(T); }
  update(s, o, sync, night) {
    glow.emissiveIntensity = lamp.value = night; let built = false;
    for (const m of this.marks) {
      const near = s > m.s - 7500 && s < m.s + 2500;
      if (near && !m.g) { m.g = new THREE.Group(); m.o = { x: m.x, y: Math.round(height(m.x, m.z)), z: m.z, v: m.v, k: m.k, by: m.by }; m.job = m.build(m.g, m.o, this.T, this.tools); m.g.scale.setScalar(m.k); this.scene.add(m.g); }
      else if (!near && m.g) { this.scene.remove(m.g); m.g.traverse(q => { if (q.isInstancedMesh) q.dispose(); else if (q.isMesh) q.geometry.dispose(); }); m.g = m.job = null; }
      if (m.job && (sync || !built)) { built = true; if (sync) { while (!m.job.next().done); m.job = null; } else if (m.job.next().done) m.job = null; }
      m.g?.position.set(m.o.x - o.x, m.o.y - o.y, m.o.z - o.z);
    }
  }
}
