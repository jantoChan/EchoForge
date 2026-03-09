// src/db/index.ts
import Dexie, { type Table } from 'dexie';

// 定义接口，体现 TS 优势
export interface User {
  id?: number; // 自增主键
  name: string;
  email: string;
  avatar: string;
  createdAt: number;
}

export class EchoDatabase extends Dexie {
  // 强类型表定义
  users!: Table<User>;

  constructor() {
    super('EchoForgeDB');
    // 定义 Schema
    // ++id 表示自增主键
    this.version(1).stores({
      users: '++id, name, email'
    });
  }
}

export const db = new EchoDatabase();