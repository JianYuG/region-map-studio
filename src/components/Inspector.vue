<template>
  <div class="panel-header">样式属性</div>
  <div class="panel-scroll">
    <div v-if="!meta" class="empty">
      <div style="font-size: 28px; margin-bottom: 8px;">◈</div>
      在地图或图层列表中选中一个要素，<br />即可编辑其样式与箭头。
    </div>

    <template v-else>
      <div class="section-title">基本信息</div>
      <div class="field-row">
        <label>名称</label>
        <el-input v-model="meta.name" size="small" />
      </div>
      <div class="field-row">
        <label>显示 / 锁定</label>
        <div style="display:flex; gap:12px;">
          <el-switch v-model="meta.visible" size="small" />
          <el-tooltip :disabled="!(meta.kind === 'admin' && !editor.editMode)" content="请先在顶部点击「编辑图层」" placement="top">
            <el-switch v-model="meta.locked" size="small" active-text="锁" :disabled="meta.kind === 'admin' && !editor.editMode" />
          </el-tooltip>
        </div>
      </div>

      <!-- 行政区掩膜：开启后底图与其他数据仅显示在该行政区范围内 -->
      <template v-if="meta.kind === 'admin'">
        <div class="section-title">掩膜裁剪</div>
        <div class="field-row">
          <label>作为掩膜</label>
          <el-switch :model-value="Boolean(meta.isMask)" size="small" @update:model-value="setMaskLayer(meta.id, $event)" />
        </div>
        <div class="mask-hint">开启后仅显示该行政区范围内的底图与数据；同一时刻仅允许一个掩膜，关闭或删除该行政区即恢复全图。</div>
      </template>

      <!-- 区域类：行政区 / 快速多边形 / 发展轴线 -->
      <template v-if="['admin', 'polygon', 'axis'].includes(meta.kind)">
        <div class="section-title">区域填充与荧光边界</div>
        <div class="field-row"><label>填充色</label><el-color-picker v-model="meta.style.fillColor" size="small" /></div>
        <div class="field-row">
          <label>填充透明度</label>
          <el-slider v-model="meta.style.fillOpacity" :min="0" :max="1" :step="0.02" size="small" style="flex:1" />
          <span class="val">{{ Math.round(meta.style.fillOpacity * 100) }}%</span>
        </div>
        <div class="field-row"><label>边界色</label><el-color-picker v-model="meta.style.strokeColor" size="small" /></div>
        <div class="field-row">
          <label>边界宽度</label>
          <el-slider v-model="meta.style.strokeWidth" :min="0" :max="10" :step="0.5" size="small" style="flex:1" />
          <span class="val">{{ meta.style.strokeWidth }}</span>
        </div>
        <div class="field-row"><label>荧光色</label><el-color-picker v-model="meta.style.glowColor" size="small" /></div>
        <div class="field-row">
          <label>边缘模糊度</label>
          <el-slider v-model="meta.style.glowBlur" :min="0" :max="40" :step="1" size="small" style="flex:1" />
          <span class="val">{{ meta.style.glowBlur }}</span>
        </div>
        <div class="field-row">
          <label>边界线型</label>
          <el-select v-model="dashKey" size="small" @change="onDashChange">
            <el-option label="实线" value="solid" />
            <el-option label="虚线" value="dash" />
            <el-option label="点线" value="dot" />
          </el-select>
        </div>
        <div class="field-row">
          <label>显示名称</label>
          <el-switch v-model="meta.style.showLabel" size="small" />
        </div>
        <div v-if="meta.style.showLabel" class="field-row">
          <label>名称字号</label>
          <el-slider v-model="meta.style.labelSize" :min="9" :max="24" size="small" style="flex:1" />
          <span class="val">{{ meta.style.labelSize }}</span>
        </div>

        <template v-if="meta.kind === 'axis'">
          <div class="section-title">发展轴线带重建</div>
          <div class="field-row">
            <label>带宽 (km)</label>
            <el-slider :model-value="Math.round((meta.axisOpts?.width || 14000) / 1000)" :min="2" :max="60" size="small" style="flex:1" @update:model-value="updateAxisWidth" />
            <span class="val">{{ Math.round((meta.axisOpts?.width || 14000) / 1000) }}</span>
          </div>
          <div class="field-row">
            <label>末端箭尖</label>
            <el-switch :model-value="Boolean(meta.axisOpts?.arrow)" size="small" @update:model-value="updateAxisArrow" />
          </div>
        </template>
      </template>

      <!-- 折线 / 联络轴线 -->
      <template v-if="meta.kind === 'line'">
        <div class="section-title">轴线样式</div>
        <div class="field-row"><label>线色</label><el-color-picker v-model="meta.style.color" size="small" /></div>
        <div class="field-row">
          <label>线宽</label>
          <el-slider v-model="meta.style.width" :min="1" :max="16" :step="0.5" size="small" style="flex:1" />
          <span class="val">{{ meta.style.width }}</span>
        </div>
        <div class="field-row">
          <label>透明度</label>
          <el-slider v-model="meta.style.opacity" :min="0.1" :max="1" :step="0.05" size="small" style="flex:1" />
          <span class="val">{{ Math.round(meta.style.opacity * 100) }}%</span>
        </div>
        <div class="field-row"><label>发光色</label><el-color-picker v-model="meta.style.glowColor" size="small" /></div>
        <div class="field-row">
          <label>发光模糊</label>
          <el-slider v-model="meta.style.glowBlur" :min="0" :max="30" size="small" style="flex:1" />
          <span class="val">{{ meta.style.glowBlur }}</span>
        </div>
        <div class="field-row">
          <label>线型</label>
          <el-select v-model="dashKey" size="small" @change="onDashChange">
            <el-option label="实线" value="solid" />
            <el-option label="虚线" value="dash" />
            <el-option label="点线" value="dot" />
          </el-select>
        </div>

        <div class="section-title">箭头样式库</div>
        <div class="field-row">
          <label>箭头形状</label>
          <el-select v-model="meta.style.arrowType" size="small">
            <el-option v-for="a in ARROW_TYPES" :key="a.value" :label="a.label" :value="a.value" />
          </el-select>
        </div>
        <div class="field-row">
          <label>箭头位置</label>
          <el-select v-model="meta.style.arrowPosition" size="small">
            <el-option v-for="p in ARROW_POSITIONS" :key="p.value" :label="p.label" :value="p.value" />
          </el-select>
        </div>
        <div class="field-row"><label>箭头颜色</label><el-color-picker v-model="meta.style.arrowColor" size="small" /></div>
        <div class="field-row">
          <label>箭头大小</label>
          <el-slider v-model="meta.style.arrowSize" :min="10" :max="60" size="small" style="flex:1" />
          <span class="val">{{ meta.style.arrowSize }}</span>
        </div>
        <div v-if="meta.style.arrowPosition === 'spread'" class="field-row">
          <label>沿线间距</label>
          <el-slider v-model="meta.style.arrowSpacing" :min="30" :max="240" size="small" style="flex:1" />
          <span class="val">{{ meta.style.arrowSpacing }}</span>
        </div>
        <div class="field-row"><label>平滑曲线</label><el-switch v-model="meta.style.smooth" size="small" /></div>
      </template>

      <!-- 节点图标 -->
      <template v-if="meta.kind === 'node'">
        <div class="section-title">节点图标</div>
        <div class="field-row">
          <label>预设图标</label>
          <el-select v-model="iconSelectValue" size="small" clearable placeholder="基础几何形状">
            <el-option-group v-for="cat in ICON_CATEGORIES" :key="cat" :label="cat">
              <el-option v-for="ic in getIconsByCategory(cat)" :key="ic.id" :label="ic.name" :value="ic.id" />
            </el-option-group>
          </el-select>
        </div>
        <div v-if="!meta.style.iconId" class="field-row">
          <label>形状</label>
          <el-select v-model="meta.style.shape" size="small">
            <el-option v-for="n in NODE_SHAPES" :key="n.value" :label="n.label" :value="n.value" />
          </el-select>
        </div>
        <div class="field-row"><label>{{ meta.style.iconId ? '图标颜色' : '主色' }}</label><el-color-picker v-model="meta.style.color" size="small" /></div>
        <div class="field-row"><label>描边色</label><el-color-picker v-model="meta.style.strokeColor" size="small" /></div>
        <div class="field-row">
          <label>{{ meta.style.iconId ? '图标尺寸' : '半径' }}</label>
          <el-slider v-model="meta.style.radius" :min="6" :max="60" size="small" style="flex:1" />
          <span class="val">{{ meta.style.radius }}</span>
        </div>
        <div v-if="meta.style.shape === 'ellipse'" class="field-row">
          <label>纵向半径</label>
          <el-slider v-model="meta.style.radiusY" :min="6" :max="60" size="small" style="flex:1" />
          <span class="val">{{ meta.style.radiusY }}</span>
        </div>
        <div class="field-row">
          <label>发光强度</label>
          <el-slider v-model="meta.style.glowBlur" :min="0" :max="30" size="small" style="flex:1" />
          <span class="val">{{ meta.style.glowBlur }}</span>
        </div>
        <div class="field-row">
          <label>旋转角度</label>
          <el-slider v-model="meta.style.rotation" :min="0" :max="360" size="small" style="flex:1" />
          <span class="val">{{ meta.style.rotation }}°</span>
        </div>
        <div class="section-title">节点说明文字</div>
        <div class="field-row"><label>文字</label><el-input v-model="meta.style.label" size="small" placeholder="在图标上方显示" /></div>
        <div class="field-row"><label>文字色</label><el-color-picker v-model="meta.style.labelColor" size="small" /></div>
        <div class="field-row">
          <label>字号</label>
          <el-slider v-model="meta.style.labelSize" :min="10" :max="26" size="small" style="flex:1" />
          <span class="val">{{ meta.style.labelSize }}</span>
        </div>
        <div class="field-row"><label>深色底框</label><el-switch v-model="meta.style.labelBg" size="small" /></div>
      </template>

      <!-- 文字标注 -->
      <template v-if="meta.kind === 'text'">
        <div class="section-title">文字标注</div>
        <div class="field-row"><label>内容</label><el-input v-model="meta.style.text" size="small" /></div>
        <div class="field-row"><label>文字色</label><el-color-picker v-model="meta.style.color" size="small" /></div>
        <div class="field-row"><label>加粗</label><el-switch v-model="meta.style.bold" size="small" /></div>
        <div class="field-row">
          <label>字号</label>
          <el-slider v-model="meta.style.fontSize" :min="10" :max="40" size="small" style="flex:1" />
          <span class="val">{{ meta.style.fontSize }}</span>
        </div>
        <div class="field-row"><label>描边色</label><el-color-picker v-model="meta.style.haloColor" size="small" /></div>
        <div class="field-row">
          <label>描边宽度</label>
          <el-slider v-model="meta.style.haloWidth" :min="0" :max="8" :step="0.5" size="small" style="flex:1" />
          <span class="val">{{ meta.style.haloWidth }}</span>
        </div>
        <div class="field-row"><label>背景色</label><el-color-picker v-model="meta.style.bgColor" size="small" /></div>
        <div class="field-row">
          <label>旋转角度</label>
          <el-slider v-model="meta.style.rotation" :min="-90" :max="90" size="small" style="flex:1" />
          <span class="val">{{ meta.style.rotation }}°</span>
        </div>
      </template>
    </template>
  </div>
