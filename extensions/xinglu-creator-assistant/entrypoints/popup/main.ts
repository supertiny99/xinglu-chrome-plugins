import { loadConfig, saveConfig, type ExtensionConfig } from '../../src/shared/config';

const els = {
  dayOffset: document.getElementById('dayOffset') as HTMLSelectElement,
  defaultTime: document.getElementById('defaultTime') as HTMLInputElement,
  previewText: document.getElementById('previewText') as HTMLElement,
  douyin: document.getElementById('platform-douyin') as HTMLInputElement,
  weixin: document.getElementById('platform-weixin') as HTMLInputElement,
  bilibili: document.getElementById('platform-bilibili') as HTMLInputElement,
  xiaohongshu: document.getElementById('platform-xiaohongshu') as HTMLInputElement,
  showToast: document.getElementById('showToast') as HTMLInputElement,
  debugMode: document.getElementById('debugMode') as HTMLInputElement,
  saveBtn: document.getElementById('saveBtn') as HTMLButtonElement,
  statusMsg: document.getElementById('statusMsg') as HTMLElement
};

function formatPreview(dayOffset: number, timeStr: string): string {
  const target = new Date();
  target.setDate(target.getDate() + (Number(dayOffset) || 1));
  const pad = (n: number) => String(n).padStart(2, '0');
  const y = target.getFullYear();
  const m = pad(target.getMonth() + 1);
  const d = pad(target.getDate());
  return `${y}-${m}-${d} ${timeStr || '18:00'}`;
}

function updatePreview(): void {
  els.previewText.textContent = formatPreview(Number(els.dayOffset.value), els.defaultTime.value);
}

async function init(): Promise<void> {
  const cfg = await loadConfig();
  els.dayOffset.value = String(cfg.dayOffset);
  els.defaultTime.value = cfg.defaultTime;
  els.douyin.checked = cfg.platforms.douyin;
  els.weixin.checked = cfg.platforms.weixin;
  els.bilibili.checked = cfg.platforms.bilibili;
  els.xiaohongshu.checked = cfg.platforms.xiaohongshu;
  els.showToast.checked = cfg.showToast;
  els.debugMode.checked = cfg.debugMode;
  updatePreview();
}

async function handleSave(): Promise<void> {
  const config: ExtensionConfig = {
    dayOffset: Number(els.dayOffset.value) || 1,
    defaultTime: els.defaultTime.value || '18:00',
    platforms: {
      douyin: els.douyin.checked,
      weixin: els.weixin.checked,
      bilibili: els.bilibili.checked,
      xiaohongshu: els.xiaohongshu.checked
    },
    showToast: els.showToast.checked,
    debugMode: els.debugMode.checked
  };

  await saveConfig(config);
  els.statusMsg.textContent = '设置已保存，重新开启定时发布即生效';
  window.setTimeout(() => {
    els.statusMsg.textContent = '';
  }, 2200);
}

els.dayOffset.addEventListener('change', updatePreview);
els.defaultTime.addEventListener('input', updatePreview);
els.saveBtn.addEventListener('click', () => {
  void handleSave();
});

void init();
