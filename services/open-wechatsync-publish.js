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

const IMAGE_HOST_FALLBACKS = ['weibo', 'zhihu', 'juejin'];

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

async function uploadAssets(bridge, assets, platformCandidates) {
  const urlById = new Map();
  const warnings = [];
  const hosts = unique(platformCandidates);
  let uploaded = 0;
  for (const asset of assets) {
    if (!asset || !asset.base64) continue;
    let lastError = null;
    let success = false;
    for (const host of hosts) {
      try {
        const result = await bridge.uploadImageChunked(asset.base64, asset.mimeType || 'image/png', host);
        const url = result && result.url ? String(result.url) : '';
        if (!url) throw new Error('图床没有返回 URL');
        urlById.set(String(asset.id), url);
        uploaded += 1;
        success = true;
        break;
      } catch (error) {
        lastError = error;
      }
    }
    if (!success) {
      warnings.push(`图片上传失败：${asset.filename || asset.id}（${lastError?.message || '未知错误'}）`);
    }
  }
  return { urlById, warnings, uploaded };
}

async function resolveCoverUrl(bridge, cover, assets, platformCandidates) {
  const value = String(cover || '').trim();
  if (!value) return '';
  if (/^(https?:\/\/|data:image\/)/i.test(value)) return value;
  if (value.startsWith('asset://')) {
    const id = value.slice('asset://'.length);
    const asset = (assets || []).find((item) => String(item.id) === id);
    if (!asset || !asset.base64) return '';
    const hosts = unique(platformCandidates);
    for (const host of hosts) {
      try {
        const result = await bridge.uploadImageChunked(asset.base64, asset.mimeType || 'image/png', host);
        if (result && result.url) return String(result.url);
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

  const warnings = [];
  if (resolved.warnings && resolved.warnings.length) {
    const summary = formatArticleImageWarnings(resolved.warnings);
    if (summary) warnings.push(summary);
  }

  const platformCandidates = unique([
    ...(options.platforms || []),
    ...IMAGE_HOST_FALLBACKS,
  ]);
  const uploadResult = await uploadAssets(options.bridge, resolved.assets || [], platformCandidates);
  warnings.push(...uploadResult.warnings);

  let markdown = replaceAssetRefs(resolved.markdown, uploadResult.urlById);
  const cover = await resolveCoverUrl(
    options.bridge,
    resolved.cover,
    resolved.assets || [],
    platformCandidates
  );

  // 兜底：仍有 asset:// 说明图片没上传成功，替换为图注文本，避免扩展把占位符当正文。
  const leftover = markdown.match(/asset:\/\/[A-Za-z0-9_-]+/g) || [];
  if (leftover.length) {
    warnings.push(`有 ${leftover.length} 张图片未能上传，已从正文移除，请检查登录态后重试`);
    markdown = markdown.replace(/!\[([^\]]*)\]\(asset:\/\/[A-Za-z0-9_-]+\)/g, (_m, alt) => alt ? `（${alt}）` : '');
    markdown = markdown.replace(/asset:\/\/[A-Za-z0-9_-]+/g, '');
  }

  return {
    markdown,
    content: '',
    cover,
    warnings,
    uploadedCount: uploadResult.uploaded,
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
