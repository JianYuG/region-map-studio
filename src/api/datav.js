import GeoJSON from 'ol/format/GeoJSON.js'
import areaTree from 'china-area-data'

const DATAV_HOST = 'https://geo.datav.aliyun.com/areas_v3/bound'
const cache = new Map()

/**
 * 由 china-area-data 构建「adcode -> 行政区」离线索引，用于中文名/编码快速搜索。
 * 根节点为 '86'（中国）。
 */
function buildAreaIndex() {
  const index = []
  const byCode = new Map()

  function walk(code, name, parentCode, level) {
    const item = {
      adcode: String(code),
      name,
      parentCode: parentCode ? String(parentCode) : '',
      level,
      shortName: name.replace(/(特别行政区|自治区|自治州|地区|盟|市|省|县|区)$/g, ''),
    }
    index.push(item)
    byCode.set(item.adcode, item)
    const children = areaTree[String(code)]
    if (children && typeof children === 'object') {
      const nextLevel = level === 'province' ? 'city' : 'district'
      for (const [childCode, childName] of Object.entries(children)) {
        walk(childCode, childName, code, nextLevel)
      }
    }
  }

  const provinces = areaTree['86'] || {}
  for (const [code, name] of Object.entries(provinces)) {
    walk(code, name, '86', 'province')
  }
  return { index, byCode }
}

const { index: AREA_INDEX, byCode: AREA_BY_CODE } = buildAreaIndex()

export function searchAreas(keyword, limit = 20) {
  const q = (keyword || '').trim().toLowerCase()
  if (!q) return []
  const exact = []
  const prefix = []
  const contains = []
  for (const item of AREA_INDEX) {
    const name = item.name.toLowerCase()
    const short = item.shortName.toLowerCase()
    if (item.adcode === q || name === q || short === q) exact.push(item)
    else if (name.startsWith(q) || short.startsWith(q)) prefix.push(item)
    else if (name.includes(q) || short.includes(q) || item.adcode.includes(q)) contains.push(item)
    if (exact.length + prefix.length + contains.length >= limit * 3) break
  }
  return [...exact, ...prefix, ...contains].slice(0, limit)
}

export function getAreaByCode(adcode) {
  return AREA_BY_CODE.get(String(adcode)) || null
}

export function getAllAreas() {
  return AREA_INDEX
}

/**
 * 加载阿里 DataV GeoAtlas 行政边界。
 * withChildren=true -> {adcode}_full.json（含下级区县，如 330100_full）
 * withChildren=false -> {adcode}.json（仅该行政区轮廓，如 330100.json）
 *
 * 坐标系：DataV 数据为 GCJ-02 经纬度，与高德底图同源；以 EPSG:4326 读入并投影到 EPSG:3857 后，
 * 与高德 XYZ 瓦片精确对齐，无需做 GCJ-02<->WGS84 纠偏。
 */
export async function fetchBoundaryGeoJSON(adcode, withChildren = false) {
  const code = String(adcode)
  const url = `${DATAV_HOST}/${code}${withChildren ? '_full' : ''}.json`
  if (cache.has(url)) return cache.get(url)

  // DataV CDN 的 Referer ACL 仅放行 localhost 等白名单来源；局域网 IP 访问时
  // 带 Referer 会返回 403 (denied by Referer ACL)。仅对该请求省略 Referer，
  // 不影响高德瓦片等其他请求。
  const resp = await fetch(url, { referrerPolicy: 'no-referrer' })
  if (!resp.ok) throw new Error(`DataV 边界请求失败 (${resp.status}): ${url}`)
  const data = await resp.json()
  if (!data || data.type !== 'FeatureCollection' || !Array.isArray(data.features)) {
    throw new Error('DataV 返回数据格式异常')
  }
  cache.set(url, data)
  return data
}

/**
 * 读取为 OpenLayers Feature 数组（EPSG:3857）。
 * 保留 100000_JD（九段线）等合规附属要素，不过滤删除。
 */
export function readBoundaryFeatures(geojson) {
  return new GeoJSON().readFeatures(geojson, {
    dataProjection: 'EPSG:4326',
    featureProjection: 'EPSG:3857',
  })
}

export function exportFeatureCollection(features) {
  return new GeoJSON().writeFeaturesObject(features, {
    dataProjection: 'EPSG:4326',
    featureProjection: 'EPSG:3857',
  })
}
