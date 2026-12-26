import { REVERSE, Smoke, makeFeel } from './feel.js';
import { makeWildlife } from './wildlife.js';
import { makeTrains } from './trains.js';
import { drive as bodyDrive, BODY } from './body.js';
import { chassis, bump as bumpAt } from './chassis.js';
import { GRIP, BL, BW, TOPV, COUPE, DRAGK, brakeMax, powerAt, cornerSpeed, latMax, wetAt, setWet, grade, pull, idle } from './grip.js';
import { coast, makeDrift, driftState, driftSpeed, makeSlopeCam, slopePitch, slopeLift, rail, ram, part, shove, pace, makeEngine, engine } from './handling.js';
import { LEVELS, QUICK, skill, combo, tally, earned, stars, terms } from './game.js';
import { listSights } from './landmarks.js';
import { placeAt } from './place.js';
import * as THREE from 'three';
import { Tilt, SENS } from './tilt.js';
import { Pad } from './pad.js';
import { feedback } from './feedback.js';
import { recorder } from './report.js';
import { Sound, prepare } from './engine.js';
import { NICKS, roll } from './names.js';
import { stats } from './stats.js';
import { sfx, tyreSignals, tyreSynth } from './sfx.js';
import { weather, TIME_NAMES, WX_NAMES, setWeather, rollWeather, showTime, raceTime, makeWeather } from './weather.js';
import { makeCrash } from './crash.js';
import { makeAccident, ACC } from './accident.js';
import { makeRivalAccidents } from './rivalacc.js';
import { unseenTraffic } from './vtraffic.js';
import { makeWarn } from './warn.js';
import { makeThrown } from './thrown.js';
import { makeCliff, qualifies } from './cliff.js';
import { HANDLING, PEAK, tyres, tyreGrip, tyreStep, state as realState, steer as steerReal, drive as realDrive, Marks } from './real.js';
import { Track, LANE, STAGES, clamp, lerp, smooth } from './track.js';
import { corner } from './corner.js';
import { Closures } from './closures.js';
import crowds from './crowd.js';
import { World, Sky, loaded, M as ROADS } from './world.js';
import { makeVehicle, stock, prebuild } from './cars.js';
import { driver, cruising, bendSpeed, pedal, steerTo, courtesy, wobble, beside } from './drivers.js';
import { fleet } from './vehicles.js';
import { makeF1 } from './f1.js';
import { makeCoupe } from './coupe.js';
import { CAR, CARS } from './cardata.js';
const makeCar = CAR.id === 'coupe' ? makeCoupe : makeF1;
import { Standings, ME, dist } from './hud.js';
import { Course, buildRest } from './rest.js';
import { Viaduct, install, cross, same, place as onDeck, lanesOf, NOSE as SPLIT, END as JOIN, LINE } from './wuyang.js';
import { loadRamps, buildRamp, START_U, LAMP_OFF, LAMP_ON, flashers } from './ramps.js';
import { entryHud } from './entry.js';
import { Governor, Meter } from './perf.js';
import { sunUniforms, sunFrame, SUN_HEAD, SUN_SCENE } from './daylight.js';
import { roadLook, paintLook, grime, POST_HEAD, POST_SCENE, POST_GRADE, postUniforms, postFrame } from './look.js';
const $ = q => document.querySelector(q), store = { get(k, d) { try { return JSON.parse(localStorage.getItem('n2.' + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('n2.' + k, JSON.stringify(v)); } catch {} } };
const fmt = t => { t = Math.round(t * 100) / 100; const h = t / 3600 | 0, m = (t / 60 | 0) % 60, s = (t % 60).toFixed(2).padStart(5, '0'); return h ? `${h}:${String(m).padStart(2, 0)}:${s}` : `${m}:${s}`; };
const ROUTE = new URLSearchParams(location.search).get('route'), EAST = ['east', 'nine', 'suhua', 'central', 'south', 'ali', 'wuling', 'guo5', 'guo3', 'guo3n', 'guo3c', 'guo6', 'guo10', 'yangjin', 'neicoast', 'nanhui', 'penghu', 'mazu', 'lanyu', 'kinmen', 'kenting', 'sunmoon'].includes(ROUTE), E = EAST ? await import('./east/index.js') : null;
const ROAD = E ? null : await (await fetch('route.json')).json(), T = E ? await E.loadTrack(ROUTE) : new Track(ROAD), course = new Course(T, E ? [] : await (await fetch('rest.json')).json()), ramps = E ? null : loadRamps(T, await (await fetch('ramps.json')).json());
if (!E) install(T, course);
let plain = null;
const setWay = via => { if (!G.full && !G.tour && !G.quick && G.stage === 0 && !E) { plain ??= STAGES[0]; STAGES[0] = via ? [plain[0], ramps.off[0].s0, plain[2], '湖口', '上高架，一路不下來到楊梅'] : plain; course.race(ramps.on[0], ramps.off[0]); G.end = course.goal; G.wy = via; } G.took = via; table.map.key = ''; }, unWay = () => { if (plain) STAGES[0] = plain; plain = null; G.via = G.took = G.wy = false; G.ls = null; };
const [S0, S1] = T.span ?? [0, T.length], SPAN = S1 - S0;
const AUTH = E?.AUTH ?? .4, DRIFT = E?.DRIFT ?? .28, FULL = (T.key ?? '') + (EAST ? 'full' : 'full.g');
const PARAMS = new URLSearchParams(location.search), coarse = matchMedia('(pointer:coarse)').matches;
const isPhone = () => coarse || Math.min(innerWidth, innerHeight) < 500, fitPhone = () => document.body.classList.toggle('phone', isPhone()); fitPhone(); addEventListener('resize', fitPhone);
let quality = PARAMS.get('q') ?? store.get('q', 'auto'); if (!['low', 'high'].includes(quality)) quality = 'auto';
const lite = () => quality === 'low' || quality === 'auto' && coarse;
const renderer = new THREE.WebGLRenderer({ canvas: $('#c'), antialias: !lite(), powerPreference: 'high-performance' }); renderer.debug.checkShaderErrors = false;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.02; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(60, 1, .1, 9000), sky = new Sky(scene, renderer), world = E ? new E.EWorld(scene, T) : new World(scene, T), racer = makeCar(undefined, undefined, undefined, true); scene.add(racer.root); world.makeRest = q => q.ramp ? buildRamp(q) : buildRest(q); if (!E) world.extra = new Viaduct(scene, T);
// The player's car writes alpha 0, so the speed blur can leave it sharp.
for (const m of racer.mats) Object.assign(m, { transparent: true, opacity: 0, blending: THREE.NoBlending });
const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4, depthTexture: new THREE.DepthTexture(4, 4, THREE.FloatType) }), post = new THREE.Scene(), pcam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
// Motion blur: each pixel's depth gives its world position; the real camera move since the last frame gives its screen velocity.
const SHUTTER = 1 / 75, pm = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, defines: { N: 14 }, uniforms: { t: { value: rt.texture }, z: { value: rt.depthTexture }, back: { value: new THREE.Matrix4() }, amt: { value: 0 }, ...postUniforms(), ...sunUniforms() },
  vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = vec4(position.xy, 0., 1.); }',
  fragmentShader: `${POST_HEAD}${SUN_HEAD}varying vec2 u; uniform sampler2D t; uniform highp sampler2D z; uniform highp mat4 back; uniform float amt;
  void main(){ vec4 o = texture2D(t, u); vec3 s = o.rgb;
    if (amt > 0. && o.a > .5) { highp vec4 n = vec4(vec3(u, texture2D(z, u).r) * 2. - 1., 1.), p = back * n; vec2 d = p.w > .01 ? (n.xy - p.xy / p.w) * .5 * amt : vec2(0.); d *= min(1., .16 / max(length(d), 1e-5));
      if (length(d) > .0008) { float w = 1., j = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453); for (int i = 0; i < N; i++) { vec4 q = texture2D(t, u + d * ((float(i) + j) / float(N) - .5)); float a = step(.5, q.a); s += min(q.rgb, vec3(4.)) * a; w += a; } s /= w; } }${POST_SCENE}${SUN_SCENE}    gl_FragColor = vec4(s, 1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>${POST_GRADE}  }` }); post.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), pm)); post.children[0].frustumCulled = false;
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches, still_ = calm ? 0 : 1, before = { m: new THREE.Matrix4(), o: null, t: 0 };
const LOCAL = new THREE.Vector3(), holds = (m, L, W) => { if (!m.visible || Math.abs(m.position.x - cam.position.x) > 12 || Math.abs(m.position.z - cam.position.z) > 12) return m.userData.held = false; m.updateMatrixWorld(); m.worldToLocal(LOCAL.copy(cam.position)); const e = m.userData.held ? .6 : .25; return m.userData.held = Math.abs(LOCAL.x) < W / 2 + e && Math.abs(LOCAL.z) < L / 2 + e && LOCAL.y > -.5 && LOCAL.y < 4.2; };
const around = () => { if (G.mode === 'menu') return []; const hid = [...cars.filter(c => holds(c.g, c.L || 5, c.W || 2)).map(c => c.g), ...rivals.filter(r => holds(r.car.root, BL, BW)).map(r => r.car.root)]; for (const m of hid) m.visible = false; return hid; };
const draw = () => {
  cam.updateMatrixWorld(); const now = new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse), dt = clock - before.t, o = [O.x, O.y, O.z], q = before.o, ok = q && dt > .002 && dt < .1 && Math.hypot(o[0] - q[0], o[2] - q[2]) < 15;
  if (ok) pm.uniforms.back.value.copy(before.m).multiply(new THREE.Matrix4().makeTranslation(o[0] - q[0], o[1] - q[1], o[2] - q[2])).multiply(now.clone().invert());
  if (ok || dt > 0) { pm.uniforms.amt.value = ok && !calm && G.mode !== 'pause' ? SHUTTER / dt * Math.max(0, 1 - G.shake * 5) : 0; before.m.copy(now); before.o = o; before.t = clock; } else pm.uniforms.amt.value = 0;
  people.update(cam, O, clock); syncFleet(dt, sky.night, !lite(), O); postFrame(pm.uniforms, cam, rt, scene, sky.night, lite()); sunFrame(pm.uniforms, cam, sky); pm.uniforms.thin.value = EAST ? .45 : 0; if (ROUTE === 'guo6') pm.uniforms.haze.value *= .35; const hid = around(); renderer.setRenderTarget(rt); renderer.render(scene, cam); renderer.setRenderTarget(null); renderer.info.autoReset = false; renderer.render(post, pcam); renderer.info.autoReset = true; for (const m of hid) m.visible = true; };
