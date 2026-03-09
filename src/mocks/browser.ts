// src/mocks/browser.ts
import { setupWorker } from 'msw/browser';


export const worker = setupWorker(); // 初始不带任何 handler

// 暴露一个全局方法，给 Vue 组件调用
export const updateHandlers = (handlers: any[]) => {
  worker.resetHandlers(...handlers);
  console.log('[EchoForge] MSW Handlers Updated:', handlers.length);
};