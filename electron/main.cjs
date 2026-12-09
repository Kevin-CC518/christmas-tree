const { app, BrowserWindow, Tray, Menu, ipcMain, powerMonitor, screen, nativeImage, dialog } = require('electron');
const path = require('path');
const fs = require('fs');
const Store = require('electron-store').default;

const store = new Store({
  defaults: {
    gestureMode: 'all',
    photoFolder: null,
    particleDensity: 12000,
    postprocessing: true,
    frameRate: 'unlimited',
    autoStart: false,
    theme: 'iceBlue',
    alwaysOnTop: true,
    clickThrough: true,
    idleThreshold: 30,
  },
});

let mainWindow = null;
let tray = null;
let rebuildTrayMenu = null;
let isQuitting = false;

const isDev = process.env.NODE_ENV === 'development';

function applyClickThrough(enabled) {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  // forward: true 让窗口仍能收到 mousemove，点击事件则穿透到桌面/其他应用
  mainWindow.setIgnoreMouseEvents(enabled, { forward: true });
}

function updateTrayTooltip() {
  if (!tray) return;
  tray.setToolTip(
    `Christmas Tree\n` +
    `手势: ${store.get('gestureMode')}\n` +
    `主题: ${store.get('theme')}\n` +
    `模式: ${store.get('clickThrough') ? '鼠标穿透' : '交互'}`
  );
}

function createMainWindow() {
  const { width, height } = screen.getPrimaryDisplay().workAreaSize;

  mainWindow = new BrowserWindow({
    width,
    height,
    x: 0,
    y: 0,
    frame: false,
    transparent: true,
    resizable: false,
    movable: false,
    minimizable: false,
    maximizable: false,
    closable: true,
    alwaysOnTop: store.get('alwaysOnTop'),
    skipTaskbar: true,
    show: false,
    backgroundColor: '#00000000',
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
      backgroundThrottling: false,
      spellcheck: false,
      webgl: true,
    },
  });

  mainWindow.setAlwaysOnTop(store.get('alwaysOnTop'), 'screen-saver');

  mainWindow.once('ready-to-show', () => {
    applyClickThrough(store.get('clickThrough'));
    mainWindow.show();
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });

  mainWindow.webContents.on('did-finish-load', () => {
    mainWindow.webContents.send('settings:init', store.store);
  });

  if (isDev) {
    mainWindow.loadURL('http://localhost:3010');
    mainWindow.webContents.openDevTools({ mode: 'detach' });
  } else {
    mainWindow.loadFile(path.join(__dirname, '..', 'dist', 'index.html'));
  }
}

