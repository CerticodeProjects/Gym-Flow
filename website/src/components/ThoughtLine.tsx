'use client';

import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'motion/react';
import { HugeiconsIcon } from '@hugeicons/react';
import { SparklesIcon, Tick02Icon } from '@hugeicons/core-free-icons';
import './ThoughtLine.css';

export interface WorkoutRoutinePlan {
  id: string;
  title: string;
  split: string;
  duration: string;
  exercises: number;
  steps: string[];
}

const DEFAULT_ROUTINES: WorkoutRoutinePlan[] = [
  {
    id: 'push',
    title: 'Push routine ready',
    split: 'Push Split',
    duration: '45m',
    exercises: 5,
    steps: [
      'Checking recovery (Chest 94%, Delts 88%)',
      'Calibrating 45m volume threshold',
      'Assembling 5 hypertrophy movements',
    ],
  },
  {
    id: 'pull',
    title: 'Pull routine ready',
    split: 'Pull Split',
    duration: '50m',
    exercises: 6,
    steps: [
      'Checking recovery (Back 91%, Biceps 86%)',
      'Calibrating 50m volume threshold',
      'Assembling 6 hypertrophy movements',
    ],
  },
  {
    id: 'legs',
    title: 'Legs routine ready',
    split: 'Legs Split',
    duration: '45m',
    exercises: 5,
    steps: [
      'Checking recovery (Quads 93%, Hamstrings 85%)',
      'Calibrating 45m volume threshold',
      'Assembling 5 hypertrophy movements',
    ],
  },
];

type GeneratorPhase = 'thinking' | 'merging' | 'completed';

export interface ThoughtLineProps {
  routines?: WorkoutRoutinePlan[];
  className?: string;
  style?: React.CSSProperties;
  onSettle?: (routine: WorkoutRoutinePlan) => void;
}

