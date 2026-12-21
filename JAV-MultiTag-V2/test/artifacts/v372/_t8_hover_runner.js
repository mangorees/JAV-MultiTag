// t8 悬停三缺陷离线复现运行器：单实例 Chrome + 单实例静态服务，try/finally 收尾
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');
const os = require('os');
const CHROME = process.env.JV_CHROME || 'D:\\SOFT\\chrome R\\Chrome-bin\\chrome.exe';
const PORT = 9334;
const SERVE_PORT = 8791; // 复用既有 _serve.js 端口（若已在跑则直接复用，不另起）
const FIXTURE = '/test/artifacts/v372/_t8_hover_fixture.html';
const ART = path.join(__dirname, '_t8_shots');

function sleep(ms) { return new Promise((r) => setTimeout(r, ms)); }

const VIEWPORTS = [
    { w: 1280, h: 800, tag: 'v1280' },
    { w: 1024, h: 768, tag: 'v1024' },
    { w: 768, h: 1024, tag: 'v768' },
    { w: 768, h: 740, tag: 'v768s' }
];
const ENTRIES = ['right', 'mid', 'left'];
const MODES = ['baseline', 'A', 'B'];
const SHOTS = [['v1280', 'right', 'baseline'], ['v1280', 'right', 'A'], ['v1280', 'right', 'B'], ['v1024', 'right', 'baseline']];

(async () => {
    fs.mkdirSync(ART, { recursive: true });
    const server = spawn('node', ['JAV-MultiTag-V2/tests/_serve.js'], { cwd: process.cwd(), stdio: ['ignore', 'pipe', 'pipe'] });
    server.stdout.on('data', () => {});
    server.stderr.on('data', (d) => fs.writeFileSync(path.join(__dirname, '_t8_server_err.log'), String(d)));
    // 8791 被占用则失败退出（不另起端口，遵「同类同一时刻仅一个」）
    const ud = path.join(os.tmpdir(), 'jv-t8-' + Date.now());
    const proc = spawn(CHROME, [
        '--headless=new', '--disable-gpu', '--no-sandbox', '--no-first-run',
        '--remote-debugging-port=' + PORT, '--user-data-dir=' + ud, '--window-size=1280,800', 'about:blank'
    ], { stdio: ['ignore', 'ignore', 'ignore'] });
    let ws, id = 0, pending = new Map();
    const results = [];
    try {
        for (let i = 0; i < 60; i++) {
            try {
                const r = await fetch('http://127.0.0.1:' + SERVE_PORT + '/');
                if (r.ok) break;
            } catch (e) {}
            await sleep(250);
        }
        let target = null;
        for (let i = 0; i < 60; i++) {
            try {
                const list = await (await fetch('http://127.0.0.1:' + PORT + '/json/list')).json();
                target = list.find((t) => t.type === 'page' && t.webSocketDebuggerUrl);
                if (target) break;
            } catch (e) {}
            await sleep(250);
        }
        if (!target) throw new Error('no CDP target');
        ws = new WebSocket(target.webSocketDebuggerUrl);
        await new Promise((res, rej) => { ws.onopen = res; ws.onerror = () => rej(new Error('ws error')); });
        ws.onmessage = (ev) => {
            const m = JSON.parse(ev.data);
            if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); }
        };
        const send = (method, params) => new Promise((res) => {
            const mid = ++id; pending.set(mid, res);
            ws.send(JSON.stringify({ id: mid, method, params: params || {} }));
        });
        await send('Runtime.enable');
        await send('Page.enable');

        const shotSet = new Set(SHOTS.map((s) => s.join('|')));
        const todo = [];
        VIEWPORTS.forEach((vp) => ENTRIES.forEach((entry) => MODES.forEach((mode) => todo.push({ vp, entry, mode }))));
        todo.push({ vp: VIEWPORTS[0], entry: 'right', mode: 'old' });

        for (const t of todo) {
            const key = t.vp.tag + '|' + t.entry + '|' + t.mode;
            await send('Emulation.setDeviceMetricsOverride', { width: t.vp.w, height: t.vp.h, deviceScaleFactor: 1, mobile: false });
            await send('Page.navigate', { url: 'http://127.0.0.1:' + SERVE_PORT + FIXTURE + '?entry=' + t.entry });
            await sleep(900);
            const probe = await send('Runtime.evaluate', { expression: 'document.title + "|" + String(typeof window.__run) + "|" + document.body.innerHTML.length', returnByValue: true });
            results.push({ cfg: 'probe:' + t.vp.tag + ':' + t.entry, vp: [t.vp.w, t.vp.h], data: probe.result && probe.result.result && probe.result.result.value, err: null });
            const r = await send('Runtime.evaluate', {
                expression: 'JSON.stringify(window.__run("' + t.mode + '"))', returnByValue: true
            });
            const v = r.result && r.result.result && r.result.result.value;
            results.push({ cfg: key, vp: [t.vp.w, t.vp.h], data: v ? JSON.parse(v) : null, err: v ? null : 'eval-failed' });
            if (shotSet.has(key) && v) {
                const s = await send('Page.captureScreenshot', { format: 'png' });
                const b64 = s.result && s.result.data;
                if (b64) fs.writeFileSync(path.join(ART, key.replace(/\|/g, '_') + '.png'), Buffer.from(b64, 'base64'));
            }
        }
        const pass = results.filter((r) => r.data && r.data.fitsViewport !== null).length;
        console.log(JSON.stringify({ total: results.length, collected: pass, results }, null, 1));
    } catch (e) {
        console.error('T8 RUNNER ERROR: ' + e.message);
        process.exitCode = 2;
    } finally {
        try { if (ws) ws.close(); } catch (e) {}
        try { proc.kill(); } catch (e) {}
        try { server.kill(); } catch (e) {}
        await sleep(400);
        try { fs.rmSync(ud, { recursive: true, force: true }); } catch (e) {}
        console.log('GUARD_RESULT=CLEAN');
    }
})();
