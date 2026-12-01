# Yan-Content

An Obsidian plugin that turns Markdown into publish-ready content: WeChat articles, Feishu docs, multi-platform drafts and image cards.

Based on the MIT-licensed [obsidian-wechat-converter](https://github.com/DavidLam-oss/obsidian-wechat-converter) by DavidLam. The rendering engine is kept; branding, licensing and the multi-platform bridge are reworked.

## Features

- WeChat: themes, syntax highlighting, LaTeX, Mermaid, image upload, draft API.
- Feishu: cloud doc sync, block updates, media upload.
- Multi-platform: local WebSocket bridge to the open-source WechatSync browser extension; drafts only, publishing stays manual.
- Image cards: multi-page export in 3:4 / 3:5 / 9:16.
- Local-only credentials, no telemetry, no remote config.

## Requirements

- Obsidian 1.4.0+ (desktop).
- WechatSync browser extension for multi-platform drafts.
- WeChat AppID/AppSecret + IP whitelist for direct draft sync.
- A Feishu custom app for Feishu sync.

## Install

Download `main.js`, `manifest.json` and `styles.css` from [Releases](https://github.com/Yanverse/yan-content/releases), place them in `<vault>/.obsidian/plugins/yan-content/`, then enable the plugin in Obsidian.

Build from source:

```bash
npm install
npm run build
```

## Migration from wechat-converter

Quit Obsidian, install this plugin into `.obsidian/plugins/yan-content`, copy the old `data.json` into the new folder, then reopen Obsidian.

## Privacy

- The bridge listens on `127.0.0.1` only.
- Credentials stay in the local `data.json`.
- No analytics, telemetry or remote configuration.

## License

MIT. See [LICENSE](LICENSE), [NOTICE](NOTICE) and [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md).
