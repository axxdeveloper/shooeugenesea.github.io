import * as THREE from 'three';
import { noise } from '../track.js';
import { C } from './cfg.js';

let earthM = null;
export const earth = () => {
  if (earthM) return earthM;
  const c = Object.assign(document.createElement('canvas'), { width: 256, height: 256 }), x = c.getContext('2d');
  x.fillStyle = '#cfcfcf'; x.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 5200; i++) { const h = Math.abs(Math.sin(i * 12.9898) * 43758.5453) % 1, k = Math.abs(Math.sin(i * 78.233) * 24634.6345) % 1, v = i % 3 ? 155 + h * 70 : 215 + h * 40; x.fillStyle = `rgb(${v | 0},${v + 6 | 0},${v - 14 | 0})`; x.beginPath(); x.ellipse(h * 256, k * 256, 1 + (i % 4), 1 + (i % 3), h * 3, 0, 7); x.fill(); }
  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.wrapS = map.wrapT = THREE.RepeatWrapping; map.anisotropy = 8;
  return earthM = new THREE.MeshStandardMaterial({ map, vertexColors: true, roughness: 1, side: THREE.DoubleSide });
};

const TONE = { sunmoon: [.82, 1.06], kenting: [.82, 1.08],
  lanyu: [.92, 1.02], kinmen: [.74, 1.1],
  mazu: [.74, 1.12], penghu: [.82, 1.1], penghu: [.5, 1.2], guo6: [.74, 1.08], guo10: [.74, 1.08], guo3c: [.72, 1.08], nanhui: [.72, 1.08], guo3n: [.72, 1.08], guo3: [.72, 1.08], neicoast: [.7, 1.08], guo5: [.72, 1.08], yangjin: [.7, 1.08], wuling: [.7, 1.1], ali: [.66, 1.14], south: [.7, 1.12], central: [.7, 1.1] };
export function grade(route) {
  const [keep, warm] = TONE[route];
  THREE.ShaderChunk.opaque_fragment = `if (outgoingLight.g > outgoingLight.r && outgoingLight.g > outgoingLight.b && outgoingLight.r > outgoingLight.b * .9) {
    float gl = dot(outgoingLight, vec3(.2126, .7152, .0722)), gk = smoothstep(.01, .12, (outgoingLight.g - max(outgoingLight.r, outgoingLight.b)) / max(outgoingLight.g, 1e-4));
    outgoingLight = mix(outgoingLight, mix(vec3(gl), outgoingLight, ${keep.toFixed(2)}) * vec3(${warm.toFixed(2)}, .97, 1.), gk); }
` + THREE.ShaderChunk.opaque_fragment;
}

export function opened(world) {
  const T = world.T, seen = new Map(), P = {}, view = T.view;
  const drop = (s, side) => { const k = (s / 20 | 0) * side; let v = seen.get(k); if (v === undefined) { const y = T.roadY(s), W = T.width(s); v = Math.min(...[25, 45, 70].map(e => { T.pos(s, side > 0 ? W + e : -e, P); return world.land.surface(P.x, P.z).h - y; })); seen.set(k, v); } return v; };
  T.view = (s, side) => view?.(s, side) || drop(s, side) < -18 && noise(s / 110, side * 6.7 + 3) < .5;
}

export function verge(T, s, side, rise, far, noisy) {
  if (rise > 1.3) return 'ditch';
  const drop = Math.max(-rise, -far / 1.7), bend = T.curve(s) * side;
  if (drop < 1.5) return bend < -1 / 45 ? 'posts' : 'none';
  if (drop < 4) return bend < -1 / 80 ? 'rail' : noisy(s / 240, side * 2.3 + 11) > .55 ? 'posts' : 'none';
  if (bend < -1 / 60) return 'rail';
  if (noisy(s / 240, side * 2.3 + 11) > .47) return 'low';
  return noisy(s / 170, side + 5) > .62 ? 'rail' : 'posts';
}

export function centre(T, s) {
  if (!C) return 'double';
  const wd = T.wd[Math.max(0, Math.min(T.n - 1, Math.round(s / T.step)))];
  if (wd > 60 || wd <= 45) return 'double';
  const at = Math.floor(s / 500);
  let bends = 0;
  for (let i = 0; i < 25; i++) if (Math.abs(T.curve(Math.min(T.length - 1, at * 500 + i * 20))) > 1 / 70) bends++;
  return bends > 5 ? 'none' : 'dash';
}
