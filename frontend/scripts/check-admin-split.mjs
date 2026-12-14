import { readFileSync } from "node:fs";

const manifest = JSON.parse(readFileSync("dist/.vite/manifest.json", "utf8"));
const ADMIN = "src/admin/AdminApp.tsx";

function fail(message) {
  console.error(`admin split FAILED: ${message}`);
  process.exit(1);
}

if (!manifest[ADMIN]?.isDynamicEntry) fail(`${ADMIN} không phải chunk tải động`);
if (!manifest["index.html"]) fail("manifest không có mục index.html");

// Mọi component antd đều kéo theo ConfigProvider, trong đó có tiền tố icon "anticon".
const ANTD_MARKER = "anticon";

/** Các chunk được nạp tĩnh, tính từ một mục trong manifest. */
function staticGraph(entry) {
  const seen = new Set();
  const queue = [entry];
  while (queue.length) {
    const key = queue.pop();
    if (seen.has(key)) continue;
    seen.add(key);
    queue.push(...(manifest[key]?.imports ?? []));
  }
  return seen;
}

const hasAntd = (keys) =>
  [...keys].some((key) => readFileSync(`dist/${manifest[key].file}`, "utf8").includes(ANTD_MARKER));

const customer = staticGraph("index.html");
if (customer.has(ADMIN)) fail("trang khách import tĩnh AdminApp");
if (hasAntd(customer)) fail("bundle đầu vào của trang khách chứa Ant Design");
// Nếu dấu nhận biết không còn đúng thì kiểm tra trên vô nghĩa: phải báo lỗi.
if (!hasAntd(staticGraph(ADMIN))) fail(`không thấy dấu "${ANTD_MARKER}" trong chunk admin`);

console.log("admin split OK");
