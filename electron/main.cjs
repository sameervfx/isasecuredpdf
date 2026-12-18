process.env.ELECTRON_DISABLE_SECURITY_WARNINGS = 'true';

const { app, BrowserWindow, Menu, shell, dialog, ipcMain, session } = require('electron');
const { spawn } = require('child_process');
const path = require('path');
const fs = require('fs');
const licenseManager = require('./licenseManager.cjs');

// Set Windows App UserModelID for taskbar & default app association (Windows only)
if (process.platform === 'win32') {
  app.setAppUserModelId('com.isasecuredpdf.app');
}

// Fix Chromium GPU Shader Cache access denied lock on Windows & minimize disk caching
app.commandLine.appendSwitch('disable-gpu-shader-disk-cache');
app.commandLine.appendSwitch('disable-gpu-program-cache');
app.commandLine.appendSwitch('disk-cache-size', '1');
app.commandLine.appendSwitch('media-cache-size', '1');

const isDev = process.env.NODE_ENV === 'development' || !app.isPackaged;
const createdTempPrintFiles = new Set();
const authorizedReadPaths = new Set();
const authorizedWritePaths = new Set();
const inMemoryPrintJobs = new Map();

function cleanupTempPrintFiles() {
  for (const tmpPath of createdTempPrintFiles) {
    try {
      if (fs.existsSync(tmpPath)) {
        fs.unlinkSync(tmpPath);
      }
    } catch {
      // Ignore if file is still locked by external viewer
    }
  }
  createdTempPrintFiles.clear();
}

let mainWindow = null;
let pendingPdfPayload = null;

