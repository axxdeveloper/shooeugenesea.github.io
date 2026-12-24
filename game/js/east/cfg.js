import * as central from '../central/config.js';

export const ROUTE = new URLSearchParams(location.search).get('route'), CENTRAL = ROUTE === 'central', C = CENTRAL ? central : null, SUHUA = ROUTE === 'suhua';
