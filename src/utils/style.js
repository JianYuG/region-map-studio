import Style from 'ol/style/Style.js'
import Icon from 'ol/style/Icon.js'
import Text from 'ol/style/Text.js'
import Fill from 'ol/style/Fill.js'
import Stroke from 'ol/style/Stroke.js'
import Point from 'ol/geom/Point.js'
import { fromLonLat } from 'ol/proj.js'
import { buildArrowStyles } from './arrow.js'
import { getIconById } from './symbolLibrary.js'

export const NODE_SHAPES = [
  { value: 'ring', label: '圆环' },
  { value: 'circle', label: '实心圆' },
  { value: 'ellipse', label: '椭圆' },
  { value: 'double-ring', label: '双环' },
  { value: 'glow', label: '发光球' },
  { value: 'diamond', label: '菱形' },
  { value: 'star', label: '星形' },
  { value: 'hexagon', label: '六边形' },
]

export const DEFAULT_STYLES = {
  admin: {
    fillColor: '#6ef2b0',
    fillOpacity: 0.16,
    strokeColor: '#7dffcf',
    strokeWidth: 2,
    glowColor: '#39ffb6',
    glowBlur: 14,
    dash: [],
    showLabel: true,
    labelColor: '#e8fff5',
    labelSize: 13,
  },
  polygon: {
    fillColor: '#33d1ff',
    fillOpacity: 0.22,
    strokeColor: '#66e6ff',
    strokeWidth: 2,
    glowColor: '#28c8ff',
    glowBlur: 16,
    dash: [],
    showLabel: false,
    labelColor: '#ffffff',
    labelSize: 13,
  },
  axis: {
    fillColor: '#38e8ff',
    fillOpacity: 0.34,
    strokeColor: '#8df6ff',
    strokeWidth: 1.5,
    glowColor: '#18d4ff',
    glowBlur: 18,
    dash: [],
    showLabel: false,
    labelColor: '#ffffff',
    labelSize: 13,
    arrowType: 'swallow',
    arrowColor: '#8df6ff',
    arrowSize: 26,
  },
  line: {
    color: '#ffb347',
    width: 3,
    opacity: 1,
    dash: [],
    glowColor: '#ff9d2e',
    glowBlur: 10,
    arrowType: 'triangle',
    arrowPosition: 'end',
    arrowSize: 22,
    arrowColor: '#ffb347',
    arrowStroke: '#0b1b24',
    arrowSpacing: 90,
    smooth: false,
  },
  node: {
    shape: 'ring',
    iconId: '',
    radius: 18,
    radiusY: 12,
    color: '#ff5ea8',
    strokeColor: '#ffd3e8',
    strokeWidth: 2,
    opacity: 1,
    glowBlur: 12,
    rotation: 0,
    label: '',
    labelColor: '#ffffff',
    labelSize: 13,
    labelBg: false,
  },
  text: {
    text: '说明文字',
    fontSize: 15,
    color: '#ffffff',
    bold: true,
    haloColor: '#07141c',
    haloWidth: 3,
    bgColor: '',
    offsetX: 0,
    offsetY: 0,
    rotation: 0,
  },
}

function hexToRgba(hex, alpha = 1) {
  if (!hex) return `rgba(255,255,255,${alpha})`
  if (hex.startsWith('rgba') || hex.startsWith('rgb')) return hex
  const clean = String(hex).replace('#', '')
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean
  const num = parseInt(full, 16)
  if (Number.isNaN(num)) return `rgba(255,255,255,${alpha})`
  const r = (num >> 16) & 255
  const g = (num >> 8) & 255
  const b = num & 255
  return `rgba(${r},${g},${b},${alpha})`
}

function collectPaths(coords, out = []) {
  if (!Array.isArray(coords) || coords.length === 0) return out
  if (Array.isArray(coords[0]) && typeof coords[0][0] === 'number' && typeof coords[0][1] === 'number') {
    out.push(coords)
    return out
  }
  for (const child of coords) collectPaths(child, out)
  return out
}

