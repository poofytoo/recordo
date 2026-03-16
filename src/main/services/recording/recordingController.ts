/**
 * Recording lifecycle: toolbar window and forwarding of toolbar events.
 */

import { ipcMain, BrowserWindow } from 'electron';
import path from 'path';
import { pathToFileURL } from 'url';
import { IPC } from '../../../shared/constants';

let toolbarWindow: BrowserWindow | null = null;
let recordingTarget: Electron.WebContents | null = null;
/** Current mic muted state so the floating toolbar can sync when it loads. */
let lastMicMuted = false;

const isDev = process.env.NODE_ENV === 'development' || process.env.ELECTRON_LOAD_DEV === '1';

function createToolbarWindow(): BrowserWindow {
  toolbarWindow = new BrowserWindow({
    width: 400,
    height: 48,
    frame: false,
    transparent: true,
    backgroundColor: '#00000000',
    alwaysOnTop: true,
    resizable: false,
    skipTaskbar: true,
    hasShadow: true,
    webPreferences: {
      preload: path.join(__dirname, '../../preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
    },
  });

  if (isDev) {
    toolbarWindow.loadURL('http://localhost:5173/#/toolbar');
  } else {
    // __dirname is .../dist/main/main/services/recording → need ../../../../renderer
    const indexPath = path.join(__dirname, '../../../../renderer/index.html');
    toolbarWindow.loadURL(pathToFileURL(indexPath).href + '#/toolbar');
  }

  toolbarWindow.on('closed', () => {
    toolbarWindow = null;
  });

  return toolbarWindow;
}

function forwardToRecording(channel: string, ...args: unknown[]): void {
  if (recordingTarget && !recordingTarget.isDestroyed()) {
    recordingTarget.send(channel, ...args);
  }
}

export function registerRecordingController(
  getMainWindow: () => BrowserWindow | null
): void {
  ipcMain.handle(IPC.RECORDING_TOOLBAR_SHOW, () => {
    recordingTarget = getMainWindow()?.webContents ?? null;
    if (!toolbarWindow || toolbarWindow.isDestroyed()) {
      createToolbarWindow();
    }
    if (toolbarWindow) toolbarWindow.show();
  });

  ipcMain.handle(IPC.RECORDING_TOOLBAR_HIDE, () => {
    if (toolbarWindow && !toolbarWindow.isDestroyed()) {
      toolbarWindow.close();
      toolbarWindow = null;
    }
    recordingTarget = null;
  });

  ipcMain.handle(IPC.RECORDING_GET_MIC_MUTED, () => lastMicMuted);

  ipcMain.on(IPC.RECORDING_TOOLBAR_STOP, (_event) => {
    forwardToRecording(IPC.RECORDING_TOOLBAR_STOP);
  });

  ipcMain.on(IPC.RECORDING_TOOLBAR_DELETE, (_event) => {
    forwardToRecording(IPC.RECORDING_TOOLBAR_DELETE);
  });

  ipcMain.on(IPC.RECORDING_TOOLBAR_MIC_MUTE, (_event, muted: boolean) => {
    lastMicMuted = muted;
    forwardToRecording(IPC.RECORDING_TOOLBAR_MIC_MUTE, muted);
    if (toolbarWindow && !toolbarWindow.isDestroyed()) {
      toolbarWindow.webContents.send(IPC.RECORDING_TOOLBAR_MIC_MUTE, muted);
    }
  });

  ipcMain.on(IPC.RECORDING_TOOLBAR_SCREEN_RECORDING_MUTE, (_event, muted: boolean) => {
    forwardToRecording(IPC.RECORDING_TOOLBAR_SCREEN_RECORDING_MUTE, muted);
  });
}
