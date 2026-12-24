import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
const C = new THREE.Color();
export const paint = (g, color, quad) => {
  g = g.index ? g.toNonIndexed() : g; g.deleteAttribute('uv');
  const p = g.attributes.position, n = p.count, a = new Float32Array(n * 3), f = typeof color === 'function', q = quad ? 6 : 3;
  const mean = (get, t) => { let v = 0; for (let k = 0; k < q; k++) v += get.call(p, Math.min(t + k, n - 1)); return v / q; };
  for (let i = 0; i < n; i++) { const t = i - i % q; C.set(f ? color(mean(p.getX, t), mean(p.getY, t), mean(p.getZ, t)) : color); a.set([C.r, C.g, C.b], i * 3); }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g;
};
export const box = (w, h, d, x, y, z, c, rx = 0, ry = 0, rz = 0) => paint(new THREE.BoxGeometry(w, h, d).rotateX(rx).rotateY(ry).rotateZ(rz).translate(x, y, z), c);
export const cyl = (r1, r2, h, x, y, z, c, seg = 10, rx = 0, rz = 0) => paint(new THREE.CylinderGeometry(r1, r2, h, seg).rotateX(rx).rotateZ(rz).translate(x, y, z), c);
export const merge = a => mergeGeometries(a);
const extrude = (pts, w, c) => paint(new THREE.ExtrudeGeometry(new THREE.Shape(pts.map(p => new THREE.Vector2(...p))), { depth: w, bevelEnabled: true, bevelSize: .05, bevelThickness: .05, bevelSegments: 1 }).translate(0, 0, -w / 2).rotateY(Math.PI / 2), c);
const wheelsAt = (zs, x, r) => zs.flatMap(z => [-1, 1].map(k => cyl(r, r, .25, k * x, r, z, '#141416', 12, 0, Math.PI / 2)));
// side profiles use +x as the front; extrude() turns that to -z
const TYPES = {
  sedan: { L: 4.6, W: 1.8, g: c => [extrude([[-2.2, .3], [2.2, .3], [2.25, .65], [1.2, .92], [-2.1, 1], [-2.25, .7]], 1.68, c), extrude([[-1.8, .95], [1.15, .9], [.35, 1.42], [-1, 1.44]], 1.46, '#10161c'), box(1.4, .05, 1.35, 0, 1.47, .32, c), ...wheelsAt([-1.35, 1.35], .8, .33)], t: [.7, .78, 2.27] },
  suv: { L: 4.7, W: 1.9, g: c => [extrude([[-2.2, .4], [2.2, .4], [2.25, .85], [1.3, 1.1], [-2.2, 1.15]], 1.78, c), extrude([[-2.1, 1.1], [1.25, 1.05], [.6, 1.68], [-1.95, 1.7]], 1.56, '#10161c'), box(1.5, .06, 2.3, 0, 1.73, .7, c), ...wheelsAt([-1.4, 1.4], .84, .37)], t: [.78, 1, 2.27] },
  van: { L: 4.8, W: 1.8, g: c => [extrude([[-2.3, .4], [2.25, .4], [2.3, 1], [1.7, 1.95], [-2.3, 1.98]], 1.68, c), extrude([[1.25, 1.1], [2.18, 1.12], [1.75, 1.8], [1.25, 1.8]], 1.7, '#10161c'), box(1.74, .5, 2.4, 0, 1.45, .6, '#10161c'), ...wheelsAt([-1.5, 1.5], .78, .33)], t: [.75, .95, 2.36] },
  truck: { L: 8.6, W: 2.4, g: c => [box(2.2, 1.9, 1.8, 0, 1.55, -3.2, c), box(2.05, .75, .06, 0, 1.95, -4.12, '#10161c'), box(2.35, 2.5, 5.9, 0, 2.3, 1.15, '#d9dcd6'), box(2.1, .3, 8.2, 0, .75, 0, '#26282b'), ...wheelsAt([-2.9, 1.9, 3], 1, .48)], t: [.95, .8, 4.13] },
  trailer: { L: 15, W: 2.5, g: c => [box(2.4, 2.4, 2.2, 0, 1.9, -6.2, '#e8e6df'), box(2.2, .85, .06, 0, 2.4, -7.32, '#10161c'), box(2.44, 2.6, 11.6, 0, 2.7, 1.5, c), ...Array.from({ length: 12 }, (_, i) => box(2.5, 2.5, .12, 0, 2.7, -3.9 + i * .98, c)), box(1.2, .3, 14, 0, 1.1, .4, '#26282b'), ...wheelsAt([-6.3, -3.6, 4.4, 5.6, 6.6], 1.02, .5)], t: [1, 1.1, 7.32] },
  bus: { L: 12, W: 2.5, g: c => [box(2.5, 1.5, 12, 0, 1.15, 0, c), box(2.46, 1.15, 11.9, 0, 2.45, 0, '#10161c'), box(2.5, .45, 12, 0, 3.2, 0, c), ...wheelsAt([-4, 3.6], 1.05, .5)], t: [1, 1.2, 6.02] },
};
const COLORS = { sedan: ['#e9ebea', '#aeb4b8', '#22262b', '#f3f3ef', '#8d1f22', '#27466b', '#f2b600', '#f2b600'], suv: ['#e9ebea', '#33383d', '#8c9296', '#5c2020', '#2b3c33'], van: ['#eceeea', '#c9cdca', '#2d5c8a'], truck: ['#2a6fb0', '#e8e8e2', '#d98a1c'], trailer: ['#1f7a4d', '#a8322a', '#28508c', '#c77a1d'], bus: ['#e9e4d6', '#c9372c', '#2f7f6a', '#d9a520'] };
const cache = {}, vmat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .4, metalness: .25 }), red = new THREE.MeshBasicMaterial({ color: '#c81810' }), white = new THREE.MeshBasicMaterial({ color: '#fff6da' });
export function makeVehicle(type, r) {
  const list = COLORS[type], c = list[Math.floor(r * list.length)], T = TYPES[type], key = type + c;
  if (!cache[key]) {
    const l = z => merge([-1, 1].map(k => box(.3, .14, .05, k * T.t[0], T.t[1], z, '#fff')));
    cache[key] = [merge(T.g(c)), l(T.t[2]), l(-T.t[2] - .01)];
  }
  const g = new THREE.Group(), [b, t, f] = cache[key], m = new THREE.Mesh(b, vmat); m.castShadow = true;
  g.add(m, new THREE.Mesh(t, red), new THREE.Mesh(f, white));
  return { g, type, L: T.L, W: T.W };
}
export const parked = (type, i) => { const c = COLORS[type][i % COLORS[type].length], key = type + c; if (!cache[key]) makeVehicle(type, (i % COLORS[type].length + .5) / COLORS[type].length); return [cache[key][0], vmat]; };

