const http = require('http');
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');

console.log('--- GymFlow 3D Perspective Motion Video Generator v2 ---');

const PORT = 9882;
const OUTPUT_DIR = path.join(__dirname, '..', 'public');
const FINAL_MP4 = path.join(OUTPUT_DIR, 'gymflow-demo.mp4');

const htmlContent = `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <title>GymFlow 3D Motion Video Studio</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      background: #07060b;
      width: 1280px;
      height: 720px;
      overflow: hidden;
      display: flex;
      align-items: center;
      justify-content: center;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", sans-serif;
    }
    #stage {
      width: 1280px;
      height: 720px;
      position: relative;
    }
    canvas {
      width: 1280px;
      height: 720px;
      display: block;
    }
  </style>
</head>
<body>
  <div id="stage">
    <canvas id="canvas" width="1280" height="720"></canvas>
  </div>

  <script>
    const canvas = document.getElementById('canvas');
    const ctx = canvas.getContext('2d');
    const fps = 30;
    const duration = 15; // 15 seconds
    const totalFrames = fps * duration; // 450 frames

    // Color swatches (Exact tokens from mobile app)
    const C_CORAL = '#FF3366';
    const C_PURPLE = '#A28BEA';
    const C_CYAN = '#0FB6EB';
    const C_ORANGE = '#EC6B3D';
    const C_GREEN = '#4ADE80';

    function roundRect(ctx, x, y, w, h, r) {
      if (w < 2 * r) r = w / 2;
      if (h < 2 * r) r = h / 2;
      ctx.beginPath();
      ctx.moveTo(x + r, y);
      ctx.arcTo(x + w, y, x + w, y + h, r);
      ctx.arcTo(x + w, y + h, x, y + h, r);
      ctx.arcTo(x, y + h, x, y, r);
      ctx.arcTo(x, y, x + w, y, r);
      ctx.closePath();
    }

    // Offscreen canvas for the mobile screen contents
    const screenW = 390;
    const screenH = 844;
    const sCanvas = document.createElement('canvas');
    sCanvas.width = screenW;
    sCanvas.height = screenH;
    const sCtx = sCanvas.getContext('2d');

    // Draw the mobile UI inside sCtx at time t (0 <= t <= 15)
    function drawMobileScreen(t) {
      sCtx.save();
      sCtx.fillStyle = '#0a0910';
      sCtx.fillRect(0, 0, screenW, screenH);

      // Determine active scene
      // Scene 0: 0.0s - 3.0s  (AI Coach & Dashboard)
      // Scene 1: 3.0s - 6.0s  (Workouts & Catalog)
      // Scene 2: 6.0s - 9.0s  (Progress & Analytics)
      // Scene 3: 9.0s - 12.0s (Water Intake & Hydration)
      // Scene 4: 12.0s - 15.0s(Nutrition, BMI & Quick Actions)
      
      let sceneIndex = 0;
      let sceneProgress = 0;
      if (t < 3.0) {
        sceneIndex = 0;
        sceneProgress = t / 3.0;
      } else if (t < 6.0) {
        sceneIndex = 1;
        sceneProgress = (t - 3.0) / 3.0;
      } else if (t < 9.0) {
        sceneIndex = 2;
        sceneProgress = (t - 6.0) / 3.0;
      } else if (t < 12.0) {
        sceneIndex = 3;
        sceneProgress = (t - 9.0) / 3.0;
      } else {
        sceneIndex = 4;
        sceneProgress = (t - 12.0) / 3.0;
      }

      // Smooth slide offset between scenes
      let slideY = 0;
      if (sceneProgress < 0.15) {
        slideY = (1 - (sceneProgress / 0.15)) * 26;
      }

      // Top Status Bar (Safe Area)
      sCtx.fillStyle = '#FFFFFF';
      sCtx.font = '600 14px -apple-system, sans-serif';
      sCtx.fillText('9:41', 34, 38);
      // Status icons (Cellular, Battery)
      for (let i = 0; i < 4; i++) {
        sCtx.fillRect(308 + i * 5, 38 - (4 + i * 2.5), 3.5, 4 + i * 2.5);
      }
      sCtx.strokeStyle = 'rgba(255,255,255,0.7)';
      sCtx.lineWidth = 1.2;
      roundRect(sCtx, 342, 27, 24, 12, 3);
      sCtx.stroke();
      sCtx.fillStyle = '#4ADE80';
      roundRect(sCtx, 344, 29, 17, 8, 2);
      sCtx.fill();

      // Dynamic Island Pill
      sCtx.fillStyle = '#000000';
      roundRect(sCtx, (screenW - 110) / 2, 14, 110, 28, 14);
      sCtx.fill();
      sCtx.fillStyle = '#151522';
      sCtx.beginPath();
      sCtx.arc((screenW - 110) / 2 + 88, 28, 5, 0, Math.PI * 2);
      sCtx.fill();

      sCtx.save();
      sCtx.translate(0, slideY);

      // ================= SCENE 0: DASHBOARD & AI COACH =================
      if (sceneIndex === 0) {
        sCtx.fillStyle = 'rgba(255,255,255,0.5)';
        sCtx.font = '500 12px -apple-system, sans-serif';
        sCtx.fillText('WEDNESDAY, NOV 18', 24, 82);

        sCtx.fillStyle = '#FFFFFF';
        sCtx.font = '700 28px -apple-system, sans-serif';
        sCtx.fillText('Today', 24, 114);

        // Streak badge
        sCtx.fillStyle = 'rgba(236, 107, 61, 0.15)';
        roundRect(sCtx, screenW - 124, 88, 100, 28, 14);
        sCtx.fill();
        sCtx.strokeStyle = 'rgba(236, 107, 61, 0.4)';
        sCtx.lineWidth = 1;
        sCtx.stroke();
        sCtx.fillStyle = C_ORANGE;
        sCtx.font = '600 12px -apple-system, sans-serif';
        sCtx.fillText('🔥 14-day streak', screenW - 116, 106);

        // --- LatticeLoader Pill (The actual mobile AI status indicator) ---
        const latticeY = 138;
        sCtx.fillStyle = '#15131f';
        roundRect(sCtx, 24, latticeY, screenW - 48, 52, 16);
        sCtx.fill();
        sCtx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
        sCtx.stroke();

        // 3x3 Animated Dot Grid
        const gridX = 40;
        const gridY = latticeY + 16;
        for (let r = 0; r < 3; r++) {
          for (let c = 0; c < 3; c++) {
            const dotPhase = (r * 3 + c + t * 6) % 9;
            const alpha = 0.25 + 0.75 * Math.max(0, Math.sin(dotPhase * 0.7));
            sCtx.fillStyle = 'rgba(255, 255, 255, ' + alpha + ')';
            sCtx.beginPath();
            sCtx.arc(gridX + c * 6, gridY + r * 6, 2, 0, Math.PI * 2);
            sCtx.fill();
          }
        }

        // LatticeLoader Label in pure white
        sCtx.fillStyle = '#FFFFFF';
        sCtx.font = '600 13px -apple-system, sans-serif';
        sCtx.fillText('Synthesizing routine & PR insights...', 68, latticeY + 31);
        sCtx.fillStyle = 'rgba(255, 255, 255, 0.85)';
        sCtx.font = '500 12px monospace';
        sCtx.fillText('1.5s', screenW - 68, latticeY + 31);

        // Today's Routine Hero Card
        const cardY = 208;
        sCtx.fillStyle = '#171424';
        roundRect(sCtx, 24, cardY, screenW - 48, 175, 20);
        sCtx.fill();
        sCtx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
        sCtx.stroke();

        sCtx.fillStyle = C_ORANGE;
        sCtx.font = '700 11px -apple-system, sans-serif';
        sCtx.fillText('TODAY’S PROTOCOL', 44, cardY + 32);

        sCtx.fillStyle = '#FFFFFF';
        sCtx.font = '700 20px -apple-system, sans-serif';
        sCtx.fillText('Hypertrophy Push', 44, cardY + 62);
        sCtx.fillStyle = 'rgba(255, 255, 255, 0.55)';
        sCtx.font = '400 13px -apple-system, sans-serif';
        sCtx.fillText('Chest • Anterior Delts • Triceps', 44, cardY + 84);

        // 3 stat pills inside card (Fixed background fill)
        const pillY = cardY + 110;
        // Pill 1: 4 Exercises
        sCtx.fillStyle = 'rgba(255, 255, 255, 0.08)';
        roundRect(sCtx, 44, pillY, 86, 34, 10);
        sCtx.fill();
        sCtx.fillStyle = '#FFFFFF';
        sCtx.font = '600 12px -apple-system, sans-serif';
        sCtx.fillText('4 Exercises', 52, pillY + 22);

        // Pill 2: 55 min
        sCtx.fillStyle = 'rgba(255, 255, 255, 0.08)';
        roundRect(sCtx, 138, pillY, 76, 34, 10);
        sCtx.fill();
        sCtx.fillStyle = '#FFFFFF';
        sCtx.fillText('55 min', 152, pillY + 22);

        // Pill 3: 420 kcal
        sCtx.fillStyle = 'rgba(255, 255, 255, 0.08)';
        roundRect(sCtx, 222, pillY, 84, 34, 10);
        sCtx.fill();
        sCtx.fillStyle = '#FFFFFF';
        sCtx.fillText('420 kcal', 236, pillY + 22);

        // 1RM Brzycki Card
        const bY = 402;
        sCtx.fillStyle = '#171424';
        roundRect(sCtx, 24, bY, screenW - 48, 135, 20);
        sCtx.fill();
        sCtx.strokeStyle = 'rgba(162, 139, 234, 0.25)';
        sCtx.stroke();

        sCtx.fillStyle = C_PURPLE;
        sCtx.font = '700 11px -apple-system, sans-serif';
        sCtx.fillText('1RM BRZYCKI PREDICTION', 44, bY + 30);

        sCtx.fillStyle = '#FFFFFF';
        sCtx.font = '700 24px -apple-system, sans-serif';
        sCtx.fillText('105.0 kg', 44, bY + 64);
        sCtx.fillStyle = '#4ADE80';
        sCtx.font = '600 13px -apple-system, sans-serif';
        sCtx.fillText('▲ +5.0 kg this block', 160, bY + 63);

        sCtx.fillStyle = 'rgba(255,255,255,0.6)';
        sCtx.font = '400 12px -apple-system, sans-serif';
        sCtx.fillText('Bench Press • Stimulus-to-Fatigue 1.84', 44, bY + 92);

        // Quick Macro snapshot bar
        const mY = 554;
        sCtx.fillStyle = '#171424';
        roundRect(sCtx, 24, mY, screenW - 48, 120, 20);
        sCtx.fill();
        sCtx.strokeStyle = 'rgba(255,255,255,0.08)';
        sCtx.stroke();
        sCtx.fillStyle = 'rgba(255,255,255,0.6)';
        sCtx.font = '600 11px -apple-system, sans-serif';
        sCtx.fillText('DAILY NUTRITION TARGET', 44, mY + 28);
        sCtx.fillStyle = '#FFFFFF';
        sCtx.font = '700 22px -apple-system, sans-serif';
        sCtx.fillText('2,480 / 2,850 kcal', 44, mY + 62);
        // Macro bar
        sCtx.fillStyle = 'rgba(255,255,255,0.1)';
        roundRect(sCtx, 44, mY + 78, screenW - 88, 8, 4);
        sCtx.fill();
        sCtx.fillStyle = C_PURPLE;
        roundRect(sCtx, 44, mY + 78, (screenW - 88) * 0.85, 8, 4);
        sCtx.fill();
      }

      // ================= SCENE 1: WORKOUTS / CATALOG =================
      else if (sceneIndex === 1) {
        // User requested: Workouts header on SAME ROW as Back button, no history icon!
        const headY = 82;
        sCtx.fillStyle = 'rgba(255, 255, 255, 0.08)';
        roundRect(sCtx, 24, headY - 14, 38, 38, 12);
        sCtx.fill();
        sCtx.strokeStyle = C_ORANGE;
        sCtx.lineWidth = 2;
        sCtx.beginPath();
        sCtx.moveTo(45, headY - 2);
        sCtx.lineTo(39, headY + 5);
        sCtx.lineTo(45, headY + 12);
        sCtx.stroke();

        sCtx.fillStyle = '#FFFFFF';
        sCtx.font = '700 24px -apple-system, sans-serif';
        sCtx.fillText('Workouts', 74, headY + 13);

        // Right side icons: Archive & Plus
        sCtx.strokeStyle = C_ORANGE;
        sCtx.lineWidth = 1.6;
        roundRect(sCtx, screenW - 86, headY - 8, 22, 18, 4);
        sCtx.stroke();
        sCtx.lineWidth = 2.4;
        sCtx.beginPath();
        sCtx.moveTo(screenW - 36, headY);
        sCtx.lineTo(screenW - 36, headY + 16);
        sCtx.moveTo(screenW - 44, headY + 8);
        sCtx.lineTo(screenW - 28, headY + 8);
        sCtx.stroke();

        // Category chips row
        const chipY = 132;
        const chips = ['All', 'Hypertrophy', 'Strength', 'Mobility'];
        let cx = 24;
        chips.forEach((c, idx) => {
          const isActive = idx === 0;
          const w = idx === 0 ? 46 : 96;
          sCtx.fillStyle = isActive ? C_ORANGE : 'rgba(255,255,255,0.06)';
          roundRect(sCtx, cx, chipY, w, 32, 16);
          sCtx.fill();
          sCtx.fillStyle = isActive ? '#000000' : 'rgba(255,255,255,0.7)';
          sCtx.font = '600 12px -apple-system, sans-serif';
          sCtx.fillText(c, cx + 12, chipY + 20);
          cx += w + 8;
        });

        // Workout Card 1: Hypertrophy Push
        const wcY1 = 186;
        sCtx.fillStyle = '#171424';
        roundRect(sCtx, 24, wcY1, screenW - 48, 148, 20);
        sCtx.fill();
        sCtx.strokeStyle = 'rgba(236, 107, 61, 0.3)';
        sCtx.lineWidth = 1;
        sCtx.stroke();

        sCtx.fillStyle = C_ORANGE;
        sCtx.font = '700 11px -apple-system, sans-serif';
        sCtx.fillText('4 EXERCISES • 55 MIN', 44, wcY1 + 28);
        sCtx.fillStyle = '#FFFFFF';
        sCtx.font = '700 18px -apple-system, sans-serif';
        sCtx.fillText('Hypertrophy Push Protocol', 44, wcY1 + 56);
        sCtx.fillStyle = 'rgba(255,255,255,0.55)';
        sCtx.font = '400 12px -apple-system, sans-serif';
        sCtx.fillText('Flat Bench Press • Incline Dumbbell • Cable Fly', 44, wcY1 + 78);

        sCtx.fillStyle = 'rgba(255,255,255,0.08)';
        roundRect(sCtx, 44, wcY1 + 96, 74, 24, 8);
        sCtx.fill();
        sCtx.fillStyle = '#FFFFFF';
        sCtx.font = '500 11px -apple-system, sans-serif';
        sCtx.fillText('4 Sets / ex', 52, wcY1 + 112);

        sCtx.fillStyle = 'rgba(255,255,255,0.08)';
        roundRect(sCtx, 126, wcY1 + 96, 84, 24, 8);
        sCtx.fill();
        sCtx.fillStyle = '#FFFFFF';
        sCtx.fillText('8 - 10 Reps', 136, wcY1 + 112);

        // Workout Card 2: Pull Power Routine
        const wcY2 = 352;
        sCtx.fillStyle = '#171424';
        roundRect(sCtx, 24, wcY2, screenW - 48, 148, 20);
        sCtx.fill();
        sCtx.strokeStyle = 'rgba(255,255,255,0.08)';
        sCtx.stroke();

        sCtx.fillStyle = '#6366F1';
        sCtx.font = '700 11px -apple-system, sans-serif';
        sCtx.fillText('5 EXERCISES • 60 MIN', 44, wcY2 + 28);
        sCtx.fillStyle = '#FFFFFF';
        sCtx.font = '700 18px -apple-system, sans-serif';
        sCtx.fillText('Pull Power Routine', 44, wcY2 + 56);
        sCtx.fillStyle = 'rgba(255,255,255,0.55)';
        sCtx.font = '400 12px -apple-system, sans-serif';
        sCtx.fillText('Barbell Rows • Lat Pulldowns • Hammer Curls', 44, wcY2 + 78);

        sCtx.fillStyle = 'rgba(255,255,255,0.08)';
        roundRect(sCtx, 44, wcY2 + 96, 74, 24, 8);
        sCtx.fill();
        sCtx.fillStyle = '#FFFFFF';
        sCtx.fillText('5 Sets / ex', 52, wcY2 + 112);

        // Workout Card 3: Leg Hypertrophy
        const wcY3 = 518;
        sCtx.fillStyle = '#171424';
        roundRect(sCtx, 24, wcY3, screenW - 48, 148, 20);
        sCtx.fill();
        sCtx.strokeStyle = 'rgba(255,255,255,0.08)';
        sCtx.stroke();
        sCtx.fillStyle = '#EAB308';
        sCtx.font = '700 11px -apple-system, sans-serif';
        sCtx.fillText('4 EXERCISES • 50 MIN', 44, wcY3 + 28);
        sCtx.fillStyle = '#FFFFFF';
        sCtx.font = '700 18px -apple-system, sans-serif';
        sCtx.fillText('Leg Hypertrophy & Quads', 44, wcY3 + 56);
      }

      // ================= SCENE 2: PROGRESS & ANALYTICS =================
      else if (sceneIndex === 2) {
        // Header with coral Back Chevron and Progress on same row
        const headY = 82;
        sCtx.fillStyle = 'rgba(255, 255, 255, 0.08)';
        roundRect(sCtx, 24, headY - 14, 38, 38, 12);
        sCtx.fill();
        sCtx.strokeStyle = C_CORAL;
        sCtx.lineWidth = 2;
        sCtx.beginPath();
        sCtx.moveTo(45, headY - 2);
        sCtx.lineTo(39, headY + 5);
        sCtx.lineTo(45, headY + 12);
        sCtx.stroke();

        sCtx.fillStyle = '#FFFFFF';
        sCtx.font = '700 24px -apple-system, sans-serif';
        sCtx.fillText('Progress', 74, headY + 13);

        // Segmented control pills with coral highlight!
        const segY = 132;
        const segs = ['Workouts', 'Nutrition', 'Water', 'BMI'];
        let sx = 24;
        segs.forEach((s, idx) => {
          const isActive = idx === 0;
          const w = (screenW - 48 - 18) / 4;
          sCtx.fillStyle = isActive ? C_CORAL : 'rgba(255,255,255,0.06)';
          roundRect(sCtx, sx, segY, w, 32, 10);
          sCtx.fill();
          if (isActive) {
            sCtx.strokeStyle = 'rgba(255, 51, 102, 0.5)';
            sCtx.stroke();
          }
          sCtx.fillStyle = isActive ? '#FFFFFF' : 'rgba(255,255,255,0.6)';
          sCtx.font = '600 12px -apple-system, sans-serif';
          sCtx.fillText(s, sx + 12, segY + 20);
          sx += w + 6;
        });

        // Apple Health Style Volume Chart Card
        const chartY = 184;
        sCtx.fillStyle = '#171424';
        roundRect(sCtx, 24, chartY, screenW - 48, 230, 20);
        sCtx.fill();
        sCtx.strokeStyle = 'rgba(255, 51, 102, 0.25)';
        sCtx.stroke();

        sCtx.fillStyle = 'rgba(255,255,255,0.55)';
        sCtx.font = '700 11px -apple-system, sans-serif';
        sCtx.fillText('DAILY AVERAGE', 44, chartY + 28);
        sCtx.fillStyle = '#FFFFFF';
        sCtx.font = '700 24px -apple-system, sans-serif';
        sCtx.fillText('520 kcal/day', 44, chartY + 58);
        sCtx.fillStyle = 'rgba(255,255,255,0.5)';
        sCtx.font = '400 12px -apple-system, sans-serif';
        sCtx.fillText('Target: 690 kcal/day', 44, chartY + 76);

        // Dashed target line
        sCtx.strokeStyle = 'rgba(255, 255, 255, 0.15)';
        sCtx.setLineDash([4, 4]);
        sCtx.beginPath();
        sCtx.moveTo(44, chartY + 115);
        sCtx.lineTo(screenW - 44, chartY + 115);
        sCtx.stroke();
        sCtx.setLineDash([]);
        // Target pill
        sCtx.fillStyle = 'rgba(255,255,255,0.1)';
        roundRect(sCtx, screenW - 100, chartY + 105, 56, 18, 9);
        sCtx.fill();
        sCtx.fillStyle = 'rgba(255,255,255,0.7)';
        sCtx.font = '600 9px -apple-system, sans-serif';
        sCtx.fillText('TARGET', screenW - 90, chartY + 117);

        // 7 Weekly Bars with rounded pill caps and 0 baseline dot
        const days = ['Wed', 'Thu', 'Fri', 'Sat', 'Sun', 'Mon', 'Tue'];
        const values = [520, 680, 0, 750, 420, 610, 0];
        const barAreaX = 44;
        const barAreaW = screenW - 88;
        const barSlotW = barAreaW / 7;
        const maxH = 80;
        const baselineY = chartY + 195;

        days.forEach((d, idx) => {
          const bx = barAreaX + idx * barSlotW + (barSlotW - 18) / 2;
          const val = values[idx];
          if (val === 0) {
            sCtx.fillStyle = 'rgba(255, 255, 255, 0.2)';
            roundRect(sCtx, bx + 5, baselineY - 4, 8, 4, 2);
            sCtx.fill();
          } else {
            const h = (val / 800) * maxH;
            sCtx.fillStyle = val >= 690 ? C_CORAL : 'rgba(255, 51, 102, 0.45)';
            roundRect(sCtx, bx, baselineY - h, 18, h, 9);
            sCtx.fill();
          }
          sCtx.fillStyle = 'rgba(255,255,255,0.45)';
          sCtx.font = '500 11px -apple-system, sans-serif';
          sCtx.fillText(d, bx + 1, baselineY + 16);
        });

        // 2-Card 50% Grid (Total Energy & Goal Met)
        const gridY = 432;
        const cardW = (screenW - 48 - 12) / 2;

        sCtx.fillStyle = '#171424';
        roundRect(sCtx, 24, gridY, cardW, 110, 18);
        sCtx.fill();
        sCtx.strokeStyle = 'rgba(255,255,255,0.08)';
        sCtx.stroke();
        sCtx.fillStyle = 'rgba(255,255,255,0.5)';
        sCtx.font = '700 11px -apple-system, sans-serif';
        sCtx.fillText('TOTAL ENERGY', 40, gridY + 28);
        sCtx.fillStyle = '#FFFFFF';
        sCtx.font = '700 22px -apple-system, sans-serif';
        sCtx.fillText('3,450 kcal', 40, gridY + 60);
        sCtx.fillStyle = 'rgba(255,255,255,0.55)';
        sCtx.font = '400 12px -apple-system, sans-serif';
        sCtx.fillText('4 workout sessions', 40, gridY + 82);

        // Card 2: GOAL MET
        roundRect(sCtx, 24 + cardW + 12, gridY, cardW, 110, 18);
        sCtx.fill();
        sCtx.stroke();
        sCtx.fillStyle = 'rgba(255,255,255,0.5)';
        sCtx.font = '700 11px -apple-system, sans-serif';
        sCtx.fillText('GOAL MET', 40 + cardW + 12, gridY + 28);
        sCtx.fillStyle = '#FFFFFF';
        sCtx.font = '700 22px -apple-system, sans-serif';
        sCtx.fillText('6 days', 40 + cardW + 12, gridY + 60);
        sCtx.fillStyle = '#4ADE80';
        sCtx.font = '600 12px -apple-system, sans-serif';
        sCtx.fillText('85% success rate', 40 + cardW + 12, gridY + 82);

        // Apple Activity Insights Card
        const insY = 560;
        sCtx.fillStyle = '#171424';
        roundRect(sCtx, 24, insY, screenW - 48, 105, 18);
        sCtx.fill();
        sCtx.strokeStyle = 'rgba(255, 51, 102, 0.2)';
        sCtx.stroke();
        sCtx.fillStyle = C_CORAL;
        sCtx.font = '700 11px -apple-system, sans-serif';
        sCtx.fillText('ACTIVITY INSIGHTS', 44, insY + 28);
        sCtx.fillStyle = '#FFFFFF';
        sCtx.font = '600 14px -apple-system, sans-serif';
        sCtx.fillText('Weekly volume up +14%', 44, insY + 54);
        sCtx.fillStyle = 'rgba(255,255,255,0.6)';
        sCtx.font = '400 12px -apple-system, sans-serif';
        sCtx.fillText('Consistent overload on bench and squat compound lifts.', 44, insY + 74);
      }

      // ================= SCENE 3: WATER INTAKE & HYDRATION =================
      else if (sceneIndex === 3) {
        // Header with cyan Back Chevron and Water Intake on same row
        const headY = 82;
        sCtx.fillStyle = 'rgba(255, 255, 255, 0.08)';
        roundRect(sCtx, 24, headY - 14, 38, 38, 12);
        sCtx.fill();
        sCtx.strokeStyle = C_CYAN;
        sCtx.lineWidth = 2;
        sCtx.beginPath();
        sCtx.moveTo(45, headY - 2);
        sCtx.lineTo(39, headY + 5);
        sCtx.lineTo(45, headY + 12);
        sCtx.stroke();

        sCtx.fillStyle = '#FFFFFF';
        sCtx.font = '700 24px -apple-system, sans-serif';
        sCtx.fillText('Water Intake', 74, headY + 13);

        // Circular Hydration Hero Card
        const hydroY = 144;
        sCtx.fillStyle = '#171424';
        roundRect(sCtx, 24, hydroY, screenW - 48, 280, 24);
        sCtx.fill();
        sCtx.strokeStyle = 'rgba(15, 182, 235, 0.25)';
        sCtx.stroke();

        const ringX = screenW / 2;
        const ringY = hydroY + 115;
        const ringR = 75;

        // Background track
        sCtx.strokeStyle = 'rgba(255, 255, 255, 0.06)';
        sCtx.lineWidth = 14;
        sCtx.beginPath();
        sCtx.arc(ringX, ringY, ringR, 0, Math.PI * 2);
        sCtx.stroke();

        // Active cyan progress arc (82%)
        sCtx.strokeStyle = C_CYAN;
        sCtx.lineCap = 'round';
        sCtx.beginPath();
        sCtx.arc(ringX, ringY, ringR, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * 0.82);
        sCtx.stroke();
        sCtx.lineCap = 'butt';

        // 52x52 Circular Container for Droplet Icon (User specific request!)
        sCtx.fillStyle = 'rgba(15, 182, 235, 0.15)';
        roundRect(sCtx, ringX - 26, ringY - 45, 52, 52, 26);
        sCtx.fill();
        sCtx.strokeStyle = 'rgba(15, 182, 235, 0.5)';
        sCtx.lineWidth = 1.4;
        sCtx.stroke();

        // Droplet inside container
        sCtx.fillStyle = C_CYAN;
        sCtx.beginPath();
        sCtx.moveTo(ringX, ringY - 34);
        sCtx.bezierCurveTo(ringX - 10, ringY - 18, ringX - 10, ringY - 8, ringX, ringY - 8);
        sCtx.bezierCurveTo(ringX + 10, ringY - 8, ringX + 10, ringY - 18, ringX, ringY - 34);
        sCtx.fill();

        // Center numbers
        sCtx.fillStyle = '#FFFFFF';
        sCtx.font = '700 28px -apple-system, sans-serif';
        sCtx.textAlign = 'center';
        sCtx.fillText('2,450 ml', ringX, ringY + 28);
        sCtx.fillStyle = 'rgba(255,255,255,0.55)';
        sCtx.font = '500 13px -apple-system, sans-serif';
        sCtx.fillText('Target 3,000 ml • 82%', ringX, ringY + 48);
        sCtx.textAlign = 'left';

        // Quick Add Buttons Row
        const btnY = hydroY + 208;
        const btnW = (screenW - 48 - 36) / 2;

        sCtx.fillStyle = 'rgba(15, 182, 235, 0.12)';
        roundRect(sCtx, 44, btnY, btnW, 46, 14);
        sCtx.fill();
        sCtx.strokeStyle = 'rgba(15, 182, 235, 0.4)';
        sCtx.stroke();
        sCtx.fillStyle = C_CYAN;
        sCtx.font = '700 14px -apple-system, sans-serif';
        sCtx.fillText('+250 ml', 44 + btnW / 2 - 28, btnY + 28);

        roundRect(sCtx, 44 + btnW + 12, btnY, btnW, 46, 14);
        sCtx.fill();
        sCtx.stroke();
        sCtx.fillText('+500 ml', 44 + btnW + 12 + btnW / 2 - 28, btnY + 28);

        // Today's Logs Section
        const logY = 444;
        sCtx.fillStyle = 'rgba(255,255,255,0.5)';
        sCtx.font = '700 12px -apple-system, sans-serif';
        sCtx.fillText('TODAY’S LOGS', 28, logY + 16);

        const logs = [
          { time: '1:45 PM', amount: '+500 ml', note: 'Post-Workout Hydration' },
          { time: '11:15 AM', amount: '+250 ml', note: 'Mid-Morning Water' },
          { time: '8:30 AM', amount: '+500 ml', note: 'Morning Hydration' },
        ];

        logs.forEach((item, idx) => {
          const ly = logY + 36 + idx * 64;
          sCtx.fillStyle = '#171424';
          roundRect(sCtx, 24, ly, screenW - 48, 54, 14);
          sCtx.fill();

          sCtx.fillStyle = 'rgba(15, 182, 235, 0.15)';
          roundRect(sCtx, 36, ly + 11, 32, 32, 16);
          sCtx.fill();
          sCtx.fillStyle = C_CYAN;
          sCtx.beginPath();
          sCtx.arc(52, ly + 27, 5, 0, Math.PI * 2);
          sCtx.fill();

          sCtx.fillStyle = '#FFFFFF';
          sCtx.font = '600 14px -apple-system, sans-serif';
          sCtx.fillText(item.amount, 78, ly + 26);
          sCtx.fillStyle = 'rgba(255,255,255,0.45)';
          sCtx.font = '400 11px -apple-system, sans-serif';
          sCtx.fillText(item.note, 78, ly + 42);

          sCtx.fillStyle = 'rgba(255,255,255,0.6)';
          sCtx.font = '500 12px monospace';
          sCtx.fillText(item.time, screenW - 90, ly + 32);
        });
      }

      // ================= SCENE 4: NUTRITION, BMI & QUICK ACTIONS =================
      else if (sceneIndex === 4) {
        const headY = 82;
        sCtx.fillStyle = '#FFFFFF';
        sCtx.font = '700 24px -apple-system, sans-serif';
        sCtx.fillText('Profile & Health', 24, headY + 13);

        // BMI Metric Section Card
        const bmiY = 134;
        sCtx.fillStyle = '#171424';
        roundRect(sCtx, 24, bmiY, screenW - 48, 175, 20);
        sCtx.fill();
        sCtx.strokeStyle = 'rgba(162, 139, 234, 0.25)';
        sCtx.stroke();

        sCtx.fillStyle = 'rgba(255,255,255,0.55)';
        sCtx.font = '700 11px -apple-system, sans-serif';
        sCtx.fillText('BODY MASS INDEX (BMI)', 44, bmiY + 28);
        sCtx.fillStyle = '#FFFFFF';
        sCtx.font = '700 28px -apple-system, sans-serif';
        sCtx.fillText('30.2', 44, bmiY + 64);

        // Active Category badge in purple #A28BEA (as requested)
        sCtx.fillStyle = 'rgba(162, 139, 234, 0.15)';
        roundRect(sCtx, 120, bmiY + 44, 76, 26, 8);
        sCtx.fill();
        sCtx.strokeStyle = C_PURPLE;
        sCtx.lineWidth = 1;
        sCtx.stroke();
        sCtx.fillStyle = C_PURPLE;
        sCtx.font = '700 12px -apple-system, sans-serif';
        sCtx.fillText('Obese', 138, bmiY + 61);

        // BMI Slider Track & Thumb in purple #A28BEA (as requested)
        const trackY = bmiY + 104;
        const trackW = screenW - 88;
        sCtx.fillStyle = 'rgba(255, 255, 255, 0.15)';
        roundRect(sCtx, 44, trackY, trackW, 6, 3);
        sCtx.fill();
        sCtx.fillStyle = C_PURPLE;
        roundRect(sCtx, 44, trackY, trackW * 0.9, 6, 3);
        sCtx.fill();
        sCtx.fillStyle = '#FFFFFF';
        sCtx.beginPath();
        sCtx.arc(44 + trackW * 0.9, trackY + 3, 10, 0, Math.PI * 2);
        sCtx.fill();
        sCtx.strokeStyle = C_PURPLE;
        sCtx.lineWidth = 3;
        sCtx.stroke();

        sCtx.fillStyle = 'rgba(255,255,255,0.45)';
        sCtx.font = '500 11px -apple-system, sans-serif';
        sCtx.fillText('Underweight', 44, trackY + 28);
        sCtx.fillText('Normal', 125, trackY + 28);
        sCtx.fillText('Overweight', 205, trackY + 28);
        sCtx.fillStyle = C_PURPLE;
        sCtx.font = '700 11px -apple-system, sans-serif';
        sCtx.fillText('Obese', screenW - 80, trackY + 28);

        // --- Quick Actions Sheet ---
        const qaY = 330;
        sCtx.fillStyle = '#14121d';
        roundRect(sCtx, 16, qaY, screenW - 32, 280, 28);
        sCtx.fill();
        sCtx.strokeStyle = 'rgba(162, 139, 234, 0.35)';
        sCtx.lineWidth = 1.2;
        sCtx.stroke();

        sCtx.fillStyle = 'rgba(255, 255, 255, 0.2)';
        roundRect(sCtx, (screenW - 40) / 2, qaY + 10, 40, 5, 2.5);
        sCtx.fill();

        sCtx.fillStyle = '#FFFFFF';
        sCtx.font = '700 18px -apple-system, sans-serif';
        sCtx.fillText('Quick Actions', 36, qaY + 44);

        // 3 Action Buttons with Purple #A28BEA circles (User requested!)
        const actions = [
          { name: 'AI Camera', icon: '📷' },
          { name: 'Barcode', icon: '||||' },
          { name: 'Manual', icon: '✏️' },
        ];
        const actSlotW = (screenW - 72) / 3;

        actions.forEach((act, idx) => {
          const ax = 36 + idx * actSlotW + actSlotW / 2;
          const circleY = qaY + 110;

          sCtx.fillStyle = C_PURPLE;
          sCtx.beginPath();
          sCtx.arc(ax, circleY, 28, 0, Math.PI * 2);
          sCtx.fill();

          sCtx.fillStyle = '#FFFFFF';
          sCtx.font = '700 16px -apple-system, sans-serif';
          sCtx.textAlign = 'center';
          sCtx.fillText(act.icon, ax, circleY + 6);

          sCtx.fillStyle = '#FFFFFF';
          sCtx.font = '600 13px -apple-system, sans-serif';
          sCtx.fillText(act.name, ax, circleY + 48);
          sCtx.textAlign = 'left';
        });

        // AI Assistant Bar below actions
        const aiBarY = qaY + 195;
        sCtx.fillStyle = 'rgba(162, 139, 234, 0.12)';
        roundRect(sCtx, 36, aiBarY, screenW - 72, 54, 16);
        sCtx.fill();
        sCtx.strokeStyle = 'rgba(162, 139, 234, 0.4)';
        sCtx.stroke();

        sCtx.fillStyle = C_PURPLE;
        sCtx.font = '700 14px -apple-system, sans-serif';
        sCtx.fillText('✨ AI Coach Assistant', 52, aiBarY + 32);
        sCtx.fillStyle = 'rgba(255,255,255,0.7)';
        sCtx.font = '500 12px -apple-system, sans-serif';
        sCtx.fillText('Ready to optimize routines', screenW - 190, aiBarY + 32);
      }

      sCtx.restore();

      // Bottom Tab Bar
      const tabY = screenH - 80;
      sCtx.fillStyle = 'rgba(12, 10, 18, 0.94)';
      sCtx.fillRect(0, tabY, screenW, 80);
      sCtx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
      sCtx.lineWidth = 1;
      sCtx.beginPath();
      sCtx.moveTo(0, tabY);
      sCtx.lineTo(screenW, tabY);
      sCtx.stroke();

      const tabs = [
        { label: 'Today', icon: '⚡' },
        { label: 'Workouts', icon: '🏋️' },
        { label: 'Progress', icon: '📈' },
        { label: 'Profile', icon: '👤' },
      ];
      const tabSlotW = screenW / 4;
      tabs.forEach((tab, idx) => {
        const tx = idx * tabSlotW + tabSlotW / 2;
        let isActive = false;
        let activeColor = '#FFFFFF';
        if (sceneIndex === 0 && idx === 0) { isActive = true; activeColor = C_ORANGE; }
        if (sceneIndex === 1 && idx === 1) { isActive = true; activeColor = C_ORANGE; }
        if (sceneIndex === 2 && idx === 2) { isActive = true; activeColor = C_CORAL; }
        if ((sceneIndex === 3 || sceneIndex === 4) && idx === 3) { isActive = true; activeColor = C_PURPLE; }

        sCtx.textAlign = 'center';
        sCtx.font = '16px -apple-system, sans-serif';
        sCtx.fillText(tab.icon, tx, tabY + 30);

        sCtx.fillStyle = isActive ? activeColor : 'rgba(255, 255, 255, 0.4)';
        sCtx.font = isActive ? '700 11px -apple-system, sans-serif' : '500 11px -apple-system, sans-serif';
        sCtx.fillText(tab.label, tx, tabY + 48);
        sCtx.textAlign = 'left';
      });

      // Bottom Home Indicator Bar
      sCtx.fillStyle = '#FFFFFF';
      roundRect(sCtx, (screenW - 140) / 2, screenH - 12, 140, 4, 2);
      sCtx.fill();

      sCtx.restore();
    }

    // Main 3D Perspective Render with Subdivided 3D Quad Projection
    function renderFrame(frame) {
      const t = frame / fps;

      // Dark obsidian background
      ctx.fillStyle = '#07060b';
      ctx.fillRect(0, 0, 1280, 720);

      // Diffused Laser Aura Glow behind monitor
      const glowGrad1 = ctx.createRadialGradient(640, 360, 40, 640, 360, 560);
      glowGrad1.addColorStop(0, 'rgba(99, 102, 241, 0.32)');
      glowGrad1.addColorStop(0.35, 'rgba(162, 139, 234, 0.18)');
      glowGrad1.addColorStop(0.65, 'rgba(255, 51, 102, 0.10)');
      glowGrad1.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = glowGrad1;
      ctx.fillRect(0, 0, 1280, 720);

      // Subtle dynamic 3D camera angles
      const hoverY = Math.sin(t * 1.6) * 10;
      const yaw = -0.38 + Math.sin(t * 0.8) * 0.05;   // ~-22 deg yaw (dramatic 3D angle!)
      const pitch = 0.16 + Math.cos(t * 0.8) * 0.03; // ~9 deg pitch

      // Draw mobile screen contents
      drawMobileScreen(t);

      // Ground Reflection Shadow
      ctx.save();
      ctx.translate(650, 650);
      ctx.scale(1.2, 0.22);
      const shadowGrad = ctx.createRadialGradient(0, 0, 10, 0, 0, 280);
      shadowGrad.addColorStop(0, 'rgba(0, 0, 0, 0.95)');
      shadowGrad.addColorStop(0.5, 'rgba(15, 12, 26, 0.6)');
      shadowGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = shadowGrad;
      ctx.beginPath();
      ctx.arc(0, 0, 280, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Render 3D Perspective Smartphone using 3D Slice Projection
      // Perspective parameter: fov distance
      const fov = 900;
      const centerX = 640;
      const centerY = 350 + hoverY;
      const phoneScale = 0.66;
      const phoneW = screenW * phoneScale;
      const phoneH = screenH * phoneScale;

      const numSlices = 40;
      const sliceW = screenW / numSlices;

      // Draw Titanium Chassis Back & 3D Side Edge
      // The side edge extends in Z toward the viewer
      const depthZ = 22;
      ctx.save();
      ctx.fillStyle = '#1e1c2b';
      // Side edge band
      ctx.beginPath();
      for (let s = 0; s <= numSlices; s++) {
        const u = s / numSlices - 0.5;
        const x3d = u * phoneW;
        const z3d = x3d * Math.sin(yaw);
        const pz = fov / (fov + z3d);
        const px = centerX + x3d * Math.cos(yaw) * pz;
        const pyTop = centerY - (phoneH / 2) * pz + (x3d * Math.sin(pitch) * 0.3);
        const pyBot = centerY + (phoneH / 2) * pz + (x3d * Math.sin(pitch) * 0.3);
        if (s === 0) ctx.moveTo(px, pyTop);
        else ctx.lineTo(px, pyTop);
      }
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      // Draw Phone 3D Slices with true foreshortening!
      ctx.save();
      for (let s = 0; s < numSlices; s++) {
        const u = (s + 0.5) / numSlices - 0.5;
        const x3d = u * phoneW;
        const z3d = x3d * Math.sin(yaw);
        const pz = fov / (fov + z3d);

        // Screen projected position
        const px = centerX + x3d * Math.cos(yaw) * pz;
        const py = centerY + (x3d * Math.sin(pitch) * 0.35);
        const sliceProjW = (phoneW / numSlices) * Math.cos(yaw) * pz + 1.2;
        const sliceProjH = phoneH * pz;

        // Bezel border
        ctx.fillStyle = '#2d293d';
        ctx.fillRect(px - sliceProjW / 2, py - sliceProjH / 2 - 6 * pz, sliceProjW, sliceProjH + 12 * pz);

        // Screen slice
        const sx = s * sliceW;
        ctx.drawImage(
          sCanvas,
          sx, 0, sliceW, screenH,
          px - sliceProjW / 2, py - sliceProjH / 2, sliceProjW, sliceProjH
        );

        // Specular glass reflection sheen
        const sheenAlpha = Math.max(0, 0.22 - Math.abs(u + 0.15) * 0.45);
        if (sheenAlpha > 0) {
          ctx.fillStyle = 'rgba(255, 255, 255, ' + sheenAlpha + ')';
          ctx.fillRect(px - sliceProjW / 2, py - sliceProjH / 2, sliceProjW, sliceProjH);
        }
      }
      ctx.restore();

      // Outer Metallic Bezel Specular Stroke
      ctx.save();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      for (let s = 0; s <= numSlices; s += 2) {
        const u = s / numSlices - 0.5;
        const x3d = u * phoneW;
        const z3d = x3d * Math.sin(yaw);
        const pz = fov / (fov + z3d);
        const px = centerX + x3d * Math.cos(yaw) * pz;
        const pyTop = centerY - (phoneH / 2 + 5) * pz + (x3d * Math.sin(pitch) * 0.35);
        if (s === 0) ctx.moveTo(px, pyTop);
        else ctx.lineTo(px, pyTop);
      }
      ctx.stroke();
      ctx.restore();

      // Floating 3D Holographic HUD Cards orbiting the phone
      // Left Floating HUD Badge (AI Coach & 1RM)
      const hud1X = 180 + Math.sin(t * 1.5) * 10;
      const hud1Y = 220 + Math.cos(t * 1.8) * 8;
      ctx.save();
      ctx.fillStyle = 'rgba(23, 20, 36, 0.90)';
      roundRect(ctx, hud1X, hud1Y, 220, 72, 18);
      ctx.fill();
      ctx.strokeStyle = 'rgba(162, 139, 234, 0.55)';
      ctx.lineWidth = 1.2;
      ctx.stroke();

      ctx.fillStyle = C_PURPLE;
      ctx.font = '700 11px -apple-system, sans-serif';
      ctx.fillText('⚡ AI PROTOCOL READY', hud1X + 18, hud1Y + 28);
      ctx.fillStyle = '#FFFFFF';
      ctx.font = '600 14px -apple-system, sans-serif';
      ctx.fillText('1RM Benchmark +5.0 kg', hud1X + 18, hud1Y + 52);
      ctx.restore();

      // Right Floating HUD Badge (Progress Analytics)
      const hud2X = 870 + Math.cos(t * 1.4) * 10;
      const hud2Y = 390 + Math.sin(t * 1.7) * 8;
      ctx.save();
      ctx.fillStyle = 'rgba(23, 20, 36, 0.90)';
      roundRect(ctx, hud2X, hud2Y, 230, 72, 18);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 51, 102, 0.55)';
      ctx.lineWidth = 1.2;
      ctx.stroke();

      ctx.fillStyle = C_CORAL;
      ctx.font = '700 11px -apple-system, sans-serif';
      ctx.fillText('📈 LIVE ANALYTICS', hud2X + 18, hud2Y + 28);
      ctx.fillStyle = '#FFFFFF';
      ctx.font = '600 14px -apple-system, sans-serif';
      ctx.fillText('Volume +14% • Goal Hit 6/7', hud2X + 18, hud2Y + 52);
      ctx.restore();

      // Bottom Left Floating Hydration Pill
      const hud3X = 220 + Math.cos(t * 1.3) * 8;
      const hud3Y = 470 + Math.sin(t * 1.5) * 8;
      ctx.save();
      ctx.fillStyle = 'rgba(23, 20, 36, 0.90)';
      roundRect(ctx, hud3X, hud3Y, 200, 58, 16);
      ctx.fill();
      ctx.strokeStyle = 'rgba(15, 182, 235, 0.5)';
      ctx.lineWidth = 1.2;
      ctx.stroke();

      ctx.fillStyle = C_CYAN;
      ctx.font = '700 11px -apple-system, sans-serif';
      ctx.fillText('💧 HYDRATION LOGGED', hud3X + 16, hud3Y + 24);
      ctx.fillStyle = '#FFFFFF';
      ctx.font = '600 13px -apple-system, sans-serif';
      ctx.fillText('2,450 / 3,000 ml (82%)', hud3X + 16, hud3Y + 45);
      ctx.restore();

      // Top Status Pill Watermark
      ctx.fillStyle = 'rgba(255, 255, 255, 0.4)';
      ctx.font = '600 12px -apple-system, sans-serif';
      ctx.fillText('GYMFLOW MOBILE SYSTEM • 3D MOTION PERSPECTIVE DEMO', 44, 46);
    }

    // Video Recording with MediaRecorder
    const stream = canvas.captureStream(fps);
    const rec = new MediaRecorder(stream, {
      mimeType: 'video/webm;codecs=vp8',
      videoBitsPerSecond: 8000000
    });

    const chunks = [];
    rec.ondataavailable = e => { if (e.data.size > 0) chunks.push(e.data); };
    rec.onstop = async () => {
      const blob = new Blob(chunks, { type: 'video/webm' });
      await fetch('/save-video', { method: 'POST', body: blob });
      window.close();
    };

    rec.start();

    let curFrame = 0;
    function loop() {
      renderFrame(curFrame);
      curFrame++;
      if (curFrame < totalFrames) {
        requestAnimationFrame(loop);
      } else {
        rec.stop();
      }
    }
    requestAnimationFrame(loop);
  </script>
</body>
</html>`;

