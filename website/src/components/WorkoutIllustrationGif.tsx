import React, { useState, useEffect, useRef } from 'react';
import { Play, Pause } from './ui/icons';

export interface WorkoutIllustrationGifProps {
  slug: string;
  name: string;
  className?: string;
  autoPlay?: boolean;
  loopIntervalMs?: number;
  size?: 'card' | 'modal';
  playMode?: 'hover' | 'inView' | 'always';
}

/**
 * Animated Workout Illustration / GIF Component
 * High-performance optimized technique demonstration player:
 * - In 'hover' mode (default for cards): Stays statically on Frame 1 with zero CPU/timer overhead.
 *   Loops smoothly only when hovered or touched.
 * - In 'inView' mode: Uses IntersectionObserver so only cards visible in the viewport animate.
 * - In 'modal' mode: Full continuous play with scrubbable frames & pause/play controls.
 * - Lazy preloads frames 2 & 3 only when needed, avoiding simultaneous network thrashing.
 */
export const WorkoutIllustrationGif: React.FC<WorkoutIllustrationGifProps> = ({
  slug,
  name,
  className = '',
  autoPlay = true,
  loopIntervalMs = 700,
  size = 'card',
  playMode = size === 'modal' ? 'always' : 'hover',
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [frameIndex, setFrameIndex] = useState<1 | 2 | 3>(1);
  const [isPlaying, setIsPlaying] = useState(autoPlay);
  const [hasError, setHasError] = useState(false);
  const [isHovered, setIsHovered] = useState(false);
  const [isInView, setIsInView] = useState(false);
  const [isPreloaded, setIsPreloaded] = useState(size === 'modal');

  // IntersectionObserver: Only observe when playMode is 'inView'
  useEffect(() => {
    if (size === 'modal' || playMode !== 'inView') {
      setIsInView(false);
      return;
    }

    const el = containerRef.current;
    if (!el) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        setIsInView(entry.isIntersecting);
      },
      { threshold: 0.15 }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [size, playMode]);

  // Determine whether animation should currently cycle
  const shouldPlay = (() => {
    if (size === 'modal') {
      return isPlaying;
    }
    if (playMode === 'always') {
      return isPlaying;
    }
    if (playMode === 'inView') {
      return isInView || isHovered;
    }
    // Default 'hover'
    return isHovered;
  })();

  // Preload frames 2 & 3 as soon as user hovers or card enters view
  useEffect(() => {
    if (shouldPlay || isHovered) {
      setIsPreloaded(true);
    }
  }, [shouldPlay, isHovered]);

  // Animation frame loop - runs ONLY when shouldPlay is true
  useEffect(() => {
    if (!shouldPlay) {
      setFrameIndex(1);
      return;
    }

    const interval = setInterval(() => {
      setFrameIndex((prev) => (prev === 3 ? 1 : ((prev + 1) as 1 | 2 | 3)));
    }, loopIntervalMs);

    return () => clearInterval(interval);
  }, [shouldPlay, loopIntervalMs]);

  const resolvedSlug = slug || 'bench-press';

  // Primary local public path, fallback to CDN
  const getFrameUrl = (idx: 1 | 2 | 3) => {
    if (hasError) {
      return `https://cdn.jsdelivr.net/npm/@bryllim/workout-guide@1.0.0/assets/${resolvedSlug}/frame-${idx}.png`;
    }
    return `/workouts/${resolvedSlug}/frame-${idx}.png`;
  };

  return (
    <div
      ref={containerRef}
      className={`workout-gif-container ${size} ${className} ${shouldPlay ? 'playing' : 'idle'}`}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      {/* Preload frames 2 & 3 only when needed (hovered, in-view, or modal) */}
      {isPreloaded && (
        <>
          <img
            src={getFrameUrl(2)}
            alt=""
            style={{ display: 'none' }}
            onError={() => setHasError(true)}
          />
          <img
            src={getFrameUrl(3)}
            alt=""
            style={{ display: 'none' }}
            onError={() => setHasError(true)}
          />
        </>
      )}

      {/* Active demonstration frame */}
      <img
        src={getFrameUrl(frameIndex)}
        alt={`${name} technique demonstration frame ${frameIndex}`}
        className="workout-gif-image"
        loading="lazy"
        onError={() => setHasError(true)}
      />

      {/* Frame Status Badge */}
      <div className={`workout-gif-badge ${shouldPlay ? 'active' : 'idle'}`}>
        {shouldPlay ? (
          <>
            <span className="gif-pulse-dot" />
            <span>Frame {frameIndex}/3</span>
          </>
        ) : (
          <>
            <Play size={9} className="gif-idle-play-icon" />
            <span>Hover to preview</span>
          </>
        )}
      </div>

      {/* Modal Detailed Player Controls */}
      {size === 'modal' && (
        <div className="workout-gif-controls">
          <button
            type="button"
            className="gif-play-btn"
            onClick={(e) => {
              e.stopPropagation();
              setIsPlaying(!isPlaying);
            }}
            title={isPlaying ? 'Pause demonstration' : 'Play demonstration'}
            aria-label={isPlaying ? 'Pause' : 'Play'}
          >
            {isPlaying ? <Pause size={12} /> : <Play size={12} />}
            <span>{isPlaying ? 'Pause' : 'Play'}</span>
          </button>

          <div className="gif-frame-selectors">
            {[1, 2, 3].map((f) => (
              <button
                key={f}
                type="button"
                className={`gif-frame-selector-dot ${frameIndex === f ? 'active' : ''}`}
                onClick={(e) => {
                  e.stopPropagation();
                  setIsPlaying(false);
                  setFrameIndex(f as 1 | 2 | 3);
                }}
                title={`Jump to frame ${f}`}
              >
                {f}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
