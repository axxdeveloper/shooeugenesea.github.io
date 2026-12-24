import * as THREE from 'three';

const BEAM = `void headBeam(const in SpotLight lamp, const in vec3 at, inout IncidentLight light) {
  vec3 up = normalize((viewMatrix * vec4(0., 1., 0., 0.)).xyz), ahead = -lamp.direction, f = normalize(ahead - up * dot(ahead, up)), rel = at - lamp.position;
  float x = dot(rel, f), y = dot(rel, up), z = abs(dot(rel, cross(f, up))), tall = smoothstep(-5.6, -3.4, y), wide = (4.6 + max(x, 0.) * .085) * (1. + tall * .9);
  float pool = smoothstep(7., 15., x) * (1. - smoothstep(72., 92., x)), high = smoothstep(20., 60., x) * (1. - smoothstep(110., 210., x));
  float side = exp(-pow(z / wide, 4.)), spill = exp(-pow(z / (wide * 2.6), 2.));
  light.color = lamp.color * (pool * (side + spill * .16) * (1. + .5 * smoothstep(30., 75., x)) + high * spill * (.07 + tall * .5));
  light.direction = normalize(normalize(-rel) + up * 1.3); light.visible = true; }
`;
THREE.ShaderChunk.lights_pars_begin = THREE.ShaderChunk.lights_pars_begin + '\n#if NUM_SPOT_LIGHTS > 0\n' + BEAM + '#endif\n';
THREE.ShaderChunk.lights_fragment_begin = THREE.ShaderChunk.lights_fragment_begin.replace('getSpotLightInfo( spotLight, geometryPosition, directLight );', 'getSpotLightInfo( spotLight, geometryPosition, directLight );\n\t\tif ( spotLight.decay < .01 ) headBeam( spotLight, geometryPosition, directLight );');

export const weather = { pick: 'day', now: 'day', grip: 1, pace: 1, gap: 1, list: ['day'] };
export const WX_NAMES = { day: '白天', night: '夜間', rain: '夜間下雨', fog: '山上起霧', random: '隨機' };
const HILLY = ['nine', 'suhua', 'central', 'south', 'ali', 'wuling'];
const MIST = new THREE.Color('#d3d9dc'), DUSK = new THREE.Color('#2b323c');
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), hash = n => { const x = Math.sin(n * 127.1) * 43758.5453; return x - Math.floor(x); };
const wave = x => { const i = Math.floor(x), f = x - i, t = f * f * (3 - 2 * f); return hash(i) + (hash(i + 1) - hash(i)) * t; };

const roll = now => { weather.now = now; const wet = now === 'rain'; weather.grip = wet ? .75 : 1; weather.pace = wet ? .85 : 1; weather.gap = wet ? 1.5 : 1; };
export function setWeather(pick, route) {
  weather.list = HILLY.includes(route) ? ['day', 'night', 'rain', 'fog', 'random'] : ['day', 'night', 'rain', 'random'];
  weather.pick = weather.list.includes(pick) ? pick : 'day';
  roll(weather.pick === 'random' ? 'day' : weather.pick);
}
export const rollWeather = () => { if (weather.pick === 'random') { const any = weather.list.filter(k => k !== 'random'); roll(any[Math.random() * any.length | 0]); } };

const GLOW_V = `attribute vec3 tint; attribute float size, streak; uniform float scale, most, reach; varying vec3 vT; varying float vS;
void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * mv; float d = -mv.z; gl_PointSize = clamp(size * scale / max(d, 1.), 1.5, streak > .5 ? most * 3. : most); if (streak > .5) gl_Position = projectionMatrix * vec4(mv.xyz * .8, 1.); vT = tint * (1. - smoothstep(reach * .6, reach, d)); vS = streak; }`;
const GLOW_F = `varying vec3 vT; varying float vS;
void main(){ vec2 q = gl_PointCoord - .5; if (vS > .5) q.x *= 8.; float r = length(q) * 2.; if (r > 1.) discard; float a = (1. - r) * (1. - r) + smoothstep(.34, .12, r) * (1. - vS) * .8; if (vS > .5) a *= smoothstep(.4, .56, gl_PointCoord.y); gl_FragColor = vec4(vT * a, 1.); }`;
const RAIN_V = `uniform vec3 move, fall; uniform float len; attribute float end; varying float vA;
void main(){ vec3 box = vec3(36., 18., 36.), p = mod(position * box + move - cameraPosition, box) - box * .5 + cameraPosition; p -= fall * len * end; vec4 mv = viewMatrix * vec4(p, 1.); vA = (1. - end * .8) * smoothstep(.6, 3., -mv.z); gl_Position = projectionMatrix * mv; }`;

