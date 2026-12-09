import type { ExtensionConfig } from '../../../shared/config';
import type { AdapterTargetBase, SchedulerAdapter, TargetDateTime } from '../types';
import {
  isVisible,
  log,
  matchesTarget,
  querySelectorAllDeep,
  setInputValue,
  simulateFullClick,
  sleep
} from '../utils';

interface XiaohongshuTarget extends AdapterTargetBase {
  pickerEl: HTMLElement;
  inputEl: HTMLInputElement;
}

function findOpenPopover(): HTMLElement | null {
  const exact = querySelectorAllDeep('.post-time-date-picker-popover-class').filter((el) =>
    isVisible(el)
  );
  if (exact.length > 0) return exact[exact.length - 1];

  const fallback = querySelectorAllDeep('.d-popover').filter(
    (el) => isVisible(el) && Boolean(el.querySelector('.d-datepicker-body'))
  );
  return fallback.length > 0 ? fallback[fallback.length - 1] : null;
}

function getDisplayedYearMonth(popover: HTMLElement): { year: number | null; month: number | null } {
  const text = Array.from(popover.querySelectorAll('.d-datepicker-selector h6'))
    .map((el) => (el.textContent || '').trim())
    .join(' ');
  const yearMatch = text.match(/(\d{4})年/);
  const monthMatch = text.match(/(\d{1,2})月/);
  return {
    year: yearMatch ? parseInt(yearMatch[1], 10) : null,
    month: monthMatch ? parseInt(monthMatch[1], 10) : null
  };
}

async function ensurePopoverOpen(
  pickerEl: HTMLElement,
  inputEl: HTMLInputElement
): Promise<HTMLElement | null> {
  let popover = findOpenPopover();
  if (popover) return popover;

  const triggers = [
    inputEl,
    pickerEl.querySelector<HTMLElement>('.d-datepicker-main'),
    pickerEl.querySelector<HTMLElement>('.d-datepicker-suffix-indicator'),
    pickerEl
  ].filter((el): el is HTMLElement => Boolean(el));

  for (const trig of triggers) {
    simulateFullClick(trig);
    await sleep(300);
    popover = findOpenPopover();
    if (popover) return popover;
  }

  return null;
}

