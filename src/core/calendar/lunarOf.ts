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
  return lunarOfWallClock(
    anchor.getFullYear(),
    anchor.getMonth() + 1,
    anchor.getDate(),
    anchor.getHours(),
    boundary,
  );
}

/**
 * 以壁钟年月日时直接推算，供采集时与导入交叉核验共用同一口径；
 * 不把壁钟字段塞回 Date，避免宿主时区在夏令时跳变处把不存在的时间点归一化。
 */
export function lunarOfWallClock(
  year: number,
  month: number,
  day: number,
  hour: number,
  boundary: DayBoundary,
): LunarDate {
  let solar = Solar.fromYmd(year, month, day);
  if (boundary === "23:00" && hour >= 23) {
    solar = solar.next(1);
  }
  const lunar = solar.getLunar();
  const lunarMonth = lunar.getMonth();
  return {
    year: lunar.getYear(),
    month: Math.abs(lunarMonth),
    isLeap: lunarMonth < 0,
    day: lunar.getDay(),
  };
}
