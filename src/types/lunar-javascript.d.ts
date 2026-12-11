declare module "lunar-javascript" {
  export class Lunar {
    getYear(): number;
    /** 闰月返回负数，例如 2023 年闰二月为 -2 */
    getMonth(): number;
    getDay(): number;
  }

  export class Solar {
    static fromYmd(year: number, month: number, day: number): Solar;
    /** 纯历法算术的跨日，不受宿主时区夏令时跳变影响 */
    next(days: number): Solar;
    getLunar(): Lunar;
  }
}
