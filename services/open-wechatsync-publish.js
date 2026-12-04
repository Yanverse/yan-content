/*
## 核心功能

开源多平台发布：把当前笔记的 Markdown 与本地图片整理成 WechatSync 扩展可消费的文章，
上传本地图片到可用图床，调用扩展的 syncArticle 填进各平台草稿箱。

## 输入

- Obsidian 视图（用于读取 lastResolvedMarkdown / vault）、笔记文件、标题、封面。
- 开源桥接实例与目标平台 ID 列表。

## 输出

- `prepareOpenWechatSyncArticle()`：返回可直接发送的 markdown / cover / warnings。
- `syncArticleToOpenPlatforms()`：返回扩展的同步结果。

## 定位

位于 services/，是开源 WechatSync 的内容适配层；不涉及任何平台 Cookie 或登录态。

## 依赖

`./article-image-assets.js`、`./markdown-utils.js`、`./open-wechatsync-bridge.js`。

## 维护规则

- 图片必须上传后替换为公开 URL；不要把 asset:// 占位符发给扩展。
- 本地图片上传失败时保留原引用并给出 warning，不静默丢图。
- 不修改用户笔记源文件。
*/

import { resolveArticleImages, formatArticleImageWarnings } from './article-image-assets.js';
import { stripMarkdownFrontmatter } from './markdown-utils.js';

// WechatSync 的 uploadImage 只对这几个平台稳定可用；它们的图片 URL 是公开的，
// 其他平台（阿里云/百家号/头条/什么值得买/公众号）的 URL 常带鉴权或防盗链，
// 不能作为跨平台图床。
// 实测：知乎 picx.zhimg.com、微博 sinaimg.cn 返回公网 URL，跨平台可用。
// 掘金返回 p0-xtjj-private.juejin.cn（私有 CDN），简书返回 data URI，
// 人人都是产品经理上传失败，都不能作为跨平台图床。
const IMAGE_HOSTS = ['zhihu', 'weibo'];

export function resolveImageHostCandidates(preferred) {
  const requested = String(preferred || '').trim().toLowerCase();
  return unique([
    IMAGE_HOSTS.includes(requested) ? requested : '',
    ...IMAGE_HOSTS,
  ]);
}

function unique(values) {
  const seen = new Set();
  const result = [];
  for (const value of values) {
    const text = String(value || '').trim();
    if (!text || seen.has(text)) continue;
    seen.add(text);
    result.push(text);
  }
  return result;
}

