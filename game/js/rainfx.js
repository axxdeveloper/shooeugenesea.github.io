import * as THREE from 'three';

export const wet = { uWet: { value: 0 }, uRefl: { value: new THREE.Color() }, uTop: { value: new THREE.Color() }, uTime: { value: 0 } };
export const wetRoad = s => {
  Object.assign(s.uniforms, wet);
  s.fragmentShader = 'uniform float uWet; uniform vec3 uRefl;\n' + s.fragmentShader.replace('#include <opaque_fragment>', `if (uWet > 0.) {
    float away = 1. - clamp(dot(geometryViewDir, normalize((viewMatrix * vec4(0., 1., 0., 0.)).xyz)), 0., 1.), px = fwidth(kPos.x) + fwidth(kPos.z);
    float track = exp(-pow((abs(fract(kUv.x) - .5) - .25) / .1, 2.));
    float film = smoothstep(.34, .72, kn(kPos.xz / 5.) * .6 + (uDetail > .5 ? kn(kPos.xz * .9) * .4 : .2) + track * .22);
    float grain = 0.; if (uDetail > .5 && px < .2) grain = (kn(kPos.xz * 8.) - .5) * 1.3 * (1. - px * 5.);
    outgoingLight -= (reflectedLight.directSpecular * .995 + reflectedLight.indirectSpecular * .92) * uWet;
    outgoingLight = mix(outgoingLight, uRefl, clamp((.02 + .62 * pow(away, 7.)) * mix(.3, 1., film) * (1. + grain), 0., .55) * uWet);
  }
#include <opaque_fragment>`);
};

const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), smooth = THREE.MathUtils.smoothstep;
const hash = n => { const x = Math.sin(n * 127.1) * 43758.5453; return x - Math.floor(x); };

const pond = () => {
  const c = document.createElement('canvas'); c.width = 128; c.height = 256; const x = c.getContext('2d');
  x.fillStyle = '#000'; x.fillRect(0, 0, 128, 256); x.fillStyle = '#fff';
  const ragged = (px, py, rx, ry, seed) => {
    x.beginPath();
    for (let i = 0; i < 96; i++) {
      const a = i / 96 * Math.PI * 2, k = .66 + .2 * hash(seed + (i >> 3)) + .14 * hash(seed + 31 + (i >> 1)) + .1 * hash(seed + 67 + i);
      x.lineTo(px + Math.cos(a) * rx * k, py + Math.sin(a) * ry * k);
    }
    x.fill();
  };
  ragged(64, 128, 52, 112, 3);
  for (let i = 0; i < 14; i++) ragged(20 + hash(i + 5) * 88, 14 + hash(i + 50) * 228, 4 + hash(i + 90) * 11, 6 + hash(i + 120) * 18, i * 7);
  return new THREE.CanvasTexture(c);
};

export const puddleMesh = count => {
  const m = new THREE.MeshBasicMaterial({ alphaMap: pond(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -10 });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { uRefl: wet.uRefl, uTop: wet.uTop, uTime: wet.uTime });
    s.vertexShader = 'varying vec3 vPw;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n vPw = (modelMatrix * instanceMatrix * vec4(transformed, 1.)).xyz;');
    s.fragmentShader = `uniform vec3 uRefl, uTop; uniform float uTime; varying vec3 vPw;
float ph(vec2 p){ return fract(sin(dot(mod(p, 289.), vec2(127.1, 311.7))) * 43758.5453); }
float pn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(ph(i), ph(i + vec2(1, 0)), f.x), mix(ph(i + vec2(0, 1)), ph(i + 1.), f.x), f.y); }
` + s.fragmentShader.replace('#include <opaque_fragment>', `{
  vec3 e = normalize(cameraPosition - vPw); float near = 1. - smoothstep(18., 45., length(cameraPosition - vPw));
  vec2 bend = vec2(pn(vPw.xz * 2.3 + uTime * .7) - .5, pn(vPw.xz * 2.3 - uTime * .6 + 9.) - .5) * .22 * (.35 + near);
  vec3 r = reflect(-e, normalize(vec3(bend.x, 1., bend.y)));
  vec3 sky = mix(uRefl, uTop, smoothstep(.02, .3, r.y));
  float fres = .12 + .88 * pow(1. - clamp(e.y, 0., 1.), 4.);
  sky *= .55 + .75 * smoothstep(.25, .75, pn(vec2(vPw.x * 1.9 + bend.x * 6., vPw.z * .5)) * .5 + pn(vec2(vPw.x * .5, vPw.z * 1.9 + bend.y * 6.)) * .5);
  outgoingLight = mix(vec3(.01, .012, .015), sky, fres);
  diffuseColor.a = smoothstep(.3, .7, diffuseColor.a) * .75; }
#include <opaque_fragment>`);
  };
  const mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), m, count);
  mesh.frustumCulled = false; mesh.renderOrder = 2; mesh.count = 0;
  return mesh;
};

