<template>
  <header class="top-bar">
    <div class="brand">
      <span class="brand-mark">◈</span>
      <div class="brand-text">
        <strong>地图编辑器</strong>
        <small>Map Studio</small>
      </div>
    </div>

    <el-input v-model="editor.projectName" class="project-name" size="small" placeholder="项目名称" />

    <div class="top-actions">
      <el-button size="small" type="primary" plain @click="demoVisible = true" :loading="editor.loading">加载示例</el-button>
      <el-button
        size="small"
        :type="editor.editMode ? 'success' : 'default'"
        :plain="!editor.editMode"
        :title="editor.editMode ? '退出编辑并重新锁定行政区' : '开启后才允许拖动或编辑行政区顶点'"
        @click="onToggleEditMode"
      >{{ editor.editMode ? '✓ 完成编辑' : '✎ 编辑图层' }}</el-button>
      <el-divider direction="vertical" />
      <el-button size="small" :class="{ 'is-dim': !historyState.canUndo }" @click="onUndo" title="撤销 (Ctrl+Z)">↶ 撤销</el-button>
      <el-button size="small" :class="{ 'is-dim': !historyState.canRedo }" @click="onRedo" title="重做 (Ctrl+Y)">↷ 重做</el-button>
      <el-button size="small" :class="{ 'is-dim': !editor.layers.length }" @click="confirmClear" title="清空画布">清空</el-button>
      <el-divider direction="vertical" />
      <el-button size="small" @click="saveProject">保存 JSON</el-button>
      <el-button size="small" @click="triggerImport">导入 JSON</el-button>
      <input ref="fileInput" type="file" accept="application/json,.json,.geojson" style="display:none" @change="onImportFile" />
      <el-button size="small" type="primary" @click="coordVisible = true">坐标转换</el-button>
      <el-button size="small" type="success" @click="$emit('open-export')">导出 PNG</el-button>
      <el-button size="small" :type="hasKey ? 'default' : 'warning'" plain @click="$emit('open-key')">
        {{ hasKey ? '高德 Key 已配置' : '配置高德 Key' }}
      </el-button>
    </div>

    <el-dialog v-model="demoVisible" title="选择示例场景" width="760px" class="demo-dialog" append-to-body>
      <p class="demo-hint">加载示例会替换当前画布；加载后仍可通过「撤销」一键回到加载前状态。</p>
      <div class="demo-grid">
        <div v-for="scene in DEMO_SCENES" :key="scene.id" class="demo-card" @click="chooseDemo(scene)">
          <div class="demo-card-head">
            <strong>{{ scene.name }}</strong>
            <span class="demo-arrow">→</span>
          </div>
          <div class="demo-subtitle">{{ scene.subtitle }}</div>
          <p class="demo-desc">{{ scene.description }}</p>
          <div class="demo-tags">
            <span v-for="tag in scene.tags" :key="tag" class="demo-tag">{{ tag }}</span>
          </div>
          <div class="demo-meta">{{ scene.cities.length }} 个行政区 · {{ (scene.axes || []).length }} 条发展轴 · {{ (scene.links || []).length }} 条联络轴</div>
        </div>
      </div>
    </el-dialog>

    <CoordTransformDialog v-model="coordVisible" />
  </header>
</template>

