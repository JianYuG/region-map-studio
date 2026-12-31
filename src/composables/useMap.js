import { reactive, ref, watch } from 'vue'
import OLMap from 'ol/Map.js'
import View from 'ol/View.js'
import TileLayer from 'ol/layer/Tile.js'
import VectorLayer from 'ol/layer/Vector.js'
import XYZ from 'ol/source/XYZ.js'
import VectorSource from 'ol/source/Vector.js'
import Feature from 'ol/Feature.js'
import Polygon from 'ol/geom/Polygon.js'
import LineString from 'ol/geom/LineString.js'
import Point from 'ol/geom/Point.js'
import Draw from 'ol/interaction/Draw.js'
import Modify from 'ol/interaction/Modify.js'
import Translate from 'ol/interaction/Translate.js'
import Collection from 'ol/Collection.js'
import GeoJSON from 'ol/format/GeoJSON.js'
import Style from 'ol/style/Style.js'
import CircleStyle from 'ol/style/Circle.js'
import Fill from 'ol/style/Fill.js'
import Stroke from 'ol/style/Stroke.js'
import { defaults as defaultInteractions } from 'ol/interaction/defaults.js'
import { fromLonLat, toLonLat } from 'ol/proj.js'
import { getRenderPixel } from 'ol/render.js'
import { boundingExtent, getCenter } from 'ol/extent.js'
import { AMAP_BASES, buildAmapUrl, MAP_ATTRIBUTION } from '../config/amap.js'
import { fetchBoundaryGeoJSON, readBoundaryFeatures, exportFeatureCollection } from '../api/datav.js'
import { editor, createLayerMeta, getLayerMeta, setStatus } from '../store/editor.js'
import { buildStyleFunction, DEFAULT_STYLES, nodeSvg } from '../utils/style.js'
import { buildAxisPolygon, buildArcLine, buildArcPolyline, smoothLine } from '../utils/geometry.js'
import { arrowSvgDataUri } from '../utils/arrow.js'
import { getIconById } from '../utils/symbolLibrary.js'
import { exportMapPng, downloadJson } from '../utils/export.js'
import { getDemoScene } from '../config/demos.js'
import { extractFeatureProperties, guessKindFromGeoJSON } from '../utils/featureInfo.js'

export const mapInstance = ref(null)
export const vectorLayers = new Map()

/** 要素字段属性查询结果（纯数据，避免 Vue 代理 OpenLayers Feature 实例） */
export const featureInfo = reactive({
  open: false,
  hits: [],
  activeIndex: 0,
  pixel: [0, 0],
})
const featureRefs = new Map()
let highlightLayer = null

/** 历史记录状态（供工具栏按钮绑定禁用态） */
export const historyState = reactive({ canUndo: false, canRedo: false, index: -1, length: 0 })

const HISTORY_LIMIT = 50
let drawInteraction = null
let modifyInteraction = null
let translateInteraction = null
let historyStack = []
let historyIndex = -1
let suppressWatch = false
let suppressingStyleWatch = false
let restoring = false
let batchDepth = 0
let historyTimer = null
let drawingActive = false
let arcPreviewLayer = null

// ---------------- 行政区掩膜裁剪 ----------------
// 参考 OpenLayers 官方 layer-clipping 示例：在图层自身的 prerender 中设置 canvas clip、
// postrender 立即 restore，裁剪只作用于当前图层，不会擦除主画布上的其他图层。
const clippedLayers = new WeakSet()
let maskVersion = 0
let clipCacheFrame = null
let clipCacheVersion = -1
let clipCachePath = null

function getActiveMaskMeta() {
  return editor.layers.find((m) => m.kind === 'admin' && m.isMask) || null
}

function invalidateMaskCache() {
  maskVersion++
  clipCacheFrame = null
  clipCachePath = null
}

/** 构建当前掩膜在渲染画布坐标系下的 Path2D（同一渲染帧内复用） */
function buildMaskPath(event) {
  const map = mapInstance.value
  const meta = getActiveMaskMeta()
  if (!map || !meta) return null
  const layer = vectorLayers.get(meta.id)
  if (!layer) return null
  if (clipCacheFrame === event.frameState && clipCacheVersion === maskVersion && clipCachePath) {
    return clipCachePath
  }
  const path = new Path2D()
  let hasArea = false
  layer.getSource().getFeatures().forEach((feature) => {
    const geom = feature.getGeometry()
    if (!geom) return
    const type = geom.getType()
    // 九段线等线要素不参与区域裁剪，仅 Polygon / MultiPolygon 构成掩膜范围
    if (type !== 'Polygon' && type !== 'MultiPolygon') return
    const polygons = type === 'Polygon' ? [geom.getCoordinates()] : geom.getCoordinates()
    for (const rings of polygons) {
      for (const ring of rings || []) {
        if (!Array.isArray(ring) || ring.length < 3) continue
        for (let i = 0; i < ring.length; i++) {
          const px = map.getPixelFromCoordinate(ring[i])
          const target = getRenderPixel(event, px)
          if (i === 0) path.moveTo(target[0], target[1])
          else path.lineTo(target[0], target[1])
        }
        path.closePath()
        hasArea = true
      }
    }
  })
  if (!hasArea) return null
  clipCacheFrame = event.frameState
  clipCacheVersion = maskVersion
  clipCachePath = path
  return path
}

/** 为底图/业务图层挂接掩膜裁剪钩子（幂等，图层重建后自动生效） */
function attachMaskClip(layer) {
  if (!layer || clippedLayers.has(layer)) return
  clippedLayers.add(layer)
  let clipActive = false
  layer.on('prerender', (event) => {
    clipActive = false
    const meta = getActiveMaskMeta()
    if (!meta) return
    // 掩膜图层自身同样裁剪，避免其边界发光渗出到掩膜范围外
    const path = buildMaskPath(event)
    if (!path) return
    event.context.save()
    event.context.clip(path, 'evenodd')
    clipActive = true
  })
  layer.on('postrender', (event) => {
    if (clipActive) {
      event.context.restore()
      clipActive = false
    }
  })
}

