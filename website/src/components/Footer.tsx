import React, { useCallback, useEffect, useState } from 'react';
import './Footer.css';
import { Download } from './ui/icons';
import gymflowWordmark from '../assets/gymflow-wordmark-tight.png';
import { EditableText } from '../cms/EditableText';
import { EditableImage } from '../cms/EditableImage';
import { useCms } from '../cms/CmsContext';
import { FooterInfoModal, type FooterModalView } from './FooterInfoModal';
import MarketingButton from './ui/MarketingButton';

const MODAL_HASHES: Record<string, FooterModalView> = {
  '#docs': 'docs',
  '#privacy': 'privacy',
  '#terms': 'terms',
};

interface FooterProps {
  brandName?: string;
  onNavigateAdmin?: () => void;
  onNavigateExercises?: (e?: React.MouseEvent) => void;
}

export const Footer: React.FC<FooterProps> = ({
  brandName = 'GymFlow',
  onNavigateExercises,
}) => {
  const { isEditorMode, content } = useCms();
  const [activeModal, setActiveModal] = useState<FooterModalView | null>(() => {
    if (typeof window === 'undefined') return null;
    return MODAL_HASHES[window.location.hash] ?? null;
  });

  useEffect(() => {
    const syncFromHash = () => {
      const matched = MODAL_HASHES[window.location.hash];
      if (matched) {
        setActiveModal(matched);
      }
    };
    const handleCmsJump = (e: Event) => {
      if (!isEditorMode) return;
      const sectionId = (e as CustomEvent<{ sectionId?: string }>).detail?.sectionId;
      if (sectionId === 'footer-modals') {
        setActiveModal((prev) => prev ?? 'docs');
      } else {
        setActiveModal(null);
      }
    };
    window.addEventListener('hashchange', syncFromHash);
    window.addEventListener('gymflow:cms-section-jump', handleCmsJump);
    return () => {
      window.removeEventListener('hashchange', syncFromHash);
      window.removeEventListener('gymflow:cms-section-jump', handleCmsJump);
    };
  }, [isEditorMode]);

  const openModal = useCallback(
    (view: FooterModalView) => (e: React.MouseEvent) => {
      e.preventDefault();
      if (isEditorMode) return;
      setActiveModal(view);
      if (typeof window !== 'undefined') {
        window.history.replaceState(null, '', `#${view}`);
      }
    },
    [isEditorMode]
  );

  const changeModalView = useCallback((view: FooterModalView) => {
    setActiveModal(view);
    if (typeof window !== 'undefined' && !isEditorMode) {
      window.history.replaceState(null, '', `#${view}`);
    }
  }, [isEditorMode]);

  const closeModal = useCallback(() => {
    setActiveModal(null);
    if (typeof window !== 'undefined' && !isEditorMode && MODAL_HASHES[window.location.hash]) {
      window.history.replaceState(null, '', window.location.pathname + window.location.search);
    }
  }, [isEditorMode]);

  const resolveLinkUrl = (id: string, fallback: string) => {
    const raw = content[id]?.linkUrl?.trim();
    return raw || fallback;
  };

  const scrollToSection = useCallback(
    (selector: string) => {
      if (isEditorMode || typeof document === 'undefined') return;
      const elem = document.querySelector(selector);
      if (elem) {
        const offset = 80;
        const elementPosition = elem.getBoundingClientRect().top + window.scrollY;
        window.scrollTo({
          top: Math.max(0, elementPosition - offset),
          behavior: 'smooth',
        });
      }
    },
    [isEditorMode]
  );

  const handleSectionLink = useCallback(
    (selector: string) => (e: React.MouseEvent) => {
      e.preventDefault();
      scrollToSection(selector);
    },
    [scrollToSection]
  );

  const handleExercisesClick = (e: React.MouseEvent) => {
    if (isEditorMode) {
      e.preventDefault();
      return;
    }
    if (onNavigateExercises) {
      onNavigateExercises(e);
    }
  };

  const handleExternalClick = (e: React.MouseEvent) => {
    if (isEditorMode) {
      e.preventDefault();
    }
  };
  return (
    <footer className="footer-wrapper" id="download" data-cms-section="footer">
      <div className="footer-card">
        {/* ─── Top Purple Dune CTA Banner ────────────────────────────── */}
        <div className="footer-cta-banner">
          {/* Silky Purple Dunes Wave Graphic */}
          <svg
            className="footer-dunes-svg"
            viewBox="0 0 1200 480"
            fill="none"
            preserveAspectRatio="none"
            xmlns="http://www.w3.org/2000/svg"
          >
            <defs>
              {/* Radial background glow (Monochrome Obsidian/Silver) */}
              <radialGradient
                id="bgGlow"
                cx="50%"
                cy="30%"
                r="70%"
                fx="50%"
                fy="25%"
              >
                <stop offset="0%" stopColor="#27272a" stopOpacity="0.8" />
                <stop offset="45%" stopColor="#18181b" stopOpacity="0.4" />
                <stop offset="100%" stopColor="#000000" stopOpacity="0.0" />
              </radialGradient>

              {/* Back wave gradient */}
              <linearGradient id="backWave" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#27272a" stopOpacity="0.7" />
                <stop offset="50%" stopColor="#18181b" stopOpacity="0.9" />
                <stop offset="100%" stopColor="#09090b" stopOpacity="1" />
              </linearGradient>

              {/* Mid wave gradient with specular ridge */}
              <linearGradient id="midWave" x1="20%" y1="0%" x2="80%" y2="100%">
                <stop offset="0%" stopColor="#3f3f46" stopOpacity="0.85" />
                <stop offset="40%" stopColor="#27272a" stopOpacity="0.9" />
                <stop offset="85%" stopColor="#18181b" stopOpacity="0.95" />
                <stop offset="100%" stopColor="#09090b" stopOpacity="1" />
              </linearGradient>

              {/* Front wave gradient */}
              <linearGradient id="frontWave" x1="0%" y1="0%" x2="100%" y2="80%">
                <stop offset="0%" stopColor="#52525b" stopOpacity="0.9" />
                <stop offset="35%" stopColor="#3f3f46" stopOpacity="0.95" />
                <stop offset="80%" stopColor="#18181b" stopOpacity="1" />
                <stop offset="100%" stopColor="#000000" stopOpacity="1" />
              </linearGradient>

              {/* Soft ridge glow filter */}
              <filter id="softGlow" x="-20%" y="-20%" width="140%" height="140%">
                <feGaussianBlur stdDeviation="6" result="blur" />
                <feComposite in="SourceGraphic" in2="blur" operator="over" />
              </filter>
            </defs>

            {/* Background Ambient Glow */}
            <rect width="1200" height="480" fill="url(#bgGlow)" />

            {/* Back Dunes */}
            <path
              d="M -100 280 C 150 180, 380 340, 650 240 C 880 160, 1050 290, 1300 210 L 1300 480 L -100 480 Z"
              fill="url(#backWave)"
            />

            {/* Mid Dunes with Ridge */}
            <path
              d="M -50 340 C 220 220, 480 380, 780 270 C 1000 190, 1150 310, 1280 260 L 1280 480 L -50 480 Z"
              fill="url(#midWave)"
            />

            {/* Mid Dune Specular Edge */}
            <path
              d="M -50 340 C 220 220, 480 380, 780 270 C 1000 190, 1150 310, 1280 260"
              stroke="#a1a1aa"
              strokeWidth="2"
              strokeOpacity="0.4"
              fill="none"
              filter="url(#softGlow)"
            />

            {/* Front Dunes */}
            <path
              d="M -80 410 C 180 310, 420 440, 720 330 C 950 250, 1120 380, 1300 320 L 1300 480 L -80 480 Z"
              fill="url(#frontWave)"
            />

            {/* Front Dune Specular Edge */}
            <path
              d="M -80 410 C 180 310, 420 440, 720 330 C 950 250, 1120 380, 1300 320"
              stroke="#ffffff"
              strokeWidth="2"
              strokeOpacity="0.55"
              fill="none"
              filter="url(#softGlow)"
            />
          </svg>

          {/* Banner Content */}
          <div className="footer-cta-content">
            <EditableText
              id="footer.cta.title"
              label="Footer CTA Heading"
              section="footer"
              as="h2"
              className="footer-cta-title"
              defaultText="Build something people remember."
            />
            <EditableText
              id="footer.cta.subtitle"
              label="Footer CTA Subtitle"
              section="footer"
              as="p"
              className="footer-cta-subtitle"
              defaultText="Automated volume progression, AI form checks, and elite hypertrophy routines — built with biological precision for real lifters."
            />

            <div className="footer-cta-actions">
              <MarketingButton
                as="a"
                href={isEditorMode ? undefined : resolveLinkUrl('footer.cta.primary', '#download')}
                onClick={isEditorMode ? (e) => e.preventDefault() : undefined}
                size="md"
                data-cursor-label="Download"
              >
                <Download size={16} />
                <EditableText
                  id="footer.cta.primary"
                  label="Footer Primary CTA"
                  section="footer"
                  as="span"
                  defaultText={`Download ${brandName}`}
                  defaultHref="#download"
                  multiline={false}
                />
              </MarketingButton>
              <MarketingButton
                as="a"
                href={isEditorMode ? undefined : resolveLinkUrl('footer.cta.secondary', '#exercises')}
                onClick={handleExercisesClick}
                size="md"
                tintOpacity={0.07}
                data-cursor-label="Explore"
              >
                <EditableText
                  id="footer.cta.secondary"
                  label="Footer Secondary CTA"
                  section="footer"
                  as="span"
                  defaultText="Browse free workouts"
                  defaultHref="#exercises"
                  multiline={false}
                />
              </MarketingButton>
            </div>
          </div>
        </div>

        {/* ─── Bottom Navigation Area ────────────────────────────────── */}
        <div className="footer-nav-area">
          <div className="footer-nav-grid">
            {/* Left Brand Column */}
            <div className="footer-brand-col">
              <div className="footer-brand-header">
                <EditableImage
                  id="footer.brand.logo"
                  label="Footer Brand Logo"
                  section="footer"
                  defaultSrc={gymflowWordmark}
                  alt={brandName}
                  style={{
                    height: '24px',
                    width: 'auto',
                    display: 'block',
                    objectFit: 'contain',
                  }}
                />
              </div>
              <EditableText
                id="footer.brand.desc"
                label="Footer Brand Tagline"
                section="footer"
                as="p"
                className="footer-brand-desc"
                defaultText={'Intelligent gym tracking.\nHypertrophy focused. Fully customizable.'}
              />
            </div>

            {/* Right Link Columns */}
            <div className="footer-links-group">
              {/* Community Column */}
              <div className="footer-column">
                <EditableText
                  id="footer.community.title"
                  label="Community Column Title"
                  section="footer"
                  as="div"
                  className="footer-col-title"
                  defaultText="Community"
                  multiline={false}
                />
                <ul className="footer-col-list">
                  <li>
                    <a
                      href={
                        isEditorMode
                          ? undefined
                          : resolveLinkUrl(
                              'footer.community.github',
                              'https://github.com/CerticodeProjects/Gym-Flow'
                            )
                      }
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={handleExternalClick}
                      className="footer-link"
                    >
                      <EditableText
                        id="footer.community.github"
                        label="GitHub Link"
                        section="footer"
                        as="span"
                        defaultText="GitHub"
                        defaultHref="https://github.com/CerticodeProjects/Gym-Flow"
                        multiline={false}
                      />
                    </a>
                  </li>
                  <li>
                    <a
                      href={
                        isEditorMode
                          ? undefined
                          : resolveLinkUrl(
                              'footer.community.facebook',
                              'https://www.facebook.com/CertiCode'
                            )
                      }
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={handleExternalClick}
                      className="footer-link"
                    >
                      <EditableText
                        id="footer.community.facebook"
                        label="Facebook Link"
                        section="footer"
                        as="span"
                        defaultText="Facebook"
                        defaultHref="https://www.facebook.com/CertiCode"
                        multiline={false}
                      />
                    </a>
                  </li>
                  <li>
                    <a
                      href={
                        isEditorMode
                          ? undefined
                          : resolveLinkUrl(
                              'footer.community.instagram',
                              'https://www.instagram.com/certi_code/'
                            )
                      }
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={handleExternalClick}
                      className="footer-link"
                    >
                      <EditableText
                        id="footer.community.instagram"
                        label="Instagram Link"
                        section="footer"
                        as="span"
                        defaultText="Instagram"
                        defaultHref="https://www.instagram.com/certi_code/"
                        multiline={false}
                      />
                    </a>
                  </li>
                </ul>
              </div>

              {/* Product Column */}
              <div className="footer-column">
                <EditableText
                  id="footer.product.title"
                  label="Product Column Title"
                  section="footer"
                  as="div"
                  className="footer-col-title"
                  defaultText="Product"
                  multiline={false}
                />
                <ul className="footer-col-list">
                  <li>
                    <a
                      href={isEditorMode ? undefined : '#docs'}
                      onClick={openModal('docs')}
                      className="footer-link"
                    >
                      <EditableText
                        id="footer.product.docs"
                        label="Docs Link Label"
                        section="footer"
                        as="span"
                        defaultText="Docs"
                        multiline={false}
                      />
                    </a>
                  </li>
                  <li>
                    <a
                      href={
                        isEditorMode
                          ? undefined
                          : resolveLinkUrl('footer.product.showcase', '#testimonials')
                      }
                      onClick={handleSectionLink(
                        resolveLinkUrl('footer.product.showcase', '#testimonials')
                      )}
                      className="footer-link"
                    >
                      <EditableText
                        id="footer.product.showcase"
                        label="Showcase Link"
                        section="footer"
                        as="span"
                        defaultText="Showcase"
                        defaultHref="#testimonials"
                        multiline={false}
                      />
                    </a>
                  </li>
                  <li>
                    <a
                      href={
                        isEditorMode
                          ? undefined
                          : resolveLinkUrl('footer.product.contact', '#contact')
                      }
                      onClick={handleSectionLink(
                        resolveLinkUrl('footer.product.contact', '#contact')
                      )}
                      className="footer-link"
                    >
                      <EditableText
                        id="footer.product.contact"
                        label="Contact Us Link"
                        section="footer"
                        as="span"
                        defaultText="Contact Us"
                        defaultHref="#contact"
                        multiline={false}
                      />
                    </a>
                  </li>
                </ul>
              </div>
            </div>
          </div>

          {/* Bottom Copyright & Legal Line */}
          <div className="footer-bottom-row">
            <div>
              <EditableText
                id="footer.copyright"
                label="Footer Copyright"
                section="footer"
                as="span"
                defaultText={`© 2026 ${brandName} · Built with love for lifters · License`}
                multiline={false}
              />
            </div>
            <div className="footer-legal-links">
              <a
                href={isEditorMode ? undefined : '#privacy'}
                onClick={openModal('privacy')}
                className="footer-legal-link"
              >
                <EditableText
                  id="footer.legal.privacy"
                  label="Privacy Policy Link Label"
                  section="footer"
                  as="span"
                  defaultText="Privacy Policy"
                  multiline={false}
                />
              </a>
              <a
                href={isEditorMode ? undefined : '#terms'}
                onClick={openModal('terms')}
                className="footer-legal-link"
              >
                <EditableText
                  id="footer.legal.terms"
                  label="Terms of Service Link Label"
                  section="footer"
                  as="span"
                  defaultText="Terms of Service"
                  multiline={false}
                />
              </a>
              <a
                href={isEditorMode ? undefined : '#delete-account'}
                onClick={(e) => {
                  if (isEditorMode) {
                    e.preventDefault();
                    return;
                  }
                  if (typeof window !== 'undefined') {
                    window.location.hash = '#delete-account';
                  }
                }}
                className="footer-legal-link"
              >
                <span>Delete Account</span>
              </a>
            </div>
          </div>
        </div>
      </div>

      <FooterInfoModal
        activeView={activeModal}
        onChangeView={changeModalView}
        onClose={closeModal}
        onScrollToSection={scrollToSection}
        onNavigateExercises={onNavigateExercises}
      />
    </footer>
  );
};

export default Footer;
