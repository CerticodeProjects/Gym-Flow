import React, { useState } from 'react';
import { adminStorage } from '../../services/adminStorage';
import SpecularButton from './SpecularButton';
import './AdminLogin.css';
import {
  Lock,
  Mail,
  Eye,
  EyeOff,
  ArrowRight,
  RefreshCw,
  ArrowLeft,
  CheckCircle2,
  AlertCircle
} from '../ui/icons';

interface AdminLoginProps {
  onLoginSuccess: () => void;
  onBackToWebsite: () => void;
}

export const AdminLogin: React.FC<AdminLoginProps> = ({
  onLoginSuccess,
  onBackToWebsite,
}) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    setErrorMsg('');
    setIsLoading(true);

    const res = await adminStorage.login(email.trim(), password);
    setIsLoading(false);

    if (res.success) {
      setToastMsg('Authentication verified. Loading Admin Console...');
      setTimeout(() => {
        onLoginSuccess();
      }, 400);
    } else {
      setErrorMsg(res.error || 'Authentication failed. Please check your credentials.');
    }
  };

  return (
    <div className="admin-login-viewport">
      {/* Subtle Ambient Backdrop */}
      <div className="login-ambient-glow glow-left" />
      <div className="login-ambient-glow glow-right" />
      <div className="login-subtle-wave" />

      {/* Minimal Top-Left Return Link */}
      <header className="login-top-header">
        <button
          type="button"
          onClick={onBackToWebsite}
          className="login-back-btn"
          title="Return to Public Website"
        >
          <ArrowLeft size={16} />
          <span>Back to Website</span>
        </button>
      </header>

      {/* Centered Single Login Card Stage */}
      <main className="login-center-stage">
        <div className="login-card-col">
          <div className="login-glass-card">
            <div className="card-header">
              <h2 className="card-title">Sign in to Admin Console</h2>
              <p className="card-subtitle">
                Access your lifter roster, inbound inquiries &amp; review approvals
              </p>
            </div>

            {errorMsg && (
              <div className="login-alert-banner">
                <AlertCircle size={16} />
                <span>{errorMsg}</span>
              </div>
            )}

            {toastMsg && (
              <div className="login-toast-banner">
                <CheckCircle2 size={16} />
                <span>{toastMsg}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="login-form">
              {/* Email Input */}
              <div className="form-group">
                <label htmlFor="admin-email" className="input-label">
                  Admin Email
                </label>
                <div className="input-wrapper">
                  <Mail size={16} className="input-icon" />
                  <input
                    id="admin-email"
                    type="email"
                    className="form-input"
                    placeholder="Enter administrator email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    autoComplete="username"
                  />
                </div>
              </div>

              {/* Password Input */}
              <div className="form-group">
                <label htmlFor="admin-pass" className="input-label">
                  Password
                </label>
                <div className="input-wrapper">
                  <Lock size={16} className="input-icon" />
                  <input
                    id="admin-pass"
                    type={showPassword ? 'text' : 'password'}
                    className="form-input"
                    placeholder="••••••••••••"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    autoComplete="current-password"
                  />
                  <button
                    type="button"
                    className="password-toggle-btn"
                    onClick={() => setShowPassword(!showPassword)}
                    tabIndex={-1}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </div>

              {/* Primary Submit Button */}
              <SpecularButton
                type="submit"
                size="md"
                radius={14}
                tint="#ffffff"
                tintOpacity={0.11}
                blur={12}
                lineColor="#ffffff"
                baseColor="#71717a"
                intensity={1.15}
                autoAnimate
                style={{ width: '100%' }}
                disabled={isLoading}
              >
                {isLoading ? (
                  <span className="loading-spinner-wrap">
                    <RefreshCw size={16} className="animate-spin" />
                    <span>Authenticating...</span>
                  </span>
                ) : (
                  <>
                    <span>Sign In to Console</span>
                    <ArrowRight size={16} />
                  </>
                )}
              </SpecularButton>
            </form>
          </div>
        </div>
      </main>
    </div>
  );
};

export default AdminLogin;