/** 判断像素是否位于当前掩膜内，使点选与光标命中与视觉裁剪一致 */
function isPixelInMask(pixel) {
  const meta = getActiveMaskMeta()
  if (!meta) return true
  const layer = vectorLayers.get(meta.id)
  const map = mapInstance.value
  if (!layer || !map || !Array.isArray(pixel)) return true
  const coord = map.getCoordinateFromPixel(pixel)
  return layer.getSource().getFeatures().some((f) => f.getGeometry()?.intersectsCoordinate(coord))
}

/** 设置行政区掩膜（同一时刻仅允许一个掩膜图层） */
function setMaskLayer(id, enabled) {
  const meta = editor.layers.find((m) => m.id === id)
  if (!meta || meta.kind !== 'admin') return false
  if (enabled) {
    editor.layers.forEach((m) => { if (m.isMask) m.isMask = false })
    meta.isMask = true
    setStatus(`已将「${meta.name}」设为掩膜，仅显示该行政区范围内的底图与数据`)
  } else {
    meta.isMask = false
    setStatus(`已取消「${meta.name}」掩膜，恢复显示全部底图与数据`)
  }
  invalidateMaskCache()
  pushHistory()
  mapInstance.value?.render()
  return true
}

// ---------------- 要素字段属性查询 ----------------
const HIGHLIGHT_STYLE = new Style({
  stroke: new Stroke({ color: '#fff59d', width: 3, lineDash: [8, 5] }),
  fill: new Fill({ color: 'rgba(255, 245, 157, 0.16)' }),
  image: new CircleStyle({
    radius: 10,
    fill: new Fill({ color: 'rgba(255, 245, 157, 0.25)' }),
    stroke: new Stroke({ color: '#fff59d', width: 3 }),
  }),
})

/** 创建要素高亮层（不纳入 vectorLayers，导出 PNG 时自动隐藏） */
function ensureHighlightLayer() {
  const map = mapInstance.value
  if (!map || highlightLayer) return highlightLayer
  highlightLayer = new VectorLayer({
    properties: { layerRole: 'feature-highlight' },
    source: new VectorSource(),
    zIndex: 998,
    style: HIGHLIGHT_STYLE,
  })
  attachMaskClip(highlightLayer)
  map.addLayer(highlightLayer)
  return highlightLayer
}

function setHighlightFeature(key) {
  const layer = ensureHighlightLayer()
  if (!layer) return
  layer.getSource().clear(true)
  const feature = featureRefs.get(key)
  if (feature?.getGeometry()) {
    layer.getSource().addFeature(new Feature({ geometry: feature.getGeometry().clone() }))
  }
}

function closeFeatureInfo() {
  featureInfo.open = false
  featureInfo.hits = []
  featureInfo.activeIndex = 0
  featureRefs.clear()
  highlightLayer?.getSource().clear(true)
}

function applyActiveHit() {
  const hit = featureInfo.hits[featureInfo.activeIndex]
  if (!hit) {
    closeFeatureInfo()
    return
  }
  if (hit.layerId && getLayerMeta(hit.layerId)) editor.selectedLayerId = hit.layerId
  setHighlightFeature(hit.key)
}

function selectFeatureHit(index) {
  if (!featureInfo.open || !featureInfo.hits.length) return
  const next = ((index % featureInfo.hits.length) + featureInfo.hits.length) % featureInfo.hits.length
  featureInfo.activeIndex = next
  applyActiveHit()
}

/** 收集点击像素处命中的所有业务要素（自上而下，含行政区与导入 GeoJSON） */
function collectFeatureHits(pixel) {
  const map = mapInstance.value
  if (!map || !Array.isArray(pixel)) return []
  const hits = []
  const seen = new Set()
  map.forEachFeatureAtPixel(pixel, (feature, layer) => {
    if (!layer || !layer.get('metaId')) return false
    const meta = getLayerMeta(layer.get('metaId'))
    if (!meta || !meta.visible) return false
    const key = `${meta.id}:${feature.ol_uid ?? hits.length}`
    if (seen.has(key)) return false
    seen.add(key)
    const info = extractFeatureProperties(feature)
    featureRefs.set(key, feature)
    hits.push({
      key,
      layerId: meta.id,
      layerName: meta.name,
      kind: meta.kind,
      geometryType: info.geometryType,
      rows: info.rows,
      raw: info.raw,
    })
    return false
  }, { hitTolerance: 6 })
  // OpenLayers 默认按命中像素距离排序；属性查询优先按图层绘制层级（上层优先），
  // 避免旧行政区面要素盖过刚导入的点/线要素
  hits.sort((a, b) => (getLayerMeta(b.layerId)?.zIndex ?? 0) - (getLayerMeta(a.layerId)?.zIndex ?? 0))
  return hits
}

function openFeatureInfo(hits, pixel) {
  if (!editor.queryEnabled || !hits.length) {
    closeFeatureInfo()
    return false
  }
  featureInfo.hits = hits
  featureInfo.activeIndex = 0
  featureInfo.pixel = Array.isArray(pixel) ? [pixel[0], pixel[1]] : [0, 0]
  featureInfo.open = true
  applyActiveHit()
  const top = hits[0]
  const label = top.rows.find((r) => r.key === 'name')?.value
  setStatus(`已查询「${top.layerName}」${label ? ` · ${label}` : ''}字段属性（命中 ${hits.length} 个要素）`)
  return true
}

function toggleQuery() {
  editor.queryEnabled = !editor.queryEnabled
  if (!editor.queryEnabled) closeFeatureInfo()
  setStatus(editor.queryEnabled
    ? '已开启属性查询：单击地图上的行政区或导入要素可查看字段属性'
    : '已关闭属性查询：单击地图仅选中图层')
  return editor.queryEnabled
}

/** 导入标准 GeoJSON 为独立可编辑图层，完整保留原始字段供属性查询 */
function importGeoJSON(json, fileName = '导入数据') {
  const format = new GeoJSON()
  let features
  try {
    features = format.readFeatures(json, {
      dataProjection: 'EPSG:4326',
      featureProjection: 'EPSG:3857',
    })
  } catch (err) {
    throw new Error(`GeoJSON 解析失败：${err.message}`)
  }
  if (!features.length) throw new Error('GeoJSON 中没有可用的几何要素')
  const kind = guessKindFromGeoJSON(json) || 'node'
  const name = String(fileName || '导入数据').replace(/\.(geo)?json$/i, '') || '导入数据'
  const meta = createLayerMeta({ name, kind, featureCount: features.length })
  if (kind === 'polygon' && features.some((f) => f.get('name'))) meta.style.showLabel = true
  const layer = addVectorLayer(meta, features)
  if (layer) fitLayer(meta.id)
  setStatus(`已导入「${name}」，共 ${features.length} 个要素；单击任意要素可查看字段属性`)
  return layer
}

