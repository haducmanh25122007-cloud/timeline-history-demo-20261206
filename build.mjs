import {
  mkdir,
  readFile,
  writeFile,
  cp,
  readdir,
  stat,
} from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { routes } from "./js/routes.js";

const root = path.dirname(fileURLToPath(import.meta.url));
const html = (title) => `<!doctype html>
<html lang="vi">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="theme-color" content="#8e3830">
  <meta name="description" content="TimeLine — Khám phá lịch sử qua trục thời gian tương tác, sơ đồ nhân quả và thử thách kiến thức.">
  <title>${title} · TimeLine</title>
  <link rel="icon" href="./assets/favicon.svg" type="image/svg+xml">
  <link rel="stylesheet" href="./css/style.css">
  <link rel="stylesheet" href="./css/student.css">
  <link rel="stylesheet" href="./css/manage.css">
  <link rel="stylesheet" href="./css/editorial.css">
  <link rel="stylesheet" href="./css/museum.css">
  <link rel="stylesheet" href="./css/insights.css">
  <script type="module" src="./js/app.js"></script>
</head>
<body>
  <a class="skip-link" href="#main-content">Chuyển đến nội dung chính</a>
  <div id="app"><div class="boot-screen"><span class="boot-seal">時</span><h1>TimeLine</h1><p>Đang mở những trang sử…</p></div></div>
  <div id="toast-host" aria-live="polite"></div>
  <noscript>Vui lòng bật JavaScript để sử dụng trục thời gian tương tác.</noscript>
</body>
</html>
`;
for (const route of routes)
  await writeFile(path.join(root, `${route.id}.html`), html(route.title));
const destination = path.join(root, "dist");
await mkdir(destination, { recursive: true });
await writeFile(path.join(destination, ".nojekyll"), "");
for (const name of ["assets", "css", "js"])
  await cp(path.join(root, name), path.join(destination, name), {
    recursive: true,
  });
for (const route of routes)
  await cp(
    path.join(root, `${route.id}.html`),
    path.join(destination, `${route.id}.html`),
  );
await cp(path.join(root, "assets/data/seed.json"), path.join(root, "db.json"));
const db = JSON.parse(await readFile(path.join(root, "db.json"), "utf8"));
if (!Array.isArray(db.events) || !db.events.length)
  throw new Error("Missing event records");
let lines = 0;
let files = 0;
async function count(dir) {
  for (const item of await readdir(dir, { withFileTypes: true })) {
    if (["dist", "node_modules", ".git"].includes(item.name)) continue;
    const full = path.join(dir, item.name);
    if (item.isDirectory()) await count(full);
    else if (
      /\.(js|mjs|css|html|json|svg)$/.test(item.name) &&
      item.name !== "db.json"
    ) {
      lines += (await readFile(full, "utf8")).split("\n").length;
      files++;
    }
  }
}
await count(root);
const report = {
  routes: routes.length,
  events: db.events.length,
  questions: db.quizQuestions.length,
  sourceFiles: files,
  sourceLines: lines,
  builtAt: new Date().toISOString(),
};
await writeFile(
  path.join(root, "build-report.json"),
  JSON.stringify(report, null, 2),
);
console.log(JSON.stringify(report, null, 2));
