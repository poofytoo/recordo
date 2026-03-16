import React, { useState } from 'react';
import './Login.css';

import recordoLogo from '@assets/recordo-logo.png';

interface LoginProps {
  onSignedIn: () => void;
}

export function Login({ onSignedIn }: LoginProps) {
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSignIn = async () => {
    setError(null);
    setLoading(true);
    try {
      await window.api.auth.signIn();
      onSignedIn();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign-in failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-page">
      <h1>Recordo</h1>
      <img src={recordoLogo} width={80} alt="Recordo" className="login-page-logo" />
      <p className="login-page-subtitle">Sign in to continue</p>
      {error && <p className="login-page-error">{error}</p>}
      <button type="button" className="login-page-btn" onClick={handleSignIn} disabled={loading}>
        {loading ? 'Signing in…' : 'Sign in with Google'}
      </button>
    </div>
  );
}