let ratio = 1;
const gov = new Governor(() => size()), size = () => { ratio = Math.max(Math.min(.75, devicePixelRatio), Math.min(devicePixelRatio, lite() ? 1.5 : 2) * gov.scale); renderer.setPixelRatio(ratio); renderer.setSize(innerWidth, innerHeight, false); rt.setSize(Math.round(innerWidth * ratio), Math.round(innerHeight * ratio)); cam.aspect = innerWidth / innerHeight; }; addEventListener('resize', size);
const tier = () => {
  const on = lite(), map = on ? 1024 : 2048; rt.samples = on ? 2 : 4; rt.dispose(); pm.defines.N = on ? 8 : 14; pm.needsUpdate = true; sky.sun.shadow.mapSize.set(map, map); sky.sun.shadow.map?.dispose(); sky.sun.shadow.map = null; if (!E) world.reach = on ? 7 : 8, world.lodFar = on ? 1000 : 1300; size();
  $('#q').textContent = '畫質：' + ({ auto: '自動', low: '省電', high: '高' })[quality];
}; $('#q').onclick = () => { quality = ({ auto: 'low', low: 'high', high: 'auto' })[quality]; store.set('q', quality); gov.scale = 1; gov.rest(); tier(); }; tier();
const nickClean = t => { let out = '', room = 24; for (const { segment: c } of new Intl.Segmenter().segment(String(t).replace(/(?!\u200d)[\p{Cc}\p{Cf}\u2028\u2029]/gu, ''))) { room -= /^[\x20-\x7e]$/.test(c) ? 2 : 3; if (room < 0) break; out += c; } return out; };
let nick = nickClean(store.get('nick', '') ?? '').trim(); if (!nick) store.set('nick', nick = roll());
let aid = store.get('assist', false); const showAid = () => { $('#aid').textContent = '煞車輔助：' + (aid ? '開' : '關'); }; $('#aid').onclick = () => { aid = !aid; store.set('assist', aid); showAid(); }; showAid();
const closures = E ? null : new Closures(scene, T, course);
const DENSITY = [0, .4, 1, 1.7], DENSITYN = ['無', '少', '一般', '多']; let traffic_ = clamp(store.get('density', 2) | 0, 0, 3);
const GRID_E = 2.4, G = window.__game = { car: CAR, mode: 'menu', stage: 0, s: 3000, d: 5, v: 60, vd: 0, t: 0, ers: 1, cam: store.get('view3', 0), shake: 0, start: 0, end: 0, full: false, T, near: 0, hits: 0, auto: false, ax: 0, ay: 0, br: null, u: 0, c: 0, drift: makeDrift(), eng: makeEngine() }; G.course = course;
const key = {}, KEYS = { ArrowUp: 'gas', KeyW: 'gas', ArrowDown: 'brake', KeyS: 'brake', ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', Space: 'boost', ShiftLeft: 'boost' }; G.key = key; G.closures = closures;
let rec = null; const fb = feedback(fps => rec.info(fps));
addEventListener('keydown', e => {
  if (fb.open) return;
  if (KEYS[e.code]) touched = false, gamepad.drop();
  if (KEYS[e.code] && G.mode !== 'menu' && $('#mid').hidden) { key[KEYS[e.code]] = 1; e.preventDefault(); }
  if (e.repeat) return; if (e.code === 'KeyC') nextView(); if ((e.code === 'Escape' || e.code === 'KeyP') && G.mode !== 'menu') G.mode === 'pause' ? resume() : G.mode !== 'done' && pause();
});
addEventListener('keyup', e => { if (KEYS[e.code]) key[KEYS[e.code]] = 0; });
let touched = false, autogas = store.get('autogas', true), wasBoost = false; const showGas = () => { const b = $('#gas'); b.hidden = !coarse; b.textContent = '自動油門：' + (autogas ? '開' : '關'); $('#touch').classList.toggle('manual', !autogas); }; $('#gas').onclick = () => { autogas = !autogas; store.set('autogas', autogas); showGas(); }; showGas();
const release = () => { pads.clear(); rest_(); for (const k in key) key[k] = 0; document.querySelectorAll('#touch div.on').forEach(b => b.classList.remove('on')); };
const away = () => { release(); if (G.mode === 'race' || G.mode === 'count') pause(); }; addEventListener('blur', away); addEventListener('pagehide', away); document.addEventListener('visibilitychange', () => { if (document.hidden) away(); gov.rest(); });
const pads = new Map(), pad = $('#touch'), arrow = k => pad.querySelector(`[data-k="${k}"]`), held = () => { const down = new Set(pads.values()); for (const b of pad.children) { const k = b.dataset.k, v = down.has(k) ? 1 : 0; key[k] = v; b.classList.toggle('on', !!v); } };
const VIEWS = [0, 4, 3, 2], VIEW_NAMES = CAR.id === 'coupe' ? ['車內', '', '引擎蓋', '跟車', '車頭'] : ['車載', '', '駕駛艙', '跟車', '車頭'];
if (!VIEWS.includes(G.cam)) G.cam = 4;
const showView = () => { $('#viewpick').textContent = '視角：' + VIEW_NAMES[G.cam]; }, nextView = () => { G.cam = VIEWS[(VIEWS.indexOf(G.cam) + 1) % VIEWS.length]; store.set('view3', G.cam); showView(); if (G.mode !== 'menu') toast(VIEW_NAMES[G.cam], '視角', .8); }; $('#viewpick').onclick = $('#view').onclick = nextView; showView();
const stick = $('#stick'), knob = stick.firstElementChild, tilt = G.tilt = new Tilt(); let thumbAt = null, steerBy = store.get('steer', 'slide'), tiltOff = false, tiltSince = 0, wake_ = null;
const tiltWanted = () => coarse && steerBy === 'tilt' && !tiltOff, landscape = () => innerWidth > innerHeight, tilting = () => tiltWanted() && landscape();
const showSteer = () => { const b = $('#steer'), t = $('#sens'); b.hidden = !coarse; b.textContent = '手機轉向：' + { slide: '滑動', keys: '按鈕', tilt: '傾斜' }[steerBy]; t.hidden = !coarse || steerBy !== 'tilt'; t.textContent = '傾斜靈敏度：' + SENS[tilt.sens]; document.body.classList.toggle('analog', steerBy !== 'keys' && !tilting()); document.body.classList.toggle('tilt', tilting()); tilt.listen(tiltWanted()); };
const noTilt = text => { tiltOff = true; showSteer(); toast(text, '改用滑動轉向', 2.2); }, askTilt = () => tilt.ask().then(ok => ok || noTilt('無法使用傾斜'));
tilt.sens = clamp(store.get('sens', 1) | 0, 0, 2);
$('#steer').onclick = () => { steerBy = { slide: 'keys', keys: 'tilt', tilt: 'slide' }[steerBy] ?? 'slide'; store.set('steer', steerBy); tiltOff = false; if (steerBy === 'tilt') askTilt(); showSteer(); };
$('#sens').onclick = () => { tilt.sens = (tilt.sens + 1) % 3; store.set('sens', tilt.sens); showSteer(); };
$('#level0').onclick = () => { tilt.level(); resume(); };
addEventListener('resize', () => { const was = document.body.classList.contains('tilt'); showSteer(); if (was && !landscape() && tiltWanted() && (G.mode === 'race' || G.mode === 'count')) { pause(); $('#mid h2').textContent = '把手機轉回橫向'; } });
const awake = on => { if (on) navigator.wakeLock?.request('screen').then(l => wake_ = l, () => {}); else wake_?.release().catch(() => {}), wake_ = null; };
document.addEventListener('visibilitychange', () => { if (!document.hidden && (G.mode === 'race' || G.mode === 'count')) awake(true); });
const startTilt = () => { awake(coarse); tiltSince = performance.now(); if (!coarse || steerBy !== 'tilt') return; tiltOff = false; askTilt(); if (landscape()) screen.orientation?.lock?.('landscape').catch(() => {}); else setTimeout(() => toast('橫著拿手機才能用傾斜', '', 2), 900); showSteer(); };
const tiltStep = () => { if (!tilting() || gamepad.active) return; if (!tilt.live) { if ((G.mode === 'race' || G.mode === 'count') && performance.now() - tiltSince > 1000) noTilt('收不到傾斜感應'); key.axis = 0; return; } touched = true; if (G.mode === 'count') tilt.level(.08); key.axis = tilt.value; $('#wheel i').style.transform = `translateX(${key.axis * 48}px)`; };
showSteer();
const rest_ = () => { thumbAt = null; key.axis = 0; stick.classList.remove('on'); stick.style.left = 'calc(84px + var(--sl))'; stick.style.top = 'calc(100% - 46px - var(--sb))'; knob.style.transform = ''; }; rest_();
const slide_ = x => { const R = 56; thumbAt.x = clamp(thumbAt.x, x - R, x + R); const dx = x - thumbAt.x, m = Math.max(0, Math.abs(dx) - 5) / (R - 5); key.axis = Math.sign(dx) * m ** 1.35; knob.style.transform = `translateX(${dx * .6}px)`; stick.style.left = thumbAt.x + 'px'; };
const nearest = (x, y, left) => [...pad.children].filter(b => b.offsetWidth).map(b => { const r = b.getBoundingClientRect(); return { b, on: (r.left + r.width / 2 < innerWidth / 2) === left, far: Math.hypot(x - r.left - r.width / 2, y - r.top - r.height / 2) }; }).filter(q => q.on && q.far < 96).sort((a, b) => a.far - b.far)[0]?.b;
pad.addEventListener('pointerdown', e => { e.preventDefault(); gamepad.drop(); touched = true; G.accident?.arm(); const left = e.clientX < innerWidth / 2; if (left && steerBy !== 'keys' && !tilting() && document.body.classList.contains('phone')) { thumbAt = { id: e.pointerId, x: e.clientX }; stick.classList.add('on'); stick.style.top = e.clientY + 'px'; return slide_(e.clientX); } const b = e.target.closest('#touch div') ?? nearest(e.clientX, e.clientY, left); if (!b) return; pads.set(e.pointerId, b.dataset.k); held(); });
pad.addEventListener('pointermove', e => { if (thumbAt?.id === e.pointerId) return slide_(e.clientX); const k = pads.get(e.pointerId); if (k !== 'left' && k !== 'right') return; const a = arrow('left').getBoundingClientRect(), b = arrow('right').getBoundingClientRect(), next = e.clientX < (a.right + b.left) / 2 ? 'left' : 'right'; if (next !== k) pads.set(e.pointerId, next), held(); });
for (const n of ['contextmenu', 'gesturestart', 'selectstart']) addEventListener(n, e => { if (!e.target.closest?.('input,textarea')) e.preventDefault(); });
for (const n of ['pointerup', 'pointercancel']) addEventListener(n, e => { if (thumbAt?.id === e.pointerId) rest_(); if (pads.delete(e.pointerId)) held(); }, true);
pad.addEventListener('contextmenu', e => e.preventDefault());

// sound
const VOL = [0, .17, .32, .55], VOLN = ['關', '小', '中', '大']; let ac, snd, nap = 0, asleep = false, vol = clamp(store.get('vol', store.get('mute', false) ? 0 : 3) | 0, 0, 3);
const session = type => { try { if (navigator.audioSession) navigator.audioSession.type = type; } catch {} };
const silent = () => document.hidden || G.mode === 'pause' || G.mode === 'menu' || G.mode === 'done' || G.mode === 'crash' && !!G.crashFx?.info?.shown;
const still = p => { p.cancelScheduledValues(0); p.value = 0; };
const hush = () => { if (!snd) return; for (const g of [snd.eg, snd.hit.g, snd.pass.g, snd.sea?.g, draft]) if (g) still(g.gain); snd.car.hush(); snd.bus.disconnect(); snd.bus = ac.createGain(); snd.bus.connect(snd.comp); };
const hold = () => { clearTimeout(nap); nap = 0; asleep = true; };
const rouse = () => { clearTimeout(nap); nap = 0; asleep = false; if (!snd) return; session('playback'); const g = snd.out.gain; g.cancelScheduledValues(0); g.setValueAtTime(VOL[vol], ac.currentTime); ac.resume()?.catch(() => {}); };
const lull = () => { if (!snd || asleep) return; asleep = true; const g = snd.out.gain, t = ac.currentTime; g.cancelScheduledValues(t); g.setValueAtTime(VOL[vol], t); g.setValueAtTime(VOL[vol], t + 1); g.linearRampToValueAtTime(0, t + 1.6); nap = setTimeout(() => { nap = 0; hush(); ac.suspend()?.catch(() => {}); }, 1700); };
const cut = () => { hold(); session('auto'); if (!snd) return; still(snd.out.gain); hush(); ac.suspend()?.catch(() => {}); };
const wake = () => { if (ac && !silent() && (asleep || ac.state !== 'running')) rouse(); };
addEventListener('pagehide', cut); document.addEventListener('freeze', () => { away(); cut(); }); document.addEventListener('visibilitychange', () => { if (document.hidden) cut(); });
for (const n of ['pointerdown', 'touchend', 'click', 'keydown', 'pageshow']) addEventListener(n, wake, true); document.addEventListener('visibilitychange', wake);
const gamepad = G.pad = new Pad({ key, store, mode: () => G.mode, pause: () => pause(), resume: () => resume(), view: () => nextView(), drive: () => { touched = true; }, press: () => { G.cliffFx?.skip(); audio(); wake(); }, car: () => G });
const audio = hold_ => {
  if (ac) { if (!snd && !hold_) wire(); return wake(); } const AC = window.AudioContext ?? window.webkitAudioContext; session('playback'); try { ac = new AC(); } catch { return; }
  { const q = ac.createBufferSource(); q.buffer = ac.createBuffer(1, 1, ac.sampleRate); q.connect(ac.destination); q.start(); } ac.resume?.()?.catch(() => {});
  if (!hold_) wire();
};
const wire = () => {
  if (snd || !ac) return;
  const out = ac.createGain(), comp = ac.createDynamicsCompressor(), top = ac.createWaveShaper(), eg = ac.createGain(); eg.gain.value = 0; out.gain.value = VOL[vol];
  comp.threshold.value = -16; comp.knee.value = 8; comp.ratio.value = 6; comp.attack.value = .004; comp.release.value = .2; top.curve = Float32Array.from({ length: 1025 }, (_, i) => { const x = i / 512 - 1, a = Math.abs(x); return Math.sign(x) * (a < .6 ? a : .6 + .24 * Math.tanh((a - .6) / .24)); }); comp.connect(top).connect(out).connect(ac.destination);
  eg.connect(comp);
  const buf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate), d = buf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const nz = f => { const n = ac.createBufferSource(), b = ac.createBiquadFilter(), g = ac.createGain(); n.buffer = buf; n.loop = true; b.type = 'bandpass'; b.frequency.value = f; b.Q.value = .6; g.gain.value = 0; n.connect(b).connect(g).connect(comp); n.start(); return { b, g }; };
  const bus = ac.createGain(); bus.connect(comp); snd = { out, comp, bus, eg, car: new Sound(ac, eg, comp, CAR.sound === 'i4' ? 'I4' : undefined), hit: nz(180), pass: nz(1100), sea: X ? nz(380) : null };
  ac.onstatechange = () => { if (ac.state === 'running' && (document.hidden || asleep && !nap)) ac.suspend()?.catch(() => {}); };
  if (silent()) lull();
};
const burst = (n, v, t, k) => { if (!snd || asleep) return; if (n === 'hit') return fx.hit(v, k); const g = snd[n].g.gain; g.cancelScheduledValues(ac.currentTime); g.setValueAtTime(v, ac.currentTime); g.exponentialRampToValueAtTime(.0001, ac.currentTime + t); };
const blip = () => { if (!ac || !vol) return; const t = ac.currentTime, g = ac.createGain(), f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 2600; g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.42, t + .04); g.gain.setValueAtTime(.42, t + .22); g.gain.exponentialRampToValueAtTime(.0001, t + .45); f.connect(g).connect(snd.bus); for (const [m, type] of [[1, 'sawtooth'], [.5, 'square']]) { const o = ac.createOscillator(); o.type = type; o.frequency.setValueAtTime(140 * m, t); o.frequency.exponentialRampToValueAtTime(330 * m, t + .18); o.frequency.exponentialRampToValueAtTime(180 * m, t + .45); o.connect(f); o.start(t); o.stop(t + .46); } };
const showVol = () => { $('#mute').textContent = '聲音：' + VOLN[vol]; if (snd && !asleep) snd.out.gain.value = VOL[vol]; }; $('#mute').onclick = () => { vol = (vol + 1) % 4; store.set('vol', vol); audio(); rouse(); showVol(); blip(); if (silent()) lull(); }; showVol();

// traffic
const cars = []; G.cars = cars; const syncFleet = fleet(scene, cars, T, G, EAST ? ROUTE : '');
const people = crowds(scene, T, world, EAST ? ROUTE : '', G, lite); G.people = people;
const MIX = [['sedan', .42], ['suv', .2], ['van', .14], ['truck', .11], ['trailer', .08], ['bus', .05]];
const pick = elev => { let r = Math.random() * (elev ? .8 : 1); for (const [t, w] of MIX) if ((r -= w) < 0) return t; return 'bus'; };
const spawn = (c, s, dir) => { const via = !X && dir > 0 && s > SPLIT && s < JOIN && Math.random() < (G.via ? .65 : .35), elev = via || T.at(T.up, clamp(s, 0, T.length)) > 5; if (c) scene.remove(c.g); const v = Object.assign(makeVehicle(pick(elev), Math.random()), { dir, s, via, lane: 0, seen: false, spin: 0, spinV: 0 }), n = lanesOf(T, clamp(s, 0, T.length), via); v.lane = v.type === 'trailer' || v.type === 'truck' ? n - 1 - (Math.random() * Math.min(2, n - 1) | 0) : n > 2 && Math.random() > .3 / n ? 1 + (Math.random() * (n - 1) | 0) : Math.random() * n | 0; v.d = (v.lane + .5) * LANE; v.v = (v.type === 'trailer' || v.type === 'truck' ? 23 : 28 - v.lane * 1.6) + Math.random() * 3; v.cruise = v.v; v.cool = 0; v.heavy = /truck|trailer|bus/.test(v.type); v.next = 3 + Math.random() * 9; scene.add(v.g); return driver(v); };
const clear = q => G.mode === 'menu' || rivals.every(r => !r.on || r.br || q - r.s > 170 || r.s - q > 45);
const roomy = (q, self) => cars.every(o => o === self || (self ? o.dir !== self.dir : o.dir < 0) || Math.abs(o.s - q) > 30);
const free = (s, lane, self, gap) => cars.every(o => o === self || o.dir < 0 || !same(o, self) || Math.abs(o.lane - lane) > .5 || Math.abs(o.s - s) > gap);
const unwall = v => { for (let t = 0; t < 8 && v.dir > 0 && G.density >= 1; t++) { const used = new Set([v.lane]); for (const o of cars) if (o !== v && o.dir > 0 && same(o, v) && Math.abs(o.s - v.s) < 60) used.add(o.lane); if (used.size < lanesOf(T, clamp(v.s, 0, T.length), v.via) && roomy(v.s, v)) return v; v.s += 70; } return v; };
const reset = () => { for (const _ of resetting()); }; function* resetting() { for (const c of cars) scene.remove(c.g); cars.length = 0; const k = G.density, ahead = Math.round(22 * k), total = ahead + Math.round(12 * k); for (let i = 0; i < total; i++) { const fw = i < ahead; cars.push(unwall(spawn(null, G.s + (fw ? 160 + i * 75 / k : 60 + (i - ahead) * 190 / k) + Math.random() * 40, fw ? 1 : -1))); yield; } }
const quiet = (c, l) => { const e = c.s - G.s, close = Math.max(0, G.v - c.v), mine = l !== undefined && Math.abs((l + .5) * LANE + T.ramp(c.s) - G.d) < 2.8; return G.br || e < -30 || l !== undefined && e > 18 && Math.abs((l + .5) * LANE + T.ramp(c.s) - G.d) > 5.4 || e > 60 + close * (mine ? 8 : 5); };
const AMBER = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.3, .52, .03) }), AMBERN = new THREE.MeshBasicMaterial({ color: new THREE.Color(2, .82, .045) }), LAMP = new THREE.BoxGeometry(.13, .07, .02), blink = c => { if (!c.sig && !c.lamps) return; c.lamps ??= [-1, 1].flatMap(x => [-1, 1].map(z => { const m = new THREE.Mesh(LAMP, AMBER); m.position.set(x * (c.W / 2 - .08), c.heavy ? 1.2 : .85, z * (c.L / 2 + .04)); c.g.add(m); return Object.assign(m, { side: x }); })); const on = c.sig && performance.now() % 660 < 380; const b = c.g.userData.blink; for (const m of c.lamps) { if (b) { const front = m.position.z < 0; m.position.set(m.side * (front && b.xf || b.x), front && b.yf || b.y, front ? b.zf : b.zr); } m.material = sky.night > .25 ? AMBERN : AMBER; m.visible = on && m.side === c.sig; } };
const P = {}, O = {}, TEAMS = [['#1c3f8f', '#e3c23a', '#e9ece6'], ['#8f2438', '#d9dcd6', '#2a2a2c'], ['#b8683a', '#22304c', '#e9ece6'], ['#c3c9cc', '#2a2f36', '#2a2a2c'], ['#5a3d86', '#d9dcd6', '#e3c23a']];
let rivalsOn = store.get('rivals', true); const rivals = G.rivals = TEAMS.map(t => { const car = makeCar(...t); car.root.visible = false; scene.add(car.root); for (const m of car.mats) Object.assign(m, { transparent: true, opacity: 0, blending: THREE.NoBlending }); return { car, s: 0, d: 0, v: 0, vd: 0, spin: 0 }; });
const fx = G.fx = sfx(() => snd && !asleep && { ac, bus: snd.bus }, G, T, course, cars);
let shownAt = 0, retrying = false; const retry = () => { if (performance.now() - shownAt < 500) return; const sv = saved(); if (sv) return resume_(sv); retrying = true; if (G.full) return begin(0, true); begin(G.stage, false, null, G.tour, G.quick, G.card); };
const saveKey = full => full ? fullKey() : CAR.prefix + FULL + '.race' + (handle === 1 ? '.sim' : ''), saved = () => { if (G.quick || G.tour) return null; const sv = store.get(saveKey(G.full), null); return sv && sv.run === G.run ? sv : null; };
const nextMark = () => (Math.floor((G.c - G.c0) / 1e4) + 1) * 1e4, mid_ = (res, stage) => res && res.s > STAGES[stage][0] + 500;
const save = () => { G.cp = nextMark(); store.set(saveKey(G.full), { tm: weather.time, s: Math.round(G.s), t: G.t, c0: G.c0, run: G.run, stage: G.stage, full: G.full ? 1 : 0, wy: G.wy ? 1 : 0, via: !!G.via, hits: G.hits, near: G.near, best: combo_.best, n: G.names, g: level, riv: rivalsOn, d: traffic_, ...(G.sim ? { w: G.tyre.w } : {}), r: rivals.map(r => ({ dc: Math.round(r.c - G.c), out: !!r.retired, ft: r.ft || 0 })) }); };
const restore = res => {
  G.run = res?.run ?? Date.now();
  if (res?.via) G.via = G.took = true;
  if (res) Object.assign(G, { hits: res.hits ?? 0, near: res.near ?? 0 }), Object.assign(combo_, { hits: G.hits, near: G.near, best: res.best ?? 0 });
  G.cp = nextMark();
  if (!res?.r || !rivalsOn) return;
  const put = [0];
  rivals.map((r, i) => [r, res.r[i]]).sort((a, b) => Math.abs(a[1].dc) - Math.abs(b[1].dc)).forEach(([r, q]) => {
    let dc = q.dc; const step = dc < 0 ? -7 : 7; while (put.some(v => Math.abs(v - dc) < 6)) dc += step; put.push(dc);
    const off = X ? r.d - T.axis(r.s) : 0, s = clamp(G.s + dc, 30, T.length - 60);
    Object.assign(r, { br: null, u: 0, s, ft: q.ft, retired: q.out, on: !q.out, via: !!res.via });
    if (X) r.d = T.axis(s) + off; else r.lane = clamp(r.lane, 0, lanesOf(T, s, r.via) - 1), r.d = (r.lane + .5) * LANE + T.ramp(s);
    r.c = course.c(r);
  });
};
const resume_ = sv => {
  if (sv.g != null) level = sv.g, showLevel(); if (sv.riv != null) rivalsOn = sv.riv; if (sv.d != null) traffic_ = sv.d, G.density = DENSITY[traffic_];
  begin(sv.stage ?? Math.max(0, STAGES.findIndex(q => sv.s < q[1])), !!(sv.full ?? 1), sv, undefined, undefined, sv.wy ? 1 : undefined);
};
const crash = G.crashFx = makeCrash({ cam, paint: ME.color, scene, T, course, G, O, cars, rivals, emit: (...a) => emit(...a), fx: () => fx, toast: (...a) => toast(...a), nameOf: o => table.racers[rivals.indexOf(o) + 1]?.name ?? '對手', panel: c => { shownAt = performance.now(); release(); lull(); mid('撞毀 GAME OVER', `${c.cause}　時速 ${c.kmh}\n速度差 ${c.dv} km/h\n跑了 ${(Math.max(0, G.c - (G.from ?? 0)) / 1000).toFixed(1)} 公里`, G.full || saved() ? '從上一個存檔點繼續' : '再來一次', retry); } }); G.law = (...a) => crash.hit(...a);
const accident = G.accident = makeAccident({ G, course, cars, root: racer.root, emit: (...a) => emit(...a), phone: () => coarse && !gamepad.active, pedal: () => !autogas, done: () => { steer = 0; } });
stats(G, () => ({ route: ROUTE || 'national', stage: G.quick ? 'quick' : G.full ? 'full' : `${STAGES[G.stage][2]}-${STAGES[G.stage][3]}`, device: isPhone() ? 'phone' : 'computer', view: VIEW_NAMES[G.cam], control: gamepad.active ? 'pad' : !coarse ? 'keys' : steerBy }));
const X = E ? E.makeDrive({ G, T, course, scene, rivals, cars, burst, toast: (...a) => toast(...a) }) : null; G.X = X; if (E) world.ctx = { renderer, scene, cam, sky, G };
const sent = new WeakSet();
if (E) world.prepare = list => {
  const all = f => { for (const o of list) o.traverse(f); };
  renderer.setRenderTarget(rt); renderer.compile({ traverse: all, traverseVisible() {} }, cam, scene); renderer.setRenderTarget(null);
  all(o => { for (const m of [o.material ?? []].flat()) for (const t of [m.map, m.emissiveMap, m.normalMap, m.alphaMap]) if (t?.image && !sent.has(t)) { sent.add(t); renderer.initTexture(t); } });
};
const wrecked = G.rivalAcc = makeRivalAccidents({ G, course, rivals, cars, same, cross: X ? null : cross, emit: (...a) => emit(...a), toast: (...a) => toast(...a), nameOf: r => table.racers[rivals.indexOf(r) + 1]?.name ?? '對手' });
const warn = makeWarn({ G, cars, same, sky });
const thrown = G.thrown = makeThrown({ scene, T, course, G, cars, thud: () => burst('hit', .4, .4, 'car'), toast: (...a) => toast(...a) });
const cliff = G.cliffFx = makeCliff({ G, T, world, course, scene, cam, racer, crash: () => fx, sound: () => ac && vol && snd ? { ac, bus: snd.bus } : null, wanted: () => store.get('cliff', true), hide: h => { $('#hud').hidden = h; if (h) helmetHide(false), $('#rush').classList.remove('on'), document.body.classList.remove('nose', 'rev'), $('#touch').classList.remove('go'); }, panel: c => { shownAt = performance.now(); release(); lull(); mid('墜崖 GAME OVER', `時速 ${c.kmh}　墜落 ${Math.round(c.drop)} 公尺\n跑了 ${(Math.max(0, G.c - (G.from ?? 0)) / 1000).toFixed(1)} 公里`, G.full || saved() ? '從上一個存檔點繼續' : '再來一次', retry); } });
G.qualifies = (s, side) => !!X && qualifies(T, world, s, side);
{ const b = $('#cliffx'), put = () => { b.textContent = '墜崖畫面：' + (store.get('cliff', true) ? '開' : '關'); }; b.hidden = !X; b.onclick = () => { store.set('cliff', !store.get('cliff', true)); put(); }; put(); }
const air = G.air = makeWeather({ scene, cam, renderer, sky, T, cars, rivals, G, racer, M: ROADS, lite, sound: () => snd && !asleep && { ac, bus: snd.bus }, X: !!X, LANE, toast: (...a) => toast(...a) });

