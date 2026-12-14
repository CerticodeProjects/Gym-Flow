const http = require('http');
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');

console.log('=== GymFlow 3D Motion Video Studio via Chrome CDP ===');

const PORT = 9886;
const OUTPUT_DIR = path.join(__dirname, '..', 'public');
const FINAL_MP4 = path.join(OUTPUT_DIR, 'gymflow-demo.mp4');
const FRAMES_DIR = path.join(__dirname, 'frames_tmp');

if (fs.existsSync(FRAMES_DIR)) {
  fs.rmSync(FRAMES_DIR, { recursive: true, force: true });
}
fs.mkdirSync(FRAMES_DIR, { recursive: true });

const htmlPage = `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <title>GymFlow 3D Perspective Motion</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      background: #06050a;
      width: 1280px;
      height: 720px;
      overflow: hidden;
      font-family: -apple-system, BlinkMacSystemFont, "SF Pro Display", "SF Pro Text", "Segoe UI", Roboto, sans-serif;
      display: flex;
      align-items: center;
      justify-content: center;
      color: #fff;
      -webkit-font-smoothing: antialiased;
    }

    #viewport {
      width: 1280px;
      height: 720px;
      position: relative;
      perspective: 1100px;
      overflow: hidden;
      display: flex;
      align-items: center;
      justify-content: center;
    }

    /* Ambient Lasers & Aura */
    .ambient-glow-1 {
      position: absolute;
      width: 600px;
      height: 480px;
      border-radius: 50%;
      background: radial-gradient(circle, rgba(99, 102, 241, 0.42) 0%, rgba(162, 139, 234, 0.22) 40%, transparent 70%);
      filter: blur(50px);
      top: 50%;
      left: 50%;
      transform: translate(-50%, -50%);
      pointer-events: none;
    }
    .ambient-glow-2 {
      position: absolute;
      width: 480px;
      height: 380px;
      border-radius: 50%;
      background: radial-gradient(circle, rgba(255, 51, 102, 0.25) 0%, rgba(236, 107, 61, 0.15) 45%, transparent 70%);
      filter: blur(60px);
      top: 35%;
      left: 55%;
      transform: translate(-50%, -50%);
      pointer-events: none;
    }

    /* Ground Shadow */
    .ground-shadow {
      position: absolute;
      width: 460px;
      height: 90px;
      background: radial-gradient(ellipse at center, rgba(0,0,0,0.95) 0%, rgba(15,12,26,0.6) 45%, transparent 70%);
      bottom: 24px;
      left: 50%;
      transform: translateX(-40%);
      border-radius: 50%;
      filter: blur(14px);
    }

    /* 3D Scene Root */
    #scene-3d {
      position: relative;
      width: 375px;
      height: 740px;
      transform-style: preserve-3d;
      transform-origin: center center;
    }

    /* Outer Titanium Phone Chassis */
    .phone-chassis {
      position: absolute;
      inset: 0;
      background: linear-gradient(155deg, #322e44 0%, #1c1a28 35%, #0f0e17 70%, #2e2a3f 100%);
      border-radius: 50px;
      padding: 10px;
      box-shadow:
        0 40px 100px -20px rgba(0, 0, 0, 0.95),
        0 0 0 1px rgba(255, 255, 255, 0.18),
        inset 0 1px 0 rgba(255, 255, 255, 0.5),
        inset 0 0 0 2px rgba(0, 0, 0, 0.8);
      transform-style: preserve-3d;
    }

    /* Side Bevel Extrusion for 3D Depth */
    .phone-chassis::before {
      content: '';
      position: absolute;
      inset: 0;
      border-radius: 50px;
      transform: translateZ(-16px);
      background: #110f1a;
      box-shadow:
        -16px 12px 35px rgba(0, 0, 0, 0.8),
        0 0 0 2px #262235;
    }

    /* Screen Frame */
    .phone-screen {
      position: relative;
      width: 100%;
      height: 100%;
      background: #09080e;
      border-radius: 42px;
      overflow: hidden;
      display: flex;
      flex-direction: column;
      box-shadow: inset 0 0 24px rgba(0,0,0,0.6);
    }

    /* Glass Specular Sheen */
    .glass-sheen {
      position: absolute;
      inset: 0;
      background: linear-gradient(125deg, rgba(255,255,255,0.18) 0%, rgba(255,255,255,0.03) 32%, transparent 48%, rgba(255,255,255,0.06) 100%);
      pointer-events: none;
      z-index: 100;
    }

    /* Dynamic Island */
    .dynamic-island {
      position: absolute;
      top: 13px;
      left: 50%;
      transform: translateX(-50%);
      width: 104px;
      height: 27px;
      background: #000;
      border-radius: 14px;
      z-index: 90;
      display: flex;
      align-items: center;
      justify-content: flex-end;
      padding-right: 11px;
    }
    .camera-lens {
      width: 9px;
      height: 9px;
      border-radius: 50%;
      background: #151421;
      border: 1px solid rgba(255,255,255,0.15);
      box-shadow: inset 0 0 3px rgba(99, 102, 241, 0.8);
    }

    /* Status Bar */
    .status-bar {
      height: 48px;
      padding: 12px 28px 0;
      display: flex;
      justify-content: space-between;
      align-items: center;
      font-size: 13px;
      font-weight: 600;
      letter-spacing: -0.01em;
      color: #fff;
      z-index: 80;
    }
    .status-icons {
      display: flex;
      align-items: center;
      gap: 6px;
    }
    .battery-pill {
      width: 22px;
      height: 11px;
      border: 1.2px solid rgba(255,255,255,0.7);
      border-radius: 3px;
      padding: 1.5px;
      display: flex;
      align-items: center;
    }
    .battery-fill {
      width: 14px;
      height: 6px;
      background: #4ade80;
      border-radius: 1px;
    }

    /* App Screen Slides */
    .screen-content {
      flex: 1;
      position: relative;
      overflow: hidden;
    }
    .screen-slide {
      position: absolute;
      inset: 0;
      padding: 12px 20px 78px;
      opacity: 0;
      transform: translateY(20px);
      transition: opacity 0.4s ease, transform 0.4s cubic-bezier(0.16, 1, 0.3, 1);
      display: flex;
      flex-direction: column;
      gap: 14px;
    }
    .screen-slide.active {
      opacity: 1;
      transform: translateY(0);
    }

    /* Bottom Tab Bar */
    .tab-bar {
      position: absolute;
      bottom: 0;
      left: 0;
      right: 0;
      height: 74px;
      background: rgba(12, 10, 18, 0.94);
      backdrop-filter: blur(20px);
      border-top: 1px solid rgba(255, 255, 255, 0.08);
      display: flex;
      align-items: center;
      justify-content: space-around;
      padding-bottom: 14px;
      z-index: 80;
    }
    .tab-item {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 3px;
      font-size: 10px;
      font-weight: 500;
      color: rgba(255,255,255,0.4);
    }
    .tab-item.active {
      font-weight: 700;
    }
    .tab-item.active-orange { color: #EC6B3D; }
    .tab-item.active-coral { color: #FF3366; }
    .tab-item.active-purple { color: #A28BEA; }
    .tab-icon { font-size: 15px; }

    .home-indicator {
      position: absolute;
      bottom: 6px;
      left: 50%;
      transform: translateX(-50%);
      width: 125px;
      height: 4px;
      background: #FFFFFF;
      border-radius: 2px;
      z-index: 95;
    }

    /* --- COMPONENTS --- */
    .header-sub {
      font-size: 10.5px;
      font-weight: 600;
      letter-spacing: 0.05em;
      text-transform: uppercase;
      color: rgba(255,255,255,0.45);
    }
    .header-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
    }
    .header-title {
      font-size: 26px;
      font-weight: 800;
      letter-spacing: -0.03em;
      color: #fff;
    }

    /* Header with Back Chevron on SAME ROW */
    .unified-nav-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      height: 40px;
      margin-bottom: 2px;
    }
    .unified-left {
      display: flex;
      align-items: center;
      gap: 12px;
    }
    .back-btn-pill {
      width: 36px;
      height: 36px;
      border-radius: 11px;
      background: rgba(255, 255, 255, 0.08);
      display: flex;
      align-items: center;
      justify-content: center;
    }
    .back-btn-pill svg {
      width: 16px;
      height: 16px;
    }
    .unified-actions {
      display: flex;
      align-items: center;
      gap: 12px;
    }

    /* Cards */
    .dark-card {
      background: #151320;
      border: 1px solid rgba(255, 255, 255, 0.09);
      border-radius: 18px;
      padding: 16px;
    }

    /* LatticeLoader */
    .lattice-pill {
      background: #14121e;
      border: 1px solid rgba(255, 255, 255, 0.12);
      border-radius: 14px;
      padding: 12px 14px;
      display: flex;
      align-items: center;
      justify-content: space-between;
    }
    .lattice-left {
      display: flex;
      align-items: center;
      gap: 10px;
    }
    .dot-grid {
      display: grid;
      grid-template-columns: repeat(3, 4px);
      gap: 3.5px;
    }
    .grid-dot {
      width: 4px;
      height: 4px;
      border-radius: 50%;
      background: #fff;
      opacity: 0.3;
      transition: opacity 0.25s ease;
    }
    .lattice-label {
      font-size: 12px;
      font-weight: 600;
      color: #FFFFFF; /* Pure white requested by user */
    }
    .lattice-timer {
      font-size: 11px;
      font-family: monospace;
      color: rgba(255, 255, 255, 0.85); /* Pure white requested */
    }

    /* Segmented Control */
    .seg-row {
      display: flex;
      gap: 6px;
      background: rgba(255,255,255,0.04);
      padding: 3px;
      border-radius: 12px;
      border: 1px solid rgba(255,255,255,0.06);
    }
    .seg-pill {
      flex: 1;
      height: 30px;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 11px;
      font-weight: 600;
      border-radius: 9px;
      color: rgba(255,255,255,0.6);
    }
    .seg-pill.active-coral {
      background: #FF3366;
      color: #fff;
      box-shadow: 0 2px 10px rgba(255, 51, 102, 0.4);
    }
    .seg-pill.active-orange {
      background: #EC6B3D;
      color: #000;
    }

    /* Volume Chart */
    .chart-hero {
      font-size: 22px;
      font-weight: 800;
      letter-spacing: -0.02em;
      margin: 4px 0 1px;
    }
    .chart-target-text {
      font-size: 11.5px;
      color: rgba(255,255,255,0.5);
      margin-bottom: 12px;
    }
    .chart-bars-wrap {
      position: relative;
      height: 85px;
      display: flex;
      align-items: flex-end;
      justify-content: space-between;
      padding-top: 18px;
    }
    .target-dash-line {
      position: absolute;
      top: 36px;
      left: 0;
      right: 0;
      border-top: 1px dashed rgba(255,255,255,0.18);
    }
    .target-badge-pill {
      position: absolute;
      right: 0;
      top: 26px;
      background: rgba(255,255,255,0.12);
      border-radius: 8px;
      padding: 2px 6px;
      font-size: 8px;
      font-weight: 700;
      color: rgba(255,255,255,0.8);
    }
    .bar-col {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 6px;
      width: 22px;
    }
    .bar-pill {
      width: 16px;
      border-radius: 8px;
      background: rgba(255, 51, 102, 0.45);
    }
    .bar-pill.hit {
      background: #FF3366;
      box-shadow: 0 0 12px rgba(255, 51, 102, 0.5);
    }
    .bar-zero-dot {
      width: 8px;
      height: 4px;
      border-radius: 2px;
      background: rgba(255,255,255,0.22);
    }
    .bar-day-lbl {
      font-size: 9.5px;
      font-weight: 500;
      color: rgba(255,255,255,0.45);
    }

    /* Balanced 2-Card 50% Grid */
    .grid-2col {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 10px;
    }
    .stat-metric {
      font-size: 19px;
      font-weight: 800;
      margin: 4px 0 2px;
    }

    /* Water Screen */
    .water-gauge-card {
      display: flex;
      flex-direction: column;
      align-items: center;
      padding: 22px 14px 16px;
    }
    .droplet-circle-container {
      width: 52px;
      height: 52px;
      border-radius: 50%;
      background: rgba(15, 182, 235, 0.15);
      border: 1.5px solid rgba(15, 182, 235, 0.6);
      display: flex;
      align-items: center;
      justify-content: center;
      margin-bottom: 12px;
      box-shadow: 0 0 20px rgba(15, 182, 235, 0.35);
    }
    .water-vol-text {
      font-size: 26px;
      font-weight: 800;
      color: #fff;
    }
    .water-pct-text {
      font-size: 12px;
      color: rgba(255,255,255,0.55);
      margin-bottom: 16px;
    }
    .quick-adds-row {
      display: flex;
      gap: 10px;
      width: 100%;
    }
    .quick-add-btn {
      flex: 1;
      height: 42px;
      border-radius: 13px;
      background: rgba(15, 182, 235, 0.12);
      border: 1px solid rgba(15, 182, 235, 0.4);
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 13px;
      font-weight: 700;
      color: #0FB6EB;
    }

    /* BMI Metric Section in Purple #A28BEA */
    .bmi-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      margin-top: 6px;
    }
    .bmi-val {
      font-size: 26px;
      font-weight: 800;
    }
    .bmi-badge {
      background: rgba(162, 139, 234, 0.16);
      border: 1px solid #A28BEA;
      color: #A28BEA;
      border-radius: 8px;
      padding: 3px 10px;
      font-size: 12px;
      font-weight: 700;
    }
    .bmi-slider-track {
      position: relative;
      height: 6px;
      border-radius: 3px;
      background: rgba(255,255,255,0.15);
      margin: 14px 0 8px;
    }
    .bmi-slider-fill {
      width: 88%;
      height: 100%;
      border-radius: 3px;
      background: #A28BEA; /* Purple requested */
    }
    .bmi-slider-thumb {
      position: absolute;
      right: 12%;
      top: 50%;
      transform: translate(50%, -50%);
      width: 18px;
      height: 18px;
      border-radius: 50%;
      background: #FFFFFF;
      border: 3.5px solid #A28BEA;
      box-shadow: 0 0 10px rgba(162, 139, 234, 0.8);
    }
    .bmi-labels {
      display: flex;
      justify-content: space-between;
      font-size: 10px;
      color: rgba(255,255,255,0.45);
      font-weight: 500;
    }
    .bmi-labels .active-cat {
      color: #A28BEA;
      font-weight: 700;
    }

    /* Quick Actions Bottom Sheet */
    .quick-actions-sheet {
      background: #14121e;
      border: 1px solid rgba(162, 139, 234, 0.35);
      border-radius: 22px;
      padding: 14px 16px;
      box-shadow: 0 12px 35px rgba(0,0,0,0.7);
    }
    .sheet-handle {
      width: 36px;
      height: 4px;
      border-radius: 2px;
      background: rgba(255,255,255,0.2);
      margin: 0 auto 12px;
    }
    .actions-grid {
      display: flex;
      justify-content: space-around;
      margin: 12px 0 6px;
    }
    .action-circle-item {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 7px;
      font-size: 11.5px;
      font-weight: 600;
      color: #fff;
    }
    .action-circle-purple {
      width: 52px;
      height: 52px;
      border-radius: 50%;
      background: #A28BEA; /* Purple requested by user */
      display: flex;
      align-items: center;
      justify-content: center;
      color: #FFFFFF;
      box-shadow: 0 4px 18px rgba(162, 139, 234, 0.45);
    }

    /* Floating 3D Holographic HUD Cards */
    .floating-hud {
      position: absolute;
      background: rgba(20, 18, 32, 0.88);
      backdrop-filter: blur(16px);
      border-radius: 18px;
      padding: 14px 18px;
      box-shadow: 0 20px 50px rgba(0,0,0,0.85);
      transform-style: preserve-3d;
      pointer-events: none;
    }
    .hud-left {
      left: 110px;
      top: 210px;
      border: 1px solid rgba(162, 139, 234, 0.5);
      transform: translateZ(90px) rotateY(12deg);
    }
    .hud-right {
      right: 90px;
      top: 360px;
      border: 1px solid rgba(255, 51, 102, 0.55);
      transform: translateZ(85px) rotateY(-15deg);
    }
    .hud-bottom {
      left: 160px;
      bottom: 120px;
      border: 1px solid rgba(15, 182, 235, 0.45);
      transform: translateZ(70px) rotateY(10deg);
    }
    .hud-tag {
      font-size: 10px;
      font-weight: 800;
      letter-spacing: 0.06em;
      margin-bottom: 4px;
    }
    .hud-title {
      font-size: 13.5px;
      font-weight: 700;
      color: #fff;
    }

    /* Top watermark */
    .top-watermark {
      position: absolute;
      top: 26px;
      left: 36px;
      font-size: 11px;
      font-weight: 700;
      letter-spacing: 0.08em;
      text-transform: uppercase;
      color: rgba(255, 255, 255, 0.35);
    }
  </style>
</head>
<body>
  <div id="viewport">
    <div class="ambient-glow-1"></div>
    <div class="ambient-glow-2"></div>
    <div class="ground-shadow"></div>

    <div id="scene-3d">
      <div class="phone-chassis">
        <div class="phone-screen">
          <div class="glass-sheen"></div>
          <div class="dynamic-island">
            <div class="camera-lens"></div>
          </div>

          <!-- Status Bar -->
          <div class="status-bar">
            <span>9:41</span>
            <div class="status-icons">
              <svg width="14" height="11" viewBox="0 0 17 12" fill="#fff">
                <rect x="0" y="8" width="3" height="4" rx="0.5"/>
                <rect x="4.5" y="5.5" width="3" height="6.5" rx="0.5"/>
                <rect x="9" y="3" width="3" height="9" rx="0.5"/>
                <rect x="13.5" y="0" width="3" height="12" rx="0.5"/>
              </svg>
              <div class="battery-pill"><div class="battery-fill"></div></div>
            </div>
          </div>

          <!-- Screen Contents Container -->
          <div class="screen-content">
            <!-- SLIDE 0: TODAY & AI COACH -->
            <div class="screen-slide active" id="slide-0">
              <div class="header-sub">WEDNESDAY, NOV 18</div>
              <div class="header-row">
                <div class="header-title">Today</div>
                <div style="background: rgba(236,107,61,0.15); border: 1px solid rgba(236,107,61,0.4); border-radius: 14px; padding: 5px 12px; font-size: 11.5px; font-weight: 700; color: #EC6B3D;">
                  🔥 14-day streak
                </div>
              </div>

              <!-- LatticeLoader -->
              <div class="lattice-pill">
                <div class="lattice-left">
                  <div class="dot-grid" id="lattice-dots">
                    <span class="grid-dot"></span><span class="grid-dot"></span><span class="grid-dot"></span>
                    <span class="grid-dot"></span><span class="grid-dot"></span><span class="grid-dot"></span>
                    <span class="grid-dot"></span><span class="grid-dot"></span><span class="grid-dot"></span>
                  </div>
                  <span class="lattice-label">Synthesizing routine & PR insights...</span>
                </div>
                <span class="lattice-timer">1.5s</span>
              </div>

              <!-- Today's Protocol Card -->
              <div class="dark-card" style="border-color: rgba(236,107,61,0.25);">
                <div style="font-size: 10px; font-weight: 800; letter-spacing: 0.06em; color: #EC6B3D; margin-bottom: 6px;">TODAY'S PROTOCOL</div>
                <div style="font-size: 19px; font-weight: 800; margin-bottom: 4px;">Hypertrophy Push</div>
                <div style="font-size: 12px; color: rgba(255,255,255,0.55); margin-bottom: 12px;">Chest • Anterior Delts • Triceps</div>
                <div style="display: flex; gap: 8px;">
                  <div style="background: rgba(255,255,255,0.07); border-radius: 9px; padding: 6px 12px; font-size: 11.5px; font-weight: 600;">4 Exercises</div>
                  <div style="background: rgba(255,255,255,0.07); border-radius: 9px; padding: 6px 12px; font-size: 11.5px; font-weight: 600;">55 min</div>
                  <div style="background: rgba(255,255,255,0.07); border-radius: 9px; padding: 6px 12px; font-size: 11.5px; font-weight: 600;">420 kcal</div>
                </div>
              </div>

              <!-- 1RM Brzycki Card -->
              <div class="dark-card" style="border-color: rgba(162,139,234,0.3);">
                <div style="font-size: 10px; font-weight: 800; letter-spacing: 0.06em; color: #A28BEA; margin-bottom: 4px;">1RM BRZYCKI PREDICTION</div>
                <div style="display: flex; align-items: baseline; gap: 10px;">
                  <div style="font-size: 24px; font-weight: 800;">105.0 kg</div>
                  <div style="font-size: 12px; font-weight: 700; color: #4ADE80;">▲ +5.0 kg this block</div>
                </div>
                <div style="font-size: 11.5px; color: rgba(255,255,255,0.5); margin-top: 4px;">Bench Press • Stimulus-to-Fatigue 1.84</div>
              </div>
            </div>

            <!-- SLIDE 1: WORKOUTS / CATALOG -->
            <div class="screen-slide" id="slide-1">
              <div class="unified-nav-row">
                <div class="unified-left">
                  <div class="back-btn-pill">
                    <svg viewBox="0 0 24 24" fill="none" stroke="#EC6B3D" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                      <polyline points="15 18 9 12 15 6"></polyline>
                    </svg>
                  </div>
                  <div class="header-title" style="font-size: 24px;">Workouts</div>
                </div>
                <div class="unified-actions">
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#EC6B3D" stroke-width="2">
                    <rect x="3" y="4" width="18" height="18" rx="2" ry="2"></rect>
                    <line x1="16" y1="2" x2="16" y2="6"></line>
                    <line x1="8" y1="2" x2="8" y2="6"></line>
                    <line x1="3" y1="10" x2="21" y2="10"></line>
                  </svg>
                  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#EC6B3D" stroke-width="2.5">
                    <line x1="12" y1="5" x2="12" y2="19"></line>
                    <line x1="5" y1="12" x2="19" y2="12"></line>
                  </svg>
                </div>
              </div>

              <!-- Filter Chips -->
              <div class="seg-row">
                <div class="seg-pill active-orange">All</div>
                <div class="seg-pill">Hypertrophy</div>
                <div class="seg-pill">Strength</div>
                <div class="seg-pill">Mobility</div>
              </div>

              <!-- Workout Card 1 -->
              <div class="dark-card" style="border-color: rgba(236,107,61,0.3);">
                <div style="font-size: 10px; font-weight: 800; color: #EC6B3D; margin-bottom: 4px;">4 EXERCISES • 55 MIN</div>
                <div style="font-size: 17px; font-weight: 800; margin-bottom: 2px;">Hypertrophy Push Protocol</div>
                <div style="font-size: 11.5px; color: rgba(255,255,255,0.5); margin-bottom: 10px;">Flat Bench • Incline DB • Cable Flyes</div>
                <div style="display: flex; gap: 8px;">
                  <span style="background: rgba(255,255,255,0.07); border-radius: 8px; padding: 4px 10px; font-size: 11px;">4 Sets/ex</span>
                  <span style="background: rgba(255,255,255,0.07); border-radius: 8px; padding: 4px 10px; font-size: 11px;">8 - 10 Reps</span>
                </div>
              </div>

              <!-- Workout Card 2 -->
              <div class="dark-card">
                <div style="font-size: 10px; font-weight: 800; color: #6366F1; margin-bottom: 4px;">5 EXERCISES • 60 MIN</div>
                <div style="font-size: 17px; font-weight: 800; margin-bottom: 2px;">Pull Power Routine</div>
                <div style="font-size: 11.5px; color: rgba(255,255,255,0.5); margin-bottom: 10px;">Barbell Rows • Lat Pulldowns • Biceps</div>
                <div style="display: flex; gap: 8px;">
                  <span style="background: rgba(255,255,255,0.07); border-radius: 8px; padding: 4px 10px; font-size: 11px;">5 Sets/ex</span>
                </div>
              </div>
            </div>

            <!-- SLIDE 2: PROGRESS & ANALYTICS -->
            <div class="screen-slide" id="slide-2">
              <div class="unified-nav-row">
                <div class="unified-left">
                  <div class="back-btn-pill">
                    <svg viewBox="0 0 24 24" fill="none" stroke="#FF3366" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                      <polyline points="15 18 9 12 15 6"></polyline>
                    </svg>
                  </div>
                  <div class="header-title" style="font-size: 24px;">Progress</div>
                </div>
              </div>

              <!-- Segmented Controls with Coral Highlight -->
              <div class="seg-row">
                <div class="seg-pill active-coral">Workouts</div>
                <div class="seg-pill">Nutrition</div>
                <div class="seg-pill">Water</div>
                <div class="seg-pill">BMI</div>
              </div>

              <!-- Apple Health Volume Chart Card -->
              <div class="dark-card" style="border-color: rgba(255, 51, 102, 0.25);">
                <div style="font-size: 10px; font-weight: 800; color: rgba(255,255,255,0.5); letter-spacing: 0.05em;">DAILY AVERAGE</div>
                <div class="chart-hero">520 kcal/day</div>
                <div class="chart-target-text">Target: 690 kcal/day</div>

                <div class="chart-bars-wrap">
                  <div class="target-dash-line"></div>
                  <div class="target-badge-pill">TARGET</div>

                  <div class="bar-col">
                    <div class="bar-pill" style="height: 52px;"></div>
                    <span class="bar-day-lbl">Wed</span>
                  </div>
                  <div class="bar-col">
                    <div class="bar-pill hit" style="height: 68px;"></div>
                    <span class="bar-day-lbl">Thu</span>
                  </div>
                  <div class="bar-col">
                    <div class="bar-zero-dot"></div>
                    <span class="bar-day-lbl">Fri</span>
                  </div>
                  <div class="bar-col">
                    <div class="bar-pill hit" style="height: 75px;"></div>
                    <span class="bar-day-lbl">Sat</span>
                  </div>
                  <div class="bar-col">
                    <div class="bar-pill" style="height: 42px;"></div>
                    <span class="bar-day-lbl">Sun</span>
                  </div>
                  <div class="bar-col">
                    <div class="bar-pill hit" style="height: 62px;"></div>
                    <span class="bar-day-lbl">Mon</span>
                  </div>
                  <div class="bar-col">
                    <div class="bar-zero-dot"></div>
                    <span class="bar-day-lbl">Tue</span>
                  </div>
                </div>
              </div>

              <!-- 2-Card 50% Grid -->
              <div class="grid-2col">
                <div class="dark-card">
                  <div class="header-sub">TOTAL ENERGY</div>
                  <div class="stat-metric">3,450</div>
                  <div style="font-size: 11px; color: rgba(255,255,255,0.5);">4 sessions</div>
                </div>
                <div class="dark-card">
                  <div class="header-sub">GOAL HIT</div>
                  <div class="stat-metric" style="color: #4ADE80;">6 days</div>
                  <div style="font-size: 11px; color: rgba(255,255,255,0.5);">85% hit rate</div>
                </div>
              </div>

              <!-- Activity Insights -->
              <div class="dark-card" style="border-color: rgba(255,51,102,0.2);">
                <div style="font-size: 10px; font-weight: 800; color: #FF3366; margin-bottom: 2px;">ACTIVITY INSIGHTS</div>
                <div style="font-size: 12px; font-weight: 600;">Weekly volume up +14% with progressive overload.</div>
              </div>
            </div>

            <!-- SLIDE 3: WATER INTAKE & HYDRATION -->
            <div class="screen-slide" id="slide-3">
              <div class="unified-nav-row">
                <div class="unified-left">
                  <div class="back-btn-pill">
                    <svg viewBox="0 0 24 24" fill="none" stroke="#0FB6EB" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                      <polyline points="15 18 9 12 15 6"></polyline>
                    </svg>
                  </div>
                  <div class="header-title" style="font-size: 24px;">Water Intake</div>
                </div>
              </div>

              <div class="dark-card water-gauge-card" style="border-color: rgba(15, 182, 235, 0.3);">
                <!-- 52x52 Droplet Circle Container (User Requested) -->
                <div class="droplet-circle-container">
                  <svg width="26" height="26" viewBox="0 0 24 24" fill="#0FB6EB">
                    <path d="M12 2.69l5.66 5.66a8 8 0 1 1-11.31 0z"></path>
                  </svg>
                </div>
                <div class="water-vol-text">2,450 ml</div>
                <div class="water-pct-text">Target: 3,000 ml • 82% completed</div>

                <div class="quick-adds-row">
                  <div class="quick-add-btn">+250 ml</div>
                  <div class="quick-add-btn">+500 ml</div>
                </div>
              </div>

              <!-- Today's Logs -->
              <div style="font-size: 11px; font-weight: 800; letter-spacing: 0.05em; color: rgba(255,255,255,0.45); margin-top: 4px;">TODAY'S LOGS</div>
              <div class="dark-card" style="padding: 12px 14px; display: flex; align-items: center; justify-content: space-between;">
                <div style="display: flex; align-items: center; gap: 10px;">
                  <div style="width: 32px; height: 32px; border-radius: 50%; background: rgba(15,182,235,0.15); display: flex; align-items: center; justify-content: center;">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="#0FB6EB"><path d="M12 2.69l5.66 5.66a8 8 0 1 1-11.31 0z"></path></svg>
                  </div>
                  <div>
                    <div style="font-size: 13.5px; font-weight: 700;">+500 ml</div>
                    <div style="font-size: 10.5px; color: rgba(255,255,255,0.45);">Post-Workout Hydration</div>
                  </div>
                </div>
                <div style="font-size: 11.5px; font-family: monospace; color: rgba(255,255,255,0.6);">1:45 PM</div>
              </div>
            </div>

            <!-- SLIDE 4: PROFILE & QUICK ACTIONS -->
            <div class="screen-slide" id="slide-4">
              <div class="unified-nav-row">
                <div class="header-title" style="font-size: 24px;">Profile & Health</div>
              </div>

              <!-- BMI Metric Section -->
              <div class="dark-card" style="border-color: rgba(162, 139, 234, 0.3);">
                <div class="header-sub">BODY MASS INDEX (BMI)</div>
                <div class="bmi-row">
                  <div class="bmi-val">30.2</div>
                  <div class="bmi-badge">Obese</div>
                </div>

                <!-- Slider in #A28BEA Purple -->
                <div class="bmi-slider-track">
                  <div class="bmi-slider-fill"></div>
                  <div class="bmi-slider-thumb"></div>
                </div>
                <div class="bmi-labels">
                  <span>Underweight</span>
                  <span>Normal</span>
                  <span>Overweight</span>
                  <span class="active-cat">Obese</span>
                </div>
              </div>

              <!-- Quick Actions Sheet with Purple #A28BEA Circles -->
              <div class="quick-actions-sheet">
                <div class="sheet-handle"></div>
                <div style="font-size: 15px; font-weight: 700; margin-bottom: 8px;">Quick Actions</div>
                <div class="actions-grid">
                  <div class="action-circle-item">
                    <div class="action-circle-purple">
                      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#FFFFFF" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                        <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"></path>
                        <circle cx="12" cy="13" r="4"></circle>
                      </svg>
                    </div>
                    <span>AI Camera</span>
                  </div>

                  <div class="action-circle-item">
                    <div class="action-circle-purple">
                      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#FFFFFF" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                        <path d="M3 5v14M8 5v14M12 5v14M17 5v14M21 5v14"></path>
                      </svg>
                    </div>
                    <span>Barcode</span>
                  </div>

                  <div class="action-circle-item">
                    <div class="action-circle-purple">
                      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#FFFFFF" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                        <path d="M12 20h9M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"></path>
                      </svg>
                    </div>
                    <span>Manual</span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <!-- Tab Bar -->
          <div class="tab-bar">
            <div class="tab-item active active-orange" id="tab-0">
              <span class="tab-icon">⚡</span>
              <span>Today</span>
            </div>
            <div class="tab-item" id="tab-1">
              <span class="tab-icon">🏋️</span>
              <span>Workouts</span>
            </div>
            <div class="tab-item" id="tab-2">
              <span class="tab-icon">📈</span>
              <span>Progress</span>
            </div>
            <div class="tab-item" id="tab-3">
              <span class="tab-icon">👤</span>
              <span>Profile</span>
            </div>
          </div>

          <div class="home-indicator"></div>
        </div>
      </div>
    </div>
  </div>

  <script>
    const scene = document.getElementById('scene-3d');
    const dots = document.querySelectorAll('.grid-dot');

    const slides = [
      document.getElementById('slide-0'),
      document.getElementById('slide-1'),
      document.getElementById('slide-2'),
      document.getElementById('slide-3'),
      document.getElementById('slide-4'),
    ];

    const tabs = [
      document.getElementById('tab-0'),
      document.getElementById('tab-1'),
      document.getElementById('tab-2'),
      document.getElementById('tab-3'),
    ];

    let currentSlide = 0;

    window.setTime = function(t) {
      // 15 seconds total timeline
      // 0 - 3.0s: Slide 0 (Today & AI Coach)
      // 3.0 - 6.0s: Slide 1 (Workouts)
      // 6.0 - 9.0s: Slide 2 (Progress & Analytics)
      // 9.0 - 12.0s: Slide 3 (Water Intake)
      // 12.0 - 15.0s: Slide 4 (Profile & Quick Actions)

      let slideIdx = Math.floor(t / 3.0) % 5;
      if (slideIdx !== currentSlide) {
        slides.forEach((s, idx) => s.classList.toggle('active', idx === slideIdx));
        currentSlide = slideIdx;

        // Update active tab & tab color
        tabs.forEach((tab, idx) => {
          tab.classList.remove('active', 'active-orange', 'active-coral', 'active-purple');
          if (slideIdx === 0 && idx === 0) { tab.classList.add('active', 'active-orange'); }
          if (slideIdx === 1 && idx === 1) { tab.classList.add('active', 'active-orange'); }
          if (slideIdx === 2 && idx === 2) { tab.classList.add('active', 'active-coral'); }
          if ((slideIdx === 3 || slideIdx === 4) && idx === 3) { tab.classList.add('active', 'active-purple'); }
        });
      }

      // Animate LatticeLoader dots in real-time
      dots.forEach((dot, idx) => {
        const p = (idx + t * 8) % 9;
        dot.style.opacity = (0.2 + 0.8 * Math.max(0, Math.sin(p * 0.7))).toFixed(2);
      });

      // 3D Perspective Angles across time
      const yaw = -22 + Math.sin(t * 0.9) * 4;     // -26 deg to -18 deg (Deep 3D perspective!)
      const pitch = 11 + Math.cos(t * 0.9) * 3;   // 8 deg to 14 deg
      const roll = -2.5 + Math.sin(t * 0.7) * 1.5;
      const hoverY = Math.sin(t * 1.8) * 12;

      scene.style.transform = \`translateY(\${hoverY}px) rotateY(\${yaw}deg) rotateX(\${pitch}deg) rotateZ(\${roll}deg)\`;
    };
  </script>
</body>
</html>`;

