/**
 * AI游戏生成平台 - 前端主程序
 * 
 * 功能：
 * 1. 使用pi-web-ui组件创建聊天界面
 * 2. 通过WebSocket与后端通信
 * 3. 实时预览生成的游戏
 */

import '@mariozechner/mini-lit/dist/ThemeToggle.js';
import { html, render } from 'lit';
import { Gamepad2, Play, Code, Folder, RefreshCw, X, Terminal, MonitorPlay } from 'lucide';
import { icon } from '@mariozechner/mini-lit';
import { Button } from '@mariozechner/mini-lit/dist/Button.js';
import './styles.css';

// WebSocket连接
let ws: WebSocket | null = null;
let isConnected = false;
let isAgentReady = false;
let currentProjectDir = '';
let gameFiles: string[] = [];

// 状态
let messages: any[] = [];
let isStreaming = false;
let selectedFile: string | null = null;
let fileContent = '';
let currentView: 'split' | 'code' | 'preview' = 'split';

// DOM元素
let inputElement: HTMLInputElement;

// 连接WebSocket
function connectWebSocket() {
  const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  const wsUrl = `${protocol}//${window.location.host}/ws`;
  
  ws = new WebSocket(wsUrl);
  
  ws.onopen = () => {
    console.log('WebSocket connected');
    isConnected = true;
    renderApp();
    
    // 创建Agent会话
    createSession();
  };
  
  ws.onmessage = (event) => {
    const data = JSON.parse(event.data);
    handleWebSocketMessage(data);
  };
  
  ws.onclose = () => {
    console.log('WebSocket disconnected');
    isConnected = false;
    isAgentReady = false;
    renderApp();
    
    // 尝试重连
    setTimeout(connectWebSocket, 3000);
  };
  
  ws.onerror = (error) => {
    console.error('WebSocket error:', error);
  };
}

// 默认Provider配置（从服务器获取）
let defaultProvider = 'kimi-coding';
let defaultModel = 'kimi-k2-thinking';

// 创建会话
function createSession() {
  if (!ws) return;
  
  const provider = localStorage.getItem('ai_provider') || defaultProvider;
  const model = localStorage.getItem('ai_model') || defaultModel;
  
  ws.send(JSON.stringify({
    type: 'create_session',
    sessionId: `game-${Date.now()}`,
    projectName: `game-${new Date().toISOString().slice(0, 10)}`,
    provider,
    model,
  }));
}

// 处理WebSocket消息
function handleWebSocketMessage(data: any) {
  switch (data.type) {
    case 'connected':
      addSystemMessage(data.message);
      // 保存服务器默认配置
      if (data.defaultProvider) {
        defaultProvider = data.defaultProvider;
        defaultModel = data.defaultModel;
        addSystemMessage(`Using AI Provider: ${defaultProvider} (${defaultModel})`);
      }
      break;
      
    case 'agent_event':
      handleAgentEvent(data.event);
      break;
      
    case 'agent_error':
      addErrorMessage(data.message);
      break;
      
    case 'agent_exit':
      addSystemMessage('Agent session ended');
      isAgentReady = false;
      break;
      
    case 'game_files':
    case 'game_files_updated':
      gameFiles = data.files;
      renderFileTree();
      if (gameFiles.includes('index.html') && !selectedFile) {
        selectFile('index.html');
      }
      break;
      
    case 'file_content':
      if (data.content) {
        fileContent = data.content;
        renderCodePanel();
        if (data.path.endsWith('index.html')) {
          updatePreview(data.content);
        }
      }
      break;
      
    case 'error':
      addErrorMessage(data.message);
      break;
  }
}

// 处理Agent事件
function handleAgentEvent(event: any) {
  switch (event.type) {
    case 'response':
      if (event.success) {
        isAgentReady = true;
      }
      break;
      
    case 'agent_start':
      isStreaming = true;
      addAssistantMessage('', true);
      break;
      
    case 'agent_end':
      isStreaming = false;
      finalizeAssistantMessage();
      // 请求更新文件列表
      ws?.send(JSON.stringify({ type: 'get_game_files' }));
      break;
      
    case 'message_update':
      if (event.assistantMessageEvent) {
        const e = event.assistantMessageEvent;
        if (e.type === 'text_delta') {
          appendToAssistantMessage(e.delta);
        } else if (e.type === 'toolcall_start') {
          addToolCallMessage(e.toolCall?.name || 'tool');
        }
      }
      break;
      
    case 'message_start':
      if (event.message?.role === 'assistant') {
        addAssistantMessage('', true);
      }
      break;
      
    case 'message_end':
      finalizeAssistantMessage();
      break;
      
    case 'tool_execution_start':
      addToolExecutionMessage(event.toolName, event.args);
      break;
      
    case 'tool_execution_end':
      updateToolExecutionResult(event.toolCallId, event.result);
      break;
  }
}

