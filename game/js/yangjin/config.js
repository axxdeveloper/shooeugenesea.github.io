export const DATA = { json: 'yangjin/yangjin.json', bin: 'yangjin/yangjin.bin', relief: 'yangjin/relief_yangjin.bin' };
export const META = { key: 'yangjin.', title: '陽金公路', sub: '士林上仰德大道，翻過陽明山到金山 33 公里；遊戲路線，不是行車導航', fullName: '全程 士林 → 金山', fullKm: '33 km', endName: '金山', counties: [[0, '臺北市'], [23825, '新北市']] };
export const FILL = true;
export const GORGE = [-2, -1];
export const inGorge = () => false;
export const SLOPE = s => s > 13200 && s < 18600;
export const WARM = [200, 3000, 7400, 9700, 13300, 14000, 19300, 25200, 31500];
export const BLURB = ['士林街頭出發，仰德大道一路爬上陽明山', '竹子湖海芋田、小油坑噴氣，衝上大屯群峰之間的最高點', '馬槽、八煙梯田，下到金山看海'];
export const REGIONS = [[0, 'c-y-city', '士林'], [1.1, 'c-y-yangde-pinglin', '仰德大道'], [7.2, 'c-y-shanzai-pinglin', '山仔后'], [8.8, 'c-y-park-pinglin', '陽明山'], [11.2, 'c-y-zhuzi', '竹子湖'], [13.3, 'c-y-alpine', '大屯七星鞍部'], [18.4, 'c-y-macao', '馬槽'], [24.4, 'c-y-bayan', '八煙'], [26.6, 'c-y-huang', '磺溪河谷'], [30.8, 'c-y-jinshan', '金山']];
export const DAY = [[0, .14], [15, .2], [24, .26], [33, .34]];
export const FOG = [[0, 500, 26000], [11, 350, 22000], [13, 500, 30000], [14.2, 320, 12000], [16.2, 24, 340], [17, 14, 260], [18, 24, 360], [20.8, 320, 14000], [22, 500, 40000], [33, 600, 46000]];
export const ZONES = [[60, 1100, 'hualien'], [31100, 32640, 'suao']];
export const LABEL = (s, T) => s < 1150 ? '士林 往陽明山' : s < 9700 ? '仰德大道 往陽明山' : s >= 10150 && s <= 14505 ? `台2甲線 往金山 ${T.realKm(s).toFixed(1)}K` : '台2甲線 往金山';
export const BALD = [[13200, 18600], [25050, 26150]];
export const OWNWALL = true;
export const QUIET = [[1150, 31000]];
export const NAMES = ['士林', '仰德大道', '嶺頭', '山仔后', '陽明山', '陽明公園', '花鐘', '陽明書屋', '竹子湖', '海芋園', '小油坑', '七星山', '百拉卡公路', '三芝', '七股山', '馬槽', '馬槽橋', '八煙', '水中央', '金山', '金山市區', '石門', '萬里', '野柳風景區', '中山樓', '陽明山總站', '中國文化大學', '新北市金山區', '麵店', '早餐', '藥局', '書店', '冰品', '雜貨', '便利商店', '機車修理', '陽明山國家公園', '溫泉', '金包里老街', '北投'];
export const SHIELDS = ['2甲'];
export const CLOSED = [[615, 640, 1], [866, 894, 1], [866, 894, -1], [7688, 7714, 1], [9248, 9274, -1], [9502, 9528, 1], [9956, 9986, -1], [11842, 11868, -1], [12018, 12044, -1], [12728, 12754, -1], [14748, 14774, -1], [16392, 16418, 1], [19232, 19258, 1], [22202, 22228, -1], [29202, 29228, -1], [31542, 31568, -1]];
export const SIGHTS = [
  { name: '士林起點', s: 100, side: '右', note: '福林路起跑，沿街的三到五層樓房' },
  { name: '嶺頭', s: 3575, side: '右', note: '仰德大道半山的聚落與土地公廟' },
  { name: '山仔后美軍宿舍', s: 7560, side: '右', note: '草坪、矮籬與深色斜頂的平房' },
  { name: '中國文化大學', s: 7400, side: '左', note: '山脊上的中國宮殿式校舍，遠景' },
  { name: '陽明山櫻花', s: 9520, side: '右', note: '中山樓入口一帶的櫻花林' },
  { name: '陽明山總站', s: 9970, side: '左', note: '綠白相間的市區公車停靠場' },
  { name: '花鐘路口', s: 10250, side: '左', note: '花鐘在陽明公園內，離本線約 600 公尺，看路牌' },
  { name: '竹子湖海芋田', s: 12950, side: '左', note: '白色海芋、田埂與野菜餐廳' },
  { name: '小油坑噴氣孔', s: 13850, side: '右', note: '灰白與硫黃色的崩壁，白煙直冒' },
  { name: '百拉卡公路口・最高點', s: 14760, side: '左', note: '海拔約 790 公尺，芒草與箭竹隨風倒' },
  { name: '馬槽橋', s: 19400, side: '左', note: '跨越馬槽溪谷的長橋，谷裡有溫泉蒸氣' },
  { name: '大油坑', s: 23000, side: '右', note: '山坡上的硫氣孔，遠景' },
  { name: '八煙水中央', s: 25450, side: '左', note: '石砌梯田、如鏡水面與茅草屋' },
  { name: '金山海景', s: 29000, side: '右', note: '下山一路望向北海岸' },
  { name: '金山', s: 32300, side: '左', note: '終點小鎮街道' },
];
export const DENSE = { 'c-y-city': .15, 'c-y-yangde-pinglin': 1, 'c-y-shanzai-pinglin': .85, 'c-y-park-pinglin': .75, 'c-y-zhuzi': .65, 'c-y-alpine': 0, 'c-y-macao': .6, 'c-y-bayan': .3, 'c-y-huang': .65, 'c-y-jinshan': .2 };
export const OVER = { 'c-y-yangde-pinglin': .85, 'c-y-shanzai-pinglin': .5, 'c-y-park-pinglin': .35, 'c-y-macao': .1, 'c-y-huang': .15 };
export const MIX = {
  'c-y-city': { front: ['tree', 'shrub'], back: ['tree'], low: ['shrub', 'grass'] },
  'c-y-yangde-pinglin': { front: ['tree', 'tree', 'tree', 'bamboo', 'treefern'], back: ['tree', 'tree', 'mound'], low: ['fern', 'shrub', 'fern'] },
  'c-y-shanzai-pinglin': { front: ['tree', 'tree', 'shrub'], back: ['tree', 'mound'], low: ['grass', 'low', 'shrub'] },
  'c-y-park-pinglin': { front: ['tree', 'shrub', 'treefern', 'tree'], back: ['tree', 'mound'], low: ['fern', 'grass', 'shrub'] },
  'c-y-zhuzi': { front: ['tree', 'bamboo', 'shrub'], back: ['tree', 'mound'], low: ['grass', 'fern', 'low'] },
  'c-y-alpine': { front: ['shrub'], back: ['mound'], low: ['grass'] },
  'c-y-macao': { front: ['tree', 'shrub', 'treefern', 'bamboo'], back: ['tree', 'mound'], low: ['fern', 'grass', 'shrub'] },
  'c-y-bayan': { front: ['tree', 'bamboo', 'shrub'], back: ['tree', 'mound'], low: ['grass', 'low'] },
  'c-y-huang': { front: ['tree', 'shrub', 'bamboo', 'canopy'], back: ['tree', 'mound'], low: ['fern', 'grass', 'low'] },
  'c-y-jinshan': { front: ['tree', 'shrub'], back: ['tree'], low: ['grass', 'low'] },
};
export const VSHOPS = ['溫泉旅館', '野菜餐廳', '土雞城', '海芋園', '景觀咖啡', '鴨肉', '地瓜冰', '老街餅舖', '茶藝館', '機車修理', '便利商店', '山藥排骨'];
export const RESORT = [-2, -1];
export const BASINS = [];
export const SHEDS = [];
export const SCREES = [];
export const ORCHARDS = [];
export const SPLITS = [];
export const VILLAGES = [[60, 1100], [31100, 32640]];
export const WALLS = [];
export const LAKE = { from: -1, to: -1, dam: 0, y: () => 0 };
export const HEADING = '北上';