const puffTex = () => {
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
  for (let i = 0; i < 46; i++) {
    const a = hash(i) * 6.28, far = Math.sqrt(hash(i + 60)) * 36, r = 12 + hash(i + 120) * 18, px = 64 + Math.cos(a) * far, py = 68 + Math.sin(a) * far * .8, g = x.createRadialGradient(px, py, 0, px, py, r);
    g.addColorStop(0, 'rgba(255,255,255,.3)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(px - r, py - r, r * 2, r * 2);
  }
  return new THREE.CanvasTexture(c);
};

export const mist = (most = 1400) => {
  const at = new Float32Array(most * 3), dim = new Float32Array(most * 2), look = new Float32Array(most * 2), g = new THREE.InstancedBufferGeometry(), quad = new THREE.PlaneGeometry(1, 1);
  g.index = quad.index; g.setAttribute('position', quad.getAttribute('position')); g.setAttribute('uv', quad.getAttribute('uv'));
  const attrs = [['at', at, 3], ['dim', dim, 2], ['look', look, 2]].map(([name, a, k]) => { const b = new THREE.InstancedBufferAttribute(a, k).setUsage(THREE.DynamicDrawUsage); g.setAttribute(name, b); return b; });
  const colour = new THREE.Color(), mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: { map: { value: puffTex() }, colour: { value: colour } }, transparent: true, depthWrite: false,
    vertexShader: 'attribute vec3 at; attribute vec2 dim, look; varying vec2 vUv; varying vec2 vL; void main(){ vec4 mv = viewMatrix * vec4(at, 1.); mv.xy += position.xy * dim; vUv = uv; vL = vec2(look.x * smoothstep(2.5, 11., -mv.z), look.y); gl_Position = projectionMatrix * mv; }',
    fragmentShader: 'uniform sampler2D map; uniform vec3 colour; varying vec2 vUv; varying vec2 vL; void main(){ float a = texture2D(map, vUv).a * vL.x; if (a < .004) discard; gl_FragColor = vec4(mix(colour, vec3(.9, .045, .02), vL.y), a); }' }));
  mesh.frustumCulled = false; mesh.renderOrder = 3.5;
  let n = 0;
  return {
    mesh, colour,
    reset() { n = 0; },
    add(x, y, z, w, h, alpha, red = 0) { if (n >= most || alpha < .006) return; at[n * 3] = x; at[n * 3 + 1] = y; at[n * 3 + 2] = z; dim[n * 2] = w; dim[n * 2 + 1] = h; look[n * 2] = alpha; look[n * 2 + 1] = red; n++; },
    flush() { g.instanceCount = n; for (const b of attrs) b.needsUpdate = true; },
  };
};

export const impacts = ({ T, G, lite, road }) => {
  const most = 260, pos = new Float32Array(most * 3), age = new Float32Array(most), list = Array.from({ length: most }, () => ({ s: -1, d: 0, born: 0, life: 0 })), P = {};
  const g = new THREE.BufferGeometry(), posA = new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage), ageA = new THREE.BufferAttribute(age, 1).setUsage(THREE.DynamicDrawUsage);
  g.setAttribute('position', posA); g.setAttribute('age', ageA);
  const u = { scale: { value: 600 }, cap: { value: 6 }, colour: { value: new THREE.Color() } };
  const points = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false,
    vertexShader: 'attribute float age; uniform float scale, cap; varying float vA; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * mv; gl_PointSize = clamp((.09 + .2 * age) * scale / max(-mv.z, 1.), 1., cap); vA = 1. - age; }',
    fragmentShader: 'uniform vec3 colour; varying float vA; void main(){ vec2 q = gl_PointCoord - .5; q.y *= 2.6; float r = length(q) * 2.; if (r > 1.) discard; gl_FragColor = vec4(colour, (.35 + .65 * smoothstep(.3, .75, r)) * vA); }' }));
  points.frustumCulled = false; points.renderOrder = 2.5;
  return {
    points, u,
    frame(now, amount) {
      const count = Math.round((lite() ? 110 : most) * clamp(amount, 0, 1));
      for (let i = 0; i < count; i++) {
        const p = list[i];
        if (now - p.born > p.life || p.s < G.s + 1 || p.s > G.s + 48) { const r = Math.random(); p.s = G.s + 2.5 + r * r * 40; p.d = T.width(clamp(p.s, 0, T.length - 1)) * Math.random(); p.born = now - Math.random() * .05; p.life = .09 + Math.random() * .09; }
        road(p.s, p.d, .025, P); pos[i * 3] = P.x; pos[i * 3 + 1] = P.y; pos[i * 3 + 2] = P.z; age[i] = clamp((now - p.born) / p.life, 0, 1);
      }
      g.setDrawRange(0, count); posA.needsUpdate = ageA.needsUpdate = true;
    },
  };
};

