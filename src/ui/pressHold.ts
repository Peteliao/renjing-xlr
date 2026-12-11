export const HOLD_THRESHOLD_MS = 600;

export interface PressHoldOptions {
  thresholdMs: number;
  /** 阈值到达时刻提交，调用方在此刻锁定时间锚点 */
  onCommit: () => void;
}

/** 按住起课状态机：按满阈值才提交，提前松手即取消、不起课。 */
export class PressHold {
  private timer: ReturnType<typeof setTimeout> | undefined;

  constructor(private readonly options: PressHoldOptions) {}

  get holding(): boolean {
    return this.timer !== undefined;
  }

  down(): void {
    if (this.timer !== undefined) return;
    this.timer = setTimeout(() => {
      this.timer = undefined;
      this.options.onCommit();
    }, this.options.thresholdMs);
  }

  /** 提前松手或指针取消；返回是否确有未提交的按住被取消。 */
  up(): boolean {
    if (this.timer === undefined) return false;
    clearTimeout(this.timer);
    this.timer = undefined;
    return true;
  }
}
