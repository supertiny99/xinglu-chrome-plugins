import { browser, type Browser } from 'wxt/browser';

export type PlatformKey = 'douyin' | 'weixin' | 'bilibili' | 'xiaohongshu';

export interface PlatformFlags {
  douyin: boolean;
  weixin: boolean;
  bilibili: boolean;
  xiaohongshu: boolean;
}

export interface ExtensionConfig {
  dayOffset: number;
  defaultTime: string;
  platforms: PlatformFlags;
  showToast: boolean;
  debugMode: boolean;
}

export const DEFAULT_CONFIG: ExtensionConfig = {
  dayOffset: 1,
  defaultTime: '18:00',
  platforms: {
    douyin: true,
    weixin: true,
    bilibili: true,
    xiaohongshu: true
  },
  showToast: true,
  debugMode: false
};

export async function loadConfig(): Promise<ExtensionConfig> {
  const raw = (await browser.storage.sync.get(DEFAULT_CONFIG)) as Partial<ExtensionConfig>;
  return {
    dayOffset: Number(raw.dayOffset ?? DEFAULT_CONFIG.dayOffset) || 1,
    defaultTime: raw.defaultTime || DEFAULT_CONFIG.defaultTime,
    platforms: {
      ...DEFAULT_CONFIG.platforms,
      ...(raw.platforms || {})
    },
    showToast: Boolean(raw.showToast ?? DEFAULT_CONFIG.showToast),
    debugMode: Boolean(raw.debugMode ?? DEFAULT_CONFIG.debugMode)
  };
}

export async function saveConfig(config: ExtensionConfig): Promise<void> {
  await browser.storage.sync.set(config);
}

export function watchConfig(callback: (config: ExtensionConfig) => void): () => void {
  const listener = (
    changes: Record<string, Browser.storage.StorageChange>,
    areaName: string
  ) => {
    if (areaName !== 'sync') return;
    if (Object.keys(changes).length > 0) {
      void loadConfig().then(callback);
    }
  };
  browser.storage.onChanged.addListener(listener);
  return () => browser.storage.onChanged.removeListener(listener);
}
