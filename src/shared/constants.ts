/**
 * Shared constants and IPC channel names.
 */

export const OAUTH_CALLBACK_PORT = 3847;
export const OAUTH_CALLBACK_PATH = '/callback';

export const IPC = {
  AUTH_GET_STATUS: 'auth:getStatus',
  AUTH_GET_ACCESS_TOKEN: 'auth:getAccessToken',
  AUTH_SIGN_IN: 'auth:signIn',
  AUTH_SIGN_OUT: 'auth:signOut',
  AUTH_STATE_CHANGED: 'auth:stateChanged',

  SETTINGS_GET: 'settings:get',
  SETTINGS_SELECT_FOLDER: 'settings:selectFolder',
  SETTINGS_SET_GOOGLE_DRIVE_FOLDER: 'settings:setGoogleDriveFolder',
  SETTINGS_CLEAR_GOOGLE_DRIVE_FOLDER: 'settings:clearGoogleDriveFolder',
  SETTINGS_GET_GOOGLE_CLIENT_ID: 'settings:getGoogleClientId',
  SETTINGS_GET_GOOGLE_DRIVE_FOLDER_PATH: 'settings:getGoogleDriveFolderPath',
  SETTINGS_SET_MICROPHONE: 'settings:setMicrophone',

  RECORDING_UPLOAD_TO_GOOGLE_DRIVE: 'recording:uploadToGoogleDrive',

  RECORDINGS_LIST: 'recordings:list',
  RECORDINGS_GET_URL: 'recordings:getUrl',
  RECORDINGS_DELETE: 'recordings:delete',
  RECORDINGS_SET_DRIVE_FILE_ID: 'recordings:setDriveFileId',
  RECORDINGS_OPEN_IN_FINDER: 'recordings:openInFinder',
  RECORDINGS_LIST_DRIVE: 'recordings:listDrive',
  RECORDINGS_GET_DRIVE_THUMBNAIL: 'recordings:getDriveThumbnail',
  RECORDINGS_DELETE_DRIVE_FILE: 'recordings:deleteDriveFile',
  RECORDINGS_SAVE: 'recordings:save',

  RECORDING_TOOLBAR_SHOW: 'recording:toolbar:show',
  RECORDING_TOOLBAR_HIDE: 'recording:toolbar:hide',
  RECORDING_TOOLBAR_STOP: 'recording:toolbar:stop',
  RECORDING_TOOLBAR_DELETE: 'recording:toolbar:delete',
  RECORDING_TOOLBAR_MIC_MUTE: 'recording:toolbar:micMute',
  RECORDING_GET_MIC_MUTED: 'recording:getMicMuted',
  RECORDING_TOOLBAR_SCREEN_RECORDING_MUTE: 'recording:toolbar:screenRecordingMute',
  RECORDING_TOOLBAR_STATE: 'recording:toolbar:state',

  RECORDING_SAVE_BLOB: 'recording:saveBlob',
  RECORDING_SAVED: 'recording:saved',

  CAPTURE_SELECT: 'capture:select',
  CAPTURE_GET_PICKER_SOURCES: 'capture:getPickerSources',

  PERMISSIONS_GET: 'permissions:get',
  PERMISSIONS_OPEN_SCREEN: 'permissions:openScreen',
  PERMISSIONS_OPEN_MIC: 'permissions:openMic',

  NAV_GO: 'nav:go',
  NAV_GET_ROUTE: 'nav:getRoute',

  OPEN_EXTERNAL: 'app:openExternal',
} as const;
