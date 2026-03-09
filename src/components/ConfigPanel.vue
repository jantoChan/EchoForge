<script setup lang="ts">
import { ref, reactive, onMounted } from 'vue'
import { db } from '../db'
import { worker } from '../mocks/browser' // 确保导出了 worker 实例
import { generateConfigFromAI } from '../services/ai'
import { createDynamicHandler } from '../mocks/dynamicHandlers'
import type { ProjectConfig } from '../types/schema'
import { chaosConfig } from '../stores/chaos'
// --- State ---
const apiKey = ref(localStorage.getItem('deepseek_key') || '')
const userInput = ref('GET /products: list products\nPOST /products: create product')
const isLoading = ref(false)
const logs = ref<string[]>(['System Ready. Waiting for input...'])
const currentConfig = ref<ProjectConfig | null>(null)

// --- Actions ---
// 💥 新增：核心运行时恢复函数
const restoreRuntime = async (config: ProjectConfig, isSilent = false) => {
  try {
    if (!isSilent) addLog('Applying configuration...')

    // 1. 动态升级 IndexedDB Schema
    if (db.isOpen()) {
      db.close()
    }
    const newStores: Record<string, string> = {}
    config.collections.forEach(table => {
      newStores[table] = '++id, createdAt'
    })

    // 为了防止每次刷新都无脑 +1，我们可以基于集合数量或固定高版本号，
    // MVP 阶段简单处理：获取当前最大版本号加 1
    const nextVersion = Math.max(db.verno, 1) + 1
    db.version(nextVersion).stores(newStores)
    await db.open()

    if (!isSilent) addLog(`Database upgraded to v${nextVersion}.`)

    // 2. 动态生成并注册 MSW Handlers
    const newHandlers = config.recipes.map(recipe =>
      createDynamicHandler(recipe)
    )
    worker.resetHandlers(...newHandlers)

    // 3. 💥 关键：持久化配置到 LocalStorage
    localStorage.setItem('echo_forge_config', JSON.stringify(config))

    if (!isSilent) addLog(`MSW Handlers active. ${newHandlers.length} routes ready.`)
  } catch (e: any) {
    console.error(e)
    addLog(`Critical Error: ${e.message}`)
  }
}

// 💥 新增：核弹级重置功能
const handleReset = async () => {
  // 增加二次确认，防止误触
  if (!confirm('⚠️ 警告：这将清除所有 AI 配置、Mock 数据和拦截规则。是否继续？')) {
    return
  }

  try {
    isLoading.value = true
    addLog('Initiating system reset...')

    // 1. 清除 LocalStorage
    localStorage.removeItem('echo_forge_config')
    addLog('LocalStorage configuration cleared.')

    // 2. 清除运行时 MSW Handlers
    worker.resetHandlers()
    addLog('MSW handlers reset to empty.')

    // 3. 彻底删除 IndexedDB 数据库
    if (db.isOpen()) {
      db.close() // 必须先关闭连接
    }
    await db.delete() // Dexie 提供的整库删除 API
    addLog('IndexedDB database completely wiped.')

    // 4. 重置视图状态
    currentConfig.value = null
    userInput.value = ''

    // 初始化一个新的 DB 实例，防止后续无法再次 Apply
    db.version(1).stores({})

    addLog('✅ System reset complete. Ready for new configuration.')

    // (可选) 强制刷新页面以确保所有内存状态绝对干净
    // window.location.reload();

  } catch (e: any) {
    console.error('Reset failed:', e)
    addLog(`❌ Reset Error: ${e.message}`)
  } finally {
    isLoading.value = false
  }
}

// 1. 保存 API Key (由于是 Demo，存 LocalStorage 方便下次用)
const saveKey = () => {
  localStorage.setItem('deepseek_key', apiKey.value)
  addLog('API Key saved.')
}

// 2. 核心：调用 AI 生成配置
const handleGenerate = async () => {
  if (!apiKey.value) return addLog('Error: Please enter API Key first.')

  isLoading.value = true
  addLog('Analyzing requirements with AI...')

  try {
    // 调用 AI Service
    const config = await generateConfigFromAI(userInput.value, apiKey.value)
    currentConfig.value = config
    addLog(`AI Success! Generated schema for tables: [${config.collections.join(', ')}]`)
  } catch (e: any) {
    addLog(`AI Error: ${e.message}`)
  } finally {
    isLoading.value = false
  }
}