const VERTEX_STYLE = [
  new Style({
    image: new CircleStyle({
      radius: 5,
      fill: new Fill({ color: '#0a1620' }),
      stroke: new Stroke({ color: '#7dffcf', width: 2 }),
    }),
  }),
]

function buildBasemapLayers() {
  const { type, visible, opacity, vectorLabel, satelliteLabel, key } = editor.basemap
  const layers = []
  const add = (baseKey, role = 'basemap', z = 0, labelOn = true) => {
    const cfg = AMAP_BASES[baseKey]
    if (!cfg) return
    const layer = new TileLayer({
      layerRole: role,
      zIndex: z,
      // 注记层同时受「显示底图」与对应类型注记开关控制
      visible: visible && labelOn,
      opacity,
      source: new XYZ({
        url: buildAmapUrl(baseKey, key),
        maxZoom: cfg.maxZoom,
        tileSize: cfg.tileSize || 256,
        crossOrigin: 'anonymous',
        attributions: MAP_ATTRIBUTION,
      }),
    })
    attachMaskClip(layer)
    layers.push(layer)
  }
  if (type === 'vector' || type === 'road') {
    add(type, 'basemap', 0)
    add('vectorLabel', 'basemap-label', 1, vectorLabel)
  } else if (type === 'satellite') {
    add('satellite', 'basemap', 0)
    add('satelliteLabel', 'basemap-label', 1, satelliteLabel)
  }
  return layers
}

function resetBasemap() {
  const map = mapInstance.value
  if (!map) return
  const old = map.getLayers().getArray().filter((l) => ['basemap', 'basemap-label'].includes(l.get('layerRole')))
  old.forEach((l) => removeMapLayer(map, l))
  const next = buildBasemapLayers()
  next.forEach((l) => map.addLayer(l))
  // 保证底图始终在最下方
  const ordered = [...map.getLayers().getArray()].sort((a, b) => (a.getZIndex() ?? 0) - (b.getZIndex() ?? 0))
  map.getLayers().clear()
  ordered.forEach((l) => map.getLayers().push(l))
}

function applyMetaToLayer(meta) {
  const layer = vectorLayers.get(meta.id)
  if (!layer) return
  layer.setVisible(meta.visible)
  layer.setZIndex(meta.zIndex)
  layer.setStyle(buildStyleFunction(meta, meta.id === editor.selectedLayerId))
}

function syncAllLayers() {
  suppressWatch = true
  try {
    editor.layers.forEach((meta) => {
      if (meta.kind === 'axis') regenerateAxisIfNeeded(meta)
      if (meta.kind === 'line') {
        const layer = vectorLayers.get(meta.id)
        layer?.getSource().getFeatures().forEach((f) => {
          const raw = f.get('rawCoords')
          if (!raw) return
          const smooth = Boolean(meta.style.smooth)
          if (f.get('smoothApplied') === smooth) return
          f.setGeometry(new LineString(smooth ? smoothLine(raw) : raw))
          f.set('smoothApplied', smooth)
        })
      }
      applyMetaToLayer(meta)
    })
  } finally {
    suppressWatch = false
  }
}

/** 按实例索引从 OL Collection 精确移除，避免 remove() 失效导致交互/图层残留 */
function removeFromCollection(collection, item) {
  if (!collection || !item) return false
  const index = collection.getArray().indexOf(item)
  if (index < 0) return false
  collection.removeAt(index)
  return true
}

function removeInteraction(map, interaction) {
  if (!map || !interaction) return
  if (!removeFromCollection(map.getInteractions(), interaction)) {
    interaction.setMap?.(null)
  }
}

function removeMapLayer(map, layer) {
  if (!map || !layer) return
  removeFromCollection(map.getLayerGroup().getLayers(), layer)
}

function activateEditInteractions() {
  const map = mapInstance.value
  if (!map) return
  removeInteraction(map, translateInteraction)
  removeInteraction(map, modifyInteraction)
  translateInteraction = null
  modifyInteraction = null

  if (editor.tool !== 'select' || !editor.selectedLayerId) return
  const meta = getLayerMeta(editor.selectedLayerId)
  const layer = meta && vectorLayers.get(meta.id)
  if (!layer || meta.locked) return
  // 行政区受全局编辑模式控制：未点击顶部「编辑图层」前一律不可编辑
  if (meta.kind === 'admin' && !editor.editMode) return

  // 最后加入的交互优先级最高，因此 Modify 在 Translate 之后加入
  translateInteraction = new Translate({
    features: new Collection(layer.getSource().getFeatures()),
  })
  translateInteraction.on('translateend', () => { invalidateMaskCache(); pushHistory() })
  map.addInteraction(translateInteraction)

  modifyInteraction = new Modify({
    source: layer.getSource(),
    style: VERTEX_STYLE,
  })
  modifyInteraction.on('modifyend', () => {
    regenerateAxisIfNeeded(meta)
    invalidateMaskCache()
    pushHistory()
  })
  map.addInteraction(modifyInteraction)
}

/** 切换行政区全局编辑模式：默认关闭，只有开启后才允许拖动/编辑行政区顶点 */
function setEditMode(enabled) {
  const next = Boolean(enabled)
  if (editor.editMode === next) return
  beginBatch()
  try {
    editor.editMode = next
    editor.layers.forEach((meta) => {
      if (meta.kind === 'admin') meta.locked = !next
    })
    if (next && editor.tool !== 'select') setTool('select')
    else activateEditInteractions()
  } finally {
    endBatch()
  }
  setStatus(next
    ? '已进入图层编辑模式：选中行政区后可直接拖动或编辑顶点'
    : '已退出图层编辑模式：行政区已锁定，点击顶部「编辑图层」可再次开启')
}

