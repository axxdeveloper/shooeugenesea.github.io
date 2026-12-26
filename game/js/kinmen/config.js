import { COAST } from './data.js';
export const DATA = { json: 'kinmen/kinmen.json', bin: 'kinmen/kinmen.bin', relief: 'kinmen/relief_kinmen.bin' };
export const META = { key: 'kinmen.', title: '金門環島', sub: '水頭出發，沿環島路過慈湖、古寧頭、瓊林、沙美、山后到太湖、山外，約 41 公里；遊戲路線，不是行車導航', fullName: '全程 水頭 → 山外', fullKm: '41 km', endName: '山外', counties: [[0, '金門縣']] };
export const FILL = true;
export const GORGE = [-2, -1];
export const inGorge = () => false;
export const coast = s => { const f = Math.max(0, Math.min(COAST.length - 1.001, s / 100)), i = f | 0, a = COAST[i], b = COAST[Math.min(COAST.length - 1, i + 1)], sign = (f - i < .5 ? a : b)[1]; return { side: sign > 0 ? 'R' : 'L', sign, dist: a[0] + (b[0] - a[0]) * (f - i) }; };
export const SHORE = [
  [0, .7, .25, .5, 24, .15, .03, .12, .3, 0, .6],
  [8.4, .66, .3, .7, 30, .2, .05, .1, .2, 0, .7],
  [14, .72, .3, 1, 26, .25, .06, .2, .3, 0, .5],
  [27, .55, .6, .8, 18, .8, .2, .4, .3, .2, .2],
  [34, .7, .35, .7, 24, .4, .1, .2, .3, 0, .5],
];
export const SEA = [['lin(30., 148., 156.)', 'lin(52., 148., 146.)'], ['lin(64., 190., 178.)', 'lin(130., 186., 164.)'], ['lin(4., 88., 146.)', 'lin(34., 104., 128.)'], ['lin(3., 50., 112.)', 'lin(14., 66., 96.)'], ['float depth = max(0., -D);', 'float depth = max(0., -D) * .8;']];
export const SKY = { top: '#1a5cb0', hor: '#93c2e6', sun: 1.3, hemi: .85, cover: .26, haze: .42 };
export const SLOPE = () => false;
export const WARM = [200, 4000, 9400, 11800, 19000, 24600, 28500, 39000];
export const BLURB = ['水頭出發，走環島西路到慈湖、古寧頭，木麻黃夾道到瓊林', '瓊林起跑，經沙美、山后，沿環島東路到太湖、山外'];
export const REGIONS = [[0, 'c-k-shuitou', '水頭'], [2.8, 'c-k-jincheng', '金城'], [7, 'c-k-cihu', '慈湖'], [10.8, 'c-k-guningtou', '古寧頭'], [14.5, 'c-k-anqi', '安岐'], [18.5, 'c-k-qionglin', '瓊林'], [23.5, 'c-k-shamei', '沙美'], [27.5, 'c-k-shanhou', '山后'], [30.5, 'c-k-east', '環島東路'], [37.5, 'c-k-taihu', '太湖']];
export const DAY = [[0, .26], [22, .4], [41, .6]];
export const FOG = [[0, 900, 40000], [41, 900, 40000]];
export const SETTLE = [[60, 700], [2900, 4400], [8700, 8900], [11300, 12900], [13900, 14250], [18850, 19300], [20350, 20650], [24350, 24950], [28300, 28800], [30700, 31200], [33500, 33850], [38250, 38800], [39800, 40500]];
export const ZONES = [[-2, -1, 'farm']];
export const VILLAGES = SETTLE;
export const BUILT = SETTLE;
export const NOLOTS = true;
export const NOPOTS = true;
export const BALD = [];
export const OWNWALL = true;
export const PACE = 14.5;
export const CARS = 6;
export const AGAINST = 2;
export const TRAFFIC = [['sedan', .52], ['suv', .28], ['van', .2]];
export const QUIET = [];
export const NAMES = ['山后民俗村', '金城', '水頭', '慈湖', '古寧頭', '瓊林', '沙美', '山后', '太湖', '山外', '料羅', '貢糖', '麵線', '高粱飯', '蚵仔煎', '廣東粥', '燒餅', '民宿', '雜貨', '冰品', '早餐', '機車出租', '咖啡', '鋼刀'];
export const SHIELDS = ['環'];
export const CLOSED = [];
export const SIGHTS = [
  { name: '水頭聚落', s: 300, side: '左', note: '紅磚燕尾的閩南厝和洋樓' },
  { name: '慈湖', s: 9405, side: '右', note: '慈堤上看湖面的鸕鶿，灘頭有軌條砦' },
  { name: '北山古洋樓', s: 11705, side: '左', note: '古寧頭聚落裡的兩層洋樓' },
  { name: '瓊林聚落', s: 19060, side: '右', note: '紅磚聚落和路邊的風獅爺' },
  { name: '山后民俗村', s: 28510, side: '左', note: '整排燕尾脊的閩南大厝' },
  { name: '太湖', s: 39115, side: '右', note: '木麻黃和樟樹圍著的人工湖' },
];
export const DENSE = { 'c-k-shuitou': 0, 'c-k-jincheng': 0, 'c-k-cihu': 0, 'c-k-guningtou': 0, 'c-k-anqi': 0, 'c-k-qionglin': 0, 'c-k-shamei': 0, 'c-k-shanhou': 0, 'c-k-east': 0, 'c-k-taihu': 0 };
export const OVER = {};
const dry = { front: ['grass', 'grass', 'shrub'], back: ['grass', 'shrub'], low: ['grass', 'grass', 'low'] };
export const MIX = { 'c-k-shuitou': dry, 'c-k-jincheng': dry, 'c-k-cihu': dry, 'c-k-guningtou': dry, 'c-k-anqi': dry, 'c-k-qionglin': dry, 'c-k-shamei': dry, 'c-k-shanhou': dry, 'c-k-east': dry, 'c-k-taihu': dry };
export const VSHOPS = ['貢糖', '麵線', '高粱飯', '蚵仔煎', '廣東粥', '燒餅', '民宿', '雜貨', '冰品', '早餐'];
export const RESORT = [-2, -1];
export const BASINS = [];
export const SHEDS = [];
export const SCREES = [];
export const ORCHARDS = [];
export const SPLITS = [];
export const WALLS = [];
export const LAKE = { from: -1, to: -1, dam: 0, y: () => 0 };
export const LABEL = (s, T) => `金門環島 ${T.realKm(s).toFixed(1)}K`;
export const rail = () => null;
export const deck = () => null;
export const NOTIDY = true;
