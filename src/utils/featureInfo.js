/**
 * 要素字段属性提取：将 OpenLayers Feature 的 properties 转成可直接展示的键值对。
 * 过滤 OpenLayers / 应用内部写入的非业务字段，保留行政区与导入 GeoJSON 的原始字段。
 */
const INTERNAL_KEYS = new Set([
  'geometry',
  'styleOverride',
  'axisLine',
  'rawCoords',
  'smoothApplied',
])

/** 常见行政区字段优先展示，其余按字母序排列 */
const PRIORITY_KEYS = ['name', 'adcode', 'level', 'center', 'centroid', 'parent', 'childrenNum', 'acroutes', 'subFeatureIndex']

export function formatPropertyValue(value) {
  if (value === null || value === undefined || value === '') return '—'
  if (typeof value === 'string') return value
  if (typeof value === 'number' || typeof value === 'boolean') return String(value)
  try {
    return JSON.stringify(value)
  } catch {
    return String(value)
  }
}

export function extractFeatureProperties(feature) {
  const all = feature?.getProperties?.() || {}
  const raw = {}
  for (const [key, value] of Object.entries(all)) {
    if (INTERNAL_KEYS.has(key) || key.startsWith('_')) continue
    raw[key] = value
  }
  const keys = Object.keys(raw).sort((a, b) => {
    const ia = PRIORITY_KEYS.indexOf(a)
    const ib = PRIORITY_KEYS.indexOf(b)
    if (ia !== -1 || ib !== -1) return (ia === -1 ? 999 : ia) - (ib === -1 ? 999 : ib)
    return a.localeCompare(b, 'zh-CN')
  })
  return {
    raw,
    rows: keys.map((key) => ({ key, value: formatPropertyValue(raw[key]) })),
    geometryType: feature?.getGeometry?.()?.getType?.() || '未知几何',
  }
}

/** 根据 GeoJSON 要素几何类型推断编辑图层类型 */
export function guessKindFromGeoJSON(geojson) {
  let features = []
  if (geojson?.type === 'FeatureCollection') features = geojson.features || []
  else if (geojson?.type === 'Feature') features = [geojson]
  else if (geojson?.type && geojson.type.endsWith('Geometry')) features = [{ type: 'Feature', geometry: geojson, properties: {} }]
  else return null

  const type = features.find((f) => f?.geometry?.type)?.geometry?.type || ''
  if (type.includes('Point')) return 'node'
  if (type.includes('LineString')) return 'line'
  if (type.includes('Polygon') || type === 'GeometryCollection') return 'polygon'
  return 'node'
}
