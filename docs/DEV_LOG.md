# AI Game Generator Platform - 开发日志

## 2026-03-20 - 项目初始化

### 今日完成

#### 1. 项目架构搭建
- **目标**: 搭建一个本地测试版的AI游戏生成平台
- **架构**: Web前端 + Node后端 + pi-coding-agent(RPC模式)
- **核心思路**: Web端不直接运行agent，而是通过WebSocket调用后端，后端spawn pi-coding-agent进程进行规划、代码编写和测试

#### 2. 技术选型
- **前端**: Lit (Web Components) + pi-web-ui + Tailwind CSS
- **后端**: Express + WebSocket (ws库)
- **AI Agent**: @mariozechner/pi-coding-agent (RPC模式)
- **构建**: Vite + TypeScript

#### 3. 核心功能实现
- ✅ WebSocket实时通信
- ✅ Agent进程管理（spawn/kill）
- ✅ RPC消息转发
- ✅ 代码编辑器（文件树 + 代码预览）
- ✅ 游戏预览（iframe sandbox）
- ✅ 多视图模式（分屏/代码/预览）

#### 4. 文件结构
```
.
├── server/index.ts          # Express + WebSocket服务器
├── client/main.ts           # 前端主程序（Lit）
├── client/styles.css        # 样式
├── public/index.html        # HTML入口
├── games/                   # 生成的游戏目录
├── .pi/skills/game-dev/     # AI技能文件
└── docs/DEV_LOG.md          # 本文件
```

#### 5. 关键实现细节

**RPC通信流程**:
```
Browser ──WebSocket──► Server ──stdin──► pi-coding-agent
   ▲                                         │
   └────────────JSONL Events─────────────────┘
```

**Agent进程启动**:
```typescript
const agentProcess = spawn('npx', ['pi', '--mode', 'rpc', '--no-session'], {
  cwd: projectDir,
  stdio: ['pipe', 'pipe', 'pipe'],
  shell: true,
});
```

**消息处理**:
- 使用JSONL格式解析Agent输出
- 支持的事件类型: agent_start, agent_end, message_update, tool_execution_start/end
- 自动检测文件创建并刷新文件列表

#### 6. 遇到的问题与解决

**问题1**: TypeScript严格模式下的未使用变量错误
- **解决**: 使用下划线前缀或删除未使用的变量

**问题2**: pi-web-ui的Button组件variant类型不匹配
- **解决**: 从'primary'改为'default'

**问题3**: WebSocket端口冲突
- **解决**: 启动脚本自动检测并kill占用端口的进程

**问题4**: iframe预览游戏的安全限制
- **解决**: 使用sandbox="allow-scripts allow-same-origin"，并通过Blob URL加载

#### 7. 经验总结

1. **RPC模式 vs SDK模式**: 
   - RPC模式更适合跨语言/进程通信
   - SDK模式更适合Node.js内嵌
   - 本项目选择RPC模式实现前后端分离

2. **WebSocket设计**:
   - 所有Agent事件通过WebSocket转发到前端
   - 前端保持无状态，状态在Agent进程中
   - 支持消息队列（steer/follow_up）

3. **文件系统同步**:
   - Agent写入文件 → 触发tool_execution_end事件
   - 后端扫描目录 → 通过WebSocket推送文件列表
   - 前端选择文件 → 后端读取并返回内容

4. **游戏预览安全**:
   - Blob URL比data URL更适合大HTML文件
   - iframe sandbox防止游戏代码影响主页面
   - 每次更新创建新的Blob URL避免缓存

### 2026-03-20 (续) - 配置优化

#### 新增功能

**1. .env 文件支持**
- 安装 `dotenv` 包加载环境变量
- 支持的环境变量：
  - `KIMI_API_KEY` - Kimi (Moonshot AI)
  - `ANTHROPIC_API_KEY` - Anthropic Claude
  - `OPENAI_API_KEY` - OpenAI
  - `GOOGLE_API_KEY` - Google Gemini
  - `DEFAULT_PROVIDER` - 默认provider
  - `DEFAULT_MODEL` - 默认模型
  - `PORT` - 服务器端口
  - `GAMES_DIR` - 游戏存储目录

**2. Kimi Coding Provider 支持**
- 默认provider改为 `kimi-coding`
- 默认模型 `kimi-k2-0711-preview`
- Provider到环境变量映射：
  ```typescript
  'kimi-coding': 'KIMI_API_KEY'
  'moonshot': 'KIMI_API_KEY'
  'anthropic': 'ANTHROPIC_API_KEY'
  'openai': 'OPENAI_API_KEY'
  'google': 'GOOGLE_API_KEY'
  ```

**3. 配置验证**
- 启动时检查默认provider是否配置
- 创建会话前验证对应provider的API key
- 友好的错误提示（提示用户设置哪个环境变量）

**4. 新增API端点**
- `GET /api/health` - 健康检查，返回默认配置
- `GET /api/providers` - 返回可用的providers列表

#### 代码更新

