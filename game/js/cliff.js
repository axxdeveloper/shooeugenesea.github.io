import * as THREE from 'three';
import { CROWD } from './crowd.js';

export const CLIFF = { limit: [1e9, 115, 75], speed: 60, drop: 12, slow: .6, onboard: .7, air: 9.81, first: 2.4, heavy: 40, min: 4.5, max: 5.4, after: .6, wide: 1.05, near: 4, crowd: 60, short: .9 };
const NO = new Set(['tunnel', 'shed', 'closed', 'cut', 'town']);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), ease = k => k * k * (3 - 2 * k), P = {}, HZ = 60;

export const groundAt = (world, x, z) => world.land.meshY(x, z) ?? world.land.surface(x, z).h;
export function qualifies(T, world, s, side) {
  if (!world.land || s < 40 || s > T.length - 80 || T.inTunnel(s - 30) || T.inTunnel(s) || T.inTunnel(s + 30) || T.inShed(s) || T.inShed(s + 20)) return false;
  if ((world.townAt?.(s) ?? 'farm') !== 'farm' || NO.has(T.kindOf(s, side))) return false;
  const e = T.barrier(s, side).e, y0 = T.roadY(s);
  for (const v of [s, s + 14]) {
    const at = o => { T.pos(v, side > 0 ? T.width(v) + e + o : -e - o, P); if (world.roadDist(P.x, P.z, v) < 2) return 1e9; return Math.max(0, groundAt(world, P.x, P.z)); };
    if (!(at(3) < y0 + .3 && at(6) < y0 - .5 && Math.min(at(10), at(15)) < y0 - CLIFF.drop && at(22) < y0 - 9 && at(30) < y0 - 9)) return false;
  }
  return true;
}

