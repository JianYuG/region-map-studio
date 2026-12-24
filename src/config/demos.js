/**
 * 内置示例场景配置。
 * 坐标采用阿里 DataV GeoAtlas 的 adcode（GCJ-02，与高德底图同源）。
 * 每个场景的 cities / axes / links / nodes 均由 loadDemoScene 统一构建，新增场景只需在此追加配置。
 */

export const DEMO_SCENES = [
  {
    id: 'yrd',
    name: '长三角区域协同发展',
    subtitle: '发展主轴 · 弧形联络轴 · 圆环节点',
    description: '以上海为龙头，南京—苏州—上海发展主轴串联沪宁，杭沪、甬沪、宁杭三条弧形联络轴构成一体化格局。',
    tags: ['渐宽发展轴', 'V 形燕尾', '圆环节点', '图例'],
    projectName: '长三角区域协同发展分析图',
    center: [120.25, 31.2],
    zoom: 8,
    legendTitle: '图例',
    cities: [
      { name: '上海市', adcode: '310000', color: '#6ef2b0', glow: '#39ffb6' },
      { name: '苏州市', adcode: '320500', color: '#38e8ff', glow: '#18d4ff' },
      { name: '杭州市', adcode: '330100', color: '#ffb347', glow: '#ff9d2e' },
      { name: '南京市', adcode: '320100', color: '#ff5ea8', glow: '#ff3d94' },
      { name: '宁波市', adcode: '330200', color: '#a78bfa', glow: '#8b5cf6' },
    ],
    axes: [
      { name: '沪宁发展主轴', from: '南京市', via: ['苏州市'], to: '上海市', width: 13000, color: '#38e8ff', glow: '#18d4ff', arrow: true },
    ],
    links: [
      { from: '杭州市', to: '上海市', label: '杭沪联络轴', color: '#ffb347', arrowType: 'chevron', arrowPosition: 'end', bend: 0.18 },
      { from: '宁波市', to: '上海市', label: '甬沪联络轴', color: '#ffb347', arrowType: 'chevron', arrowPosition: 'end', bend: -0.18 },
      { from: '南京市', to: '杭州市', label: '宁杭联络轴', color: '#ffb347', arrowType: 'chevron', arrowPosition: 'end', bend: 0.16 },
    ],
    nodeShape: 'ring',
    title: { text: '长三角区域协同发展格局', at: '苏州市', dy: 115000 },
  },
  {
    id: 'jjj',
    name: '京津冀协同发展',
    subtitle: '双核驱动 · 双向箭头 · 发光节点',
    description: '以北京、天津为双核，京保石与京津唐两条发展轴支撑，搭配双向联络与菱形端头展示产业协同。',
    tags: ['双向箭头', '菱形端头', '发光球节点', '双发展轴'],
    projectName: '京津冀协同发展分析图',
    center: [116.4, 39.1],
    zoom: 8,
    legendTitle: '京津冀图例',
    cities: [
      { name: '北京市', adcode: '110000', color: '#ff6b8b', glow: '#ff3d6e' },
      { name: '天津市', adcode: '120000', color: '#38e8ff', glow: '#18d4ff' },
      { name: '石家庄市', adcode: '130100', color: '#6ef2b0', glow: '#39ffb6' },
      { name: '唐山市', adcode: '130200', color: '#ffb347', glow: '#ff9d2e' },
      { name: '保定市', adcode: '130600', color: '#a78bfa', glow: '#8b5cf6' },
    ],
    axes: [
      { name: '京津发展主轴', from: '北京市', to: '天津市', width: 15000, color: '#38e8ff', glow: '#18d4ff', arrow: true },
      { name: '京保石发展轴', from: '北京市', via: ['保定市'], to: '石家庄市', width: 10000, color: '#ff5ea8', glow: '#ff3d94', arrow: true },
    ],
    links: [
      { from: '石家庄市', to: '天津市', label: '石津产业联络', color: '#6ef2b0', arrowType: 'diamond', arrowPosition: 'end', bend: 0.2 },
      { from: '保定市', to: '北京市', label: '保京双向通勤', color: '#ffb347', arrowType: 'double-chevron', arrowPosition: 'both', bend: -0.16 },
      { from: '唐山市', to: '天津市', label: '唐津港产联动', color: '#ffb347', arrowType: 'swallow', arrowPosition: 'both', bend: 0.22 },
    ],
    nodeShape: 'glow',
    title: { text: '京津冀协同发展格局', at: '北京市', dy: 140000 },
  },
  {
    id: 'gba',
    name: '粤港澳大湾区',
    subtitle: '湾区联动 · 多端头箭头 · 双环节点',
    description: '广州、深圳、中国香港、中国澳门多中心联动，展示实心三角、燕尾、沿线均布与双向箭头组合。',
    tags: ['沿线均布', '燕尾箭头', '双环节点', '多中心'],
    projectName: '粤港澳大湾区协同发展分析图',
    center: [113.6, 22.7],
    zoom: 9,
    legendTitle: '大湾区图例',
    cities: [
      { name: '广州市', adcode: '440100', color: '#6ef2b0', glow: '#39ffb6' },
      { name: '深圳市', adcode: '440300', color: '#38e8ff', glow: '#18d4ff' },
      { name: '珠海市', adcode: '440400', color: '#ffb347', glow: '#ff9d2e' },
      { name: '佛山市', adcode: '440600', color: '#a78bfa', glow: '#8b5cf6' },
      { name: '东莞市', adcode: '441900', color: '#ff5ea8', glow: '#ff3d94' },
      { name: '中国香港', adcode: '810000', color: '#ffd166', glow: '#ffb703' },
      { name: '中国澳门', adcode: '820000', color: '#7dffcf', glow: '#2ee6a8' },
    ],
    axes: [
      { name: '广深港澳发展主轴', from: '广州市', via: ['东莞市', '深圳市'], to: '中国香港', width: 9000, color: '#38e8ff', glow: '#18d4ff', arrow: true },
    ],
    links: [
      { from: '佛山市', to: '广州市', label: '广佛同城化', color: '#6ef2b0', arrowType: 'double-chevron', arrowPosition: 'both', bend: 0.14 },
      { from: '广州市', to: '珠海市', label: '广珠西线', color: '#a78bfa', arrowType: 'swallow', arrowPosition: 'spread', bend: -0.18 },
      { from: '珠海市', to: '中国澳门', label: '珠澳协同', color: '#ffd166', arrowType: 'chevron', arrowPosition: 'both', bend: 0.1 },
      { from: '深圳市', to: '中国香港', label: '深港创新走廊', color: '#ff5ea8', arrowType: 'triangle', arrowPosition: 'both', bend: 0.12 },
    ],
    nodeShape: 'double-ring',
    title: { text: '粤港澳大湾区协同发展', at: '广州市', dy: 110000 },
  },
  {
    id: 'cy',
    name: '成渝双城经济圈',
    subtitle: '双城主轴 · 空心三角 · 星形节点',
    description: '成都与重庆双核联动，绵阳、德阳、宜宾协同支撑，示范空心三角、V 形与横杠端头样式。',
    tags: ['空心三角', '横杠端头', '星形节点', '双城主轴'],
    projectName: '成渝双城经济圈分析图',
    center: [105.3, 30.2],
    zoom: 8,
    legendTitle: '成渝图例',
    cities: [
      { name: '成都市', adcode: '510100', color: '#6ef2b0', glow: '#39ffb6' },
      { name: '重庆市', adcode: '500000', color: '#ff5ea8', glow: '#ff3d94' },
      { name: '绵阳市', adcode: '510700', color: '#38e8ff', glow: '#18d4ff' },
      { name: '德阳市', adcode: '510600', color: '#a78bfa', glow: '#8b5cf6' },
      { name: '宜宾市', adcode: '511500', color: '#ffb347', glow: '#ff9d2e' },
    ],
    axes: [
      { name: '成渝发展主轴', from: '成都市', to: '重庆市', width: 15000, color: '#ff5ea8', glow: '#ff3d94', arrow: true },
    ],
    links: [
      { from: '绵阳市', to: '成都市', label: '绵成科创带', color: '#38e8ff', arrowType: 'triangle-outline', arrowPosition: 'end', bend: 0.16 },
      { from: '德阳市', to: '成都市', label: '德成装备走廊', color: '#a78bfa', arrowType: 'bar', arrowPosition: 'both', bend: -0.14 },
      { from: '成都市', to: '宜宾市', label: '成宜产业轴', color: '#6ef2b0', arrowType: 'double-chevron', arrowPosition: 'end', bend: 0.18 },
      { from: '宜宾市', to: '重庆市', label: '宜渝江海联运', color: '#ffb347', arrowType: 'chevron', arrowPosition: 'end', bend: -0.16 },
    ],
    nodeShape: 'star',
    title: { text: '成渝地区双城经济圈', at: '成都市', dy: 160000 },
  },
  {
    id: 'yangtze',
    name: '长江经济带走廊',
    subtitle: '跨区域大走廊 · 均布箭头 · 直线折线',
    description: '沿江串联上海、南京、武汉、重庆、成都五座核心城市，展示大尺度发展走廊与多段折线箭头。',
    tags: ['跨省走廊', '沿线均布', '折线箭头', '大尺度'],
    projectName: '长江经济带发展走廊分析图',
    center: [112.5, 30.6],
    zoom: 5,
    legendTitle: '长江经济带图例',
    cities: [
      { name: '上海市', adcode: '310000', color: '#6ef2b0', glow: '#39ffb6' },
      { name: '南京市', adcode: '320100', color: '#38e8ff', glow: '#18d4ff' },
      { name: '武汉市', adcode: '420100', color: '#ffb347', glow: '#ff9d2e' },
      { name: '重庆市', adcode: '500000', color: '#ff5ea8', glow: '#ff3d94' },
      { name: '成都市', adcode: '510100', color: '#a78bfa', glow: '#8b5cf6' },
    ],
    axes: [
      { name: '长江经济带发展主轴', from: '上海市', via: ['南京市', '武汉市', '重庆市'], to: '成都市', width: 22000, color: '#38e8ff', glow: '#18d4ff', arrow: true },
    ],
    links: [
      { from: '南京市', to: '武汉市', label: '长江下游协作', color: '#ffb347', arrowType: 'double-chevron', arrowPosition: 'spread', bend: 0.12 },
      { from: '武汉市', to: '重庆市', label: '长江中游协作', color: '#6ef2b0', arrowType: 'chevron', arrowPosition: 'spread', bend: -0.12 },
    ],
    nodeShape: 'hexagon',
    title: { text: '长江经济带发展走廊', at: '武汉市', dy: 260000 },
  },
]

export function getDemoScene(id) {
  return DEMO_SCENES.find((s) => s.id === id) || DEMO_SCENES[0]
}
