/*
## 核心功能

实现插件设置页中的“关于”配置界面能力，包含插件名片、配置快照恢复、开源致谢与作者信息。

## 输入

接收 AppleStyleSettingTab 实例、DOM 容器元素与插件上下文。

## 输出

输出 `renderAboutSettingsTab`，用于在关于 Tab 中渲染图文界面。

## 定位

位于 views/settings/，负责设置 UI 层。

## 依赖

关键依赖：`../apple-style-view-shared.js`。
## 维护规则

- 修改逻辑后同步更新本文件说明书。
- 遵循无 emoji 规范，统一采用 Obsidian 原生 Lucide 图标。
- 版本号动态读取 manifest.json，严禁硬编码。
*/

/* eslint-disable @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-member-access, @typescript-eslint/no-unsafe-call -- reason: JS file handles dynamic Obsidian app and plugin manifest structures without strict typescript annotations */

import {
  GITHUB_REPOSITORY_URL,
  OBSIDIAN_PUBLISHER_GUIDE_URL,
  attachIcon,
} from '../apple-style-view-shared.js';

const DOCS_URL = 'https://github.com/Yanverse/yan-content#readme';
const ISSUES_URL = 'https://github.com/Yanverse/yan-content/issues';
const UPSTREAM_URL = 'https://github.com/DavidLam-oss/obsidian-wechat-converter';

/**
 * 安全打开外部链接
 * @param {AppleStylePluginLike | undefined} plugin
 * @param {string} url
 */
function openUrl(plugin, url) {
  if (typeof plugin?.openExternalUrl === 'function') {
    plugin.openExternalUrl(url);
    return;
  }
  if (typeof window !== 'undefined' && typeof window.open === 'function') {
    window.open(url, '_blank');
  }
}

/**
 * 渲染“关于”设置页
 * @param {AppleStyleSettingTabContract} tabInstance
 * @param {HTMLElement} containerEl
 */
export function renderAboutSettingsTab(tabInstance, containerEl) {
  containerEl.empty();

  const manifest = /** @type {PluginManifestLike | undefined} */ (tabInstance.plugin?.manifest);
  const version = manifest?.version || '1.0.0';

  // 1. 插件名片区 (About Header - 极简原生排版，层级分明，不抢视觉焦点)
  const headerEl = containerEl.createDiv({ cls: 'apple-settings-about-header' });

  const titleRow = headerEl.createDiv({ cls: 'apple-settings-about-title-row' });
  titleRow.createEl('span', {
    text: '内容分发助手',
    cls: 'apple-settings-about-title',
  });
  titleRow.createSpan({
    text: `v${version}`,
    cls: 'apple-settings-about-version-badge',
  });

  headerEl.createEl('div', {
    text: '把 Markdown 排成公众号、飞书与多平台草稿，保留内容，交出发布。',
    cls: 'apple-settings-about-tagline',
  });

  const linksContainer = headerEl.createDiv({ cls: 'apple-settings-about-links' });

  const linkItems = [
    { label: '检查更新', icon: 'refresh-cw', url: 'obsidian://show-plugin?id=yan-content' },
    { label: 'GitHub 仓库', icon: 'star', url: GITHUB_REPOSITORY_URL },
    { label: '使用文档', icon: 'book-open', url: DOCS_URL },
    { label: '问题反馈', icon: 'message-square', url: ISSUES_URL },
    { label: '浏览器扩展', icon: 'external-link', url: OBSIDIAN_PUBLISHER_GUIDE_URL },
  ];

  linkItems.forEach(({ label, icon, url }, idx) => {
    if (idx > 0) {
      linksContainer.createSpan({ text: '·', cls: 'apple-settings-about-link-sep' });
    }
    const link = linksContainer.createEl('a', { cls: 'apple-settings-about-link' });
    const iconSpan = link.createSpan({ cls: 'apple-settings-about-link-icon' });
    attachIcon(iconSpan, icon);
    link.createSpan({ text: label });
    link.onclick = (e) => {
      e.preventDefault();
      openUrl(tabInstance.plugin, url);
    };
  });

  // 2. 配置安全与灾备恢复 (Disaster Recovery)
  const backupSection = containerEl.createDiv({ cls: 'apple-settings-about-section' });
  const backupHeader = backupSection.createDiv({ cls: 'apple-settings-about-section-header' });
  const backupIcon = backupHeader.createSpan({ cls: 'apple-settings-about-section-icon' });
  attachIcon(backupIcon, 'shield-check');
  backupHeader.createSpan({ text: '配置安全与受控快照' });

  const backupCard = backupSection.createDiv({ cls: 'apple-settings-backup-card' });
  backupCard.createEl('p', {
    text: '插件在每次保存配置实质变更前会自动生成受控快照 (data.json.bak)，并受实体级防清空凭据守卫保护。如遇意外或多端同步冲突，可一键从快照恢复配置。',
  });
  const restoreBtn = backupCard.createEl('button', {
    text: '从 .bak 快照恢复配置',
    cls: 'mod-cta',
  });
  restoreBtn.onclick = async () => {
    if (typeof tabInstance.plugin.restoreFromBackup === 'function') {
      await tabInstance.plugin.restoreFromBackup();
    }
  };

  // 3. 开源与致谢
  const creditSection = containerEl.createDiv({ cls: 'apple-settings-about-section' });

  const creditHeader = creditSection.createDiv({ cls: 'apple-settings-about-section-header' });
  const creditIcon = creditHeader.createSpan({ cls: 'apple-settings-about-section-icon' });
  attachIcon(creditIcon, 'heart');
  creditHeader.createSpan({ text: '开源与致谢' });

  const creditCard = creditSection.createDiv({ cls: 'apple-settings-author-card' });
  creditCard.createEl('p', {
    text: '本项目基于林小卫（DavidLam）开源的 obsidian-wechat-converter 改造，遵循 MIT 协议。原始创意、排版引擎与大量工程实现来自上游项目，在此致谢。',
  });
  const upstreamLink = creditCard.createEl('a', { text: '查看上游项目' });
  upstreamLink.onclick = (e) => {
    e.preventDefault();
    openUrl(tabInstance.plugin, UPSTREAM_URL);
  };
}

/* eslint-enable @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-member-access, @typescript-eslint/no-unsafe-call -- reason: resume typed linting after the dynamic Obsidian settings UI boundary */
