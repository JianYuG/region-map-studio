<template>
  <div v-if="featureInfo.open && active" class="feature-info-card" :style="cardStyle">
    <div class="fi-head">
      <div class="fi-title">
        <span class="fi-icon">ⓘ</span>
        <strong>字段属性</strong>
        <span class="fi-geom">{{ active.geometryType }}</span>
      </div>
      <button class="fi-close" title="关闭属性查询" @click="closeFeatureInfo">✕</button>
    </div>

    <div class="fi-layer" :title="active.layerName">
      <span>图层：{{ active.layerName }}</span>
      <span class="fi-kind">{{ KIND_LABEL[active.kind] || active.kind }}</span>
    </div>

    <div v-if="featureInfo.hits.length > 1" class="fi-switch">
      <button class="fi-mini-btn" title="上一个要素" @click="selectFeatureHit(featureInfo.activeIndex - 1)">◀</button>
      <span>命中 {{ featureInfo.hits.length }} 个要素 · 第 {{ featureInfo.activeIndex + 1 }} 个</span>
      <button class="fi-mini-btn" title="下一个要素" @click="selectFeatureHit(featureInfo.activeIndex + 1)">▶</button>
    </div>

    <el-input
      v-if="active.rows.length > 6"
      v-model="keyword"
      size="small"
      clearable
      placeholder="筛选字段名或字段值"
      class="fi-search"
    />

    <div class="fi-rows">
      <div v-for="row in filteredRows" :key="row.key" class="fi-row">
        <span class="fi-key" :title="row.key">{{ row.key }}</span>
        <span class="fi-val" :title="row.value">{{ row.value }}</span>
      </div>
      <div v-if="!filteredRows.length" class="fi-empty">
        {{ active.rows.length ? '没有匹配的字段' : '该要素无额外字段属性（仅包含几何信息）' }}
      </div>
    </div>

    <div class="fi-foot">
      <button class="fi-action" title="缩放地图到当前要素" @click="zoomToActive">⤢ 定位</button>
      <button class="fi-action" title="复制当前要素字段 JSON" @click="copyJson">⧉ 复制 JSON</button>
      <button class="fi-action" @click="closeFeatureInfo">关闭</button>
    </div>
  </div>
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import { featureInfo, closeFeatureInfo, selectFeatureHit } from '../composables/useMap.js'
import { mapInstance } from '../composables/useMap.js'

const KIND_LABEL = {
  admin: '行政区', polygon: '区域', axis: '发展轴线',
  line: '线要素', node: '点要素', text: '文字',
}

const keyword = ref('')
const stageSize = reactive({ w: 1000, h: 700 })
const active = computed(() => featureInfo.hits[featureInfo.activeIndex] || null)
const filteredRows = computed(() => {
  const rows = active.value?.rows || []
  const q = keyword.value.trim().toLowerCase()
  if (!q) return rows
  return rows.filter((r) => r.key.toLowerCase().includes(q) || r.value.toLowerCase().includes(q))
})

const CARD_W = 310
const CARD_H = 360
const cardStyle = computed(() => {
  const [px, py] = featureInfo.pixel || [0, 0]
  let left = px + 18
  let top = py - 24
  if (left + CARD_W > stageSize.w - 12) left = px - CARD_W - 18
  if (left < 12) left = 12
  if (top + CARD_H > stageSize.h - 52) top = stageSize.h - CARD_H - 52
  if (top < 12) top = 12
  return { left: `${Math.round(left)}px`, top: `${Math.round(top)}px` }
})

function updateStageSize() {
  const el = document.querySelector('.map-stage')
  if (el) {
    stageSize.w = el.clientWidth
    stageSize.h = el.clientHeight
  }
}

function zoomToActive() {
  const map = mapInstance.value
  const hit = active.value
  if (!map || !hit) return
  const layer = map.getLayers().getArray().find((l) => l.get('metaId') === hit.layerId)
  const feature = layer?.getSource?.()?.getFeatures?.().find((f) => `${hit.layerId}:${f.ol_uid}` === hit.key)
  const ext = feature?.getGeometry()?.getExtent()
  if (!ext || !ext.every(Number.isFinite)) return
  map.getView().fit(ext, { padding: [60, 60, 60, 60], maxZoom: 14, duration: 350 })
}

