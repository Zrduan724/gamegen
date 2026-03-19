/**
 * AI游戏生成平台 - 后端服务器
 * 
 * 功能：
 * 1. Express HTTP服务器提供静态文件
 * 2. WebSocket服务器用于实时通信
 * 3. 管理pi-coding-agent的RPC进程
 * 4. 转发RPC事件到客户端
 * 5. 支持.env配置和Kimi Coding provider
 */

import express from 'express';
import { createServer } from 'http';
import { WebSocketServer, WebSocket } from 'ws';
import { spawn, ChildProcess } from 'child_process';
import path from 'path';
import { fileURLToPath } from 'url';
import cors from 'cors';
import fs from 'fs';
import dotenv from 'dotenv';

// 加载.env配置
dotenv.config();

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const gamesDir = process.env.GAMES_DIR || path.join(rootDir, 'games');

// 默认Provider和模型配置
const DEFAULT_PROVIDER = process.env.DEFAULT_PROVIDER || 'kimi-coding';
const DEFAULT_MODEL = process.env.DEFAULT_MODEL || 'kimi-k2-thinking';

// Provider到环境变量映射
const PROVIDER_ENV_MAP: Record<string, string> = {
  'anthropic': 'ANTHROPIC_API_KEY',
  'openai': 'OPENAI_API_KEY',
  'google': 'GOOGLE_API_KEY',
  'kimi-coding': 'KIMI_API_KEY',
  'moonshot': 'KIMI_API_KEY',
};

// 确保games目录存在
if (!fs.existsSync(gamesDir)) {
  fs.mkdirSync(gamesDir, { recursive: true });
}

// 创建Express应用
const app = express();
const server = createServer(app);

// 中间件
app.use(cors());
app.use(express.json());

// 静态文件服务
app.use(express.static(path.join(rootDir, 'public')));
app.use('/games', express.static(gamesDir));

// 健康检查端点
app.get('/api/health', (_req, res) => {
  res.json({
    status: 'ok',
    defaultProvider: DEFAULT_PROVIDER,
    defaultModel: DEFAULT_MODEL,
    gamesDir,
  });
});

// 获取可用的providers（基于环境变量）
app.get('/api/providers', (_req, res) => {
  const availableProviders = Object.entries(PROVIDER_ENV_MAP)
    .filter(([_provider, envVar]) => process.env[envVar])
    .map(([provider]) => provider);
  
  res.json({
    available: availableProviders,
    default: DEFAULT_PROVIDER,
  });
});

// Agent会话管理
interface AgentSession {
  id: string;
  process: ChildProcess;
  ws: WebSocket;
  projectDir: string;
  messageBuffer: string[];
  isReady: boolean;
  provider: string;
}

const sessions = new Map<string, AgentSession>();

// WebSocket服务器
const wss = new WebSocketServer({ server, path: '/ws' });

wss.on('connection', (ws) => {
  console.log('WebSocket client connected');
  let currentSession: AgentSession | null = null;

  ws.on('message', async (data) => {
    try {
      const message = JSON.parse(data.toString());
      console.log('Received:', message.type);

      switch (message.type) {
        case 'create_session':
          currentSession = await createAgentSession(ws, message);
          break;

        case 'prompt':
          if (currentSession) {
            sendToAgent(currentSession, { type: 'prompt', message: message.content });
          }
          break;

        case 'abort':
          if (currentSession) {
            sendToAgent(currentSession, { type: 'abort' });
          }
          break;

        case 'new_session':
          if (currentSession) {
            sendToAgent(currentSession, { type: 'new_session' });
          }
          break;

        case 'get_state':
          if (currentSession) {
            sendToAgent(currentSession, { type: 'get_state' });
          }
          break;

        case 'bash':
          if (currentSession) {
            sendToAgent(currentSession, { type: 'bash', command: message.command });
          }
          break;

        case 'get_game_files':
          const files = await getGameFiles(message.projectDir || currentSession?.projectDir || gamesDir);
          ws.send(JSON.stringify({ type: 'game_files', files }));
          break;

        case 'read_file':
          const content = await readProjectFile(message.filePath);
          ws.send(JSON.stringify({ type: 'file_content', path: message.filePath, content }));
          break;
      }
    } catch (err) {
      console.error('Error processing message:', err);
      ws.send(JSON.stringify({ type: 'error', message: String(err) }));
    }
  });

  ws.on('close', () => {
    console.log('WebSocket client disconnected');
    if (currentSession) {
      cleanupSession(currentSession);
    }
  });

  // 发送就绪消息
  ws.send(JSON.stringify({ 
    type: 'connected', 
    message: 'Connected to AI Game Generator',
    defaultProvider: DEFAULT_PROVIDER,
    defaultModel: DEFAULT_MODEL,
  }));
});

