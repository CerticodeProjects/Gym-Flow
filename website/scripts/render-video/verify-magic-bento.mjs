import { spawn } from 'child_process';
import fs from 'fs';
import http from 'http';

const ARTIFACT_DIR = 'C:/Users/Christian/.gemini/antigravity/brain/4b837002-e20d-4260-8918-a007b7439d13';

async function verifyMagicBento() {
  console.log('🚀 Verifying MagicBento Admin Overview Dashboard...');
  const chrome = spawn('C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', [
    '--headless=new',
    '--remote-debugging-port=9268',
    '--use-gl=angle',
    '--use-angle=swiftshader',
    '--enable-unsafe-webgpu',
    '--no-sandbox',
    '--window-size=1440,1080'
  ]);

  await new Promise(r => setTimeout(r, 1600));

  try {
    const list = await new Promise((res, rej) => {
      http.get('http://localhost:9268/json', r => {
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
    await send('Input.setIgnoreInputEvents', { ignore: false });

    await send('Page.navigate', { url: 'http://localhost:5173/#admin' });
    await new Promise(r => setTimeout(r, 1000));

    await send('Runtime.evaluate', {
      expression: `(() => {
        localStorage.setItem('gymflow_admin_auth', JSON.stringify({
          isAuthenticated: true,
          user: { name: 'Christian (Admin)', email: 'admin@gymflow.com', role: 'Super Administrator', avatar: 'A' },
          expiresAt: Date.now() + 86400000
        }));
      })()`
    });

    await send('Page.navigate', { url: 'http://localhost:5173/?tab=overview#admin' });
    await new Promise(r => setTimeout(r, 2200));

    // Move mouse over the 3rd MagicBento card (Live Network) to activate spotlight + border glow + cursors
    const cardBounds = await send('Runtime.evaluate', {
      expression: `(() => {
        const cards = Array.from(document.querySelectorAll('.magic-bento__card'));
        const third = cards[2]?.getBoundingClientRect();
        return {
          totalCards: cards.length,
          titles: cards.map(c => c.querySelector('.magic-bento__title')?.textContent?.trim()).filter(Boolean),
          thirdRect: third ? { x: third.left + third.width * 0.5, y: third.top + third.height * 0.45 } : null
        };
      })()`,
      returnByValue: true
    });

    console.log('MagicBento DOM Inspection:', JSON.stringify(cardBounds.result.value, null, 2));

    if (cardBounds.result.value.thirdRect) {
      await send('Input.dispatchMouseEvent', {
        type: 'mouseMoved',
        x: cardBounds.result.value.thirdRect.x,
        y: cardBounds.result.value.thirdRect.y
      });
      await new Promise(r => setTimeout(r, 600));
    }

    const shotTop = await send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(`${ARTIFACT_DIR}/verify_magic_bento_overview.png`, Buffer.from(shotTop.data, 'base64'));
    console.log('✓ verify_magic_bento_overview.png saved');

    // Scroll down to inspect bottom rows + queues
    await send('Runtime.evaluate', {
      expression: `document.querySelector('.admin-content-viewport')?.scrollTo(0, 420)`
    });
    await new Promise(r => setTimeout(r, 500));

    const shotBottom = await send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(`${ARTIFACT_DIR}/verify_magic_bento_queues.png`, Buffer.from(shotBottom.data, 'base64'));
    console.log('✓ verify_magic_bento_queues.png saved');

    ws.close();
  } finally {
    chrome.kill();
  }
}

verifyMagicBento().catch(err => {
  console.error('Error:', err);
  process.exit(1);
});
