import * as THREE from 'three';
import { daylight, ROW_OF } from './daylight.js';

const BEAM = `void headBeam(const in SpotLight lamp, const in vec3 at, inout IncidentLight light) {
  vec3 up = normalize((viewMatrix * vec4(0., 1., 0., 0.)).xyz), ahead = -lamp.direction, f = normalize(ahead - up * dot(ahead, up)), rel = at - lamp.position;
  float x = dot(rel, f), y = dot(rel, up), z = abs(dot(rel, cross(f, up))), tall = smoothstep(-5.6, -3.4, y), wide = (4.6 + max(x, 0.) * .085) * (1. + tall * .9);
  float pool = smoothstep(7., 15., x) * (1. - smoothstep(72., 92., x)), high = smoothstep(20., 60., x) * (1. - smoothstep(110., 210., x));
  float side = exp(-pow(z / wide, 4.)), spill = exp(-pow(z / (wide * 2.6), 2.));
  light.color = lamp.color * (pool * (side + spill * .16) * (1. + .5 * smoothstep(30., 75., x)) + high * spill * (.07 + tall * .5));
  light.direction = normalize(normalize(-rel) + up * 1.3); light.visible = true;
#ifdef LEAFY
  light.color *= .38;
#endif
}
`;
THREE.ShaderChunk.lights_pars_begin = THREE.ShaderChunk.lights_pars_begin + '\n#if NUM_SPOT_LIGHTS > 0\n' + BEAM + '#endif\n';
THREE.ShaderChunk.lights_fragment_begin = THREE.ShaderChunk.lights_fragment_begin.replace('getSpotLightInfo( spotLight, geometryPosition, directLight );', 'getSpotLightInfo( spotLight, geometryPosition, directLight );\n\t\tif ( spotLight.decay < .01 ) headBeam( spotLight, geometryPosition, directLight );');

const HILLY = ['nine', 'suhua', 'central', 'south', 'ali', 'wuling', 'guo5', 'guo3', 'guo3n', 'guo3c', 'guo6', 'yangjin', 'neicoast', 'nanhui'];
const MIST = new THREE.Color('#d3d9dc'), DUSK = new THREE.Color('#2b323c');
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), hash = n => { const x = Math.sin(n * 127.1) * 43758.5453; return x - Math.floor(x); };
const wave = x => { const i = Math.floor(x), f = x - i, t = f * f * (3 - 2 * f); return hash(i) + (hash(i + 1) - hash(i)) * t; };
const TURN = ['day', 'pm', 'dusk', 'night', 'dawn'];
export const TIME_NAMES = { auto: '自動', dawn: '清晨', day: '白天', pm: '午後', dusk: '黃昏', night: '夜間' };
export const WX_NAMES = { clear: '晴', drizzle: '小雨', storm: '暴雨', fog: '起霧', auto: '自動' };
const OLD = { day: ['day', 'clear'], night: ['night', 'clear'], rain: ['night', 'drizzle'], fog: ['day', 'fog'], random: ['day', 'auto'] };
let hilly = false, keys = [[0, 0, 0]], seed = 1, clock = 0, tunnel = () => false;
const along = t => { let i = 0; while (i < keys.length - 1 && t >= keys[i + 1][0]) i++; const a = keys[i], b = keys[i + 1] ?? a, k = b === a ? 0 : clamp((t - a[0]) / (b[0] - a[0]), 0, 1), e = k * k * (3 - 2 * k); return [a[1] + (b[1] - a[1]) * e, a[2] + (b[2] - a[2]) * e]; };
const place = s => weather.pick === 'auto' ? clamp((wave(s / 2600 + seed) - .22) * 3.5, 0, 1) : 1;
const gripOf = r => r <= .5 ? 1 - .3 * r : .85 - .4 * (r - .5);
export const weather = {
  choice: 'auto', time: 'day', pick: 'clear', grip: 1, pace: 1, gap: 1, list: ['clear'], times: Object.keys(TIME_NAMES), wetTime: 0, ranTime: 0,
  rainAt(s) { return tunnel(s) ? 0 : along(clock)[0] * place(s); },
  cloudAt(s) { return Math.max(along(clock)[1] * (weather.pick === 'auto' ? .4 + .6 * place(s) : 1), along(clock)[0] * place(s)); },
  gripAt(s) { return gripOf(weather.rainAt(s)); },
  wet(live) { return live && weather.ranTime > 5 ? weather.wetTime / weather.ranTime > .2 : weather.pick === 'drizzle' || weather.pick === 'storm'; },
};
const plan = () => {
  clock = 0; weather.wetTime = weather.ranTime = 0; seed = 1 + Math.random() * 900;
  const pm = weather.time === 'pm', p = weather.pick, between = (a, b) => a + Math.random() * (b - a), flat = (r, c) => keys = [[0, r, c]];
  if (p === 'drizzle') flat(.5, .75); else if (p === 'storm') flat(1, 1); else if (p === 'fog') flat(0, 0);
  else if (p === 'clear') keys = pm && hilly ? [[0, 0, .15], [240, 0, .5]] : [[0, 0, 0]];
  else if (hilly && pm) {
    let t = between(30, 60); keys = [[0, 0, .15], [t, 0, .65], [t += between(25, 40), .5, .8]];
    if (Math.random() < .75) keys.push([t += between(30, 60), .5, .9], [t += between(25, 45), 1, 1], [t += between(70, 150), 1, 1]);
    else keys.push([t += between(60, 120), .5, .8]);
    keys.push([t += between(30, 60), .5, .7], [t += between(30, 60), 0, .45], [t += between(60, 90), 0, .15]);
  } else if (Math.random() < (hilly ? .6 : .25)) { let t = between(30, 110); keys = [[0, 0, 0], [t, 0, .5], [t += between(30, 50), .5, .75], [t += between(60, 150), .5, .7], [t += between(30, 60), 0, .2]]; }
  else flat(0, 0);
};
export function setWeather(time, pick, route) {
  hilly = HILLY.includes(route);
  weather.list = hilly ? ['clear', 'drizzle', 'storm', 'fog', 'auto'] : ['clear', 'drizzle', 'storm', 'auto'];
  if (OLD[pick]) [time, pick] = [time ?? OLD[pick][0], OLD[pick][1]];
  weather.choice = TIME_NAMES[time] ? time : 'auto';
  if (weather.choice !== 'auto') weather.time = weather.choice;
  weather.pick = weather.list.includes(pick) ? pick : hilly ? 'auto' : 'clear';
  plan();
}
export const rollWeather = plan;
export const showTime = n => weather.time = weather.choice === 'auto' ? TURN[n % TURN.length] : weather.choice;
export const raceTime = (store, saved, again) => {
  const n = store.get('turn', 0);
  if (weather.choice !== 'auto' || again) return showTime(n);
  if (saved) return weather.time = TURN.includes(saved.tm) ? saved.tm : showTime(n);
  showTime(n); store.set('turn', n + 1);
};

