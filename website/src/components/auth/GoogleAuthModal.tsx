import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { userAuth, type GoogleUser } from '../../services/userAuth';
import './GoogleAuthModal.css';
import { X, AlertCircle, Loader2 } from '../ui/icons';

export const GoogleIcon: React.FC<{ size?: number; className?: string }> = ({
  size = 20,
  className
}) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    className={className}
    aria-hidden="true"
  >
    <path
      fill="#4285F4"
      d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.66-5.17 3.66-9.17z"
    />
    <path
      fill="#34A853"
      d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.1-6.72-4.93H1.25v3.15C3.26 21.36 7.34 24 12 24z"
    />
    <path
      fill="#FBBC05"
      d="M5.28 14.27c-.25-.72-.38-1.49-.38-2.27s.13-1.55.38-2.27V6.58H1.25C.45 8.18 0 9.99 0 12s.45 3.82 1.25 5.42l4.03-3.15z"
    />
    <path
      fill="#EA4335"
      d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.34 0 3.26 2.64 1.25 6.58l4.03 3.15c.95-2.83 3.6-4.98 6.72-4.98z"
    />
  </svg>
);

interface GoogleAuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: (user: GoogleUser) => void;
}

export const GoogleAuthModal: React.FC<GoogleAuthModalProps> = ({
  isOpen,
  onClose,
  onSuccess
}) => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleSignIn = async () => {
    setLoading(true);
    setError(null);
    try {
      const loggedUser = await userAuth.signInWithGoogle();
      onSuccess?.(loggedUser);
      onClose();
    } catch (err: any) {
      console.warn('Google Sign-In failed or was cancelled:', err);
      setError(
        err?.message?.includes('popup_closed')
          ? 'Sign-in window closed. Please try again.'
          : err?.message || 'Failed to authenticate with Google. Please retry.'
      );
    } finally {
      setLoading(false);
    }
  };

  if (typeof document === 'undefined') return null;

  return createPortal(
    <div className="google-auth-backdrop" onClick={onClose}>
      <div className="google-auth-card" onClick={(e) => e.stopPropagation()}>
        <button
          type="button"
          className="google-auth-close-btn"
          onClick={onClose}
          title="Close dialog"
          aria-label="Close dialog"
        >
          <X size={18} />
        </button>

        <div className="google-auth-header">
          <div className="google-brand-icon">
            <GoogleIcon size={40} />
          </div>
          <h2 className="google-auth-title">Sign in with Google</h2>
          <p className="google-auth-sub">
            Proceed to your Google Account to sign in to GymFlow and access verified athlete features.
          </p>
        </div>

        {error && (
          <div className="google-auth-error-box">
            <AlertCircle size={16} />
            <span>{error}</span>
          </div>
        )}

        {/* Real Google Login Action */}
        <div className="google-auth-action-area">
          <button
            type="button"
            className="google-primary-login-btn cursor-target"
            onClick={handleSignIn}
            disabled={loading}
            data-cursor-label="Google"
          >
            {loading ? (
              <>
                <Loader2 size={18} className="animate-spin" />
                <span>Connecting to Google...</span>
              </>
            ) : (
              <>
                <GoogleIcon size={20} />
                <span>Continue with Google</span>
              </>
            )}
          </button>
        </div>

        <p className="google-auth-privacy-notice">
          To continue, Google will securely share your verified name, email address, and profile photo with GymFlow. Zero mock data is used.
        </p>
      </div>
    </div>,
    document.body
  );
};

export default GoogleAuthModal;
