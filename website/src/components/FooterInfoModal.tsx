import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import './FooterInfoModal.css';
import { EditableText } from '../cms/EditableText';
import { useCms } from '../cms/CmsContext';
import MarketingButton from './ui/MarketingButton';
import {
  ArrowRight,
  ClipboardList,
  Dumbbell,
  Layers,
  Lock,
  Mic,
  ScanBarcode,
  Shield,
  ShieldCheck,
  WifiOff,
  X,
} from './ui/icons';

export type FooterModalView = 'docs' | 'privacy' | 'terms';

interface FooterInfoModalProps {
  activeView: FooterModalView | null;
  onChangeView: (view: FooterModalView) => void;
  onClose: () => void;
  onScrollToSection: (selector: string) => void;
  onNavigateExercises?: (e?: React.MouseEvent) => void;
}

const MODAL_META: Record<
  FooterModalView,
  { title: string; subtitle: string; icon: React.ReactNode }
> = {
  docs: {
    title: 'GymFlow Documentation',
    subtitle: 'Training engine, AI coach workflows, and offline-first sync guide',
    icon: <ClipboardList size={19} />,
  },
  privacy: {
    title: 'Privacy Policy',
    subtitle: 'Effective December 2026 • How GymFlow handles your training and account data',
    icon: <ShieldCheck size={19} />,
  },
  terms: {
    title: 'Terms of Service',
    subtitle: 'Effective December 2026 • Platform guidelines and training disclaimer',
    icon: <Shield size={19} />,
  },
};

