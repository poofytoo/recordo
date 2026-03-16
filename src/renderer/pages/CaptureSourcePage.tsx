import React, { useState, useRef, useCallback, useEffect } from 'react';
import type { Route } from '@shared/types';
import './CaptureSourcePage.css';

interface CaptureSourcePageProps {
  onNavigate: (route: Route) => void;
}

export function CaptureSourcePage({ onNavigate }: CaptureSourcePageProps) {
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [noMicWarning, setNoMicWarning] = useState(false);
  const [loading, setLoading] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);

  // Apply stream to video once the element is mounted (it only mounts when stream is set).
  useEffect(() => {
    if (stream && videoRef.current) {
      videoRef.current.srcObject = stream;
    }
    return () => {
      if (videoRef.current) videoRef.current.srcObject = null;
    };
  }, [stream]);

  const startCapture = useCallback(async () => {
    setError(null);
    setNoMicWarning(false);
    setLoading(true);
    try {
      // Request display with video only; we add microphone separately so the only audio track is the mic.
      const mediaStream = await navigator.mediaDevices.getDisplayMedia({
        video: true,
        audio: false,
      });
      const settings = await window.api.settings.get();
      const micDeviceId = settings.microphoneDeviceId;
      try {
        const micStream = await navigator.mediaDevices.getUserMedia({
          audio: micDeviceId ? { deviceId: { exact: micDeviceId } } : true,
          video: false,
        });
        const micTrack = micStream.getAudioTracks()[0];
        if (micTrack) {
          mediaStream.addTrack(micTrack);
        }
        micStream.getTracks().forEach((t) => {
          if (t !== micTrack) t.stop();
        });
      } catch (err) {
        // Mic is required for audio; show a warning but continue with video-only
        console.warn('Microphone access failed:', err);
        setNoMicWarning(true);
      }
      if (mediaStream.getAudioTracks().length === 0) {
        setNoMicWarning(true);
      } else {
        setNoMicWarning(false);
      }
      setStream(mediaStream);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not get capture source');
    } finally {
      setLoading(false);
    }
  }, []);

  const cancel = useCallback(() => {
    stream?.getTracks().forEach((t) => t.stop());
    setStream(null);
    onNavigate('home');
  }, [stream, onNavigate]);

  const startRecording = useCallback(() => {
    if (!stream) return;
    const chunks: Blob[] = [];
    const hasAudio = stream.getAudioTracks().length > 0;
    const mimeTypes = hasAudio
      ? ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm']
      : ['video/webm;codecs=vp9', 'video/webm'];
    const mimeType = mimeTypes.find((t) => MediaRecorder.isTypeSupported(t)) ?? 'video/webm';
    const options: MediaRecorderOptions = {
      mimeType,
      videoBitsPerSecond: 2500000,
    };
    if (hasAudio) {
      options.audioBitsPerSecond = 128000;
    }
    const recorder = new MediaRecorder(stream, options);
    recorder.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
    recorder.start(1000);
    (window as unknown as { __mediaRecorder?: MediaRecorder }).__mediaRecorder = recorder;
    (window as unknown as { __recordingChunks?: Blob[] }).__recordingChunks = chunks;
    (window as unknown as { __captureStream?: MediaStream }).__captureStream = stream;
    window.api.recording.showToolbar();
    onNavigate('recording-active');
  }, [stream, onNavigate]);

  return (
    <div className="capture-page">
      <h2>Choose what to record</h2>
      <p className="capture-page-desc">
        Click below to pick a screen or window. You’ll see a short preview before recording starts.
      </p>
      {!stream ? (
        <>
          {error && <p className="capture-page-error">{error}</p>}
          <button
            type="button"
            className="capture-page-btn capture-page-btn-primary"
            onClick={startCapture}
            disabled={loading}
          >
            {loading ? 'Opening picker…' : 'Choose source and preview'}
          </button>
          <button type="button" className="capture-page-btn capture-page-btn-secondary" onClick={cancel}>
            Cancel
          </button>
        </>
      ) : (
        <>
          {noMicWarning && (
            <p className="capture-page-error">
              No microphone—recording will be video only. Check Settings → Microphone and try again.
            </p>
          )}
          <div className="capture-page-preview-wrap">
            <video ref={videoRef} autoPlay muted playsInline className="capture-page-preview-video" />
          </div>
          <button type="button" className="capture-page-btn capture-page-btn-danger" onClick={startRecording}>
            Start recording
          </button>
          <button type="button" className="capture-page-btn capture-page-btn-secondary" onClick={cancel}>
            Cancel
          </button>
        </>
      )}
    </div>
  );
}