function regenerateAxisIfNeeded(meta) {
  if (meta.kind !== 'axis' || !meta.axisOpts) return
  const layer = vectorLayers.get(meta.id)
  if (!layer) return
  layer.getSource().getFeatures().forEach((f) => {
    const line = f.get('axisLine')
    if (!line) return
    const poly = buildAxisPolygon(line, {
      width: meta.axisOpts.width,
      arrow: meta.axisOpts.arrow,
    })
    if (poly) f.setGeometry(new Polygon(poly))
  })
}

const DRAW_CONFIG = {
  node: { type: 'Point', layerName: '节点图标', finish: 'auto' },
  text: { type: 'Point', layerName: '文字标注', finish: 'auto' },
  polygon: { type: 'Polygon', layerName: '自定义区域', finish: 'manual' },
  axis: { type: 'LineString', layerName: '发展轴线', finish: 'manual' },
  line: { type: 'LineString', layerName: '联络轴线', finish: 'manual' },
  arc: { type: 'LineString', layerName: '弧形联络轴', finish: 'manual' },
}

const TOOL_LABEL = {
  node: '节点图标', text: '文字标注', polygon: '快速多边形',
  axis: '发展轴线', line: '联络折线', arc: '弧形箭头',
}

/** 有符号弯曲度：兼容旧数据中 arcBend 为负值的情况，方向由 arcDirection 决定 */
function getSignedArcBend() {
  const magnitude = Math.abs(Number(editor.drawOpts.arcBend) || 0)
  return editor.drawOpts.arcDirection === 'right' ? -magnitude : magnitude
}

const ARC_PREVIEW_STYLE = new Style({
  stroke: new Stroke({ color: '#ffb347', width: 3, lineDash: [8, 6] }),
  image: new CircleStyle({
    radius: 5,
    fill: new Fill({ color: '#ffb347' }),
    stroke: new Stroke({ color: '#ffffff', width: 2 }),
  }),
})

/** 清除弧形箭头的临时预览层 */
function clearArcPreview() {
  const map = mapInstance.value
  if (map && arcPreviewLayer) removeMapLayer(map, arcPreviewLayer)
  arcPreviewLayer = null
}

function ensureArcPreviewLayer() {
  const map = mapInstance.value
  if (!map) return null
  if (!arcPreviewLayer) {
    arcPreviewLayer = new VectorLayer({
      properties: { layerRole: 'arc-preview' },
      source: new VectorSource(),
      zIndex: 999,
      style: ARC_PREVIEW_STYLE,
    })
    attachMaskClip(arcPreviewLayer)
    map.addLayer(arcPreviewLayer)
  }
  return arcPreviewLayer
}

/** 根据草图控制点实时渲染连续弧线预览（含控制点） */
function updateArcSketch(coords) {
  if (!Array.isArray(coords) || coords.length < 2 || editor.tool !== 'arc') {
    clearArcPreview()
    return
  }
  const layer = ensureArcPreviewLayer()
  if (!layer) return
  const arc = buildArcPolyline(coords, getSignedArcBend(), 20)
  layer.getSource().clear(true)
  layer.getSource().addFeatures([
    new Feature({ geometry: new LineString(arc) }),
    ...coords.map((c) => new Feature({ geometry: new Point(c) })),
  ])
}

/** 图标样式库预设的 node 图层样式覆盖 */
function symbolStyleOverride(icon) {
  return {
    shape: 'symbol',
    iconId: icon.id,
    color: editor.drawOpts.symbolColor,
    radius: editor.drawOpts.symbolSize,
    glowBlur: 8,
    strokeColor: '#ffffff',
  }
}

/** 处理一次绘制完成的要素 */
function handleDrawEnd(tool, feature) {
  const coords = feature.getGeometry().getCoordinates()
  if (tool === 'axis') {
    const poly = buildAxisPolygon(coords, {
      width: editor.drawOpts.axisWidth,
      arrow: editor.drawOpts.axisArrow,
    })
    if (!poly) return
    const feat = new Feature({ geometry: new Polygon(poly), axisLine: coords })
    addFeatureLayer('axis', feat, '发展轴线', {
      axisOpts: { width: editor.drawOpts.axisWidth, arrow: editor.drawOpts.axisArrow },
    })
  } else if (tool === 'polygon') {
    addFeatureLayer('polygon', feature, '自定义区域')
  } else if (tool === 'line') {
    const finalCoords = editor.drawOpts.smooth ? smoothLine(coords) : coords
    feature.setGeometry(new LineString(finalCoords))
    feature.set('rawCoords', coords)
    feature.set('smoothApplied', Boolean(editor.drawOpts.smooth))
    feature.set('styleOverride', {
      arrowType: editor.drawOpts.arrowType,
      arrowPosition: editor.drawOpts.arrowPosition,
    })
    addFeatureLayer('line', feature, '联络轴线')
  } else if (tool === 'arc') {
    if (coords.length < 2) return
    const arcCoords = buildArcPolyline(coords, getSignedArcBend())
    feature.setGeometry(new LineString(arcCoords))
    feature.set('styleOverride', {
      arrowType: editor.drawOpts.arrowType,
      arrowPosition: editor.drawOpts.arrowPosition,
    })
    addFeatureLayer('line', feature, '弧形联络轴')
  } else if (tool === 'node') {
    const icon = getIconById(editor.drawOpts.iconId)
    feature.set('styleOverride', icon
      ? symbolStyleOverride(icon)
      : { shape: editor.drawOpts.nodeShape })
    addFeatureLayer('node', feature, icon ? icon.name : '节点图标')
  } else if (tool === 'text') {
    addFeatureLayer('text', feature, '文字标注')
  }
}

