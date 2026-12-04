import type { TargetDateTime } from './types';

export function pad(n: number): string {
  return String(n).padStart(2, '0');
}

export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

export function computeTargetDateTime(dayOffset = 1, timeStr = '18:00'): TargetDateTime {
  const now = new Date();
  const target = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() + (Number(dayOffset) || 1)
  );
  const [rawH = '18', rawM = '00'] = String(timeStr || '18:00').split(':');
  const hour = pad(parseInt(rawH, 10) || 0);
  const minute = pad(parseInt(rawM, 10) || 0);
  const year = String(target.getFullYear());
  const month = pad(target.getMonth() + 1);
  const day = pad(target.getDate());

  return {
    now,
    target,
    isNextMonth:
      target.getMonth() !== now.getMonth() || target.getFullYear() !== now.getFullYear(),
    year,
    month,
    day,
    dayNum: target.getDate(),
    hour,
    minute,
    dateStr: `${year}-${month}-${day}`,
    dateSlashStr: `${year}/${month}/${day}`,
    timeStr: `${hour}:${minute}`,
    fullStr: `${year}-${month}-${day} ${hour}:${minute}`,
    fullSlashStr: `${year}/${month}/${day} ${hour}:${minute}`
  };
}

export function isVisible(el: Element | null | undefined): el is HTMLElement {
  if (!el || !el.isConnected) return false;
  const style = window.getComputedStyle(el);
  if (
    style.display === 'none' ||
    style.visibility === 'hidden' ||
    parseFloat(style.opacity) === 0
  ) {
    return false;
  }
  const rect = el.getBoundingClientRect();
  return rect.width > 0 && rect.height > 0;
}

/**
 * 穿透 Shadow DOM（如微前端 wujie-app）递归查询匹配元素
 */
export function querySelectorAllDeep<T extends HTMLElement = HTMLElement>(
  selector: string,
  root: Document | ShadowRoot | Element = document
): T[] {
  const results: T[] = [];
  const seen = new Set<Element>();

  function walk(node: Document | ShadowRoot | Element): void {
    try {
      const found = node.querySelectorAll(selector);
      for (const el of found) {
        if (!seen.has(el)) {
          seen.add(el);
          results.push(el as T);
        }
      }
    } catch {
      // 忽略非法选择器
    }

    const allEls = node.querySelectorAll('*');
    for (const el of allEls) {
      if (el.shadowRoot) {
        walk(el.shadowRoot);
      }
    }
  }

  walk(root);
  return results;
}

export function log(debug: boolean, ...args: unknown[]): void {
  if (debug) {
    console.log('[行路创作助手]', ...args);
  }
}

export function simulateFullClick(el: HTMLElement): void {
  const opts: MouseEventInit = {
    bubbles: true,
    cancelable: true,
    composed: true,
    view: window
  };
  if (typeof PointerEvent !== 'undefined') {
    el.dispatchEvent(new PointerEvent('pointerdown', opts));
  }
  el.dispatchEvent(new MouseEvent('mousedown', opts));
  if (typeof el.focus === 'function') {
    el.focus();
  }
  if (typeof PointerEvent !== 'undefined') {
    el.dispatchEvent(new PointerEvent('pointerup', opts));
  }
  el.dispatchEvent(new MouseEvent('mouseup', opts));
  el.dispatchEvent(new MouseEvent('click', opts));
}

function dispatchKey(el: HTMLElement, key: string, code: string, keyCode: number): void {
  const init: KeyboardEventInit = { key, code, keyCode, which: keyCode, bubbles: true, cancelable: true };
  el.dispatchEvent(new KeyboardEvent('keydown', init));
  el.dispatchEvent(new KeyboardEvent('keypress', init));
  el.dispatchEvent(new KeyboardEvent('keyup', init));
}

/**
 * 兼容 React / Vue 受控输入框的赋值
 */
export async function setInputValue(
  input: HTMLInputElement,
  value: string,
  options: { pressEnter?: boolean; blurAfter?: boolean } = {}
): Promise<boolean> {
  const { pressEnter = true, blurAfter = true } = options;

  const wasReadOnly = input.readOnly;
  if (wasReadOnly) {
    input.readOnly = false;
  }

  input.focus();
  input.click();
  await sleep(60);

  const nativeSetter = Object.getOwnPropertyDescriptor(
    window.HTMLInputElement.prototype,
    'value'
  )?.set;
  if (nativeSetter) {
    nativeSetter.call(input, value);
  } else {
    input.value = value;
  }

  input.dispatchEvent(
    new InputEvent('input', { bubbles: true, data: value, inputType: 'insertText' })
  );
  input.dispatchEvent(new Event('change', { bubbles: true }));
  await sleep(80);

  if (pressEnter) {
    dispatchKey(input, 'Enter', 'Enter', 13);
    await sleep(80);
  }

  if (blurAfter) {
    input.blur();
    input.dispatchEvent(new Event('blur', { bubbles: true }));
    await sleep(80);
  }

  if (wasReadOnly) {
    input.readOnly = true;
  }

  return true;
}

