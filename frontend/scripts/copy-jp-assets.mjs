import { cpSync, existsSync, mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";

const require = createRequire(path.resolve("../extension/package.json"));
const target = path.resolve("public/jp");

const sources = [
  { from: path.join(path.dirname(require.resolve("kuromoji/package.json")), "dict"), to: "kuromoji" },
  { from: path.resolve("../extension/public/dict"), to: "dict" },
];

for (const { from, to } of sources) {
  if (!existsSync(from)) {
    console.warn(`[jp-assets] ${from} is missing; the book reader cannot analyse text until it exists`);
    continue;
  }
  mkdirSync(path.join(target, to), { recursive: true });
  cpSync(from, path.join(target, to), { recursive: true });
  console.log(`[jp-assets] ${to} ready in public/jp/${to}`);
}