// 消息处理函数
function addSystemMessage(text: string) {
  messages.push({
    id: Date.now(),
    role: 'system',
    content: text,
    timestamp: Date.now(),
  });
  renderMessages();
}

function addErrorMessage(text: string) {
  messages.push({
    id: Date.now(),
    role: 'error',
    content: text,
    timestamp: Date.now(),
  });
  renderMessages();
}

function addUserMessage(text: string) {
  messages.push({
    id: Date.now(),
    role: 'user',
    content: text,
    timestamp: Date.now(),
  });
  renderMessages();
}

let currentAssistantMessageId: number | null = null;

function addAssistantMessage(text: string, streaming: boolean = false) {
  const id = Date.now();
  currentAssistantMessageId = id;
  messages.push({
    id,
    role: 'assistant',
    content: text,
    streaming,
    timestamp: Date.now(),
  });
  renderMessages();
}

function appendToAssistantMessage(text: string) {
  const msg = messages.find(m => m.id === currentAssistantMessageId);
  if (msg) {
    msg.content += text;
    renderMessages();
  }
}

function finalizeAssistantMessage() {
  const msg = messages.find(m => m.id === currentAssistantMessageId);
  if (msg) {
    msg.streaming = false;
    currentAssistantMessageId = null;
    renderMessages();
  }
}

function addToolCallMessage(toolName: string) {
  messages.push({
    id: Date.now(),
    role: 'tool_call',
    toolName,
    timestamp: Date.now(),
  });
  renderMessages();
}

function addToolExecutionMessage(toolName: string, args: any) {
  messages.push({
    id: Date.now(),
    role: 'tool_execution',
    toolName,
    args,
    timestamp: Date.now(),
  });
  renderMessages();
}

function updateToolExecutionResult(_toolCallId: string, _result: any) {
  // 简化处理 - 参数前缀下划线表示有意不使用
}

// 发送消息
function sendMessage() {
  if (!inputElement || !ws || !isConnected) return;
  
  const text = inputElement.value.trim();
  if (!text) return;
  
  addUserMessage(text);
  
  ws.send(JSON.stringify({
    type: 'prompt',
    content: text,
  }));
  
  inputElement.value = '';
}

// 中止生成
function abortGeneration() {
  if (ws && isConnected) {
    ws.send(JSON.stringify({ type: 'abort' }));
  }
}

// 选择文件
async function selectFile(filePath: string) {
  selectedFile = filePath;
  
  if (ws) {
    const fullPath = currentProjectDir 
      ? `${currentProjectDir}/${filePath}` 
      : filePath;
    ws.send(JSON.stringify({
      type: 'read_file',
      filePath: fullPath,
    }));
  }
  
  renderFileTree();
}

// 更新预览
function updatePreview(htmlContent: string) {
  const iframe = document.getElementById('game-preview') as HTMLIFrameElement;
  if (iframe) {
    // 创建一个Blob URL来安全地加载HTML内容
    const blob = new Blob([htmlContent], { type: 'text/html' });
    const url = URL.createObjectURL(blob);
    iframe.src = url;
  }
}

