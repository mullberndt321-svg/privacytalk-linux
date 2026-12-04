// PrivacyTalk Desktop (Linux, Windows + macOS) – Electron-Hülle, die https://privacytalk.pages.dev lädt.
// Ohne Internet zeigt sie app/offline.html.
const { app, BrowserWindow, protocol, shell, session, dialog, desktopCapturer, Menu } = require('electron');
const path = require('path');
const fs = require('fs');

const APP_HOST = 'privacytalk';
const APP_ORIGIN = `app://${APP_HOST}`;            // nur für die Offline-Seite
const REMOTE_ORIGIN = 'https://privacytalk.pages.dev';
const REMOTE_URL = `${REMOTE_ORIGIN}/`;
const OFFLINE_URL = `${APP_ORIGIN}/offline.html`;
const APP_DIR = path.join(__dirname, 'app');

const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.webmanifest': 'application/manifest+json',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.gif': 'image/gif',
  '.webp': 'image/webp', '.svg': 'image/svg+xml', '.ico': 'image/x-icon',
  '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.wav': 'audio/wav',
  '.woff': 'font/woff', '.woff2': 'font/woff2', '.ttf': 'font/ttf'
};

// Eigenes Schema nur für die lokale Offline-Seite.
protocol.registerSchemesAsPrivileged([{
  scheme: 'app',
  privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true, stream: true, allowServiceWorkers: true }
}]);

if (process.platform === 'linux') {
  // Wayland/PipeWire (Bildschirmfreigabe) und automatische Wayland/X11-Wahl
  app.commandLine.appendSwitch('enable-features', 'WebRTCPipeWireCapturer');
  app.commandLine.appendSwitch('ozone-platform-hint', 'auto');
}
if (process.platform === 'win32') app.setAppUserModelId('app.privacytalk.desktop'); // Benachrichtigungen, Taskleiste

const T = {
  de: { share: 'Bildschirm teilen', pick: 'Was möchtest du teilen?', cancel: 'Abbrechen' },
  en: { share: 'Share screen', pick: 'What do you want to share?', cancel: 'Cancel' },
  ru: { share: 'Показ экрана', pick: 'Чем вы хотите поделиться?', cancel: 'Отмена' },
  uk: { share: 'Показ екрана', pick: 'Чим ви хочете поділитися?', cancel: 'Скасувати' }
};
const tr = () => T[(app.getLocale() || 'en').slice(0, 2)] || T.en;

const inOrigin = (u, o) => typeof u === 'string' && (u === o || u.startsWith(o + '/'));
const isOwn = (u) => inOrigin(u, REMOTE_ORIGIN) || inOrigin(u, APP_ORIGIN);
const PERMISSIONS = new Set(['media', 'notifications', 'clipboard-read', 'clipboard-sanitized-write', 'fullscreen', 'display-capture']);

function openExternal(url) {
  try {
    const u = new URL(url);
    if (['http:', 'https:', 'mailto:', 'tel:'].includes(u.protocol)) shell.openExternal(u.toString());
  } catch (_) { /* ungültige URL ignorieren */ }
}

let win = null;

function setupProtocol() {
  protocol.handle('app', async (request) => {
    try {
      const url = new URL(request.url);
      if (url.host !== APP_HOST) return new Response('Not found', { status: 404 });
      let rel = decodeURIComponent(url.pathname);
      if (rel === '/' || rel === '') rel = '/offline.html';
      const file = path.normalize(path.join(APP_DIR, rel));
      if (!file.startsWith(APP_DIR + path.sep)) return new Response('Forbidden', { status: 403 });
      const data = await fs.promises.readFile(file);
      const type = MIME[path.extname(file).toLowerCase()] || 'application/octet-stream';
      return new Response(data, { headers: { 'Content-Type': type } });
    } catch (_) {
      return new Response('Not found', { status: 404 }); // z. B. sw.js, falls nicht vorhanden
    }
  });
}

function setupSession() {
  const ses = session.defaultSession;
  ses.setPermissionRequestHandler((wc, permission, cb, details) => {
    cb(isOwn(details && details.requestingUrl) && PERMISSIONS.has(permission));
  });
  ses.setPermissionCheckHandler((wc, permission, origin) => isOwn(origin) && PERMISSIONS.has(permission));

  ses.setDisplayMediaRequestHandler(async (request, callback) => {
    try {
      const sources = await desktopCapturer.getSources({ types: ['screen', 'window'] });
      if (!sources.length) return callback({});
      const list = sources.slice(0, 8);
      const t = tr();
      const { response } = await dialog.showMessageBox(win, {
        type: 'question', title: t.share, message: t.pick,
        buttons: [...list.map((s) => s.name), t.cancel], cancelId: list.length, defaultId: 0
      });
      if (response >= list.length) return callback({});
      callback({ video: list[response] });
    } catch (_) { callback({}); }
  });
}

function createWindow() {
  win = new BrowserWindow({
    width: 1200, height: 800, minWidth: 420, minHeight: 600,
    backgroundColor: '#0f172a', title: 'PrivacyTalk',
    icon: path.join(__dirname, 'build', 'icon.png'),
    autoHideMenuBar: true, show: false,
    webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true, spellcheck: true, backgroundThrottling: false }
  });

  win.once('ready-to-show', () => win.show());
  win.on('closed', () => { win = null; });

  // Links und neue Fenster öffnen im Standardbrowser, die App selbst bleibt in ihrem Fenster
  win.webContents.setWindowOpenHandler(({ url }) => { openExternal(url); return { action: 'deny' }; });
  const guard = (e, url) => { if (!isOwn(url)) { e.preventDefault(); openExternal(url); } };
  win.webContents.on('will-navigate', guard);
  win.webContents.on('will-redirect', guard);

  // Kein Netz / Server nicht erreichbar -> Hinweis-Seite mit "Erneut versuchen"
  win.webContents.on('did-fail-load', (e, code, desc, url, isMainFrame) => {
    if (isMainFrame && code !== -3 && !inOrigin(url, APP_ORIGIN)) win.loadURL(OFFLINE_URL);
  });

  win.loadURL(REMOTE_URL);
}

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (win) { if (win.isMinimized()) win.restore(); win.show(); win.focus(); }
  });
  app.whenReady().then(() => {
    setupProtocol();
    setupSession();
    Menu.setApplicationMenu(Menu.buildFromTemplate([...(process.platform === 'darwin' ? [{ role: 'appMenu' }] : []), { role: 'editMenu' }, { role: 'viewMenu' }, { role: 'windowMenu' }]));
    createWindow();
    app.on('activate', () => { if (!win) createWindow(); });
  });
  app.on('window-all-closed', () => app.quit());
}
