<template>
  <el-dialog
    :model-value="modelValue"
    width="1120px"
    top="4vh"
    append-to-body
    destroy-on-close
    class="coord-transform-dialog"
    @update:model-value="$emit('update:modelValue', $event)"
  >
    <template #header>
      <div class="ct-title">
        <span class="ct-title-icon">◈</span>
        <strong>坐标转换</strong>
        <span class="ct-title-sub">WGS84 / 火星坐标系(GCJ02) / 百度坐标系(BD-09)</span>
      </div>
    </template>

    <div class="ct-wrap">
      <div class="ct-toolbar">
        <el-select v-model="direction" size="small" class="ct-direction">
          <el-option v-for="opt in CONVERSION_OPTIONS" :key="opt.value" :label="opt.label" :value="opt.value" />
        </el-select>
        <el-button size="small" type="primary" @click="onConvert">转换</el-button>
        <span class="ct-toolbar-hint">支持坐标对、坐标对象 / 对象数组、标准 GeoJSON</span>
      </div>

      <div class="ct-panes">
        <section class="ct-pane">
          <div class="ct-pane-head">
            <span>输入数据</span>
            <span class="ct-count" v-if="inputLineCount > 1">{{ inputLineCount }} 行</span>
          </div>
          <div class="ct-editor">
            <div ref="inputGutter" class="ct-gutter">
              <div v-for="n in inputLineCount" :key="n">{{ n }}</div>
            </div>
            <textarea
              ref="inputArea"
              v-model="inputText"
              class="ct-textarea"
              spellcheck="false"
              :placeholder="INPUT_PLACEHOLDER"
              @input="onInputChange"
              @paste="onPaste"
              @scroll="syncScroll(inputGutter, $event)"
            ></textarea>
          </div>
          <div class="ct-pane-foot">
            <el-button size="small" @click="clearInput">清空数据</el-button>
            <el-button size="small" @click="triggerUpload">上传文件</el-button>
            <input ref="fileInput" type="file" accept=".json,.geojson,.txt,application/json,text/plain" style="display:none" @change="onUploadFile" />
          </div>
        </section>

        <section class="ct-pane">
          <div class="ct-pane-head">
            <span>转换结果</span>
            <span class="ct-count" v-if="resultCount">{{ resultCount }} 个要素 / 记录</span>
          </div>
          <div class="ct-editor">
            <div ref="outputGutter" class="ct-gutter">
              <div v-for="n in outputLineCount" :key="n">{{ n }}</div>
            </div>
            <textarea
              ref="outputArea"
              :value="outputText"
              class="ct-textarea is-output"
              readonly
              spellcheck="false"
              placeholder="点击「转换」后在此查看结果"
              @scroll="syncScroll(outputGutter, $event)"
            ></textarea>
          </div>
          <div class="ct-pane-foot">
            <el-button size="small" :disabled="!outputText" @click="copyOutput">复制</el-button>
            <el-button size="small" :disabled="!outputText" @click="downloadOutput">下载</el-button>
          </div>
        </section>
      </div>
    </div>

    <CoordFieldDialog
      v-model="fieldDialogVisible"
      :fields="fieldDialogFields"
      :initial-pairs="initialFieldPairs"
      @confirm="onFieldConfirm"
    />
  </el-dialog>
</template>

