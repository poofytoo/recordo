# Recordo

A desktop screen recording app for macOS built with Electron, TypeScript, and React. Sign in with Google, choose a screen or window to record, and save recordings to a folder of your choice.

## Features

- **Google sign-in** for account/authentication (architecture supports adding cloud uploads later)
- **Capture source selection**: pick an entire display or a specific window, with live preview
- **Recording controls**: floating toolbar with mic mute, video mute, stop, and delete (discard)
- **Post-recording**: preview playback; save to local folder and/or upload to Google Drive (timestamp-based filenames)
- **Recordings library**: browse and play saved recordings inside the app
- **Settings**: local recordings save folder; optional Google Drive save folder (picker); extensible settings section
- **Menu bar / tray**: start recording, open app, settings, quit from the macOS menu bar

## Setup

### Prerequisites

- Node.js 18+
- npm or yarn
- macOS (primary target)
- **ffmpeg** (optional but recommended): On PATH for correct video duration in saved and uploaded WebM files. Without it, some players may show duration as 0. Install with `brew install ffmpeg` on macOS. The app works without ffmpeg; recordings are still saved and playable.

### Install and run

```bash
# Clone and install (use npm or yarn)
cd mm-screen-recorder
npm install   # or: yarn

# Build main process and renderer
npm run build   # or: yarn build

# Run the app
npm start   # or: yarn start
```

### Development

```bash
# Single command (Vite + Electron together)
npm run dev   # or: yarn dev
```

Or in two terminals:

```bash
# Terminal 1: start Vite dev server for the renderer
npm run dev:renderer   # or: yarn dev:renderer

# Terminal 2: run Electron (after renderer is up)
npm run dev:electron   # or: yarn dev:electron
```

Or use `npm run dev` to run both with `concurrently` (ensure port 5173 is free).

### Environment variables

Copy `.env.example` to `.env` and set:

- **GOOGLE_CLIENT_ID** (required): OAuth 2.0 Client ID from [Google Cloud Console](https://console.cloud.google.com/apis/credentials).
- **GOOGLE_CLIENT_SECRET** (optional): Only if you use a "Web application" client type for stricter security.

**Google OAuth setup:**

1. Go to [Google Cloud Console](https://console.cloud.google.com/apis/credentials) and create or select a project.
2. Create an OAuth 2.0 Client ID:
   - For "Desktop app": no redirect URI to configure; Google allows localhost redirects for desktop.
   - For "Web application": add authorized redirect URI: `http://localhost:3847/callback`.
   - **Authorized JavaScript origins**: add `http://localhost:5173` (dev) and **`http://localhost:3848`** (release). The packaged app serves the UI from port 3848 so the Google Drive folder picker works; without `http://localhost:3848`, folder selection in Settings can fail with a Google 500 error.
3. Copy the Client ID into `.env` as `GOOGLE_CLIENT_ID`.
4. The app runs a small HTTP server on port 3847 for the OAuth callback; ensure that port is free when signing in.
5. **Google Drive (optional)**: To use “Save to Google Drive” and the Drive folder picker in Settings, the OAuth scopes include Drive. If you were already signed in before Drive was added, sign out and sign in again to grant Drive access.

### Export and distribute

To build a distributable app (e.g. for macOS):

1. **Ensure `.env` exists** (copy from `.env.example` and set `GOOGLE_CLIENT_ID`). The release build copies `.env` into the app so sign-in works in the built app. Ensure your OAuth client has **Authorized JavaScript origin** `http://localhost:3848` so the Google Drive folder picker works in the built app.

2. **Install dependencies** (including `electron-builder`):
   ```bash
   yarn install   # or npm install
   ```

3. **Create a macOS app icon (optional but recommended)**  
   `electron-builder` expects `assets/icon.icns`. You only have PNGs in `assets/AppIcon.appiconset/`. To get a proper dock/installer icon:
   - Use a 1024×1024 PNG (e.g. `assets/AppIcon.appiconset/1024-mac.png`) and convert to `.icns`, or
   - In Terminal (macOS): create an iconset folder, add the PNG at `icon_512x512@2x.png`, then run:
     ```bash
     iconutil -c icns icon.iconset -o assets/icon.icns
     ```
   If `assets/icon.icns` is missing, the built app will use the default Electron icon.

4. **Build and package**:
   ```bash
   yarn dist        # or: npm run dist
   ```
   Or for macOS only:
   ```bash
   yarn dist:mac    # or: npm run dist:mac
   ```

   Output goes to the **`release/`** folder (gitignored):
   - **macOS**: `release/Recordo-1.0.0-arm64.dmg` (and/or `x64` on Intel). Open the DMG and drag **Recordo** to Applications.

4. **Distribution**  
   - Share the `.dmg` file; users open it and drag the app to Applications.  
   - On first launch, macOS may show “unidentified developer”. Users can allow it via **System Settings → Privacy & Security → Open Anyway**, or you can **notarize** the app with Apple (Apple ID + app-specific password) so Gatekeeper accepts it without prompts.

To add notarization (removes “unidentified developer” warnings):

- In `electron-builder.yml`, you can add under `mac:`:
  ```yaml
  notarize:
    teamId: YOUR_APPLE_TEAM_ID
  ```
- Set env vars when building: `APPLE_ID=your@email.com`, `APPLE_APP_SPECIFIC_PASSWORD=...`, then run `yarn dist:mac`.

### macOS permissions

The app needs:

- **Screen Recording**: Required to capture the display or windows. Grant in **System Settings → Privacy & Security → Screen Recording** and add (or enable for) this app. If denied, the in-app banner will offer an "Open Settings" shortcut.
- **Microphone** (optional): For narration; enable in **System Settings → Privacy & Security → Microphone** if you use mic input.

If capture fails, check that the app has Screen Recording permission and try again.

## Project structure

- **`src/main/`** – Electron main process: window management, tray, auth, settings, capture handler, recording controller, library.
- **`src/renderer/`** – React UI: Login, Home, Settings, Recordings, Capture (with preview), Recording Active, Recording Preview; Toolbar and Picker are separate views for small windows.
- **`src/shared/`** – Types and constants (IPC channel names) used by both.
- **`src/main/preload.ts`** – Preload script; exposes a minimal `window.api` via `contextBridge` (no raw Node or `ipcRenderer` in renderer).

Security: `contextIsolation: true`, `nodeIntegration: false`, and all privileged actions go through the preload API.

## Implemented vs stubbed

- **Implemented**: Full scaffold, Google OAuth (local callback server), settings and folder persistence (local + optional Google Drive folder), capture source picker (desktopCapturer + setDisplayMediaRequestHandler), live preview, recording with MediaRecorder and floating toolbar (mute/stop/delete), preview after stop, save to local folder and/or upload to Google Drive with timestamp naming, recordings library (index + list + in-app playback), tray menu, macOS permission checks and guidance.
- **Stubbed / deferred**: System audio loopback on macOS may need extra configuration. Camera overlay and quality/format settings are not implemented.

## macOS and Electron notes

- **Loopback audio**: Capturing system audio (e.g. “loopback”) is platform-dependent; on macOS it may require additional setup or be limited. For v1, mic input is supported; system audio capture behavior may vary.
- **Multi-monitor**: One source per screen; the picker lists all screens and windows so the user can choose one.
- **Tray**: Uses a template image when available (`assets/trayTemplate.png`); otherwise falls back to a minimal placeholder. For a polished icon, add a 22×22 PNG (template recommended on macOS).
- **Build**: Main and preload are compiled with `tsc` to `dist/main/`; renderer is built with Vite to `dist/renderer/`. The Electron entry point is `dist/main/main/index.js`.

## License

MIT
