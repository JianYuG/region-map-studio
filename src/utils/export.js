import { hexToRgba } from './style.js'

function svgToImage(src) {
  return new Promise((resolve) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = () => resolve(null)
    img.src = src
  })
}

/** 将图例绘制到导出画布上 */
export async function drawLegendOnCanvas(ctx, legend, scale) {
  if (!legend || !legend.enabled || !legend.items || !legend.items.length) return
  const x = (Number(legend.x) || 24) * scale
  const y = (Number(legend.y) || 24) * scale
  const fs = 13 * scale
  const rowH = 28 * scale
  const pad = 12 * scale
  const width = (Math.max(150, ...legend.items.map((i) => i.label.length * 14 + 55))) * scale
  const height = (legend.title ? 34 : 10) * scale + legend.items.length * rowH + pad

  ctx.save()
  ctx.fillStyle = hexToRgba('#0a1620', legend.bgOpacity ?? 0.86)
  ctx.strokeStyle = 'rgba(125,255,207,0.35)'
  ctx.lineWidth = 1 * scale
  roundRect(ctx, x, y, width, height, 8 * scale)
  ctx.fill()
  ctx.stroke()

  ctx.fillStyle = '#e8fff5'
  ctx.font = `700 ${15 * scale}px "Microsoft YaHei", sans-serif`
  ctx.textBaseline = 'middle'
  if (legend.title) ctx.fillText(legend.title, x + pad, y + 22 * scale)

  let cy = y + (legend.title ? 44 : 16) * scale
  for (const item of legend.items) {
    const ix = x + pad
    const iy = cy
    ctx.save()
    if (item.icon) {
      const img = await svgToImage(item.icon)
      if (img) ctx.drawImage(img, ix, iy - 9 * scale, 18 * scale, 18 * scale)
    } else {
      ctx.strokeStyle = item.stroke || item.color || '#7dffcf'
      ctx.fillStyle = hexToRgba(item.fill || item.color || '#7dffcf', item.fillOpacity ?? 0.28)
      ctx.lineWidth = 2 * scale
      ctx.beginPath()
      if (item.shape === 'line') {
        ctx.moveTo(ix, iy)
        ctx.lineTo(ix + 20 * scale, iy)
        ctx.stroke()
      } else {
        roundRect(ctx, ix, iy - 7 * scale, 18 * scale, 14 * scale, 3 * scale)
        ctx.fill()
        ctx.stroke()
      }
    }
    ctx.restore()
    ctx.fillStyle = '#e6f4f1'
    ctx.font = `500 ${fs}px "Microsoft YaHei", sans-serif`
    ctx.fillText(item.label, ix + 28 * scale, iy)
    cy += rowH
  }
  ctx.restore()
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.arcTo(x + w, y, x + w, y + h, r)
  ctx.arcTo(x + w, y + h, x, y + h, r)
  ctx.arcTo(x, y + h, x, y, r)
  ctx.arcTo(x, y, x + w, y, r)
  ctx.closePath()
}

/**
 * 导出高清 PNG。
 * @param {import('ol/Map').default} map
 * @param {object} legend 图例配置
 * @param {object} options { scale, hideBasemap, backgroundColor, includeLegend, filename }
 */
export async function exportMapPng(map, legend, options = {}) {
  const {
    scale = 2,
    hideBasemap = true,
    backgroundColor = '#0a1620',
    includeLegend = true,
    filename = '区域分析图.png',
  } = options

  const baseLayers = map.getLayers().getArray().filter((l) => ['basemap', 'basemap-label'].includes(l.get('layerRole')))
  const highlightLayers = map.getLayers().getArray().filter((l) => l.get('layerRole') === 'feature-highlight')
  const oldVisible = baseLayers.map((l) => l.getVisible())
  const oldHighlightVisible = highlightLayers.map((l) => l.getVisible())
  const oldRatio = map.getPixelRatio()

  try {
    if (hideBasemap) baseLayers.forEach((l) => l.setVisible(false))
    highlightLayers.forEach((l) => l.setVisible(false))
    map.setPixelRatio(scale)
    map.renderSync()
    const srcCanvas = map.getViewport().querySelector('canvas')
    if (!srcCanvas) throw new Error('未获取到地图画布')

    const out = document.createElement('canvas')
    out.width = srcCanvas.width
    out.height = srcCanvas.height
    const ctx = out.getContext('2d')
    ctx.fillStyle = backgroundColor
    ctx.fillRect(0, 0, out.width, out.height)
    ctx.drawImage(srcCanvas, 0, 0)
    if (includeLegend) await drawLegendOnCanvas(ctx, legend, scale)

    const link = document.createElement('a')
    link.download = filename
    link.href = out.toDataURL('image/png')
    link.click()
  } finally {
    baseLayers.forEach((l, i) => l.setVisible(oldVisible[i]))
    highlightLayers.forEach((l, i) => l.setVisible(oldHighlightVisible[i]))
    map.setPixelRatio(oldRatio)
    map.renderSync()
  }
}

export function downloadJson(data, filename = '区域分析图项目.json') {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.download = filename
  link.href = url
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
