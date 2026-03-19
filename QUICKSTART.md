# AI Game Generator Platform - 快速开始

## 环境要求

- Node.js 20+
- npm 或 pnpm
- API Key (Anthropic, OpenAI, 或 Google)

## 安装

```bash
# 1. 安装依赖
npm install

# 2. 配置API密钥（选择一种方式）

# 方式A: 环境变量
$env:ANTHROPIC_API_KEY="sk-ant-api03-..."
# 或
$env:OPENAI_API_KEY="sk-..."

# 方式B: 使用pi登录
npx pi /login
```

## 启动

### Windows
```powershell
# 双击或命令行运行
.\start.ps1
```

### macOS/Linux
```bash
# 添加执行权限后运行
chmod +x start.sh
./start.sh
```

### 手动启动
```bash
# 终端1: 启动后端
npm run server

# 终端2: 启动前端
npm run client
```

## 使用

1. 打开浏览器访问 http://localhost:5174
2. 在聊天框中描述你想要的游戏
3. AI会自动创建游戏文件
4. 在右侧预览和查看代码

## 示例提示

- "创建一个打砖块游戏，有粒子效果和计分系统"
- "做一个贪吃蛇游戏，支持键盘和触摸控制"
- "创建一个太空射击游戏，有不同种类的敌人"

## 项目结构

```
.
├── server/          # 后端服务器
│   └── index.ts     # Express + WebSocket
├── client/          # 前端代码
│   ├── main.ts      # 主程序
│   └── styles.css   # 样式
├── public/          # 静态文件
│   └── index.html   # 入口HTML
├── games/           # 生成的游戏目录
│   └── [project]/   # 每个游戏一个目录
├── .pi/skills/      # AI技能文件
│   └── game-dev/    # 游戏开发技能
└── AGENTS.md        # AI系统提示
```

## 故障排除

### 端口被占用
```bash
# Windows
netstat -ano | findstr :3000
taskkill /F /PID <PID>

# macOS/Linux
lsof -i :3000
kill -9 <PID>
```

### API Key 无效
确保已设置正确的环境变量，或运行 `npx pi /login` 登录。

### 依赖安装失败
```bash
# 清除缓存后重新安装
rm -rf node_modules package-lock.json
npm install
```

## 开发

```bash
# 类型检查
npm run check

# 构建生产版本
npm run build

# 预览生产版本
npm run preview
```

## 技术栈

- **前端**: Lit (Web Components), Tailwind CSS, pi-web-ui
- **后端**: Node.js, Express, WebSocket (ws)
- **AI Agent**: pi-coding-agent (RPC模式)
- **构建工具**: Vite, TypeScript
