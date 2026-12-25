import * as THREE from 'three';
import D from './folkdata.js';

export const KIND = Object.fromEntries(D.names.map((n, i) => [n, i]));
export const uT = { value: 0 }, uCar = { value: [new THREE.Vector3(1e6, 0, 0), new THREE.Vector3(1e6, 0, 0)] };
const bytes = s => { const t = atob(s), a = new Uint8Array(t.length); for (let i = 0; i < t.length; i++) a[i] = t.charCodeAt(i); return a.buffer; };
const read = m => ({ p: new Int16Array(bytes(m.p)), m: new Int8Array(bytes(m.m)), a: new Uint8Array(bytes(m.a)), i: new Uint16Array(bytes(m.i)), s: new Uint8Array(bytes(m.s)) });
const NEARS = D.near.map(read), FARS = D.far.map(read), MAN = D.joints[0];

const PROPS = [];
{
  let prop = 0, kind = 0, bone = 0, slot = 0, col = new THREE.Color();
  const set = (p, k, b, s, c = '#ffffff') => { prop = p; kind = k; bone = b; slot = s; col = new THREE.Color(c); };
  const push = (p, n) => PROPS.push({ p, n, prop, kind, bone, slot, col });
  const solid = g => { const q = g.index ? g.toNonIndexed() : g, P = q.attributes.position, N = q.attributes.normal; for (let i = 0; i < P.count; i++) push([P.getX(i), P.getY(i), P.getZ(i)], [N.getX(i), N.getY(i), N.getZ(i)]); };
  const box = (w, h, d, x, y, z) => solid(new THREE.BoxGeometry(w, h, d).translate(x, y, z));
  const rod = (a, b, r) => { const u = new THREE.Vector3(...a), v = new THREE.Vector3(...b), d = v.clone().sub(u), g = new THREE.CylinderGeometry(r, r, d.length(), 3, 1, true).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())); g.translate((u.x + v.x) / 2, (u.y + v.y) / 2, (u.z + v.z) / 2); solid(g); };
  set(3, 1, 6, 0, '#17181b'); box(.075, .155, .01, -.04, .045, -.03);
  set(4, 1, 6, 0, '#b9bcc0'); rod([0, -.06, -.02], [0, .42, -.02], .008);
  set(4, 1, 6, 5); box(.3, .19, .006, .15, .32, -.02);
  set(5, 1, 6, 0, '#54575c'); rod([0, -.05, -.02], [-.14, .72, 0], .01);
  set(5, 1, 6, 5); solid(new THREE.ConeGeometry(.56, .2, 9, 1, true).translate(-.15, .76, 0)); solid(new THREE.ConeGeometry(.56, .17, 9, 1, true).scale(-1, 1, 1).translate(-.15, .75, 0));
  set(6, 2, 1, 5); solid(new THREE.CapsuleGeometry(.105, .15, 2, 8).scale(1.15, 1, .62).translate(0, 1.22, .155));
  set(11, 3, 0, 0, '#3c4a5c'); box(.44, .025, .38, 0, .455, .02); box(.44, .36, .025, 0, .7, .25);
  set(11, 3, 0, 0, '#8d9296'); for (const k of [-.21, .21]) { rod([k, 0, -.2], [k, .46, .18], .012); rod([k, 0, .22], [k, .46, -.16], .012); rod([k, .46, .18], [k, .9, .26], .012); }
}

