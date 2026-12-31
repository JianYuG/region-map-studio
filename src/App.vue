<template>
  <div class="studio-layout">
    <TopBar @open-export="exportVisible = true" @open-key="keyVisible = true" />

    <div class="studio-body">
      <LeftPanel />

      <main
        class="map-stage"
        :class="{ 'is-drop-target': dropActive }"
        @dragover.prevent="onDragOver"
        @dragleave="onDragLeave"
        @drop.prevent="onDrop"
      >
        <div ref="mapEl" class="map-canvas"></div>
        <img v-if="dropActive && dropGhost" class="drop-ghost" :src="dropGhost" :style="{ left: dropPos.x + 'px', top: dropPos.y + 'px' }" />

        <div class="map-overlay-controls">
          <el-button class="map-tool-btn map-tool-round" size="small" circle title="放大" @click="zoomBy(1)">＋</el-button>
          <el-button class="map-tool-btn map-tool-round" size="small" circle title="缩小" @click="zoomBy(-1)">－</el-button>
          <el-button class="map-tool-btn map-tool-round" size="small" circle title="全图适配" @click="fitAll">⤢</el-button>
          <div class="map-tool-divider"></div>
          <el-button class="map-tool-btn" size="small" :type="editor.basemap.type === 'vector' ? 'success' : 'default'" title="矢量地图" @click="switchBase('vector')">矢量</el-button>
          <el-button class="map-tool-btn" size="small" :type="editor.basemap.type === 'satellite' ? 'success' : 'default'" title="影像地图" @click="switchBase('satellite')">影像</el-button>
          <el-button
            class="map-tool-btn"
            size="small"
            :type="currentLabelVisible ? 'success' : 'default'"
            :title="currentLabelTitle"
            @click="toggleCurrentLabel"
          >{{ currentLabelVisible ? '标注 开' : '标注 关' }}</el-button>
          <el-button
            class="map-tool-btn"
            size="small"
            :type="editor.queryEnabled ? 'success' : 'default'"
            title="属性查询：单击行政区或导入的要素查看字段属性"
            @click="toggleQuery"
          >ⓘ 属性</el-button>
        </div>

        <div v-if="editor.tool !== 'select'" class="draw-control-bar">
          <span class="draw-mode-label">正在绘制：{{ TOOL_LABELS[editor.tool] || editor.tool }}</span>
          <el-button size="small" type="success" @click="finishDrawing">✓ 完成绘制</el-button>
          <el-button size="small" @click="cancelDrawing">✕ 取消 (Esc)</el-button>
        </div>

        <LegendOverlay />
        <FeatureInfoPopup />

        <div class="status-bar">
          <span>● {{ editor.status }}</span>
          <span v-if="coord">坐标 {{ coord }}</span>
          <span>图层 {{ editor.layers.length }}</span>
        </div>
      </main>

      <aside class="panel-right"><Inspector /></aside>
    </div>

    <AmapKeyDialog v-model="keyVisible" />
    <ExportDialog v-model="exportVisible" />
  </div>
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import TopBar from './components/TopBar.vue'
import LeftPanel from './components/LeftPanel.vue'
import Inspector from './components/Inspector.vue'
import LegendOverlay from './components/LegendOverlay.vue'
import FeatureInfoPopup from './components/FeatureInfoPopup.vue'
import AmapKeyDialog from './components/AmapKeyDialog.vue'
import ExportDialog from './components/ExportDialog.vue'
import { editor } from './store/editor.js'
import {
  initMap, mapInstance, getCoordinateInfo, removeLayer, undo, redo,
  finishDrawing, cancelDrawing, scheduleHistory, clearPendingHistory, fitAll,
  dropSymbolAtPixel, toggleQuery,
} from './composables/useMap.js'
import { ICON_DRAG_MIME, symbolSvgDataUri } from './utils/symbolLibrary.js'

const TOOL_LABELS = {
  node: '节点图标', axis: '发展轴线', polygon: '快速多边形',
  line: '联络折线', arc: '弧形箭头', text: '文字标注',
}

const mapEl = ref(null)
const coord = ref('')
const keyVisible = ref(false)
const exportVisible = ref(false)

// 图标样式库拖放到地图：实时预览 + 按落点像素转换成地图坐标
const dropActive = ref(false)
const dropPos = ref({ x: 0, y: 0 })
const dropGhost = computed(() => symbolSvgDataUri(editor.drawOpts.iconId, editor.drawOpts.symbolColor))

function onDragOver(e) {
  if (!e.dataTransfer?.types?.includes(ICON_DRAG_MIME)) return
  e.dataTransfer.dropEffect = 'copy'
  dropActive.value = true
  const rect = mapEl.value?.getBoundingClientRect()
  if (rect) dropPos.value = { x: e.clientX - rect.left, y: e.clientY - rect.top }
}

function onDragLeave(e) {
  if (e.currentTarget.contains(e.relatedTarget)) return
  dropActive.value = false
}

function onDrop(e) {
  const iconId = e.dataTransfer?.getData(ICON_DRAG_MIME) || editor.drawOpts.iconId
  dropActive.value = false
  if (!iconId) return
  const rect = mapEl.value?.getBoundingClientRect()
  if (!rect) return
  dropSymbolAtPixel([e.clientX - rect.left, e.clientY - rect.top], iconId)
}

function switchBase(type) {
  editor.basemap.type = type
}

// 当前底图对应的注记开关：矢量/路网共用 vectorLabel，影像使用 satelliteLabel
const currentLabelKey = computed(() => (editor.basemap.type === 'satellite' ? 'satelliteLabel' : 'vectorLabel'))
const currentLabelVisible = computed(() => Boolean(editor.basemap[currentLabelKey.value]))
const currentLabelTitle = computed(() =>
  editor.basemap.type === 'satellite'
    ? '显示/隐藏影像地图标注（道路与地名）'
    : '显示/隐藏矢量地图标注（地名与 POI）',
)
function toggleCurrentLabel() {
  editor.basemap[currentLabelKey.value] = !editor.basemap[currentLabelKey.value]
}

function zoomBy(delta) {
  const view = mapInstance.value?.getView()
  if (!view) return
  view.setZoom(Math.min(18, Math.max(3, (view.getZoom() || 8) + delta)))
}

function onKeyDown(e) {
  if (['INPUT', 'TEXTAREA'].includes(e.target?.tagName)) return
  if (e.key === 'Escape') {
    cancelDrawing()
    return
  }
  if (e.key === 'Enter' && editor.tool !== 'select') {
    e.preventDefault()
    finishDrawing()
    return
  }
  if (e.key === 'Delete' || e.key === 'Backspace') {
    if (editor.selectedLayerId) removeLayer(editor.selectedLayerId)
  }
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
    e.preventDefault()
    if (e.shiftKey) redo()
    else undo()
  }
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
    e.preventDefault()
    redo()
  }
}

onMounted(() => {
  const map = initMap(mapEl.value)
  map.on('pointermove', (evt) => {
    coord.value = getCoordinateInfo(evt.coordinate)
  })
  window.addEventListener('keydown', onKeyDown)
})

watch(
  () => JSON.stringify(editor.layers.map((l) => [l.id, l.name, l.visible, l.locked, l.style, l.axisOpts])),
  () => scheduleHistory(),
)

onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKeyDown)
  clearPendingHistory()
})
</script>
