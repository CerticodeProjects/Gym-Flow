import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { SideRays } from './SideRays';
import { adminStorage, type TestimonialItem } from '../services/adminStorage';
import { userAuth, type GoogleUser } from '../services/userAuth';
import { GoogleAuthModal, GoogleIcon } from './auth/GoogleAuthModal';
import { EditableText } from '../cms/EditableText';
import PeekRating from './PeekRating';
import MarketingButton from './ui/MarketingButton';
import './Testimonials.css';
import { Plus, CheckCircle2, X } from './ui/icons';

const XIcon: React.FC = () => (
  <svg
    className="testimonial-x-icon"
    width="13"
    height="13"
    viewBox="0 0 24 24"
    fill="currentColor"
    aria-hidden="true"
  >
    <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
  </svg>
);

const TYPEWRITER_WORDS = ['lifters', 'athletes'];

export const Testimonials: React.FC = () => {
  const [user, setUser] = useState<GoogleUser | null>(() => userAuth.getUser());
  const [isGoogleModalOpen, setIsGoogleModalOpen] = useState(false);
  const [approvedItems, setApprovedItems] = useState<TestimonialItem[]>(() =>
    adminStorage.getApprovedTestimonials()
  );
  const [isSubmitModalOpen, setIsSubmitModalOpen] = useState(false);
  const [submitSuccess, setSubmitSuccess] = useState(false);

  // Typewriter animation state: "lifters" <-> "athletes"
  const [wordIndex, setWordIndex] = useState(0);
  const [currentText, setCurrentText] = useState('lifters');
  const [isDeleting, setIsDeleting] = useState(false);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const targetWord = TYPEWRITER_WORDS[wordIndex];

    if (isDeleting) {
      if (currentText.length > 0) {
        timer = setTimeout(() => {
          setCurrentText((prev) => prev.slice(0, -1));
        }, 70); // Smooth backspacing speed
      } else {
        timer = setTimeout(() => {
          setIsDeleting(false);
          setWordIndex((prev) => (prev + 1) % TYPEWRITER_WORDS.length);
        }, 320); // Brief pause before typing next word
      }
    } else {
      if (currentText.length < targetWord.length) {
        timer = setTimeout(() => {
          setCurrentText(targetWord.slice(0, currentText.length + 1));
        }, 115); // Smooth natural typing speed
      } else {
        timer = setTimeout(() => {
          setIsDeleting(true);
        }, 2200); // 2.2s pause so the user can easily read the full word
      }
    }

    return () => clearTimeout(timer);
  }, [currentText, isDeleting, wordIndex]);

  // Form State
  const [name, setName] = useState(() => userAuth.getUser()?.name || '');
  const [quote, setQuote] = useState('');
  const [rating, setRating] = useState(5);

  const handleGoogleSignInClick = async () => {
    try {
      const loggedUser = await userAuth.signInWithGoogle();
      if (loggedUser) {
        setName(loggedUser.name);
        setIsSubmitModalOpen(true);
        setSubmitSuccess(false);
      }
    } catch (err: any) {
      console.warn('Google sign-in attempt error/cancelled:', err);
      setIsGoogleModalOpen(true);
    }
  };

  useEffect(() => {
    void adminStorage.syncPublicApprovedTestimonialsFromBackend().then((items) => {
      setApprovedItems(items);
    });

    const handleUpdate = () => {
      setApprovedItems(adminStorage.getApprovedTestimonials());
    };
    const handleAuthChange = (e: Event) => {
      const customEvent = e as CustomEvent<{ user: GoogleUser | null }>;
      const nextUser = customEvent.detail?.user !== undefined ? customEvent.detail.user : userAuth.getUser();
      setUser(nextUser);
      if (nextUser) {
        setName(nextUser.name);
      } else {
        setIsSubmitModalOpen(false);
      }
    };
    const handleOpenModal = async () => {
      const currentUser = userAuth.getUser();
      if (currentUser) {
        setName(currentUser.name);
        setIsSubmitModalOpen(true);
        setSubmitSuccess(false);
      } else {
        try {
          const loggedUser = await userAuth.signInWithGoogle();
          if (loggedUser) {
            setName(loggedUser.name);
            setIsSubmitModalOpen(true);
            setSubmitSuccess(false);
          }
        } catch {
          setIsGoogleModalOpen(true);
        }
      }
    };

    window.addEventListener('gymflow:admin-storage-updated', handleUpdate);
    window.addEventListener('gymflow:user-auth-updated', handleAuthChange);
    window.addEventListener('gymflow:open-testimonial-modal', handleOpenModal);

    return () => {
      window.removeEventListener('gymflow:admin-storage-updated', handleUpdate);
      window.removeEventListener('gymflow:user-auth-updated', handleAuthChange);
      window.removeEventListener('gymflow:open-testimonial-modal', handleOpenModal);
    };
  }, []);

  // Only render real approved testimonials from database (zero fake fallback cards)
  const activeList = approvedItems;
  const col1 = activeList.filter((_, idx) => idx % 3 === 0);
  const col2 = activeList.filter((_, idx) => idx % 3 === 1);
  const col3 = activeList.filter((_, idx) => idx % 3 === 2);

  // Guarantee minimum items per column when approved items exist
  const listCol1 = col1.length > 0 ? col1 : activeList;
  const listCol2 = col2.length > 0 ? col2 : activeList;
  const listCol3 = col3.length > 0 ? col3 : activeList;

  const handleSubmitReview = (e: React.FormEvent) => {
    e.preventDefault();
    const currentUser = userAuth.getUser();
    if (!currentUser) {
      setIsSubmitModalOpen(false);
      setIsGoogleModalOpen(true);
      return;
    }
    if (!name.trim() || !quote.trim()) return;

    const cleanName = name.trim() || currentUser.name || 'Verified Lifter';
    const fallbackHandle = `@${cleanName.toLowerCase().replace(/[^a-z0-9]/g, '') || 'lifter'}`;
    const userHandle = currentUser.handle
      ? currentUser.handle.startsWith('@')
        ? currentUser.handle
        : `@${currentUser.handle}`
      : fallbackHandle;

    adminStorage.addTestimonial(
      {
        name: cleanName,
        handle: userHandle,
        role: currentUser.role || 'Verified Athlete',
        quote: quote.trim(),
        rating,
        status: 'pending', // Approval approach: Enters pending queue!
        verifiedLifter: true,
        avatarText: currentUser.avatarText,
        avatarBg: currentUser.avatarBg,
        avatarUrl: currentUser.avatarUrl,
        email: currentUser.email,
      },
      'pending'
    );

    setSubmitSuccess(true);
    setQuote('');
  };

  return (
    <section className="testimonials-section" id="testimonials" data-cms-section="testimonials">
      {/* Volumetric WebGL Side Rays on the right side */}
      <div className="testimonials-rays-wrap" aria-hidden="true">
        <SideRays origin="top-right" />
      </div>

      <div className="testimonials-container">
        {/* Section Header */}
        <div className="testimonials-header">
          <div className="testimonials-header-left">
            <h2 className="testimonials-title">
              <EditableText
                id="testimonials.titlePrefix"
                label="Testimonials Heading Prefix"
                section="testimonials"
                as="span"
                defaultText="Loved by"
                multiline={false}
              />{' '}
              <span className="typewriter-dynamic-word">{currentText}</span>
              <span className="typewriter-cursor" aria-hidden="true">|</span>
            </h2>
            <EditableText
              id="testimonials.subtitle"
              label="Testimonials Subtitle"
              section="testimonials"
              as="p"
              className="testimonials-subtitle"
              defaultText="See what coaches, competitive powerlifters, and everyday gym members are saying on X."
            />
          </div>

          {/* Testimonial Button — only displayed when user is logged in! */}
          {user ? (
            <MarketingButton
              size="sm"
              data-cursor-label="Review"
              onClick={() => {
                setName(user.name);
                setIsSubmitModalOpen(true);
                setSubmitSuccess(false);
              }}
            >
              <Plus size={15} />
              <span>Share Your Feedback</span>
            </MarketingButton>
          ) : (
            <MarketingButton
              size="sm"
              data-cursor-label="Google Sign In"
              onClick={handleGoogleSignInClick}
            >
              <GoogleIcon size={16} />
              <span>Sign in with Google to Review</span>
            </MarketingButton>
          )}
        </div>

        {/* 3-Column Wall with Marquee Animation (Real Approved SQLite Reviews Only) */}
        {activeList.length > 0 ? (
          <div className="testimonials-wall">
            {/* Column 1 */}
            <div className="testimonials-column testimonials-column-1">
              {[...listCol1, ...listCol1].map((item, idx) => (
                <div key={`${item.id}-${idx}`} className="testimonial-card">
                  <p className="testimonial-quote">"{item.quote}"</p>
                  <div className="testimonial-author-row">
                    <div className="testimonial-author-info">
                      <div
                        className="testimonial-avatar"
                        style={{ background: item.avatarBg, overflow: 'hidden' }}
                      >
                        {item.avatarUrl ? (
                          <img
                            src={item.avatarUrl}
                            alt={item.name}
                            referrerPolicy="no-referrer"
                            style={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: '50%' }}
                          />
                        ) : (
                          item.avatarText
                        )}
                      </div>
                      <span className="testimonial-handle">{item.handle}</span>
                    </div>
                    <XIcon />
                  </div>
                </div>
              ))}
            </div>

            {/* Column 2 */}
            <div className="testimonials-column testimonials-column-2">
              {[...listCol2, ...listCol2].map((item, idx) => (
                <div key={`${item.id}-${idx}`} className="testimonial-card">
                  <p className="testimonial-quote">"{item.quote}"</p>
                  <div className="testimonial-author-row">
                    <div className="testimonial-author-info">
                      <div
                        className="testimonial-avatar"
                        style={{ background: item.avatarBg, overflow: 'hidden' }}
                      >
                        {item.avatarUrl ? (
                          <img
                            src={item.avatarUrl}
                            alt={item.name}
                            referrerPolicy="no-referrer"
                            style={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: '50%' }}
                          />
                        ) : (
                          item.avatarText
                        )}
                      </div>
                      <span className="testimonial-handle">{item.handle}</span>
                    </div>
                    <XIcon />
                  </div>
                </div>
              ))}
            </div>

            {/* Column 3 */}
            <div className="testimonials-column testimonials-column-3">
              {[...listCol3, ...listCol3].map((item, idx) => (
                <div key={`${item.id}-${idx}`} className="testimonial-card">
                  <p className="testimonial-quote">"{item.quote}"</p>
                  <div className="testimonial-author-row">
                    <div className="testimonial-author-info">
                      <div
                        className="testimonial-avatar"
                        style={{ background: item.avatarBg, overflow: 'hidden' }}
                      >
                        {item.avatarUrl ? (
                          <img
                            src={item.avatarUrl}
                            alt={item.name}
                            referrerPolicy="no-referrer"
                            style={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: '50%' }}
                          />
                        ) : (
                          item.avatarText
                        )}
                      </div>
                      <span className="testimonial-handle">{item.handle}</span>
                    </div>
                    <XIcon />
                  </div>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <div className="testimonials-empty-state">
            <p>No approved reviews live yet. Sign in with Google to leave the first verified GymFlow review.</p>
          </div>
        )}
      </div>

      {/* Submit Feedback Modal — Strictly gated behind authenticated website user */}
      {isSubmitModalOpen && user && typeof document !== 'undefined' && createPortal(
        <div
          className="admin-modal-backdrop"
          onClick={() => setIsSubmitModalOpen(false)}
        >
          <div
            className="admin-modal-card"
            onClick={(e) => e.stopPropagation()}
            style={{ maxWidth: '500px' }}
          >
            <div className="modal-header">
              <h3>Submit Lifter Feedback</h3>
              <button
                type="button"
                className="modal-close-btn"
                onClick={() => setIsSubmitModalOpen(false)}
              >
                <X size={18} />
              </button>
            </div>

            {submitSuccess ? (
              <div style={{ padding: '32px 24px', textAlign: 'center' }}>
                <CheckCircle2
                  size={48}
                  className="text-emerald-400"
                  style={{ margin: '0 auto 12px' }}
                />
                <h4 style={{ fontSize: '1.2rem', marginBottom: '8px' }}>
                  Thank You for Your Feedback!
                </h4>
                <p style={{ fontSize: '0.86rem', color: '#a1a1aa', lineHeight: 1.5 }}>
                  Your testimonial has entered our moderation queue. Once approved by our team in the
                  Admin Console, it will appear live on the wall!
                </p>
                <button
                  type="button"
                  className="admin-primary-btn"
                  style={{ marginTop: '20px' }}
                  onClick={() => setIsSubmitModalOpen(false)}
                >
                  Close Window
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmitReview} className="modal-form">
                {user && (
                  <div className="modal-auth-indicator">
                    <GoogleIcon size={18} />
                    <span>
                      Signed in as <strong>{user.name}</strong> ({user.email})
                    </span>
                  </div>
                )}
                <div className="modal-form-group">
                  <label className="modal-label">Your Name</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Jordan Hayes"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="modal-input"
                  />
                </div>

                <div className="modal-form-group">
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '2px' }}>
                    <label className="modal-label" style={{ marginBottom: 0 }}>Rating</label>
                    <span style={{ fontSize: '0.78rem', color: '#a1a1aa', fontWeight: 500 }}>
                      {rating} / 5 Stars
                    </span>
                  </div>
                  <div style={{ padding: '4px 0 6px' }}>
                    <PeekRating
                      value={rating}
                      onChange={(val) => setRating(Math.max(1, val))}
                      allowClear={false}
                      labels={['Poor', 'Fair', 'Good', 'Great', 'Elite']}
                      size={28}
                    />
                  </div>
                </div>

                <div className="modal-form-group">
                  <label className="modal-label">Your Experience with GymFlow</label>
                  <textarea
                    rows={4}
                    required
                    placeholder="Tell other lifters how the AI coach, 1RM tracking, or workout routines improved your gym sessions..."
                    value={quote}
                    onChange={(e) => setQuote(e.target.value)}
                    className="modal-textarea"
                  />
                </div>

                <div className="modal-actions-footer">
                  <button
                    type="button"
                    className="admin-secondary-btn"
                    onClick={() => setIsSubmitModalOpen(false)}
                  >
                    Cancel
                  </button>
                  <button type="submit" className="admin-primary-btn">
                    Submit for Approval
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>,
        document.body
      )}
      {/* Google Authentication Dialog */}
      <GoogleAuthModal
        isOpen={isGoogleModalOpen}
        onClose={() => setIsGoogleModalOpen(false)}
        onSuccess={(loggedUser) => {
          setName(loggedUser.name);
          setIsSubmitModalOpen(true);
          setSubmitSuccess(false);
        }}
      />
    </section>
  );
};

export default Testimonials;