const WIDE = 1024;
const data = (w, h, a) => { const t = new THREE.DataTexture(a, w, h, THREE.RGBAFormat, THREE.FloatType); t.needsUpdate = true; return t; };
const atlas = (meshes, props) => {
  const corners = Math.max(...meshes.map(m => m.i.length)) + props.length, rows = Math.ceil(meshes.length * corners * 4 / WIDE), a = new Float32Array(WIDE * rows * 4);
  meshes.forEach((m, v) => {
    let o = v * corners * 16;
    const p = m.p, n = m.m, x = m.a, own = m.i.length;
    for (let c = 0; c < own; c++, o += 16) {
      const i = m.i[c], k = i * 3, j = i * 5;
      a[o] = p[k] / 1000; a[o + 1] = p[k + 1] / 1000; a[o + 2] = p[k + 2] / 1000; a[o + 3] = m.s[c / 3 | 0];
      a[o + 4] = n[k] / 127; a[o + 5] = n[k + 1] / 127; a[o + 6] = n[k + 2] / 127; a[o + 7] = x[j + 1] / 255 * 1.2;
      a[o + 8] = x[j + 2]; a[o + 9] = x[j + 3]; a[o + 10] = x[j + 4] / 255;
    }
    o += (corners - props.length - own) * 16;
    const put = (...q) => { a.set(q, o); o += 4; };
    for (const q of props) { put(...q.p, q.slot); put(...q.n, 1); put(q.bone, q.bone, 1, q.kind); put(q.col.r, q.col.g, q.col.b, q.prop); }
  });
  return { tex: data(WIDE, rows, a), corners, props: props.length };
};
const joints = data(14, D.joints.length, new Float32Array(D.joints.flatMap(j => j.flatMap(p => [...p, 0]))));
const poses = data(12, D.poses.length * 2, new Float32Array(D.poses.flat(3)));

