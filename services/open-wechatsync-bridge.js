/*
## 核心功能

开源多平台桥接：作为 WebSocket 服务端，连接 WechatSync 浏览器扩展（GPL-3.0），
通过扩展使用用户浏览器里的登录态，把文章填进各平台草稿箱。

## 输入

- 端口（默认 9527）与扩展设置中的 MCP Token。
- `request(method, params)`：listPlatforms / checkAuth / syncArticle / uploadImage。
- `uploadImageChunked(base64, mimeType, platform)`：大图分片上传。

## 输出

- `createOpenWechatSyncBridge()` 返回桥接实例：
  `start / stop / isConnected / waitForConnection / request / uploadImageChunked / setToken / getStatus`。

## 定位

位于 services/，是开源 WechatSync 的适配层；不包含任何平台登录态，
不读写 Cookie，所有平台请求由浏览器扩展发出。

## 依赖

`ws`（WebSocket 服务端，桌面端动态加载）、Node `http`（仅端口被占用时走 secondary 转发）。

## 维护规则

- 本文件不包含开发者 Pro 授权逻辑；不要在这里接入任何 license / 付费校验。
- 与开源 WechatSync 扩展的协议保持兼容：请求 `{id, method, token, params}`，
  响应 `{id, result | error}`。
- 仅桌面端可用；移动端直接抛错，避免加载 Node 模块。
*/

import {
  createMinimalWebSocketServer,
  loadDefaultHttpModule,
} from './wechatsync-bridge-runtime.js';

const DEFAULT_PORT = 9527;
const DEFAULT_REQUEST_TIMEOUT_MS = 6 * 60 * 1000;
const CONNECTION_POLL_MS = 400;

function createRequestId() {
  return Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10);
}

function isNodeRuntime() {
  return typeof process !== 'undefined'
    && !!process.versions
    && !!process.versions.node;
}

function toReadableError(error) {
  if (!error) return new Error('未知错误');
  if (error instanceof Error) return error;
  return new Error(String(error));
}

/**
 * @param {{ port?: number, token?: string, logger?: { debug?: Function, warn?: Function, error?: Function } }} [options]
 */
