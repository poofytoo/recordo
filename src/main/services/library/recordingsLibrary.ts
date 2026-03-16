/**
 * Recordings library: index, file handling, and custom protocol for playback.
 * Uses app-recording://<id> so the renderer can play files without loading file:// (blocked by security).
 */

import { ipcMain, BrowserWindow, protocol, shell } from 'electron';
import { spawnSync } from 'child_process';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { getSaveFolder, getRecordings, addRecording, removeRecording, setRecordingDriveFileId } from '../storage/settingsStore';
import { uploadRecordingToGoogleDrive, listVideoFilesInDriveFolder, fetchDriveThumbnailAsDataUrl, deleteDriveFile } from '../drive/uploadToDrive';
import type { RecordingMetadata } from '../../../shared/types';
import { IPC } from '../../../shared/constants';

const RECORDING_PROTOCOL = 'app-recording';

function generateId(): string {
  return `rec_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
}

function generateFileName(): string {
  const now = new Date();
  const pad = (n: number) => n.toString().padStart(2, '0');
  const date = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
  const time = `${pad(now.getHours())}-${pad(now.getMinutes())}-${pad(now.getSeconds())}`;
  return `Recording_${date}_${time}.webm`;
}

const FFMPEG_TIMEOUT_MS = 30_000;

/**
 * Remux WebM with ffmpeg so duration metadata is written (fixes duration 0 in players).
 * Returns remuxed buffer or null on any failure (ffmpeg not on PATH, non-zero exit, etc.).
 */
function remuxWebmWithFfmpeg(buffer: Buffer): Buffer | null {
  const tmpDir = os.tmpdir();
  const prefix = `recordo-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const tempIn = path.join(tmpDir, `${prefix}.webm`);
  const tempOut = path.join(tmpDir, `${prefix}-fixed.webm`);
  try {
    fs.writeFileSync(tempIn, buffer);
    const result = spawnSync('ffmpeg', ['-i', tempIn, '-c', 'copy', '-y', tempOut], {
      encoding: 'utf8',
      timeout: FFMPEG_TIMEOUT_MS,
      maxBuffer: 1024 * 1024,
    });
    if (result.status !== 0 || !fs.existsSync(tempOut)) return null;
    const remuxed = fs.readFileSync(tempOut);
    return remuxed.length > 0 ? remuxed : null;
  } catch {
    return null;
  } finally {
    try {
      if (fs.existsSync(tempIn)) fs.unlinkSync(tempIn);
    } catch {
      // ignore
    }
    try {
      if (fs.existsSync(tempOut)) fs.unlinkSync(tempOut);
    } catch {
      // ignore
    }
  }
}

export function registerRecordingsHandlers(): void {
  ipcMain.handle(IPC.RECORDINGS_LIST, () => getRecordings());

  ipcMain.handle(IPC.RECORDINGS_GET_URL, (_, id: string) => {
    const list = getRecordings();
    const rec = list.find((r) => r.id === id);
    if (!rec || !fs.existsSync(rec.filePath)) return null;
    return `${RECORDING_PROTOCOL}://${encodeURIComponent(id)}`;
  });

  ipcMain.handle(IPC.RECORDINGS_DELETE, async (_, id: string) => {
    const list = getRecordings();
    const rec = list.find((r) => r.id === id);
    if (rec?.driveFileId) {
      try {
        await deleteDriveFile(rec.driveFileId);
      } catch {
        // continue with local delete even if Drive delete fails (e.g. already deleted)
      }
    }
    const removed = removeRecording(id);
    if (removed?.filePath && fs.existsSync(removed.filePath)) {
      try {
        fs.unlinkSync(removed.filePath);
      } catch {
        // ignore
      }
    }
  });

  ipcMain.handle(IPC.RECORDINGS_DELETE_DRIVE_FILE, (_, driveFileId: string) =>
    deleteDriveFile(driveFileId)
  );

  ipcMain.handle(IPC.RECORDINGS_SET_DRIVE_FILE_ID, (_, id: string, driveFileId: string) => {
    setRecordingDriveFileId(id, driveFileId);
  });

  ipcMain.handle(IPC.RECORDINGS_OPEN_IN_FINDER, (_, id: string) => {
    const list = getRecordings();
    const rec = list.find((r) => r.id === id);
    if (rec?.filePath && fs.existsSync(rec.filePath)) {
      shell.showItemInFolder(rec.filePath);
    }
  });

  ipcMain.handle(IPC.RECORDINGS_LIST_DRIVE, () => listVideoFilesInDriveFolder());

  ipcMain.handle(IPC.RECORDINGS_GET_DRIVE_THUMBNAIL, (_, thumbnailLink: string) =>
    fetchDriveThumbnailAsDataUrl(thumbnailLink)
  );

  ipcMain.handle(IPC.RECORDING_SAVE_BLOB, async (_, buffer: ArrayBuffer) => {
    const saveFolder = getSaveFolder();
    if (!saveFolder) throw new Error('No save folder selected. Set one in Settings.');
    if (!fs.existsSync(saveFolder)) throw new Error('Save folder does not exist.');

    const raw = Buffer.from(buffer);
    const toWrite = remuxWebmWithFfmpeg(raw) ?? raw;

    const fileName = generateFileName();
    const filePath = path.join(saveFolder, fileName);
    fs.writeFileSync(filePath, toWrite);

    const metadata: RecordingMetadata = {
      id: generateId(),
      filePath,
      fileName,
      createdAt: Date.now(),
    };
    addRecording(metadata);

    const wins = BrowserWindow.getAllWindows();
    wins.forEach((w: BrowserWindow) => {
      if (w.webContents && !w.webContents.isDestroyed()) {
        w.webContents.send(IPC.RECORDING_SAVED, metadata.id);
      }
    });

    return metadata.id;
  });

  ipcMain.handle(IPC.RECORDING_UPLOAD_TO_GOOGLE_DRIVE, async (_, buffer: ArrayBuffer) => {
    const raw = Buffer.from(buffer);
    const toUpload = remuxWebmWithFfmpeg(raw) ?? raw;
    const arrayBuffer = new Uint8Array(toUpload).buffer;
    return uploadRecordingToGoogleDrive(arrayBuffer);
  });
}