const POSE = `
uniform float uT; uniform vec3 uCar[2]; uniform highp sampler2D uMesh, uJoint, uPose; uniform int uCorners;
attribute vec4 iA; attribute vec3 iShirt, iPants, iAcc; varying vec3 vRest; varying vec4 vKind; varying vec2 vPh; vec3 pp;
vec3 spin(vec4 q, vec3 v) { return v + 2. * cross(q.xyz, cross(q.xyz, v) + q.w * v); }
int gAct; float gKey, gX; int gVar;
vec4 quat(int b) {
  vec4 a = texelFetch(uPose, ivec2(b, gAct * 2), 0), c = texelFetch(uPose, ivec2(b, gAct * 2 + 1), 0);
  if (dot(a, c) < 0.) c = -c; a = mix(a, c, gKey);
  if (gX < 1.) { c = texelFetch(uPose, ivec2(b, 0), 0); if (dot(a, c) < 0.) c = -c; a = mix(c, a, gX); }
  return b == 11 ? a : normalize(a);
}
void chain(int b, float head, inout vec3 p, inout vec3 n) {
  for (int k = 0; k < 3; k++) {
    if (b == 0) break;
    vec3 o = texelFetch(uJoint, ivec2(b, gVar), 0).xyz; vec4 q = quat(b);
    if (b == 2) q = vec4(q.x * cos(head) + q.z * sin(head), q.y * cos(head) + q.w * sin(head), q.z * cos(head) - q.x * sin(head), q.w * cos(head) - q.y * sin(head));
    p = o + spin(q, p - o); n = spin(q, n);
    b = b == 4 ? 3 : b == 6 ? 5 : b == 8 ? 7 : b == 10 ? 9 : b == 2 || b == 3 || b == 5 ? 1 : 0;
  }
}
void pose(out vec3 p, out vec3 n) {
  gVar = int(iA.w + .5);
  int at0 = (gVar * uCorners + gl_VertexID) * 4;
  ivec2 size = textureSize(uMesh, 0);
  vec4 t0 = texelFetch(uMesh, ivec2(at0 % size.x, at0 / size.x), 0), t1 = texelFetch(uMesh, ivec2((at0 + 1) % size.x, (at0 + 1) / size.x), 0), t2 = texelFetch(uMesh, ivec2((at0 + 2) % size.x, (at0 + 2) / size.x), 0), t3 = texelFetch(uMesh, ivec2((at0 + 3) % size.x, (at0 + 3) / size.x), 0);
  int kind = int(t2.w + .5), prop = int(t3.w + .5), act = int(iA.y + .5); float ph = iA.x, t = uT + ph * 31.;
  p = t0.xyz; n = t1.xyz; vPh = vec2(iA.x, dot(iShirt, vec3(.3, .6, .1))); vRest = p; vKind = vec4(t0.w, t1.w, float(gVar), float(prop));
  if (prop > 0) {
    bool on = prop == 3 ? act == 3 : prop == 4 ? act == 4 || act == 7 : prop == 5 ? act == 5 : prop == 6 ? mod(floor(iA.z / 4.), 2.) >= 1. && act != 12 && act != 14 && act != 15 : act == 12;
    if (!on) { p = vec3(0.); return; }
  }
  vec3 at = instanceMatrix[3].xyz, d = uCar[0] - at, d1 = uCar[1] - at; if (dot(d1.xz, d1.xz) < dot(d.xz, d.xz)) d = d1;
  vec3 l = transpose(mat3(instanceMatrix)) * vec3(d.x, 0., d.z);
  float far = length(d.xz), turn = clamp(atan(-l.x, -l.z), -.85, .85) * smoothstep(130., 70., far), x = smoothstep(95., 60., far);
  gAct = act; gX = act == 1 || act == 2 || act == 3 || act == 4 || act == 8 || act == 9 ? x : 1.;
  if (act == 0 && fract(ph * 17.) > .5) gAct = 19;
  float speed = act == 1 ? 7. : act == 2 ? 7.5 : act == 4 ? 5. : act == 6 ? 4.8 : act == 7 ? 3.2 : act == 8 ? 12. : act == 9 ? 2. : act == 11 ? 2.6 : act == 3 || act == 14 || act == 15 ? 1.3 : .8;
  gKey = .5 + .5 * sin(t * speed);
  if (act == 8) gKey = smoothstep(.15, .85, gKey);
  float head = turn * .5 + .1 * sin(t * .53);
  if (kind == 0) {
    int b0 = int(t2.x + .5), b1 = int(t2.y + .5);
    vec3 q = p, m = n; chain(b0, head, p, n);
    if (t2.z < .995) { chain(b1, head, q, m); p = mix(q, p, t2.z); n = mix(m, n, t2.z); }
  } else if (kind == 1) {
    vec3 h = texelFetch(uJoint, ivec2(12, gVar), 0).xyz, m = vec3(0., 1., 0.); chain(6, head, h, m); p += h;
  } else if (kind == 2) { p.y += (texelFetch(uJoint, ivec2(1, gVar), 0).y - 1.02); chain(1, head, p, n); }
  if (kind != 3) {
    vec4 r = quat(11); p.x += r.x * smoothstep(.0, .9, p.y); p.y += r.y * (kind == 1 ? 1. : 1.);
    if (act == 1) p.y += .045 * x * abs(sin(t * 4.5));
    float breathe = sin(t * 1.7); p.x += .006 * sin(t * .9) * max(0., p.y - .8) * 2.; p.y += .003 * breathe * step(1., p.y);
    float yaw = act == 12 ? 0. : turn * .18; float c = cos(yaw), s = sin(yaw); mat3 m = mat3(c, 0., -s, 0., 1., 0., s, 0., c); p = m * p; n = m * n;
  }
  if (act == 6) {
    float u = fract(uT * .09 + ph), dir = u < .5 ? 1. : -1.; p = vec3(-p.z, p.y, p.x) * vec3(-dir, 1., -dir); n = vec3(-n.z, n.y, n.x) * vec3(-dir, 1., -dir);
    p.x += (abs(u * 2. - 1.) - .5) * -6.;
  }
}
`;
const COLOR = `
  { int sl = int(vKind.x + .5); float h = fract(iA.x * 7.31), g = fract(iA.x * 3.77), u = fract(iA.x * 11.3);
    vec3 skin = mix(vec3(.62, .36, .23), vec3(.34, .175, .1), h * h);
    vec3 hair = g > .92 ? vec3(.22, .21, .2) : mix(vec3(.012, .009, .007), vec3(.07, .037, .02), g * g);
    vec3 shoe = u < .4 ? vec3(.025) : u < .6 ? vec3(.55, .54, .5) : u < .8 ? vec3(.09, .06, .04) : vec3(.07, .09, .14);
    vec3 c = sl == 0 ? skin : sl == 1 ? iShirt : sl == 2 ? iPants : sl == 3 ? hair : sl == 4 ? shoe : iAcc;
    if (vKind.w > .5) c = sl == 5 ? iAcc : texelProp.rgb;
    vColor.rgb = c * vKind.y; vLip = vec4(skin, 0.); }
`;
const FRAG = `#include <color_fragment>
  { int sl = int(vKind.x + .5), v = int(vKind.z + .5);
    if (vKind.w < .5 && (sl == 1 || sl == 2)) { float y = vRest.y, a = vRest.x * 1.7 + vRest.z, k = exp(-pow((y - 1.04) * 14., 2.)) + exp(-pow((y - .5) * 16., 2.)) + .6 * exp(-pow((y - .84) * 20., 2.)) + .25; diffuseColor.rgb *= 1. + .07 * k * sin(y * 70. + 2.5 * sin(a * 19.)); }
    if (vKind.w < .5 && sl == 1 && v != uCoat) {
      float y = vRest.y, hem = texelFetch(uJoint, ivec2(11, v), 0).z, neck = texelFetch(uJoint, ivec2(2, v), 0).y, st = fract(vPh.x * 29.3);
      vec3 c = diffuseColor.rgb, alt = vPh.y > .18 ? c * vec3(.22, .26, .36) : mix(c, vec3(.62, .6, .55), .75);
      if (st < .09) diffuseColor.rgb = mix(c, alt, step(.6, fract(y * 19.)) * step(y, neck - .05));
      else if (st < .18) diffuseColor.rgb = mix(c, alt, step(neck - .17, y));
      else if (st < .25) diffuseColor.rgb = mix(c, alt, step(abs(vRest.x - .055), .032) * step(abs(y - neck + .16), .026) * step(vRest.z, -.04));
      else if (st < .36) { float w = .016 + max(0., y - hem) * .055, x = abs(vRest.x), front = step(vRest.z, -.03); diffuseColor.rgb = mix(c, alt, front * step(x, w)) * (1. - .4 * front * step(abs(x - w), .007)); }
      diffuseColor.rgb *= 1. - .45 * step(y, hem + .014);
    }
    if (vKind.w < .5 && sl == 0) {
      vec4 hd = texelFetch(uJoint, ivec2(11, v), 0); vec2 f = vec2(abs(vRest.x), vRest.y - hd.x) / hd.y; float front = step(vRest.z / hd.y, -.04) * step(abs(f.y), .08);
      float eye = 1. - smoothstep(.35, 1.2, length((f - vec2(.031, .004)) / vec2(.019, .0095)));
      float brow = 1. - smoothstep(.5, 1.25, length((f - vec2(.033, .025 - .12 * abs(f.x - .033))) / vec2(.027, .006)));
      float lip = 1. - smoothstep(.55, 1.2, length((f - vec2(0., -.047)) / vec2(.025, .008)));
      float nose = 1. - smoothstep(.4, 1.3, length((f - vec2(.012, -.022)) / vec2(.011, .006)));
      diffuseColor.rgb *= 1. - front * max(max(eye * .6, brow * .5), nose * .25);
      diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(.85, .55, .55), lip * front);
    }
  }`;