/** 设置当前工具；直接改 editor.tool 并应用交互（无 watcher，避免递归） */
function setTool(tool) {
  const map = mapInstance.value
  editor.tool = tool
  clearArcPreview()
  if (tool !== 'select') closeFeatureInfo()
  if (!map) return

  // 清理旧绘制交互：先标记失效并放弃未完成草图，再移除交互，避免旧交互的 drawend 误触发
  const oldInteraction = drawInteraction
  drawInteraction = null
  if (oldInteraction) {
    // 阻止旧交互后续的 drawend 触发 handleDrawEnd（其闭包里的 tool 已过期）
    try { oldInteraction.abortDrawing() } catch { /* 无未完成草图时忽略 */ }
    removeInteraction(map, oldInteraction)
  }
  drawingActive = false
  activateEditInteractions()
  // 交互变化后立即刷新地图光标，避免残留 crosshair
  refreshMapCursor(map)

  if (tool === 'select') return

  const config = DRAW_CONFIG[tool]
  if (!config) return

  const drawStyleKind = tool === 'polygon' ? 'polygon' : tool === 'arc' ? 'line' : tool
  const interaction = new Draw({
    type: config.type,
    maxPoints: config.maxPoints,
    // 阻止绘制点击冒泡到 DoubleClickZoom 等默认交互（OL 官方 issue #3610）
    stopClick: true,
    // 弧形箭头用临时预览层渲染真实弧线，隐藏 OL 默认的直线草图
    style: tool === 'arc'
      ? new Style({})
      : buildStyleFunction({ kind: drawStyleKind, style: { ...DEFAULT_STYLES[drawStyleKind] } }, true),
  })
  drawInteraction = interaction

  if (tool === 'arc') {
    // OL Draw 每次更新草图都会重建 overlay 中的草图要素，因此监听集合的 addfeature
    // 并读取当前 LineString 草图坐标，实时重绘连续弧线预览
    const sketchSource = interaction.getOverlay().getSource()
    const refreshSketch = () => {
      if (drawInteraction !== interaction || editor.tool !== 'arc') return
      const line = sketchSource.getFeatures().find((f) => f.getGeometry()?.getType() === 'LineString')
      updateArcSketch(line?.getGeometry()?.getCoordinates() || [])
    }
    sketchSource.on('addfeature', refreshSketch)
  }

  interaction.on('drawstart', () => {
    drawingActive = true
  })

  interaction.on('drawabort', () => {
    drawingActive = false
    clearArcPreview()
    setStatus('已取消当前绘制')
  })

  interaction.on('drawend', (evt) => {
    // 若该交互已被新工具替换，忽略其迟到的 drawend，避免重复添加图层
    if (drawInteraction !== interaction) return
    if (drawingActive === false) return
    drawingActive = false
    clearArcPreview()
    handleDrawEnd(tool, evt.feature)
    setTool('select')
  })

  map.addInteraction(interaction)
  const hint = config.finish === 'manual'
    ? '单击添加节点，双击或按 Enter 完成，Esc 取消'
    : '单击地图放置，完成后自动回到选择模式，Esc 取消'
  setStatus(`已启用「${TOOL_LABEL[tool] || tool}」：${hint}`)
}

/** 根据当前工具刷新地图光标，避免切换/结束工具后残留 crosshair */
function refreshMapCursor(map) {
  const el = map?.getTargetElement?.()
  if (!el) return
  // select 模式回退 default；具体是否 pointer 由后续 pointermove 事件自然更新
  el.style.cursor = editor.tool !== 'select' ? 'crosshair' : 'default'
}

/** 结束当前绘制并回到选择模式 */
function finishDrawing() {
  const map = mapInstance.value
  if (!map) return
  if (drawInteraction) {
    try { drawInteraction.finishDrawing() } catch { /* 当前无未完成要素时忽略 */ }
  }
  setTool('select')
  setStatus('已结束绘制，回到选择编辑模式')
}

/** 取消当前绘制并回到选择模式 */
function cancelDrawing() {
  const map = mapInstance.value
  if (!map) return
  if (drawInteraction) {
    try { drawInteraction.abortDrawing() } catch { /* 忽略 */ }
  }
  setTool('select')
  setStatus('已取消绘制，回到选择编辑模式')
}

function addVectorLayer(meta, features) {
  const map = mapInstance.value
  if (!map) return null
  const source = new VectorSource({ features })
  const layer = new VectorLayer({
    properties: { metaId: meta.id, layerRole: 'editor' },
    source,
    zIndex: meta.zIndex,
    visible: meta.visible,
    style: buildStyleFunction(meta, meta.id === editor.selectedLayerId),
  })
  attachMaskClip(layer)
  vectorLayers.set(meta.id, layer)
  map.addLayer(layer)
  editor.layers.push(meta)
  editor.selectedLayerId = meta.id
  setStatus(`已添加：${meta.name}`)
  pushHistory()
  return layer
}

function addFeatureLayer(kind, feature, name, extra = {}) {
  const override = feature.get('styleOverride') || {}
  delete feature.getProperties().styleOverride
  const meta = createLayerMeta({ name, kind, featureCount: 1, ...extra })
  if (Object.keys(override).length) Object.assign(meta.style, override)
  return addVectorLayer(meta, [feature])
}

/** 将图标样式库中的预设图标添加到指定地图坐标（拖放落点或点击放置共用） */
function addSymbolAt(coordinate, iconOrId) {
  const icon = typeof iconOrId === 'string' ? getIconById(iconOrId) : iconOrId
  if (!icon || !Array.isArray(coordinate) || coordinate.length < 2) return null
  if (editor.tool !== 'select') setTool('select')
  const feature = new Feature({ geometry: new Point(coordinate) })
  feature.set('styleOverride', symbolStyleOverride(icon))
  const layer = addFeatureLayer('node', feature, icon.name)
  setStatus(`已添加图标「${icon.name}」，可直接拖动或调整样式`)
  return layer
}

/** 从地图容器像素坐标放置预设图标（供 HTML5 drop 调用） */
function dropSymbolAtPixel(pixel, iconId) {
  const map = mapInstance.value
  if (!map || !Array.isArray(pixel) || pixel.length < 2) return null
  const coordinate = map.getCoordinateFromPixel(pixel)
  return addSymbolAt(coordinate, iconId)
}

/** 加载行政区边界（DataV GeoAtlas） */
async function addBoundaryLayer(areaItem, withChildren = false) {
  const map = mapInstance.value
  if (!map) return null
  setStatus(`正在加载 ${areaItem.name} 的行政边界...`)
  editor.loading = true
  try {
    const data = await fetchBoundaryGeoJSON(areaItem.adcode, withChildren)
    const features = readBoundaryFeatures(data)
    if (!features.length) throw new Error('该行政区无可用边界数据')
    const isCountry = String(areaItem.adcode) === '100000'
    const meta = createLayerMeta({
      // 全国边界按标准全称展示，不加「（含下级）」后缀
      name: withChildren && !isCountry ? `${areaItem.name}（含下级）` : areaItem.name,
      kind: 'admin',
      adcode: areaItem.adcode,
      withChildren,
      featureCount: features.length,
    })
    const layer = addVectorLayer(meta, features)
    fitLayer(meta.id)
    setStatus(`已加载 ${areaItem.name}，共 ${features.length} 个要素（默认锁定，点击顶部「编辑图层」后可拖动或编辑顶点）`)
    return layer
  } catch (err) {
    setStatus(`加载失败：${err.message}`)
    throw err
  } finally {
    editor.loading = false
  }
}

