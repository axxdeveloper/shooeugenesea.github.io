import { smooth } from '../track.js';
import { air } from './eterrain.js';

export default function (world) {
  world.layers.push({
    build() {},
    update(dt, st) { if (!st.o) return; air.uOrg.value.set(st.o.x, st.o.y, st.o.z); air.uCrag.value = .85 * smooth(150000, 156000, st.s) * (1 - smooth(164000, 168500, st.s)); },
    dispose() { air.uCrag.value = 0; },
  });
}
