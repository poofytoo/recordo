/**
 * Persistent settings using electron-store.
 * Used by main process only.
 */

import { ipcMain, dialog } from 'electron';
import Store from 'electron-store';
import type { StoredAuth, RecordingMetadata } from '../../../shared/types';
import { IPC } from '../../../shared/constants';
import { getDriveFolderPath } from '../drive/uploadToDrive';

export interface StoreSchema {
  saveFolder: string | null;
  googleDriveFolderId: string | null;
  googleDriveFolderName: string | null;
  microphoneDeviceId: string | null;
  auth: StoredAuth | null;
  recordings: RecordingMetadata[];
}

const defaults: StoreSchema = {
  saveFolder: null,
  googleDriveFolderId: null,
  googleDriveFolderName: null,
  microphoneDeviceId: null,
  auth: null,
  recordings: [],
};

const store = new Store<StoreSchema>({
  defaults,
});

export function getSaveFolder(): string | null {
  return store.get('saveFolder');
}

export function setSaveFolder(path: string): void {
  store.set('saveFolder', path);
}

export function getGoogleDriveFolder(): { id: string; name: string } | null {
  const id = store.get('googleDriveFolderId');
  const name = store.get('googleDriveFolderName');
  if (!id) return null;
  return { id, name: name ?? 'Google Drive folder' };
}

export function setGoogleDriveFolder(id: string, name: string): void {
  store.set('googleDriveFolderId', id);
  store.set('googleDriveFolderName', name);
}

export function clearGoogleDriveFolder(): void {
  store.set('googleDriveFolderId', null);
  store.set('googleDriveFolderName', null);
}

export function getMicrophoneDeviceId(): string | null {
  return store.get('microphoneDeviceId');
}

export function setMicrophoneDeviceId(deviceId: string | null): void {
  store.set('microphoneDeviceId', deviceId);
}

export function getAuth(): StoredAuth | null {
  return store.get('auth');
}

export function setAuth(auth: StoredAuth | null): void {
  store.set('auth', auth);
}

export function getRecordings(): RecordingMetadata[] {
  return store.get('recordings', []);
}

export function addRecording(rec: RecordingMetadata): void {
  const list = store.get('recordings', []);
  list.push(rec);
  store.set('recordings', list);
}

export function removeRecording(id: string): RecordingMetadata | null {
  const list = store.get('recordings', []);
  const idx = list.findIndex((r) => r.id === id);
  if (idx === -1) return null;
  const [removed] = list.splice(idx, 1);
  store.set('recordings', list);
  return removed;
}

export function setRecordingDriveFileId(id: string, driveFileId: string): void {
  const list = store.get('recordings', []);
  const rec = list.find((r) => r.id === id);
  if (rec) {
    rec.driveFileId = driveFileId;
    store.set('recordings', list);
  }
}

export function getStore(): Store<StoreSchema> {
  return store;
}

export function registerSettingsHandlers(): void {
  ipcMain.handle(IPC.SETTINGS_GET, () => ({
    saveFolder: getSaveFolder(),
    googleDriveFolder: getGoogleDriveFolder(),
    microphoneDeviceId: getMicrophoneDeviceId(),
  }));

  ipcMain.handle(IPC.SETTINGS_SET_MICROPHONE, (_, deviceId: string | null) => {
    setMicrophoneDeviceId(deviceId);
  });

  ipcMain.handle(IPC.SETTINGS_GET_GOOGLE_CLIENT_ID, () => process.env.GOOGLE_CLIENT_ID ?? null);

  ipcMain.handle(IPC.SETTINGS_SET_GOOGLE_DRIVE_FOLDER, (_, id: string, name: string) => {
    setGoogleDriveFolder(id, name);
  });

  ipcMain.handle(IPC.SETTINGS_CLEAR_GOOGLE_DRIVE_FOLDER, () => {
    clearGoogleDriveFolder();
  });

  ipcMain.handle(IPC.SETTINGS_GET_GOOGLE_DRIVE_FOLDER_PATH, (_, folderId: string) =>
    getDriveFolderPath(folderId)
  );

  ipcMain.handle(IPC.SETTINGS_SELECT_FOLDER, async () => {
    const result = await dialog.showOpenDialog({
      properties: ['openDirectory'],
      title: 'Choose folder for recordings',
    });
    if (result.canceled || result.filePaths.length === 0) return null;
    const folder = result.filePaths[0];
    setSaveFolder(folder);
    return folder;
  });
}