const server = http.createServer((req, res) => {
  res.writeHead(200, { 'Content-Type': 'text/html' });
  res.end(htmlPage);
});

server.listen(PORT, async () => {
  console.log('Server started on port ' + PORT);
  const chromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
  const chrome = spawn(chromePath, [
    '--headless=new',
    '--no-sandbox',
    '--disable-gpu',
    '--remote-debugging-port=9222',
    '--window-size=1280,720',
    'http://localhost:' + PORT
  ]);

  await new Promise(r => setTimeout(r, 1800));

  try {
    const vRes = await fetch('http://127.0.0.1:9222/json');
    const targets = await vRes.json();
    const pageTarget = targets.find(t => t.type === 'page') || targets[0];
    console.log('Connected to Chrome CDP Page:', pageTarget.url);

    const ws = new WebSocket(pageTarget.webSocketDebuggerUrl);
    ws.onopen = async () => {
      let id = 1;
      function send(method, params = {}) {
        return new Promise((resolve, reject) => {
          const reqId = id++;
          const handler = e => {
            const msg = JSON.parse(e.data);
            if (msg.id === reqId) {
              ws.removeEventListener('message', handler);
              if (msg.error) {
                console.error('CDP Error on ' + method + ':', msg.error);
                reject(msg.error);
              } else {
                resolve(msg.result);
              }
            }
          };
          ws.addEventListener('message', handler);
          ws.send(JSON.stringify({ id: reqId, method, params }));
        });
      };

      await send('Page.enable');
      await send('Runtime.enable');

      console.log('Rendering 3D perspective frames...');
      const fps = 30;
      const duration = 15;
      const totalFrames = fps * duration; // 450 frames

      const tStart = Date.now();
      for (let i = 0; i < totalFrames; i++) {
        const time = i / fps;
        await send('Runtime.evaluate', {
          expression: 'window.setTime(' + time + ')'
        });

        const shot = await send('Page.captureScreenshot', {
          format: 'jpeg',
          quality: 95
        });

        const frameNum = String(i + 1).padStart(5, '0');
        const frameFile = path.join(FRAMES_DIR, 'frame_' + frameNum + '.jpg');
        fs.writeFileSync(frameFile, Buffer.from(shot.data, 'base64'));

        if ((i + 1) % 75 === 0 || i === totalFrames - 1) {
          console.log('Captured ' + (i + 1) + '/' + totalFrames + ' frames (' + Math.round(((i + 1) / totalFrames) * 100) + '%)');
        }
      }

      console.log('Finished capturing in ' + ((Date.now() - tStart) / 1000) + 's');
      ws.close();
      chrome.kill();
      server.close();

      // Encode with ffmpeg
      console.log('Encoding MP4 via ffmpeg from image sequence...');
      const inputPattern = path.join(FRAMES_DIR, 'frame_%05d.jpg');
      const ffmpeg = spawn('ffmpeg', [
        '-y',
        '-framerate', '30',
        '-i', inputPattern,
        '-c:v', 'libx264',
        '-profile:v', 'high',
        '-level', '4.1',
        '-pix_fmt', 'yuv420p',
        '-crf', '19',
        '-movflags', '+faststart',
        FINAL_MP4
      ]);

      ffmpeg.on('close', code => {
        if (code === 0 && fs.existsSync(FINAL_MP4)) {
          const stats = fs.statSync(FINAL_MP4);
          console.log('SUCCESS! Produced pristine MP4: ' + FINAL_MP4 + ' (' + stats.size + ' bytes)');

          const assetMp4 = path.join(__dirname, '..', 'src', 'assets', 'gymflow-demo.mp4');
          fs.copyFileSync(FINAL_MP4, assetMp4);
          console.log('Copied to ' + assetMp4);

          // Clean up frame JPGs
          try { fs.rmSync(FRAMES_DIR, { recursive: true, force: true }); } catch {}
          process.exit(0);
        } else {
          console.error('ffmpeg failed with code ' + code);
          process.exit(1);
        }
      });
    };
  } catch (err) {
    console.error('Error during render:', err);
    chrome.kill();
    server.close();
    process.exit(1);
  }
});
