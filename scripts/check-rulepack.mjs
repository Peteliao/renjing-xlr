import { existsSync, readFileSync, readdirSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";

const here = fileURLToPath(import.meta.url);
const root = resolve(dirname(here), "..");

/** 生产闸门必须覆盖的内置可启用规则包；缺 registration 也视为闸门失败。 */
const REQUIRED_RULE_IDS = ["xiaoliu-v1", "xiaoliu-v1.1", "jiushen-v1"];

function resolveSpec(fromFile, spec) {
  const base = resolve(dirname(fromFile), spec);
  for (const candidate of [base, `${base}.ts`, join(base, "index.ts")]) {
    if (existsSync(candidate)) return candidate;
  }
  throw new Error(`无法解析模块 ${spec}（自 ${fromFile}）`);
}

function transpile(abs) {
  const { outputText } = ts.transpileModule(readFileSync(abs, "utf8"), {
    fileName: abs,
    compilerOptions: {
      module: ts.ModuleKind.ESNext,
      target: ts.ScriptTarget.ES2022,
      isolatedModules: true,
    },
  });
  return outputText;
}

function toDataUrl(code) {
  return `data:text/javascript;base64,${Buffer.from(code, "utf8").toString("base64")}`;
}

const RELATIVE_SPEC = /(?:from|import)\s*["'](\.[^"']*)["']/g;

/** 把 TS 源码图转成 data: URL 模块图，便于在 Node < 22.18 上直接加载工程源码。 */
function prepare(entry) {
  const files = new Map();
  const visiting = new Set();

  // DFS 后序：同层依赖（v1.1 复用 v1）也能保证依赖先于引用者生成 URL。
  function visit(abs) {
    if (files.has(abs) || visiting.has(abs)) return;
    visiting.add(abs);
    const code = transpile(abs);
    const deps = new Map();
    for (const match of code.matchAll(RELATIVE_SPEC)) {
      const target = resolveSpec(abs, match[1]);
      deps.set(match[1], target);
      visit(target);
    }
    visiting.delete(abs);
    files.set(abs, { code, deps });
  }

  visit(resolve(entry));

  const urls = new Map();
  for (const [abs, info] of files) {
    let code = info.code;
    for (const [spec, target] of info.deps) {
      const url = urls.get(target);
      if (!url) throw new Error(`模块 ${target} 未被预处理`);
      code = code.replaceAll(`"${spec}"`, JSON.stringify(url)).replaceAll(`'${spec}'`, JSON.stringify(url));
    }
    urls.set(abs, toDataUrl(code));
  }
  return urls;
}

async function loadTs(entry) {
  const abs = resolve(entry);
  const urls = prepare(abs);
  return import(urls.get(abs));
}

/**
 * 规则包核验闸门：CI 命令行与 Vite buildStart 共用同一份实现。
 * 生产模式校验 ALL_RULE_PACKS 中全部内置包的结构与 verified 状态；
 * packs 覆盖项仅用于测试「某包被退回未核验时构建必须失败」。
 */
export async function verifyRulePacks(options = {}) {
  const { allowUnverified = false, log = () => {}, packs: packOverride } = options;
  const failures = [];
  const report = (label, issues) => {
    if (issues.length === 0) {
      log(`  ✓ ${label}`);
      return;
    }
    failures.push(`${label}: ${issues.join("；")}`);
    log(`  ✗ ${label}`);
    for (const issue of issues) log(`      ${issue}`);
  };

  const rules = await loadTs(join(root, "src/core/divination/rules.ts"));
  const { ALL_RULE_PACKS, DEFAULT_RULE_ID, checkRulePack } = rules;

  if (!Array.isArray(ALL_RULE_PACKS) || typeof checkRulePack !== "function") {
    throw new Error("rules.ts 未导出 ALL_RULE_PACKS / checkRulePack");
  }

  const packs = Array.isArray(packOverride) ? packOverride : ALL_RULE_PACKS;

  log("规则包结构校验：");
  for (const pack of packs) {
    report(`ALL_RULE_PACKS 中的 ${String(pack?.id)}`, checkRulePack(pack));
  }

  // 目录扫描可发现未注册的实验包，防止文件遗落；发布闸门仍只认 ALL_RULE_PACKS。
  const rulepackDir = join(root, "rulepacks");
  for (const file of readdirSync(rulepackDir).filter((name) => name.endsWith(".ts"))) {
    const abs = join(rulepackDir, file);
    const mod = await loadTs(abs);
    for (const [name, value] of Object.entries(mod)) {
      if (!value || typeof value !== "object" || Array.isArray(value) || !Array.isArray(value.palaces)) {
        continue;
      }
      report(`${file} 导出的 ${name}`, checkRulePack(value));
    }
  }

  log(allowUnverified ? "生产发布闸门（预览模式：允许未核验）" : "生产发布闸门：");

  const registeredIds = new Set(packs.map((pack) => String(pack?.id)));
  const missing = REQUIRED_RULE_IDS.filter((id) => !registeredIds.has(id));
  for (const id of missing) {
    failures.push(`必需规则包 ${id} 未在 ALL_RULE_PACKS 中注册`);
    log(`  ✗ 必需规则包 ${id} 未在 ALL_RULE_PACKS 中注册，生产构建被拦截`);
  }

  const unverified = packs.filter((pack) => pack?.verified !== true);
  if (unverified.length > 0) {
    for (const pack of unverified) {
      const id = String(pack?.id);
      const reason = `${id} 的 verified !== true，生产构建被拦截`;
      if (allowUnverified) {
        log(`  ! ${reason}；预览模式放行，产物不得发布`);
      } else {
        failures.push(reason);
        log(`  ✗ ${reason}`);
      }
    }
  } else if (missing.length === 0) {
    log(`  ✓ 全部 ${packs.length} 个内置规则包已核验（${[...registeredIds].join("、")}）`);
  }

  return {
    failures,
    ruleId: String(DEFAULT_RULE_ID),
    verified: unverified.length === 0 && missing.length === 0,
    allowUnverified,
    packIds: [...registeredIds],
  };
}

const isCli = process.argv[1] !== undefined && resolve(process.argv[1]) === here;
if (isCli) {
  const allowUnverified = process.argv.includes("--allow-unverified");
  const result = await verifyRulePacks({ allowUnverified, log: console.log });
  if (result.failures.length > 0) {
    console.error(`\n规则包闸门未通过（${result.failures.length} 项）：${result.failures.join("、")}`);
    process.exit(1);
  }
  console.log("\n规则包闸门通过");
}
