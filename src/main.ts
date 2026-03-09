import { createApp } from 'vue'
import { createPinia } from 'pinia'

import App from './App.vue'
import router from './router'

async function enableMocking() {
  // 只有开发环境开启
  if (process.env.NODE_ENV !== 'development') {
    return;
  }

  const { worker } = await import('./mocks/browser');

  // 启动拦截器，onUnhandledRequest: 'bypass' 表示未拦截的请求直接放行
  return worker.start({
    onUnhandledRequest: 'bypass',
  });
}

const app = createApp(App)

app.use(createPinia())
app.use(router)

// 先启动 Mock，再 Mount 应用
enableMocking().then(() => {
  app.mount('#app');
});


