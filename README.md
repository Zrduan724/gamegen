# AI Game Generator Platform

基于 `@mariozechner/pi-coding-agent` 和 `@mariozechner/pi-web-ui` 的AI游戏生成平台。

## 架构

```
┌─────────────────┐     WebSocket      ┌──────────────────┐
│   Web Frontend  │ ◄────────────────► │  Node.js Server  │
│  (pi-web-ui)    │                     │   (Express + WS) │
└─────────────────┘                     └────────┬─────────┘
                                                  │
                                                  │ spawn
                                                  │ RPC mode
                                                  ▼
                                         ┌──────────────────┐
                                         │  pi-coding-agent │
                                         │  (RPC process)   │
                                         └────────┬─────────┘
                                                  │
                                                  ▼
                                         ┌──────────────────┐
                                         │   Game Files     │
                                         │   (HTML5 Games)  │
                                         └──────────────────┘
```

## 功能

- **聊天界面**：使用 pi-web-ui 组件构建的现代化聊天界面
- **实时预览**：生成代码的同时可以实时预览游戏
- **文件管理**：查看和管理生成的游戏文件
- **代码编辑**：查看生成的源代码
- **多视图模式**：分屏/代码/预览三种视图切换

## 安装

```bash
# 安装依赖
npm install

# 配置环境变量
cp .env.example .env
# 编辑 .env 文件，填入你的 API key
```

### 环境变量配置

创建 `.env` 文件并配置你的 API key：

```bash
# Kimi (推荐，默认)
KIMI_API_KEY=sk-your-kimi-api-key

# 或 Anthropic Claude
ANTHROPIC_API_KEY=sk-ant-api03-...

# 或 OpenAI
OPENAI_API_KEY=sk-...

# 或 Google Gemini
GOOGLE_API_KEY=...

# 可选：自定义默认provider和模型
DEFAULT_PROVIDER=kimi-coding
DEFAULT_MODEL=kimi-k2-0711-preview
```

**支持多Provider同时配置**，系统会优先使用 `DEFAULT_PROVIDER` 指定的provider。

## 启动

```bash
# 同时启动后端服务器和前端开发服务器
npm run dev

# 或分别启动
npm run server  # 后端: http://localhost:3000
npm run client  # 前端: http://localhost:5173
```

## 使用

1. 打开浏览器访问 http://localhost:5173
2. 在聊天框中描述你想要创建的游戏，例如：
   - "创建一个打砖块游戏，使用Canvas渲染，有计分功能"
   - "做一个简单的贪吃蛇游戏，支持键盘控制"
   - "创建一个太空射击游戏，有敌人和子弹"
3. AI会自动规划、编写代码并测试
4. 在右侧可以实时预览生成的游戏
5. 查看源代码了解实现细节

## 项目结构

```
.
├── server/
│   └── index.ts          # 后端服务器
├── client/
│   ├── main.ts           # 前端主程序
│   └── styles.css        # 样式
├── public/
│   └── index.html        # HTML入口
├── games/                # 生成的游戏目录
│   └── [project-name]/
│       ├── index.html    # 游戏主文件
│       └── assets/       # 游戏资源
├── package.json
├── vite.config.ts
└── tsconfig.json
```

## 配置

### 模型选择

在浏览器控制台中设置：

```javascript
localStorage.setItem('ai_provider', 'anthropic');
localStorage.setItem('ai_model', 'claude-sonnet-4-5-20250929');
```

支持的提供商：
- `anthropic` - Claude 系列模型
- `openai` - GPT 系列模型
- `google` - Gemini 系列模型

### 自定义系统提示

编辑 `server/index.ts` 中的 AGENTS.md 模板来自定义AI的行为。

## 技术栈

- **前端**: Lit (Web Components), Tailwind CSS, pi-web-ui
- **后端**: Node.js, Express, WebSocket
- **AI Agent**: pi-coding-agent (RPC模式)
- **构建工具**: Vite, TypeScript

## 开发

```bash
# 类型检查
npm run check

# 构建生产版本
npm run build

# 预览生产版本
npm run preview
```

## 注意事项

1. 需要设置有效的API密钥才能使用
2. 生成的游戏保存在 `games/` 目录下
3. 每个会话会创建一个新的游戏项目
4. 游戏使用HTML5 Canvas API渲染

## License

MIT
