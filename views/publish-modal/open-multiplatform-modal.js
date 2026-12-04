/*
## 核心功能

开源多平台发布弹窗：连接 WechatSync 浏览器扩展，选择平台，把当前文章填进各平台草稿箱。

## 输入

- Obsidian 视图、当前笔记、frontmatter 标题/封面、用户在弹窗中的选择。
- 扩展设置中的 MCP Token（保存在 plugin.settings.openWechatSync）。

## 输出

- 平台登录态列表、同步进度、各平台草稿结果与链接。

## 定位

位于 views/publish-modal/，只负责 UI 与交互；平台调用委托
`services/open-wechatsync-bridge.js` 与 `services/open-wechatsync-publish.js`。

## 依赖

`../apple-style-view-shared.js`、`../../services/open-wechatsync-bridge.js`、
`../../services/open-wechatsync-publish.js`。

## 维护规则

- 不接入开发者 Pro / license / 配额校验；这里只走开源 WechatSync。
- 不读写平台 Cookie；登录态完全在浏览器扩展里。
- 同步默认只填草稿，最终发布由用户在各平台确认。
*/

import {
  createObsidianModal,
  isMobileClient,
  Notice,
  getActiveWindowValue,
} from '../apple-style-view-shared.js';
import { getOpenWechatSyncBridge } from '../../services/open-wechatsync-service.js';
import { syncArticleToOpenPlatforms } from '../../services/open-wechatsync-publish.js';

const EXTENSION_GUIDE_URL = 'https://www.wechatsync.com/#install';
const EXTENSION_GITHUB_URL = 'https://github.com/wechatsync/Wechatsync';

function getOpenSettings(plugin) {
  const settings = plugin?.settings?.openWechatSync || {};
  return {
    enabled: settings.enabled !== false,
    port: Number(settings.port) > 0 ? Number(settings.port) : 9527,
    token: typeof settings.token === 'string' ? settings.token : '',
    selectedPlatforms: Array.isArray(settings.selectedPlatforms) ? settings.selectedPlatforms : [],
    imageHost: typeof settings.imageHost === 'string' ? settings.imageHost : 'zhihu',
  };
}

function openExternal(view, url) {
  try {
    if (view && typeof view.openExternalUrl === 'function') {
      view.openExternalUrl(url);
      return;
    }
    const win = getActiveWindowValue('window');
    if (win && typeof win.open === 'function') win.open(url, '_blank');
  } catch (error) {
    new Notice('打开链接失败：' + (error?.message || error));
  }
}

function statusCopy(connected, mode) {
  if (connected) return mode === 'secondary' ? '已连接（复用本机已有桥接）' : '已连接';
  return '未连接';
}

function renderState(container, text, tone = 'muted') {
  container.empty?.();
  const row = container.createDiv({ cls: 'wechat-multiplatform-state' });
  row.createDiv({ cls: 'wechat-multiplatform-state-title', text });
  if (tone === 'error') row.addClass?.('is-error');
  return row;
}

