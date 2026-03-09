<script setup lang="ts">
import ConfigPanel from './components/ConfigPanel.vue'
import BusinessShowcase from './components/BusinessShowcase.vue'
import { ref, onMounted } from 'vue'
// 新增一个状态，控制右侧组件的渲染时机
const systemReady = ref(false)
onMounted(() => {
  // 简化的时序控制：等待 500ms 让左侧完成 LocalStorage 恢复和 MSW 注册
  // 更优雅的做法是通过 Pinia 或 EventBus 监听左侧发出的 "MSW_READY" 事件
  setTimeout(() => {
    systemReady.value = true
  }, 500)
})
</script>

<template>
  <div class="dashboard-layout">
    <div class="tool-section">
      <ConfigPanel />
    </div>

    <div class="business-section" v-if="systemReady">
      <div class="presentation-header">
        <h2>💻 前端界面表现 (Client View)</h2>
        <p>观察右侧 UI 如何应对左侧注入的网络异常。</p>
      </div>
      <BusinessShowcase />
    </div>
  </div>
</template>

<style>
body {
  margin: 0;
  background: #e5e7eb;
  height: 100vh;
  overflow: hidden;
}

.dashboard-layout {
  display: grid;
  grid-template-columns: 55% 45%;
  /* 左边稍微宽一点给控制台 */
  height: 100vh;
  width: 100vw;
}

.tool-section {
  border-right: 2px solid #d1d5db;
  height: 100%;
  overflow-y: auto;
}

.business-section {
  padding: 40px;
  height: 100%;
  overflow-y: auto;
  background: #f9fafb;
}

.presentation-header {
  margin-bottom: 24px;
}

.presentation-header h2 {
  margin: 0 0 8px;
  color: #111827;
}

.presentation-header p {
  margin: 0;
  color: #6b7280;
  font-size: 14px;
}
</style>