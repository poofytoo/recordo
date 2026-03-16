/**
 * Google OAuth in main process. Uses local HTTP callback server.
 * Tokens stored in electron-store; never exposed to renderer.
 */

import { ipcMain, BrowserWindow } from 'electron';
import http from 'http';
import { getAuth, setAuth } from '../storage/settingsStore';
import type { AuthState, StoredAuth } from '../../../shared/types';
import { IPC } from '../../../shared/constants';
import { OAUTH_CALLBACK_PORT, OAUTH_CALLBACK_PATH } from '../../../shared/constants';

const GOOGLE_AUTH_URL = 'https://accounts.google.com/o/oauth2/v2/auth';
const GOOGLE_TOKEN_URL = 'https://oauth2.googleapis.com/token';

let authWindow: BrowserWindow | null = null;
let callbackServer: http.Server | null = null;

function getAuthState(): AuthState {
  const auth = getAuth();
  if (!auth) {
    return { signedIn: false };
  }
  return {
    signedIn: true,
    email: auth.email,
    name: auth.name,
  };
}

const GOOGLE_REFRESH_URL = 'https://oauth2.googleapis.com/token';

/** Returns a valid access token, refreshing if expired. Resolves with null if not signed in or refresh fails. */
export async function getValidAccessToken(): Promise<string | null> {
  const auth = getAuth();
  if (!auth?.accessToken) return null;
  const now = Date.now();
  const expiresAt = auth.expiresAt ?? 0;
  if (expiresAt > now + 60_000) return auth.accessToken;
  if (!auth.refreshToken) return auth.accessToken;
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  if (!clientId) return null;
  const body = new URLSearchParams({
    client_id: clientId,
    refresh_token: auth.refreshToken,
    grant_type: 'refresh_token',
    ...(clientSecret ? { client_secret: clientSecret } : {}),
  });
  try {
    const res = await fetch(GOOGLE_REFRESH_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: body.toString(),
    });
    const data = (await res.json()) as { access_token?: string; expires_in?: number };
    if (!data.access_token) return null;
    const newExpiresAt = data.expires_in ? Date.now() + data.expires_in * 1000 : undefined;
    setAuth({ ...auth, accessToken: data.access_token, expiresAt: newExpiresAt });
    return data.access_token;
  } catch {
    return null;
  }
}

function notifyAuthStateChanged(): void {
  const { BrowserWindow } = require('electron');
  const wins = BrowserWindow.getAllWindows();
  wins.forEach((w: BrowserWindow) => {
    if (w.webContents && !w.webContents.isDestroyed()) {
      w.webContents.send(IPC.AUTH_STATE_CHANGED);
    }
  });
}

function exchangeCodeForTokens(code: string): Promise<StoredAuth> {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  if (!clientId) {
    return Promise.reject(new Error('GOOGLE_CLIENT_ID not set'));
  }

  const body = new URLSearchParams({
    code,
    client_id: clientId,
    redirect_uri: `http://localhost:${OAUTH_CALLBACK_PORT}${OAUTH_CALLBACK_PATH}`,
    grant_type: 'authorization_code',
    ...(clientSecret ? { client_secret: clientSecret } : {}),
  });

  return fetch(GOOGLE_TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: body.toString(),
  })
    .then((res) => res.json())
    .then((data: unknown) => {
      const d = data as Record<string, unknown>;
      if (d.error) throw new Error((d.error_description as string) || (d.error as string));
      const expiresAt = d.expires_in ? Date.now() + (d.expires_in as number) * 1000 : undefined;
      return {
        accessToken: d.access_token as string,
        refreshToken: d.refresh_token as string | undefined,
        expiresAt,
      } as StoredAuth;
    });
}

function fetchUserInfo(accessToken: string): Promise<{ email?: string; name?: string }> {
  return fetch('https://www.googleapis.com/oauth2/v2/userinfo', {
    headers: { Authorization: `Bearer ${accessToken}` },
  }).then((res) => res.json()) as Promise<{ email?: string; name?: string }>;
}

function startCallbackServer(): Promise<string> {
  return new Promise((resolve, reject) => {
    callbackServer = http.createServer((req, res) => {
      const url = new URL(req.url || '/', `http://localhost`);
      if (url.pathname !== OAUTH_CALLBACK_PATH) {
        res.writeHead(404).end();
        return;
      }
      const code = url.searchParams.get('code');
      res.writeHead(200, { 'Content-Type': 'text/html' });
      res.end(
        '<html><body><script>window.close()</script><p>Sign-in complete. You can close this tab.</p></body></html>'
      );
      if (code) {
        resolve(code);
      } else {
        reject(new Error('No code in callback'));
      }
    });
    callbackServer.listen(OAUTH_CALLBACK_PORT, '127.0.0.1', () => {}).on('error', reject);
  });
}

function stopCallbackServer(): void {
  if (callbackServer) {
    callbackServer.close();
    callbackServer = null;
  }
}

export function registerAuthHandlers(): void {
  ipcMain.handle(IPC.AUTH_GET_STATUS, () => getAuthState());
  ipcMain.handle(IPC.AUTH_GET_ACCESS_TOKEN, () => getValidAccessToken());

  ipcMain.handle(IPC.AUTH_SIGN_IN, async () => {
    const clientId = process.env.GOOGLE_CLIENT_ID;
    if (!clientId) {
      throw new Error(
        'GOOGLE_CLIENT_ID not configured. In dev, add it to .env. For release, ensure .env exists when building (it is copied into the app).'
      );
    }

    const codePromise = startCallbackServer();

    authWindow = new BrowserWindow({
      width: 500,
      height: 650,
      show: true,
      webPreferences: {
        contextIsolation: true,
        nodeIntegration: false,
      },
    });

    const authUrl = new URL(GOOGLE_AUTH_URL);
    authUrl.searchParams.set('client_id', clientId);
    authUrl.searchParams.set('redirect_uri', `http://localhost:${OAUTH_CALLBACK_PORT}${OAUTH_CALLBACK_PATH}`);
    authUrl.searchParams.set('response_type', 'code');
    authUrl.searchParams.set('scope', 'openid email profile https://www.googleapis.com/auth/drive.file https://www.googleapis.com/auth/drive.readonly');

    authWindow.loadURL(authUrl.toString());
    authWindow.on('closed', () => {
      authWindow = null;
      stopCallbackServer();
    });

    const code = await codePromise;

    try {
      const tokens = await exchangeCodeForTokens(code);
      const userInfo = await fetchUserInfo(tokens.accessToken);
      const stored: StoredAuth = {
        ...tokens,
        email: userInfo.email,
        name: userInfo.name,
      };
      setAuth(stored);
      notifyAuthStateChanged();
    } catch (err) {
      console.error('Auth error:', err);
      throw err;
    } finally {
      stopCallbackServer();
      if (authWindow && !authWindow.isDestroyed()) {
        authWindow.close();
        authWindow = null;
      }
    }
  });

  ipcMain.handle(IPC.AUTH_SIGN_OUT, () => {
    setAuth(null);
    notifyAuthStateChanged();
  });
}