export function createOpenWechatSyncBridge(options = {}) {
  const port = Number(options.port) > 0 ? Number(options.port) : DEFAULT_PORT;
  const logger = options.logger || console;
  let token = typeof options.token === 'string' ? options.token : '';
  let mode = 'idle';
  let wss = null;
  let client = null;
  const clients = new Set();
  let pending = new Map();
  let connectionWaiters = [];
  let secondaryConnected = false;
  let stopped = false;

  function debug(...args) {
    if (logger && typeof logger.debug === 'function') logger.debug('[OpenWechatSync]', ...args);
  }

  function pickClient() {
    for (const socket of clients) {
      if (socket && socket.readyState === 1) return socket;
    }
    return null;
  }

  function notifyConnection() {
    const waiters = connectionWaiters.slice();
    connectionWaiters = [];
    for (const waiter of waiters) {
      try { waiter.resolve(true); } catch (e) { /* ignore */ }
    }
  }

  function rejectAllPending(error) {
    const entries = Array.from(pending.values());
    pending.clear();
    for (const entry of entries) {
      try { entry.reject(error); } catch (e) { /* ignore */ }
      if (entry.timer) clearTimeout(entry.timer);
    }
  }

  async function startPrimary() {
    const http = await loadDefaultHttpModule();
    if (!http || typeof http.createServer !== 'function') {
      throw new Error('当前环境缺少 Node HTTP 模块，无法启动本地桥接');
    }
    await new Promise((resolve, reject) => {
      let settled = false;
      let server;
      try {
        server = createMinimalWebSocketServer({
          http,
          port,
          host: '127.0.0.1',
          logger,
        });
      } catch (error) {
        reject(error);
        return;
      }
      wss = server;
      server.once('listening', () => {
        settled = true;
        resolve();
      });
      server.once('error', (error) => {
        if (!settled) reject(error);
        else debug('server error', error);
      });
      server.on('connection', (ws) => {
        clients.add(ws);
        client = ws;
        secondaryConnected = false;
        debug('extension connected');
        notifyConnection();
        ws.on('message', (data) => {
          handleMessage(String(data || ''), ws);
        });
        ws.on('close', () => {
          debug('extension disconnected');
          clients.delete(ws);
          if (client === ws) client = pickClient();
        });
        ws.on('error', (error) => {
          debug('client error', error);
        });
      });
    });
    mode = 'primary';
  }

  async function httpJson(method, path, body, timeoutMs = DEFAULT_REQUEST_TIMEOUT_MS) {
    if (typeof fetch !== 'function') {
      throw new Error('当前 Obsidian 版本不支持本地 HTTP 转发');
    }
    const controller = typeof AbortController === 'function' ? new AbortController() : null;
    const timer = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;
    try {
      const response = await fetch(`http://127.0.0.1:${port + 1}${path}`, {
        method,
        headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
        body: body === undefined ? undefined : JSON.stringify(body),
        signal: controller ? controller.signal : undefined,
      });
      const text = await response.text();
      if (!text) return null;
      try {
        return JSON.parse(text);
      } catch (error) {
        throw new Error('桥接返回了无法解析的 JSON');
      }
    } finally {
      if (timer) clearTimeout(timer);
    }
  }

  async function checkSecondaryStatus() {
    try {
      const status = await httpJson('GET', '/status');
      secondaryConnected = !!status?.connected;
      if (secondaryConnected) notifyConnection();
      return secondaryConnected;
    } catch (error) {
      secondaryConnected = false;
      return false;
    }
  }

  async function start() {
    if (mode === 'primary' || mode === 'secondary') return;
    if (!isNodeRuntime()) {
      throw new Error('开源多平台分发仅支持桌面版 Obsidian');
    }
    stopped = false;
    try {
      await startPrimary();
    } catch (error) {
      const code = error && (error.code || error.errno);
      if (code === 'EADDRINUSE') {
        mode = 'secondary';
        debug('port in use, using secondary HTTP bridge');
        await checkSecondaryStatus();
        return;
      }
      throw toReadableError(error);
    }
  }

  async function stop() {
    stopped = true;
    rejectAllPending(new Error('桥接已关闭'));
    connectionWaiters = [];
    secondaryConnected = false;
    for (const socket of clients) {
      try { socket.close(); } catch (e) { /* ignore */ }
    }
    clients.clear();
    if (client) {
      try { client.close(); } catch (e) { /* ignore */ }
      client = null;
    }
    if (wss) {
      const server = wss;
      wss = null;
      await new Promise((resolve) => {
        try { server.close(() => resolve()); } catch (e) { resolve(); }
        setTimeout(resolve, 500);
      });
    }
    mode = 'idle';
  }

  function isConnected() {
    if (mode === 'secondary') return secondaryConnected;
    return !!client && client.readyState === 1;
  }

  async function waitForConnection(timeoutMs = 15000) {
    if (isConnected()) return true;
    if (mode === 'secondary') {
      const deadline = Date.now() + Math.max(1000, Number(timeoutMs) || 15000);
      while (Date.now() < deadline) {
        if (await checkSecondaryStatus()) return true;
        await new Promise((resolve) => setTimeout(resolve, CONNECTION_POLL_MS));
      }
      return false;
    }
    return new Promise((resolve) => {
      const timer = setTimeout(() => {
        connectionWaiters = connectionWaiters.filter((item) => item.resolve !== onResolve);
        resolve(false);
      }, Math.max(1000, Number(timeoutMs) || 15000));
      const onResolve = (value) => {
        clearTimeout(timer);
        resolve(value);
      };
      connectionWaiters.push({ resolve: onResolve });
    });
  }

  function handleMessage(raw, socket) {
    let message;
    try {
      message = JSON.parse(raw);
    } catch (error) {
      debug('bad message', error);
      return;
    }
    // Upstream proprietary extension handshake: not our protocol. Drop the
    // socket so it cannot steal requests from the open WechatSync extension.
    if (message && message.type === 'extension_hello') {
      debug('ignoring legacy extension handshake');
      clients.delete(socket);
      try { socket.close(); } catch (e) { /* ignore */ }
      if (client === socket) client = pickClient();
      return;
    }
    const entry = pending.get(message.id);
    if (!entry) return;
    pending.delete(message.id);
    if (entry.timer) clearTimeout(entry.timer);
    if (message.error) {
      entry.reject(new Error(message.error.message || '扩展返回错误'));
    } else {
      entry.resolve(message.result);
    }
  }

  async function request(method, params = {}, requestOptions = {}) {
    if (mode === 'idle') await start();
    const timeoutMs = Number(requestOptions.timeoutMs) > 0
      ? Number(requestOptions.timeoutMs)
      : DEFAULT_REQUEST_TIMEOUT_MS;

    if (mode === 'secondary') {
      const response = await httpJson('POST', '/request', { method, params });
      if (response && response.error) throw new Error(response.error);
      return response ? response.result : null;
    }

    if (!client || client.readyState !== 1) {
      throw new Error('浏览器扩展未连接：请打开 WechatSync 扩展并开启 MCP 连接');
    }
    const id = createRequestId();
    const payload = { id, method, token, params };
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        pending.delete(id);
        reject(new Error('扩展请求超时：' + method));
      }, timeoutMs);
      pending.set(id, { resolve, reject, timer });
      try {
        client.send(JSON.stringify(payload));
      } catch (error) {
        pending.delete(id);
        clearTimeout(timer);
        reject(toReadableError(error));
      }
    });
  }

  async function uploadImageChunked(imageData, mimeType, platform = 'weibo') {
    const chunkSize = 512 * 1024;
    const threshold = 1024 * 1024;
    if (String(imageData || '').length < threshold) {
      return request('uploadImage', { imageData, mimeType, platform });
    }
    const uploadId = createRequestId();
    const chunks = [];
    for (let i = 0; i < imageData.length; i += chunkSize) {
      chunks.push(imageData.slice(i, i + chunkSize));
    }
    await request('uploadImage:start', {
      uploadId,
      totalChunks: chunks.length,
      mimeType,
      platform,
    });
    for (let i = 0; i < chunks.length; i += 1) {
      await request('uploadImage:chunk', {
        uploadId,
        chunkIndex: i,
        data: chunks[i],
      });
    }
    return request('uploadImage:complete', { uploadId });
  }

  function setToken(value) {
    token = typeof value === 'string' ? value : '';
  }

  function getToken() {
    return token;
  }

  function getStatus() {
    return {
      mode,
      port,
      connected: isConnected(),
      stopped,
    };
  }

  async function listPlatforms(forceRefresh = false) {
    return request('listPlatforms', { forceRefresh: !!forceRefresh });
  }

  async function checkAuth(platform) {
    return request('checkAuth', { platform });
  }

  async function syncArticle({ platforms, title, markdown, content = '', cover = '' }, requestOptions = {}) {
    return request('syncArticle', {
      platforms,
      article: { title, markdown, content, cover },
    }, requestOptions);
  }

  return {
    start,
    stop,
    isConnected,
    waitForConnection,
    request,
    uploadImageChunked,
    listPlatforms,
    checkAuth,
    syncArticle,
    setToken,
    getToken,
    getStatus,
  };
}

export { DEFAULT_PORT, DEFAULT_REQUEST_TIMEOUT_MS };
