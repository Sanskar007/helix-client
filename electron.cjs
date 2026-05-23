const { app, BrowserWindow, ipcMain, session } = require('electron');
const path = require('path');

let mainWindow;

function createWindow() {
 
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 900,
    minHeight: 600,
    frame: false,
    
    // ─── THE FIXED CONFIGURATION ──────────────────────────────────────────
    transparent: false,             // CHANGE TO FALSE: Allows Windows 11 DWM to mask corners
    backgroundMaterial: 'acrylic',  // Set your default launch theme here ('acrylic' or 'mica')
    roundedCorners: true,           // Tells Windows to clip the window frame natively
    // ──────────────────────────────────────────────────────────────────────

    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      nodeIntegration: false,
      contextIsolation: true,
      webSecurity: false
    }
  });

  const isDev = !app.isPackaged;
  if (isDev) {
    mainWindow.loadURL('http://localhost:5173').catch((err) => {
      console.error('Failed to load dev URL, attempting local file...', err);
      mainWindow.loadFile(path.join(__dirname, 'dist', 'index.html'));
    });
    // Open DevTools in dev mode
    mainWindow.webContents.openDevTools();
  } else {
    mainWindow.loadFile(path.join(__dirname, 'dist', 'index.html'));
  }

  // Handle window control IPCs
  ipcMain.on('window-minimize', () => {
    if (mainWindow) mainWindow.minimize();
  });

  ipcMain.on('window-maximize', () => {
    if (mainWindow) {
      if (mainWindow.isMaximized()) {
        mainWindow.unmaximize();
      } else {
        mainWindow.maximize();
      }
    }
  });

  ipcMain.on('window-close', () => {
    if (mainWindow) mainWindow.close();
  });

  ipcMain.on('apply-theme', (event, theme) => {
    if (mainWindow) {
      if (theme === 'acrylic' || theme === 'mica') {
        mainWindow.setBackgroundMaterial(theme);
      } else {
        mainWindow.setBackgroundMaterial('none'); 
      }
    }
  });

  ipcMain.handle('window-is-maximized', () => {
    return mainWindow ? mainWindow.isMaximized() : false;
  });

  mainWindow.on('maximize', () => {
    mainWindow.webContents.send('window-maximized-change', true);
  });

  mainWindow.on('unmaximize', () => {
    mainWindow.webContents.send('window-maximized-change', false);
  });

  ipcMain.handle('fetch-gemini', async (event, { url, options }) => {
    try {
      const response = await fetch(url, options);
      const text = await response.text();
      return { ok: response.ok, status: response.status, text };
    } catch (err) {
      return { ok: false, error: err.message };
    }
  });

  ipcMain.on('gemini-stream-request', async (event, { id, url, options }) => {
    try {
      const res = await fetch(url, options);
      if (!res.ok) {
        event.sender.send(`gemini-stream-error-${id}`, `HTTP ${res.status}: ${await res.text()}`);
        return;
      }
      
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        event.sender.send(`gemini-stream-chunk-${id}`, decoder.decode(value, { stream: true }));
      }
      event.sender.send(`gemini-stream-end-${id}`);
    } catch (err) {
      event.sender.send(`gemini-stream-error-${id}`, err.message);
    }
  });

  // ─── Restore zoom shortcuts broken by frameless window ────────────────────
  mainWindow.webContents.on('before-input-event', (event, input) => {
    if (input.type !== 'keyDown') return;
    const ctrl = input.control || input.meta;
    if (!ctrl) return;

    const key = input.key;
    if (key === '+' || key === '=') {
      event.preventDefault();
      const current = mainWindow.webContents.getZoomLevel();
      mainWindow.webContents.setZoomLevel(Math.min(current + 0.5, 4.0));
    } else if (key === '-') {
      event.preventDefault();
      const current = mainWindow.webContents.getZoomLevel();
      mainWindow.webContents.setZoomLevel(Math.max(current - 0.5, -3.0));
    } else if (key === '0') {
      event.preventDefault();
      mainWindow.webContents.setZoomLevel(0);
    }
  });
}

const BROWSER_UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36';

app.whenReady().then(() => {
  // ─── Single combined header interceptor (Electron allows only ONE per session) ───
  session.defaultSession.webRequest.onBeforeSendHeaders(
    { urls: ['https://claude.ai/*', 'https://*.claude.ai/*', 'https://api.anthropic.com/*',
              'https://gemini.google.com/*', 'https://*.google.com/*'] },
    (details, callback) => {
      const headers = details.requestHeaders;
      const url = details.url || '';

      // Claude.ai session cookie
      if (url.includes('claude.ai') || url.includes('api.anthropic.com')) {
        for (const key of Object.keys(headers)) {
          if (key.toLowerCase() === 'x-session-key') {
            const val = String(headers[key]);
            headers['Cookie'] = val.startsWith('sessionKey=') ? val : `sessionKey=${val}`;
            break;
          }
        }
      }

      // Gemini web session cookie
      if (url.includes('gemini.google.com') || url.includes('.google.com')) {
        for (const key of Object.keys(headers)) {
          if (key.toLowerCase() === 'x-gemini-cookies') {
            headers['Cookie'] = headers[key];
            headers['Origin'] = 'https://gemini.google.com';
            headers['Referer'] = 'https://gemini.google.com/';
            headers['x-same-domain'] = '1';
            delete headers[key];
            break;
          }
        }
      }

      headers['User-Agent'] = BROWSER_UA;
      callback({ requestHeaders: headers });
    }
  );

  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
