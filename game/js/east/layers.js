import coastLayer from './coast.js';
import tunnel from './tunnel.js';
import verge from './verge-e.js';
import towns from './towns.js';
import marks from './marks-e.js';

import gorge from '../central/gorge.js';
import scenery from '../central/scenery.js';
import suhua from './suhua.js';
import { CENTRAL, SOUTH, SUHUA } from './cfg.js';
import southScenery from '../south/scenery.js';

export const extras = SOUTH ? [tunnel, verge, towns, southScenery] : CENTRAL ? [tunnel, verge, towns, gorge, scenery] : [coastLayer, tunnel, verge, towns, marks, ...SUHUA ? [suhua] : []];
