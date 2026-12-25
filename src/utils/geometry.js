/**
 * 发展轴线 / 弧形箭头几何工具（坐标均为 EPSG:3857，单位为米）
 */

function unit(dx, dy) {
  const len = Math.hypot(dx, dy) || 1
  return [dx / len, dy / len]
}

/** 平滑折线（Catmull-Rom 插值），用于弧形/平滑联络轴线 */
export function smoothLine(coords, steps = 8) {
  if (!Array.isArray(coords) || coords.length < 3) return coords
  const out = []
  const pts = [coords[0], ...coords, coords[coords.length - 1]]
  for (let i = 1; i < pts.length - 2; i++) {
    const p0 = pts[i - 1]
    const p1 = pts[i]
    const p2 = pts[i + 1]
    const p3 = pts[i + 2]
    for (let s = 0; s < steps; s++) {
      const t = s / steps
      const t2 = t * t
      const t3 = t2 * t
      const x = 0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t +
        (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 +
        (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3)
      const y = 0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t +
        (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 +
        (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3)
      out.push([x, y])
    }
  }
  out.push(coords[coords.length - 1])
  return out
}

/** 两点之间生成二次贝塞尔弧线，bend 为弧高占弦长比例（可正可负） */
export function buildArcLine(start, end, bend = 0.25, segments = 40) {
  const dx = end[0] - start[0]
  const dy = end[1] - start[1]
  const len = Math.hypot(dx, dy) || 1
  const nx = -dy / len
  const ny = dx / len
  const ctrl = [
    (start[0] + end[0]) / 2 + nx * len * bend,
    (start[1] + end[1]) / 2 + ny * len * bend,
  ]
  const out = []
  for (let i = 0; i <= segments; i++) {
    const t = i / segments
    const mt = 1 - t
    out.push([
      mt * mt * start[0] + 2 * mt * t * ctrl[0] + t * t * end[0],
      mt * mt * start[1] + 2 * mt * t * ctrl[1] + t * t * end[1],
    ])
  }
  return out
}

/**
 * 将连续多点的折线转为逐段相接的弧线（相邻两点间各生成一段二次贝塞尔弧）。
 * bend 为弧高占弦长比例：正值沿前进方向左侧弯曲，负值向右弯曲。
 */
export function buildArcPolyline(coords, bend = 0.25, segments = 24) {
  if (!Array.isArray(coords) || coords.length < 2) return coords
  const out = []
  for (let i = 0; i < coords.length - 1; i++) {
    const seg = buildArcLine(coords[i], coords[i + 1], bend, segments)
    out.push(...(i === 0 ? seg : seg.slice(1)))
  }
  return out
}

/**
 * 将折线扩成「发展轴线」带状多边形，可选末端箭头（渐宽 + 三角形箭尖）。
 * @param {number[][]} coords EPSG:3857 折线坐标
 * @param {object} opts { width: 带宽(米), arrow: 是否带箭尖, arrowLength: 箭尖长度(米), arrowHalfWidth: 箭翼半宽(米), taper: 起点收窄比例 }
 */
export function buildAxisPolygon(coords, opts = {}) {
  if (!Array.isArray(coords) || coords.length < 2) return null
  const {
    width = 12000,
    arrow = true,
    arrowLength = width * 1.6,
    arrowHalfWidth = width * 1.15,
    taper = 0.55,
  } = opts
  const n = coords.length
  const normals = []
  const dirs = []
  for (let i = 0; i < n; i++) {
    let d
    if (i === 0) d = unit(coords[1][0] - coords[0][0], coords[1][1] - coords[0][1])
    else if (i === n - 1) d = unit(coords[n - 1][0] - coords[n - 2][0], coords[n - 1][1] - coords[n - 2][1])
    else {
      const a = unit(coords[i][0] - coords[i - 1][0], coords[i][1] - coords[i - 1][1])
      const b = unit(coords[i + 1][0] - coords[i][0], coords[i + 1][1] - coords[i][1])
      d = unit(a[0] + b[0], a[1] + b[1])
    }
    dirs.push(d)
    normals.push([-d[1], d[0]])
  }

  const left = []
  const right = []
  for (let i = 0; i < n; i++) {
    const ratio = i === 0 ? taper : 1
    const half = (width / 2) * ratio
    left.push([coords[i][0] + normals[i][0] * half, coords[i][1] + normals[i][1] * half])
    right.push([coords[i][0] - normals[i][0] * half, coords[i][1] - normals[i][1] * half])
  }

  const ring = []
  if (arrow && n >= 2) {
    const last = coords[n - 1]
    const dir = dirs[n - 1]
    const norm = normals[n - 1]
    const wingL = [last[0] + norm[0] * arrowHalfWidth, last[1] + norm[1] * arrowHalfWidth]
    const tip = [last[0] + dir[0] * arrowLength, last[1] + dir[1] * arrowLength]
    const wingR = [last[0] - norm[0] * arrowHalfWidth, last[1] - norm[1] * arrowHalfWidth]
    ring.push(...left.slice(0, n - 1), wingL, tip, wingR, ...right.slice(0, n - 1).reverse())
  } else {
    ring.push(...left, ...right.reverse())
  }
  ring.push(ring[0])
  return [ring]
}
