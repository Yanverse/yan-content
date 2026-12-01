import { describe, it, expect, afterEach } from 'vitest';
import { WebSocket } from 'ws';
import { createOpenWechatSyncBridge } from '../services/open-wechatsync-bridge.js';

const PORT = 19527;
const TOKEN = 'test-token';

let bridge = null;
let client = null;

function startFakeExtension(token = TOKEN) {
  return new Promise((resolve, reject) => {
    client = new WebSocket(`ws://localhost:${PORT}`);
    client.on('open', () => resolve(client));
    client.on('error', reject);
    client.on('message', (raw) => {
      const message = JSON.parse(String(raw));
      if (message.token !== token) {
        client.send(JSON.stringify({
          id: message.id,
          error: { code: 401, message: 'Invalid or missing token' },
        }));
        return;
      }
      let result = null;
      if (message.method === 'listPlatforms') {
        result = [
          { id: 'zhihu', name: '知乎', isAuthenticated: true, username: 'tester' },
          { id: 'juejin', name: '掘金', isAuthenticated: false },
        ];
      } else if (message.method === 'syncArticle') {
        result = {
          syncId: 'sync-1',
          results: (message.params.platforms || []).map((platform) => ({
            platform,
            success: platform === 'zhihu',
            draftOnly: true,
            postUrl: platform === 'zhihu' ? 'https://zhuanlan.zhihu.com/p/1' : undefined,
            error: platform === 'zhihu' ? undefined : '未登录',
            timestamp: Date.now(),
          })),
        };
      } else if (message.method === 'uploadImage') {
        result = { url: 'https://img.example.com/1.png', platform: message.params.platform };
      }
      client.send(JSON.stringify({ id: message.id, result }));
    });
  });
}

afterEach(async () => {
  if (client) {
    try { client.close(); } catch (e) { /* ignore */ }
    client = null;
  }
  if (bridge) {
    await bridge.stop();
    bridge = null;
  }
});

describe('open WechatSync bridge', () => {
  it('connects, lists platforms and syncs article', async () => {
    bridge = createOpenWechatSyncBridge({ port: PORT, token: TOKEN, logger: { debug() {} } });
    await bridge.start();
    await startFakeExtension();
    expect(await bridge.waitForConnection(3000)).toBe(true);
    expect(bridge.isConnected()).toBe(true);

    const platforms = await bridge.listPlatforms(true);
    expect(platforms.map((item) => item.id)).toEqual(['zhihu', 'juejin']);

    const response = await bridge.syncArticle({
      platforms: ['zhihu', 'juejin'],
      title: '测试文章',
      markdown: '# 测试\n\n正文',
      cover: '',
    });
    expect(response.syncId).toBe('sync-1');
    expect(response.results).toHaveLength(2);
    expect(response.results[0].success).toBe(true);
  });

  it('uploads small image', async () => {
    bridge = createOpenWechatSyncBridge({ port: PORT, token: TOKEN, logger: { debug() {} } });
    await bridge.start();
    await startFakeExtension();
    await bridge.waitForConnection(3000);
    const result = await bridge.uploadImageChunked('abc', 'image/png', 'zhihu');
    expect(result.url).toContain('img.example.com');
  });

  it('rejects on token mismatch', async () => {
    bridge = createOpenWechatSyncBridge({ port: PORT, token: 'wrong', logger: { debug() {} } });
    await bridge.start();
    await startFakeExtension(TOKEN);
    await bridge.waitForConnection(3000);
    await expect(bridge.listPlatforms(false)).rejects.toThrow('Invalid or missing token');
  });
});