export function makeCliff({ G, T, world, course, scene, cam, racer, sound, crash, panel, wanted, hide }) {
  const fade = document.createElement('div'); fade.id = 'fade'; fade.style.cssText = 'position:fixed;inset:0;background:#000;opacity:0;pointer-events:none;z-index:0'; document.querySelector('#mid').before(fade);
  const soft = document.createElement('canvas'); soft.width = soft.height = 64;
  { const x = soft.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32); for (let i = 0; i <= 8; i++) g.addColorStop(i / 8, `rgba(255,255,255,${(1 - i / 8) ** 2})`); x.fillStyle = g; x.fillRect(0, 0, 64, 64); }
  const map = new THREE.CanvasTexture(soft), box = new THREE.BoxGeometry(1, 1, 1), hoop = new THREE.RingGeometry(.86, 1, 40).rotateX(-Math.PI / 2), tyre = new THREE.CylinderGeometry(.36, .36, .34, 18).rotateZ(Math.PI / 2);
  const solid = color => new THREE.MeshStandardMaterial({ color, roughness: .55, metalness: .4 });
  const steel = solid('#b4bbbf'), carbon = solid('#22252a'), rubber = solid('#15161a'), foam = solid('#f2fafc'), paint = solid('#1f6a4a');
  const bits = [], puffs = [], rings = [], saved = [], M = new THREE.Matrix4(), Z = new THREE.Matrix4().makeScale(0, 0, 0), V = new THREE.Vector3(), W = new THREE.Vector3(), A = new THREE.Vector3(), Q = new THREE.Quaternion(), E = new THREE.Euler();
  const ground = (x, z) => groundAt(world, x, z), floor = (x, z) => Math.max(0, ground(x, z));
  const slope = (x, z) => [(ground(x + 1, z) - ground(x - 1, z)) / 2, (ground(x, z + 1) - ground(x, z - 1)) / 2];
  const step = (b, dt, air = CLIFF.air) => {
    b.vy -= air * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
    const g = ground(b.x, b.z), wet = g < 0, low = Math.max(g, 0) + b.r;
    if (b.y > low) return null;
    const hit = { wet, x: b.x, y: low - b.r, z: b.z }; b.y = low;
    if (wet) { b.vx *= .15; b.vz *= .15; b.vy = -1.2; b.sunk = true; return hit; }
    const [gx, gz] = slope(b.x, b.z);
    A.set(-gx, 1, -gz).normalize(); const into = b.vx * A.x + b.vy * A.y + b.vz * A.z;
    if (into < 0) b.vx -= 1.3 * into * A.x, b.vy -= 1.3 * into * A.y, b.vz -= 1.3 * into * A.z;
    const k = into < -6 ? .6 : Math.exp(-dt * 1.5); b.vx *= k; b.vz *= k;
    return into < -3 ? hit : null;
  };
  const launch = (s, side, across, v) => {
    course.pose(G, 0, G.d, P); const x = P.x, y = P.y, z = P.z, h = P.h;
    const a = T.pos(s, G.d, {}), b = T.pos(s, G.d + side, {}), rx = b.x - a.x, rz = b.z - a.z, fx = Math.sin(h), fz = -Math.cos(h), run = v * .45, out = clamp(across / 3.6, 11, 22);
    return { x, y: y + .4, z, vx: fx * run + rx * out, vy: 1.2, vz: fz * run + rz * out, r: .45, h, rx, rz, y0: y };
  };
  const viable = (s, b) => {
    const p = { ...b }; const x0 = p.x, z0 = p.z;
    for (let t = 0; t < 6; t += 1 / 30) {
      const hit = step(p, 1 / 30), away = Math.abs((p.x - x0) * b.rx + (p.z - z0) * b.rz);
      if (hit) return t > .8 && away > 7 && b.y0 - hit.y > 9;
      if (away > 7 && world.roadDist(p.x, p.z) < 1.5) return false;
      if (world.land.meshY(p.x, p.z) === null && ground(p.x, p.z) > -1) return false;
    }
    return false;
  };
  const firstHit = (car, air) => { const p = { ...car }; for (let t = 0; t < 8; t += 1 / HZ) { const g = ground(p.x, p.z); p.vy -= air / HZ; p.x += p.vx / HZ; p.y += p.vy / HZ; p.z += p.vz / HZ; if (t > .3 && p.y <= Math.max(0, g) + p.r) return t; } return 9; };
  const fly = car => {
    let air = CLIFF.air; while (air < CLIFF.heavy && firstHit(car, air) > CLIFF.first) air += 1.5;
    const p = { ...car }, frames = [], hits = []; let rest = false;
    for (let i = 0; i <= CLIFF.max * HZ; i++) {
      const t = i / HZ, dt = (t < CLIFF.onboard ? CLIFF.slow : 1) / HZ; let hit = null;
      if (p.sunk) p.y = Math.max(p.y - dt * 1.5, -2.5), p.x += p.vx * dt, p.z += p.vz * dt;
      else if (!rest) {
        p.vy -= air * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
        const g = ground(p.x, p.z), low = Math.max(g, 0) + p.r;
        if (t > .3 && p.y <= low) {
          hit = { wet: g < 0, x: p.x, y: low - p.r, z: p.z, n: hits.length + 1, frame: i }; hits.push(hit); p.y = low;
          if (hit.wet) p.vx *= .12, p.vz *= .12, p.vy = -1.2, p.sunk = true;
          else if (hit.n >= 3 || t > CLIFF.max - 1.2) p.vx = p.vy = p.vz = 0, rest = true;
          else { const [gx, gz] = slope(p.x, p.z), m = Math.hypot(gx, gz) || 1, k = hit.n === 1 ? .42 : .3; p.vx = p.vx * k - gx / m * 3; p.vz = p.vz * k - gz / m * 3; p.vy = air * (hit.n === 1 ? .36 : .24); }
        }
      }
      frames.push({ x: p.x, y: p.y, z: p.z, vx: p.vx, vy: p.vy, vz: p.vz, hit, rest, sunk: p.sunk });
    }
    const last = hits.filter(h => h.frame / HZ < CLIFF.max - CLIFF.after).at(-1);
    return { frames, hits, air, end: clamp((last?.frame ?? CLIFF.max * HZ) / HZ + CLIFF.after, CLIFF.min, CLIFF.max) };
  };
  const clear = (eye, at, margin) => [.4, .6, .8, 1].every(f => at.y + 1 + (eye.y - at.y - 1) * f - floor(at.x + (eye.x - at.x) * f, at.z + (eye.z - at.z) * f) > (f === 1 ? margin : 1.2));
  const vantage = (at, bx, bz, far, lift, turns) => {
    for (const e of [lift, lift + .25, lift + .5, 1.42]) for (const a of turns) {
      const cs = Math.cos(a), sn = Math.sin(a), eye = new THREE.Vector3(at.x + (bx * cs - bz * sn) * Math.cos(e) * far, at.y + Math.sin(e) * far, at.z + (bx * sn + bz * cs) * Math.cos(e) * far);
      if (clear(eye, at, CLIFF.near + .5)) return { eye, a };
    }
    return { eye: new THREE.Vector3(at.x + bx * 2, at.y + far, at.z + bz * 2), a: 0 };
  };
  const shoot = run => {
    const { frames, end } = run, shots = [], cut = Math.round(CLIFF.onboard * HZ), wide = Math.round(Math.max(run.hits[0]?.frame / HZ + .25 || 0, end - CLIFF.wide) * HZ);
    let eye = null, look = null, bx = 0, bz = 0, turn = 0;
    for (let i = cut; i < Math.min(wide, frames.length); i++) {
      const f = frames[i], v = Math.hypot(f.vx, f.vz);
      if (v > 4) bx = -f.vx / v, bz = -f.vz / v;
      const want = vantage(f, bx, bz, 8.2, .62, [turn, 0, .6, -.6, 1.3, -1.3, 3.14]); turn = want.a;
      const aim = new THREE.Vector3(f.x - bx * 1.2, f.y - .9, f.z - bz * 1.2);
      if (!eye) eye = want.eye, look = aim; else eye.lerp(want.eye, 1 - Math.exp(-9 / HZ)), look.lerp(aim, 1 - Math.exp(-14 / HZ));
      V.set(eye.x - f.x, eye.y - f.y, eye.z - f.z); const d = V.length(); if (d > 9.6 || d < 7.4) V.multiplyScalar(clamp(d, 7.4, 9.6) / d), eye.set(f.x + V.x, f.y + V.y, f.z + V.z);
      eye.y = Math.max(eye.y, floor(eye.x, eye.z) + CLIFF.near + .5);
      shots[i] = { eye: eye.clone(), look: look.clone() };
    }
    const span = frames.slice(wide, Math.round(end * HZ) + 1), mid = span.reduce((a, f) => a.add(V.set(f.x, f.y + .5, f.z)), new THREE.Vector3()).divideScalar(span.length || 1);
    const far = clamp(12 + Math.max(0, ...span.map(f => Math.hypot(f.x - mid.x, f.y - mid.y, f.z - mid.z))) * 1.2, 15, 30), big = vantage(mid, bx, bz, far, .55, [1.1, -1.1, .5, -.5, 1.8, -1.8, 0, 3.14]).eye;
    look = mid.clone();
    for (let i = wide; i < frames.length; i++) { const f = frames[i]; look.lerp(V.set((f.x * 2 + mid.x) / 3, (f.y * 2 + mid.y) / 3, (f.z * 2 + mid.z) / 3), i === wide ? 1 : 1 - Math.exp(-7 / HZ)); shots[i] = { eye: big.clone().lerp(mid, (i - wide) / HZ * .06), look: look.clone(), wide: true }; }
    return { shots, cut, wide };
  };
  const tear = (cx, cz, y0, out, path) => {
    const O = G.O;
    scene.updateMatrixWorld();
    scene.traverseVisible(m => {
      if (!m.isInstancedMesh || !m.count || m === racer.root) return;
      const w = m.matrixWorld.elements; let was = null;
      for (let i = 0; i < m.count; i++) {
        m.getMatrixAt(i, M); const e = M.elements, x = w[0] * e[12] + w[4] * e[13] + w[8] * e[14] + w[12] + O.x, z = w[2] * e[12] + w[6] * e[13] + w[10] * e[14] + w[14] + O.z, y = w[13] + e[13] + O.y;
        if (Math.hypot(x - cx, z - cz) < 5.5 && Math.abs(y - y0) < 2.5 || path.in(x, z)) { was ??= m.instanceMatrix.array.slice(); m.setMatrixAt(i, Z); }
      }
      if (was) m.instanceMatrix.needsUpdate = true, saved.push([m.instanceMatrix, was]);
    });
    scene.traverseVisible(m => {
      if (!m.isMesh || m.isInstancedMesh || !(m.material.alphaTest > 0)) return;
      const g = m.geometry, at = g.attributes.position, ix = g.index, w = m.matrixWorld.elements, n = ix ? ix.count : at.count; if (!at || at.count < 24) return;
      const hit = new Uint8Array(at.count); let any = false;
      for (let i = 0; i < at.count; i++) { const x = at.getX(i), y = at.getY(i), z = at.getZ(i), wx = w[0] * x + w[4] * y + w[8] * z + w[12] + O.x, wz = w[2] * x + w[6] * y + w[10] * z + w[14] + O.z; if (path.in(wx, wz)) hit[i] = 1, any = true; }
      if (!any) return;
      const attr = ix ?? at, was = attr.array.slice();
      for (let i = 0; i < n; i += 3) { const a = ix ? ix.getX(i) : i, b = ix ? ix.getX(i + 1) : i + 1, c = ix ? ix.getX(i + 2) : i + 2; if (!(hit[a] || hit[b] || hit[c])) continue; if (ix) ix.setX(i + 1, a), ix.setX(i + 2, a); else at.setXYZ(b, at.getX(a), at.getY(a), at.getZ(a)), at.setXYZ(c, at.getX(a), at.getY(a), at.getZ(a)); }
      attr.needsUpdate = true; saved.push([attr, was]);
    });
    for (const chunk of world.chunks.values()) {
      const o = chunk.o, lx = cx - o.x, lz = cz - o.z, ly = y0 - o.y;
      chunk.g.traverse(m => {
        if (!m.isMesh || m.isInstancedMesh) return;
        const at = m.geometry.attributes.position; let was = null;
        for (let i = 0; i < at.count; i++) {
          const x = at.getX(i) + m.position.x, y = at.getY(i) + m.position.y, z = at.getZ(i) + m.position.z, far = Math.hypot(x - lx, z - lz);
          if (far > 6 || y < ly + .12 || y > ly + 2.2 || (x - lx) * out.x + (z - lz) * out.z < -.25) continue;
          was ??= at.array.slice(); const k = 1 - (far / 6) ** 2;
          at.setXYZ(i, at.getX(i) + out.x * 2.4 * k, at.getY(i) - (y - ly + .5) * k, at.getZ(i) + out.z * 2.4 * k);
        }
        if (was) at.needsUpdate = true, saved.push([at, was]);
      });
    }
  };
  const trail = (run, film) => {
    const cells = new Map(), add = (x, z, r) => { for (let i = Math.floor((x - r) / 12); i <= Math.floor((x + r) / 12); i++) for (let j = Math.floor((z - r) / 12); j <= Math.floor((z + r) / 12); j++) { const k = i * 100003 + j; if (!cells.has(k)) cells.set(k, []); cells.get(k).push({ x, z, r }); } };
    const car = run.frames[0];
    for (let i = 0; i < Math.min(run.frames.length, Math.round(run.end * HZ) + 1); i += 6) {
      const f = run.frames[i], s = film.shots[i]; if (Math.abs((f.x - car.x) * film.rx + (f.z - car.z) * film.rz) > 1.5) add(f.x, f.z, 7);
      if (s) for (const k of [0, .35, .7]) add(s.eye.x + (f.x - s.eye.x) * k, s.eye.z + (f.z - s.eye.z) * k, 5);
    }
    for (const h of run.hits) add(h.x, h.z, 10);
    return { in: (x, z) => cells.get(Math.floor(x / 12) * 100003 + Math.floor(z / 12))?.some(p => (x - p.x) ** 2 + (z - p.z) ** 2 < p.r * p.r) ?? false };
  };
  const throwBit = (mat, sx, sy, sz, x, y, z, vx, vy, vz) => { const m = new THREE.Mesh(mat === rubber ? tyre : box, mat); m.scale.set(sx, sy, sz); scene.add(m); bits.push({ m, x, y, z, vx, vy, vz, r: .1, sx: Math.random() * 12 - 6, sz: Math.random() * 12 - 6 }); };
  const puff = (x, y, z, color, size, vy, life, spread = 3) => { const m = new THREE.Sprite(new THREE.SpriteMaterial({ map, color, transparent: true, depthWrite: false })); scene.add(m); puffs.push({ m, x, y, z, vx: (Math.random() - .5) * spread, vy: vy * (.4 + Math.random()), vz: (Math.random() - .5) * spread, size, life, t: 0 }); };
  const ring = (x, z, wait, reach) => { const m = new THREE.Mesh(hoop, new THREE.MeshBasicMaterial({ color: '#eef8fb', transparent: true, depthWrite: false, opacity: 0 })); scene.add(m); rings.push({ m, x, z, t: -wait, reach }); };
  let audio = null;
  const hiss = () => {
    const s = sound(); if (!s) return null;
    if (audio?.ac !== s.ac || audio.bus !== s.bus) { const n = s.ac.sampleRate, buf = s.ac.createBuffer(1, n, n), d = buf.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1; audio = { ac: s.ac, bus: s.bus, buf, wind: null }; }
    return audio;
  };
  const noise = (a, type, freq, q, gain, rise, long, wait = 0, to = freq) => { const t = a.ac.currentTime + wait, src = a.ac.createBufferSource(), f = a.ac.createBiquadFilter(), g = a.ac.createGain(); src.buffer = a.buf; src.loop = true; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(freq, t); f.frequency.exponentialRampToValueAtTime(to, t + long); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + rise); g.gain.exponentialRampToValueAtTime(.001, t + long); src.connect(f); f.connect(g); g.connect(a.bus); src.start(t, Math.random() * .5); src.stop(t + long + .05); };
  const tone = (a, type, from, to, gain, rise, long, wait = 0) => { const t = a.ac.currentTime + wait, o = a.ac.createOscillator(), g = a.ac.createGain(); o.type = type; o.frequency.setValueAtTime(from, t); o.frequency.exponentialRampToValueAtTime(to, t + long); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + rise); g.gain.exponentialRampToValueAtTime(.001, t + long); o.connect(g); g.connect(a.bus); o.start(t); o.stop(t + long + .05); };
  const rip = () => { const a = hiss(); if (!a) return; noise(a, 'bandpass', 1500, 4, .09, .02, .55, 0, 500); noise(a, 'bandpass', 900, 6, .06, .05, .5, .08, 1400); tone(a, 'triangle', 320, 190, .035, .01, .4); tone(a, 'triangle', 477, 300, .02, .02, .35, .05); tone(a, 'sine', 90, 40, .16, .008, .35); };
  const thud = (level, wet) => { const a = hiss(); if (!a) return; tone(a, 'sine', 78, 30, .26 * level, .012, .6); noise(a, 'lowpass', 380, .7, .18 * level, .01, .4); if (wet) noise(a, 'lowpass', 1800, .5, .12 * level, .06, 1.3, .03, 500); };
  const wind = speed => {
    const a = hiss(); if (!a) return;
    if (!a.wind) { if (!speed) return; const src = a.ac.createBufferSource(), f = a.ac.createBiquadFilter(), g = a.ac.createGain(); src.buffer = a.buf; src.loop = true; f.type = 'bandpass'; f.Q.value = .7; g.gain.value = 0; src.connect(f); f.connect(g); g.connect(a.bus); src.start(); a.wind = { f, g }; }
    a.wind.g.gain.setTargetAtTime(clamp((speed - 6) / 45, 0, 1) * .4, a.ac.currentTime, .1); a.wind.f.frequency.setTargetAtTime(220 + speed * 16, a.ac.currentTime, .12);
  };
  const crowded = (s, frames) => (G.people?.spots ?? []).some(q => !q.built && Math.abs(q.s - s) < CLIFF.crowd + q.n * .4) || (T.pos(s, G.d, P), CROWD.near(P.x, P.z, CLIFF.crowd)) || frames.some((f, i) => i % 15 === 0 && CROWD.near(f.x, f.z, 25));
  let c = null;
  const show = () => { c.shown = true; fade.style.opacity = 1; wind(0); panel(c); };
  const skip = e => { if (!c || c.shown || e.repeat || c.t < (e.key === 'Escape' ? 0 : .35)) return; e.preventDefault(); e.stopImmediatePropagation(); show(); };
  addEventListener('keydown', skip, true); addEventListener('pointerdown', skip, true);
  const strike = hit => {
    const car = c.run.frames[hit.frame], first = hit.n === 1, level = first ? 1 : .6;
    if (!c.hit) c.hit = c.t;
    wind(0); thud(level, hit.wet);
    if (hit.wet) {
      for (let i = 0; i < 46; i++) puff(hit.x + (Math.random() - .5) * 4, .4, hit.z + (Math.random() - .5) * 4, i % 3 ? '#eef8fb' : '#cfe6ee', 1.6 + Math.random() * 1.8, i < 16 ? 17 : 8, 1.7, i < 16 ? 4 : 11);
      for (let i = 0; i < 36; i++) { const a = i * 2.4, out = 2 + Math.random() * 6; throwBit(foam, .1, .34, .1, hit.x + Math.cos(a), .5, hit.z + Math.sin(a), Math.cos(a) * out, 7 + Math.random() * 12, Math.sin(a) * out); }
      for (let i = 0; i < 4; i++) ring(hit.x, hit.z, i * .22, 16 - i * 2);
      return;
    }
    for (let i = 0; i < 20 * level; i++) puff(hit.x + (Math.random() - .5) * 3, hit.y + .6, hit.z + (Math.random() - .5) * 3, i % 4 ? '#b3a48a' : '#8d7f69', 2.2 + Math.random() * 2, 5, 2, 8);
    for (let i = 0; i < 12 * level; i++) throwBit(i % 3 === 0 ? paint : i % 3 === 1 ? carbon : steel, .2 + Math.random() * .5, .04, .1 + Math.random() * .22, hit.x, hit.y + .8, hit.z, car.vx * .5 + (Math.random() - .5) * 14, 4 + Math.random() * 9, car.vz * .5 + (Math.random() - .5) * 14);
    if (hit.n < 3 && c.wheels.length < 3) { const i = [c.side > 0 ? 1 : 0, 2, 3][c.wheels.length], w = racer.wheels[i]; if (w) { w.piv.visible = false; c.wheels.push(w.piv); throwBit(rubber, 1, 1, 1, hit.x, hit.y + 1, hit.z, car.vx * .7 + (Math.random() - .5) * 12, 8 + Math.random() * 5, car.vz * .7 + (Math.random() - .5) * 12); } }
    c.spin = [(Math.random() - .5) * 9, (Math.random() - .5) * 6, c.side * (4 + Math.random() * 3)];
  };
  const self = {
    get on() { return !!c; }, info: () => c,
    skip() { if (c && !c.shown && c.t >= .35) show(); },
    start(across, v, side) {
      const level = G.level ?? 1;
      if (!G.X || !world.land || c || G.br || G.mode !== 'race' || G.auto || G.t < 3 || across < CLIFF.limit[level] || v * 3.6 < CLIFF.speed) return false;
      const [lo, hi] = course.bounds(G); if (side < 0 && lo > T.lo(G.s) + .3 || side > 0 && hi < T.hi(G.s) - .3 || !qualifies(T, world, G.s, side)) return false;
      const car = launch(G.s, side, across, v); if (!viable(G.s, car)) return false;
      const run = fly(car); if (crowded(G.s, run.frames)) return false;
      const rest = run.frames[Math.min(run.frames.length - 1, Math.round(run.end * HZ))];
      c = { t: 0, i: 0, run, kmh: Math.round(v * 3.6), dv: Math.round(across), drop: car.y0 - (run.hits[0]?.y ?? rest.y), hit: 0, shown: false, side, h: car.h, pitch: 0, roll: 0, yaw: 0, spin: [-.9 - Math.random() * .5, side * (1.2 + Math.random() * .6), side * (1 + Math.random() * .6)], wheels: [], onboard: G.cam === 2 ? [.8, .13, -.1] : [1.2, .5, -.22], simple: !wanted() || matchMedia('(prefers-reduced-motion: reduce)').matches, near: cam.near, flow: 0 };
      G.mode = 'crash'; G.cliff = true; G.boost = false; G.shake = 0;
      if (c.simple) return true;
      paint.color.set(racer.color ?? '#1f6a4a');
      const edge = T.pos(G.s + 3, side > 0 ? T.width(G.s) + T.barrier(G.s, side).e : -T.barrier(G.s, side).e, {});
      c.film = shoot(run); c.film.rx = car.rx; c.film.rz = car.rz;
      tear(edge.x, edge.z, T.roadY(G.s + 3), { x: car.rx, z: car.rz }, trail(run, c.film));
      for (let i = 0; i < 16; i++) throwBit(i % 3 ? steel : carbon, i % 4 ? .06 : .8, .04, i % 4 ? .3 : .06, edge.x + car.rx * .8 + (Math.random() - .5) * 3, car.y0 + .5 + Math.random() * .4, edge.z + car.rz * .8 + (Math.random() - .5) * 3, car.vx * (.3 + Math.random() * .6) + (Math.random() - .5) * 6, 2 + Math.random() * 6, car.vz * (.3 + Math.random() * .6) + (Math.random() - .5) * 6);
      rip(); hide(true); crash().log?.push('cliff');
      return true;
    },
    tick(real) {
      c.t += real;
      if (c.simple) { fade.style.opacity = clamp(c.t / CLIFF.short, 0, 1); if (!c.shown && c.t >= CLIFF.short) show(); return 0; }
      const slow = c.t < CLIFF.onboard ? CLIFF.slow : 1, dt = Math.min(real, .05) * slow, frames = c.run.frames, to = Math.min(frames.length - 1, Math.floor(c.t * HZ));
      for (; c.i < to; c.i++) if (frames[c.i + 1].hit && !c.shown) strike(frames[c.i + 1].hit);
      const f = frames[c.i];
      if (c.t < CLIFF.onboard) { const k = ease(c.t / CLIFF.onboard); c.yaw = -c.side * 1.05 * k; c.pitch = -.5 * k * k; c.roll = -c.side * .12 * k; }
      else if (!f.rest && !f.sunk) c.pitch += c.spin[0] * dt, c.yaw += c.spin[1] * dt * .6, c.roll += c.spin[2] * dt;
      else { const k = 1 - Math.exp(-dt * 6), near = (a, b) => b + Math.round((a - b) / (Math.PI * 2)) * Math.PI * 2; c.pitch += (near(c.pitch, f.sunk ? -.9 : 0) - c.pitch) * k; c.roll += (near(c.roll, c.side * 1.75) - c.roll) * k; }
      for (const b of bits) { const h = step(b, dt, c.run.air); if (h && !b.sunk) b.sx *= .5, b.sz *= .5; if (b.sunk) b.m.visible = false; }
      for (const p of puffs) p.t += dt, p.vy -= (p.vy > 3 ? 14 : 1) * dt, p.x += p.vx * dt, p.y += p.vy * dt, p.z += p.vz * dt;
      for (const r of rings) r.t += dt;
      if (!c.shown) wind(c.hit ? 0 : Math.hypot(f.vx, f.vy, f.vz) * Math.min(1, .3 + c.t * .5));
      fade.style.opacity = c.shown ? 1 : clamp((c.t - (c.run.end - .4)) / .4, 0, 1);
      if (!c.shown && c.t >= c.run.end) show();
      return real * slow;
    },
    view(dt, O, time) {
      if (!c || c.simple) return false;
      const f = c.run.frames[c.i], R = racer.root, shot = c.film.shots[c.i], speed = Math.hypot(f.vx, f.vy, f.vz);
      R.visible = true; R.position.set(f.x - O.x, f.y - .4 - O.y, f.z - O.z); R.rotation.set(c.pitch, -c.h + c.yaw, c.roll, 'YXZ');
      const onboard = c.t < CLIFF.onboard || !shot;
      if (!onboard && !f.sunk) { let low = 0; for (const x of [-1, 1]) for (const y of [0, 1.05]) for (const z of [-2.8, 2.6]) low = Math.min(low, V.set(x, y, z).applyQuaternion(R.quaternion).y); R.position.y = Math.max(R.position.y, floor(f.x, f.z) - low - O.y); }
      racer.helmet.visible = !onboard;
      let near = c.near, fov;
      if (onboard) {
        const [up, back, tip] = c.onboard, j = .02 + c.t * .03;
        R.updateMatrixWorld(); cam.position.set(Math.sin(time * 67) * j, up + Math.sin(time * 53) * j, back).applyMatrix4(R.matrixWorld); R.getWorldQuaternion(cam.quaternion).multiply(Q.setFromEuler(E.set(tip, 0, 0)));
        fov = 70;
      } else {
        const hit = c.run.hits.reduce((a, h) => h.frame <= c.i ? h : a, null), since = hit ? (c.i - hit.frame) / HZ : 9, j = (shot.wide ? .05 : .1) + Math.max(0, .5 - since) * .7;
        cam.position.set(shot.eye.x - O.x + Math.sin(time * 31) * j, shot.eye.y - O.y + Math.sin(time * 43 + 1) * j, shot.eye.z - O.z + Math.sin(time * 37 + 2) * j);
        cam.lookAt(shot.look.x - O.x, shot.look.y - O.y, shot.look.z - O.z); if (!shot.wide) cam.rotateZ(Math.sin(c.roll) * .09);
        near = CLIFF.near; fov = shot.wide ? 50 : 56;
      }
      if (cam.aspect < 1.2) fov = Math.min(84, Math.atan(Math.tan(fov * Math.PI / 360) * 1.2 / cam.aspect) * 360 / Math.PI);
      cam.near = near; cam.fov = fov; cam.updateProjectionMatrix();
      for (const b of bits) b.m.position.set(b.x - O.x, b.y - O.y, b.z - O.z), b.m.rotation.x += b.sx * dt * .3, b.m.rotation.z += b.sz * dt * .3;
      for (const p of puffs) { p.m.position.set(p.x - O.x, p.y - O.y, p.z - O.z); p.m.scale.setScalar(p.size * (.5 + p.t * 1.4)); p.m.material.opacity = .85 * Math.max(0, 1 - p.t / p.life); }
      for (const r of rings) { r.m.position.set(r.x - O.x, .25 - O.y, r.z - O.z); r.m.scale.setScalar(1.5 + Math.max(0, r.t) * r.reach / 1.5); r.m.material.opacity = r.t < 0 ? 0 : .8 * Math.max(0, 1 - r.t / 1.8); }
      return { rpm: c.hit ? 0 : .55 + .45 * Math.min(1, c.t / 2), gain: c.hit ? 0 : Math.max(.12, .9 - c.t * .3), speed };
    },
    reset() {
      if (audio?.wind) wind(0);
      for (const [attr, was] of saved.splice(0).reverse()) attr.array.set(was), attr.needsUpdate = true;
      for (const b of bits.splice(0)) scene.remove(b.m);
      for (const p of puffs.splice(0)) scene.remove(p.m), p.m.material.dispose();
      for (const r of rings.splice(0)) scene.remove(r.m), r.m.material.dispose();
      for (const w of c?.wheels ?? []) w.visible = true;
      if (c && !c.simple) hide(false), cam.near = c.near, cam.updateProjectionMatrix();
      c = null; G.cliff = false; fade.style.opacity = 0;
    },
  };
  return self;
}