function removeLayer(id) {
  const map = mapInstance.value
  const layer = vectorLayers.get(id)
  if (map && layer) removeMapLayer(map, layer)
  vectorLayers.delete(id)
  const idx = editor.layers.findIndex((l) => l.id === id)
  if (idx >= 0) {
    if (editor.layers[idx].isMask) invalidateMaskCache()
    editor.layers.splice(idx, 1)
  }
  if (editor.selectedLayerId === id) editor.selectedLayerId = editor.layers[0]?.id || null
  if (featureInfo.open && featureInfo.hits.some((h) => h.layerId === id)) {
    for (const key of [...featureRefs.keys()]) {
      if (key.startsWith(`${id}:`)) featureRefs.delete(key)
    }
    const remaining = featureInfo.hits.filter((h) => h.layerId !== id)
    if (remaining.length) {
      featureInfo.hits = remaining
      featureInfo.activeIndex = Math.min(featureInfo.activeIndex, remaining.length - 1)
      applyActiveHit()
    } else {
      closeFeatureInfo()
    }
  }
  pushHistory()
  mapInstance.value?.render()
  setStatus('已删除图层')
}

function moveLayer(id, direction) {
  const idx = editor.layers.findIndex((l) => l.id === id)
  const target = idx + direction
  if (idx < 0 || target < 0 || target >= editor.layers.length) return
  const [item] = editor.layers.splice(idx, 1)
  editor.layers.splice(target, 0, item)
  editor.layers.forEach((l, i) => { l.zIndex = 10 + i })
  syncAllLayers()
  pushHistory()
}

function fitLayer(id) {
  const layer = vectorLayers.get(id)
  if (!layer) return
  const ext = layer.getSource().getExtent()
  if (ext && ext.every(Number.isFinite)) {
    mapInstance.value?.getView().fit(ext, { padding: [80, 80, 80, 80], maxZoom: 13, duration: 400 })
  }
}

function fitAll() {
  const map = mapInstance.value
  if (!map) return
  const extents = [...vectorLayers.values()]
    .filter((l) => l.getVisible())
    .map((l) => l.getSource().getExtent())
    .filter((e) => e && e.every(Number.isFinite))
  if (!extents.length) return
  const combined = extents.reduce((acc, e) => boundingExtent([acc, e]))
  map.getView().fit(combined, { padding: [80, 80, 80, 80], maxZoom: 13, duration: 400 })
}

// ---------------- 历史记录 ----------------
function serializeProject() {
  const layersData = editor.layers.map((meta) => {
    const layer = vectorLayers.get(meta.id)
    const collection = layer ? exportFeatureCollection(layer.getSource().getFeatures()) : { type: 'FeatureCollection', features: [] }
    return { meta: JSON.parse(JSON.stringify(meta)), geojson: collection }
  })
  return {
    version: 1,
    projectName: editor.projectName,
    editMode: editor.editMode,
    basemap: JSON.parse(JSON.stringify(editor.basemap)),
    legend: JSON.parse(JSON.stringify(editor.legend)),
    layers: layersData,
  }
}

function syncHistoryState() {
  historyState.canUndo = historyIndex > 0
  historyState.canRedo = historyIndex >= 0 && historyIndex < historyStack.length - 1
  historyState.index = historyIndex
  historyState.length = historyStack.length
}

function pushHistory() {
  if (restoring || batchDepth > 0) return
  clearPendingHistory()
  suppressWatch = true
  try {
    const snapshot = JSON.stringify(serializeProject())
    if (historyStack[historyIndex] === snapshot) return
    historyStack = historyStack.slice(0, historyIndex + 1)
    historyStack.push(snapshot)
    if (historyStack.length > HISTORY_LIMIT) historyStack.shift()
    historyIndex = historyStack.length - 1
    syncHistoryState()
    try { localStorage.setItem('region-analysis-map-studio:autosave', snapshot) } catch { /* 超出配额忽略 */ }
  } finally {
    suppressWatch = false
  }
}

/** 样式调整等高频变更的防抖历史记录 */
function clearPendingHistory() {
  if (historyTimer) {
    clearTimeout(historyTimer)
    historyTimer = null
  }
}

function scheduleHistory() {
  if (restoring || batchDepth > 0 || suppressingStyleWatch) return
  clearPendingHistory()
  historyTimer = setTimeout(() => {
    historyTimer = null
    pushHistory()
  }, 450)
}

function beginBatch() {
  batchDepth++
  clearPendingHistory()
}

function endBatch() {
  batchDepth = Math.max(0, batchDepth - 1)
  if (batchDepth === 0) pushHistory()
}

function restoreSnapshot(snapshot) {
  const map = mapInstance.value
  if (!map) return
  clearPendingHistory()
  closeFeatureInfo()
  restoring = true
  suppressWatch = true
  suppressingStyleWatch = true
  try {
    const data = JSON.parse(snapshot)
    vectorLayers.forEach((l) => removeMapLayer(map, l))
    vectorLayers.clear()
    editor.layers.splice(0)
    const format = new GeoJSON()
    for (const item of data.layers || []) {
      const meta = item.meta
      const features = format.readFeatures(item.geojson, {
        dataProjection: 'EPSG:4326',
        featureProjection: 'EPSG:3857',
      })
      addVectorLayer(meta, features)
    }
    editor.selectedLayerId = null
    editor.editMode = Boolean(data.editMode)
    if (data.legend) Object.assign(editor.legend, data.legend)
    if (data.projectName) editor.projectName = data.projectName
  } finally {
    suppressWatch = false
    restoring = false
    // 延后解除样式监听抑制，避免 Vue 异步 watcher 误生成新的历史分支
    setTimeout(() => { suppressingStyleWatch = false }, 80)
  }
  invalidateMaskCache()
  syncAllLayers()
  map.render()
}

