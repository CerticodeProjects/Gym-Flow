import React, { useState, useEffect, useRef } from 'react';
import {
  Sparkles,
  Dumbbell,
  Target,
  Flame,
  Mic,
  ArrowUp,
  ChevronLeft,
  Menu,
  Activity,
  Volume2,
  ShieldCheck,
  Wifi,
  Battery,
} from './ui/icons';
import { PrismBackground } from './PrismBackground';
import { EditableText } from '../cms/EditableText';
import './AiCoachSection.css';

interface SuggestedQuestion {
  id: string;
  title: string;
  icon: React.ElementType;
  query: string;
  response: string;
  followUpQuery: string;
  followUpResponse: string;
}

const SUGGESTED_QUESTIONS: SuggestedQuestion[] = [
  {
    id: 'split',
    title: 'Build a 4-day muscle workout split',
    icon: Dumbbell,
    query: 'Build a 4-day muscle workout split for hypertrophy',
    response:
      'Here is your periodized 4-Day Hypertrophy Split:\n\n' +
      '• Day 1: Upper Strength (Incline DB Bench, Pendlay Rows)\n' +
      '• Day 2: Lower Power (Back Squats, Bulgarian Split Squats)\n' +
      '• Day 3: Rest & Hydration (Recovery Score: 94%)\n' +
      '• Day 4: Upper Hypertrophy (Cable Flyes, Lateral Raises, Arms)\n' +
      '• Day 5: Posterior Chain (RDLs, Leg Curls, Calves)\n\n' +
      'Volume load and 1RM thresholds automatically calibrated to your logged recovery metrics.',
    followUpQuery: 'Can we swap Bulgarian Split Squats for Leg Press?',
    followUpResponse:
      'Done! Leg Press at 45° with feet placed shoulder-width replicates quad overload while reducing lumbar spinal shear.\n\n' +
      'Target: **3 sets × 10–12 reps (RPE 8.5)**. Routine updated in your schedule!',
  },
  {
    id: 'protein',
    title: 'How much protein do I need today?',
    icon: Sparkles,
    query: 'How much protein do I need today for hypertrophy?',
    response:
      'Based on your current weight (82kg) and athletic goal, your target is **164g–180g protein** (2.0–2.2g/kg).\n\n' +
      'You have logged **112g** so far across 3 meals. Need ~52g to hit your optimal muscle protein synthesis threshold today.',
    followUpQuery: 'What high-protein snack can give me that 52g?',
    followUpResponse:
      'Try 250g 0% Greek yogurt (25g) mixed with 1 scoop whey isolate (27g) and berries.\n\n' +
      'Total: **52g protein, 280 kcal, 4g fat**. Perfect post-workout recovery bowl.',
  },
  {
    id: 'squat',
    title: 'How can I improve my squat depth?',
    icon: Target,
    query: 'How can I improve my squat depth without hip pinch?',
    response:
      'Three evidence-based cues for hip mobility & depth:\n\n' +
      '1. **Elevate Heels 0.5–1 inch**: Reduces ankle dorsiflexion demand immediately.\n' +
      '2. **Toe Angle 25–30° Outward**: Opens acetabular space, eliminating anterior hip pinch.\n' +
      '3. **Pause Squats (3s in hole)**: Builds motor control at parallel with 65% 1RM.',
    followUpQuery: 'Should I wear weightlifting shoes or squat flat?',
    followUpResponse:
      'For deep Olympic squats with tight calves, **elevated heel weightlifting shoes** provide stable knee flexion.\n\n' +
      'Flat soles (like barefoot or Vans) are optimal if you favor low-bar hip hinge squats.',
  },
  {
    id: 'meals',
    title: 'Healthy pre-workout snack ideas',
    icon: Flame,
    query: 'What is an optimal pre-workout meal 45m before lifting?',
    response:
      'Optimal 45-minute pre-workout fuel (fast-digesting carbs + lean protein, minimal fat):\n\n' +
      '• 1 large banana + 25g whey isolate with water (42g carbs, 24g protein)\n' +
      '• 2 slices white sourdough with 1 tbsp raw honey\n' +
      '• 500ml water + 300mg sodium for cellular pump hydration.',
    followUpQuery: 'How much caffeine should I take before lifting?',
    followUpResponse:
      'Evidence recommends **3–6mg/kg bodyweight** taken 45 minutes prior.\n\n' +
      'For 82kg, that is **250mg–300mg caffeine** (~2 double espressos or 1 scoop). Avoid taking within 6 hours of sleep.',
  },
];

