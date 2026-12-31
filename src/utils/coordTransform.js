import {
  wgs84togcj02,
  gcj02towgs84Exact,
  gcj02tobd09,
  bd09togcj02,
} from 'coordtransform'

/** 支持的转换方向 */
export const CONVERSION_OPTIONS = [
  { value: 'wgs84-gcj02', label: 'WGS84 → 火星坐标系(GCJ02)' },
  { value: 'gcj02-wgs84', label: '火星坐标系(GCJ02) → WGS84' },
  { value: 'gcj02-bd09', label: '火星坐标系(GCJ02) → 百度坐标系(BD-09)' },
  { value: 'bd09-gcj02', label: '百度坐标系(BD-09) → 火星坐标系(GCJ02)' },
]

const CONVERTERS = {
  'wgs84-gcj02': wgs84togcj02,
  'gcj02-wgs84': gcj02towgs84Exact,
  'gcj02-bd09': gcj02tobd09,
  'bd09-gcj02': bd09togcj02,
}

const GEOJSON_TYPES = new Set([
  'FeatureCollection', 'Feature', 'Point', 'MultiPoint', 'LineString',
  'MultiLineString', 'Polygon', 'MultiPolygon', 'GeometryCollection',
])

export class CoordTransformError extends Error {
  constructor(message, detail = '') {
    super(message)
    this.name = 'CoordTransformError'
    this.detail = detail
  }
}

/** 去除 JSON 中的单行与多行注释，同时保留字符串内的斜杠 */
export function stripJsonComments(text) {
  let out = ''
  let inString = false
  let escaped = false
  const src = String(text || '')
  for (let i = 0; i < src.length; i++) {
    const ch = src[i]
    const next = src[i + 1]
    if (inString) {
      out += ch
      if (escaped) escaped = false
      else if (ch === '\\') escaped = true
      else if (ch === '"') inString = false
      continue
    }
    if (ch === '"') { inString = true; out += ch; continue }
    if (ch === '/' && next === '/') {
      while (i < src.length && src[i] !== '\n') i++
      if (i < src.length) out += '\n'
      continue
    }
    if (ch === '/' && next === '*') {
      i += 2
      while (i < src.length && !(src[i] === '*' && src[i + 1] === '/')) {
        if (src[i] === '\n') out += '\n'
        i++
      }
      i++ // 跳过结尾 '/'
      continue
    }
    out += ch
  }
  return out
}

function isFiniteNumber(v) {
  return (typeof v === 'number' || typeof v === 'string' && v.trim() !== '')
    && Number.isFinite(Number(v))
}

function isPlainObject(v) {
  return v !== null && typeof v === 'object' && !Array.isArray(v)
}

function isFlatObject(v) {
  if (!isPlainObject(v)) return false
  return Object.values(v).every((val) => val === null || ['string', 'number', 'boolean'].includes(typeof val))
}

function isCoordPair(v) {
  return Array.isArray(v) && v.length >= 2 && isFiniteNumber(v[0]) && isFiniteNumber(v[1])
}

/** 解析输入文本，返回数据类型与数据体；格式不符时抛出 CoordTransformError */
export function parseCoordInput(text) {
  let clean = stripJsonComments(text).trim()
  if (!clean) throw new CoordTransformError('请输入需要转换的坐标数据', '支持坐标数组、坐标对象 / 对象数组或标准 GeoJSON。')

  // 兼容类似 "121.13174,\n27.79029" 的单个坐标对写法
  if (/^-?\d+(?:\.\d+)?\s*[,，]\s*-?\d+(?:\.\d+)?\s*[,，]?\s*$/.test(clean)) {
    clean = `[${clean.replace(/[，]/g, ',').replace(/,\s*$/, '')}]`
  }

  let data
  try {
    data = JSON.parse(clean)
  } catch (err) {
    throw new CoordTransformError('JSON 格式不正确，无法解析', err.message)
  }

  if (data === null || data === undefined) {
    throw new CoordTransformError('数据内容为空', '请输入有效的坐标数组、坐标对象或 GeoJSON。')
  }

  // 1) 标准 GeoJSON
  if (isPlainObject(data) && typeof data.type === 'string' && GEOJSON_TYPES.has(data.type)) {
    return { kind: 'geojson', data }
  }

  // 2) 单个坐标对 [lng, lat]
  if (isCoordPair(data) && data.every((v) => typeof v === 'number' || typeof v === 'string')) {
    if (data.length === 2) return { kind: 'pair', data }
  }

  // 3) 坐标对数组 [[lng, lat], ...]
  if (Array.isArray(data) && data.length > 0 && data.every(isCoordPair)) {
    return { kind: 'pairs', data }
  }

  // 4) 坐标对象 / 非嵌套对象数组：需要用户指定经纬度字段
  if (isFlatObject(data)) {
    return { kind: 'objects', data: [data], single: true, fields: Object.keys(data) }
  }
  if (Array.isArray(data) && data.length > 0 && data.every(isFlatObject)) {
    const fields = [...new Set(data.flatMap((item) => Object.keys(item)))]
    return { kind: 'objects', data, single: false, fields }
  }

  throw new CoordTransformError(
    '数据格式不符合要求',
    '仅支持：① 单个坐标对 [lng, lat]；② 坐标对数组 [[lng, lat], ...]；③ 不含嵌套的对象或对象数组（需指定经纬度字段）；④ 标准 GeoJSON。',
  )
}