// 3. 核心：应用配置 (热重载 DB + MSW)
const handleApply = async () => {
  if (!currentConfig.value) return
  await restoreRuntime(currentConfig.value, false)
  try {
    addLog('Applying configuration...')

    // --- Step A: 动态升级 IndexedDB Schema ---
    // 这是一个非常高级的操作：关闭连接 -> 升级版本 -> 重新打开
    if (db.isOpen()) {
      db.close()
      addLog('Database connection closed.')
    }

    // 构建新的 stores 定义 (例如: { products: '++id, name' })
    const newStores: Record<string, string> = {}
    currentConfig.value.collections.forEach(table => {
      newStores[table] = '++id, createdAt' // 默认索引
    })

    // 动态获取当前版本并 +1
    const nextVersion = db.verno + 1

    // 关键：Dexie 的动态 Schema 定义
    db.version(nextVersion).stores(newStores)

    await db.open()
    addLog(`Database upgraded to v${nextVersion}. Tables created.`)

    // --- Step B: 动态生成 MSW Handlers ---
    const newHandlers = currentConfig.value.recipes.map(recipe =>
      createDynamicHandler(recipe)
    )

    // 运行时替换 Service Worker 的拦截规则
    worker.resetHandlers(...newHandlers)
    addLog(`MSW Handlers updated. ${newHandlers.length} routes active.`)

    addLog('✅ All Systems Go! You can now fetch the new APIs.')
  } catch (e: any) {
    console.error(e)
    addLog(`Critical Error: ${e.message}`)
  }
}

// --- Helper ---
const addLog = (msg: string) => {
  const time = new Date().toLocaleTimeString()
  logs.value.unshift(`[${time}] ${msg}`)
}

// --- Test Utility (方便演示) ---
const testUrl = ref('/api/products')
const testResult = ref('')
const runTest = async () => {
  try {
    const res = await fetch(testUrl.value)
    const data = await res.json()
    testResult.value = JSON.stringify(data, null, 2)
  } catch (e: any) {
    testResult.value = 'Error: ' + e.message
  }
}

// 💥 新增：生命周期钩子，页面刷新时自动恢复
onMounted(async () => {
  const savedConfigStr = localStorage.getItem('echo_forge_config')
  if (savedConfigStr) {
    try {
      const savedConfig = JSON.parse(savedConfigStr)
      currentConfig.value = savedConfig
      addLog('Detected saved configuration. Restoring runtime...')

      // 静默恢复运行时（不弹大量提示）
      await restoreRuntime(savedConfig, true)

      // 通知右侧业务组件：后端已准备就绪，可以重新 fetch 了
      // (如果你使用了全局状态，可以在这里改变一个 isReady 的 flag)
    } catch (e) {
      addLog('Failed to restore saved configuration.')
      localStorage.removeItem('echo_forge_config')
    }
  }
});

</script>

<template>
  <div class="panel-container">
    <div class="left-pane">
      <h2>🤖 EchoForge Control</h2>

      <div class="input-group">
        <label>DeepSeek API Key:</label>
        <input type="password" v-model="apiKey" @blur="saveKey"
          placeholder="sk-..." />
      </div>

      <div class="input-group">
        <label>Describe your API Requirements:</label>
        <textarea
          v-model="userInput"
          rows="6"
          placeholder="Example: I need a GET /todos list and a POST /todos to add items."></textarea>
      </div>

      <div class="actions">
        <button @click="handleGenerate" :disabled="isLoading"
          class="btn primary">
          {{ isLoading ? 'Thinking...' : '1. Analyze & Generate JSON' }}
        </button>
        <button @click="handleReset" :disabled="isLoading" class="btn danger"
          style="margin-left: 10px;">
          🗑️ Factory Reset
        </button>
      </div>

      <div v-if="currentConfig" class="preview-area">
        <h3>Preview Configuration</h3>
        <pre>{{ JSON.stringify(currentConfig, null, 2) }}</pre>

        <button @click="handleApply" class="btn success">
          2. Apply to Runtime (Hot Reload)
        </button>
      </div>
    </div>

    <div class="right-pane">
      <div class="chaos-window"
        :class="{ 'chaos-active': chaosConfig.enabled }">
        <div class="chaos-header">
          <h3>🐒 Chaos Monkey (混沌测试)</h3>
          <label class="switch">
            <input type="checkbox" v-model="chaosConfig.enabled">
            <span class="slider round"></span>
          </label>
        </div>

        <div v-if="chaosConfig.enabled" class="chaos-controls">
          <div class="control-item">
            <label>Fixed Delay (固定延迟): {{ chaosConfig.delay }}ms</label>
            <input type="range" v-model.number="chaosConfig.delay" min="0"
              max="3000" step="100">
          </div>

          <div class="control-item checkbox-item">
            <input type="checkbox" id="random-delay"
              v-model="chaosConfig.randomDelay">
            <label for="random-delay">Add Network Jitter (随机网络抖动
              +0~1.5s)</label>
          </div>

          <div class="control-item">
            <label>Error Rate (报错概率): {{ chaosConfig.errorRate }}%</label>
            <input type="range" v-model.number="chaosConfig.errorRate" min="0"
              max="100" step="10">
          </div>

          <div class="control-item" v-if="chaosConfig.errorRate > 0">
            <label>Error Status Code:</label>
            <select v-model.number="chaosConfig.errorCode">
              <option value="401">401 Unauthorized</option>
              <option value="403">403 Forbidden</option>
              <option value="404">404 Not Found</option>
              <option value="500">500 Internal Server Error</option>
              <option value="502">502 Bad Gateway</option>
            </select>
          </div>
        </div>
      </div>
      <div class="logs-window">
        <h3>System Logs</h3>
        <div v-for="(log, i) in logs" :key="i" class="log-item">{{ log }}</div>
      </div>

      <div class="test-window">
        <h3>Quick Test</h3>
        <input v-model="testUrl" placeholder="/api/..." />
        <button @click="runTest">Fetch</button>
        <pre class="test-result">{{ testResult }}</pre>
      </div>
    </div>
  </div>
