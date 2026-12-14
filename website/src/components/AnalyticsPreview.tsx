'use client';

import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'motion/react';

export interface AnalyticsMetric {
  id: string;
  label: string;
  value: string;
  unit: string;
  badge: string;
  axis: string[];
  pathD: string;
  areaD: string;
  dot: { x: number; y: number };
}

const ANALYTICS_METRICS: AnalyticsMetric[] = [
  {
    id: 'volume',
    label: 'Total Volume Load',
    value: '148,250',
    unit: 'kg',
    badge: '+18.4%',
    axis: ['W1', 'W2', 'W3', 'W4', 'W5', 'W6'],
    // 6-week progressive hypertrophy overload curve ending high
    pathD:
      'M 0,52 C 30,50 45,46 60,44 C 85,41 100,32 120,28 C 145,23 160,18 180,14 C 205,9 225,6 240,6',
    areaD:
      'M 0,52 C 30,50 45,46 60,44 C 85,41 100,32 120,28 C 145,23 160,18 180,14 C 205,9 225,6 240,6 L 240,64 L 0,64 Z',
    dot: { x: 240, y: 6 },
  },
  {
    id: 'calories',
    label: 'Daily Caloric Intake',
    value: '2,450',
    unit: 'kcal',
    badge: 'Target 2,600',
    axis: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
    // Weekly nutrition adherence hovering around target
    pathD:
      'M 0,34 C 30,22 45,36 60,32 C 85,26 100,16 120,20 C 145,24 160,34 180,26 C 205,18 225,22 240,20',
    areaD:
      'M 0,34 C 30,22 45,36 60,32 C 85,26 100,16 120,20 C 145,24 160,34 180,26 C 205,18 225,22 240,20 L 240,64 L 0,64 Z',
    dot: { x: 240, y: 20 },
  },
  {
    id: 'water',
    label: 'Daily Water Intake',
    value: '3.6',
    unit: 'L',
    badge: '100% Goal',
    axis: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
    // Hydration flow climbing smoothly to 3.6L peak
    pathD:
      'M 0,44 C 30,40 45,32 60,28 C 85,24 100,24 120,22 C 145,18 160,14 180,12 C 205,8 225,8 240,8',
    areaD:
      'M 0,44 C 30,40 45,32 60,28 C 85,24 100,24 120,22 C 145,18 160,14 180,12 C 205,8 225,8 240,8 L 240,64 L 0,64 Z',
    dot: { x: 240, y: 8 },
  },
  {
    id: 'active_burn',
    label: 'Active Workout Burn',
    value: '640',
    unit: 'kcal',
    badge: '+120 Avg',
    axis: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
    // Session training burn progression
    pathD:
      'M 0,50 C 30,46 45,24 60,22 C 85,20 100,38 120,32 C 145,26 160,14 180,16 C 205,18 225,12 240,12',
    areaD:
      'M 0,50 C 30,46 45,24 60,22 C 85,20 100,38 120,32 C 145,26 160,14 180,16 C 205,18 225,12 240,12 L 240,64 L 0,64 Z',
    dot: { x: 240, y: 12 },
  },
];

export const AnalyticsPreview: React.FC = () => {
  const [index, setIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const reduce = useReducedMotion();
  const pauseRef = useRef(isPaused);
  pauseRef.current = isPaused;

  useEffect(() => {
    if (reduce) return;
    const interval = setInterval(() => {
      if (!pauseRef.current) {
        setIndex((prev) => (prev + 1) % ANALYTICS_METRICS.length);
      }
    }, 3800);
    return () => clearInterval(interval);
  }, [reduce]);

  const current = ANALYTICS_METRICS[index];

  return (
    <div
      className="analytics-preview-wrap"
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
    >
      <div className="analytics-metric-header">
        <div className="analytics-metric-top-row">
          <div className="analytics-metric-label-wrap">
            <AnimatePresence mode="wait">
              <motion.span
                key={current.id + '-label'}
                initial={{ opacity: 0, y: -4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 4 }}
                transition={{ duration: 0.25 }}
                className="analytics-metric-label"
              >
                {current.label}
              </motion.span>
            </AnimatePresence>
          </div>

          <div className="analytics-pill-indicators" aria-label="Metric indicators">
            {ANALYTICS_METRICS.map((m, idx) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setIndex(idx)}
                className={`analytics-pill-dot ${idx === index ? 'active' : ''}`}
                aria-label={`Show ${m.label}`}
              />
            ))}
          </div>
        </div>

        <div className="analytics-metric-val-row">
          <div className="analytics-metric-val-slot">
            <AnimatePresence mode="wait">
              <motion.div
                key={current.id + '-val'}
                initial={{ opacity: 0, y: 7, filter: 'blur(2px)' }}
                animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
                exit={{ opacity: 0, y: -7, filter: 'blur(2px)' }}
                transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
                className="analytics-metric-value tabular-nums"
              >
                {current.value}
                <span className="analytics-metric-unit">{current.unit}</span>
              </motion.div>
            </AnimatePresence>
          </div>

          <AnimatePresence mode="wait">
            <motion.span
              key={current.id + '-badge'}
              initial={{ opacity: 0, scale: 0.92 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.92 }}
              transition={{ duration: 0.28 }}
              className="analytics-trend-badge"
            >
              {current.badge}
            </motion.span>
          </AnimatePresence>
        </div>
      </div>

      {/* SVG Chart with Smooth Morphing Paths */}
      <div className="chart-wrap">
        <svg
          viewBox="0 0 240 64"
          style={{ width: '100%', height: '54px', overflow: 'visible' }}
          preserveAspectRatio="none"
        >
          <defs>
            <linearGradient id="analyticsGradientArea" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#ffffff" stopOpacity="0.14" />
              <stop offset="80%" stopColor="#ffffff" stopOpacity="0.02" />
              <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
            </linearGradient>
          </defs>

          {/* Faint Horizontal Gridlines */}
          <line
            x1="0"
            y1="20"
            x2="240"
            y2="20"
            stroke="rgba(255, 255, 255, 0.05)"
            strokeDasharray="3 3"
          />
          <line
            x1="0"
            y1="42"
            x2="240"
            y2="42"
            stroke="rgba(255, 255, 255, 0.05)"
            strokeDasharray="3 3"
          />

          {/* Area Fill - Morphs between metrics */}
          <motion.path
            d={current.areaD}
            fill="url(#analyticsGradientArea)"
            animate={{ d: current.areaD }}
            transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
          />

          {/* Crisp Monochrome Stroke - Morphs curve */}
          <motion.path
            d={current.pathD}
            fill="none"
            stroke="#ffffff"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            animate={{ d: current.pathD }}
            transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
          />

          {/* Halo Pulse behind Endpoint Dot */}
          <motion.circle
            cx={current.dot.x}
            cy={current.dot.y}
            r="6.5"
            fill="rgba(255, 255, 255, 0.18)"
            animate={{ cx: current.dot.x, cy: current.dot.y }}
            transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
          />

          {/* Endpoint Dot */}
          <motion.circle
            cx={current.dot.x}
            cy={current.dot.y}
            r="3.5"
            fill="#ffffff"
            animate={{ cx: current.dot.x, cy: current.dot.y }}
            transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
          />
        </svg>

        {/* Dynamic Axis Labels */}
        <AnimatePresence mode="wait">
          <motion.div
            key={current.id + '-axis'}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25 }}
            className="chart-axis-labels tabular-nums"
          >
            {current.axis.map((label, idx) => (
              <span key={idx}>{label}</span>
            ))}
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
};

export default AnalyticsPreview;
