import { spawn } from 'child_process';
import fs from 'fs';
import http from 'http';

const ARTIFACT_DIR = 'C:/Users/Christian/.gemini/antigravity/brain/4b837002-e20d-4260-8918-a007b7439d13';

async function waitForGeminiTurn(send, expectedCount, timeoutMs = 30000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    await new Promise(r => setTimeout(r, 400));
    const res = await send('Runtime.evaluate', {
      expression: `(() => {
        const thinking = !!document.querySelector('.agent-thinking-card');
        const responses = Array.from(document.querySelectorAll('.agent-message-bubble.agent .agent-response-content'));
        const latest = responses[responses.length - 1];
        const body = latest?.querySelector('.agent-response-body')?.textContent?.trim() || '';
        const meta = latest?.querySelector('.agent-response-meta')?.textContent?.trim() || '';
        const stack = latest?.closest('.agent-response-stack');
        const actions = stack ? Array.from(stack.querySelectorAll('.agent-action-chip')).map(b => b.textContent?.trim()) : [];
        return { thinking, count: responses.length, body, meta, actions };
      })()`,
      returnByValue: true
    });
    const val = res.result.value;
    if (!val.thinking && val.count >= expectedCount && val.body.length > 0) {
      return val;
    }
  }
  throw new Error(`Timed out waiting for Gemini turn #${expectedCount}`);
}

