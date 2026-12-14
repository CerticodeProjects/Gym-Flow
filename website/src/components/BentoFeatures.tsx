import React, { useState, useEffect } from 'react';
import {
  Mic,
  Dumbbell,
  Flame,
  Zap,
  Check,
  Target,
  Shield,
  Layers,
  Salad,
  Droplets,
} from './ui/icons';
import { motion, AnimatePresence } from 'motion/react';
import ClickSpark from './ClickSpark';
import ThoughtLine from './ThoughtLine';
import AnalyticsPreview from './AnalyticsPreview';
import { EditableText } from '../cms/EditableText';
import './BentoFeatures.css';

interface ToolPillBadgeProps {
  label: string;
  visible: boolean;
}

const ToolPillBadge: React.FC<ToolPillBadgeProps> = ({ label, visible }) => {
  return (
    <div className={`tool-pill-badge ${visible ? 'visible' : ''}`}>
      <div className="tool-pill-viewport">
        <AnimatePresence mode="wait">
          <motion.span
            key={label}
            initial={{ opacity: 0, y: 5, filter: 'blur(2px)' }}
            animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
            exit={{ opacity: 0, y: -5, filter: 'blur(2px)' }}
            transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
            className="tool-pill-text"
          >
            {label}
          </motion.span>
        </AnimatePresence>
      </div>
    </div>
  );
};

