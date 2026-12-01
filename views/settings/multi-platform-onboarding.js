/*
## 核心功能

实现设置页中的“浏览器配套同步服务”引导卡片：安装开源 WechatSync 扩展、填入连接令牌、测试连接。

## 输入

接收设置页实例、DOM 容器与插件上下文。

## 输出

输出 `renderMultiPlatformOnboardingGuide`。

## 定位

位于 views/settings/，属于设置 UI 层。

## 依赖

关键依赖：无外部服务；仅使用 Obsidian DOM API。

## 维护规则

- 修改逻辑后同步更新本文件说明书。
- 不在此文件放促销、授权或付费相关内容。
*/

const REPOSITORY_README_URL = 'https://github.com/Yanverse/yan-content#readme';

/**
 * @typedef {{ createDiv: Function, createEl: Function, createSpan: Function }} OnboardingElement
 */

/**
 * 渲染浏览器插件安装与配置引导
 * @param {unknown} tab
 * @param {OnboardingElement} containerEl
 * @param {{ isPublishingEnabled?: boolean, openExternalUrl: (tab: unknown, url: string) => void }} options
 */
export function renderMultiPlatformOnboardingGuide(tab, containerEl, options) {
  const { isPublishingEnabled, openExternalUrl } = options;

  const guide = containerEl.createDiv({ cls: 'wechat-multiplatform-onboarding' });

  guide.createEl('div', {
    cls: 'wechat-multiplatform-onboarding-title',
    text: '连接浏览器插件并完成配置',
  });

  guide.createEl('p', {
    text: isPublishingEnabled
      ? '桥接服务已开启。安装开源 WechatSync 扩展，在扩展里开启 MCP 连接并把 Token 填入下方，即可把草稿同步到各平台。'
      : '安装开源 WechatSync 扩展，在扩展里开启 MCP 连接并把 Token 填入下方，即可把草稿同步到各平台；发布动作仍由你在平台侧确认。',
  });

  const guideActions = guide.createDiv({ cls: 'wechat-multiplatform-onboarding-actions' });

  const installGuideBtn = guideActions.createEl('button', { text: '安装浏览器插件', cls: 'mod-cta' });
  installGuideBtn.onclick = () => openExternalUrl(tab, 'https://www.wechatsync.com/#install');

  const bridgeGuideBtn = guideActions.createEl('button', { text: '查看配置步骤' });
  bridgeGuideBtn.onclick = () => openExternalUrl(tab, REPOSITORY_README_URL);
}
