const {
  app,
  BrowserWindow,
  Tray,
  Menu,
  ipcMain,
  powerMonitor,
  screen,
  nativeImage,
  dialog,
  shell,
  session,
} = require('electron');
const path = require('path');
const fs = require('fs');
const Store = require('electron-store').default;

const DEFAULT_SETTINGS = {
  gestureMode: 'all',
  photoFolder: null,
  particleDensity: 12000,
  postprocessing: true,
  frameRate: 'unlimited',
  autoStart: false,
  theme: 'iceBlue',
  scene: 'auto',
  sceneText: 'LOVE',
  city: 'shanghai',
  alwaysOnTop: true,
  audioEnabled: false,
  clickThrough: true,
  idleThreshold: 30,
};

const CITY_GROUPS = [
  {
    region: '华北',
    cities: [
      { id: 'beijing', name: '北京', landmark: '天安门' },
      { id: 'tianjin', name: '天津', landmark: '天津之眼' },
      { id: 'shijiazhuang', name: '石家庄', landmark: '电视塔' },
      { id: 'taiyuan', name: '太原', landmark: '双塔寺' },
      { id: 'hohhot', name: '呼和浩特', landmark: '大召寺' },
    ],
  },
  {
    region: '东北',
    cities: [
      { id: 'shenyang', name: '沈阳', landmark: '沈阳故宫' },
      { id: 'dalian', name: '大连', landmark: '星海湾大桥' },
      { id: 'changchun', name: '长春', landmark: '吉林广播电视塔' },
      { id: 'harbin', name: '哈尔滨', landmark: '圣索菲亚教堂' },
    ],
  },
  {
    region: '华东',
    cities: [
      { id: 'shanghai', name: '上海', landmark: '东方明珠' },
      { id: 'nanjing', name: '南京', landmark: '长江大桥' },
      { id: 'hangzhou', name: '杭州', landmark: '雷峰塔' },
      { id: 'hefei', name: '合肥', landmark: '安徽广播电视塔' },
      { id: 'fuzhou', name: '福州', landmark: '镇海楼' },
      { id: 'xiamen', name: '厦门', landmark: '世茂双子塔' },
      { id: 'nanchang', name: '南昌', landmark: '滕王阁' },
      { id: 'jinan', name: '济南', landmark: '泉标' },
      { id: 'qingdao', name: '青岛', landmark: '五月的风' },
      { id: 'ningbo', name: '宁波', landmark: '中银大厦' },
    ],
  },
  {
    region: '华中',
    cities: [
      { id: 'zhengzhou', name: '郑州', landmark: '中原福塔' },
      { id: 'wuhan', name: '武汉', landmark: '黄鹤楼' },
      { id: 'changsha', name: '长沙', landmark: '国金中心' },
    ],
  },
  {
    region: '华南',
    cities: [
      { id: 'guangzhou', name: '广州', landmark: '广州塔' },
      { id: 'shenzhen', name: '深圳', landmark: '平安金融中心' },
      { id: 'nanning', name: '南宁', landmark: '国际会展中心' },
      { id: 'haikou', name: '海口', landmark: '世纪大桥' },
    ],
  },
  {
    region: '西南',
    cities: [
      { id: 'chongqing', name: '重庆', landmark: '洪崖洞' },
      { id: 'chengdu', name: '成都', landmark: '天府熊猫塔' },
      { id: 'guiyang', name: '贵阳', landmark: '甲秀楼' },
      { id: 'kunming', name: '昆明', landmark: '金马碧鸡坊' },
      { id: 'lhasa', name: '拉萨', landmark: '布达拉宫' },
    ],
  },
  {
    region: '西北',
    cities: [
      { id: 'xian', name: '西安', landmark: '大雁塔' },
      { id: 'lanzhou', name: '兰州', landmark: '中山桥' },
      { id: 'xining', name: '西宁', landmark: '塔尔寺' },
      { id: 'yinchuan', name: '银川', landmark: '鼓楼' },
      { id: 'urumqi', name: '乌鲁木齐', landmark: '国际大巴扎' },
    ],
  },
  {
    region: '港澳台',
    cities: [
      { id: 'hongkong', name: '香港', landmark: '中银大厦' },
      { id: 'macau', name: '澳门', landmark: '大三巴牌坊' },
      { id: 'taipei', name: '台北', landmark: '台北 101' },
    ],
  },
];

