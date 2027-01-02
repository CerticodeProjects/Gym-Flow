import React, { useState } from 'react';
import { adminStorage } from '../services/adminStorage';
import { ArrowLeft, ShieldCheck, Trash2, CheckCircle2, Mail } from './ui/icons';

interface DeleteAccountPageProps {
  onBackToHome: () => void;
}

export const DeleteAccountPage: React.FC<DeleteAccountPageProps> = ({ onBackToHome }) => {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [reason, setReason] = useState('');
  const [confirmed, setConfirmed] = useState(false);
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedEmail = email.trim();
    if (!trimmedEmail || !trimmedEmail.includes('@')) {
      setError('Please enter the email address associated with your GymFlow account.');
      return;
    }
    if (!confirmed) {
      setError('Please confirm that you understand account deletion is permanent.');
      return;
    }

    setError(null);
    adminStorage.addContactMessage({
      name: name.trim() || 'GymFlow Member',
      email: trimmedEmail,
      category: 'Support',
      subject: 'Account Deletion Request',
      message: [
        `Account Deletion Request for: ${trimmedEmail}`,
        reason.trim() ? `Reason: ${reason.trim()}` : 'Reason: Not specified',
        'Source: Public Web Delete Account Page (Google Play Policy)',
      ].join('\n'),
    });

    setIsSubmitted(true);
    setName('');
    setEmail('');
    setReason('');
    setConfirmed(false);
  };

  return (
    <main
      style={{
        minHeight: '100vh',
        backgroundColor: '#000000',
        color: '#ffffff',
        padding: '48px 20px 80px',
        fontFamily: 'var(--font-sans)',
      }}
    >
      <div style={{ maxWidth: '680px', margin: '0 auto' }}>
        <button
          type="button"
          onClick={onBackToHome}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '8px',
            background: 'rgba(255, 255, 255, 0.08)',
            border: '1px solid rgba(255, 255, 255, 0.14)',
            color: '#ffffff',
            borderRadius: '999px',
            padding: '10px 16px',
            fontSize: '14px',
            fontWeight: 600,
            cursor: 'pointer',
            marginBottom: '28px',
          }}
        >
          <ArrowLeft size={16} />
          Back to GymFlow
        </button>

        <h1
          style={{
            fontSize: 'clamp(28px, 5vw, 40px)',
            fontWeight: 800,
            letterSpacing: '-0.03em',
            margin: '0 0 12px',
          }}
        >
          Delete Your GymFlow Account
        </h1>
        <p style={{ color: 'rgba(255, 255, 255, 0.65)', fontSize: '15px', lineHeight: 1.65, margin: '0 0 32px' }}>
          You can permanently delete your GymFlow account and all associated personal data directly
          inside the mobile app, or submit an online deletion request below if you no longer have
          the app installed.
        </p>

        {/* Option 1: Instant In-App Deletion */}
        <section
          style={{
            background: 'rgba(255, 255, 255, 0.05)',
            border: '1px solid rgba(255, 255, 255, 0.12)',
            borderRadius: '20px',
            padding: '22px',
            marginBottom: '20px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '10px' }}>
            <Trash2 size={18} color="#ff453a" />
            <h2 style={{ fontSize: '17px', fontWeight: 700, margin: 0 }}>
              Option 1: Delete Instantly in the App
            </h2>
          </div>
          <ol
            style={{
              margin: 0,
              paddingLeft: '20px',
              color: 'rgba(255, 255, 255, 0.72)',
              fontSize: '14px',
              lineHeight: 1.8,
            }}
          >
            <li>Open the <strong>GymFlow</strong> mobile app and sign in.</li>
            <li>Go to the <strong>Profile</strong> (Settings) tab.</li>
            <li>Scroll to <strong>About &amp; Legal</strong> and tap <strong>Delete Account</strong>.</li>
            <li>Type <strong>DELETE</strong> and tap <strong>Delete Permanently</strong>.</li>
          </ol>
        </section>

        {/* Data Deleted & Retention */}
        <section
          style={{
            background: 'rgba(255, 255, 255, 0.05)',
            border: '1px solid rgba(255, 255, 255, 0.12)',
            borderRadius: '20px',
            padding: '22px',
            marginBottom: '28px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '10px' }}>
            <ShieldCheck size={18} color="#4ade80" />
            <h2 style={{ fontSize: '17px', fontWeight: 700, margin: 0 }}>
              What Data Is Deleted
            </h2>
          </div>
          <ul
            style={{
              margin: 0,
              paddingLeft: '20px',
              color: 'rgba(255, 255, 255, 0.72)',
              fontSize: '14px',
              lineHeight: 1.8,
            }}
          >
            <li>Account credentials, name, email address, Google ID, and profile photo</li>
            <li>Body metrics (gender, birthdate, height, weight, fitness goals, calorie targets)</li>
            <li>Custom and personalized workout routines, history, and streaks</li>
            <li>Nutrition food entries, water intake logs, preferences, and session tokens</li>
          </ul>
          <p
            style={{
              margin: '14px 0 0',
              fontSize: '13px',
              color: 'rgba(255, 255, 255, 0.55)',
              lineHeight: 1.6,
            }}
          >
            <strong>Retention:</strong> In-app deletion removes your account data immediately.
            Online deletion requests are verified and permanently processed within <strong>7 business days</strong>.
            No personal data is retained after deletion except where strictly required by law.
          </p>
        </section>

        {/* Option 2: Online Deletion Request Form */}
        <section
          style={{
            background: 'rgba(255, 255, 255, 0.05)',
            border: '1px solid rgba(255, 255, 255, 0.12)',
            borderRadius: '20px',
            padding: '24px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '6px' }}>
            <Mail size={18} color="#ffffff" />
            <h2 style={{ fontSize: '17px', fontWeight: 700, margin: 0 }}>
              Option 2: Request Deletion Online
            </h2>
          </div>
          <p style={{ color: 'rgba(255, 255, 255, 0.58)', fontSize: '13.5px', margin: '0 0 20px' }}>
            Uninstalled the app? Submit the email address tied to your GymFlow account and our team
            will delete your account and email you a confirmation.
          </p>

          {isSubmitted ? (
            <div
              style={{
                background: 'rgba(74, 222, 128, 0.12)',
                border: '1px solid rgba(74, 222, 128, 0.35)',
                borderRadius: '14px',
                padding: '18px',
                display: 'flex',
                alignItems: 'flex-start',
                gap: '12px',
              }}
            >
              <CheckCircle2 size={20} color="#4ade80" style={{ flexShrink: 0, marginTop: '2px' }} />
              <div>
                <div style={{ fontWeight: 700, fontSize: '15px', marginBottom: '4px' }}>
                  Deletion request received
                </div>
                <div style={{ fontSize: '13.5px', color: 'rgba(255, 255, 255, 0.72)', lineHeight: 1.55 }}>
                  We have logged your request. Our team will verify ownership and permanently remove
                  your GymFlow account and data within 7 business days.
                </div>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div>
                <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, marginBottom: '6px', color: 'rgba(255, 255, 255, 0.8)' }}>
                  Account Email *
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  style={{
                    width: '100%',
                    boxSizing: 'border-box',
                    padding: '12px 14px',
                    borderRadius: '12px',
                    border: '1px solid rgba(255, 255, 255, 0.16)',
                    backgroundColor: 'rgba(255, 255, 255, 0.06)',
                    color: '#ffffff',
                    fontSize: '14px',
                    outline: 'none',
                  }}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, marginBottom: '6px', color: 'rgba(255, 255, 255, 0.8)' }}>
                  Full Name (optional)
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Your name"
                  style={{
                    width: '100%',
                    boxSizing: 'border-box',
                    padding: '12px 14px',
                    borderRadius: '12px',
                    border: '1px solid rgba(255, 255, 255, 0.16)',
                    backgroundColor: 'rgba(255, 255, 255, 0.06)',
                    color: '#ffffff',
                    fontSize: '14px',
                    outline: 'none',
                  }}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, marginBottom: '6px', color: 'rgba(255, 255, 255, 0.8)' }}>
                  Reason (optional)
                </label>
                <textarea
                  rows={3}
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="Tell us if there is anything we can improve"
                  style={{
                    width: '100%',
                    boxSizing: 'border-box',
                    padding: '12px 14px',
                    borderRadius: '12px',
                    border: '1px solid rgba(255, 255, 255, 0.16)',
                    backgroundColor: 'rgba(255, 255, 255, 0.06)',
                    color: '#ffffff',
                    fontSize: '14px',
                    outline: 'none',
                    resize: 'vertical',
                  }}
                />
              </div>

              <label
                style={{
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: '10px',
                  fontSize: '13px',
                  color: 'rgba(255, 255, 255, 0.72)',
                  cursor: 'pointer',
                  lineHeight: 1.5,
                }}
              >
                <input
                  type="checkbox"
                  checked={confirmed}
                  onChange={(e) => setConfirmed(e.target.checked)}
                  style={{ marginTop: '3px' }}
                />
                <span>
                  I understand that deleting my GymFlow account is permanent and all my workout,
                  nutrition, water, and profile data will be erased.
                </span>
              </label>

              {error ? (
                <p style={{ color: '#ff453a', fontSize: '13px', margin: 0 }}>{error}</p>
              ) : null}

              <button
                type="submit"
                style={{
                  marginTop: '4px',
                  padding: '13px 20px',
                  borderRadius: '12px',
                  border: 'none',
                  backgroundColor: '#ff453a',
                  color: '#ffffff',
                  fontSize: '15px',
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                Submit Deletion Request
              </button>
            </form>
          )}
        </section>
      </div>
    </main>
  );
};

export default DeleteAccountPage;
