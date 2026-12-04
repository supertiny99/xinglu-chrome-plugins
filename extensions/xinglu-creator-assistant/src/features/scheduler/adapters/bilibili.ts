import type { ExtensionConfig } from '../../../shared/config';
import type { AdapterTargetBase, SchedulerAdapter, TargetDateTime } from '../types';
import { isVisible, log, querySelectorAllDeep, sleep } from '../utils';

interface BilibiliTarget extends AdapterTargetBase {
  dateEl: HTMLElement;
  dateWrap: HTMLElement;
  timerEl: HTMLElement;
  timerWrap: HTMLElement;
}

function isDisabledEl(el: Element | null): boolean {
  if (!el) return true;
  const cls = String(el.className || '') + ' ' + String(el.parentElement?.className || '');
  return /disabled|disable|forbid|not-allow|ban|grey|gray|faded|prev-month|next-month|other-month/i.test(
    cls
  );
}

function findOpenedPanel(wrap: HTMLElement, excludeEl: HTMLElement): HTMLElement | null {
  const children = Array.from(wrap.children).filter(
    (el): el is HTMLElement => el !== excludeEl && isVisible(el)
  );
  return children.length > 0 ? children[children.length - 1] : null;
}

async function selectBiliDate(
  dateEl: HTMLElement,
  dateWrap: HTMLElement,
  dt: TargetDateTime,
  config: ExtensionConfig
): Promise<boolean> {
  dateEl.click();
  await sleep(220);

  const panel = findOpenedPanel(dateWrap, dateEl) || dateWrap;
  log(config.debugMode, 'B站日期面板:', panel);

  const fullPatterns = [
    dt.dateStr,
    dt.dateSlashStr,
    `${dt.month}-${dt.day}`,
    `${Number(dt.month)}月${dt.dayNum}日`,
    `${dt.month}月${dt.day}日`
  ];

  const allLeafItems = Array.from(panel.querySelectorAll<HTMLElement>('li, div, span, p, td, a')).filter(
    (el) => isVisible(el) && el !== dateEl && !dateEl.contains(el) && el.children.length <= 1
  );

  const listMatch = allLeafItems.find((el) => {
    if (isDisabledEl(el)) return false;
    const text = (el.textContent || '').trim();
    return fullPatterns.some((p) => text === p || text.startsWith(p));
  });

  if (listMatch) {
    listMatch.scrollIntoView({ block: 'center' });
    listMatch.click();
    await sleep(200);
    return true;
  }

  if (dt.isNextMonth) {
    const nextBtn = panel.querySelector<HTMLElement>(
      '[class*="next"], [class*="right"], .bcc-icon-ic_arrow_right'
    );
    if (nextBtn && isVisible(nextBtn)) {
      nextBtn.click();
      await sleep(160);
    }
  }

  const dayStr = String(dt.dayNum);
  const dayCell = allLeafItems.find((el) => {
    if (isDisabledEl(el)) return false;
    return (el.textContent || '').trim() === dayStr;
  });

  if (dayCell) {
    dayCell.click();
    await sleep(200);
    return true;
  }

  log(config.debugMode, 'B站：未能匹配日期项，目标:', dt.dateStr);
  return false;
}

async function selectBiliTime(
  timerEl: HTMLElement,
  timerWrap: HTMLElement,
  dt: TargetDateTime,
  config: ExtensionConfig
): Promise<boolean> {
  let panel = timerWrap.querySelector<HTMLElement>('.time-picker-container');
  for (let attempt = 0; attempt < 3; attempt++) {
    if (panel && isVisible(panel)) break;
    timerEl.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
    timerEl.click();
    await sleep(220);
    panel =
      timerWrap.querySelector<HTMLElement>('.time-picker-container') ||
      findOpenedPanel(timerWrap, timerEl);
  }

  if (!panel || !isVisible(panel)) {
    log(config.debugMode, 'B站：未能展开 .time-picker-container 时间面板');
    return false;
  }

  const columns = Array.from(panel.querySelectorAll<HTMLElement>('.time-picker-panel-select-wrp'));
  log(config.debugMode, 'B站精准定位到时间面板列数:', columns.length);

  if (columns.length < 2) {
    return false;
  }

  const pickItem = (col: HTMLElement, targetNum: number, allowNearest: boolean): boolean => {
    const items = Array.from(col.querySelectorAll<HTMLElement>('.time-picker-panel-select-item')).filter(
      (el) => !isDisabledEl(el)
    );
    if (items.length === 0) return false;

    const twoDigit = String(targetNum).padStart(2, '0');
    let match = items.find((el) => (el.textContent || '').trim() === twoDigit);

    if (!match && allowNearest) {
      let bestDiff = Infinity;
      for (const el of items) {
        const val = parseInt((el.textContent || '').trim(), 10);
        if (!Number.isNaN(val)) {
          const diff = Math.abs(val - targetNum);
          if (diff < bestDiff) {
            bestDiff = diff;
            match = el;
          }
        }
      }
    }

    if (match) {
      match.scrollIntoView({ block: 'center' });
      match.click();
      return true;
    }
    return false;
  };

  const okHour = pickItem(columns[0], parseInt(dt.hour, 10), false);
  await sleep(150);
  const okMin = pickItem(columns[1], parseInt(dt.minute, 10), true);
  await sleep(150);

  if (isVisible(panel)) {
    timerEl.click();
    await sleep(80);
  }

  return okHour || okMin;
}

export const bilibiliAdapter: SchedulerAdapter<BilibiliTarget> = {
  key: 'bilibili',
  name: '哔哩哔哩',
  match() {
    return location.hostname.includes('member.bilibili.com');
  },

  findTarget() {
    const dateEls = querySelectorAllDeep('.d-time-date-picker-wrp .date-picker-date').filter((el) =>
      isVisible(el)
    );
    const timerEls = querySelectorAllDeep('.d-time-date-picker-wrp .date-picker-timer').filter((el) =>
      isVisible(el)
    );

    if (dateEls.length > 0 && timerEls.length > 0) {
      const dateEl = dateEls[0];
      const timerEl = timerEls[0];
      return {
        dateEl,
        dateWrap: dateEl.closest<HTMLElement>('.date-picker-date-wrp') || dateEl.parentElement || dateEl,
        timerEl,
        timerWrap: timerEl.closest<HTMLElement>('.date-picker-date-wrp') || timerEl.parentElement || timerEl,
        anchor: dateEl
      };
    }

    return null;
  },

  async apply(target: BilibiliTarget, dt: TargetDateTime, config: ExtensionConfig) {
    log(config.debugMode, 'B站检测到定时发布日期与时间控件，准备设置为:', dt.fullStr, target);

    const okDate = await selectBiliDate(target.dateEl, target.dateWrap, dt, config);
    await sleep(180);

    const okTime = await selectBiliTime(target.timerEl, target.timerWrap, dt, config);

    const dateShow = target.dateEl.querySelector('.date-show')?.textContent?.trim();
    const timeShow = target.timerEl.querySelector('.date-show')?.textContent?.trim();
    log(config.debugMode, 'B站设置完成，当前显示:', dateShow, timeShow);

    return okDate || okTime;
  }
};
