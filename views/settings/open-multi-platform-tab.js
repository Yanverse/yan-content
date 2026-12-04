/*
## 核心功能

开源多平台设置页：配置 WechatSync 扩展的 MCP Token、端口，查看平台登录态。
替代上游的 Pro / license / 配额引导页。

## 输入

- 设置页实例、容器、Obsidian API。

## 输出

- 保存到 `plugin.settings.openWechatSync` 的配置。
- 连接测试与平台登录态列表。

## 定位

位于 views/settings/，只负责设置 UI；桥接逻辑委托 services/。

## 依赖

`../../services/open-wechatsync-bridge.js`。

## 维护规则

- 不展示任何开发者 Pro 购买、授权、配额文案。
- Token 只存本地 data.json，不上传。
*/

import { getActiveWindowValue } from '../../services/dom-utils.js';
import { getOpenWechatSyncBridge } from '../../services/open-wechatsync-service.js';

const GUIDE_URL = 'https://www.wechatsync.com/#install';

function readSettings(plugin) {
  const value = plugin?.settings?.openWechatSync || {};
  return {
    enabled: value.enabled !== false,
    port: Number(value.port) > 0 ? Number(value.port) : 9527,
    token: typeof value.token === 'string' ? value.token : '',
    imageHost: typeof value.imageHost === 'string' ? value.imageHost : 'zhihu',
  };
}

function saveSettings(tab) {
  const plugin = tab.plugin;
  return typeof plugin.saveSettings === 'function' ? plugin.saveSettings() : Promise.resolve();
}

function openUrl(url) {
  const win = getActiveWindowValue('window');
  if (win && typeof win.open === 'function') win.open(url, '_blank');
}

