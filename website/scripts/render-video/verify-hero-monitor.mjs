import { spawn } from 'child_process';
import fs from 'fs';
import http from 'http';

const ARTIFACT_DIR = 'C:/Users/Christian/.gemini/antigravity/brain/4b837002-e20d-4260-8918-a007b7439d13';

async function verifyHeroMonitor() {
  const chrome = spawn('C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', [
    '--headless=new',
    '--remote-debugging-port=9270',
    '--use-gl=angle',
    '--use-angle=swiftshader',
    '--enable-unsafe-webgpu',
    '--no-sandbox',
    '--window-size=1440,900'
  ]);

  await new Promise(r => setTimeout(r, 1500));

  try {
    const list = await new Promise((res, rej) => {
      http.get('http://localhost:9270/json', r => {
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
    await new Promise(r => setTimeout(r, 2500));

    const info = await send('Runtime.evaluate', {
      expression: `(() => ({
        title: document.querySelector('.tracker-window-title')?.textContent,
        heading: document.querySelector('.tracker-heading')?.textContent,
        rows: Array.from(document.querySelectorAll('.tracker-row-title')).map(el => el.textContent),
        navs: Array.from(document.querySelectorAll('.tracker-nav-item')).map(el => el.textContent)
      }))()`,
      returnByValue: true
    });
    console.log('Tracker Monitor DOM:', JSON.stringify(info.result.value, null, 2));

    const shot = await send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(`${ARTIFACT_DIR}/verify_tracker_monitor_hero.png`, Buffer.from(shot.data, 'base64'));
    console.log('✓ verify_tracker_monitor_hero.png saved');

    ws.close();
  } finally {
    chrome.kill();
  }
}

verifyHeroMonitor().catch(err => {
  console.error(err);
  process.exit(1);
});
