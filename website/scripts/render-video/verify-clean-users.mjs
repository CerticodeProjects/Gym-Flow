import { spawn } from 'child_process';
import fs from 'fs';
import http from 'http';

const ARTIFACT_DIR = 'C:/Users/Christian/.gemini/antigravity/brain/4b837002-e20d-4260-8918-a007b7439d13';

async function verifyCleanUsers() {
  console.log('🚀 Verifying Users table without Role and without Test Accounts...');
  const chrome = spawn('C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', [
    '--headless=new',
    '--remote-debugging-port=9265',
    '--disable-gpu',
    '--no-sandbox',
    '--window-size=1440,950'
  ]);

  await new Promise(r => setTimeout(r, 1600));

  try {
    const list = await new Promise((res, rej) => {
      http.get('http://localhost:9265/json', r => {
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

    // 1. Authenticate admin and clear older storage caches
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
        localStorage.removeItem('gymflow_admin_real_users_v3');
      })()`
    });

    // 2. Navigate to Users tab
    await send('Page.navigate', { url: 'http://localhost:5173/?tab=users#admin' });
    await new Promise(r => setTimeout(r, 2200));

    // Inspect table headers
    const headers = await send('Runtime.evaluate', {
      expression: `(() => {
        return Array.from(document.querySelectorAll('.admin-table thead th')).map(th => th.innerText.trim());
      })()`,
      returnByValue: true
    });
    console.log('Table Headers:', headers.result.value);

    // Inspect rendered rows
    const rows = await send('Runtime.evaluate', {
      expression: `(() => {
        return Array.from(document.querySelectorAll('.admin-table tbody tr.table-row')).map(r => ({
          athleteName: r.querySelector('.user-name')?.innerText || '',
          athleteEmail: r.querySelector('.user-email')?.innerText || '',
          membership: r.querySelector('.membership-tier-badge')?.innerText || '',
          trainingFocus: r.querySelector('.focus-primary')?.innerText || '',
          trainingSub: r.querySelector('.focus-sub')?.innerText || '',
          status: r.querySelector('.status-pill span:last-child')?.innerText || '',
          workouts: r.querySelector('.stat-metric-cell span')?.innerText || '',
          joined: r.querySelector('.date-cell')?.innerText || '',
          hasRolePill: !!r.querySelector('.role-pill')
        }));
      })()`,
      returnByValue: true
    });
    console.log('Clean Users Roster Table:', JSON.stringify(rows.result.value, null, 2));

    const usersTableShot = await send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(`${ARTIFACT_DIR}/verify_clean_users_table.png`, Buffer.from(usersTableShot.data, 'base64'));
    console.log('✓ verify_clean_users_table.png saved');

    // 3. Open Christian Roldan details modal
    await send('Runtime.evaluate', {
      expression: `(() => {
        const btn = document.querySelector('.action-icon-btn[title="View Full Profile"]');
        if (btn) btn.click();
      })()`
    });
    await new Promise(r => setTimeout(r, 1000));

    const modalDetails = await send('Runtime.evaluate', {
      expression: `(() => {
        const m = document.querySelector('.admin-modal-card');
        return {
          isOpen: !!m,
          name: m?.querySelector('h4')?.innerText || '',
          email: m?.querySelector('.user-detail-top .text-secondary')?.innerText || '',
          hasRoleBadge: !!m?.querySelector('.role-pill'),
          hasMembershipBadge: !!m?.querySelector('.membership-tier-badge'),
          trainingStyle: m?.querySelector('.user-training-details-grid .training-detail-card:nth-child(1) .detail-card-value')?.innerText || '',
          fitnessGoal: m?.querySelector('.user-training-details-grid .training-detail-card:nth-child(2) .detail-card-value')?.innerText || '',
          schedule: m?.querySelector('.user-training-details-grid .training-detail-card:nth-child(3) .detail-card-value')?.innerText || '',
          biometrics: m?.querySelector('.user-training-details-grid .training-detail-card:nth-child(4) .detail-card-value')?.innerText || ''
        };
      })()`,
      returnByValue: true
    });
    console.log('Modal Inspection:', JSON.stringify(modalDetails.result.value, null, 2));

    const modalShot = await send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(`${ARTIFACT_DIR}/verify_clean_user_modal.png`, Buffer.from(modalShot.data, 'base64'));
    console.log('✓ verify_clean_user_modal.png saved');

    ws.close();
    console.log('🎉 Clean Users Verification Completed Successfully!');
  } finally {
    chrome.kill('SIGKILL');
  }
}

verifyCleanUsers().catch(console.error);