// 渲染函数
function renderApp() {
  const app = document.getElementById('app');
  if (!app) return;
  
  const appHtml = html`
    <div class="app-container">
      <!-- Header -->
      <header class="header">
        <div class="header-left">
          ${icon(Gamepad2, "md")}
          <h1>AI Game Generator</h1>
          <span class="status-badge ${isConnected ? 'connected' : 'disconnected'}">
            ${isConnected ? (isAgentReady ? 'Ready' : 'Connecting...') : 'Disconnected'}
          </span>
        </div>
        <div class="header-right">
          <theme-toggle></theme-toggle>
          ${Button({
            variant: 'ghost',
            size: 'sm',
            children: icon(currentView === 'split' ? MonitorPlay : currentView === 'code' ? Code : Play, 'sm'),
            onClick: toggleView,
            title: 'Toggle View',
          })}
        </div>
      </header>

      <!-- Main Content -->
      <div class="main-content">
        <!-- Left Panel: Chat -->
        <div class="chat-panel ${currentView === 'code' ? 'hidden' : ''}">
          <div class="messages-container" id="messages-container">
            ${messages.map(msg => renderMessage(msg))}
          </div>
          
          <div class="input-area">
            <div class="input-wrapper">
              <input
                type="text"
                class="message-input"
                placeholder=${isAgentReady ? "Describe the game you want to create..." : "Waiting for agent..."}
                ?disabled=${!isAgentReady || isStreaming}
                @keydown=${(e: KeyboardEvent) => {
                  if (e.key === 'Enter') sendMessage();
                }}
                id="message-input"
              />
              ${isStreaming 
                ? Button({
                    variant: 'destructive',
                    size: 'sm',
                    children: icon(X, 'sm'),
                    onClick: abortGeneration,
                    title: 'Stop',
                  })
                : Button({
                    variant: 'default',
                    size: 'sm',
                    children: icon(Terminal, 'sm'),
                    onClick: sendMessage,
                    disabled: !isAgentReady || isStreaming,
                    title: 'Send',
                  })
              }
            </div>
          </div>
        </div>

        <!-- Right Panel: Code & Preview -->
        ${currentView === 'code' ? html`
          <div class="code-panel-full" id="code-panel">
            <div class="panel-header">
              <span>${selectedFile || 'Select a file'}</span>
            </div>
            <pre class="code-content"><code>${fileContent}</code></pre>
          </div>
        ` : html`
          <div class="preview-panel">
            <!-- File Tree -->
            <div class="file-tree">
              <div class="file-tree-header">
                ${icon(Folder, 'sm')}
                <span>Files</span>
                ${Button({
                  variant: 'ghost',
                  size: 'sm',
                  children: icon(RefreshCw, 'sm'),
                  onClick: () => ws?.send(JSON.stringify({ type: 'get_game_files' })),
                  title: 'Refresh',
                })}
              </div>
              <div class="file-list" id="file-list">
                ${gameFiles.map(file => html`
                  <div 
                    class="file-item ${selectedFile === file ? 'selected' : ''}"
                    @click=${() => selectFile(file)}
                  >
                    ${file.endsWith('.html') ? icon(MonitorPlay, 'sm') : icon(Code, 'sm')}
                    <span>${file}</span>
                  </div>
                `)}
              </div>
            </div>

            <!-- Code & Preview -->
            <div class="code-preview-container">
              ${currentView === 'preview' ? html`
                <div class="preview-container" style="flex: 1; border-top: none;">
                  <div class="panel-header">
                    <span>Game Preview</span>
                  </div>
                  <iframe 
                    id="game-preview" 
                    class="game-preview"
                    sandbox="allow-scripts allow-same-origin"
                  ></iframe>
                </div>
              ` : html`
                <div class="code-panel" id="code-panel">
                  <div class="panel-header">
                    <span>${selectedFile || 'Select a file'}</span>
                  </div>
                  <pre class="code-content"><code>${fileContent}</code></pre>
                </div>
                
                <div class="preview-container">
                  <div class="panel-header">
                    <span>Game Preview</span>
                  </div>
                  <iframe 
                    id="game-preview" 
                    class="game-preview"
                    sandbox="allow-scripts allow-same-origin"
                  ></iframe>
                </div>
              `}
            </div>
          </div>
        `}
      </div>
    </div>
  `;
  
  render(appHtml, app);
  
  // 保存引用
  inputElement = document.getElementById('message-input') as HTMLInputElement;
}

function renderMessage(msg: any) {
  switch (msg.role) {
    case 'system':
      return html`
        <div class="message system-message">
          <span class="message-content">${msg.content}</span>
        </div>
      `;
      
    case 'error':
      return html`
        <div class="message error-message">
          <span class="message-content">${msg.content}</span>
        </div>
      `;
      
    case 'user':
      return html`
        <div class="message user-message">
          <div class="message-header">You</div>
          <div class="message-content">${msg.content}</div>
        </div>
      `;
      
    case 'assistant':
      return html`
        <div class="message assistant-message ${msg.streaming ? 'streaming' : ''}">
          <div class="message-header">AI</div>
          <div class="message-content">
            ${msg.content || (msg.streaming ? html`<span class="thinking-dots">...</span>` : '')}
          </div>
        </div>
      `;
      
    case 'tool_call':
      return html`
        <div class="message tool-message">
          <span class="tool-badge">Tool: ${msg.toolName}</span>
        </div>
      `;
      
    case 'tool_execution':
      return html`
        <div class="message tool-execution-message">
          <span class="tool-badge">Executing: ${msg.toolName}</span>
        </div>
      `;
      
    default:
      return html``;
  }
}

function renderMessages() {
  const container = document.getElementById('messages-container');
  if (container) {
    render(html`${messages.map(msg => renderMessage(msg))}`, container);
    container.scrollTop = container.scrollHeight;
  }
}

function renderFileTree() {
  const container = document.getElementById('file-list');
  if (container) {
    render(html`
      ${gameFiles.map(file => html`
        <div 
          class="file-item ${selectedFile === file ? 'selected' : ''}"
          @click=${() => selectFile(file)}
        >
          ${file.endsWith('.html') ? icon(MonitorPlay, 'sm') : icon(Code, 'sm')}
          <span>${file}</span>
        </div>
      `)}
    `, container);
  }
}

function renderCodePanel() {
  // 代码面板在renderApp中自动更新
}

function toggleView() {
  const views: ('split' | 'code' | 'preview')[] = ['split', 'code', 'preview'];
  const currentIndex = views.indexOf(currentView);
  currentView = views[(currentIndex + 1) % views.length];
  renderApp();
}

// 初始化
document.addEventListener('DOMContentLoaded', () => {
  connectWebSocket();
  renderApp();
});
