<template>
  <div>
    <div class="section-title">绘制工具</div>
    <div class="tool-grid">
      <button v-for="t in tools" :key="t.value" class="tool-btn" :class="{ active: editor.tool === t.value }" @click="setTool(t.value)">
        <span class="ico">{{ t.icon }}</span>
        <span>{{ t.label }}</span>
      </button>
    </div>

    <div class="section-title">图标样式库</div>
    <p class="symbol-desc">拖动预设图标到地图即可放置；也可点击图标，再单击地图放置</p>
    <div class="symbol-categories">
      <button v-for="cat in ICON_CATEGORIES" :key="cat" class="symbol-cat" :class="{ active: activeCategory === cat }" @click="activeCategory = cat">{{ cat }}</button>
    </div>
    <div class="symbol-grid">
      <div
        v-for="icon in currentIcons" :key="icon.id"
        class="symbol-item" :class="{ active: editor.drawOpts.iconId === icon.id }"
        draggable="true"
        :title="`${icon.name}：拖动到地图放置，或点击后在地图单击放置`"
        @dragstart="onDragStart($event, icon)"
        @dragend="onDragEnd"
        @click="onPickSymbol(icon)"
      >
        <img :src="symbolSvgDataUri(icon, editor.drawOpts.symbolColor)" :alt="icon.name" draggable="false" />
      </div>
    </div>
    <div class="symbol-options">
      <label>图标颜色</label>
      <el-color-picker v-model="editor.drawOpts.symbolColor" size="small" />
      <label>尺寸</label>
      <el-slider v-model="editor.drawOpts.symbolSize" :min="8" :max="32" :step="1" size="small" style="flex:1" />
      <span class="val">{{ editor.drawOpts.symbolSize }}</span>
    </div>

    <div class="section-title">绘制默认参数</div>
    <div class="field-row">
      <label>箭头样式</label>
      <el-select v-model="editor.drawOpts.arrowType" size="small">
        <el-option v-for="a in ARROW_TYPES" :key="a.value" :label="a.label" :value="a.value" />
      </el-select>
    </div>
    <div class="field-row">
      <label>箭头位置</label>
      <el-select v-model="editor.drawOpts.arrowPosition" size="small">
        <el-option v-for="p in ARROW_POSITIONS" :key="p.value" :label="p.label" :value="p.value" />
      </el-select>
    </div>
    <div class="field-row">
      <label>节点图标</label>
      <el-select v-model="editor.drawOpts.nodeShape" size="small" @change="editor.drawOpts.iconId = ''">
        <el-option v-for="n in NODE_SHAPES" :key="n.value" :label="n.label" :value="n.value" />
      </el-select>
    </div>
    <div class="field-row">
      <label>发展轴带宽</label>
      <el-slider v-model="editor.drawOpts.axisWidth" :min="2000" :max="60000" :step="1000" size="small" style="flex:1" />
      <span class="val">{{ (editor.drawOpts.axisWidth / 1000).toFixed(0) }} km</span>
    </div>
    <div class="field-row">
      <label>发展轴箭尖</label>
      <el-switch v-model="editor.drawOpts.axisArrow" size="small" />
    </div>
    <div class="field-row">
      <label>弧线弯曲方向</label>
      <el-radio-group v-model="editor.drawOpts.arcDirection" size="small">
        <el-radio-button value="left">向左弯</el-radio-button>
        <el-radio-button value="right">向右弯</el-radio-button>
      </el-radio-group>
    </div>
    <div class="field-row">
      <label>弧线弯曲度</label>
      <el-slider v-model="editor.drawOpts.arcBend" :min="0" :max="0.6" :step="0.05" size="small" style="flex:1" />
      <span class="val">{{ editor.drawOpts.arcBend.toFixed(2) }}</span>
    </div>
    <div class="field-row">
      <label>折线自动平滑</label>
      <el-switch v-model="editor.drawOpts.smooth" size="small" />
    </div>

    <div class="section-title">图例</div>
    <el-button size="small" type="primary" plain style="width:100%" @click="generateLegend">✨ 生成图例</el-button>
    <p class="tip">提示：折线/多边形/发展轴/弧形箭头均单击添加节点，双击或按 Enter 完成；弧形箭头按所选弯曲方向与弯曲度将相邻点连成弧段，点「✓ 完成绘制」可随时结束，Esc 取消。选择工具下支持拖动顶点、Alt+单击删点、拖边插点。</p>
  </div>