function undo() {
  if (historyIndex <= 0) {
    setStatus('没有可撤销的操作')
    return false
  }
  historyIndex--
  restoreSnapshot(historyStack[historyIndex])
  syncHistoryState()
  setStatus(`已撤销（${historyIndex}/${historyStack.length - 1}）`)
  return true
}

function redo() {
  if (historyIndex >= historyStack.length - 1) {
    setStatus('没有可重做的操作')
    return false
  }
  historyIndex++
  restoreSnapshot(historyStack[historyIndex])
  syncHistoryState()
  setStatus(`已重做（${historyIndex}/${historyStack.length - 1}）`)
  return true
}

function clearAll() {
  const map = mapInstance.value
  if (!map) return false
  if (!editor.layers.length && !editor.legend.items.length) {
    setStatus('画布已是空的，无需清空')
    return false
  }
  clearArcPreview()
  closeFeatureInfo()
  beginBatch()
  try {
    ;[...vectorLayers.keys()].forEach(removeLayer)
    editor.legend.enabled = false
    editor.legend.items = []
    editor.selectedLayerId = null
  } finally {
    endBatch()
  }
  // 清空后同步清除本地自动保存草稿，确保刷新/重开不会残留旧数据
  try { localStorage.removeItem('region-analysis-map-studio:autosave') } catch { /* 忽略 */ }
  setStatus('已清空画布，可通过撤销恢复')
  return true
}

// ---------------- 图例生成与维护 ----------------
/** 图例项唯一键：类型(shape) + 名称(label) 相同即视为重复 */
function legendItemKey(item) {
  return `${item.shape || 'node'}|${String(item.label || '').trim()}`
}

/** 删除单个图例项（支持用户手动删除重复项或任意项） */
function removeLegendItem(index) {
  if (index < 0 || index >= editor.legend.items.length) return false
  editor.legend.items.splice(index, 1)
  if (!editor.legend.items.length) editor.legend.enabled = false
  scheduleHistory()
  setStatus('已删除图例项')
  return true
}

/** 一键清理同类型同名的重复图例，保留首次出现的项 */
function dedupeLegendItems() {
  const seen = new Set()
  const kept = []
  let removed = 0
  for (const item of editor.legend.items) {
    const key = legendItemKey(item)
    if (seen.has(key)) { removed++; continue }
    seen.add(key)
    kept.push(item)
  }
  if (!removed) {
    setStatus('图例中无同类型同名的重复项')
    return 0
  }
  editor.legend.items = kept
  if (!kept.length) editor.legend.enabled = false
  scheduleHistory()
  setStatus(`已删除 ${removed} 个同类型同名的重复图例`)
  return removed
}

function generateLegend() {
  const items = []
  const seen = new Set()
  let skipped = 0
  const pushUnique = (item) => {
    const key = legendItemKey(item)
    if (seen.has(key)) { skipped++; return }
    seen.add(key)
    items.push(item)
  }
  for (const meta of [...editor.layers].reverse()) {
    if (!meta.visible) continue
    const s = meta.style || {}
    if (['admin', 'polygon', 'axis'].includes(meta.kind)) {
      pushUnique({
        label: meta.name,
        shape: 'area',
        fill: s.fillColor,
        fillOpacity: s.fillOpacity,
        stroke: s.strokeColor,
      })
    } else if (meta.kind === 'line') {
      pushUnique({
        label: meta.name,
        shape: 'line',
        color: s.color,
        icon: s.arrowType && s.arrowType !== 'none'
          ? arrowSvgDataUri(s.arrowType, s.arrowColor || s.color, s.arrowStroke)
          : null,
      })
    } else if (meta.kind === 'node') {
      pushUnique({ label: meta.name, shape: 'node', color: s.color, nodeStyle: { ...s } })
    }
  }
  editor.legend.items = items
  editor.legend.enabled = items.length > 0
  scheduleHistory()
  setStatus(`已生成 ${items.length} 项图例${skipped ? `（已合并 ${skipped} 个同类型同名重复项）` : ''}，可微调`)
}

export function getNodeLegendSvg(nodeStyle) {
  return nodeSvg(nodeStyle).uri
}

// ---------------- 示例场景 ----------------
function getFeatureCenter(feature) {
  const p = feature?.get('center')
  if (Array.isArray(p) && p.length >= 2 && Number.isFinite(Number(p[0])) && Number.isFinite(Number(p[1]))) {
    return fromLonLat([Number(p[0]), Number(p[1])])
  }
  const ext = feature?.getGeometry()?.getExtent()
  if (ext && ext.every(Number.isFinite)) return getCenter(ext)
  return null
}

