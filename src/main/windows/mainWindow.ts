/**
 * Main application window.
 */

import { app, BrowserWindow, nativeImage, type NativeImage } from 'electron';
import path from 'path';
import fs from 'fs';
import { Icns } from '@fiahfy/icns';
import { PRODUCTION_APP_PORT } from '../server/productionServer';

const isDev = process.env.NODE_ENV === 'development' || process.env.ELECTRON_LOAD_DEV === '1';

let mainWindow: BrowserWindow | null = null;

/** Find project root by walking up from __dirname until we find package.json. */
function findProjectRoot(): string {
  let dir = __dirname;
  for (let i = 0; i < 10; i++) {
    if (fs.existsSync(path.join(dir, 'package.json'))) return dir;
    const parent = path.dirname(dir);
    if (parent === dir) break;
    dir = parent;
  }
  return app.getAppPath();
}

function resolveAssetPath(relativePath: string): string | null {
  // In dev we run "electron ." from project root, so cwd is most reliable. Otherwise try app path and walk from __dirname.
  const roots = isDev
    ? [process.cwd(), app.getAppPath(), findProjectRoot(), path.join(__dirname, '../../../..')]
    : [app.getAppPath(), findProjectRoot(), process.cwd(), path.join(__dirname, '../../../..')];
  for (const root of roots) {
    const fullPath = path.resolve(root, relativePath);
    if (fs.existsSync(fullPath)) return fullPath;
  }
  return null;
}

/** OSType to pixel size for PNG representations in .icns. Only PNG types (ic08/ic09/ic10) so createFromBuffer gets valid PNG. */
const ICNS_PNG_SIZES: Record<string, number> = {
  ic10: 1024,
  ic09: 512,
  ic08: 256,
};

/**
 * Load the largest available representation from an .icns file (prefer 512/1024).
 * Does not use Finder thumbnails or previews; reads the .icns data directly.
 */
function getLargestPngFromIcns(icnsPath: string): Buffer | null {
  try {
    const buf = fs.readFileSync(icnsPath);
    const icns = Icns.from(buf);
    let best: { size: number; image: Buffer } | null = null;
    for (const img of icns.images) {
      const size = ICNS_PNG_SIZES[img.osType];
      if (size == null || !img.image?.length) continue;
      if (!best || size > best.size) best = { size, image: img.image };
    }
    return best?.image ?? null;
  } catch {
    return null;
  }
}

/** Path to app icon for dock/window (macOS). Tries icon.icns, icon.png, then largest appiconset PNG. */
export function getAppIconPath(): string | null {
  const iconPath =
    resolveAssetPath(path.join('assets', 'icon.icns')) ??
    resolveAssetPath(path.join('assets', 'icon.png')) ??
    resolveAssetPath(path.join('assets', 'AppIcon.appiconset', '1024-mac.png')) ??
    resolveAssetPath(path.join('assets', 'AppIcon.appiconset', '512-mac.png')) ??
    resolveAssetPath(path.join('assets', 'AppIcon.appiconset', '256-mac.png'));
  if (isDev && process.platform === 'darwin') {
    if (iconPath) console.log('[icon] Using app icon:', iconPath);
    else console.warn('[icon] No app icon found');
  }
  return iconPath;
}

/**
 * Returns the app icon as a NativeImage using the highest resolution available.
 * When the icon is an .icns file, selects the largest representation (1024 or 512) so the icon
 * fills the rounded-square container; does not scale up a small image.
 */
export function getAppIconAsNativeImage(): NativeImage | null {
  const iconPath = getAppIconPath();
  if (!iconPath) return null;
  if (iconPath.toLowerCase().endsWith('.icns')) {
    const pngBuffer = getLargestPngFromIcns(iconPath);
    if (pngBuffer?.length) return nativeImage.createFromBuffer(pngBuffer);
    return nativeImage.createFromPath(iconPath);
  }
  return nativeImage.createFromPath(iconPath);
}

export function getIconPathInAppiconset(filename: string): string | null {
  return resolveAssetPath(path.join('assets', 'AppIcon.appiconset', filename));
}

export function createMainWindow(): BrowserWindow {
  const iconImage = getAppIconAsNativeImage();
  mainWindow = new BrowserWindow({
    width: 1000,
    height: 700,
    minWidth: 800,
    minHeight: 600,
    ...(iconImage && !iconImage.isEmpty() && { icon: iconImage }),
    webPreferences: {
      preload: path.join(__dirname, '../preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
    },
    show: false,
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });

  if (isDev) {
    mainWindow.loadURL('http://localhost:5173');
    mainWindow.webContents.openDevTools();
  } else {
    mainWindow.loadURL(`http://127.0.0.1:${PRODUCTION_APP_PORT}/`);
  }

  mainWindow.once('ready-to-show', () => {
    mainWindow?.show();
  });

  return mainWindow;
}

export function getMainWindow(): BrowserWindow | null {
  return mainWindow;
}

export function focusMainWindow(): void {
  if (mainWindow) {
    mainWindow.show();
    mainWindow.focus();
  }
}
