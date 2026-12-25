<template>
  <div>
    <div class="section-title">绘制工具</div>
    <div class="tool-grid">
      <button v-for="t in tools" :key="t.value" class="tool-btn" :class="{ active: editor.tool === t.value }" @click="setTool(t.value)">
        <span class="ico">{{ t.icon }}</span>
        <span>{{ t.label }}</span>
      </button>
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
      <el-select v-model="editor.drawOpts.nodeShape" size="small">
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
import { editor } from '../store/editor.js'
import { setTool, generateLegend } from '../composables/useMap.js'
import { ARROW_TYPES, ARROW_POSITIONS } from '../utils/arrow.js'
import { NODE_SHAPES } from '../utils/style.js'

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
</style>
