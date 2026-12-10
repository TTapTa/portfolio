// Скриншоты для README: headless Chrome + CDP, без библиотек.
//
// Запуск:
//   node tools/screenshots.js
//   node tools/screenshots.js --out docs/img --width 1280
//
// Нужен установленный Chrome или Edge. Скрипт сам его найдёт.

import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DEMO = 'file:///' + path.join(ROOT, 'demo', 'index.html').replace(/\\/g, '/');

const argv = process.argv.slice(2);
const arg = (name, def) => {
  const i = argv.indexOf('--' + name);
  return i === -1 ? def : argv[i + 1];
};

const OUT_DIR = path.resolve(ROOT, arg('out', 'docs/img'));
const WIDTH = Number(arg('width', 1280));
const HEIGHT = Number(arg('height', 900));
const PORT = Number(arg('port', 9333));

const CANDIDATES = [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
];

const browserPath = CANDIDATES.find((p) => fs.existsSync(p));
if (!browserPath) {
  console.error('Не нашёл Chrome или Edge. Укажи путь вручную в tools/screenshots.js');
  process.exit(1);
}

/* ---------------------------- кадры ---------------------------- */

// cards — сколько карточек оставить на странице-каталоге (остальные не нужны на картинке)
const SHOTS = [
  { name: 'site-home', hash: '#/', cards: 6 },
  { name: 'site-recipes', hash: '#/recipes', cards: 6 },
  { name: 'site-recipe', hash: '#/recipe/936' },
  { name: 'site-products', hash: '#/products', cards: 6 },
  { name: 'site-product', hash: '#/product/28' },
];

/* ---------------------------- браузер ---------------------------- */

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function waitForDevtools(port, attempts = 60) {
  for (let i = 0; i < attempts; i++) {
    try {
      const res = await fetch(`http://127.0.0.1:${port}/json/version`);
      if (res.ok) return await res.json();
    } catch {
      /* ещё не поднялся */
    }
    await sleep(250);
  }
  throw new Error('Chrome не отдал devtools-порт');
}

function connect(wsUrl) {
  const ws = new WebSocket(wsUrl);
  let nextId = 1;
  const pending = new Map();
  const listeners = new Map();

  ws.addEventListener('message', (event) => {
    const msg = JSON.parse(event.data);
    if (msg.id && pending.has(msg.id)) {
      const { resolve, reject } = pending.get(msg.id);
      pending.delete(msg.id);
      msg.error ? reject(new Error(msg.error.message)) : resolve(msg.result);
      return;
    }
    for (const fn of listeners.get(msg.method) || []) fn(msg.params);
  });

  const ready = new Promise((resolve, reject) => {
    ws.addEventListener('open', resolve, { once: true });
    ws.addEventListener('error', () => reject(new Error('не подключился к Chrome')), { once: true });
  });

  const send = (method, params = {}) =>
    new Promise((resolve, reject) => {
      const id = nextId++;
      pending.set(id, { resolve, reject });
      ws.send(JSON.stringify({ id, method, params }));
    });

  const once = (method) =>
    new Promise((resolve) => {
      const list = listeners.get(method) || [];
      const fn = (params) => {
        listeners.set(method, (listeners.get(method) || []).filter((f) => f !== fn));
        resolve(params);
      };
      listeners.set(method, [...list, fn]);
    });

  return { ready, send, once, close: () => ws.close() };
}

/* ---------------------------- съёмка ---------------------------- */

const userDataDir = path.join(os.tmpdir(), 'shoot-chrome-' + Date.now());
const chrome = spawn(
  browserPath,
  [
    '--headless=new',
    '--disable-gpu',
    '--hide-scrollbars',
    '--no-first-run',
    '--no-default-browser-check',
    '--allow-file-access-from-files',
    `--user-data-dir=${userDataDir}`,
    `--remote-debugging-port=${PORT}`,
    `--window-size=${WIDTH},${HEIGHT}`,
    'about:blank',
  ],
  { stdio: 'ignore' }
);

try {
  await waitForDevtools(PORT);

  const targets = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();
  const page = targets.find((t) => t.type === 'page');
  if (!page) throw new Error('в Chrome нет вкладки');

  const cdp = connect(page.webSocketDebuggerUrl);
  await cdp.ready;

  await cdp.send('Page.enable');
  await cdp.send('Runtime.enable');
  await cdp.send('Emulation.setDeviceMetricsOverride', {
    width: WIDTH,
    height: HEIGHT,
    deviceScaleFactor: 1,
    mobile: false,
  });

  fs.mkdirSync(OUT_DIR, { recursive: true });

  // hash-роутер не перезагружает страницу, поэтому грузимся один раз
  const firstLoad = cdp.once('Page.loadEventFired');
  await cdp.send('Page.navigate', { url: DEMO + (SHOTS[0]?.hash || '') });
  await firstLoad;
  await sleep(800);

  for (const [index, shot] of SHOTS.entries()) {
    if (index > 0) {
      await cdp.send('Runtime.evaluate', { expression: `location.hash = ${JSON.stringify(shot.hash)}` });
      await sleep(800); // hash-роутер + картинки
    }

    if (shot.cards) {
      await cdp.send('Runtime.evaluate', {
        expression: `document.querySelectorAll('.card').forEach((el, i) => { if (i >= ${shot.cards}) el.remove() });`,
      });
    }

    // высота страницы: сама страница может быть выше окна
    const { result } = await cdp.send('Runtime.evaluate', {
      expression: 'Math.ceil(document.documentElement.scrollHeight)',
      returnByValue: true,
    });

    const { data } = await cdp.send('Page.captureScreenshot', {
      format: 'png',
      captureBeyondViewport: true,
      clip: { x: 0, y: 0, width: WIDTH, height: result.value, scale: 1 },
    });

    const file = path.join(OUT_DIR, `${shot.name}.png`);
    fs.writeFileSync(file, Buffer.from(data, 'base64'));
    console.log(`✓ ${shot.name}.png — ${WIDTH}×${result.value}, ${(data.length * 0.75 / 1024).toFixed(0)} КБ`);
  }

  cdp.close();
} finally {
  chrome.kill();
  await sleep(400);
  fs.rmSync(userDataDir, { recursive: true, force: true });
}