function stripLeadingTitle(markdown, title) {
  const text = String(markdown || '').replace(/^\uFEFF/, '');
  const lines = text.split(/\r?\n/);
  let index = 0;
  while (index < lines.length && !lines[index].trim()) index += 1;
  if (index >= lines.length) return text;
  const match = lines[index].match(/^#\s+(.+?)\s*#*\s*$/);
  if (!match) return text;
  const heading = match[1].trim();
  const expected = String(title || '').trim();
  if (expected && heading !== expected) return text;
  lines.splice(index, 1);
  return lines.join('\n').replace(/^\n+/, '');
}

async function readNoteMarkdown(view, noteFile, title) {
  let markdown = String(view.lastResolvedMarkdown || '');
  if (!markdown && noteFile && view.app?.vault?.read) {
    markdown = await view.app.vault.read(noteFile);
  }
  markdown = stripMarkdownFrontmatter(markdown);
  return stripLeadingTitle(markdown, title);
}

function replaceAssetRefs(markdown, urlById) {
  let output = String(markdown || '');
  for (const [id, url] of urlById.entries()) {
    output = output.split(`asset://${id}`).join(url);
  }
  return output;
}

async function uploadAssets(bridge, assets, imageHosts) {
  const urlById = new Map();
  const hostById = new Map();
  const warnings = [];
  const hosts = unique(imageHosts);
  let uploaded = 0;
  for (const asset of assets) {
    if (!asset || !asset.base64) continue;
    let lastError = null;
    let success = false;
    const hostErrors = [];
    for (const host of hosts) {
      try {
        const result = await bridge.uploadImageChunked(asset.base64, asset.mimeType || 'image/png', host);
        const url = result && result.url ? String(result.url) : '';
        if (!url) throw new Error('图床没有返回 URL');
        if (!/^https?:\/\//i.test(url)) {
          throw new Error(`图床 ${host} 返回的不是公网 URL`);
        }
        urlById.set(String(asset.id), url);
        hostById.set(String(asset.id), host);
        uploaded += 1;
        success = true;
        break;
      } catch (error) {
        lastError = error;
        hostErrors.push(`${host}: ${error?.message || error}`);
      }
    }
    if (!success) {
      warnings.push(
        `图片上传失败：${asset.filename || asset.id}` +
        `（${hostErrors.join('；') || lastError?.message || '未知错误'}）`
      );
    }
  }
  return { urlById, hostById, warnings, uploaded };
}

async function resolveCoverUrl(bridge, cover, assets, imageHosts) {
  const value = String(cover || '').trim();
  if (!value) return '';
  if (/^(https?:\/\/|data:image\/)/i.test(value)) return value;
  if (value.startsWith('asset://')) {
    const id = value.slice('asset://'.length);
    const asset = (assets || []).find((item) => String(item.id) === id);
    if (!asset || !asset.base64) return '';
    const hosts = unique(imageHosts);
    for (const host of hosts) {
      try {
        const result = await bridge.uploadImageChunked(asset.base64, asset.mimeType || 'image/png', host);
        const url = result && result.url ? String(result.url) : '';
        if (url && /^https?:\/\//i.test(url)) return url;
      } catch (error) {
        /* try next host */
      }
    }
  }
  return '';
}

export async function prepareOpenWechatSyncArticle(view, options = {}) {
  const noteFile = options.noteFile || null;
  const title = String(options.title || '').trim() || '未命名文章';
  const rawMarkdown = await readNoteMarkdown(view, noteFile, title);
  const coverInput = String(options.cover || '').trim();

  const resolved = await resolveArticleImages(rawMarkdown, noteFile, {
    app: view.app,
    cover: coverInput,
  });

  if (resolved.warnings && resolved.warnings.length) {
    const summary = formatArticleImageWarnings(resolved.warnings);
    if (summary) {
      throw new Error(`图片解析失败：${summary}`);
    }
  }

  const imageHosts = resolveImageHostCandidates(options.imageHost);
  const uploadResult = await uploadAssets(options.bridge, resolved.assets || [], imageHosts);
  const assetCount = (resolved.assets || []).filter((asset) => asset && asset.base64).length;
  if (assetCount > 0 && uploadResult.uploaded < assetCount) {
    throw new Error(
      `图片上传失败：${uploadResult.warnings.join('；') || '没有可用图床'}。` +
      '这不是文章图片本身的问题，是 WechatSync 扩展的图床上传接口失败；' +
      '请到设置页点「测试图床」逐个测试，或换一个图床/升级扩展。'
    );
  }

  let markdown = replaceAssetRefs(resolved.markdown, uploadResult.urlById);
  const cover = await resolveCoverUrl(
    options.bridge,
    resolved.cover,
    resolved.assets || [],
    imageHosts
  );

  // 到这里理论上不应再有 asset://；如果还有，宁可中止，也不要发半篇坏图。
  const leftover = markdown.match(/asset:\/\/[A-Za-z0-9_-]+/g) || [];
  if (leftover.length) {
    throw new Error(`还有 ${leftover.length} 张图片没有公开 URL，已中止同步，请检查图床登录态。`);
  }

  const usedHosts = unique(Array.from(uploadResult.hostById.values()));
  return {
    markdown,
    content: '',
    cover,
    warnings: [],
    uploadedCount: uploadResult.uploaded,
    imageHost: usedHosts[0] || imageHosts[0] || '',
    imageHosts: usedHosts,
    assets: resolved.assets || [],
  };
}

export async function syncArticleToOpenPlatforms(view, options = {}) {
  const prepared = await prepareOpenWechatSyncArticle(view, options);
  const response = await options.bridge.syncArticle({
    platforms: options.platforms || [],
    title: String(options.title || '').trim() || '未命名文章',
    markdown: prepared.markdown,
    content: prepared.content,
    cover: prepared.cover,
  });
  const results = Array.isArray(response?.results) ? response.results : [];
  return {
    ...prepared,
    syncId: response?.syncId || '',
    results,
  };
}
