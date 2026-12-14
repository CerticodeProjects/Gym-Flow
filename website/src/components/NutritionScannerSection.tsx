import React, { useState, useEffect } from 'react';
import {
  Sparkles,
  Scan,
  ScanBarcode,
  CheckCircle,
  ChevronLeft,
  RotateCcw,
  Zap,
  HeartPulse,
  Leaf,
  Droplet,
  SquarePen,
  Wifi,
  Battery,
  PieChart,
  Target,
  ArrowRight,
} from './ui/icons';
import { EditableText } from '../cms/EditableText';
import { EditableImage } from '../cms/EditableImage';
import { useCms } from '../cms/CmsContext';
import './NutritionScannerSection.css';

type ScanPhase = 'scanning' | 'analyzing' | 'detected' | 'nutrition_screen';

interface FoodItem {
  name: string;
  serving: string;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  mealType: string;
  time: string;
  image: string;
}

const SCANNED_MEAL: FoodItem = {
  name: 'Grilled Salmon & Quinoa Bowl',
  serving: '1 Bowl (360g)',
  calories: 540,
  protein: 48,
  carbs: 52,
  fat: 14,
  mealType: 'Lunch',
  time: '12:45 PM',
  image: '/meal-salmon-quinoa.jpg',
};

const PREVIOUS_FOODS: FoodItem[] = [
  {
    name: '3 Scrambled Eggs & Sourdough',
    serving: '2 slices + 3 eggs',
    calories: 420,
    protein: 26,
    carbs: 38,
    fat: 18,
    mealType: 'Breakfast',
    time: '8:30 AM',
    image: '/meal-scrambled-eggs.jpg',
  },
  {
    name: 'Whey Isolate & Banana Shake',
    serving: '1 scoop + 1 banana',
    calories: 220,
    protein: 27,
    carbs: 24,
    fat: 2,
    mealType: 'Pre-Workout',
    time: '10:45 AM',
    image: '/meal-protein-shake.jpg',
  },
];