// 获取Provider对应的环境变量名
function getProviderEnvVar(provider: string): string {
  return PROVIDER_ENV_MAP[provider] || 'ANTHROPIC_API_KEY';
}

// 检查Provider是否配置
function isProviderConfigured(provider: string): boolean {
  const envVar = getProviderEnvVar(provider);
  return !!process.env[envVar];
}

// 获取Agent进程的环境变量
function getAgentEnv(provider: string): NodeJS.ProcessEnv {
  const env: NodeJS.ProcessEnv = { ...process.env };
  
  // 根据provider设置对应的API key
  const envVar = getProviderEnvVar(provider);
  if (process.env[envVar]) {
    env[envVar] = process.env[envVar];
  }
  
  // 同时设置所有可用的API key（Agent可能会检查多个）
  if (process.env.ANTHROPIC_API_KEY) env.ANTHROPIC_API_KEY = process.env.ANTHROPIC_API_KEY;
  if (process.env.OPENAI_API_KEY) env.OPENAI_API_KEY = process.env.OPENAI_API_KEY;
  if (process.env.GOOGLE_API_KEY) env.GOOGLE_API_KEY = process.env.GOOGLE_API_KEY;
  if (process.env.KIMI_API_KEY) {
    env.KIMI_API_KEY = process.env.KIMI_API_KEY;
    // Moonshot使用相同的key
    env.MOONSHOT_API_KEY = process.env.KIMI_API_KEY;
  }
  
  return env;
}

// 创建Agent会话
async function createAgentSession(ws: WebSocket, options: any): Promise<AgentSession> {
  const sessionId = options.sessionId || `session-${Date.now()}`;
  const projectName = options.projectName || `game-${Date.now()}`;
  const projectDir = path.join(gamesDir, projectName);
  
  // 确定provider和模型
  const provider = options.provider || DEFAULT_PROVIDER;
  const model = options.model || DEFAULT_MODEL;
  
  // 检查provider是否配置
  if (!isProviderConfigured(provider)) {
    const envVar = getProviderEnvVar(provider);
    throw new Error(`Provider '${provider}' not configured. Please set ${envVar} in .env file`);
  }

  // 创建项目目录
  if (!fs.existsSync(projectDir)) {
    fs.mkdirSync(projectDir, { recursive: true });
  }

  // 创建AGENTS.md文件，提供游戏开发指导
  const agentsMdPath = path.join(projectDir, 'AGENTS.md');
  if (!fs.existsSync(agentsMdPath)) {
    fs.writeFileSync(agentsMdPath, `# Game Development Project

You are an AI game developer. Your task is to create HTML5 games based on user requirements.

## Current Configuration
- Provider: ${provider}
- Model: ${model}

## Rules:
1. Create complete, playable games in a single HTML file (index.html)
2. Use HTML5 Canvas API for rendering
3. Include CSS styling for a polished look
4. Add sound effects and music when appropriate
5. Make games responsive and mobile-friendly
6. Include clear instructions for players
7. Use modern JavaScript (ES6+)

## Project Structure:
- index.html - Main game file
- assets/ - Game assets (images, sounds, etc.)

## Development Process:
1. Plan the game mechanics and features
2. Create the basic HTML structure
3. Implement game logic
4. Add styling and polish
5. Test and debug

## Available Tools:
- read - Read files
- write - Create files
- edit - Modify files
- bash - Run commands

Use these tools to create the game step by step.
`);
  }

  console.log(`Creating agent session with provider: ${provider}, model: ${model}`);

  // 启动pi-coding-agent进程
  const agentProcess = spawn('npx', ['pi', '--mode', 'rpc', '--no-session'], {
    cwd: projectDir,
    stdio: ['pipe', 'pipe', 'pipe'],
    shell: true,
    env: getAgentEnv(provider),
  });

  const session: AgentSession = {
    id: sessionId,
    process: agentProcess,
    ws,
    projectDir,
    messageBuffer: [],
    isReady: false,
    provider,
  };

  sessions.set(sessionId, session);

  // 处理Agent输出
  let buffer = '';
  agentProcess.stdout?.on('data', (data) => {
    buffer += data.toString();
    const lines = buffer.split('\n');
    buffer = lines.pop() || ''; // 保留未完成的行

    for (const line of lines) {
      if (line.trim()) {
        handleAgentOutput(session, line);
      }
    }
  });

  agentProcess.stderr?.on('data', (data) => {
    const errorText = data.toString();
    console.error('Agent stderr:', errorText);
    
    // 检查是否是API key相关的错误
    if (errorText.includes('API key') || errorText.includes('authentication')) {
      ws.send(JSON.stringify({ 
        type: 'agent_error', 
        message: `Authentication error with ${provider}. Please check your ${getProviderEnvVar(provider)} in .env file.` 
      }));
    } else {
      ws.send(JSON.stringify({ type: 'agent_error', message: errorText }));
    }
  });

  agentProcess.on('close', (code) => {
    console.log(`Agent process exited with code ${code}`);
    ws.send(JSON.stringify({ type: 'agent_exit', code }));
    sessions.delete(sessionId);
  });

  // 等待Agent启动
  await new Promise<void>((resolve, reject) => {
    const timeout = setTimeout(() => {
      reject(new Error('Agent startup timeout'));
    }, 15000);

    const checkReady = setInterval(() => {
      if (session.isReady) {
        clearTimeout(timeout);
        clearInterval(checkReady);
        resolve();
      }
    }, 100);
  });

  // 设置初始模型（如果有）
  if (provider && model) {
    sendToAgent(session, {
      type: 'set_model',
      provider: provider,
      modelId: model,
    });
  }

  console.log(`Agent session created: ${sessionId} in ${projectDir} using ${provider}/${model}`);
  return session;
}

