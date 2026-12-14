import { spawn } from 'child_process';
import fs from 'fs';
import http from 'http';

const ARTIFACT_DIR = 'C:/Users/Christian/.gemini/antigravity/brain/4b837002-e20d-4260-8918-a007b7439d13';

async function verifyAgentPrism() {
  console.log('🚀 Verifying AgentView with Prism WebGL background...');
  const chrome = spawn('C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', [
    '--headless=new',
    '--remote-debugging-port=9266',
    '--use-gl=angle',
    '--use-angle=swiftshader',
    '--enable-unsafe-webgpu',
    '--no-sandbox',
    '--window-size=1920,1080'
  ]);

  await new Promise(r => setTimeout(r, 1600));

  try {
    const list = await new Promise((res, rej) => {
      http.get('http://localhost:9266/json', r => {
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

    // 2. Navigate directly to Agent tab
    await send('Page.navigate', { url: 'http://localhost:5173/?tab=agent#admin' });
    await new Promise(r => setTimeout(r, 2200));

    // 3. Inspect DOM elements: canvas, prism container, prompt bar, suggestions
    const inspection = await send('Runtime.evaluate', {
      expression: `(() => {
        const container = document.querySelector('.agent-view-container');
        const contentViewport = document.querySelector('.admin-content-viewport');
        const chatViewport = document.querySelector('.agent-chat-viewport');
        const prismBg = document.querySelector('.agent-prism-bg');
        const prismCanvas = document.querySelector('.agent-prism-bg canvas');
        const promptBar = document.querySelector('.agent-promptbar-dock');
        const heroTitle = document.querySelector('.agent-hero-title')?.textContent?.trim();
        const suggestions = Array.from(document.querySelectorAll('.agent-suggestion-btn')).map(b => ({
          title: b.querySelector('.agent-suggestion-headline')?.textContent?.trim(),
          desc: b.querySelector('.agent-suggestion-desc')?.textContent?.trim()
        }));
        
        let webglContext = 'none';
        if (prismCanvas) {
          try {
            const gl = prismCanvas.getContext('webgl2');
            webglContext = gl ? 'webgl2-supported' : 'null';
          } catch(e) {
            webglContext = 'error: ' + e.message;
          }
        }

        return {
          hasContainer: !!container,
          hasPrismBg: !!prismBg,
          hasPrismCanvas: !!prismCanvas,
          canvasWidth: prismCanvas ? prismCanvas.width : 0,
          canvasHeight: prismCanvas ? prismCanvas.height : 0,
          webglContext,
          hasPromptBar: !!promptBar,
          heroTitle,
          suggestionsCount: suggestions.length,
          contentViewportScrollable: contentViewport ? contentViewport.scrollHeight > contentViewport.clientHeight : null,
          chatViewportScrollable: chatViewport ? chatViewport.scrollHeight > chatViewport.clientHeight : null,
          chatOverflowY: chatViewport ? getComputedStyle(chatViewport).overflowY : null,
          documentScrollable: document.documentElement.scrollHeight > document.documentElement.clientHeight
        };
      })()`,
      returnByValue: true
    });

    console.log('Agent View Inspection:', JSON.stringify(inspection.result.value, null, 2));

    // 4. Take full screenshot
    const shot = await send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(`${ARTIFACT_DIR}/verify_agent_prism_bg.png`, Buffer.from(shot.data, 'base64'));
    console.log('✓ verify_agent_prism_bg.png saved');

    // 5. Test interaction: click first suggestion to see agent typing & response
    await send('Runtime.evaluate', {
      expression: `(() => {
        const firstBtn = document.querySelector('.agent-suggestion-btn');
        if (firstBtn) firstBtn.click();
      })()`
    });

    await new Promise(r => setTimeout(r, 2000));

    const shotInteractive = await send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(`${ARTIFACT_DIR}/verify_agent_prism_interactive.png`, Buffer.from(shotInteractive.data, 'base64'));
    console.log('✓ verify_agent_prism_interactive.png saved');

    ws.close();
  } finally {
    chrome.kill();
  }
}

verifyAgentPrism().catch(err => {
  console.error('Error during verification:', err);
  process.exit(1);
});