type AnimPhase =
  | 'typing_1'
  | 'q1_sent'
  | 'thinking_1'
  | 'streaming_1'
  | 'reading_1'
  | 'typing_2'
  | 'q2_sent'
  | 'thinking_2'
  | 'streaming_2'
  | 'reading_2'
  | 'fading_reset';

export const AiCoachSection: React.FC = () => {
  const [questionIndex, setQuestionIndex] = useState(0);
  const [phase, setPhase] = useState<AnimPhase>('typing_1');
  const [typedInput, setTypedInput] = useState('');
  const [streamedText1, setStreamedText1] = useState('');
  const [streamedText2, setStreamedText2] = useState('');
  const [isPaused, setIsPaused] = useState(false);

  const currentQ = SUGGESTED_QUESTIONS[questionIndex];
  const chatFeedRef = useRef<HTMLDivElement>(null);
  const pauseRef = useRef(isPaused);
  pauseRef.current = isPaused;

  // Auto-scroll chat feed to bottom smoothly when content updates
  useEffect(() => {
    if (chatFeedRef.current) {
      if (phase === 'typing_1' || phase === 'fading_reset') {
        chatFeedRef.current.scrollTo({
          top: 0,
          behavior: 'smooth',
        });
      } else {
        chatFeedRef.current.scrollTo({
          top: chatFeedRef.current.scrollHeight,
          behavior: 'smooth',
        });
      }
    }
  }, [phase, typedInput, streamedText1, streamedText2]);

  // Self-prompting animation loop:
  // Ask Question 1 -> Answer Question 1 -> Ask Question 2 -> Answer Question 2 -> Read & Loop
  useEffect(() => {
    let timeoutId: ReturnType<typeof setTimeout>;
    let intervalId: ReturnType<typeof setInterval>;

    // Non-blocking timer helper: resumes automatically without deadlocking when unhovered
    const scheduleNext = (nextPhase: AnimPhase, delayMs: number) => {
      timeoutId = setTimeout(function advance() {
        if (pauseRef.current) {
          timeoutId = setTimeout(advance, 150);
        } else {
          setPhase(nextPhase);
        }
      }, delayMs);
    };

    if (phase === 'typing_1') {
      // Clear buffers for fresh conversation
      setStreamedText1('');
      setStreamedText2('');
      setTypedInput('');

      // Type Question 1 in the bottom input bar
      const qText = currentQ.query;
      let charIdx = 0;
      intervalId = setInterval(() => {
        if (pauseRef.current) return;
        charIdx++;
        setTypedInput(qText.slice(0, charIdx));
        if (charIdx >= qText.length) {
          clearInterval(intervalId);
          scheduleNext('q1_sent', 400);
        }
      }, 26);
    } else if (phase === 'q1_sent') {
      // Send Question 1 into the chat feed
      setTypedInput('');
      scheduleNext('thinking_1', 350);
    } else if (phase === 'thinking_1') {
      // AI Coach thinking bubble
      scheduleNext('streaming_1', 800);
    } else if (phase === 'streaming_1') {
      // Stream Answer 1 into chat
      const fullResponse = currentQ.response;
      let charIdx = 0;
      const step = 6;
      intervalId = setInterval(() => {
        if (pauseRef.current) return;
        charIdx += step;
        setStreamedText1(fullResponse.slice(0, charIdx));
        if (charIdx >= fullResponse.length) {
          clearInterval(intervalId);
          setStreamedText1(fullResponse);
          scheduleNext('reading_1', 250);
        }
      }, 20);
    } else if (phase === 'reading_1') {
      // Pause to let user read Answer 1 (speaking indicator waves)
      scheduleNext('typing_2', 2400);
    } else if (phase === 'typing_2') {
      // Type Question 2 (follow-up query) in the bottom input bar
      const followUpText = currentQ.followUpQuery;
      let charIdx = 0;
      setTypedInput('');
      intervalId = setInterval(() => {
        if (pauseRef.current) return;
        charIdx++;
        setTypedInput(followUpText.slice(0, charIdx));
        if (charIdx >= followUpText.length) {
          clearInterval(intervalId);
          scheduleNext('q2_sent', 400);
        }
      }, 28);
    } else if (phase === 'q2_sent') {
      // Send Question 2 into the chat feed
      setTypedInput('');
      scheduleNext('thinking_2', 350);
    } else if (phase === 'thinking_2') {
      // AI Coach thinking bubble for Question 2
      scheduleNext('streaming_2', 800);
    } else if (phase === 'streaming_2') {
      // Stream Answer 2 into chat
      const fullFollowUp = currentQ.followUpResponse;
      let charIdx = 0;
      const step = 6;
      intervalId = setInterval(() => {
        if (pauseRef.current) return;
        charIdx += step;
        setStreamedText2(fullFollowUp.slice(0, charIdx));
        if (charIdx >= fullFollowUp.length) {
          clearInterval(intervalId);
          setStreamedText2(fullFollowUp);
          scheduleNext('reading_2', 250);
        }
      }, 20);
    } else if (phase === 'reading_2') {
      // Both questions and answers complete; pause for comfortable reading
      scheduleNext('fading_reset', 4500);
    } else if (phase === 'fading_reset') {
      // Smooth fade transition, advance to next question topic, and loop
      timeoutId = setTimeout(() => {
        setQuestionIndex((prev) => (prev + 1) % SUGGESTED_QUESTIONS.length);
        setTypedInput('');
        setStreamedText1('');
        setStreamedText2('');
        setPhase('typing_1');
      }, 450);
    }

    return () => {
      clearTimeout(timeoutId);
      clearInterval(intervalId);
    };
  }, [phase, questionIndex, currentQ]);

  const renderFormattedText = (text: string) => {
    return text.split('\n\n').map((para, i) => (
      <p key={i}>
        {para.split('\n').map((line, j) => {
          const parts = line.split(/(\*\*.*?\*\*)/g);
          return (
            <React.Fragment key={j}>
              {parts.map((p, k) =>
                p.startsWith('**') && p.endsWith('**') ? (
                  <strong key={k}>{p.slice(2, -2)}</strong>
                ) : (
                  p
                )
              )}
              {j < para.split('\n').length - 1 && <br />}
            </React.Fragment>
          );
        })}
      </p>
    ));
  };

  const showTurn1User = phase !== 'typing_1';
  const showTurn1Thinking = phase === 'thinking_1';
  const showTurn1Ai =
    phase !== 'typing_1' &&
    phase !== 'q1_sent' &&
    phase !== 'thinking_1';

  const showTurn2User =
    phase === 'q2_sent' ||
    phase === 'thinking_2' ||
    phase === 'streaming_2' ||
    phase === 'reading_2' ||
    phase === 'fading_reset';
  const showTurn2Thinking = phase === 'thinking_2';
  const showTurn2Ai =
    phase === 'streaming_2' ||
    phase === 'reading_2' ||
    phase === 'fading_reset';

  const isSendActive = (phase === 'typing_1' || phase === 'typing_2') && typedInput.length > 0;
  const isSending = phase === 'q1_sent' || phase === 'q2_sent';

  return (
    <section id="ai-coach" data-cms-section="ai-coach" className="ai-coach-section">
      <div className="ai-coach-radial-glow" />

      <div className="ai-coach-container">
        <div className="ai-coach-grid">
          {/* ─── Left Column: iPhone Mockup ────────────────────────────── */}
          <div
            className="ai-coach-mockup-col"
            onMouseEnter={() => setIsPaused(true)}
            onMouseLeave={() => setIsPaused(false)}
          >
            <div className="iphone-glow-backdrop" />

            <div className="iphone-frame">
              <div className="iphone-screen">
                {/* Luminous Animated 3D Prism Background from Mobile App */}
                <PrismBackground
                  height={3.5}
                  baseWidth={5.5}
                  animationType="rotate"
                  glow={1}
                  noise={0.3}
                  transparent={true}
                  scale={1.0}
                  offset={{ x: 0, y: -240 }}
                  hueShift={0}
                  colorFrequency={1}
                  bloom={1}
                  timeScale={0.5}
                  suspendWhenOffscreen={true}
                />

                {/* Status Bar with Dynamic Island */}
                <div className="iphone-status-bar">
                  <span>9:41</span>
                  <div className="iphone-dynamic-island">
                    <span className="dynamic-island-cam" />
                    <span className="dynamic-island-sensor" />
                  </div>
                  <div className="iphone-status-icons">
                    <Wifi size={12} strokeWidth={2.4} />
                    <Battery size={13} strokeWidth={2.4} />
                  </div>
                </div>

                {/* Mobile App Screen Header */}
                <div className="screen-header">
                  <button type="button" className="screen-nav-btn" aria-label="Go back">
                    <ChevronLeft size={22} strokeWidth={2.4} />
                  </button>
                  <div className="screen-header-title">
                    <span>AI Coach</span>
                  </div>
                  <button type="button" className="screen-nav-btn" aria-label="Open menu">
                    <Menu size={20} strokeWidth={2} />
                  </button>
                </div>

                {/* Chat Feed */}
                <div
                  className={`screen-chat-feed ${phase === 'fading_reset' ? 'fading' : ''}`}
                  ref={chatFeedRef}
                >
                  {/* ─── Turn 1: User Question 1 ───────────── */}
                  {showTurn1User && (
                    <div className="mockup-msg user">
                      <div className="mockup-bubble user">
                        {currentQ.query}
                        <div className="mockup-bubble-time">9:41 AM</div>
                      </div>
                    </div>
                  )}

                  {/* Turn 1: Agent Thinking Bubble */}
                  {showTurn1Thinking && (
                    <div className="mockup-msg bot">
                      <div className="mockup-waving-bubble">
                        <span className="mockup-wave-dot" />
                        <span className="mockup-wave-dot" />
                        <span className="mockup-wave-dot" />
                      </div>
                    </div>
                  )}

                  {/* Turn 1: AI Coach Response Bubble */}
                  {showTurn1Ai && (
                    <div className="mockup-msg bot">
                      <div className="mockup-bubble bot">
                        {renderFormattedText(streamedText1)}

                        {/* Mobile Speaking Wave Indicator on Turn 1 */}
                        {phase === 'reading_1' && (
                          <div className="mockup-speaking-pill">
                            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                              <div className="mockup-speaking-bars">
                                <span className="mockup-bar" />
                                <span className="mockup-bar" />
                                <span className="mockup-bar" />
                                <span className="mockup-bar" />
                              </div>
                              <span>AI Coach is speaking…</span>
                            </div>
                            <span className="mockup-speaking-stop">Stop</span>
                          </div>
                        )}

                        <div className="mockup-bubble-time">9:41 AM · Verified Science</div>
                      </div>
                    </div>
                  )}

                  {/* ─── Turn 2: User Follow-up Prompt from Typing Bar ─ */}
                  {showTurn2User && (
                    <div className="mockup-msg user">
                      <div className="mockup-bubble user">
                        {currentQ.followUpQuery}
                        <div className="mockup-bubble-time">9:42 AM</div>
                      </div>
                    </div>
                  )}

                  {/* Turn 2: Agent Thinking Bubble */}
                  {showTurn2Thinking && (
                    <div className="mockup-msg bot">
                      <div className="mockup-waving-bubble">
                        <span className="mockup-wave-dot" />
                        <span className="mockup-wave-dot" />
                        <span className="mockup-wave-dot" />
                      </div>
                    </div>
                  )}

                  {/* Turn 2: AI Coach Follow-up Response Bubble */}
                  {showTurn2Ai && (
                    <div className="mockup-msg bot">
                      <div className="mockup-bubble bot">
                        {renderFormattedText(streamedText2)}

                        {/* Mobile Speaking Wave Indicator on Turn 2 */}
                        {phase === 'reading_2' && (
                          <div className="mockup-speaking-pill">
                            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                              <div className="mockup-speaking-bars">
                                <span className="mockup-bar" />
                                <span className="mockup-bar" />
                                <span className="mockup-bar" />
                                <span className="mockup-bar" />
                              </div>
                              <span>AI Coach is speaking…</span>
                            </div>
                            <span className="mockup-speaking-stop">Stop</span>
                          </div>
                        )}

                        <div className="mockup-bubble-time">9:42 AM · Verified Science</div>
                      </div>
                    </div>
                  )}
                </div>

                {/* Floating Bottom Input Bar */}
                <div className="screen-floating-bar-wrap">
                  <div className="screen-floating-bar">
                    <button type="button" className="screen-mic-btn" title="Voice Logger">
                      <Mic size={16} strokeWidth={2} />
                    </button>

                    <div className="screen-input-placeholder">
                      {(phase === 'typing_1' || phase === 'typing_2') && typedInput ? (
                        <span className="screen-input-active-text">
                          {typedInput}
                          <span className="mockup-cursor" />
                        </span>
                      ) : (
                        <span>Ask GymFlow AI…</span>
                      )}
                    </div>

                    <div
                      className={`screen-send-btn ${isSendActive ? 'active' : ''} ${
                        isSending ? 'sending' : ''
                      }`}
                    >
                      <ArrowUp size={15} strokeWidth={2.4} />
                    </div>
                  </div>
                </div>

                {/* iPhone Home Indicator Line */}
                <div className="iphone-home-indicator" />
              </div>
            </div>
          </div>

          {/* ─── Right Column: Information & Feature Content ─────────── */}
          <div className="ai-coach-info-col">
            <EditableText
              id="aiCoach.title"
              label="AI Coach Heading"
              section="ai-coach"
              as="h2"
              className="ai-coach-title"
              defaultText="An Artificial Intelligence Coach that knows everything"
            />

            <EditableText
              id="aiCoach.desc"
              label="AI Coach Description"
              section="ai-coach"
              as="p"
              className="ai-coach-desc"
              defaultText="Unlike generic LLMs that guess workout plans, GymFlow AI Coach is directly tethered to your biological training data. It reads your real-time recovery readiness, volume loads per muscle group, 1RM progression curves, and daily macro intake to deliver clinical, zero-fluff gym coaching."
            />

            <div className="ai-coach-features-list">
              {/* Feature 1 */}
              <div className="ai-coach-feature-item">
                <div className="ai-coach-feature-icon-box">
                  <Activity size={18} />
                </div>
                <div className="ai-coach-feature-text">
                  <EditableText
                    id="aiCoach.feat1.title"
                    label="AI Coach Feature 1 Title"
                    section="ai-coach"
                    as="span"
                    className="ai-coach-feature-heading"
                    defaultText="Live Biometric & Recovery Calibration"
                  />
                  <EditableText
                    id="aiCoach.feat1.desc"
                    label="AI Coach Feature 1 Detail"
                    section="ai-coach"
                    as="span"
                    className="ai-coach-feature-detail"
                    defaultText="Deltoid, chest, and spinal erector fatigue scores update automatically based on your logged sets, preventing overtraining before it happens."
                  />
                </div>
              </div>

              {/* Feature 2 */}
              <div className="ai-coach-feature-item">
                <div className="ai-coach-feature-icon-box">
                  <Volume2 size={18} />
                </div>
                <div className="ai-coach-feature-text">
                  <EditableText
                    id="aiCoach.feat2.title"
                    label="AI Coach Feature 2 Title"
                    section="ai-coach"
                    as="span"
                    className="ai-coach-feature-heading"
                    defaultText="Hands-Free Voice Coaching Between Sets"
                  />
                  <EditableText
                    id="aiCoach.feat2.desc"
                    label="AI Coach Feature 2 Detail"
                    section="ai-coach"
                    as="span"
                    className="ai-coach-feature-detail"
                    defaultText="Speak your completed weights and reps directly into your AirPods. GymFlow logs your performance and starts your rest timer without you touching your phone."
                  />
                </div>
              </div>

              {/* Feature 3 */}
              <div className="ai-coach-feature-item">
                <div className="ai-coach-feature-icon-box">
                  <Dumbbell size={18} />
                </div>
                <div className="ai-coach-feature-text">
                  <EditableText
                    id="aiCoach.feat3.title"
                    label="AI Coach Feature 3 Title"
                    section="ai-coach"
                    as="span"
                    className="ai-coach-feature-heading"
                    defaultText="Dynamic Hypertrophy Split Synthesis"
                  />
                  <EditableText
                    id="aiCoach.feat3.desc"
                    label="AI Coach Feature 3 Detail"
                    section="ai-coach"
                    as="span"
                    className="ai-coach-feature-detail"
                    defaultText="Build periodized 4-day, Push/Pull/Legs, or Arnold splits with target RPEs and automatic 1RM progressive overload targets."
                  />
                </div>
              </div>

              {/* Feature 4 */}
              <div className="ai-coach-feature-item">
                <div className="ai-coach-feature-icon-box">
                  <ShieldCheck size={18} />
                </div>
                <div className="ai-coach-feature-text">
                  <EditableText
                    id="aiCoach.feat4.title"
                    label="AI Coach Feature 4 Title"
                    section="ai-coach"
                    as="span"
                    className="ai-coach-feature-heading"
                    defaultText="100% Offline-First Architecture"
                  />
                  <EditableText
                    id="aiCoach.feat4.desc"
                    label="AI Coach Feature 4 Detail"
                    section="ai-coach"
                    as="span"
                    className="ai-coach-feature-detail"
                    defaultText="Powered by local SQLite storage. Ask questions and log sets seamlessly inside underground gym basements with zero internet latency."
                  />
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

export default AiCoachSection;
