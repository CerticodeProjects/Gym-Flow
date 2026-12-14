import { spawn } from 'child_process';
import fs from 'fs';
import http from 'http';

const ARTIFACT_DIR = 'C:/Users/Christian/.gemini/antigravity/brain/4b837002-e20d-4260-8918-a007b7439d13';

async function verifySpecularButtons() {
  console.log('🚀 Verifying SpecularButton integration across Admin Dashboard...');
  const chrome = spawn('C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', [
    '--headless=new',
    '--remote-debugging-port=9267',
    '--use-gl=angle',
    '--use-angle=swiftshader',
    '--enable-unsafe-webgpu',
    '--no-sandbox',
    '--window-size=1440,950'
  ]);

  await new Promise(r => setTimeout(r, 1600));

  try {
    const list = await new Promise((res, rej) => {
      http.get('http://localhost:9267/json', r => {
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

    // 1. Check AdminLogin first
    await send('Page.navigate', { url: 'http://localhost:5173/#admin' });
    await new Promise(r => setTimeout(r, 900));
    await send('Runtime.evaluate', {
      expression: `localStorage.removeItem('gymflow_admin_auth')`
    });
    await send('Page.reload', { ignoreCache: true });
    await new Promise(r => setTimeout(r, 1500));

    const loginCheck = await send('Runtime.evaluate', {
      expression: `(() => {
        const btns = Array.from(document.querySelectorAll('.specular-button'));
        return { count: btns.length, texts: btns.map(b => b.innerText.trim()) };
      })()`,
      returnByValue: true
    });
    console.log('AdminLogin SpecularButtons:', loginCheck.result.value);

    const shotLogin = await send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(`${ARTIFACT_DIR}/verify_specular_login.png`, Buffer.from(shotLogin.data, 'base64'));

    // 2. Authenticate and check Overview, Users, Testimonials, Settings
    await send('Runtime.evaluate', {
      expression: `(() => {
        localStorage.setItem('gymflow_admin_auth', JSON.stringify({
          isAuthenticated: true,
          user: { name: 'Christian (Admin)', email: 'admin@gymflow.com', role: 'Super Administrator', avatar: 'A' },
          expiresAt: Date.now() + 86400000
        }));
      })()`
    });

    const tabs = [
      { tab: 'overview', file: 'verify_specular_overview.png' },
      { tab: 'users', file: 'verify_specular_users.png' },
      { tab: 'testimonials', file: 'verify_specular_reviews.png' },
      { tab: 'settings', file: 'verify_specular_settings.png' }
    ];

    for (const item of tabs) {
      await send('Page.navigate', { url: `http://localhost:5173/?tab=${item.tab}#admin` });
      await new Promise(r => setTimeout(r, 1400));

      if (item.tab === 'settings') {
        await send('Runtime.evaluate', {
          expression: `document.querySelector('.admin-content-viewport')?.scrollTo(0, 500)`
        });
        await new Promise(r => setTimeout(r, 300));
      }

      const check = await send('Runtime.evaluate', {
        expression: `(() => {
          const btns = Array.from(document.querySelectorAll('.specular-button'));
          const canvases = btns.map(b => b.querySelector('canvas')).filter(Boolean);
          return {
            tab: '${item.tab}',
            specularCount: btns.length,
            canvasCount: canvases.length,
            texts: btns.map(b => b.innerText.trim()),
            hasActiveCanvas: canvases.every(c => c.width > 0 && c.height > 0)
          };
        })()`,
        returnByValue: true
      });
      console.log(`Tab ${item.tab}:`, JSON.stringify(check.result.value));

      const shot = await send('Page.captureScreenshot', { format: 'png' });
      fs.writeFileSync(`${ARTIFACT_DIR}/${item.file}`, Buffer.from(shot.data, 'base64'));
    }

    ws.close();
  } finally {
    chrome.kill();
  }
}

verifySpecularButtons().catch(err => {
  console.error('Error:', err);
  process.exit(1);
});
