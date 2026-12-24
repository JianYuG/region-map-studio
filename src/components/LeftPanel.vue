<template>
  <aside class="panel-left">
    <el-tabs v-model="tab" class="left-tabs" stretch>
      <el-tab-pane label="行政区" name="admin">
        <div class="panel-scroll"><AdminSearch /></div>
      </el-tab-pane>
      <el-tab-pane label="绘制" name="draw">
        <div class="panel-scroll"><DrawTools /></div>
      </el-tab-pane>
      <el-tab-pane label="图层" name="layers">
        <div class="panel-scroll"><LayerList /></div>
      </el-tab-pane>
    </el-tabs>
  </aside>
</template>

<script setup>
import { ref } from 'vue'
import AdminSearch from './AdminSearch.vue'
import DrawTools from './DrawTools.vue'
import LayerList from './LayerList.vue'
const tab = ref('admin')
</script>

<style scoped>
.left-tabs { display: flex; flex-direction: column; flex: 1; min-height: 0; }
.left-tabs :deep(.el-tabs__header) { margin: 0; padding: 0 10px; background: var(--bg-1); }
.left-tabs :deep(.el-tabs__content) { flex: 1; min-height: 0; overflow: hidden; }
.left-tabs :deep(.el-tab-pane) { height: 100%; }
</style>