const GLOW_V = `attribute vec3 tint; attribute float size, streak; uniform float scale, most, reach; varying vec3 vT; varying float vS;
void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * mv; float d = -mv.z; gl_PointSize = clamp(size * scale / max(d, 1.), 1.5, streak > .5 ? most * 3. : most); if (streak > .5) gl_Position = projectionMatrix * vec4(mv.xyz * .8, 1.); vT = tint * (1. - smoothstep(reach * .6, reach, d)); vS = streak; }`;
const GLOW_F = `varying vec3 vT; varying float vS;
void main(){ vec2 q = gl_PointCoord - .5; if (vS > .5) q.x *= 8.; float r = length(q) * 2.; if (r > 1.) discard; float a = (1. - r) * (1. - r) + smoothstep(.34, .12, r) * (1. - vS) * .8; if (vS > .5) a *= smoothstep(.4, .56, gl_PointCoord.y); gl_FragColor = vec4(vT * a, 1.); }`;
const RAIN_V = `uniform vec3 move, fall; uniform float len; attribute float end; varying float vA;
void main(){ vec3 box = vec3(36., 18., 36.), p = mod(position * box + move - cameraPosition, box) - box * .5 + cameraPosition; p -= fall * len * end; vec4 mv = viewMatrix * vec4(p, 1.); vA = (1. - end * .8) * smoothstep(.6, 3., -mv.z); gl_Position = projectionMatrix * mv; }`;

