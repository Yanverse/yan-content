import { describe, it, expect, vi } from 'vitest';
import { applyExtensions } from './helpers/obsidian-dom.js';
import { renderOpenMultiPlatformSettingsTab } from '../views/settings/open-multi-platform-tab.js';

describe('open multi-platform settings tab', () => {
  it('renders image host selector', () => {
    const container = applyExtensions(document.createElement('div'));
    const plugin = {
      settings: {
        openWechatSync: {
          enabled: true,
          port: 9527,
          token: 'test-token',
          imageHost: 'zhihu',
          selectedPlatforms: [],
        },
      },
      saveSettings: vi.fn(async () => {}),
    };
    renderOpenMultiPlatformSettingsTab({ plugin }, container);
    expect(container.textContent).toContain('图片图床');
    const select = container.querySelector('select');
    expect(select).toBeTruthy();
    expect(Array.from(select.options).map((option) => option.value)).toContain('zhihu');
  });
});