function normalizeDateText(str: string): string {
  return String(str || '')
    .replace(/[年/.]/g, '-')
    .replace(/月/g, '-')
    .replace(/日/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function matchesTarget(currentVal: string, expected: string): boolean {
  const a = normalizeDateText(currentVal);
  const b = normalizeDateText(expected);
  if (!a || !b) return false;
  return a.includes(b) || b.includes(a);
}

export function findScheduleContainer(keywords: string[] = ['定时发布', '定时']): HTMLElement | null {
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  let node: Node | null;
  while ((node = walker.nextNode())) {
    const text = (node.nodeValue || '').trim();
    if (!text || text.length > 20) continue;
    if (keywords.some((kw) => text.includes(kw))) {
      let el = node.parentElement;
      for (let depth = 0; depth < 6 && el; depth++) {
        if (el.querySelector('input') && isVisible(el)) {
          return el;
        }
        el = el.parentElement;
      }
    }
  }
  return null;
}

export async function trySelectFromPopup(
  triggerEl: HTMLElement,
  dt: TargetDateTime
): Promise<boolean> {
  const panelSelectors = [
    '.semi-datepicker-popover',
    '.arco-picker-container',
    '.ant-picker-dropdown',
    '.el-picker-panel',
    '.d-popover',
    '[class*="date-picker"]',
    '[class*="datepicker"]',
    '[class*="calendar"]'
  ];
  const nextMonthSelectors = [
    '[aria-label*="下月"]',
    '[aria-label*="Next month"]',
    '.semi-datepicker-navigation-next-month',
    '.arco-picker-header-icon-next',
    '.ant-picker-header-next-btn',
    '.el-icon-arrow-right',
    '[class*="next-month"]'
  ];
  const confirmTexts = ['确定', '确认', '完成', 'OK'];

  triggerEl.click();
  await sleep(220);

  const panels = panelSelectors
    .flatMap((sel) => Array.from(document.querySelectorAll(sel)))
    .filter((p) => isVisible(p));

  const panel = panels[panels.length - 1];
  if (!panel) return false;

  if (dt.isNextMonth) {
    for (const sel of nextMonthSelectors) {
      const btn = panel.querySelector(sel);
      if (btn && isVisible(btn)) {
        btn.click();
        await sleep(160);
        break;
      }
    }
  }

  const dayStr = String(dt.dayNum);
  const dayCandidates = Array.from(panel.querySelectorAll('td, button, div, span')).filter((el) => {
    if (!isVisible(el)) return false;
    if (el.children.length > 1) return false;
    if ((el.textContent || '').trim() !== dayStr) return false;
    const cls = String(el.className || '') + ' ' + String(el.parentElement?.className || '');
    return !/disabled|prev|next|out|other|muted/i.test(cls);
  });

  if (dayCandidates.length > 0) {
    (dayCandidates[0] as HTMLElement).click();
    await sleep(180);
  }

  const timeLists = Array.from(
    panel.querySelectorAll('ul, [class*="time-list"], [class*="time-col"]')
  ).filter((ul) => isVisible(ul) && ul.children.length >= 12);

  if (timeLists.length >= 2) {
    const pickItem = (list: Element, val: string) => {
      const items = Array.from(list.querySelectorAll('li, div, span')).filter(
        (item) => isVisible(item) && (item.textContent || '').trim() === val
      );
      if (items[0]) {
        items[0].scrollIntoView({ block: 'center' });
        (items[0] as HTMLElement).click();
      }
    };
    pickItem(timeLists[0], dt.hour);
    await sleep(100);
    pickItem(timeLists[1], dt.minute);
    await sleep(100);
  }

  const buttons = Array.from(panel.querySelectorAll('button, a, span')).filter((b) => isVisible(b));
  const confirmBtn = buttons.find((b) => confirmTexts.includes((b.textContent || '').trim()));
  if (confirmBtn) {
    (confirmBtn as HTMLElement).click();
    await sleep(150);
  }

  return true;
}

export async function fillDateTimeInput(
  input: HTMLInputElement,
  dt: TargetDateTime,
  customFormats?: string[]
): Promise<boolean> {
  const formats = customFormats || [dt.fullStr, dt.fullSlashStr];
  for (const fmt of formats) {
    await setInputValue(input, fmt, { pressEnter: true, blurAfter: true });
    await sleep(120);
    if (matchesTarget(input.value, dt.dateStr) && input.value.includes(dt.timeStr)) {
      return true;
    }
  }

  await trySelectFromPopup(input, dt);
  await sleep(150);
  return matchesTarget(input.value, dt.dateStr);
}

let toastTimer: number | undefined;

export function showToast(message: string): void {
  const id = 'xinglu-creator-toast';
  let el = document.getElementById(id);
  if (!el) {
    el = document.createElement('div');
    el.id = id;
    Object.assign(el.style, {
      position: 'fixed',
      right: '20px',
      bottom: '24px',
      zIndex: '2147483647',
      background: 'rgba(17, 24, 39, 0.92)',
      color: '#ffffff',
      padding: '10px 14px',
      borderRadius: '8px',
      fontSize: '13px',
      fontFamily: '-apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif',
      boxShadow: '0 6px 20px rgba(0, 0, 0, 0.22)',
      transition: 'opacity 0.25s ease',
      pointerEvents: 'none'
    });
    document.body.appendChild(el);
  }
  el.textContent = `⏰ ${message}`;
  el.style.opacity = '1';
  if (toastTimer) window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => {
    if (el) el.style.opacity = '0';
  }, 2600);
}
