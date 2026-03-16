import React from 'react';
import type { Route } from '@shared/types';
import './Home.css';

interface HomeProps {
  onNavigate: (route: Route) => void;
}

export function Home({ onNavigate }: HomeProps) {
  return (
    <div className="home-page">
      <h2>Home</h2>
      <p className="home-page-desc">
        Start a new recording by choosing what to capture (screen or window).
      </p>
      <button type="button" className="home-page-btn" onClick={() => onNavigate('capture')}>
        Start recording
      </button>
    </div>
  );
}
