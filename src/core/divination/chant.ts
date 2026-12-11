export function chant(a: number, b: number, c: number): [number, number, number] {
  for (const n of [a, b, c]) {
    if (!Number.isSafeInteger(n) || n < 1) throw new RangeError("invalid input");
  }
  const p1 = (a - 1) % 6;
  const p2 = (p1 + b - 1) % 6;
  const p3 = (p2 + c - 1) % 6;
  return [p1, p2, p3];
}

export function chantByTime(month: number, day: number, shichen: number): [number, number, number] {
  if (month < 1 || month > 12 || day < 1 || day > 30 || shichen < 1 || shichen > 12) {
    throw new RangeError("invalid lunar date or shichen");
  }
  return chant(month, day, shichen);
}
