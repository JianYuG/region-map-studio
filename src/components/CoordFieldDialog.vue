<template>
  <el-dialog
    :model-value="modelValue"
    width="440px"
    top="12vh"
    append-to-body
    :show-close="true"
    :close-on-click-modal="false"
    class="coord-field-dialog"
    @update:model-value="$emit('update:modelValue', $event)"
  >
    <template #header>
      <div class="cfd-header">
        <strong>指定坐标字段</strong>
        <span>不修改原数据的字段及结构</span>
      </div>
    </template>

    <div class="cfd-body">
      <div v-for="(pair, idx) in pairs" :key="idx" class="cfd-pair">
        <div class="cfd-pair-head">
          <span>坐标对{{ idx + 1 }}</span>
          <button v-if="idx > 0" class="cfd-del" title="删除该坐标对" @click="removePair(idx)">🗑</button>
        </div>
        <div class="cfd-field-row">
          <label>经度字段</label>
          <el-select v-model="pair.lng" size="small" placeholder="请选择经度字段" clearable>
            <el-option v-for="f in fields" :key="f" :label="f" :value="f" />
          </el-select>
        </div>
        <div class="cfd-field-row">
          <label>纬度字段</label>
          <el-select v-model="pair.lat" size="small" placeholder="请选择纬度字段" clearable>
            <el-option v-for="f in fields" :key="f" :label="f" :value="f" />
          </el-select>
        </div>
      </div>

      <button class="cfd-add" @click="addPair">+ 添加坐标对</button>
    </div>

    <template #footer>
      <div class="cfd-footer">
        <el-button size="small" @click="$emit('update:modelValue', false)">取消</el-button>
        <el-button size="small" type="primary" @click="onConfirm">确定</el-button>
      </div>
    </template>
  </el-dialog>
</template>

<script setup>
import { ref, watch } from 'vue'
import { ElMessageBox } from 'element-plus'

const props = defineProps({
  modelValue: { type: Boolean, default: false },
  fields: { type: Array, default: () => [] },
  initialPairs: { type: Array, default: () => [{ lng: '', lat: '' }] },
})
const emit = defineEmits(['update:modelValue', 'confirm'])

const pairs = ref([])

watch(() => [props.modelValue, props.initialPairs], () => {
  if (!props.modelValue) return
  pairs.value = props.initialPairs.length
    ? props.initialPairs.map((p) => ({ lng: p.lng || '', lat: p.lat || '' }))
    : [{ lng: '', lat: '' }]
}, { immediate: true, deep: true })

function addPair() {
  pairs.value.push({ lng: '', lat: '' })
}

function removePair(index) {
  if (pairs.value.length <= 1) return
  pairs.value.splice(index, 1)
}

function onConfirm() {
  for (let i = 0; i < pairs.value.length; i++) {
    const p = pairs.value[i]
    if (!p.lng || !p.lat) {
      showError('坐标对字段未选择完整', `请为「坐标对${i + 1}」同时选择经度字段与纬度字段。`)
      return
    }
    if (p.lng === p.lat) {
      showError('经度字段与纬度字段不能相同', `「坐标对${i + 1}」的经度与纬度均选择了字段「${p.lng}」。`)
      return
    }
  }
  emit('confirm', pairs.value.map((p) => ({ ...p })))
  emit('update:modelValue', false)
}

function showError(title, detail) {
  ElMessageBox.alert(detail, title, {
    type: 'error',
    confirmButtonText: '我知道了',
    customClass: 'coord-error-dialog',
  }).catch(() => {})
}
</script>

<style scoped>
.cfd-header { display: flex; flex-direction: column; gap: 3px; }
.cfd-header strong { font-size: 16px; color: var(--text-0); }
.cfd-header span { font-size: 12px; color: var(--text-2); font-weight: 400; }
.cfd-body { padding: 2px 4px 4px; }
.cfd-pair { border: 1px solid var(--line); border-radius: 8px; padding: 10px 12px; margin-bottom: 10px; background: var(--bg-2); }
.cfd-pair-head { display: flex; align-items: center; justify-content: space-between; font-size: 12px; color: var(--text-1); margin-bottom: 9px; }
.cfd-del { background: transparent; border: none; color: var(--text-2); cursor: pointer; font-size: 14px; padding: 0 2px; }
.cfd-del:hover { color: var(--danger); }
.cfd-field-row { display: flex; align-items: center; gap: 12px; margin-bottom: 8px; }
.cfd-field-row:last-child { margin-bottom: 0; }
.cfd-field-row label { width: 58px; flex-shrink: 0; color: var(--text-1); font-size: 12px; }
.cfd-field-row .el-select { flex: 1; }
.cfd-add { background: transparent; border: none; color: var(--accent-2); font-size: 12px; cursor: pointer; padding: 4px 0; }
.cfd-add:hover { color: var(--accent); text-decoration: underline; }
.cfd-footer { display: flex; justify-content: flex-end; gap: 8px; }
.cfd-footer .el-button + .el-button { margin-left: 0; }
</style>
