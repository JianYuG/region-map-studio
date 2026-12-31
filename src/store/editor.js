import { reactive } from 'vue'
import { DEFAULT_STYLES } from '../utils/style.js'

const STORAGE_KEY = 'region-analysis-map-studio:v1'
const AMAP_KEY_KEY = 'region-analysis-map-studio:amap-key'

let uid = 1
export function nextId(prefix = 'layer') {
  return `${prefix}_${Date.now().toString(36)}_${uid++}`
}

export const editor = reactive({
  projectName: '分析图',
  layers: [],
  selectedLayerId: null,
  tool: 'select',
  /** 行政区编辑模式：默认关闭，需用户点击顶部「编辑图层」后才允许拖动/改顶点 */
  editMode: false,
  /** 要素字段属性查询：开启后单击地图要素弹出字段属性（含行政区与导入 GeoJSON） */
  queryEnabled: true,
  drawOpts: {
    axisWidth: 14000,
    axisArrow: true,
    arcBend: 0.25,
    arcDirection: 'left',
    smooth: false,
    arrowType: 'triangle',
    arrowPosition: 'end',
    nodeShape: 'ring',
    // 图标样式库：当前选中的预设图标与拖放/放置后的默认颜色、半径
    iconId: '',
    symbolColor: '#ff4d2e',
    symbolSize: 16,
  },
  basemap: {
    type: 'vector',
    visible: true,
    opacity: 1,
    // 矢量（含路网）与影像注记独立控制是否显示
    vectorLabel: true,
    satelliteLabel: true,
    key: localStorage.getItem(AMAP_KEY_KEY) || '',
  },
  legend: {
    enabled: false,
    title: '图例',
    x: 24,
    y: 24,
    bgOpacity: 0.86,
    items: [],
  },
  status: '就绪',
  loading: false,
})

export function setAmapKey(key) {
  editor.basemap.key = (key || '').trim()
  if (editor.basemap.key) localStorage.setItem(AMAP_KEY_KEY, editor.basemap.key)
  else localStorage.removeItem(AMAP_KEY_KEY)
}

export function createLayerMeta({ name, kind, adcode = '', withChildren = false, featureCount = 0 }) {
  return {
    id: nextId(kind),
    name,
    kind,
    visible: true,
    // 行政区默认锁定，须通过顶部「编辑图层」开启编辑模式后才允许编辑
    locked: kind === 'admin',
    // 仅行政区可设为掩膜：开启后底图与其他数据只显示在该行政区范围内
    isMask: false,
    zIndex: 10 + editor.layers.length,
    style: { ...(DEFAULT_STYLES[kind] || {}) },
    adcode,
    withChildren,
    featureCount,
    createdAt: Date.now(),
  }
}

export function getLayerMeta(id) {
  return editor.layers.find((l) => l.id === id) || null
}

export function setStatus(text) {
  editor.status = text
}
