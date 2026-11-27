import { BrowserWindow, ipcMain, Notification } from 'electron';
import type { GroveStore, TimerStatus } from '../shared/types';
import { exportStoreBackup, importStoreBackup, loadStore, saveStoreAtomic } from './store';

export interface IpcContext {
  getWindow: () => BrowserWindow | null;
  setMiniMode: (enabled: boolean) => void;
  getMiniMode: () => boolean;
  hideToTray: () => void;
  onStoreUpdated: (store: GroveStore) => void;
  onTrayUpdate: (payload: { status: TimerStatus; tooltip: string }) => void;
}

export function registerIpcHandlers(ctx: IpcContext): void {
  ipcMain.handle('grove:store:load', async () => {
    const store = await loadStore();
    ctx.onStoreUpdated(store);
    return store;
  });

  ipcMain.handle('grove:store:save', async (_event, data: GroveStore) => {
    ctx.onStoreUpdated(data);
    await saveStoreAtomic(data);
  });

  ipcMain.handle('grove:store:exportBackup', async () => {
    return exportStoreBackup(ctx.getWindow());
  });

  ipcMain.handle('grove:store:importBackup', async () => {
    const res = await importStoreBackup(ctx.getWindow());
    if (res.store) {
      ctx.onStoreUpdated(res.store);
    }
    return res;
  });

  ipcMain.handle('grove:window:setMiniMode', (_event, enabled: boolean) => {
    ctx.setMiniMode(Boolean(enabled));
  });

  ipcMain.handle('grove:window:getMiniMode', () => {
    return ctx.getMiniMode();
  });

  ipcMain.handle('grove:window:hideToTray', () => {
    ctx.hideToTray();
  });

  ipcMain.handle('grove:window:minimize', () => {
    ctx.getWindow()?.minimize();
  });

  ipcMain.handle('grove:window:toggleMaximize', () => {
    const win = ctx.getWindow();
    if (!win || ctx.getMiniMode()) return;
    if (win.isMaximized()) {
      win.unmaximize();
    } else {
      win.maximize();
    }
  });

  ipcMain.handle('grove:window:close', () => {
    ctx.getWindow()?.close();
  });

  ipcMain.on('grove:tray:update', (_event, payload: { status: TimerStatus; tooltip: string }) => {
    ctx.onTrayUpdate(payload);
  });

  ipcMain.on('grove:notify:show', (_event, payload: { title: string; body: string }) => {
    if (!Notification.isSupported()) return;
    const notif = new Notification({
      title: payload.title,
      body: payload.body,
      silent: true // Web Audio handles chimes directly
    });
    notif.on('click', () => {
      const win = ctx.getWindow();
      if (win) {
        win.show();
        win.focus();
      }
    });
    notif.show();
  });
}
