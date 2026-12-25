<template>
  <el-dialog :model-value="modelValue" title="高德底图与 Key 设置" width="520px" @update:model-value="$emit('update:modelValue', $event)">
    <div class="notice">
      <strong>合规与授权说明</strong><br />
      高德底图不是开源软件，而是高德开放平台提供的地图服务，需自行申请 Web 端 Key。
      本工具仅内置 Key 占位符，不会预置任何可用 Key。DataV 边界与高德底图同为 GCJ-02 坐标系，可直接叠加对齐。
    </div>

    <div class="section-title">申请步骤</div>
    <ol class="steps">
      <li>打开 <a href="https://console.amap.com/dev/key/app" target="_blank">高德开放平台控制台 → 应用管理 → 我的应用</a></li>
      <li>创建应用，点击「添加 Key」，服务平台选择 <b>Web端(JS API)</b></li>
      <li>复制生成的 Key 填入下方；个人使用请在控制台配置 <b>Referer 域名白名单</b></li>
      <li>商业用途请通过后端代理鉴权，避免前端明文 Key 泄露</li>
    </ol>

    <div class="field-row">
      <label>底图类型</label>
      <el-select v-model="editor.basemap.type" size="small">
        <el-option label="高德标准矢量" value="vector" />
        <el-option label="高德路网简版" value="road" />
        <el-option label="高德卫星影像" value="satellite" />
      </el-select>
    </div>
    <div class="field-row">
      <label>显示底图</label>
      <el-switch v-model="editor.basemap.visible" size="small" />
    </div>
    <div class="field-row">
      <label>矢量地图标注</label>
      <span class="label-control"><el-switch v-model="editor.basemap.vectorLabel" size="small" /><span class="field-hint">矢量 / 路网地名与 POI</span></span>
    </div>
    <div class="field-row">
      <label>影像地图标注</label>
      <span class="label-control"><el-switch v-model="editor.basemap.satelliteLabel" size="small" /><span class="field-hint">影像道路与地名</span></span>
    </div>
    <div class="field-row">
      <label>底图透明度</label>
      <el-slider v-model="editor.basemap.opacity" :min="0.1" :max="1" :step="0.05" size="small" style="flex:1" />
    </div>
    <div class="field-row">
      <label>高德 Key</label>
      <el-input v-model="keyInput" size="small" :placeholder="AMAP_KEY_PLACEHOLDER" clearable />
    </div>
    <div class="key-hint">Key 仅保存在当前浏览器 localStorage，不会上传到任何服务器。未填写时使用高德公开瓦片入口用于本地学习演示。</div>

    <template #footer>
      <el-button size="small" @click="$emit('update:modelValue', false)">取消</el-button>
      <el-button size="small" type="primary" @click="save">保存设置</el-button>
    </template>
  </el-dialog>
</template>

<script setup>
import { ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import { editor, setAmapKey } from '../store/editor.js'
import { AMAP_KEY_PLACEHOLDER } from '../config/amap.js'

const props = defineProps({ modelValue: Boolean })
const emit = defineEmits(['update:modelValue'])
const keyInput = ref(editor.basemap.key)

watch(() => props.modelValue, (v) => { if (v) keyInput.value = editor.basemap.key })

function save() {
  setAmapKey(keyInput.value)
  emit('update:modelValue', false)
  ElMessage.success(keyInput.value ? '高德 Key 已保存到本机浏览器' : '已保存设置（未配置 Key）')
}
</script>

<style scoped>
.notice { background: rgba(255,179,71,0.08); border: 1px solid rgba(255,179,71,0.28); color: #f3d3a3; padding: 10px 12px; border-radius: 6px; font-size: 11px; line-height: 1.7; margin-bottom: 12px; }
.steps { color: var(--text-1); font-size: 11px; line-height: 1.9; padding-left: 18px; margin: 6px 0 14px; }
.steps a { color: var(--accent-2); }
.key-hint { color: var(--text-2); font-size: 10px; line-height: 1.6; margin-top: 4px; }
.label-control { display: inline-flex; align-items: center; gap: 8px; }
.field-hint { color: var(--text-2); font-size: 10px; }
</style>
