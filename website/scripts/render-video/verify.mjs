import { spawn } from 'child_process';
import fs from 'fs';
import http from 'http';

async function verify() {
  console.log('🔍 Launching verification QA capture...');
  const chrome = spawn('C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', [
    '--headless=new',
    '--remote-debugging-port=9251',
    '--disable-gpu',
    '--no-sandbox',
    '--window-size=1440,900'
  ]);

  await new Promise(r => setTimeout(r, 1600));

  try {
    const list = await new Promise((res, rej) => {
      http.get('http://localhost:9251/json', r => {
        let b = ''; r.on('data', c => b += c); r.on('end', () => res(JSON.parse(b)));
      }).on('error', rej);
    });
    const ws = new WebSocket(list[0].webSocketDebuggerUrl);
    await new Promise(r => ws.addEventListener('open', r));

    let msgId = 1;
    const send = (method, params = {}) => new Promise(res => {
      const id = msgId++;
      const h = evt => {
        const d = JSON.parse(evt.data);
        if (d.id === id) { ws.removeEventListener('message', h); res(d.result); }
      };
      ws.addEventListener('message', h);
      ws.send(JSON.stringify({ id, method, params }));
    });

    await send('Page.enable');
    await send('Runtime.enable');
    await send('Page.navigate', { url: 'http://localhost:5173/' });

    // Wait for animation mount & video ready
    await new Promise(r => setTimeout(r, 3500));

    // Wait for video element
    const videoStats = await send('Runtime.evaluate', {
      expression: `(() => {
        const v = document.querySelector('video.hero-motion-video');
        if (!v) return { exists: false };
        return {
          exists: true,
          paused: v.paused,
          currentTime: v.currentTime,
          videoWidth: v.videoWidth,
          videoHeight: v.videoHeight,
          currentSrc: v.currentSrc,
          readyState: v.readyState
        };
      })()`,
      returnByValue: true
    });
    console.log('Video diagnostics:', videoStats.result ? videoStats.result.value : videoStats);

    // Capture Hero Section
    const heroShot = await send('Page.captureScreenshot', {
      format: 'png',
      clip: { x: 0, y: 0, width: 1440, height: 860, scale: 1 }
    });
    fs.writeFileSync('C:/Users/Christian/.gemini/antigravity/brain/4b837002-e20d-4260-8918-a007b7439d13/verify_hero_monitor_video.png', Buffer.from(heroShot.data, 'base64'));
    console.log('✓ Full hero screenshot saved to verify_hero_monitor_video.png');

    // Get monitor bounding rect
    const boxRes = await send('Runtime.evaluate', {
      expression: `(() => {
        const el = document.querySelector('.hero-monitor-screen') || document.querySelector('.hero-monitor-wrapper');
        if (!el) return null;
        const r = el.getBoundingClientRect();
        return { x: r.x, y: r.y, width: r.width, height: r.height };
      })()`,
      returnByValue: true
    });

    const boxVal = boxRes.result ? boxRes.result.value : boxRes.value;
    if (boxVal) {
      console.log('Monitor box:', boxVal);
      const mShot = await send('Page.captureScreenshot', {
        format: 'png',
        clip: {
          x: Math.max(0, Math.floor(boxVal.x - 30)),
          y: Math.max(0, Math.floor(boxVal.y - 30)),
          width: Math.ceil(boxVal.width + 60),
          height: Math.ceil(boxVal.height + 60),
          scale: 1
        }
      });
      fs.writeFileSync('C:/Users/Christian/.gemini/antigravity/brain/4b837002-e20d-4260-8918-a007b7439d13/verify_monitor_closeup.png', Buffer.from(mShot.data, 'base64'));
      console.log('✓ Monitor closeup screenshot saved to verify_monitor_closeup.png');
    }

    ws.close();
  } finally {
    chrome.kill('SIGKILL');
  }
}
verify().catch(console.error);