function createStore() {
  try {
    return new Store({
      defaults: DEFAULT_SETTINGS,
      // 兼容带 UTF-8 BOM 的配置文件（PowerShell 5 Set-Content 会写入 BOM）
      deserialize: (text) => JSON.parse(String(text).replace(/^\uFEFF/, '')),
    });
  } catch (err) {
    console.error('Failed to read settings, backing up corrupted config:', err);
    try {
      const configPath = path.join(app.getPath('userData'), 'config.json');
      if (fs.existsSync(configPath)) {
        fs.renameSync(configPath, `${configPath}.corrupt-${Date.now()}`);
      }
    } catch (renameErr) {
      console.error('Failed to back up corrupted config:', renameErr);
    }
    return new Store({ defaults: DEFAULT_SETTINGS });
  }
}

const store = createStore();

let mainWindow = null;
const windows = new Set();
let tray = null;
let rebuildTrayMenu = null;
let isQuitting = false;
let cachedPhotos = [];

const isDev = process.env.NODE_ENV === 'development';

function log(level, ...args) {
  const text = args
    .map((arg) => {
      if (typeof arg === 'string') return arg;
      if (arg instanceof Error) return arg.stack || arg.message;
      try {
        return JSON.stringify(arg);
      } catch {
        return String(arg);
      }
    })
    .join(' ');
  const line = `[${new Date().toISOString()}] [${level}] ${text}\n`;
  try {
    const dir = path.join(app.getPath('userData'), 'logs');
    fs.mkdirSync(dir, { recursive: true });
    const file = path.join(dir, 'main.log');
    const stat = fs.existsSync(file) ? fs.statSync(file) : null;
    if (stat && stat.size > 1024 * 1024) {
      fs.writeFileSync(file, line);
    } else {
      fs.appendFileSync(file, line);
    }
  } catch {
    // 日志失败不影响主流程
  }
  if (level === 'error') console.error(...args);
  else console.log(...args);
}

process.on('uncaughtException', (err) => log('error', 'uncaughtException', err));
process.on('unhandledRejection', (reason) => log('error', 'unhandledRejection', reason));

function getWindows() {
  return [...windows].filter((win) => !win.isDestroyed());
}

function openDialog(options) {
  const parent = getWindows()[0];
  return parent ? dialog.showOpenDialog(parent, options) : dialog.showOpenDialog(options);
}

function messageBox(options) {
  const parent = getWindows()[0];
  return parent ? dialog.showMessageBox(parent, options) : dialog.showMessageBox(options);
}

function broadcast(channel, payload, excludeWebContentsId) {
  for (const win of getWindows()) {
    if (excludeWebContentsId && win.webContents.id === excludeWebContentsId) continue;
    win.webContents.send(channel, payload);
  }
}

function applyClickThrough(enabled) {
  for (const win of getWindows()) {
    // forward: true 让窗口仍能收到 mousemove，点击事件则穿透到桌面/其他应用
    win.setIgnoreMouseEvents(Boolean(enabled), { forward: true });
  }
}

function applyAlwaysOnTop(enabled) {
  for (const win of getWindows()) {
    win.setAlwaysOnTop(Boolean(enabled), 'screen-saver');
  }
}

function showAllWindows(focus = true) {
  const targets = getWindows();
  targets.forEach((win) => win.show());
  if (focus && targets[0]) targets[0].focus();
}

function updateTrayTooltip() {
  if (!tray) return;
  tray.setToolTip(
    `Live Memory Wallpaper\n` +
    `手势: ${store.get('gestureMode')}\n` +
    `主题: ${store.get('theme')}\n` +
    `模式: ${store.get('clickThrough') ? '鼠标穿透' : '交互'}`
  );
}

function setupContentSecurityPolicy() {
  if (!app.isPackaged) return;
  const csp = [
    "default-src 'self'",
    // MediaPipe 的 wasm 胶水代码需要 eval；后续若改为本地打包可收紧
    "script-src 'self' 'unsafe-eval' 'wasm-unsafe-eval' https://cdn.jsdelivr.net",
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "font-src 'self' data: https://fonts.gstatic.com",
    "img-src 'self' data: blob: https:",
    "media-src 'self' blob:",
    "connect-src 'self' data: blob: https://cdn.jsdelivr.net https://storage.googleapis.com",
    "worker-src 'self' blob:",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'none'",
  ].join('; ');

  session.defaultSession.webRequest.onHeadersReceived((details, callback) => {
    callback({
      responseHeaders: {
        ...details.responseHeaders,
        'Content-Security-Policy': [csp],
      },
    });
  });
}