<script setup>
import { computed, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { editor } from '../store/editor.js'
import { DEMO_SCENES } from '../config/demos.js'
import CoordTransformDialog from './CoordTransformDialog.vue'
import {
  historyState,
  undo, redo, clearAll, loadDemoScene, serializeProject, downloadJson, restoreSnapshot,
  beginBatch, endBatch, setEditMode, importGeoJSON,
} from '../composables/useMap.js'

const emit = defineEmits(['open-export', 'open-key'])
const fileInput = ref(null)
const demoVisible = ref(false)
const coordVisible = ref(false)
const hasKey = computed(() => Boolean(editor.basemap.key))

function onUndo() {
  if (!undo()) ElMessage.info('没有可撤销的操作')
}

function onRedo() {
  if (!redo()) ElMessage.info('没有可重做的操作')
}

function onToggleEditMode() {
  // 不弹居中 ElMessage，避免遮挡顶部工具栏按钮；状态栏与按钮文案已给出明确反馈
  setEditMode(!editor.editMode)
}

async function chooseDemo(scene) {
  demoVisible.value = false
  try {
    await loadDemoScene(scene.id)
    ElMessage.success(`已加载「${scene.name}」示例`)
  } catch (err) {
    ElMessage.error(`示例加载失败：${err.message}`)
  }
}

async function confirmClear() {
  if (!editor.layers.length && !editor.legend.items.length) {
    ElMessage.info('画布已是空的，无需清空')
    return
  }
  try {
    await ElMessageBox.confirm('将清空当前画布中的所有图层和图例，确定继续吗？清空后仍可通过「撤销」恢复。', '清空画布', {
      type: 'warning', confirmButtonText: '清空', cancelButtonText: '取消',
    })
  } catch { return }
  clearAll()
  ElMessage.success('画布已清空')
}

function saveProject() {
  downloadJson(serializeProject(), `${editor.projectName || '区域分析图'}.json`)
  ElMessage.success('项目 JSON 已保存')
}

function triggerImport() {
  fileInput.value?.click()
}

async function onImportFile(e) {
  const file = e.target.files?.[0]
  if (!file) return
  try {
    const text = await file.text()
    const json = JSON.parse(text)
    if (json && Array.isArray(json.layers)) {
      // 本工具保存的项目 JSON：整体恢复，原有字段属性完整保留
      beginBatch()
      try { restoreSnapshot(text) } finally { endBatch() }
      ElMessage.success('项目已导入')
    } else {
      // 标准 GeoJSON（FeatureCollection / Feature / Geometry）：作为新图层导入并保留全部字段
      const layer = importGeoJSON(json, file.name)
      const count = layer?.getSource()?.getFeatures().length || 0
      ElMessage.success(`已导入 ${count} 个要素，单击要素可查看字段属性`)
    }
  } catch (err) {
    ElMessage.error(`导入失败：${err.message}`)
  } finally {
    e.target.value = ''
  }
}
</script>

<style scoped>
.top-bar {
  height: 56px; flex-shrink: 0; display: flex; align-items: center; gap: 14px;
  padding: 0 16px; background: linear-gradient(90deg, #0a1620, #0d1d29);
  border-bottom: 1px solid var(--line-strong);
}
.brand { display: flex; align-items: center; gap: 9px; min-width: 210px; }
.brand-mark { font-size: 24px; color: var(--accent); text-shadow: 0 0 14px rgba(57,255,182,0.6); }
.brand-text { display: flex; flex-direction: column; line-height: 1.2; }
.brand-text strong { font-size: 14px; letter-spacing: 0.4px; }
.brand-text small { font-size: 10px; color: var(--text-2); letter-spacing: 0.6px; }
.project-name { width: 190px; }
.top-actions { margin-left: auto; display: flex; align-items: center; gap: 7px; flex-wrap: nowrap; }
.top-actions .el-button.is-dim { opacity: 0.45; }
.top-actions .el-button.is-dim:hover { opacity: 0.75; }

.demo-hint { color: var(--text-2); font-size: 12px; margin: 0 0 12px; }
.demo-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 12px; max-height: 60vh; overflow-y: auto; padding-right: 4px; }
.demo-card {
  border: 1px solid var(--line); border-radius: 9px; background: var(--bg-2);
  padding: 13px 14px; cursor: pointer; transition: all 0.16s;
}
.demo-card:hover { border-color: var(--accent); background: rgba(57,255,182,0.08); transform: translateY(-2px); box-shadow: 0 6px 20px rgba(0,0,0,0.3); }
.demo-card-head { display: flex; align-items: center; justify-content: space-between; color: var(--text-0); font-size: 14px; }
.demo-arrow { color: var(--accent); font-weight: 700; }
.demo-subtitle { color: var(--accent-2); font-size: 11px; margin-top: 3px; }
.demo-desc { color: var(--text-1); font-size: 11px; line-height: 1.6; margin: 8px 0 10px; }
.demo-tags { display: flex; flex-wrap: wrap; gap: 5px; }
.demo-tag { font-size: 10px; color: var(--text-1); border: 1px solid var(--line); border-radius: 4px; padding: 2px 6px; background: rgba(12,24,34,0.6); }
.demo-meta { font-size: 10px; color: var(--text-2); margin-top: 9px; border-top: 1px solid var(--line); padding-top: 7px; }
</style>