<script setup>
import { computed, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import CoordFieldDialog from './CoordFieldDialog.vue'
import {
  CONVERSION_OPTIONS, CoordTransformError,
  parseCoordInput, convertParsed, guessFieldPairs,
} from '../utils/coordTransform.js'

defineProps({ modelValue: { type: Boolean, default: false } })
const emit = defineEmits(['update:modelValue'])

const INPUT_PLACEHOLDER = `// 粘贴式上传需要转换的坐标数据
// 支持转换的数据格式：
// 1. 单个坐标对
//   [121.13174, 27.79029]
// 2. 不包含嵌套关系的对象（需指定经纬度字段，可含多组）
//   [{ "fromLng": 113.0001847474967, "fromLat": 31.9592800342143,
//      "toLng": 121.61351874074967, "toLat": 31.987783667260363 }]
// 3. 坐标对数组
//   [[121.13174, 27.79029], [121.15, 27.80]]
// 4. 标准 GeoJSON`

const direction = ref(CONVERSION_OPTIONS[0].value)
const inputText = ref('')
const outputText = ref('')
const resultCount = ref(0)
const inputGutter = ref(null)
const outputGutter = ref(null)
const inputArea = ref(null)
const fileInput = ref(null)

const fieldDialogVisible = ref(false)
const fieldDialogFields = ref([])
const initialFieldPairs = ref([{ lng: '', lat: '' }])
const confirmedFieldPairs = ref([])
const confirmedInput = ref('')
const pendingParsed = ref(null)

const inputLineCount = computed(() => Math.max(1, (inputText.value || '').split('\n').length))
const outputLineCount = computed(() => Math.max(1, (outputText.value || '').split('\n').length))

function syncScroll(gutter, event) {
  if (gutter) gutter.scrollTop = event.target.scrollTop
}

function onInputChange() {
  // 输入变化后清除上次字段映射，新增坐标对象将重新弹出字段指定弹框
  if (confirmedInput.value !== inputText.value) {
    confirmedFieldPairs.value = []
    outputText.value = ''
    resultCount.value = 0
  }
}

function onPaste() {
  setTimeout(() => {
    if (inputText.value.trim()) onConvert()
  }, 30)
}

function clearInput() {
  inputText.value = ''
  outputText.value = ''
  resultCount.value = 0
  confirmedInput.value = ''
  confirmedFieldPairs.value = []
  pendingParsed.value = null
}

function triggerUpload() {
  fileInput.value?.click()
}

async function onUploadFile(e) {
  const file = e.target.files?.[0]
  if (!file) return
  try {
    inputText.value = await file.text()
    confirmedInput.value = ''
    confirmedFieldPairs.value = []
    outputText.value = ''
    resultCount.value = 0
    onConvert()
  } catch (err) {
    showError('文件读取失败', err.message)
  } finally {
    e.target.value = ''
  }
}

function showError(title, detail) {
  ElMessageBox.alert(detail || '请检查输入内容是否符合支持的格式。', title, {
    type: 'error',
    confirmButtonText: '我知道了',
    customClass: 'coord-error-dialog',
  }).catch(() => {})
}

function runConvert(parsed, fieldPairs) {
  try {
    const { text, count } = convertParsed(parsed, direction.value, fieldPairs)
    outputText.value = text
    resultCount.value = count
  } catch (err) {
    outputText.value = ''
    resultCount.value = 0
    showError(err instanceof CoordTransformError ? err.message : '转换失败', err.detail || err.message)
  }
}

function onConvert() {
  let parsed
  try {
    parsed = parseCoordInput(inputText.value)
  } catch (err) {
    outputText.value = ''
    resultCount.value = 0
    showError(err instanceof CoordTransformError ? err.message : 'JSON 格式错误', err.detail || err.message)
    return
  }
  if (parsed.kind === 'objects' && !(confirmedInput.value === inputText.value && confirmedFieldPairs.value.length)) {
    pendingParsed.value = parsed
    fieldDialogFields.value = parsed.fields
    initialFieldPairs.value = guessFieldPairs(parsed.fields)
    fieldDialogVisible.value = true
    return
  }
  runConvert(parsed, confirmedFieldPairs.value)
}

function onFieldConfirm(pairs) {
  confirmedInput.value = inputText.value
  confirmedFieldPairs.value = pairs
  try {
    const parsed = pendingParsed.value || parseCoordInput(inputText.value)
    runConvert(parsed, pairs)
  } finally {
    pendingParsed.value = null
  }
}

async function copyOutput() {
  if (!outputText.value) return
  try {
    if (navigator.clipboard?.writeText && window.isSecureContext) {
      await navigator.clipboard.writeText(outputText.value)
    } else {
      const ta = document.createElement('textarea')
      ta.value = outputText.value
      ta.style.position = 'fixed'
      ta.style.opacity = '0'
      document.body.appendChild(ta)
      ta.select()
      const ok = document.execCommand('copy')
      ta.remove()
      if (!ok) throw new Error('浏览器拒绝复制')
    }
    ElMessage.success('已复制转换结果')
  } catch {
    ElMessage.warning('复制失败，请手动选中结果文本')
  }
}

function downloadOutput() {
  if (!outputText.value) return
  const blob = new Blob([outputText.value], { type: 'application/json;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.download = `坐标转换结果_${direction.value}.json`
  link.href = url
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
</script>

<style scoped>
.ct-title { display: flex; align-items: baseline; gap: 8px; }
.ct-title-icon { color: var(--accent); font-size: 18px; }
.ct-title strong { color: var(--text-0); font-size: 16px; }
.ct-title-sub { color: var(--text-2); font-size: 11px; font-weight: 400; }
.ct-toolbar { display: flex; align-items: center; gap: 10px; margin-bottom: 12px; }
.ct-direction { width: 290px; }
.ct-toolbar-hint { color: var(--text-2); font-size: 11px; margin-left: auto; }
.ct-panes { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
.ct-pane {
  border: 1px solid var(--line); border-radius: 8px; background: var(--bg-2);
  display: flex; flex-direction: column; overflow: hidden;
}
.ct-pane-head {
  display: flex; align-items: center; justify-content: space-between;
  padding: 7px 12px; border-bottom: 1px solid var(--line);
  color: var(--text-0); font-size: 12px; font-weight: 600; background: var(--bg-1);
}
.ct-count { color: var(--text-2); font-size: 11px; font-weight: 400; }
.ct-editor {
  display: flex; height: 430px; background: #09151f; font-family: Consolas, "Courier New", monospace; font-size: 12px;
}
.ct-gutter {
  width: 40px; flex-shrink: 0; padding: 10px 6px 10px 0; overflow: hidden;
  text-align: right; color: #4d6a72; background: rgba(0, 0, 0, 0.18);
  user-select: none; line-height: 20px; border-right: 1px solid var(--line);
}
.ct-textarea {
  flex: 1; min-width: 0; resize: none; border: none; outline: none;
  padding: 10px 12px; background: transparent; color: #d6f5ea;
  font-family: inherit; font-size: inherit; line-height: 20px;
  white-space: pre; overflow: auto; tab-size: 2;
}
.ct-textarea::placeholder { color: #5b7a80; white-space: pre; }
.ct-textarea.is-output { color: #a7f3ff; }
.ct-textarea::-webkit-scrollbar, .ct-gutter::-webkit-scrollbar { width: 6px; }
.ct-textarea::-webkit-scrollbar-thumb { background: rgba(125,255,207,0.22); border-radius: 3px; }
.ct-pane-foot {
  display: flex; justify-content: flex-end; gap: 8px;
  padding: 8px 10px; border-top: 1px solid var(--line); background: var(--bg-1);
}
.ct-pane-foot .el-button + .el-button { margin-left: 0; }
</style>

<style>
.coord-error-dialog .el-message-box__message { white-space: pre-wrap; word-break: break-word; line-height: 1.6; }
.coord-transform-dialog .el-dialog__body { padding: 4px 18px 16px; }
</style>
