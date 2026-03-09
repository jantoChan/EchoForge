// src/types/schema.ts

export type Method = 'get' | 'post' | 'put' | 'delete' | 'patch';

// AI 生成的接口配置配方
export interface ApiRecipe {
  id: string;          // 唯一标识
  path: string;        // 接口路径, e.g. "/api/orders"
  method: Method;      // HTTP 方法
  description: string; // 描述

  // 核心逻辑配置
  logic: {
    action: 'crud_list' | 'crud_create' | 'crud_update' | 'crud_delete' | 'custom_mock';
    collection: string; // 操作哪个数据库表, e.g. "orders"
  };

  // 💥 补上这个缺失的声明：用于存储 Faker 模板的 Schema 树
  mockSchema?: any;
}

// 整个项目的配置
export interface ProjectConfig {
  name: string;
  collections: string[]; // 需要在 IndexedDB 创建的表名, e.g. ["users", "orders"]
  recipes: ApiRecipe[];  // 所有的接口配置
}