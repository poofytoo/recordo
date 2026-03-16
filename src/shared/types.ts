/**
 * Shared types used by main and renderer.
 */

export interface AuthState {
  signedIn: boolean;
  email?: string;
  name?: string;
}

export interface StoredAuth {
  accessToken: string;
  refreshToken?: string;
  expiresAt?: number;
  email?: string;
  name?: string;
}

export interface Settings {
  saveFolder: string | null;
}

export interface RecordingMetadata {
  id: string;
  filePath: string;
  fileName: string;
  createdAt: number;
  duration?: number;
  driveFileId?: string;
}

export type Route =
  | 'login'
  | 'home'
  | 'settings'
  | 'recordings'
  | 'capture'
  | 'recording-active'
  | 'recording-preview';

export interface ToolbarState {
  micMuted: boolean;
  screenRecordingMuted: boolean;
}
