import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import gymflowWordmark from '../assets/gymflow-wordmark-tight.png';
import { EditableImage } from '../cms/EditableImage';
import { EditableText } from '../cms/EditableText';
import { useCms } from '../cms/CmsContext';
import { userAuth, type GoogleUser } from '../services/userAuth';
import { GoogleAuthModal, GoogleIcon } from './auth/GoogleAuthModal';
import MarketingButton from './ui/MarketingButton';
import { ChevronDown, LogOut } from './ui/icons';

interface NavbarProps {
  brandName?: string;
  onNavigateExercises?: () => void;
  onNavigateAdmin?: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  brandName = 'GymFlow',
  onNavigateExercises,
}) => {
  const { isEditorMode } = useCms();
  const [isScrolled, setIsScrolled] = useState(false);
  const [user, setUser] = useState<GoogleUser | null>(() => userAuth.getUser());
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [isUserMenuOpen, setIsUserMenuOpen] = useState(false);
  const [isLogoutConfirmOpen, setIsLogoutConfirmOpen] = useState(false);
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const userMenuRef = useRef<HTMLDivElement>(null);

  const handleGoogleSignInClick = async () => {
    if (isLoggingIn) return;
    setIsLoggingIn(true);
    try {
      await userAuth.signInWithGoogle();
    } catch (err: any) {
      console.warn('Google Sign-In direct attempt:', err);
      // If popup was blocked or needs user interaction, open modal
      setIsAuthModalOpen(true);
    } finally {
      setIsLoggingIn(false);
    }
  };

  useEffect(() => {
    const handleScroll = () => {
      if (window.scrollY > 25) {
        setIsScrolled(true);
      } else {
        setIsScrolled(false);
      }
    };

    const handleAuthChange = (e: Event) => {
      const customEvent = e as CustomEvent<{ user: GoogleUser | null }>;
      setUser(customEvent.detail?.user !== undefined ? customEvent.detail.user : userAuth.getUser());
    };
    window.addEventListener('gymflow:user-auth-updated', handleAuthChange);

    const handleClickOutside = (e: MouseEvent) => {
      if (userMenuRef.current && !userMenuRef.current.contains(e.target as Node)) {
        setIsUserMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);

    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', handleScroll);
      window.removeEventListener('gymflow:user-auth-updated', handleAuthChange);
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  useEffect(() => {
    if (!isLogoutConfirmOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsLogoutConfirmOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isLogoutConfirmOpen]);

  const handleNavClick = (id: string) => (e: React.MouseEvent) => {
    e.preventDefault();
    if (isEditorMode) return;
    if (id === '#exercises') {
      if (onNavigateExercises) {
        onNavigateExercises();
      } else {
        window.location.hash = '#exercises';
      }
      return;
    }
    if (id === '#' || id === '#hero') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    const elem = document.querySelector(id);
    if (elem) {
      const offset = 80;
      const elementPosition = elem.getBoundingClientRect().top + window.scrollY;
      window.scrollTo({
        top: elementPosition - offset,
        behavior: 'smooth',
      });
    }
  };

  return (
    <div
      style={{
        position: 'fixed',
        top: isScrolled ? '14px' : '0px',
        left: '50%',
        transform: 'translateX(-50%)',
        width: isScrolled ? 'min(1080px, calc(100% - 32px))' : '100%',
        maxWidth: isScrolled ? '1080px' : '100%',
        zIndex: 100,
        transition: 'all 0.35s cubic-bezier(0.16, 1, 0.3, 1)',
      }}
    >
      <nav
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: isScrolled ? '10px 18px' : '18px 32px',
          borderRadius: isScrolled ? '16px' : '0px',
          background: isScrolled
            ? 'rgba(18, 18, 24, 0.85)'
            : 'rgba(9, 9, 11, 0.4)',
          backdropFilter: 'blur(16px)',
          WebkitBackdropFilter: 'blur(16px)',
          border: isScrolled
            ? '1px solid rgba(255, 255, 255, 0.12)'
            : '1px solid transparent',
          borderBottom: isScrolled
            ? '1px solid rgba(255, 255, 255, 0.12)'
            : '1px solid rgba(255, 255, 255, 0.05)',
          boxShadow: isScrolled
            ? '0 20px 40px -12px rgba(0, 0, 0, 0.75), 0 0 0 1px rgba(255, 255, 255, 0.05)'
            : 'none',
          transition: 'all 0.35s cubic-bezier(0.16, 1, 0.3, 1)',
        }}
      >
        {/* ─── Left Group: Logo + Slash + Links ────────────────────────── */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '20px' }}>
          {/* Logo & Brand Wordmark */}
          <a
            href="#"
            onClick={handleNavClick('#')}
            className="cursor-target"
            data-cursor-label="Home"
            style={{
              display: 'flex',
              alignItems: 'center',
              textDecoration: 'none',
            }}
          >
            <EditableImage
              id="navbar.logo"
              label="Navbar Logo"
              section="hero"
              defaultSrc={gymflowWordmark}
              alt={brandName}
              style={{
                height: '21px',
                width: 'auto',
                display: 'block',
                objectFit: 'contain',
              }}
            />
          </a>

          {/* Slash Divider */}
          <span
            className="nav-slash-divider"
            style={{
              color: 'rgba(255, 255, 255, 0.25)',
              fontSize: '1rem',
              userSelect: 'none',
            }}
          >
            /
          </span>

          {/* Desktop Nav Links */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '20px',
            }}
            className="nav-links-desktop"
          >
            <a
              href="#features"
              onClick={handleNavClick('#features')}
              className="cursor-target"
              data-cursor-label="Features"
              style={{
                color: 'rgba(255, 255, 255, 0.85)',
                fontSize: '0.88rem',
                fontWeight: 500,
                textDecoration: 'none',
                transition: 'color 0.15s ease',
              }}
              onMouseEnter={(e) => (e.currentTarget.style.color = '#ffffff')}
              onMouseLeave={(e) => (e.currentTarget.style.color = 'rgba(255, 255, 255, 0.85)')}
            >
              Features
            </a>

            <a
              href="#exercises"
              onClick={handleNavClick('#exercises')}
              className="cursor-target"
              data-cursor-label="Exercises"
              style={{
                color: 'rgba(255, 255, 255, 0.85)',
                fontSize: '0.88rem',
                fontWeight: 500,
                textDecoration: 'none',
                transition: 'color 0.15s ease',
              }}
              onMouseEnter={(e) => (e.currentTarget.style.color = '#ffffff')}
              onMouseLeave={(e) => (e.currentTarget.style.color = 'rgba(255, 255, 255, 0.85)')}
            >
              Exercises
            </a>

            <a
              href="#ai-coach"
              onClick={handleNavClick('#ai-coach')}
              className="cursor-target"
              data-cursor-label="AI Coach"
              style={{
                color: 'rgba(255, 255, 255, 0.85)',
                fontSize: '0.88rem',
                fontWeight: 500,
                textDecoration: 'none',
                transition: 'color 0.15s ease',
              }}
              onMouseEnter={(e) => (e.currentTarget.style.color = '#ffffff')}
              onMouseLeave={(e) => (e.currentTarget.style.color = 'rgba(255, 255, 255, 0.85)')}
            >
              AI Coach
            </a>

            <a
              href="#nutrition"
              onClick={handleNavClick('#nutrition')}
              className="cursor-target"
              data-cursor-label="Nutrition"
              style={{
                color: 'rgba(255, 255, 255, 0.85)',
                fontSize: '0.88rem',
                fontWeight: 500,
                textDecoration: 'none',
                transition: 'color 0.15s ease',
              }}
              onMouseEnter={(e) => (e.currentTarget.style.color = '#ffffff')}
              onMouseLeave={(e) => (e.currentTarget.style.color = 'rgba(255, 255, 255, 0.85)')}
            >
              Nutrition
            </a>

            <a
              href="#testimonials"
              onClick={handleNavClick('#testimonials')}
              className="cursor-target"
              data-cursor-label="Reviews"
              style={{
                color: 'rgba(255, 255, 255, 0.85)',
                fontSize: '0.88rem',
                fontWeight: 500,
                textDecoration: 'none',
                transition: 'color 0.15s ease',
              }}
              onMouseEnter={(e) => (e.currentTarget.style.color = '#ffffff')}
              onMouseLeave={(e) => (e.currentTarget.style.color = 'rgba(255, 255, 255, 0.85)')}
            >
              Reviews
            </a>

            <a
              href="#faq"
              onClick={handleNavClick('#faq')}
              className="cursor-target"
              data-cursor-label="FAQ"
              style={{
                color: 'rgba(255, 255, 255, 0.85)',
                fontSize: '0.88rem',
                fontWeight: 500,
                textDecoration: 'none',
                transition: 'color 0.15s ease',
              }}
              onMouseEnter={(e) => (e.currentTarget.style.color = '#ffffff')}
              onMouseLeave={(e) => (e.currentTarget.style.color = 'rgba(255, 255, 255, 0.85)')}
            >
              FAQ
            </a>

            <a
              href="#contact"
              onClick={handleNavClick('#contact')}
              className="cursor-target"
              data-cursor-label="Contact"
              style={{
                color: 'rgba(255, 255, 255, 0.85)',
                fontSize: '0.88rem',
                fontWeight: 500,
                textDecoration: 'none',
                transition: 'color 0.15s ease',
              }}
              onMouseEnter={(e) => (e.currentTarget.style.color = '#ffffff')}
              onMouseLeave={(e) => (e.currentTarget.style.color = 'rgba(255, 255, 255, 0.85)')}
            >
              Contact
            </a>
          </div>
        </div>

        {/* ─── Right Group: Auth & CTA ─────────────────── */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          {/* Google Sign In / User Profile Pill */}
          {user ? (
            <div ref={userMenuRef} style={{ position: 'relative' }}>
              <button
                type="button"
                onClick={() => setIsUserMenuOpen((prev) => !prev)}
                className="cursor-target"
                data-cursor-label="User Profile"
                style={{
                  height: '36px',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '8px',
                  padding: '0 12px 0 6px',
                  borderRadius: '999px',
                  background: 'rgba(255, 255, 255, 0.08)',
                  border: '1px solid rgba(255, 255, 255, 0.16)',
                  color: '#ffffff',
                  fontSize: '0.84rem',
                  fontWeight: 600,
                  cursor: 'pointer',
                  transition: 'all 0.2s ease',
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.background = 'rgba(255, 255, 255, 0.12)';
                  e.currentTarget.style.borderColor = 'rgba(255, 255, 255, 0.25)';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.background = 'rgba(255, 255, 255, 0.08)';
                  e.currentTarget.style.borderColor = 'rgba(255, 255, 255, 0.16)';
                }}
              >
                <div
                  style={{
                    width: '24px',
                    height: '24px',
                    borderRadius: '50%',
                    background: user.avatarBg,
                    color: '#ffffff',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: '0.7rem',
                    fontWeight: 700,
                    overflow: 'hidden',
                  }}
                >
                  {user.avatarUrl ? (
                    <img
                      src={user.avatarUrl}
                      alt={user.name}
                      style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                      referrerPolicy="no-referrer"
                    />
                  ) : (
                    user.avatarText
                  )}
                </div>
                <span>{user.name.split(' ')[0]}</span>
                <ChevronDown size={14} color="#a1a1aa" />
              </button>

              {isUserMenuOpen && (
                <div
                  style={{
                    position: 'absolute',
                    top: 'calc(100% + 8px)',
                    right: 0,
                    width: '220px',
                    background: '#18181b',
                    border: '1px solid rgba(255, 255, 255, 0.12)',
                    borderRadius: '14px',
                    padding: '8px',
                    boxShadow: '0 16px 40px rgba(0, 0, 0, 0.75)',
                    zIndex: 200,
                  }}
                >
                  <div
                    style={{
                      padding: '8px 10px 10px',
                      borderBottom: '1px solid rgba(255, 255, 255, 0.08)',
                      marginBottom: '6px',
                    }}
                  >
                    <div style={{ fontSize: '0.88rem', fontWeight: 600, color: '#ffffff' }}>
                      {user.name}
                    </div>
                    <div
                      style={{
                        fontSize: '0.74rem',
                        color: '#a1a1aa',
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                      }}
                    >
                      {user.email}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setIsUserMenuOpen(false);
                      setIsLogoutConfirmOpen(true);
                    }}
                    style={{
                      width: '100%',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '8px',
                      padding: '8px 10px',
                      background: 'transparent',
                      border: 'none',
                      borderRadius: '8px',
                      color: '#f87171',
                      fontSize: '0.82rem',
                      fontWeight: 500,
                      cursor: 'pointer',
                      textAlign: 'left',
                      transition: 'all 0.15s ease',
                    }}
                    onMouseEnter={(e) => (e.currentTarget.style.background = 'rgba(239, 68, 68, 0.12)')}
                    onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
                  >
                    <LogOut size={15} />
                    <span>Sign Out</span>
                  </button>
                </div>
              )}
            </div>
          ) : (
            <MarketingButton
              onClick={handleGoogleSignInClick}
              disabled={isLoggingIn}
              size="xs"
              tintOpacity={0.08}
              className="navbar-google-signin-btn"
              data-cursor-label="Google Login"
              title="Sign in with your Google Account"
              style={{
                height: '36px',
                padding: '0 14px',
                fontSize: '0.84rem',
              }}
            >
              <GoogleIcon size={16} />
              <span>{isLoggingIn ? 'Connecting...' : 'Sign in'}</span>
            </MarketingButton>
          )}

          {/* Primary CTA Button */}
          <MarketingButton
            as="a"
            href="#download"
            onClick={handleNavClick('#download')}
            size="xs"
            data-cursor-label="Download"
            style={{
              height: '36px',
              padding: '0 16px',
              fontSize: '0.86rem',
            }}
          >
            <EditableText
              id="navbar.cta"
              label="Navbar CTA Button"
              section="hero"
              as="span"
              defaultText="Download App"
              multiline={false}
            />
          </MarketingButton>
        </div>
      </nav>

      {/* Google Authentication Modal */}
      <GoogleAuthModal
        isOpen={isAuthModalOpen}
        onClose={() => setIsAuthModalOpen(false)}
      />

      {/* Simple Sign Out Confirmation Modal */}
      {isLogoutConfirmOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            onClick={() => setIsLogoutConfirmOpen(false)}
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="navbar-signout-confirm-title"
            style={{
              position: 'fixed',
              inset: 0,
              zIndex: 1300,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: '20px',
              background: 'rgba(0, 0, 0, 0.72)',
              backdropFilter: 'blur(10px)',
              WebkitBackdropFilter: 'blur(10px)',
            }}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              style={{
                width: '100%',
                maxWidth: '380px',
                background: '#111115',
                border: '1px solid rgba(255, 255, 255, 0.12)',
                borderRadius: '18px',
                padding: '22px',
                boxShadow: '0 24px 64px rgba(0, 0, 0, 0.85)',
              }}
            >
              <h3
                id="navbar-signout-confirm-title"
                style={{
                  margin: '0 0 18px 0',
                  fontSize: '1.05rem',
                  fontWeight: 600,
                  color: '#ffffff',
                  letterSpacing: '-0.01em',
                }}
              >
                Sign out of your account?
              </h3>

              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'flex-end',
                  gap: '10px',
                }}
              >
                <MarketingButton
                  size="sm"
                  radius={12}
                  tintOpacity={0.04}
                  onClick={() => setIsLogoutConfirmOpen(false)}
                >
                  Cancel
                </MarketingButton>
                <MarketingButton
                  size="sm"
                  radius={12}
                  tint="#ef4444"
                  tintOpacity={0.09}
                  lineColor="#f87171"
                  baseColor="#7f1d1d"
                  textColor="#fca5a5"
                  onClick={() => {
                    userAuth.logout();
                    setIsLogoutConfirmOpen(false);
                  }}
                >
                  Sign Out
                </MarketingButton>
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
};

