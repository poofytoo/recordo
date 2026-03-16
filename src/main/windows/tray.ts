/**
 * System tray (menu bar) for macOS.
 */

import { Tray, Menu, nativeImage, app, type NativeImage } from 'electron';
import { getMainWindow, focusMainWindow, getIconPathInAppiconset } from './mainWindow';

let tray: Tray | null = null;

function getTrayIcon(): NativeImage {
  const iconPath = getIconPathInAppiconset('32-mac.png');
  if (iconPath) {
    return nativeImage.createFromPath(iconPath);
  }
  return nativeImage.createEmpty();
}

export function setupTray(): void {
  if (process.platform !== 'darwin') return;

  const icon = getTrayIcon();
  const image = icon.isEmpty() ? nativeImage.createFromDataURL('data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAABAAAAAQCAYAAAAf8/9hAAAAHklEQVQ4T2NkYGD4z0ABYBwNwwh0AxgZGRnR3cEIAABhVgN0p0bjdAAAAABJRU5ErkJggg==') : icon;
  tray = new Tray(image.resize({ width: 22, height: 22 }));

  const contextMenu = Menu.buildFromTemplate([
    { label: 'Start recording', click: () => { focusMainWindow(); getMainWindow()?.webContents.send('nav:go', 'capture'); } },
    { type: 'separator' },
    { label: 'Open app', click: focusMainWindow },
    { label: 'Settings', click: () => { focusMainWindow(); getMainWindow()?.webContents.send('nav:go', 'settings'); } },
    { type: 'separator' },
    { label: 'Quit', click: () => app.quit() },
  ]);

  tray.setToolTip('Recordo');
  tray.setContextMenu(contextMenu);
  tray.on('click', focusMainWindow);
}

export function getTray(): Tray | null {
  return tray;
}
