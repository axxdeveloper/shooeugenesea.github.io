import * as central from '../central/config.js';
import * as south from '../south/config.js';

export const ROUTE = new URLSearchParams(location.search).get('route'), CENTRAL = ROUTE === 'central', SOUTH = ROUTE === 'south', C = CENTRAL ? central : SOUTH ? south : null, SUHUA = ROUTE === 'suhua';
