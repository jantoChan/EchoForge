// src/mocks/handlers.ts
import { http, HttpResponse, delay } from 'msw';
import { db } from '../db';

export const handlers = [
  // 1. GET 列表 (模拟 500ms 网络延迟)
  http.get('/api/users', async () => {
    await delay(500); // 假装网络不快，方便看 Loading 状态
    const users = await db.users.toArray();
    return HttpResponse.json(users);
  }),

  // 2. POST 创建
  http.post('/api/users', async ({ request }) => {
    await delay(800);
    const body = await request.json() as any;

    // 写入 IndexedDB (持久化核心!)
    const id = await db.users.add({
      ...body,
      createdAt: Date.now(),
    });

    // 返回刚创建的数据
    const newUser = await db.users.get(id);
    return HttpResponse.json(newUser, { status: 201 });
  }),

  // 3. DELETE 删除
  http.delete('/api/users/:id', async ({ params }) => {
    await delay(300);
    const { id } = params;

    // 从 DB 删除
    await db.users.delete(Number(id));

    return new HttpResponse(null, { status: 200 });
  }),
];