const server = http.createServer((req, res) => {
  if (req.url === '/render') {
    res.writeHead(200, { 'Content-Type': 'text/html' });
    res.end(htmlContent);
  } else if (req.url === '/save-video' && req.method === 'POST') {
    const chunks = [];
    req.on('data', c => chunks.push(c));
    req.on('end', () => {
      const buffer = Buffer.concat(chunks);
      const rawWebmPath = path.join(__dirname, 'raw_motion.webm');
      fs.writeFileSync(rawWebmPath, buffer);
      console.log('Saved raw_motion.webm (' + buffer.length + ' bytes)');

      console.log('Encoding MP4 via ffmpeg...');
      const ffmpeg = spawn('ffmpeg', [
        '-y',
        '-i', rawWebmPath,
        '-c:v', 'libx264',
        '-profile:v', 'high',
        '-level', '4.0',
        '-pix_fmt', 'yuv420p',
        '-crf', '18',
        '-movflags', '+faststart',
        FINAL_MP4
      ]);

      ffmpeg.on('close', code => {
        if (code === 0 && fs.existsSync(FINAL_MP4)) {
          const stats = fs.statSync(FINAL_MP4);
          console.log('SUCCESS! Produced ' + FINAL_MP4 + ' (' + stats.size + ' bytes)');

          const assetMp4 = path.join(__dirname, '..', 'src', 'assets', 'gymflow-demo.mp4');
          fs.copyFileSync(FINAL_MP4, assetMp4);
          console.log('Copied to ' + assetMp4);

          try { fs.unlinkSync(rawWebmPath); } catch {}
          res.writeHead(200);
          res.end('OK');
          server.close();
          process.exit(0);
        } else {
          console.error('ffmpeg failed with code ' + code);
          res.writeHead(500);
          res.end('Error');
          server.close();
          process.exit(1);
        }
      });
    });
  }
});

server.listen(PORT, () => {
  console.log('Server running on port ' + PORT + ', launching Chrome headless...');
  const chromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
  const chrome = spawn(chromePath, [
    '--headless=new',
    '--no-sandbox',
    '--disable-gpu',
    '--window-size=1280,720',
    '--use-fake-ui-for-media-stream',
    '--autoplay-policy=no-user-gesture-required',
    'http://localhost:' + PORT + '/render'
  ]);

  chrome.on('error', err => {
    console.error('Failed to spawn Chrome:', err);
    process.exit(1);
  });
});
