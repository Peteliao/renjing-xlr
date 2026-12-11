// 构建期从 opencc-js 生成项目用字的简繁词组表，避免把 1.1MB 词典打进前端产物。
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { Converter } from "opencc-js";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const full = Converter({ from: "cn", to: "tw" });

function walk(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const abs = join(dir, entry.name);
    return entry.isDirectory() ? walk(abs) : [abs];
  });
}

const files = [...walk(join(root, "src")), ...walk(join(root, "rulepacks"))].filter((file) =>
  /\.(?:vue|ts)$/.test(file),
);
const source = files.map((file) => readFileSync(file, "utf8")).join("\n");
const runs = [...new Set([...source.matchAll(/[\u4e00-\u9fff]+/g)].map((match) => match[0]))];
const chars = {};

for (const char of new Set(runs.join(""))) {
  const converted = full(char);
  if ([...converted].length === 1) chars[char] = converted;
}

const byChar = (text) => [...text].map((char) => chars[char] ?? char).join("");
// 只保留逐字转换会出错的词组，其余靠字表即可，显著缩小前端产物。
const phrases = Object.fromEntries(
  runs.filter((run) => byChar(run) !== full(run)).map((run) => [run, full(run)]),
);

const lengths = [...new Set(Object.keys(phrases).map((run) => run.length))].sort((a, b) => b - a);
function convert(text) {
  let result = "";
  for (let index = 0; index < text.length; ) {
    const matched = lengths.find((length) => phrases[text.slice(index, index + length)] !== undefined);
    if (matched !== undefined) {
      result += phrases[text.slice(index, index + matched)];
      index += matched;
      continue;
    }
    const char = text[index];
    result += chars[char] ?? char;
    index += 1;
  }
  return result;
}

for (const run of runs) {
  if (convert(run) !== full(run)) {
    console.error(`简繁词组表校验失败：${run}`);
    process.exit(1);
  }
}

const out = join(root, "src", "ui", "locale-map.json");
writeFileSync(out, `${JSON.stringify({ phrases, chars }, null, 2)}\n`);
console.log(`已生成 ${out}（${Object.keys(phrases).length} 条词组覆盖，${Object.keys(chars).length} 字）`);
