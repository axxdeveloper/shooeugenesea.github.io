import * as THREE from 'three';
import { clamp, smooth } from '../track.js';
import { getFlora } from '../central/flora.js';
import { weather } from '../weather.js';

const WOOD = [44900, 66500];

const uMist = { value: 0 }, uMistC = { value: new THREE.Color() };

function misty(m) {
  const prev = m.onBeforeCompile, key = m.customProgramCacheKey.bind(m), base = key();
  m.onBeforeCompile = (sh, r) => {
    prev.call(m, sh, r); sh.uniforms.uMist = uMist; sh.uniforms.uMistC = uMistC;
    sh.vertexShader = 'varying vec4 vMist;\n' + sh.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
      vec4 mw = vec4(transformed, 1.);
      #ifdef USE_INSTANCING
      mw = instanceMatrix * mw;
      #endif
      vMist = vec4((modelMatrix * mw).xyz, -mvPosition.z);`);
    sh.fragmentShader = `varying vec4 vMist; uniform float uMist; uniform vec3 uMistC;
      float mh(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
      float mn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(mh(i), mh(i + vec2(1, 0)), f.x), mix(mh(i + vec2(0, 1)), mh(i + vec2(1, 1)), f.x), f.y); }
    ` + sh.fragmentShader.replace('#include <fog_fragment>', `float band = smoothstep(.45, 1.05, mn(vMist.xz * .035) + .55 * mn(vec2(vMist.y * .2, (vMist.x + vMist.z) * .025)));
      gl_FragColor.rgb = mix(gl_FragColor.rgb, uMistC, uMist * smoothstep(18., 90., vMist.w) * (.1 + .6 * band));
      #include <fog_fragment>`);
  };
  m.customProgramCacheKey = () => base + 'mist';
  m.needsUpdate = true;
}

export default function (world) {
  const F = getFlora();
  const far = F.conifers.map(c => c.farMat); for (const m of far) m.emissive.set('#3a4a2a'), m.emissiveMap = m.map, m.needsUpdate = true;
  F.bark.emissive.set('#5a3f2c'); F.needles.emissive.set('#5f7342'); F.leaves.emissive.set('#4c6a3c');
  for (const m of new Set([F.needles, F.leaves, F.bark, ...far])) misty(m);
  const tint = new THREE.Color('#c2cecd');
  let last = -1, haze = 0;
  world.layers.push({
    build() {},
    update(dt, st) {
      const want = weather.pick === 'fog' || weather.rainAt(st.s) > .05 ? 1 : weather.time === 'dawn' ? .75 : 0;
      haze += clamp(want - haze, -(dt || .016) * .5, (dt || .016) * .5); if (want && haze < .02) haze = want;
      uMist.value = haze;
      const night = clamp(st.night ?? 0, 0, 1), deep = smooth(WOOD[0] - 800, WOOD[0] + 200, st.s) * (1 - smooth(WOOD[1], WOOD[1] + 1000, st.s)), k = (1 - night) * (.35 + .65 * deep);
      uMistC.value.copy(tint).multiplyScalar(1 - .88 * night);
      if (Math.abs(k - last) < .01) return; last = k;
      F.needles.emissiveIntensity = .7 + 3 * k; F.leaves.emissiveIntensity = .75 + 1.5 * k; F.bark.emissiveIntensity = k;
      for (const m of far) m.emissiveIntensity = 1.4 * k;
    },
    drop() {},
  });
}