const material = tex => {
  const m = new THREE.MeshStandardMaterial({ vertexColors: false, roughness: .86, side: THREE.DoubleSide });
  m.defines = { USE_COLOR: '' };
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { uCoat: { value: KIND.coat }, uT, uCar, uMesh: { value: tex.tex }, uJoint: { value: joints }, uPose: { value: poses }, uCorners: { value: tex.corners } });
    s.fragmentShader = 'varying vec3 vRest; varying vec4 vKind; varying vec2 vPh; uniform highp sampler2D uJoint; uniform int uCoat;\n' + s.fragmentShader.replace('#include <color_fragment>', FRAG);
    s.vertexShader = 'vec4 vLip; vec4 texelProp;\n' + POSE.replace('int kind = int(t2.w + .5)', 'texelProp = t3; int kind = int(t2.w + .5)') + s.vertexShader
      .replace('#include <color_vertex>', '')
      .replace('#include <beginnormal_vertex>', 'vec3 pn; pose(pp, pn); vec3 objectNormal = pn;\n' + COLOR)
      .replace('#include <begin_vertex>', 'vec3 transformed = pp;');
  };
  m.customProgramCacheKey = () => 'folk1';
  return m;
};

export const people = caps => [NEARS, FARS].map((list, lv) => {
  const tex = atlas(list, lv ? PROPS.filter(q => q.prop === 4 || q.prop === 5 || q.prop === 11) : PROPS), g = new THREE.BufferGeometry(), max = caps[lv];
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(tex.corners * 3), 3));
  g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(tex.corners * 3), 3));
  for (const k of ['iA', 'iShirt', 'iPants', 'iAcc']) g.setAttribute(k, new THREE.InstancedBufferAttribute(new Float32Array(max * (k === 'iA' ? 4 : 3)), k === 'iA' ? 4 : 3));
  const m = new THREE.InstancedMesh(g, material(tex), max);
  m.frustumCulled = false; m.receiveShadow = lv < 1; m.count = 0; m.visible = false; m.raycast = () => {};
  console.info('folk corners', tex.corners, tex.props);
  return m;
});

