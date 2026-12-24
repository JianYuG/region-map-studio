import Icon from 'ol/style/Icon.js'
import Style from 'ol/style/Style.js'
import PointGeometry from 'ol/geom/Point.js'

/**
 * 全套箭头样式库（SVG 矢量，缩放不失真）
 * 所有箭头默认朝上（北），通过 ol/style/Icon.rotation 旋转到线段方向。
 */
export const ARROW_TYPES = [
  { value: 'triangle', label: '实心三角' },
  { value: 'triangle-outline', label: '空心三角' },
  { value: 'swallow', label: '燕尾箭头' },
  { value: 'chevron', label: 'V 形燕尾' },
  { value: 'double-chevron', label: '双 V 形' },
  { value: 'diamond', label: '菱形箭头' },
  { value: 'circle', label: '圆环箭头' },
  { value: 'dot', label: '圆点箭头' },
  { value: 'bar', label: '横杠端头' },
  { value: 'none', label: '无箭头' },
]

export const ARROW_POSITIONS = [
  { value: 'end', label: '末端' },
  { value: 'start', label: '起点' },
  { value: 'both', label: '双向' },
  { value: 'center', label: '中点' },
  { value: 'spread', label: '沿线均布' },
]

const svgCache = new Map()

function escapeColor(color) {
  return String(color || '#ffffff').replace(/["'<>]/g, '')
}

export function arrowSvgDataUri(type, color, strokeColor = '#ffffff', strokeWidth = 1.5) {
  const c = escapeColor(color)
  const s = escapeColor(strokeColor)
  const sw = Number(strokeWidth) || 1.5
  const key = `${type}|${c}|${s}|${sw}`
  if (svgCache.has(key)) return svgCache.get(key)

  let body = ''
  switch (type) {
    case 'triangle':
      body = `<path d="M20 2 L37 37 L20 29 L3 37 Z" fill="${c}" stroke="${s}" stroke-width="${sw}" stroke-linejoin="round"/>`
      break
    case 'triangle-outline':
      body = `<path d="M20 3 L36 36 L4 36 Z" fill="none" stroke="${c}" stroke-width="${Math.max(3, sw + 2)}" stroke-linejoin="round"/>`
      break
    case 'swallow':
      body = `<path d="M20 2 L38 38 L20 27 L2 38 Z" fill="${c}" stroke="${s}" stroke-width="${sw}" stroke-linejoin="round"/>`
      break
    case 'chevron':
      body = `<path d="M6 10 L20 29 L34 10" fill="none" stroke="${c}" stroke-width="${Math.max(4, sw + 2.5)}" stroke-linecap="round" stroke-linejoin="round"/>`
      break
    case 'double-chevron':
      body = `<path d="M6 6 L20 22 L34 6 M6 20 L20 36 L34 20" fill="none" stroke="${c}" stroke-width="${Math.max(3.5, sw + 2)}" stroke-linecap="round" stroke-linejoin="round"/>`
      break
    case 'diamond':
      body = `<path d="M20 2 L36 20 L20 38 L4 20 Z" fill="${c}" stroke="${s}" stroke-width="${sw}" stroke-linejoin="round"/>`
      break
    case 'circle':
      body = `<circle cx="20" cy="20" r="11" fill="none" stroke="${c}" stroke-width="${Math.max(3.5, sw + 2)}"/><circle cx="20" cy="20" r="3" fill="${c}"/>`
      break
    case 'dot':
      body = `<circle cx="20" cy="20" r="8" fill="${c}" stroke="${s}" stroke-width="${sw}"/>`
      break
    case 'bar':
      body = `<rect x="5" y="14" width="30" height="7" rx="3" fill="${c}" stroke="${s}" stroke-width="${sw}"/>`
      break
    default:
      body = ''
  }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="40" height="40" viewBox="0 0 40 40">${body}</svg>`
  const uri = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`
  svgCache.set(key, uri)
  return uri
}

function getSegmentDirection(geometry, atEnd = true) {
  const coords = geometry.getCoordinates()
  if (!Array.isArray(coords) || coords.length < 2) return null
  if (geometry.getType() === 'MultiLineString') {
    const line = coords[coords.length - 1]
    if (!line || line.length < 2) return null
    const [a, b] = atEnd ? [line[line.length - 2], line[line.length - 1]] : [line[1], line[0]]
    return { dx: b[0] - a[0], dy: b[1] - a[1] }
  }
  const [a, b] = atEnd
    ? [coords[coords.length - 2], coords[coords.length - 1]]
    : [coords[1], coords[0]]
  if (!a || !b) return null
  return { dx: b[0] - a[0], dy: b[1] - a[1] }
}

/** EPSG:3857 中 y 轴朝北，ol Icon rotation 为顺时针（0=朝北） */
function rotationFromVector(dx, dy) {
  return Math.atan2(dx, dy)
}

/**
 * 根据折线几何与箭头配置，返回需要叠加的箭头 Style 数组。
 */
export function buildArrowStyles(geometry, opts = {}, resolution = 1) {
  if (!geometry || !['LineString', 'MultiLineString'].includes(geometry.getType())) return []
  const {
    arrowType = 'triangle',
    arrowPosition = 'end',
    arrowSize = 22,
    arrowColor = '#5cf2c8',
    arrowStroke = '#0b1b24',
    arrowSpacing = 90,
    opacity = 1,
  } = opts

  if (arrowType === 'none' || !arrowType) return []
  const src = arrowSvgDataUri(arrowType, arrowColor, arrowStroke)
  const scale = Math.max(0.2, Number(arrowSize) / 40)
  const makeIcon = (coordinate, rotation) =>
    new Style({
      geometry: new PointGeometry(coordinate),
      image: new Icon({
        src,
        scale,
        anchor: [0.5, 0.12],
        rotation,
        rotateWithView: false,
        opacity,
      }),
    })

  const result = []
  const pushAt = (coordinate, rotation) => {
    if (coordinate && Number.isFinite(rotation)) result.push(makeIcon(coordinate, rotation))
  }

  const length = geometry.getLength()
  const eps = Math.min(0.002, 0.5 / Math.max(length, 1))

  if (arrowPosition === 'spread') {
    const step = Math.max(20, Number(arrowSpacing) || 90) * resolution
    if (length > step * 0.4) {
      const count = Math.max(1, Math.floor(length / step))
      for (let i = 1; i <= count; i++) {
        const t = Math.min(0.995, (i * step) / length)
        const p = geometry.getCoordinateAt(t)
        const p0 = geometry.getCoordinateAt(Math.max(0, t - eps))
        const p1 = geometry.getCoordinateAt(Math.min(1, t + eps))
        pushAt(p, rotationFromVector(p1[0] - p0[0], p1[1] - p0[1]))
      }
    } else {
      const dir = getSegmentDirection(geometry, true)
      if (dir) pushAt(geometry.getCoordinateAt(1), rotationFromVector(dir.dx, dir.dy))
    }
    return result
  }

  if (arrowPosition === 'center') {
    const p = geometry.getCoordinateAt(0.5)
    const p0 = geometry.getCoordinateAt(0.5 - eps)
    const p1 = geometry.getCoordinateAt(0.5 + eps)
    pushAt(p, rotationFromVector(p1[0] - p0[0], p1[1] - p0[1]))
    return result
  }

  if (arrowPosition === 'end' || arrowPosition === 'both') {
    const dir = getSegmentDirection(geometry, true)
    if (dir) pushAt(geometry.getCoordinateAt(1), rotationFromVector(dir.dx, dir.dy))
  }
  if (arrowPosition === 'start' || arrowPosition === 'both') {
    const dir = getSegmentDirection(geometry, false)
    if (dir) pushAt(geometry.getCoordinateAt(0), rotationFromVector(dir.dx, dir.dy))
  }
  return result
}
