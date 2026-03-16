/**
 * Picker window for display/window source selection.
 * Shown when renderer calls getDisplayMedia(); user picks a source and we resolve the request.
 */

import { BrowserWindow, desktopCapturer, ipcMain } from 'electron';
import path from 'path';
import { pathToFileURL } from 'url';
import { IPC } from '../../shared/constants';

const isDev = process.env.NODE_ENV === 'development' || process.env.ELECTRON_LOAD_DEV === '1';

export interface PickerSource {
  id: string;
  name: string;
  thumbnailDataUrl: string;
  appIconDataUrl: string | null;
  displayId: string;
  type: 'screen' | 'window';
}

let pickerWindow: BrowserWindow | null = null;
let resolvePicker: ((sourceId: string) => void) | null = null;
let rejectPicker: ((err: Error) => void) | null = null;
/** Sources for the current picker; passed via IPC to avoid URL length limits (thumbnails are base64). */
let pendingPickerSources: PickerSource[] | null = null;

export function getCaptureSources(): Promise<PickerSource[]> {
  return desktopCapturer.getSources({
    types: ['screen', 'window'],
    thumbnailSize: { width: 200, height: 120 },
    fetchWindowIcons: true,
  }).then((sources) =>
    sources.map((s) => ({
      id: s.id,
      name: s.name,
      thumbnailDataUrl: s.thumbnail.toDataURL(),
      appIconDataUrl: s.appIcon ? s.appIcon.toDataURL() : null,
      displayId: s.display_id,
      type: s.id.startsWith('screen') ? 'screen' : 'window',
    }))
  );
}

export function openCapturePicker(sources: PickerSource[]): Promise<string> {
  return new Promise((resolve, reject) => {
    resolvePicker = resolve;
    rejectPicker = reject;
    pendingPickerSources = sources;

    if (pickerWindow && !pickerWindow.isDestroyed()) {
      pickerWindow.close();
    }

    pickerWindow = new BrowserWindow({
      width: 520,
      height: 400,
      title: 'Choose what to record',
      webPreferences: {
        preload: path.join(__dirname, '../preload.js'),
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: false,
      },
    });

    pickerWindow.setMenu(null);

    if (isDev) {
      pickerWindow.loadURL('http://localhost:5173/#/picker');
    } else {
      // loadFile() ignores the hash option; use loadURL with file URL so #/picker is applied
      const indexPath = path.join(__dirname, '../../../renderer/index.html');
      pickerWindow.loadURL(pathToFileURL(indexPath).href + '#/picker');
    }

    pickerWindow.on('closed', () => {
      pickerWindow = null;
      pendingPickerSources = null;
      if (rejectPicker) {
        rejectPicker(new Error('Picker closed'));
        rejectPicker = null;
      }
      resolvePicker = null;
    });
  });
}

export function selectCaptureSource(sourceId: string): void {
  if (resolvePicker) {
    resolvePicker(sourceId);
    resolvePicker = null;
    rejectPicker = null;
    if (pickerWindow && !pickerWindow.isDestroyed()) {
      pickerWindow.close();
      pickerWindow = null;
    }
  }
}

export function getPickerWindow(): BrowserWindow | null {
  return pickerWindow;
}

export function registerCaptureSelectHandler(): void {
  ipcMain.on(IPC.CAPTURE_SELECT, (_, sourceId: string) => {
    selectCaptureSource(sourceId);
  });
  ipcMain.handle(IPC.CAPTURE_GET_PICKER_SOURCES, () => {
    return pendingPickerSources ?? [];
  });
}
