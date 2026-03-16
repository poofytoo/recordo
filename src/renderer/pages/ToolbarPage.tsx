import React, { useState, useEffect } from 'react';
import { RecordingToolbar } from '../components/RecordingToolbar';
import './ToolbarPage.css';

export function ToolbarPage() {
  const [micMuted, setMicMuted] = useState(false);
  const [hasApi, setHasApi] = useState(false);

  useEffect(() => {
    setHasApi(!!(typeof window !== 'undefined' && window.api?.recording));
  }, []);

  useEffect(() => {
    if (!hasApi || !window.api?.recording) return;
    let unsub: (() => void) | undefined;
    window.api.recording.getMicMuted?.().then((muted: boolean) => {
      setMicMuted(!!muted);
    }).catch(() => {});
    if (window.api.recording.onToolbarMicMute) {
      unsub = window.api.recording.onToolbarMicMute((muted: boolean) => {
        setMicMuted(muted);
      });
    }
    return () => { unsub?.(); };
  }, [hasApi]);

  useEffect(() => {
    document.body.classList.add('toolbar-window');
    return () => document.body.classList.remove('toolbar-window');
  }, []);

  const handleMicToggle = (muted: boolean) => {
    setMicMuted(muted);
    if (window.api?.recording?.sendMicMute) window.api.recording.sendMicMute(muted);
  };

  const handleStop = () => {
    if (window.api?.recording?.sendStop) window.api.recording.sendStop();
  };

  const handleDelete = () => {
    if (window.api?.recording?.sendDelete) window.api.recording.sendDelete();
  };

  if (!hasApi) {
    return (
      <div className="toolbar-page toolbar-page-error">
        Toolbar: API not ready. Close and use the main window.
      </div>
    );
  }

  return (
    <div className="toolbar-page">
      <RecordingToolbar
        showGrippy
        micMuted={micMuted}
        onMicToggle={handleMicToggle}
        onStop={handleStop}
        onDelete={handleDelete}
      />
    </div>
  );
}
