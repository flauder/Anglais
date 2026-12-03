import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const distDir = path.resolve(__dirname, "../dist");
const rootDir = path.resolve(__dirname, "../..");

const rootAssets = path.join(rootDir, "assets");
if (fs.existsSync(rootAssets)) {
  fs.rmSync(rootAssets, { recursive: true, force: true });
}

for (const entry of fs.readdirSync(distDir, { withFileTypes: true })) {
  const src = path.join(distDir, entry.name);
  const dst = path.join(rootDir, entry.name);
  if (entry.isDirectory()) {
    fs.cpSync(src, dst, { recursive: true });
  } else {
    fs.copyFileSync(src, dst);
  }
}

console.log("Synced dist/ -> repo root cleanly.");
