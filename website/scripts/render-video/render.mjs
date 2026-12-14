import http from 'http';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { spawn } from 'child_process';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = 9876;
const CHROME_PORT = 9244;
const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const TOTAL_FRAMES = 780; // 26.0s at 30fps
const FPS = 30;

const FRAMES_DIR = path.join(__dirname, 'frames');
const ASSETS_DIR = path.resolve(__dirname, '../../src/assets');
const PUBLIC_DIR = path.resolve(__dirname, '../../public');

async function main() {
  console.log('🚀 Starting GymFlow Motion Graphics Video Renderer...');

  // Ensure directories exist
  if (!fs.existsSync(FRAMES_DIR)) {
    fs.mkdirSync(FRAMES_DIR, { recursive: true });
  }

  // 1. Start HTTP Server for animation.html
  const server = http.createServer((req, res) => {
    let filePath = path.join(__dirname, 'animation.html');
    if (fs.existsSync(filePath)) {
      res.writeHead(200, { 'Content-Type': 'text/html' });
      fs.createReadStream(filePath).pipe(res);
    } else {
      res.writeHead(404);
      res.end('Not found');
    }
  });

  await new Promise((resolve) => server.listen(PORT, resolve));
  console.log(`✓ Local animation server running at http://localhost:${PORT}`);

  // 2. Launch Google Chrome headless
  const chrome = spawn(CHROME_PATH, [
    '--headless=new',
    `--remote-debugging-port=${CHROME_PORT}`,
    '--disable-gpu',
    '--no-sandbox',
    '--window-size=1280,720',
    '--hide-scrollbars'
  ]);

  await new Promise((r) => setTimeout(r, 1800));

  let ws = null;
  try {
    const listRes = await fetch(`http://localhost:${CHROME_PORT}/json`);
    const targets = await listRes.json();
    const pageTarget = targets.find((t) => t.type === 'page') || targets[0];

    ws = new WebSocket(pageTarget.webSocketDebuggerUrl);
    await new Promise((resolve) => ws.addEventListener('open', resolve));

    let msgId = 1;
    const sendCDP = (method, params = {}) =>
      new Promise((resolve, reject) => {
        const id = msgId++;
        const handler = (evt) => {
          const data = JSON.parse(evt.data);
          if (data.id === id) {
            ws.removeEventListener('message', handler);
            if (data.error) reject(data.error);
            else resolve(data.result);
          }
        };
        ws.addEventListener('message', handler);
        ws.send(JSON.stringify({ id, method, params }));
      });

    await sendCDP('Page.enable');
    await sendCDP('Runtime.enable');
    await sendCDP('Page.navigate', { url: `http://localhost:${PORT}/` });

    await new Promise((r) => setTimeout(r, 1200));

    // Ensure fonts and canvas are ready
    await sendCDP('Runtime.evaluate', {
      expression: 'document.fonts.ready'
    });

    console.log(`✓ Rendering ${TOTAL_FRAMES} frames (1280x720 @ ${FPS}fps)...`);
    const startTime = Date.now();

    for (let f = 0; f < TOTAL_FRAMES; f++) {
      // Step animation
      await sendCDP('Runtime.evaluate', {
        expression: `window.renderFrame(${f}, ${TOTAL_FRAMES})`
      });

      // Capture screenshot
      const shot = await sendCDP('Page.captureScreenshot', {
        format: 'jpeg',
        quality: 95
      });

      const framePath = path.join(
        FRAMES_DIR,
        `frame_${String(f).padStart(4, '0')}.jpg`
      );
      fs.writeFileSync(framePath, Buffer.from(shot.data, 'base64'));

      if (f % 60 === 0 || f === TOTAL_FRAMES - 1) {
        const pct = (((f + 1) / TOTAL_FRAMES) * 100).toFixed(1);
        const elapsed = ((Date.now() - startTime) / 1000).toFixed(1);
        const rate = ((f + 1) / (Date.now() - startTime) * 1000).toFixed(1);
        console.log(`  Frame ${f + 1}/${TOTAL_FRAMES} (${pct}%) — ${elapsed}s elapsed [${rate} fps]`);
      }
    }

    console.log(`✓ All ${TOTAL_FRAMES} frames captured in ${((Date.now() - startTime) / 1000).toFixed(1)}s!`);

    // 3. Save Poster Frame (Scene 3 / frame 220 or Scene 7 / frame 640)
    const posterSource = path.join(FRAMES_DIR, 'frame_0640.jpg');
    if (fs.existsSync(posterSource)) {
      const posterDest1 = path.join(ASSETS_DIR, 'gymflow-demo-poster.jpg');
      const posterDest2 = path.join(PUBLIC_DIR, 'gymflow-demo-poster.jpg');
      fs.copyFileSync(posterSource, posterDest1);
      fs.copyFileSync(posterSource, posterDest2);
      console.log(`✓ Poster image saved to ${posterDest1}`);
    }

    // 4. Encode MP4 (H.264, web-optimized, faststart)
    console.log('🎬 Encoding MP4 with ffmpeg...');
    const mp4Out1 = path.join(ASSETS_DIR, 'gymflow-demo.mp4');
    const mp4Out2 = path.join(PUBLIC_DIR, 'gymflow-demo.mp4');

    await runCommand(
      `ffmpeg -y -framerate ${FPS} -i "${path.join(FRAMES_DIR, 'frame_%04d.jpg')}" ` +
      `-c:v libx264 -profile:v high -level 4.0 -pix_fmt yuv420p -crf 21 -preset slow ` +
      `-movflags +faststart "${mp4Out1}"`
    );
    fs.copyFileSync(mp4Out1, mp4Out2);
    console.log(`✓ MP4 encoded successfully: ${(fs.statSync(mp4Out1).size / (1024 * 1024)).toFixed(2)} MB`);

    // 5. Encode WebM (VP9, web-optimized)
    console.log('🎬 Encoding WebM (VP9) with ffmpeg...');
    const webmOut1 = path.join(ASSETS_DIR, 'gymflow-demo.webm');
    const webmOut2 = path.join(PUBLIC_DIR, 'gymflow-demo.webm');

    await runCommand(
      `ffmpeg -y -framerate ${FPS} -i "${path.join(FRAMES_DIR, 'frame_%04d.jpg')}" ` +
      `-c:v libvpx-vp9 -b:v 0 -crf 28 -deadline good -cpu-used 2 "${webmOut1}"`
    );
    fs.copyFileSync(webmOut1, webmOut2);
    console.log(`✓ WebM encoded successfully: ${(fs.statSync(webmOut1).size / (1024 * 1024)).toFixed(2)} MB`);

    // 6. Cleanup frames to save disk space
    console.log('🧹 Cleaning up intermediate frames...');
    for (const file of fs.readdirSync(FRAMES_DIR)) {
      fs.unlinkSync(path.join(FRAMES_DIR, file));
    }
    fs.rmdirSync(FRAMES_DIR);
    console.log('✓ Cleanup complete.');

  } finally {
    if (ws) ws.close();
    chrome.kill('SIGKILL');
    server.close();
    console.log('🎉 Rendering pipeline finished!');
  }
}

function runCommand(cmd) {
  return new Promise((resolve, reject) => {
    const child = spawn(cmd, { shell: true, stdio: 'inherit' });
    child.on('close', (code) => {
      if (code === 0) resolve();
      else reject(new Error(`Command failed with code ${code}`));
    });
  });
}

main().catch((err) => {
  console.error('❌ Render error:', err);
  process.exit(1);
});
