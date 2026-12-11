export type PalaceCount = 6 | 9;

function checkCount(count: PalaceCount): void {
  if (count !== 6 && count !== 9) throw new RangeError("invalid palace count");
}

/** 默认六宫；九神传入 9 后按 mod 9 推演，起点本身计为 1。 */
export function chant(a: number, b: number, c: number, count: PalaceCount = 6): [number, number, number] {
  checkCount(count);
  for (const n of [a, b, c]) {
    if (!Number.isSafeInteger(n) || n < 1) throw new RangeError("invalid input");
  }
  const p1 = (a - 1) % count;
  const p2 = (p1 + b - 1) % count;
  const p3 = (p2 + c - 1) % count;
  return [p1, p2, p3];
}

export function chantByTime(
  month: number,
  day: number,
  shichen: number,
  count: PalaceCount = 6,
): [number, number, number] {
  if (month < 1 || month > 12 || day < 1 || day > 30 || shichen < 1 || shichen > 12) {
    throw new RangeError("invalid lunar date or shichen");
  }
  return chant(month, day, shichen, count);
}
