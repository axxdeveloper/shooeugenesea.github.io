export const DATA = { json: 'guo3n/guo3n.json', bin: 'guo3n/guo3n.bin', relief: 'guo3n/relief_guo3n.bin' };
export const META = { key: 'guo3n.', title: '國道三號 北段', sub: '七堵到新竹 100 公里，隧道群、碧潭、雙北夜景、關西茶園；遊戲路線，不是行車導航', fullName: '全程 七堵 → 新竹', fullKm: '100 km', endName: '新竹', counties: [[0, '基隆市'], [3550, '新北市'], [10750, '臺北市'], [21950, '新北市'], [50700, '桃園市'], [70150, '新竹縣']] };
export const ROADNAME = '國道3號', HEADING = '南下';
export const FILL = true;
export const GORGE = [-2, -1];
export const inGorge = () => false;
export const SLOPE = () => false;
export const OWNWALL = false;
export const WARM = [60, 1000, 13500, 17200, 20700, 24400, 31000, 48000, 72000];
export const BLURB = ['穿過七堵、汐止和福德隧道', '木柵、新店隧道群，跨越碧潭，駛進雙北夜景', '大漢溪之後，大溪、龍潭的紅土台地', '關西茶園、鳳山溪與頭前溪，抵達新竹'];
export const REGIONS = [[0, 'g3n-hill', '七堵'], [6, 'g3n-hill', '汐止'], [10, 'g3n-city', '南港'], [15, 'g3n-hill', '木柵'], [23.5, 'g3n-city', '新店'], [29, 'g3n-city', '中和'], [33, 'g3n-city', '土城'], [45, 'g3n-farm', '三峽'], [51, 'g3n-farm', '大溪'], [62, 'g3n-farm', '龍潭'], [72, 'g3n-hill', '關西'], [84, 'g3n-farm', '竹東'], [93, 'g3n-hill', '寶山'], [97, 'g3n-farm', '新竹']];
export const DAY = [[0, .3], [50, .36], [100, .46]];
export const FOG = [[0, 700, 26000], [40, 900, 36000], [100, 900, 42000]];
export const ZONES = [[-10, -5, 'farm']];
export const NAMES = ['國道三號', '福爾摩沙高速公路', '七堵', '汐止', '南港', '木柵', '新店', '碧潭', '中和', '土城', '三峽', '鶯歌', '大溪', '龍潭', '關西', '竹東', '寶山', '新竹'];
export const SHIELDS = ['3'];
export const CLOSED = [];
export const DENSE = { 'g3n-hill': 1, 'g3n-city': .2, 'g3n-farm': .45 };
export const OVER = {};
const HILL = { front: ['tree', 'bamboo', 'canopy', 'shrub'], back: ['tree', 'mound', 'bamboo'], low: ['grass', 'fern', 'low'] };
export const MIX = { 'g3n-hill': HILL, 'g3n-city': { front: ['shrub', 'tree'], back: ['tree'], low: ['grass', 'low'] }, 'g3n-farm': { front: ['tree', 'bamboo', 'shrub'], back: ['tree', 'mound'], low: ['grass', 'low'] } };
export const VSHOPS = ['客家粄條', '大溪豆干', '鶯歌陶瓷', '關西仙草', '東方美人茶', '基隆廟口'];
export const RESORT = [-2, -1];
export const BASINS = [];
export const SHEDS = [];
export const SCREES = [];
export const ORCHARDS = [];
export const SPLITS = [];
export const VILLAGES = [];
export const WALLS = [];
export const LAKE = { from: -1, to: -1, dam: 0, y: () => 0 };
export const TRAFFIC = [['sedan', .38], ['suv', .22], ['van', .12], ['truck', .17], ['bus', .07]];
export const CARS = 20, GAP = 80, LIT = true, MOUND = true, PACE = 26.5, SPREAD = 4, HEAVY = 25, PLAN = { from: 0, to: 98400, every: 600, ahead: 800, v: 28, groups: [
  [[2, 0, 'truck', 24.5], [2, 90, 'truck', 24.5], [2, 180, 'truck', 24.5], [0, 60, 0, 30]],
  [[0, 0, 0, 27.5], [2, 6, 0, 27.5], [1, 140, 0, 28]],
  [[1, 60, 0, 28.5]],
  [[2, 0, 'truck', 24], [1, 120, 'van', 26.5], [0, 170, 0, 30]],
  [[0, 0, 0, 29], [1, 95, 0, 28], [2, 190, 'van', 26]],
  [[2, 0, 0, 27], [1, 130, 'bus', 27.5], [2, 220, 'truck', 25]],
] };
export const deck = (s, side) => s > 24400 && s < 25400 && side > 0 ? 'deck' : null;
export const rail = (world, s, side) => side < 0 ? 'parapet' : 'rail';
export const BRIDGE = { from: 24405, to: 25400 };
export const ICS = [[5900, "汐止系統", "Xizhi JCT"], [9800, "南港", "Nangang"], [11300, "南港系統", "Nangang JCT"], [16350, "木柵", "Muzha"], [22000, "新店", "Xindian"], [26300, "安坑", "Ankeng"], [31200, "中和", "Zhonghe"], [37800, "土城", "Tucheng"], [46300, "三鶯", "Sanying"], [49900, "鶯歌系統", "Yingge JCT"], [57800, "大溪", "Daxi"], [63700, "龍潭", "Longtan"], [68300, "高原", "Gaoyuan"], [74900, "關西", "Guanxi"], [85900, "竹林", "Zhulin"], [94400, "寶山", "Baoshan"], [96500, "新竹系統", "Hsinchu JCT"], [99200, "茄苳", "Qiedong"]];
export const SERVICE = 72255;
export const OVERPASS = [[56425, 60], [60393, 119], [67017, 119], [68557, 77], [87631, 48], [90032, 103], [92117, 81], [93100, 92], [95187, 86], [98490, 89]];
export const RIVERS = [[5850, '基隆河', 70], [16690, '景美溪', 55], [24800, '新店溪', 230], [40911, '三峽河', 90], [47376, '大漢溪', 340], [73332, '牛欄河', 45], [77845, '鳳山溪', 90], [86920, '頭前溪', 380]];
export const NOISEWALL = [[5200, 6000], [21400, 22300], [50200, 50900], [63200, 64100], [96800, 97800]];
export const NOPIER = [24405, 25400];
export const SIGHTS = [
  { name: '七堵隧道', s: 900, side: '前', note: '基隆丘陵的第一座隧道' },
  { name: '福德隧道', s: 13500, side: '前', note: '南港到木柵之間的長隧道' },
  { name: '木柵隧道', s: 17150, side: '前', note: '1.8 公里隧道' },
  { name: '碧潭橋', s: 24950, side: '前', note: '跨過新店溪碧潭的弧形高橋' },
  { name: '中和・土城', s: 31200, side: '前', note: '貼著高速公路的大樓群' },
  { name: '紅土茶園', s: 69250, side: '右', note: '龍潭、關西台地的紅土與茶樹' },
];export const CLEAR = [[13150, 13350]];
export const FREEWAY = { pace: 1.07, quick: [83, 86, 81], stage: [86.5, 86.5, 85], span: [4, 3, 2], launch: [0.97, 1, 1.02] };