export const BentoFeatures: React.FC = () => {
  const [activeToolIndex, setActiveToolIndex] = useState(0); // Voice Coach as initial active
  const [hoveredToolIndex, setHoveredToolIndex] = useState<number | null>(null);

  const currentTargetIndex =
    hoveredToolIndex !== null ? hoveredToolIndex : activeToolIndex;

  const [selectedSplit, setSelectedSplit] = useState(2); // Arnold Split selected by default
  const [hoveredMuscle, setHoveredMuscle] = useState<string | null>(null);
  const [activeMuscleIndex, setActiveMuscleIndex] = useState(0); // Auto-rotates through muscle nodes

  // Auto-rotate active muscle group selection smoothly in a circle
  useEffect(() => {
    if (hoveredMuscle !== null) return;
    const interval = setInterval(() => {
      setActiveMuscleIndex((prev) => (prev + 1) % 6);
    }, 1800);
    return () => clearInterval(interval);
  }, [hoveredMuscle]);

  // Exercise items for Card 1 (no accent highlight, clean uniform aesthetic)
  const exerciseRow1 = [
    { name: 'Pec Deck' },
    { name: 'Lat Pulldown' },
    { name: 'Bench Press' },
    { name: 'Barbell Squat' },
    { name: 'Incline Dumbbell Press' },
    { name: 'Romanian Deadlift' },
  ];

  const exerciseRow2 = [
    { name: 'Bulgarian Split Squat' },
    { name: 'Dips' },
    { name: 'Pull-ups' },
    { name: 'Cable Fly' },
    { name: 'Arnold Press' },
    { name: 'Leg Extension' },
  ];

  const exerciseRow3 = [
    { name: 'Deadlift' },
    { name: 'Overhead Press' },
    { name: 'Seated Cable Row' },
    { name: 'Tricep Pushdown' },
    { name: 'Hammer Preacher Curl' },
    { name: 'Face Pulls' },
  ];

  // Tool icons for Card 2 based on GymFlow Mobile features
  const tools = [
    { icon: Mic, label: 'Voice Coach' },
    { icon: Dumbbell, label: 'Workout Routines' },
    { icon: Salad, label: 'Nutrition & Macros' },
    { icon: Droplets, label: 'Water Tracker' },
    { icon: Flame, label: 'Calorie Burn' },
  ];

  // Training splits for Card 4
  const splits = [
    'Push / Pull / Legs (PPL)',
    'Upper / Lower Strength',
    'Arnold Muscle Split',
    'Full Body 3-Day',
  ];

  // Radial muscle groups for Card 3 (realistic recovery percentages, 60deg distribution)
  const muscleNodes = [
    { id: 'chest', name: 'Chest', icon: Dumbbell, recovery: '94%', angle: 0 },
    { id: 'delts', name: 'Delts', icon: Target, recovery: '88%', angle: 60 },
    { id: 'arms', name: 'Arms', icon: Zap, recovery: '82%', angle: 120 },
    { id: 'legs', name: 'Legs', icon: Flame, recovery: '76%', angle: 180 },
    { id: 'core', name: 'Core', icon: Shield, recovery: '89%', angle: 240 },
    { id: 'back', name: 'Back', icon: Layers, recovery: '91%', angle: 300 },
  ];

  const currentMuscleNode = hoveredMuscle
    ? muscleNodes.find((m) => m.id === hoveredMuscle) || muscleNodes[activeMuscleIndex]
    : muscleNodes[activeMuscleIndex];

  const renderMarqueeRow = (
    items: typeof exerciseRow1,
    isReverse = false,
    duration = '30s'
  ) => {
    const groupClass = isReverse
      ? 'tag-marquee-group-reverse'
      : 'tag-marquee-group';
    return (
      <div className="tag-marquee-track">
        <div className={groupClass} style={{ animationDuration: duration }}>
          {items.map((item, idx) => (
            <span key={idx} className="exercise-pill">
              {item.name}
            </span>
          ))}
        </div>
        <div
          className={groupClass}
          aria-hidden="true"
          style={{ animationDuration: duration }}
        >
          {items.map((item, idx) => (
            <span key={`dup-${idx}`} className="exercise-pill">
              {item.name}
            </span>
          ))}
        </div>
      </div>
    );
  };

  return (
    <section className="bento-section" id="features" data-cms-section="features">
      <div className="bento-container">
        {/* Section Header */}
        <div className="bento-header">
          <EditableText
            id="features.title"
            label="Features Heading"
            section="features"
            as="h2"
            className="bento-header-title"
            defaultText="What's inside GymFlow"
          />
          <EditableText
            id="features.desc"
            label="Features Subtitle"
            section="features"
            as="p"
            className="bento-header-desc"
            defaultText="A focused training system with intelligent tracking, hands-free audio coaching, and automated recovery analytics."
          />
        </div>

        {/* Bento Grid */}
        <div className="bento-grid">
          {/* Row 1: 3 Bento Cards */}
          <div className="bento-row bento-row-top">
            {/* Card 1: 200+ Guided Exercises */}
            <div className="bento-card" id="exercises">
              <div className="bento-card-preview">
                <div className="tag-marquee-mask">
                  {renderMarqueeRow(exerciseRow1, false, '28s')}
                  {renderMarqueeRow(exerciseRow2, true, '32s')}
                  {renderMarqueeRow(exerciseRow3, false, '30s')}
                </div>
              </div>

              <div className="bento-card-body">
                <EditableText
                  id="features.card1.title"
                  label="Feature Card 1 Title"
                  section="features"
                  as="h3"
                  className="bento-card-title"
                  defaultText="200+ Guided Exercises"
                />
                <EditableText
                  id="features.card1.desc"
                  label="Feature Card 1 Description"
                  section="features"
                  as="p"
                  className="bento-card-desc"
                  defaultText="Form cues, target muscles, and equipment swaps for every movement. Visual guides show proper cadence and mechanics."
                />
              </div>
            </div>

            {/* Card 2: Voice & AI Coaching (Wave Undulation with Rolling Badge) */}
            <div className="bento-card">
              <div
                className="bento-card-preview"
                style={{ overflow: 'visible' }}
              >
                <ClickSpark
                  sparkColor={['#ffffff', '#a1a1aa', '#e4e4e7']}
                  sparkSize={9}
                  sparkRadius={20}
                  sparkCount={8}
                  duration={400}
                  easing="ease-out"
                >
                  <div className="tool-wave-container">
                    {/* Floating Pill Badge with smooth slide-blur transition (Only shows on hover) */}
                    <ToolPillBadge
                      label={tools[currentTargetIndex].label}
                      visible={hoveredToolIndex !== null}
                    />

                    <div className="tool-wave-row">
                      {tools.map((tool, idx) => {
                        const Icon = tool.icon;
                        const isSelected = currentTargetIndex === idx;
                        // Slower wave delay for luxurious undulation with pause
                        const waveDelay = `${idx * 0.35}s`;
                        return (
                          <div
                            key={idx}
                            className="tool-wave-item"
                            style={{ animationDelay: waveDelay }}
                          >
                            <button
                              className={`tool-icon-btn cursor-target ${isSelected ? 'active' : ''}`}
                              onClick={() => setActiveToolIndex(idx)}
                              onMouseEnter={() => setHoveredToolIndex(idx)}
                              onMouseLeave={() => setHoveredToolIndex(null)}
                              aria-label={tool.label}
                              type="button"
                            >
                              <Icon size={16} strokeWidth={1.7} />
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </ClickSpark>
              </div>

              <div className="bento-card-body">
                <EditableText
                  id="features.card2.title"
                  label="Feature Card 2 Title"
                  section="features"
                  as="h3"
                  className="bento-card-title"
                  defaultText="Voice & AI Coaching"
                />
                <EditableText
                  id="features.card2.desc"
                  label="Feature Card 2 Description"
                  section="features"
                  as="p"
                  className="bento-card-desc"
                  defaultText="Hands-free audio coaching powered by your training data. Ask for personalized workout routines, daily macro targets, hydration goals, and form cues on the fly."
                />
              </div>
            </div>

            {/* Card 3: Intelligent Muscle Splits (Stationary Hexagonal Badges + Rotating Selection Radar) */}
            <div className="bento-card">
              <div className="bento-card-preview" style={{ overflow: 'visible' }}>
                <div className="muscle-wave-container">
                  {/* Floating Pill Badge with smooth slide-blur transition in ONE fixed place (Just like Card 2) */}
                  <ToolPillBadge
                    label={`${currentMuscleNode.name} • ${currentMuscleNode.recovery}`}
                    visible={hoveredMuscle !== null}
                  />

                  <div className="muscle-radial-wrap">
                    {/* Fixed Center Square Hub */}
                    <div className="muscle-radial-center">
                      <Zap size={14} strokeWidth={1.8} />
                    </div>

                    {/* Stationary Constellation Rotor */}
                    <div className="muscle-orbit-rotor">
                      {/* Concentric Orbit Ring, Radial Spokes & Rotating Radar Sweep */}
                      <svg
                        className="muscle-radial-svg"
                        viewBox="0 0 144 144"
                        fill="none"
                      >
                        <defs>
                          <linearGradient id="radarBeamGrad" x1="0" y1="1" x2="0" y2="0">
                            <stop offset="0%" stopColor="#ffffff" stopOpacity="0" />
                            <stop offset="50%" stopColor="#ffffff" stopOpacity="0.25" />
                            <stop offset="100%" stopColor="#ffffff" stopOpacity="0.8" />
                          </linearGradient>
                        </defs>

                        {/* Rotating Radar Scanner Sweep */}
                        <g className="muscle-radar-sweep">
                          <line
                            x1="72"
                            y1="72"
                            x2="72"
                            y2="18"
                            stroke="url(#radarBeamGrad)"
                            strokeWidth="1.5"
                            strokeLinecap="round"
                          />
                        </g>

                        {/* Orbit Track Circle */}
                        <circle
                          cx="72"
                          cy="72"
                          r="54"
                          stroke="rgba(255, 255, 255, 0.08)"
                          strokeDasharray="3 3"
                          strokeWidth="1"
                        />
                        <circle
                          cx="72"
                          cy="72"
                          r="28"
                          stroke="rgba(255, 255, 255, 0.04)"
                          strokeWidth="1"
                        />

                        {/* Radial Connecting Lines that light up with the active node */}
                        {muscleNodes.map((node, idx) => {
                          const rad = ((node.angle - 90) * Math.PI) / 180;
                          const x2 = 72 + 54 * Math.cos(rad);
                          const y2 = 72 + 54 * Math.sin(rad);
                          const isActive = hoveredMuscle
                            ? hoveredMuscle === node.id
                            : activeMuscleIndex === idx;
                          return (
                            <line
                              key={node.id}
                              x1="72"
                              y1="72"
                              x2={x2}
                              y2={y2}
                              stroke={
                                isActive
                                  ? 'rgba(255, 255, 255, 0.55)'
                                  : 'rgba(255, 255, 255, 0.08)'
                              }
                              strokeWidth={isActive ? '1.5' : '1'}
                              style={{ transition: 'stroke 0.3s ease, stroke-width 0.3s ease' }}
                            />
                          );
                        })}
                      </svg>

                      {/* 6 Square Muscle Badges in Fixed Positions */}
                      {muscleNodes.map((node, idx) => {
                        const Icon = node.icon;
                        const isHovered = hoveredMuscle === node.id;
                        const isActive = hoveredMuscle
                          ? isHovered
                          : activeMuscleIndex === idx;
                        return (
                          <div
                            key={node.id}
                            className="muscle-orbit-slot"
                            style={{
                              transform: `rotate(${node.angle}deg) translateY(-54px)`,
                            }}
                          >
                            <div className="muscle-node-counter-spin">
                              <div style={{ transform: `rotate(-${node.angle}deg)` }}>
                                <button
                                  type="button"
                                  className={`muscle-node-btn cursor-target ${
                                    isActive ? 'active' : ''
                                  }`}
                                  onClick={() => {
                                    setActiveMuscleIndex(idx);
                                    setHoveredMuscle(node.id);
                                  }}
                                  onMouseEnter={() => setHoveredMuscle(node.id)}
                                  onMouseLeave={() => setHoveredMuscle(null)}
                                  aria-label={`${node.name} (${node.recovery})`}
                                >
                                  <Icon size={14} strokeWidth={1.75} />
                                  <span className="muscle-node-pct tabular-nums">
                                    {node.recovery}
                                  </span>
                                </button>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>

              <div className="bento-card-body">
                <EditableText
                  id="features.card3.title"
                  label="Feature Card 3 Title"
                  section="features"
                  as="h3"
                  className="bento-card-title"
                  defaultText="Intelligent Muscle Splits"
                />
                <EditableText
                  id="features.card3.desc"
                  label="Feature Card 3 Description"
                  section="features"
                  as="p"
                  className="bento-card-desc"
                  defaultText="Balanced muscle group routines that prevent overtraining. Recovery scores update automatically based on logged sets."
                />
              </div>
            </div>
          </div>

          {/* Row 2: 3 Bento Cards */}
          <div className="bento-row bento-row-bottom">
            {/* Card 4: Choose Your Training Style */}
            <div className="bento-card">
              <div className="bento-card-preview" style={{ padding: '8px 12px' }}>
                <div className="splits-list">
                  {splits.map((splitName, idx) => {
                    const isSelected = selectedSplit === idx;
                    return (
                      <div
                        key={idx}
                        className={`split-option-row cursor-target ${isSelected ? 'selected' : ''}`}
                        data-cursor-label="Select"
                        onClick={() => setSelectedSplit(idx)}
                      >
                        <div className="split-radio-dot" />
                        <span className="split-name">{splitName}</span>
                        {isSelected && (
                          <Check
                            size={14}
                            strokeWidth={2.2}
                            className="split-check"
                          />
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="bento-card-body">
                <EditableText
                  id="features.card4.title"
                  label="Feature Card 4 Title"
                  section="features"
                  as="h3"
                  className="bento-card-title"
                  defaultText="Choose Your Training Style"
                />
                <EditableText
                  id="features.card4.desc"
                  label="Feature Card 4 Description"
                  section="features"
                  as="p"
                  className="bento-card-desc"
                  defaultText="Switch between PPL, upper/lower, full body, and custom splits anytime. Workouts adapt to your gym equipment and schedule."
                />
              </div>
            </div>

            {/* Card 5: AI Workout Generator (ThoughtLine) */}
            <div className="bento-card">
              <div className="bento-card-preview">
                {/* Dynamic ThoughtLine Component with Step Trace, Merge & Completion Animation */}
                <ThoughtLine />
              </div>

              <div className="bento-card-body">
                <EditableText
                  id="features.card5.title"
                  label="Feature Card 5 Title"
                  section="features"
                  as="h3"
                  className="bento-card-title"
                  defaultText="AI Workout Generator"
                />
                <EditableText
                  id="features.card5.desc"
                  label="Feature Card 5 Description"
                  section="features"
                  as="p"
                  className="bento-card-desc"
                  defaultText="Enter your available time, target muscle groups, and energy level. Get an optimized workout routine built in seconds."
                />
              </div>
            </div>

            {/* Card 6: Real-time PR Analytics */}
            <div className="bento-card">
              <div className="bento-card-preview">
                <AnalyticsPreview />
              </div>

              <div className="bento-card-body">
                <EditableText
                  id="features.card6.title"
                  label="Feature Card 6 Title"
                  section="features"
                  as="h3"
                  className="bento-card-title"
                  defaultText="Real-time PR Analytics"
                />
                <EditableText
                  id="features.card6.desc"
                  label="Feature Card 6 Description"
                  section="features"
                  as="p"
                  className="bento-card-desc"
                  defaultText="Track total volume load, daily calories, and hydration across every session. Automatic 1RM estimates and progress trends show your improvement over time."
                />
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

export default BentoFeatures;
