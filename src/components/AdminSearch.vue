<template>
  <div>
    <div class="section-title">添加行政区划</div>
    <el-input
      v-model="keyword"
      placeholder="搜索城市 / 区县 / adcode，如 杭州"
      clearable
      size="small"
      :prefix-icon="Search"
    />
    <div class="field-row" style="margin-top: 8px;">
      <label>加载下级区县</label>
      <el-switch v-model="withChildren" size="small" />
    </div>

    <div class="list-scroll" style="max-height: 400px; overflow-y: auto;">
      <div v-if="!keyword" class="hint">常用快捷添加：</div>
      <div v-for="item in quickList" :key="item.adcode" class="area-item" @click="add(item)">
        <span class="layer-swatch" :style="{ background: '#39ffb6' }"></span>
        <span class="item-name">{{ item.name }}</span>
        <span class="item-meta">{{ item.adcode }}</span>
        <el-button size="small" type="primary" link :loading="editor.loading" @click.stop="add(item)">添加</el-button>
      </div>

      <template v-if="keyword">
        <div class="hint">搜索结果（{{ results.length }}）</div>
        <div v-for="item in results" :key="item.adcode" class="area-item" @click="add(item)">
          <span class="layer-swatch" :style="{ background: levelColor(item.level) }"></span>
          <div style="flex: 1; min-width: 0;">
            <div class="item-name">{{ item.name }}</div>
            <div class="item-meta">{{ levelLabel(item.level) }} · {{ item.adcode }}</div>
          </div>
          <el-button size="small" type="primary" link :loading="editor.loading" @click.stop="add(item)">添加</el-button>
        </div>
        <div v-if="!results.length" class="hint">未找到匹配行政区，请尝试全称或 6 位 adcode</div>
      </template>
    </div>

    <div class="source-note">
      边界来源：阿里云 DataV GeoAtlas（areas_v3，GCJ-02，与高德底图同坐标系）。<br />
      添加后单击地图上的行政区，可查看该要素的字段属性（adcode、name、center 等）。<br />
      数据仅供学习交流，非法定界线；正式发布请使用自然资源部标准地图。
    </div>
  </div>
</template>

<script setup>
import { computed, ref } from 'vue'
import { Search } from '@element-plus/icons-vue'
import { ElMessage } from 'element-plus'
import { searchAreas } from '../api/datav.js'
import { addBoundaryLayer } from '../composables/useMap.js'
import { editor } from '../store/editor.js'

const keyword = ref('')
const withChildren = ref(false)
const results = computed(() => searchAreas(keyword.value, 30))

const quickList = [
  // 全国边界固定加载 100000_full.json：含省级行政区与 100000_JD 九段线，
  // 100000.json 只有国界轮廓、不含九段线，故不受「加载下级区县」开关影响
  { adcode: '100000', name: '中华人民共和国', level: 'country', forceWithChildren: true },
  { adcode: '310000', name: '上海市', level: 'province' },
  { adcode: '330100', name: '杭州市', level: 'city' },
  { adcode: '320500', name: '苏州市', level: 'city' },
  { adcode: '320100', name: '南京市', level: 'city' },
  { adcode: '440300', name: '深圳市', level: 'city' },
  { adcode: '110000', name: '北京市', level: 'province' },
]

function levelLabel(level) {
  return { country: '国家级', province: '省级', city: '地市', district: '区县' }[level] || '行政区'
}
function levelColor(level) {
  return { country: '#39ffb6', province: '#39ffb6', city: '#38e8ff', district: '#ffb347' }[level] || '#8b5cf6'
}

async function add(item) {
  try {
    await addBoundaryLayer(item, item.forceWithChildren ?? withChildren.value)
    ElMessage.success(`已添加 ${item.name}`)
  } catch (err) {
    ElMessage.error(err.message)
  }
}
</script>

<style scoped>
.hint { color: var(--text-2); font-size: 11px; margin: 8px 0 6px; }
.source-note {
  margin-top: 10px; padding: 8px 10px; border-radius: 6px;
  background: rgba(57,255,182,0.06); border: 1px solid var(--line);
  color: var(--text-2); font-size: 10px; line-height: 1.6;
}
</style>
