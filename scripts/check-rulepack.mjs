import { existsSync, readFileSync, readdirSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const allowUnverified = process.argv.includes("--allow-unverified");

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
  const queue = [resolve(entry)];
  while (queue.length > 0) {
    const abs = queue.shift();
    if (files.has(abs)) continue;
    const code = transpile(abs);
    const deps = new Map();
    for (const match of code.matchAll(RELATIVE_SPEC)) {
      const target = resolveSpec(abs, match[1]);
      deps.set(match[1], target);
      queue.push(target);
    }
    files.set(abs, { code, deps });
  }

  const urls = new Map();
  // BFS 入队顺序保证父节点在前，反向遍历即为依赖在前的拓扑序
  for (const [abs, info] of [...files].reverse()) {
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

const failures = [];

function report(label, issues) {
  if (issues.length === 0) {
    console.log(`  ✓ ${label}`);
    return;
  }
  failures.push(label);
  console.log(`  ✗ ${label}`);
  for (const issue of issues) console.log(`      ${issue}`);
}

const rules = await loadTs(join(root, "src/core/divination/rules.ts"));
const { RULE_PACKS, DEFAULT_RULE_ID, checkRulePack } = rules;

if (!Array.isArray(RULE_PACKS) || typeof checkRulePack !== "function") {
  console.error("rules.ts 未导出 RULE_PACKS / checkRulePack");
  process.exit(2);
}

console.log("规则包结构校验：");
for (const pack of RULE_PACKS) {
  report(`RULE_PACKS 中的 ${String(pack?.id)}`, checkRulePack(pack));
}

const rulepackDir = join(root, "rulepacks");
for (const file of readdirSync(rulepackDir).filter((name) => name.endsWith(".ts"))) {
  const abs = join(rulepackDir, file);
  const mod = await loadTs(abs);
  for (const [name, value] of Object.entries(mod)) {
    if (!Array.isArray(value)) continue;
    report(
      `${file} 导出的 ${name}`,
      checkRulePack({ id: `${file}#${name}`, leapMonth: "same-month", verified: false, palaces: value }),
    );
  }
}

console.log(allowUnverified ? "生产发布闸门（预览模式：允许未核验）" : "生产发布闸门：");
const defaultPack = RULE_PACKS.find((pack) => pack?.id === DEFAULT_RULE_ID);
if (!defaultPack) {
  failures.push("默认规则包缺失");
  console.log(`  ✗ 默认规则包 ${String(DEFAULT_RULE_ID)} 未在 RULE_PACKS 中注册`);
} else if (defaultPack.verified !== true) {
  if (allowUnverified) {
    console.log(`  ! 默认规则包 ${defaultPack.id} 的 verified !== true；预览模式放行，产物不得发布`);
  } else {
    failures.push("默认规则包未核验");
    console.log(`  ✗ 默认规则包 ${defaultPack.id} 的 verified !== true，生产构建被拦截`);
  }
} else {
  console.log(`  ✓ 默认规则包 ${defaultPack.id} 已核验`);
}

if (failures.length > 0) {
  console.error(`\n规则包闸门未通过（${failures.length} 项）：${failures.join("、")}`);
  process.exit(1);
}

console.log("\n规则包闸门通过");
