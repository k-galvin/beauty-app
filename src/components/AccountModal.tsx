import React, { useState } from 'react';
import { Check, LogOut, X } from 'lucide-react';
import type { Session } from '@supabase/supabase-js';
import { signInWithEmailPassword, signOutCloud } from '../lib/supabase';

interface AccountModalProps {
  session: Session | null;
  onClose: () => void;
  onAuthUpdated: (session: Session | null) => void;
}

export const AccountModal: React.FC<AccountModalProps> = ({
  session,
  onClose,
  onAuthUpdated,
}) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password) return;
    setSubmitting(true);
    setError('');
    const result = await signInWithEmailPassword(email.trim(), password);
    setSubmitting(false);
    if (result.error) {
      setError(result.error);
      return;
    }
    onAuthUpdated(result.session);
    onClose();
  };

  const handleSignOut = async () => {
    setSubmitting(true);
    await signOutCloud();
    setSubmitting(false);
    onAuthUpdated(null);
    onClose();
  };

  return (
    <div className="bty-modal-backdrop" onClick={onClose} role="dialog" aria-modal="true">
      <div className="bty-modal bty-modal-sm" onClick={(e) => e.stopPropagation()}>
        <div className="bty-modal-header">
          <span className="bty-mono-overline">ARCHIVAL ACCOUNT</span>
          <button
            type="button"
            className="bty-icon-btn"
            onClick={onClose}
            aria-label="Close modal"
          >
            <X size={16} strokeWidth={1.75} />
          </button>
        </div>

        <div className="bty-modal-scroll">
          <div className="bty-account-body">
            {session?.user ? (
              <>
                <div className="bty-account-status">
                  <span className="bty-status-icon">
                    <Check size={14} strokeWidth={2} />
                  </span>
                  <div>
                    <div className="bty-account-heading">Cloud Sync Active</div>
                    <div className="bty-account-email">{session.user.email}</div>
                  </div>
                </div>
                <p className="bty-muted-copy">
                  Your beauty inventory, uploaded photos, and routines are synced across your
                  Archival devices and cached locally for instant access.
                </p>
                <button
                  type="button"
                  className="bty-btn-outline is-full"
                  onClick={handleSignOut}
                  disabled={submitting}
                >
                  <LogOut size={14} />
                  <span>{submitting ? 'Signing out...' : 'Sign Out'}</span>
                </button>
              </>
            ) : (
              <form onSubmit={handleSignIn} className="bty-form">
                <div className="bty-account-heading">Sign in to Archival</div>
                <p className="bty-muted-copy">
                  Sign in with your Archival credentials to sync your beauty archive and routines
                  across devices.
                </p>

                {error && <div className="bty-form-error">{error}</div>}

                <label className="bty-field">
                  <span>Email</span>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    required
                    autoComplete="email"
                  />
                </label>

                <label className="bty-field">
                  <span>Password</span>
                  <input
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    required
                    autoComplete="current-password"
                  />
                </label>

                <button
                  type="submit"
                  className="bty-btn-primary is-full"
                  disabled={submitting}
                >
                  {submitting ? 'Signing in...' : 'Sign In'}
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