roadLook(ROADS.road); roadLook(ROADS.road2); paintLook(ROADS.white); paintLook(ROADS.yellow); grime(ROADS.build, .2); grime(ROADS.conc, .06);
const showRivals = () => { $('#riv').textContent = '對手：' + (rivalsOn ? '5 台' : '關'); }; $('#car').textContent = '車種：' + CAR.name; $('#car').onclick = () => { const next = CAR.id === 'f1' ? CARS.coupe : CARS.f1; if (G.car !== CAR) return; G.car = next; $('#car').textContent = '車種：' + next.name; store.set('car', next.id); setTimeout(() => location.reload(), 60); }; $('#riv').onclick = () => { rivalsOn = !rivalsOn; store.set('rivals', rivalsOn); menu(); }; showRivals();
course.set(store.get('rest', true)); const showRest = () => { $('#pit').textContent = '休息站賽道：' + (course.on ? '開' : '關'); }; $('#pit').onclick = () => { course.set(!course.on); store.set('rest', course.on); world.reset(); menu(); world.update(G.s, O, true); };
const low = s => T.ramp(s) || course.lo(s) > 1.2 ? T.laneCount(s) - 2 : 0;
const shuffle = a => a.map(v => [Math.random(), v]).sort((x, y) => x[0] - y[0]).map(v => v[1]);
const grid = () => { const style = shuffle([0, 1, 2, 3, 4]), sides = shuffle([1, 0, 1, 0, Math.random() < .5 ? 1 : 0]); if (X) return X.grid(style, shuffle([450, 360, 270, 160, 20])), rivals.forEach(r => r.on = rivalsOn); rivals.forEach((r, i) => { const b = G.br, line = i % 2 ? GRID_E : -GRID_E, at = G.s + 8 * (i + 1); Object.assign(r, { on: rivalsOn, seed: Math.random() * 100, pend: null, seen: 0, ft: 0, via: false, ls: null, side: G.card ? 1 : sides[i], br: b, u: b ? G.u + 8 * (i + 1) : 0, line, stuck: 0, s: b ? b.s1 : at, lane: Math.max(0, T.laneCount(b ? b.s1 : at) - 2 + i % 2), d: b ? b.d0 + line : G.d + (i % 2 ? 2.1 : -2.1), hold: 3 + i * .35, wait: 9, dir: 0, tc: 0, age: 0, tx: null, changes: 0, v: 0, av: 0, vd: 0, def: -9, pow: .997 + style[i] * .0045, want: 0, ahead: new Set(), ers: .6, boost: false, when: .06 + style[(i + 1) % 5] * .05, nerve: 2.15 + style[(i + 2) % 5] * .05, corner: 1 + style[(i + 1) % 5] * .0035, gain: 2 + style[(i + 3) % 5], guard: style[i] % 2 === 0 }); course.sync(r); }); };
const LABEL = [['藍車', '#3f7dff'], ['紅車', '#f0405a'], ['橘車', '#ff8a2b'], ['白車', '#dfe6ea', '#111'], ['紫車', '#a36bff']]; const table = new Standings(T, [{ ...ME, me: true, get: () => G }, ...rivals.map((r, i) => ({ name: LABEL[i][0], color: LABEL[i][1], ink: LABEL[i][2], root: r.car.root, on: () => r.on, get: () => r }))], course), rank = () => table.place(); G.rank = rank; const shift = (o, dc) => { course.move(o, dc); }; G.table = table;
const names = list => { const free = NICKS.filter(n => n !== nick), saved = Array.isArray(list) && list.length === 5 ? list.map(nickClean) : shuffle(free.map((_, i) => i)).slice(0, 5).map(i => free[i]); table.racers.forEach((r, i) => r.name = i ? saved[i - 1] === nick ? free.find(n => !saved.includes(n)) : saved[i - 1] : nick || '你'); G.names = table.racers.slice(1).map(r => r.name); table.map.key = ''; };
names(); let fresh = true;
{ const show = () => { $('#nick').textContent = nick; }; show(); $('#reroll').onclick = () => { store.set('nick', nick = roll(nick)); show(); names(); }; }
const wide = o => ((o.W || BW) + BW) / 2, long = o => ((o.L || BL) + BL) / 2, aim = o => o.dir ? (o.lane + .5) * LANE : o.tx ?? o.d, off = (x, o) => Math.max(0, Math.min(o.d, aim(o)) - x, x - Math.max(o.d, aim(o)));
const limit = (r, near, x) => { let v = 200; for (const o of near) { const e = o.c - r.c, w = wide(o) + .08, dd = Math.abs(o.d - r.d), now = dd < w, later = off(x, o) < w; if (e <= 0 || !now && !later) continue; const g = e - long(o) - .8; if (!now && g < 3) { if (Math.abs(r.v - o.v) < 8) v = Math.min(v, o.v - 4); continue; } if (now && !later && dd >= wide(o)) continue; let q = g > 0 ? Math.min(Math.sqrt(o.v * o.v + r.nerve * brake_((r.v + o.v) / 2, weather.gripAt(r.s)) * g), o.v + g * 5) : o.v - 3; if (now && !later) q = Math.max(q, o.v + Math.max(0, g + .6) / (Math.max(0, wide(o) - dd) / 9 + .04)); v = Math.min(v, q); } return Math.max(0, v); };
const bendCap = r => { let v = 200; for (let e = 0; e <= 120; e += 40) { const q = Math.abs(course.curve({ s: r.s + e })); if (q > 1 / 600) v = Math.min(v, Math.sqrt((cornerSpeed(1 / q, G.sim) * (COUPE ? .99 : 1)) ** 2 * weather.gripAt(r.s + e) + 40 * e)); } return v; };
function race(dt) {
  const flow = cars.filter(c => c.dir > 0);
  for (const r of rivals) {
    r.car.root.visible = false; if (!r.on || G.mode === 'menu') continue;
    if ((G.mode === 'race' || G.mode === 'done' || G.mode === 'crash') && !r.wreck?.dead) {
      if (G.sim) { const q = grip_(r.v); tyreStep(r.tyre, dt, r.v, Math.min(1, Math.hypot(course.curve(r) * r.v * r.v / q, Math.max(0, -(r.ax || 0)) / brake_(r.v), r.vd / 14)), 0); const f = tyreGrip(r.tyre); r.corner = r.c0 * Math.sqrt(f); r.nerve = r.n0 * f; }
      if (r.acc) wrecked.step(r, dt); else {
      const gp = r.c - G.c, others = [...rivals.filter(o => o !== r && o.on), G], near = [...flow.filter(c => c.g.visible && !(r.br?.kind === 'on' && r.u < r.br.L - 320)), ...others].filter(o => same(o, r) && o.c > r.c - 120 && o.c < r.c + 500 && !(o.br && course.gone(o)));
      const tow = drafts(r, [G, ...rivals.filter(o => o.on)].filter(o => same(o, r))), acc_ = drive_(r.v, r.boost) * r.pow * (COUPE ? 1.01 : 1) - DRAG * (tow ? DRAFT : 1) * r.v * r.v - pull(grade(course, r), r.v, 1) - Math.abs(course.curve(r)) * r.v * r.v * .05, was_v = r.v;
      const open = r.want > r.v + 1.5 && r.v < 103;
      const form = pace(G, r, dt); r.ers = Math.min(1, r.ers + r.regen * dt); r.boost = !COUPE && open && G.t > 3 && r.ers > (r.boost || G.end - r.c < 1500 ? 0 : r.v < 85 ? .05 : r.when);
      r.stuck = r.v < 30 && G.mode === 'race' && G.t > 8 ? r.stuck + dt : Math.max(0, r.stuck - dt * 2); r.age += dt; let x, side; let gap = 500, lead = 0;
      const ahead = tx => { for (const o of near) { const q = o.c - r.c - long(o); if (q > -5 && q < gap && (Math.abs(o.d - r.d) < wide(o) + .25 || off(tx, o) < wide(o) + .25 && q > 1)) { gap = q; lead = o.v; } } };
      if (r.br) {
        ahead(r.br.d0 + r.line);
        r.hold -= dt; if (r.hold <= 0) { const free = e => near.every(o => Math.abs(o.c - r.c) > 9 + Math.max(0, r.v - o.v) || Math.abs(o.d - r.br.d0 - e) > 2.2); if (gap < 26 && free(-r.line)) { r.line = -r.line; r.hold = 1.6; } else r.hold = .3; }
        r.tx = r.br.d0 + r.line; const want = Math.min(r.br.speed(r.u + r.v * .06) * r.corner * (COUPE ? .99 : 1) * form, limit(r, near, r.tx)); r.v = Math.max(0, r.v + clamp(want - r.v, -brake_(r.v, weather.gripAt(r.s)) * dt, acc_ * dt)); r.want = want; x = r.tx - r.d; side = Math.min(5, r.v * .16);
      } else {
        const fork = !X && !r.via && r.s > SPLIT - 900 && r.s < SPLIT, n = fork && !r.side ? 3 : lanesOf(T, r.s, r.via), l0 = r.via ? 0 : low(r.s + 60); let lo_ = Math.max(l0, r.via ? 0 : low(r.s + 260)), hi_ = Math.min(n, lanesOf(T, r.s + 150, r.via)); if (fork) { if (r.side) lo_ = Math.min(r.lane, n - 1); else hi_ = 3; } const was_ = r.lane; r.lane = clamp(r.lane, l0, n - 1); if (r.lane !== was_) { r.dir = r.lane - was_; r.tc = r.age; } const at = l => (l + .5) * LANE + T.ramp(r.s), jam = r.stuck > 3;
        ahead(at(r.lane));
                // Hold a lane; change only for a clear gain, one lane at a time, when the space beside is free.
        r.hold -= dt;
        const room = (l, skip) => { const y = at(l); let q = 420; for (const o of near) { if (o === skip || off(y, o) >= wide(o) + .5) continue; const e = o.c - r.c, cl = r.v - o.v; if (e > -long(o) - 1.5 - Math.max(0, -cl) * 1.2 && e < long(o) + 2 + Math.max(0, cl) * .3) return -1; if (e > 0 && o.v < r.v + 3) q = Math.min(q, e); } return q; };
        const foe = r.guard && r.age - r.def > 8 && r.age - r.tc > 1.8 && near.find(o => !o.dir && r.c - o.c > 8 && r.c - o.c < 60 && o.v > r.v - 1 && o.v - r.v < 30 && Math.abs(o.d - r.d) > 1.2 && Math.abs(o.d - r.d) < 5), block = foe ? Math.round((foe.d - T.ramp(r.s)) / LANE - .5) : -1;
        if (fork && r.side && r.lane < 3 && r.age - r.tc > .5 && room(r.lane + 1) >= 0) { r.dir = 1; r.tc = r.age; r.lane++; r.hold = .5; }
        else if (foe && Math.abs(block - r.lane) === 1 && block >= lo_ && block < hi_ && r.c - foe.c > 6 + Math.max(0, foe.v - r.v) * .6 && room(block, foe) > 45) { r.dir = block - r.lane; r.tc = r.def = r.age; r.lane = block; r.wait = r.hold = 2.5; r.changes++; }
        else if (r.hold <= 0) {
          const pace = Math.max(r.v, 94), score = l => { const x = at(l); let q = 700; for (const o of near) { const e = o.c - r.c, L = long(o); if (e < -L - 2) continue; const here = Math.abs(o.d - x) < wide(o) + .35 || Math.abs(aim(o) - x) < 1.4, cross = Math.abs(o.d - r.d) >= wide(o) && o.d > Math.min(x, r.d) - 1.5 && o.d < Math.max(x, r.d) + 1.5; if (e < L + 3 + Math.max(0, r.v - o.v) * .5 && cross) return -600; if (here && e > 0 && o.v < pace) q = Math.min(q, e * clamp(45 / (pace - o.v), .6, 4)); } return q - Math.abs(x - r.d) * 1.5; };
          let best = r.lane, top = score(r.lane) + (jam ? 1 : r.gain); for (let l = lo_; l < hi_; l++) if (l !== r.lane && !((l - r.lane) * r.dir < 0 && r.age - r.tc < 1.55)) { const step = Math.sign(l - r.lane); let free = true; for (let k = r.lane + step; free && k !== l + step; k += step) free = room(k) >= 0; if (!free) continue; const q = score(l); if (q > top) { top = q; best = l; } }
          if (best !== r.lane && (r.pend !== best || r.age - r.seen > 1)) r.pend = best, r.seen = r.age, r.hold = .2;
          else if (best !== r.lane) { r.pend = null; r.dir = Math.sign(best - r.lane); r.tc = r.age; r.lane = best; r.wait = r.hold = .18 + Math.random() * .12; r.changes++; } else r.hold = .1;
        }
        r.tx = at(r.lane); const next = r.via ? null : course.next(r.s), top = Math.min(r.cap, bendCap(r), limit(r, near, r.tx), next ? next.speed(r.s - next.s0) * r.corner : TOP), want = Math.min(top, Math.min(r.cap, bendCap(r), next ? next.speed(r.s - next.s0) * r.corner : TOP) * form, unseenTraffic(r, r.c - G.c, G.density));
        r.v = Math.max(0, r.v + clamp((r.ft && r.s > T.length - 400 ? Math.min(want, Math.sqrt(Math.max(0, T.length - 20 - r.s) * 60)) : want) - r.v, -brake_(r.v, weather.gripAt(r.s)) * dt, acc_ * dt)); r.want = want; x = r.tx - r.d + wobble(r.seed || 0, r.s) * .3 + (r.fault < 0 ? Math.sin((r.seed || 0) * 7) * .7 : 0); for (const o of [G, ...rivals]) if (o !== r && o.on !== false && same(o, r)) x += beside(r, o) * .3; side = Math.max(Math.min(11, r.v * AUTH), r.stuck > 2 && r.v < 6 ? 2.5 : 0);
      }
      let vt = Math.sign(x) * Math.min(Math.sqrt(2 * 16 * Math.abs(x)), Math.abs(x) * 3.5, side), m = r.v * dt; for (const o of near) if (o.c - r.c < long(o) - .15 && r.c - o.c < long(o) + 1 && (o.d - r.d) * vt > 0) vt = Math.sign(vt) * Math.min(Math.abs(vt), Math.sqrt(14 * Math.max(0, Math.abs(o.d - r.d) - wide(o) - .15)));
      r.vd += clamp((vt - r.vd) * 8, -30, 30) * dt; let d = r.d + r.vd * dt;
      for (const o of near) { const w = wide(o) + .15; if (Math.abs(o.c - r.c) < long(o) - .15 && Math.abs(o.d - d) < w && Math.abs(o.d - d) < Math.abs(o.d - r.d)) { d = Math.abs(o.d - r.d) < w ? r.d : o.d + Math.sign(r.d - o.d) * w; r.vd = 0; } }
      for (const o of near) { const room = o.c - r.c - long(o) - .1; if (o.c > r.c && room < m && Math.abs(o.d - d) < wide(o)) { m = Math.max(room, room < 0 ? Math.min(m, ((o.av ?? o.v) - 2) * dt) : 0, 0); r.v = Math.max(Math.min(r.v, o.v), r.v - 60 * dt); } }
      r.v = Math.min(r.v, TOP); const slowing = r.v < was_v - 8 * dt; if (r.boost && !slowing) r.ers = Math.max(0, r.ers - dt / 7); else r.ers = Math.min(1, r.ers + dt / 90 + (slowing ? dt / 14 : 0));
      for (const c of flow) if (c.c > r.c) { if (c.c - r.c < 60) r.ahead.add(c); } else if (r.ahead.delete(c)) { const free = Math.abs(c.d - r.d) - (c.W + BW) / 2; if (free < 1.5 && r.v - c.v > 25) r.ers = Math.min(1, r.ers + (free < .6 ? .22 : .12) * r.tows); }
      r.av = m / dt; const d0 = r.d, was = r.br; r.d = d; course.move(r, m); if (!was && !r.br) r.d = clamp(r.d, d0 - 11 * dt, d0 + 11 * dt); { const side_ = r.via; if (!X) cross(r); if (side_ !== r.via) r.lane = clamp(Math.round(r.d / LANE - .5), 0, lanesOf(T, r.s, r.via) - 1); } const [lo, hi] = course.bounds(r); r.d = clamp(r.d, lo + .4, hi - .4); r.s = Math.min(r.s, T.length - 10); course.sync(r); if (!r.ft && (G.mode === 'race' || G.mode === 'done') && r.c >= G.end) r.ft = G.t + G.over;
      }
      const ds = r.c - G.c, dd = r.d - G.d, met = same(G, r); if (met) { const [lo_, hi_] = course.bounds(G); part(G, r, dt, lo_, hi_); } const push = met && !G.acc && G.mode === 'race' && !r.br && !G.br ? shove(G, r.car, ds, dd, BL, dt) : 0; if (push) r.s += push, course.sync(r); if (met && !G.acc && G.mode === 'race' && Math.abs(ds) < BL - .1 + ((G.Lp ?? BL) - BL) && Math.abs(dd) < BW + .05 + ((G.Wp ?? BW) - BW) && !(r.ghost > 0)) { const [lo_, hi_] = course.bounds(G), kind = ram(G, r, ds, dd, 1.83, lo_, hi_, false); if (r.away) r.vd = -r.away * (kind === 'side' ? 2.5 : 2); if (kind) { G.shake = Math.max(G.shake, .4); burst('hit', .4, .3, 'car'); if (ds < 0 && kind !== 'rear') r.v *= .94; } }
    }
    const rel = r.c - G.c, o = r.car; if (course.gone(r)) continue; course.pose(r, 0, r.d, P); if (Math.hypot(P.x - O.x, P.z - O.z) > (rel < 0 && !G.br ? 110 : 2300)) continue; o.root.visible = true; o.root.position.set(P.x - O.x, P.y - O.y + .02, P.z - O.z); o.root.rotation.set(Math.atan(course.slope(r)), -P.h - (r.acc ? 0 : Math.atan2(r.vd, Math.max(r.v, 30)) * 1.1), 0, 'YXZ'); wrecked.show(r);
    r.spin += r.v * dt / .36; o.wheels.forEach(w => { w.m.rotation.x = -r.spin; if (w.front) w.piv.rotation.y = -course.curve(r) * 3.4; }); o.flame.visible = !!r.boost && r.v > 15; o.flame.scale.set(1, 1, .45 + Math.random() * .5); o.rain.visible = sky.night > .25; if (o.lod) o.lod(Math.hypot(o.root.position.x - cam.position.x, o.root.position.z - cam.position.z)), o.lights(sky.night > .35, r.ax < -6);
    const acc = dt > 0 ? clamp((r.v - (r.pv ?? r.v)) / dt, -45, 15) : 0; r.pv = r.v; r.ax = (r.ax || 0) + (acc - (r.ax || 0)) * Math.min(1, dt * 8); o.animate({ dt, v: r.v, ax: r.ax, ay: clamp(course.curve(r) * r.v * r.v, -45, 45), brake: r.ax < -8, boost: !!r.boost, sky });
  }
}
function traffic(dt) {
  const pack = cars.filter(c => c.dir > 0 && c.g.visible && c.s > G.s - 150 && c.s < G.s + 900).sort((a, b) => a.s - b.s);
  G.held = G.mode === 'race' && !G.br && G.t > 8 && G.v < 45 ? (G.held || 0) + dt : 0; if (G.held) for (const c of pack) { const e = c.s - G.s; if (e > 8 && e < (G.held > 2 ? 140 : 60)) c.rush = 1.5; else if (e > -30 && e <= 8) c.ease = 1.5; }
  for (let i = 0; i < pack.length; i++) { const n = lanesOf(T, clamp(pack[i].s, 0, T.length), pack[i].via); let used = 0; for (let j = i; j < pack.length && pack[j].s - pack[i].s < 150; j++) { const c = pack[j]; if (!same(c, pack[i])) continue; for (let l = 0; l < n; l++) if (c.lane === l || Math.abs(c.d - (l + .5) * LANE) < 2.6) used |= 1 << l; if (used === (1 << n) - 1) { c.rush = 1.5; pack[i].ease = 1.5; break; } } }
  if (G.density > 1) for (let i = 0; i < pack.length; i++) { const n = lanesOf(T, clamp(pack[i].s, 0, T.length), pack[i].via); let used = 0; for (let j = i; j < pack.length && pack[j].s - pack[i].s < 30; j++) if (same(pack[j], pack[i])) used |= 1 << Math.min(pack[j].lane, n - 1); if (used === (1 << n) - 1) pack[i].v = Math.max(6, pack[i].v - 16 * dt); }
  const near = G.mode === 'race' || G.mode === 'done' ? rivals.filter(r => r.on && !r.br) : [];
  const ex = X ? null : G.br?.kind === 'off' ? G.br : course.exit;
  for (let i = 0; i < cars.length; i++) {
    let c = cars[i]; c.s += c.v * dt * c.dir; if (ex && c.dir > 0 && !c.via) { if (c.s > ex.s0 + 420 || c.s > ex.s0 - 900 && c.s - G.s > 420 && !c.out) c.s = -1e6; else if (c.s > ex.s0 - 900) c.out = true; } let rel = c.s - G.s;
    const shut = c.dir > 0 && !c.via && course.shut(c.s, c.d, c); if (shut) { const q = shut.s1 + 200 + Math.random() * 900; if (clear(q) && roomy(q, c)) c = cars[i] = unwall(spawn(c, q, 1)); else { c.s -= c.v * dt; c.g.visible = false; continue; } } else if (rel < (G.br ? -900 : -190) || rel > (course.areas.some(a => G.s > a.s0 - 3000 && G.s < a.s1) ? 4600 : 2300)) { const q = G.s + (rel > 0 ? c.dir > 0 ? -165 : 1900 : 1650 + Math.random() * 500); if (!(ex && c.dir > 0 && q > ex.s0 - 1800) && (c.dir < 0 ? roomy(q, c) : clear(q) && roomy(q, c))) c = cars[i] = unwall(spawn(c, q, c.dir)); else { if (ex && c.dir > 0) c.g.visible = false; continue; } }
    rel = c.s - G.s;
    if (c.wreck) c.c = course.of(c.s); else if (c.dir > 0) {
      if (!X) { const side_ = c.via; cross(c); if (side_ !== c.via) Object.assign(c, { lane: clamp(Math.round(c.d / LANE - .5), 0, lanesOf(T, c.s, c.via) - 1), sig: 0 }); }
      const n = !X && !c.via && c.heavy && c.s > SPLIT - 900 && c.s < SPLIT + 50 ? 3 : lanesOf(T, clamp(c.s, 0, T.length), c.via); if (c.lane >= n || c.out) { if (c.lane !== n - 1) Object.assign(c, { sig: Math.sign(n - 1 - c.lane), sigT: 0, from: c.lane }); c.lane = n - 1; }
      c.cool -= dt; c.rush -= dt; c.ease -= dt; const road = e => course.curve({ s: e, via: c.via }), pass_ = courtesy(c, [G, ...near].filter(o => same(o, c)), dt); c.ay = road(c.s) * c.v * c.v;
      let v0 = cruising(c, c.via ? course.slope(c) : slope(c.s)) + (c.rush > 0 ? G.held > 2 ? 32 : 11 : c.ease > 0 ? -7 : 0), gap = 1e3, lead = c.v, cap = 1e9; if (!(c.rush > 0)) v0 = Math.min(v0, bendSpeed(c, road)); if (pass_ === 'brake') v0 *= .93;
      for (const o of cars) { if (o === c || o.dir < 0 || o.s <= c.s || !same(o, c)) continue; const near_ = Math.abs(o.d - c.d) < (o.W + c.W) / 2 + (o.wreck ? 1.4 : .2), g = o.s - c.s - (o.L + c.L) / 2; if ((near_ || o.lane === c.lane) && g < gap) gap = g, lead = o.v; if (near_ && g < .2 && g > -c.v * dt - .5) cap = Math.min(cap, o.s - (o.L + c.L) / 2 - .2); }
      for (const r of near) { const g = r.s - c.s - long(c); if (r.s > c.s && g < gap && same(r, c) && Math.abs(r.d - c.d) < wide(c)) gap = g, lead = r.v; }
      if (c.rush > 0 && gap > 20) c.v += clamp(v0 - c.v, -9 * dt, (G.held > 2 ? 9 : 4) * dt), c.ax = 0; else pedal(c, v0, gap, lead, dt); c.s = Math.min(c.s, cap); const back = -rel - (c.L + BL) / 2; c.c = course.of(c.s); if (G.mode === 'race' && !G.br && same(G, c) && back > -1 && c.v > G.v - 1 && back < 4 + (c.v - G.v) ** 2 / 24 + c.v * .3 && Math.abs(c.d - G.d) < (c.W + BW) / 2 + .3) { c.v = Math.max(0, Math.min(c.v, Math.max(c.v - 30 * dt, G.v - 1))); if (rel < -20) c.next = Math.min(c.next, .5); }
      let stop = 1e9; for (const r of near) { const e = r.s - c.s, g = e - long(c); if (e <= 0 || !same(r, c) || Math.abs(r.d - c.d) >= wide(c) + .3) continue; if (g < 4 + Math.max(0, c.v - r.v) ** 2 / 24 + c.v * .2 * weather.gap) c.v = Math.max(0, Math.min(c.v, Math.max(c.v - 30 * dt, r.v - 1))); if (g < .2 && g > -c.v * dt - .5) { c.v = Math.min(c.v, r.v); stop = Math.min(stop, r.s - long(c) - .2); } } c.s = Math.min(c.s, stop);
      const yields = y => near.every(r => !same(r, c) || Math.abs(r.d - y) > wide(c) + .5 && Math.abs((r.tx ?? r.d) - y) > wide(c) + .5 || c.s - r.s > 15 + Math.max(0, r.v - c.v) * 2.5 || r.s - c.s > 20);
      if (c.lane < n && [...(G.acc ? [G] : []), ...near.filter(r => r.acc), ...cars].some(o => (o === G || o.wreck || o.acc) && same(o, c) && o.s > c.s && o.s - c.s < 90 && Math.abs(o.d - (c.lane + .5) * LANE) < ((o.L || BL) + c.W) / 2 - 1)) c.next = Math.min(c.next, 0);
      if (c.sig) { if ((c.sigT -= dt) < 0) { if (c.lane === c.from) { const l = c.lane + c.sig; if (l >= 0 && l < n && free(c.s, l, c, 24) && yields((l + .5) * LANE) && quiet(c, l)) c.lane = l; else c.sig = 0; } if (c.sigT < -4.2) c.sig = 0; } } else if ((c.next -= dt) < 0 && !c.out) { const keep = c.heavy && c.lane < n - 2 || c.lane === 0 && n > 2 && !(c.rush > 0); c.next = keep ? 1.5 : 5 + Math.random() * 10; const l = c.lane + (keep ? 1 : Math.random() < .5 ? -1 : 1); if (l >= (c.heavy ? Math.min(c.lane, n - 2) : 0) && (l > 0 || n < 3 || Math.random() < .3) && l < n && free(c.s, l, c, keep ? 24 : 40) && !course.shut(c.s, (l + .5) * LANE) && !course.shut(c.s + 320, (l + .5) * LANE) && yields((l + .5) * LANE) && quiet(c, l)) Object.assign(c, { sig: l - c.lane, sigT: 1.1 + Math.random() * .8, from: c.lane }); }
      blink(c);
      if (c.sig && c.from !== c.lane && c.from < n && !c.out && same(c, G) && Math.abs(c.d - (c.from + .5) * LANE) < 1 && c.s - G.s > 30 && !quiet(c, c.lane) && Math.abs((c.lane + .5) * LANE + T.ramp(c.s) - G.d) < 2.8 && G.v - c.v > 20) c.lane = c.from, c.sig = 0;
      const y = steerTo(c, (c.lane + .5) * LANE + (pass_ === 'shift' && (Math.abs(G.s - c.s) > 15 || G.d < c.d + .3) ? .55 : 0), dt, c.out); if (!near.some(r => same(r, c) && Math.abs(r.s - c.s) < long(c) + .5 && Math.abs(r.d - y) < wide(c) + .15 && Math.abs(r.d - y) < Math.abs(r.d - c.d)) && !cars.some(o => o !== c && o.dir > 0 && same(o, c) && Math.abs(o.s - c.s) < (o.L + c.L) / 2 + .5 && Math.abs(o.d - y) < (o.W + c.W) / 2 + .15 && Math.abs(o.d - y) < Math.abs(o.d - c.d)) && !(G.mode === 'race' && !G.br && same(G, c) && Math.abs(G.s - c.s) < long(c) + .5 && Math.abs(G.d - y) < wide(c) + .15 && Math.abs(G.d - y) < Math.abs(G.d - c.d))) c.d = y; else c.lv = 0;
      c.spinV += (-16 * c.spin - 5.6 * c.spinV) * dt; c.spin += c.spinV * dt;
    } else {
      const road = e => course.curve({ s: e }); let gap = 1e3, lead = c.v;
      for (const o of cars) { if (o === c || o.dir > 0 || o.s >= c.s || o.lane !== c.lane) continue; const g = c.s - o.s - (o.L + c.L) / 2; if (g < gap) gap = g, lead = o.v; }
      c.ay = -road(c.s) * c.v * c.v; pedal(c, Math.min(cruising(c, slope(c.s)), bendSpeed(c, road)), gap, lead, dt);
    }
    const el = T.at(T.up, clamp(c.s, 0, T.length)) > 5, dl = el && T.deckL(clamp(c.s, 0, T.length)), d = c.dir > 0 ? c.d : dl ? dl[1] - .6 - c.d * .9 : -2.5 - c.d;
    c.g.visible = c.s > 0 && c.s < T.length - 5 && !(G.mode === 'menu' && c.dir > 0); if (!c.g.visible) continue;
    if (c.out && ex && c.s > ex.s0) ex.pos(c.s - ex.s0, c.d - ex.d0, P); else if (c.via) onDeck(T, c.s, d, P); else T.pos(c.s, d, P); if (c.out && G.br === ex && Math.abs(c.c - G.c) < (c.L + BL) / 2 && Math.abs(c.d - G.d) < (c.W + BW) / 2) { G.v = Math.min(G.v, Math.max(8, c.v - 3)); G.vd = (Math.sign(G.d - c.d) || -1) * 5; G.shake = .4; }
    c.g.position.set(P.x - O.x, P.y - O.y, P.z - O.z); c.g.rotation.set(Math.atan(c.via ? course.slope(c) : slope(c.s)) * c.dir, -P.h + (c.dir < 0 ? Math.PI : 0) + c.spin, 0, 'YXZ');
    if (c.dir > 0 && G.mode === 'race' && !G.br && same(G, c)) {
      const L = (c.L + (G.Lp ?? BL)) / 2, wd = (c.W + (G.Wp ?? BW)) / 2 - .15, dd = c.d - G.d;
      const [lo_, hi_] = course.bounds(G); part(G, c, dt, lo_, hi_);
      const push = G.acc ? 0 : shove(G, c, rel, dd, L, dt); if (push) c.s += push, c.d += (c.wreck ? 5 : 3) * (dd < 0 ? -1 : 1) * dt;
      if (!G.acc && Math.abs(rel) < L && Math.abs(dd) < wd && !(c.ghost > 0)) {
        const closing = Math.abs(G.v - c.v), kind = ram(G, c, rel, dd, wd, lo_, hi_, false); if (kind) { if (G.sim) G.real.rr += c.away * .3; G.hits++; c.cool = 2.5; burst('hit', clamp(.3 + closing / 30, .3, .9), .5, c.heavy ? 'truck' : 'car'); if (!c.wreck) c.spinV = -c.away * (c.heavy ? .3 : 1.2); G.shake = Math.max(G.shake, kind === 'rear' ? .9 : .4); if (kind === 'rear' && G.mode === 'race') { toast('碰撞', COUPE ? '' : '電池歸零'); G.ers = 0; } }
        c.seen = true;
      } else if (c.side = 0, !c.seen && rel < 0) { c.seen = true; const gap = Math.abs(dd) - wd; if (gap < 1.5 && G.v - c.v > 25) { G.near++; const add = gap < .6 ? .22 : .12; G.ers = Math.min(1, G.ers + add); burst('pass', .5, .35); if (gap < .6) toast('極限超車', COUPE ? '' : `電池 +${add * 100 | 0}%`, .7); } }
    }
  }
}
const slope = s => (T.roadY(Math.min(s + 12, T.length - 1)) - T.roadY(Math.max(s - 12, 0))) / 24;
const pilot = () => { // attract mode and tests
  if (X) return X.pilot();
  const turn = course.curve(G) * G.v * G.v * .28 / Math.max(3, Math.min(G.v * .4, 15 - G.v * .04)), fork = !G.via && G.s > SPLIT - 900 && G.s < SPLIT, up = (G.pick ?? (G.card ? 'via' : 'ground')) === 'via'; if (G.br) return clamp((G.br.d0 - G.d) * .4 - G.vd * .06 + turn, -1, 1);
  let best = 0, score = -1e9; const n = fork && !up ? 3 : lanesOf(T, G.s, G.via), seen = [...cars.filter(c => c.dir > 0 && c.g.visible), ...rivals.filter(r => r.on && !r.br)].filter(o => same(o, G));
  if (fork && up) best = 3.5 * LANE; else
  for (let l = G.via ? 0 : low(G.s + 60); l < n; l++) { const x = (l + .5) * LANE + T.ramp(G.s); let q = 700; for (const o of seen) { const e = o.c - G.c, L = long(o); const here = Math.abs(o.d - x) < 2.6, cross = Math.abs(o.d - G.d) >= wide(o) && o.d > Math.min(x, G.d) - 2 && o.d < Math.max(x, G.d) + 2; if (e < -L - 2) continue; if (e < L + 3 && cross) q = Math.min(q, -600); else if (here && e > 0) q = Math.min(q, e < L + 4 || o.v >= G.v ? (o.v < G.v ? e : 700) : e * clamp(45 / (G.v - o.v), 1, 4)); } q -= Math.abs(x - G.d) * 9; if (q > score) { score = q; best = x; } } return clamp((best - G.d) * .45 - G.vd * .05 + turn, -1, 1);
};
// Open-wheel figures: 800 kg, 750 kW, downforce that grows with speed squared (all in m/s and m/s2).
setWet(s => weather.gripAt?.(s) ?? weather.grip);
const TOP = COUPE ? TOPV : 105, DRAFT = .9, drafts = (o, others) => o.v > 45 && others.some(q => q !== o && !q.br && !o.br && q.c - o.c > 6 && q.c - o.c < 45 && Math.abs(q.d - o.d) < 1.2), DRAG = DRAGK, drive_ = powerAt, brake_ = (v, wet = weather.grip) => (G.sim || COUPE ? 1 : BODY.BRAKE) * wet * brakeMax(v), grip_ = v => latMax(v, G.sim);
let steer = 0, toastT = 0; const toast = (a, b = '', t = 1.4) => { const m = $('#msg'); m.classList.remove('hint'); m.textContent = a; const s = document.createElement('small'); s.textContent = b; m.append(s); m.classList.add('on'); toastT = t; };
G.say = toast;
const reverseStops = m => {
  if (G.br ? G.u - m < 1 : G.s - m < 60 || course.areas.some(a => G.s >= a.s1 && G.s - m < a.s1 + 1)) return true;
  return [...cars, ...rivals].some(o => { if (!same(o, G) || o.on === false || o.g && !o.g.visible) return false; const e = G.c - (o.c ?? course.of(o.s)); return e > 0 && e < long(o) + .2 + m && Math.abs(o.d - G.d) < wide(o) - .1; });
};
function reverse(dt, bot) {
  const fwd = key.gas || coarse && autogas && !key.brake;
  G.rv = fwd ? Math.max(0, G.rv - 14 * dt) : key.brake ? Math.min(REVERSE.top, G.rv + REVERSE.acc * dt) : Math.max(0, G.rv - 5 * dt);
  if (bot || G.mode !== 'race' || fwd && G.rv === 0) { G.rev = false; G.rv = 0; G.still = 0; return; }
  G.v = 0; G.ax = 0; G.ay = 0; G.boost = false; const inp = key.axis || (key.right ? 1 : 0) - (key.left ? 1 : 0); steer += (inp - steer) * (1 - Math.exp(-dt * (inp ? 7 : 11)));
  let m = G.rv * dt; if (m > 0 && reverseStops(m)) G.rv = 0, m = 0;
  G.vd = steer * G.rv * .45; G.d += G.vd * dt; course.move(G, -m); const [lo, hi] = course.bounds(G); if (G.d < lo || G.d > hi) G.d = clamp(G.d, lo, hi), G.vd = 0;
  G.t += dt;
}
function drive(dt) {
  const go = G.mode === 'race', bot = G.mode === 'menu' || G.mode === 'done' || G.auto, inp = bot ? pilot() : key.axis || (key.right ? 1 : 0) - (key.left ? 1 : 0);
  const lim = bot ? (X ? X.limit() : G.br ? G.br.speed(G.u + G.v * .12) * .96 : course.next(G.s)?.speed(G.s - course.next(G.s).s0) ?? 200) : 0, brake = bot ? G.v > lim + .5 : key.brake, gas = bot ? !brake : go && !key.brake && (key.gas || coarse && (autogas || tilting())), k = course.curve(G), sl = G.grade = grade(course, G), hill = pull(sl, G.v, X ? 1.5 : 1);
  G.gas = gas; G.inp = inp;
  if (G.acc) { accident.drive(dt, inp, gas, brake); if (go) { G.t += dt; if (G.c >= G.end) accident.reset(), finish(); } return; }
  G.throttle = gas && !brake ? !bot && key.thr || 1 : 0; if (G.ers <= 0) G.spent = true; else if (!key.boost && G.ers > .04) G.spent = false; G.boost = !COUPE && go && (key.boost || G.auto && G.ers > .5) && !G.spent && G.ers > 0 && G.v > 15 && !brake; if (G.boost) G.ers = Math.max(0, G.ers - dt / 7); else if (go) G.ers = Math.min(1, G.ers + dt / 90 + (brake ? dt / 14 : 0));
  G.still = go && !bot && brake && G.v < .3 ? (G.still || 0) + dt : 0; if (G.still > REVERSE.hold && !(G.sim && Math.abs(G.real.psi) > .6)) G.rev = true;
  const chas = (!!COUPE || !!G.sim) && !bot && go, sim = !chas && G.sim && go, body = G.phys = !sim && !bot && go; GRIP.sim = !!G.sim; GRIP.wet = G.br ? wetAt(G.s) : weather.grip; if (X && T.sim !== GRIP.sim) T.speeds(GRIP.sim);
  const worn = sim || chas && !COUPE;
  if (worn && G.br && !G.br.kind && G.v < 2) { G.real.fit += dt; if (G.real.fit > .6 && G.tyre.w > .001) { G.tyre = tyres(); toast('換上新胎', '胎溫要重新跑熱', 1.8); } } else if (worn) G.real.fit = 0;
  if (G.rev) { if (sim || body) G.real.psi = G.real.rr = 0, G.Lp = BL, G.Wp = BW; return reverse(dt, bot); }
  const slid = driftState(dt, G, course, inp, brake && (!key.brk || key.brk > .5), go && !bot && !sim && (!!COUPE || !G.sim)); if (slid) { const add = Math.min(.2, slid * .08); G.ers = Math.min(1, G.ers + add); toast('甩尾', COUPE ? '' : `電池 +${add * 100 | 0}%`, .9); }
  const near = G.corner = corner(G, T, course, weather.gripAt), held = aid && !sim && (!!COUPE || !G.sim) && !bot && go && G.v > near.lim - .5;
  let along;
  if (sim) {
  steer = tilting() || gamepad.active || key.axis ? steer + clamp(inp - steer, -30 * dt, 30 * dt) : steerReal(steer, inp, G.v, dt);
  const R = G.real, tow = !X && drafts(G, rivals.filter(r => r.on && same(r, G))) ? DRAFT : 1;
  along = realDrive(G, dt, { brake, gas, input: steer, k, rail: G.rail > 0, boost: G.boost, slope: hill, drag: DRAG * tow, vmax: G.mode === 'menu' ? 62 : 200, limit: X ? 200 : TOP, auth: AUTH, drift: DRIFT, hands: coarse && !gamepad.active ? .8 : 1, grip: grip_, coast: q => { const rest = DRAG * tow * q * q + hill; return -idle(-coast(q) - rest, sl) - rest; }, stop: q => brake_(q) * (!bot && key.brk || 1), power: q => drive_(q, G.boost) * G.crashFx.power * (!bot && key.thr || 1) });
  G.Lp = Math.abs(Math.cos(R.psi)) * BL + Math.abs(Math.sin(R.psi)) * BW; G.Wp = Math.abs(Math.cos(R.psi)) * BW + Math.abs(Math.sin(R.psi)) * BL;
  } else if (body) {
  if (held) G.boost = false;
  const R = G.real, tow = !X && drafts(G, rivals.filter(r => r.on && same(r, G))) ? DRAFT : 1, thumb = touched && !tilting() && !gamepad.active && !key.axis, v = G.v;
  along = (chas ? chassis : bodyDrive)(G, dt, { sim: !!G.sim, tc: aids.tc, abs: aids.abs, thr: !bot && key.thr || 1, brk: !bot && key.brk || 1, wet: GRIP.wet, boost: G.boost, tyre: COUPE ? 1 : tyreGrip(G.tyre), limp: COUPE ? 1 : G.crashFx.power, hand: G.drift.on, ahead: (() => { const sg = Math.sign(inp || G.real.s || 0); let q = k * sg; for (const e of [.12, .25, .4]) q = Math.max(q, sg * course.curve(G.br ? { br: G.br, u: Math.min(G.u + v * e, G.br.L), s: G.s, d: G.d } : { s: Math.min(G.s + v * e, T.length - 1), d: G.d, via: G.via })); return q * sg; })(), brake: brake || held && v > near.lim + 1, gas: gas && !held, input: inp, k, device: tilting() || gamepad.active || key.axis ? 'analog' : thumb ? 'touch' : 'key', hold: !G.drift.on ? null : brake && BODY.SLIDE ? Math.min(driftSpeed(G, course, T), -brake_(v) * BODY.SLIDE) : driftSpeed(G, course, T), tx: T.lineD && !G.br ? T.lineD(G.s + v * .25) + G.drift.dir * .4 : G.d, slope: hill, drag: DRAG * tow, vmax: 200, limit: X ? 200 : TOP, coast: q => { const rest = DRAG * tow * q * q + hill; return -idle(-coast(q) - rest, sl) - rest; }, stop: q => brake_(q) * (key.brk || 1), power: q => drive_(q, G.boost) * G.crashFx.power * (key.thr || 1) });
  steer = R.s;
  G.Lp = Math.abs(Math.cos(R.psi)) * BL + Math.abs(Math.sin(R.psi)) * BW; G.Wp = Math.abs(Math.cos(R.psi)) * BW + Math.abs(Math.sin(R.psi)) * BL;
  } else {
  const v = G.v, cap = G.mode === 'menu' ? 62 : G.mode === 'done' ? 40 : 200;
  let ax = -DRAG * v * v * (!X && go && drafts(G, rivals.filter(r => r.on && same(r, G))) ? DRAFT : 1) - hill - Math.abs(G.ay) * .02; if (brake) ax -= brake_(v); else if (gas && v < cap) ax += drive_(v, G.boost); else ax = idle(ax - (v > 1 ? coast(v) : 0), sl);
  G.v = clamp(v + ax * dt, 0, X ? 200 : TOP); G.ax += ((G.v > 0 ? ax : 0) - G.ax) * (1 - Math.exp(-dt * 8));
  steer += (inp - steer) * (1 - Math.exp(-dt * (inp ? X ? 12 : 8 : X ? 16 : 11)));
  const full = X ? Math.min(v * .65, 17 - v * .07) : Math.min(v * AUTH, 15 - v * .04), room = grip_(v), ay = clamp((steer * full - k * v * v * DRIFT - G.vd) * 7, -room, room);
  G.ay += (ay + k * v * v - G.ay) * (1 - Math.exp(-dt * 8)); G.vd += ay * dt; G.d += G.vd * dt;
  along = Math.sqrt(Math.max(0, G.v * G.v - G.vd * G.vd)) * dt;
  }
  if (chas && G.sim && !COUPE) tyreStep(G.tyre, dt, G.v, Math.min(1, Math.abs(G.ay) / grip_(G.v)), Math.max(G.real.slide, G.real.front * .3));
  if (chas && G.real.spin) { G.still = 0; G.rev = false; if (G.real.spin < .05) toast('打滑', '車停下來後再出發', 1.8); }
  if (chas && G.real.spinDone) { const [a_, b_] = course.bounds(G); G.d = clamp(G.br ? G.br.d0 : X ? a_ + (b_ - a_) * .73 : (Math.floor(G.d / LANE) + .5) * LANE, a_ + .9, b_ - .9); G.real = realState(); G.v = 0; G.vd = 0; G.ax = 0; G.ay = 0; G.rail = 0; G.use = 0; G.Lp = BL; G.Wp = BW; G.immune = G.t + ACC.immune; G.clear = G.t + ACC.clear; }
  const was = G.br; course.move(G, along); if (go && was !== G.br) toast(G.br ? G.br.kind ? '下交流道' : `${G.br.name}休息站` : was.kind === 'on' ? '加速車道' : was.kind ? '併入主線' : '回到主線', G.br ? G.br.kind ? '終點在匝道上，注意煞車牌' : '跟著箭頭跑，注意煞車牌' : was.kind === 'on' && !bot ? '主線在左邊，自己切進去' : `目前第 ${rank()} 名`, 1.8); if (worn && !was && G.br && !G.br.kind) toast(`${G.br.name}休息站`, '停下來可以換新胎', 1.8);
  if (!bot && G.br?.kind === 'on' && inp >= 0 && G.u > G.br.L - 170) { const min = G.br.d0 - lerp(5.2, .6, smooth(G.br.L - 170, G.br.L - 40, G.u)); if (G.d < min) { G.d = min; G.vd = Math.max(0, G.vd); if (sim || body) { if (G.real.psi < .02) G.real.psi = Math.min(.02, G.real.psi + 4 * dt); if (G.real.rr < k * G.v) G.real.rr = k * G.v; } } }
  if (G.br && Math.abs(G.d - G.br.d0) > 4.9) { G.v *= Math.exp(-dt * .35); G.shake = Math.max(G.shake, .1); } const wide_ = (sim || body) && G.v > 20 ? Math.max(0, G.Wp - BW) / 2 : 0, [lo0, hi0] = course.bounds(G), lo = lo0 + wide_, hi = hi0 - wide_; if ((sim || body) && !G.real.spin && (G.d < lo || G.d > hi)) { const away = G.d < lo ? 1 : -1; if (sim) { if (G.real.psi * away < .05) G.real.psi = away * .05; G.real.rr = k * G.v; } else if (!(chas && G.sim && Math.abs(G.real.psi) > 1)) { const turn = (chas ? 11 : 4) * dt; if (G.real.psi * away < .02) G.real.psi += clamp(away * .02 - G.real.psi, -turn, turn); if ((G.real.rr - k * G.v) * away < 0) G.real.rr = k * G.v; } } G.rail = Math.max(0, (G.rail || 0) - dt); if (G.d < lo || G.d > hi) { const fast_ = Math.abs(G.vd) * 3.6, v_ = G.v, side_ = G.d < lo ? -1 : 1, imp = rail(G, dt, lo, hi, k, inp); if (imp >= 0) G.crashFx.wall(fast_, v_, side_); if (body) { G.d += G.d <= lo ? .12 : -.12; if (gas && G.v < 16 && Math.abs(G.real.psi) > .12 && !(chas && G.sim && Math.abs(G.real.psi) > 1)) G.real.psi -= Math.sign(G.real.psi) * Math.min(Math.abs(G.real.psi) - .1, 2.6 * dt), G.vd *= .5; } G.shake = Math.max(G.shake, .12); if (imp > 1.2) { G.shake = Math.max(G.shake, .35); burst('hit', .35, .25, G.br || course.lo(G.s) > T.lo(G.s) + .3 && G.d < course.lo(G.s) + .3 ? 'cone' : 'rail'); } }
  if (G.mode === 'done') G.over += dt; if (go) { G.t += dt; if (G.c >= G.end) finish(); else { if (G.full) { const i = STAGES.findIndex(q => G.s < q[1]); if (i > G.stage) { G.stage = i; if (G.sim && !course.areas.length) G.tyre = tyres(); G.cp = 0; toast(STAGES[i][2], `第 ${i + 1} 段，已存檔 ${fmt(G.t)}`, 2.5); } } if (!G.quick && !G.tour && !G.br && !G.acc && G.c - G.c0 >= G.cp && G.end - G.c > 3000) save(); } }
}
const SP = 90, sg = new THREE.BufferGeometry(), sa = new Float32Array(SP * 6), sparks = Array.from({ length: SP }, () => ({ l: 0 })); sg.setAttribute('position', new THREE.BufferAttribute(sa, 3)); const sm = new THREE.LineSegments(sg, new THREE.LineBasicMaterial({ color: new THREE.Color(6, 2.6, .7), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false })); sm.frustumCulled = false; scene.add(sm); let si = 0;
const emit = (s, d, v, n, via = G.via && Math.abs(s - G.s) < 8) => { while (n-- > 0) Object.assign(sparks[si = (si + 1) % SP], { via, l: .25 + Math.random() * .4, s: s - 2.3, d: d + (Math.random() - .5) * .9, h: .06, v: v * (.55 + Math.random() * .3), x: (Math.random() - .5) * 5, y: 1 + Math.random() * 3.4 }); };
const sparkle = dt => { const f = dt * 60; if (G.mode === 'race') { if (!G.br && G.v > 80 && Math.random() < (G.boost ? .5 : .08) * f) emit(G.s, G.d, G.v, 3); for (const r of rivals) if (r.on && !r.br && r.v > 82 && r.s > G.s && r.s - G.s < 90 && Math.random() < .16 * f) emit(r.s, r.d, r.v, 4, r.via); }
  sparks.forEach((p, i) => { p.l -= dt; if (p.l <= 0) { sa.fill(0, i * 6, i * 6 + 6); return; } p.s += p.v * dt; p.d += p.x * dt; p.y -= 9.8 * dt; p.h = Math.max(.03, p.h + p.y * dt); if (p.h <= .03) p.y = Math.abs(p.y) * .4; for (const [o, b] of [[0, 0], [3, .5]]) { if (p.via) onDeck(T, p.s - b, p.d, P); else T.pos(p.s - b, p.d, P); sa[i * 6 + o] = P.x - O.x; sa[i * 6 + o + 1] = P.y - O.y + p.h; sa[i * 6 + o + 2] = P.z - O.z; } }); sg.attributes.position.needsUpdate = true; };
