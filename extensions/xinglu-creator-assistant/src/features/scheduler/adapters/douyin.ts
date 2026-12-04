import type { ExtensionConfig } from '../../../shared/config';
import type { AdapterTargetBase, SchedulerAdapter, TargetDateTime } from '../types';
import { fillDateTimeInput, findScheduleContainer, isVisible, log } from '../utils';

interface DouyinTarget extends AdapterTargetBase {
  input: HTMLInputElement;
}

export const douyinAdapter: SchedulerAdapter<DouyinTarget> = {
  key: 'douyin',
  name: '抖音',
  match() {
    return location.hostname.includes('creator.douyin.com');
  },

  findTarget() {
    const directSelectors = [
      'input[placeholder*="日期和时间"]',
      'input[placeholder*="选择日期"]',
      '.semi-datepicker-input input',
      '.arco-picker input'
    ];

    for (const sel of directSelectors) {
      const list = Array.from(document.querySelectorAll<HTMLInputElement>(sel)).filter((el) =>
        isVisible(el)
      );
      if (list.length > 0) {
        return { input: list[0], anchor: list[0] };
      }
    }

    const container = findScheduleContainer(['定时发布']);
    if (container) {
      const inputs = Array.from(
        container.querySelectorAll<HTMLInputElement>(
          'input:not([type="radio"]):not([type="checkbox"]):not([type="hidden"])'
        )
      ).filter((el) => isVisible(el));
      if (inputs.length > 0) {
        return { input: inputs[0], anchor: inputs[0] };
      }
    }

    return null;
  },

  async apply(target: DouyinTarget, dt: TargetDateTime, config: ExtensionConfig) {
    log(config.debugMode, '抖音检测到定时输入框，准备填入:', dt.fullStr, target.input);
    return fillDateTimeInput(target.input, dt, [dt.fullStr, dt.fullSlashStr]);
  }
};