async function copyJson() {
  const raw = active.value?.raw
  if (!raw) return
  const text = JSON.stringify(raw, null, 2)
  try {
    if (navigator.clipboard?.writeText && window.isSecureContext) {
      await navigator.clipboard.writeText(text)
    } else {
      // 局域网 HTTP 非安全上下文下 clipboard API 不可用，使用 textarea 兜底
      const ta = document.createElement('textarea')
      ta.value = text
      ta.style.position = 'fixed'
      ta.style.opacity = '0'
      document.body.appendChild(ta)
      ta.select()
      const ok = document.execCommand('copy')
      ta.remove()
      if (!ok) throw new Error('浏览器拒绝复制')
    }
    ElMessage.success('已复制要素字段 JSON')
  } catch {
    ElMessage.warning('复制失败，请手动选择字段内容')
  }
}

watch(() => [featureInfo.open, featureInfo.activeIndex], () => { keyword.value = '' })
watch(() => featureInfo.pixel, updateStageSize)

onMounted(() => {
  updateStageSize()
  window.addEventListener('resize', updateStageSize)
})
onBeforeUnmount(() => window.removeEventListener('resize', updateStageSize))
</script>

<style scoped>
.feature-info-card {
  position: absolute; z-index: 28; width: 310px; max-height: calc(100% - 64px);
  display: flex; flex-direction: column;
  background: rgba(7, 18, 27, 0.96); border: 1px solid var(--line-strong);
  border-radius: 9px; box-shadow: 0 12px 36px rgba(0, 0, 0, 0.6);
  backdrop-filter: blur(8px); overflow: hidden;
}
.fi-head {
  display: flex; align-items: center; justify-content: space-between;
  padding: 8px 10px; border-bottom: 1px solid var(--line);
  background: rgba(57, 255, 182, 0.08);
}
.fi-title { display: flex; align-items: center; gap: 6px; color: var(--text-0); font-size: 13px; }
.fi-icon { color: var(--accent); font-size: 15px; }
.fi-geom { font-size: 10px; color: var(--accent-2); border: 1px solid var(--line); border-radius: 4px; padding: 1px 5px; }
.fi-close { background: transparent; border: none; color: var(--text-2); cursor: pointer; font-size: 13px; padding: 2px 4px; }
.fi-close:hover { color: var(--danger); }
.fi-layer {
  display: flex; align-items: center; justify-content: space-between; gap: 8px;
  padding: 7px 10px; font-size: 11px; color: var(--text-1); border-bottom: 1px solid var(--line);
}
.fi-layer > span:first-child { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.fi-kind { color: var(--text-2); flex-shrink: 0; }
.fi-switch {
  display: flex; align-items: center; justify-content: space-between; gap: 6px;
  padding: 5px 10px; font-size: 11px; color: var(--accent); border-bottom: 1px solid var(--line);
}
.fi-mini-btn {
  background: var(--bg-2); border: 1px solid var(--line); border-radius: 4px;
  color: var(--text-1); cursor: pointer; font-size: 10px; padding: 2px 6px;
}
.fi-mini-btn:hover { border-color: var(--accent); color: var(--accent); }
.fi-search { margin: 8px 10px 2px; width: calc(100% - 20px); }
.fi-rows { flex: 1; overflow-y: auto; max-height: 230px; padding: 4px 10px 8px; }
.fi-rows::-webkit-scrollbar { width: 5px; }
.fi-rows::-webkit-scrollbar-thumb { background: rgba(125,255,207,0.25); border-radius: 3px; }
.fi-row {
  display: grid; grid-template-columns: 40% 60%; gap: 6px;
  padding: 5px 0; border-bottom: 1px dashed rgba(125,255,207,0.1); font-size: 11px; line-height: 1.5;
}
.fi-row:last-child { border-bottom: none; }
.fi-key { color: var(--text-2); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; word-break: break-all; }
.fi-val { color: var(--text-0); word-break: break-all; white-space: pre-wrap; }
.fi-empty { color: var(--text-2); font-size: 11px; text-align: center; padding: 18px 6px; }
.fi-foot {
  display: flex; gap: 6px; padding: 7px 10px; border-top: 1px solid var(--line);
  background: rgba(12, 24, 34, 0.7);
}
.fi-action {
  flex: 1; background: var(--bg-2); border: 1px solid var(--line); border-radius: 5px;
  color: var(--text-1); font-size: 11px; cursor: pointer; padding: 4px 2px;
}
.fi-action:hover { border-color: var(--accent); color: var(--accent); }
</style>
