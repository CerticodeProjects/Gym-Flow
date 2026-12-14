import { spawn } from 'child_process';
import fs from 'fs';
import http from 'http';

const ARTIFACT_DIR = 'C:/Users/Christian/.gemini/antigravity/brain/4b837002-e20d-4260-8918-a007b7439d13';

async function verifyGlideSelect() {
  console.log('🚀 Verifying GlideSelect filter in UsersView...');
  const chrome = spawn('C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', [
    '--headless=new',
    '--remote-debugging-port=9271',
    '--use-gl=angle',
    '--use-angle=swiftshader',
    '--no-sandbox',
    '--window-size=1440,950'
  ]);

  await new Promise(r => setTimeout(r, 1500));

  try {
    const list = await new Promise((res, rej) => {
      http.get('http://localhost:9271/json', r => {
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
    await new Promise(r => setTimeout(r, 900));

    await send('Runtime.evaluate', {
      expression: `(() => {
        localStorage.setItem('gymflow_admin_auth', JSON.stringify({
          isAuthenticated: true,
          user: { name: 'Christian (Admin)', email: 'admin@gymflow.com', role: 'Super Administrator', avatar: 'A' },
          expiresAt: Date.now() + 86400000
        }));
      })()`
    });

    await send('Page.navigate', { url: 'http://localhost:5173/?tab=users#admin' });
    await new Promise(r => setTimeout(r, 1500));

    // Screenshot closed state
    const shotClosed = await send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(`${ARTIFACT_DIR}/verify_glide_select_closed.png`, Buffer.from(shotClosed.data, 'base64'));
    console.log('✓ verify_glide_select_closed.png saved');

    // Get trigger center and dispatch real pointerdown to open menu
    const triggerBox = await send('Runtime.evaluate', {
      expression: `(() => {
        const el = document.querySelector('.glide-select__trigger');
        const r = el.getBoundingClientRect();
        return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
      })()`,
      returnByValue: true
    });

    const { x, y } = triggerBox.result.value;
    await send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', clickCount: 1 });
    await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', clickCount: 1 });
    await new Promise(r => setTimeout(r, 400));

    // Hover over 2nd option ('Active Only') so the gliding highlight pill moves cleanly
    const secondOpt = await send('Runtime.evaluate', {
      expression: `(() => {
        const opts = Array.from(document.querySelectorAll('.glide-select__option'));
        const r = opts[1]?.getBoundingClientRect();
        return {
          openCount: opts.length,
          labels: opts.map(o => o.textContent.trim()),
          second: r ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : null
        };
      })()`,
      returnByValue: true
    });
    console.log('GlideSelect Open Menu:', JSON.stringify(secondOpt.result.value));

    if (secondOpt.result.value.second) {
      await send('Input.dispatchMouseEvent', {
        type: 'mouseMoved',
        x: secondOpt.result.value.second.x,
        y: secondOpt.result.value.second.y
      });
      await new Promise(r => setTimeout(r, 350));
    }

    const shotOpen = await send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(`${ARTIFACT_DIR}/verify_glide_select_open.png`, Buffer.from(shotOpen.data, 'base64'));
    console.log('✓ verify_glide_select_open.png saved');

    ws.close();
  } finally {
    chrome.kill();
  }
}

verifyGlideSelect().catch(err => {
  console.error(err);
  process.exit(1);
});
