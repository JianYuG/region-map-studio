<template>
  <div v-if="editor.legend.enabled" class="legend-card" :style="{ left: editor.legend.x + 'px', top: editor.legend.y + 'px' }">
    <div class="legend-title" @pointerdown="startDrag" style="cursor: move; user-select: none;">
      <span>{{ editor.legend.title || '图例' }}</span>
      <span style="display:flex; gap:4px;">
        <button class="icon-btn" title="生成/刷新图例（自动合并同类型同名重复项）" @pointerdown.stop @click="generateLegend">↻</button>
        <button class="icon-btn" title="删除同类型同名的重复图例" @pointerdown.stop @click="dedupeLegendItems">去重</button>
        <button class="icon-btn danger" title="关闭图例" @pointerdown.stop @click="editor.legend.enabled = false">✕</button>
      </span>
    </div>
    <div v-for="(item, idx) in editor.legend.items" :key="idx" class="legend-row" :class="{ 'is-dup': duplicateKeys.has(legendKey(item)) }">
      <span class="legend-swatch" v-if="item.shape === 'area'" :style="{ background: hexToRgba(item.fill, item.fillOpacity ?? 0.3), border: '2px solid ' + (item.stroke || '#7dffcf') }"></span>
      <span class="legend-line" v-else-if="item.shape === 'line'" :style="{ borderColor: item.color }"></span>
      <span class="legend-arrow" v-else-if="item.icon"><img :src="item.icon" /></span>
      <span class="legend-arrow" v-else-if="item.nodeStyle?.iconId"><img :src="symbolSvgDataUri(item.nodeStyle.iconId, item.nodeStyle.color)" /></span>
      <span class="legend-swatch" v-else :style="{ borderRadius: '50%', background: hexToRgba(item.color, 0.35), border: '2px solid ' + item.color }"></span>
      <el-input v-model="item.label" size="small" class="legend-edit" />
      <button class="icon-btn legend-del" :title="duplicateKeys.has(legendKey(item)) ? '删除重复图例项' : '删除图例项'" @pointerdown.stop @click="removeLegendItem(idx)">✕</button>
    </div>
    <div class="legend-foot" @pointerdown.stop>
      <span>透明度</span>
      <el-slider v-model="editor.legend.bgOpacity" :min="0.2" :max="1" :step="0.05" size="small" style="flex:1" />
    </div>
  </div>
  <el-button v-else class="legend-fab" size="small" type="primary" plain @click="generateLegend">✨ 生成图例</el-button>
</template>

<script setup>
import { computed } from 'vue'
import { editor } from '../store/editor.js'
import { generateLegend, removeLegendItem, dedupeLegendItems } from '../composables/useMap.js'
import { hexToRgba } from '../utils/style.js'
import { symbolSvgDataUri } from '../utils/symbolLibrary.js'

function legendKey(item) {
  return `${item.shape || 'node'}|${String(item.label || '').trim()}`
}

// 同类型 + 同名字的图例项标为重复，删除按钮高亮提示
const duplicateKeys = computed(() => {
  const counts = new Map()
  for (const item of editor.legend.items) {
    const key = legendKey(item)
    counts.set(key, (counts.get(key) || 0) + 1)
  }
  return new Set([...counts].filter(([, count]) => count > 1).map(([key]) => key))
})

let dragging = false
let startX = 0
let startY = 0
let originX = 0
let originY = 0

function startDrag(e) {
  dragging = true
  startX = e.clientX
  startY = e.clientY
  originX = editor.legend.x
  originY = editor.legend.y
  window.addEventListener('pointermove', onMove)
  window.addEventListener('pointerup', onUp)
}
function onMove(e) {
  if (!dragging) return
  editor.legend.x = Math.max(8, originX + e.clientX - startX)
  editor.legend.y = Math.max(8, originY + e.clientY - startY)
}
function onUp() {
  dragging = false
  window.removeEventListener('pointermove', onMove)
  window.removeEventListener('pointerup', onUp)
}
</script>

<style scoped>
.legend-edit { width: 96px; }
.legend-del { font-size: 11px; padding: 2px 3px; }
.legend-row.is-dup .legend-del { color: var(--danger); }
.legend-row.is-dup .legend-del:hover { background: rgba(255,107,139,0.15); }
.legend-edit :deep(.el-input__wrapper) { background: transparent !important; box-shadow: none !important; padding: 0 4px !important; }
.legend-foot { display: flex; align-items: center; gap: 8px; margin-top: 8px; padding-top: 6px; border-top: 1px solid var(--line); color: var(--text-2); font-size: 10px; }
.legend-fab { position: absolute; left: 16px; top: 16px; z-index: 25; }
</style>
