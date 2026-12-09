import type { ExtensionConfig } from '../../../shared/config';
import type { AdapterTargetBase, SchedulerAdapter, TargetDateTime } from '../types';
import { isVisible, log, querySelectorAllDeep, sleep } from '../utils';

interface WeixinTarget extends AdapterTargetBase {
  dl: HTMLElement | null;
  dtEl: HTMLElement;
  dd: HTMLElement | null;
}

function findOuterDt(container: Element | null): HTMLElement | null {
  if (!container) return null;
  const dts = Array.from(container.querySelectorAll<HTMLElement>('.weui-desktop-picker__dt')).filter(
    (el) =>
      !el.closest('.weui-desktop-picker__time') && !el.closest('.weui-desktop-picker__panel-fd')
  );
  return dts[0] || null;
}

function findOuterDd(container: Element | null): HTMLElement | null {
  if (!container) return null;
  const dds = Array.from(container.querySelectorAll<HTMLElement>('.weui-desktop-picker__dd')).filter(
    (el) =>
      !el.classList.contains('weui-desktop-picker__dd__time') &&
      !el.closest('.weui-desktop-picker__time')
  );
  return dds[0] || null;
}

function getDisplayedYearMonth(dd: HTMLElement): { year: number | null; month: number | null } {
  const labels = Array.from(
    dd.querySelectorAll('.weui-desktop-picker__panel__hd .weui-desktop-picker__panel__label')
  ).map((el) => (el.textContent || '').trim());
  const text = labels.join(' ');
  const yearMatch = text.match(/(\d{4})年/);
  const monthMatch = text.match(/(\d{1,2})月/);
  return {
    year: yearMatch ? parseInt(yearMatch[1], 10) : null,
    month: monthMatch ? parseInt(monthMatch[1], 10) : null
  };
}

async function ensureDatePanelOpen(
  dl: HTMLElement | null,
  dtEl: HTMLElement,
  initialDd: HTMLElement | null
): Promise<HTMLElement | null> {
  let dd = initialDd || findOuterDd(dl);
  if (dd && isVisible(dd)) return dd;

  const triggers = [
    dtEl.querySelector<HTMLElement>('input'),
    dtEl.querySelector<HTMLElement>('.weui-desktop-icon__date, i'),
    dtEl
  ].filter((el): el is HTMLElement => Boolean(el));

  for (const trig of triggers) {
    trig.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, composed: true }));
    trig.click();
    await sleep(180);
    dd = findOuterDd(dl);
    if (dd && isVisible(dd)) return dd;

    const openPanels = querySelectorAllDeep('.weui-desktop-picker__panel_day').filter((p) =>
      isVisible(p)
    );
    if (openPanels.length > 0) {
      const last = openPanels[openPanels.length - 1];
      return last.closest<HTMLElement>('.weui-desktop-picker__dd') || last;
    }
  }

  return dd;
}

