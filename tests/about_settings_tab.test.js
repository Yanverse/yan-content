/*
## 核心功能

覆盖设置页“关于”Tab 的 Vitest 测试用例。

## 输入

接收 mock 的 DOM 容器、Plugin 与 SettingTab 实例。

## 输出

输出自动化断言结果，保护关于页结构、版本号动态读取与开源致谢不回归。

## 定位

位于 tests/，是设置界面的回归测试。

## 依赖

关键依赖：Vitest、`views/settings/about-tab.js`。

## 维护规则

- 修改逻辑后同步更新本文件说明书。
*/

import { describe, it, expect, vi } from 'vitest';
import { renderAboutSettingsTab } from '../views/settings/about-tab.js';

describe('Settings - About Tab', () => {
  it('renders about tab with dynamic version, brand title and credit section', () => {
    const container = document.createElement('div');

    const enhanceElement = (el) => {
      el.empty = () => { el.innerHTML = ''; };
      el.createDiv = (opts = {}) => {
        const div = document.createElement('div');
        if (opts.cls) div.className = opts.cls;
        if (opts.text) div.textContent = opts.text;
        el.appendChild(div);
        return enhanceElement(div);
      };
      el.createEl = (tag, opts = {}) => {
        const child = document.createElement(tag);
        if (opts.cls) child.className = opts.cls;
        if (opts.text) child.textContent = opts.text;
        el.appendChild(child);
        return enhanceElement(child);
      };
      el.createSpan = (opts = {}) => {
        const span = document.createElement('span');
        if (opts.cls) span.className = opts.cls;
        if (opts.text) span.textContent = opts.text;
        el.appendChild(span);
        return enhanceElement(span);
      };
      return el;
    };

    const containerEl = enhanceElement(container);

    const mockTabInstance = {
      app: {
        vault: {
          configDir: '.config/obsidian',
          adapter: {
            getResourcePath: vi.fn((p) => `app://local/${p}`),
          },
        },
      },
      plugin: {
        manifest: {
          id: 'yan-content',
          version: '1.0.0',
        },
        openExternalUrl: vi.fn(),
      },
    };

    renderAboutSettingsTab(mockTabInstance, containerEl);

    const titleEl = containerEl.querySelector('.apple-settings-about-title');
    expect(titleEl).not.toBeNull();
    expect(titleEl?.textContent).toBe('内容分发助手');

    const badgeEl = containerEl.querySelector('.apple-settings-about-version-badge');
    expect(badgeEl?.textContent).toBe('v1.0.0');

    const actionLinks = containerEl.querySelectorAll('.apple-settings-about-link');
    expect(actionLinks.length).toBe(5);

    const backupCard = containerEl.querySelector('.apple-settings-backup-card');
    expect(backupCard).not.toBeNull();
    expect(backupCard?.textContent).toContain('受控快照');

    const credit = containerEl.textContent;
    expect(credit).toContain('开源与致谢');
    expect(credit).toContain('功能扩展');
    expect(credit).toContain('向开发者致敬');

    expect(containerEl.querySelectorAll('.apple-settings-sponsor-card').length).toBe(0);
    expect(containerEl.querySelectorAll('.apple-settings-community-card').length).toBe(0);
  });
});