/** 自定义 Canvas renderer：实现荧光边界、柔和填充与边缘模糊度 */
function createGlowRenderer(opts, isPolygon) {
  const {
    fillColor = '#38e8ff',
    fillOpacity = 0.2,
    strokeColor = '#7dffcf',
    strokeWidth = 2,
    glowColor = '#39ffb6',
    glowBlur = 12,
    dash = [],
    opacity = 1,
  } = opts

  return (coordinates, state) => {
    const ctx = state.context
    const paths = collectPaths(coordinates)
    if (!paths.length) return
    const ratio = state.pixelRatio || 1
    ctx.save()
    ctx.globalAlpha = opacity
    ctx.beginPath()
    for (const pts of paths) {
      if (!pts || pts.length < 2) continue
      ctx.moveTo(pts[0][0], pts[0][1])
      for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1])
      if (isPolygon) ctx.closePath()
    }
    if (isPolygon && fillOpacity > 0) {
      ctx.fillStyle = hexToRgba(fillColor, fillOpacity)
      ctx.fill('evenodd')
    }
    if (strokeWidth > 0 || glowBlur > 0) {
      // 多层发光模拟荧光边界 + 边缘模糊
      if (glowBlur > 0) {
        ctx.shadowColor = hexToRgba(glowColor, 0.95)
        ctx.shadowBlur = glowBlur * 2 * ratio
        ctx.strokeStyle = hexToRgba(glowColor, 0.55)
        ctx.lineWidth = strokeWidth + 2
        ctx.stroke()
        ctx.shadowBlur = glowBlur * ratio
        ctx.strokeStyle = hexToRgba(glowColor, 0.85)
        ctx.lineWidth = strokeWidth + 0.5
        ctx.stroke()
        ctx.shadowBlur = 0
      }
      if (strokeWidth > 0) {
        ctx.setLineDash(Array.isArray(dash) && dash.length ? dash : [])
        ctx.strokeStyle = hexToRgba(strokeColor, 1)
        ctx.lineWidth = strokeWidth
        ctx.lineJoin = 'round'
        ctx.lineCap = 'round'
        ctx.stroke()
      }
    }
    ctx.restore()
  }
}

const nodeSvgCache = new Map()

