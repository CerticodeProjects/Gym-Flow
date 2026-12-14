import { spawn } from 'child_process';
import fs from 'fs';
import http from 'http';

async function verifyUsers() {
  console.log('🔍 Testing Admin Users view with mobile app users...');
  const chrome = spawn('C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', [
    '--headless=new',
    '--remote-debugging-port=9253',
    '--disable-gpu',
    '--no-sandbox',
    '--window-size=1440,900'
  ]);

  await new Promise(r => setTimeout(r, 1600));

  try {
    const list = await new Promise((res, rej) => {
      http.get('http://localhost:9253/json', r => {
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

    // 1. Authenticate admin and clear old empty users cache to trigger seed
    await send('Page.navigate', { url: 'http://localhost:5173/#admin' });
    await new Promise(r => setTimeout(r, 1200));

    await send('Runtime.evaluate', {
      expression: `(() => {
        localStorage.setItem('gymflow_admin_auth', JSON.stringify({
          isAuthenticated: true,
          user: { name: 'Christian', email: 'admin@gymflow.com', role: 'Super Administrator', avatar: 'A' },
          token: 'active_session_token'
        }));
        localStorage.removeItem('gymflow_admin_users_v2');
      })()`
    });

    // 2. Navigate to Users tab
    await send('Page.navigate', { url: 'http://localhost:5173/?tab=users#admin' });
    await new Promise(r => setTimeout(r, 2000));

    // Capture Users Table Screenshot
    const usersShot = await send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync('C:/Users/Christian/.gemini/antigravity/brain/4b837002-e20d-4260-8918-a007b7439d13/verify_users_view_populated.png', Buffer.from(usersShot.data, 'base64'));
    console.log('✓ verify_users_view_populated.png saved');

    // 3. Open Jane Doe profile modal
    await send('Runtime.evaluate', {
      expression: `(() => {
        const btn = document.querySelector('.action-icon-btn[title="View Full Profile"]');
        if (btn) btn.click();
      })()`
    });
    await new Promise(r => setTimeout(r, 800));

    const modalShot = await send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync('C:/Users/Christian/.gemini/antigravity/brain/4b837002-e20d-4260-8918-a007b7439d13/verify_user_modal_populated.png', Buffer.from(modalShot.data, 'base64'));
    console.log('✓ verify_user_modal_populated.png saved');

    // 4. Navigate to Overview tab to check KPI card
    await send('Page.navigate', { url: 'http://localhost:5173/?tab=overview#admin' });
    await new Promise(r => setTimeout(r, 1500));

    const overviewShot = await send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync('C:/Users/Christian/.gemini/antigravity/brain/4b837002-e20d-4260-8918-a007b7439d13/verify_overview_users_kpi.png', Buffer.from(overviewShot.data, 'base64'));
    console.log('✓ verify_overview_users_kpi.png saved');

    ws.close();
  } finally {
    chrome.kill('SIGKILL');
  }
}

verifyUsers().catch(console.error);