export const NutritionScannerSection: React.FC = () => {
  const { isEditorMode } = useCms();
  const [phase, setPhase] = useState<ScanPhase>('scanning');
  const [analyzeProgress, setAnalyzeProgress] = useState(0);

  // Auto-advancing infinite animation loop (paused on camera viewfinder in CMS Editor Mode so the image is effortless to edit)
  useEffect(() => {
    if (isEditorMode) {
      setPhase('scanning');
      return;
    }
    let timer: ReturnType<typeof setTimeout>;

    if (phase === 'scanning') {
      setAnalyzeProgress(0);
      timer = setTimeout(() => {
        setPhase('analyzing');
      }, 2600);
    } else if (phase === 'analyzing') {
      // Animate progress bar from 0% to 100%
      let p = 0;
      const interval = setInterval(() => {
        p += 10;
        if (p >= 100) {
          clearInterval(interval);
          setAnalyzeProgress(100);
          setPhase('detected');
        } else {
          setAnalyzeProgress(p);
        }
      }, 130);

      return () => {
        clearInterval(interval);
        clearTimeout(timer);
      };
    } else if (phase === 'detected') {
      timer = setTimeout(() => {
        setPhase('nutrition_screen');
      }, 3000);
    } else if (phase === 'nutrition_screen') {
      timer = setTimeout(() => {
        setPhase('scanning');
      }, 3800);
    }

    return () => clearTimeout(timer);
  }, [phase, isEditorMode]);

  // Nutrition goals calculations matching mobile
  const dailyTarget = 2650;
  const initialCalories = 640;
  const targetCalories = initialCalories + SCANNED_MEAL.calories; // 1,180
  const caloriesPct = Math.round((targetCalories / dailyTarget) * 100);

  const proteinGoal = 180;
  const initialProtein = 53;
  const totalProtein = initialProtein + SCANNED_MEAL.protein; // 101g
  const proteinPct = Math.round((totalProtein / proteinGoal) * 100);

  const carbsGoal = 310;
  const initialCarbs = 62;
  const totalCarbs = initialCarbs + SCANNED_MEAL.carbs; // 114g
  const carbsPct = Math.round((totalCarbs / carbsGoal) * 100);

  const fatGoal = 75;
  const initialFat = 20;
  const totalFat = initialFat + SCANNED_MEAL.fat; // 34g
  const fatPct = Math.round((totalFat / fatGoal) * 100);

  // SVG Ring calculation
  const ringRadius = 70;
  const circumference = 2 * Math.PI * ringRadius;
  const strokeDashoffset = circumference - (caloriesPct / 100) * circumference;

  return (
    <section id="nutrition" data-cms-section="nutrition" className="nutrition-scanner-section">
      {/* Background Ambient Radial Glow */}
      <div className="nutrition-radial-glow" />

      <div className="nutrition-container">
        <div className="nutrition-grid">
          {/* ─── Left Column: Marketing Info & Key Features ─────────── */}
          <div className="nutrition-info-col">
            <EditableText
              id="nutrition.title"
              label="Nutrition Heading"
              section="nutrition"
              as="h2"
              className="nutrition-title"
              defaultText="Point, Snap, and Hit Your Macros in Seconds."
            />

            <EditableText
              id="nutrition.desc"
              label="Nutrition Description"
              section="nutrition"
              as="p"
              className="nutrition-desc"
              defaultText="Say goodbye to manual food weighing, endless text searches, and inaccurate guessing. GymFlow's neural food vision model instantly breaks down your plates into calories, protein, carbs, and fats, syncing directly into your daily hypertrophy targets."
            />

            {/* Feature Highlights Grid */}
            <div className="nutrition-features-list">
              <div className="nutrition-feature-item">
                <div className="nutrition-feature-icon-box">
                  <Scan size={18} color="#ffffff" />
                </div>
                <div className="nutrition-feature-text">
                  <EditableText
                    id="nutrition.feat1.title"
                    label="Nutrition Feature 1 Title"
                    section="nutrition"
                    as="span"
                    className="nutrition-feature-heading"
                    defaultText="Instant Multi-Ingredient Detection"
                  />
                  <EditableText
                    id="nutrition.feat1.desc"
                    label="Nutrition Feature 1 Detail"
                    section="nutrition"
                    as="span"
                    className="nutrition-feature-detail"
                    defaultText="Point at complex home-cooked plates or restaurant meals. GymFlow isolates salmon, rice, avocado, and vegetables simultaneously with high portion accuracy."
                  />
                </div>
              </div>

              <div className="nutrition-feature-item">
                <div className="nutrition-feature-icon-box">
                  <PieChart size={18} color="#ffffff" />
                </div>
                <div className="nutrition-feature-text">
                  <EditableText
                    id="nutrition.feat2.title"
                    label="Nutrition Feature 2 Title"
                    section="nutrition"
                    as="span"
                    className="nutrition-feature-heading"
                    defaultText="Live Calorie Ring & Macro Bars"
                  />
                  <EditableText
                    id="nutrition.feat2.desc"
                    label="Nutrition Feature 2 Detail"
                    section="nutrition"
                    as="span"
                    className="nutrition-feature-detail"
                    defaultText="Matches our native Apple Health activity ring. Consumed calories, protein, carbs, and fats update in real time with remaining allowance pacing."
                  />
                </div>
              </div>

              <div className="nutrition-feature-item">
                <div className="nutrition-feature-icon-box">
                  <Target size={18} color="#ffffff" />
                </div>
                <div className="nutrition-feature-text">
                  <EditableText
                    id="nutrition.feat3.title"
                    label="Nutrition Feature 3 Title"
                    section="nutrition"
                    as="span"
                    className="nutrition-feature-heading"
                    defaultText="Hypertrophy Pacing & Protein Threshold"
                  />
                  <EditableText
                    id="nutrition.feat3.desc"
                    label="Nutrition Feature 3 Detail"
                    section="nutrition"
                    as="span"
                    className="nutrition-feature-detail"
                    defaultText="Calibrated to Mifflin-St Jeor and athletic goals. Flags whether you hit your optimal muscle protein synthesis threshold for every meal."
                  />
                </div>
              </div>

              <div className="nutrition-feature-item">
                <div className="nutrition-feature-icon-box">
                  <ScanBarcode size={18} color="#ffffff" />
                </div>
                <div className="nutrition-feature-text">
                  <EditableText
                    id="nutrition.feat4.title"
                    label="Nutrition Feature 4 Title"
                    section="nutrition"
                    as="span"
                    className="nutrition-feature-heading"
                    defaultText="Barcode & Offline Packaging Scanner"
                  />
                  <EditableText
                    id="nutrition.feat4.desc"
                    label="Nutrition Feature 4 Detail"
                    section="nutrition"
                    as="span"
                    className="nutrition-feature-detail"
                    defaultText="Backed by OpenFoodFacts with instant local SQLite cache for protein bars, supplements, and packaged snacks."
                  />
                </div>
              </div>
            </div>
          </div>

          {/* ─── Right Column: iPhone Mockup with Live Animation ── */}
          <div className="nutrition-mockup-col">
            <div className="nutrition-mockup-glow" />

            <div className="iphone-frame">
              <div className="iphone-screen">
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

                {/* ════════════════════════════════════════════════════════
                    VIEW A: Camera Scanner Viewfinder (Phases 1, 2, 3)
                    ════════════════════════════════════════════════════════ */}
                {phase !== 'nutrition_screen' && (
                  <div className="scanner-viewfinder-wrap">
                    {/* Background Meal Image */}
                    <div className="scanner-camera-feed">
                      <EditableImage
                        id="nutrition.scanner.image"
                        label="Nutrition Meal Photo"
                        section="nutrition"
                        defaultSrc="/food-sample.jpg"
                        alt="High Protein Meal Bowl"
                        className={`scanner-food-img ${phase === 'analyzing' ? 'analyzing' : ''}`}
                        wrapperClassName="scanner-food-img-wrap"
                      />
                      <div className="scanner-vignette" style={{ pointerEvents: 'none' }} />
                    </div>

                    {/* Camera Scanner Header */}
                    <div className="scanner-header">
                      <button type="button" className="scanner-nav-btn" aria-label="Back">
                        <ChevronLeft size={20} color="#FFFFFF" />
                      </button>
                      <div className="scanner-title-wrap">
                        <span className="scanner-title">AI Food Scanner</span>
                        <div className="scanner-live-pill">
                          <span className="scanner-live-dot" />
                          <span>NEURAL VISION</span>
                        </div>
                      </div>
                      <button type="button" className="scanner-nav-btn" aria-label="Flash">
                        <Zap size={16} color="#FFFFFF" />
                      </button>
                    </div>

                    {/* HUD Target Reticle & Scanning Laser (Visible during 'scanning') */}
                    {phase === 'scanning' && (
                      <div className="scanner-hud-overlay">
                        {/* Camera Framing Hint (matches mobile AiFoodScannerScreen) */}
                        <div className="scanner-camera-hint">
                          <span>Frame your meal in the centre</span>
                        </div>

                        {/* 4 Corner Targeting Reticles */}
                        <div className="hud-corner top-left" />
                        <div className="hud-corner top-right" />
                        <div className="hud-corner bottom-left" />
                        <div className="hud-corner bottom-right" />

                        {/* Animated Laser Scanning Beam */}
                        <div className="scanner-laser-beam" />
                      </div>
                    )}

                    {/* AI Analyzing Hologram Overlay (Visible during 'analyzing') */}
                    {phase === 'analyzing' && (
                      <div className="scanner-analyzing-overlay">
                        <div className="analyzing-spinner-wrap">
                          <div className="analyzing-spinner-ring" />
                          <div className="analyzing-spinner-inner">
                            <Sparkles size={24} color="#30D158" />
                          </div>
                        </div>
                        <h4 className="analyzing-text-title">Analyzing Meal Nutrients…</h4>
                        <p className="analyzing-text-sub">
                          Segmenting food classes and estimating portion density
                        </p>

                        <div className="analyzing-progress-bar-wrap">
                          <div
                            className="analyzing-progress-fill"
                            style={{ width: `${analyzeProgress}%` }}
                          />
                        </div>
                        <span className="analyzing-conf-badge">Confidence: 99.4% Verified</span>
                      </div>
                    )}

                    {/* Bottom Controls / Shutter Bar (Phase 'scanning') */}
                    {phase === 'scanning' && (
                      <div className="scanner-bottom-controls">
                        <div className="scanner-shutter-row">
                          <button
                            type="button"
                            className="scanner-shutter-btn"
                            onClick={() => setPhase('analyzing')}
                            title="Capture meal"
                            aria-label="Capture meal"
                          >
                            <span className="scanner-shutter-inner" />
                          </button>
                        </div>
                      </div>
                    )}

                    {/* Review Confirmation Sheet (Phase 'detected' - Matches AiFoodScannerScreen) */}
                    {phase === 'detected' && (
                      <div className="scanner-review-sheet">
                        <div className="review-sheet-notch" />

                        <div className="review-sheet-header">
                          <div className="review-verified-badge">
                            <CheckCircle size={15} color="#30D158" />
                            <span>Neural Vision Verified</span>
                          </div>
                          <span className="review-serving-badge">1 Bowl • 360g</span>
                        </div>

                        <h3 className="review-food-name">{SCANNED_MEAL.name}</h3>

                        {/* 4 Macro Cards matching mobile */}
                        <div className="review-macro-grid">
                          <div className="review-macro-card">
                            <span className="review-macro-val">{SCANNED_MEAL.calories}</span>
                            <span className="review-macro-unit">kcal</span>
                            <span className="review-macro-label">Calories</span>
                          </div>

                          <div className="review-macro-card">
                            <span className="review-macro-val">{SCANNED_MEAL.protein}g</span>
                            <span className="review-macro-unit">Protein</span>
                            <span className="review-macro-label">36% ratio</span>
                          </div>

                          <div className="review-macro-card">
                            <span className="review-macro-val">{SCANNED_MEAL.carbs}g</span>
                            <span className="review-macro-unit">Carbs</span>
                            <span className="review-macro-label">39% ratio</span>
                          </div>

                          <div className="review-macro-card">
                            <span className="review-macro-val">{SCANNED_MEAL.fat}g</span>
                            <span className="review-macro-unit">Fats</span>
                            <span className="review-macro-label">25% ratio</span>
                          </div>
                        </div>

                        {/* Meal Selector Pills */}
                        <div className="review-meal-pills">
                          <span className="review-meal-pill">Breakfast</span>
                          <span className="review-meal-pill active">Lunch</span>
                          <span className="review-meal-pill">Dinner</span>
                          <span className="review-meal-pill">Snacks</span>
                        </div>

                        {/* Primary Add to Log Action Button */}
                        <button
                          type="button"
                          className="review-submit-btn"
                          onClick={() => setPhase('nutrition_screen')}
                        >
                          <Sparkles size={16} />
                          <span>Log to Daily Nutrition</span>
                          <ArrowRight size={14} />
                        </button>
                      </div>
                    )}
                  </div>
                )}

                {/* ════════════════════════════════════════════════════════
                    VIEW B: Real Nutrition Dashboard (Phase 4: nutrition_screen)
                    Matches mobile NutritionScreen.tsx & CalorieActivityRing
                    ════════════════════════════════════════════════════════ */}
                {phase === 'nutrition_screen' && (
                  <div className="nutrition-dashboard-screen">
                    {/* Top iOS Navigation Header */}
                    <div className="dash-nav-bar">
                      <button
                        type="button"
                        className="dash-back-btn"
                        onClick={() => setPhase('scanning')}
                      >
                        <ChevronLeft size={20} color="#FFFFFF" />
                      </button>

                      <div className="dash-nav-center">
                        <span className="dash-nav-title">Nutrition</span>
                        <span className="dash-nav-subtitle">Today · Nov 17</span>
                      </div>

                      <button
                        type="button"
                        className="dash-action-btn"
                        onClick={() => setPhase('scanning')}
                        title="Scan another meal"
                      >
                        <RotateCcw size={16} color="rgba(255, 255, 255, 0.7)" />
                      </button>
                    </div>

                    {/* Nutrition Dashboard Content (Non-scrollable showcase) */}
                    <div className="dash-screen-content">
                      {/* Calorie Activity Ring Card (CalorieActivityRing.tsx) */}
                      <div className="dash-hero-card">
                        <div className="dash-ring-container">
                          <svg className="dash-activity-svg" width="168" height="168" viewBox="0 0 168 168">
                            {/* Track Circle */}
                            <circle
                              cx="84"
                              cy="84"
                              r={ringRadius}
                              stroke="rgba(48, 209, 88, 0.14)"
                              strokeWidth="14"
                              fill="none"
                            />
                            {/* Animated Active Progress Circle */}
                            <circle
                              cx="84"
                              cy="84"
                              r={ringRadius}
                              stroke="#30D158"
                              strokeWidth="14"
                              strokeDasharray={circumference}
                              strokeDashoffset={strokeDashoffset}
                              strokeLinecap="round"
                              fill="none"
                              transform="rotate(-90 84 84)"
                              style={{
                                transition: 'stroke-dashoffset 1s cubic-bezier(0.16, 1, 0.3, 1)',
                              }}
                            />
                          </svg>

                          <div className="dash-circle-inner">
                            <span className="dash-circle-cals">{targetCalories.toLocaleString()}</span>
                            <span className="dash-circle-unit">KCAL</span>
                            <span className="dash-circle-target">of {dailyTarget.toLocaleString()} kcal</span>
                          </div>
                        </div>

                        <div className="dash-hero-divider" />

                        <div className="dash-hero-stats">
                          <div className="dash-hero-stat-col">
                            <span className="dash-stat-label">REMAINING</span>
                            <span className="dash-stat-val">
                              {(dailyTarget - targetCalories).toLocaleString()}{' '}
                              <span className="dash-stat-unit">kcal</span>
                            </span>
                          </div>
                          <div className="dash-hero-stat-divider" />
                          <div className="dash-hero-stat-col">
                            <span className="dash-stat-label">DAILY GOAL</span>
                            <span className="dash-stat-val">
                              {dailyTarget.toLocaleString()}{' '}
                              <span className="dash-stat-unit">kcal</span>
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* 3 Macro Progress Cards (MacroCardRow.tsx) */}
                      <div className="dash-macro-row">
                        {/* Protein Card */}
                        <div className="dash-macro-card">
                          <div className="dash-macro-top">
                            <HeartPulse size={15} color="#FF375F" />
                            <span className="dash-macro-pct">{proteinPct}%</span>
                          </div>
                          <span className="dash-macro-amount">{totalProtein}g</span>
                          <span className="dash-macro-name">Protein</span>
                          <span className="dash-macro-target">of {proteinGoal}g</span>
                          <div className="dash-macro-bar-track">
                            <div
                              className="dash-macro-bar-fill protein"
                              style={{ width: `${Math.min(100, proteinPct)}%` }}
                            />
                          </div>
                        </div>

                        {/* Carbs Card */}
                        <div className="dash-macro-card">
                          <div className="dash-macro-top">
                            <Leaf size={15} color="#30D158" />
                            <span className="dash-macro-pct">{carbsPct}%</span>
                          </div>
                          <span className="dash-macro-amount">{totalCarbs}g</span>
                          <span className="dash-macro-name">Carbs</span>
                          <span className="dash-macro-target">of {carbsGoal}g</span>
                          <div className="dash-macro-bar-track">
                            <div
                              className="dash-macro-bar-fill carbs"
                              style={{ width: `${Math.min(100, carbsPct)}%` }}
                            />
                          </div>
                        </div>

                        {/* Fats Card */}
                        <div className="dash-macro-card">
                          <div className="dash-macro-top">
                            <Droplet size={15} color="#FF9F0A" />
                            <span className="dash-macro-pct">{fatPct}%</span>
                          </div>
                          <span className="dash-macro-amount">{totalFat}g</span>
                          <span className="dash-macro-name">Fats</span>
                          <span className="dash-macro-target">of {fatGoal}g</span>
                          <div className="dash-macro-bar-track">
                            <div
                              className="dash-macro-bar-fill fat"
                              style={{ width: `${Math.min(100, fatPct)}%` }}
                            />
                          </div>
                        </div>
                      </div>

                      {/* Quick Actions Bar (NutritionQuickActions.tsx) */}
                      <div className="dash-quick-actions">
                        <button type="button" className="dash-qa-btn">
                          <SquarePen size={16} color="#8E8E93" />
                          <span className="dash-qa-title">Manual</span>
                        </button>

                        <button type="button" className="dash-qa-btn">
                          <ScanBarcode size={16} color="#8E8E93" />
                          <span className="dash-qa-title">Barcode</span>
                        </button>

                        <button
                          type="button"
                          className="dash-qa-btn"
                          onClick={() => setPhase('scanning')}
                        >
                          <Sparkles size={16} color="#8E8E93" />
                          <span className="dash-qa-title">AI Scanner</span>
                        </button>
                      </div>

                      {/* Logged Foods List (LoggedFoodsList.tsx) */}
                      <div className="dash-logged-section">
                        <div className="dash-logged-header">
                          <span className="dash-logged-heading">LOGGED MEALS TODAY</span>
                          <span className="dash-logged-count">2 entries</span>
                        </div>

                        {/* Just-Scanned High-Protein Salmon Bowl */}
                        <div className="dash-food-item">
                          <div className="dash-food-thumb-wrap">
                            <img
                              src={SCANNED_MEAL.image}
                              alt={SCANNED_MEAL.name}
                              className="dash-food-thumb"
                              loading="lazy"
                            />
                          </div>
                          <div className="dash-food-info">
                            <span className="dash-food-name">{SCANNED_MEAL.name}</span>
                            <span className="dash-food-detail">
                              {SCANNED_MEAL.calories} kcal • {SCANNED_MEAL.protein}g P • {SCANNED_MEAL.carbs}g C • {SCANNED_MEAL.fat}g F
                            </span>
                          </div>
                          <span className="dash-food-time">{SCANNED_MEAL.time}</span>
                        </div>

                        {/* Historical Food Entries */}
                        {PREVIOUS_FOODS.slice(0, 1).map((item, idx) => (
                          <div key={idx} className="dash-food-item">
                            <div className="dash-food-thumb-wrap">
                              <img
                                src={item.image}
                                alt={item.name}
                                className="dash-food-thumb"
                                loading="lazy"
                              />
                            </div>
                            <div className="dash-food-info">
                              <span className="dash-food-name">{item.name}</span>
                              <span className="dash-food-detail">
                                {item.calories} kcal • {item.protein}g P • {item.carbs}g C • {item.fat}g F
                              </span>
                            </div>
                            <span className="dash-food-time">{item.time}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                )}

                {/* iPhone Home Indicator Line */}
                <div className="iphone-home-indicator" />
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