</template>

<script setup>
import { computed, watch, ref } from 'vue'
import { editor, getLayerMeta } from '../store/editor.js'
import { pushHistory, setMaskLayer } from '../composables/useMap.js'
import { ARROW_TYPES, ARROW_POSITIONS } from '../utils/arrow.js'
import { NODE_SHAPES } from '../utils/style.js'
import { ICON_CATEGORIES, getIconsByCategory } from '../utils/symbolLibrary.js'

const meta = computed(() => getLayerMeta(editor.selectedLayerId))
const dashKey = ref('solid')
const iconSelectValue = computed({
  get: () => meta.value?.style?.iconId || '',
  set: (val) => {
    if (!meta.value) return
    meta.value.style.iconId = val || ''
    meta.value.style.shape = val ? 'symbol' : 'ring'
  },
})

watch(meta, (m) => {
  if (!m) return
  const dash = m.style?.dash || []
  dashKey.value = dash.length === 0 ? 'solid' : dash[0] > dash[1] ? 'dash' : 'dot'
}, { immediate: true, deep: false })

function onDashChange(val) {
  if (!meta.value) return
  meta.value.style.dash = val === 'dash' ? [10, 6] : val === 'dot' ? [2, 6] : []
}

function updateAxisWidth(km) {
  if (!meta.value) return
  const width = km * 1000
  meta.value.axisOpts = { ...(meta.value.axisOpts || {}), width, arrow: meta.value.axisOpts?.arrow ?? true }
}
function updateAxisArrow(val) {
  if (!meta.value) return
  meta.value.axisOpts = { ...(meta.value.axisOpts || {}), arrow: Boolean(val) }
}
</script>

<style scoped>
.empty { color: var(--text-2); text-align: center; padding: 40px 10px; line-height: 1.8; font-size: 12px; }
.val { font-size: 11px; color: var(--text-2); min-width: 36px; text-align: right; }
.mask-hint { color: var(--text-2); font-size: 10px; line-height: 1.6; margin: -4px 0 10px; }
</style>