export const weixinAdapter: SchedulerAdapter<WeixinTarget> = {
  key: 'weixin',
  name: '视频号',
  match() {
    return location.hostname.includes('channels.weixin.qq.com');
  },

  findTarget() {
    const dayPanels = querySelectorAllDeep('.weui-desktop-picker__panel_day');
    for (const panel of dayPanels) {
      const dd = panel.closest<HTMLElement>('.weui-desktop-picker__dd');
      const dl =
        (dd && dd.closest<HTMLElement>('dl')) ||
        (dd && dd.parentElement) ||
        panel.closest<HTMLElement>('dl');
      const dtEl = findOuterDt(dl);
      if (dtEl && isVisible(dtEl)) {
        return { dl, dtEl, dd, anchor: dtEl };
      }
    }

    const dtList = querySelectorAllDeep('.weui-desktop-picker__dt').filter((dtEl) => {
      if (!isVisible(dtEl)) return false;
      if (dtEl.closest('.weui-desktop-picker__time')) return false;
      if (dtEl.closest('.weui-desktop-picker__panel-fd')) return false;
      return true;
    });

    if (dtList.length > 0) {
      const dtEl = dtList[0];
      const dl = dtEl.closest<HTMLElement>('dl') || dtEl.parentElement;
      const dd = findOuterDd(dl);
      return { dl, dtEl, dd, anchor: dtEl };
    }

    return null;
  },

  async apply(target: WeixinTarget, dt: TargetDateTime, config: ExtensionConfig) {
    log(config.debugMode, '视频号检测到 WeUI 定时控件，准备设置为:', dt.fullStr, target);
    const { dl, dtEl } = target;

    const dd = await ensureDatePanelOpen(dl, dtEl, target.dd);
    if (!dd || !isVisible(dd)) {
      log(config.debugMode, '视频号：未能展开日期选择面板', { dl, dtEl, dd });
      return false;
    }

    const targetYear = parseInt(dt.year, 10);
    const targetMonth = parseInt(dt.month, 10);
    for (let i = 0; i < 3; i++) {
      const cur = getDisplayedYearMonth(dd);
      if (cur.year === targetYear && cur.month === targetMonth) break;
      const isBefore =
        cur.year !== null &&
        cur.month !== null &&
        (cur.year < targetYear || (cur.year === targetYear && cur.month < targetMonth));
      const nextBtn = dd.querySelector<HTMLElement>(
        isBefore ? '.weui-desktop-btn__icon__right' : '.weui-desktop-btn__icon__left'
      );
      if (!nextBtn || !isVisible(nextBtn)) break;
      nextBtn.click();
      await sleep(160);
    }

    const dayStr = String(dt.dayNum);
    const dayLinks = Array.from(dd.querySelectorAll<HTMLAnchorElement>('.weui-desktop-picker__table a'));
    const targetDayLink = dayLinks.find((a) => {
      if ((a.textContent || '').trim() !== dayStr) return false;
      if (a.classList.contains('weui-desktop-picker__faded')) return false;
      if (a.classList.contains('weui-desktop-picker__disabled')) return false;
      return true;
    });

    if (!targetDayLink) {
      log(config.debugMode, '视频号：未找到可选的目标日期单元格:', dayStr);
      return false;
    }

    // 阻止 <a href="javascript:;"> 默认导航，避免触发 MV3 CSP 报错，同时正常触发 Vue 点击事件
    targetDayLink.addEventListener('click', (e) => e.preventDefault(), { once: true });
    targetDayLink.click();
    await sleep(220);

    const timeDl = dd.querySelector<HTMLElement>('.weui-desktop-picker__time');
    if (timeDl) {
      const timeDd = timeDl.querySelector<HTMLElement>('.weui-desktop-picker__dd__time');
      if (timeDd && !isVisible(timeDd)) {
        const timeTriggers = [
          timeDl.querySelector<HTMLElement>('.weui-desktop-picker__dt input'),
          timeDl.querySelector<HTMLElement>('.weui-desktop-picker__dt')
        ].filter((el): el is HTMLElement => Boolean(el));
        for (const trig of timeTriggers) {
          trig.click();
          await sleep(160);
          if (isVisible(timeDd)) break;
        }
      }

      const hourItems = Array.from(
        timeDl.querySelectorAll<HTMLLIElement>('ol.weui-desktop-picker__time__hour li')
      );
      const targetHour = hourItems.find(
        (li) =>
          (li.textContent || '').trim() === dt.hour &&
          !li.classList.contains('weui-desktop-picker__disabled')
      );
      if (targetHour) {
        targetHour.scrollIntoView({ block: 'center' });
        targetHour.click();
        await sleep(120);
      }

      const minuteItems = Array.from(
        timeDl.querySelectorAll<HTMLLIElement>('ol.weui-desktop-picker__time__minute li')
      );
      const targetMinute = minuteItems.find(
        (li) =>
          (li.textContent || '').trim() === dt.minute &&
          !li.classList.contains('weui-desktop-picker__disabled')
      );
      if (targetMinute) {
        targetMinute.scrollIntoView({ block: 'center' });
        targetMinute.click();
        await sleep(120);
      }
    }

    await sleep(100);
    if (isVisible(dd)) {
      const outside = (dl && dl.parentElement) || document.body;
      outside.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, composed: true }));
      outside.dispatchEvent(new MouseEvent('click', { bubbles: true, composed: true }));
      document.body.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, composed: true }));
      document.body.click();
      await sleep(80);
    }

    const mainInput = dtEl.querySelector<HTMLInputElement>('input');
    log(config.debugMode, '视频号：WeUI 面板选择完成，当前输入框值:', mainInput ? mainInput.value : '(无input)');
    return true;
  }
};
