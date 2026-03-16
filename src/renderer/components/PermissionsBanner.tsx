import React, { useCallback, useEffect, useState } from 'react';
import './PermissionsBanner.css';

interface PermissionsState {
  screen: boolean;
  microphone: boolean;
  screenStatus: string;
  microphoneStatus: string;
}

export function PermissionsBanner() {
  const [perms, setPerms] = useState<PermissionsState | null>(null);

  const recheck = useCallback(() => {
    window.api.permissions.get().then(setPerms);
  }, []);

  useEffect(() => {
    recheck();
  }, [recheck]);

  if (!perms) return null;
  const needScreen = !perms.screen && perms.screenStatus !== 'not-determined';
  const needMic = !perms.microphone && perms.microphoneStatus !== 'not-determined';
  if (!needScreen && !needMic) return null;

  return (
    <div className="permissions-banner">
      <div className="permissions-banner-title">Permissions needed</div>
      {needScreen && (
        <div className="permissions-banner-item">
          <p className="permissions-banner-description">
            Screen recording is required to capture your display. Enable it in System Settings → Privacy & Security → Screen Recording. The app listed there must match this app (Recordo or Electron if running from dev). After enabling, quit and reopen the app so the change is detected.
          </p>
          <div className="permissions-banner-actions">
            <button type="button" className="permissions-banner-btn" onClick={() => window.api.permissions.openScreen()}>
              Open Settings
            </button>
            <button type="button" className="permissions-banner-btn permissions-banner-btn-secondary" onClick={recheck}>
              Recheck
            </button>
          </div>
        </div>
      )}
      {needMic && (
        <div className="permissions-banner-item">
          <p className="permissions-banner-description">
            Microphone access may be needed for narration. Enable it in System Settings → Privacy & Security → Microphone.
          </p>
          <div className="permissions-banner-actions">
            <button type="button" className="permissions-banner-btn" onClick={() => window.api.permissions.openMic()}>
              Open Settings
            </button>
            <button type="button" className="permissions-banner-btn permissions-banner-btn-secondary" onClick={recheck}>
              Recheck
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