/**
 * Parse Range header (e.g. "bytes=0-1048575"). Returns [start, end] or null.
 */
function parseRange(rangeHeader: string | null, totalLength: number): [number, number] | null {
  if (!rangeHeader || !rangeHeader.startsWith('bytes=')) return null;
  const part = rangeHeader.slice(6).trim().split('-');
  const start = part[0] ? parseInt(part[0], 10) : 0;
  const end = part[1] ? parseInt(part[1], 10) : totalLength - 1;
  if (Number.isNaN(start) || start > end || end >= totalLength) return null;
  return [start, Math.min(end, totalLength - 1)];
}

/**
 * Register custom protocol so <video src="app-recording://id"> can play the file.
 * Supports Range requests so the browser can load only the start for thumbnails.
 * Must be called after app.whenReady().
 */
export function registerRecordingProtocol(): void {
  protocol.handle(RECORDING_PROTOCOL, async (request) => {
    try {
      const url = request.url;
      const id = decodeURIComponent(url.replace(`${RECORDING_PROTOCOL}://`, '').split('/')[0] || '');
      const list = getRecordings();
      const rec = list.find((r) => r.id === id);
      if (!rec || !fs.existsSync(rec.filePath)) {
        return new Response('Not found', { status: 404 });
      }
      const totalLength = fs.statSync(rec.filePath).size;
      const h = request.headers as Headers | Record<string, string>;
      const rangeHeader = (typeof (h as Headers).get === 'function'
        ? ((h as Headers).get('range') ?? (h as Headers).get('Range'))
        : (h as Record<string, string>).range ?? (h as Record<string, string>).Range) ?? null;
      const range = parseRange(typeof rangeHeader === 'string' ? rangeHeader : null, totalLength);

      if (range) {
        const [start, end] = range;
        const length = end - start + 1;
        const buffer = Buffer.alloc(length);
        const fd = fs.openSync(rec.filePath, 'r');
        try {
          fs.readSync(fd, buffer, 0, length, start);
        } finally {
          fs.closeSync(fd);
        }
        return new Response(buffer, {
          status: 206,
          headers: {
            'Content-Type': 'video/webm',
            'Access-Control-Allow-Origin': '*',
            'Content-Range': `bytes ${start}-${end}/${totalLength}`,
            'Accept-Ranges': 'bytes',
            'Content-Length': String(length),
          },
        });
      }

      const buffer = fs.readFileSync(rec.filePath);
      return new Response(buffer, {
        headers: {
          'Content-Type': 'video/webm',
          'Access-Control-Allow-Origin': '*',
          'Accept-Ranges': 'bytes',
          'Content-Length': String(totalLength),
        },
      });
    } catch {
      return new Response('Error', { status: 500 });
    }
  });
}