</template>

<script setup>
import { computed, ref } from 'vue'
import { editor, setStatus } from '../store/editor.js'
import { setTool, generateLegend } from '../composables/useMap.js'
import { ARROW_TYPES, ARROW_POSITIONS } from '../utils/arrow.js'
import { NODE_SHAPES } from '../utils/style.js'
import { ICON_CATEGORIES, ICON_DRAG_MIME, getIconsByCategory, symbolSvgDataUri } from '../utils/symbolLibrary.js'

const activeCategory = ref('顶点箭头')
const currentIcons = computed(() => getIconsByCategory(activeCategory.value))

function onDragStart(evt, icon) {
  evt.dataTransfer.effectAllowed = 'copy'
  evt.dataTransfer.setData(ICON_DRAG_MIME, icon.id)
  evt.dataTransfer.setData('text/plain', icon.id)
  editor.drawOpts.iconId = icon.id
}

function onDragEnd() {
  // 拖放由地图容器接管，这里仅清理拖拽态
}

function onPickSymbol(icon) {
  editor.drawOpts.iconId = icon.id
  setTool('node')
  setStatus(`已选中「${icon.name}」，单击地图放置，或直接把图标拖到地图任意位置`)
}

const tools = [
  { value: 'select', label: '选择编辑', icon: '↖' },
  { value: 'node', label: '节点图标', icon: '◎' },
  { value: 'axis', label: '发展轴线', icon: '➤' },
  { value: 'polygon', label: '快速多边形', icon: '⬠' },
  { value: 'line', label: '联络折线', icon: '⤳' },
  { value: 'arc', label: '弧形箭头', icon: '⌒' },
  { value: 'text', label: '文字标注', icon: 'T' },
]
</script>

<style scoped>
.val { font-size: 11px; color: var(--text-2); min-width: 38px; text-align: right; }
.tip { color: var(--text-2); font-size: 10px; line-height: 1.6; margin-top: 10px; }
.symbol-desc { color: var(--text-2); font-size: 10px; line-height: 1.5; margin: -4px 0 8px; }
.symbol-categories { display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px; margin-bottom: 10px; }
.symbol-cat {
  border: 1px solid var(--line);
  background: rgba(255, 255, 255, 0.03);
  color: var(--text-1);
  font-size: 11px;
  padding: 6px 2px;
  border-radius: 5px;
  cursor: pointer;
  transition: all 0.15s;
  white-space: nowrap;
}
.symbol-cat:hover { border-color: #4b7bec; color: #ffffff; }
.symbol-cat.active { background: #3b6ef5; border-color: #5b8bff; color: #ffffff; font-weight: 600; }
.symbol-grid { display: grid; grid-template-columns: repeat(6, 1fr); gap: 5px; }
.symbol-item {
  display: flex;
  align-items: center;
  justify-content: center;
  height: 36px;
  border: 1px solid var(--line);
  border-radius: 5px;
  background: rgba(255, 255, 255, 0.025);
  cursor: grab;
  transition: all 0.15s;
  user-select: none;
}
.symbol-item:hover { border-color: #ff7049; background: rgba(255, 77, 46, 0.1); transform: translateY(-1px); }
.symbol-item:active { cursor: grabbing; }
.symbol-item.active { border-color: #ff7049; background: rgba(255, 77, 46, 0.18); box-shadow: 0 0 0 1px rgba(255, 77, 46, 0.35); }
.symbol-item img { width: 28px; height: 28px; pointer-events: none; }
.symbol-options { display: flex; align-items: center; gap: 8px; margin-top: 10px; font-size: 11px; color: var(--text-2); }
.symbol-options label { white-space: nowrap; }
</style>
