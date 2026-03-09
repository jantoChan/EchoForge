
---

# EchoForge - AI 驱动的前端全链路韧性模拟平台

| 项目名称 | EchoForge |
| --- | --- |
| **版本号** | v1.0.0 (MVP) |
| **状态** | 规划中 (Draft) |
| **文档作者** | [jantoChan] |
| **最后更新** | 2026-02-13 |

## 1. 项目背景与痛点 (Background & Problem Statement)

在现代前后端分离的开发模式中，前端工程师常常面临以下核心痛点，导致开发效率低下且代码健壮性难以验证：

1. **依赖阻塞 (Dependency Blocking):** 后端接口未完成或不稳定，前端只能硬编码（Hardcode）静态数据，导致联调时需要大量重构。
2. **Mock 数据失真 (Stateless Mocking):** 传统的 Mock 工具（如 Mock.js）是无状态的。例如：测试“删除列表项”功能，调用 API 返回成功，但刷新页面后数据依然存在，无法验证完整的 CRUD 闭环逻辑。
3. **异常场景难以模拟 (Resilience Testing Gap):** 真实生产环境中的弱网、接口超时、HTTP 500 错误、字段类型突变（如 Number 变 String）难以在本地开发环境中复现，导致前端代码缺乏容错机制（Error Boundary），上线后容易白屏。

## 2. 项目目标 (Project Objectives)

构建一个**基于浏览器端（Service Worker）的智能拦截与模拟平台**，实现：

* **零后端开发 (Zero Backend):** 通过 AI 语义分析，自动生成具备增删改查（CRUD）能力的**有状态** Mock 接口。
* **混沌工程前置 (Chaos Engineering):** 在开发阶段通过可视化配置注入网络延迟、异常状态码和脏数据，强制提升前端代码的健壮性。
* **非侵入式架构 (Non-intrusive):** 基于 MSW (Mock Service Worker)，无需修改业务代码中的 URL，即插即用。

## 3. 核心角色 (User Roles)

* **开发者 (Frontend Developer):** 使用该平台生成 Mock 接口，调试 UI，进行防御性编程测试。
* **演示者 (Presenter/Candidate):** (面试场景) 使用该平台展示无后端情况下的完整应用交互流程。

## 4. 功能需求说明 (Functional Requirements)

### 4.1 核心模块一：智能契约解析与有状态模拟 (AI-Driven Stateful Core)

| 需求 ID | 功能名称 | 详细描述 | 优先级 |
| --- | --- | --- | --- |
| **F-01** | **API 定义导入** | 支持粘贴 Swagger (OpenAPI) JSON 或简单的 TypeScript Interface 定义。 | **P0** |
| **F-02** | **AI 语义推断** | 系统调用 LLM (DeepSeek/GPT) 分析接口语义。例如：识别 `POST /users` 为创建操作，识别 `payload` 中的字段类型。 | **P0** |
| **F-03** | **内存数据库生成** | 基于 F-02 的推断，在浏览器端（IndexedDB/Dexie.js）自动建立对应的数据表（Schema）。 | **P0** |
| **F-04** | **动态 CRUD 处理器** | 自动生成 MSW Handlers。请求 `POST` 时写入 DB，请求 `GET` 时从 DB 读取。**要求数据持久化，刷新页面不丢失。** | **P0** |
| **F-05** | **智能数据填充** | 使用 AI 或 Faker.js 生成高保真语义化数据（如真实的头像 URL、合理的日期格式），而非随机乱码。 | P1 |

### 4.2 核心模块二：混沌工程引擎 (Chaos Engineering Engine)

| 需求 ID | 功能名称 | 详细描述 | 优先级 |
| --- | --- | --- | --- |
| **F-06** | **全局网络限流** | 可视化滑块控制全局 API 延迟（Latency），支持固定延迟（如 2s）和抖动延迟（Jitter，如 500ms-3000ms 随机）。 | P1 |
| **F-07** | **随机故障注入** | “捣乱猴子”模式。设置概率（如 10%），随机返回 HTTP 500, 401, 403, 404 错误。 | P1 |
| **F-08** | **数据脏污注入** | (高级特性) 随机修改响应体中的字段类型。例如将 `age: 25` (Number) 改为 `age: "25"` (String) 或 `age: null`，测试前端 TS 类型保护和判空逻辑。 | P2 |

### 4.3 核心模块三：可视化控制台 (Dashboard)

| 需求 ID | 功能名称 | 详细描述 | 优先级 |
| --- | --- | --- | --- |
| **F-09** | **悬浮调试球** | 在页面右下角提供一个悬浮球，展开后可快速切换场景（正常/异常/弱网）。 | P1 |
| **F-10** | **数据透视面板** | 查看当前 IndexedDB 中存储的 Mock 数据，支持手动修改/重置数据。 | P2 |
| **F-11** | **日志拦截器** | 实时展示被拦截的请求详情（URL, Method, Latency, Status），类似 Chrome Network 面板。 | P2 |

## 5. 非功能性需求 (Non-functional Requirements)

* **性能 (Performance):** 拦截层的额外耗时应 < 50ms（不开启延迟模拟时）。
* **兼容性 (Compatibility):** 支持 Chrome, Edge, Firefox 等现代浏览器（基于 Service Worker 标准）。
* **安全性 (Security):** 所有 Mock 数据存储在本地，不上传至云端（除了调用 LLM 进行推断时发送 Schema）。
* **易用性 (Usability):** 接入项目只需引入一个 SDK 包，无需复杂的 Webpack/Vite 配置。

## 6. 技术架构选型 (Technical Architecture)

为了展示高级前端能力，本项目采用以下技术栈：

* **Core Logic:**
* **拦截层:** `MSW (Mock Service Worker)` - 拦截 HTTP/XHR 请求，标准化的 API Mock 方案。
* **数据层:** `Dexie.js` (IndexedDB Wrapper) - 在浏览器端实现关系型数据库。
* **AI 推断:** `DeepSeek API` (或 OpenAI) - 用于 Schema 解析与代码生成。
* **数据生成:** `Faker.js` - 生成逼真的 Mock 数据。


* **UI Framework:**
* **框架:** `Vue 3` (Composition API)
* **组件库:** `Naive UI` (或 Element Plus)
* **样式:** `UnoCSS` (原子化 CSS)
* **状态管理:** `Pinia` (管理混沌引擎的全局配置)


* **Tooling:**
* **构建:** `Vite`
* **编辑器:** `Monaco Editor` (用于展示 API Schema)



## 7. 开发里程碑 (Roadmap)

### Phase 1: MVP 核心闭环 (本周目标)

* [ ] 初始化 Vue 3 + Vite 项目结构。
* [ ] 集成 `MSW`，实现基础的请求拦截。
* [ ] 集成 `Dexie.js`，实现数据的增删改查持久化。
* [ ] 验证：刷新页面后，新增的数据依然存在。

### Phase 2: AI 接入与通用化 (下周目标)

* [ ] 开发配置面板，支持输入 JSON / TypeScript Interface。
* [ ] 编写 Prompt，对接 DeepSeek API 生成 MSW Handler 代码。
* [ ] 实现 Handler 的动态注册与执行。

### Phase 3: 混沌工程与演示优化 (完善作品)

* [ ] 实现网络延迟模拟（Latency）与错误注入（Error Injection）。
* [ ] 开发悬浮调试球与数据管理面板。
* [ ] 编写 Dockerfile 和 Nginx 配置，部署上线。
* [ ] 准备面试演示剧本（包含“故障演示”环节）。

---

> **Note:** 本文档由 EchoForge 团队维护，如有需求变更请更新版本号。