export async function showOpenMultiPlatformModal(view, options = {}) {
  if (!view.currentHtml) {
    new Notice(view.getMissingRenderNotice?.() || '当前文章还没有渲染结果');
    return;
  }

  const modal = options.modal || createObsidianModal(view.app);
  const shouldOpenModal = !options.modal;
  const mobileSync = isMobileClient(view.app);
  const settings = getOpenSettings(view.plugin);
  view.preparePublishModalShell(modal, { mode: 'multi', mobileSync });

  const { wechatTab, feishuTab, multiPlatformTab } = view.createPublishModeTabs(modal, 'multi');
  if (wechatTab) wechatTab.onclick = () => view.showSyncModal({ modal });
  if (feishuTab) feishuTab.onclick = () => view.showFeishuSyncModal({ modal });
  if (multiPlatformTab) multiPlatformTab.addClass?.('is-active');

  // 全局滚动：只固定三个页签，下面整块内容一起滚。
  modal.contentEl.setCssStyles({
    maxHeight: '82vh',
    overflowY: 'auto',
    overscrollBehavior: 'contain',
    paddingBottom: '12px',
  });
  const tabsEl = modal.contentEl.querySelector('.wechat-publish-mode-tabs');
  if (tabsEl && typeof tabsEl.setCssStyles === 'function') {
    tabsEl.setCssStyles({
      position: 'sticky',
      top: '0',
      zIndex: '3',
      background: 'var(--background-primary)',
      paddingTop: '4px',
      paddingBottom: '6px',
    });
  }

  const intro = modal.contentEl.createDiv({ cls: 'wechat-multiplatform-intro' });
  intro.createDiv({
    cls: 'wechat-multiplatform-intro-text',
    text: '开源多平台分发：用你浏览器里已登录的账号，把文章填进各平台草稿箱。发布前仍由你在平台确认。',
  });
  const linkRow = intro.createDiv({ cls: 'wechat-multiplatform-intro-links' });
  const installBtn = linkRow.createEl('button', { text: '安装/配置 WechatSync 扩展', cls: 'mod-cta' });
  installBtn.onclick = () => openExternal(view, EXTENSION_GUIDE_URL);
  const githubBtn = linkRow.createEl('button', { text: '开源仓库' });
  githubBtn.onclick = () => openExternal(view, EXTENSION_GITHUB_URL);
  linkRow.setCssStyles({ display: 'flex', gap: '8px', flexWrap: 'wrap', marginTop: '8px' });

  const statusPanel = modal.contentEl.createDiv({ cls: 'wechat-multiplatform-connection-panel' });
  statusPanel.setCssStyles({
    border: '1px solid var(--background-modifier-border)',
    borderRadius: '10px',
    padding: '12px',
    margin: '10px 0',
    display: 'grid',
    gap: '10px',
  });
  const statusLine = statusPanel.createDiv({ cls: 'wechat-multiplatform-connection-line' });
  statusLine.setCssStyles({ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' });
  const statusText = statusLine.createSpan({ text: '正在连接浏览器扩展…' });
  statusText.setCssStyles({ fontWeight: '600' });
  const retryBtn = statusLine.createEl('button', { text: '重新连接' });
  const tokenInput = statusPanel.createEl('input', {
    type: 'password',
    placeholder: '粘贴 WechatSync 扩展里「MCP 连接」的 Token',
  });
  tokenInput.value = settings.token;
  tokenInput.setCssStyles({ width: '100%', boxSizing: 'border-box' });
  const tokenHint = statusPanel.createDiv({
    cls: 'wechat-multiplatform-intro-text',
    text: '打开浏览器里的 WechatSync 扩展 → 设置 → 开启「MCP 连接」→ 复制 Token 粘贴到这里。扩展默认连接 ws://localhost:9527。',
  });
  tokenHint.setCssStyles({ fontSize: '12px', opacity: '0.8', lineHeight: '1.5' });
  const tokenRow = statusPanel.createDiv();
  tokenRow.setCssStyles({ display: 'flex', gap: '8px', flexWrap: 'wrap' });
  const saveTokenBtn = tokenRow.createEl('button', { text: '保存 Token 并连接', cls: 'mod-cta' });

  const platformSection = modal.contentEl.createDiv({ cls: 'wechat-multiplatform-platform-section' });
  const platformHeader = platformSection.createDiv();
  platformHeader.setCssStyles({
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: '8px',
    margin: '8px 0',
  });
  platformHeader.createEl('h4', { text: '选择平台' });
  const platformActions = platformHeader.createDiv();
  platformActions.setCssStyles({ display: 'flex', gap: '6px' });
  const selectAllBtn = platformActions.createEl('button', { text: '全选' });
  const clearBtn = platformActions.createEl('button', { text: '清空' });
  const wechatHint = platformSection.createDiv({
    cls: 'wechat-multiplatform-intro-text',
    text: '微信公众号：建议用右侧「复制」或「微信草稿箱」保留插件主题排版；从多平台发送会使用平台默认排版。',
  });
  wechatHint.setCssStyles({ fontSize: '12px', opacity: '0.75', margin: '4px 0 2px' });

  const listEl = platformSection.createDiv({ cls: 'wechat-multiplatform-list' });
  // 平台列表用响应式网格：按最长平台名计算最小列宽，一行 3~4 个。
  listEl.setCssStyles({
    display: 'grid',
    gap: '8px',
    paddingRight: '2px',
  });

  const metaSection = modal.contentEl.createDiv({ cls: 'wechat-multiplatform-meta-section' });
  metaSection.setCssStyles({ display: 'grid', gap: '8px', marginTop: '10px' });
  const activeFile = view.getPublishContextFile?.() || null;
  const publishMeta = view.getFrontmatterPublishMeta?.(activeFile) || {};
  const cachedState = activeFile ? view.articleStates?.get(activeFile.path) : null;
  const initialTitle = cachedState?.title || publishMeta?.title || activeFile?.basename || '';
  const titleLabel = metaSection.createEl('label', { text: '文章标题' });
  const titleInput = metaSection.createEl('input', { type: 'text', placeholder: '默认使用 frontmatter title 或文件名' });
  titleInput.value = initialTitle;
  titleInput.setCssStyles({ width: '100%', boxSizing: 'border-box' });
  const metaHint = metaSection.createDiv({
    cls: 'wechat-multiplatform-intro-text',
    text: publishMeta?.coverSrc ? '已检测到封面，将随文章一起发送。' : '未检测到封面；平台会使用正文首图或默认封面。',
  });
  metaHint.setCssStyles({ fontSize: '12px', opacity: '0.8' });

  const imageHostRow = metaSection.createDiv();
  imageHostRow.setCssStyles({ display: 'grid', gap: '4px' });
  imageHostRow.createEl('label', { text: '图片图床（先上传到这里，再分发给各平台）' });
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
  imageHostRow.createDiv({
    cls: 'wechat-multiplatform-intro-text',
    text: '只使用知乎/微博公网图床；掘金返回私有 CDN、简书返回 data URI，都不能跨平台。',
  }).setCssStyles({ fontSize: '12px', opacity: '0.8' });
  imageHostSelect.onchange = () => {
    persistSettings();
  };

  const footer = modal.contentEl.createDiv({ cls: 'wechat-multiplatform-footer' });
  footer.setCssStyles({
    display: 'flex',
    gap: '10px',
    alignItems: 'center',
    marginTop: '14px',
    flexWrap: 'wrap',
    padding: '10px 0',
  });
  const syncBtn = footer.createEl('button', { text: '同步到草稿箱', cls: 'mod-cta' });
  const progressText = footer.createSpan({ text: '' });
  progressText.setCssStyles({ fontSize: '12px', opacity: '0.85' });

  const resultSection = modal.contentEl.createDiv({ cls: 'wechat-multiplatform-result-section' });
  resultSection.setCssStyles({ marginTop: '12px', display: 'grid', gap: '6px' });

  const bridge = options.bridge || getOpenWechatSyncBridge(view.plugin);
  const selected = new Set(settings.selectedPlatforms.map(String));
  let platforms = [];
  let connected = false;
  let busy = false;

  function setStatus(text, tone = 'muted') {
    statusText.setText(text);
    statusText.setCssStyles({
      color: tone === 'error'
        ? 'var(--text-error)'
        : tone === 'ok'
          ? 'var(--text-success)'
          : 'var(--text-normal)',
    });
  }

  function persistSettings() {
    const current = getOpenSettings(view.plugin);
    view.plugin.settings.openWechatSync = {
      ...current,
      port: settings.port,
      token: tokenInput.value.trim(),
      selectedPlatforms: Array.from(selected),
      imageHost: imageHostSelect.value || 'zhihu',
    };
    if (typeof view.plugin.saveSettings === 'function') {
      view.plugin.saveSettings().catch(() => {});
    }
  }

  function updateSyncState() {
    const ready = connected && selected.size > 0 && !busy;
    syncBtn.disabled = !ready;
    syncBtn.toggleClass?.('apple-btn-disabled', !ready);
  }

  function renderPlatforms() {
    listEl.empty?.();
    if (!platforms.length) {
      renderState(listEl, connected ? '扩展没有返回平台列表，请确认已登录至少一个平台。' : '浏览器扩展未连接。');
      return;
    }
    const sorted = platforms.slice().sort((a, b) => {
      const authDelta = Number(!!b.isAuthenticated) - Number(!!a.isAuthenticated);
      if (authDelta !== 0) return authDelta;
      return String(a.name || a.id).localeCompare(String(b.name || b.id), 'zh-Hans-CN');
    });

    // 按最长平台名计算最小列宽：短名一行 4 个，长名（如“人人都是产品经理”）一行 3 个。
    const longestName = sorted.reduce(
      (longest, item) => {
        const value = String(item.name || item.id || '');
        return value.length > longest.length ? value : longest;
      },
      ''
    );
    const probe = listEl.createSpan({ text: longestName || '平台' });
    probe.setCssStyles({
      position: 'absolute',
      visibility: 'hidden',
      whiteSpace: 'nowrap',
      fontSize: '13px',
      pointerEvents: 'none',
    });
    const measured = Number(probe.offsetWidth) || (longestName.length * 13);
    probe.remove();
    const columnWidth = Math.max(150, Math.min(230, Math.ceil(measured) + 82));
    const availableWidth = Number(listEl.clientWidth) || 620;
    const columns = Math.max(1, Math.min(4, Math.round((availableWidth + 8) / (columnWidth + 8))));
    listEl.setCssStyles({ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` });

    for (const platform of sorted) {
      const id = String(platform.id || '');
      const name = String(platform.name || id);
      const isSelected = selected.has(id);
      const row = listEl.createDiv({ cls: 'wechat-multiplatform-platform' });
      row.setCssStyles({
        display: 'flex',
        alignItems: 'center',
        gap: '6px',
        padding: '7px 9px',
        border: '1px solid var(--background-modifier-border)',
        borderRadius: '8px',
        minWidth: '0',
        cursor: busy ? 'default' : 'pointer',
        background: isSelected ? 'var(--background-modifier-hover)' : 'transparent',
      });
      if (platform.username) {
        row.setAttribute?.('title', `${name} · ${platform.username}`);
      }

      const checkbox = row.createEl('input', { type: 'checkbox' });
      checkbox.value = id;
      checkbox.checked = isSelected;
      checkbox.disabled = busy;
      checkbox.setCssStyles({ flex: '0 0 auto' });
      checkbox.onclick = (event) => event.stopPropagation();

      const label = row.createEl('label', { cls: 'wechat-multiplatform-platform-label' });
      label.setCssStyles({
        display: 'flex',
        alignItems: 'center',
        gap: '6px',
        flex: '1',
        minWidth: '0',
        cursor: 'pointer',
      });
      if (platform.icon && /^https?:\/\//i.test(platform.icon)) {
        const icon = label.createEl('img', { attr: { src: platform.icon, alt: '' } });
        icon.setCssStyles({ width: '16px', height: '16px', objectFit: 'contain', flex: '0 0 auto' });
      }
      const nameEl = label.createSpan({ text: name, cls: 'wechat-multiplatform-platform-name' });
      nameEl.setCssStyles({
        whiteSpace: 'nowrap',
        overflow: 'hidden',
        textOverflow: 'ellipsis',
        minWidth: '0',
      });

      const status = row.createSpan({
        cls: 'wechat-multiplatform-platform-status',
        text: platform.isAuthenticated ? '已登录' : '未登录',
      });
      status.setCssStyles({
        fontSize: '11px',
        flex: '0 0 auto',
        color: platform.isAuthenticated ? 'var(--text-success)' : 'var(--text-error)',
      });

      const setChecked = (next) => {
        if (busy) return;
        checkbox.checked = next;
        if (next) selected.add(id);
        else selected.delete(id);
        row.setCssStyles({
          background: next ? 'var(--background-modifier-hover)' : 'transparent',
        });
        persistSettings();
        updateSyncState();
      };
      checkbox.onchange = () => setChecked(checkbox.checked);
      row.onclick = (event) => {
        if (event.target === checkbox) return;
        if (event.target?.closest?.('input')) return;
        setChecked(!checkbox.checked);
      };
    }
  }

  async function connect(forceRefresh = false) {
    setStatus('正在连接浏览器扩展…');
    try {
      await bridge.start();
      const ok = await bridge.waitForConnection(12000);
      connected = !!ok;
      if (!connected) {
        setStatus('未连接：请安装/打开 WechatSync 扩展，并在扩展设置里开启「MCP 连接」', 'error');
        renderPlatforms();
        updateSyncState();
        return;
      }
      if (!tokenInput.value.trim()) {
        setStatus('扩展已连接，但还没有填写 MCP Token；请粘贴 Token 后点「保存 Token 并连接」', 'error');
        renderPlatforms();
        updateSyncState();
        return;
      }
      setStatus('已连接，正在读取平台登录态…', 'ok');
      platforms = await bridge.listPlatforms(forceRefresh);
      setStatus(`已连接 · ${platforms.length} 个平台（桥接常驻，关闭弹窗不会断开）`, 'ok');
      renderPlatforms();
      updateSyncState();
    } catch (error) {
      connected = false;
      setStatus(`连接失败：${error?.message || error}`, 'error');
      renderPlatforms();
      updateSyncState();
    }
  }

  function renderResults(result) {
    resultSection.empty?.();
    const results = Array.isArray(result?.results) ? result.results : [];
    if (result?.warnings?.length) {
      for (const warning of result.warnings) {
        const warn = resultSection.createDiv({ text: `⚠ ${warning}` });
        warn.setCssStyles({ color: 'var(--text-warning)', fontSize: '12px' });
      }
    }
    if (!results.length) {
      const empty = resultSection.createDiv({ text: '扩展没有返回同步结果，请在扩展历史记录中查看。' });
      empty.setCssStyles({ fontSize: '12px', opacity: '0.8' });
      return;
    }
    for (const item of results) {
      const row = resultSection.createDiv();
      row.setCssStyles({
        display: 'flex',
        gap: '8px',
        alignItems: 'center',
        flexWrap: 'wrap',
        fontSize: '13px',
      });
      row.createSpan({ text: item.success ? '✅' : '❌' });
      row.createSpan({ text: String(item.platform || '') });
      if (item.draftOnly) row.createSpan({ text: '（草稿）' });
      if (item.error) row.createSpan({ text: String(item.error), cls: 'mod-warning' });
      const url = String(item.postUrl || item.url || item.draftUrl || '').trim();
      if (url) {
        const openBtn = row.createEl('button', { text: '打开' });
        openBtn.onclick = () => openExternal(view, url);
      }
    }
  }

  selectAllBtn.onclick = () => {
    for (const platform of platforms) selected.add(String(platform.id));
    renderPlatforms();
    persistSettings();
    updateSyncState();
  };
  clearBtn.onclick = () => {
    selected.clear();
    renderPlatforms();
    persistSettings();
    updateSyncState();
  };
  retryBtn.onclick = () => connect(true);
  saveTokenBtn.onclick = async () => {
    const token = tokenInput.value.trim();
    bridge.setToken(token);
    persistSettings();
    await connect(true);
  };

  syncBtn.onclick = async () => {
    if (busy) return;
    if (!connected) {
      new Notice('浏览器扩展未连接，请先连接。');
      return;
    }
    if (!selected.size) {
      new Notice('请至少选择一个平台。');
      return;
    }
    busy = true;
    updateSyncState();
    progressText.setText('正在整理图片并发送…');
    resultSection.empty?.();
    try {
      const title = titleInput.value.trim() || initialTitle || '未命名文章';
      const cover = publishMeta?.cover || publishMeta?.coverSrc || '';
      const noteFile = activeFile;
      const result = await syncArticleToOpenPlatforms(view, {
        bridge,
        platforms: Array.from(selected),
        title,
        cover,
        noteFile,
        imageHost: imageHostSelect.value || 'zhihu',
      });
      progressText.setText('同步完成，请到各平台草稿箱确认。');
      renderResults(result);
      persistSettings();
    } catch (error) {
      progressText.setText('');
      const message = error?.message || String(error);
      renderResults({ warnings: [`同步失败：${message}`], results: [] });
      new Notice(`同步失败：${message}`, 10000);
    } finally {
      busy = false;
      updateSyncState();
    }
  };

  if (shouldOpenModal) modal.open();
  connect(false);
}