const turnBy = (q, o, v, k) => { const [x, y, z, w] = q, a = v.x - (o ? o[0] : 0), b = v.y - (o ? o[1] : 0), c = v.z - (o ? o[2] : 0), tx = 2 * (y * c - z * b), ty = 2 * (z * a - x * c), tz = 2 * (x * b - y * a); v.set(a + w * tx + y * tz - z * ty + (o ? o[0] : 0), b + w * ty + z * tx - x * tz + (o ? o[1] : 0), c + w * tz + x * ty - y * tx + (o ? o[2] : 0)); };
const PARENT = [0, 0, 1, 1, 3, 1, 5, 0, 7, 0, 9];
const kit = new Map();
export const bake = (kind, act, cols, near) => {
  const key = [kind, act, near, ...cols].join(); let g = kit.get(key); if (g) return g;
  const m = (near ? NEARS : FARS)[kind], J = D.joints[kind], pose = D.poses[act][0], n = m.p.length / 3, P = [], N = [], v = new THREE.Vector3(), u = new THREE.Vector3(), q = new THREE.Vector3(), r = new THREE.Vector3();
  const C = cols.map(c => new THREE.Color(c));
  const run = (b, p, nn) => { for (; b; b = PARENT[b]) { turnBy(pose[b], J[b], p); turnBy(pose[b], null, nn); } };
  for (let i = 0; i < n; i++) {
    v.set(m.p[i * 3] / 1000, m.p[i * 3 + 1] / 1000, m.p[i * 3 + 2] / 1000); u.set(m.m[i * 3] / 127, m.m[i * 3 + 1] / 127, m.m[i * 3 + 2] / 127); q.copy(v); r.copy(u);
    const w = m.a[i * 5 + 4] / 255; run(m.a[i * 5 + 2], v, u); run(m.a[i * 5 + 3], q, r); v.lerp(q, 1 - w); u.lerp(r, 1 - w).normalize();
    v.x += pose[11][0] * Math.min(1, v.y / .9); v.y += pose[11][1];
    P.push(v.clone()); N.push(u.clone());
  }
  const out = { p: new Float32Array(m.i.length * 3), n: new Float32Array(m.i.length * 3), c: new Float32Array(m.i.length * 3) };
  for (let c = 0; c < m.i.length; c++) {
    const i = m.i[c], col = C[m.s[c / 3 | 0]], s = m.a[i * 5 + 1] / 255 * 1.2;
    P[i].toArray(out.p, c * 3); N[i].toArray(out.n, c * 3); out.c.set([col.r * s, col.g * s, col.b * s], c * 3);
  }
  g = new THREE.BufferGeometry(); for (const [k, a] of [['position', out.p], ['normal', out.n], ['color', out.c]]) g.setAttribute(k, new THREE.BufferAttribute(a, 3));
  kit.set(key, g); return g;
};