export const FooterInfoModal: React.FC<FooterInfoModalProps> = ({
  activeView,
  onChangeView,
  onClose,
  onScrollToSection,
  onNavigateExercises,
}) => {
  const { isEditorMode } = useCms();

  useEffect(() => {
    if (!activeView) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isEditorMode) onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [activeView, onClose, isEditorMode]);

  if (!activeView || typeof document === 'undefined') return null;

  const meta = MODAL_META[activeView];

  const handleJump = (selector: string) => {
    if (isEditorMode) return;
    onClose();
    setTimeout(() => onScrollToSection(selector), 60);
  };

  return createPortal(
    <div
      id="footer-modal-dialog"
      className="footer-modal-backdrop"
      onClick={isEditorMode ? undefined : onClose}
      role="dialog"
      aria-modal="true"
      aria-label={meta.title}
    >
      <div className="footer-modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="footer-modal-header">
          <div className="footer-modal-title-group">
            <div className="footer-modal-icon">{meta.icon}</div>
            <div>
              <EditableText
                id={`footerModal.${activeView}.title`}
                label={`${activeView.toUpperCase()} Modal Title`}
                section="footer-modals"
                as="h2"
                className="footer-modal-title"
                defaultText={meta.title}
                multiline={false}
              />
              <EditableText
                id={`footerModal.${activeView}.subtitle`}
                label={`${activeView.toUpperCase()} Modal Subtitle`}
                section="footer-modals"
                as="p"
                className="footer-modal-subtitle"
                defaultText={meta.subtitle}
              />
            </div>
          </div>
          <button
            type="button"
            className="footer-modal-close"
            onClick={onClose}
            aria-label="Close modal"
          >
            <X size={17} />
          </button>
        </div>

        <div className="footer-modal-tabs">
          <button
            type="button"
            className={`footer-modal-tab${activeView === 'docs' ? ' active' : ''}`}
            onClick={() => onChangeView('docs')}
          >
            Docs
          </button>
          <button
            type="button"
            className={`footer-modal-tab${activeView === 'privacy' ? ' active' : ''}`}
            onClick={() => onChangeView('privacy')}
          >
            Privacy Policy
          </button>
          <button
            type="button"
            className={`footer-modal-tab${activeView === 'terms' ? ' active' : ''}`}
            onClick={() => onChangeView('terms')}
          >
            Terms of Service
          </button>
        </div>

        <div className="footer-modal-body" data-lenis-prevent>
          {activeView === 'docs' && (
            <>
              <div className="footer-modal-section">
                <h3>
                  <Dumbbell size={16} />
                  <EditableText
                    id="footerModal.docs.overviewHeading"
                    label="Docs Overview Heading"
                    section="footer-modals"
                    as="span"
                    defaultText="Quick Start & Training Architecture"
                    multiline={false}
                  />
                </h3>
                <EditableText
                  id="footerModal.docs.overviewBody"
                  label="Docs Overview Body"
                  section="footer-modals"
                  as="p"
                  defaultText="GymFlow pairs an offline-first mobile training client with a real-time analytics and AI coaching engine. Log sets in basement gyms with zero signal, estimate your 1RM automatically with the Brzycki formula, and sync seamlessly when connectivity returns."
                />
              </div>

              <div className="footer-modal-grid">
                <div className="footer-modal-mini-card">
                  <div className="footer-modal-mini-title">
                    <WifiOff size={15} />
                    <EditableText
                      id="footerModal.docs.card1Title"
                      label="Docs Card 1 Title"
                      section="footer-modals"
                      as="span"
                      defaultText="Offline-First SQLite Engine"
                      multiline={false}
                    />
                  </div>
                  <EditableText
                    id="footerModal.docs.card1Desc"
                    label="Docs Card 1 Description"
                    section="footer-modals"
                    as="p"
                    className="footer-modal-mini-desc"
                    defaultText="All logged sets, rest timers, and templates write locally first and replay in order via our priority sync queue."
                  />
                </div>

                <div className="footer-modal-mini-card">
                  <div className="footer-modal-mini-title">
                    <Mic size={15} />
                    <EditableText
                      id="footerModal.docs.card2Title"
                      label="Docs Card 2 Title"
                      section="footer-modals"
                      as="span"
                      defaultText="Hands-Free AI Voice Coach"
                      multiline={false}
                    />
                  </div>
                  <EditableText
                    id="footerModal.docs.card2Desc"
                    label="Docs Card 2 Description"
                    section="footer-modals"
                    as="p"
                    className="footer-modal-mini-desc"
                    defaultText="Ask for warm-up progressions, cue fixes, or recovery swaps mid-session without leaving your active set view."
                  />
                </div>

                <div className="footer-modal-mini-card">
                  <div className="footer-modal-mini-title">
                    <ScanBarcode size={15} />
                    <EditableText
                      id="footerModal.docs.card3Title"
                      label="Docs Card 3 Title"
                      section="footer-modals"
                      as="span"
                      defaultText="Macro & Barcode Scanner"
                      multiline={false}
                    />
                  </div>
                  <EditableText
                    id="footerModal.docs.card3Desc"
                    label="Docs Card 3 Description"
                    section="footer-modals"
                    as="p"
                    className="footer-modal-mini-desc"
                    defaultText="Scan packaged barcodes or snap a meal photo to log protein, carbs, fats, and daily calorie targets in seconds."
                  />
                </div>

                <div className="footer-modal-mini-card">
                  <div className="footer-modal-mini-title">
                    <Layers size={15} />
                    <EditableText
                      id="footerModal.docs.card4Title"
                      label="Docs Card 4 Title"
                      section="footer-modals"
                      as="span"
                      defaultText="Volume & Readiness Tracking"
                      multiline={false}
                    />
                  </div>
                  <EditableText
                    id="footerModal.docs.card4Desc"
                    label="Docs Card 4 Description"
                    section="footer-modals"
                    as="p"
                    className="footer-modal-mini-desc"
                    defaultText="Weekly hard-set counters across chest, back, legs, and arms highlight undertrained muscle groups automatically."
                  />
                </div>
              </div>

              <div className="footer-modal-section">
                <EditableText
                  id="footerModal.docs.helpHeading"
                  label="Docs Help Heading"
                  section="footer-modals"
                  as="h3"
                  defaultText="Need more help?"
                  multiline={false}
                />
                <ul>
                  <li>
                    <EditableText
                      id="footerModal.docs.helpBullet1"
                      label="Docs Help Bullet 1"
                      section="footer-modals"
                      as="span"
                      defaultText="Browse movements, target muscles, and execution cues inside the interactive Exercise Library."
                    />
                  </li>
                  <li>
                    <EditableText
                      id="footerModal.docs.helpBullet2"
                      label="Docs Help Bullet 2"
                      section="footer-modals"
                      as="span"
                      defaultText="Check common setup questions in the FAQ section or use the AI Concierge drawer on the bottom right."
                    />
                  </li>
                </ul>
              </div>
            </>
          )}

          {activeView === 'privacy' && (
            <>
              <div className="footer-modal-section">
                <h3>
                  <Lock size={16} />
                  <EditableText
                    id="footerModal.privacy.section1Heading"
                    label="Privacy Section 1 Heading"
                    section="footer-modals"
                    as="span"
                    defaultText="Information We Collect"
                    multiline={false}
                  />
                </h3>
                <ul>
                  <li>
                    <EditableText
                      id="footerModal.privacy.bullet1"
                      label="Privacy Bullet 1"
                      section="footer-modals"
                      as="span"
                      defaultText="Account Identity: When you sign in with Google or register in GymFlow, we receive your name, email address, and profile avatar URL solely to identify your account and attribute approved community reviews."
                    />
                  </li>
                  <li>
                    <EditableText
                      id="footerModal.privacy.bullet2"
                      label="Privacy Bullet 2"
                      section="footer-modals"
                      as="span"
                      defaultText="Training & Nutrition Logs: Workouts, sets, reps, 1RM estimates, and macro scans you save inside GymFlow are stored to power your personal analytics and cross-device sync."
                    />
                  </li>
                  <li>
                    <EditableText
                      id="footerModal.privacy.bullet3"
                      label="Privacy Bullet 3"
                      section="footer-modals"
                      as="span"
                      defaultText="Support & Assistant Messages: Contact form submissions and public concierge chat questions are logged so administrators can respond and improve guidance quality."
                    />
                  </li>
                </ul>
              </div>

              <div className="footer-modal-section">
                <EditableText
                  id="footerModal.privacy.section2Heading"
                  label="Privacy Section 2 Heading"
                  section="footer-modals"
                  as="h3"
                  defaultText="How We Use & Protect Your Data"
                  multiline={false}
                />
                <EditableText
                  id="footerModal.privacy.section2Body"
                  label="Privacy Section 2 Body"
                  section="footer-modals"
                  as="p"
                  defaultText="We never sell your personal or biometric training data. Authentication uses scoped API bearer tokens, and local mobile data remains on your device until you choose to sync. You may request export or deletion of your account data at any time by emailing support@gymflow.com."
                />
              </div>
            </>
          )}

          {activeView === 'terms' && (
            <>
              <div className="footer-modal-section">
                <h3>
                  <Shield size={16} />
                  <EditableText
                    id="footerModal.terms.section1Heading"
                    label="Terms Section 1 Heading"
                    section="footer-modals"
                    as="span"
                    defaultText="Fitness & Medical Disclaimer"
                    multiline={false}
                  />
                </h3>
                <EditableText
                  id="footerModal.terms.section1Body"
                  label="Terms Section 1 Body"
                  section="footer-modals"
                  as="p"
                  defaultText="GymFlow workout plans, estimated 1RM metrics, nutrition estimates, and AI Coach responses are provided strictly for informational and fitness tracking purposes. They do not constitute medical diagnosis or clinical advice. Consult a qualified healthcare professional before starting high-intensity resistance training."
                />
              </div>

              <div className="footer-modal-section">
                <EditableText
                  id="footerModal.terms.section2Heading"
                  label="Terms Section 2 Heading"
                  section="footer-modals"
                  as="h3"
                  defaultText="Accounts & Community Content"
                  multiline={false}
                />
                <ul>
                  <li>
                    <EditableText
                      id="footerModal.terms.bullet1"
                      label="Terms Bullet 1"
                      section="footer-modals"
                      as="span"
                      defaultText="You are responsible for maintaining access to your signed-in account and any testimonials or inquiries submitted under your identity."
                    />
                  </li>
                  <li>
                    <EditableText
                      id="footerModal.terms.bullet2"
                      label="Terms Bullet 2"
                      section="footer-modals"
                      as="span"
                      defaultText="Community testimonials undergo moderation prior to public display and must reflect genuine personal experience without spam or abusive content."
                    />
                  </li>
                  <li>
                    <EditableText
                      id="footerModal.terms.bullet3"
                      label="Terms Bullet 3"
                      section="footer-modals"
                      as="span"
                      defaultText="We may update platform features or these terms periodically; continued use constitutes acceptance of the updated terms."
                    />
                  </li>
                </ul>
              </div>
            </>
          )}
        </div>

        <div className="footer-modal-actions">
          <EditableText
            id="footerModal.shared.footerNote"
            label="Footer Modal Contact Note"
            section="footer-modals"
            as="span"
            className="footer-modal-note"
            defaultText="GymFlow Platform • support@gymflow.com"
            multiline={false}
          />
          <div className="footer-modal-cta-row">
            {activeView === 'docs' && onNavigateExercises ? (
              <MarketingButton
                size="sm"
                tintOpacity={0.07}
                onClick={(e) => {
                  if (isEditorMode) return;
                  onClose();
                  onNavigateExercises(e);
                }}
              >
                <EditableText
                  id="footerModal.docs.secondaryBtn"
                  label="Docs Secondary Button"
                  section="footer-modals"
                  as="span"
                  defaultText="Open Exercise Library"
                  multiline={false}
                />
                <ArrowRight size={14} />
              </MarketingButton>
            ) : (
              <MarketingButton
                size="sm"
                tintOpacity={0.07}
                onClick={() => handleJump('#faq')}
              >
                <EditableText
                  id="footerModal.shared.secondaryBtn"
                  label="Modal Secondary Button"
                  section="footer-modals"
                  as="span"
                  defaultText="View FAQ"
                  multiline={false}
                />
              </MarketingButton>
            )}
            <MarketingButton
              size="sm"
              onClick={() => handleJump('#contact')}
            >
              <EditableText
                id="footerModal.shared.primaryBtn"
                label="Modal Primary Button"
                section="footer-modals"
                as="span"
                defaultText="Contact Us"
                multiline={false}
              />
              <ArrowRight size={14} />
            </MarketingButton>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
};

export default FooterInfoModal;
