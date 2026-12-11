import { Solar } from "lunar-javascript";
import type { DayBoundary } from "../../types/domain";

export interface LunarDate {
  year: number;
  month: number;
  isLeap: boolean;
  day: number;
}

/**
 * 刻意使用 Solar.fromYmd 而非 fromYmdHms，避免库内置晚子时规则覆盖 dayBoundary；
 * 跨日统一走 solar.next(1)，规避极少数午夜夏令时跳变。
 */
export function lunarOf(anchor: Date, boundary: DayBoundary): LunarDate {
  let solar = Solar.fromYmd(anchor.getFullYear(), anchor.getMonth() + 1, anchor.getDate());
  if (boundary === "23:00" && anchor.getHours() >= 23) {
    solar = solar.next(1);
  }
  const lunar = solar.getLunar();
  const month = lunar.getMonth();
  return { year: lunar.getYear(), month: Math.abs(month), isLeap: month < 0, day: lunar.getDay() };
}
