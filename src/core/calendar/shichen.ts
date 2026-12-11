/** 1=子(23–01)、2=丑(01–03) … 12=亥(21–23) */
export function shichenOf(hour: number): number {
  if (!Number.isInteger(hour) || hour < 0 || hour > 23) {
    throw new RangeError("invalid hour");
  }
  return hour === 23 ? 1 : Math.floor((hour + 1) / 2) + 1;
}
