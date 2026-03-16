/**
 * macOS permission checks and opening System Settings.
 * Screen recording: we probe with desktopCapturer.getSources() because
 * getMediaAccessStatus('screen') can be wrong after grant/restart in release builds.
 */

import { ipcMain, systemPreferences, shell, desktopCapturer } from 'electron';
import { IPC } from '../../shared/constants';

const SCREEN_PROBE_TIMEOUT_MS = 3000;

async function hasScreenCaptureAccess(): Promise<boolean> {
  try {
    const sources = await Promise.race([
      desktopCapturer.getSources({
        types: ['screen'],
        thumbnailSize: { width: 0, height: 0 },
      }),
      new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error('timeout')), SCREEN_PROBE_TIMEOUT_MS)
      ),
    ]);
    return Array.isArray(sources) && sources.length > 0;
  } catch {
    return false;
  }
}

export function registerPermissionsHandlers(): void {
  ipcMain.handle(IPC.PERMISSIONS_GET, async () => {
    const screenStatus = systemPreferences.getMediaAccessStatus('screen');
    const mic = systemPreferences.getMediaAccessStatus('microphone');
    const screenGranted = await hasScreenCaptureAccess();
    return {
      screen: screenGranted,
      microphone: mic === 'granted',
      screenStatus: screenGranted ? 'granted' : screenStatus,
      microphoneStatus: mic,
    };
  });

  ipcMain.handle(IPC.PERMISSIONS_OPEN_SCREEN, () => {
    shell.openExternal('x-apple.systempreferences:com.apple.preference.security?Privacy_ScreenCapture');
  });

  ipcMain.handle(IPC.PERMISSIONS_OPEN_MIC, () => {
    shell.openExternal('x-apple.systempreferences:com.apple.preference.security?Privacy_Microphone');
  });
}
