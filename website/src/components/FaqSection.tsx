import React, { useState } from 'react';
import {
  ChevronDown,
  Dumbbell,
  WifiOff,
  Scan,
  Activity,
  ShieldCheck,
} from './ui/icons';
import { EditableText } from '../cms/EditableText';
import { useCms } from '../cms/CmsContext';
import './FaqSection.css';

interface FaqItem {
  id: string;
  category: 'all' | 'workouts' | 'offline' | 'nutrition' | 'ai' | 'pricing';
  categoryLabel: string;
  icon: React.ComponentType<{ size?: number; color?: string; className?: string }>;
  question: string;
  answer: string;
}

const FAQ_DATA: FaqItem[] = [
  {
    id: '1rm-progressive-overload',
    category: 'workouts',
    categoryLabel: 'Workouts & 1RM',
    icon: Dumbbell,
    question: 'How does GymFlow calculate my estimated 1RM and progressive overload?',
    answer:
      'GymFlow implements validated Brzycki and Epley algorithms dynamically calibrated to your logged weights, reps, and RPE (Rate of Perceived Exertion). After every completed set, GymFlow computes your peak theoretical 1RM, cumulative volume load (sets × reps × load), and recommends exact progressive overload targets for your next session to ensure continuous mechanical tension.',
  },
  {
    id: 'offline-architecture',
    category: 'offline',
    categoryLabel: 'Offline Architecture',
    icon: WifiOff,
    question: 'Can I use GymFlow completely offline in a basement or underground gym?',
    answer:
      'Yes, 100%. GymFlow is built with a local-first SQLite architecture. All workout logging, rest timers, 1RM calculations, and all 300+ animated biomechanical exercise demonstrations run locally on your device with zero internet connection required. When connectivity resumes, your data synchronizes quietly in the background.',
  },
  {
    id: 'ai-food-scanner-accuracy',
    category: 'nutrition',
    categoryLabel: 'AI Food Scanner',
    icon: Scan,
    question: 'How does the AI Food Scanner accurately estimate portion sizes and macros?',
    answer:
      "GymFlow's neural vision model performs multi-class semantic segmentation across your plate, identifying individual food items (e.g. grilled salmon, quinoa, avocado) and estimating volumetric portion density from container geometry. It cross-references validated nutritional databases (such as OpenFoodFacts and USDA) to compute accurate calories, protein, carbs, and fats in under two seconds.",
  },
  {
    id: 'ai-coach-personalization',
    category: 'ai',
    categoryLabel: 'Biometric AI Coach',
    icon: Activity,
    question: 'How does the AI Coach differ from a standard chatbot like ChatGPT?',
    answer:
      "Unlike generic chatbots that recite templated workouts without personal context, GymFlow's AI Coach is directly tethered to your biological training metrics. It reads your real-time recovery scores, cumulative volume loads per muscle group, 1RM velocity curves, and daily macro compliance to deliver clinical, science-backed guidance with zero fluff.",
  },
  {
    id: 'sfr-rating-explanation',
    category: 'workouts',
    categoryLabel: 'Workouts & 1RM',
    icon: Dumbbell,
    question: 'What is the Stimulus-to-Fatigue Ratio (SFR) and how does GymFlow use it?',
    answer:
      'The Stimulus-to-Fatigue Ratio (SFR) measures how much muscular hypertrophic stimulus an exercise generates relative to systemic joint and central nervous system fatigue. High-SFR movements (like chest-supported T-bar rows or incline dumbbell presses) maximize muscle protein synthesis with minimal axial spinal fatigue. GymFlow rates every exercise with an objective SFR score so you can construct splits that prevent overtraining.',
  },
  {
    id: 'privacy-data-security',
    category: 'pricing',
    categoryLabel: 'Privacy & Security',
    icon: ShieldCheck,
    question: 'Where is my personal health and workout data stored?',
    answer:
      'Your training logs, body measurements, and nutrition history belong exclusively to you. All sensitive data is stored locally in an encrypted SQLite database on your device. We do not sell your biometric information to advertisers or third parties, and you can export your complete history to CSV or JSON at any time.',
  },
  {
    id: 'free-architecture',
    category: 'pricing',
    categoryLabel: 'Access & Free Use',
    icon: ShieldCheck,
    question: 'Is GymFlow free to use, or are there hidden paywalls?',
    answer:
      'GymFlow is completely free for lifters. Core workout logging, rest timers, 1RM tracking, neural food scanning, biological AI Coach insights, and the full 300+ animated exercise library are accessible with zero paywalls, subscriptions, or ad clutter.',
  },
];

export const FaqSection: React.FC = () => {
  const { isEditorMode } = useCms();
  const [openIds, setOpenIds] = useState<Set<string>>(() =>
    isEditorMode ? new Set([FAQ_DATA[0].id]) : new Set()
  );

  const toggleAccordion = (id: string) => {
    setOpenIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  return (
    <section id="faq" data-cms-section="faq" className="faq-section">
      <div className="faq-container">
        {/* ─── Section Header ─────────────────────────────────────── */}
        <div className="faq-header">
          <EditableText
            id="faq.title"
            label="FAQ Heading"
            section="faq"
            as="h2"
            className="faq-title"
            defaultText="Frequently Asked Questions"
          />

          <EditableText
            id="faq.desc"
            label="FAQ Subtitle"
            section="faq"
            as="p"
            className="faq-desc"
            defaultText="Answers to common questions about progressive overload algorithms, 100% offline architecture, neural food vision, and biological AI hypertrophy coaching."
          />
        </div>

        {/* ─── Accordion List ─────────────────────────────────────── */}
        <div className="faq-accordion-list">
          {FAQ_DATA.map((faq, idx) => {
            const isOpen = openIds.has(faq.id);
            const Icon = faq.icon;

            return (
              <div
                key={faq.id}
                className={`faq-item ${isOpen ? 'open' : ''} cursor-target`}
                data-cursor-label={isOpen ? 'Collapse' : 'Expand'}
                onClick={() => toggleAccordion(faq.id)}
              >
                {/* Accordion Trigger Header */}
                <button
                  type="button"
                  className="faq-trigger"
                  aria-expanded={isOpen}
                  aria-controls={`faq-answer-${faq.id}`}
                >
                  <div className="faq-trigger-left">
                    <div className="faq-icon-box">
                      <Icon size={16} color="#ffffff" />
                    </div>
                    <EditableText
                      id={`faq.item.${faq.id}.q`}
                      label={`FAQ ${idx + 1} Question`}
                      section="faq"
                      as="span"
                      className="faq-question-text"
                      defaultText={faq.question}
                    />
                  </div>

                  <div className={`faq-chevron-wrap ${isOpen ? 'rotated' : ''}`}>
                    <ChevronDown size={18} color="#a1a1aa" />
                  </div>
                </button>

                {/* Smooth Height-Animated Answer Wrapper */}
                <div
                  id={`faq-answer-${faq.id}`}
                  className="faq-content-grid"
                  aria-hidden={!isOpen}
                >
                  <div className="faq-content-inner">
                    <EditableText
                      id={`faq.item.${faq.id}.a`}
                      label={`FAQ ${idx + 1} Answer`}
                      section="faq"
                      as="p"
                      className="faq-answer-text"
                      defaultText={faq.answer}
                    />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
};
