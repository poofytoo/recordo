import React, { useEffect, useState } from 'react';
import type { Route } from '@shared/types';
import { Layout } from './components/Layout';
import './App.css';
import { Login } from './pages/Login';
import { Home } from './pages/Home';
import { Settings } from './pages/Settings';
import { Recordings } from './pages/Recordings';
import { CaptureSourcePage } from './pages/CaptureSourcePage';
import { RecordingPreviewPage } from './pages/RecordingPreviewPage';
import { RecordingActivePage } from './pages/RecordingActivePage';
import { PickerPage } from './pages/PickerPage';
import { ToolbarPage } from './pages/ToolbarPage';

function getInitialRoute(): Route {
  const hash = window.location.hash.replace('#/', '') || '';
  if (hash.startsWith('picker')) return 'capture';
  if (hash.startsWith('toolbar')) return 'home';
  return (hash as Route) || 'home';
}

const UNSAVED_RECORDING_MESSAGE =
  'You have an unsaved recording. Save to local folder and/or Google Drive first—otherwise your recording will be lost. Are you sure you want to leave?';

export default function App() {
  const [route, setRoute] = useState<Route>(getInitialRoute());
  const [authChecked, setAuthChecked] = useState(false);
  const [signedIn, setSignedIn] = useState(false);
  const [hasSaveFolder, setHasSaveFolder] = useState(false);
  const [recordingPreviewUnsaved, setRecordingPreviewUnsaved] = useState(false);

  useEffect(() => {
    if (typeof window.api === 'undefined') {
      setAuthChecked(true);
      return;
    }
    const check = async () => {
      const status = await window.api.auth.getStatus();
      setSignedIn(status.signedIn);
      const settings = await window.api.settings.get();
      setHasSaveFolder(!!settings.saveFolder);
      setAuthChecked(true);
    };
    check();
  }, []);

  useEffect(() => {
    if (typeof window.api === 'undefined') return () => {};
    const unsub = window.api.auth.onStateChanged(() => {
      window.api.auth.getStatus().then((s) => setSignedIn(s.signedIn));
    });
    return unsub;
  }, []);

  useEffect(() => {
    if (typeof window.api === 'undefined') return () => {};
    const unsub = window.api.nav.onNavigate((r) => {
      setRoute(r as Route);
      window.location.hash = '#/' + r;
    });
    return unsub;
  }, []);

  // Keep route in sync with hash (e.g. nav button clicks, back/forward)
  useEffect(() => {
    const syncFromHash = () => {
      const h = window.location.hash.replace(/^#\/?/, '') || 'home';
      if (h.startsWith('picker') || h.startsWith('toolbar')) return;
      const newRoute = h as Route;
      setRoute((prevRoute) => {
        if (prevRoute === 'recording-preview' && newRoute !== 'recording-preview' && recordingPreviewUnsaved) {
          if (!window.confirm(UNSAVED_RECORDING_MESSAGE)) {
            window.location.hash = '#/recording-preview';
            return prevRoute;
          }
        }
        return newRoute;
      });
    };
    syncFromHash();
    window.addEventListener('hashchange', syncFromHash);
    return () => window.removeEventListener('hashchange', syncFromHash);
  }, [recordingPreviewUnsaved]);

  const handleNavigate = (r: Route) => {
    if (route === 'recording-preview' && recordingPreviewUnsaved) {
      if (!window.confirm(UNSAVED_RECORDING_MESSAGE)) return;
    }
    setRoute(r);
    window.location.hash = '#/' + r;
  };

  const hash = window.location.hash;
  // Picker and toolbar windows load the same app; render their UI first so they don't show the "run in Electron" message
  if (hash.startsWith('#/picker')) {
    return <PickerPage />;
  }
  if (hash.startsWith('#/toolbar')) {
    return <ToolbarPage />;
  }
  if (typeof window.api === 'undefined') {
    return (
      <div className="app-electron-only-message">
        <p>This app runs in Electron. Use <code>npm start</code> or <code>npm run dev</code> to launch it.</p>
      </div>
    );
  }

  if (!authChecked) {
    return <div className="app-loading">Loading…</div>;
  }

  if (!signedIn) {
    return <Login onSignedIn={() => { setSignedIn(true); setRoute('settings'); }} />;
  }

  if (!hasSaveFolder) {
    return (
      <Layout currentRoute="settings" onNavigate={handleNavigate}>
        <Settings onSettingsChanged={() => window.api?.settings.get().then((s) => setHasSaveFolder(!!s.saveFolder))} />
      </Layout>
    );
  }

  return (
    <Layout currentRoute={route} onNavigate={handleNavigate} isRecording={route === 'recording-active'}>
      {route === 'home' && <Home onNavigate={handleNavigate} />}
      {route === 'settings' && <Settings onSettingsChanged={() => {}} />}
      {route === 'recordings' && <Recordings />}
      {route === 'capture' && <CaptureSourcePage onNavigate={handleNavigate} />}
      {route === 'recording-active' && <RecordingActivePage onNavigate={handleNavigate} />}
      {route === 'recording-preview' && (
        <RecordingPreviewPage
          onNavigate={handleNavigate}
          onUnsavedChange={setRecordingPreviewUnsaved}
        />
      )}
    </Layout>
  );
}