function createTray() {
  const iconPath = path.join(__dirname, '..', 'assets', 'tray-icon.png');

  let icon;
  try {
    icon = nativeImage.createFromPath(iconPath);
    if (icon.isEmpty()) throw new Error('empty');
  } catch {
    icon = nativeImage.createEmpty();
  }

  tray = new Tray(icon);
  updateTrayTooltip();

  const updateMenu = () => {
    const gestureMode = store.get('gestureMode');
    const theme = store.get('theme');

    const menu = Menu.buildFromTemplate([
      {
        label: '🎄 Christmas Tree',
        enabled: false,
      },
      { type: 'separator' },
      {
        label: '手势控制',
        submenu: [
          { label: '全部开启', type: 'radio', checked: gestureMode === 'all', click: () => updateSetting('gestureMode', 'all') },
          { label: '仅摄像头', type: 'radio', checked: gestureMode === 'camera', click: () => updateSetting('gestureMode', 'camera') },
          { label: '仅鼠标', type: 'radio', checked: gestureMode === 'mouse', click: () => updateSetting('gestureMode', 'mouse') },
          { label: '仅键盘', type: 'radio', checked: gestureMode === 'keyboard', click: () => updateSetting('gestureMode', 'keyboard') },
          { label: '全部关闭', type: 'radio', checked: gestureMode === 'none', click: () => updateSetting('gestureMode', 'none') },
        ],
      },
      {
        label: '颜色主题',
        submenu: [
          { label: '❄️ 冰蓝银白', type: 'radio', checked: theme === 'iceBlue', click: () => updateSetting('theme', 'iceBlue') },
          { label: '🎨 金红圣诞', type: 'radio', checked: theme === 'goldRed', click: () => updateSetting('theme', 'goldRed') },
          { label: '🌙 深蓝夜空', type: 'radio', checked: theme === 'sapphire', click: () => updateSetting('theme', 'sapphire') },
        ],
      },
      {
        label: '📷 照片文件夹...',
        click: async () => {
          const { dialog } = require('electron');
          const result = await dialog.showOpenDialog(mainWindow, {
            properties: ['openDirectory'],
            title: '选择照片文件夹',
          });
          if (!result.canceled && result.filePaths.length > 0) {
            updateSetting('photoFolder', result.filePaths[0]);
            const photos = readPhotoFolder(result.filePaths[0]);
            mainWindow.webContents.send('photos:loaded', photos);
          }
        },
      },
      { type: 'separator' },
      {
        label: '🖱 鼠标穿透（壁纸模式）',
        type: 'checkbox',
        checked: store.get('clickThrough'),
        click: (item) => {
          updateSetting('clickThrough', item.checked);
          if (mainWindow) {
            if (item.checked) {
              mainWindow.blur();
            } else {
              mainWindow.show();
              mainWindow.focus();
            }
          }
        },
      },
      {
        label: '置顶窗口',
        type: 'checkbox',
        checked: store.get('alwaysOnTop'),
        click: (item) => {
          updateSetting('alwaysOnTop', item.checked);
        },
      },
      {
        label: '开机自启动',
        type: 'checkbox',
        checked: store.get('autoStart'),
        click: (item) => {
          updateSetting('autoStart', item.checked);
          if (app.isPackaged) {
            app.setLoginItemSettings({ openAtLogin: item.checked });
          }
        },
      },
      { type: 'separator' },
      {
        label: '⚙ 设置...',
        click: () => {
          if (!mainWindow) return;
          if (store.get('clickThrough')) updateSetting('clickThrough', false);
          mainWindow.show();
          mainWindow.focus();
          mainWindow.webContents.send('ui:openSettings');
        },
      },
      {
        label: '⬆️ 检查更新...',
        click: async () => {
          const result = await checkForUpdates();
          let message = '检查完成。';
          if (result.status === 'dev') message = '开发模式或未配置更新源，暂不检查更新。';
          else if (result.status === 'available') message = `发现新版本 v${result.version}，正在后台下载。`;
          else if (result.status === 'none') message = '已是最新版本。';
          else if (result.status === 'error') message = `检查更新失败：${result.message || '未知错误'}`;
          dialog.showMessageBox(mainWindow, { type: 'info', title: '检查更新', message });
        },
      },
      {
        label: '🔄 重新加载',
        click: () => { if (mainWindow) mainWindow.reload(); },
      },
      {
        label: '❌ 退出',
        click: () => { isQuitting = true; app.quit(); },
      },
    ]);
    tray.setContextMenu(menu);
  };

  updateMenu();
  rebuildTrayMenu = updateMenu;

  tray.on('click', () => {
    if (mainWindow) {
      if (mainWindow.isVisible()) {
        mainWindow.hide();
      } else {
        mainWindow.show();
        mainWindow.focus();
      }
    }
  });
}

function broadcastSetting(key, value) {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('settings:update', { key, value });
  }
}

function updateSetting(key, value) {
  store.set(key, value);
  if (key === 'clickThrough') applyClickThrough(Boolean(value));
  if (key === 'alwaysOnTop' && mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.setAlwaysOnTop(Boolean(value), 'screen-saver');
  }
  broadcastSetting(key, value);
  updateTrayTooltip();
  rebuildTrayMenu?.();
}

function applyAutoStart() {
  if (!app.isPackaged) return;
  app.setLoginItemSettings({ openAtLogin: Boolean(store.get('autoStart')) });
}

let updater = null;