G.pilot = pilot;
document.body.classList.toggle('coupe', !!COUPE); const GEARS = CAR.gears; let gear = 1, wheel = 0, cd = 0;
let mirrored = [];
const helmetHide = h => { racer.helmet.visible = !h; }, TQ = new THREE.Quaternion(), TE = new THREE.Euler();
function view(dt, time) { viewCar(dt, time); cam.updateMatrixWorld(); if (G.mode !== 'menu') table.tags(G, cam, innerWidth, innerHeight); }
G.O = O;
const lens = () => Math.min(74, Math.atan(.385 / cam.aspect) * 360 / Math.PI);
const keepCar = (l, h) => { const cx = cam.position.x, cz = cam.position.z, x = l.x - O.x - cx, z = l.z - O.z - cz, a = Math.atan2(-cz, -cx), turn = Math.atan2(z, x) - a, skew = Math.atan2(-Math.cos(h), Math.sin(h)) - a, half = Math.max(cam.aspect > 1 ? 6.5 : 2.9, 2.8 * Math.abs(Math.sin(skew)) + Math.abs(Math.cos(skew)) + 1.6), max = Math.max(.02, Math.atan(Math.tan(cam.fov * Math.PI / 360) * cam.aspect) - Math.atan(half / Math.hypot(cx, cz))), t = a + max * Math.tanh(Math.atan2(Math.sin(turn), Math.cos(turn)) / max), r = Math.hypot(x, z); l.x = O.x + cx + Math.cos(t) * r; l.z = O.z + cz + Math.sin(t) * r; };
const TALL = G.tall = [.1, 1.35, -.16]; const LOW = G.low = [.1, 1.32, -.085]; const NOSE = G.nose = { ahead: 1.38, tall: 1.68, up: 1.05, horizon: .42 };
const feel = G.feel = makeFeel(G, T, EAST ? ROUTE : '', calm, () => coarse || innerHeight < 500);
const camSlope = makeSlopeCam(), camPitch = (road, dt) => slopePitch(camSlope, road, dt);
function cliffView(dt, time) {
  const q = cliff.view(dt, O, time); if (!q) return false; racer.view?.(!racer.helmet.visible);
  racer.flame.visible = false; sky.dome.position.copy(cam.position); sky.mt.position.set(cam.position.x, 0, cam.position.z);
  if (snd && !(asleep && !nap)) { snd.eg.gain.setTargetAtTime(q.gain, ac.currentTime, .05); snd.car.update({ on: true, rpm: q.rpm, gear: 4, speed: q.speed, boost: false, throttle: q.rpm ? 1 : 0, cover: null, gorge: false, rivals: [] }); }
  return true;
}
function viewCar(dt, time) {
  course.pose(G, 0, G.d, O); if (G.cliff && cliffView(dt, time)) return; const R = racer.root, yaw = G.acc ? -G.acc.psi : G.rev ? -Math.atan2(G.vd, Math.max(G.rv, 12)) * 1.25 : (G.sim || G.phys) && G.mode !== 'menu' && G.mode !== 'done' ? G.real.psi : Math.atan2(G.vd, Math.max(G.v, 12)) * 1.25 * (1 - .3 * G.slip) + G.drift.dir * G.drift.amt * .55, sl = Math.atan(course.slope(G)), bend = course.curve(G); R.position.set(0, .02, 0); G.roll = lerp(G.roll || 0, G.phys ? clamp(G.ay * .0007, -.035, .035) : 0, 1 - Math.exp(-dt * 8)); G.dive = lerp(G.dive || 0, G.phys ? clamp(G.ax * .0005, -.022, .012) : 0, 1 - Math.exp(-dt * 8)); R.rotation.set(sl + G.dive, -O.h - yaw, G.roll, 'YXZ'); crash.pose(R);
  wheel += (G.rev ? -G.rv : G.v) * dt / .36; racer.wheels.forEach(w => { w.m.rotation.x = -wheel; if (w.front) w.piv.rotation.y = G.phys ? -clamp(G.real.delta * 2.2 + Math.sign(steer) * Math.abs(steer) * .08 - G.drift.dir * G.drift.amt * .3, -.42, .42) : -(steer - G.drift.dir * G.drift.amt * 1.8) * .16 * (1 + .6 * (G.slip || 0)) - bend * 3.4; }); racer.flame.visible = !!G.boost; racer.flame.scale.set(1, 1, .45 + Math.random() * .5); racer.rain.visible = G.boost ? (time * 8 % 1) > .5 : sky.night > .25 || !!key.brake;
  mirrored = rivals.filter(r => r.on && r.car.root.visible && G.c - r.c > 3 && G.c - r.c < 70).sort((a, b) => b.c - a.c).slice(0, 2).map(r => [r.d - G.d, G.c - r.c, r.car.color]); mirrored.tunnel = !G.br && !!T.inTunnel?.(Math.max(0, G.s - 25));
  racer.animate({ dt, v: G.v, wet: (weather.rainAt?.(G.s) ?? 0) > .2, ax: G.ax, ay: G.ay, steer: helmAt(time, dt), brake: G.mode === 'race' && G.ax < -8, boost: !!G.boost, sky, behind: mirrored }); if (COUPE) { const q = G.phys && !(calm && G.cam === 0) ? G.real : null; racer.body.rotation.set((q?.qx ?? 0) * .0024, 0, (q?.qy ?? 0) * .0032); }
  G.lift = G.mode === 'count' ? 1 : Math.max(0, (G.lift || 0) - dt * .8); const f = clamp(G.v / 100, 0, 1.1), menu = G.mode === 'menu', cm = G.mode === 'crash' ? 3 : G.cam, portrait = innerHeight > innerWidth, small = !portrait && innerHeight < 500; let back = 5.4 + clamp(G.ax * .035, -1.1, .5), up = 1.38, look = 10, side = G.d + .07 * (course.mid(G) - G.d), tilt = .75, on = 0;
  if (menu) { const a = time * .13; back = Math.cos(a) * 5.2 - 1; side = G.d + Math.sin(a) * 4.2; up = 1.7 + Math.sin(a * .7) * .45; const wide = innerHeight > innerWidth ? 1.9 : 1.3; back *= wide; side += Math.sin(a) * (wide - 1) * 4; side = clamp(side, course.bounds(G)[0] + .6, course.bounds(G)[1] + .4); up += Math.sqrt(Math.max(0, (4.4 * wide) ** 2 - back * back - (side - G.d) ** 2)) * .55; } else if (cm === 0) on = racer.view ? [CAR.eye.z, CAR.eye.y, -.042, CAR.eye.x] : portrait ? [TALL[0], TALL[1], TALL[2]] : small ? [LOW[0], LOW[1], LOW[2]] : [.5, 1.2, -.315 + .17 * smooth(0, 1, G.lift)]; else if (cm === 2) on = racer.view ? [-.66, 1.08, -.085] : [.13, .8, -.045]; else if (cm === 3) { back = 9.5; up = 3.4; tilt = .7; }
  const nose = !menu && cm === 4, slim = !menu && !on && !nose && innerHeight > innerWidth; document.body.classList.toggle('nose', nose); document.body.classList.toggle('rev', !!G.rev); if (slim) { const b = cm === 3 ? 11.6 : 9; up *= b / back; back = b; }
  racer.root.visible = true; if (X) G.seaUp = lerp(G.seaUp || 0, X.seaOpen(world), dt ? 1 - Math.exp(-dt * 1.5) : 1); if (!menu && !on) up += .4 * (G.seaUp || 0); if (!menu && !on && !nose) { const bk = G.br ? back : Math.min(back, G.s - 1), [a, b] = course.bounds(G.br ? { br: G.br, u: G.u - bk, s: G.s - bk } : { s: G.s - bk, via: G.via }); side = clamp(side, a + .15, Math.max(a + .15, b - .15)); } const p = course.pose(G, G.br ? -back : -Math.min(back, G.s - 1), side, {}); cam.position.set(p.x - O.x, p.y - O.y + up, p.z - O.z); G.shake *= Math.exp(-dt * 4); const q = still_ * (G.shake * .35 + f ** 4 * .012 + (G.boost ? .012 : 0)); const nx = .3 * Math.sin(time * 29) + .2 * Math.sin(time * 47 + 1.3), ny = .3 * Math.sin(time * 37 + 2.1) + .2 * Math.sin(time * 53 + .4); cam.position.x += nx * q * .6; cam.position.y += ny * q * .6;
  if (G.cam === 3 && !menu) { const m = back / Math.max(.5, Math.hypot(cam.position.x, cam.position.z)); if (m > 1) { const e = course.pose(G, G.br ? -back * Math.min(m * m, 1.9) : -Math.min(back * Math.min(m * m, 1.9), G.s - 1), side, {}); cam.position.set(e.x - O.x, e.y - O.y + up, e.z - O.z); } }
  if (racer.view) racer.view(cm === 0 && !menu); else helmetHide((G.cam === 2 || nose || G.cam === 0 && (portrait || small) && !racer.view) && !menu);
  if (on) { const y = O.h + yaw * (G.phys ? 1 : .8), bump = still_ * Math.sin(time * 71) * Math.sin(time * 43) * f * f * .006; cam.position.set(-Math.sin(y) * on[0] + nx * q * .18, on[1] + bump + ny * q * .18, Math.cos(y) * on[0]); cam.rotation.set(sl + on[2] + bump * .5 + G.ax * .0007, -y - clamp(bend * 14, -.32, .32), -G.ay * .0011, 'YXZ');
    if (G.cam === 0) { const buzz = still_ * (Math.sin(time * 233) + Math.sin(time * 317 + 1.7)) * .5 * f * f; R.updateMatrixWorld(); const hd = COUPE && G.phys && !calm ? G.real : null; cam.position.set((on[3] ?? 0) + (hd ? clamp(-hd.qy * .0025, -.025, .025) : 0), on[1] + buzz * .0022 + bump * .3 + (hd ? bumpAt(hd.odo) * .004 * Math.min(1, G.v / 25) : 0), on[0] + (hd ? clamp(hd.qx * .003, -.03, .03) : 0)).applyMatrix4(racer.body.matrixWorld); racer.body.getWorldQuaternion(cam.quaternion).multiply(TQ.setFromEuler(TE.set(on[2] + buzz * .0011, -(G.peek = lerp(G.peek || 0, clamp(bend * 6, -.11, .11) * (G.auto || G.mode === 'done' ? 1 : Math.min(1, Math.abs(steer) * 1.5)), 1 - Math.exp(-dt * 3))), -clamp(G.ay * .0007, -.025, .025) + buzz * .0007, 'YXZ'))); if (hd) cam.rotateZ(clamp(-hd.qy * .0015, -.018, .018)), cam.rotateX(clamp(-hd.qx * .001, -.012, .012)); } }
  else if (menu) cam.lookAt(0, innerHeight > innerWidth ? .1 : -.25, 0); else { const l = X ? X.aim(side) : course.pose(G, look, side, {}); if (G.cam === 3 || slim) keepCar(l, O.h + yaw); cam.lookAt(l.x - O.x, l.y - O.y + tilt + .3 * (G.seaUp || 0), l.z - O.z); cam.rotateZ(-steer * .012); }
  const tall = innerHeight > innerWidth ? 12 : 0; cam.fov = lerp(cam.fov, menu ? 48 : (nose ? innerHeight > innerWidth ? Math.min(80, Math.atan(.45 / cam.aspect) * 360 / Math.PI) + f * 3 : 56 + f * 7 : G.cam === 0 && on ? (racer.view ? 55 : 52) + tall + f * (innerHeight < 500 || tall ? 6 : 8) : on ? 64 + tall + f * 9 : slim ? lens() + f * 3 : 56 + f * 9) + (G.boost ? slim || nose ? 4 : 8 : 0), 1 - Math.exp(-dt * (G.boost ? 9 : 4)));
  const pitch = camPitch(sl, dt); if (G.cam !== 4 && !menu) cam.rotateX(pitch - sl);
  if (nose) { const h = O.h + yaw, j = q * .06, ahead = innerHeight > innerWidth ? NOSE.tall + Math.max(0, .56 - cam.aspect) : NOSE.ahead; G.peek = lerp(G.peek || 0, clamp(bend * 9, -.16, .16) * (G.auto || menu ? 1 : Math.min(1, Math.abs(steer) * 1.5)), 1 - Math.exp(-dt * 3)); cam.position.set(Math.sin(h) * ahead + (Math.random() - .5) * j, NOSE.up + Math.sin(pitch) * ahead + (Math.random() - .5) * j, -Math.cos(h) * ahead); cam.rotation.set(pitch - Math.atan((1 - 2 * NOSE.horizon) * Math.tan(cam.fov * Math.PI / 360)), -(O.h + yaw * .8 - G.drift.dir * G.drift.amt * .25 + G.peek), 0, 'YXZ'); }
  if (!menu) { const at = e => course.slope(G.br ? { br: G.br, u: G.u + e, s: G.s + e, d: G.d } : { s: G.s + e, d: G.d }); cam.position.y -= slopeLift(camSlope, dt, at(8), at(-8), G.v); }
  if (!menu) { const joint = feel.update(dt, time, cam); if (joint && snd && !(asleep && !nap)) snd.car.joint(joint); }
  const rush = !!G.boost && G.mode === 'race'; $('#rush').classList.toggle('on', rush); $('#rush').classList.toggle('lite', lite()); if (rush && !wasBoost && ac && ac.currentTime > (snd?.rushT || 0)) { burst('pass', .22, .5); if (snd) snd.rushT = ac.currentTime + 1.5; } wasBoost = rush; cam.updateProjectionMatrix(); sky.dome.position.copy(cam.position); sky.mt.position.set(cam.position.x, 0, cam.position.z);
  { const v = G.v; G.v = Math.min(v, GEARS[GEARS.length - 1] - .1); const eg = engine(G, dt, GEARS, G.gas); G.v = v; gear = eg.gear; G.rpm = eg.rpm; if ((COUPE || G.sim) && G.phys && G.real.gear) gear = G.real.gear, G.rpm = Math.max(.3, G.real.rpm); }
  racer.dash(G.rev ? 'R' : gear, Math.round((G.rev ? G.rv : G.v) * 3.6), G.rpm, mirrored, sky);
  if (snd && !(asleep && !nap)) { const t = ac.currentTime, on = G.mode === 'race' || G.mode === 'count', tun = T.inShed?.(G.s) || T.inTunnel?.(G.s), rock = !!T.gorge?.(G.s), hill = on ? clamp(course.slope(G), -.1, .1) : 0;
    snd.eg.gain.setTargetAtTime(on ? G.mode === 'count' ? .55 : (1 + Math.max(0, hill) * 1.5) * (fx.duck > t ? .5 : 1) : 0, t, .08);
    snd.car.update({ on, rpm: clamp(G.rpm * (1 - hill * .7), 0, 1), gear, speed: G.rev ? G.rv : G.v, boost: !!G.boost, throttle: G.mode === 'count' ? .25 : G.throttle || 0, cover: !tun || G.br ? null : T.inShed?.(G.s) || rock ? 'gallery' : 'tunnel', surface: G.surface, gorge: rock, rivals: rivalsOn ? rivals.map((r, id) => ({ id, on: r.on, ahead: X ? r.s - G.s : r.c - G.c, side: r.d - G.d, closing: r.v - G.v, speed: r.v })).filter(r => r.on) : [] });
    snd.sea?.g.gain.setTargetAtTime(on && T.coast(G.s).dist < 250 && !T.inTunnel(G.s) ? .07 + .05 * Math.sin(t * .7) * Math.sin(t * .23) : 0, t, .8); }
}
// HUD
const el = { t: $('#time b'), ts: $('#time span'), nx: $('#next span'), nk: $('#next i'), sp: $('#speed b'), ge: $('#gear'), rp: $('#rpm u'), er: $('#ers u') };
{ const pts = []; for (let i = 0; i < T.n; i += 60) pts.push([T.x[i], T.z[i]]); G.path = pts; }
const driftTip = () => { const c = G.corner, q = c?.turn; if (G.mode !== 'race' || G.auto || G.sim || G.br?.kind || !X && course.exit && course.exit.s0 - G.s < 2100 || !q || q.x > 220 || Math.abs(q.k) < 1 / 60 || G.v < 19.4 || c.state > 1 || toastT > 0 || store.get('drifthint2', false)) return; toast('', '轉彎時快點兩下煞車，可以甩尾', 3.5); $('#msg').classList.add('hint'); store.set('drifthint2', true); };
let hudT = 0, lastAt = -1, passAt = -9; function hud(dt) {
  if (toastT > 0 && (toastT -= dt) <= 0) $('#msg').classList.remove('on'); driftTip(); if ((hudT -= dt) > 0) return; hudT = .06;
  $('#sound').hidden = !(vol && (G.mode === 'race' || G.mode === 'count') && performance.now() - G.began > 1000 && ac?.state !== 'running'); table.board(); table.radar(G); const c = G.corner, q = c?.turn, warn = q && q.v < 83 && G.mode === 'race' && (c.state || q.x < 350); $('#corner').hidden = !warn; if (warn) { $('#corner').className = ['', 'amber', 'red'][c.state]; $('#corner').textContent = `${q.k > 0 ? '↱' : '↰'} ${Math.round(q.v * .72) * 5} km/h　${Math.round(q.x / 10) * 10} m${c.state === 2 ? '　煞車' : ''}`; } { const g = course.slope(G), txt = Math.abs(g) > .03 && G.mode === 'race' ? `${g > 0 ? '↗' : '↘'} ${Math.round(Math.abs(g) * 100)}%` : '', gr = $('#grade'); if (gr.textContent !== txt) gr.textContent = txt; } el.t.textContent = fmt(G.t); spot(); { const ph = isPhone(), o = ph && rivalsOn ? table.order() : null, i = o ? o.findIndex(q => q.me) : 0, q = o?.[i ? i - 1 : 1]; $('#rank').textContent = !rivalsOn ? '' : ph ? `${i + 1}/${o.length}` : `第 ${rank()} 名`; if (rivalsOn && G.mode === 'race' && G.t > 6) { const list = o ?? table.order(), at = list.findIndex(r => r.me); if (lastAt >= 0 && at !== lastAt && toastT <= 0 && G.t - passAt > 4) { const other = at < lastAt ? list[at + 1] : list[at - 1]; if (other) passAt = G.t, toast('', at < lastAt ? `超過 ${other.name}` : `${other.name} 超過你`, 1.3); } lastAt = at; } else lastAt = -1; $('#gap').textContent = q ? `${i ? '前車' : '領先'} ${dist(q.get().c - G.c)}` : ''; } el.ts.textContent = (G.br?.kind && G.br.street(G.u) ? G.br.raw.road?.[0] ?? '平面道路' : T.label?.(G.s)) ?? `國道 1 南下 ${T.realKm(G.s).toFixed(1)}K`; el.sp.textContent = Math.round((G.rev ? G.rv : G.v) * 3.6); el.ge.textContent = G.rev ? 'R' : gear + ' 檔'; el.rp.style.transform = `scaleX(${G.rpm})`; el.rp.style.background = G.rpm > .93 ? '#e4312b' : ''; el.er.style.transform = `scaleX(${G.ers})`;
  const area = course.next(G.s), rest = G.br && !G.br.kind, near = !G.br?.kind && area && area.s0 - G.s < 3000, out = G.br?.kind === 'off' || near && area.kind, side = near || rest || G.br?.kind; $('#next').classList.toggle('blue', !!(rest || near && !area.kind)); if (side) { const m = Math.max(0, out ? G.end - G.c : G.br ? G.br.L - G.u : area.s0 - G.s); el.nx.textContent = out ? `${STAGES[G.full ? STAGES.length - 1 : G.stage][3]}出口　終點` : G.br?.kind ? G.br.street(G.u) ? '前往國道 1 南下入口' : '入口匝道　併入主線' : G.br ? `${G.br.name}休息站　出口` : `${area.name}休息站賽道`; el.nk.textContent = m >= 1000 ? (m / 1000).toFixed(1) + ' km' : Math.round(m / 10) * 10 + ' m'; }
  const n = T.ic.find(q => q[0] > G.s + 20 && (!G.took || q[0] < SPLIT + 16 || q[0] > 43900 || /轉接道|端/.test(q[1]))); if (!side) { el.nx.textContent = n ? n[1] : T.endName ?? '高雄端'; el.nk.textContent = ((n ? n[0] : T.length) - G.s) / 1000 >= 1 ? (((n ? n[0] : T.length) - G.s) / 1000).toFixed(1) + ' km' : Math.round(((n ? n[0] : T.length) - G.s) / 10) * 10 + ' m'; }
  const hint = X ? null : entryHud(G, course, toast, flashers, clock); if (hint) el.nx.textContent = hint;
  const split = !X && !G.br && G.s > SPLIT - 2000 && G.s < SPLIT; if (split) { const m = SPLIT - G.s; el.nx.textContent = '右側車道 ↗ 五楊高架'; el.nk.textContent = m >= 1000 ? (m / 1000).toFixed(1) + ' km' : Math.round(m / 10) * 10 + ' m'; }
  $('#next').classList.toggle('far', !(G.br || (side ? (out ? G.end - G.c : area.s0 - G.s) : (n ? n[0] : T.length) - G.s) < 1000));
}
const mid = (h, p, b1, f1, b2, f2) => { $('#final').replaceChildren(); $('#mid h2').textContent = h; $('#mid p').textContent = p; $('#b1').textContent = b1; $('#b1').onclick = f1; $('#b2').textContent = b2 || ''; $('#b2').hidden = !b2; $('#b2').onclick = f2; $('#level0').hidden = true; $('#fb1').hidden = !fb.on || !['pause', 'done', 'crash'].includes(G.mode); $('#mid').hidden = false; $('#b1').focus(); };
$('#b3').onclick = () => menu();
const peek = k => () => { const c = document.body.classList; if (!isPhone()) return; c.toggle(k); c.remove(k === 'board' ? 'bigmap' : 'board'); hudT = 0; if (G.mode === 'pause') table.radar(G); }; $('#radar').onclick = peek('bigmap'); $('#rank').onclick = peek('board');
function begin(stage, full = false, res, tour, quick, via) {
  unWay(); G.card = !!via && !E; table.map.key = ''; rec?.reset();
  audio(!G.manual); release(); startTilt(); G.crashFx.reset(); thrown.reset(); G.from = null; if (X) STAGES.length && (stage = Math.min(stage, STAGES.length - 1)); G.tour = tour; G.quick = quick; Object.assign(G, { drift: makeDrift(), eng: makeEngine(), knock: 0, rev: false, rv: 0, still: 0, slip: 0, stage, full, start: tour ?? (res ? res.s : STAGES[stage][0]), t: res ? res.t : 0, v: 0, vd: 0, ax: 0, ay: 0, d: LANE * 1.5, ers: .6, shake: 0, near: 0, hits: 0, ft: 0, over: 0, rail: 0, held: 0, boost: false, mode: 'count', stun: 0 }); if (fresh) fresh = false, names(res?.n); beeped = 0; G.spent = false; wake(); G.began = performance.now(); document.activeElement?.blur(); document.body.classList.remove('board', 'bigmap'); toastT = 0; hudT = 0; lastAt = -1; passAt = -9; before.o = null; sparks.forEach(p => p.l = 0); rivals.forEach(r => Object.assign(r, { pv: 0, ax: 0, spin: 0 })); meter.start(); gov.rest(2); if (X) course.race(), X.start(stage), G.end = STAGES[full ? STAGES.length - 1 : stage][1], mid_(res, stage) && (G.s = res.s, G.d = T.axis(res.s) + 2.1, course.sync(G)); else { course.set(tour ? false : store.get('rest', true)); course.race(ramps.on[stage], ramps.off[full ? ramps.off.length - 1 : stage]); T.closed = full ? ramps.shut : null; Object.assign(G, tour ? { end: course.goal, br: null, u: 0, s: tour, d: LANE * 1.5 } : mid_(res, stage) ? { end: course.goal, br: null, u: 0, s: res.s, d: LANE * 1.5 } : { end: course.goal, br: ramps.on[stage], u: START_U, d: ramps.on[stage].d0 + GRID_E }); course.sync(G); }
  if (tour && X) G.s = tour, G.d = T.axis(tour) + 2.1, course.sync(G); steer = 0; gear = 1; cam.fov = 58; G.c0 = res?.c0 ?? (tour ? G.c : full ? course.of(STAGES[0][0]) : X || res ? course.of(STAGES[stage][0]) : G.c); lampLights(!X && (full || STAGES[stage][1] > T.length * .9)); if (G.card) setWay(true);
  if (quick) G.end = course.of(tour + quick);
  raceTime(store, res, retrying); retrying = false; rollWeather(); spawnJob = X ? X.resetting() : resetting(); if (G.manual) for (const _ of spawnJob); grid(); if (rivalsOn) for (const r of rivals) skill(r, level, !!X, rivals.indexOf(r), !!G.quick, X?.free); for (const r of rivals) Object.assign(r, { c0: r.corner, n0: r.nerve, tyre: tyres() }); G.sim = handle === 1; G.phys = false; G.use = 0; G.real = realState(); G.tyre = res?.w != null ? { t: 62, w: res.w } : tyres(); G.Lp = BL; G.Wp = BW; marks.clear(); $('#tyre').hidden = !G.sim; Object.assign(combo_, combo()); restore(res); world.reset(); course.pose(G, 0, G.d, O); const later = !G.manual; if (!later) world.update(G.s, O, true); $('#menu').hidden = $('#mid').hidden = true; $('#hud').hidden = false; $('#touch').classList.add('go'); cd = 4.6; $('#msg').classList.remove('on'); $('#lights small').textContent = `${STAGES[stage][2]} → ${STAGES[stage][3]}`; document.activeElement?.blur();
  G.seaUp = 0; G.warm = 0; if (later) warmUp(), window.__boot?.stage(G);
}
let warmJob = 0, primed = false, spawnJob = null; const pinned = new Set();
const prime = () => { const off = [], set = (o, k, v) => { if (o[k] !== v) off.push([o, k, o[k]]), o[k] = v; }; scene.traverse(o => { if (!o.isLight) set(o, 'visible', true), set(o, 'frustumCulled', false); }); renderer.setRenderTarget(rt); renderer.render(scene, cam); renderer.setRenderTarget(null); for (const [o, k, v] of off) o[k] = v; scene.traverse(o => { if (!o.userData.own) return; const p = renderer.properties.get(o.material).currentProgram; if (p && !pinned.has(p)) pinned.add(p), o.userData.own = false; }); };
async function warmUp() {
  const job = G.warm = ++warmJob, paint = () => new Promise(r => requestAnimationFrame(() => setTimeout(r))), dead = () => job !== G.warm || G.mode === 'menu';
  const breathe = () => new Promise(r => { const c = new MessageChannel(); c.port1.onmessage = () => { c.port1.close(); r(); }; c.port2.postMessage(0); });
  const sliced = async work => { let t = performance.now(); for (const _ of work) if (performance.now() - t > 30) { window.__boot?.creep(85); await breathe(); if (dead()) return false; t = performance.now(); } return true; };
  lights(); await paint();
  if (dead() || !await sliced(prepare(CAR.sound === 'i4' ? 'I4' : undefined))) return;
  wire(); if (G.mode === 'pause') ac?.suspend()?.catch(() => {}); else wake(); if (!await sliced(spawnJob)) return;
  if (!world.built) { if (!await sliced(world.warm(G.s, O))) return; world.update(G.s, O, true); }
  else for (let t = performance.now(); !dead();) { world.update(G.s, O, false); if (world.built(G.s)) break; if (performance.now() - t > 30) { window.__boot?.creep(60); await paint(); t = performance.now(); } }
  window.__boot?.at(60); await paint();
  if (dead()) return; view(0, clock); const seen = new Set();
  scene.traverse(o => { for (const m of [o.material ?? []].flat()) for (const t of [m.map, m.emissiveMap, m.normalMap, m.alphaMap]) if (t?.image && !t.isRenderTargetTexture) seen.add(t); });
  let t0 = performance.now(); for (const t of seen) { renderer.initTexture(t); if (performance.now() - t0 > 12) { window.__boot?.creep(85); await paint(); t0 = performance.now(); } }
  window.__boot?.at(88); await paint();
  if (coarse) { let n = performance.now(); for (const _ of stock()) if (performance.now() - n > 30) { await paint(); if (dead()) return; n = performance.now(); } }
  renderer.setRenderTarget(rt); const compiled = renderer.compileAsync(scene, cam); renderer.setRenderTarget(null);
  await Promise.race([compiled, new Promise(r => setTimeout(r, 3000))]);
  if (dead()) return; fx.update(0); draw(); await paint(); if (dead()) return; view(0, clock); prime(); draw();
  if (job === G.warm) G.warm = 0;
}
const lampLights = on => sky.pool.forEach(l => l.visible = on);
const life = G.life = makeWildlife({ scene, T, east: !!E, phone: coarse });
const trains = G.trains = makeTrains({ scene, T, world, east: !!E, phone: coarse, sound: () => snd && !asleep && { ac, bus: snd.bus } });
const sights = G.sights = E ? E.SIGHTS : listSights(T);
rec = recorder({ G, T, course, crash, sights, national: !E, params: () => ({ title: $('#routes a.on b')?.textContent ?? '', route: ROUTE || 'national', phone: isPhone(), menu: G.mode === 'menu', state: { pause: '暫停中', done: '完賽', crash: '撞毀', race: '比賽中', count: '起跑前' }[G.mode] ?? G.mode, cam: G.cam, view: VIEW_NAMES[G.cam], level, levelName: LEVELS[level], handling: handle, handlingName: HANDLING[handle] }) });
const tourOf = q => { const i = Math.max(0, STAGES.findIndex(([a, b]) => q.s >= a && q.s < b)), [a, b] = STAGES[i]; return [i, Math.round(clamp(q.s - 1500, Math.max(300, S0 + 30), b - 600))]; };
$('#see').onclick = () => { const list = $('#sightlist'); list.replaceChildren(...sights.map(q => { const [i, at] = tourOf(q), l = document.createElement('li'); for (const [t, v] of [['b', q.name], ['span', `${placeAt(T, q.s, '')} ${Math.round(T.realKm?.(q.s) ?? (q.s - S0) / 1000)}K${q.side === '前' ? '' : `，${q.side}側`}`], ['small', `${STAGES[i][2]} → ${STAGES[i][3]}${q.note ? '。' + q.note : ''}`], ['button', '從這裡出發']]) { const e = document.createElement(t); e.textContent = v; if (t === 'button') e.onclick = () => { $('#sights').hidden = true; begin(i, false, null, at); }; l.append(e); } return l; })); $('#sights').hidden = false; $('#sightback').focus(); };
$('#sightback').onclick = () => { $('#sights').hidden = true; };
const spot = () => { const race = (G.mode === 'race' || G.mode === 'count') && !G.br, q = race && sights.find(q => G.s > (q.from ?? q.s - 150) - Math.max(G.v, 30) * 4 && G.s < (q.from ?? q.s - 150) + 500), text = q ? q.side === '前' ? `${G.s < q.s ? '前方：' : ''}${q.name}` : `${q.side}側：${q.name}` : ''; if ($('#sight').textContent !== text) $('#sight').textContent = text; $('#sight').hidden = !q; document.body.classList.toggle('glance', !!(race && sights.some(q => q.side === '右' && G.s > (q.from ?? q.s - 400) - 200 && G.s < q.s))); };
G.begin = begin; const pause = () => { if (G.mode !== 'race' && G.mode !== 'count') return; release(); G.was = G.mode; G.mode = 'pause'; if (snd) { hold(); snd.eg.gain.value = 0; hiss(false); ac.suspend(); } mid('暫停', `${STAGES[G.stage][2]} → ${STAGES[G.stage][3]}\n${fmt(G.t)}`, '繼續', resume, '重新開始', () => begin(G.full ? 0 : G.stage, G.full, null, G.tour, G.quick, G.card)); $('#level0').hidden = !tilting(); };
const resume = () => { if (G.mode !== 'pause' || fb.open) return; release(); $('#mid').hidden = true; G.mode = G.was; gov.rest(); rouse(); };
$('#pause').onclick = () => { pause(); };
const smoke = new Smoke(scene); let over = 0;
const tyreNoise = G.tyreSynth = tyreSynth(); let pulsed = 0, helm = 0;
G.tyreSignals = () => tyreSignals(G, !!COUPE || !!G.sim, latMax, PEAK, weather.grip < .97 || (weather.rainAt?.(G.s) ?? 0) > .2);
function tyreFeel() {
  const q = G.tsig = G.tyreSignals(); tyreNoise.update(snd && !asleep && { ac, bus: snd.bus }, q);
  if (!q || performance.now() - pulsed < 250) return;
  const slip = Math.max(q.f, q.r), hard = Math.max(q.lock, q.rumble); if (hard < .2 && slip < .9) return;
  pulsed = performance.now(); const soft = slip < .9 ? 0 : .12 + .18 * smooth(.9, 1.2, slip);
  if (gamepad.active) gamepad.buzz(q.k * .5 * hard, q.k * Math.max(soft, .4 * hard), 70); else if (coarse && gamepad.rumbles) navigator.vibrate?.(Math.round(q.k * (hard >= .2 ? 40 : 16)));
}
const helmAt = (time, dt) => {
  if (!(G.phys || G.sim) || G.mode !== 'race') return helm = steer;
  const q = G.tsig, f = q?.f ?? 0, want = clamp((G.real.delta || 0) * 5, -1, 1);
  helm += (want - helm) * Math.min(1, dt * (Math.abs(want) < Math.abs(helm) ? 22 - 16 * smooth(.95, 1.15, f) : 30));
  return helm + (q ? Math.sin(time * 71) * .022 * q.k * smooth(1, 1.12, f) * (1 - smooth(1.7, 2.2, f)) : 0) + (COUPE ? bumpAt(G.real.odo ?? 0) * .006 * Math.min(1, G.v / 30) : 0);
};
const marks = new Marks(scene); let tick = 0, shownTyre = 0;
function realFeel(dt) {
  const R = G.real, on = G.mode === 'race' && !G.rev && G.v > 6, rear = on ? R.slide : 0, front = on ? R.front : 0, spin = on && R.spin ? 1 : 0, bad = Math.max(rear, front, spin);
  R.warn += (bad - R.warn) * (1 - Math.exp(-dt * 12)); G.demand = bad; G.slip = R.warn > .12 ? Math.min(1, .4 + R.warn * .6) : 0;
  tick++; const at = (x, side) => course.pose(G, x * Math.cos(R.psi) - side * Math.sin(R.psi), G.d + x * Math.sin(R.psi) + side * Math.cos(R.psi), {});
  for (const [i, side] of [[0, -.8], [1, .8]]) {
    const skid = rear > .3 || spin ? at(COUPE ? -1.35 : -1.7, side) : front > .5 ? at(COUPE ? 1.4 : 1.9, side) : null;
    if (!skid) { marks.lift(i); continue; }
    marks.add(i, skid); if ((!lite() || tick % 3 === 0) && (rear > .45 || spin || front > .7)) smoke.puff(skid);
  }
  smoke.update(dt, O); marks.update(O);
  if ((shownTyre -= dt) > 0) return; shownTyre = .15;
  const t = G.tyre.t, q = $('#tyre'), text = `${R.warn > .25 ? '打滑！' : ''}胎${t < 85 ? '冷' : t > 122 ? '過熱' : '溫正常'} 磨耗 ${Math.round(G.tyre.w * 100)}%`; if (q.textContent !== text) q.textContent = text; q.style.color = R.warn > .25 ? '#ffd23a' : t < 85 ? '#7fd0ff' : t > 122 ? '#ff7a45' : '#8dff9c';
}
function limitFeel(dt) {
  tyreFeel();
  if (G.sim && G.mode !== 'menu') return realFeel(dt);
  const racing = G.mode === 'race' && !G.rev && G.v > 15, want = racing ? G.use || 0 : 0;
  over = want > .8 ? over + dt : 0; G.demand = want; const grain = COUPE && G.phys && G.mode === 'race' ? Math.max(...G.real.sig ?? [0, 0]) : null; G.slip = grain === null ? Math.max(over > .08 ? smooth(.8, 1.1, want) : 0, G.mode === 'race' ? G.drift.amt : 0) : smooth(.62, 1.4, grain) * Math.min(1, G.v / 9);
  if (G.drift.amt || want > 1.02 && over > .15) for (const side of [-.8, .8]) smoke.puff(course.pose(G, -1.6, G.d + side, {}));
  smoke.update(dt, O);
}
const aids = { tc: store.get('tc', true) !== false, abs: store.get('abs', true) !== false }, showAids = () => { for (const [k, name] of [['tc', '循跡'], ['abs', 'ABS']]) { const b = $('#' + k); b.hidden = handle !== 1; b.textContent = b.ariaLabel = name + '：' + (aids[k] ? '開' : '關'); b.onclick = () => { aids[k] = !aids[k]; store.set(k, aids[k]); showAids(); }; } };
let handle = store.get('handle', 0) === 1 ? 1 : 0; const fullKey = () => CAR.prefix + FULL + (handle === 1 ? '.sim' : ''), showHandle = () => { $('#handle').textContent = '操控：' + HANDLING[handle]; showAids(); }; $('#handle').onclick = () => { handle = 1 - handle; store.set('handle', handle); showHandle(); menu(); }; showHandle();
const combo_ = combo(); G.combo = combo_; let level = clamp(store.get('level', isPhone() ? 0 : 1) | 0, 0, 2), draft = null;
const showLevel = () => { G.level = level; $('#level').textContent = '難度：' + LEVELS[level]; }; $('#level').onclick = () => { level = (level + 1) % 3; store.set('level', level); showLevel(); menu(); }; showLevel();
let beeped = 0; const tone = (f, len) => { if (!ac || !vol) return; const t = ac.currentTime, o = ac.createOscillator(), g = ac.createGain(); o.type = 'square'; o.frequency.value = f; g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.45, t + .008); g.gain.setValueAtTime(.45, t + len - .03); g.gain.exponentialRampToValueAtTime(.0001, t + len); o.connect(g).connect(snd.bus); o.start(t); o.stop(t + len + .01); };
const chime = n => { if (!ac || !vol) return; const t = ac.currentTime, o = ac.createOscillator(), g = ac.createGain(); o.type = 'triangle'; o.frequency.value = 440 * 1.122 ** Math.min(n * 2, 24); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.5, t + .02); g.gain.exponentialRampToValueAtTime(.0001, t + .28); o.connect(g).connect(snd.bus); o.start(t); o.stop(t + .3); };
const hiss = on => { if (!ac || !snd) return; if (!draft) { if (!on) return; const q = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(), b = ac.createBuffer(1, ac.sampleRate, ac.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; q.buffer = b; q.loop = true; f.type = 'bandpass'; f.frequency.value = 900; f.Q.value = .8; g.gain.value = 0; q.connect(f).connect(g).connect(snd.comp); q.start(); draft = g; } draft.gain.setTargetAtTime(on ? .3 : 0, ac.currentTime, .12); };
function thrill(dt) {
  const go = G.mode === 'race', tow = !X && go && !G.br && drafts(G, rivals.filter(r => r.on && same(r, G))); G.tow = tow;
  const step = go ? tally(combo_, G.t, G.near, G.hits, rivalsOn ? rank() : 0) : 0;
  if (step > 1) G.ers = Math.min(1, G.ers + .04 * Math.min(step - 1, 4)), chime(step);
  const text = go && combo_.n > 1 ? `連續 x${combo_.n}` : ''; if ($('#combo').textContent !== text) $('#combo').textContent = text;
  $('#wind').classList.toggle('on', !!tow); hiss(tow);
}
const nextRoute = () => { const all = [...$('#routes').children], a = all[(all.findIndex(q => q.classList.contains('on')) + 1) % all.length], name = a?.dataset.name || a?.querySelector('b,strong')?.textContent; return a?.href && name ? [`下一條：${name}`, () => { location.href = a.href; }] : ['', null]; };
const quickOf = () => { const q = QUICK[ROUTE ?? 'west'] ?? QUICK.west, i = Math.max(0, STAGES.findIndex(([a, b]) => q.s >= a && q.s < b)); return [i, q]; };
$('#quick').onclick = () => { const [i, q] = quickOf(); begin(i, false, null, q.s, q.len); };
const inside_ = (a, b) => course.areas.filter(q => q.s0 > a && q.s1 < b), key_ = k => CAR.prefix + (weather.wet(G.mode === 'race' || G.mode === 'done') ? 'wet.' : '') + (T.key ?? '') + (rivalsOn ? 'race.' : 'best.') + (EAST ? 'ic.' : 'g.') + (typeof k === 'number' ? 'r' + k : k) + (k !== 'quick' && k !== 'wy' && inside_(...(k === 'full' ? [0, T.length] : STAGES[k])).length ? '.rest' : '') + (traffic_ === 2 ? '' : '.d' + traffic_) + (rivalsOn && level !== 1 ? '.g' + level : '') + (handle ? '.sim' : '');
function finish() {
  awake(false);
  meter.finish(); release(); lull(); G.mode = 'done'; G.ft = G.t; const end = G.end, place = rivalsOn ? `第 ${rank()} 名，共 6 台\n` : '', behind = new Map(); { let v = 0; if (rivalsOn) for (const q of table.order()) if (!q.me && !q.get().ft) behind.set(q, v = Math.max(v, (end - q.get().c) / (X ? clamp(q.get().v, 25, 80) : clamp(q.get().v, 60, 95)))); }
  const final = rivalsOn ? table.order().map((q, i) => ({ i: i + 1, name: q.name, color: q.color, me: q.me, t: q.me ? fmt(G.t) : q.get().retired ? '退賽' : q.get().ft ? fmt(q.get().ft) : '+' + behind.get(q).toFixed(1) + ' 秒' })) : [], id = key_(G.quick ? 'quick' : G.full ? 'full' : G.wy ? 'wy' : G.stage), old = store.get(id + '.p2', null), rec = (!G.tour || G.quick) && (old == null || G.t < old); if (rec) store.set(id + '.p2', G.t);
  const scored = !G.full && (!G.tour || G.quick), most = G.quick ? 3 : Math.max(3, Math.round((G.end - G.c0) / 1e4)), got = earned(rivalsOn, rivalsOn && rank(), G.hits, combo_.best, !!X, most), sk = 'stars.' + key_(G.quick ? 'quick' : G.full ? 'full' : G.wy ? 'wy' : G.stage); if (scored) store.set(sk, store.get(sk, 0) | got); G.stars = scored ? got : null;
  const again = () => begin(G.stage, G.full, null, G.tour, G.quick, G.card); if (saved()) store.set(saveKey(G.full), null); $('#touch').classList.remove('go');
  const after = G.stage + 1, nx = !G.full && STAGES[after], [nt, nf] = nx ? [`下一段：${nx[2]} → ${nx[3]}`, () => begin(after)] : nextRoute(), won = rivalsOn && rank() <= 3 && !G.full; const show = (h, p, b1, f1, b2, f2) => won && b2 ? mid(h, p, b2, f2, b1, f1) : mid(h, p, b1, f1, b2, f2); show(rec ? '新紀錄' : '完賽', `${scored ? `${stars(got)}\n${terms(!!X, most).map((v, i) => (got >> i & 1 ? '✓ ' : '✗ ') + v).join('　')}\n` : ''}${place}${fmt(G.t)}${old != null && (!G.tour || G.quick) ? `\n${rec ? '原紀錄' : '最佳'} ${fmt(old)}` : ''}\n近距離超車 ${G.near} 次，碰撞 ${G.hits} 次，最高連續 x${combo_.best}`, '再來一次', () => G.full ? begin(0, true) : again(), nt, nf); $('#final').replaceChildren(...final.map(q => { const l = document.createElement('li'); l.className = q.me ? 'me' : q.t === '退賽' ? 'out' : ''; for (const [t, v] of [['b', q.i], ['i', ''], ['span', q.name], ['em', q.t]]) { const e = document.createElement(t); e.textContent = v; if (t === 'i') e.style.background = q.color; l.append(e); } return l; })); G.final = final;
}
const tiltHint = () => { if (!coarse || !landscape() || steerBy === 'tilt' || $('#menu').hidden || store.get('tilthint', false)) return; store.set('tilthint', true); $('#hint').hidden = false; }; addEventListener('resize', tiltHint);
function menu() {
  showTime(store.get('turn', 0));
  G.crashFx.reset(); thrown.reset();
  awake(false); $('#hint').hidden = true; setTimeout(tiltHint);
  showRivals(); showRest(); if (G.br) { G.s = G.br.s1 + 50; G.br = null; } if (course.ramps.length) { course.race(); T.closed = null; unWay(); world.reset(); } if (course.shut(G.s)) G.s = course.shut(G.s).s1 + 160;
  release(); if (!X) course.set(store.get('rest', true)); fresh = true; toastT = 0; $('#msg').classList.remove('on'); G.mode = 'menu'; G.sim = false; G.Lp = BL; G.Wp = BW; G.boost = false; marks.clear(); $('#tyre').hidden = true; G.rev = false; G.rv = 0; lull(); lampLights(!X && G.s > T.length * .9); if (G.s > S1 - Math.min(9000, SPAN / 2) || G.s < S0 + 700) { G.s = S0 + 700; } G.v = Math.max(G.v, 50); G.d = LANE * 1.5; course.sync(G); X ? X.reset() : reset(); $('#hud').hidden = $('#mid').hidden = true; $('#menu').hidden = false; $('#touch').classList.remove('go'); const list = $('#list'), sv = store.get(fullKey(), null); list.replaceChildren();
  const rv = store.get(saveKey(false), null), whole = STAGES.length > 1 && ROUTE !== 'mazu', ran = (v, from) => `已跑 ${Math.max(0, Math.round((v.s - STAGES[from][0]) / 1000))} 公里`;
  const card = (a, b, c, f, cls = '') => { const q = document.createElement('button'); q.className = 'sign ' + cls; for (const [t, x] of [['strong', a], ['em', b], ['span', c]]) { const e = document.createElement(t); e.textContent = x; q.append(e); } q.onclick = f; list.append(q); }, best = k => { const v = store.get(key_(k) + '.p2', null); return v == null ? '' : '，最佳 ' + fmt(v); };
  if (rv && STAGES[rv.stage] && rv.s >= STAGES[rv.stage][0] && rv.s < STAGES[rv.stage][1]) card(`繼續：${STAGES[rv.stage][2]} → ${STAGES[rv.stage][3]}`, ran(rv, rv.stage), fmt(rv.t), () => resume_(rv), 'full');
  if (whole && sv && sv.s >= STAGES[0][0] && sv.s < STAGES.at(-1)[1]) card('繼續全程', ran(sv, 0), fmt(sv.t), () => resume_(sv), 'full');
  if (whole) card(T.fullName ?? '全程 三重 → 高雄', '一次跑完，約每 10 公里自動存檔', `${T.fullKm ?? '348 km'}${best('full')}`, () => begin(0, true), 'full'); STAGES.forEach((q, i) => card(`${q[2]} → ${q[3]}`, q[4] + (!i && !E ? '，中途可靠右轉上五楊高架' : '') + inside_(q[0], q[1]).map(a => `，含${a.name}休息站賽道`).join(''), `${((q[1] - q[0]) / 1000).toFixed(1)} km${best(i)}　${stars(store.get('stars.' + key_(i), 0))}`, () => begin(i)) || !i && !E && card('三重 → 湖口　中途上五楊高架', '三重平面出發，到泰山靠右上高架，一路到楊梅', `${((ramps.off[0].s0 - STAGES[0][0]) / 1000).toFixed(1)} km${best('wy')}　${stars(store.get('stars.' + key_('wy'), 0))}`, () => begin(0, false, null, undefined, undefined, 1)));
  $('#quick').textContent = `快速賽 90 秒：${quickOf()[1].title}　${stars(store.get('stars.' + key_('quick'), 0))}${best('quick')}`;
}
$('#sub').textContent = T.sub ?? '三重到高雄 348 公里，照真實路線跑'; if (E) document.title = `${T.title}｜台灣公路大賽`, $('#pit').hidden = true; $(`#routes [data-r="${E ? ROUTE : ''}"]`)?.classList.add('on'); const showTraffic = () => { G.density = DENSITY[traffic_]; $('#cars').textContent = '車流：' + DENSITYN[traffic_]; }; $('#cars').onclick = () => { traffic_ = (traffic_ + 1) % 4; store.set('density', traffic_); showTraffic(); menu(); }; showTraffic(); const showWeather = () => { $('#daytime').textContent = '時間：' + TIME_NAMES[weather.choice]; $('#wx').textContent = '天氣：' + WX_NAMES[weather.pick]; $('#lens').hidden = !['drizzle', 'storm', 'auto'].includes(weather.pick); const on = store.get('lens', true); $('#lens').textContent = '鏡頭雨滴：' + (on ? '開' : '關'); air.lens(on); }; setWeather(store.get('daytime', null), store.get('wx', null), ROUTE); const turn = (list, v) => list[(list.indexOf(v) + 1) % list.length], pickWeather = (time, wx) => { setWeather(time, wx, ROUTE); store.set('daytime', weather.choice); store.set('wx', weather.pick); showWeather(); menu(); }; $('#daytime').onclick = () => pickWeather(turn(weather.times, weather.choice), weather.pick); $('#wx').onclick = () => pickWeather(weather.choice, turn(weather.list, weather.pick)); $('#lens').onclick = () => { store.set('lens', !store.get('lens', true)); showWeather(); }; showWeather(); G.s = S0 + Math.min(9800, SPAN / 3); menu(); T.pos(G.s, G.d, O); world.update(G.s, O, true); closures?.update(G, O);
let last = performance.now(), clock = 0, lost = false; const fps = PARAMS.has('fps'), meter = G.meter = new Meter($('#fps')); $('#fps').hidden = !fps; G.gov = gov;
$('#c').addEventListener('webglcontextlost', e => { e.preventDefault(); away(); lost = true; mid('畫面中斷', '瀏覽器收回了繪圖資源\n重新載入後即可繼續，紀錄會保留', '重新載入', () => location.reload()); $('#b3').hidden = true; });
const lights = () => { const n = G.mode === 'count' ? Math.min(5, Math.floor((4.6 - cd) / .8) + 1) : 0, box = $('#lights'); box.hidden = G.mode !== 'count'; $('#next').hidden = G.mode === 'count'; [...box.querySelectorAll('i')].forEach((e, i) => e.classList.toggle('on', i < n)); G.br?.lights?.forEach((m, i) => m.color.copy(i < n ? LAMP_ON : LAMP_OFF)); if (X) world.lamps(n); if (!G.warm && n > beeped) beeped = n, tone(880, .13); };
const fork = () => { const was = G.ls, way = cross(G), say = G.mode === 'race';
  if (say && was != null && was < SPLIT - 700 && G.s >= SPLIT - 700) toast('右側車道直走上高架', '其他車道走平面（林口、桃園）', 3);
  if (way === 'via') { if (!G.took) setWay(true); else table.map.key = ''; if (say) toast('上五股楊梅高架', G.wy ? '中途不下橋　終點湖口' : '中途不下橋', 2.5); }
  else if (way === 'ground') { if (G.took) setWay(false); if (say) toast('走平面道路', '林口　桃園', 2.5); }
  if (way && say && Math.abs((way === 'via' ? G.d : G.d - LINE)) < .9) { G.v *= .75; G.shake = Math.max(G.shake, .9); burst('hit', .6, .4, 'rail'); toast('撞上分隔島', way === 'via' ? '走高架' : '走平面', 2); }
};
G.step = dt => { clock += dt; const real = dt; if (G.mode === 'crash') dt = crash.tick(dt); else if (G.mode === 'count') G.from = null; if (G.mode === 'race' && G.from == null) G.from = G.c;
  if (G.mode !== 'pause') { tiltStep(); if (G.mode === 'count') { cd -= dt; if (cd <= 0) { G.mode = 'race'; toast('出發', '', .8); tone(1320, .55); } } else if (G.mode !== 'crash') drive(dt); if (!X && (G.mode === 'race' || G.mode === 'done')) fork(); lights();
    G.s = Math.min(G.s, T.length - 60); if (G.mode === 'menu' && G.s > S1 - Math.min(3000, SPAN / 4)) { G.s = S0 + Math.min(5200, SPAN / 3); G.br = null; } course.sync(G); course.pose(G, 0, G.d, O); trains.update(dt, G, O, sky.night); life.update(dt, G, O, sky.night); if (X) X.traffic(dt, O), X.race(dt, rivalsOn, O, sky); else traffic(dt), race(dt); thrown.update(dt, O); crash.step(dt, real), crash.draw(dt), accident.update(), warn.step(dt), wrecked.random(); sparkle(dt); thrill(dt); limitFeel(dt); fx.update(dt); } else accident.show(); view(dt, clock); world.update(G.s, O); closures?.update(G, O); sky.update(air.day(T.day?.(G.s) ?? lerp(.07, 1, G.s / T.length)), clock, T.at(T.gy, G.s) - O.y); sky.pool.forEach((l, i) => { const s = Math.floor((G.s - 20) / 40) * 40 + 20 + i * 40, p = T.pos(Math.min(s, T.length - 1), T.width(s) + .8, {}); l.position.set(p.x - O.x, p.y - O.y + 9, p.z - O.z); l.intensity = sky.night * 300 * (T.lit(s) ? 1 : 0); }); air.frame(dt, O); hud(dt); rec?.step(real); };
const frame = now => { const raw = (now - last) / 1000; last = now; const dt = clamp(raw, 0, .05); if (!G.manual) gamepad.poll(); if (!G.manual && !G.warm && !lost) { G.step(dt); draw(); } const live = G.mode !== 'pause' && !G.warm && !G.manual && !document.hidden; if (live) gov.frame(raw); else gov.rest(); if (fps) meter.frame(raw, live && (G.mode === 'race' || G.mode === 'count'), ratio); requestAnimationFrame(frame); }; requestAnimationFrame(frame);
G.render = draw; G.racer = racer; G.info = renderer.info; G.loaded = loaded; G.cam3 = cam; G.world = world; G.stages = STAGES; G.ready = true;
{ const work = (function* () { yield* prepare(CAR.sound === 'i4' ? 'I4' : undefined); if (coarse) yield* prebuild(); })(), next = () => { if (G.mode === 'menu' && !work.next().done) setTimeout(() => requestAnimationFrame(next), 20); }; setTimeout(next, 100); }
