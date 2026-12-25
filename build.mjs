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
import { publicCatalog } from './server/school-db.mjs';
import { routes } from "./js/routes.js";
import { buildExamCatalog } from "./tools/build-exam-catalog.mjs";

const root = path.dirname(fileURLToPath(import.meta.url));
await buildExamCatalog(root);
const {version} = JSON.parse(await readFile(path.join(root, 'package.json'), 'utf8'));
const html = (title, page) => `<!doctype html>
<html lang="vi" data-theme="dark">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="theme-color" content="#0c1012">
  <meta name="description" content="TimeLine — Khám phá lịch sử qua trục thời gian tương tác, sơ đồ nhân quả và thử thách kiến thức.">
  <title>${title} · TimeLine</title>
  <link rel="icon" href="./assets/favicon.svg" type="image/svg+xml">
  <link rel="preload" href="./assets/fonts/PlayfairDisplay.ttf" as="font" type="font/ttf" crossorigin>
  <link rel="preload" href="./assets/fonts/BeVietnamPro-Regular.ttf" as="font" type="font/ttf" crossorigin>
  <link rel="stylesheet" href="./css/style.css?v=${version}">
  <link rel="stylesheet" href="./css/student.css?v=${version}">
  <link rel="stylesheet" href="./css/manage.css?v=${version}">
  <link rel="stylesheet" href="./css/editorial.css?v=${version}">
  <link rel="stylesheet" href="./css/museum.css?v=${version}">
  <link rel="stylesheet" href="./css/insights.css?v=${version}">
  <link rel="stylesheet" href="./css/visual-system.css?v=${version}">
  <link rel="stylesheet" href="./css/motion.css?v=${version}">
  <link rel="stylesheet" href="./css/ai-chat.css?v=${version}">
  <link rel="stylesheet" href="./css/exam-prep.css?v=${version}">
  <link rel="stylesheet" href="./css/practice.css?v=${version}">
  <script type="module" src="./js/app.js?v=${version}"></script>
</head>
<body data-page="${page}">
  <a class="skip-link" href="#main-content">Chuyển đến nội dung chính</a>
  <div id="app"><div class="boot-screen"><span class="boot-seal">時</span><h1>TimeLine</h1><p>Đang mở những trang sử…</p></div></div>
  <div id="toast-host" aria-live="polite"></div>
  <noscript>Vui lòng bật JavaScript để sử dụng trục thời gian tương tác.</noscript>
</body>
</html>
`;
for (const route of routes)
  await writeFile(path.join(root, `${route.id}.html`), html(route.title, route.id));
const destination = path.join(root, "dist");
await mkdir(destination, { recursive: true });
await writeFile(path.join(destination, ".nojekyll"), "");
for (const name of ["assets", "css", "js"])
  await cp(path.join(root, name), path.join(destination, name), {
    recursive: true,
  });
// Version the entire ES module graph, including children of the entrypoint.
// A changed HTML script query alone leaves cached child modules stale on Pages.
for (const entry of await readdir(path.join(destination, 'js'))) {
  if (!entry.endsWith('.js')) continue;
  const file = path.join(destination, 'js', entry);
  const source = await readFile(file, 'utf8');
  const revised = source
    .replace(/(\bfrom\s*['"])(\.{1,2}\/[^'"?]+\.js)(?:\?[^'"]*)?(['"])/g, `$1$2?v=${version}$3`)
    .replace(/(\bimport\s*\(\s*['"])(\.{1,2}\/[^'"?]+\.js)(?:\?[^'"]*)?(['"])/g, `$1$2?v=${version}$3`);
  await writeFile(file, revised);
}
for (const route of routes)
  await cp(
    path.join(root, `${route.id}.html`),
    path.join(destination, `${route.id}.html`),
  );
await cp(path.join(root, "assets/data/seed.json"), path.join(root, "db.json"));
const db = JSON.parse(await readFile(path.join(root, "db.json"), "utf8"));
await writeFile(path.join(destination, 'assets/data/seed.json'), JSON.stringify(publicCatalog(db), null, 2));
if (!Array.isArray(db.events) || !db.events.length)
  throw new Error("Missing event records");
let lines = 0;
let files = 0;
async function count(dir) {
  for (const item of await readdir(dir, { withFileTypes: true })) {
    if (["dist", "node_modules", ".git", ".preview", ".timeline-data", "qoder-dist"].includes(item.name)) continue;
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
  version,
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
