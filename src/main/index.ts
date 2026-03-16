/**
 * Main process entry. Creates main window, tray, and registers services.
 * Load .env from project root in dev; from app resources in packaged release.
 */
(function loadEnv() {
  const path = require('path');
  const { app } = require('electron');
  if (app.isPackaged && process.resourcesPath) {
    require('dotenv').config({ path: path.join(process.resourcesPath, '.env') });
  } else {
    require('dotenv').config();
  }
})();

import path from 'path';
import { app, ipcMain, session, shell } from 'electron';
import { createMainWindow, getMainWindow, focusMainWindow, getAppIconAsNativeImage } from './windows/mainWindow';
import { startProductionServer } from './server/productionServer';
import { setupTray } from './windows/tray';
import { registerAuthHandlers } from './services/auth/googleAuth';
import { registerSettingsHandlers } from './services/storage/settingsStore';
import { registerRecordingsHandlers, registerRecordingProtocol } from './services/library/recordingsLibrary';
import { registerRecordingController } from './services/recording/recordingController';
import { registerPermissionsHandlers } from './services/permissions';
import { registerDisplayMediaHandler } from './services/capture/displayMediaHandler';
import { registerCaptureSelectHandler } from './windows/capturePickerWindow';
import { IPC } from '../shared/constants';

function registerNavHandlers(): void {
  ipcMain.on(IPC.NAV_GO, (_, route: string) => {
    const win = getMainWindow();
    if (win && !win.isDestroyed()) {
      win.webContents.send(IPC.NAV_GO, route);
    }
  });
}

function registerOpenExternal(): void {
  ipcMain.handle(IPC.OPEN_EXTERNAL, (_, url: string) => {
    if (typeof url === 'string' && (url.startsWith('http://') || url.startsWith('https://'))) {
      shell.openExternal(url);
    }
  });
}

app.whenReady().then(async () => {
  registerRecordingProtocol();
  registerDisplayMediaHandler(session.defaultSession);
  registerCaptureSelectHandler();
  registerAuthHandlers();
  registerSettingsHandlers();
  registerRecordingsHandlers();
  registerRecordingController(getMainWindow);
  registerPermissionsHandlers();
  registerNavHandlers();
  registerOpenExternal();

  if (process.platform === 'darwin') {
    const dockIcon = getAppIconAsNativeImage();
    if (dockIcon && !dockIcon.isEmpty()) app.dock.setIcon(dockIcon);
  }
  const isDev = process.env.NODE_ENV === 'development' || process.env.ELECTRON_LOAD_DEV === '1';
  if (!isDev) {
    const rendererRoot = path.join(app.getAppPath(), 'dist', 'renderer');
    await startProductionServer(rendererRoot);
  }
  createMainWindow();
  setupTray();
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('activate', () => {
  if (getMainWindow() === null) {
    createMainWindow();
  } else {
    focusMainWindow();
  }
});
