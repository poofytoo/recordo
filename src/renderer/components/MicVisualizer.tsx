import React, { useEffect, useRef } from 'react';
import './MicVisualizer.css';

export interface MicVisualizerProps {
  deviceId: string | null;
}

export function MicVisualizer({ deviceId }: MicVisualizerProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number>(0);

  useEffect(() => {
    let cancelled = false;
    const constraints: MediaStreamConstraints = {
      audio: deviceId ? { deviceId: { exact: deviceId } } : true,
      video: false,
    };
    navigator.mediaDevices.getUserMedia(constraints).then((stream) => {
      if (cancelled) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      streamRef.current = stream;
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      const audioContext = new AudioContext();
      const source = audioContext.createMediaStreamSource(stream);
      const analyser = audioContext.createAnalyser();
      analyser.fftSize = 256;
      analyser.smoothingTimeConstant = 0.8;
      source.connect(analyser);
      const dataArray = new Uint8Array(analyser.frequencyBinCount);

      const draw = () => {
        if (cancelled) return;
        rafRef.current = requestAnimationFrame(draw);
        analyser.getByteFrequencyData(dataArray);
        const w = canvas.width;
        const h = canvas.height;
        ctx.fillStyle = '#1a1a1a';
        ctx.fillRect(0, 0, w, h);
        const barCount = Math.min(32, dataArray.length);
        const barWidth = w / barCount;
        for (let i = 0; i < barCount; i++) {
          const value = dataArray[Math.floor((i / barCount) * dataArray.length)] ?? 0;
          const barHeight = (value / 255) * h * 0.9;
          ctx.fillStyle = `hsl(${200 + (value / 255) * 60}, 70%, 50%)`;
          ctx.fillRect(i * barWidth, h - barHeight, barWidth - 1, barHeight);
        }
      };
      draw();
    }).catch(() => { });

    return () => {
      cancelled = true;
      cancelAnimationFrame(rafRef.current);
      streamRef.current?.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    };
  }, [deviceId]);

  return (
    <canvas
      ref={canvasRef}
      className="mic-visualizer"
      width={280}
      height={60}
    />
  );
}
