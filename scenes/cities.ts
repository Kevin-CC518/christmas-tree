export type LandmarkKind =
  | 'tower'
  | 'pearl'
  | 'pagoda'
  | 'gate'
  | 'temple'
  | 'bridge'
  | 'dome'
  | 'skyscraper'
  | 'twin'
  | 'wheel'
  | 'spiral'
  | 'needle'
  | 'arch';

export interface CityLandmark {
  kind: LandmarkKind;
  /** 地标高度，单位与场景坐标一致（约 4–7） */
  height: number;
  /** 结构主色 */
  tint: string;
  /** 灯光/发光强调色 */
  glow: string;
  /** 地标名，仅用于展示 */
  label: string;
}

export interface CityPreset {
  id: string;
  name: string;
  region: string;
  landmark: CityLandmark;
}

function landmark(
  kind: LandmarkKind,
  height: number,
  tint: string,
  glow: string,
  label: string
): CityLandmark {
  return { kind, height, tint, glow, label };
}

/**
 * 覆盖 4 直辖市 + 27 个省会/自治区首府 + 5 个副省级非省会城市 + 港澳台。
 * 每座城市使用一个程序化低多边形地标做识别符号。
 */
export const CITIES: CityPreset[] = [
  // 华北
  { id: 'beijing', name: '北京', region: '华北', landmark: landmark('gate', 5.0, '#b03a2e', '#ffd166', '天安门') },
  { id: 'tianjin', name: '天津', region: '华北', landmark: landmark('wheel', 5.4, '#d8e6f2', '#7fd6ff', '天津之眼') },
  { id: 'shijiazhuang', name: '石家庄', region: '华北', landmark: landmark('tower', 6.0, '#b9c7d6', '#9be7ff', '电视塔') },
  { id: 'taiyuan', name: '太原', region: '华北', landmark: landmark('twin', 5.6, '#c9b79c', '#ffb86b', '双塔寺') },
  { id: 'hohhot', name: '呼和浩特', region: '华北', landmark: landmark('temple', 4.8, '#d9c08a', '#ffc04d', '大召寺') },

  // 东北
  { id: 'shenyang', name: '沈阳', region: '东北', landmark: landmark('gate', 4.6, '#a8322a', '#ffcb6b', '沈阳故宫') },
  { id: 'dalian', name: '大连', region: '东北', landmark: landmark('bridge', 4.6, '#a9c1d8', '#7fd6ff', '星海湾大桥') },
  { id: 'changchun', name: '长春', region: '东北', landmark: landmark('tower', 5.8, '#b7c7d8', '#9be7ff', '吉林广播电视塔') },
  { id: 'harbin', name: '哈尔滨', region: '东北', landmark: landmark('dome', 5.0, '#7fae9a', '#ffd27f', '圣索菲亚教堂') },

  // 华东
  { id: 'shanghai', name: '上海', region: '华东', landmark: landmark('pearl', 7.0, '#d6ecff', '#ff6ad5', '东方明珠') },
  { id: 'nanjing', name: '南京', region: '华东', landmark: landmark('bridge', 4.8, '#b8b8bc', '#ffd166', '长江大桥') },
  { id: 'hangzhou', name: '杭州', region: '华东', landmark: landmark('pagoda', 5.4, '#c8a06a', '#ffcf8a', '雷峰塔') },
  { id: 'hefei', name: '合肥', region: '华东', landmark: landmark('tower', 6.0, '#bcc9d8', '#8fe3ff', '安徽广播电视塔') },
  { id: 'fuzhou', name: '福州', region: '华东', landmark: landmark('gate', 4.6, '#b23a30', '#ffcc6b', '镇海楼') },
  { id: 'xiamen', name: '厦门', region: '华东', landmark: landmark('twin', 6.2, '#cfe0ef', '#7fd6ff', '世茂双子塔') },
  { id: 'nanchang', name: '南昌', region: '华东', landmark: landmark('gate', 5.0, '#a8382c', '#ffc45c', '滕王阁') },
  { id: 'jinan', name: '济南', region: '华东', landmark: landmark('needle', 5.2, '#9fd6e8', '#5ad6ff', '泉标') },
  { id: 'qingdao', name: '青岛', region: '华东', landmark: landmark('spiral', 4.6, '#c0392b', '#ff7a59', '五月的风') },
  { id: 'ningbo', name: '宁波', region: '华东', landmark: landmark('skyscraper', 5.6, '#c9d6e2', '#9be7ff', '中银大厦') },

  // 华中
  { id: 'zhengzhou', name: '郑州', region: '华中', landmark: landmark('tower', 6.0, '#c7d2dc', '#9be7ff', '中原福塔') },
  { id: 'wuhan', name: '武汉', region: '华中', landmark: landmark('pagoda', 5.4, '#d9a441', '#ffcf6b', '黄鹤楼') },
  { id: 'changsha', name: '长沙', region: '华中', landmark: landmark('skyscraper', 6.6, '#c6d3df', '#7fd6ff', '国金中心') },

  // 华南
  { id: 'guangzhou', name: '广州', region: '华南', landmark: landmark('tower', 6.8, '#d9e6f2', '#ff5fa2', '广州塔') },
  { id: 'shenzhen', name: '深圳', region: '华南', landmark: landmark('skyscraper', 7.0, '#b9c8d8', '#7fd6ff', '平安金融中心') },
  { id: 'nanning', name: '南宁', region: '华南', landmark: landmark('dome', 4.8, '#d8dfe8', '#8fe3ff', '国际会展中心') },
  { id: 'haikou', name: '海口', region: '华南', landmark: landmark('bridge', 4.4, '#b6c8d6', '#7fd6ff', '世纪大桥') },

  // 西南
  { id: 'chongqing', name: '重庆', region: '西南', landmark: landmark('gate', 4.8, '#b23a30', '#ffb347', '洪崖洞') },
  { id: 'chengdu', name: '成都', region: '西南', landmark: landmark('tower', 6.2, '#c3d0dc', '#9be7ff', '天府熊猫塔') },
  { id: 'guiyang', name: '贵阳', region: '西南', landmark: landmark('gate', 4.4, '#b23a30', '#ffcb6b', '甲秀楼') },
  { id: 'kunming', name: '昆明', region: '西南', landmark: landmark('gate', 4.6, '#c9a24a', '#ffd166', '金马碧鸡坊') },
  { id: 'lhasa', name: '拉萨', region: '西南', landmark: landmark('dome', 5.2, '#d8d2c4', '#ffd27f', '布达拉宫') },

  // 西北
  { id: 'xian', name: '西安', region: '西北', landmark: landmark('pagoda', 5.6, '#c8a879', '#ffcf8a', '大雁塔') },
  { id: 'lanzhou', name: '兰州', region: '西北', landmark: landmark('bridge', 4.4, '#9fb4c6', '#7fd6ff', '中山桥') },
  { id: 'xining', name: '西宁', region: '西北', landmark: landmark('temple', 4.6, '#c9b07a', '#ffc04d', '塔尔寺') },
  { id: 'yinchuan', name: '银川', region: '西北', landmark: landmark('gate', 4.4, '#b23a30', '#ffcb6b', '鼓楼') },
  { id: 'urumqi', name: '乌鲁木齐', region: '西北', landmark: landmark('dome', 4.8, '#c9a24a', '#ffd166', '国际大巴扎') },

  // 港澳台
  { id: 'hongkong', name: '香港', region: '港澳台', landmark: landmark('skyscraper', 6.4, '#c7d6e2', '#9be7ff', '中银大厦') },
  { id: 'macau', name: '澳门', region: '港澳台', landmark: landmark('arch', 4.8, '#cdbb9a', '#ffd27f', '大三巴牌坊') },
  { id: 'taipei', name: '台北', region: '港澳台', landmark: landmark('skyscraper', 7.0, '#b9c8d8', '#8fe3ff', '台北 101') },
];

const REGION_ORDER = ['华北', '东北', '华东', '华中', '华南', '西南', '西北', '港澳台'];

export const CITY_GROUPS: { region: string; cities: CityPreset[] }[] = REGION_ORDER
  .map((region) => ({ region, cities: CITIES.filter((city) => city.region === region) }))
  .filter((group) => group.cities.length > 0);

export const DEFAULT_CITY_ID = 'shanghai';

export function getCity(id: string | null | undefined): CityPreset {
  if (id) {
    const found = CITIES.find((city) => city.id === id);
    if (found) return found;
  }
  return CITIES.find((city) => city.id === DEFAULT_CITY_ID) ?? CITIES[0];
}