export function makeWeather({ scene, cam, renderer, sky, T, cars, rivals, G, racer, M, lite, sound, X, LANE, toast }) {
  tunnel = s => !!(T.inTunnel?.(s) || T.inShed?.(s));
  const SP = 900, sp = new Float32Array(SP * 3), sc = new Float32Array(SP * 3), ss = new Float32Array(SP), sk = new Float32Array(SP), N = 1200, pos = new Float32Array(N * 3), tint = new Float32Array(N * 3), size = new Float32Array(N), streak = new Float32Array(N);
  let glow = null, spot = null, rain = null, pools = null, poles = null, lens = null, drops = [], noise = null, hiss = null, low_ = null, wired = null, n = 0, ox = 0, oy = 0, oz = 0, was = false, drawn = 0, lensOn = true, spray = null, puddles = null, sn = 0, rain_ = 0, hydro = 0, again = 0, dryFor = 99, thunder = 12, rumble = null, shown = 0, sheets = null, ridges = [], sheetTex = null;
  const kept = {}, wrote = {};
  const haze = () => { for (const k of ['near', 'far']) if (scene.fog[k] !== wrote[k]) kept[k] = scene.fog[k]; else scene.fog[k] = kept[k]; };
  const clip = (near, far) => { scene.fog.near = wrote.near = Math.min(scene.fog.near, near); scene.fog.far = wrote.far = Math.min(scene.fog.far, far); };
  const far0 = cam.far, base = [M.road, M.road2].map(m => ({ m, color: m.color.clone(), rough: m.roughness })), P = {}, Q = {}, fwd = new THREE.Vector3(), v = new THREE.Vector3(), move = new THREE.Vector3(), fog = new THREE.Color();
  const cap = { value: 1e3 };
  for (const m of [M.road, M.road2]) { m.onBeforeCompile = s => { s.uniforms.uCap = cap; s.fragmentShader = 'uniform float uCap;\n' + s.fragmentShader.replace('#include <opaque_fragment>', 'float lum_ = dot(outgoingLight, vec3(.2126, .7152, .0722));\n if (lum_ > uCap) outgoingLight *= (uCap * (2.3 - 1.3 * exp((uCap - lum_) / (1.3 * uCap)))) / lum_;\n#include <opaque_fragment>'); }; m.customProgramCacheKey = () => 'roadcap'; m.needsUpdate = true; }
  const geo = new THREE.BufferGeometry(), sgeo = new THREE.BufferGeometry();
  for (const [name, a, k] of [['position', sp, 3], ['tint', sc, 3], ['size', ss, 1], ['streak', sk, 1]]) sgeo.setAttribute(name, new THREE.BufferAttribute(a, k).setUsage(THREE.DynamicDrawUsage));
  const GREY = new THREE.Color(), SKY = new THREE.Color(), HOR = new THREE.Color();
  for (const [name, a, k] of [['position', pos, 3], ['tint', tint, 3], ['size', size, 1], ['streak', streak, 1]]) geo.setAttribute(name, new THREE.BufferAttribute(a, k).setUsage(THREE.DynamicDrawUsage));
  const build = () => {
    glow = new THREE.Points(geo, new THREE.ShaderMaterial({ uniforms: { scale: { value: 600 }, most: { value: 48 }, reach: { value: 500 } }, vertexShader: GLOW_V, fragmentShader: GLOW_F, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false }));
    glow.frustumCulled = false; glow.renderOrder = 4;
    spot = new THREE.SpotLight('#ffe2b4', 0, 240, .6, .5, 0);
    const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,230,200,1)'); g.addColorStop(.5, 'rgba(255,224,192,.4)'); g.addColorStop(1, 'rgba(255,220,185,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64);
    pools = new THREE.InstancedMesh(new THREE.PlaneGeometry(13, 13).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, opacity: .13, blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -12 }), 16);
    pools.frustumCulled = false; pools.renderOrder = 3; pools.count = 0;
    poles = new THREE.InstancedMesh(new THREE.BoxGeometry(.2, 9, .2).translate(0, 4.5, 0), new THREE.MeshLambertMaterial({ color: '#8b9095' }), 16); poles.frustumCulled = false; poles.count = 0;
  };
  const extras = () => {
    spray = new THREE.Points(sgeo, new THREE.ShaderMaterial({ uniforms: { scale: { value: 600 }, most: { value: 90 }, reach: { value: 260 } }, vertexShader: GLOW_V, fragmentShader: 'varying vec3 vT; varying float vS; void main(){ float r = length(gl_PointCoord - .5) * 2.; if (r > 1.) discard; gl_FragColor = vec4(.78, .8, .83, vT.r * (1. - r) * (1. - r)); }', transparent: true, depthWrite: false }));
    spray.frustumCulled = false; spray.renderOrder = 4;
    const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, '#fff'); g.addColorStop(.7, '#ddd'); g.addColorStop(1, '#000'); x.fillStyle = g; x.fillRect(0, 0, 64, 64);
    puddles = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#a9bccb', roughness: .03, metalness: .9, alphaMap: new THREE.CanvasTexture(c), transparent: true, opacity: .88, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -10 }), 16);
    puddles.frustumCulled = false; puddles.renderOrder = 2; puddles.count = 0;
  };
  const curtains = () => {
    const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d');
    for (let i = 0; i < 260; i++) { const px = Math.random() * 256, py = Math.random() * 256, len = 24 + Math.random() * 70; x.strokeStyle = `rgba(214,224,234,${.08 + Math.random() * .3})`; x.lineWidth = .6 + Math.random() * 1.2; for (const dy of [0, -256]) { x.beginPath(); x.moveTo(px, py + dy); x.lineTo(px - len * .14, py + dy + len); x.stroke(); } }
    for (let i = 0; i < 9; i++) { const px = Math.random() * 256, wide = 14 + Math.random() * 30, g = x.createLinearGradient(px - wide, 0, px + wide, 0); g.addColorStop(0, 'rgba(176,188,200,0)'); g.addColorStop(.5, 'rgba(176,188,200,.34)'); g.addColorStop(1, 'rgba(176,188,200,0)'); x.fillStyle = g; x.fillRect(px - wide, 0, wide * 2, 256); }
    sheetTex = new THREE.CanvasTexture(c); sheetTex.wrapS = sheetTex.wrapT = THREE.RepeatWrapping; sheetTex.repeat.set(2.5, 1.2);
    const geo_ = new THREE.PlaneGeometry(90, 34);
    sheets = (lite() ? [75, 125] : [70, 105, 145]).map(at => { const m = new THREE.Mesh(geo_, new THREE.MeshBasicMaterial({ map: sheetTex, transparent: true, depthWrite: false, opacity: 0 })); m.frustumCulled = false; m.renderOrder = 3; m.userData.at = at; return m; });
  };
  const splash = storm => {
    const m = Math.round((lite() ? 70 : 220) * storm), t = performance.now() / 150;
    for (let i = 0; i < m; i++) {
      const phase = t + hash(i) * 7, turn = Math.floor(phase), life = phase - turn, r = hash(i * 13.1 + turn), q = hash(i * 7.7 + turn * 3.3), s = G.s + 3 + r * r * 55;
      road(s, T.width(clamp(s, 0, T.length - 1)) * q, .08 + life * .14, P); puff(P.x, P.y, P.z, .42 * storm * (1 - life), .09 + life * .34);
    }
  };
  const puff = (x, y, z, a, s) => { if (sn >= SP) return; sp[sn * 3] = x; sp[sn * 3 + 1] = y; sp[sn * 3 + 2] = z; sc[sn * 3] = a; ss[sn] = s; sn++; };
  const pool = i => {
    const s = i * 80 + 10 + hash(i + 3) * 55; if (s < 40 || s > T.length - 40 || tunnel(s)) return null;
    const dip = height(s - 70) - height(s) > .7 && height(s + 70) - height(s) > .7;
    if (!dip && hash(i * 1.7) > .4) return null;
    const w = T.width(s), wide = dip ? w * .55 : 2.1;
    return { s, len: 7 + hash(i + 9) * 9, wide, d: dip ? w / 2 : hash(i + 5) < .5 ? wide / 2 + .15 : w - wide / 2 - .15 };
  };
  const water = storm => {
    let k = 0; const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), size = new THREE.Vector3(), at = new THREE.Vector3();
    if (storm && !G.br) for (let i = Math.floor(G.s / 80) - 1; i < Math.floor(G.s / 80) + 4 && k < 16; i++) {
      const p = pool(i); if (!p || weather.rainAt(p.s) < .75) continue;
      road(p.s, p.d, .035, P); road(p.s + 4, p.d, .035, Q);
      m.compose(at.set(P.x, P.y, P.z), q.setFromEuler(e.set(Math.atan2(Q.y - P.y, 4), -P.h, 0, 'YXZ')), size.set(p.wide, 1, p.len)); puddles.setMatrixAt(k++, m);
      if (G.mode === 'race' && again <= 0 && G.v > 50 && Math.abs(G.s - p.s) < p.len / 2 && Math.abs(G.d - p.d) < p.wide / 2 + .5) { hydro = .7; again = 7; toast?.('水漂', '收油穩住方向', .9); }
    }
    puddles.count = k; puddles.instanceMatrix.needsUpdate = true;
  };
  const boom = () => {
    const s = sound(); if (!s || !noise) return;
    const t = s.ac.currentTime, src = s.ac.createBufferSource(), low = s.ac.createBiquadFilter(), g = s.ac.createGain(); src.buffer = noise.buffer; src.loop = true; src.playbackRate.value = .35; low.type = 'lowpass'; low.frequency.value = 130;
    g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.16, t + 1.1); g.gain.exponentialRampToValueAtTime(.05, t + 2); g.gain.exponentialRampToValueAtTime(.11, t + 2.6); g.gain.exponentialRampToValueAtTime(.0001, t + 5.5);
    src.connect(low).connect(g).connect(s.bus); src.start(t); src.stop(t + 5.6); rumble = g;
  };
  const shower = () => {
    const count = lite() ? 800 : 4200, a = new Float32Array(count * 6), end = new Float32Array(count * 2);
    for (let i = 0; i < count; i++) { const r = [Math.random(), Math.random(), Math.random()]; a.set(r, i * 6); a.set(r, i * 6 + 3); end[i * 2 + 1] = 1; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(a, 3)); g.setAttribute('end', new THREE.BufferAttribute(end, 1));
    rain = new THREE.LineSegments(g, new THREE.ShaderMaterial({ uniforms: { move: { value: new THREE.Vector3() }, fall: { value: new THREE.Vector3() }, len: { value: .028 }, heavy: { value: .35 } }, vertexShader: RAIN_V, fragmentShader: 'uniform float heavy; varying float vA; void main(){ gl_FragColor = vec4(.66, .75, .88, vA * heavy); }', transparent: true, depthWrite: false }));
    rain.frustumCulled = false; rain.renderOrder = 5;
  };
  const dot = (x, y, z, r, g, b, s, flat = 0) => { if (n >= N) return; pos[n * 3] = x; pos[n * 3 + 1] = y; pos[n * 3 + 2] = z; tint[n * 3] = r; tint[n * 3 + 1] = g; tint[n * 3 + 2] = b; size[n] = s; streak[n] = flat; n++; };
  const lamps = (p, fx, fz, L, W, two, wet, wetting, speed, lit) => {
    const rx = -fz, rz = fx, face = ((cam.position.x - p.x) * fx + (cam.position.z - p.z) * fz) / (Math.hypot(cam.position.x - p.x, cam.position.z - p.z) || 1);
    if (lit) for (const k of two ? [-1, 1] : [0]) {
      const x = p.x + rx * k * W * .34, z = p.z + rz * k * W * .34, back = .55;
      if (face > .1) { const a = face * face * .45; dot(x + fx * (L / 2 + .1), p.y + .72, z + fz * (L / 2 + .1), a, a * .94, a * .8, .95); if (wet) dot(x + fx * (L / 2 + 2.2), p.y + .08, z + fz * (L / 2 + 2.2), a * 1.1, a, a * .8, 6, 1); }
      else if (face < -.1) { dot(x - fx * (L / 2 + .12), p.y + .8, z - fz * (L / 2 + .12), back, .03, .02, .6); if (wet) dot(x - fx * (L / 2 + 1.6), p.y + .08, z - fz * (L / 2 + 1.6), .9, .08, .04, 5.5, 1); }
    }
    if (wetting > .05 && speed > 14) for (let i = 0, m = Math.round((lite() ? 4 : 11) * (.3 + wetting * .7) * (L > 7 ? 1.6 : 1)); i < m; i++) { const t = (performance.now() * .0017 + i / m + L) % 1, a = .34 * wetting * wetting * (1 - t) * clamp(speed / 45, 0, 1), back = L / 2 + .6 + t * (L > 7 ? 18 : 13), side = (hash(i + Math.floor(performance.now() / 90)) - .5) * W * 1.3; puff(p.x - fx * back + rx * side, p.y + .4 + t * (L > 7 ? 2.8 : 2), p.z - fz * back + rz * side, a * .85, (1.6 + t * 3.6) * (L > 7 ? 1.3 : 1)); }
  };
  const road = (s, d, lift, o) => { T.pos(clamp(s, 0, T.length - 1), d, o); o.x -= ox; o.y += lift - oy; o.z -= oz; return o; };
  const inTown = s => !!X && !!T.kindOf && (T.kindOf(s, 1) === 'town' || T.kindOf(s, -1) === 'town');
  const street = wet => {
    let k = 0, q = 0; const m = new THREE.Matrix4(), b = G.br;
    for (let i = 0; i < 16; i++) {
      const s = Math.floor(((b ? G.u : G.s) - 40) / 40) * 40 + 20 + i * 40;
      if (b ? s < 0 || s > b.L : s < 0 || s > T.length - 2 || X && !T.lit(s) && !inTown(s) || T.inTunnel?.(s)) continue;
      const own = b || !T.lit(s), edge = b ? 7 : T.width(s) + .8;
      if (b) { b.pos(s, edge, P); P.x -= ox; P.y += 9 - oy; P.z -= oz; b.pos(s, 0, Q); Q.x -= ox; Q.y += .12 - oy; Q.z -= oz; } else road(s, edge, 9, P), road(s, edge - 3.8, .12, Q);
      dot(P.x, P.y, P.z, 1, .8, .5, 3.4);
      if (own) m.makeTranslation(P.x, P.y - 9, P.z), poles.setMatrixAt(q++, m);
      m.makeTranslation(Q.x, Q.y, Q.z); pools.setMatrixAt(k++, m); if (wet) dot(Q.x, Q.y, Q.z, .6, .4, .18, 11, 1);
    }
    pools.count = k; poles.count = q; pools.instanceMatrix.needsUpdate = poles.instanceMatrix.needsUpdate = true;
  };
  const studs = () => {
    if (G.br) return;
    for (let s = Math.ceil(G.s / 9) * 9; s < Math.min(T.length - 1, G.s + 170); s += 9) {
      if (T.inTunnel?.(s)) continue;
      const w = T.width(s), a = clamp(1.25 - (s - G.s) / 170, 0, 1) * .85;
      for (const d of [.2, w - .2]) { road(s, d, .06, P); dot(P.x, P.y, P.z, a, a * .55, a * .08, .22); }
      if (s % 18 < 9) for (const d of [-.5, w + .5]) { road(s, d, .75, P); dot(P.x, P.y, P.z, a, a * .7, a * .25, .2); }
      for (let d = X ? w / 2 : LANE; d < w - 1; d += X ? w : LANE) { road(s, d, .06, P); dot(P.x, P.y, P.z, a, a, a * .9, .2); }
    }
  };
  const height = s => T.roadY ? T.roadY(clamp(s, 0, T.length)) : T.at(T.gy, clamp(s, 0, T.length));
  const bank = () => {
    const s = G.s, y = height(s), k = clamp((wave(s / 520 + 7) - .5) * 1.9 + .45 + clamp(((height(s - 1500) + height(s + 1500)) / 2 - y) / 80, 0, .35) + clamp((y - 2000) / 1500, 0, .3), 0, 1);
    return T.inTunnel?.(s) ? 900 : 200 - 135 * k;
  };
  const patter = level => {
    const s = sound(), on = level > .02;
    if (!s || !noise && !on) return;
    if (!noise || noise.context !== s.ac) {
      const b = s.ac.createBuffer(1, s.ac.sampleRate * 2, s.ac.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (.7 + .3 * Math.random());
      noise = s.ac.createBufferSource(); noise.buffer = b; noise.loop = true; const hi = s.ac.createBiquadFilter(), low = low_ = s.ac.createBiquadFilter(); hiss = s.ac.createGain(); hi.type = 'highpass'; hi.frequency.value = 350; low.type = 'lowpass'; low.frequency.value = 2200; hiss.gain.value = 0; noise.connect(hi).connect(low).connect(hiss); noise.start(); wired = null;
    }
    if (wired !== s.bus) hiss.disconnect(), hiss.gain.cancelScheduledValues(0), hiss.gain.value = 0, hiss.connect(s.bus), wired = s.bus;
    low_.frequency.value = 1700 + 900 * level; hiss.gain.setTargetAtTime(on ? .006 + .058 * level * level : 0, s.ac.currentTime, .5);
  };
  const bead = () => {
    const c = document.createElement('canvas'); c.width = c.height = 32; const x = c.getContext('2d');
    x.beginPath(); x.arc(16, 16, 14, 0, 7); x.clip();
    const body = x.createLinearGradient(8, 4, 24, 30); body.addColorStop(0, 'rgba(8,14,22,.6)'); body.addColorStop(.55, 'rgba(120,150,175,.12)'); body.addColorStop(1, 'rgba(235,245,255,.75)'); x.fillStyle = body; x.fillRect(0, 0, 32, 32);
    x.strokeStyle = 'rgba(5,10,16,.55)'; x.lineWidth = 4; x.beginPath(); x.arc(16, 16, 14, 2.6, 5.6); x.stroke();
    x.fillStyle = 'rgba(255,255,255,.95)'; x.beginPath(); x.arc(20, 22, 3, 0, 7); x.fill();
    return c;
  };
  let sprite = null;
  const glass = (dt, level, speed) => {
    const on = level > .08;
    if (!on || !lensOn) { if (lens) lens.hidden = true; return; }
    if (!lens) { lens = document.createElement('canvas'); lens.id = 'lensrain'; lens.style.cssText = 'position:fixed;left:0;top:0;width:100%;height:100%;pointer-events:none'; renderer.domElement.after(lens); sprite = bead(); }
    lens.hidden = false;
    if ((drawn += dt) < .04) return;
    const step = Math.min(drawn, .1); drawn = 0; const w = Math.round(innerWidth * .75), h = Math.round(innerHeight * .75); if (lens.width !== w || lens.height !== h) lens.width = w, lens.height = h;
    const x = lens.getContext('2d'), rush = clamp(speed / 70, 0, 1), most = Math.round((lite() ? 16 : 34) * level * level) + 2; x.clearRect(0, 0, w, h);
    if (drops.length < most && Math.random() < .12 + level * level * .55) drops.push({ x: Math.random(), y: Math.random() * .8, r: 2.4 + Math.random() ** 2 * 3.8, age: 0, life: 1.2 + Math.random() * 2 });
    drops = drops.filter(q => { q.age += step; const k = rush * rush * step * (.2 + q.r * .06); q.vx = (q.x - .5) * k; q.vy = (q.y - .62) * k + (1 - rush) * step * .02 * q.r; q.x += q.vx; q.y += q.vy; return q.age < q.life && q.x > 0 && q.x < 1 && q.y > 0 && q.y < 1; });
    for (const q of drops) {
      const a = Math.min(1, (q.life - q.age) * 2), px = q.x * w, py = q.y * h, turn = Math.atan2(q.vy * h, q.vx * w) - Math.PI / 2, long = 1 + rush * .45;
      x.save(); x.translate(px, py); x.rotate(turn);
      if (rush > .25) { x.strokeStyle = `rgba(215,232,250,${a * .22 * rush})`; x.lineWidth = q.r * .7; x.beginPath(); x.moveTo(0, 0); x.lineTo(0, -q.r * 3 * rush); x.stroke(); }
      x.globalAlpha = a * .85; x.drawImage(sprite, -q.r, -q.r * long, q.r * 2, q.r * 2 * long); x.restore();
    }
  };
  const leave = () => {
    if (glow) scene.remove(glow, spot, spot.target, pools, poles, spray, puddles);
    if (sheets) scene.remove(...sheets);
    for (const m of ridges) m.visible = true;
    ridges = [];
    if (rain) scene.remove(rain);
    for (const b of base) b.m.color.copy(b.color), b.m.roughness = b.rough;
    scene.environmentIntensity = .45; scene.background = null; cap.value = 1e3; cam.far = far0; cam.updateProjectionMatrix();
  };
  return {
    lens(on) { lensOn = on; },
    day: f => ROW_OF[weather.time] ?? f,
    frame(dt, O) {
      const live = G.mode === 'race' || G.mode === 'count', speed = G.mode === 'menu' ? 0 : G.v;
      if (G.mode === 'menu') clock = 0; else if (G.mode === 'race') clock = G.t;
      const night = weather.time === 'night', fogged = weather.pick === 'fog', inside = tunnel(G.s), here = weather.rainAt(G.s), sky_ = weather.cloudAt(G.s);
      const dusk = weather.time === 'dusk', dawn = weather.time === 'dawn', beam = night || dusk;
      daylight(weather.time, sky, renderer, dt, sky_);
      again -= dt; hydro = Math.max(0, hydro - dt);
      weather.grip = gripOf(here) * (hydro > 0 ? 1 - .22 * Math.min(1, hydro / .2, (.7 - hydro) / .15 + .3) : 1);
      const k = Math.min(1, here * 2); weather.pace = 1 - .15 * k; weather.gap = 1 + .5 * k;
      if (G.mode === 'race' && dt > 0) weather.ranTime += dt, weather.wetTime += here > .15 ? dt : 0;
      for (const r of rivals) if (r.dry) { const g = weather.gripAt(r.s ?? G.s); r.corner = r.c0 = r.dry[0] * Math.sqrt(g); if (r.dry[1]) r.late = r.dry[1] * g; }
      if (here > .1) dryFor = 0; else dryFor += dt;
      if (live && G.mode === 'race' && !G.br && dryFor > 25 && !inside) { const was_ = clock; clock += 10; const soon = weather.rainAt(Math.min(T.length - 1, G.s + Math.max(G.v, 20) * 10)); clock = was_; if (soon > .2) dryFor = 0, toast?.('前方下雨', '路面濕滑', 2.4); }
      patter(live && !inside ? here : 0);
      glass(dt, live && !document.hidden && !inside ? here : 0, speed);
      if (live && here > .8 && (thunder -= dt) < 0) thunder = 25 + Math.random() * 40, boom();
      const active = beam || dawn || fogged || here > .01 || sky_ > .01 || inside && along(clock)[0] > 0;
      if (active !== was) haze(), leave(), was = active;
      if (!active) return;
      if (!glow) build(), extras();
      haze();
      ox = O.x; oy = O.y; oz = O.z; n = 0; sn = 0;
      const wetness = along(clock)[0] * place(G.s), storm = clamp((wetness - .5) * 2, 0, 1), damp = clamp(wetness * 2, 0, 1), rich = damp > 0 && !lite(), lit = beam || dawn || fogged || storm > .2 || sky_ > .85;
      if (!glow.parent) scene.add(glow, spray, puddles);
      if (beam) {
        if (!spot.parent) scene.add(spot, spot.target, pools, poles);
        racer.root.getWorldDirection(fwd).negate(); fwd.y = 0; fwd.normalize();
        spot.position.copy(racer.root.position).addScaledVector(fwd, -4); spot.position.y += 6.5;
        spot.target.position.copy(racer.root.position).addScaledVector(fwd, 48); spot.intensity = night ? 4.3 : 2.2;
        if (!G.br) spot.target.position.y = road(G.s + 48, G.d, 0, Q).y;
        street(rich); studs();
      } else if (spot.parent) scene.remove(spot, spot.target, pools, poles);
      if (night) {
        sky.sun.intensity *= .65 - .3 * sky_; sky.hemi.intensity = 1.05 - .2 * sky_; scene.environmentIntensity = .27 + .07 * damp;
        for (const l of sky.pool) l.intensity *= .3, l.color.set('#ffe2c4');
        const town = !G.br && (T.lit(G.s) || inTown(G.s));
        HOR.set(town ? '#4a4048' : '#232c42'); sky.u.hor.value.copy(HOR).lerp(GREY.set('#232932'), sky_); sky.u.top.value.lerp(GREY.set('#0c1017'), sky_);
        scene.fog.color.copy(sky.u.hor.value).lerp(sky.u.top.value, .25);
      } else {
        SKY.set('#8f99a4').lerp(GREY.set('#343d48'), storm); HOR.set('#c3c9ce').lerp(GREY.set('#747e89'), storm);
        sky.u.top.value.lerp(SKY, sky_); sky.u.hor.value.lerp(HOR, sky_); sky.u.sun.value.lerp(HOR, sky_);
        sky.sun.intensity *= 1 - (.8 + .12 * storm) * sky_; sky.hemi.intensity *= 1 - .12 * sky_ - .2 * storm; scene.environmentIntensity = .45 - .15 * sky_;
        scene.fog.color.lerp(HOR, sky_);
      }
      if (damp > 0 && !fogged) {
        const far = storm > 0 ? 2200 * (1 - storm) + ((lite() ? 155 : 180) + (lite() ? 35 : 60) * wave(G.s / 700 + clock / 40)) * storm : 2200 - 700 * damp;
        if (!inside) clip(storm > 0 ? 14 + 110 * (1 - storm) : 120, far);
        const near = far < 700 && !inside;
        if (near) { fog.copy(scene.fog.color); scene.background = fog; sky.u.top.value.lerp(fog, storm); sky.u.hor.value.copy(fog); } else scene.background = null;
        const end = near ? far * 1.5 : far0; if (Math.abs(cam.far - end) > 2) cam.far = end, cam.updateProjectionMatrix();
      } else if (!fogged && cam.far !== far0) scene.background = null, cam.far = far0, cam.updateProjectionMatrix();
      const heavy = !fogged && !inside && storm > .35;
      if (heavy && !ridges.length) ridges = scene.children.filter(o => o.isMesh && o.material.customProgramCacheKey?.().startsWith('far') && o.visible);
      for (const m of ridges) m.visible = !heavy;
      if (heavy) {
        if (!sheets) curtains();
        cam.getWorldDirection(v); v.y = 0; v.normalize();
        sheetTex.offset.y = (performance.now() * .0021) % 1; sheetTex.offset.x = (G.s * .004) % 1;
        sheets.forEach((m, i) => { if (!m.parent) scene.add(m); const at = m.userData.at; m.position.copy(cam.position).addScaledVector(v, at); m.position.x += (wave(clock / 3 + i * 9) - .5) * 24; m.position.y += 9; m.rotation.set(0, Math.atan2(-v.x, -v.z), 0); m.material.opacity = (night ? .14 : .34) * storm * (.6 + .4 * wave(clock / 2.3 + i * 4)); m.material.color.setScalar(night ? .5 : 1); });
      } else if (sheets) scene.remove(...sheets);
      if (storm > .05 && !inside) splash(storm);
      for (const b of base) b.m.color.copy(b.color).multiplyScalar(night ? 1 - .54 * damp : 1 - .2 * damp - .2 * storm), b.m.roughness = rich ? b.rough + ((night ? .42 : .6) - b.rough) * damp - (night ? 0 : .3 * storm) : b.rough;
      cap.value = night ? .14 - .065 * damp : 1e3;
      let reach = 520;
      if (fogged) {
        const far = bank();
        fog.copy(MIST).lerp(DUSK, night ? 1 : sky.night || 0);
        clip(far * .1, far); scene.fog.color.copy(fog); scene.background = fog;
        sky.u.top.value.copy(fog); sky.u.hor.value.copy(fog);
        const end = far < 900 ? far * 1.5 : far0; if (Math.abs(cam.far - end) > 2) cam.far = end, cam.updateProjectionMatrix();
        reach = Math.min(far * 1.5, 500);
      }
      if (lit && !night) sky.night = Math.max(sky.night, .3);
      water(storm > .5);
      if (lit || damp > 0) for (const c of cars) if (c.on !== false && c.g.visible && Math.abs(c.s - G.s) < 450) { const h = c.g.rotation.y; lamps(c.g.position, -Math.sin(h), -Math.cos(h), c.L || 4.6, c.W || 1.8, c.type !== 'scooter', rich && night, weather.rainAt(c.s), c.v, lit); }
      if (lit || damp > 0) for (const r of rivals) if (r.on && r.car.root.visible) { r.car.root.getWorldDirection(v); lamps(r.car.root.position, -v.x, -v.z, 5.4, 1.5, true, rich && night, weather.rainAt(r.s ?? G.s), r.v, lit); }
      if (damp > 0 && live) { racer.root.getWorldDirection(v); lamps(racer.root.position, -v.x, -v.z, 5.4, 1.7, false, false, here, G.v, false); }
      for (const a of Object.values(sgeo.attributes)) a.needsUpdate = true;
      sgeo.setDrawRange(0, sn); spray.material.uniforms.scale.value = renderer.domElement.height / (2 * Math.tan(cam.fov * Math.PI / 360));
      for (const a of Object.values(geo.attributes)) a.needsUpdate = true;
      geo.setDrawRange(0, n);
      const u = glow.material.uniforms; u.reach.value = reach; u.scale.value = renderer.domElement.height / (2 * Math.tan(cam.fov * Math.PI / 360)); u.most.value = lite() ? 40 : 64;
      if (here > .02) {
        if (!rain) shower();
        if (!rain.parent) scene.add(rain);
        cam.getWorldDirection(v);
        const ru = rain.material.uniforms, count = rain.geometry.getAttribute('end').count / 2;
        rain.visible = true; rain.geometry.setDrawRange(0, Math.floor(count * (.12 + .88 * storm)) * 2); ru.len.value = .014 + .042 * storm; ru.heavy.value = .34 + (night ? .14 : .34) * storm;
        ru.fall.value.set(0, -19, 0).addScaledVector(v, -Math.min(speed, 80) * .55);
        move.y -= (12 + 9 * storm) * dt; ru.move.value.copy(move);
      } else if (rain) rain.visible = false;
    },
  };
}
