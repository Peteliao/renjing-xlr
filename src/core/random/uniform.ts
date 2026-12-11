export function uniform(s: Iterator<number>, max: number): number {
  if (!Number.isInteger(max) || max < 1 || max > 256) {
    throw new RangeError("max must be an integer in [1, 256]");
  }
  const limit = 256 - (256 % max);
  for (;;) {
    const step = s.next();
    if (step.done) throw new Error("entropy stream exhausted");
    const b = step.value;
    if (b < limit) return b % max;
  }
}