function nodeSvg(meta) {
  const s = { ...DEFAULT_STYLES.node, ...meta }
  const key = JSON.stringify([
    s.shape, s.iconId, s.radius, s.radiusY, s.color, s.strokeColor, s.strokeWidth, s.glowBlur, s.opacity,
  ])
  if (nodeSvgCache.has(key)) return nodeSvgCache.get(key) // { uri, size }

  const r = Math.max(4, Number(s.radius) || 18)
  const ry = Math.max(4, Number(s.radiusY) || r)
  const rx = r
  const c = s.color
  const sc = s.strokeColor
  const sw = Number(s.strokeWidth) || 2
  const pad = 12 + (Number(s.glowBlur) || 0) * 0.6
  const maxR = Math.max(rx, ry)
  const size = Math.ceil((maxR + pad) * 2)
  const cx = size / 2
  const cy = size / 2
  const filterId = 'g'
  let body = ''

  switch (s.shape) {
    case 'ring':
      body = `<circle cx="${cx}" cy="${cy}" r="${rx}" fill="none" stroke="${c}" stroke-width="${sw + 2}"/>`
      break
    case 'circle':
      body = `<circle cx="${cx}" cy="${cy}" r="${rx}" fill="${c}" stroke="${sc}" stroke-width="${sw}"/>`
      break
    case 'ellipse':
      body = `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="${hexToRgba(c, 0.18)}" stroke="${c}" stroke-width="${sw + 2}"/>`
      break
    case 'double-ring':
      body = `<circle cx="${cx}" cy="${cy}" r="${rx}" fill="none" stroke="${c}" stroke-width="${sw + 1}"/><circle cx="${cx}" cy="${cy}" r="${rx * 0.62}" fill="${hexToRgba(c, 0.25)}" stroke="${sc}" stroke-width="${sw}"/>`
      break
    case 'glow':
      body = `<circle cx="${cx}" cy="${cy}" r="${rx}" fill="url(#rg)"/><circle cx="${cx}" cy="${cy}" r="${rx * 0.35}" fill="#ffffff"/>`
      break
    case 'diamond':
      body = `<path d="M${cx} ${cy - ry} L${cx + rx} ${cy} L${cx} ${cy + ry} L${cx - rx} ${cy} Z" fill="${hexToRgba(c, 0.32)}" stroke="${c}" stroke-width="${sw + 1}"/>`
      break
    case 'star': {
      const pts = []
      for (let i = 0; i < 10; i++) {
        const ang = (Math.PI / 5) * i - Math.PI / 2
        const rad = i % 2 === 0 ? Math.max(rx, ry) : Math.max(rx, ry) * 0.45
        pts.push(`${(cx + Math.cos(ang) * rad).toFixed(1)},${(cy + Math.sin(ang) * rad).toFixed(1)}`)
      }
      body = `<polygon points="${pts.join(' ')}" fill="${hexToRgba(c, 0.5)}" stroke="${sc}" stroke-width="${sw}"/>`
      break
    }
    case 'hexagon': {
      const pts = []
      for (let i = 0; i < 6; i++) {
        const ang = (Math.PI / 3) * i - Math.PI / 6
        pts.push(`${(cx + Math.cos(ang) * rx).toFixed(1)},${(cy + Math.sin(ang) * rx).toFixed(1)}`)
      }
      body = `<polygon points="${pts.join(' ')}" fill="${hexToRgba(c, 0.28)}" stroke="${c}" stroke-width="${sw + 1}"/>`
      break
    }
    case 'symbol': {
      const icon = getIconById(s.iconId)
      if (icon) {
        const target = Math.max(24, Math.min(96, (Number(s.radius) || 16) * 2.6))
        const scale = target / 48
        const offset = (size - target) / 2
        const inner = String(icon.body || '')
          .replaceAll('__C__', c)
          .replaceAll('__S__', sc)
        body = `<g transform="translate(${offset.toFixed(1)} ${offset.toFixed(1)}) scale(${scale.toFixed(3)})">${inner}</g>`
      } else {
        body = `<circle cx="${cx}" cy="${cy}" r="${rx}" fill="none" stroke="${c}" stroke-width="${sw + 2}"/>`
      }
      break
    }
    default:
      body = `<circle cx="${cx}" cy="${cy}" r="${rx}" fill="none" stroke="${c}" stroke-width="${sw + 2}"/>`
  }

  const blur = Number(s.glowBlur) || 0
  const filter = blur > 0
    ? `<defs><filter id="${filterId}" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="${blur * 0.45}" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter><radialGradient id="rg"><stop offset="0%" stop-color="#ffffff"/><stop offset="45%" stop-color="${c}"/><stop offset="100%" stop-color="${hexToRgba(c, 0)}"/></radialGradient></defs>`
    : `<defs><radialGradient id="rg"><stop offset="0%" stop-color="#ffffff"/><stop offset="45%" stop-color="${c}"/><stop offset="100%" stop-color="${hexToRgba(c, 0)}"/></radialGradient></defs>`

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">${filter}<g filter="url(#${filterId})" opacity="${s.opacity}">${body}</g></svg>`
  const uri = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`
  const result = { uri, size }
  nodeSvgCache.set(key, result)
  return result
}

function makeLabelText(text, opts = {}) {
  const {
    fontSize = 13,
    color = '#ffffff',
    bold = false,
    haloColor = '#07141c',
    haloWidth = 3,
    bgColor = '',
    offsetX = 0,
    offsetY = 0,
    rotation = 0,
    align = 'center',
  } = opts
  if (!text && text !== 0) return null
  return new Text({
    text: String(text),
    font: `${bold ? '700' : '500'} ${fontSize}px "Microsoft YaHei", "PingFang SC", sans-serif`,
    fill: new Fill({ color }),
    stroke: haloWidth > 0 ? new Stroke({ color: haloColor, width: haloWidth }) : undefined,
    backgroundFill: bgColor
      ? new Fill({ color: hexToRgba(bgColor, 0.78) })
      : undefined,
    backgroundStroke: bgColor ? new Stroke({ color: hexToRgba(bgColor, 0.9), width: 1 }) : undefined,
    padding: bgColor ? [4, 8, 4, 8] : [0, 0, 0, 0],
    offsetX,
    offsetY,
    rotation,
    textAlign: align,
    overflow: true,
  })
}

/**
 * 根据图层元数据生成 OpenLayers 样式函数。
 * @param {object} meta 图层元数据（含 kind 与 style）
 * @param {boolean} selected 是否选中（选中时加高亮虚线框）
 */
export function buildStyleFunction(meta, selected = false) {
  const kind = meta.kind
  const s = { ...(DEFAULT_STYLES[kind] || {}), ...(meta.style || {}) }

  return (feature, resolution) => {
    const styles = []

    if (kind === 'admin' || kind === 'polygon' || kind === 'axis') {
      styles.push(new Style({
        renderer: createGlowRenderer(s, true),
      }))
      if (selected) {
        styles.push(new Style({
          stroke: new Stroke({ color: '#ffffff', width: 1.5, lineDash: [6, 4] }),
          fill: new Fill({ color: 'rgba(255,255,255,0.04)' }),
        }))
      }
      // 行政区名称标注
      if (s.showLabel && feature.get('name')) {
        const center = feature.get('center')
        let geom
        if (Array.isArray(center) && center.length === 2) {
          geom = new Point(fromLonLat(center))
        } else {
          const ext = feature.getGeometry().getExtent()
          geom = new Point([(ext[0] + ext[2]) / 2, (ext[1] + ext[3]) / 2])
        }
        const t = makeLabelText(feature.get('name'), {
          fontSize: s.labelSize || 13,
          color: s.labelColor || '#ffffff',
          haloColor: '#07141c',
          haloWidth: 3,
        })
        if (t) styles.push(new Style({ geometry: geom, text: t }))
      }
      // 发展轴线带的端头箭头（用几何自带的箭尖，见 geometry.js）；可选叠加图标箭头
      if (kind === 'axis' && s.arrowType && s.arrowType !== 'none' && feature.getGeometry()?.getType() === 'LineString') {
        styles.push(...buildArrowStyles(feature.getGeometry(), {
          arrowType: s.arrowType,
          arrowColor: s.arrowColor || s.strokeColor,
          arrowSize: s.arrowSize || 26,
          arrowPosition: 'end',
        }, resolution))
      }
    }

    if (kind === 'line') {
      styles.push(new Style({
        renderer: createGlowRenderer({
          strokeColor: s.color,
          strokeWidth: s.width,
          glowColor: s.glowColor || s.color,
          glowBlur: s.glowBlur ?? 8,
          dash: s.dash || [],
          opacity: s.opacity ?? 1,
        }, false),
      }))
      if (selected) {
        styles.push(new Style({
          stroke: new Stroke({ color: '#ffffff', width: 1, lineDash: [5, 5] }),
        }))
      }
      styles.push(...buildArrowStyles(feature.getGeometry(), s, resolution))
      const label = feature.get('label')
      if (label) {
        const geom = feature.getGeometry()
        const mid = geom.getCoordinateAt(0.5)
        const t = makeLabelText(label, { fontSize: 12, color: '#ffffff', haloWidth: 3, offsetY: -14 })
        if (t) styles.push(new Style({ geometry: new Point(mid), text: t }))
      }
    }

    if (kind === 'node') {
      const { uri, size } = nodeSvg(s)
      styles.push(new Style({
        image: new Icon({
          src: uri,
          scale: 1,
          anchor: [0.5, 0.5],
          rotation: ((Number(s.rotation) || 0) * Math.PI) / 180,
          rotateWithView: false,
          opacity: s.opacity ?? 1,
        }),
      }))
      if (selected) {
        styles.push(new Style({
          image: new Icon({
            src: nodeSvg({ ...s, shape: 'ring', radius: Math.max(24, s.radius + 8), glowBlur: 0, color: '#ffffff', opacity: 0.8 }).uri,
            anchor: [0.5, 0.5],
          }),
        }))
      }
      const label = s.label || feature.get('label') || ''
      if (label) {
        const t = makeLabelText(label, {
          fontSize: s.labelSize || 13,
          color: s.labelColor || '#ffffff',
          bold: true,
          offsetY: -(Math.max(s.radius || 18, s.radiusY || 12) + size * 0.16 + 10),
          bgColor: s.labelBg ? '#07141c' : '',
        })
        if (t) styles.push(new Style({ text: t }))
      }
    }

    if (kind === 'text') {
      const t = makeLabelText(s.text || feature.get('text') || '说明文字', {
        fontSize: s.fontSize,
        color: s.color,
        bold: s.bold,
        haloColor: s.haloColor,
        haloWidth: s.haloWidth,
        bgColor: s.bgColor,
        offsetX: s.offsetX,
        offsetY: s.offsetY,
        rotation: ((Number(s.rotation) || 0) * Math.PI) / 180,
      })
      if (t) styles.push(new Style({ text: t }))
      if (selected) {
        styles.push(new Style({
          image: new Icon({
            src: `data:image/svg+xml;charset=utf-8,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="12" height="12"><circle cx="6" cy="6" r="4" fill="#fff" stroke="#00d4ff" stroke-width="2"/></svg>')}`,
            anchor: [0.5, 0.5],
          }),
        }))
      }
    }

    return styles
  }
}

export { hexToRgba, nodeSvg }
