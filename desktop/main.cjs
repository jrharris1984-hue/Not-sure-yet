const { app, BrowserWindow, dialog } = require('electron');
const { spawn, execFile } = require('node:child_process');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');

let backendProcess;
let ollamaProcess;
let comfyProcess;
let staticServer;

const PORT = 3013;
const API_PORT = 8013;
const dataDir = path.join(app.getPath('userData'), 'data');

function startProcess(executable, args, env = {}) {
  if (!executable || !fs.existsSync(executable)) return null;
  return spawn(executable, args, { detached: false, windowsHide: true, env: { ...process.env, ...env } });
}

function resolveOllama() {
  const candidates = [
    process.env.OLLAMA_EXE,
    path.join(process.env.LOCALAPPDATA || '', 'Programs', 'Ollama', 'ollama.exe'),
    path.join(process.env.ProgramFiles || '', 'Ollama', 'ollama.exe'),
  ];
  return candidates.find(candidate => candidate && fs.existsSync(candidate));
}

function resolveComfy() {
  const candidates = [
    process.env.COMFYUI_EXE,
    path.join(process.env.LOCALAPPDATA || '', 'Programs', 'Comfy Desktop', 'Comfy Desktop.exe'),
  ];
  return candidates.find(candidate => candidate && fs.existsSync(candidate));
}

function startServices() {
  fs.mkdirSync(dataDir, { recursive: true });
  const ollama = resolveOllama();
  if (ollama) ollamaProcess = startProcess(ollama, ['serve'], { OLLAMA_HOST: '127.0.0.1:11434' });
  const comfy = resolveComfy();
  if (comfy) comfyProcess = startProcess(comfy, []);
  const backend = path.join(process.resourcesPath, 'backend', 'UltraStudioBackend.exe');
  backendProcess = startProcess(backend, [], {
    ULTRA_STUDIO_DESKTOP: '1',
    ULTRA_STUDIO_STORAGE: 'sqlite',
    ULTRA_STUDIO_DATA_DIR: dataDir,
    ULTRA_STUDIO_SQLITE_PATH: path.join(dataDir, 'ultra-studio.sqlite3'),
    COMFYUI_URL: 'http://127.0.0.1:8188',
    OLLAMA_URL: 'http://127.0.0.1:11434',
    COMFYUI_OUTPUT_DIR: path.join(dataDir, 'comfyui-output'),
    CORS_ORIGINS: `http://127.0.0.1:${PORT}`,
  });
}

function startStaticServer() {
  const root = path.join(process.resourcesPath, 'frontend');
  staticServer = http.createServer((req, res) => {
    const requestPath = decodeURIComponent((req.url || '/').split('?')[0]);
    const candidate = path.resolve(root, `.${requestPath === '/' ? '/index.html' : requestPath}`);
    const file = candidate.startsWith(root) && fs.existsSync(candidate) && fs.statSync(candidate).isFile() ? candidate : path.join(root, 'index.html');
    const ext = path.extname(file);
    const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.ico': 'image/x-icon' };
    res.setHeader('Content-Type', types[ext] || 'application/octet-stream');
    fs.createReadStream(file).on('error', () => { res.statusCode = 404; res.end(); }).pipe(res);
  }).listen(PORT, '127.0.0.1');
}

async function waitForBackend() {
  for (let attempt = 0; attempt < 60; attempt += 1) {
    try { const response = await fetch(`http://127.0.0.1:${API_PORT}/api/health`); if (response.ok) return true; } catch {}
    await new Promise(resolve => setTimeout(resolve, 500));
  }
  return false;
}

async function createWindow() {
  startServices();
  startStaticServer();
  const ready = await waitForBackend();
  if (!ready) await dialog.showMessageBox({ type: 'warning', title: 'Ultra Studio services', message: 'Ultra Studio opened, but the backend did not become ready. Check Ollama and ComfyUI, then retry.' });
  const window = new BrowserWindow({ width: 1440, height: 950, minWidth: 1000, minHeight: 700, backgroundColor: '#0b1117', webPreferences: { preload: path.join(__dirname, 'preload.cjs'), contextIsolation: true, nodeIntegration: false } });
  await window.loadURL(`http://127.0.0.1:${PORT}/create`);
}

function stopServices() {
  [backendProcess, ollamaProcess, comfyProcess].forEach(child => { if (child && !child.killed) child.kill(); });
  if (staticServer) staticServer.close();
}

app.whenReady().then(createWindow);
app.on('window-all-closed', () => { stopServices(); if (process.platform !== 'darwin') app.quit(); });
app.on('before-quit', stopServices);