// 处理Agent输出
function handleAgentOutput(session: AgentSession, line: string) {
  try {
    // 移除可能的回车符
    line = line.replace(/\r$/, '');
    const event = JSON.parse(line);

    // 标记Agent已就绪
    if (event.type === 'response' && !session.isReady) {
      session.isReady = true;
    }

    // 转发到WebSocket客户端
    session.ws.send(JSON.stringify({
      type: 'agent_event',
      event: event,
    }));

    // 检查是否有新文件创建
    if (event.type === 'tool_execution_end' && event.toolName === 'write') {
      checkForNewFiles(session);
    }
  } catch (err) {
    // 非JSON输出，作为原始文本发送
    session.ws.send(JSON.stringify({
      type: 'agent_raw',
      data: line,
    }));
  }
}

// 发送命令到Agent
function sendToAgent(session: AgentSession, command: any) {
  if (session.process.stdin?.writable) {
    const line = JSON.stringify(command) + '\n';
    session.process.stdin.write(line);
  }
}

// 清理会话
function cleanupSession(session: AgentSession) {
  if (session.process && !session.process.killed) {
    session.process.kill();
  }
  sessions.delete(session.id);
}

// 检查新文件
async function checkForNewFiles(session: AgentSession) {
  const files = await getGameFiles(session.projectDir);
  session.ws.send(JSON.stringify({ type: 'game_files_updated', files }));
}

// 获取游戏文件列表
async function getGameFiles(projectDir: string): Promise<string[]> {
  try {
    const files: string[] = [];
    
    async function scanDir(dir: string, baseDir: string) {
      const entries = await fs.promises.readdir(dir, { withFileTypes: true });
      for (const entry of entries) {
        const fullPath = path.join(dir, entry.name);
        const relativePath = path.relative(baseDir, fullPath);
        if (entry.isDirectory()) {
          await scanDir(fullPath, baseDir);
        } else {
          files.push(relativePath);
        }
      }
    }
    
    await scanDir(projectDir, projectDir);
    return files;
  } catch (err) {
    return [];
  }
}

// 读取项目文件
async function readProjectFile(filePath: string): Promise<string | null> {
  try {
    const content = await fs.promises.readFile(filePath, 'utf-8');
    return content;
  } catch (err) {
    return null;
  }
}

// 启动服务器
const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`
╔══════════════════════════════════════════════════════════╗
║         AI Game Generator Platform                       ║
║                                                          ║
║  Web UI:  http://localhost:${PORT}                        ║
║                                                          ║
║  Default Provider: ${DEFAULT_PROVIDER.padEnd(35)} ║
║  Default Model:    ${DEFAULT_MODEL.padEnd(35)} ║
╚══════════════════════════════════════════════════════════╝
`);

  // 检查默认provider配置
  if (!isProviderConfigured(DEFAULT_PROVIDER)) {
    console.warn(`\n⚠️  Warning: Default provider '${DEFAULT_PROVIDER}' is not configured!`);
    console.warn(`   Please set ${getProviderEnvVar(DEFAULT_PROVIDER)} in .env file\n`);
  }
});

// 优雅关闭
process.on('SIGTERM', () => {
  console.log('Shutting down...');
  for (const session of sessions.values()) {
    cleanupSession(session);
  }
  server.close(() => {
    process.exit(0);
  });
});
