import type { AuthState } from '@shared/types';

export interface SettingsResult {
  saveFolder: string | null;
  googleDriveFolder: { id: string; name: string } | null;
  microphoneDeviceId: string | null;
}

export interface PermissionsResult {
  screen: boolean;
  microphone: boolean;
  screenStatus: string;
  microphoneStatus: string;
}

export interface DriveFileEntry {
  id: string;
  name: string;
  modifiedTime: string;
  /** Short-lived thumbnail URL from Drive API; use getDriveThumbnail() to fetch as data URL. */
  thumbnailLink?: string | null;
}

declare global {
  interface Window {
    api: {
      auth: {
        getStatus: () => Promise<AuthState>;
        getAccessToken: () => Promise<string | null>;
        signIn: () => Promise<void>;
        signOut: () => Promise<void>;
        onStateChanged: (callback: () => void) => () => void;
      };
      settings: {
        get: () => Promise<SettingsResult>;
        selectFolder: () => Promise<string | null>;
        setGoogleDriveFolder: (id: string, name: string) => Promise<void>;
        clearGoogleDriveFolder: () => Promise<void>;
        getGoogleClientId: () => Promise<string | null>;
        getGoogleDriveFolderPath: (folderId: string) => Promise<string | null>;
        setMicrophone: (deviceId: string | null) => Promise<void>;
      };
      recordings: {
        list: () => Promise<import('@shared/types').RecordingMetadata[]>;
        listDriveFiles: () => Promise<DriveFileEntry[]>;
        getDriveThumbnail: (thumbnailLink: string) => Promise<string | null>;
        getUrl: (id: string) => Promise<string | null>;
        deleteRecording: (id: string) => Promise<void>;
        deleteDriveFile: (driveFileId: string) => Promise<void>;
        setDriveFileId: (id: string, driveFileId: string) => Promise<void>;
        openInFinder: (id: string) => Promise<void>;
        saveBlob: (buffer: ArrayBuffer) => Promise<string>;
        uploadToGoogleDrive: (buffer: ArrayBuffer) => Promise<{ fileId: string }>;
        onSaved: (callback: (id: string) => void) => () => void;
      };
      recording: {
        showToolbar: () => Promise<void>;
        hideToolbar: () => Promise<void>;
        getMicMuted: () => Promise<boolean>;
        sendStop: () => void;
        sendDelete: () => void;
        sendMicMute: (muted: boolean) => void;
        sendScreenRecordingMute: (muted: boolean) => void;
        onToolbarStop: (callback: () => void) => () => void;
        onToolbarDelete: (callback: () => void) => () => void;
        onToolbarMicMute: (callback: (muted: boolean) => void) => () => void;
        onToolbarScreenRecordingMute: (callback: (muted: boolean) => void) => () => void;
      };
      capture: {
        selectSource: (sourceId: string) => void;
        getPickerSources: () => Promise<Array<{ id: string; name: string; thumbnailDataUrl: string; type: string }>>;
      };
      permissions: {
        get: () => Promise<PermissionsResult>;
        openScreen: () => Promise<void>;
        openMic: () => Promise<void>;
      };
      nav: {
        go: (route: string) => void;
        onNavigate: (callback: (route: string) => void) => () => void;
      };
      openExternal: (url: string) => Promise<void>;
    };
  }
}

export {};
