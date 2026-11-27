import { contextBridge, ipcRenderer } from 'electron';
import type { GroveAPI, GroveStore, TimerStatus, TrayAction } from '../shared/types';

const groveAPI: GroveAPI = {
  store: {
    load: () => ipcRenderer.invoke('grove:store:load') as Promise<GroveStore>,
    save: (data: GroveStore) => ipcRenderer.invoke('grove:store:save', data) as Promise<void>,
    exportBackup: () =>
      ipcRenderer.invoke('grove:store:exportBackup') as Promise<{ savedPath: string | null }>,
    importBackup: () =>
      ipcRenderer.invoke('grove:store:importBackup') as Promise<{
        store: GroveStore | null;
        error?: string;
      }>
  },
  window: {
    setMiniMode: (enabled: boolean) =>
      ipcRenderer.invoke('grove:window:setMiniMode', enabled) as Promise<void>,
    getMiniMode: () => ipcRenderer.invoke('grove:window:getMiniMode') as Promise<boolean>,
    hideToTray: () => ipcRenderer.invoke('grove:window:hideToTray') as Promise<void>,
    minimize: () => ipcRenderer.invoke('grove:window:minimize') as Promise<void>,
    toggleMaximize: () => ipcRenderer.invoke('grove:window:toggleMaximize') as Promise<void>,
    close: () => ipcRenderer.invoke('grove:window:close') as Promise<void>
  },
  tray: {
    update: (payload: { status: TimerStatus; tooltip: string }) => {
      ipcRenderer.send('grove:tray:update', payload);
    }
  },
  notify: {
    show: (payload: { title: string; body: string }) => {
      ipcRenderer.send('grove:notify:show', payload);
    }
  },
  onTrayAction: (cb: (action: TrayAction) => void) => {
    const handler = (_event: Electron.IpcRendererEvent, action: TrayAction): void => cb(action);
    ipcRenderer.on('grove:tray:action', handler);
    return () => ipcRenderer.removeListener('grove:tray:action', handler);
  },
  onPowerSuspend: (cb: () => void) => {
    const handler = (): void => cb();
    ipcRenderer.on('grove:power:suspend', handler);
    return () => ipcRenderer.removeListener('grove:power:suspend', handler);
  },
  onMiniModeChanged: (cb: (enabled: boolean) => void) => {
    const handler = (_event: Electron.IpcRendererEvent, enabled: boolean): void => cb(enabled);
    ipcRenderer.on('grove:window:miniModeChanged', handler);
    return () => ipcRenderer.removeListener('grove:window:miniModeChanged', handler);
  }
};

contextBridge.exposeInMainWorld('groveAPI', groveAPI);