export const xiaohongshuAdapter: SchedulerAdapter<XiaohongshuTarget> = {
  key: 'xiaohongshu',
  name: '小红书',
  match() {
    return location.hostname.includes('creator.xiaohongshu.com');
  },

  findTarget() {
    const pickers = querySelectorAllDeep('.d-datepicker').filter((el) => isVisible(el));
    for (const pickerEl of pickers) {
      const inputEl =
        pickerEl.querySelector<HTMLInputElement>('input.d-text') ||
        pickerEl.querySelector<HTMLInputElement>('input');
      if (inputEl) {
        return { pickerEl, inputEl, anchor: pickerEl };
      }
    }
    return null;
  },

  async apply(target: XiaohongshuTarget, dt: TargetDateTime, config: ExtensionConfig) {
    log(config.debugMode, '小红书检测到 d-datepicker 定时控件，准备设置为:', dt.fullStr, target);
    const { pickerEl, inputEl } = target;

    const popover = await ensurePopoverOpen(pickerEl, inputEl);
    if (!popover) {
      log(config.debugMode, '小红书：未能展开 .post-time-date-picker-popover-class 面板');
      return false;
    }

    const targetYear = parseInt(dt.year, 10);
    const targetMonth = parseInt(dt.month, 10);
    for (let i = 0; i < 3; i++) {
      const cur = getDisplayedYearMonth(popover);
      if (cur.year === targetYear && cur.month === targetMonth) break;
      const navBtns = Array.from(
        popover.querySelectorAll<HTMLElement>('.d-datepicker-header > div.--space-p-extra-small')
      );
      if (navBtns.length < 4) break;
      const isBefore =
        cur.year !== null &&
        cur.month !== null &&
        (cur.year < targetYear || (cur.year === targetYear && cur.month < targetMonth));
      const btnWrap = isBefore ? navBtns[2] : navBtns[1];
      const clickTarget = btnWrap.querySelector<HTMLElement>('.d-clickable') || btnWrap;
      clickTarget.click();
      await sleep(160);
    }

    const dayStr = String(dt.dayNum);
    const cells = Array.from(
      popover.querySelectorAll<HTMLElement>('.d-datepicker-dates .d-datepicker-cell')
    );
    const targetCell = cells.find((cell) => {
      if (cell.classList.contains('disabled')) return false;
      return (cell.textContent || '').trim() === dayStr;
    });

    if (!targetCell) {
      log(config.debugMode, '小红书：未找到可选日期单元格:', dayStr);
      return false;
    }

    // 若目标日期已处于选中状态（如 23:00 后默认已选中次日），跳过点击防止反选清空
    const alreadyPicked =
      targetCell.classList.contains('picked') || Boolean(targetCell.querySelector('.picked'));
    if (!alreadyPicked) {
      const cellClickTarget =
        targetCell.querySelector<HTMLElement>('.d-datepicker-cell-main') || targetCell;
      simulateFullClick(cellClickTarget);
      await sleep(220);
    } else {
      log(config.debugMode, '小红书：目标日期已处于选中状态，跳过点击防止反选:', dayStr);
    }

    const timebars = Array.from(
      popover.querySelectorAll<HTMLElement>('.d-timepicker-body .d-timepicker-timebar')
    );
    log(config.debugMode, '小红书识别到时间列数:', timebars.length);

    const pickTime = (bar: HTMLElement | undefined, targetTwoDigit: string): boolean => {
      if (!bar) return false;
      const items = Array.from(bar.querySelectorAll<HTMLElement>('.d-timepicker-time')).filter(
        (el) => !el.classList.contains('disabled')
      );
      const match = items.find((el) => {
        const clean = (el.textContent || '').replace(/[时分\s]/g, '');
        return clean === targetTwoDigit;
      });
      if (match) {
        if (match.classList.contains('active')) {
          return true;
        }
        match.scrollIntoView({ block: 'center' });
        simulateFullClick(match);
        return true;
      }
      return false;
    };

    const okHour = pickTime(timebars[0], dt.hour);
    await sleep(160);
    const okMin = pickTime(timebars[1], dt.minute);
    await sleep(180);

    const readCurrentValue = (): string => {
      const shadowVal =
        pickerEl.querySelector('.d-datepicker-input-filter-shadow')?.textContent?.trim() || '';
      return (inputEl.value || shadowVal).trim();
    };

    // 若面板点击后输入框依然为空，兜底尝试直接向输入框写入并回车确认
    if (!matchesTarget(readCurrentValue(), dt.dateStr)) {
      log(config.debugMode, '小红书：面板点击后值未生效，尝试输入框回车兜底，当前值:', readCurrentValue());
      await setInputValue(inputEl, dt.fullStr, { pressEnter: true, blurAfter: false });
      await sleep(160);
    }

    // 检查面板内是否有确认按钮
    const confirmBtn = Array.from(popover.querySelectorAll<HTMLElement>('button, .d-button')).find(
      (btn) => isVisible(btn) && ['确定', '确认', '完成'].includes((btn.textContent || '').trim())
    );
    if (confirmBtn) {
      simulateFullClick(confirmBtn);
      await sleep(120);
    }

    const finalVal = readCurrentValue();
    const succeeded = Boolean(finalVal) && matchesTarget(finalVal, dt.dateStr);

    // 仅在确认已填入有效值后再收起面板，防止空值收起导致小红书自动关闭定时开关
    if (succeeded && isVisible(popover)) {
      simulateFullClick(document.body);
      await sleep(100);
    }

    log(config.debugMode, '小红书设置完成，当前输入框值:', finalVal, '是否生效:', succeeded, {
      okHour,
      okMin
    });
    return succeeded;
  }
};
