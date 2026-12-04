import { describe, it, expect, beforeEach, vi } from 'vitest';
import {
  makeView,
  installModalCapture,
} from './helpers/multi-platform-modal-fixtures.js';
import { showOpenMultiPlatformModal } from '../views/publish-modal/open-multiplatform-modal.js';
import { resolveImageHostCandidates } from '../services/open-wechatsync-publish.js';

function makeBridge() {
  return {
    start: vi.fn(async () => {}),
    stop: vi.fn(async () => {}),
    isConnected: vi.fn(() => true),
    waitForConnection: vi.fn(async () => true),
    listPlatforms: vi.fn(async () => [
      { id: 'zhihu', name: '知乎', isAuthenticated: true, username: 'tester' },
      { id: 'juejin', name: '掘金', isAuthenticated: false },
    ]),
    setToken: vi.fn(),
    syncArticle: vi.fn(async ({ platforms }) => ({
      syncId: 'sync-1',
      results: platforms.map((platform) => ({
        platform,
        success: true,
        draftOnly: true,
        postUrl: 'https://example.com/' + platform,
        timestamp: Date.now(),
      })),
    })),
  };
}

describe('open multi-platform image hosts', () => {
  it('puts zhihu first and never uses aliyun as image host', () => {
    expect(resolveImageHostCandidates('zhihu')[0]).toBe('zhihu');
    expect(resolveImageHostCandidates('weibo')[0]).toBe('weibo');
    expect(resolveImageHostCandidates('aliyun')).not.toContain('aliyun');
    expect(resolveImageHostCandidates('aliyun')).toEqual(
      expect.arrayContaining(['zhihu', 'weibo'])
    );
    expect(resolveImageHostCandidates('aliyun')).not.toContain('juejin');
  });
});

describe('open multi-platform modal', () => {
  let modalCapture;

  beforeEach(() => {
    modalCapture = installModalCapture();
  });

  it('renders open platform list and syncs drafts', async () => {
    const view = makeView();
    view.plugin.settings.openWechatSync = {
      enabled: true,
      port: 19527,
      token: 'test-token',
      selectedPlatforms: ['zhihu'],
    };
    const bridge = makeBridge();
    await showOpenMultiPlatformModal(view, { bridge });
    const modal = modalCapture.getLastModal();

    await vi.waitFor(() => {
      expect(modal.contentEl.textContent).toContain('知乎');
    });
    expect(modal.contentEl.textContent).toContain('开源多平台分发');

    const buttons = Array.from(modal.contentEl.querySelectorAll('button'));
    const syncBtn = buttons.find((button) => button.textContent.includes('同步到草稿箱'));
    expect(syncBtn).toBeTruthy();
    await syncBtn.onclick();

    await vi.waitFor(() => {
      expect(bridge.syncArticle).toHaveBeenCalledWith(expect.objectContaining({
        platforms: expect.arrayContaining(['zhihu']),
      }));
    });
    expect(modal.contentEl.textContent).toContain('知乎');
    expect(bridge.stop).not.toHaveBeenCalled();
  });
});