</template>

<style scoped>
/* 简单的布局样式，你可以换成 Tailwind 或 UnoCSS */
.panel-container {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 20px;
  padding: 20px;
  height: 90vh;
  background: #f4f4f9;
  font-family: monospace;
}

.left-pane,
.right-pane {
  background: white;
  padding: 20px;
  border-radius: 8px;
  box-shadow: 0 2px 10px rgba(0, 0, 0, 0.05);
  display: flex;
  flex-direction: column;
  gap: 15px;
  overflow-y: auto;
}

.input-group {
  display: flex;
  flex-direction: column;
  gap: 5px;
}

textarea,
input {
  padding: 8px;
  border: 1px solid #ddd;
  border-radius: 4px;
}

pre {
  background: #2d2d2d;
  color: #ccc;
  padding: 10px;
  border-radius: 4px;
  overflow-x: auto;
  font-size: 12px;
}

.logs-window {
  flex: 1;
  background: #1e1e1e;
  color: #00ff00;
  padding: 10px;
  border-radius: 4px;
  font-size: 12px;
  overflow-y: auto;
}

.btn {
  padding: 10px 20px;
  cursor: pointer;
  border: none;
  border-radius: 4px;
  font-weight: bold;
}

.primary {
  background: #3b82f6;
  color: white;
}

.success {
  background: #10b981;
  color: white;
  width: 100%;
  margin-top: 10px;
}

.btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

/* 混沌面板样式 */
.chaos-window {
  background: #fdf2f8;
  border: 1px solid #fbcfe8;
  padding: 15px;
  border-radius: 6px;
  transition: all 0.3s;
}

.chaos-active {
  background: #fff1f2;
  border-color: #fecdd3;
  box-shadow: 0 0 10px rgba(225, 29, 72, 0.2);
}

.chaos-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  color: #e11d48;
  margin-bottom: 10px;
}

.chaos-controls {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.control-item {
  display: flex;
  flex-direction: column;
  gap: 4px;
  font-size: 13px;
}

.checkbox-item {
  flex-direction: row;
  align-items: center;
}

/* 简单的 Switch 开关样式 */
.switch {
  position: relative;
  display: inline-block;
  width: 40px;
  height: 20px;
}

.switch input {
  opacity: 0;
  width: 0;
  height: 0;
}

.slider {
  position: absolute;
  cursor: pointer;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background-color: #ccc;
  transition: .4s;
  border-radius: 20px;
}

.slider:before {
  position: absolute;
  content: "";
  height: 16px;
  width: 16px;
  left: 2px;
  bottom: 2px;
  background-color: white;
  transition: .4s;
  border-radius: 50%;
}

input:checked+.slider {
  background-color: #e11d48;
}

input:checked+.slider:before {
  transform: translateX(20px);
}

.danger {
  background: #ef4444;
  /* Tailwind red-500 */
  color: white;
}

.danger:hover:not(:disabled) {
  background: #dc2626;
  /* Tailwind red-600 */
}
</style>