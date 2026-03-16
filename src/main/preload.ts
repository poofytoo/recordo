/**
 * Preload script: exposes a minimal, typed API to the renderer via contextBridge.
 * No raw ipcRenderer or require exposed.
 */

import { contextBridge, ipcRenderer } from 'electron';
import { IPC } from '../shared/constants';

const api = {
  auth: {
    getStatus: () => ipcRenderer.invoke(IPC.AUTH_GET_STATUS),
    getAccessToken: () => ipcRenderer.invoke(IPC.AUTH_GET_ACCESS_TOKEN),
    signIn: () => ipcRenderer.invoke(IPC.AUTH_SIGN_IN),
    signOut: () => ipcRenderer.invoke(IPC.AUTH_SIGN_OUT),
    onStateChanged: (callback: () => void) => {
      const handler = () => callback();
      ipcRenderer.on(IPC.AUTH_STATE_CHANGED, handler);
      return () => ipcRenderer.removeListener(IPC.AUTH_STATE_CHANGED, handler);
    },
  },
  settings: {
    get: () => ipcRenderer.invoke(IPC.SETTINGS_GET),
    selectFolder: () => ipcRenderer.invoke(IPC.SETTINGS_SELECT_FOLDER),
    setGoogleDriveFolder: (id: string, name: string) => ipcRenderer.invoke(IPC.SETTINGS_SET_GOOGLE_DRIVE_FOLDER, id, name),
    clearGoogleDriveFolder: () => ipcRenderer.invoke(IPC.SETTINGS_CLEAR_GOOGLE_DRIVE_FOLDER),
    getGoogleClientId: () => ipcRenderer.invoke(IPC.SETTINGS_GET_GOOGLE_CLIENT_ID),
    getGoogleDriveFolderPath: (folderId: string) => ipcRenderer.invoke(IPC.SETTINGS_GET_GOOGLE_DRIVE_FOLDER_PATH, folderId),
    setMicrophone: (deviceId: string | null) => ipcRenderer.invoke(IPC.SETTINGS_SET_MICROPHONE, deviceId),
  },
  recordings: {
    list: () => ipcRenderer.invoke(IPC.RECORDINGS_LIST),
    getUrl: (id: string) => ipcRenderer.invoke(IPC.RECORDINGS_GET_URL, id),
    deleteRecording: (id: string) => ipcRenderer.invoke(IPC.RECORDINGS_DELETE, id),
    deleteDriveFile: (driveFileId: string) => ipcRenderer.invoke(IPC.RECORDINGS_DELETE_DRIVE_FILE, driveFileId),
    setDriveFileId: (id: string, driveFileId: string) => ipcRenderer.invoke(IPC.RECORDINGS_SET_DRIVE_FILE_ID, id, driveFileId),
    openInFinder: (id: string) => ipcRenderer.invoke(IPC.RECORDINGS_OPEN_IN_FINDER, id),
    listDriveFiles: () => ipcRenderer.invoke(IPC.RECORDINGS_LIST_DRIVE),
    getDriveThumbnail: (thumbnailLink: string) => ipcRenderer.invoke(IPC.RECORDINGS_GET_DRIVE_THUMBNAIL, thumbnailLink),
    saveBlob: (buffer: ArrayBuffer) => ipcRenderer.invoke(IPC.RECORDING_SAVE_BLOB, buffer),
    uploadToGoogleDrive: (buffer: ArrayBuffer) => ipcRenderer.invoke(IPC.RECORDING_UPLOAD_TO_GOOGLE_DRIVE, buffer),
    onSaved: (callback: (id: string) => void) => {
      const handler = (_: unknown, id: string) => callback(id);
      ipcRenderer.on(IPC.RECORDING_SAVED, handler);
      return () => ipcRenderer.removeListener(IPC.RECORDING_SAVED, handler);
    },
  },
  recording: {
    showToolbar: () => ipcRenderer.invoke(IPC.RECORDING_TOOLBAR_SHOW),
    hideToolbar: () => ipcRenderer.invoke(IPC.RECORDING_TOOLBAR_HIDE),
    getMicMuted: () => ipcRenderer.invoke(IPC.RECORDING_GET_MIC_MUTED) as Promise<boolean>,
    sendStop: () => ipcRenderer.send(IPC.RECORDING_TOOLBAR_STOP),
    sendDelete: () => ipcRenderer.send(IPC.RECORDING_TOOLBAR_DELETE),
    sendMicMute: (muted: boolean) => ipcRenderer.send(IPC.RECORDING_TOOLBAR_MIC_MUTE, muted),
    sendScreenRecordingMute: (muted: boolean) => ipcRenderer.send(IPC.RECORDING_TOOLBAR_SCREEN_RECORDING_MUTE, muted),
    onToolbarStop: (callback: () => void) => {
      const handler = () => callback();
      ipcRenderer.on(IPC.RECORDING_TOOLBAR_STOP, handler);
      return () => ipcRenderer.removeListener(IPC.RECORDING_TOOLBAR_STOP, handler);
    },
    onToolbarDelete: (callback: () => void) => {
      const handler = () => callback();
      ipcRenderer.on(IPC.RECORDING_TOOLBAR_DELETE, handler);
      return () => ipcRenderer.removeListener(IPC.RECORDING_TOOLBAR_DELETE, handler);
    },
    onToolbarMicMute: (callback: (muted: boolean) => void) => {
      const handler = (_: unknown, muted: boolean) => callback(muted);
      ipcRenderer.on(IPC.RECORDING_TOOLBAR_MIC_MUTE, handler);
      return () => ipcRenderer.removeListener(IPC.RECORDING_TOOLBAR_MIC_MUTE, handler);
    },
    onToolbarScreenRecordingMute: (callback: (muted: boolean) => void) => {
      const handler = (_: unknown, muted: boolean) => callback(muted);
      ipcRenderer.on(IPC.RECORDING_TOOLBAR_SCREEN_RECORDING_MUTE, handler);
      return () => ipcRenderer.removeListener(IPC.RECORDING_TOOLBAR_SCREEN_RECORDING_MUTE, handler);
    },
  },
  capture: {
    selectSource: (sourceId: string) => ipcRenderer.send(IPC.CAPTURE_SELECT, sourceId),
    getPickerSources: () => ipcRenderer.invoke(IPC.CAPTURE_GET_PICKER_SOURCES),
  },
  permissions: {
    get: () => ipcRenderer.invoke(IPC.PERMISSIONS_GET),
    openScreen: () => ipcRenderer.invoke(IPC.PERMISSIONS_OPEN_SCREEN),
    openMic: () => ipcRenderer.invoke(IPC.PERMISSIONS_OPEN_MIC),
  },
  nav: {
    go: (route: string) => ipcRenderer.send(IPC.NAV_GO, route),
    onNavigate: (callback: (route: string) => void) => {
      const handler = (_: unknown, route: string) => callback(route);
      ipcRenderer.on(IPC.NAV_GO, handler);
      return () => ipcRenderer.removeListener(IPC.NAV_GO, handler);
    },
  },
  openExternal: (url: string) => ipcRenderer.invoke(IPC.OPEN_EXTERNAL, url),
};

contextBridge.exposeInMainWorld('api', api);
