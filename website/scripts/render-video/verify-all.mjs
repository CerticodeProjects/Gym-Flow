import { spawn } from 'child_process';
import fs from 'fs';
import http from 'http';

const ARTIFACT_DIR = 'C:/Users/Christian/.gemini/antigravity/brain/4b837002-e20d-4260-8918-a007b7439d13';

async function runVerification() {
  console.log('🚀 Starting end-to-end verification of Google login, Overview KPI cards, and Typewriter...');
  const chrome = spawn('C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', [
    '--headless=new',
    '--remote-debugging-port=9258',
    '--disable-gpu',
    '--no-sandbox',
    '--window-size=1440,950'
  ]);

  await new Promise(r => setTimeout(r, 1600));

  try {
    const list = await new Promise((res, rej) => {
      http.get('http://localhost:9258/json', r => {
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

    // ── 1. Public Website & Navbar Google Login ──────────────
    console.log('1. Loading public homepage...');
    await send('Page.navigate', { url: 'http://localhost:5173/' });
    await new Promise(r => setTimeout(r, 2000));

    // Verify GIS script loaded
    const gisCheck = await send('Runtime.evaluate', {
      expression: `(() => ({
        hasGsiScript: !!document.querySelector('script[src*="accounts.google.com/gsi/client"]'),
        hasGoogleObj: typeof window.google !== 'undefined',
        hasOauth2: typeof window.google?.accounts?.oauth2 !== 'undefined',
        signinBtnText: document.querySelector('.navbar-google-signin-btn')?.innerText || ''
      }))()`,
      returnByValue: true
    });
    console.log('GIS Status:', JSON.stringify(gisCheck.result.value, null, 2));

    const navShot = await send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(`${ARTIFACT_DIR}/verify_public_navbar_ready.png`, Buffer.from(navShot.data, 'base64'));
    console.log('✓ verify_public_navbar_ready.png saved');

    // ── 2. Testimonials Section & Typewriter Text ─────────────
    console.log('2. Scrolling to Testimonials section...');
    await send('Runtime.evaluate', {
      expression: `(() => {
        const el = document.getElementById('testimonials');
        if (el) el.scrollIntoView({ behavior: 'instant', block: 'center' });
      })()`
    });
    await new Promise(r => setTimeout(r, 1500));

    // Sample typewriter text at 2 different intervals
    const textSample1 = await send('Runtime.evaluate', {
      expression: `(() => {
        const wordEl = document.querySelector('.typewriter-dynamic-word');
        const headingEl = document.querySelector('.testimonials-title');
        return {
          word: wordEl?.innerText || '',
          fullHeading: headingEl?.innerText || ''
        };
      })()`,
      returnByValue: true
    });
    console.log('Typewriter sample 1:', textSample1.result.value);

    const testShot1 = await send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(`${ARTIFACT_DIR}/verify_testimonials_typewriter_1.png`, Buffer.from(testShot1.data, 'base64'));
    console.log('✓ verify_testimonials_typewriter_1.png saved');

    // Wait 3.5 seconds to capture word transition
    await new Promise(r => setTimeout(r, 3500));
    const textSample2 = await send('Runtime.evaluate', {
      expression: `(() => {
        const wordEl = document.querySelector('.typewriter-dynamic-word');
        const headingEl = document.querySelector('.testimonials-title');
        return {
          word: wordEl?.innerText || '',
          fullHeading: headingEl?.innerText || ''
        };
      })()`,
      returnByValue: true
    });
    console.log('Typewriter sample 2:', textSample2.result.value);

    const testShot2 = await send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(`${ARTIFACT_DIR}/verify_testimonials_typewriter_2.png`, Buffer.from(testShot2.data, 'base64'));
    console.log('✓ verify_testimonials_typewriter_2.png saved');

    // Check Google Review button
    const reviewBtnInfo = await send('Runtime.evaluate', {
      expression: `(() => {
        const btn = document.querySelector('.google-login-pill-btn');
        return {
          exists: !!btn,
          text: btn?.innerText || ''
        };
      })()`,
      returnByValue: true
    });
    console.log('Review Button Info:', reviewBtnInfo.result.value);

    // ── 3. Admin Overview & KPI Cards (Squircle Badge) ────────
    console.log('3. Navigating to Admin Command Center Overview...');
    await send('Page.navigate', { url: 'http://localhost:5173/#admin' });
    await new Promise(r => setTimeout(r, 1200));

    // Ensure authenticated session and fresh users seed
    await send('Runtime.evaluate', {
      expression: `(() => {
        localStorage.setItem('gymflow_admin_auth', JSON.stringify({
          isAuthenticated: true,
          user: { name: 'Christian', email: 'admin@gymflow.com', role: 'Super Administrator', avatar: 'A' },
          token: 'active_session_token'
        }));
      })()`
    });

    await send('Page.navigate', { url: 'http://localhost:5173/?tab=overview#admin' });
    await new Promise(r => setTimeout(r, 2000));

    // Inspect KPI Cards
    const kpiStats = await send('Runtime.evaluate', {
      expression: `(() => {
        const cards = Array.from(document.querySelectorAll('.stat-card'));
        return cards.map(c => ({
          title: c.querySelector('.stat-card-title')?.innerText || '',
          value: c.querySelector('.stat-card-val')?.innerText || '',
          sub: c.querySelector('.stat-card-sub')?.innerText || '',
          hasIconBadge: !!c.querySelector('.stat-card-icon-badge'),
          badgeDimensions: c.querySelector('.stat-card-icon-badge') ? {
            w: c.querySelector('.stat-card-icon-badge').offsetWidth,
            h: c.querySelector('.stat-card-icon-badge').offsetHeight,
            borderRadius: window.getComputedStyle(c.querySelector('.stat-card-icon-badge')).borderRadius
          } : null
        }));
      })()`,
      returnByValue: true
    });
    console.log('Overview KPI Cards:', JSON.stringify(kpiStats.result.value, null, 2));

    const adminShot = await send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(`${ARTIFACT_DIR}/verify_admin_kpi_cards_squircle.png`, Buffer.from(adminShot.data, 'base64'));
    console.log('✓ verify_admin_kpi_cards_squircle.png saved');

    // ── 4. Verify Google Authentication flow without mock data ──
    console.log('4. Verifying Google sign in invocation...');
    await send('Page.navigate', { url: 'http://localhost:5173/' });
    await new Promise(r => setTimeout(r, 1500));

    const authInspection = await send('Runtime.evaluate', {
      expression: `(() => {
        const mockAccountsPresent = !!document.querySelector('.mock-accounts-list');
        const loginBtn = document.querySelector('.navbar-google-signin-btn');
        return {
          hasMockSelector: mockAccountsPresent,
          loginBtnFound: !!loginBtn,
          loginBtnText: loginBtn?.innerText || '',
          userAuthStorage: localStorage.getItem('gymflow_user_auth')
        };
      })()`,
      returnByValue: true
    });
    console.log('Auth Inspection:', authInspection.result.value);

    // Click Google sign-in button
    await send('Runtime.evaluate', {
      expression: `(() => {
        const btn = document.querySelector('.navbar-google-signin-btn');
        if (btn) btn.click();
      })()`
    });
    await new Promise(r => setTimeout(r, 1200));

    const postClickInspection = await send('Runtime.evaluate', {
      expression: `(() => {
        const modal = document.querySelector('.google-auth-card');
        return {
          modalOpen: !!modal,
          modalTitle: modal?.querySelector('.google-auth-title')?.innerText || '',
          hasMockList: !!modal?.querySelector('.mock-accounts-list'),
          hasContinueGoogleBtn: !!modal?.querySelector('.google-oauth-action-btn')
        };
      })()`,
      returnByValue: true
    });
    console.log('Post-click Modal State:', postClickInspection.result.value);

    const authModalShot = await send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(`${ARTIFACT_DIR}/verify_google_signin_modal_clean.png`, Buffer.from(authModalShot.data, 'base64'));
    console.log('✓ verify_google_signin_modal_clean.png saved');

    ws.close();
    console.log('🎉 Verification complete!');
  } finally {
    chrome.kill('SIGKILL');
  }
}

runVerification().catch(console.error);