export function makeWeather({ scene, cam, renderer, sky, T, cars, rivals, G, racer, M, lite, sound, X, LANE }) {
  const N = 1200, pos = new Float32Array(N * 3), tint = new Float32Array(N * 3), size = new Float32Array(N), streak = new Float32Array(N);
  let glow = null, spot = null, rain = null, pools = null, poles = null, lens = null, drops = [], noise = null, hiss = null, wired = null, n = 0, ox = 0, oy = 0, oz = 0, was = 'day', drawn = 0, lensOn = true;
  const kept = {}, wrote = {};
  const haze = () => { for (const k of ['near', 'far']) if (scene.fog[k] !== wrote[k]) kept[k] = scene.fog[k]; else scene.fog[k] = kept[k]; };
  const clip = (near, far) => { scene.fog.near = wrote.near = Math.min(scene.fog.near, near); scene.fog.far = wrote.far = Math.min(scene.fog.far, far); };
  const far0 = cam.far, base = [M.road, M.road2].map(m => ({ m, color: m.color.clone(), rough: m.roughness })), P = {}, Q = {}, fwd = new THREE.Vector3(), v = new THREE.Vector3(), move = new THREE.Vector3(), fog = new THREE.Color();
  const cap = { value: 1e3 };
  for (const m of [M.road, M.road2]) { m.onBeforeCompile = s => { s.uniforms.uCap = cap; s.fragmentShader = 'uniform float uCap;\n' + s.fragmentShader.replace('#include <opaque_fragment>', 'float lum_ = dot(outgoingLight, vec3(.2126, .7152, .0722));\n if (lum_ > uCap) outgoingLight = mix(outgoingLight, vec3(lum_), .6) * ((uCap + (lum_ - uCap) * .08) / lum_);\n#include <opaque_fragment>'); }; m.customProgramCacheKey = () => 'roadcap'; m.needsUpdate = true; }
  const geo = new THREE.BufferGeometry();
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
  const shower = () => {
    const count = lite() ? 350 : 1100, a = new Float32Array(count * 6), end = new Float32Array(count * 2);
    for (let i = 0; i < count; i++) { const r = [Math.random(), Math.random(), Math.random()]; a.set(r, i * 6); a.set(r, i * 6 + 3); end[i * 2 + 1] = 1; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(a, 3)); g.setAttribute('end', new THREE.BufferAttribute(end, 1));
    rain = new THREE.LineSegments(g, new THREE.ShaderMaterial({ uniforms: { move: { value: new THREE.Vector3() }, fall: { value: new THREE.Vector3() }, len: { value: .028 } }, vertexShader: RAIN_V, fragmentShader: 'varying float vA; void main(){ gl_FragColor = vec4(.62, .72, .85, vA * .38); }', transparent: true, depthWrite: false }));
    rain.frustumCulled = false; rain.renderOrder = 5;
  };
  const dot = (x, y, z, r, g, b, s, flat = 0) => { if (n >= N) return; pos[n * 3] = x; pos[n * 3 + 1] = y; pos[n * 3 + 2] = z; tint[n * 3] = r; tint[n * 3 + 1] = g; tint[n * 3 + 2] = b; size[n] = s; streak[n] = flat; n++; };
  const lamps = (p, fx, fz, L, W, two, wet, spray, speed, lit) => {
    const rx = -fz, rz = fx, face = ((cam.position.x - p.x) * fx + (cam.position.z - p.z) * fz) / (Math.hypot(cam.position.x - p.x, cam.position.z - p.z) || 1);
    if (lit) for (const k of two ? [-1, 1] : [0]) {
      const x = p.x + rx * k * W * .34, z = p.z + rz * k * W * .34, back = .55;
      if (face > .1) { const a = face * face * .45; dot(x + fx * (L / 2 + .1), p.y + .72, z + fz * (L / 2 + .1), a, a * .94, a * .8, .95); if (wet) dot(x + fx * (L / 2 + 2.2), p.y + .08, z + fz * (L / 2 + 2.2), a * 1.1, a, a * .8, 6, 1); }
      else if (face < -.1) { dot(x - fx * (L / 2 + .12), p.y + .8, z - fz * (L / 2 + .12), back, .03, .02, .6); if (wet) dot(x - fx * (L / 2 + 1.6), p.y + .08, z - fz * (L / 2 + 1.6), .9, .08, .04, 5.5, 1); }
    }
    if (spray && speed > 14) for (let i = 0, m = lite() ? 2 : 4; i < m; i++) { const t = (performance.now() * .0017 + i / m + L) % 1, a = .05 * (1 - t) * clamp(speed / 50, 0, 1), back = L / 2 + .6 + t * 6, side = (hash(i + Math.floor(performance.now() / 90)) - .5) * W; dot(p.x - fx * back + rx * side, p.y + .35 + t * 1.2, p.z - fz * back + rz * side, a, a * 1.1, a * 1.2, 1.4 + t * 2.4); }
  };
  const road = (s, d, lift, o) => { T.pos(clamp(s, 0, T.length - 1), d, o); o.x -= ox; o.y += lift - oy; o.z -= oz; return o; };
  const street = wet => {
    let k = 0, q = 0; const m = new THREE.Matrix4(), b = G.br;
    for (let i = 0; i < 16; i++) {
      const s = Math.floor(((b ? G.u : G.s) - 40) / 40) * 40 + 20 + i * 40;
      if (b ? s < 0 || s > b.L : s < 0 || s > T.length - 2 || X && !T.lit(s) || T.inTunnel?.(s)) continue;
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
  const patter = on => {
    const s = sound();
    if (!s || !noise && !on) return;
    if (!noise || noise.context !== s.ac) {
      const b = s.ac.createBuffer(1, s.ac.sampleRate * 2, s.ac.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (.7 + .3 * Math.random());
      noise = s.ac.createBufferSource(); noise.buffer = b; noise.loop = true; const hi = s.ac.createBiquadFilter(), low = s.ac.createBiquadFilter(); hiss = s.ac.createGain(); hi.type = 'highpass'; hi.frequency.value = 350; low.type = 'lowpass'; low.frequency.value = 2200; hiss.gain.value = 0; noise.connect(hi).connect(low).connect(hiss); noise.start(); wired = null;
    }
    if (wired !== s.bus) hiss.disconnect(), hiss.gain.cancelScheduledValues(0), hiss.gain.value = 0, hiss.connect(s.bus), wired = s.bus;
    hiss.gain.setTargetAtTime(on && !T.inTunnel?.(G.s) && !T.inShed?.(G.s) ? .035 : 0, s.ac.currentTime, .25);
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
  const glass = (dt, on, speed) => {
    if (!on || !lensOn) { if (lens) lens.hidden = true; return; }
    if (!lens) { lens = document.createElement('canvas'); lens.id = 'lensrain'; lens.style.cssText = 'position:fixed;left:0;top:0;width:100%;height:100%;pointer-events:none'; renderer.domElement.after(lens); sprite = bead(); }
    lens.hidden = false;
    if ((drawn += dt) < .04) return;
    const step = Math.min(drawn, .1); drawn = 0; const w = Math.round(innerWidth * .75), h = Math.round(innerHeight * .75); if (lens.width !== w || lens.height !== h) lens.width = w, lens.height = h;
    const x = lens.getContext('2d'), rush = clamp(speed / 70, 0, 1), most = lite() ? 9 : 16; x.clearRect(0, 0, w, h);
    if (drops.length < most && Math.random() < .35) drops.push({ x: Math.random(), y: Math.random() * .8, r: 2.4 + Math.random() ** 2 * 3.8, age: 0, life: 1.2 + Math.random() * 2 });
    drops = drops.filter(q => { q.age += step; const k = rush * rush * step * (.2 + q.r * .06); q.vx = (q.x - .5) * k; q.vy = (q.y - .62) * k + (1 - rush) * step * .02 * q.r; q.x += q.vx; q.y += q.vy; return q.age < q.life && q.x > 0 && q.x < 1 && q.y > 0 && q.y < 1; });
    for (const q of drops) {
      const a = Math.min(1, (q.life - q.age) * 2), px = q.x * w, py = q.y * h, turn = Math.atan2(q.vy * h, q.vx * w) - Math.PI / 2, long = 1 + rush * 1.3;
      x.save(); x.translate(px, py); x.rotate(turn);
      if (rush > .25) { x.strokeStyle = `rgba(215,232,250,${a * .22 * rush})`; x.lineWidth = q.r * .7; x.beginPath(); x.moveTo(0, 0); x.lineTo(0, -q.r * 7 * rush); x.stroke(); }
      x.globalAlpha = a * .85; x.drawImage(sprite, -q.r, -q.r * long, q.r * 2, q.r * 2 * long); x.restore();
    }
  };
  const leave = () => {
    if (glow) scene.remove(glow, spot, spot.target, pools, poles);
    if (rain) scene.remove(rain);
    for (const b of base) b.m.color.copy(b.color), b.m.roughness = b.rough;
    scene.environmentIntensity = .45; scene.background = null; cap.value = 1e3; cam.far = far0; cam.updateProjectionMatrix();
  };
  return {
    lens(on) { lensOn = on; },
    day: f => weather.now === 'night' || weather.now === 'rain' ? 1 : f,
    frame(dt, O) {
      const now = weather.now, live = G.mode === 'race' || G.mode === 'count', speed = G.mode === 'menu' ? 0 : G.v;
      patter(now === 'rain' && live);
      glass(dt, now === 'rain' && live && !document.hidden, speed);
      if (now !== was) haze(), leave(), was = now;
      if (now === 'day') return;
      if (!glow) build();
      haze();
      ox = O.x; oy = O.y; oz = O.z; n = 0;
      const night = now === 'night' || now === 'rain', wet = now === 'rain', dusk = night ? 1 : sky.night || 0, rich = wet && !lite(), lit = night || now === 'fog';
      if (!glow.parent) scene.add(glow);
      if (night) {
        if (!spot.parent) scene.add(spot, spot.target, pools, poles);
        sky.sun.intensity *= wet ? .35 : .65; sky.hemi.intensity = wet ? .85 : 1.05; scene.environmentIntensity = wet ? .34 : .27;
        for (const l of sky.pool) l.intensity *= .3, l.color.set('#ffe2c4');
        const town = !G.br && T.lit(G.s);
        sky.u.hor.value.set(wet ? '#232932' : town ? '#4a4048' : '#232c42'); if (wet) sky.u.top.value.set('#0c1017');
        scene.fog.color.copy(sky.u.hor.value).lerp(sky.u.top.value, .25);
        if (wet) clip(90, 1400);
        racer.root.getWorldDirection(fwd).negate(); fwd.y = 0; fwd.normalize();
        spot.position.copy(racer.root.position).addScaledVector(fwd, -4); spot.position.y += 6.5;
        spot.target.position.copy(racer.root.position).addScaledVector(fwd, 48); spot.intensity = 4.3;
        if (!G.br) spot.target.position.y = road(G.s + 48, G.d, 0, Q).y;
        street(rich); studs();
      } else if (spot.parent) scene.remove(spot, spot.target, pools, poles);
      for (const b of base) b.m.color.copy(b.color).multiplyScalar(wet ? .46 : 1), b.m.roughness = rich ? .42 : b.rough;
      cap.value = night ? wet ? .075 : .14 : 1e3;
      let reach = 520;
      if (now === 'fog') {
        const far = bank();
        fog.copy(MIST).lerp(DUSK, dusk);
        clip(far * .1, far); scene.fog.color.copy(fog); scene.background = fog;
        sky.u.top.value.copy(fog); sky.u.hor.value.copy(fog);
        const end = far < 900 ? far * 1.5 : far0; if (Math.abs(cam.far - end) > 2) cam.far = end, cam.updateProjectionMatrix();
        reach = Math.min(far * 1.5, 500);
      }
      if (lit) for (const c of cars) if (c.on !== false && c.g.visible && Math.abs(c.s - G.s) < 450) { const h = c.g.rotation.y; lamps(c.g.position, -Math.sin(h), -Math.cos(h), c.L || 4.6, c.W || 1.8, c.type !== 'scooter', rich, wet, c.v, true); }
      if (lit) for (const r of rivals) if (r.on && r.car.root.visible) { r.car.root.getWorldDirection(v); lamps(r.car.root.position, -v.x, -v.z, 5.4, 1.5, true, rich, wet, r.v, true); }
      if (wet && live) { racer.root.getWorldDirection(v); lamps(racer.root.position, -v.x, -v.z, 5.4, 1.7, false, false, true, G.v, false); }
      for (const a of Object.values(geo.attributes)) a.needsUpdate = true;
      geo.setDrawRange(0, n);
      const u = glow.material.uniforms; u.reach.value = reach; u.scale.value = renderer.domElement.height / (2 * Math.tan(cam.fov * Math.PI / 360)); u.most.value = lite() ? 40 : 64;
      if (wet) {
        if (!rain) shower();
        if (!rain.parent) scene.add(rain);
        cam.getWorldDirection(v);
        const ru = rain.material.uniforms;
        rain.visible = !(T.inTunnel?.(G.s) || T.inShed?.(G.s));
        ru.fall.value.set(0, -19, 0).addScaledVector(v, -Math.min(speed, 80) * .55);
        move.y -= 19 * dt; ru.move.value.copy(move);
      }
    },
  };
}
