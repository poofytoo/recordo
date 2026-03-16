import React, { useEffect, useState } from 'react';
import cx from 'classnames';
import './Settings.css';
import { MicVisualizer } from '../components/MicVisualizer';

declare global {
  interface Window {
    gapi?: unknown;
    google?: {
      picker: {
        ViewId: { DOCS: string };
        PickerBuilder: new () => unknown;
        DocsView: new (viewId?: string) => {
          setIncludeFolders: (v: boolean) => unknown;
          setSelectFolderEnabled: (v: boolean) => unknown;
          setOwnedByMe: (v: boolean) => unknown;
          setEnableDrives: (v: boolean) => unknown;
        };
        ViewGroup: new (viewId?: string) => {
          addLabel: (label: string) => unknown;
          addView: (view: unknown) => unknown;
        };
      };
    };
  }
}

interface SettingsProps {
  onSettingsChanged?: () => void;
}

function loadScript(src: string): Promise<void> {
  return new Promise((resolve, reject) => {
    if (document.querySelector(`script[src="${src}"]`)) {
      resolve();
      return;
    }
    const script = document.createElement('script');
    script.src = src;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error(`Failed to load ${src}`));
    document.head.appendChild(script);
  });
}

export function Settings({ onSettingsChanged }: SettingsProps) {
  const [saveFolder, setSaveFolder] = useState<string | null>(null);
  const [googleDriveFolder, setGoogleDriveFolderState] = useState<{ id: string; name: string } | null>(null);
  const [googleDriveFolderPath, setGoogleDriveFolderPath] = useState<string | null>(null);
  const [drivePickerLoading, setDrivePickerLoading] = useState(false);
  const [drivePickerError, setDrivePickerError] = useState<string | null>(null);
  const [authEmail, setAuthEmail] = useState<string | null>(null);
  const [audioDevices, setAudioDevices] = useState<Array<{ deviceId: string; label: string }>>([]);
  const [microphoneDeviceId, setMicrophoneDeviceIdState] = useState<string | null>(null);

  useEffect(() => {
    window.api.settings.get().then((s) => {
      setSaveFolder(s.saveFolder);
      setGoogleDriveFolderState(s.googleDriveFolder ?? null);
      setMicrophoneDeviceIdState(s.microphoneDeviceId ?? null);
    });
  }, []);

  useEffect(() => {
    let cancelled = false;
    navigator.mediaDevices.getUserMedia({ audio: true }).then((stream) => {
      stream.getTracks().forEach((t) => t.stop());
      return navigator.mediaDevices.enumerateDevices();
    }).then((devices) => {
      if (cancelled) return;
      setAudioDevices(
        devices
          .filter((d) => d.kind === 'audioinput')
          .map((d) => ({ deviceId: d.deviceId, label: d.label || `Microphone ${d.deviceId.slice(0, 8)}` }))
      );
    }).catch(() => {});
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    if (!googleDriveFolder?.id) {
      setGoogleDriveFolderPath(null);
      return;
    }
    const getPath = window.api.settings.getGoogleDriveFolderPath;
    if (typeof getPath !== 'function') {
      setGoogleDriveFolderPath(null);
      return;
    }
    let cancelled = false;
    getPath(googleDriveFolder.id).then((path) => {
      if (!cancelled) setGoogleDriveFolderPath(path);
    });
    return () => { cancelled = true; };
  }, [googleDriveFolder?.id]);

  useEffect(() => {
    const loadAuth = () => window.api.auth.getStatus().then((s) => setAuthEmail(s.signedIn ? s.email ?? null : null));
    loadAuth();
    const unsub = window.api.auth.onStateChanged(loadAuth);
    return unsub;
  }, []);

  const handleSignOut = async () => {
    await window.api.auth.signOut();
    setAuthEmail(null);
    onSettingsChanged?.();
  };

  const handleSelectFolder = async () => {
    const folder = await window.api.settings.selectFolder();
    if (folder) {
      setSaveFolder(folder);
      onSettingsChanged?.();
    }
  };

  const handleSelectGoogleDriveFolder = async () => {
    setDrivePickerError(null);
    setDrivePickerLoading(true);
    try {
      const [token, clientId] = await Promise.all([
        window.api.auth.getAccessToken(),
        window.api.settings.getGoogleClientId(),
      ]);
      if (!token) {
        setDrivePickerError('Sign in with Google first.');
        return;
      }
      if (!clientId) {
        setDrivePickerError('Google Drive is not configured.');
        return;
      }
      await loadScript('https://apis.google.com/js/api.js');
      const gapi = (window as Window & { gapi: { load: (name: string, cb: () => void) => void } }).gapi;
      if (!gapi) throw new Error('Google API failed to load');
      await new Promise<void>((resolve, reject) => {
        gapi.load('picker', () => {
          if (window.google?.picker) resolve();
          else reject(new Error('Picker failed to load'));
        });
      });
      const picker = window.google!.picker;
      const ViewId = picker.ViewId ?? { DOCS: 'docs' };
      // Picker setAppId() expects the Google Cloud Project Number (numeric), not the full OAuth client ID.
      const appId = clientId.includes('-') ? clientId.split('-')[0]! : clientId;

      // Three labeled views; use LIST mode to avoid thumbnail requests (which can 404 with some scopes).
      type DocsViewChain = { setIncludeFolders: (v: boolean) => DocsViewChain; setSelectFolderEnabled: (v: boolean) => DocsViewChain; setOwnedByMe: (v: boolean) => DocsViewChain; setEnableDrives: (v: boolean) => DocsViewChain; setMode: (m: string) => DocsViewChain };
      const listMode = (picker as { DocsViewMode?: { LIST: string } }).DocsViewMode?.LIST ?? 'LIST';
      const myDriveView = new picker.DocsView(ViewId.DOCS) as unknown as DocsViewChain;
      myDriveView.setIncludeFolders(true).setSelectFolderEnabled(true).setOwnedByMe(true).setMode(listMode);

      const sharedWithMeView = new picker.DocsView(ViewId.DOCS) as unknown as DocsViewChain;
      sharedWithMeView.setIncludeFolders(true).setSelectFolderEnabled(true).setOwnedByMe(false).setMode(listMode);

      const sharedDrivesView = new picker.DocsView(ViewId.DOCS) as unknown as DocsViewChain;
      sharedDrivesView.setIncludeFolders(true).setSelectFolderEnabled(true).setEnableDrives(true).setMode(listMode);

      interface PickerBuilderChain {
        setAppId: (id: string) => PickerBuilderChain;
        setOAuthToken: (token: string) => PickerBuilderChain;
        setTitle: (title: string) => PickerBuilderChain;
        addView: (v: unknown) => PickerBuilderChain;
        setCallback: (cb: (data: { action: string; docs: Array<{ id: string; name: string }> }) => void) => PickerBuilderChain;
        build: () => { setVisible: (v: boolean) => void };
      }
      const builder = new picker.PickerBuilder() as unknown as PickerBuilderChain;
      builder
        .setAppId(appId)
        .setOAuthToken(token)
        .setTitle('Choose a folder to save recordings to')
        .addView(myDriveView)
        .addView(sharedWithMeView)
        .addView(sharedDrivesView)
        .setCallback((data: { action: string; docs: Array<{ id: string; name: string }> }) => {
          if (data.action === 'picked' && data.docs?.length > 0) {
            const doc = data.docs[0];
            window.api.settings.setGoogleDriveFolder(doc.id, doc.name ?? 'Google Drive folder').then(() => {
              setGoogleDriveFolderState({ id: doc.id, name: doc.name ?? 'Google Drive folder' });
              onSettingsChanged?.();
            });
          }
        });
      builder.build().setVisible(true);
    } catch (err) {
      setDrivePickerError(err instanceof Error ? err.message : 'Could not open folder picker');
    } finally {
      setDrivePickerLoading(false);
    }
  };

  const handleClearGoogleDriveFolder = async () => {
    await window.api.settings.clearGoogleDriveFolder();
    setGoogleDriveFolderState(null);
    onSettingsChanged?.();
  };

  const handleMicrophoneChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const value = e.target.value;
    const deviceId = value === '' ? null : value;
    setMicrophoneDeviceIdState(deviceId);
    window.api.settings.setMicrophone(deviceId);
    onSettingsChanged?.();
  };

  return (
    <div className="settings-page">
      <h2>Settings</h2>
      <section className="settings-section">
        <label className="settings-label">Account</label>
        <div className="settings-row settings-account-row">
          <span className={cx('settings-folder-path', { empty: !authEmail })}>
            {authEmail ?? 'Not signed in'}
          </span>
          {authEmail && (
            <button type="button" className="settings-btn settings-btn-signout" onClick={handleSignOut}>
              Sign out
            </button>
          )}
        </div>
        {authEmail && (
          <p className="settings-hint">
            Sign out and sign back in if you need to refresh permissions (e.g. for Google Drive).
          </p>
        )}
      </section>
      <section className="settings-section">
        <label className="settings-label">Microphone</label>
        <div className="settings-row">
          <select
            className="settings-select"
            value={microphoneDeviceId ?? ''}
            onChange={handleMicrophoneChange}
          >
            <option value="">Default microphone</option>
            {audioDevices.map((d) => (
              <option key={d.deviceId} value={d.deviceId}>
                {d.label}
              </option>
            ))}
          </select>
        </div>
        <p className="settings-hint settings-mic-hint">Levels below show input from the selected microphone.</p>
        <MicVisualizer deviceId={microphoneDeviceId} />
      </section>
      <section className="settings-section">
        <label className="settings-label">Recordings save folder (local)</label>
        <div className="settings-row">
          <span className={cx('settings-folder-path', { empty: !saveFolder })}>
            {saveFolder || 'Not set'}
          </span>
          <button type="button" className="settings-btn" onClick={handleSelectFolder}>
            Change
          </button>
        </div>
      </section>
      <section className="settings-section">
        <label className="settings-label">Recordings save folder (Google Drive)</label>
        <div className="settings-row">
          <span className={cx('settings-folder-path', { empty: !googleDriveFolder })} title={googleDriveFolderPath ?? googleDriveFolder?.name ?? undefined}>
            {googleDriveFolder ? (googleDriveFolderPath ?? googleDriveFolder.name) : 'Not set'}
          </span>
          <button
            type="button"
            className="settings-btn"
            onClick={handleSelectGoogleDriveFolder}
            disabled={drivePickerLoading}
          >
            {drivePickerLoading ? 'Opening…' : 'Select folder'}
          </button>
          {googleDriveFolder && (
            <button type="button" className="settings-btn settings-btn-secondary" onClick={handleClearGoogleDriveFolder}>
              Clear
            </button>
          )}
        </div>
        {drivePickerError && <p className="settings-error">{drivePickerError}</p>}
        <p className="settings-hint">
          <button
            type="button"
            className="settings-link-button"
            onClick={() => {
              const url = googleDriveFolder
                ? `https://drive.google.com/drive/folders/${encodeURIComponent(googleDriveFolder.id)}`
                : 'https://drive.google.com/drive/my-drive';
              window.api.openExternal(url);
            }}
          >
            {googleDriveFolder ? 'Open this folder in Drive' : 'Open Drive'}
          </button>
        </p>
      </section>
    </div>
  );
}