export const thunderClap = (ac, buffer, out, t) => {
  const src = ac.createBufferSource(), low = ac.createBiquadFilter(), low2 = ac.createBiquadFilter(), g = ac.createGain();
  src.buffer = buffer; src.loop = true; src.playbackRate.value = .35;
  for (const f of [low, low2]) f.type = 'lowpass', f.frequency.value = 170, f.Q.value = .4;
  g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.2, t + .9); g.gain.exponentialRampToValueAtTime(.07, t + 1.7); g.gain.exponentialRampToValueAtTime(.13, t + 2.2); g.gain.exponentialRampToValueAtTime(.001, t + 4.8); g.gain.linearRampToValueAtTime(0, t + 5);
  src.connect(low).connect(low2).connect(g).connect(out); src.start(t); src.stop(t + 5.05);
  return g;
};

export const plume = (add, p, fx, fz, L, W, wetting, speed, count, thin, lit, now) => {
  if (wetting < .05 || speed < 12) return;
  const k = clamp((speed - 12) / 57, 0, 1.2), big = L > 7 ? 1.45 : 1, len = (3 + speed * .26) * (L > 7 ? 1.2 : 1), n = Math.round(count * (.5 + .5 * k));
  const roll = now * speed * .5 / len + L * .37;
  for (let i = 0; i < n; i++) {
    const t = (i + roll % 1) / n, id = i - Math.floor(roll), h = hash(id * 7.3 + L);
    const side = (h - .5) * W * (.4 + .8 * t), back = L / 2 + .1 + t * len;
    const wide = W * (1 + 1.5 * t) * big, tall = (.5 + .7 * t * k + .2 * hash(id * 3.1)) * big;
    add(p.x - fx * back - fz * side, p.y + tall * .4, p.z - fz * back + fx * side, wide, tall,
      thin * (.25 + .36 * k) * wetting * smooth(t, 0, .07) * Math.pow(1 - t, .8) * (14 / Math.max(10, n)), lit ? .75 * (1 - smooth(t * len, .5, 5)) : 0);
  }
};

const bolt = () => {
  const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d');
  const g = x.createRadialGradient(128, 92, 0, 128, 92, 120); g.addColorStop(0, 'rgba(225,230,255,.75)'); g.addColorStop(.35, 'rgba(185,195,240,.3)'); g.addColorStop(1, 'rgba(150,160,220,0)');
  x.fillStyle = g; x.fillRect(0, 0, 256, 256);
  x.strokeStyle = 'rgba(240,244,255,.9)'; x.lineJoin = 'round';
  for (const [start, from, width] of [[[124, 70], 1, 2.2], [[132, 128], 30, 1.1]]) {
    let [px, py] = start; x.lineWidth = width; x.beginPath(); x.moveTo(px, py);
    for (let i = 0; py < 232 && i < (from === 1 ? 14 : 5); i++) { px += (hash(i + from) - .5) * 24 + (from === 1 ? 0 : 7); py += 8 + hash(i + from + 9) * 9; x.lineTo(px, py); }
    x.stroke();
  }
  return new THREE.CanvasTexture(c);
};

export const lightning = (scene, cam, thunder) => {
  let mesh = null, wait = 6, t = 9, turn = 0, rumble = -1;
  const dir = new THREE.Vector3();
  return (dt, on) => {
    if (on && (wait -= dt) < 0) {
      if (!mesh) {
        mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: bolt(), transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending }));
        mesh.frustumCulled = false; mesh.renderOrder = 1;
      }
      wait = 12 + Math.random() * 18; t = 0; rumble = 2.5 + Math.random() * 3.5;
      cam.getWorldDirection(dir); turn = Math.atan2(dir.x, dir.z) + (Math.random() - .5) * .8;
      scene.add(mesh);
    }
    if (rumble > 0 && (rumble -= dt) <= 0) thunder();
    if (!mesh?.parent) return;
    if ((t += dt) > .9) return void scene.remove(mesh);
    const far = Math.min(cam.far * .85, 4000);
    mesh.material.opacity = .75 * (t < .12 ? smooth(t, 0, .12) : Math.exp(-(t - .12) / .22));
    mesh.position.set(cam.position.x + Math.sin(turn) * far, cam.position.y + far * .19, cam.position.z + Math.cos(turn) * far);
    mesh.scale.setScalar(far * .34); mesh.rotation.y = turn + Math.PI;
  };
};
