<template>
  <el-dialog :model-value="modelValue" title="导出高清区域分析图" width="440px" @update:model-value="$emit('update:modelValue', $event)">
    <div class="field-row"><label>导出倍率</label>
      <el-select v-model="opts.scale" size="small">
        <el-option label="1x（原尺寸）" :value="1" />
        <el-option label="2x（推荐）" :value="2" />
        <el-option label="3x（高清）" :value="3" />
      </el-select>
    </div>
    <div class="field-row"><label>背景色</label><el-color-picker v-model="opts.backgroundColor" size="small" /></div>
    <div class="field-row"><label>隐藏底图</label><el-switch v-model="opts.hideBasemap" size="small" /></div>
    <div class="field-row"><label>包含图例</label><el-switch v-model="opts.includeLegend" size="small" /></div>
    <div class="field-row"><label>文件名</label><el-input v-model="opts.filename" size="small" /></div>
    <div class="tip">导出时临时隐藏底图可获得与视频一致的清爽区域分析图，导出完成后自动恢复底图显示。</div>
    <template #footer>
      <el-button size="small" @click="$emit('update:modelValue', false)">取消</el-button>
      <el-button size="small" type="success" :loading="busy" @click="doExport">开始导出</el-button>
    </template>
  </el-dialog>
</template>

<script setup>
import { reactive, ref } from 'vue'
import { ElMessage } from 'element-plus'
import { editor } from '../store/editor.js'
import { mapInstance, exportMapPng } from '../composables/useMap.js'

defineProps({ modelValue: Boolean })
const emit = defineEmits(['update:modelValue'])
const busy = ref(false)
const opts = reactive({
  scale: 2,
  backgroundColor: '#0a1620',
  hideBasemap: true,
  includeLegend: true,
  filename: `${editor.projectName || '区域分析图'}.png`,
})

async function doExport() {
  busy.value = true
  try {
    await exportMapPng(mapInstance.value, editor.legend, opts)
    emit('update:modelValue', false)
    ElMessage.success('PNG 导出成功')
  } catch (err) {
    ElMessage.error(`导出失败：${err.message}`)
  } finally {
    busy.value = false
  }
}
</script>

<style scoped>
.tip { color: var(--text-2); font-size: 11px; line-height: 1.6; margin-top: 10px; }
</style>
