import { isSceneAvailable } from './registry';
import type { SceneId } from './types';

interface LunarDate {
  month: number;
  day: number;
}

const lunarFormatter =
  typeof Intl !== 'undefined'
    ? new Intl.DateTimeFormat('zh-CN-u-ca-chinese', { month: 'numeric', day: 'numeric' })
    : null;

export function getLunarMonthDay(date: Date): LunarDate | null {
  if (!lunarFormatter) return null;
  try {
    const parts = lunarFormatter.formatToParts(date);
    const month = Number(parts.find((part) => part.type === 'month')?.value);
    const day = Number(parts.find((part) => part.type === 'day')?.value);
    if (!Number.isFinite(month) || !Number.isFinite(day)) return null;
    return { month, day };
  } catch {
    return null;
  }
}

/**
 * 按节日选择场景：
 * - 春节：农历正月初一到十五
 * - 中秋：农历八月十四到十六
 * - 圣诞：12/20 - 12/26
 * 其余时间回落到圣诞树。
 */
export function resolveFestivalScene(date = new Date()): SceneId {
  const month = date.getMonth() + 1;
  const day = date.getDate();

  if (month === 12 && day >= 20 && day <= 26) return 'christmas';

  const lunar = getLunarMonthDay(date);
  if (lunar) {
    if (lunar.month === 1 && lunar.day >= 1 && lunar.day <= 15) return 'spring';
    if (lunar.month === 8 && lunar.day >= 14 && lunar.day <= 16) return 'moon';
  }

  return 'christmas';
}

export function resolveScene(setting: string | null | undefined, date = new Date()): SceneId {
  if (!setting || setting === 'auto') {
    const preferred = resolveFestivalScene(date);
    return isSceneAvailable(preferred) ? preferred : 'christmas';
  }
  return isSceneAvailable(setting) ? setting : 'christmas';
}