async function verifyConversationalAgentWorker() {
  console.log('🚀 Verifying Gemini Conversational Agent & Inline Worker Flows...');
  const chrome = spawn('C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', [
    '--headless=new',
    '--remote-debugging-port=9276',
    '--use-gl=angle',
    '--use-angle=swiftshader',
    '--enable-unsafe-webgpu',
    '--no-sandbox',
    '--window-size=1440,950'
  ]);

  await new Promise(r => setTimeout(r, 1500));

  try {
    const list = await new Promise((res, rej) => {
      http.get('http://localhost:9276/json', r => {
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

    // 1. Seed isolated headless localStorage with real Laravel Sanctum admin session + test review/inquiry logs
    const loginRes = await fetch('http://127.0.0.1:8000/api/v1/admin/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ email: 'admin@gymflow.test', password: 'AdminPass!99' })
    }).then(r => r.json());

    await send('Page.navigate', { url: 'http://localhost:5173/#admin-login' });
    await new Promise(r => setTimeout(r, 1000));

    const today = new Date().toISOString().slice(0, 10);
    await send('Runtime.evaluate', {
      expression: `(() => {
        localStorage.setItem('gymflow_admin_auth', JSON.stringify({
          isAuthenticated: true,
          user: ${JSON.stringify(loginRes.user)},
          token: ${JSON.stringify(loginRes.token)}
        }));
        localStorage.removeItem('gymflow_web_google_user');
        localStorage.removeItem('gymflow_admin_last_visit_v1');
        localStorage.setItem('gymflow_testimonials_v2', JSON.stringify([
          {
            id: 'tst-live-1',
            name: 'Marcus Reyes',
            handle: '@marcuslifts',
            role: 'Powerlifter',
            quote: 'The hands-free voice set logging and 1RM progression tracker completely leveled up my bench cycle.',
            rating: 5,
            status: 'pending',
            createdAt: '${today}',
            avatarText: 'MR',
            avatarBg: 'linear-gradient(135deg, #3f3f46, #18181b)',
            verifiedLifter: true
          },
          {
            id: 'tst-live-2',
            name: 'Sarah Lim',
            handle: '@sarahgains',
            role: 'Hypertrophy Athlete',
            quote: 'Test duplicate entry please ignore.',
            rating: 4,
            status: 'pending',
            createdAt: '${today}',
            avatarText: 'SL',
            avatarBg: 'linear-gradient(135deg, #52525b, #27272a)',
            verifiedLifter: true
          }
        ]));
        localStorage.setItem('gymflow_contact_messages_v2', JSON.stringify([
          {
            id: 'msg-live-1',
            name: 'Coach Elena Cruz',
            email: 'elena@ironworks.ph',
            category: 'Partnership',
            subject: 'Gym team licenses for 40 athletes',
            message: 'Hi GymFlow team, we run a strength facility in Manila and would love to onboard 40 lifters onto GymFlow.',
            date: '${today} 19:30',
            status: 'unread'
          }
        ]));
        localStorage.setItem('gymflow_chatbot_logs_v1', JSON.stringify([
          { id: 'c1', question: 'How much protein do I need today for hypertrophy?', topic: 'Nutrition & Protein', askedAt: '${today}T11:00:00Z' },
          { id: 'c2', question: 'How much protein do I need today for hypertrophy?', topic: 'Nutrition & Protein', askedAt: '${today}T11:05:00Z' },
          { id: 'c3', question: 'Build a 4-day muscle workout split for hypertrophy', topic: 'Workout Splits & Routines', askedAt: '${today}T11:12:00Z' }
        ]));
      })()`
    });

    // 2. Open Agent tab directly — verify clean conversational start screen (NO auto-dump)
    await send('Page.navigate', { url: 'http://localhost:5173/?tab=agent#admin' });
    await new Promise(r => setTimeout(r, 1500));

    const startScreenCheck = await send('Runtime.evaluate', {
      expression: `(() => {
        const hero = document.querySelector('.agent-hero-card');
        const prompts = Array.from(document.querySelectorAll('.agent-suggestion-headline')).map(e => e.textContent?.trim());
        const messagesCount = document.querySelectorAll('.agent-message-bubble').length;
        const container = document.querySelector('.agent-view-container');
        return {
          hasHero: !!hero,
          messagesCount,
          prompts,
          overflowY: container ? getComputedStyle(container).overflowY : null
        };
      })()`,
      returnByValue: true
    });
    console.log('1. Conversational Start Screen:', JSON.stringify(startScreenCheck.result.value, null, 2));

    const shotStart = await send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(`${ARTIFACT_DIR}/verify_agent_conversational_start.png`, Buffer.from(shotStart.data, 'base64'));
    console.log('✓ verify_agent_conversational_start.png saved');

    // 3. Click "Pending Testimonials" quick prompt -> wait for Gemini response + worker button
    await send('Runtime.evaluate', {
      expression: `(() => {
        const card = Array.from(document.querySelectorAll('.agent-suggestion-btn'))
          .find(el => el.textContent?.includes('Pending Testimonials'));
        card?.click();
      })()`
    });

    const turn1 = await waitForGeminiTurn(send, 1);
    console.log('2. Gemini Testimonials Reply:', JSON.stringify({
      meta: turn1.meta,
      bodyPreview: turn1.body.slice(0, 260),
      actions: turn1.actions
    }, null, 2));

    // Click "Show all pending testimonials" button
    const showTestimonialsClick = await send('Runtime.evaluate', {
      expression: `(() => {
        const btn = Array.from(document.querySelectorAll('.agent-action-chip'))
          .find(b => /show.*pending.*testimonial/i.test(b.textContent || ''));
        if (!btn) return { found: false };
        const label = btn.textContent.trim();
        btn.click();
        return { found: true, label };
      })()`,
      returnByValue: true
    });
    console.log('3. Clicked Testimonials Worker Button:', JSON.stringify(showTestimonialsClick.result.value));
    await new Promise(r => setTimeout(r, 500));

    // Verify 2 inline cards rendered, then click Approve on #1 and Decline on #2
    const testimonialsAction = await send('Runtime.evaluate', {
      expression: `(() => {
        const cards = Array.from(document.querySelectorAll('.agent-worker-card'));
        const names = cards.map(c => c.querySelector('.agent-worker-name')?.textContent?.trim());
        const approveBtn = cards[0]?.querySelector('.agent-worker-btn.approve');
        const declineBtn = cards[1]?.querySelector('.agent-worker-btn.decline');
        approveBtn?.click();
        declineBtn?.click();
        return { cardCount: cards.length, names, approvedFirst: !!approveBtn, declinedSecond: !!declineBtn };
      })()`,
      returnByValue: true
    });
    await new Promise(r => setTimeout(r, 400));

    const testimonialsStorage = await send('Runtime.evaluate', {
      expression: `JSON.parse(localStorage.getItem('gymflow_testimonials_v2') || '[]').map(t => ({ name: t.name, status: t.status }))`,
      returnByValue: true
    });
    console.log('4. Inline Testimonials Decisions:', JSON.stringify(testimonialsAction.result.value));
    console.log('   Storage after Approve/Decline:', JSON.stringify(testimonialsStorage.result.value));

    const shotTestimonials = await send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(`${ARTIFACT_DIR}/verify_agent_testimonials_worker.png`, Buffer.from(shotTestimonials.data, 'base64'));
    console.log('✓ verify_agent_testimonials_worker.png saved');

    // 4. Ask about unread Contact Us inquiries via PromptBar
    await send('Runtime.evaluate', {
      expression: `(() => {
        const ta = document.querySelector('.prompt-bar__input');
        if (!ta) return false;
        const setter = Object.getOwnPropertyDescriptor(window.HTMLTextAreaElement.prototype, 'value').set;
        setter.call(ta, 'How many unread Contact Us inquiries do we have?');
        ta.dispatchEvent(new Event('input', { bubbles: true }));
        return true;
      })()`
    });
    await new Promise(r => setTimeout(r, 250));
    await send('Runtime.evaluate', {
      expression: `document.querySelector('.prompt-bar__send')?.click()`
    });

    const turn2 = await waitForGeminiTurn(send, 3);
    console.log('5. Gemini Contact Us Reply:', JSON.stringify({
      meta: turn2.meta,
      bodyPreview: turn2.body.slice(0, 260),
      actions: turn2.actions
    }, null, 2));

    // Click "Show all unread inquiries" button
    const showContactsClick = await send('Runtime.evaluate', {
      expression: `(() => {
        const btns = Array.from(document.querySelectorAll('.agent-action-chip'));
        const btn = btns.reverse().find(b => /show.*(unread|contact|inquir)/i.test(b.textContent || ''));
        if (!btn) return { found: false };
        const label = btn.textContent.trim();
        btn.click();
        return { found: true, label };
      })()`,
      returnByValue: true
    });
    console.log('6. Clicked Contact Worker Button:', JSON.stringify(showContactsClick.result.value));
    await new Promise(r => setTimeout(r, 500));

    // Click "AI Draft" inside the inline inquiry card
    await send('Runtime.evaluate', {
      expression: `(() => {
        const panels = document.querySelectorAll('.agent-worker-panel');
        const contactPanel = panels[panels.length - 1];
        const draftBtn = Array.from(contactPanel?.querySelectorAll('.agent-worker-btn') || [])
          .find(b => /ai draft/i.test(b.textContent || ''));
        draftBtn?.click();
      })()`
    });

    // Wait for Gemini draft to fill textarea
    let draftText = '';
    for (let i = 0; i < 25; i++) {
      await new Promise(r => setTimeout(r, 400));
      const res = await send('Runtime.evaluate', {
        expression: `(() => {
          const panels = document.querySelectorAll('.agent-worker-panel');
          const contactPanel = panels[panels.length - 1];
          const ta = contactPanel?.querySelector('.agent-worker-reply-textarea');
          return ta ? ta.value : '';
        })()`,
        returnByValue: true
      });
      if (res.result.value && res.result.value.length > 15) {
        draftText = res.result.value;
        break;
      }
    }
    console.log('7. Gemini AI Draft Populated:', draftText.slice(0, 180));

    // Click "Send Reply"
    await send('Runtime.evaluate', {
      expression: `(() => {
        const panels = document.querySelectorAll('.agent-worker-panel');
        const contactPanel = panels[panels.length - 1];
        const sendBtn = Array.from(contactPanel?.querySelectorAll('.agent-worker-btn') || [])
          .find(b => /send reply/i.test(b.textContent || ''));
        sendBtn?.click();
      })()`
    });
    await new Promise(r => setTimeout(r, 500));

    const contactStorage = await send('Runtime.evaluate', {
      expression: `JSON.parse(localStorage.getItem('gymflow_contact_messages_v2') || '[]').map(c => ({ name: c.name, status: c.status, replyPreview: (c.replyText || '').slice(0, 100) }))`,
      returnByValue: true
    });
    console.log('8. Contact Storage after Send Reply:', JSON.stringify(contactStorage.result.value, null, 2));

    const shotContacts = await send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(`${ARTIFACT_DIR}/verify_agent_contact_worker.png`, Buffer.from(shotContacts.data, 'base64'));
    console.log('✓ verify_agent_contact_worker.png saved');

    // 5. Verify Public Website: logged-out Testimonials requires Google Sign-In, approved review is live, Contact Us is open
    await send('Page.navigate', { url: 'http://localhost:5173/#testimonials' });
    await new Promise(r => setTimeout(r, 1500));

    const publicCheck = await send('Runtime.evaluate', {
      expression: `(() => {
        const googleGateBtn = document.querySelector('.google-login-pill-btn')?.textContent?.trim() || null;
        const directSubmitBtn = document.querySelector('.submit-review-pill-btn')?.textContent?.trim() || null;
        const pageText = document.body.innerText;
        const hasApprovedMarcus = pageText.includes('@marcuslifts');
        const hasDeclinedSarah = pageText.includes('@sarahgains');
        const contactFormExists = !!document.querySelector('#contact form, #contact input[type="email"]');
        return {
          googleGateBtn,
          directSubmitBtn,
          hasApprovedMarcus,
          hasDeclinedSarah,
          contactFormExists
        };
      })()`,
      returnByValue: true
    });
    console.log('9. Public Website Verification (logged out):', JSON.stringify(publicCheck.result.value, null, 2));

    ws.close();
  } finally {
    chrome.kill();
  }
}

verifyConversationalAgentWorker().catch(err => {
  console.error(err);
  process.exit(1);
});
