import React, { useEffect, useRef, useState } from 'react';
import type { Route } from '@shared/types';
import { RecordingToolbar } from '../components/RecordingToolbar';
import './RecordingActivePage.css';

interface RecordingActivePageProps {
  onNavigate: (route: Route) => void;
}

declare global {
  interface Window {
    __mediaRecorder?: MediaRecorder;
    __recordingChunks?: Blob[];
    __captureStream?: MediaStream;
    __previewBlobUrl?: string;
    __previewBlob?: Blob;
  }
}

export function RecordingActivePage({ onNavigate }: RecordingActivePageProps) {
  const cleanupRef = useRef<(() => void)[]>([]);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [micMuted, setMicMuted] = useState(false);

  useEffect(() => {
    const stream = window.__captureStream;
    if (videoRef.current && stream) {
      videoRef.current.srcObject = stream;
    }
  }, []);

  useEffect(() => {
    const recorder = window.__mediaRecorder;
    const stream = window.__captureStream;

    const handleStop = () => {
      if (!recorder || !window.__recordingChunks) return;
      recorder.onstop = () => {
        const blob = new Blob(window.__recordingChunks, { type: 'video/webm' });
        window.__previewBlobUrl = URL.createObjectURL(blob);
        window.__previewBlob = blob;
        stream?.getTracks().forEach((t) => t.stop());
        window.api.recording.hideToolbar();
        onNavigate('recording-preview');
      };
      recorder.stop();
    };

    const handleDelete = () => {
      if (recorder) recorder.stop();
      stream?.getTracks().forEach((t) => t.stop());
      window.api.recording.hideToolbar();
      onNavigate('home');
    };

    const handleMicMute = (muted: boolean) => {
      setMicMuted(muted);
      const audioTracks = stream?.getAudioTracks();
      audioTracks?.forEach((t) => { t.enabled = !muted; });
    };

    const handleScreenRecordingMute = (muted: boolean) => {
      const videoTracks = stream?.getVideoTracks();
      videoTracks?.forEach((t) => { t.enabled = !muted; });
    };

    const unsubStop = window.api.recording.onToolbarStop(handleStop);
    const unsubDelete = window.api.recording.onToolbarDelete(handleDelete);
    const unsubMic = window.api.recording.onToolbarMicMute(handleMicMute);
    const onScreenRecordingMute = window.api.recording.onToolbarScreenRecordingMute;
    const unsubScreenRecording =
      typeof onScreenRecordingMute === 'function'
        ? onScreenRecordingMute(handleScreenRecordingMute)
        : () => {};

    cleanupRef.current = [unsubStop, unsubDelete, unsubMic, unsubScreenRecording];
    return () => {
      cleanupRef.current.forEach((fn) => fn());
    };
  }, [onNavigate]);

  const handleMicToggle = (muted: boolean) => {
    setMicMuted(muted);
    const stream = window.__captureStream;
    stream?.getAudioTracks().forEach((t) => { t.enabled = !muted; });
    window.api.recording.sendMicMute(muted);
  };

  const handleStop = () => {
    const recorder = window.__mediaRecorder;
    const stream = window.__captureStream;
    if (!recorder || !window.__recordingChunks) return;
    recorder.onstop = () => {
      const blob = new Blob(window.__recordingChunks, { type: 'video/webm' });
      window.__previewBlobUrl = URL.createObjectURL(blob);
      window.__previewBlob = blob;
      stream?.getTracks().forEach((t) => t.stop());
      window.api.recording.hideToolbar();
      onNavigate('recording-preview');
    };
    recorder.stop();
  };

  const handleDelete = () => {
    const recorder = window.__mediaRecorder;
    const stream = window.__captureStream;
    if (recorder) recorder.stop();
    stream?.getTracks().forEach((t) => t.stop());
    window.api.recording.hideToolbar();
    onNavigate('home');
  };

  const hasStream = typeof window !== 'undefined' && !!window.__captureStream;

  return (
    <div className="recording-active-page">
      <h2>Recording in progress</h2>
      <div className="recording-active-page-toolbar">
        <RecordingToolbar
          showGrippy={false}
          micMuted={micMuted}
          onMicToggle={handleMicToggle}
          onStop={handleStop}
          onDelete={handleDelete}
        />
      </div>
      {hasStream && (
        <video
          ref={videoRef}
          className="recording-active-page-preview-video"
          autoPlay
          muted
          playsInline
        />
      )}
    </div>
  );
}
