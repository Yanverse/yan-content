# 插件商店提交说明

本文件用于向 Obsidian 社区插件目录提交「内容分发助手（Yan-Content）」时使用。

## 一、商店展示信息

| 字段 | 值 |
| --- | --- |
| id | `yan-content` |
| name | 内容分发助手（Yan-Content） |
| version | 1.0.0 |
| minAppVersion | 1.4.0 |
| author | Yanverse |
| authorUrl | https://github.com/Yanverse/yan-content |
| repo | Yanverse/yan-content |
| isDesktopOnly | false（多平台桥接仅桌面端可用） |

## 二、简介文案

**一句话（manifest description）**

> 把 Markdown 一键排版为公众号、飞书与多平台草稿，支持图文卡片导出与浏览器桥接。

**商店长描述（可直接放 README 开头）**

内容分发助手把 Obsidian 里的 Markdown 变成能直接发布的内容：公众号长文与草稿箱、飞书云文档、知乎/掘金/CSDN/微博/B 站/小红书等平台草稿，以及适合小红书和朋友圈的多页图文卡片。排版、代码高亮、公式、Mermaid 图表在插件内完成；多平台发布通过本地回环桥接调用浏览器里已登录的会话，只填草稿，发布动作留给人。

## 三、提交前检查

- [x] `manifest.json` 字段完整：id、name、version、minAppVersion、description、author、authorUrl、isDesktopOnly。
- [x] `versions.json` 包含 `1.0.0: 1.4.0`。
- [x] 仓库根目录有 `README.md`、`LICENSE`、`NOTICE`、`THIRD-PARTY-NOTICES.md`。
- [x] Release 附件包含 `main.js`、`manifest.json`、`styles.css`（README 说明的安装方式与附件一致）。
- [x] 无遥测、无远程配置、无自动更新。
- [x] 不包含 `data.json`、Token、AppSecret 等本地凭据。
- [x] 插件名称不含 "Obsidian"。
- [x] 端口只监听 `127.0.0.1`。

## 四、提交流程

1. 把仓库从私有转为公开（商店要求公开仓库）。
2. 打 tag `1.0.0`，创建 GitHub Release，上传 `main.js`、`manifest.json`、`styles.css` 和压缩包。
3. Fork `obsidianmd/obsidian-releases`。
4. 在 `community-plugins.json` 末尾加入：

```json
{
  "id": "yan-content",
  "name": "内容分发助手（Yan-Content）",
  "author": "Yanverse",
  "description": "把 Markdown 一键排版为公众号、飞书与多平台草稿，支持图文卡片导出与浏览器桥接。",
  "repo": "Yanverse/yan-content"
}
```

5. 向 `obsidianmd/obsidian-releases` 提交 PR，说明插件用途、依赖的浏览器扩展与桌面端限制。
6. 按审核意见修改；审核通过后插件会出现在社区插件列表。

## 五、审核风险提示

- **中文名称**：商店允许非英文名称，但审核可能要求描述清晰；如被要求，可改成 `Yan-Content` 作为 name，中文放 description。
- **浏览器扩展依赖**：需在 README 与 PR 描述里写清「多平台发布依赖 WechatSync 扩展，不安装时插件其余功能正常」。
- **桌面端限制**：桥接依赖 Node，移动端不可用；如审核要求，可把 `isDesktopOnly` 改为 `true`。
- **本地端口**：审核会关注监听范围，README 已说明仅 `127.0.0.1`。
- **GPL 边界**：仅通过协议调用 WechatSync，未复制其代码；NOTICE 已说明。

## 六、建议素材

- 商店封面：1280×720，展示「长文排版 / 图文卡片 / 多平台分发」三块。
- 截图 3–5 张：转换器主界面、卡片导出、多平台弹窗、设置页。
- 演示 GIF：Markdown 到公众号预览的 10 秒录屏。
