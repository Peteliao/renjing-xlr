export const HOLD_THRESHOLD_MS = 600;

export interface PressHoldOptions {
  thresholdMs: number;
  /** 阈值到达时刻提交，调用方在此刻锁定时间锚点 */
  onCommit: () => void;
}

type PressSource = string | number;

/** 按住起课状态机：按满阈值才提交，提前松手即取消、不起课。 */
export class PressHold {
  private timer: ReturnType<typeof setTimeout> | undefined;
  private source: PressSource | undefined;

  constructor(private readonly options: PressHoldOptions) {}

  get holding(): boolean {
    return this.timer !== undefined;
  }

  get activeSource(): PressSource | undefined {
    return this.source;
  }

  /** canStart 为 false 时拒绝开始按压（如手动报数不合法）。 */
  setSource(source: PressSource, canStart = true): boolean {
    if (!canStart || this.timer !== undefined) return false;
    this.source = source;
    this.timer = setTimeout(() => {
      this.timer = undefined;
      this.source = undefined;
      this.options.onCommit();
    }, this.options.thresholdMs);
    return true;
  }

  /** 仅当松开的指针就是当前按压源时才取消，返回是否确有未提交的按住被取消。 */
  up(source?: PressSource): boolean {
    if (this.timer === undefined) return false;
    if (source !== undefined && this.source !== source) return false;
    clearTimeout(this.timer);
    this.timer = undefined;
    this.source = undefined;
    return true;
  }

  /** 模式切换、页签切换、失焦或切后台等外部中断统一收口。 */
  cancel(): boolean {
    return this.up();
  }
}
