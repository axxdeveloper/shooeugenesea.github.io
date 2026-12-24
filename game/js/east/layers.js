import coastLayer from './coast.js';
import tunnel from './tunnel.js';
import verge from './verge-e.js';
import towns from './towns.js';
import marks from './marks-e.js';

import gorge from '../central/gorge.js';
import scenery from '../central/scenery.js';
import suhua from './suhua.js';
import { CENTRAL, SUHUA } from './cfg.js';

export const extras = CENTRAL ? [tunnel, verge, towns, gorge, scenery] : [coastLayer, tunnel, verge, towns, marks, ...SUHUA ? [suhua] : []];
