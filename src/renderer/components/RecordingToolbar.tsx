import React, { useEffect, useRef, useState } from 'react';
import cx from 'classnames';
import './RecordingToolbar.css';

function formatElapsed(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function ToolbarVisualizer() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number>(0);

  useEffect(() => {
    let cancelled = false;
    const run = async () => {
      try {
        const settings = await window.api?.settings?.get?.();
        const deviceId = settings?.microphoneDeviceId ?? undefined;
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: deviceId ? { deviceId: { exact: deviceId } } : true,
          video: false,
        });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        const canvas = canvasRef.current;
        if (!canvas || !canvas.getContext('2d')) return;
        const ctx = canvas.getContext('2d')!;
        const audioContext = new AudioContext();
        const source = audioContext.createMediaStreamSource(stream);
        const analyser = audioContext.createAnalyser();
        analyser.fftSize = 64;
        analyser.smoothingTimeConstant = 0.6;
        source.connect(analyser);
        const dataArray = new Uint8Array(analyser.frequencyBinCount);

        const draw = () => {
          if (cancelled) return;
          rafRef.current = requestAnimationFrame(draw);
          analyser.getByteFrequencyData(dataArray);
          const w = canvas.width;
          const h = canvas.height;
          ctx.fillStyle = 'rgba(20, 20, 20, 0.9)';
          ctx.fillRect(0, 0, w, h);
          const barCount = 8;
          const barWidth = w / barCount;
          for (let i = 0; i < barCount; i++) {
            const value = dataArray[Math.floor((i / barCount) * dataArray.length)] ?? 0;
            const barHeight = (value / 255) * h * 0.85;
            ctx.fillStyle = 'rgba(46, 204, 113, 0.9)';
            ctx.fillRect(i * barWidth + 1, h - barHeight, barWidth - 2, barHeight);
          }
        };
        draw();
      } catch {
        // no mic or permission
      }
    };
    run();
    return () => {
      cancelled = true;
      cancelAnimationFrame(rafRef.current);
      streamRef.current?.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className="recording-toolbar-visualizer"
      width={56}
      height={24}
    />
  );
}

export interface RecordingToolbarProps {
  showGrippy?: boolean;
  micMuted: boolean;
  onMicToggle: (muted: boolean) => void;
  onStop: () => void;
  onDelete: () => void;
}

export function RecordingToolbar({
  showGrippy = false,
  micMuted,
  onMicToggle,
  onStop,
  onDelete,
}: RecordingToolbarProps) {
  const startTimeRef = useRef(Date.now());
  const [elapsedSeconds, setElapsedSeconds] = useState(0);

  useEffect(() => {
    const interval = setInterval(() => {
      setElapsedSeconds(Math.floor((Date.now() - startTimeRef.current) / 1000));
    }, 1000);
    return () => clearInterval(interval);
  }, []);

  return (
    <div className={cx('recording-toolbar', { 'recording-toolbar--float': showGrippy, 'recording-toolbar--embedded': !showGrippy })}>
      {showGrippy && (
        <div className="recording-toolbar-grippy" title="Drag to move">
          {[...Array(6)].map((_, i) => (
            <span key={i} className="recording-toolbar-grippy-dot" />
          ))}
        </div>
      )}
      <div className="recording-toolbar-dot" title="Recording" />
      <span className="recording-toolbar-timer">
        {formatElapsed(elapsedSeconds)}
      </span>
      <div className="recording-toolbar-visualizer-wrap">
        {!micMuted ? (
          <ToolbarVisualizer />
        ) : (
          <div className="recording-toolbar-visualizer recording-toolbar-visualizer-muted" />
        )}
      </div>
      <div className="recording-toolbar-buttons">
        <button
          type="button"
          className={cx('recording-toolbar-btn', { active: micMuted })}
          onClick={() => onMicToggle(!micMuted)}
          title={micMuted ? 'Unmute mic' : 'Mute mic'}
        >
          Mic&nbsp;{micMuted ? 'Off' : 'On'}
        </button>
        <button type="button" className="recording-toolbar-btn recording-toolbar-btn-stop" onClick={onStop}>
          Stop
        </button>
        <button type="button" className="recording-toolbar-btn recording-toolbar-btn-delete" onClick={onDelete}>
          Delete
        </button>
      </div>
    </div>
  );
}