export default function ThoughtLine({
  routines = DEFAULT_ROUTINES,
  className = '',
  style,
  onSettle,
}: ThoughtLineProps) {
  const reduce = useReducedMotion();
  const [routineIndex, setRoutineIndex] = useState(0);
  const [phase, setPhase] = useState<GeneratorPhase>('thinking');
  const [completedSteps, setCompletedSteps] = useState<number>(0);
  const [activeStepIndex, setActiveStepIndex] = useState<number>(0);
  const [elapsedDs, setElapsedDs] = useState<number>(0);
  const [isPaused, setIsPaused] = useState(false);

  const pauseRef = useRef(isPaused);
  pauseRef.current = isPaused;

  const currentRoutine = routines[routineIndex] ?? routines[0]!;

  // Continuous loop state engine without dead air
  useEffect(() => {
    if (reduce) {
      setPhase('completed');
      return;
    }

    setPhase('thinking');
    setCompletedSteps(0);
    setActiveStepIndex(0);
    setElapsedDs(0);

    const startTime = performance.now();
    const interval = setInterval(() => {
      if (pauseRef.current) return;

      const currentDs = Math.floor((performance.now() - startTime) / 100);
      setElapsedDs(currentDs);

      // Sequence of step execution:
      // 0.0s - 1.1s: Step 0 active
      // 1.1s: Step 0 checked, Step 1 active
      // 2.3s: Step 1 checked, Step 2 active
      // 3.5s: Step 2 checked, all 3 complete
      // 3.7s: Merge begins
      // 4.1s: Completed announcement displayed
      // 6.3s: Next routine cycle starts
      if (currentDs < 11) {
        setCompletedSteps(0);
        setActiveStepIndex(0);
      } else if (currentDs < 23) {
        setCompletedSteps(1);
        setActiveStepIndex(1);
      } else if (currentDs < 35) {
        setCompletedSteps(2);
        setActiveStepIndex(2);
      } else if (currentDs < 37) {
        setCompletedSteps(3);
        setActiveStepIndex(-1);
      } else if (currentDs < 41) {
        // Merge phase: accordion collapses smoothly into header
        setPhase('merging');
      } else if (currentDs < 64) {
        // Completed phase: displays "Workout generation completed"
        setPhase('completed');
      } else {
        // Immediately start next routine cycle - zero dead air
        clearInterval(interval);
        setRoutineIndex((prev) => (prev + 1) % routines.length);
        onSettle?.(currentRoutine);
      }
    }, 100);

    return () => clearInterval(interval);
  }, [routineIndex, routines, reduce, onSettle, currentRoutine]);

  const timerText = `${(Math.min(elapsedDs, 36) / 10).toFixed(1)}s`;

  return (
    <div
      className={`thought-line ${className}`}
      style={style}
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      data-phase={phase}
    >
      {/* Unified Header Row */}
      <div className="thought-header-row">
        <div className="thought-header-left">
          {/* Animated Glyph / Check Badge */}
          <div className="thought-glyph-container">
            <AnimatePresence mode="wait">
              {phase === 'completed' ? (
                <motion.div
                  key="glyph-check"
                  initial={{ scale: 0.3, rotate: -25, opacity: 0 }}
                  animate={{ scale: 1, rotate: 0, opacity: 1 }}
                  exit={{ scale: 0.3, opacity: 0 }}
                  transition={{ duration: 0.35, ease: [0.175, 0.885, 0.32, 1.275] }}
                  className="thought-complete-badge"
                  aria-hidden="true"
                >
                  <HugeiconsIcon icon={Tick02Icon} size={11} strokeWidth={3} />
                </motion.div>
              ) : (
                <motion.span
                  key="glyph-sparkle"
                  initial={{ scale: 0.8, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  exit={{ scale: 0.8, opacity: 0 }}
                  transition={{ duration: 0.2 }}
                  className="thought-line__glyph"
                  aria-hidden="true"
                >
                  <HugeiconsIcon icon={SparklesIcon} size="100%" strokeWidth={2} />
                </motion.span>
              )}
            </AnimatePresence>
          </div>

          {/* Dynamic Headline & Subtext Column */}
          <div className="thought-header-text-col">
            <AnimatePresence mode="wait">
              {phase === 'completed' ? (
                <motion.div
                  key="title-completed"
                  initial={{ opacity: 0, y: 6, filter: 'blur(2px)' }}
                  animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
                  exit={{ opacity: 0, y: -6, filter: 'blur(2px)' }}
                  transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
                  className="thought-completed-title"
                >
                  Workout generation completed
                </motion.div>
              ) : (
                <motion.div
                  key="title-thinking"
                  initial={{ opacity: 0, y: -4, filter: 'blur(2px)' }}
                  animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
                  exit={{ opacity: 0, y: 4, filter: 'blur(2px)' }}
                  transition={{ duration: 0.25 }}
                  className="thought-line__breath"
                  data-shimmer=""
                >
                  Synthesizing workout routine…
                </motion.div>
              )}
            </AnimatePresence>

            {/* Completed Subtitle / Summary Pill */}
            <AnimatePresence>
              {phase === 'completed' && (
                <motion.div
                  key={`sub-${currentRoutine.id}`}
                  initial={{ opacity: 0, height: 0, y: 3 }}
                  animate={{ opacity: 1, height: 'auto', y: 0 }}
                  exit={{ opacity: 0, height: 0, y: 3 }}
                  transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
                  className="thought-completed-subtext"
                >
                  <span>{currentRoutine.title}</span>
                  <span className="thought-completed-dot">•</span>
                  <span>
                    {currentRoutine.exercises} exercises ({currentRoutine.duration})
                  </span>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>

        {/* Tabular Timer */}
        <div className="thought-timer-wrap">
          <span
            className="thought-line__timer"
            data-done={phase === 'completed' ? '' : undefined}
          >
            {timerText}
          </span>
        </div>
      </div>

      {/* Accordion Steps Trace with Smooth Merge Animation */}
      <AnimatePresence>
        {phase === 'thinking' && (
          <motion.div
            key="trace-steps-wrap"
            initial={{ height: 'auto', opacity: 1 }}
            exit={{
              height: 0,
              opacity: 0,
              y: -8,
              transition: {
                height: { duration: 0.4, ease: [0.23, 1, 0.32, 1] },
                opacity: { duration: 0.26, ease: 'easeOut' },
                y: { duration: 0.35, ease: 'easeOut' },
              },
            }}
            className="thought-line__trace-wrap"
            style={{ overflow: 'hidden', width: '100%' }}
          >
            <div className="thought-line__steps">
              {currentRoutine.steps.map((text, i) => {
                const isDone = i < completedSteps;
                const isActive = i === activeStepIndex;
                const isPending = i > activeStepIndex;

                return (
                  <div
                    key={`${currentRoutine.id}-${i}-${text}`}
                    className="thought-line__step"
                    data-done={isDone ? '' : undefined}
                    data-active={isActive ? '' : undefined}
                    data-pending={isPending ? '' : undefined}
                  >
                    <span className="thought-line__mark" aria-hidden="true">
                      {isDone ? (
                        <span key={`check-${i}`} className="thought-line__check-animate">
                          <HugeiconsIcon icon={Tick02Icon} size="1em" strokeWidth={2.6} />
                        </span>
                      ) : isActive ? (
                        <i className="thought-line__pulse" />
                      ) : (
                        <i className="thought-line__pending" />
                      )}
                    </span>
                    <span className="thought-line__step-text">{text}</span>
                  </div>
                );
              })}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
