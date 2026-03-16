import React from 'react';
import cx from 'classnames';
import type { Route } from '@shared/types';
import { PermissionsBanner } from './PermissionsBanner';
import './Layout.css';

// Logo from project assets/ (small icon next to title)
import recordoLogo from '@assets/recordo-logo.png'; 

interface LayoutProps {
  currentRoute: Route;
  onNavigate: (route: Route) => void;
  children: React.ReactNode;
  /** When true, Recordings and Settings nav buttons are disabled (grayed out). */
  isRecording?: boolean;
}

export function Layout({ currentRoute, onNavigate, children, isRecording = false }: LayoutProps) {
  return (
    <div className="layout">
      <nav className="layout-nav">
        <img src={recordoLogo} alt="" className="layout-nav-logo" />
        <span className="layout-nav-title">Recordo</span>
        <button type="button" className="layout-nav-btn-start" onClick={() => onNavigate('capture')}>
          Start recording
        </button>
        <span className="layout-nav-divider" />
        <button
          type="button"
          className={cx('layout-nav-btn', { active: currentRoute === 'recordings', 'layout-nav-btn--disabled': isRecording })}
          onClick={() => !isRecording && onNavigate('recordings')}
          disabled={isRecording}
          title={isRecording ? 'Unavailable while recording' : undefined}
        >
          Recordings
        </button>
        <button
          type="button"
          className={cx('layout-nav-btn', { active: currentRoute === 'settings', 'layout-nav-btn--disabled': isRecording })}
          onClick={() => !isRecording && onNavigate('settings')}
          disabled={isRecording}
          title={isRecording ? 'Unavailable while recording' : undefined}
        >
          Settings
        </button>
      </nav>
      <main className="layout-main">
        <PermissionsBanner />
        {children}
      </main>
    </div>
  );
}
