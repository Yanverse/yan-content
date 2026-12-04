# 插件商店提交说明

> 状态：已通过自动审核并发布。目录页面：https://community.obsidian.md/plugins/yan-content

本文件用于向 Obsidian 社区插件目录提交「内容分发助手（Yan-Content）」时使用。

## 一、商店展示信息

| 字段 | 值 |
| --- | --- |
| id | `yan-content` |
| name | Yan-Content |
| 中文名 | 内容分发助手（用于 README 与界面标题；商店 name 仅允许 Basic Latin） |
| version | 1.0.4 |
| minAppVersion | 1.4.0 |
| author | Yanverse |
| authorUrl | https://github.com/Yanverse |
| repo | Yanverse/yan-content |
| isDesktopOnly | true（多平台桥接依赖桌面端 Node 环境） |

## 二、简介文案

**一句话（manifest description）**

> Convert Markdown into WeChat, Feishu and multi-platform drafts, with image card export and a local browser bridge.

**商店长描述（可直接放 README 开头）**

内容分发助手把 Obsidian 里的 Markdown 变成能直接发布的内容：公众号长文与草稿箱、飞书云文档、知乎/掘金/CSDN/微博/B 站/小红书等平台草稿，以及适合小红书和朋友圈的多页图文卡片。排版、代码高亮、公式、Mermaid 图表在插件内完成；多平台发布通过本地回环桥接调用浏览器里已登录的会话，只填草稿，发布动作留给人。

## 三、提交前检查

- [x] `manifest.json` 字段完整：id、name、version、minAppVersion、description、author、authorUrl、isDesktopOnly。
- [x] `versions.json` 包含 `1.0.4: 1.4.0`。
- [x] 仓库根目录有 `README.md`、`LICENSE`、`NOTICE`、`THIRD-PARTY-NOTICES.md`。
- [x] Release 附件包含 `main.js`、`manifest.json`、`styles.css`（README 说明的安装方式与附件一致）。
- [x] 无遥测、无远程配置、无自动更新。
- [x] 不包含 `data.json`、Token、AppSecret 等本地凭据。
- [x] 插件名称不含 "Obsidian"。
- [x] 端口只监听 `127.0.0.1`。

## 四、提交流程（2026 现行）

> `obsidianmd/obsidian-releases` 已关闭 PR 提交，社区目录改为 Web 提交流程。

1. 仓库已公开：`Yanverse/yan-content`。
2. 确认 `manifest.json` 的 `version` 与 GitHub Release 的 tag 一致（当前 `1.0.0`，**tag 不带 v**）。
3. 打开 [community.obsidian.md](https://community.obsidian.md)，用 Obsidian 账号登录。
4. 在个人资料里关联 GitHub 账号，用于验证仓库归属。
5. 添加插件，填写仓库地址 `Yanverse/yan-content`，提交。
6. 目录会自动审核并给出问题清单；按提示改代码、递增版本、发布新 Release。
7. 审核通过后点 Publish，插件即可在 Obsidian 内直接安装。

参考：[Submit your plugin](https://docs.obsidian.md/Plugins/Releasing/Submit+your+plugin)。

## 五、审核风险提示

- **名称**：商店要求 Basic Latin，已用 `Yan-Content`；中文名「内容分发助手」保留在 README 与界面标题。
- **浏览器扩展依赖**：需在 README 与 PR 描述里写清「多平台发布依赖 WechatSync 扩展，不安装时插件其余功能正常」。
- **桌面端限制**：桥接依赖 Node，移动端不可用；`isDesktopOnly` 已设为 `true`。
- **本地端口**：审核会关注监听范围，README 已说明仅 `127.0.0.1`。
- **GPL 边界**：仅通过协议调用 WechatSync，未复制其代码；NOTICE 已说明。

## 六、建议素材

- 商店封面：1280×720，展示「长文排版 / 图文卡片 / 多平台分发」三块。
- 截图 3–5 张：转换器主界面、卡片导出、多平台弹窗、设置页。
- 演示 GIF：Markdown 到公众号预览的 10 秒录屏。
