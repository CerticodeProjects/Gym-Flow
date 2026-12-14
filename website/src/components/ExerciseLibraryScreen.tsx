import React, { useState, useMemo, useEffect, useRef } from 'react';
import {
  Search,
  ArrowLeft,
  X,
  Dumbbell,
  Check,
  Layers,
} from './ui/icons';
import { EXERCISES_DATABASE, type Exercise } from '../data/workoutDatabase';
import { WorkoutIllustrationGif } from './WorkoutIllustrationGif';
import JellyRadio from './ui/JellyRadio';
import MarketingButton from './ui/MarketingButton';
import { EditableText } from '../cms/EditableText';
import { EditableImage } from '../cms/EditableImage';
import { useCms } from '../cms/CmsContext';
import gymflowWordmark from '../assets/gymflow-wordmark-tight.png';
import './ExerciseLibraryScreen.css';

export type { Exercise };

interface ExerciseLibraryScreenProps {
  onBackToHome: () => void;
  onOpenAiCoach?: (query: string) => void;
}

export const ExerciseLibraryScreen: React.FC<ExerciseLibraryScreenProps> = ({
  onBackToHome,
  onOpenAiCoach,
}) => {
  const { isEditorMode } = useCms();
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [selectedExercise, setSelectedExercise] = useState<Exercise | null>(null);

  // Performance Optimization: Batch rendering
  const PAGE_SIZE = 24;
  const [visibleCount, setVisibleCount] = useState<number>(PAGE_SIZE);
  const sentinelRef = useRef<HTMLDivElement>(null);

  // Filter logic across all 300+ exercises from mobile @bryllim/workout-guide API
  const filteredExercises = useMemo(() => {
    return EXERCISES_DATABASE.filter((ex) => {
      // Search matches name, primaryMuscle, secondaryMuscles, or equipment
      const query = searchQuery.trim().toLowerCase();
      const matchSearch =
        !query ||
        ex.name.toLowerCase().includes(query) ||
        ex.primaryMuscle.toLowerCase().includes(query) ||
        ex.secondaryMuscles.some((m) => m.toLowerCase().includes(query)) ||
        ex.equipment.toLowerCase().includes(query);

      // Category filter
      const matchCategory = selectedCategory === 'all' || ex.category === selectedCategory;

      return matchSearch && matchCategory;
    });
  }, [searchQuery, selectedCategory]);

  // Reset pagination batch count when any filter changes
  useEffect(() => {
    setVisibleCount(PAGE_SIZE);
  }, [searchQuery, selectedCategory]);

  // Visible window of exercises for lightweight DOM footprint
  const visibleExercises = useMemo(() => {
    return filteredExercises.slice(0, visibleCount);
  }, [filteredExercises, visibleCount]);

  // Infinite scroll observer: Automatically loads next batch as user scrolls near bottom
  useEffect(() => {
    if (visibleCount >= filteredExercises.length) return;

    const sentinel = sentinelRef.current;
    if (!sentinel) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting) {
          setVisibleCount((prev) => Math.min(prev + PAGE_SIZE, filteredExercises.length));
        }
      },
      { rootMargin: '400px' }
    );

    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [visibleCount, filteredExercises.length]);

  const categories = [
    { key: 'all', label: 'All Muscles' },
    { key: 'chest', label: 'Chest' },
    { key: 'back', label: 'Back & Lats' },
    { key: 'shoulders', label: 'Shoulders' },
    { key: 'quads', label: 'Quads & Legs' },
    { key: 'hamstrings', label: 'Hamstrings & Glutes' },
    { key: 'arms', label: 'Arms (Biceps & Triceps)' },
    { key: 'core', label: 'Core / Abs' },
  ];

  const handleAskAi = (exercise: Exercise) => {
    const query = `Can you give me form cues, progressive overload tips, and optimal sets/reps for ${exercise.name}?`;
    if (onOpenAiCoach) {
      onOpenAiCoach(query);
      return;
    }
    window.dispatchEvent(
      new CustomEvent('gymflow:open-chatbot', {
        detail: { query, autoSend: true },
      })
    );
  };

  return (
    <div id="exercises-screen" data-cms-section="exercises" className="exercise-screen-root">
      {/* ─── Top Floating Header Bar ───────────────────────────────── */}
      <header className="exercise-screen-header">
        <div className="exercise-header-inner">
          <div className="exercise-header-left">
            <MarketingButton
              size="sm"
              data-cursor-label="Home"
              onClick={isEditorMode ? (e) => e.preventDefault() : onBackToHome}
            >
              <ArrowLeft size={16} />
              <EditableText
                id="exercises.backBtn"
                label="Back Button Label"
                section="exercises"
                as="span"
                defaultText="Back to Home"
                multiline={false}
              />
            </MarketingButton>

            <div className="exercise-header-divider" />

            <div
              className="exercise-brand-wrap"
              onClick={isEditorMode ? undefined : onBackToHome}
              style={{ cursor: 'pointer' }}
            >
              <EditableImage
                id="exercises.brand.logo"
                label="Exercise Header Brand Logo"
                section="exercises"
                defaultSrc={gymflowWordmark}
                alt="GymFlow"
                className="exercise-brand-logo"
              />
            </div>
          </div>
        </div>
      </header>

      {/* ─── Hero Headline & Filter Controls ───────────────────────── */}
      <main className="exercise-screen-content">
        <section className="exercise-hero-banner">
          <EditableText
            id="exercises.hero.title"
            label="Exercise Hero Title"
            section="exercises"
            as="h1"
            className="exercise-hero-title"
            defaultText="Hypertrophy Exercise Library."
          />

          <EditableText
            id="exercises.hero.desc"
            label="Exercise Hero Description"
            section="exercises"
            as="p"
            className="exercise-hero-desc"
            defaultText="Powered by the GymFlow mobile workout engine. Every movement includes animated technique demonstrations, physiological cues, hypertrophy stimulus ratings (SFR), and 1RM overload targets."
          />

          {/* Search Input below Subtext */}
          <div className="exercise-hero-search-wrap">
            <Search size={16} className="exercise-search-icon" />
            <input
              id="exercise-search-input"
              name="exercise-search"
              type="text"
              placeholder="Search exercises, muscles, barbell..."
              className="exercise-search-input"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
            {searchQuery && (
              <button
                type="button"
                className="exercise-search-clear"
                onClick={() => setSearchQuery('')}
                aria-label="Clear exercise search"
              >
                <X size={14} />
              </button>
            )}
          </div>

          {/* Muscle Group Horizontal Filter Tabs */}
          <div className="exercise-category-tabs">
            <JellyRadio
              items={categories.map((cat) => ({ value: cat.key, label: cat.label }))}
              value={selectedCategory}
              onChange={(next) => setSelectedCategory(next)}
              ariaLabel="Muscle group filters"
              cursorLabel="Select"
              chipColor="rgba(255, 255, 255, 0.04)"
              activeColor="#ffffff"
              textColor="#a1a1aa"
              activeTextColor="#000000"
              size="md"
              gap={8}
              radius={999}
              swell={0.16}
              barge={6}
              shrink={0.05}
              className="exercise-jelly-radio"
            />
          </div>
        </section>

        {/* ─── Exercise Cards Grid ───────────────────────────────────── */}
        <div className="exercise-cards-grid">
          {visibleExercises.map((ex) => (
            <div
              key={ex.id}
              className="exercise-card cursor-target"
              data-cursor-label="View Form"
              onClick={() => setSelectedExercise(ex)}
            >
              {/* Card Top Row: Category */}
              <div className="exercise-card-header">
                <span className="exercise-card-category">{ex.categoryLabel}</span>
              </div>

              {/* Looping Technique Demonstration GIF */}
              <WorkoutIllustrationGif
                slug={ex.slug}
                name={ex.name}
                size="card"
                playMode="hover"
              />

              {/* Title & Equipment */}
              <h3 className="exercise-card-name">{ex.name}</h3>

              <div className="exercise-equipment-row">
                <span className="exercise-eq-pill">{ex.equipment}</span>
                <span className="exercise-diff-pill">{ex.difficulty}</span>
              </div>
            </div>
          ))}

          {/* Infinite Scroll & Manual Load Sentinel */}
          {visibleCount < filteredExercises.length && (
            <div className="exercise-load-more-wrap" ref={sentinelRef}>
              <MarketingButton
                size="md"
                data-cursor-label="More"
                onClick={() =>
                  setVisibleCount((prev) => Math.min(prev + PAGE_SIZE, filteredExercises.length))
                }
              >
                <span>
                  Load More Exercises ({filteredExercises.length - visibleCount} remaining)
                </span>
              </MarketingButton>
            </div>
          )}

          {filteredExercises.length === 0 && (
            <div className="exercise-empty-search">
              <Dumbbell size={42} color="rgba(255, 255, 255, 0.2)" />
              <EditableText
                id="exercises.empty.title"
                label="Empty Search Title"
                section="exercises"
                as="h3"
                defaultText="No exercises matched your filters"
                multiline={false}
              />
              <EditableText
                id="exercises.empty.desc"
                label="Empty Search Description"
                section="exercises"
                as="p"
                defaultText="Try resetting the equipment or muscle group selection to view all 300+ movements."
              />
              <MarketingButton
                size="sm"
                onClick={() => {
                  setSearchQuery('');
                  setSelectedCategory('all');
                }}
              >
                <EditableText
                  id="exercises.empty.resetBtn"
                  label="Empty Search Reset Button"
                  section="exercises"
                  as="span"
                  defaultText="Reset All Filters"
                  multiline={false}
                />
              </MarketingButton>
            </div>
          )}
        </div>
      </main>

      {/* ─── Exercise Detail Modal (Apple HIG Style) ───────────────── */}
      {selectedExercise && (
        <div
          className="exercise-modal-backdrop"
          onClick={isEditorMode ? undefined : () => setSelectedExercise(null)}
        >
          <div
            className="exercise-modal-sheet"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
          >
            {/* Modal Header */}
            <div className="modal-header">
              <div className="modal-header-left">
                <h2 className="modal-title">{selectedExercise.name}</h2>
              </div>

              <button
                type="button"
                className="modal-close-btn cursor-target"
                data-cursor-label="Close"
                onClick={() => setSelectedExercise(null)}
                aria-label="Close modal"
              >
                <X size={18} />
              </button>
            </div>

            {/* Modal Scrollable Body */}
            <div className="modal-body" data-lenis-prevent>
              {/* Large Biomechanical Demonstration GIF with Frame Scrubbing */}
              <div className="modal-illustration-wrapper">
                <WorkoutIllustrationGif
                  slug={selectedExercise.slug}
                  name={selectedExercise.name}
                  size="modal"
                  autoPlay={true}
                />
              </div>

              {/* Prescription Stats Grid */}
              <div className="modal-stats-grid">
                <div className="modal-stat-box">
                  <EditableText
                    id="exercises.modal.prescriptionLabel"
                    label="Modal Prescription Label"
                    section="exercises"
                    as="span"
                    className="modal-stat-label"
                    defaultText="PRESCRIPTION"
                    multiline={false}
                  />
                  <span className="modal-stat-val">{selectedExercise.defaultSetsReps}</span>
                  <EditableText
                    id="exercises.modal.prescriptionSub"
                    label="Modal Prescription Subtext"
                    section="exercises"
                    as="span"
                    className="modal-stat-sub"
                    defaultText="Hypertrophy target"
                    multiline={false}
                  />
                </div>

                <div className="modal-stat-box">
                  <EditableText
                    id="exercises.modal.restLabel"
                    label="Modal Rest Label"
                    section="exercises"
                    as="span"
                    className="modal-stat-label"
                    defaultText="REST INTERVAL"
                    multiline={false}
                  />
                  <span className="modal-stat-val">{selectedExercise.optimalRest}</span>
                  <EditableText
                    id="exercises.modal.restSub"
                    label="Modal Rest Subtext"
                    section="exercises"
                    as="span"
                    className="modal-stat-sub"
                    defaultText="ATP-CP recovery"
                    multiline={false}
                  />
                </div>

                <div className="modal-stat-box">
                  <EditableText
                    id="exercises.modal.tempoLabel"
                    label="Modal Tempo Label"
                    section="exercises"
                    as="span"
                    className="modal-stat-label"
                    defaultText="TEMPO CUE"
                    multiline={false}
                  />
                  <span className="modal-stat-val">{selectedExercise.tempo}</span>
                  <EditableText
                    id="exercises.modal.tempoSub"
                    label="Modal Tempo Subtext"
                    section="exercises"
                    as="span"
                    className="modal-stat-sub"
                    defaultText="Eccentric stretch"
                    multiline={false}
                  />
                </div>

                <div className="modal-stat-box">
                  <EditableText
                    id="exercises.modal.difficultyLabel"
                    label="Modal Difficulty Label"
                    section="exercises"
                    as="span"
                    className="modal-stat-label"
                    defaultText="DIFFICULTY"
                    multiline={false}
                  />
                  <span className="modal-stat-val">{selectedExercise.difficulty}</span>
                  <EditableText
                    id="exercises.modal.difficultySub"
                    label="Modal Difficulty Subtext"
                    section="exercises"
                    as="span"
                    className="modal-stat-sub"
                    defaultText="Movement complexity"
                    multiline={false}
                  />
                </div>
              </div>

              {/* Target Anatomy Section */}
              <div className="modal-section">
                <h4 className="modal-section-title">
                  <Layers size={15} color="#c084fc" />
                  <EditableText
                    id="exercises.modal.targetHeading"
                    label="Modal Target Anatomy Heading"
                    section="exercises"
                    as="span"
                    defaultText="Target Muscle Activation"
                    multiline={false}
                  />
                </h4>
                <div className="modal-anatomy-card">
                  <div className="anatomy-item primary">
                    <span className="anatomy-marker primary" />
                    <div className="anatomy-info">
                      <span className="anatomy-role">Primary Driver</span>
                      <span className="anatomy-target-name">{selectedExercise.primaryMuscle}</span>
                    </div>
                  </div>

                  <div className="anatomy-divider" />

                  <div className="anatomy-item secondary">
                    <span className="anatomy-marker secondary" />
                    <div className="anatomy-info">
                      <span className="anatomy-role">Synergists & Stabilizers</span>
                      <div className="anatomy-secondary-list">
                        {selectedExercise.secondaryMuscles.map((sec, i) => (
                          <span key={i} className="anatomy-pill">{sec}</span>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Biomechanical Execution & Coaching Cues */}
              <div className="modal-section">
                <h4 className="modal-section-title">
                  <Check size={15} color="#c084fc" />
                  <EditableText
                    id="exercises.modal.cuesHeading"
                    label="Modal Coaching Cues Heading"
                    section="exercises"
                    as="span"
                    defaultText="Execution Checklist & Coaching Cues"
                    multiline={false}
                  />
                </h4>
                <div className="modal-cues-list">
                  {selectedExercise.coachingCues.map((cue, idx) => (
                    <div key={idx} className="modal-cue-row">
                      <span className="cue-number">{idx + 1}</span>
                      <p className="cue-text">{cue}</p>
                    </div>
                  ))}
                </div>
              </div>

              {/* Action Buttons in Modal */}
              <div className="modal-actions-row">
                <MarketingButton
                  size="md"
                  data-cursor-label="Ask AI"
                  style={{ width: '100%' }}
                  onClick={() => {
                    if (isEditorMode) return;
                    handleAskAi(selectedExercise);
                    setSelectedExercise(null);
                  }}
                >
                  <EditableText
                    id="exercises.modal.askAiBtn"
                    label="Modal Ask AI Button"
                    section="exercises"
                    as="span"
                    defaultText="Ask AI Coach About This Exercise"
                    multiline={false}
                  />
                </MarketingButton>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
