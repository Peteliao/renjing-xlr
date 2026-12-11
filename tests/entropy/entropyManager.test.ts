import { describe, expect, it } from "vitest";
import {
  DEFAULT_COLLECT_TIMEOUT_MS,
  describe as describeError,
  EntropyManager,
} from "../../src/core/entropy/EntropyManager";
import { CryptoUnavailableError } from "../../src/core/entropy/errors";
import { constant, FakeProvider, hanging, varied } from "../helpers/fixtures";

const cryptoOk = (): FakeProvider => new FakeProvider("crypto", async () => varied(32));

describe("EntropyManager", () => {
  it("默认采集窗口只有单一常量来源", () => {
    expect(DEFAULT_COLLECT_TIMEOUT_MS).toBe(1500);
  });

  it("错误原因去控制字符、trim、截断，空值或异常字符串兜底为 error", async () => {
    const manager = new EntropyManager({
      crypto: cryptoOk(),
      auxiliary: [
        new FakeProvider("bad", async () => {
          throw new Error(` \u0000boom\n${"x".repeat(300)}`);
        }),
      ],
    });
    const reason = (await manager.collect()).report.providers[1].reason;
    expect(reason).toHaveLength(200);
    expect(reason?.startsWith("boom")).toBe(true);
    // eslint-disable-next-line no-control-regex -- 断言清洗结果
    expect(reason).not.toMatch(/[\u0000-\u001f\u007f]/);
    expect(describeError(new Error(" \n "))).toBe("error");
    expect(describeError(Object.create(null))).toBe("error");
  });

  it("汇总各源状态，used 的辅助源进入混合列表", async () => {
    const manager = new EntropyManager({
      crypto: cryptoOk(),
      auxiliary: [
        new FakeProvider("interaction", async () => varied(20)),
        new FakeProvider("performance", async () => varied(48)),
      ],
    });

    const result = await manager.collect();

    expect(result.csprng.length).toBe(32);
    expect(result.used.map((source) => source.name)).toEqual(["interaction", "performance"]);
    expect(result.report).toEqual({
      providers: [
        { name: "crypto", status: "used", bytes: 32 },
        { name: "interaction", status: "used", bytes: 20 },
        { name: "performance", status: "used", bytes: 48 },
      ],
      fallback: false,
    });
  });

  it("used 判定：不足 16 字节或全常量记为 skipped", async () => {
    const manager = new EntropyManager({
      crypto: cryptoOk(),
      auxiliary: [
        new FakeProvider("short", async () => varied(15)),
        new FakeProvider("flat", async () => constant(32, 9)),
      ],
    });

    const result = await manager.collect();

    expect(result.used).toEqual([]);
    expect(result.report.fallback).toBe(true);
    expect(result.report.providers.slice(1)).toEqual([
      { name: "short", status: "skipped", bytes: 15, reason: "insufficient bytes" },
      { name: "flat", status: "skipped", bytes: 32, reason: "constant bytes" },
    ]);
  });

  it("不可用与单路拒绝分别记为 skipped / failed，其余样本照常参与", async () => {
    const manager = new EntropyManager({
      crypto: cryptoOk(),
      auxiliary: [
        new FakeProvider("off", async () => varied(32), false),
        new FakeProvider("bad", async () => {
          throw new Error("boom");
        }),
        new FakeProvider("good", async () => varied(16)),
      ],
    });

    const result = await manager.collect();

    expect(result.report.providers.slice(1)).toEqual([
      { name: "off", status: "skipped", bytes: 0, reason: "unavailable" },
      { name: "bad", status: "failed", bytes: 0, reason: "boom" },
      { name: "good", status: "used", bytes: 16 },
    ]);
    expect(result.used.map((source) => source.name)).toEqual(["good"]);
    expect(result.report.fallback).toBe(false);
  });

  it("无辅助源时 fallback 为 true", async () => {
    const result = await new EntropyManager({ crypto: cryptoOk() }).collect();
    expect(result.report).toEqual({
      providers: [{ name: "crypto", status: "used", bytes: 32 }],
      fallback: true,
    });
  });

  it("crypto 只进报告、不进 used，避免与 csprng 帧重复混入", async () => {
    const manager = new EntropyManager({
      crypto: cryptoOk(),
      auxiliary: [
        new FakeProvider("interaction", async () => varied(24)),
        new FakeProvider("bad", async () => {
          throw new Error("boom");
        }),
      ],
    });

    const result = await manager.collect();

    expect(result.used.map((source) => source.name)).toEqual(["interaction"]);
    expect(result.report.providers[0]).toEqual({ name: "crypto", status: "used", bytes: 32 });
    expect(result.report.fallback).toBe(false);
  });

  it("辅助源全灭时 fallback 为 true，尽管报告里 crypto 是 used", async () => {
    const manager = new EntropyManager({
      crypto: cryptoOk(),
      auxiliary: [
        new FakeProvider("bad", async () => {
          throw new Error("boom");
        }),
        new FakeProvider("flat", async () => constant(32, 9)),
      ],
    });

    const result = await manager.collect();

    expect(result.report.providers.some((provider) => provider.status === "used")).toBe(true);
    expect(result.used).toEqual([]);
    expect(result.report.fallback).toBe(true);
  });

  it("单路超时只中止该路，卡死的 Provider 不拖住窗口", async () => {
    const stuck = new FakeProvider("stuck", hanging);
    const manager = new EntropyManager({
      crypto: cryptoOk(),
      auxiliary: [stuck, new FakeProvider("good", async () => varied(24))],
    });

    const started = Date.now();
    const result = await manager.collect({ timeoutMs: 60 });
    const elapsed = Date.now() - started;

    expect(elapsed).toBeLessThan(1000);
    expect(result.report.providers.slice(1)).toEqual([
      { name: "stuck", status: "failed", bytes: 0, reason: "timeout" },
      { name: "good", status: "used", bytes: 24 },
    ]);
    expect(stuck.signals[0].aborted).toBe(true);
  });

  it("CSPRNG 不可用时显式报错，不静默降级", async () => {
    const manager = new EntropyManager({
      crypto: new FakeProvider("crypto", async () => {
        throw new CryptoUnavailableError();
      }),
      auxiliary: [new FakeProvider("good", async () => varied(32))],
    });

    await expect(manager.collect()).rejects.toBeInstanceOf(CryptoUnavailableError);
  });

  it("外部取消：开始前已中止", async () => {
    const controller = new AbortController();
    controller.abort();
    await expect(
      new EntropyManager({ crypto: cryptoOk() }).collect({ signal: controller.signal }),
    ).rejects.toMatchObject({ name: "AbortError" });
  });

  it("外部取消：采集中止", async () => {
    const controller = new AbortController();
    const manager = new EntropyManager({
      crypto: cryptoOk(),
      auxiliary: [
        new FakeProvider("slow", async () => {
          controller.abort();
          return varied(32);
        }),
      ],
    });

    await expect(manager.collect({ signal: controller.signal })).rejects.toMatchObject({
      name: "AbortError",
    });
  });

  it("外部取消：辅助源卡死时立即中止，不等超时", async () => {
    const controller = new AbortController();
    const manager = new EntropyManager({
      crypto: cryptoOk(),
      auxiliary: [new FakeProvider("stuck", hanging)],
    });

    const pending = manager.collect({ timeoutMs: 5000, signal: controller.signal });
    controller.abort();

    await expect(pending).rejects.toMatchObject({ name: "AbortError" });
  });
});
