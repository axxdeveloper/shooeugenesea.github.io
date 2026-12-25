import * as THREE from 'three';

export const ROWS = [
  [2, '#6c9ad0', '#f8dbb8', '#ffcb90', 3.3, 1.6, .2, .95, .03],
  [3, '#4a78b0', '#efc48e', '#ffac4e', 3.9, .95, .23, -.95, 0],
  [4, '#2a3b62', '#b88272', '#ff7a44', 1.5, 1.12, .065, -1, .52]];
export const ROW_OF = { dawn: 2, pm: 3, dusk: 4, night: 1 };
const LOOK = {
  dawn: { exposure: 1.2, ground: '#6d7686', box: 60, shade: .82, bias: .08, glare: .8, haze: 1.8, tint: '#e6dcd0', cloud: .18 },
  day: { exposure: 1.02, ground: '#7c7a68', box: 45, shade: 1, bias: .04, glare: .35, haze: 1, tint: null, cloud: .4 },
  pm: { exposure: 1.06, ground: '#8c6c48', box: 65, shade: .95, bias: .08, glare: 1, haze: 1.3, tint: '#dcab74', cloud: .36 },
  dusk: { exposure: 1.14, ground: '#4b424e', box: 72, shade: .5, bias: .1, glare: .7, haze: 1.35, tint: '#857681', cloud: .1 },
  night: { exposure: 1.02, ground: '#7c7a68', box: 45, shade: 1, bias: .04, glare: 0, haze: 1, tint: null, cloud: 0 } };

export const cloud = { value: new THREE.Vector3() };
export const lamplight = night => THREE.MathUtils.smoothstep(night, .06, .55);
let now = LOOK.day, drift = 0, clear = 1;
export const daylight = (time, sky, renderer, dt, overcast) => {
  now = LOOK[time] ?? LOOK.day; drift += dt; clear = Math.max(0, 1 - overcast * 1.2);
  renderer.toneMappingExposure = now.exposure;
  sky.hemi.groundColor.set(now.ground);
  const shadow = sky.sun.shadow, box = shadow.camera;
  shadow.intensity = now.shade; shadow.normalBias = now.bias;
  if (box.right !== now.box) Object.assign(box, { left: -now.box, right: now.box, top: now.box, bottom: -now.box }).updateProjectionMatrix();
  cloud.value.set(drift * 7, drift * 2.5, now.cloud * clear);
};

export const sunUniforms = () => ({ sunAt: { value: new THREE.Vector3() }, sunCol: { value: new THREE.Color() } });
const at = new THREE.Vector3(), ahead = new THREE.Vector3(), tint = new THREE.Color();
export const sunFrame = (u, cam, sky) => {
  const dir = sky.u.dir.value;
  if (now.tint) u.hazeCol.value.lerp(tint.set(now.tint), .5);
  u.haze.value *= now.haze * (sky.tune && now === LOOK.day ? sky.tune.haze : 1);
  u.sunAt.value.z = 0;
  if (!now.glare || cam.getWorldDirection(ahead).dot(dir) < .3) return;
  at.copy(dir).multiplyScalar(1000).add(cam.position).project(cam);
  const edge = THREE.MathUtils.smoothstep(Math.max(Math.abs(at.x), Math.abs(at.y)), 1, 1.6);
  u.sunAt.value.set(at.x * .5 + .5, at.y * .5 + .5, now.glare * (1 - edge) * clear);
  u.sunCol.value.copy(sky.u.sun.value);
};
export const SUN_HEAD = 'uniform vec3 sunAt, sunCol;\n';
export const SUN_SCENE = `
    if (sunAt.z > 0.) { float open = 0.;
      for (int i = 0; i < 5; i++) { vec2 k = sunAt.xy + vec2(float(i - 2) * 5., float((i * 3) % 5 - 2) * 5.) * texel; open += step(.999999, texture2D(z, clamp(k, 0., 1.)).r) * .2; }
      if (open > 0.) { float r = length((u - sunAt.xy) * vec2(texel.y / texel.x, 1.)), bright = step(.999999, texture2D(z, u).r);
        s += sunCol * (exp(-r * 11.) * 1.1 + exp(-r * 2.8) * .2) * sunAt.z * open * mix(.2, 1., bright) * (o.a > .5 ? 1. : .25); } }
`;
