/*
## 核心功能

开源多平台桥接的插件级单例：弹窗、设置页共用同一个 WebSocket 服务端，
连接不再随弹窗关闭/页签切换而断开。

## 输入

- 插件实例（读取 openWechatSync.port / token）。

## 输出

- `getOpenWechatSyncBridge(plugin)`：返回并复用单例桥。
- `disposeOpenWechatSyncBridge(plugin)`：插件卸载时关闭。

## 定位

位于 services/，只负责生命周期；协议与发布逻辑在
`open-wechatsync-bridge.js` / `open-wechatsync-publish.js`。

## 维护规则

- 不要在弹窗 onClose 或设置页 hide 时 stop；只有插件卸载才 stop。
- 端口变化时重建桥；Token 变化只更新，不重建。
*/

import { createOpenWechatSyncBridge } from './open-wechatsync-bridge.js';

const registry = new WeakMap();

function readSettings(plugin) {
  const value = plugin?.settings?.openWechatSync || {};
  return {
    enabled: value.enabled !== false,
    port: Number(value.port) > 0 ? Math.floor(Number(value.port)) : 9527,
    token: typeof value.token === 'string' ? value.token : '',
  };
}

export function getOpenWechatSyncBridge(plugin) {
  const settings = readSettings(plugin);
  let entry = registry.get(plugin);
  if (!entry || entry.port !== settings.port) {
    if (entry) {
      try { entry.bridge.stop(); } catch (e) { /* ignore */ }
    }
    entry = {
      port: settings.port,
      bridge: createOpenWechatSyncBridge({
        port: settings.port,
        token: settings.token,
      }),
    };
    registry.set(plugin, entry);
  }
  entry.bridge.setToken(settings.token);
  return entry.bridge;
}

export async function disposeOpenWechatSyncBridge(plugin) {
  const entry = registry.get(plugin);
  if (!entry) return;
  registry.delete(plugin);
  try {
    await entry.bridge.stop();
  } catch (e) {
    /* ignore */
  }
}
