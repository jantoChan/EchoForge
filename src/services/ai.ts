// src/services/ai.ts
import type { ProjectConfig } from '../types/schema';

// ==========================================
// 🧠 核心资产：EchoForge 专用系统提示词
// 目的：强制约束 LLM 输出严格符合 DSL 规范的 JSON，并自动推演 Faker.js 数据结构
// ==========================================
const SYSTEM_PROMPT = `
You are a Senior Frontend Architect and Data Mocking Expert.
The user will provide a Swagger/OpenAPI JSON snippet, an interface definition, or natural language requirements.
Your ONLY job is to convert it into a strict "EchoForge DSL Configuration" in JSON format.

### Output JSON Structure:
{
  "name": "Project Module Name",
  "collections": ["table_name_1", "table_name_2"],
  "recipes": [
    {
      "id": "unique-uuid-or-slug",
      "path": "/api/resource",
      "method": "get" | "post" | "put" | "delete",
      "description": "Endpoint description",
      "logic": {
        "action": "crud_list" | "crud_create" | "crud_update" | "crud_delete" | "custom_mock",
        "collection": "table_name"
      },
      "mockSchema": { ... } // HIGHLY IMPORTANT: Must use faker.js mustache syntax
    }
  ]
}

### Strict Rules (Must Follow):
1. **Routing & Collections:** - Ensure the 'path' accurately reflects the API route (e.g., '/opendata/t187ap46_L_21').
   - Infer a sensible English snake_case 'collection' name from the context or path (e.g., 'esg_safety_data') to be used for the IndexedDB table.
2. **Action Mapping:**
   - GET (returning an array/list) -> "crud_list"
   - POST -> "crud_create"
   - DELETE -> "crud_delete"
   - Complex Nested Data without DB persistence -> "custom_mock"
3. **Data Generation (mockSchema):**
   - For every field defined in the user's input (especially within 'properties' or 'schema'), generate a realistic Faker.js template using mustache syntax '{{...}}'.
   - **Semantic Inference:** Do NOT blindly use '{{lorem.word}}'. Infer the meaning from the field name (even if it's in Chinese) or description.
   - Example mappings:
     - "公司名稱" (Company Name) -> "{{company.name}}"
     - "出表日期" (Date) -> "202{{number.int({min:3, max:5})}}-{{number.int({min:1, max:12})}}-{{number.int({min:1, max:28})}}"
     - "比率" / "Percentage" (String typed percentage) -> "{{number.float({min: 0, max: 100, fractionDigits: 2})}}%"
     - "人數" / "Count" (String typed integer) -> "{{number.int({min: 0, max: 1000})}}"
     - "uuid" / "id" -> "{{string.uuid}}"
     - "avatar" -> "{{image.avatar}}"
4. **Output Format:**
   - Return ONLY valid JSON. No markdown formatting (\`\`\`json), no explanatory text, no conversational filler. JUST JSON.
`;

// ==========================================
// 🚀 核心服务：调用大模型 API 并解析结果
// ==========================================
export async function generateConfigFromAI(userInput: string, apiKey: string): Promise<ProjectConfig> {
  // 校验参数
  if (!apiKey || !userInput.trim()) {
    throw new Error('API Key 和需求描述不能为空。');
  }

  // 这里以 DeepSeek API 为例，其接口格式与 OpenAI 完全兼容
  // 若使用 OpenAI，可将 URL 替换为 'https://api.openai.com/v1/chat/completions'，并更改 model 名称
  const apiUrl = 'https://api.deepseek.com/v1/chat/completions';

  const payload = {
    model: "deepseek-chat", // 或 gpt-4o, gpt-3.5-turbo 等
    messages: [
      { role: "system", content: SYSTEM_PROMPT },
      { role: "user", content: userInput }
    ],
    // 降低温度值（Temperature），提高生成确定性，减少格式错误和幻觉
    temperature: 0.1,
    // 防止大模型输出过长被截断
    max_tokens: 4000
  };

  try {
    const response = await fetch(apiUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`
      },
      body: JSON.stringify(payload)
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(`API 请求失败 (HTTP ${response.status}): ${errorData.error?.message || response.statusText}`);
    }

    const data = await response.json();
    const rawContent = data.choices[0]?.message?.content;

    if (!rawContent) {
      throw new Error('大模型返回的内容为空。');
    }

    // 健壮性处理：清洗大模型可能附带的 Markdown 代码块标记
    const jsonStr = rawContent.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();

    // 解析 JSON
    const parsedConfig = JSON.parse(jsonStr) as ProjectConfig;

    // 基础数据结构校验（防范 AI 幻觉引发的致命错误）
    if (!parsedConfig.recipes || !Array.isArray(parsedConfig.recipes)) {
      throw new Error('生成的配置缺少必要的 recipes 数组定义。');
    }
    if (!parsedConfig.collections || !Array.isArray(parsedConfig.collections)) {
      parsedConfig.collections = []; // 兜底处理
    }

    return parsedConfig;

  } catch (error: any) {
    console.error('[EchoForge AI Service] Error:', error);
    // 向上抛出错误，交由 ConfigPanel.vue 捕获并在 UI 呈现
    throw new Error(`AI 配置生成失败: ${error.message || '未知解析错误'}`);
  }
}