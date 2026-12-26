import * as central from '../central/config.js';
import * as south from '../south/config.js';
import * as ali from '../ali/config.js';
import * as wuling from '../wuling/config.js';
import * as guo5 from '../guo5/config.js';
import * as guo3 from '../guo3/config.js';
import * as guo3n from '../guo3n/config.js';
import * as guo3c from '../guo3c/config.js';
import * as guo6 from '../guo6/config.js';
import * as yangjin from '../yangjin/config.js';
import * as neicoast from '../neicoast/config.js';
import * as nanhui from '../nanhui/config.js';
import * as penghu from '../penghu/config.js';
import * as mazu from '../mazu/config.js';
import * as lanyu from '../lanyu/config.js';
import * as kinmen from '../kinmen/config.js';
import * as kenting from '../kenting/config.js';

export const ROUTE = new URLSearchParams(location.search).get('route'), CENTRAL = ROUTE === 'central', SOUTH = ROUTE === 'south', C = { central, south, ali, wuling, guo5, guo3, guo3n, guo3c, guo6, yangjin, neicoast, nanhui, penghu, mazu, lanyu, kinmen, kenting }[ROUTE] ?? null, AIRED = !!C, SUHUA = ROUTE === 'suhua';
