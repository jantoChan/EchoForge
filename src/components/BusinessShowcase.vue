<script setup lang="ts">
import { ref, onMounted } from 'vue'

// 定义数据接口
interface Product {
  id: number
  name: string
  createdAt: number
}

const products = ref<Product[]>([])
const loading = ref(false)
const error = ref<string | null>(null)
const isSubmitting = ref(false)

// 1. 获取列表 (包含完整的异常处理)
const fetchProducts = async () => {
  loading.value = true
  error.value = null // 重置错误状态

  try {
    const res = await fetch('/products') // 调用 AI 生成的接口

    // 如果 Chaos Monkey 注入了 500 错误，res.ok 会是 false
    if (!res.ok) {
      const errData = await res.json().catch(() => ({}))
      throw new Error(errData.message || `HTTP Error ${res.status}`)
    }

    products.value = await res.json()
  } catch (err: any) {
    console.error('Fetch Failed:', err)
    error.value = err.message || '网络请求失败，请检查网络连接'
  } finally {
    loading.value = false
  }
}

// 2. 添加数据 (模拟 Optimistic UI 或常规 Loading)
const addProduct = async () => {
  isSubmitting.value = true
  error.value = null

  try {
    const res = await fetch('/products', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: `New Product ${Math.floor(Math.random() * 1000)}` })
    })

    if (!res.ok) throw new Error(`添加失败 (状态码: ${res.status})`)

    // 添加成功后重新拉取列表
    await fetchProducts()
  } catch (err: any) {
    error.value = err.message
  } finally {
    isSubmitting.value = false
  }
}

onMounted(() => {
  fetchProducts()
})
</script>

<template>
  <div class="business-app">
    <div class="app-header">
      <h2>📦 商品管理系统 (Demo)</h2>
      <button
        @click="addProduct"
        :disabled="isSubmitting || loading"
        class="btn-primary">
        {{ isSubmitting ? '添加中...' : '+ 新增商品' }}
      </button>
    </div>

    <div v-if="error" class="error-banner">
      <span class="icon">⚠️</span>
      <div class="error-content">
        <strong>系统异常</strong>
        <p>{{ error }}</p>
      </div>
      <button @click="fetchProducts" class="btn-retry">重新尝试</button>
    </div>

    <div v-if="loading && !error" class="skeleton-list">
      <div v-for="i in 3" :key="i" class="skeleton-item"></div>
    </div>

    <div v-else-if="!error && products.length > 0" class="product-grid">
      <div v-for="item in products" :key="item.id" class="product-card">
        <div class="card-icon">🛍️</div>
        <div class="card-info">
          <h3>{{ item.name }}</h3>
          <small>ID: {{ item.id }} | 录入时间:
            {{ new Date(item.createdAt).toLocaleTimeString() }}</small>
        </div>
      </div>
    </div>

    <div v-else-if="!error && products.length === 0" class="empty-state">
      <p>暂无数据，请点击右上角添加。</p>
    </div>
  </div>
</template>

<style scoped>
/* 业务组件的 UI 样式 */
.business-app {
  background: white;
  border-radius: 12px;
  box-shadow: 0 4px 20px rgba(0, 0, 0, 0.08);
  padding: 24px;
  min-height: 400px;
  font-family: system-ui, -apple-system, sans-serif;
}

.app-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 24px;
  border-bottom: 1px solid #eee;
  padding-bottom: 16px;
}

.btn-primary {
  background: #3b82f6;
  color: white;
  border: none;
  padding: 8px 16px;
  border-radius: 6px;
  cursor: pointer;
  transition: 0.2s;
}

.btn-primary:hover:not(:disabled) {
  background: #2563eb;
}

.btn-primary:disabled {
  background: #9ca3af;
  cursor: not-allowed;
}

/* 错误提示框样式 */
.error-banner {
  background: #fef2f2;
  border: 1px solid #fecaca;
  color: #991b1b;
  padding: 16px;
  border-radius: 8px;
  display: flex;
  align-items: center;
  gap: 16px;
  margin-bottom: 20px;
}

.error-content p {
  margin: 4px 0 0;
  font-size: 14px;
  opacity: 0.8;
}

.btn-retry {
  margin-left: auto;
  background: white;
  border: 1px solid #fca5a5;
  color: #b91c1c;
  padding: 6px 12px;
  border-radius: 4px;
  cursor: pointer;
}

/* 骨架屏动画 */
.skeleton-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.skeleton-item {
  height: 60px;
  background: linear-gradient(90deg, #f0f0f0 25%, #e0e0e0 50%, #f0f0f0 75%);
  background-size: 200% 100%;
  animation: loading 1.5s infinite;
  border-radius: 8px;
}

@keyframes loading {
  0% {
    background-position: 200% 0;
  }

  100% {
    background-position: -200% 0;
  }
}

/* 数据卡片 */
.product-grid {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.product-card {
  display: flex;
  align-items: center;
  padding: 12px 16px;
  border: 1px solid #eee;
  border-radius: 8px;
  background: #fafafa;
  transition: transform 0.2s;
}

.product-card:hover {
  transform: translateX(5px);
  border-color: #d1d5db;
}

.card-icon {
  font-size: 24px;
  margin-right: 16px;
}

.card-info h3 {
  margin: 0 0 4px;
  font-size: 16px;
  color: #1f2937;
}

.card-info small {
  color: #6b7280;
}

.empty-state {
  text-align: center;
  color: #9ca3af;
  padding: 40px 0;
}
</style>