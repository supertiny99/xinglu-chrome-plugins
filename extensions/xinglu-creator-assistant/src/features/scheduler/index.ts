import {
  DEFAULT_CONFIG,
  loadConfig,
  watchConfig,
  type ExtensionConfig
} from '../../shared/config';
import { bilibiliAdapter } from './adapters/bilibili';
import { douyinAdapter } from './adapters/douyin';
import { weixinAdapter } from './adapters/weixin';
import { xiaohongshuAdapter } from './adapters/xiaohongshu';
import type { AdapterTargetBase, SchedulerAdapter } from './types';
import { computeTargetDateTime, log, showToast, sleep } from './utils';

const ADAPTERS: SchedulerAdapter<any>[] = [
  douyinAdapter,
  weixinAdapter,
  bilibiliAdapter,
  xiaohongshuAdapter
];

export function initSchedulerFeature(): () => void {
  const adapter = ADAPTERS.find((a) => {
    try {
      return a.match();
    } catch {
      return false;
    }
  });

  if (!adapter) return () => {};

  let currentConfig: ExtensionConfig = { ...DEFAULT_CONFIG };
  let lastVisibleAnchor: HTMLElement | null = null;
  let isApplying = false;
  let checkTimer: number | null = null;
  let pollTimer: number | null = null;
  let observer: MutationObserver | null = null;
  let stopWatchConfig: (() => void) | null = null;
  let disposed = false;

  function isPlatformEnabled(): boolean {
    return Boolean(currentConfig.platforms[adapter!.key]);
  }

  async function checkAndApply(): Promise<void> {
    if (disposed || isApplying || !isPlatformEnabled()) return;

    const target = adapter!.findTarget() as AdapterTargetBase | null;
    const anchor = target?.anchor ?? null;

    if (!target || !anchor) {
      if (lastVisibleAnchor) {
        log(currentConfig.debugMode, `${adapter!.name}定时控件已关闭，重置状态`);
      }
      lastVisibleAnchor = null;
      return;
    }

    if (anchor === lastVisibleAnchor) {
      return;
    }

    isApplying = true;
    try {
      await sleep(220);
      if (disposed) return;

      const latestTarget = adapter!.findTarget() as AdapterTargetBase | null;
      const latestAnchor = latestTarget?.anchor ?? null;
      if (!latestTarget || !latestAnchor) {
        return;
      }

      const dt = computeTargetDateTime(currentConfig.dayOffset, currentConfig.defaultTime);
      const ok = await adapter!.apply(latestTarget, dt, currentConfig);

      lastVisibleAnchor = latestAnchor;

      if (ok) {
        log(currentConfig.debugMode, `${adapter!.name}自动填充成功:`, dt.fullStr);
        if (currentConfig.showToast) {
          showToast(`已自动设为 ${dt.fullStr}`);
        }
      } else {
        log(
          currentConfig.debugMode,
          `${adapter!.name}自动填充未能确认生效，请检查平台选择器是否改版`,
          latestTarget
        );
      }
    } catch (err) {
      log(currentConfig.debugMode, `${adapter!.name}填充异常:`, err);
    } finally {
      isApplying = false;
    }
  }

  function scheduleCheck(): void {
    if (disposed || checkTimer !== null) return;
    checkTimer = window.setTimeout(() => {
      checkTimer = null;
      void checkAndApply();
    }, 280);
  }

  function start(): void {
    if (disposed) return;
    void loadConfig().then((cfg) => {
      if (disposed) return;
      currentConfig = cfg;
      log(currentConfig.debugMode, `已加载平台适配器: ${adapter!.name}`, currentConfig);

      observer = new MutationObserver(() => {
        scheduleCheck();
      });

      observer.observe(document.body, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ['style', 'class', 'hidden']
      });

      scheduleCheck();

      pollTimer = window.setInterval(() => {
        if (!document.hidden) {
          void checkAndApply();
        }
      }, 600);
    });

    stopWatchConfig = watchConfig((nextCfg) => {
      currentConfig = nextCfg;
      log(currentConfig.debugMode, '配置已更新:', currentConfig);
    });
  }

  if (document.body) {
    start();
  } else {
    window.addEventListener('DOMContentLoaded', start, { once: true });
  }

  return () => {
    disposed = true;
    if (checkTimer !== null) window.clearTimeout(checkTimer);
    if (pollTimer !== null) window.clearInterval(pollTimer);
    if (observer) observer.disconnect();
    if (stopWatchConfig) stopWatchConfig();
  };
}