function createWindowForDisplay(display) {
  const { x, y, width, height } = display.bounds;
  const isFirst = windows.size === 0;

  const win = new BrowserWindow({
    width,
    height,
    x,
    y,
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
      sandbox: true,
      backgroundThrottling: false,
      spellcheck: false,
      webgl: true,
    },
  });

  win.__displayId = display.id;
  windows.add(win);
  if (isFirst) mainWindow = win;

  win.setAlwaysOnTop(store.get('alwaysOnTop'), 'screen-saver');

  win.once('ready-to-show', () => {
    win.setIgnoreMouseEvents(Boolean(store.get('clickThrough')), { forward: true });
    win.show();
  });

  win.on('closed', () => {
    windows.delete(win);
    if (mainWindow === win) {
      mainWindow = getWindows()[0] || null;
    }
  });

  win.webContents.on('did-finish-load', () => {
    win.webContents.send('settings:init', store.store);
    if (cachedPhotos.length > 0) {
      win.webContents.send('photos:loaded', cachedPhotos);
    }
  });

  win.webContents.on('console-message', (_event, details, message) => {
    const level = typeof details === 'object' && details !== null ? details.level : details;
    const text = typeof details === 'object' && details !== null ? details.message : message;
    if (level === 3 || level === 'error') {
      log('error', `renderer: ${text}`);
    }
  });

  win.webContents.on('render-process-gone', (_event, details) => {
    log('error', 'render-process-gone', details);
    if (!isQuitting && details.reason !== 'clean-exit') {
      setTimeout(() => {
        if (!win.isDestroyed()) win.reload();
      }, 1000);
    }
  });

  win.on('unresponsive', () => {
    log('warn', 'window unresponsive, reloading');
    if (!win.isDestroyed()) win.reload();
  });

  if (isDev) {
    win.loadURL('http://localhost:3010');
    if (isFirst) win.webContents.openDevTools({ mode: 'detach' });
  } else {
    win.loadFile(path.join(__dirname, '..', 'dist', 'index.html'));
  }

  return win;
}

function createWindowsForAllDisplays() {
  const displays = screen.getAllDisplays();
  log('info', `creating windows for ${displays.length} display(s)`);
  displays.forEach((display) => createWindowForDisplay(display));
}

