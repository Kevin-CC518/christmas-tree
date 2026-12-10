const { spawn } = require('child_process');
const http = require('http');
const fs = require('fs');
const os = require('os');
const path = require('path');

const rootDir = path.resolve(__dirname, '..');
const defaultExe =
  process.platform === 'win32'
    ? path.join(rootDir, 'release', 'win-unpacked', 'Live Memory Wallpaper.exe')
    : process.platform === 'darwin'
      ? path.join(rootDir, 'release', 'mac', 'Live Memory Wallpaper.app', 'Contents', 'MacOS', 'Live Memory Wallpaper')
      : path.join(rootDir, 'release', 'linux-unpacked', 'live-memory-wallpaper');

const exePath = process.argv[2] || defaultExe;
const port = 9333;

if (!fs.existsSync(exePath)) {
  console.error(`[smoke] app not found: ${exePath}`);
  console.error('[smoke] run "npm run build:electron" first, or pass the executable path');
  process.exit(1);
}

if (typeof WebSocket === 'undefined') {
  console.error('[smoke] Node.js >= 22 is required (global WebSocket)');
  process.exit(1);
}

const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'live-memory-wallpaper-smoke-'));
let child = null;
let finished = false;

function cleanup(code) {
  if (finished) return;
  finished = true;
  try {
    if (child && !child.killed) child.kill();
  } catch {
    // ignore
  }
  if (child && process.platform === 'win32') {
    spawn('taskkill', ['/pid', String(child.pid), '/t', '/f'], { stdio: 'ignore' });
  }
  try {
    fs.rmSync(userDataDir, { recursive: true, force: true });
  } catch {
    // ignore
  }
  setTimeout(() => process.exit(code), 800);
}

function getJson(url) {
  return new Promise((resolve, reject) => {
    const req = http.get(url, (res) => {
      let data = '';
      res.on('data', (chunk) => { data += chunk; });
      res.on('end', () => {
        try {
          resolve(JSON.parse(data));
        } catch (err) {
          reject(err);
        }
      });
    });
    req.on('error', reject);
    req.setTimeout(2000, () => req.destroy(new Error('request timeout')));
  });
}

async function waitForTarget(timeoutMs = 30000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const targets = await getJson(`http://127.0.0.1:${port}/json/list`);
      const page = targets.find((target) => target.type === 'page' && target.webSocketDebuggerUrl);
      if (page) return page;
    } catch {
      // app still starting
    }
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  throw new Error('renderer target not found');
}

function evaluate(wsUrl, expression) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(wsUrl);
    const timer = setTimeout(() => {
      try { ws.close(); } catch {}
      reject(new Error('WebSocket evaluate timeout'));
    }, 10000);

    ws.onopen = () => {
      ws.send(JSON.stringify({
        id: 1,
        method: 'Runtime.evaluate',
        params: { expression, returnByValue: true, awaitPromise: true },
      }));
    };
    ws.onmessage = (event) => {
      const message = JSON.parse(event.data);
      if (message.id !== 1) return;
      clearTimeout(timer);
      try { ws.close(); } catch {}
      if (message.error) {
        reject(new Error(message.error.message));
      } else {
        resolve(message.result?.result?.value);
      }
    };
    ws.onerror = () => {
      clearTimeout(timer);
      reject(new Error('WebSocket error'));
    };
  });
}

(async () => {
  console.log(`[smoke] launching ${exePath}`);
  child = spawn(exePath, [`--remote-debugging-port=${port}`, `--user-data-dir=${userDataDir}`], {
    stdio: 'ignore',
  });

  child.on('exit', (code) => {
    if (!finished && code !== 0) {
      console.error(`[smoke] app exited early with code ${code}`);
      cleanup(1);
    }
  });

  try {
    const target = await waitForTarget();
    await new Promise((resolve) => setTimeout(resolve, 4000));

    const result = await evaluate(
      target.webSocketDebuggerUrl,
      `(() => {
        const canvas = document.querySelector('canvas');
        return {
          electronAPI: !!window.electronAPI,
          canvas: !!canvas,
          canvasWidth: canvas ? canvas.width : 0,
          canvasHeight: canvas ? canvas.height : 0,
          settingsLoaded: !!(window.electronAPI && window.electronAPI.getSettings),
        };
      })()`
    );

    console.log('[smoke] renderer state:', result);

    if (!result?.electronAPI || !result?.canvas || !result?.canvasWidth || !result?.canvasHeight) {
      throw new Error('canvas or electron bridge not ready');
    }

    const logFile = path.join(userDataDir, 'logs', 'main.log');
    if (fs.existsSync(logFile)) {
      const logText = fs.readFileSync(logFile, 'utf8').trim();
      if (logText) console.log(`[smoke] main log:\n${logText}`);
    }

    console.log('[smoke] PASS');
    cleanup(0);
  } catch (err) {
    console.error('[smoke] FAIL:', err.message || err);
    cleanup(1);
  }
})();
