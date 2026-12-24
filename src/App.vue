<template>
  <div class="studio-layout">
    <TopBar @open-export="exportVisible = true" @open-key="keyVisible = true" />

    <div class="studio-body">
      <LeftPanel />

      <main class="map-stage">
        <div ref="mapEl" class="map-canvas"></div>

        <div class="map-overlay-controls">
          <el-button class="map-tool-btn map-tool-round" size="small" circle title="放大" @click="zoomBy(1)">＋</el-button>
          <el-button class="map-tool-btn map-tool-round" size="small" circle title="缩小" @click="zoomBy(-1)">－</el-button>
          <el-button class="map-tool-btn map-tool-round" size="small" circle title="全图适配" @click="fitAll">⤢</el-button>
          <div class="map-tool-divider"></div>
          <el-button class="map-tool-btn" size="small" :type="editor.basemap.type === 'vector' ? 'success' : 'default'" title="矢量地图" @click="switchBase('vector')">矢量</el-button>
          <el-button class="map-tool-btn" size="small" :type="editor.basemap.type === 'satellite' ? 'success' : 'default'" title="影像地图" @click="switchBase('satellite')">影像</el-button>
        </div>

        <div v-if="editor.tool !== 'select'" class="draw-control-bar">
          <span class="draw-mode-label">正在绘制：{{ TOOL_LABELS[editor.tool] || editor.tool }}</span>
          <el-button size="small" type="success" @click="finishDrawing">✓ 完成绘制</el-button>
          <el-button size="small" @click="cancelDrawing">✕ 取消 (Esc)</el-button>
        </div>

        <LegendOverlay />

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
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import TopBar from './components/TopBar.vue'
import LeftPanel from './components/LeftPanel.vue'
import Inspector from './components/Inspector.vue'
import LegendOverlay from './components/LegendOverlay.vue'
import AmapKeyDialog from './components/AmapKeyDialog.vue'
import ExportDialog from './components/ExportDialog.vue'
import { editor } from './store/editor.js'
import {
  initMap, mapInstance, getCoordinateInfo, removeLayer, undo, redo,
  finishDrawing, cancelDrawing, scheduleHistory, clearPendingHistory, fitAll,
} from './composables/useMap.js'

const TOOL_LABELS = {
  node: '节点图标', axis: '发展轴线', polygon: '快速多边形',
  line: '联络折线', arc: '弧形箭头', text: '文字标注',
}

const mapEl = ref(null)
const coord = ref('')
const keyVisible = ref(false)
const exportVisible = ref(false)

function switchBase(type) {
  editor.basemap.type = type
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
