// Windows / POSIX 通用的预览构建入口：显式打开规则包预览闸门，产物不得发布。
import { spawnSync } from "node:child_process";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const viteBin = join(root, "node_modules", "vite", "bin", "vite.js");
const result = spawnSync(process.execPath, [viteBin, "build"], {
  cwd: root,
  env: { ...process.env, VITE_ALLOW_UNVERIFIED_RULES: "1" },
  stdio: "inherit",
});
process.exit(result.status ?? 1);