const G = '#27343f', K = '#141518', lamp2 = (x, y, z, w, c) => [-1, 1].map(k => box(w, .13, .06, k * x, y, z, c));
const trim = (w, len, y, z0, z1) => [...[-1, 1].map(k => box(.22, .16, .12, k * (w / 2 + .08), y, z0 + .15, K)), box(w - .1, .26, .14, 0, .48, z0 - .95, K), box(w - .1, .26, .14, 0, .48, z1 - .05, K), box(.42, .13, .03, 0, .62, -len / 2 - .02, '#eef0ee'), box(.42, .13, .03, 0, .68, len / 2 + .02, '#eef0ee')];
const arch = (r, x, z, k) => paint(new THREE.CircleGeometry(r * 1.24, 9, 0, Math.PI).rotateY(k * Math.PI / 2).translate(k * x, r, z), '#0b0c0e');
const hubs = (zs, x, r) => zs.flatMap(z => [-1, 1].flatMap(k => [arch(r, x + .085, z, k), cyl(r, r, .26, k * x, r, z, K, 11, 0, Math.PI / 2), paint(new THREE.CircleGeometry(r * .58, 9).rotateY(k * Math.PI / 2).translate(k * (x + .137), r, z), '#a9b0b5'), paint(new THREE.CircleGeometry(r * .18, 6).rotateY(k * Math.PI / 2).translate(k * (x + .142), r, z), '#4a4f54')]));
const pillars = (w, y0, y1, zs, c) => zs.flatMap(z => [-1, 1].map(k => box(.05, y1 - y0, .09, k * w / 2, (y0 + y1) / 2, z, c)));
const cab = c => [extrude([[5.1, .9], [7.3, .9], [7.38, 1.9], [7.12, 3.05], [6.7, 3.3], [5.1, 3.3]], 2.42, c), box(2.2, .9, .06, 0, 2.55, -7.33, G, .21), ...Array.from({ length: 3 }, (_, i) => box(1.6, .05, .05, 0, 1.3 + i * .18, -7.42, '#8d9296')), box(2.5, .1, .5, 0, 3.02, -7.1, '#2a2d30'), box(.5, .15, .03, 0, .9, -7.47, '#eef0ee'), ...[-1, 1].map(k => box(.04, .7, .9, k * 1.23, 2.5, -6.45, G)), box(2.4, .45, .2, 0, .95, -7.35, '#3a3d40'), box(1.5, .5, .04, 0, 1.55, -7.31, '#2a2d30'), ...lamp2(.9, 1.05, -7.46, .34, '#e8e4cf'), ...lamp2(1.4, 2.5, -7.1, .14, K), box(2.3, .8, .9, 0, 3.4, -5.7, c, -.25)];
const PARK = {
  sedan: c => [extrude([[-2.25, .32], [2.2, .32], [2.3, .66], [2.05, .82], [1.15, .95], [-1.55, 1.02], [-2.2, .98], [-2.3, .65]], 1.72, c), extrude([[-1.55, 1], [1.12, .93], [.35, 1.43], [-.9, 1.46]], 1.5, G), box(1.44, .05, 1.3, 0, 1.47, .27, c), ...pillars(1.53, .98, 1.45, [-.05, .75], c), ...hubs([-1.4, 1.38], .8, .33), ...trim(1.72, 4.55, 1, -.9, 2.2), ...lamp2(.62, .72, -2.31, .38, '#e8eef0'), ...lamp2(.62, .82, 2.29, .36, '#8e1410')],
  hatch: c => [extrude([[-1.95, .34], [1.9, .34], [2, .7], [1.75, .9], [.95, 1.02], [-1.9, 1.08], [-2, .7]], 1.7, c), extrude([[-1.88, 1.05], [.92, 1], [.25, 1.52], [-1.6, 1.55]], 1.5, G), box(1.45, .05, 1.85, 0, 1.56, .66, c), ...pillars(1.53, 1.05, 1.54, [-.05, .8, 1.55], c), ...hubs([-1.25, 1.25], .78, .31), ...trim(1.7, 3.95, 1.05, -.7, 1.9), ...lamp2(.6, .78, -2.02, .36, '#e8eef0'), ...lamp2(.66, .98, 1.98, .24, '#8e1410')],
  suv: c => [extrude([[-2.25, .42], [2.2, .42], [2.3, .88], [2.05, 1.05], [1.25, 1.17], [-2.2, 1.22], [-2.3, .8]], 1.86, c), extrude([[-2.12, 1.2], [1.2, 1.15], [.6, 1.7], [-1.9, 1.74]], 1.62, G), box(1.56, .07, 2.4, 0, 1.75, .66, c), ...pillars(1.65, 1.18, 1.73, [-.05, .85, 1.7], c), ...[-1, 1].map(k => box(.05, .05, 2.1, k * .7, 1.82, .66, K)), ...hubs([-1.45, 1.42], .84, .38), ...trim(1.86, 4.55, 1.2, -.95, 2.2), ...lamp2(.66, .93, -2.32, .42, '#e8eef0'), ...lamp2(.74, 1.08, 2.29, .24, '#8e1410')],
  mpv: c => [extrude([[-2.35, .4], [2.3, .4], [2.4, .85], [2, 1.08], [1.55, 1.12], [-2.35, 1.2]], 1.82, c), extrude([[-2.32, 1.18], [1.55, 1.1], [.75, 1.88], [-2.25, 1.9]], 1.7, G), box(1.66, .07, 2.95, 0, 1.91, .72, c), ...pillars(1.73, 1.15, 1.88, [.05, 1.15, 2.2], c), ...hubs([-1.55, 1.55], .82, .35), ...trim(1.82, 4.75, 1.18, -1.15, 2.3), ...lamp2(.65, .92, -2.42, .4, '#e8eef0'), ...lamp2(.82, 1.4, 2.34, .14, '#8e1410')],
  pickup: c => [box(1.65, 1.25, 1.35, 0, 1.3, -1.55, c), box(1.56, .55, .04, 0, 1.62, -2.24, G), ...[-1, 1].map(k => box(.03, .5, .75, k * .83, 1.6, -1.6, G)), box(1.7, .12, 2.75, 0, .86, .65, c), ...[-1, 1].map(k => box(.08, .42, 2.75, k * .82, 1.12, .65, c)), box(1.7, .42, .08, 0, 1.12, 2.02, c), box(1.7, .9, .08, 0, 1.4, -.72, '#55595c'), box(1.2, .2, 4.2, 0, .6, 0, K), ...hubs([-1.55, 1.3], .72, .32), ...lamp2(.6, .98, -2.25, .3, '#e8eef0'), ...lamp2(.66, .8, 2.08, .2, '#8e1410')],
  boxtruck: c => [box(2.2, 1.75, 1.75, 0, 1.6, -3.25, c), box(2.05, .8, .05, 0, 1.98, -4.15, G), ...[-1, 1].map(k => box(.04, .7, .85, k * 1.11, 1.95, -3.45, G)), box(2.3, .35, .15, 0, .8, -4.15, '#44484b'), box(2.38, 2.45, 6, 0, 2.4, 1.1, '#dfe1dc'), ...Array.from({ length: 6 }, (_, i) => box(2.41, 2.4, .05, 0, 2.4, -1.5 + i * 1.04, '#c6cac6')), box(2.42, .5, 6.02, 0, 1.75, 1.1, c), box(1.1, .25, 8.2, 0, .85, 0, K), ...hubs([-3, 1.9, 3.1], 1, .48), ...lamp2(.8, .95, -4.24, .3, '#e8e4cf'), ...lamp2(.9, .95, 4.12, .26, '#8e1410')],
  semi: c => [...cab('#e8e7e1'), box(1.1, .3, 14, 0, 1.15, .4, K), box(2.46, 2.6, 12, 0, 2.62, 1.3, c), ...Array.from({ length: 22 }, (_, i) => box(2.52, 2.45, .09, 0, 2.62, -4.35 + i * .54, c)), box(2.54, .1, 12.02, 0, 3.92, 1.3, '#54585a'), box(2.54, .12, 12.02, 0, 1.36, 1.3, '#54585a'), ...hubs([-6.4, -4.5, -3.4, 4.4, 5.7, 7], 1.02, .52), ...lamp2(.9, 1.05, 7.36, .3, '#8e1410')],
  semiblue: c => [...cab(c), box(1.1, .3, 14, 0, 1.15, .4, K), box(2.46, 2.6, 11.8, 0, 2.62, 1.4, '#e4e3dd'), box(2.48, .5, 11.82, 0, 2.3, 1.4, c), ...hubs([-6.4, -4.5, -3.4, 4.4, 5.7, 7], 1.02, .52), ...lamp2(.9, 1.05, 7.36, .3, '#8e1410')],
  tanker: c => [...cab(c), box(1.1, .3, 14, 0, 1.15, .4, K), cyl(1.18, 1.18, 11.4, 0, 2.5, 1.5, '#c9ced2', 16, Math.PI / 2), ...[-2.6, .4, 3.4, 6.3].map(z => cyl(1.21, 1.21, .12, 0, 2.5, z, '#8d9296', 16, Math.PI / 2)), box(.9, .12, 10, 0, 3.72, 1.5, '#555a5e'), ...hubs([-6.4, -4.5, -3.4, 4.4, 5.7, 7], 1.02, .52), ...lamp2(.9, 1.05, 7.36, .3, '#8e1410')],
  coach: c => [box(2.55, 1.35, 11.8, 0, 1.2, 0, '#e9e7e0'), box(2.57, .35, 11.82, 0, 1.45, 0, c), box(2.5, 1.2, 11.7, 0, 2.47, 0, G), box(2.55, .42, 11.8, 0, 3.27, 0, '#e9e7e0'), box(1.9, .25, 4, 0, 3.6, 1, '#d5d6d2'), ...pillars(2.54, 1.87, 3.07, [-4.3, -2.6, -.9, .8, 2.5, 4.2, 5.8], '#e9e7e0'), box(2.4, .5, .1, 0, .7, -5.92, '#3a3d40'), ...[-1, 1].flatMap(k => [box(.1, .5, .1, k * 1.42, 2.6, -5.85, K), box(.2, .1, .1, k * 1.34, 2.85, -5.85, K)]), ...hubs([-4.1, 3, 4.3], 1.08, .52), ...lamp2(.95, 1, -5.93, .36, '#e8eef0'), ...lamp2(1.05, 1.1, 5.93, .24, '#8e1410')],
};
const PARKC = { sedan: ['#eceeed', '#eceeed', '#b4babe', '#23272b', '#6d7377', '#8d1f22', '#1f3f66', '#f4b400'], hatch: ['#eceeed', '#b02a24', '#9aa3a8', '#2a2e33', '#3d6f9e'], suv: ['#e9ebea', '#2e3337', '#8c9296', '#6b1f1c', '#31473d', '#c7c2b4'], mpv: ['#eceeea', '#c5c9c8', '#30343a', '#70656a'], pickup: ['#2457a8', '#2457a8', '#e8e8e4'], boxtruck: ['#2a6fb0', '#e8e8e2', '#d98a1c', '#2f7d55'], semi: ['#1f6a4a', '#9d332a', '#28508c', '#c77a1d', '#7a3d2c'], semiblue: ['#2459a6', '#c43a2c', '#d8d9d4', '#2b7a68'], tanker: ['#e8e8e2', '#2459a6', '#c43a2c'], coach: ['#c9372c', '#2f7f6a', '#d9a520', '#6b4aa0', '#2b62b0'] };
const pcache = {};
const size = new THREE.Vector3();
// far: only the large shapes and a dark box for the running gear
export const parkedGeo = (kind, i, far) => { const l = PARKC[kind], c = l[i % l.length]; return pcache[kind + c + !!far] ??= (() => { let parts = PARK[kind](c); if (far) { const all = merge(parts.map(g => g.clone())); all.computeBoundingBox(); all.boundingBox.getSize(size); parts = [...parts.filter(g => { g.computeBoundingBox(); const q = g.boundingBox.getSize(new THREE.Vector3()); return q.z > .9 && q.x > 1.2; }), box(size.x * .9, .5, size.z * .72, 0, .3, 0, K)]; } return merge(parts); })(); };
