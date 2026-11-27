import { app, BrowserWindow, powerMonitor, screen, Rectangle } from 'electron';
import { join } from 'path';
import type { GroveStore, TimerStatus, TrayAction } from '../shared/types';
import { registerIpcHandlers } from './ipc';
import { createTrayController, TrayController } from './tray';
import { getAppIcon } from './trayIcon';

const NORMAL_DEFAULT_WIDTH = 1080;
const NORMAL_DEFAULT_HEIGHT = 720;
const NORMAL_MIN_WIDTH = 720;
const NORMAL_MIN_HEIGHT = 540;
const MINI_WIDTH = 264;
const MINI_HEIGHT = 116;

let mainWindow: BrowserWindow | null = null;
let trayController: TrayController | null = null;
let isQuitting = false;
let isMiniMode = false;
let savedNormalBounds: Rectangle | null = null;
let savedMiniPosition: { x: number; y: number } | null = null;
let latestTimerStatus: TimerStatus = 'idle';
let latestMinimizeToTray = true;

function showMainWindow(): void {
  if (!mainWindow) return;
  if (mainWindow.isMinimized()) {
    mainWindow.restore();
  }
  mainWindow.show();
  mainWindow.focus();
}

function applyMiniMode(enabled: boolean): void {
  if (!mainWindow || isMiniMode === enabled) return;

  if (enabled) {
    if (mainWindow.isMaximized()) {
      mainWindow.unmaximize();
    }
    savedNormalBounds = mainWindow.getBounds();
    isMiniMode = true;

    const workArea = screen.getDisplayMatching(savedNormalBounds).workArea;
    const targetX = savedMiniPosition
      ? savedMiniPosition.x
      : workArea.x + workArea.width - MINI_WIDTH - 20;
    const targetY = savedMiniPosition
      ? savedMiniPosition.y
      : workArea.y + workArea.height - MINI_HEIGHT - 20;

    mainWindow.setMinimumSize(MINI_WIDTH, MINI_HEIGHT);
    mainWindow.setMaximumSize(MINI_WIDTH, MINI_HEIGHT);
    mainWindow.setResizable(true);
    mainWindow.setBounds({ x: targetX, y: targetY, width: MINI_WIDTH, height: MINI_HEIGHT }, false);
    mainWindow.setResizable(false);
    mainWindow.setAlwaysOnTop(true, 'floating');
    mainWindow.show();
  } else {
    const miniBounds = mainWindow.getBounds();
    savedMiniPosition = { x: miniBounds.x, y: miniBounds.y };
    isMiniMode = false;

    mainWindow.setAlwaysOnTop(false);
    mainWindow.setResizable(true);
    mainWindow.setMaximumSize(0, 0);
    mainWindow.setMinimumSize(NORMAL_MIN_WIDTH, NORMAL_MIN_HEIGHT);

    if (savedNormalBounds) {
      mainWindow.setBounds(savedNormalBounds, false);
    } else {
      mainWindow.setSize(NORMAL_DEFAULT_WIDTH, NORMAL_DEFAULT_HEIGHT, false);
      mainWindow.center();
    }
    mainWindow.show();
    mainWindow.focus();
  }

  mainWindow.webContents.send('grove:window:miniModeChanged', isMiniMode);
}

function createWindow(): void {
  mainWindow = new BrowserWindow({
    width: NORMAL_DEFAULT_WIDTH,
    height: NORMAL_DEFAULT_HEIGHT,
    minWidth: NORMAL_MIN_WIDTH,
    minHeight: NORMAL_MIN_HEIGHT,
    show: false,
    frame: false,
    autoHideMenuBar: true,
    backgroundColor: '#F4F5F0',
    icon: getAppIcon(),
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  });

  mainWindow.once('ready-to-show', () => {
    mainWindow?.show();
  });

  mainWindow.on('close', (event) => {
    const isSessionActive =
      latestTimerStatus === 'running' ||
      latestTimerStatus === 'paused' ||
      latestTimerStatus === 'break';

    if (!isQuitting && latestMinimizeToTray && isSessionActive) {
      event.preventDefault();
      mainWindow?.hide();
    }
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });

  if (process.env.ELECTRON_RENDERER_URL) {
    void mainWindow.loadURL(process.env.ELECTRON_RENDERER_URL);
  } else {
    void mainWindow.loadFile(join(__dirname, '../renderer/index.html'));
  }
}

const singleInstanceLock = app.requestSingleInstanceLock();
if (!singleInstanceLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    showMainWindow();
  });

  app.whenReady().then(() => {
    app.setAppUserModelId('com.grove.focustimer');

    registerIpcHandlers({
      getWindow: () => mainWindow,
      setMiniMode: (enabled) => applyMiniMode(enabled),
      getMiniMode: () => isMiniMode,
      hideToTray: () => mainWindow?.hide(),
      onStoreUpdated: (store: GroveStore) => {
        latestTimerStatus = store.timer.status;
        latestMinimizeToTray = store.settings.minimizeToTray;
      },
      onTrayUpdate: ({ status, tooltip }) => {
        latestTimerStatus = status;
        trayController?.update(status, tooltip);
      }
    });

    createWindow();

    trayController = createTrayController({
      onOpen: () => showMainWindow(),
      onAction: (action: TrayAction) => {
        if (action === 'mini') {
          showMainWindow();
          applyMiniMode(!isMiniMode);
          return;
        }
        mainWindow?.webContents.send('grove:tray:action', action);
      },
      onQuit: () => {
        isQuitting = true;
        app.quit();
      }
    });

    powerMonitor.on('suspend', () => {
      mainWindow?.webContents.send('grove:power:suspend');
    });

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) {
        createWindow();
      } else {
        showMainWindow();
      }
    });
  });

  app.on('before-quit', () => {
    isQuitting = true;
    trayController?.destroy();
    trayController = null;
  });

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') {
      app.quit();
    }
  });
}