export function renderOpenMultiPlatformSettingsTab(tab, containerEl) {
  const plugin = tab.plugin;
  const settings = readSettings(plugin);

  containerEl.empty?.();
  const intro = containerEl.createDiv({ cls: 'apple-settings-tab-intro' });
  intro.createEl('h3', { text: '开源多平台分发（WechatSync）' });
  intro.createEl('p', {
    text: '通过开源 WechatSync 浏览器扩展，用你浏览器里已登录的账号把文章填进知乎、小红书、掘金、CSDN、头条等平台草稿箱。不经过任何第三方服务器，不需要开发者 Pro 授权。',
  });

  const actions = containerEl.createDiv();
  actions.setCssStyles({ display: 'flex', gap: '8px', flexWrap: 'wrap', margin: '10px 0' });
  const installBtn = actions.createEl('button', { text: '安装 / 配置扩展', cls: 'mod-cta' });
  installBtn.onclick = () => openUrl(GUIDE_URL);

  const statusEl = containerEl.createDiv({ text: '尚未测试连接。' });
  statusEl.setCssStyles({ margin: '8px 0', fontSize: '13px' });

  const form = containerEl.createDiv();
  form.setCssStyles({ display: 'grid', gap: '10px', maxWidth: '620px' });

  const enabledRow = form.createDiv();
  enabledRow.setCssStyles({ display: 'flex', alignItems: 'center', gap: '8px' });
  const enabled = enabledRow.createEl('input', { type: 'checkbox' });
  enabled.checked = settings.enabled;
  enabledRow.createEl('label', { text: '启用开源多平台分发（替换原多平台入口）' });
  enabled.onchange = async () => {
    plugin.settings.openWechatSync = { ...readSettings(plugin), enabled: enabled.checked };
    await saveSettings(tab);
  };

  const portRow = form.createDiv();
  portRow.setCssStyles({ display: 'grid', gap: '4px' });
  portRow.createEl('label', { text: '本地桥接端口' });
  const portInput = portRow.createEl('input', { type: 'number', placeholder: '9527' });
  portInput.value = String(settings.port);
  portInput.setCssStyles({ width: '140px' });
  portRow.createEl('div', {
    text: '扩展默认连接 ws://localhost:9527。端口被占用时，插件会尝试复用本机已有的 WechatSync 桥接（HTTP 9528）。',
    cls: 'apple-settings-tab-intro-desc',
  });
  portInput.onchange = async () => {
    const port = Number(portInput.value) > 0 ? Number(portInput.value) : 9527;
    plugin.settings.openWechatSync = { ...readSettings(plugin), port };
    await saveSettings(tab);
  };

  const imageHostRow = form.createDiv();
  imageHostRow.setCssStyles({ display: 'grid', gap: '4px' });
  imageHostRow.createEl('label', { text: '图片图床' });
  const imageHostSelect = imageHostRow.createEl('select');
  const imageHostOptions = [
    ['zhihu', '知乎（推荐）'],
    ['weibo', '微博'],
  ];
  for (const [value, label] of imageHostOptions) {
    const option = imageHostSelect.createEl('option', { value, text: label });
    if (value === settings.imageHost) option.selected = true;
  }
  imageHostSelect.setCssStyles({ width: '220px', maxWidth: '100%' });
  imageHostRow.createEl('div', {
    text: '只使用知乎/微博公网图床；掘金返回私有 CDN、简书返回 data URI，阿里云/头条/公众号带鉴权，都不适合跨平台。',
    cls: 'apple-settings-tab-intro-desc',
  });
  imageHostSelect.onchange = async () => {
    plugin.settings.openWechatSync = {
      ...readSettings(plugin),
      imageHost: imageHostSelect.value || 'zhihu',
    };
    await saveSettings(tab);
  };

  const tokenRow = form.createDiv();
  tokenRow.setCssStyles({ display: 'grid', gap: '4px' });
  tokenRow.createEl('label', { text: 'MCP Token' });
  const tokenInput = tokenRow.createEl('input', { type: 'password', placeholder: '从 WechatSync 扩展设置中复制' });
  tokenInput.value = settings.token;
  tokenInput.setCssStyles({ width: '100%', boxSizing: 'border-box' });
  tokenRow.createEl('div', {
    text: '打开浏览器扩展 → 设置 → 开启「MCP 连接」→ 复制 Token。Token 只保存在本地 data.json。',
    cls: 'apple-settings-tab-intro-desc',
  });
  tokenInput.onchange = async () => {
    plugin.settings.openWechatSync = { ...readSettings(plugin), token: tokenInput.value.trim() };
    await saveSettings(tab);
    getOpenWechatSyncBridge(plugin).setToken(tokenInput.value.trim());
  };

  const testBtn = form.createEl('button', { text: '测试连接并读取平台', cls: 'mod-cta' });
  testBtn.setCssStyles({ width: 'fit-content' });
  const hostTestBtn = form.createEl('button', { text: '测试图床（上传一张测试图）' });
  hostTestBtn.setCssStyles({ width: 'fit-content' });
  const platformList = containerEl.createDiv();
  platformList.setCssStyles({ marginTop: '12px', display: 'grid', gap: '6px' });
  const hostTestList = containerEl.createDiv();
  hostTestList.setCssStyles({ marginTop: '8px', display: 'grid', gap: '4px', fontSize: '13px' });

  async function testConnection() {
    testBtn.disabled = true;
    statusEl.setText('正在连接浏览器扩展…');
    platformList.empty?.();
    try {
      // 读取当前输入值，避免用户没失焦就点测试导致用旧 Token。
      plugin.settings.openWechatSync = {
        ...readSettings(plugin),
        port: Number(portInput.value) > 0 ? Number(portInput.value) : 9527,
        token: tokenInput.value.trim(),
        imageHost: imageHostSelect.value || 'zhihu',
      };
      await saveSettings(tab);
      const bridge = getOpenWechatSyncBridge(plugin);
      await bridge.start();
      const connected = await bridge.waitForConnection(12000);
      if (!connected) {
        statusEl.setText('未连接：请确认 WechatSync 扩展已安装、已开启 MCP 连接，且 Token 一致。');
        return;
      }
      const platforms = await bridge.listPlatforms(true);
      statusEl.setText(`已连接，发现 ${platforms.length} 个平台。`);
      for (const platform of platforms) {
        const row = platformList.createDiv();
        row.setCssStyles({
          display: 'flex',
          gap: '8px',
          alignItems: 'center',
          fontSize: '13px',
          padding: '4px 0',
          borderBottom: '1px solid var(--background-modifier-border)',
        });
        row.createSpan({ text: platform.isAuthenticated ? '✅' : '❌' });
        row.createSpan({ text: platform.name || platform.id });
        row.createSpan({ text: platform.isAuthenticated ? (platform.username || '已登录') : '未登录' });
      }
    } catch (error) {
      statusEl.setText('连接失败：' + (error?.message || error));
    } finally {
      testBtn.disabled = false;
    }
  }
  async function testImageHosts() {
    hostTestBtn.disabled = true;
    hostTestList.empty?.();
    try {
      const bridge = getOpenWechatSyncBridge(plugin);
      await bridge.start();
      const connected = await bridge.waitForConnection(12000);
      if (!connected) {
        hostTestList.createDiv({ text: '❌ 浏览器扩展未连接，先完成上面的连接测试。' });
        return;
      }
      const doc = containerEl.ownerDocument || document;
      const canvas = doc.createElement('canvas');
      canvas.width = 240;
      canvas.height = 240;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('无法创建测试图片');
      ctx.fillStyle = '#2F5BFF';
      ctx.fillRect(0, 0, 240, 240);
      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 24px sans-serif';
      ctx.fillText('IMAGE TEST', 28, 128);
      const base64 = canvas.toDataURL('image/png').split(',')[1];
      const hosts = ['zhihu', 'juejin', 'weibo', 'jianshu', 'woshipm'];
      for (const host of hosts) {
        const row = hostTestList.createDiv();
        row.setText(`⏳ ${host} 上传中…`);
        try {
          const result = await bridge.uploadImageChunked(base64, 'image/png', host);
          const url = String(result?.url || '');
          if (!/^https?:\/\//i.test(url)) {
            throw new Error(`返回非公网 URL：${url.slice(0, 80)}`);
          }
          if (/-private\./i.test(url)) {
            throw new Error(`返回私有 CDN，跨平台不可用：${url.slice(0, 80)}`);
          }
          row.setText(`✅ ${host}：${url}`);
          row.setCssStyles({ color: 'var(--text-success)' });
        } catch (error) {
          row.setText(`❌ ${host}：${error?.message || error}`);
          row.setCssStyles({ color: 'var(--text-error)' });
        }
      }
    } catch (error) {
      hostTestList.createDiv({ text: '测试失败：' + (error?.message || error) });
    } finally {
      hostTestBtn.disabled = false;
    }
  }
  testBtn.onclick = testConnection;
  hostTestBtn.onclick = testImageHosts;
}
