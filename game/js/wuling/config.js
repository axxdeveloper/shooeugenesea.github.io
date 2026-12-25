export const DATA = { json: 'wuling/wuling.json', bin: 'wuling/wuling.bin', relief: 'wuling/relief_wuling.bin' };
export const META = { key: 'wuling.', title: '武嶺公路', sub: '埔里到武嶺再下大禹嶺 62 公里；遊戲路線，不是行車導航', fullName: '全程 埔里 → 大禹嶺', fullKm: '62 km', endName: '大禹嶺', counties: [[0, '南投縣'], [57800, '花蓮縣']] };
export const FILL = true;
export const GORGE = [-2, -1];
export const inGorge = () => false;
export const SLOPE = s => s > 28500 || s > 14700 && s < 17300;
export const WARM = [200, 16100, 21600, 29700, 31500, 41000, 50700, 52690];
export const BLURB = ["地理中心出發，沿眉溪進山","人止關峽谷、霧社，髮夾彎上清境","歐式山莊與松林之間","箭竹草坡直上公路最高點","加賽段：合歡山下坡到大禹嶺"];
export const REGIONS = [[0,"c-w-puli","埔里盆地"],[7,"c-w-meixi","眉溪河谷"],[14.5,"c-w-renzhi","人止關"],[17.5,"c-w-wushe","霧社"],[23.5,"c-w-climb","春陽-幼獅"],[29,"c-w-qingjing","清境"],[35.5,"c-w-conifer","梅峰-翠峰"],[43,"c-w-pine","鳶峰-昆陽"],[50.5,"c-w-alpine","合歡高山"]];
export const DAY = [[0,0.1],[22,0.14],[40,0.2],[53,0.3],[63,0.4]];
export const FOG = [[0,500,30000],[18,300,22000],[34,200,16000],[38,40,1400],[42,5,330],[45,8,380],[47.5,10,420],[49.6,60,2400],[52,300,30000],[53.5,500,45000],[57,200,20000],[63,150,16000]];
export const ZONES = [[60,2500,"puli"],[3000,4200,"farm"],[4200,4700,"village"],[10800,11300,"village"],[21450,22050,"pinglin"]];
export const NAMES = ['青青草原', '景觀民宿', '鳶峰觀景台', '武嶺瞭望臺', '埔里', '人止關', '霧社', '春陽', '清境', '梅峰', '翠峰', '鳶峰', '昆陽', '武嶺', '小風口', '大禹嶺', '合歡山', '台灣地理中心', '仁', '愛', '鄉', '合歡山國際暗空公園', '清境旅遊服務中心', '海拔 3275 公尺', '台灣公路最高點', '雪季管制站', '松雪樓', '合歡尖山', '開路紀念碑', '霧社紀念公園', '高山咖啡', '山莊民宿'];
export const SHIELDS = ["14","14甲"];
export const CLOSED = [];
export const SIGHTS = [
  {"name": "台灣地理中心碑","s": 0,"side": "右","note": "虎頭山腳的紀念園區入口（起點）；碑體外觀未以照片查證"},
  {"name": "人止關","s": 16210,"side": "右","note": "兩側高聳灰褐岩壁夾眉溪峽谷，前後有明隧道（外觀未以照片查證）"},
  {"name": "仁愛鄉觀光路牌柱","s": 21120,"side": "右","note": "米白色高立柱寫「仁愛鄉」直書、紅色太陽與藍色人形圖案，旁有解說看板"},
  {"name": "霧社事件紀念群像","s": 21475,"side": "左","note": "深色青銅群像立於灰色基座，樹林公園（路邊是否看得到未查證）"},
  {"name": "霧社市街","s": 21650,"side": "左","note": "彎道兩側二至四層灰舊街屋、紅白招牌、路邊停車，背後深綠山"},
  {"name": "萬大水庫遠眺","s": 22795,"side": "右","note": "青綠水庫、灰白淤積灘，層層藍灰山嶺與鱗狀雲"},
  {"name": "清境歐式山莊","s": 29430,"side": "右","note": "深棕斜屋頂山莊立在綠樹坡頂，背後多層淡藍山脈"},
  {"name": "清境超商","s": 29565,"side": "右","note": "長石階上的超商，兩側綠籬與紅色直幡、高大針葉樹"},
  {"name": "清境湖畔花園","s": 29750,"side": "右","note": "深綠湖面、落羽松步道、兩座灰尖塔屋頂建築"},
  {"name": "清境旅遊服務中心","s": 29875,"side": "左","note": "鮮黃高招牌柱、乳牛黑白斑外牆、路邊停車格"},
  {"name": "青青草原","s": 31480,"side": "左","note": "開闊黃綠草坡、成群白色綿羊、一排深綠針葉樹，遠山藍綠（草原在路旁上坡）"},
  {"name": "翠峰","s": 39245,"side": "左","note": "雪季管制站與小聚落（外觀未查證）"},
  {"name": "鳶峰觀景台","s": 45605,"side": "右","note": "黑色弧形牆面白字「合歡山國際暗空公園」與金字「鳶峰」、上方白鐵欄杆、淺色地磚"},
  {"name": "昆陽","s": 50595,"side": "左","note": "高山停車場與低矮建物，四周黃綠箭竹坡（外觀未以近照查證）"},
  {"name": "合歡山主峰","s": 52470,"side": "左","note": "圓緩草坡高山（遠景，約 570 m 外）"},
  {"name": "武嶺停車場與合歡山坡","s": 52630,"side": "左","note": "紅磚色停車場、石砌階梯通往觀景亭，背後深綠矮草圓丘常籠雲霧"},
  {"name": "武嶺亭（終點標）","s": 52730,"side": "左","note": "紅色琉璃瓦飛簷小亭，白色大理石碑黑字「武嶺」「海拔3275高標」，黃藍邊飾，紅磚鋪面、灰欄杆"},
  {"name": "合歡山稜線","s": 53095,"side": "右","note": "黃綠箭竹草坡、深色冷杉林帶、層層藍灰稜線"},
  {"name": "松雪樓","s": 54085,"side": "右","note": "山坡上的高山山莊，灰牆深色屋頂（顏色未查證）"},
  {"name": "合歡尖山","s": 54375,"side": "左","note": "草坡尖錐山頭"},
  {"name": "小風口","s": 57710,"side": "右","note": "停車場與管理站（外觀未查證），看合歡北側山谷"},
  {"name": "大禹嶺・開路紀念碑","s": 62535,"side": "左","note": "台8與台14甲交會口、隧道洞口與紀念碑（外觀未查證）"},
];
export const DENSE = {"c-w-puli": 0.5,"c-w-meixi": 0.8,"c-w-renzhi": 0.5,"c-w-wushe": 0.7,"c-w-climb": 0.7,"c-w-qingjing": 0.22,"c-w-conifer": 0.6,"c-w-pine": 0.22,"c-w-alpine": 0};
export const OVER = {"c-w-meixi": 0.3,"c-w-renzhi": 0.2,"c-w-conifer": 0.3};
export const MIX = {"c-w-puli": {"front": ["tree","betel","banana","shrub"],"back": ["tree","mound"],"low": ["grass","low","grass"]},"c-w-meixi": {"front": ["tree","canopy","bamboo","betel","shrub"],"back": ["tree","bamboo","mound"],"low": ["grass","fern","low"]},"c-w-renzhi": {"front": ["tree","shrub","treefern"],"back": ["mound","tree"],"low": ["fern","grass","shrub"]},"c-w-wushe": {"front": ["tree","shrub","bamboo"],"back": ["tree","mound"],"low": ["grass","low","shrub"]},"c-w-climb": {"front": ["tree","shrub","shrub"],"back": ["tree","mound"],"low": ["grass","low","shrub"]},"c-w-qingjing": {"front": ["tree","shrub"],"back": ["mound","tree"],"low": ["grass","grass","grass","low"]},"c-w-conifer": {"front": ["tree","tree","shrub"],"back": ["tree","tree","mound"],"low": ["grass","fern","low"]},"c-w-pine": {"front": ["tree","shrub","dead"],"back": ["mound","tree"],"low": ["grass","grass","low"]},"c-w-alpine": {"front": ["shrub","shrub","dead"],"back": ["mound","shrub"],"low": ["grass","grass","grass","low"]}};
export const VSHOPS = ["高山茶行","溫泉旅館","歐式民宿","高冷蔬菜","蜜蘋果","水蜜桃","小吃店","便利商店","機車修理","紹興香腸","咖啡"];
export const RESORT = [-2,-1];
export const BASINS = [];
export const SHEDS = [];
export const SCREES = [];
export const ORCHARDS = [[24000,29000,0.5],[33900,38000,0.4]];
export const SPLITS = [];
export const VILLAGES = [[60,2500],[21450,22050]];
export const WALLS = [];
export const LAKE = { from: -1, to: -1, dam: 0, y: () => 0 };
