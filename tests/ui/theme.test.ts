import { describe, expect, it } from "vitest";
import { cycleTheme, setThemePreference, theme, themePreference } from "../../src/ui/theme";

describe("主题偏好", () => {
  it("按 自动 → 浅色 → 深色 循环并更新生效主题", () => {
    setThemePreference("auto");
    expect(themePreference.value).toBe("auto");
    expect(theme.value).toBe("light");

    cycleTheme();
    expect(themePreference.value).toBe("light");
    expect(theme.value).toBe("light");

    cycleTheme();
    expect(themePreference.value).toBe("dark");
    expect(theme.value).toBe("dark");

    cycleTheme();
    expect(themePreference.value).toBe("auto");
  });
});
