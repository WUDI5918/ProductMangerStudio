import { GoogleGenerativeAI } from "@google/generative-ai";
import { getAISettings, AIProvider } from '../components/AISettingsModal';

// AI Service for product specification extraction
// Supports both Gemini and DeepSeek APIs with UI-based configuration

// DeepSeek API endpoint
const DEEPSEEK_API_URL = 'https://api.deepseek.com/v1/chat/completions';

let genAI: GoogleGenerativeAI | null = null;
let cachedGeminiKey: string | null = null;

const getGenAI = (apiKey: string) => {
    if (!apiKey) {
        throw new Error('Gemini API Key 未配置');
    }
    // Re-create if key changed
    if (cachedGeminiKey !== apiKey) {
        genAI = new GoogleGenerativeAI(apiKey);
        cachedGeminiKey = apiKey;
    }
    return genAI!;
};

const AVAILABLE_ICONS = [
    'Cpu', 'Zap', 'Activity', 'Settings', 'Layers', 'Database', 'Server', 'Shield',
    'Terminal', 'HardDrive', 'Aperture', 'Command', 'Cable', 'Plug', 'Ruler',
    'Scale', 'FlaskConical', 'Gem', 'Wrench', 'Hammer', 'Thermometer', 'Droplets'
];

export interface ExtractedComponent {
    name: string;
    tabName: string;
    icon?: string;
    fields: { key: string; values: string[] }[];
}

export interface ExtractedProductData {
    productName: string;
    description: string;
    brand?: string;
    partNumber?: string;
    components: ExtractedComponent[];
}

/**
 * 调用 DeepSeek API
 */