function getUpdater() {
  if (updater) return updater;
  const { autoUpdater } = require('electron-updater');
  autoUpdater.autoDownload = true;
  autoUpdater.autoInstallOnAppQuit = true;
  autoUpdater.on('error', (err) => {
    console.error('[updater]', err);
  });
  autoUpdater.on('update-downloaded', (info) => {
    dialog
      .showMessageBox(mainWindow, {
        type: 'info',
        title: '更新已下载',
        message: `新版本 v${info.version} 已下载完成，是否立即重启？`,
        buttons: ['立即重启', '稍后'],
        defaultId: 0,
        cancelId: 1,
      })
      .then(({ response }) => {
        if (response === 0) {
          isQuitting = true;
          autoUpdater.quitAndInstall();
        }
      });
  });
  updater = autoUpdater;
  return updater;
}

async function checkForUpdates() {
  const updateConfig = path.join(process.resourcesPath, 'app-update.yml');
  if (!app.isPackaged || !fs.existsSync(updateConfig)) {
    return { status: 'dev' };
  }
  try {
    const result = await getUpdater().checkForUpdates();
    if (!result) return { status: 'none' };
    return { status: 'available', version: result.updateInfo?.version };
  } catch (err) {
    return { status: 'error', message: String(err?.message || err) };
  }
}

function readPhotoFolder(folderPath) {
  try {
    const files = fs.readdirSync(folderPath);
    const imageExts = ['.jpg', '.jpeg', '.png', '.gif', '.webp', '.bmp'];
    const photos = files
      .filter((f) => imageExts.includes(path.extname(f).toLowerCase()))
      .slice(0, 50)
      .map((f) => {
        const fullPath = path.join(folderPath, f);
        const base64 = fs.readFileSync(fullPath).toString('base64');
        const ext = path.extname(f).toLowerCase().replace('.', '');
        const mimeMap = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', gif: 'image/gif', webp: 'image/webp', bmp: 'image/bmp' };
        return `data:${mimeMap[ext] || 'image/jpeg'};base64,${base64}`;
      });
    return photos;
  } catch (err) {
    console.error('Error reading photo folder:', err);
    return [];
  }
}

function setupIPC() {
  ipcMain.handle('settings:get', () => store.store);

  ipcMain.handle('app:version', () => app.getVersion());
  ipcMain.handle('app:checkUpdate', () => checkForUpdates());
  ipcMain.handle('settings:set', (_e, key, value) => {
    store.set(key, value);
    if (key === 'clickThrough') applyClickThrough(Boolean(value));
    if (key === 'alwaysOnTop' && mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.setAlwaysOnTop(Boolean(value), 'screen-saver');
    }
    updateTrayTooltip();
    rebuildTrayMenu?.();
    broadcastSetting(key, value);
    return true;
  });

  ipcMain.handle('photos:readFolder', async (_e, folderPath) => {
    return readPhotoFolder(folderPath);
  });

  ipcMain.handle('tray:update', () => {
    updateTrayTooltip();
  });
}

function setupPowerMonitor() {
  powerMonitor.on('lock-screen', () => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('system:lock');
    }
  });

  powerMonitor.on('unlock-screen', () => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('system:unlock');
    }
  });

  powerMonitor.on('resume', () => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('system:resume');
    }
  });

  let lastIdle = null;
  setInterval(() => {
    const threshold = Number(store.get('idleThreshold')) || 30;
    const idle = powerMonitor.getSystemIdleTime() >= threshold;
    if (idle === lastIdle) return;
    lastIdle = idle;
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('system:idle', idle);
    }
  }, 3000);
}

app.whenReady().then(() => {
  createMainWindow();
  createTray();
  setupIPC();
  setupPowerMonitor();
  applyAutoStart();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createMainWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (!isQuitting && process.platform !== 'darwin') {
    return;
  }
  app.quit();
});

app.on('before-quit', () => {
  isQuitting = true;
});

if (!isDev) {
  const gotTheLock = app.requestSingleInstanceLock();
  if (!gotTheLock) {
    app.quit();
  } else {
    app.on('second-instance', () => {
      if (mainWindow) {
        if (mainWindow.isMinimized()) mainWindow.restore();
        mainWindow.show();
        mainWindow.focus();
      }
    });
  }
}