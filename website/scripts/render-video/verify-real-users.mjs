import { spawn } from 'child_process';
import fs from 'fs';
import http from 'http';

const ARTIFACT_DIR = 'C:/Users/Christian/.gemini/antigravity/brain/4b837002-e20d-4260-8918-a007b7439d13';

async function verifyRealUsers() {
  console.log('🔍 Testing Admin Users view with REAL user accounts...');
  const chrome = spawn('C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', [
    '--headless=new',
    '--remote-debugging-port=9261',
    '--disable-gpu',
    '--no-sandbox',
    '--window-size=1440,950'
  ]);

  await new Promise(r => setTimeout(r, 1600));

  try {
    const list = await new Promise((res, rej) => {
      http.get('http://localhost:9261/json', r => {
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

    // 1. Authenticate admin and clear old mock storage keys
    await send('Page.navigate', { url: 'http://localhost:5173/#admin' });
    await new Promise(r => setTimeout(r, 1200));

    await send('Runtime.evaluate', {
      expression: `(() => {
        localStorage.setItem('gymflow_admin_auth', JSON.stringify({
          isAuthenticated: true,
          user: { name: 'Christian (Admin)', email: 'admin@gymflow.com', role: 'Super Administrator', avatar: 'A' },
          token: 'active_session_token'
        }));
        localStorage.removeItem('gymflow_admin_users');
        localStorage.removeItem('gymflow_admin_users_v2');
      })()`
    });

    // 2. Navigate to Users tab
    await send('Page.navigate', { url: 'http://localhost:5173/?tab=users#admin' });
    await new Promise(r => setTimeout(r, 2200));

    // Inspect table rows
    const tableUsers = await send('Runtime.evaluate', {
      expression: `(() => {
        const rows = Array.from(document.querySelectorAll('.table-row'));
        return rows.map(r => ({
          name: r.querySelector('.user-name')?.innerText || '',
          tier: r.querySelector('.user-meta span:nth-child(2)')?.innerText || '',
          email: r.querySelector('.text-secondary')?.innerText || '',
          avatarImg: r.querySelector('img.user-avatar-circle')?.src || '',
          role: r.querySelector('.role-pill')?.innerText || '',
          status: r.querySelector('.status-pill')?.innerText || ''
        }));
      })()`,
      returnByValue: true
    });
    console.log('Real Users Rendered in Table:', JSON.stringify(tableUsers.result.value, null, 2));

    const usersShot = await send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(`${ARTIFACT_DIR}/verify_real_users_table.png`, Buffer.from(usersShot.data, 'base64'));
    console.log('✓ verify_real_users_table.png saved');

    // 3. Open Christian Roldan profile modal
    await send('Runtime.evaluate', {
      expression: `(() => {
        const firstViewBtn = document.querySelector('.action-icon-btn[title="View Full Profile"]');
        if (firstViewBtn) firstViewBtn.click();
      })()`
    });
    await new Promise(r => setTimeout(r, 1000));

    const modalData = await send('Runtime.evaluate', {
      expression: `(() => {
        const modal = document.querySelector('.admin-modal-card');
        return {
          isOpen: !!modal,
          name: modal?.querySelector('h4')?.innerText || '',
          email: modal?.querySelector('.user-detail-top .text-secondary')?.innerText || '',
          avatarImg: modal?.querySelector('img.user-avatar-large')?.src || '',
          bio: modal?.querySelector('.user-bio-box p')?.innerText || ''
        };
      })()`,
      returnByValue: true
    });
    console.log('User Modal Details:', JSON.stringify(modalData.result.value, null, 2));

    const modalShot = await send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(`${ARTIFACT_DIR}/verify_real_user_modal.png`, Buffer.from(modalShot.data, 'base64'));
    console.log('✓ verify_real_user_modal.png saved');

    ws.close();
    console.log('🎉 Real Users Verification Finished Successfully!');
  } finally {
    chrome.kill('SIGKILL');
  }
}

verifyRealUsers().catch(console.error);
