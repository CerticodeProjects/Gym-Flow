import React from 'react';
import { Download } from './ui/icons';
import { EditableText } from '../cms/EditableText';
import { useCms } from '../cms/CmsContext';
import MarketingButton from './ui/MarketingButton';
import './TestimonialsCta.css';

interface TestimonialsCtaProps {
  onNavigateExercises?: () => void;
}

export const TestimonialsCta: React.FC<TestimonialsCtaProps> = ({ onNavigateExercises }) => {
  const { isEditorMode } = useCms();
  const handleBrowseWorkouts = (e: React.MouseEvent) => {
    e.preventDefault();
    if (isEditorMode) return;
    if (onNavigateExercises) {
      onNavigateExercises();
    } else {
      window.location.hash = '#exercises';
      window.scrollTo({ top: 0, behavior: 'instant' });
    }
  };

  return (
    <section className="testimonials-cta-section" aria-label="Start Progression">
      <div className="testimonials-cta-container">
        <div className="testimonials-cta-card">
          {/* Silky Monochromatic Obsidian Dunes Graphic */}
          <svg
            className="testimonials-cta-dunes-svg"
            viewBox="0 0 1200 480"
            fill="none"
            preserveAspectRatio="none"
            xmlns="http://www.w3.org/2000/svg"
            aria-hidden="true"
          >
            <defs>
              {/* Radial background glow */}
              <radialGradient
                id="tCtaBgGlow"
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
              <linearGradient id="tCtaBackWave" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#27272a" stopOpacity="0.7" />
                <stop offset="50%" stopColor="#18181b" stopOpacity="0.9" />
                <stop offset="100%" stopColor="#09090b" stopOpacity="1" />
              </linearGradient>

              {/* Mid wave gradient with specular ridge */}
              <linearGradient id="tCtaMidWave" x1="20%" y1="0%" x2="80%" y2="100%">
                <stop offset="0%" stopColor="#3f3f46" stopOpacity="0.85" />
                <stop offset="40%" stopColor="#27272a" stopOpacity="0.9" />
                <stop offset="85%" stopColor="#18181b" stopOpacity="0.95" />
                <stop offset="100%" stopColor="#09090b" stopOpacity="1" />
              </linearGradient>

              {/* Front wave gradient */}
              <linearGradient id="tCtaFrontWave" x1="0%" y1="0%" x2="100%" y2="80%">
                <stop offset="0%" stopColor="#52525b" stopOpacity="0.9" />
                <stop offset="35%" stopColor="#3f3f46" stopOpacity="0.95" />
                <stop offset="80%" stopColor="#18181b" stopOpacity="1" />
                <stop offset="100%" stopColor="#000000" stopOpacity="1" />
              </linearGradient>

              {/* Soft ridge glow filter */}
              <filter id="tCtaSoftGlow" x="-20%" y="-20%" width="140%" height="140%">
                <feGaussianBlur stdDeviation="6" result="blur" />
                <feComposite in="SourceGraphic" in2="blur" operator="over" />
              </filter>
            </defs>

            {/* Background Ambient Glow */}
            <rect width="1200" height="480" fill="url(#tCtaBgGlow)" />

            {/* Back Dunes */}
            <path
              d="M -100 280 C 150 180, 380 340, 650 240 C 880 160, 1050 290, 1300 210 L 1300 480 L -100 480 Z"
              fill="url(#tCtaBackWave)"
            />

            {/* Mid Dunes with Ridge */}
            <path
              d="M -50 340 C 220 220, 480 380, 780 270 C 1000 190, 1150 310, 1280 260 L 1280 480 L -50 480 Z"
              fill="url(#tCtaMidWave)"
            />

            {/* Mid Dune Specular Edge */}
            <path
              d="M -50 340 C 220 220, 480 380, 780 270 C 1000 190, 1150 310, 1280 260"
              stroke="#a1a1aa"
              strokeWidth="2"
              strokeOpacity="0.4"
              fill="none"
              filter="url(#tCtaSoftGlow)"
            />

            {/* Front Dunes */}
            <path
              d="M -80 410 C 180 310, 420 440, 720 330 C 950 250, 1120 380, 1300 320 L 1300 480 L -80 480 Z"
              fill="url(#tCtaFrontWave)"
            />

            {/* Front Dune Specular Edge */}
            <path
              d="M -80 410 C 180 310, 420 440, 720 330 C 950 250, 1120 380, 1300 320"
              stroke="#ffffff"
              strokeWidth="2"
              strokeOpacity="0.55"
              fill="none"
              filter="url(#tCtaSoftGlow)"
            />
          </svg>

          {/* Centered CTA Content */}
          <div className="testimonials-cta-content">
            <EditableText
              id="testimonialsCta.title"
              label="CTA Banner Heading"
              section="testimonials"
              as="h2"
              className="testimonials-cta-title"
              defaultText="Ready to break your plateau?"
            />
            <EditableText
              id="testimonialsCta.subtitle"
              label="CTA Banner Subtitle"
              section="testimonials"
              as="p"
              className="testimonials-cta-subtitle"
              defaultText="Join thousands of lifters using GymFlow to track progressive overload, automate volume pacing, and train with our biological AI coach."
            />

            <div className="testimonials-cta-actions">
              <MarketingButton
                as="a"
                href={isEditorMode ? undefined : '#download'}
                onClick={isEditorMode ? (e) => e.preventDefault() : undefined}
                size="md"
                data-cursor-label="Download"
              >
                <Download size={16} />
                <EditableText
                  id="testimonialsCta.primaryCta"
                  label="CTA Primary Button"
                  section="testimonials"
                  as="span"
                  defaultText="Download GymFlow"
                  multiline={false}
                />
              </MarketingButton>

              <MarketingButton
                as="a"
                href="#exercises"
                onClick={handleBrowseWorkouts}
                size="md"
                tintOpacity={0.07}
                data-cursor-label="Explore"
              >
                <EditableText
                  id="testimonialsCta.secondaryCta"
                  label="CTA Secondary Button"
                  section="testimonials"
                  as="span"
                  defaultText="Browse free workouts"
                  multiline={false}
                />
              </MarketingButton>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

export default TestimonialsCta;