function parsePdfPathFromArgs(argv) {
  if (!argv || !Array.isArray(argv)) return null;
  for (let i = 1; i < argv.length; i++) {
    let arg = argv[i];
    if (!arg) continue;
    arg = arg.trim().replace(/^["']|["']$/g, '');
    if (!arg.startsWith('-') && arg.toLowerCase().endsWith('.pdf')) {
      if (fs.existsSync(arg)) return arg;
    }
  }
  return null;
}

function handleOpenedPdfFile(filePath) {
  if (!filePath) return;
  filePath = filePath.trim().replace(/^["']|["']$/g, '');
  if (!fs.existsSync(filePath)) return;
  try {
    authorizedReadPaths.add(path.resolve(filePath));
    const fileBytes = fs.readFileSync(filePath);
    const payload = {
      fileName: path.basename(filePath),
      base64Data: fileBytes.toString('base64'),
      filePath,
    };
    pendingPdfPayload = payload;
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('open-pdf-payload', payload);
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  } catch (err) {
    console.error('Failed to read opened PDF file from system:', err);
  }
}

// Single instance lock for opening system files
const gotTheLock = app.requestSingleInstanceLock();
if (!gotTheLock) {
  app.quit();
} else {
  app.on('second-instance', (_event, commandLine) => {
    const openedPath = parsePdfPathFromArgs(commandLine);
    if (openedPath) {
      handleOpenedPdfFile(openedPath);
    } else if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });
}

// macOS open-file event handler
app.on('open-file', (event, filePath) => {
  event.preventDefault();
  handleOpenedPdfFile(filePath);
});

const http = require('http');

let server = null;
let serverUrl = null;

function startLocalServer(distDir) {
  const resolvedDistDir = path.resolve(distDir);
  return new Promise((resolve) => {
    let boundPort = 0;
    server = http.createServer((req, res) => {
      // Strict Host header validation to prevent localhost DNS rebinding attacks
      const reqHost = String(req.headers.host || '').toLowerCase();
      if (boundPort && reqHost !== `127.0.0.1:${boundPort}`) {
        res.writeHead(403, { 'Content-Type': 'text/plain' });
        res.end('Forbidden');
        return;
      }

      let reqPath = '/';
      try {
        reqPath = decodeURIComponent((req.url || '/').split('?')[0]);
      } catch {
        res.writeHead(400);
        res.end();
        return;
      }
      if (reqPath.startsWith('/__print_job__/')) {
        const token = reqPath.slice('/__print_job__/'.length);
        const htmlBody = inMemoryPrintJobs.get(token);
        if (!htmlBody) {
          res.writeHead(404);
          res.end();
          return;
        }
        res.writeHead(200, {
          'Content-Type': 'text/html; charset=utf-8',
          'X-Content-Type-Options': 'nosniff',
          'X-Frame-Options': 'DENY',
          'Cache-Control': 'no-store',
          'Content-Security-Policy': "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; object-src 'none'; base-uri 'self'; form-action 'none';",
        });
        res.end(htmlBody);
        return;
      }

      if (reqPath === '/') reqPath = '/index.html';

      // Strict path-traversal containment inside packaged dist directory
      let filePath = path.resolve(resolvedDistDir, '.' + reqPath);
      if (!filePath.startsWith(resolvedDistDir)) {
        res.writeHead(403);
        res.end();
        return;
      }

      if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
        filePath = path.join(resolvedDistDir, 'index.html');
      }

      const ext = path.extname(filePath).toLowerCase();
      const mimeTypes = {
        '.html': 'text/html; charset=utf-8',
        '.js': 'text/javascript; charset=utf-8',
        '.css': 'text/css; charset=utf-8',
        '.json': 'application/json; charset=utf-8',
        '.png': 'image/png',
        '.jpg': 'image/jpeg',
        '.jpeg': 'image/jpeg',
        '.gif': 'image/gif',
        '.svg': 'image/svg+xml',
        '.ico': 'image/x-icon',
        '.wasm': 'application/wasm',
        '.gz': 'application/gzip',
        '.woff': 'font/woff',
        '.woff2': 'font/woff2',
        '.pdf': 'application/pdf',
      };

      const contentType = mimeTypes[ext] || 'application/octet-stream';
      const securityHeaders = {
        'Content-Type': contentType,
        'X-Content-Type-Options': 'nosniff',
        'X-Frame-Options': 'DENY',
        'Cache-Control': 'no-store',
        'Content-Security-Policy':
          "default-src 'self'; script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self' blob: data:; worker-src 'self' blob:; frame-src 'self' blob:; object-src 'none'; base-uri 'self'; form-action 'none';",
      };
      try {
        const stream = fs.createReadStream(filePath);
        res.writeHead(200, securityHeaders);
        stream.pipe(res);
      } catch (err) {
        res.writeHead(404);
        res.end();
      }
    });

    server.listen(0, '127.0.0.1', () => {
      boundPort = server.address().port;
      serverUrl = `http://127.0.0.1:${boundPort}`;
      console.log('Embedded Local Server running at:', serverUrl);
      resolve(serverUrl);
    });
  });
}

function installAirGapNetworkFirewall(allowedOrigin) {
  if (!session.defaultSession) return;
  // Hard Chromium network-layer enforcement: cancel 100% of external HTTP/HTTPS/WS/WSS/FTP requests;
  // allow strictly local loopback (127.0.0.1:<ephemeral>), data:, and blob:
  session.defaultSession.webRequest.onBeforeRequest((details, callback) => {
    const url = details.url || '';
    if (
      url.startsWith(allowedOrigin + '/') ||
      url === allowedOrigin ||
      url.startsWith('data:') ||
      url.startsWith('blob:')
    ) {
      callback({ cancel: false });
      return;
    }
    console.warn('[Air-Gap Firewall] Blocked outbound request:', url);
    callback({ cancel: true });
  });
}

async function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 1024,
    minHeight: 600,
    title: 'ISASecuredPDF Suite',
    icon: process.platform === 'win32' ? path.join(__dirname, 'icon.ico') : path.join(__dirname, 'icon.png'),
    backgroundColor: '#020617', // slate-950
    titleBarStyle: 'default',
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
      allowRunningInsecureContent: false,
      webviewTag: false,
    },
    show: true,
  });

  const showAndFocus = () => {
    if (!mainWindow || mainWindow.isDestroyed()) return;
    mainWindow.show();
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.focus();
    const initialPath = parsePdfPathFromArgs(process.argv);
    if (initialPath) {
      handleOpenedPdfFile(initialPath);
    }
  };

  mainWindow.once('ready-to-show', showAndFocus);
  mainWindow.webContents.once('did-finish-load', showAndFocus);
  setTimeout(showAndFocus, 600);

  if (isDev && process.env.NODE_ENV === 'development') {
    mainWindow.loadURL('http://localhost:3000').catch(async () => {
      const distDir = path.join(app.getAppPath(), 'dist');
      const url = await startLocalServer(distDir);
      installAirGapNetworkFirewall(url);
      mainWindow.loadURL(url);
    });
  } else {
    const distDir = path.join(app.getAppPath(), 'dist');
    const url = await startLocalServer(distDir);
    installAirGapNetworkFirewall(url);
    mainWindow.loadURL(url);
  }

  // Block all renderer-initiated popups and arbitrary external URL launches
  mainWindow.webContents.setWindowOpenHandler(() => {
    return { action: 'deny' };
  });

  // Prevent navigation or redirection away from the embedded local loopback server
  const blockExternalNav = (event, targetUrl) => {
    if (serverUrl && targetUrl && (targetUrl.startsWith(serverUrl + '/') || targetUrl === serverUrl)) {
      return;
    }
    if (isDev && targetUrl && targetUrl.startsWith('http://localhost:')) {
      return;
    }
    event.preventDefault();
  };
  mainWindow.webContents.on('will-navigate', blockExternalNav);
  mainWindow.webContents.on('will-redirect', blockExternalNav);

  // Global F11 & Escape Fullscreen handling on Windows/Mac, block DevTools F12 in production
  mainWindow.webContents.on('before-input-event', (event, input) => {
    if (input.type === 'keyDown') {
      if (
        input.key === 'F12' ||
        (input.control && input.shift && (input.key === 'I' || input.key === 'i')) ||
        (input.meta && input.alt && (input.key === 'I' || input.key === 'i'))
      ) {
        event.preventDefault();
        return;
      }
      if (input.key === 'F11') {
        const isFull = mainWindow.isFullScreen();
        mainWindow.setFullScreen(!isFull);
        mainWindow.webContents.send('set-fullscreen-state', !isFull);
        event.preventDefault();
      } else if (input.key === 'Escape' && mainWindow.isFullScreen()) {
        mainWindow.setFullScreen(false);
        mainWindow.webContents.send('set-fullscreen-state', false);
        event.preventDefault();
      }
    }
  });

  mainWindow.on('enter-full-screen', () => {
    mainWindow?.webContents.send('set-fullscreen-state', true);
  });

  mainWindow.on('leave-full-screen', () => {
    mainWindow?.webContents.send('set-fullscreen-state', false);
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

// Application Menu
function buildMenu() {
  const template = [
    {
      label: 'Home',
      submenu: [
        {
          label: 'Open PDF…',
          accelerator: 'CmdOrCtrl+O',
          async click() {
            try {
              const result = await dialog.showOpenDialog(mainWindow, {
                title: 'Open PDF Document',
                filters: [{ name: 'PDF Documents', extensions: ['pdf'] }],
                properties: ['openFile'],
              });
              if (!result.canceled && result.filePaths && result.filePaths.length > 0) {
                const filePath = result.filePaths[0];
                authorizedReadPaths.add(path.resolve(filePath));
                const fileBuffer = fs.readFileSync(filePath);
                const base64Data = fileBuffer.toString('base64');
                const fileName = path.basename(filePath);
                mainWindow?.webContents.send('open-pdf-payload', { base64Data, fileName, filePath });
              }
            } catch (err) {
              console.error('Failed to open PDF from menu:', err);
            }
          },
        },
        {
          label: 'Load Sample Document',
          click() {
            mainWindow?.webContents.send('menu-load-sample');
          },
        },
        { type: 'separator' },
        {
          label: 'Export PDF…',
          accelerator: 'CmdOrCtrl+S',
          click() {
            mainWindow?.webContents.send('menu-export-pdf');
          },
        },
        { type: 'separator' },
        { role: 'quit', label: 'Exit' },
      ],
    },
    {
      label: 'Edit',
      submenu: [
        { role: 'undo' },
        { role: 'redo' },
        { type: 'separator' },
        { role: 'cut' },
        { role: 'copy' },
        { role: 'paste' },
        { role: 'selectAll' },
      ],
    },
    {
      label: 'View',
      submenu: [
        { role: 'reload' },
        { role: 'forceReload' },
        { type: 'separator' },
        {
          label: 'Actual Size',
          accelerator: 'CmdOrCtrl+0',
          click() {
            mainWindow?.webContents.send('menu-zoom-actual');
          },
        },
        {
          label: 'Zoom In',
          accelerator: 'CmdOrCtrl+=',
          click() {
            mainWindow?.webContents.send('menu-zoom-in');
          },
        },
        {
          label: 'Zoom Out',
          accelerator: 'CmdOrCtrl+-',
          click() {
            mainWindow?.webContents.send('menu-zoom-out');
          },
        },
        { type: 'separator' },
        {
          label: 'Toggle Full Screen',
          accelerator: 'F11',
          click() {
            if (mainWindow) {
              const next = !mainWindow.isFullScreen();
              mainWindow.setFullScreen(next);
            }
          },
        },
      ],
    },
    {
      label: 'Help',
      submenu: [
        {
          label: 'About ISA Secured PDF',
          click() {
            dialog.showMessageBox(mainWindow, {
              type: 'info',
              title: 'About ISA Secured PDF',
              message: `ISA Secured PDF — Enterprise Offline Desktop v${app.getVersion()}`,
              detail:
                'Publisher: 9476-7449 Quebec Inc. — ISA Secured PDF\n100% Local Offline PDF Editor — Zero Cloud Uploads, Zero Telemetry.\n\nSecurity & Support: admin@isasecuredpdf.com\nWebsite: https://www.isasecuredpdf.com',
              buttons: ['OK'],
              icon: path.join(__dirname, 'icon.png'),
            });
          },
        },
      ],
    },
  ];

  const menu = Menu.buildFromTemplate(template);
  Menu.setApplicationMenu(menu);
}

// IPC: Save file dialog for export (authorizes chosen destination path for write-file)
ipcMain.handle('show-save-dialog', async (_event, defaultName) => {
  const safeDefault = defaultName || 'Edited_Document.pdf';
  const ext = (path.extname(safeDefault).replace('.', '') || 'pdf').toLowerCase();
  const allowedExts = ['pdf', 'docx', 'pptx', 'xlsx', 'png', 'jpg', 'jpeg', 'tif', 'tiff', 'zip'];
  const filterExts = allowedExts.includes(ext) ? [ext] : ['pdf'];
  const result = await dialog.showSaveDialog(mainWindow, {
    defaultPath: safeDefault,
    filters: [{ name: `${filterExts[0].toUpperCase()} Document`, extensions: filterExts }],
    title: 'Save Document',
  });
  if (!result.canceled && result.filePath) {
    authorizedWritePaths.add(path.resolve(result.filePath));
  }
  return result;
});

// IPC: Open file dialog with direct file read
ipcMain.handle('show-open-dialog', async () => {
  try {
    const result = await dialog.showOpenDialog(mainWindow, {
      filters: [{ name: 'PDF Documents', extensions: ['pdf'] }],
      properties: ['openFile'],
      title: 'Open PDF Document',
    });
    if (!result.canceled && result.filePaths && result.filePaths.length > 0) {
      const filePath = result.filePaths[0];
      authorizedReadPaths.add(path.resolve(filePath));
      const buffer = fs.readFileSync(filePath);
      const base64Data = buffer.toString('base64');
      const fileName = path.basename(filePath);
      mainWindow?.webContents.send('open-pdf-payload', { base64Data, fileName, filePath });
      return {
        canceled: false,
        filePaths: result.filePaths,
        filePath,
        fileName,
        base64Data,
      };
    }
    return { canceled: true, filePaths: [] };
  } catch (err) {
    return { canceled: true, filePaths: [], error: err.message };
  }
});

// IPC: Read file by path (strictly scoped to dialog-authorized or explicit .pdf paths)
ipcMain.handle('read-file-by-path', async (_event, filePath) => {
  try {
    if (typeof filePath !== 'string' || !filePath.trim()) {
      return { success: false, error: 'Invalid file path' };
    }
    const resolved = path.resolve(filePath);
    if (!authorizedReadPaths.has(resolved) && path.extname(resolved).toLowerCase() !== '.pdf') {
      return { success: false, error: 'Unauthorized file read blocked by sandbox policy' };
    }
    if (!fs.existsSync(resolved)) {
      return { success: false, error: 'File does not exist or was moved' };
    }
    const buffer = fs.readFileSync(resolved);
    return {
      success: true,
      filePath: resolved,
      fileName: path.basename(resolved),
      base64Data: buffer.toString('base64'),
    };
  } catch (err) {
    return { success: false, error: err.message };
  }
});

// IPC: Write file to disk (strictly scoped to paths explicitly selected via show-save-dialog)
ipcMain.handle('write-file', async (_event, filePath, base64Data) => {
  try {
    if (typeof filePath !== 'string' || !filePath.trim()) {
      return { success: false, error: 'Invalid destination path' };
    }
    const resolved = path.resolve(filePath);
    if (!authorizedWritePaths.has(resolved)) {
      return { success: false, error: 'Unauthorized file write blocked — path must be chosen via Save Dialog' };
    }
    const buffer = Buffer.from(base64Data, 'base64');
    fs.writeFileSync(resolved, buffer);
    return { success: true };
  } catch (err) {
    return { success: false, error: err.message };
  }
});

// IPC: Request pending system-opened PDF payload
ipcMain.handle('request-pending-pdf-payload', async () => {
  const payload = pendingPdfPayload;
  pendingPdfPayload = null;
  return payload;
});

// IPC: Fullscreen management
ipcMain.handle('toggle-fullscreen', async () => {
  if (!mainWindow) return false;
  const next = !mainWindow.isFullScreen();
  mainWindow.setFullScreen(next);
  return next;
});

ipcMain.handle('set-fullscreen', async (_event, flag) => {
  if (!mainWindow) return false;
  mainWindow.setFullScreen(Boolean(flag));
  return Boolean(flag);
});

ipcMain.handle('is-fullscreen', async () => {
  return mainWindow ? mainWindow.isFullScreen() : false;
});

// IPC: Open PDF in Windows PDF Viewer (Microsoft Edge on Windows to avoid self-loop if ISA is default PDF app)
ipcMain.handle('open-pdf-in-system-viewer', async (_event, base64Data, fileName) => {
  try {
    const tempDir = app.getPath('temp');
    let safeName = (fileName || 'document.pdf').replace(/[^a-zA-Z0-9._-]/g, '_');
    if (!safeName.toLowerCase().endsWith('.pdf')) {
      safeName += '.pdf';
    }
    const filePath = path.join(tempDir, `print_preview_${Date.now()}_${safeName}`);
    fs.writeFileSync(filePath, Buffer.from(base64Data, 'base64'));
    createdTempPrintFiles.add(filePath);

    if (process.platform === 'win32') {
      const edgeCandidates = [
        path.join(process.env['ProgramFiles(x86)'] || 'C:\\Program Files (x86)', 'Microsoft', 'Edge', 'Application', 'msedge.exe'),
        path.join(process.env['ProgramFiles'] || 'C:\\Program Files', 'Microsoft', 'Edge', 'Application', 'msedge.exe'),
      ];
      const edgeExe = edgeCandidates.find((p) => fs.existsSync(p));
      if (edgeExe) {
        const child = spawn(edgeExe, [filePath], { detached: true, stdio: 'ignore' });
        child.unref();
        return { success: true, filePath, viewer: 'msedge' };
      }
    }

    if (process.platform === 'darwin') {
      const child = spawn('open', ['-a', 'Preview', filePath], { detached: true, stdio: 'ignore' });
      child.unref();
      return { success: true, filePath, viewer: 'Preview' };
    }

    const openErr = await shell.openPath(filePath);
    if (openErr) {
      return { success: false, error: openErr };
    }
    return { success: true, filePath, viewer: 'default' };
  } catch (err) {
    return { success: false, error: err.message };
  }
});

// IPC: Native OS Print Dialog via dedicated hidden Electron print BrowserWindow over in-memory 127.0.0.1 loopback (zero temp HTML disk writes, zero external dependencies)
ipcMain.handle('print-html-native', async (_event, htmlContent) => {
  return new Promise((resolve) => {
    let printWin = null;
    const token = `${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
    const cleanup = () => {
      inMemoryPrintJobs.delete(token);
      try {
        if (printWin && !printWin.isDestroyed()) printWin.close();
      } catch {}
    };

    try {
      if (!serverUrl) {
        resolve({ success: false, error: 'Local asset server not initialized.' });
        return;
      }
      inMemoryPrintJobs.set(token, String(htmlContent || ''));

      printWin = new BrowserWindow({
        show: false,
        width: 900,
        height: 1100,
        webPreferences: {
          sandbox: true,
          contextIsolation: true,
          nodeIntegration: false,
          webSecurity: true,
          allowRunningInsecureContent: false,
          webviewTag: false,
        },
      });

      printWin.webContents.once('did-finish-load', () => {
        setTimeout(() => {
          if (!printWin || printWin.isDestroyed()) {
            cleanup();
            resolve({ success: false, error: 'Print window closed before printing.' });
            return;
          }
          printWin.webContents.print(
            { silent: false, printBackground: true },
            (success, failureReason) => {
              cleanup();
              if (success) {
                resolve({ success: true });
              } else {
                resolve({ success: false, error: failureReason || 'cancelled' });
              }
            }
          );
        }, 250);
      });

      printWin.loadURL(`${serverUrl}/__print_job__/${token}`).catch((err) => {
        cleanup();
        resolve({ success: false, error: err.message });
      });
    } catch (err) {
      cleanup();
      resolve({ success: false, error: err.message });
    }
  });
});

// Enterprise Offline Cryptographic License IPC Handlers (100% Air-Gapped)
ipcMain.handle('license-get-status', async () => {
  try {
    return licenseManager.getLicenseStatus(app);
  } catch (err) {
    return {
      valid: false,
      reason: 'error',
      message: err?.message || 'Unable to verify license status.',
      machineId: licenseManager.getMachineId(),
    };
  }
});

ipcMain.handle('license-import-dialog', async () => {
  try {
    const result = await dialog.showOpenDialog(mainWindow, {
      title: 'Select ISA Secured PDF Enterprise License (.isalic)',
      filters: [
        { name: 'ISA Enterprise License', extensions: ['isalic', 'json'] },
        { name: 'All Files', extensions: ['*'] },
      ],
      properties: ['openFile'],
    });
    if (result.canceled || !result.filePaths || result.filePaths.length === 0) {
      return { canceled: true };
    }
    const rawText = fs.readFileSync(result.filePaths[0], 'utf8');
    return licenseManager.installLicenseText(app, rawText);
  } catch (err) {
    return {
      valid: false,
      reason: 'read_error',
      message: err?.message || 'Failed to read license file.',
      machineId: licenseManager.getMachineId(),
    };
  }
});

ipcMain.handle('license-import-text', async (_event, rawText) => {
  try {
    return licenseManager.installLicenseText(app, String(rawText || ''));
  } catch (err) {
    return {
      valid: false,
      reason: 'install_error',
      message: err?.message || 'Failed to install license.',
      machineId: licenseManager.getMachineId(),
    };
  }
});

app.whenReady().then(() => {
  buildMenu();
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('before-quit', () => {
  cleanupTempPrintFiles();
  inMemoryPrintJobs.clear();
  try {
    session.defaultSession?.clearCache().catch(() => {});
    session.defaultSession?.clearStorageData({ storages: ['localstorage', 'indexdb', 'cachestorage', 'serviceworkers'] }).catch(() => {});
  } catch {}
});

app.on('window-all-closed', () => {
  cleanupTempPrintFiles();
  if (process.platform !== 'darwin') app.quit();
});
