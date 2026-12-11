import { describe, expect, it } from "vitest";
import { toRequest, type DivineForm } from "../../src/ui/useDivination";

const form = (patch: Partial<DivineForm> = {}): DivineForm => ({
  mode: "entropy",
  manualNumbers: ["", "", ""],
  dayBoundary: "00:00",
  question: "",
  saveQuestion: false,
  ...patch,
});

describe("toRequest", () => {
  it("三种界面模式映射到服务层请求", () => {
    expect(toRequest(form({ mode: "time" }))).toEqual({
      mode: "time",
      dayBoundary: "00:00",
      question: "",
      saveQuestion: false,
    });
    expect(toRequest(form({ mode: "entropy" }))).toEqual({
      mode: "numbers",
      dayBoundary: "00:00",
      question: "",
      saveQuestion: false,
    });
    expect(toRequest(form({ mode: "manual", manualNumbers: ["7", "13", "29"] }))).toEqual({
      mode: "numbers",
      manualNumbers: [7, 13, 29],
      dayBoundary: "00:00",
      question: "",
      saveQuestion: false,
    });
  });

  it("手动报数只做数值转换，合法性交给服务层判定", () => {
    const request = toRequest(form({ mode: "manual", manualNumbers: ["0", "1.5", "x"] }));

    expect(request.manualNumbers).toEqual([0, 1.5, Number.NaN]);
  });

  it("换日口径与问题文本透传", () => {
    expect(toRequest(form({ dayBoundary: "23:00", question: "所问之事", saveQuestion: true }))).toMatchObject(
      { dayBoundary: "23:00", question: "所问之事", saveQuestion: true },
    );
  });
});