async function loadDemoScene(sceneId = 'yrd') {
  const scene = getDemoScene(sceneId)
  setStatus(`正在加载「${scene.name}」示例场景...`)
  editor.loading = true
  beginBatch()
  try {
    // 清空作为同一历史事务，保证「撤销」可一次性回到加载前
    closeFeatureInfo()
    ;[...vectorLayers.keys()].forEach(removeLayer)
    editor.legend.enabled = false
    editor.legend.items = []
    editor.selectedLayerId = null

    const centers = {}
    for (const c of scene.cities) {
      const data = await fetchBoundaryGeoJSON(c.adcode, false)
      const features = readBoundaryFeatures(data)
      const meta = createLayerMeta({ name: c.name, kind: 'admin', adcode: c.adcode, featureCount: features.length })
      meta.style.fillColor = c.color
      meta.style.strokeColor = c.glow
      meta.style.glowColor = c.glow
      meta.style.fillOpacity = 0.18
      addVectorLayer(meta, features)
      centers[c.name] = getFeatureCenter(features[0])
    }

    for (const axis of scene.axes || []) {
      const names = [axis.from, ...(axis.via || []), axis.to]
      const coords = names.map((n) => centers[n]).filter(Boolean)
      if (coords.length < 2) continue
      const poly = buildAxisPolygon(coords, { width: axis.width, arrow: axis.arrow !== false })
      const axisMeta = createLayerMeta({
        name: axis.name, kind: 'axis', featureCount: 1,
        axisOpts: { width: axis.width, arrow: axis.arrow !== false },
      })
      axisMeta.style = {
        ...DEFAULT_STYLES.axis,
        fillColor: axis.color,
        strokeColor: axis.glow,
        glowColor: axis.glow,
      }
      addVectorLayer(axisMeta, [new Feature({ geometry: new Polygon(poly), axisLine: coords })])
    }

    for (const link of scene.links || []) {
      if (!centers[link.from] || !centers[link.to]) continue
      const arc = buildArcLine(centers[link.from], centers[link.to], link.bend ?? 0.18)
      const meta = createLayerMeta({ name: link.label, kind: 'line', featureCount: 1 })
      meta.style = {
        ...DEFAULT_STYLES.line,
        color: link.color,
        arrowColor: link.color,
        arrowType: link.arrowType || 'chevron',
        arrowPosition: link.arrowPosition || 'end',
      }
      addVectorLayer(meta, [new Feature({ geometry: new LineString(arc), label: link.label })])
    }

    for (const c of scene.cities) {
      const p = centers[c.name]
      if (!p) continue
      const meta = createLayerMeta({ name: `${c.name}节点`, kind: 'node', featureCount: 1 })
      meta.style = {
        ...DEFAULT_STYLES.node,
        shape: scene.nodeShape || 'ring',
        color: c.glow,
        glowBlur: 12,
        label: c.name.replace(/(市|中国)/g, ''),
      }
      addVectorLayer(meta, [new Feature({ geometry: new Point(p) })])
    }

    if (scene.title && centers[scene.title.at]) {
      const tMeta = createLayerMeta({ name: '区域标题', kind: 'text', featureCount: 1 })
      tMeta.style = { ...DEFAULT_STYLES.text, text: scene.title.text, fontSize: 22, color: '#e8fff5' }
      const p = centers[scene.title.at]
      addVectorLayer(tMeta, [new Feature({ geometry: new Point([p[0], p[1] + (scene.title.dy || 120000)]) })])
    }

    editor.legend.title = scene.legendTitle || '图例'
    editor.projectName = scene.projectName
    generateLegend()
    editor.selectedLayerId = null
    fitAll()
    setTool('select')
    setStatus(`「${scene.name}」示例已加载，共 ${editor.layers.length} 个图层`)
    return scene
  } catch (err) {
    setStatus(`示例加载失败：${err.message}`)
    throw err
  } finally {
    endBatch()
    editor.loading = false
  }
}

export function initMap(targetEl) {
  const view = new View({
    projection: 'EPSG:3857',
    center: fromLonLat([120.2, 31.2]),
    zoom: 8,
    minZoom: 3,
    maxZoom: 18,
  })
  const map = new OLMap({
    target: targetEl,
    layers: buildBasemapLayers(),
    view,
    interactions: defaultInteractions({ rotate: false }),
    // 移除 OpenLayers 默认控件（缩放、旋转、版权归属），由应用自定义按钮接管
    controls: [],
  })
  mapInstance.value = map
  ensureHighlightLayer()

  map.on('singleclick', (evt) => {
    if (editor.tool !== 'select') return
    // 掩膜外的要素虽已裁剪隐藏，也应避免被点选命中
    if (!isPixelInMask(evt.pixel)) {
      closeFeatureInfo()
      editor.selectedLayerId = null
      return
    }
    const hits = collectFeatureHits(evt.pixel)
    editor.selectedLayerId = hits[0]?.layerId || null
    if (editor.queryEnabled) {
      if (hits.length) openFeatureInfo(hits, evt.pixel)
      else closeFeatureInfo()
    } else {
      closeFeatureInfo()
    }
  })

  map.on('pointermove', (evt) => {
    const el = map.getTargetElement()
    if (!el) return
    el.style.cursor = editor.tool !== 'select'
      ? 'crosshair'
      : (isPixelInMask(evt.pixel) && map.hasFeatureAtPixel(evt.pixel) ? 'pointer' : 'default')
  })

  watch(() => editor.selectedLayerId, () => {
    syncAllLayers()
    activateEditInteractions()
  })
  watch(() => editor.layers, () => {
    if (!suppressWatch) syncAllLayers()
  }, { deep: true })
  watch(() => ({ ...editor.basemap }), () => resetBasemap(), { deep: true })
  // 绘制过程中调整弯曲方向/弯曲度时，实时刷新弧形预览
  watch(() => [editor.drawOpts.arcBend, editor.drawOpts.arcDirection], () => {
    if (editor.tool !== 'arc' || !drawInteraction) return
    const sketch = drawInteraction.getOverlay().getSource().getFeatures()
      .find((f) => f.getGeometry()?.getType() === 'LineString')
    if (sketch) updateArcSketch(sketch.getGeometry()?.getCoordinates() || [])
  })

  // 建立初始基线，保证首次操作（如加载示例）也能被撤销
  historyStack = [JSON.stringify(serializeProject())]
  historyIndex = 0
  syncHistoryState()

  // 注意：不再在启动时自动恢复本地自动保存的草稿。
  // 此前行为会导致每次打开页面都带着上次的图层数据，且清空后刷新又可能被重新恢复，让用户困惑。
  // 现在初始始终是干净空白画布；自动保存仅作运行期崩溃兜底，需要时可通过「导入 JSON」手动恢复导出的项目。

  return map
}

export function getCoordinateInfo(coordinate) {
  const lonLat = toLonLat(coordinate)
  return `${lonLat[0].toFixed(5)}, ${lonLat[1].toFixed(5)}`
}

export {
  setTool,
  setEditMode,
  setMaskLayer,
  finishDrawing,
  cancelDrawing,
  scheduleHistory,
  clearPendingHistory,
  beginBatch,
  endBatch,
  addBoundaryLayer,
  addFeatureLayer,
  importGeoJSON,
  toggleQuery,
  selectFeatureHit,
  closeFeatureInfo,
  addSymbolAt,
  dropSymbolAtPixel,
  removeLayer,
  moveLayer,
  fitLayer,
  fitAll,
  pushHistory,
  undo,
  redo,
  clearAll,
  generateLegend,
  removeLegendItem,
  dedupeLegendItems,
  loadDemoScene,
  serializeProject,
  restoreSnapshot,
  exportMapPng,
  downloadJson,
  getCenter,
}
