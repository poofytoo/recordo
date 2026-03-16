/**
 * Upload a recording (buffer) to Google Drive into the user's selected folder.
 * Uses resumable upload so it works for any file size.
 */

import { getValidAccessToken } from '../auth/googleAuth';
import { getGoogleDriveFolder } from '../storage/settingsStore';

const DRIVE_UPLOAD_URL = 'https://www.googleapis.com/upload/drive/v3/files';
const DRIVE_FILES_URL = 'https://www.googleapis.com/drive/v3/files';

export interface DriveFileEntry {
  id: string;
  name: string;
  modifiedTime: string;
  /** Short-lived thumbnail URL from Drive API; fetch with auth to display. */
  thumbnailLink?: string | null;
}

/**
 * List video files in the user's selected Google Drive folder (newest first).
 */
export async function listVideoFilesInDriveFolder(): Promise<DriveFileEntry[]> {
  const folder = getGoogleDriveFolder();
  if (!folder) return [];
  const token = await getValidAccessToken();
  if (!token) return [];

  const q = `'${folder.id}' in parents and (mimeType contains 'video/') and trashed = false`;
  const url = new URL(DRIVE_FILES_URL);
  url.searchParams.set('q', q);
  url.searchParams.set('fields', 'files(id,name,modifiedTime,thumbnailLink,hasThumbnail)');
  url.searchParams.set('orderBy', 'modifiedTime desc');

  const res = await fetch(url.toString(), {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) return [];

  const data = (await res.json()) as {
    files?: { id: string; name: string; modifiedTime?: string; thumbnailLink?: string | null; hasThumbnail?: boolean }[];
  };
  const files = data.files ?? [];
  return files
    .filter((f) => f.id && f.name)
    .map((f) => ({
      id: f.id,
      name: f.name,
      modifiedTime: f.modifiedTime ?? new Date(0).toISOString(),
      thumbnailLink: f.hasThumbnail && f.thumbnailLink ? f.thumbnailLink : undefined,
    }));
}

/**
 * Fetch a Drive thumbnail URL with the user's token (required for private files) and return as a data URL.
 * The Drive API thumbnailLink must be requested with credentials.
 */
export async function fetchDriveThumbnailAsDataUrl(thumbnailLink: string): Promise<string | null> {
  const token = await getValidAccessToken();
  if (!token) return null;
  const res = await fetch(thumbnailLink, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) return null;
  const buf = Buffer.from(await res.arrayBuffer());
  const base64 = buf.toString('base64');
  const mime = res.headers.get('content-type') ?? 'image/png';
  return `data:${mime};base64,${base64}`;
}

/** Fetch folder name and parents from Drive API. */
async function getFileMetadata(
  token: string,
  fileId: string
): Promise<{ name: string; parents?: string[] } | null> {
  const res = await fetch(
    `${DRIVE_FILES_URL}/${encodeURIComponent(fileId)}?fields=name,parents`,
    { headers: { Authorization: `Bearer ${token}` } }
  );
  if (!res.ok) return null;
  const data = (await res.json()) as { name?: string; parents?: string[] };
  return { name: data.name ?? '?', parents: data.parents };
}

/**
 * Delete a file from Google Drive. Requires drive.file or drive scope (files created by the app).
 */
export async function deleteDriveFile(fileId: string): Promise<void> {
  const token = await getValidAccessToken();
  if (!token) throw new Error('Not signed in to Google. Sign in in Settings.');
  const res = await fetch(`${DRIVE_FILES_URL}/${encodeURIComponent(fileId)}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok && res.status !== 404) {
    const errText = await res.text();
    throw new Error(`Drive delete failed: ${res.status} ${errText}`);
  }
}

/**
 * Build a path string for a Drive folder by walking up parents (e.g. "My Drive / Documents / Recordings").
 */
export async function getDriveFolderPath(folderId: string): Promise<string | null> {
  const token = await getValidAccessToken();
  if (!token) return null;
  const parts: string[] = [];
  let currentId: string | null = folderId;
  const seen = new Set<string>();
  while (currentId && !seen.has(currentId)) {
    seen.add(currentId);
    const meta = await getFileMetadata(token, currentId);
    if (!meta) break;
    parts.unshift(meta.name);
    if (!meta.parents || meta.parents.length === 0) break;
    currentId = meta.parents[0];
  }
  return parts.length > 0 ? parts.join(' / ') : null;
}

function generateFileName(): string {
  const now = new Date();
  const pad = (n: number) => n.toString().padStart(2, '0');
  const date = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
  const time = `${pad(now.getHours())}-${pad(now.getMinutes())}-${pad(now.getSeconds())}`;
  return `Recording_${date}_${time}.webm`;
}

export async function uploadRecordingToGoogleDrive(buffer: ArrayBuffer): Promise<{ fileId: string }> {
  const folder = getGoogleDriveFolder();
  if (!folder) throw new Error('No Google Drive folder selected. Set one in Settings.');
  const token = await getValidAccessToken();
  if (!token) throw new Error('Not signed in to Google. Sign in in Settings.');

  const fileName = generateFileName();
  const metadata = {
    name: fileName,
    parents: [folder.id],
  };

  // Start resumable upload session
  const initRes = await fetch(`${DRIVE_UPLOAD_URL}?uploadType=resumable`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json; charset=UTF-8',
      'X-Upload-Content-Type': 'video/webm',
      'X-Upload-Content-Length': String(buffer.byteLength),
    },
    body: JSON.stringify(metadata),
  });

  if (!initRes.ok) {
    const errText = await initRes.text();
    throw new Error(`Drive upload failed: ${initRes.status} ${errText}`);
  }

  const uploadUri = initRes.headers.get('Location');
  if (!uploadUri) throw new Error('Drive did not return upload URI');

  // Upload the bytes
  const uploadRes = await fetch(uploadUri, {
    method: 'PUT',
    headers: {
      'Content-Length': String(buffer.byteLength),
      'Content-Type': 'video/webm',
    },
    body: buffer,
  });

  if (!uploadRes.ok) {
    const errText = await uploadRes.text();
    throw new Error(`Drive upload failed: ${uploadRes.status} ${errText}`);
  }

  const result = (await uploadRes.json()) as { id?: string };
  if (!result.id) throw new Error('Drive did not return file ID');
  return { fileId: result.id };
}
