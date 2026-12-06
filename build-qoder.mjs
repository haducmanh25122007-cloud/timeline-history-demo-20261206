import { readFile, writeFile, mkdir, cp, readdir, rm } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { validatePublicOrigin } from './qoder-function/handler.mjs';

const root = path.dirname(fileURLToPath(import.meta.url));

export async function buildQoder({projectRoot = root, origin = ''} = {}) {
  const publicOrigin = validatePublicOrigin(origin);
  const output = path.join(projectRoot,'qoder-dist');
  const runtime = path.join(projectRoot,'.preview','qoder-function');
  await readFile(path.join(projectRoot,'dist','index.html'));
  // Both generated paths are fixed children of the requested project root.
  for (const generated of [output,runtime]) {
    const resolved = path.resolve(generated);
    if (!resolved.startsWith(path.resolve(projectRoot) + path.sep)) throw new Error('Generated path escapes project');
    await rm(resolved,{recursive:true,force:true});
    await mkdir(resolved,{recursive:true});
  }
  await cp(path.join(projectRoot,'dist'),output,{recursive:true});
  const frontendConfig = path.join(output,'js','ai-config.js');
  const source = await readFile(frontendConfig,'utf8');
  const expected = "export const AI_API_PATH_PREFIX = '/api/ai';";
  if (!source.includes(expected)) throw new Error('AI_API_PATH_PREFIX missing from built frontend; run the ordinary build first.');
  await writeFile(frontendConfig,source.replace(expected,"export const AI_API_PATH_PREFIX = '/functions/v1/app/ai';"));

  for (const name of ['qoder-function/handler.mjs','server/ai-service.mjs','server/history-context.mjs']) {
    await mkdir(path.dirname(path.join(runtime,name)),{recursive:true});
    await cp(path.join(projectRoot,name),path.join(runtime,name));
  }
  const seed = JSON.parse(await readFile(path.join(projectRoot,'assets/data/seed.json'),'utf8'));
  const curriculum = JSON.parse(await readFile(path.join(projectRoot,'assets/data/curriculum.json'),'utf8'));
  const catalog = {events:(seed.events || []).filter(item => item.status === 'published'),lessons:(curriculum.lessons || []).filter(item => !item.status || item.status === 'published')};
  await writeFile(path.join(runtime,'catalog.mjs'),`export const catalog = ${JSON.stringify(catalog)};\n`);
  await writeFile(path.join(runtime,'config.mjs'),`export const publicOrigin = ${JSON.stringify(publicOrigin)};\n`);
  await writeFile(path.join(runtime,'index.ts'),`import { createRequestHandler } from './qoder-function/handler.mjs';
import { catalog } from './catalog.mjs';
import { publicOrigin } from './config.mjs';

const env = {
  AI_PROVIDER: 'gemini',
  GEMINI_MODEL: 'gemini-3.1-flash-lite',
  GEMINI_API_KEY: Deno.env.get('GEMINI_API_KEY') || '',
};
Deno.serve(createRequestHandler({env,catalog,publicOrigin}));
`);
  const files = [];
  async function list(dir) { for (const item of await readdir(dir,{withFileTypes:true})) { const full = path.join(dir,item.name); if (item.isDirectory()) await list(full); else files.push(path.relative(runtime,full)); } }
  await list(runtime);
  const report = {webDirectory:'qoder-dist',functionDirectory:'.preview/qoder-function',publicOrigin,events:catalog.events.length,lessons:catalog.lessons.length,functionFiles:files,secretNames:['GEMINI_API_KEY'],databaseAccess:'none'};
  await writeFile(path.join(projectRoot,'.preview','qoder-build-report.json'),JSON.stringify(report,null,2));
  return report;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const index = process.argv.indexOf('--origin');
  if (index >= 0 && !process.argv[index + 1]) throw new Error('Missing HTTPS origin after --origin');
  console.log(JSON.stringify(await buildQoder({origin:index >= 0 ? process.argv[index + 1] : ''}),null,2));
}