**server/index.ts**:
- 加载 `.env` 配置
- `getProviderEnvVar()` - 获取provider对应的环境变量
- `isProviderConfigured()` - 检查provider是否配置
- `getAgentEnv()` - 构建Agent进程环境变量
- 支持Kimi Coding作为默认provider

**client/main.ts**:
- 接收服务器发送的默认配置
- 保存到 `defaultProvider` 和 `defaultModel` 变量
- 创建会话时使用服务器默认值

**AGENTS.md**:
- 添加配置说明
- 添加各provider特性说明

#### 使用方式

1. **创建 .env 文件**:
```bash
cp .env.example .env
# 编辑 .env 文件，填入你的 API key
```

2. **配置 Kimi API Key**:
```bash
KIMI_API_KEY=sk-your-kimi-api-key
```

3. **启动服务器**:
```bash
npm run server
```

4. **查看配置**:
```bash
curl http://localhost:3000/api/health
```

#### 模型ID修正

**问题**: 最初设置的默认模型 `kimi-k2-0711-preview` 不是 pi-coding-agent 支持的有效模型ID。

**调查过程**:
1. 查看 `pi-ai/dist/models.generated.js` 发现 kimi-coding provider 的模型定义
2. 发现 model-resolver.js 中 kimi-coding 的默认模型是 `kimi-k2-thinking`
3. kimi-coding 支持两个模型：
   - `kimi-k2-thinking` - Kimi K2 Thinking (text only)
   - `k2p5` - Kimi K2.5 (text+image)

**修正内容**:
- 默认模型: `kimi-k2-0711-preview` → `kimi-k2-thinking`
- 更新所有配置文件中的模型说明

#### 经验总结

1. **模型ID确认**:
   - 不要假设模型ID格式，务必查看 pi-coding-agent 的 models.generated.js
   - 不同provider的模型ID格式差异很大
   - kimi-coding 使用的是专用 API (https://api.kimi.com/coding)，不是标准 Moonshot API

2. **多Provider支持**:
   - 使用映射表管理provider到环境变量的关系
   - 允许同时配置多个provider，根据请求动态选择
   - 向后兼容：如果特定provider未配置，给出明确提示

2. **环境变量管理**:
   - `dotenv` 自动加载 `.env` 文件
   - Agent进程继承父进程环境变量
   - 需要在spawn时显式传递环境变量

3. **错误处理**:
   - 区分API key错误和其他错误
   - 提供actionable error message（告诉用户如何修复）
   - 在连接时就告知用户使用的provider

### 明日计划
- [ ] 完善错误处理（网络断开、Agent崩溃等）
- [ ] 优化UI/UX（加载状态、错误提示）
- [ ] 添加游戏模板选择功能
- [ ] 支持代码实时编辑和保存

---

## 配置说明

### 环境变量
```bash
# AI Provider API Keys
ANTHROPIC_API_KEY=sk-ant-api03-...
OPENAI_API_KEY=sk-...
GOOGLE_API_KEY=...
KIMI_API_KEY=...

# 可选配置
PORT=3000                    # 后端端口
NODE_ENV=development         # 环境模式
```

### Provider配置
支持通过localStorage设置前端默认provider：
```javascript
localStorage.setItem('ai_provider', 'kimi-coding');
localStorage.setItem('ai_model', 'kimi-k2-0711-preview');
```

---

## 快速参考

### 启动命令
```bash
# Windows PowerShell
.\start.ps1

# macOS/Linux
./start.sh

# 或手动
npm run server  # http://localhost:3000
npm run client  # http://localhost:5174
```

### API端点
| 端点 | 说明 |
|------|------|
| `GET /api/health` | 健康检查，返回默认配置 |
| `GET /api/providers` | 返回可用的providers |
| `WS /ws` | WebSocket连接 |

### WebSocket消息类型
| 类型 | 说明 |
|------|------|
| `create_session` | 创建Agent会话 |
| `prompt` | 发送消息给Agent |
| `abort` | 中止生成 |
| `get_game_files` | 获取文件列表 |
| `read_file` | 读取文件内容 |

### 支持的Providers
| Provider | 环境变量 | 默认模型 | 说明 |
|----------|----------|----------|------|
| `kimi-coding` | `KIMI_API_KEY` | `kimi-k2-thinking` | 专用Coding API |
| `anthropic` | `ANTHROPIC_API_KEY` | `claude-sonnet-4-5-20250929` | |
| `openai` | `OPENAI_API_KEY` | `gpt-4o` | |
| `google` | `GOOGLE_API_KEY` | `gemini-pro` | |

**Kimi Coding 可用模型**:
- `kimi-k2-thinking` (默认) - 支持text，推理能力强
- `k2p5` - 支持text+image，多模态

---

## 参考文档

- [pi-coding-agent README](../node_modules/@mariozechner/pi-coding-agent/README.md)
- [pi-web-ui README](../node_modules/@mariozechner/pi-web-ui/README.md)
- [pi-coding-agent RPC文档](../node_modules/@mariozechner/pi-coding-agent/docs/rpc.md)
- [pi-coding-agent SDK文档](../node_modules/@mariozechner/pi-coding-agent/docs/sdk.md)
