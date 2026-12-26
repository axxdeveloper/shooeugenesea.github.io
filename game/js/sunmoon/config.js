export const DATA = { json: 'sunmoon/sunmoon.json', bin: 'sunmoon/sunmoon.bin', relief: 'sunmoon/relief_sunmoon.bin' };
export const META = { key: 'sunmoon.', title: '日月潭 台21線', sub: '埔里出發，經魚池紅茶園到日月潭，向山、伊達邵、文武廟環潭一圈回水社，約 45 公里；遊戲路線，不是行車導航', fullName: '台21線 埔里 → 日月潭環潭', fullKm: '45 km', endName: '水社', counties: [[0, '南投縣']] };
export const FILL = true;
export const GORGE = [-2, -1];
export const inGorge = () => false;
export const SLOPE = () => false;
export const WARM = [200, 7600, 11600, 16700, 20000, 31600, 36700, 41900];
export const BLURB = ['埔里盆地出發，翻過山口到魚池紅茶園', '水社、向山一路貼著翡翠色的湖面', '慈恩塔、伊達邵、文武廟，繞潭一圈回到水社'];
export const REGIONS = [[0, 'c-sm-puli', '埔里'], [3, 'c-sm-taomi', '桃米坑'], [8.2, 'c-sm-yuchi', '魚池'], [15, 'c-sm-north', '朝霧碼頭'], [16.3, 'c-sm-shuishe', '水社'], [19.2, 'c-sm-xiang', '向山'], [22, 'c-sm-south', '環湖公路'], [28.5, 'c-sm-pagoda', '慈恩塔'], [35.6, 'c-sm-ita', '伊達邵'], [40.5, 'c-sm-temple', '文武廟'], [43, 'c-sm-back', '水社']];
export const DAY = [[0, .14], [15, .18], [45, .26]];
export const FOG = [[0, 700, 32000], [45, 700, 32000]];
export const ZONES = [[60, 2600, 'suao']];
export const LABEL = (s, T) => `${s > 21500 && s < 43000 ? '台21甲線' : '台21線'} ${T.realKm(s).toFixed(1)}K`;
export const SETTLE = [[60, 2800], [5300, 5700], [10100, 11700], [16500, 18100], [35800, 37100], [44600, 44900]];
export const SHOPS = [[16560, 16980], [36520, 37000]];
export const TEA = [[9300, 14600]];
export const WL = 747.45;
export const VILLAGES = SETTLE;
export const BUILT = SETTLE;
export const NOLOTS = true;
export const NOPOTS = true;
export const BALD = [[16560, 16980], [36520, 37000]];
export const OWNWALL = true;
export const PACE = 13.5;
export const THIN = 1;
export const CARS = 3;
export const AGAINST = 2;
export const TRAFFIC = [['sedan', .42], ['suv', .35], ['van', .23]];
export const QUIET = [];
export const NAMES = ['埔里', '桃米', '魚池', '水社', '向山', '伊達邵', '文武廟', '玄奘寺', '玄光寺', '慈恩塔', '日月潭', '拉魯島', '紅茶', '阿薩姆', '紅玉', '香菇', '筊白筍', '米粉', '民宿', '遊湖碼頭', '纜車'];
export const SHIELDS = ['21'];
export const CLOSED = [];
export const HEADING = '南下';
export const SIGHTS = [
  { name: '埔里', s: 400, side: '右', note: '群山圍繞的盆地小鎮' },
  { name: '魚池紅茶園', s: 11600, side: '右', note: '一行行的茶樹與高瘦的檳榔' },
  { name: '水社碼頭', s: 16630, side: '左', note: '遊湖船停靠的碼頭與商店街' },
  { name: '向山遊客中心', s: 20000, side: '左', note: '弧形清水混凝土與草屋頂' },
  { name: '慈恩塔', s: 31630, side: '左', note: '山稜上的九層寶塔' },
  { name: '伊達邵', s: 36740, side: '左', note: '碼頭、老街與纜車' },
  { name: '文武廟', s: 41900, side: '右', note: '面湖的金瓦紅牆大殿' },
];
export const DENSE = {};
export const OVER = {};
const forest = { front: ['tree', 'shrub', 'tree', 'treefern'], back: ['tree', 'tree', 'mound'], low: ['fern', 'grass', 'shrub'] }, farm = { front: ['betel', 'betel', 'shrub', 'tree', 'banana'], back: ['betel', 'tree', 'mound'], low: ['grass', 'low', 'shrub'] };
export const MIX = { 'c-sm-puli': farm, 'c-sm-taomi': farm, 'c-sm-yuchi': farm, 'c-sm-north': forest, 'c-sm-shuishe': forest, 'c-sm-xiang': forest, 'c-sm-south': forest, 'c-sm-pagoda': forest, 'c-sm-ita': forest, 'c-sm-temple': forest, 'c-sm-back': forest };
export const VSHOPS = ['紅茶行', '香菇行', '米粉', '民宿', '咖啡', '小米酒', '茶葉蛋', '麻糬', '雜貨', '機車修理'];
export const RESORT = [-2, -1];
export const BASINS = [];
export const SHEDS = [];
export const SCREES = [];
export const ORCHARDS = [];
export const SPLITS = [];
export const WALLS = [];
export const LAKE = { from: -1, to: -1, dam: 0, y: () => 0 };
