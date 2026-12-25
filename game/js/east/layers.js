import coastLayer from './coast.js';
import tunnel from './tunnel.js';
import verge from './verge-e.js';
import towns from './towns.js';
import marks from './marks-e.js';

import gorge from '../central/gorge.js';
import scenery from '../central/scenery.js';
import suhua from './suhua.js';
import { ROUTE, SUHUA } from './cfg.js';
import hamlet from './hamlet.js';
import southScenery from '../south/scenery.js';
import aliScenery from '../ali/scenery.js';
import wulingScenery from '../wuling/scenery.js';
import guo5Scenery from '../guo5/scenery.js';
import guo3Scenery from '../guo3/scenery.js';
import guo3nScenery from '../guo3n/scenery.js';
import guo3cScenery from '../guo3c/scenery.js';
import guo6Scenery from '../guo6/scenery.js';
import yangjinScenery from '../yangjin/scenery.js';
import neicoastCoast from '../neicoast/coast.js';
import neicoastScenery from '../neicoast/scenery.js';
import nanhuiCoast from '../nanhui/coast.js';
import nanhuiScenery from '../nanhui/scenery.js';
import penghuCoast from '../penghu/coast.js';
import penghuScenery from '../penghu/scenery.js';

const own = { south: [southScenery], central: [gorge, scenery], ali: [aliScenery], wuling: [wulingScenery], guo5: [guo5Scenery], guo3: [guo3Scenery], guo3n: [guo3nScenery], guo3c: [guo3cScenery], guo6: [guo6Scenery], yangjin: [yangjinScenery], neicoast: [neicoastCoast, neicoastScenery], nanhui: [nanhuiCoast, nanhuiScenery], penghu: [penghuCoast, penghuScenery] }[ROUTE];
export const extras = own ? [tunnel, verge, towns, ...own, hamlet] : [coastLayer, tunnel, verge, towns, marks, ...SUHUA ? [suhua] : []];