async function callDeepSeekAPI(prompt: string, apiKey: string): Promise<string> {
    if (!apiKey) {
        throw new Error('DeepSeek API Key 未配置。请在设置中配置 API Key');
    }

    const response = await fetch(DEEPSEEK_API_URL, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${apiKey}`
        },
        body: JSON.stringify({
            model: 'deepseek-chat',
            messages: [
                {
                    role: 'system',
                    content: '你是一个专业的产品规格分析专家，擅长从技术文档中提取结构化数据。请始终以JSON格式返回结果。'
                },
                {
                    role: 'user',
                    content: prompt
                }
            ],
            temperature: 0.3,
            max_tokens: 4096
        })
    });

    if (!response.ok) {
        const error = await response.text();
        throw new Error(`DeepSeek API 错误: ${response.status} - ${error}`);
    }

    const data = await response.json();
    return data.choices?.[0]?.message?.content || '';
}

/**
 * 调用 Gemini API
 */
async function callGeminiAPI(prompt: string, apiKey: string): Promise<string> {
    const ai = getGenAI(apiKey);
    const model = ai.getGenerativeModel({ model: "gemini-1.5-flash" });
    const result = await model.generateContent(prompt);
    const response = await result.response;
    return response.text();
}

/**
 * 统一的 AI 调用接口
 */
async function callAI(prompt: string): Promise<string> {
    const settings = getAISettings();

    if (settings.provider === 'deepseek') {
        if (!settings.deepseekApiKey) {
            throw new Error('请先在设置中配置 DeepSeek API Key');
        }
        return callDeepSeekAPI(prompt, settings.deepseekApiKey);
    } else {
        if (!settings.geminiApiKey) {
            throw new Error('请先在设置中配置 Gemini API Key');
        }
        return callGeminiAPI(prompt, settings.geminiApiKey);
    }
}

/**
 * 从 PDF 文本内容中提取产品规格数据
 */
export async function extractProductDataFromText(pdfText: string): Promise<ExtractedProductData> {
    const prompt = `请分析以下产品规格书的文本内容，提取结构化数据。

## 输入的PDF文本内容：
${pdfText.slice(0, 15000)} 

## 请提取以下信息并以严格JSON格式返回：

1. **productName**: 产品名称（提取最准确的产品型号或名称）
2. **description**: 产品描述（根据文档内容生成专业的产品介绍，100-200字，突出核心功能和应用场景）
3. **brand**: 品牌/制造商（如果能识别）
4. **partNumber**: 零件号/产品编号（如果有）
5. **components**: 规格组件数组，每个组件包含：
   - **name**: 组件名称（如"电气参数"、"机械参数"、"环境参数"、"通信接口"等）
   - **tabName**: 分类标签（如"电气"、"机械"、"环境"、"接口"等）
   - **icon**: 推荐图标ID，请从以下列表中为该组件选择一个最匹配的图标（尽量为不同类型的组件分配不同的图标）：[${AVAILABLE_ICONS.join(', ')}]
   - **fields**: 参数数组，每个参数包含 key（参数名）和 values（参数值数组）

## 输出要求：
- 必须返回有效的JSON格式
- 将相关参数归类到合适的组件中
- 参数名称和值要准确提取
- 如果有多个规格值（如多个型号的参数），放在values数组中
- 生成的description要专业、简洁、突出产品特点

## 示例输出格式：
\`\`\`json
{
  "productName": "XXX-2000 伺服驱动器",
  "description": "XXX-2000系列是一款高性能交流伺服驱动器，采用先进的矢量控制算法...",
  "brand": "某品牌",
  "partNumber": "XXX-2000-A1",
  "components": [
    {
      "name": "电气参数",
      "tabName": "电气",
      "icon": "Zap",
      "fields": [
        { "key": "额定电压", "values": ["AC 220V"] },
        { "key": "额定功率", "values": ["750W", "1.5kW", "2.2kW"] }
      ]
    },
    {
      "name": "环境规格",
      "tabName": "环境",
      "icon": "Thermometer",
      "fields": [
        { "key": "工作温度", "values": ["-10°C ~ 50°C"] },
        { "key": "防护等级", "values": ["IP65"] }
      ]
    }
  ]
}
\`\`\`

只返回JSON，不要其他解释文字。`;

    try {
        const text = await callAI(prompt);

        // 提取JSON部分
        const jsonMatch = text.match(/\{[\s\S]*\}/);
        if (!jsonMatch) {
            throw new Error('无法从AI响应中提取JSON数据');
        }

        const data = JSON.parse(jsonMatch[0]) as ExtractedProductData;

        // 验证必要字段
        if (!data.productName) {
            data.productName = '未识别产品';
        }
        if (!data.description) {
            data.description = '该产品规格书包含详细的技术参数，请查看各组件了解完整规格。';
        }
        if (!data.components) {
            data.components = [];
        }

        return data;
    } catch (error) {
        console.error('AI提取数据失败:', error);
        throw new Error(`AI分析失败: ${error instanceof Error ? error.message : '未知错误'}`);
    }
}

/**
 * 生成产品描述
 */
export async function generateProductDescription(productInfo: {
    name: string;
    specs?: Record<string, string>;
}): Promise<string> {
    const specsText = productInfo.specs
        ? Object.entries(productInfo.specs).map(([k, v]) => `${k}: ${v}`).join('\n')
        : '';

    const prompt = `请为以下产品生成一段专业的中文产品描述（100-150字）：

产品名称: ${productInfo.name}
${specsText ? `规格参数:\n${specsText}` : ''}

要求：
- 语言专业、简洁
- 突出产品核心功能和优势
- 适合用于产品规格书
- 只返回描述文字，不要其他内容`;

    try {
        const response = await callAI(prompt);
        return response.trim();
    } catch (error) {
        console.error('生成描述失败:', error);
        return '高性能专业产品，具备先进的技术特性和可靠的质量保证。';
    }
}

/**
 * 检查 AI 是否已配置
 */
export function isGeminiConfigured(): boolean {
    const settings = getAISettings();
    if (settings.provider === 'deepseek') {
        return !!settings.deepseekApiKey;
    }
    return !!settings.geminiApiKey;
}

/**
 * 获取当前 AI 提供商
 */
export function getAIProvider(): AIProvider {
    return getAISettings().provider;
}

/**
 * 获取 AI 提供商显示名称
 */
export function getAIProviderName(): string {
    const settings = getAISettings();
    return settings.provider === 'deepseek' ? 'DeepSeek' : 'Gemini';
}
