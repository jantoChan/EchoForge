// src/stores/chaos.ts
import { reactive } from 'vue';

// 定义混沌工程的全局配置
export const chaosConfig = reactive({
  enabled: false,       // 总开关
  delay: 0,             // 固定延迟 (毫秒)
  randomDelay: false,   // 是否开启随机抖动延迟 (例如 100ms - 2000ms 随机)
  errorRate: 0,         // 错误注入概率 (0 - 100%)
  errorCode: 500,       // 注入的错误状态码
});