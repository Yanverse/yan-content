# Yan-Content

English | [简体中文](README.zh-CN.md)

Turn Markdown notes into publish-ready content: WeChat articles, Feishu documents, multi-platform drafts and multi-page image cards.

Built on the open-source [obsidian-wechat-converter](https://github.com/DavidLam-oss/obsidian-wechat-converter) and extended with multi-platform drafting, image cards and a local bridge.

## Features

- **WeChat**: long-form layout, themes and colors, syntax highlighting, LaTeX, Mermaid diagrams, image upload, draft API, comment and source-link options.
- **Feishu**: cloud document sync, block updates, image and attachment upload, optional double-link mode.
- **Multi-platform drafts**: local WebSocket bridge to the open-source [WechatSync](https://www.wechatsync.com/#install) browser extension; supports Zhihu, Juejin, CSDN, Weibo, Bilibili, Xiaohongshu, Toutiao and more. Drafts only; final publishing stays manual.
- **Image cards**: multi-page export in 3:4, 3:5 and 9:16, with cover, page numbers and watermark.
- **AI layout**: optional custom model providers for layout and cover suggestions.
- **Safety**: local settings snapshots (`data.json.bak`) and guards against accidental credential clearing.

## Multi-platform publishing: what you need

Multi-platform drafts are **not** a cloud service. They use the browser you are already logged into, plus a local bridge started by this plugin.

1. Install the open-source [WechatSync](https://www.wechatsync.com/#install) extension in Chrome or Edge.
2. Open the extension settings, turn on **MCP connection**, and copy the token.
3. In Obsidian: **Settings → Yan-Content → Multi-platform**, keep port `9527`, paste the token, and click **Test connection**.
4. Keep the browser open and the extension connected while syncing. The plugin listens on `127.0.0.1:9527`; if the browser or the extension is closed, multi-platform drafts are unavailable.
5. The plugin only fills drafts. Publishing on each platform is still a manual click.

### One-click setup (Windows)

Download `setup-bridge.bat` from the [latest release](https://github.com/Yanverse/yan-content/releases/latest) (or `scripts/setup-bridge.bat` in this repo) and double-click it. The script detects your vault, closes Obsidian when you confirm, asks for the MCP token, writes the bridge settings, enables the plugin and starts Obsidian again.

## Requirements

- Obsidian 1.4.0 or later, desktop only (the bridge uses Node APIs).
- The [WechatSync](https://www.wechatsync.com/#install) browser extension for multi-platform drafts.
- A WeChat Official Account AppID/AppSecret with the current public IP whitelisted for direct draft sync.
- A Feishu custom app with the required permissions for Feishu sync.

## Installation

### Manual

1. Download `main.js`, `manifest.json` and `styles.css` from [Releases](https://github.com/Yanverse/yan-content/releases).
2. Put them in `<vault>/.obsidian/plugins/yan-content/`.
3. Restart Obsidian and enable **Yan-Content** under Settings → Community plugins.

### From source

```bash
git clone https://github.com/Yanverse/yan-content.git
cd yan-content
npm install
npm run build
```

Copy the generated `main.js`, `manifest.json` and `styles.css` into the plugin folder.

### Migrating from wechat-converter

1. Quit Obsidian.
2. Back up `.obsidian/plugins/wechat-converter`.
3. Install this plugin into `.obsidian/plugins/yan-content`.
4. Copy the old `data.json` into the new folder to keep themes, accounts and bridge token.
5. Reopen Obsidian and enable the plugin.

## Configuration

### WeChat

Settings → Yan-Content → WeChat: add an account (AppID/AppSecret), then whitelist the current public IP in the WeChat console.

### Feishu

Settings → Yan-Content → Feishu: fill in the custom app's App ID, App Secret and target folder token.

### Multi-platform bridge

1. Install the open-source WechatSync extension in Chrome or Edge.
2. Open the extension settings, enable **MCP connection**, and copy the token.
3. In Obsidian: Settings → Yan-Content → Multi-platform, keep port `9527`, paste the token.
4. Click **Test connection** and confirm the platform list appears.

> If another publishing extension occupies port 9527, disable it first.

## Data and privacy

- The bridge listens on `127.0.0.1` only.
- Credentials are stored in the local `data.json` and never sent to a self-hosted server.
- No telemetry, no remote configuration, no auto-update.
- Multi-platform drafts use the sessions already logged in inside your browser; platform passwords are never stored.

## Troubleshooting

**"Browser extension not connected"**
Make sure the extension is installed, MCP is enabled, and the token matches the plugin settings. Check that port 9527 is free.

**Port 9527 in use**
Disable other publishing extensions or change the port in both the plugin and the extension.

**WeChat reports the IP is not whitelisted**
Add the current public IP in the WeChat console (Basic configuration → IP whitelist). If you use a proxy, whitelist the proxy's egress IP.

**Feishu sync fails**
Check the app permissions, folder token and document owner ID.

## Development

```bash
npm install
npm run build     # production build
npm test          # unit tests
npm run lint      # lint
```

Layout:

- `input.js`: plugin entry and lifecycle
- `views/`: converter, publish modal, settings
- `services/`: rendering, sync, bridge, card export
- `tests/`: Vitest regression tests
- `scripts/`: build and release helpers

## 中文说明

多平台发布不是云端服务：需要先在 Chrome 或 Edge 安装开源 WechatSync 扩展，开启「MCP 连接」并把 Token 填入插件设置；插件会在本机启动 `127.0.0.1:9527` 的桥接服务，同步草稿时浏览器必须保持打开、扩展保持连接。插件只负责填草稿，最终发布由你在各平台手动确认。完整中文文档见 [README.zh-CN.md](README.zh-CN.md)。

## License

MIT. See [LICENSE](LICENSE), [NOTICE](NOTICE) and [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md).

## Version

Current version `1.0.4`. See [Releases](https://github.com/Yanverse/yan-content/releases) for changes.
