<template>
  <div>
    <div class="section-title">图层管理（{{ editor.layers.length }}）· 自上而下为绘制顺序</div>
    <div v-if="!editor.layers.length" class="empty">暂无图层，请先添加行政区或绘制要素</div>
    <div
      v-for="(meta, idx) in [...editor.layers].reverse()"
      :key="meta.id"
      class="layer-item"
      :class="{ active: editor.selectedLayerId === meta.id }"
      @click="editor.selectedLayerId = meta.id"
    >
      <span class="layer-swatch" :style="{ background: swatch(meta) }"></span>
      <div style="flex: 1; min-width: 0;">
        <div class="item-name">{{ meta.name }}</div>
        <div class="item-meta">{{ kindLabel(meta.kind) }}<template v-if="meta.featureCount > 1"> · {{ meta.featureCount }} 要素</template><span v-if="meta.isMask" class="mask-tag"> · 掩膜</span></div>
      </div>
      <button class="icon-btn" :title="meta.visible ? '隐藏' : '显示'" @click.stop="meta.visible = !meta.visible">{{ meta.visible ? '👁' : '🚫' }}</button>
      <button
        class="icon-btn"
        :disabled="meta.kind === 'admin' && !editor.editMode"
        :title="meta.kind === 'admin' && !editor.editMode ? '请先在顶部点击「编辑图层」' : (meta.locked ? '解锁' : '锁定')"
        @click.stop="meta.locked = !meta.locked"
      >{{ meta.locked ? '🔒' : '🔓' }}</button>
      <button class="icon-btn" title="上移一层" @click.stop="moveLayer(meta.id, 1)">↑</button>
      <button class="icon-btn" title="下移一层" @click.stop="moveLayer(meta.id, -1)">↓</button>
      <button class="icon-btn" title="缩放到该图层" @click.stop="fitLayer(meta.id)">⤢</button>
      <button class="icon-btn danger" title="删除" @click.stop="removeLayer(meta.id)">✕</button>
    </div>
    <div style="margin-top: 12px; display: flex; gap: 8px;">
      <el-button size="small" style="flex:1" @click="fitAll">全图适配</el-button>
    </div>
  </div>
</template>

<script setup>
import { editor } from '../store/editor.js'
import { removeLayer, moveLayer, fitLayer, fitAll } from '../composables/useMap.js'
import { hexToRgba } from '../utils/style.js'

const kindMap = {
  admin: '行政区', polygon: '自定义区域', axis: '发展轴线', line: '联络轴线', node: '节点图标', text: '文字标注',
}
function kindLabel(kind) { return kindMap[kind] || kind }
function swatch(meta) {
  const s = meta.style || {}
  return hexToRgba(s.fillColor || s.color || s.strokeColor || '#39ffb6', Math.max(0.35, s.fillOpacity ?? 0.8))
}
</script>

<style scoped>
.empty { color: var(--text-2); font-size: 12px; text-align: center; padding: 24px 0; }
.icon-btn:disabled { opacity: 0.35; cursor: not-allowed; }
.mask-tag { color: var(--accent); font-weight: 600; }
</style>
