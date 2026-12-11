import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { HOLD_THRESHOLD_MS, PressHold } from "../../src/ui/pressHold";

describe("PressHold", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("未达阈值松手不起课", () => {
    const onCommit = vi.fn();
    const hold = new PressHold({ thresholdMs: HOLD_THRESHOLD_MS, onCommit });

    hold.setSource(1);
    vi.advanceTimersByTime(HOLD_THRESHOLD_MS - 1);
    expect(hold.holding).toBe(true);
    expect(hold.up()).toBe(true);

    vi.advanceTimersByTime(HOLD_THRESHOLD_MS * 4);
    expect(onCommit).not.toHaveBeenCalled();
    expect(hold.holding).toBe(false);
  });

  it("按满阈值在阈值时刻提交，且只提交一次", () => {
    const onCommit = vi.fn();
    const hold = new PressHold({ thresholdMs: HOLD_THRESHOLD_MS, onCommit });

    hold.setSource(1);
    vi.advanceTimersByTime(HOLD_THRESHOLD_MS);

    expect(onCommit).toHaveBeenCalledTimes(1);
    expect(hold.holding).toBe(false);
    expect(hold.up()).toBe(false);
    vi.advanceTimersByTime(HOLD_THRESHOLD_MS * 4);
    expect(onCommit).toHaveBeenCalledTimes(1);
  });

  it("重复按下只保留一个计时器，阈值从首次按下起算", () => {
    const onCommit = vi.fn();
    const hold = new PressHold({ thresholdMs: HOLD_THRESHOLD_MS, onCommit });

    hold.setSource(1);
    vi.advanceTimersByTime(HOLD_THRESHOLD_MS - 100);
    hold.setSource(1);
    vi.advanceTimersByTime(100);

    expect(onCommit).toHaveBeenCalledTimes(1);
  });

  it("未按住时松手为空操作", () => {
    const onCommit = vi.fn();
    const hold = new PressHold({ thresholdMs: HOLD_THRESHOLD_MS, onCommit });

    expect(hold.up()).toBe(false);
    expect(onCommit).not.toHaveBeenCalled();
  });

  it("手动报数不合法时拒绝开始按压", () => {
    const onCommit = vi.fn();
    const hold = new PressHold({ thresholdMs: HOLD_THRESHOLD_MS, onCommit });

    expect(hold.setSource(1, false)).toBe(false);
    expect(hold.holding).toBe(false);
    vi.advanceTimersByTime(HOLD_THRESHOLD_MS * 2);
    expect(onCommit).not.toHaveBeenCalled();
  });

  it("模式切换、失焦或切后台取消计时器且不提交", () => {
    const onCommit = vi.fn();
    const hold = new PressHold({ thresholdMs: HOLD_THRESHOLD_MS, onCommit });

    for (const interrupt of ["mode", "tab", "blur", "visibility"] as const) {
      hold.setSource(1);
      expect(hold.holding).toBe(true);
      if (interrupt === "blur" || interrupt === "visibility") {
        expect(hold.cancel()).toBe(true);
      } else {
        expect(hold.up()).toBe(true);
      }
      expect(hold.holding).toBe(false);
      vi.advanceTimersByTime(HOLD_THRESHOLD_MS * 2);
    }
    expect(onCommit).not.toHaveBeenCalled();
  });

  it("中途切换按压源：旧指针松手不误取消，新指针松手取消", () => {
    const onCommit = vi.fn();
    const hold = new PressHold({ thresholdMs: HOLD_THRESHOLD_MS, onCommit });

    hold.setSource(1);
    expect(hold.up(2)).toBe(false);
    expect(hold.holding).toBe(true);
    expect(hold.up(1)).toBe(true);
    expect(hold.holding).toBe(false);

    hold.setSource(3);
    expect(hold.cancel()).toBe(true);
    vi.advanceTimersByTime(HOLD_THRESHOLD_MS * 2);
    expect(onCommit).not.toHaveBeenCalled();
  });
});