function setupDisplayWatcher() {
  screen.on('display-added', (_event, display) => {
    if (getWindows().some((win) => win.__displayId === display.id)) return;
    log('info', 'display-added', display.id);
    createWindowForDisplay(display);
  });

  screen.on('display-removed', (_event, display) => {
    const win = getWindows().find((item) => item.__displayId === display.id);
    if (win) {
      log('info', 'display-removed', display.id);
      win.destroy();
    }
  });

  screen.on('display-metrics-changed', (_event, display) => {
    const win = getWindows().find((item) => item.__displayId === display.id);
    if (win && !win.isDestroyed()) {
      win.setBounds(display.bounds);
    }
  });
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
    const scene = store.get('scene');
    const currentCity = store.get('city');

    const menu = Menu.buildFromTemplate([
      {
        label: 'Live Memory Wallpaper',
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
        label: '场景',
        submenu: [
          { label: '自动（按节日）', type: 'radio', checked: scene === 'auto', click: () => updateSetting('scene', 'auto') },
          { label: '圣诞树', type: 'radio', checked: scene === 'christmas', click: () => updateSetting('scene', 'christmas') },
          { label: '心形星环', type: 'radio', checked: scene === 'heart', click: () => updateSetting('scene', 'heart') },
          { label: '名字纪念日', type: 'radio', checked: scene === 'initials', click: () => updateSetting('scene', 'initials') },
          { label: '全家福之家', type: 'radio', checked: scene === 'family-home', click: () => updateSetting('scene', 'family-home') },
          { label: '双人剪影', type: 'radio', checked: scene === 'silhouette', click: () => updateSetting('scene', 'silhouette') },
          { label: '成长树', type: 'radio', checked: scene === 'growth-tree', click: () => updateSetting('scene', 'growth-tree') },
          { label: '城市天际线', type: 'radio', checked: scene === 'skyline', click: () => updateSetting('scene', 'skyline') },
          { label: '城市照片立面', type: 'radio', checked: scene === 'city-facade', click: () => updateSetting('scene', 'city-facade') },
          { label: '福字烟花', type: 'radio', checked: scene === 'spring', click: () => updateSetting('scene', 'spring') },
          { label: '月兔桂影', type: 'radio', checked: scene === 'moon', click: () => updateSetting('scene', 'moon') },
          { label: '生日蛋糕', type: 'radio', checked: scene === 'birthday', click: () => updateSetting('scene', 'birthday') },
          { label: '记忆银河', type: 'radio', checked: scene === 'galaxy', click: () => updateSetting('scene', 'galaxy') },
          { label: '音乐律动（实验）', type: 'radio', checked: scene === 'audio', click: () => updateSetting('scene', 'audio') },
        ],
      },
      {
        label: '🏙 天际线城市',
        submenu: CITY_GROUPS.map((group) => ({
          label: group.region,
          submenu: group.cities.map((city) => ({
            label: `${city.name} · ${city.landmark}`,
            type: 'radio',
            checked: currentCity === city.id,
            click: () => updateSetting('city', city.id),
          })),
        })),
      },
      {
        label: '📷 照片文件夹...',
        click: async () => {
          const result = await openDialog({
            properties: ['openDirectory'],
            title: '选择照片文件夹',
          });
          if (!result.canceled && result.filePaths.length > 0) {
            updateSetting('photoFolder', result.filePaths[0]);
            cachedPhotos = readPhotoFolder(result.filePaths[0]);
            broadcast('photos:loaded', cachedPhotos);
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
          if (item.checked) {
            getWindows().forEach((win) => win.blur());
          } else {
            showAllWindows(true);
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
        label: '🎤 麦克风律动（实验）',
        type: 'checkbox',
        checked: store.get('audioEnabled'),
        click: (item) => {
          updateSetting('audioEnabled', item.checked);
        },
      },
      {
        label: '开机自启动',
        type: 'checkbox',
        checked: store.get('autoStart'),
        click: (item) => {
          updateSetting('autoStart', item.checked);
        },
      },
      { type: 'separator' },
      {
        label: '⚙ 设置...',
        click: () => {
          const target = getWindows()[0];
          if (!target) return;
          if (store.get('clickThrough')) updateSetting('clickThrough', false);
          showAllWindows(true);
          target.webContents.send('ui:openSettings');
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
          messageBox({ type: 'info', title: '检查更新', message });
        },
      },
      {
        label: '🔄 重新加载',
        click: () => {
          getWindows().forEach((win) => win.reload());
        },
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
    // 壁纸模式下点击托盘直接进入交互模式，避免用户以为界面卡死
    if (store.get('clickThrough')) {
      updateSetting('clickThrough', false);
    }
    showAllWindows(true);
  });

  tray.on('double-click', () => {
    const visible = getWindows().some((win) => win.isVisible());
    if (visible) getWindows().forEach((win) => win.hide());
    else showAllWindows(true);
  });
}

function applySetting(key, value) {
  store.set(key, value);

  if (key === 'clickThrough') applyClickThrough(Boolean(value));
  if (key === 'alwaysOnTop') applyAlwaysOnTop(Boolean(value));
  if (key === 'autoStart' && app.isPackaged) {
    app.setLoginItemSettings({ openAtLogin: Boolean(value) });
  }

  broadcast('settings:update', { key, value });
  updateTrayTooltip();
  rebuildTrayMenu?.();
}

function updateSetting(key, value) {
  applySetting(key, value);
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

  const mirror = process.env.UPDATE_MIRROR;
  if (mirror) {
    autoUpdater.setFeedURL({ provider: 'generic', url: mirror });
    log('info', 'using UPDATE_MIRROR', mirror);
  }

  autoUpdater.on('error', (err) => {
    log('error', '[updater]', err);
  });
  autoUpdater.on('update-downloaded', (info) => {
    log('info', 'update downloaded', info.version);
    messageBox({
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

function isVersionNewer(latest, current) {
  const a = String(latest || '').split('.').map((n) => parseInt(n, 10) || 0);
  const b = String(current || '').split('.').map((n) => parseInt(n, 10) || 0);
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    const left = a[i] || 0;
    const right = b[i] || 0;
    if (left > right) return true;
    if (left < right) return false;
  }
  return false;
}

async function checkForUpdates() {
  const updateConfig = path.join(process.resourcesPath, 'app-update.yml');
  if (!app.isPackaged || !fs.existsSync(updateConfig)) {
    return { status: 'dev' };
  }
  try {
    const result = await getUpdater().checkForUpdates();
    const latest = result?.updateInfo?.version;
    if (!latest || !isVersionNewer(latest, app.getVersion())) {
      return { status: 'none' };
    }
    return { status: 'available', version: latest };
  } catch (err) {
    return { status: 'error', message: String(err?.message || err) };
  }
}

function setupSilentUpdateCheck() {
  if (!app.isPackaged) return;
  setTimeout(() => {
    checkForUpdates().then((result) => {
      if (result.status === 'available') {
        log('info', 'silent update available', result.version);
      }
    }).catch((err) => log('error', 'silent update check failed', err));
  }, 10_000);
}

function readPhotoFolder(folderPath) {
  try {
    const files = fs.readdirSync(folderPath);
    const imageExts = ['.jpg', '.jpeg', '.png', '.gif', '.webp', '.bmp'];
    return files
      .filter((f) => imageExts.includes(path.extname(f).toLowerCase()))
      .slice(0, 50)
      .map((f) => {
        const fullPath = path.join(folderPath, f);
        const base64 = fs.readFileSync(fullPath).toString('base64');
        const ext = path.extname(f).toLowerCase().replace('.', '');
        const mimeMap = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', gif: 'image/gif', webp: 'image/webp', bmp: 'image/bmp' };
        return `data:${mimeMap[ext] || 'image/jpeg'};base64,${base64}`;
      });
  } catch (err) {
    log('error', 'Error reading photo folder:', err);
    return [];
  }
}

function setupIPC() {
  ipcMain.handle('settings:get', () => store.store);

  ipcMain.handle('app:version', () => app.getVersion());
  ipcMain.handle('app:quit', () => {
    isQuitting = true;
    app.quit();
  });
  ipcMain.handle('app:checkUpdate', () => checkForUpdates());
  ipcMain.handle('app:openExternal', (_event, url) => {
    if (typeof url === 'string' && /^https:\/\//i.test(url)) {
      return shell.openExternal(url);
    }
    return false;
  });

  ipcMain.handle('settings:set', (_event, key, value) => {
    applySetting(key, value);
    return true;
  });

  ipcMain.handle('photos:readFolder', async (_event, folderPath) => {
    return readPhotoFolder(folderPath);
  });

  ipcMain.handle('photos:sync', (event, photos) => {
    cachedPhotos = Array.isArray(photos) ? photos.slice(0, 50) : [];
    broadcast('photos:loaded', cachedPhotos, event.sender.id);
    return true;
  });

  ipcMain.handle('tray:update', () => {
    updateTrayTooltip();
  });
}

function setupPowerMonitor() {
  powerMonitor.on('lock-screen', () => {
    broadcast('system:lock');
  });

  powerMonitor.on('unlock-screen', () => {
    broadcast('system:unlock');
  });

  powerMonitor.on('resume', () => {
    broadcast('system:resume');
  });

  let lastIdle = null;
  setInterval(() => {
    const threshold = Number(store.get('idleThreshold')) || 30;
    const idle = powerMonitor.getSystemIdleTime() >= threshold;
    if (idle === lastIdle) return;
    lastIdle = idle;
    broadcast('system:idle', idle);
  }, 1000);
}

app.whenReady().then(() => {
  log('info', `app ready v${app.getVersion()} packaged=${app.isPackaged} platform=${process.platform}`);
  setupContentSecurityPolicy();
  createWindowsForAllDisplays();
  createTray();
  setupIPC();
  setupPowerMonitor();
  setupDisplayWatcher();
  applyAutoStart();
  setupSilentUpdateCheck();

  app.on('activate', () => {
    if (getWindows().length === 0) createWindowsForAllDisplays();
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
      showAllWindows(true);
    });
  }
}
