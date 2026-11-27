import { Menu, Tray } from 'electron';
import type { TimerStatus, TrayAction } from '../shared/types';
import { getTrayIcon } from './trayIcon';

export interface TrayController {
  update: (status: TimerStatus, tooltip: string) => void;
  destroy: () => void;
}

export function createTrayController(handlers: {
  onOpen: () => void;
  onAction: (action: TrayAction) => void;
  onQuit: () => void;
}): TrayController {
  const tray = new Tray(getTrayIcon('idle'));
  let currentStatus: TimerStatus = 'idle';

  const rebuildMenu = (): void => {
    const primaryLabel =
      currentStatus === 'running'
        ? 'Pause Session'
        : currentStatus === 'paused'
          ? 'Resume Session'
          : currentStatus === 'break'
            ? 'End Break'
            : 'Start Quick 25m';

    const menu = Menu.buildFromTemplate([
      { label: 'Open Grove', click: () => handlers.onOpen() },
      { type: 'separator' },
      {
        label: primaryLabel,
        click: () => handlers.onAction(currentStatus === 'idle' ? 'quick25' : 'toggle')
      },
      {
        label: 'Toggle Mini Mode',
        click: () => handlers.onAction('mini')
      },
      { type: 'separator' },
      { label: 'Quit Grove', click: () => handlers.onQuit() }
    ]);

    tray.setContextMenu(menu);
  };

  tray.setToolTip('Grove — Ready to focus');
  rebuildMenu();

  tray.on('click', () => {
    handlers.onOpen();
  });

  tray.on('double-click', () => {
    handlers.onOpen();
  });

  return {
    update(status: TimerStatus, tooltip: string) {
      if (status !== currentStatus) {
        currentStatus = status;
        tray.setImage(getTrayIcon(status));
        rebuildMenu();
      }
      tray.setToolTip(tooltip || 'Grove');
    },
    destroy() {
      tray.destroy();
    }
  };
}
