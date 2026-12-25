/* Own the preview server and test processes; do not attach to a user browser. */
const { spawn } = require('node:child_process');
const { access } = require('node:fs/promises');
const http = require('node:http');
const net = require('node:net');
const path = require('node:path');

const {schoolEnv,prepare} = require('./support/school.cjs');
const root = path.resolve(__dirname, '..');
const args = process.argv.slice(2);
const motion = args.includes('--motion');
const only = args.find(arg => arg.startsWith('--only='))?.slice(7).split(',');
const forwarded = args.filter(arg => arg !== '--motion' && !arg.startsWith('--only='));
const allowedFiles = ['browser-upgrade.cjs', 'browser-media.cjs', 'browser-curated.cjs', 'browser-catalog.cjs', 'curriculum-browser.cjs', 'responsive-browser.cjs', 'browser-archive5.cjs', 'ai-chat-browser.cjs', 'exam-browser.cjs', 'practice-browser.cjs', 'school-browser.cjs'];
if (only?.some(file => !allowedFiles.includes(file))) throw new Error('Unknown browser suite requested.');
const files = motion ? ['motion-browser.cjs'] : only || allowedFiles;
let server;
let activeTest;
let interrupted;

function freePort() {
  return new Promise((resolve, reject) => {
    const socket = net.createServer();
    socket.once('error', reject);
    socket.listen(0, '127.0.0.1', () => {
      const port = socket.address().port;
      socket.close(error => error ? reject(error) : resolve(port));
    });
  });
}

function probe(url) {
  return new Promise(resolve => {
    const request = http.get(url, response => {
      response.resume();
      resolve(response.statusCode === 200);
    });
    request.setTimeout(500, () => request.destroy());
    request.once('error', () => resolve(false));
  });
}

function stop(child) {
  if (!child?.pid || child.exitCode !== null || child.signalCode !== null) return Promise.resolve();
  return new Promise(resolve => {
    const timer = setTimeout(() => child.kill('SIGKILL'), 3000);
    child.once('exit', () => { clearTimeout(timer); resolve(); });
    child.kill('SIGTERM');
  });
}

async function startServer() {
  await access(path.join(root, 'dist', 'index.html')).catch(() => {
    throw new Error('Missing dist/index.html. Run npm run build before browser tests.');
  });
  // Closing the reservation before spawn creates a small port race; retry only
  // when another process takes that port rather than connecting to that process.
  for (let attempt = 0; attempt < 3; attempt++) {
    const port = await freePort();
    const base = `http://127.0.0.1:${port}/`;
    let output = '';
    let spawnError;
    server = spawn(process.execPath, ['server.mjs', '--dist', '--port', String(port)], {
      cwd: root, env: {...process.env,...schoolEnv}, stdio: ['ignore', 'pipe', 'pipe'],
    });
    server.once('error', error => { spawnError = error; });
    server.stdout.on('data', data => { output += data; });
    server.stderr.on('data', data => { output += data; });
    const deadline = Date.now() + 30000;
    while (Date.now() < deadline && !interrupted) {
      if (spawnError) throw spawnError;
      if (server.exitCode !== null || server.signalCode !== null) break;
      if (output.includes(`TimeLine ready: http://127.0.0.1:${port}`) && await probe(new URL('index.html', base))) {
        return base;
      }
      await new Promise(resolve => setTimeout(resolve, 100));
    }
    await stop(server);
    if (interrupted) throw new Error(`Browser tests interrupted by ${interrupted}.`);
    if (!output.includes('EADDRINUSE')) {
      throw new Error(`Preview server did not become ready.\n${output.trim()}`);
    }
  }
  throw new Error('Could not reserve a free loopback port after three attempts.');
}

function runTest(file, env) {
  return new Promise((resolve, reject) => {
    console.log(`\nRunning ${file}`);
    activeTest = spawn(process.execPath, [path.join(__dirname, file), ...forwarded], {
      cwd: root, env, stdio: 'inherit',
    });
    activeTest.once('error', reject);
    activeTest.once('exit', (code, signal) => {
      activeTest = undefined;
      if (code === 0) resolve();
      else reject(new Error(`${file} failed (${signal || `exit ${code}`}).`));
    });
  });
}

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => {
    interrupted = signal;
    activeTest?.kill('SIGTERM');
    server?.kill('SIGTERM');
  });
}

(async () => {
  try {
    let base = process.env.TIMELINE_BASE;
    if (base) {
      const url = new URL(base);
      if (!['http:', 'https:'].includes(url.protocol)) throw new Error('TIMELINE_BASE must use HTTP or HTTPS.');
      if (!url.pathname.endsWith('/')) url.pathname += '/';
      base = url.href;
    } else {
      base = await startServer();
    }
    console.log(`Browser test target: ${base}`);
    const env = { ...process.env, TIMELINE_BASE: base };
    if (server && !motion) env.TIMELINE_TEST_PASSWORD = await prepare(base);
    for (const file of files) {
      if (interrupted) throw new Error(`Browser tests interrupted by ${interrupted}.`);
      await runTest(file, env);
    }
  } catch (error) {
    console.error(error.message);
    process.exitCode = interrupted === 'SIGINT' ? 130 : interrupted === 'SIGTERM' ? 143 : 1;
  } finally {
    await stop(activeTest);
    await stop(server);
  }
})();
