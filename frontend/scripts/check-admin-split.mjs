import { readFileSync } from "node:fs";

const manifest = JSON.parse(readFileSync("dist/.vite/manifest.json", "utf8"));
const ADMIN = "src/admin/AdminApp.tsx";

function fail(message) {
  console.error(`admin split FAILED: ${message}`);
  process.exit(1);
}

if (!manifest[ADMIN]?.isDynamicEntry) fail(`${ADMIN} không phải chunk tải động`);
if (!manifest["index.html"]) fail("manifest không có mục index.html");

const seen = new Set();
const queue = ["index.html"];
while (queue.length) {
  const key = queue.pop();
  if (key === ADMIN) fail("trang khách import tĩnh AdminApp");
  if (seen.has(key)) continue;
  seen.add(key);
  queue.push(...(manifest[key]?.imports ?? []));
}

console.log("admin split OK");
