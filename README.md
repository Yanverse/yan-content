# Yan-Content

Convert Markdown notes into publish-ready content: WeChat articles, Feishu documents, multi-platform drafts and multi-page image cards.

- WeChat: long-form layout, rich-text copy, draft API.
- Feishu: cloud document sync with image upload.
- Multi-platform drafts: local WebSocket bridge (`127.0.0.1:9527`) to the open-source [WechatSync](https://www.wechatsync.com/#install) browser extension. Drafts only; final publishing stays manual.
- Image cards: 3:4 / 3:5 / 9:16, pagination, cover and page numbers.
- Desktop only. Credentials stay in the local vault. No telemetry, no remote config, no auto-update.

Install: download `main.js`, `manifest.json` and `styles.css` from [Releases](https://github.com/Yanverse/yan-content/releases), put them in `<vault>/.obsidian/plugins/yan-content/`, then enable the plugin in Obsidian. Multi-platform drafts require the WechatSync extension and an MCP token.

Built on the open-source [obsidian-wechat-converter](https://github.com/DavidLam-oss/obsidian-wechat-converter), extended with multi-platform drafting, image cards and a local bridge. MIT licensed.

---

# 内容分发助手（Yan-Content）

把 Obsidian 里的 Markdown，一次性排成能直接用的内容：公众号长文、飞书文档、多平台草稿、图文卡片。

插件基于开源项目 [obsidian-wechat-converter](https://github.com/DavidLam-oss/obsidian-wechat-converter) 进行功能扩展：保留公众号排版与导出能力，增加多平台草稿分发、图文卡片与本地桥接。

## 三种工作模式

| 模式 | 适用场景 | 产出 |
| --- | --- | --- |
| 长文排版 | 公众号长文、深度文章、教程 | 富文本预览、复制到公众号、直连草稿箱 |
| 图文卡片 | 小红书、朋友圈、知识卡片 | 多页高清图片，3:4 / 3:5 / 9:16 |
| 多平台分发 | 团队知识库、全网内容矩阵 | 通过本地桥接把草稿同步到各平台 |

## 功能

- **公众号**：主题与配色、代码块高亮、LaTeX 公式、Mermaid 图表、图片上传、草稿箱直连、留言与原文链接设置。
- **飞书**：云文档同步、块级更新、图片与附件上传、双链模式。
- **多平台**：与开源 WechatSync 浏览器扩展通过本地 WebSocket 桥接通信，支持知乎、掘金、CSDN、微博、B 站、小红书、头条等平台草稿；默认只填草稿，发布动作留给人工确认。
- **卡片导出**：多页分页、封面、页码、水印、主题包、AI 配图（可选）。
- **AI 编排**：接入自定义模型服务，生成版式与配图方案（可选）。
- **配置安全**：保存前生成 `.bak` 快照，凭据被清空时拦截写入。

## 系统要求

- Obsidian 1.4.0 及以上，桌面版（多平台桥接依赖 Node 运行环境）。
- 多平台分发需要安装开源 [WechatSync](https://www.wechatsync.com/#install) 浏览器扩展，并在扩展里开启 MCP 连接。
- 公众号直连需要公众号 AppID / AppSecret，并在微信后台配置 IP 白名单。
- 飞书同步需要自建应用与相应权限。

## 安装

### 手动安装

1. 从 [Releases](https://github.com/Yanverse/yan-content/releases) 下载最新压缩包，或直接下载 `main.js`、`manifest.json`、`styles.css`。
2. 放入 `<你的库>/.obsidian/plugins/yan-content/`。
3. 重启 Obsidian，在「设置 → 第三方插件」中启用「内容分发助手（Yan-Content）」。

### 从源码构建

```bash
git clone https://github.com/Yanverse/yan-content.git
cd yan-content
npm install
npm run build
```

构建产物为 `main.js`、`manifest.json`、`styles.css`，复制到插件目录即可。

### 从旧版迁移

旧插件 id 为 `wechat-converter`。迁移时：

1. 退出 Obsidian；
2. 备份旧目录 `.obsidian/plugins/wechat-converter`；
3. 安装新插件到 `.obsidian/plugins/yan-content`；
4. 把旧目录的 `data.json` 复制到新目录（主题、公众号账号、桥接 Token 会保留）；
5. 重新打开 Obsidian，确认插件已启用。

## 首次配置

### 公众号

设置 → 内容分发助手 → 公众号：添加账号（AppID / AppSecret），在微信后台把当前公网 IP 加入白名单。

### 飞书

设置 → 内容分发助手 → 飞书：填写自建应用的 App ID、App Secret、目标文件夹 Token。

### 多平台桥接

1. 在 Chrome / Edge 安装开源 WechatSync 扩展；
2. 打开扩展设置，启用「MCP 连接」，复制 Token；
3. Obsidian → 设置 → 内容分发助手 → 多平台发布：确认端口 `9527`、粘贴 Token；
4. 点「测试连接并读取平台」，看到已登录/未登录列表即连通。

> 若本机同时安装了其他会占用 9527 端口的发布扩展，请先停用，否则会抢占桥接端口。

## 数据与隐私

- 桥接服务只监听 `127.0.0.1`，不对局域网或公网开放。
- 公众号、飞书凭据只保存在本地 `data.json`，不会上传到任何自建服务器。
- 插件不含统计、遥测或远程配置拉取。
- 多平台发布使用浏览器里已登录的会话，不保存平台密码。

## 常见问题

**提示「浏览器扩展未连接」**
确认扩展已安装并启用 MCP，Token 与插件设置一致；端口未被其他程序占用。

**端口 9527 被占用**
关闭其他发布类扩展或改插件端口（扩展侧需同步修改服务地址）。

**公众号报 IP 不在白名单**
在微信后台「基本配置 → IP 白名单」加入当前公网 IP；使用代理时加入代理出口 IP。

**飞书同步失败**
检查应用权限、文件夹 Token 与文档所有者 ID 是否正确。

## 开发

```bash
npm install
npm run build     # 生产构建
npm test          # 单元测试
npm run lint      # 代码检查
```

目录概览：

- `input.js`：插件入口与生命周期
- `views/`：转换器、发布弹窗、设置页
- `services/`：排版、同步、桥接、卡片导出等能力
- `tests/`：Vitest 回归测试
- `scripts/`：构建与发布辅助脚本

## 许可

本项目遵循 MIT，见 [LICENSE](LICENSE)。

## 版本

当前版本 `1.0.0`。变更记录见 [Releases](https://github.com/Yanverse/yan-content/releases)。
