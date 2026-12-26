import * as THREE from 'three';

export const rear = new THREE.WebGLRenderTarget(384, 112, { type: THREE.HalfFloatType });
const MODES = ['auto', 'on', 'off'], NAMES = { auto: '自動', on: '一直顯示', off: '關閉' };
const TURN = new THREE.Quaternion().setFromEuler(new THREE.Euler(-.05, Math.PI, 0, 'YXZ'));

export function makeMirror({ renderer, scene, main, sky, racer, G, cars, rivals, air, pcam, store, phone, coupe }) {
  const cam = new THREE.PerspectiveCamera(22, 384 / 112, .5, 300), box = document.querySelector('#rearview'), button = document.querySelector('#mirror');
  const points = (coupe ? [[-.93, .945, -.52], [.93, .945, -.52], [-.035, 1.14, -.09]] : [[-.575, .74, -.36], [.575, .74, -.36]]).map(p => new THREE.Vector3(...p)), at = new THREE.Vector3();
  const u = { map: { value: rear.texture }, size: { value: new THREE.Vector2(1, 1) }, fade: { value: 0 }, gain: { value: 1 } };
  const strip = new THREE.Scene(), quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthTest: false, depthWrite: false,
    vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 0., 1.); }',
    fragmentShader: `uniform sampler2D map; uniform vec2 size; uniform float fade, gain; varying vec2 v;
void main(){ vec2 d = abs(v - .5) * size - size * .5 + 9.; float edge = length(max(d, 0.)) + min(max(d.x, d.y), 0.) - 9.;
gl_FragColor = vec4(texture2D(map, vec2(1. - v.x, v.y)).rgb * gain, fade * (1. - smoothstep(-1., 0., edge)));
#include <tonemapping_fragment>
#include <colorspace_fragment>
}` }));
  quad.frustumCulled = false; strip.add(quad);
  let mode = store.get('mirror', 'auto'), want = false, glass = null, fresh = false, fade = 0, seen = -9, count = 0, last = performance.now(), age = 99, left = 0, bottom = 0, width = 0, height = 0, shown = true;
  if (!MODES.includes(mode)) mode = 'auto';
  const label = () => button.textContent = '後照鏡：' + NAMES[mode];
  button.onclick = () => { mode = MODES[(MODES.indexOf(mode) + 1) % MODES.length]; store.set('mirror', mode); label(); }; label();
  addEventListener('resize', () => age = 99);
  const measure = () => { const r = box.getBoundingClientRect(); left = r.left + 3; width = r.width - 6; height = r.height - 6; shown = getComputedStyle(box).visibility !== 'hidden'; bottom = innerHeight - r.bottom + 3; u.size.value.set(width, height); age = 0; };
  const behind = () => {
    for (const r of rivals) { const gap = G.c - r.c; if (r.on && r.car.root.visible && gap > 2 && gap < 60) return true; }
    for (const c of cars) { const gap = G.s - c.s; if (c.dir > 0 && c.g.visible && gap > 2 && gap < 60) return true; }
    return false;
  };
  const onScreen = () => {
    for (const p of points) { at.copy(p).applyMatrix4(racer.body.matrixWorld).project(main); if (Math.abs(at.x) < 1.04 && Math.abs(at.y) < 1.04 && at.z < 1) return true; }
    return false;
  };
  const shoot = () => {
    const R = racer.root, dome = sky.dome, far = Math.min(main.far, phone() ? 200 : 300);
    cam.quaternion.copy(R.quaternion).multiply(TURN); cam.position.set(0, 1.25, .3).applyQuaternion(R.quaternion).add(R.position);
    if (cam.far !== far) cam.far = far, cam.updateProjectionMatrix();
    cam.updateMatrixWorld();
    const x = dome.position.x, y = dome.position.y, z = dome.position.z, was = R.visible, matrices = scene.matrixWorldAutoUpdate;
    dome.position.copy(cam.position); dome.scale.setScalar(far * .9 / 7000); dome.updateMatrixWorld();
    R.visible = false; scene.matrixWorldAutoUpdate = false; renderer.shadowMap.autoUpdate = false; renderer.info.autoReset = false; air.mirror(true);
    renderer.setRenderTarget(rear); renderer.render(scene, cam); renderer.setRenderTarget(null);
    air.mirror(false); R.visible = was; scene.matrixWorldAutoUpdate = matrices; renderer.shadowMap.autoUpdate = true; renderer.info.autoReset = true;
    dome.position.set(x, y, z); dome.scale.setScalar(1); dome.updateMatrixWorld();
    fresh = true;
  };
  const show = () => {
    u.fade.value = fade; u.gain.value = 1 + 1.4 * (sky.night || 0);
    renderer.info.autoReset = false; renderer.autoClear = false; renderer.setViewport(left, bottom, width, height); renderer.setScissor(left, bottom, width, height); renderer.setScissorTest(true);
    renderer.render(strip, pcam);
    renderer.setScissorTest(false); renderer.setViewport(0, 0, innerWidth, innerHeight); renderer.autoClear = true; renderer.info.autoReset = true;
  };
  return {
    prime() { shoot(); measure(); if (width > 0 && height > 0) show(); fresh = false; },
    frame() {
      const now = performance.now(), dt = Math.min(.1, (now - last) / 1000); last = now;
      const driving = (G.mode === 'race' || G.mode === 'count') && !G.cliff;
      if (driving && mode === 'auto' && behind()) seen = now;
      const next = driving && mode !== 'off' && (mode === 'on' || now - seen < 1200);
      if (next !== want) want = next, box.classList.toggle('on', want), document.body.classList.toggle('rear', want), age = 99;
      const before = fade; fade = driving ? Math.max(0, Math.min(1, fade + (want ? dt : -dt) / .25)) : 0;
      if (fade !== before) box.style.opacity = fade;
      const wing = G.cliff ? !!glass : G.mode !== 'menu' && (G.cam === 0 || G.cam === 2) && onScreen();
      if (wing !== glass) glass = wing, racer.mirrors(wing);
      if (G.cliff || !wing && !fade) { fresh = false; return; }
      if (++count >= (phone() ? 4 : 3) || !fresh) count = 0, shoot();
      if (fade) { if (++age > 8) measure(); if (shown) show(); }
    },
  };
}