function convertOne(lng, lat, direction, context = '') {
  const fn = CONVERTERS[direction]
  if (!fn) throw new CoordTransformError('未知的转换方向', `direction=${direction}`)
  const numLng = Number(lng)
  const numLat = Number(lat)
  if (!Number.isFinite(numLng) || !Number.isFinite(numLat)) {
    throw new CoordTransformError('坐标值必须是有效数字', `${context} 经度=${lng}，纬度=${lat}`)
  }
  if (numLng < -180 || numLng > 180 || numLat < -90 || numLat > 90) {
    throw new CoordTransformError('坐标值超出经纬度范围', `${context} 经度需在 -180~180，纬度需在 -90~90；当前 [${numLng}, ${numLat}]`)
  }
  const [outLng, outLat] = fn(numLng, numLat)
  if (!Number.isFinite(outLng) || !Number.isFinite(outLat)) {
    throw new CoordTransformError('坐标转换失败', `${context} 无法得到有效的转换结果`)
  }
  return [outLng, outLat]
}

function transformGeoJSONNode(node, direction, key) {
  if (Array.isArray(node)) {
    // GeoJSON bbox: [minLng, minLat, maxLng, maxLat]
    if (key === 'bbox' && node.length === 4 && node.every(isFiniteNumber)) {
      const [minLng, minLat] = convertOne(node[0], node[1], direction, 'bbox 左下角')
      const [maxLng, maxLat] = convertOne(node[2], node[3], direction, 'bbox 右上角')
      return [minLng, minLat, maxLng, maxLat]
    }
    if (isCoordPair(node)) {
      const [lng, lat] = convertOne(node[0], node[1], direction)
      return [lng, lat, ...node.slice(2)]
    }
    return node.map((item) => transformGeoJSONNode(item, direction))
  }
  if (isPlainObject(node)) {
    const out = {}
    for (const [k, v] of Object.entries(node)) out[k] = transformGeoJSONNode(v, direction, k)
    return out
  }
  return node
}

/** 按字段对转换对象数据，严格保留原字段名与结构 */
function transformObjects(items, direction, fieldPairs) {
  if (!Array.isArray(fieldPairs) || !fieldPairs.length) {
    throw new CoordTransformError('请先指定经纬度字段', '至少需要一个坐标对，且每个坐标对都要选择经度与纬度字段。')
  }
  return items.map((item, index) => {
    const out = { ...item }
    for (const pair of fieldPairs) {
      if (!pair.lng || !pair.lat) {
        throw new CoordTransformError('坐标对的经/纬度字段未选择完整', '请为每个坐标对同时选择经度字段与纬度字段。')
      }
      if (pair.lng === pair.lat) {
        throw new CoordTransformError('经度字段与纬度字段不能相同', `坐标对「${pair.lng}」被同时指定为经度和纬度。`)
      }
      if (!(pair.lng in item) || !(pair.lat in item)) {
        throw new CoordTransformError('指定的字段在数据中不存在', `第 ${index + 1} 条记录缺少字段「${!(pair.lng in item) ? pair.lng : pair.lat}」。`)
      }
      const [lng, lat] = convertOne(item[pair.lng], item[pair.lat], direction, `第 ${index + 1} 条记录`)
      // 原字段为字符串时保持字符串类型，其余写回数值
      out[pair.lng] = typeof item[pair.lng] === 'string' ? String(lng) : lng
      out[pair.lat] = typeof item[pair.lat] === 'string' ? String(lat) : lat
    }
    return out
  })
}

/**
 * 执行坐标转换。
 * @param {object} parsed parseCoordInput 的返回结果
 * @param {string} direction CONVERSION_OPTIONS 中的 value
 * @param {Array<{lng:string, lat:string}>} fieldPairs 对象数据所需的字段映射
 * @returns {{ text: string, count: number }}
 */
export function convertParsed(parsed, direction, fieldPairs = []) {
  if (!CONVERTERS[direction]) throw new CoordTransformError('未知的转换方向', `direction=${direction}`)
  let result
  let count = 1
  if (parsed.kind === 'pair') {
    result = convertOne(parsed.data[0], parsed.data[1], direction)
  } else if (parsed.kind === 'pairs') {
    count = parsed.data.length
    result = parsed.data.map((p, i) => convertOne(p[0], p[1], direction, `第 ${i + 1} 个坐标对`))
  } else if (parsed.kind === 'geojson') {
    result = transformGeoJSONNode(parsed.data, direction)
    count = result.type === 'FeatureCollection' ? (result.features?.length || 0) : 1
  } else if (parsed.kind === 'objects') {
    count = parsed.data.length
    const converted = transformObjects(parsed.data, direction, fieldPairs)
    result = parsed.single ? converted[0] : converted
  } else {
    throw new CoordTransformError('不支持的数据类型', parsed.kind)
  }
  const text = parsed.kind === 'pair'
    ? `[${result[0]}, ${result[1]}]`
    : JSON.stringify(result, null, 2)
  return { text, count }
}

/** 根据字段名猜测默认经纬度字段（仅高置信度匹配时自动预选） */
export function guessFieldPairs(fields) {
  const lngRe = /^(lng|lon|long|longitude|x|经度)$/i
  const latRe = /^(lat|latitude|y|纬度)$/i
  const lng = fields.find((f) => lngRe.test(f.trim()))
  const lat = fields.find((f) => latRe.test(f.trim()))
  if (lng && lat && lng !== lat) return [{ lng, lat }]
  const prefixedLng = fields.find((f) => /(?:lng|lon|longitude)$/i.test(f))
  const matchingLat = prefixedLng && fields.find((f) => f === prefixedLng.replace(
    /(?:lng|lon|longitude)$/i,
    (m) => (m[0] === m[0].toUpperCase() ? 'Lat' : 'lat'),
  ))
  if (prefixedLng && matchingLat) return [{ lng: prefixedLng, lat: matchingLat }]
  return [{ lng: '', lat: '' }]
}
